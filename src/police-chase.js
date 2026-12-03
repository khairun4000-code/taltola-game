import * as THREE from 'three';
import { createPlayerCharacter } from './character.js';
import { CAR_FLEET_CONFIGS, createDrivableCar } from './car.js';

// Two active KMP Police Checkpoints:
// 1. Inside City: Kaborkhana More (near Taltola House on Khan Jahan Ali Road)
// 2. Highway: Zero Point -> Rupsha Bridge Expressway right before ascending Rupsha Bridge ramp
const CHECKPOINT_SPECS = [
  {
    id: 'kaborkhana',
    labelBn: 'কবরখানা মোড় পুলিশ চেকপোস্ট',
    checkpointPos: { x: -9.9, z: 111.2 },
    carHome: { x: -14.8, z: 113.8, heading: 1.06 },
    officerHome: { x: -8.6, z: 111.6, heading: 1.06 },
    cones: [
      [-11.8, 115.6],
      [-16.4, 110.2],
    ],
    signPos: [-12.4, 116.2, 1.06],
    alertRadius: 34,
    stopRadius: 19,
    enterBubbleRadius: 22,
    fleeRadius: 24,
  },
  {
    id: 'rupsha_highway',
    labelBn: 'রূপসা ব্রিজ হাইওয়ে চেকপোস্ট (জিরো পয়েন্ট রোড)',
    checkpointPos: { x: 978.0, z: 763.8 },
    carHome: { x: 983.8, z: 764.8, heading: -1.55 },
    officerHome: { x: 976.8, z: 763.8, heading: -1.55 },
    cones: [
      [974.2, 766.6],
      [974.2, 761.8],
    ],
    signPos: [974.2, 767.4, -1.55],
    alertRadius: 44,
    stopRadius: 23,
    enterBubbleRadius: 27,
    fleeRadius: 29,
  },
];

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
    for (const f of [110, 146.83, 196]) {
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

let _signTex = null;
function getCheckpointSignTexture() {
  if (_signTex) return _signTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b1938';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(0, 230, 512, 26);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.fillStyle = '#facc15';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 46px "Manrope", Arial, sans-serif';
  ctx.fillText('POLICE CHECKPOST', 256, 95);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 38px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('পুলিশ চেকপোস্ট · থামুন', 256, 168);
  _signTex = new THREE.CanvasTexture(c);
  _signTex.colorSpace = THREE.SRGBColorSpace;
  return _signTex;
}

function createCheckpointSignMesh() {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });
  const boardMat = new THREE.MeshStandardMaterial({ map: getCheckpointSignTexture(), roughness: 0.4 });
  for (const sx of [-0.42, 0.42]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 8), metalMat);
    leg.position.set(sx, 0.675, 0);
    g.add(leg);
  }
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.05), boardMat);
  board.position.set(0, 1.06, 0);
  board.castShadow = true;
  g.add(board);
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

  const baseFortunerCfg = CAR_FLEET_CONFIGS.find((c) => c.id === 'bd_police_escort_suv') || CAR_FLEET_CONFIGS[0];

  function createPostUnit(spec) {
    const officerActor = createPlayerCharacter(scene, manager, {
      id: 'police',
      name: `Checkpoint Officer · ${spec.id}`,
      modelUrl: './assets/player-police-officer.glb?v=v1',
    });

    const carGroundY = computeGroundHeight({ x: spec.carHome.x, y: 1.7, z: spec.carHome.z }) || 0;
    const patrolCar = createDrivableCar(scene, manager, {
      ...baseFortunerCfg,
      id: `kmp_checkpoint_fortuner_${spec.id}`,
      name: 'KMP Police Fortuner',
      badge: 'KHULNA POLICE · CHECKPOINT UNIT',
      spawnPos: [spec.carHome.x, carGroundY + 0.01, spec.carHome.z],
      spawnHeading: spec.carHome.heading,
      disableAutoLights: false,
    });
    patrolCar.state.headlightsMode = 1;
    patrolCar.setPoliceSirenMode?.('lights');
    if (Array.isArray(cars) && !cars.includes(patrolCar)) {
      cars.push(patrolCar);
    }

    const propsGroup = new THREE.Group();
    propsGroup.name = `PoliceCheckpointProps_${spec.id}`;
    for (const [cx, cz] of spec.cones) {
      const cone = createTrafficConeMesh();
      const gy = computeGroundHeight({ x: cx, y: 1.7, z: cz }) || 0;
      cone.position.set(cx, gy, cz);
      propsGroup.add(cone);
    }
    if (spec.signPos) {
      const [sx, sz, sYaw] = spec.signPos;
      const sign = createCheckpointSignMesh();
      const sy = computeGroundHeight({ x: sx, y: 1.7, z: sz }) || 0;
      sign.position.set(sx, sy, sz);
      sign.rotation.y = sYaw;
      propsGroup.add(sign);
    }
    scene.add(propsGroup);

    const officerStartGy = computeGroundHeight({ x: spec.officerHome.x, y: 1.7, z: spec.officerHome.z }) || 0;
    const officerPos = new THREE.Vector3(spec.officerHome.x, officerStartGy + 1.68, spec.officerHome.z);

    return {
      spec,
      officerActor,
      patrolCar,
      propsGroup,
      officerPos,
      officerX: spec.officerHome.x,
      officerZ: spec.officerHome.z,
      officerY: officerStartGy + 1.68,
      officerYaw: spec.officerHome.heading,
      officerSpeed: 0,
      officerInCar: false,
      localPhase: 'patrol', // 'patrol' | 'cleared'
      enteredStopBubble: false,
      stopHoldTimer: 0,
      blowPastTimer: 0,
      clearCooldown: 0,
      whistlePlayedForStop: false,
      bannerText: '',
      bannerCleared: false,
    };
  }

  const units = CHECKPOINT_SPECS.map(createPostUnit);

  const state = {
    phase: 'patrol', // 'patrol' | 'chasing' | 'evading' | 'busted'
    wantedStars: 0,
    activeUnitId: null,
    boardingTimer: 0,
    chaseElapsed: 0,
    pinDownTimer: 0,
    outOfSightTimer: 0,
    evadeTimer: 0,
    bustedTimer: 0,
    bustedStage: 'none',
    stuckTimer: 0,
    stuckReverseTimer: 0,
    stuckSign: 1,
    lastKnownX: 0,
    lastKnownZ: 0,
    bannerText: '',
    bannerCleared: false,
    sightRayTimer: 0,
    lastSightClear: true,
    bustedCamAngle: 0.45,
    playerTargetWristWorld: new THREE.Vector3(),
    checkpointPositions: CHECKPOINT_SPECS.map((s) => ({ id: s.id, labelBn: s.labelBn, ...s.checkpointPos })),
  };

  let activeUnit = null;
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

  function resetUnitHome(unit) {
    unit.officerInCar = false;
    unit.localPhase = 'patrol';
    unit.enteredStopBubble = false;
    unit.stopHoldTimer = 0;
    unit.blowPastTimer = 0;
    unit.clearCooldown = 0;
    unit.whistlePlayedForStop = false;
    unit.bannerText = '';
    unit.bannerCleared = false;

    unit.patrolCar.exitAICar?.();
    if (!unit.patrolCar.state.driving) {
      const gy = computeGroundHeight({ x: unit.spec.carHome.x, y: 1.7, z: unit.spec.carHome.z }) || 0;
      unit.patrolCar.spawnAt?.(unit.spec.carHome.x, unit.spec.carHome.z, unit.spec.carHome.heading, gy);
    }
    unit.patrolCar.state.headlightsMode = 1;
    unit.patrolCar.setPoliceSirenMode?.('lights');

    const offGy = computeGroundHeight({ x: unit.spec.officerHome.x, y: 1.7, z: unit.spec.officerHome.z }) || 0;
    unit.officerX = unit.spec.officerHome.x;
    unit.officerZ = unit.spec.officerHome.z;
    unit.officerY = offGy + 1.68;
    unit.officerYaw = unit.spec.officerHome.heading;
    unit.officerSpeed = 0;
  }

  function resetCheckpointPatrol() {
    state.phase = 'patrol';
    state.wantedStars = 0;
    state.activeUnitId = null;
    activeUnit = null;
    state.boardingTimer = 0;
    state.chaseElapsed = 0;
    state.pinDownTimer = 0;
    state.outOfSightTimer = 0;
    state.evadeTimer = 0;
    state.bustedTimer = 0;
    state.bustedStage = 'none';
    state.stuckTimer = 0;
    state.stuckReverseTimer = 0;
    state.bannerText = '';
    state.bannerCleared = false;

    for (const u of units) {
      resetUnitHome(u);
    }
    syncHUD();
  }

  function startChase(unit, reason = 'চেকপোস্ট না মেনে পালিয়েছ! পুলিশ ফরচুনার নিয়ে পিছু নিয়েছে!') {
    if (state.phase === 'chasing' || state.phase === 'busted') return;
    activeUnit = unit || units[0];
    state.activeUnitId = activeUnit.spec.id;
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

    activeUnit.patrolCar.ensureLoaded?.();
    if (activeUnit.patrolCar.state.driving) {
      activeUnit.patrolCar.exitCar(activeUnit.officerPos);
    }
    const distToCar = Math.hypot(
      activeUnit.officerX - activeUnit.patrolCar.state.pos.x,
      activeUnit.officerZ - activeUnit.patrolCar.state.pos.z,
    );
    if (distToCar < 16) {
      activeUnit.officerInCar = false;
      state.boardingTimer = 0.65;
    } else {
      activeUnit.officerInCar = true;
      state.boardingTimer = 0;
      activeUnit.patrolCar.enterAICar?.();
    }
    activeUnit.patrolCar.state.headlightsMode = 2;
    activeUnit.patrolCar.setPoliceSirenMode?.('wail');
    audio.playWhistle();
    onToast?.(`🚨 ${reason}`);
    syncHUD();
  }

  function triggerBusted(unit, playerPos, playerCar, playerCharacter) {
    if (state.phase === 'busted') return;
    activeUnit = unit || activeUnit || units[0];
    state.activeUnitId = activeUnit.spec.id;
    state.phase = 'busted';
    state.bustedTimer = 0;
    state.bustedStage = 'cuffing';
    state.bannerText = '';
    state.pinDownTimer = 0;
    activeUnit.officerInCar = false;

    if (playerCar && playerCar.state.driving) {
      playerCar.exitCar(playerPos);
    }
    activeUnit.patrolCar.setAIControl?.({ throttle: 0, brake: 1, steerInput: 0, handbrake: true });
    activeUnit.patrolCar.exitAICar?.();
    activeUnit.patrolCar.state.headlightsMode = 1;
    activeUnit.patrolCar.setPoliceSirenMode?.('lights');

    const py = computeGroundHeight(playerPos) || 0;
    playerPos.y = py + 1.68;
    const facing = playerCharacter?.state?.facingYaw ?? 0;
    const frontDist = 0.88;
    activeUnit.officerX = playerPos.x + Math.sin(facing) * frontDist;
    activeUnit.officerZ = playerPos.z + Math.cos(facing) * frontDist;
    activeUnit.officerY = (computeGroundHeight({ x: activeUnit.officerX, y: 1.7, z: activeUnit.officerZ }) || py) + 1.68;
    activeUnit.officerYaw = Math.atan2(playerPos.x - activeUnit.officerX, playerPos.z - activeUnit.officerZ);
    activeUnit.officerSpeed = 0;
    state.bustedCamAngle = facing + 0.55;

    audio.playHandcuffClick();
    syncHUD();
  }

  function drivePursuitFortuner(unit, dt, targetX, targetZ, searchSlow = false) {
    const car = unit.patrolCar;
    const cx = car.state.pos.x;
    const cz = car.state.pos.z;
    const dx = targetX - cx;
    const dz = targetZ - cz;
    const dist = Math.hypot(dx, dz);

    const desiredYaw = Math.atan2(dx, dz);
    const angleDiff = wrapAngle(desiredYaw - car.state.heading);
    const absSpd = Math.abs(car.state.speed);

    if (state.stuckReverseTimer > 0) {
      state.stuckReverseTimer -= dt;
      car.setAIControl?.({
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

    if (Math.abs(angleDiff) > 2.25 && dist < 24 && car.state.speed > -4.0) {
      car.setAIControl?.({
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

    car.setAIControl?.({
      throttle,
      brake,
      steerInput,
      handbrake: false,
      shift: !searchSlow && !sharpTurn && dist > 18,
    });
  }

  function updateStationaryCheckpointUnit(unit, dt, px, pz, playerSpeed) {
    const { spec } = unit;
    const distHome = Math.hypot(px - spec.officerHome.x, pz - spec.officerHome.z);
    const distOfficer = Math.hypot(px - unit.officerX, pz - unit.officerZ);

    let officerPose = null;
    let officerEmote = null;

    if (unit.localPhase === 'cleared') {
      unit.clearCooldown -= dt;
      officerEmote = unit.clearCooldown > 14.2 ? 'greet' : null;
      unit.officerYaw += wrapAngle(Math.atan2(px - unit.officerX, pz - unit.officerZ) - unit.officerYaw) * Math.min(1, dt * 6);
      if (unit.clearCooldown < 14.0) {
        unit.bannerText = '';
      }
      if (unit.clearCooldown <= 0 && distHome > spec.alertRadius + 6) {
        unit.localPhase = 'patrol';
      }
    } else {
      unit.officerSpeed = 0;
      if (Math.hypot(spec.officerHome.x - unit.officerX, spec.officerHome.z - unit.officerZ) > 0.25) {
        unit.officerX = spec.officerHome.x;
        unit.officerZ = spec.officerHome.z;
      }

      if (unit.patrolCar.state.driving) {
        startChase(unit, 'পুলিশের ফরচুনার গাড়ি নেওয়ার চেষ্টা! ধাওয়া শুরু!');
      } else if (distHome <= spec.alertRadius) {
        const aimYaw = Math.atan2(px - unit.officerX, pz - unit.officerZ);
        unit.officerYaw += wrapAngle(aimYaw - unit.officerYaw) * Math.min(1, dt * 6.5);
        officerPose = 'stop_signal';

        if (!unit.whistlePlayedForStop && distHome <= spec.stopRadius + 6) {
          unit.whistlePlayedForStop = true;
          audio.playWhistle();
        }
        if (distHome <= spec.enterBubbleRadius) {
          unit.enteredStopBubble = true;
        }

        if (distOfficer <= 1.55 && Math.abs(playerSpeed) > 5.0) {
          startChase(unit, 'পুলিশ চেকপোস্টে ধাক্কা দিয়ে পালানোর চেষ্টা!');
        } else if (distHome <= spec.stopRadius && Math.abs(playerSpeed) <= 2.3) {
          unit.stopHoldTimer += dt;
          unit.blowPastTimer = 0;
          unit.bannerCleared = false;
          unit.bannerText = `✋ ${spec.labelBn}! চেকিং চলছে... (${Math.max(1, Math.ceil(1.2 - unit.stopHoldTimer))}s)`;
          if (unit.stopHoldTimer >= 1.2) {
            unit.localPhase = 'cleared';
            unit.clearCooldown = 18.0;
            unit.stopHoldTimer = 0;
            unit.enteredStopBubble = false;
            unit.bannerCleared = true;
            unit.bannerText = '✅ চেকিং ওকে — পুলিশ ছেড়ে দিয়েছে! নিরাপদে যান।';
            audio.playClearChime();
            onToast?.(`✅ ${spec.labelBn}-এ থেমেছ — ছেড়ে দেওয়া হলো!`);
          }
        } else {
          unit.stopHoldTimer = Math.max(0, unit.stopHoldTimer - dt * 1.4);
          unit.bannerCleared = false;
          unit.bannerText = `✋ ${spec.labelBn}! থামার সিগন্যাল — গাড়ি/হাঁটা থামান`;

          if (distHome <= spec.stopRadius - 1.5 && Math.abs(playerSpeed) > 8.2) {
            unit.blowPastTimer += dt;
          } else {
            unit.blowPastTimer = Math.max(0, unit.blowPastTimer - dt);
          }

          const fledOut = unit.enteredStopBubble && distHome > spec.fleeRadius && Math.abs(playerSpeed) > 4.2;
          const blastedThrough = unit.blowPastTimer >= 0.68;
          if (fledOut || blastedThrough) {
            startChase(unit, `${spec.labelBn}-এর সিগন্যাল অমান্য করে টান দিয়েছ! ফরচুনার নিয়ে পুলিশ ধাওয়া করছে!`);
          }
        }
      } else {
        unit.enteredStopBubble = false;
        unit.stopHoldTimer = 0;
        unit.blowPastTimer = 0;
        unit.whistlePlayedForStop = false;
        unit.bannerText = '';
        unit.officerYaw += wrapAngle(spec.officerHome.heading - unit.officerYaw) * Math.min(1, dt * 4);
      }
    }

    return { officerPose, officerEmote, distHome };
  }

  function syncUnitActorMesh(unit, dt, officerPose, officerEmote, officerTargetWorld) {
    const offGround = computeGroundHeight({ x: unit.officerX, y: 1.7, z: unit.officerZ }) || 0;
    unit.officerY = offGround + 1.68;
    unit.officerPos.set(unit.officerX, unit.officerY, unit.officerZ);

    unit.officerActor.state.emote = officerEmote;
    unit.officerActor.state.facingYaw = unit.officerYaw;
    unit.officerActor.update(dt, {
      position: unit.officerPos,
      yaw: unit.officerYaw + Math.PI,
      speed: unit.officerSpeed,
      maxSpeed: 6.8,
      grounded: true,
      isSprinting: unit.officerSpeed > 4.8,
      moveDirX: Math.sin(unit.officerYaw),
      moveDirZ: Math.cos(unit.officerYaw),
      inStudio: false,
      hideMesh: Boolean(unit.officerInCar),
      customPose: officerPose,
      customTargetWorld: officerTargetWorld,
    });
  }

  function update(dt, {
    inStudio,
    playerPos,
    playerSpeed,
    playerCar,
    playerCharacter,
    camera,
  }) {
    const showActors = !inStudio;
    for (const unit of units) {
      if (unit.patrolCar?.group && unit.patrolCar.group.visible !== showActors) {
        unit.patrolCar.group.visible = showActors;
      }
      unit.propsGroup.visible = showActors;
    }

    if (inStudio) {
      for (const unit of units) {
        unit.officerActor.update(dt, {
          position: unit.officerPos,
          yaw: 0,
          speed: 0,
          grounded: true,
          hideMesh: true,
        });
      }
      if (wantedHudEl) wantedHudEl.classList.add('hidden');
      if (checkpointBannerEl) checkpointBannerEl.classList.add('hidden');
      if (bustedOverlayEl) bustedOverlayEl.classList.add('hidden');
      return;
    }

    const px = playerPos.x;
    const pz = playerPos.z;

    for (const unit of units) {
      const dHome = Math.hypot(px - unit.spec.checkpointPos.x, pz - unit.spec.checkpointPos.z);
      const dCar = Math.hypot(px - unit.patrolCar.state.pos.x, pz - unit.patrolCar.state.pos.z);
      if (dHome < 165 || dCar < 165 || unit === activeUnit) {
        unit.patrolCar.ensureLoaded?.();
      }
    }

    if (state.phase === 'busted' && activeUnit) {
      const unit = activeUnit;
      state.bustedTimer += dt;
      const py = computeGroundHeight(playerPos) || 0;
      playerPos.y = py + 1.68;

      if (playerCharacter) {
        const cuffX = (playerPos.x + unit.officerX) * 0.5;
        const cuffZ = (playerPos.z + unit.officerZ) * 0.5;
        state.playerTargetWristWorld.set(cuffX, py + 0.96, cuffZ);

        playerCharacter.update(dt, {
          position: playerPos,
          yaw: Math.atan2(playerPos.x - unit.officerX, playerPos.z - unit.officerZ),
          speed: 0,
          grounded: true,
          inStudio: false,
          hideMesh: false,
          customPose: 'handcuffed',
        });
      }

      let officerPose = null;
      let officerTargetWorld = null;
      if (state.bustedTimer < 1.25) {
        state.bustedStage = 'cuffing';
        officerPose = 'handcuffing';
        officerTargetWorld = state.playerTargetWristWorld;
      } else {
        if (state.bustedStage !== 'banner') {
          state.bustedStage = 'banner';
          audio.playBustedSting();
        }
      }

      if (camera) {
        state.bustedCamAngle += dt * 0.28;
        const midX = (playerPos.x + unit.officerX) * 0.5;
        const midZ = (playerPos.z + unit.officerZ) * 0.5;
        const camDist = 3.15;
        camera.position.set(
          midX + Math.sin(state.bustedCamAngle) * camDist,
          py + 1.48,
          midZ + Math.cos(state.bustedCamAngle) * camDist,
        );
        camera.lookAt(midX, py + 1.05, midZ);
      }

      for (const u of units) {
        if (u === unit) {
          syncUnitActorMesh(u, dt, officerPose, null, officerTargetWorld);
        } else {
          syncUnitActorMesh(u, dt, null, null, null);
        }
      }

      if (state.bustedTimer >= 4.4) {
        const bustedAtUnit = unit;
        resetCheckpointPatrol();
        onBustedRespawn?.(bustedAtUnit.spec.id);
      }
      syncHUD();
      return;
    }

    if ((state.phase === 'chasing' || state.phase === 'evading') && activeUnit) {
      const unit = activeUnit;
      const distPlayerToCar = Math.hypot(px - unit.patrolCar.state.pos.x, pz - unit.patrolCar.state.pos.z);

      state.chaseElapsed += dt;
      if (state.chaseElapsed > 12.0 && playerSpeed > 10.0 && state.wantedStars < 3) {
        state.wantedStars = 3;
      }

      if (state.boardingTimer > 0) {
        state.boardingTimer -= dt;
        const doorX = unit.patrolCar.state.pos.x - Math.cos(unit.patrolCar.state.heading) * 1.1;
        const doorZ = unit.patrolCar.state.pos.z + Math.sin(unit.patrolCar.state.heading) * 1.1;
        const dDoor = Math.hypot(doorX - unit.officerX, doorZ - unit.officerZ);
        if (dDoor > 0.35) {
          const step = Math.min(dDoor, 7.2 * dt);
          const dirX = (doorX - unit.officerX) / dDoor;
          const dirZ = (doorZ - unit.officerZ) / dDoor;
          unit.officerX += dirX * step;
          unit.officerZ += dirZ * step;
          unit.officerYaw = Math.atan2(dirX, dirZ);
          unit.officerSpeed = 6.2;
        }
        if (state.boardingTimer <= 0 || dDoor <= 0.5) {
          state.boardingTimer = 0;
          unit.officerInCar = true;
          unit.patrolCar.enterAICar?.();
          unit.patrolCar.setPoliceSirenMode?.('wail');
        }
      } else if (!unit.officerInCar) {
        const dx = px - unit.officerX;
        const dz = pz - unit.officerZ;
        const dFoot = Math.hypot(dx, dz);
        if (playerCar && dFoot > 12.0) {
          unit.officerInCar = true;
          unit.patrolCar.enterAICar?.();
          unit.patrolCar.setPoliceSirenMode?.('wail');
        } else if (dFoot <= 1.85 && !playerCar) {
          triggerBusted(unit, playerPos, playerCar, playerCharacter);
          return;
        } else {
          const runSpd = 6.6;
          const move = Math.min(Math.max(0, dFoot - 1.2), runSpd * dt);
          if (dFoot > 0.1) {
            unit.officerX += (dx / dFoot) * move;
            unit.officerZ += (dz / dFoot) * move;
            unit.officerYaw = Math.atan2(dx, dz);
            unit.officerSpeed = runSpd;
          }
          unit.patrolCar.setAIControl?.({ throttle: 0, brake: 1, steerInput: 0, handbrake: true });
        }
      } else {
        unit.officerX = unit.patrolCar.state.pos.x;
        unit.officerZ = unit.patrolCar.state.pos.z;
        unit.officerYaw = unit.patrolCar.state.heading;
        unit.officerSpeed = 0;

        if (state.phase === 'chasing') {
          state.lastKnownX = px;
          state.lastKnownZ = pz;
          drivePursuitFortuner(unit, dt, px, pz, false);

          if (!playerCar && distPlayerToCar <= 7.8 && Math.abs(unit.patrolCar.state.speed) < 9.5) {
            unit.officerInCar = false;
            unit.patrolCar.setAIControl?.({ throttle: 0, brake: 1, steerInput: 0, handbrake: true });
            unit.patrolCar.exitAICar?.();
            unit.patrolCar.setPoliceSirenMode?.('lights');
            unit.officerX = unit.patrolCar.state.pos.x - Math.cos(unit.patrolCar.state.heading) * 1.45;
            unit.officerZ = unit.patrolCar.state.pos.z + Math.sin(unit.patrolCar.state.heading) * 1.45;
          } else if (playerCar && distPlayerToCar <= 7.2 && Math.abs(playerSpeed) <= 4.6) {
            state.pinDownTimer += dt;
            state.bannerCleared = false;
            state.bannerText = `⚠️ পুলিশ গাড়ি আটকে দিয়েছে! পালাও (${Math.min(100, Math.round((state.pinDownTimer / 1.15) * 100))}%)`;
            if (state.pinDownTimer >= 1.15) {
              triggerBusted(unit, playerPos, playerCar, playerCharacter);
              return;
            }
          } else {
            state.pinDownTimer = Math.max(0, state.pinDownTimer - dt * 1.6);
            state.bannerText = '';
          }
        } else {
          drivePursuitFortuner(unit, dt, state.lastKnownX, state.lastKnownZ, true);
          state.bannerText = '';
        }
      }

      if (state.phase === 'chasing' || state.phase === 'evading') {
        const policeRefX = unit.officerInCar ? unit.patrolCar.state.pos.x : unit.officerX;
        const policeRefZ = unit.officerInCar ? unit.patrolCar.state.pos.z : unit.officerZ;
        const dPolice = Math.hypot(px - policeRefX, pz - policeRefZ);
        const visible = dPolice < 44 || (dPolice < 76 && hasClearSight(policeRefX, policeRefZ, px, pz));

        if (visible) {
          state.outOfSightTimer = 0;
          state.evadeTimer = 0;
          if (state.phase === 'evading') {
            state.phase = 'chasing';
            unit.patrolCar.setPoliceSirenMode?.('wail');
          }
        } else {
          state.outOfSightTimer += dt;
          if (state.phase === 'chasing' && state.outOfSightTimer >= 2.2) {
            state.phase = 'evading';
            state.evadeTimer = 0;
            unit.patrolCar.setPoliceSirenMode?.('lights');
            onToast?.('👀 পুলিশের দৃষ্টি এড়িয়েছ! লুকিয়ে থাকো — স্টার ব্লিঙ্ক করছে...');
          } else if (state.phase === 'evading') {
            state.evadeTimer += dt;
            if (state.evadeTimer >= 5.5) {
              audio.playClearChime();
              onToast?.('⭐ দারুণ! পুলিশের চোখ এড়িয়ে পালিয়েছ — ওয়ান্টেড ক্লিয়ার!');
              resetCheckpointPatrol();
              return;
            }
          }
        }
      }

      for (const u of units) {
        if (u === unit) {
          syncUnitActorMesh(u, dt, null, null, null);
        } else {
          const idleRes = updateStationaryCheckpointUnit(u, dt, px, pz, playerSpeed);
          syncUnitActorMesh(u, dt, idleRes.officerPose, idleRes.officerEmote, null);
        }
      }
      syncHUD();
      return;
    }

    // Patrol / stationary phase: both city & highway checkpoints independently watch traffic
    let bestBannerText = '';
    let bestBannerCleared = false;
    let bestBannerDist = Infinity;

    for (const u of units) {
      const res = updateStationaryCheckpointUnit(u, dt, px, pz, playerSpeed);
      syncUnitActorMesh(u, dt, res.officerPose, res.officerEmote, null);
      if (state.phase !== 'patrol') return;
      if (u.bannerText && res.distHome < bestBannerDist) {
        bestBannerDist = res.distHome;
        bestBannerText = u.bannerText;
        bestBannerCleared = u.bannerCleared;
      }
    }

    state.bannerText = bestBannerText;
    state.bannerCleared = bestBannerCleared;
    syncHUD();
  }

  function isPlayerLocked() {
    return state.phase === 'busted';
  }

  return {
    state,
    units,
    patrolCar: units[0].patrolCar,
    officerActor: units[0].officerActor,
    checkpointPos: CHECKPOINT_SPECS[0].checkpointPos,
    checkpointPositions: state.checkpointPositions,
    update,
    isPlayerLocked,
    resetCheckpointPatrol,
    triggerTestChase: (unitId = 'kaborkhana') => {
      const target = units.find((u) => u.spec.id === unitId) || units[0];
      startChase(target, 'টেস্ট ধাওয়া শুরু!');
    },
  };
}
