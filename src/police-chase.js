import * as THREE from 'three';
import { createPlayerCharacter } from './character.js';
import { CAR_FLEET_CONFIGS, createDrivableCar } from './car.js';

// Prominent Khulna intersection right down Khan Jahan Ali Road from Taltola House
const CHECKPOINT_POS = { x: -9.9, z: 111.2 };
const PATROL_CAR_HOME = { x: -14.8, z: 113.8, heading: 1.06 };
const OFFICER_HOME = { x: -8.6, z: 111.6, heading: 1.06 };

function wrapAngle(a) {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function createPoliceAudio() {
  let ctx = null;
  function getCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playWhistle() {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2650, now);
    osc.frequency.exponentialRampToValueAtTime(2880, now + 0.14);
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(110, now);
    lfo.connect(lfoGain).connect(osc.frequency);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(ac.destination);
    lfo.start(now);
    osc.start(now);
    lfo.stop(now + 0.30);
    osc.stop(now + 0.30);
  }

  function playHandcuffClick() {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime;
    for (const offset of [0.0, 0.14, 0.28]) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1950 + offset * 600, now + offset);
      osc.frequency.exponentialRampToValueAtTime(480, now + offset + 0.06);
      gain.gain.setValueAtTime(0.16, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.075);
    }
  }

  function playBustedSting() {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const freqs = [110, 146.83, 196];
    for (const f of freqs) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 1.25);
      gain.gain.setValueAtTime(0.075, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
      osc.connect(gain).connect(ac.destination);
      osc.start(now);
      osc.stop(now + 1.32);
    }
  }

  function playClearChime() {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime;
    for (const [i, freq] of [523.25, 659.25, 783.99].entries()) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    }
  }

  return { playWhistle, playHandcuffClick, playBustedSting, playClearChime };
}

function createTrafficConeMesh() {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.12, roughness: 0.35 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), baseMat);
  base.position.y = 0.025;
  g.add(base);

  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.17, 0.62, 16), coneMat);
  cone.position.y = 0.34;
  cone.castShadow = true;
  g.add(cone);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.14, 16), bandMat);
  band.position.y = 0.38;
  g.add(band);
  return g;
}

