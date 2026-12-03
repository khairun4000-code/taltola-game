import * as THREE from 'three';
import { createPlayerCharacter } from './character.js';
import { CAR_FLEET_CONFIGS, createDrivableCar } from './car.js';

// Three active KMP Police Checkpoints:
// 1. Inside City: Khulna New Market Front Gate Intersection
// 2. Highway (Rupsha Bridge Approach): North/Opposite carriageway (z < 759.8) before ascending Rupsha Bridge
// 3. Highway (Before Zero Point): South/Opposite carriageway (z > 770.0) approaching Zero Point
const CHECKPOINT_SPECS = [
  {
    id: 'new_market',
    labelBn: 'নিউ মার্কেট পুলিশ চেকপোস্ট',
    checkpointPos: { x: -885.0, z: -1012.0 },
    carHome: { x: -892.5, z: -1013.8, heading: 1.56 },
    officerHome: { x: -890.5, z: -1016.2, heading: 0.28 },
    roadCenterPos: { x: -885.4, z: -1011.6 },
    cones: [
      [-889.0, -1015.4],
      [-882.2, -1015.4],
    ],
    signPos: [-891.2, -1016.6, 0.28],
    detectRadius: 62,
    alertRadius: 42,
    stopRadius: 21,
    enterBubbleRadius: 24,
    fleeRadius: 26,
    sameSide: () => true,
  },
  {
    id: 'rupsha_highway',
    labelBn: 'রূপসা ব্রিজ হাইওয়ে চেকপোস্ট',
    checkpointPos: { x: 966.0, z: 755.2 },
    carHome: { x: 974.5, z: 752.6, heading: -1.55 },
    officerHome: { x: 968.5, z: 752.8, heading: -1.55 },
    roadCenterPos: { x: 965.5, z: 755.2 },
    cones: [
      [963.2, 752.4],
      [963.2, 757.8],
    ],
    signPos: [965.2, 751.8, -1.55],
    detectRadius: 86,
    alertRadius: 52,
    stopRadius: 24,
    enterBubbleRadius: 28,
    fleeRadius: 32,
    // Strictly stays on North carriageway (z <= 759.8) — NEVER crosses the brick median to opposite side!
    sameSide: (_px, pz) => pz <= 759.8,
  },
  {
    id: 'zero_point_highway',
    labelBn: 'জিরো পয়েন্ট হাইওয়ে পুলিশ চেকপোস্ট',
    checkpointPos: { x: -1053.0, z: 774.6 },
    carHome: { x: -1061.5, z: 777.2, heading: 1.57 },
    officerHome: { x: -1055.5, z: 777.0, heading: 1.57 },
    roadCenterPos: { x: -1052.5, z: 774.6 },
    cones: [
      [-1050.2, 777.4],
      [-1050.2, 772.0],
    ],
    signPos: [-1052.2, 778.0, 1.57],
    detectRadius: 86,
    alertRadius: 52,
    stopRadius: 24,
    enterBubbleRadius: 28,
    fleeRadius: 32,
    // Strictly stays on South carriageway (z >= 770.0) — NEVER crosses the brick median to opposite side!
    sameSide: (_px, pz) => pz >= 770.0,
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

  function playHandcuffRatchet() {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime;
    // Crisp multi-tooth steel handcuff ratchet & lock clicks
    const clicks = [0.0, 0.07, 0.14, 0.28, 0.36, 0.52];
    for (let i = 0; i < clicks.length; i++) {
      const offset = clicks[i];
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = i === clicks.length - 1 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(2350 + (i % 3) * 320, now + offset);
      osc.frequency.exponentialRampToValueAtTime(620, now + offset + 0.045);
      gain.gain.setValueAtTime(0.14, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    }
  }

  function playRadioSquawkAndSting() {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime;
    // Police radio PTT beep
    const beep = ac.createOscillator();
    const bGain = ac.createGain();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(1580, now);
    beep.frequency.setValueAtTime(1240, now + 0.06);
    bGain.gain.setValueAtTime(0.065, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    beep.connect(bGain).connect(ac.destination);
    beep.start(now);
    beep.stop(now + 0.15);

    // Deep dramatic BUSTED bass chord
    for (const f of [98, 146.83, 196]) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + 0.08);
      osc.frequency.exponentialRampToValueAtTime(f * 0.74, now + 1.35);
      gain.gain.setValueAtTime(0.07, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + 0.08);
      osc.stop(now + 1.42);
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

  return { playWhistle, playHandcuffRatchet, playRadioSquawkAndSting, playClearChime };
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
    phase: 'patrol', // 'patrol' | 'chasing' | 'evading' | 'intercept_block' | 'busted'
    wantedStars: 0,
    activeUnitId: null,
    boardingTimer: 0,
    chaseElapsed: 0,
    interceptTimer: 0,
    outOfSightTimer: 0,
    evadeTimer: 0,
    bustedTimer: 0,
    cuffProgress: 0,
    officerReadyBehind: false,
    ratchetSoundPlayed: false,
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
    bustedCamAngle: 0,
    bustedLockedFacing: 0,
    playerTrail: [],
    avoidBias: 0,
    whiskerTimer: 0,
    playerTargetWristWorld: new THREE.Vector3(),
    camSmoothPos: new THREE.Vector3(),
    camSmoothLook: new THREE.Vector3(),
    camInitialized: false,
    checkpointPositions: CHECKPOINT_SPECS.map((s) => ({ id: s.id, labelBn: s.labelBn, ...s.checkpointPos })),
  };

  let activeUnit = null;
  const _raycaster = new THREE.Raycaster();
  const _rayFrom = new THREE.Vector3();
  const _rayTo = new THREE.Vector3();
  const _rayDir = new THREE.Vector3();
  const _wristL = new THREE.Vector3();
  const _wristR = new THREE.Vector3();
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
    if (dist < 42) return true;
    if (dist > 195) return false;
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

  function computeForwardAvoidanceBias(car) {
    state.whiskerTimer -= 0.016;
    if (state.whiskerTimer > 0) return state.avoidBias;
    state.whiskerTimer = 0.14;

    const cx = car.state.pos.x;
    const cy = car.state.pos.y + 0.95;
    const cz = car.state.pos.z;
    const h = car.state.heading;
    const occluders = collectOccluderMeshes();
    if (!occluders.length) {
      state.avoidBias = 0;
      return 0;
    }

    const probeAngles = [-0.72, -0.34, 0, 0.34, 0.72];
    const probeRange = 22.0;
    let bias = 0;

    for (const offset of probeAngles) {
      const a = h + offset;
      _rayFrom.set(cx, cy, cz);
      _rayDir.set(Math.sin(a), 0, Math.cos(a));
      _raycaster.set(_rayFrom, _rayDir);
      _raycaster.far = probeRange;
      const hits = _raycaster.intersectObjects(occluders, false);
      if (hits.length > 0 && hits[0].distance < probeRange) {
        const weight = (probeRange - hits[0].distance) / probeRange;
        if (Math.abs(offset) < 0.05) {
          bias += state.stuckSign * 0.75 * weight;
        } else {
          bias += -Math.sign(offset) * 0.95 * weight;
        }
      }
    }

    state.avoidBias = THREE.MathUtils.clamp(bias, -1.0, 1.0);
    return state.avoidBias;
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
          const left = Math.max(1, Math.ceil(8.5 - state.evadeTimer));
          wantedBadgeEl.textContent = `EVADING · ${left}s`;
        } else {
          wantedBadgeEl.textContent = state.wantedStars >= 3 ? 'PURSUIT ★★★' : 'POLICE CHASE';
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
        bustedSubEl.textContent = 'পুলিশ পেছন থেকে হাতকড়া পরিয়ে গ্রেপ্তার করেছে!';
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
    state.interceptTimer = 0;
    state.outOfSightTimer = 0;
    state.evadeTimer = 0;
    state.bustedTimer = 0;
    state.cuffProgress = 0;
    state.officerReadyBehind = false;
    state.ratchetSoundPlayed = false;
    state.camInitialized = false;
    state.bustedStage = 'none';
    state.stuckTimer = 0;
    state.stuckReverseTimer = 0;
    state.playerTrail.length = 0;
    state.avoidBias = 0;
    state.bannerText = '';
    state.bannerCleared = false;

    for (const u of units) {
      resetUnitHome(u);
    }
    syncHUD();
  }

  function startChase(unit, playerPos, reason = 'থামার সিগন্যাল অমান্য করেছ! ফরচুনার নিয়ে পুলিশ ধাওয়া করছে!') {
    if (state.phase === 'chasing' || state.phase === 'intercept_block' || state.phase === 'busted') return;
    activeUnit = unit || units[0];
    state.activeUnitId = activeUnit.spec.id;
    state.phase = 'chasing';
    state.wantedStars = Math.max(2, state.wantedStars);
    state.chaseElapsed = 0;
    state.interceptTimer = 0;
    state.outOfSightTimer = 0;
    state.evadeTimer = 0;
    state.stuckTimer = 0;
    state.stuckReverseTimer = 0;
    state.avoidBias = 0;
    state.bannerCleared = false;
    state.bannerText = '';
    state.playerTrail = playerPos ? [{ x: playerPos.x, z: playerPos.z }] : [];

    activeUnit.patrolCar.ensureLoaded?.();
    if (activeUnit.patrolCar.state.driving) {
      activeUnit.patrolCar.exitCar(activeUnit.officerPos);
    }
    const distToCar = Math.hypot(
      activeUnit.officerX - activeUnit.patrolCar.state.pos.x,
      activeUnit.officerZ - activeUnit.patrolCar.state.pos.z,
    );
    if (distToCar < 18) {
      activeUnit.officerInCar = false;
      state.boardingTimer = 0.35;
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

  function startFrontBlockIntercept(unit) {
    if (state.phase === 'intercept_block' || state.phase === 'busted') return;
    activeUnit = unit || activeUnit || units[0];
    state.phase = 'intercept_block';
    state.interceptTimer = 0;
    state.bannerText = '';
    activeUnit.patrolCar.pulsePoliceYelp?.(900);
  }

  function triggerBusted(unit, playerPos, playerCar, playerCharacter, fromCarBlock = false) {
    if (state.phase === 'busted') return;
    activeUnit = unit || activeUnit || units[0];
    state.activeUnitId = activeUnit.spec.id;
    state.phase = 'busted';
    state.bustedTimer = 0;
    state.cuffProgress = 0;
    state.bustedStage = 'cuffing';
    state.bannerText = '';
    state.ratchetSoundPlayed = false;
    state.camInitialized = false;

    let facing = playerCharacter?.state?.facingYaw ?? 0;
    if (playerCar && playerCar.state.driving) {
      facing = playerCar.state.heading;
      // Park police Fortuner angled directly across the front of the player's car ("fast samne jeye daraya porbe")
      if (fromCarBlock) {
        const blockDist = (playerCar.state.halfLength || 2.3) + 2.45;
        const bx = playerCar.state.pos.x + Math.sin(facing) * blockDist;
        const bz = playerCar.state.pos.z + Math.cos(facing) * blockDist;
        const bGy = computeGroundHeight({ x: bx, y: 1.7, z: bz }) || playerCar.state.pos.y;
        activeUnit.patrolCar.spawnAt?.(bx, bz, facing + 1.18, bGy);
      }
      playerCar.exitCar(playerPos);
    }

    activeUnit.patrolCar.setAIControl?.({ throttle: 0, brake: 1, steerInput: 0, handbrake: true });
    activeUnit.patrolCar.exitAICar?.();
    activeUnit.patrolCar.state.speed = 0;
    activeUnit.patrolCar.state.headlightsMode = 2;
    activeUnit.patrolCar.setPoliceSirenMode?.('lights');

    const py = computeGroundHeight(playerPos) || 0;
    playerPos.y = py + 1.68;
    state.bustedLockedFacing = facing;

    if (activeUnit.officerInCar || fromCarBlock) {
      // Officer hops out of the blocking Fortuner door and sprints closely behind the player!
      activeUnit.officerInCar = false;
      const carH = activeUnit.patrolCar.state.heading;
      activeUnit.officerX = activeUnit.patrolCar.state.pos.x - Math.cos(carH) * 1.35;
      activeUnit.officerZ = activeUnit.patrolCar.state.pos.z + Math.sin(carH) * 1.35;
      state.officerReadyBehind = false;
    } else {
      activeUnit.officerInCar = false;
      state.officerReadyBehind = false;
    }

    activeUnit.officerY = (computeGroundHeight({ x: activeUnit.officerX, y: 1.7, z: activeUnit.officerZ }) || py) + 1.68;
    activeUnit.officerYaw = Math.atan2(playerPos.x - activeUnit.officerX, playerPos.z - activeUnit.officerZ);
    state.bustedCamAngle = facing + Math.PI + 0.62;
    syncHUD();
  }

  function recordPlayerBreadcrumb(px, pz) {
    const trail = state.playerTrail;
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(px - last.x, pz - last.z) >= 8.5) {
      trail.push({ x: px, z: pz });
      if (trail.length > 48) trail.shift();
    }
  }

  function pickPursuitTarget(unit, px, pz) {
    const cx = unit.patrolCar.state.pos.x;
    const cz = unit.patrolCar.state.pos.z;
    const distDirect = Math.hypot(px - cx, pz - cz);

    while (state.playerTrail.length > 0) {
      const wp = state.playerTrail[0];
      if (Math.hypot(wp.x - cx, wp.z - cz) < 11.5) {
        state.playerTrail.shift();
      } else {
        break;
      }
    }

    if (distDirect <= 32 && hasClearSight(cx, cz, px, pz)) {
      return { x: px, z: pz, distToPlayer: distDirect };
    }
    if (state.playerTrail.length > 0) {
      return { x: state.playerTrail[0].x, z: state.playerTrail[0].z, distToPlayer: distDirect };
    }
    return { x: px, z: pz, distToPlayer: distDirect };
  }

  function drivePursuitFortuner(unit, dt, targetX, targetZ, distToPlayer, searchSlow = false) {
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
        steerInput: state.stuckSign * -0.9,
        handbrake: false,
        pursuitBoost: true,
      });
      return;
    }

    if (distToPlayer > 6.5 && absSpd < 1.1) {
      state.stuckTimer += dt;
      if (state.stuckTimer > 0.85) {
        state.stuckTimer = 0;
        state.stuckReverseTimer = 0.68;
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
        pursuitBoost: true,
      });
      return;
    }

    const avoidBias = computeForwardAvoidanceBias(car);
    const steerInput = THREE.MathUtils.clamp(angleDiff * 1.95 + avoidBias * 0.72, -1, 1);
    const sharpTurn = Math.abs(angleDiff) > 0.98;
    let throttle = searchSlow ? 0.65 : 1.0;
    let brake = 0;

    if (sharpTurn && absSpd > 14) {
      throttle = 0.48;
      brake = 0.22;
    } else if (distToPlayer < 4.2 && absSpd > 9.5) {
      throttle = 0;
      brake = 0.75;
    }

    car.setAIControl?.({
      throttle,
      brake,
      steerInput,
      handbrake: false,
      shift: !searchSlow,
      pursuitBoost: !searchSlow,
    });
  }

  function updateStationaryCheckpointUnit(unit, dt, px, pz, playerPos, playerSpeed) {
    const { spec } = unit;
    const distHome = Math.hypot(px - spec.checkpointPos.x, pz - spec.checkpointPos.z);
    const distOfficer = Math.hypot(px - unit.officerX, pz - unit.officerZ);
    const onMySide = spec.sameSide ? spec.sameSide(px, pz) : true;

    let officerPose = null;
    let officerEmote = null;

    const moveOfficerToward = (tx, tz, moveSpd, targetYaw) => {
      const dx = tx - unit.officerX;
      const dz = tz - unit.officerZ;
      const d = Math.hypot(dx, dz);
      if (d > 0.26) {
        const step = Math.min(d, moveSpd * dt);
        unit.officerX += (dx / d) * step;
        unit.officerZ += (dz / d) * step;
        unit.officerSpeed = moveSpd;
      } else {
        unit.officerX = tx;
        unit.officerZ = tz;
        unit.officerSpeed = 0;
      }
      unit.officerYaw += wrapAngle(targetYaw - unit.officerYaw) * Math.min(1, dt * 6.5);
    };

    if (unit.localPhase === 'cleared') {
      unit.clearCooldown -= dt;
      officerEmote = unit.clearCooldown > 14.4 ? 'greet' : null;
      if (unit.clearCooldown < 14.0) {
        unit.bannerText = '';
        moveOfficerToward(spec.officerHome.x, spec.officerHome.z, 2.0, spec.officerHome.heading);
      } else {
        unit.officerSpeed = 0;
        const aimYaw = Math.atan2(px - unit.officerX, pz - unit.officerZ);
        unit.officerYaw += wrapAngle(aimYaw - unit.officerYaw) * Math.min(1, dt * 6);
      }
      if (unit.clearCooldown <= 0 && distHome > spec.detectRadius + 6) {
        unit.localPhase = 'patrol';
      }
    } else if (unit.patrolCar.state.driving) {
      startChase(unit, playerPos, 'পুলিশের ফরচুনার গাড়ি নেওয়ার চেষ্টা! ধাওয়া শুরু!');
    } else if (onMySide && distHome <= spec.detectRadius) {
      // Player approaching on THIS officer's side of the road -> walk only to middle of THIS lane, never crossing median!
      const aimYaw = Math.atan2(px - unit.officerX, pz - unit.officerZ);
      moveOfficerToward(spec.roadCenterPos.x, spec.roadCenterPos.z, 2.55, aimYaw);
      officerPose = 'stop_signal';

      if (!unit.whistlePlayedForStop && distHome <= spec.alertRadius) {
        unit.whistlePlayedForStop = true;
        audio.playWhistle();
      }
      if (distHome <= spec.enterBubbleRadius) {
        unit.enteredStopBubble = true;
      }

      if (distOfficer <= 1.55 && Math.abs(playerSpeed) > 5.0) {
        startChase(unit, playerPos, 'পুলিশ চেকপোস্টে ধাক্কা দিয়ে পালানোর চেষ্টা!');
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
        unit.bannerText = `✋ ${spec.labelBn}! এক হাত তুলে পাশে থামার সিগন্যাল দিচ্ছে`;

        if (distHome <= spec.stopRadius - 1.5 && Math.abs(playerSpeed) > 8.2) {
          unit.blowPastTimer += dt;
        } else {
          unit.blowPastTimer = Math.max(0, unit.blowPastTimer - dt);
        }

        const fledOut = unit.enteredStopBubble && distHome > spec.fleeRadius && Math.abs(playerSpeed) > 4.2;
        const blastedThrough = unit.blowPastTimer >= 0.68;
        if (fledOut || blastedThrough) {
          startChase(unit, playerPos, `${spec.labelBn}-এর সিগন্যাল অমান্য করে টান দিয়েছ! ফরচুনার নিয়ে পুলিশ ধাওয়া করছে!`);
        }
      }
    } else {
      // Player far away OR on opposite side of divided highway median -> stay on own roadside, never cross!
      unit.enteredStopBubble = false;
      unit.stopHoldTimer = 0;
      unit.blowPastTimer = 0;
      unit.whistlePlayedForStop = false;
      unit.bannerText = '';
      moveOfficerToward(spec.officerHome.x, spec.officerHome.z, 2.1, spec.officerHome.heading);
    }

    return { officerPose, officerEmote, distHome };
  }

  function syncUnitActorMesh(unit, dt, officerPose, officerEmote, officerTargetWorld, poseProgress = 0) {
    const offGround = computeGroundHeight({ x: unit.officerX, y: 1.7, z: unit.officerZ }) || 0;
    unit.officerY = offGround + 1.68;
    unit.officerPos.set(unit.officerX, unit.officerY, unit.officerZ);

    unit.officerActor.state.emote = officerEmote;
    unit.officerActor.state.facingYaw = unit.officerYaw;
    unit.officerActor.update(dt, {
      position: unit.officerPos,
      yaw: unit.officerYaw + Math.PI,
      speed: unit.officerSpeed,
      maxSpeed: 7.5,
      grounded: true,
      isSprinting: unit.officerSpeed > 4.6,
      moveDirX: Math.sin(unit.officerYaw),
      moveDirZ: Math.cos(unit.officerYaw),
      inStudio: false,
      hideMesh: Boolean(unit.officerInCar),
      customPose: officerPose,
      customTargetWorld: officerTargetWorld,
      customPoseProgress: poseProgress,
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
      if (dHome < 190 || dCar < 190 || unit === activeUnit) {
        unit.patrolCar.ensureLoaded?.();
      }
    }

    // Fast Front-Block Maneuver when chasing a stuck/stopped vehicle (NO timeout!)
    if (state.phase === 'intercept_block' && activeUnit) {
      const unit = activeUnit;
      state.interceptTimer += dt;
      const pHeading = playerCar ? playerCar.state.heading : (playerCharacter?.state?.facingYaw ?? 0);
      const frontBlockX = px + Math.sin(pHeading) * 4.6;
      const frontBlockZ = pz + Math.cos(pHeading) * 4.6;
      const dBlock = Math.hypot(frontBlockX - unit.patrolCar.state.pos.x, frontBlockZ - unit.patrolCar.state.pos.z);

      // If player suddenly breaks free at high speed before Fortuner reaches front, resume chase seamlessly
      if (Math.abs(playerSpeed) > 7.5 && dBlock > 8.0) {
        state.phase = 'chasing';
      } else if (dBlock <= 4.2 || state.interceptTimer >= 0.48) {
        triggerBusted(unit, playerPos, playerCar, playerCharacter, true);
        return;
      } else {
        drivePursuitFortuner(unit, dt, frontBlockX, frontBlockZ, dBlock, false);
        unit.officerX = unit.patrolCar.state.pos.x;
        unit.officerZ = unit.patrolCar.state.pos.z;
        unit.officerYaw = unit.patrolCar.state.heading;
      }

      for (const u of units) {
        syncUnitActorMesh(u, dt, null, null, null, 0);
      }
      syncHUD();
      return;
    }

    // Professional Close-Behind Handcuffing & BUSTED Scene
    if (state.phase === 'busted' && activeUnit) {
      const unit = activeUnit;
      state.bustedTimer += dt;
      const py = computeGroundHeight(playerPos) || 0;
      playerPos.y = py + 1.68;

      const facing = state.bustedLockedFacing;
      // Exact flush close position right behind the player's back ("akdom closely pichone", 0.41m!)
      const closeBehindDist = 0.41;
      const targetOffX = playerPos.x - Math.sin(facing) * closeBehindDist;
      const targetOffZ = playerPos.z - Math.cos(facing) * closeBehindDist;
      const dToBehind = Math.hypot(targetOffX - unit.officerX, targetOffZ - unit.officerZ);

      if (!state.officerReadyBehind && dToBehind > 0.06 && state.bustedTimer < 0.75) {
        // Officer sprints fast right up behind the player's back!
        const runSpd = 8.4;
        const step = Math.min(dToBehind, runSpd * dt);
        unit.officerX += ((targetOffX - unit.officerX) / dToBehind) * step;
        unit.officerZ += ((targetOffZ - unit.officerZ) / dToBehind) * step;
        unit.officerYaw = Math.atan2(targetOffX - unit.officerX, targetOffZ - unit.officerZ);
        unit.officerSpeed = runSpd;
      } else {
        state.officerReadyBehind = true;
        unit.officerX = targetOffX;
        unit.officerZ = targetOffZ;
        unit.officerYaw = facing;
        unit.officerSpeed = 0;
        state.cuffProgress += dt;
      }

      if (playerCharacter) {
        playerCharacter.state.facingYaw = facing;
        playerCharacter.update(dt, {
          position: playerPos,
          yaw: facing + Math.PI,
          speed: 0,
          grounded: true,
          inStudio: false,
          hideMesh: false,
          customPose: 'handcuffed',
          customPoseProgress: state.officerReadyBehind ? (0.35 + state.cuffProgress) : (state.bustedTimer * 0.7),
        });
      }

      // Read exact live world midpoint of player's LeftHand & RightHand behind their buttocks!
      const gotL = playerCharacter?.getBoneWorldPosition?.('LeftHand', _wristL);
      const gotR = playerCharacter?.getBoneWorldPosition?.('RightHand', _wristR);
      if (gotL && gotR) {
        state.playerTargetWristWorld.lerpVectors(_wristL, _wristR, 0.5);
      } else {
        state.playerTargetWristWorld.set(
          playerPos.x - Math.sin(facing) * 0.20,
          py + 0.89,
          playerPos.z - Math.cos(facing) * 0.20,
        );
      }

      if (state.officerReadyBehind && state.cuffProgress >= 0.78 && !state.ratchetSoundPlayed) {
        state.ratchetSoundPlayed = true;
        audio.playHandcuffRatchet();
      }

      if (state.officerReadyBehind && state.cuffProgress >= 1.55 && state.bustedStage !== 'banner') {
        state.bustedStage = 'banner';
        audio.playRadioSquawkAndSting();
      }

      // Smooth professional rear-3/4 close-up dolly framing wrists, steel cuffs, officer behind, & strobing Fortuner!
      if (camera) {
        state.bustedCamAngle += dt * 0.16;
        const dollyT = THREE.MathUtils.clamp(state.bustedTimer / 3.8, 0, 1);
        const camDist = THREE.MathUtils.lerp(1.78, 2.38, dollyT * (2 - dollyT));
        const focusX = (playerPos.x + unit.officerX) * 0.5;
        const focusZ = (playerPos.z + unit.officerZ) * 0.5;
        const desiredCamX = focusX + Math.sin(state.bustedCamAngle) * camDist;
        const desiredCamY = py + THREE.MathUtils.lerp(1.14, 1.32, dollyT);
        const desiredCamZ = focusZ + Math.cos(state.bustedCamAngle) * camDist;

        if (!state.camInitialized) {
          state.camInitialized = true;
          state.camSmoothPos.set(desiredCamX, desiredCamY, desiredCamZ);
          state.camSmoothLook.set(focusX, py + 0.96, focusZ);
        } else {
          state.camSmoothPos.lerp(_rayFrom.set(desiredCamX, desiredCamY, desiredCamZ), Math.min(1, dt * 8.5));
          state.camSmoothLook.lerp(_rayTo.set(focusX, py + 0.96, focusZ), Math.min(1, dt * 10.0));
        }
        camera.position.copy(state.camSmoothPos);
        camera.lookAt(state.camSmoothLook);
      }

      for (const u of units) {
        if (u === unit) {
          const offPose = state.officerReadyBehind ? 'handcuffing' : null;
          syncUnitActorMesh(u, dt, offPose, null, state.playerTargetWristWorld, state.cuffProgress);
        } else {
          syncUnitActorMesh(u, dt, null, null, null, 0);
        }
      }

      if (state.officerReadyBehind && state.cuffProgress >= 3.8) {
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

      recordPlayerBreadcrumb(px, pz);
      state.chaseElapsed += dt;
      if (state.chaseElapsed > 10.0 && playerSpeed > 9.0 && state.wantedStars < 3) {
        state.wantedStars = 3;
      }

      if (state.boardingTimer > 0) {
        state.boardingTimer -= dt;
        const doorX = unit.patrolCar.state.pos.x - Math.cos(unit.patrolCar.state.heading) * 1.1;
        const doorZ = unit.patrolCar.state.pos.z + Math.sin(unit.patrolCar.state.heading) * 1.1;
        const dDoor = Math.hypot(doorX - unit.officerX, doorZ - unit.officerZ);
        if (dDoor > 0.35) {
          const step = Math.min(dDoor, 9.2 * dt);
          const dirX = (doorX - unit.officerX) / dDoor;
          const dirZ = (doorZ - unit.officerZ) / dDoor;
          unit.officerX += dirX * step;
          unit.officerZ += dirZ * step;
          unit.officerYaw = Math.atan2(dirX, dirZ);
          unit.officerSpeed = 8.0;
        }
        if (state.boardingTimer <= 0 || dDoor <= 0.55) {
          state.boardingTimer = 0;
          unit.officerInCar = true;
          unit.patrolCar.enterAICar?.();
          unit.patrolCar.setPoliceSirenMode?.('wail');
        }
      } else if (!state.officerInCar) {
        const dx = px - unit.officerX;
        const dz = pz - unit.officerZ;
        const dFoot = Math.hypot(dx, dz);
        if (playerCar && dFoot > 11.0) {
          unit.officerInCar = true;
          unit.patrolCar.enterAICar?.();
          unit.patrolCar.setPoliceSirenMode?.('wail');
        } else if (dFoot <= 1.75 && !playerCar) {
          triggerBusted(unit, playerPos, playerCar, playerCharacter, false);
          return;
        } else {
          const runSpd = 8.2;
          const move = Math.min(Math.max(0, dFoot - 0.8), runSpd * dt);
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
          const pursuitTgt = pickPursuitTarget(unit, px, pz);
          drivePursuitFortuner(unit, dt, pursuitTgt.x, pursuitTgt.z, pursuitTgt.distToPlayer, false);

          // Instant arrest with NO timeout if player is on foot nearby OR player's vehicle gets stuck/stopped!
          if (!playerCar && distPlayerToCar <= 9.5) {
            unit.officerInCar = false;
            unit.patrolCar.setAIControl?.({ throttle: 0, brake: 1, steerInput: 0, handbrake: true });
            unit.patrolCar.exitAICar?.();
            unit.patrolCar.setPoliceSirenMode?.('lights');
            unit.officerX = unit.patrolCar.state.pos.x - Math.cos(unit.patrolCar.state.heading) * 1.4;
            unit.officerZ = unit.patrolCar.state.pos.z + Math.sin(unit.patrolCar.state.heading) * 1.4;
          } else if (
            playerCar
            && state.chaseElapsed > 1.2
            && (
              (distPlayerToCar <= 16.5 && Math.abs(playerSpeed) <= 3.2)
              || (distPlayerToCar <= 6.8 && Math.abs(playerSpeed) <= 5.4)
            )
          ) {
            // Player got stuck/stopped! Immediately surge in front, block, & handcuff (NO timeout!)
            startFrontBlockIntercept(unit);
            return;
          }
        } else {
          drivePursuitFortuner(
            unit,
            dt,
            state.lastKnownX,
            state.lastKnownZ,
            Math.hypot(state.lastKnownX - unit.patrolCar.state.pos.x, state.lastKnownZ - unit.patrolCar.state.pos.z),
            true,
          );
          state.bannerText = '';
        }
      }

      if (state.phase === 'chasing' || state.phase === 'evading') {
        const policeRefX = unit.officerInCar ? unit.patrolCar.state.pos.x : unit.officerX;
        const policeRefZ = unit.officerInCar ? unit.patrolCar.state.pos.z : unit.officerZ;
        const dPolice = Math.hypot(px - policeRefX, pz - policeRefZ);
        const visible = dPolice < 88 || (dPolice < 195 && hasClearSight(policeRefX, policeRefZ, px, pz));

        if (visible) {
          state.outOfSightTimer = 0;
          state.evadeTimer = 0;
          if (state.phase === 'evading') {
            state.phase = 'chasing';
            unit.patrolCar.setPoliceSirenMode?.('wail');
          }
        } else {
          state.outOfSightTimer += dt;
          if (state.phase === 'chasing' && state.outOfSightTimer >= 5.2) {
            state.phase = 'evading';
            state.evadeTimer = 0;
            unit.patrolCar.setPoliceSirenMode?.('lights');
            onToast?.('👀 পুলিশের দৃষ্টি এড়িয়েছ — স্টার ব্লিঙ্ক করছে, হারিয়ে যাও!');
          } else if (state.phase === 'evading') {
            state.evadeTimer += dt;
            if (state.evadeTimer >= 8.5) {
              audio.playClearChime();
              onToast?.('⭐ পুলিশের সামনে থেকে হারিয়ে গেছ — ওয়ান্টেড ক্লিয়ার!');
              resetCheckpointPatrol();
              return;
            }
          }
        }
      }

      for (const u of units) {
        if (u === unit) {
          syncUnitActorMesh(u, dt, null, null, null, 0);
        } else {
          const idleRes = updateStationaryCheckpointUnit(u, dt, px, pz, playerPos, playerSpeed);
          syncUnitActorMesh(u, dt, idleRes.officerPose, idleRes.officerEmote, null, 0);
        }
      }
      syncHUD();
      return;
    }

    // Patrol / stationary phase across all 3 checkpoints
    let bestBannerText = '';
    let bestBannerCleared = false;
    let bestBannerDist = Infinity;

    for (const u of units) {
      const res = updateStationaryCheckpointUnit(u, dt, px, pz, playerPos, playerSpeed);
      syncUnitActorMesh(u, dt, res.officerPose, res.officerEmote, null, 0);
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
    return state.phase === 'busted' || state.phase === 'intercept_block';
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
    triggerTestChase: (unitId = 'new_market') => {
      const target = units.find((u) => u.spec.id === unitId) || units[0];
      startChase(target, target.officerPos, 'টেস্ট ধাওয়া শুরু!');
    },
  };
}