export function createPoliceChaseSystem({
  scene,
  manager,
  cars,
  environment,
  computeGroundHeight,
  onToast,
  onBustedRespawn,
}) {
  const audio = createPoliceAudio();
  const wantedHudEl = document.getElementById('wanted-hud');
  const wantedBadgeEl = document.getElementById('wanted-badge');
  const wantedStarEls = Array.from(document.querySelectorAll('#wanted-stars .wanted-star'));
  const checkpointBannerEl = document.getElementById('police-checkpoint-banner');
  const bustedOverlayEl = document.getElementById('busted-overlay');
  const bustedSubEl = document.getElementById('busted-subtext');

  // Spawn dedicated Police Officer NPC using the rigged 3D officer model
  const officerActor = createPlayerCharacter(scene, manager, {
    id: 'police',
    name: 'Checkpoint Officer · KMP',
    modelUrl: './assets/player-police-officer.glb?v=v1',
  });

  // Spawn dedicated KMP Fortuner Police SUV right at Kaborkhana More checkpoint
  const baseFortunerCfg = CAR_FLEET_CONFIGS.find((c) => c.id === 'bd_police_escort_suv') || CAR_FLEET_CONFIGS[0];
  const fortunerGroundY = computeGroundHeight({ x: PATROL_CAR_HOME.x, y: 1.7, z: PATROL_CAR_HOME.z }) || 0;
  const patrolCar = createDrivableCar(scene, manager, {
    ...baseFortunerCfg,
    id: 'kmp_checkpoint_fortuner',
    name: 'KMP Police Fortuner',
    badge: 'KHULNA POLICE · CHECKPOINT UNIT',
    spawnPos: [PATROL_CAR_HOME.x, fortunerGroundY + 0.01, PATROL_CAR_HOME.z],
    spawnHeading: PATROL_CAR_HOME.heading,
    disableAutoLights: false,
  });
  patrolCar.state.headlightsMode = 1;
  patrolCar.setPoliceSirenMode?.('lights');
  if (Array.isArray(cars) && !cars.includes(patrolCar)) {
    cars.push(patrolCar);
  }

  // Roadside police cones marking Kaborkhana More checkpoint
  const propsGroup = new THREE.Group();
  propsGroup.name = 'KaborkhanaPoliceCheckpointProps';
  const coneSpots = [
    [-11.8, 115.6],
    [-16.4, 110.2],
  ];
  for (const [cx, cz] of coneSpots) {
    const cone = createTrafficConeMesh();
    const gy = computeGroundHeight({ x: cx, y: 1.7, z: cz }) || 0;
    cone.position.set(cx, gy, cz);
    propsGroup.add(cone);
  }
  scene.add(propsGroup);

  const officerPos = new THREE.Vector3(OFFICER_HOME.x, 1.68, OFFICER_HOME.z);
  const officerStartGroundY = computeGroundHeight(officerPos) || 0;
  officerPos.y = officerStartGroundY + 1.68;

  const state = {
    phase: 'patrol', // 'patrol' | 'cleared' | 'chasing' | 'evading' | 'busted'
    wantedStars: 0,
    officerInCar: false,
    officerYaw: OFFICER_HOME.heading,
    officerSpeed: 0,
    officerX: OFFICER_HOME.x,
    officerZ: OFFICER_HOME.z,
    officerY: officerStartGroundY + 1.68,
    enteredStopBubble: false,
    stopHoldTimer: 0,
    blowPastTimer: 0,
    clearCooldown: 0,
    boardingTimer: 0,
    chaseElapsed: 0,
    pinDownTimer: 0,
    outOfSightTimer: 0,
    evadeTimer: 0,
    bustedTimer: 0,
    bustedStage: 'none', // 'cuffing' | 'banner'
    stuckTimer: 0,
    stuckReverseTimer: 0,
    stuckSign: 1,
    whistlePlayedForStop: false,
    lastKnownX: 0,
    lastKnownZ: 0,
    bannerText: '',
    bannerCleared: false,
    sightRayTimer: 0,
    lastSightClear: true,
    bustedCamAngle: 0.45,
    playerTargetWristWorld: new THREE.Vector3(),
    checkpointPos: { ...CHECKPOINT_POS },
  };

  const _raycaster = new THREE.Raycaster();
  const _rayFrom = new THREE.Vector3();
  const _rayTo = new THREE.Vector3();
  const _rayDir = new THREE.Vector3();
  let occluderMeshesCache = null;

  function collectOccluderMeshes() {
    if (occluderMeshesCache) return occluderMeshesCache;
    const list = [];
    if (environment?.group) {
      environment.group.traverse((obj) => {
        if (!obj.isMesh || !obj.visible) return;
        const n = (obj.name || '').toLowerCase();
        if (n.includes('road') || n.includes('ground') || n.includes('water') || n.includes('grass') || n.includes('sky')) return;
        list.push(obj);
      });
    }
    occluderMeshesCache = list;
    return list;
  }

  function hasClearSight(fromX, fromZ, toX, toZ) {
    const dist = Math.hypot(toX - fromX, toZ - fromZ);
    if (dist < 26) return true;
    if (dist > 78) return false;
    state.sightRayTimer -= 0.016;
    if (state.sightRayTimer > 0) return state.lastSightClear;
    state.sightRayTimer = 0.22;

    const fromY = (computeGroundHeight({ x: fromX, y: 1.7, z: fromZ }) || 0) + 1.55;
    const toY = (computeGroundHeight({ x: toX, y: 1.7, z: toZ }) || 0) + 1.45;
    _rayFrom.set(fromX, fromY, fromZ);
    _rayTo.set(toX, toY, toZ);
    _rayDir.subVectors(_rayTo, _rayFrom);
    const len = _rayDir.length();
    if (len < 0.01) {
      state.lastSightClear = true;
      return true;
    }
    _rayDir.multiplyScalar(1 / len);
    _raycaster.set(_rayFrom, _rayDir);
    _raycaster.far = len - 1.2;

    const occluders = collectOccluderMeshes();
    const hits = occluders.length ? _raycaster.intersectObjects(occluders, false) : [];
    state.lastSightClear = hits.length === 0;
    return state.lastSightClear;
  }

  function syncHUD() {
    if (wantedHudEl) {
      const showWanted = state.wantedStars > 0 && state.phase !== 'busted';
      wantedHudEl.classList.toggle('hidden', !showWanted);
      wantedHudEl.classList.toggle('evading', state.phase === 'evading');
      for (const el of wantedStarEls) {
        const starIdx = Number(el.dataset.star || 0);
        el.classList.toggle('active', starIdx <= state.wantedStars);
      }
      if (wantedBadgeEl) {
        if (state.phase === 'evading') {
          const left = Math.max(1, Math.ceil(5.5 - state.evadeTimer));
          wantedBadgeEl.textContent = `BLINKING · পুলিশের চোখ এড়াচ্ছো (${left}s)`;
        } else {
          wantedBadgeEl.textContent = state.wantedStars >= 3
            ? 'HIGH PURSUIT · কেএমপি ফরচুনার ধাওয়া করছে'
            : 'POLICE CHASE · ফরচুনার পিছু নিয়েছে';
        }
      }
    }

    if (checkpointBannerEl) {
      const showBanner = Boolean(state.bannerText) && state.phase !== 'busted';
      checkpointBannerEl.classList.toggle('hidden', !showBanner);
      checkpointBannerEl.classList.toggle('is-cleared', state.bannerCleared);
      if (showBanner) {
        checkpointBannerEl.textContent = state.bannerText;
      }
    }

    if (bustedOverlayEl) {
      const showBusted = state.phase === 'busted' && state.bustedStage === 'banner';
      bustedOverlayEl.classList.toggle('hidden', !showBusted);
      if (bustedSubEl && showBusted) {
        bustedSubEl.textContent = 'পুলিশ তোমাকে হাতকড়া পরিয়ে গ্রেপ্তার করেছে!';
      }
    }
  }

  function resetCheckpointPatrol() {
    state.phase = 'patrol';
    state.wantedStars = 0;
    state.officerInCar = false;
    state.enteredStopBubble = false;
    state.stopHoldTimer = 0;
    state.blowPastTimer = 0;
    state.clearCooldown = 0;
    state.boardingTimer = 0;
    state.chaseElapsed = 0;
    state.pinDownTimer = 0;
    state.outOfSightTimer = 0;
    state.evadeTimer = 0;
    state.bustedTimer = 0;
    state.bustedStage = 'none';
    state.stuckTimer = 0;
    state.stuckReverseTimer = 0;
    state.whistlePlayedForStop = false;
    state.bannerText = '';
    state.bannerCleared = false;

    patrolCar.exitAICar?.();
    if (!patrolCar.state.driving) {
      const gy = computeGroundHeight({ x: PATROL_CAR_HOME.x, y: 1.7, z: PATROL_CAR_HOME.z }) || 0;
      patrolCar.spawnAt?.(PATROL_CAR_HOME.x, PATROL_CAR_HOME.z, PATROL_CAR_HOME.heading, gy);
    }
    patrolCar.state.headlightsMode = 1;
    patrolCar.setPoliceSirenMode?.('lights');

    const offGy = computeGroundHeight({ x: OFFICER_HOME.x, y: 1.7, z: OFFICER_HOME.z }) || 0;
    state.officerX = OFFICER_HOME.x;
    state.officerZ = OFFICER_HOME.z;
    state.officerY = offGy + 1.68;
    state.officerYaw = OFFICER_HOME.heading;
    state.officerSpeed = 0;
    syncHUD();
  }

  function startChase(reason = 'চেকপোস্ট না মেনে পালিয়েছ! পুলিশ ফরচুনার নিয়ে পিছু নিয়েছে!') {
    if (state.phase === 'chasing' || state.phase === 'busted') return;
    state.phase = 'chasing';
    state.wantedStars = Math.max(2, state.wantedStars);
    state.chaseElapsed = 0;
    state.outOfSightTimer = 0;
    state.evadeTimer = 0;
    state.pinDownTimer = 0;
    state.stuckTimer = 0;
    state.stuckReverseTimer = 0;
    state.bannerCleared = false;
    state.bannerText = '';

    patrolCar.ensureLoaded?.();
    // If player somehow sat in police Fortuner, eject them so police can chase!
    if (patrolCar.state.driving) {
      patrolCar.exitCar(officerPos);
    }
    const distToCar = Math.hypot(state.officerX - patrolCar.state.pos.x, state.officerZ - patrolCar.state.pos.z);
    if (distToCar < 14) {
      state.officerInCar = false;
      state.boardingTimer = 0.65;
    } else {
      state.officerInCar = true;
      state.boardingTimer = 0;
      patrolCar.enterAICar?.();
    }
    patrolCar.state.headlightsMode = 2;
    patrolCar.setPoliceSirenMode?.('wail');
    audio.playWhistle();
    onToast?.(`🚨 ${reason}`);
    syncHUD();
  }

  function triggerBusted(playerPos, playerCar, playerCharacter) {
    if (state.phase === 'busted') return;
    state.phase = 'busted';
    state.bustedTimer = 0;
    state.bustedStage = 'cuffing';
    state.bannerText = '';
    state.pinDownTimer = 0;
    state.officerInCar = false;

    if (playerCar && playerCar.state.driving) {
      playerCar.exitCar(playerPos);
    }
    patrolCar.setAIControl?.({ throttle: 0, brake: 1, steerInput: 0, handbrake: true });
    patrolCar.exitAICar?.();
    patrolCar.state.headlightsMode = 1;
    patrolCar.setPoliceSirenMode?.('lights');

    // Place officer right in front of the player to lock the handcuffs
    const py = computeGroundHeight(playerPos) || 0;
    playerPos.y = py + 1.68;
    const facing = playerCharacter?.state?.facingYaw ?? 0;
    const frontDist = 0.88;
    state.officerX = playerPos.x + Math.sin(facing) * frontDist;
    state.officerZ = playerPos.z + Math.cos(facing) * frontDist;
    state.officerY = (computeGroundHeight({ x: state.officerX, y: 1.7, z: state.officerZ }) || py) + 1.68;
    state.officerYaw = Math.atan2(playerPos.x - state.officerX, playerPos.z - state.officerZ);
    state.officerSpeed = 0;
    state.bustedCamAngle = facing + 0.55;

    audio.playHandcuffClick();
    syncHUD();
  }

  function drivePursuitFortuner(dt, targetX, targetZ, searchSlow = false) {
    const cx = patrolCar.state.pos.x;
    const cz = patrolCar.state.pos.z;
    const dx = targetX - cx;
    const dz = targetZ - cz;
    const dist = Math.hypot(dx, dz);

    const desiredYaw = Math.atan2(dx, dz);
    const angleDiff = wrapAngle(desiredYaw - patrolCar.state.heading);
    const absSpd = Math.abs(patrolCar.state.speed);

    // Stuck recovery
    if (state.stuckReverseTimer > 0) {
      state.stuckReverseTimer -= dt;
      patrolCar.setAIControl?.({
        throttle: 0,
        brake: 1.0,
        steerInput: state.stuckSign * -0.85,
        handbrake: false,
      });
      return;
    }

    if (dist > 6 && absSpd < 0.75) {
      state.stuckTimer += dt;
      if (state.stuckTimer > 1.35) {
        state.stuckTimer = 0;
        state.stuckReverseTimer = 0.85;
        state.stuckSign = angleDiff >= 0 ? 1 : -1;
        return;
      }
    } else {
      state.stuckTimer = 0;
    }

    // Tight turn-around if player slipped right behind patrol car
    if (Math.abs(angleDiff) > 2.25 && dist < 24 && patrolCar.state.speed > -4.0) {
      patrolCar.setAIControl?.({
        throttle: 0,
        brake: 1.0,
        steerInput: Math.sign(angleDiff || 1) * -0.95,
        handbrake: false,
      });
      return;
    }

    const steerInput = THREE.MathUtils.clamp(angleDiff * 1.85, -1, 1);
    const sharpTurn = Math.abs(angleDiff) > 0.95;
    let throttle = searchSlow ? 0.58 : 0.96;
    let brake = 0;

    if (sharpTurn && absSpd > 9) {
      throttle = 0.25;
      brake = 0.35;
    } else if (dist < 5.2 && absSpd > 6.5) {
      throttle = 0;
      brake = 0.85;
    } else if (dist < 3.6) {
      throttle = 0;
      brake = 1.0;
    }

    patrolCar.setAIControl?.({
      throttle,
      brake,
      steerInput,
      handbrake: false,
      shift: !searchSlow && !sharpTurn && dist > 18,
    });
  }

  function update(dt, {
    inStudio,
    selectedCharacterId,
    playerPos,
    playerSpeed,
    playerCar,
    playerCharacter,
    camera,
  }) {
    const showActors = !inStudio;
    if (patrolCar?.group && patrolCar.group.visible !== showActors) {
      patrolCar.group.visible = showActors;
    }
    propsGroup.visible = showActors;

    if (inStudio) {
      officerActor.update(dt, {
        position: officerPos,
        yaw: 0,
        speed: 0,
        grounded: true,
        hideMesh: true,
      });
      if (wantedHudEl) wantedHudEl.classList.add('hidden');
      if (checkpointBannerEl) checkpointBannerEl.classList.add('hidden');
      if (bustedOverlayEl) bustedOverlayEl.classList.add('hidden');
      return;
    }

    const px = playerPos.x;
    const pz = playerPos.z;
    const distPlayerToHome = Math.hypot(px - OFFICER_HOME.x, pz - OFFICER_HOME.z);
    const distPlayerToCar = Math.hypot(px - patrolCar.state.pos.x, pz - patrolCar.state.pos.z);
    const distPlayerToOfficer = Math.hypot(px - state.officerX, pz - state.officerZ);

    if (distPlayerToHome < 145 || distPlayerToCar < 145 || state.phase !== 'patrol') {
      patrolCar.ensureLoaded?.();
    }

    let officerPose = null;
    let officerEmote = null;
    let officerTargetWorld = null;

    if (state.phase === 'busted') {
      state.bustedTimer += dt;
      const py = computeGroundHeight(playerPos) || 0;
      playerPos.y = py + 1.68;

      if (playerCharacter) {
        const cuffX = (playerPos.x + state.officerX) * 0.5;
        const cuffZ = (playerPos.z + state.officerZ) * 0.5;
        state.playerTargetWristWorld.set(cuffX, py + 0.96, cuffZ);

        playerCharacter.update(dt, {
          position: playerPos,
          yaw: Math.atan2(playerPos.x - state.officerX, playerPos.z - state.officerZ),
          speed: 0,
          grounded: true,
          inStudio: false,
          hideMesh: false,
          customPose: 'handcuffed',
        });
      }

      if (state.bustedTimer < 1.25) {
        state.bustedStage = 'cuffing';
        officerPose = 'handcuffing';
        officerTargetWorld = state.playerTargetWristWorld;
      } else {
        if (state.bustedStage !== 'banner') {
          state.bustedStage = 'banner';
          audio.playBustedSting();
        }
        officerPose = null;
      }

      // Dramatic framing orbit looking at player & officer wearing steel handcuffs
      if (camera) {
        state.bustedCamAngle += dt * 0.28;
        const midX = (playerPos.x + state.officerX) * 0.5;
        const midZ = (playerPos.z + state.officerZ) * 0.5;
        const camDist = 3.15;
        camera.position.set(
          midX + Math.sin(state.bustedCamAngle) * camDist,
          py + 1.48,
          midZ + Math.cos(state.bustedCamAngle) * camDist,
        );
        camera.lookAt(midX, py + 1.05, midZ);
      }

      if (state.bustedTimer >= 4.4) {
        resetCheckpointPatrol();
        onBustedRespawn?.();
      }
    } else if (state.phase === 'chasing' || state.phase === 'evading') {
      state.chaseElapsed += dt;
      if (state.chaseElapsed > 12.0 && playerSpeed > 10.0 && state.wantedStars < 3) {
        state.wantedStars = 3;
      }

      // Boarding step when chase starts from checkpoint sidewalk
      if (state.boardingTimer > 0) {
        state.boardingTimer -= dt;
        const doorX = patrolCar.state.pos.x - Math.cos(patrolCar.state.heading) * 1.1;
        const doorZ = patrolCar.state.pos.z + Math.sin(patrolCar.state.heading) * 1.1;
        const dDoor = Math.hypot(doorX - state.officerX, doorZ - state.officerZ);
        if (dDoor > 0.35) {
          const step = Math.min(dDoor, 7.2 * dt);
          const dirX = (doorX - state.officerX) / dDoor;
          const dirZ = (doorZ - state.officerZ) / dDoor;
          state.officerX += dirX * step;
          state.officerZ += dirZ * step;
          state.officerYaw = Math.atan2(dirX, dirZ);
          state.officerSpeed = 6.2;
        }
        if (state.boardingTimer <= 0 || dDoor <= 0.5) {
          state.boardingTimer = 0;
          state.officerInCar = true;
          patrolCar.enterAICar?.();
          patrolCar.setPoliceSirenMode?.('wail');
        }
      } else if (!state.officerInCar) {
        // Officer chasing on foot after pulling up near on-foot player
        const dx = px - state.officerX;
        const dz = pz - state.officerZ;
        const dFoot = Math.hypot(dx, dz);
        if (playerCar && dFoot > 12.0) {
          // Player got back in a car -> get back into Fortuner!
          state.officerInCar = true;
          patrolCar.enterAICar?.();
          patrolCar.setPoliceSirenMode?.('wail');
        } else if (dFoot <= 1.85 && !playerCar) {
          triggerBusted(playerPos, playerCar, playerCharacter);
        } else {
          const runSpd = 6.6;
          const move = Math.min(Math.max(0, dFoot - 1.2), runSpd * dt);
          if (dFoot > 0.1) {
            state.officerX += (dx / dFoot) * move;
            state.officerZ += (dz / dFoot) * move;
            state.officerYaw = Math.atan2(dx, dz);
            state.officerSpeed = runSpd;
          }
          patrolCar.setAIControl?.({ throttle: 0, brake: 1, steerInput: 0, handbrake: true });
        }
      } else {
        // Driving the Fortuner in pursuit!
        state.officerX = patrolCar.state.pos.x;
        state.officerZ = patrolCar.state.pos.z;
        state.officerYaw = patrolCar.state.heading;
        state.officerSpeed = 0;

        if (state.phase === 'chasing') {
          state.lastKnownX = px;
          state.lastKnownZ = pz;
          drivePursuitFortuner(dt, px, pz, false);

          // On foot arrest handoff: Fortuner pulls close, officer steps out to cuff player
          if (!playerCar && distPlayerToCar <= 7.8 && Math.abs(patrolCar.state.speed) < 9.5) {
            state.officerInCar = false;
            patrolCar.setAIControl?.({ throttle: 0, brake: 1, steerInput: 0, handbrake: true });
            patrolCar.exitAICar?.();
            patrolCar.setPoliceSirenMode?.('lights');
            state.officerX = patrolCar.state.pos.x - Math.cos(patrolCar.state.heading) * 1.45;
            state.officerZ = patrolCar.state.pos.z + Math.sin(patrolCar.state.heading) * 1.45;
          } else if (playerCar && distPlayerToCar <= 7.2 && Math.abs(playerSpeed) <= 4.6) {
            state.pinDownTimer += dt;
            state.bannerCleared = false;
            state.bannerText = `⚠️ পুলিশ গাড়ি আটকে দিয়েছে! পালাও (${Math.min(100, Math.round((state.pinDownTimer / 1.15) * 100))}%)`;
            if (state.pinDownTimer >= 1.15) {
              triggerBusted(playerPos, playerCar, playerCharacter);
            }
          } else {
            state.pinDownTimer = Math.max(0, state.pinDownTimer - dt * 1.6);
            state.bannerText = '';
          }
        } else {
          // Evading phase: stars blink at top while police search last known spot
          drivePursuitFortuner(dt, state.lastKnownX, state.lastKnownZ, true);
          state.bannerText = '';
        }
      }

      // Line-of-sight & vanish detection ("player haraye jete pare... star gulo blink kore chole jabe")
      if (state.phase === 'chasing' || state.phase === 'evading') {
        const policeRefX = state.officerInCar ? patrolCar.state.pos.x : state.officerX;
        const policeRefZ = state.officerInCar ? patrolCar.state.pos.z : state.officerZ;
        const dPolice = Math.hypot(px - policeRefX, pz - policeRefZ);
        const visible = dPolice < 44 || (dPolice < 76 && hasClearSight(policeRefX, policeRefZ, px, pz));

        if (visible) {
          state.outOfSightTimer = 0;
          state.evadeTimer = 0;
          if (state.phase === 'evading') {
            state.phase = 'chasing';
            patrolCar.setPoliceSirenMode?.('wail');
          }
        } else {
          state.outOfSightTimer += dt;
          if (state.phase === 'chasing' && state.outOfSightTimer >= 2.2) {
            state.phase = 'evading';
            state.evadeTimer = 0;
            patrolCar.setPoliceSirenMode?.('lights');
            onToast?.('👀 পুলিশের দৃষ্টি এড়িয়েছ! লুকিয়ে থাকো — স্টার ব্লিঙ্ক করছে...');
          } else if (state.phase === 'evading') {
            state.evadeTimer += dt;
            if (state.evadeTimer >= 5.5) {
              audio.playClearChime();
              onToast?.('⭐ দারুণ! পুলিশের চোখ এড়িয়ে পালিয়েছ — ওয়ান্টেড ক্লিয়ার!');
              resetCheckpointPatrol();
            }
          }
        }
      }
    } else if (state.phase === 'cleared') {
      state.clearCooldown -= dt;
      officerEmote = state.clearCooldown > 14.2 ? 'greet' : null;
      state.officerYaw += wrapAngle(Math.atan2(px - state.officerX, pz - state.officerZ) - state.officerYaw) * Math.min(1, dt * 6);
      if (state.clearCooldown < 14.0) {
        state.bannerText = '';
      }
      if (state.clearCooldown <= 0 && distPlayerToHome > 34) {
        state.phase = 'patrol';
      }
    } else {
      // 'patrol' checkpoint at Kaborkhana More
      state.officerSpeed = 0;
      const dxHome = OFFICER_HOME.x - state.officerX;
      const dzHome = OFFICER_HOME.z - state.officerZ;
      if (Math.hypot(dxHome, dzHome) > 0.25) {
        state.officerX = OFFICER_HOME.x;
        state.officerZ = OFFICER_HOME.z;
      }

      if (patrolCar.state.driving) {
        startChase('পুলিশের ফরচুনার গাড়ি নেওয়ার চেষ্টা! ধাওয়া শুরু!');
      } else if (distPlayerToHome <= 34) {
        const aimYaw = Math.atan2(px - state.officerX, pz - state.officerZ);
        state.officerYaw += wrapAngle(aimYaw - state.officerYaw) * Math.min(1, dt * 6.5);

        officerPose = 'stop_signal';
        if (!state.whistlePlayedForStop && distPlayerToHome <= 25) {
          state.whistlePlayedForStop = true;
          audio.playWhistle();
        }
        if (distPlayerToHome <= 22) {
          state.enteredStopBubble = true;
        }

        // Ramming officer or racing fast straight through triggers immediate chase
        if (distPlayerToOfficer <= 1.45 && Math.abs(playerSpeed) > 5.0) {
          startChase('পুলিশ চেকপোস্টে ধাক্কা দিয়ে পালানোর চেষ্টা!');
        } else if (distPlayerToHome <= 18.5 && Math.abs(playerSpeed) <= 2.2) {
          state.stopHoldTimer += dt;
          state.blowPastTimer = 0;
          state.bannerCleared = false;
          state.bannerText = `✋ পুলিশ চেকিং চলছে... একটু দাঁড়ান (${Math.max(1, Math.ceil(1.2 - state.stopHoldTimer))}s)`;
          if (state.stopHoldTimer >= 1.2) {
            state.phase = 'cleared';
            state.clearCooldown = 18.0;
            state.stopHoldTimer = 0;
            state.enteredStopBubble = false;
            state.bannerCleared = true;
            state.bannerText = '✅ সব ঠিক আছে — পুলিশ ছেড়ে দিয়েছে! নিরাপদে যান।';
            audio.playClearChime();
            onToast?.('✅ পুলিশ চেকপোস্টে থেমেছ — ছেড়ে দেওয়া হলো!');
          }
        } else {
          state.stopHoldTimer = Math.max(0, state.stopHoldTimer - dt * 1.4);
          state.bannerCleared = false;
          state.bannerText = '✋ কবরখানা মোড় পুলিশ চেকপোস্ট! থামার সিগন্যাল — গাড়ি/হাঁটা থামান';

          if (distPlayerToHome <= 16.0 && Math.abs(playerSpeed) > 8.8) {
            state.blowPastTimer += dt;
          } else {
            state.blowPastTimer = Math.max(0, state.blowPastTimer - dt);
          }

          const fledOut = state.enteredStopBubble && distPlayerToHome > 23.0 && Math.abs(playerSpeed) > 4.2;
          const blastedThrough = state.blowPastTimer >= 0.72;
          if (fledOut || blastedThrough) {
            startChase('থামার সিগন্যাল অমান্য করে টান দিয়েছ! ফরচুনার নিয়ে পুলিশ ধাওয়া করছে!');
          }
        }
      } else {
        state.enteredStopBubble = false;
        state.stopHoldTimer = 0;
        state.blowPastTimer = 0;
        state.whistlePlayedForStop = false;
        state.bannerText = '';
        state.officerYaw += wrapAngle(OFFICER_HOME.heading - state.officerYaw) * Math.min(1, dt * 4);
      }
    }

    // Sync officer 3D actor mesh cleanly
    const offGround = computeGroundHeight({ x: state.officerX, y: 1.7, z: state.officerZ }) || 0;
    state.officerY = offGround + 1.68;
    officerPos.set(state.officerX, state.officerY, state.officerZ);

    officerActor.state.emote = officerEmote;
    officerActor.state.facingYaw = state.officerYaw;
    officerActor.update(dt, {
      position: officerPos,
      yaw: state.officerYaw + Math.PI,
      speed: state.officerSpeed,
      maxSpeed: 6.8,
      grounded: true,
      isSprinting: state.officerSpeed > 4.8,
      moveDirX: Math.sin(state.officerYaw),
      moveDirZ: Math.cos(state.officerYaw),
      inStudio: false,
      hideMesh: Boolean(state.officerInCar),
      customPose: officerPose,
      customTargetWorld: officerTargetWorld,
    });

    syncHUD();
  }

  function isPlayerLocked() {
    return state.phase === 'busted';
  }

  return {
    state,
    patrolCar,
    officerActor,
    checkpointPos: CHECKPOINT_POS,
    update,
    isPlayerLocked,
    resetCheckpointPatrol,
    triggerTestChase: () => startChase('টেস্ট ধাওয়া শুরু!'),
  };
}
