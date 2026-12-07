import * as THREE from 'three';
import { createPlayerCharacter } from './character.js';
import { CAR_FLEET_CONFIGS, createDrivableCar } from './car.js';

// Three active KMP Police Checkpoints aligned with Bangladesh Left-Hand Traffic (LHD):
// Officers & cones stay on the SIDE of the road with the patrol Fortuner parked in the far corner shoulder;
// as soon as a player drives toward/past the post, the officer walks realistically out to the lane middle waving to stop!
const CHECKPOINT_SPECS = [
  {
    id: 'new_market',
    labelBn: 'নিউ মার্কেট পুলিশ চেকপোস্ট',
    checkpointPos: { x: -867.0, z: -1013.2 },
    carHome: { x: -876.0, z: -1017.4, heading: 1.57 },
    officerHome: { x: -867.0, z: -1017.4, heading: 0.0 },
    partnerHome: { x: -863.3, z: -1017.3, heading: -0.35 },
    partnerPatrolPos: { x: -864.2, z: -1015.4 },
    inspectorHome: { x: -872.6, z: -1016.2, heading: 0.45 },
    inspectorWatchPos: { x: -870.4, z: -1015.4 },
    sergeantHome: { x: -874.2, z: -1015.6, heading: 0.22 },
    sergeantDirectPos: { x: -869.0, z: -1014.4 },
    cadetHome: { x: -861.4, z: -1016.2, heading: -0.28 },
    cadetWatchPos: { x: -862.5, z: -1014.4 },
    roster: {
      officer: {
        id: 'police',
        title: 'Traffic Lead Officer',
        modelUrl: './assets/player-police-officer.glb?v=v1',
        faceStyle: { hairTint: '#1a1614', glasses: false, mustache: false },
      },
      partner: {
        id: 'police_partner',
        title: 'ANPR Partner',
        modelUrl: './assets/player-police-partner.glb?v=v2',
        faceStyle: { hairTint: '#231c18', glasses: 'aviator', mustache: false },
      },
      sergeant: {
        id: 'police_sergeant',
        title: 'Checkpoint Sergeant',
        modelUrl: './assets/player-police-sergeant.glb?v=v2',
        faceStyle: { hairTint: '#6c6864', glasses: false, mustache: 'salt_pepper' },
      },
    },
    roadCenterPos: { x: -867.0, z: -1012.6 },
    cones: [
      [-869.2, -1016.9],
      [-864.8, -1016.9],
    ],
    signPos: [-871.2, -1017.8, 1.57],
    detectRadius: 56,
    alertRadius: 40,
    stopRadius: 21,
    enterBubbleRadius: 24,
    fleeRadius: 27,
    sameSide: () => true,
  },
  {
    id: 'rupsha_highway',
    labelBn: 'রূপসা ব্রিজ হাইওয়ে চেকপোস্ট',
    checkpointPos: { x: 966.5, z: 754.8 },
    carHome: { x: 956.5, z: 751.2, heading: 1.568 },
    officerHome: { x: 966.5, z: 751.4, heading: 0.0 },
    partnerHome: { x: 970.4, z: 751.5, heading: -0.45 },
    partnerPatrolPos: { x: 969.2, z: 753.3 },
    inspectorHome: { x: 960.3, z: 751.6, heading: 0.42 },
    inspectorWatchPos: { x: 962.6, z: 753.2 },
    sergeantHome: { x: 958.4, z: 752.7, heading: 0.25 },
    sergeantDirectPos: { x: 964.2, z: 753.4 },
    cadetHome: { x: 972.3, z: 752.4, heading: -0.28 },
    cadetWatchPos: { x: 971.2, z: 753.6 },
    roster: {
      officer: {
        id: 'police_inspector',
        title: 'Highway Sub-Inspector',
        modelUrl: './assets/player-police-inspector.glb?v=v2',
        faceStyle: { hairTint: '#1f1a17', glasses: false, mustache: 'chevron' },
      },
      partner: {
        id: 'police_cadet',
        title: 'Highway Patrol Cadet',
        modelUrl: './assets/player-police-cadet.glb?v=v2',
        faceStyle: { hairTint: '#2d231c', glasses: 'tactical', mustache: false },
      },
      sergeant: {
        id: 'police',
        title: 'Bridge Guard Officer',
        modelUrl: './assets/player-police-officer.glb?v=v1',
        faceStyle: { hairTint: '#3b3532', glasses: 'aviator', mustache: 'classic' },
      },
    },
    roadCenterPos: { x: 966.5, z: 754.9 },
    cones: [
      [964.2, 751.7],
      [968.8, 751.7],
    ],
    signPos: [962.0, 751.0, 1.568],
    detectRadius: 82,
    alertRadius: 52,
    stopRadius: 24,
    enterBubbleRadius: 28,
    fleeRadius: 32,
    // Strictly stays on North carriageway (z <= 759.8) heading East toward Rupsha Bridge — never crosses median!
    sameSide: (_px, pz) => pz <= 759.8,
  },
  {
    id: 'zero_point_highway',
    labelBn: 'জিরো পয়েন্ট হাইওয়ে পুলিশ চেকপোস্ট',
    checkpointPos: { x: -1048.5, z: 774.8 },
    carHome: { x: -1038.5, z: 778.8, heading: -1.57 },
    officerHome: { x: -1048.5, z: 778.5, heading: Math.PI },
    partnerHome: { x: -1052.4, z: 778.4, heading: Math.PI - 0.45 },
    partnerPatrolPos: { x: -1051.2, z: 776.6 },
    inspectorHome: { x: -1042.2, z: 778.2, heading: Math.PI + 0.42 },
    inspectorWatchPos: { x: -1044.6, z: 776.8 },
    sergeantHome: { x: -1040.4, z: 777.3, heading: Math.PI + 0.25 },
    sergeantDirectPos: { x: -1046.2, z: 776.6 },
    cadetHome: { x: -1054.3, z: 777.5, heading: Math.PI - 0.28 },
    cadetWatchPos: { x: -1053.2, z: 776.3 },
    roster: {
      officer: {
        id: 'police_sergeant',
        title: 'Zero Point Sergeant',
        modelUrl: './assets/player-police-sergeant.glb?v=v2',
        faceStyle: { hairTint: '#25211f', glasses: 'tactical', mustache: 'chevron' },
      },
      partner: {
        id: 'police_inspector',
        title: 'Checkpost Sub-Inspector',
        modelUrl: './assets/player-police-inspector.glb?v=v2',
        faceStyle: { hairTint: '#68625e', glasses: 'aviator', mustache: false },
      },
      sergeant: {
        id: 'police_partner',
        title: 'Highway Traffic Officer',
        modelUrl: './assets/player-police-partner.glb?v=v2',
        faceStyle: { hairTint: '#1b1715', glasses: false, mustache: 'classic' },
      },
    },
    roadCenterPos: { x: -1048.5, z: 774.9 },
    cones: [
      [-1046.2, 778.2],
      [-1050.8, 778.2],
    ],
    signPos: [-1044.0, 779.0, -1.57],
    detectRadius: 82,
    alertRadius: 52,
    stopRadius: 24,
    enterBubbleRadius: 28,
    fleeRadius: 32,
    // Strictly stays on South carriageway (z >= 770.0) heading West toward Zero Point — never crosses median!
    sameSide: (_px, pz) => pz >= 770.0,
  },
];

function wrapAngle(a) {
  let d = a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function hasKhulnaMetroPlate(car) {
  const ps = car?.state?.garageMods?.plateSpec;
  if (!ps || ps.mode === 'blank') return false;
  if (ps.frontVisible === false && ps.rearVisible === false) return false;
  const line1 = String(ps.line1 || '').trim();
  const line2 = String(ps.line2 || '').trim();
  const full = `${line1} ${line2}`;
  const isKhulnaMetro = /খুলনা[\s\-]*মেট্রো|khulna[\s\-]*metro/i.test(full);
  const hasRegNumber = /[0-9০-৯]{2,}|[A-Za-z0-9\u0980-\u09FF]{2,}/.test(line2);
  return Boolean(isKhulnaMetro && hasRegNumber);
}

function formatPlateText(car) {
  const ps = car?.state?.garageMods?.plateSpec;
  if (!ps || ps.mode === 'blank') return 'ব্ল্যাঙ্ক (নম্বর নেই)';
  const txt = `${String(ps.line1 || '').trim()} ${String(ps.line2 || '').trim()}`.trim();
  return txt || 'ব্ল্যাঙ্ক (নম্বর নেই)';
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

  function playTickWarn() {
    const ac = getCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, now);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain).connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  return { playWhistle, playHandcuffRatchet, playRadioSquawkAndSting, playClearChime, playTickWarn };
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
  ctx.font = '900 44px "Manrope", Arial, sans-serif';
  ctx.fillText('KMP CHECKPOST', 256, 95);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px "Noto Sans Bengali", Arial, sans-serif';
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
  onDocCheckOpenChange,
  onSeizeVehicle,
  onBustedRespawn,
}) {
  const audio = createPoliceAudio();
  const wantedHudEl = document.getElementById('wanted-hud');
  const wantedBadgeEl = document.getElementById('wanted-badge');
  const wantedStarEls = Array.from(document.querySelectorAll('#wanted-stars .wanted-star'));
  const checkpointBannerEl = document.getElementById('police-checkpoint-banner');
  const bustedOverlayEl = document.getElementById('busted-overlay');
  const bustedSubEl = document.getElementById('busted-subtext');

  // Document Check UI elements
  const docCheckEl = document.getElementById('police-doc-check');
  const pdcTimerEl = document.getElementById('pdc-timer');
  const pdcTimerFillEl = document.getElementById('pdc-timer-fill');
  const pdcPlateStatusEl = document.getElementById('pdc-plate-status');
  const pdcShowBtnEl = document.getElementById('pdc-show-papers-btn');
  const pdcHintEl = document.getElementById('pdc-hint');

  // Use exact `bd_police_escort_suv_spawn_police_*` ID so car.js sets baseCfgId = 'bd_police_escort_suv'
  // (midnight navy Fortuner + royal blue/gold Bangladesh Police crest + roof lightbar + wail siren)
  const baseFortunerCfg = CAR_FLEET_CONFIGS.find((c) => c.id === 'bd_police_escort_suv') || CAR_FLEET_CONFIGS[0];

  function createPostUnit(spec) {
    const roster = spec.roster;
    // Split into strictly 3 distinct officers per checkpost (9 total across 3 checkposts, unique face & style per officer)
    const officerActor = createPlayerCharacter(scene, undefined, {
      id: roster.officer.id,
      name: `${roster.officer.title} · ${spec.id}`,
      modelUrl: roster.officer.modelUrl,
      faceStyle: roster.officer.faceStyle,
    });
    const partnerActor = createPlayerCharacter(scene, undefined, {
      id: roster.partner.id,
      name: `${roster.partner.title} · ${spec.id}`,
      modelUrl: roster.partner.modelUrl,
      faceStyle: roster.partner.faceStyle,
    });
    const sergeantActor = createPlayerCharacter(scene, undefined, {
      id: roster.sergeant.id,
      name: `${roster.sergeant.title} · ${spec.id}`,
      modelUrl: roster.sergeant.modelUrl,
      faceStyle: roster.sergeant.faceStyle,
    });

    const carGroundY = computeGroundHeight({ x: spec.carHome.x, y: 1.7, z: spec.carHome.z }) || 0;
    const patrolCar = createDrivableCar(scene, undefined, {
      ...baseFortunerCfg,
      id: `bd_police_escort_suv_spawn_police_${spec.id}`,
      name: 'KMP Police Fortuner',
      badge: 'KHULNA METROPOLITAN POLICE',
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
    const partnerHome = spec.partnerHome || { x: spec.officerHome.x + 3.6, z: spec.officerHome.z, heading: spec.officerHome.heading };
    const partnerStartGy = computeGroundHeight({ x: partnerHome.x, y: 1.7, z: partnerHome.z }) || 0;
    const partnerPos = new THREE.Vector3(partnerHome.x, partnerStartGy + 1.68, partnerHome.z);
    const sergeantHome = spec.sergeantHome || { x: spec.carHome.x + 2.0, z: spec.carHome.z + 1.4, heading: spec.officerHome.heading };
    const sergeantStartGy = computeGroundHeight({ x: sergeantHome.x, y: 1.7, z: sergeantHome.z }) || 0;
    const sergeantPos = new THREE.Vector3(sergeantHome.x, sergeantStartGy + 1.68, sergeantHome.z);

    return {
      spec,
      officerActor,
      partnerActor,
      sergeantActor,
      patrolCar,
      propsGroup,
      officerPos,
      officerX: spec.officerHome.x,
      officerZ: spec.officerHome.z,
      officerY: officerStartGy + 1.68,
      officerYaw: spec.officerHome.heading,
      officerSpeed: 0,
      officerInCar: false,
      partnerPos,
      partnerX: partnerHome.x,
      partnerZ: partnerHome.z,
      partnerY: partnerStartGy + 1.68,
      partnerYaw: partnerHome.heading,
      partnerSpeed: 0,
      partnerInCar: false,
      partnerPatrolClock: Math.random() * 12,
      sergeantPos,
      sergeantX: sergeantHome.x,
      sergeantZ: sergeantHome.z,
      sergeantY: sergeantStartGy + 1.68,
      sergeantYaw: sergeantHome.heading,
      sergeantSpeed: 0,
      sergeantInCar: false,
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
    phase: 'patrol', // 'patrol' | 'approach_driver' | 'doc_check' | 'chasing' | 'evading' | 'intercept_block' | 'busted'
    wantedStars: 0,
    activeUnitId: null,
    boardingTimer: 0,
    chaseElapsed: 0,
    interceptTimer: 0,
    outOfSightTimer: 0,
    evadeTimer: 0,
    docCheckTimer: 10.0,
    lastWarnSecond: 11,
    docCheckCar: null,
    docCheckOpen: false,
    docTargetX: 0,
    docTargetZ: 0,
    seizedOnArrest: false,
    bustedReason: 'arrest',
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
        if (n.includes('road') || n.includes('ground') || n.includes('water') || n.includes('grass') || n.includes('sky') || n.includes('tree') || n.includes('bush') || n.includes('leaf')) return;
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

  function setDocCheckVisible(open) {
    const next = Boolean(open);
    if (state.docCheckOpen !== next) {
      state.docCheckOpen = next;
      docCheckEl?.classList.toggle('hidden', !next);
      onDocCheckOpenChange?.(next);
    }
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
      const showBanner = Boolean(state.bannerText) && state.phase !== 'busted' && !state.docCheckOpen;
      checkpointBannerEl.classList.toggle('hidden', !showBanner);
      checkpointBannerEl.classList.toggle('is-cleared', state.bannerCleared);
      if (showBanner) {
        checkpointBannerEl.textContent = state.bannerText;
      }
    }

    if (state.docCheckOpen && docCheckEl) {
      const validMetro = hasKhulnaMetroPlate(state.docCheckCar);
      const secLeft = Math.max(0, Math.ceil(state.docCheckTimer));
      if (pdcTimerEl) pdcTimerEl.textContent = `${secLeft}s`;
      if (pdcTimerFillEl) pdcTimerFillEl.style.width = `${Math.max(0, (state.docCheckTimer / 10.0) * 100)}%`;

      if (pdcPlateStatusEl) {
        pdcPlateStatusEl.classList.toggle('valid', validMetro);
        pdcPlateStatusEl.classList.toggle('invalid', !validMetro);
        if (validMetro) {
          pdcPlateStatusEl.textContent = `✅ খুলনা মেট্রো ভেরিফাইড: ${formatPlateText(state.docCheckCar)}`;
        } else if (state.docCheckCar) {
          pdcPlateStatusEl.textContent = `❌ খুলনা মেট্রো নাম্বার প্লেট নেই (${formatPlateText(state.docCheckCar)})`;
        } else {
          pdcPlateStatusEl.textContent = '❌ কোনো খুলনা মেট্রো নিবন্ধিত গাড়ি/বাইক নেই!';
        }
      }

      if (pdcShowBtnEl) {
        pdcShowBtnEl.classList.toggle('is-disabled', !validMetro);
        pdcShowBtnEl.textContent = validMetro
          ? '📄 কাগজ দেখাও [E] (খুলনা মেট্রো OK)'
          : '📄 কাগজ দেখাও (খুলনা মেট্রো নেই)';
      }

      if (pdcHintEl) {
        pdcHintEl.textContent = validMetro
          ? `[E] চাপুন অথবা বাটনে ক্লিক করে কাগজ দেখান (${secLeft} সেকেন্ড বাকি)`
          : 'খুলনা মেট্রো নাম্বার প্লেট না থাকলে পুলিশ মামলা দিয়ে গাড়ি/বাইক জব্দ করবে!';
      }
    }

    if (bustedOverlayEl) {
      const showBusted = state.phase === 'busted' && state.bustedStage === 'banner';
      bustedOverlayEl.classList.toggle('hidden', !showBusted);
      if (bustedSubEl && showBusted) {
        bustedSubEl.textContent = state.seizedOnArrest
          ? 'মামলা দায়ের! খুলনা মেট্রো কাগজ না থাকায় পুলিশ গাড়ি/বাইক জব্দ ও তোমাকে গ্রেপ্তার করেছে!'
          : 'পুলিশ পেছন থেকে হাতকড়া পরিয়ে তোমাকে গ্রেপ্তার করেছে!';
      }
    }
  }

  // Vehicle Oriented-Bounding-Box (OBB) collision & bumper perimeter routing so officers NEVER walk through cars
  function getVehicleOBB(car, margin = 0.56) {
    if (!car?.state?.pos) return null;
    const s = car.state;
    const isNarrow = Boolean(s.isBike || s.isBicycle);
    const hw = (isNarrow ? Math.max(0.42, s.halfWidth || 0.42) : (s.halfWidth || 0.94)) + margin;
    const hl = (isNarrow ? Math.max(0.95, s.halfLength || 1.0) : (s.halfLength || 2.15)) + margin;
    const h = s.heading || 0;
    return {
      cx: s.pos.x,
      cz: s.pos.z,
      sinH: Math.sin(h),
      cosH: Math.cos(h),
      hw,
      hl,
    };
  }

  function clampOutsideVehicleOBB(x, z, car, margin = 0.56) {
    const obb = getVehicleOBB(car, margin);
    if (!obb) return { x, z };
    const dx = x - obb.cx;
    const dz = z - obb.cz;
    // fwd = (sinH, cosH), rgt = (cosH, -sinH)
    const localX = dx * obb.cosH - dz * obb.sinH;
    const localZ = dx * obb.sinH + dz * obb.cosH;
    if (Math.abs(localX) >= obb.hw || Math.abs(localZ) >= obb.hl) {
      return { x, z };
    }
    const penX = obb.hw - Math.abs(localX);
    const penZ = obb.hl - Math.abs(localZ);
    let outX = localX;
    let outZ = localZ;
    if (penX <= penZ) {
      outX = (localX >= 0 ? 1 : -1) * obb.hw;
    } else {
      outZ = (localZ >= 0 ? 1 : -1) * obb.hl;
    }
    return {
      x: obb.cx + outX * obb.cosH + outZ * obb.sinH,
      z: obb.cz - outX * obb.sinH + outZ * obb.cosH,
    };
  }

  function clampOutsideNearbyCars(x, z, skipCar = null, margin = 0.56) {
    let rx = x;
    let rz = z;
    if (latestPlayerCar && latestPlayerCar !== skipCar) {
      const p = clampOutsideVehicleOBB(rx, rz, latestPlayerCar, margin);
      rx = p.x;
      rz = p.z;
    }
    if (Array.isArray(cars)) {
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        if (!c || c === skipCar || c === latestPlayerCar || !c.state?.pos) continue;
        const dSq = (rx - c.state.pos.x) ** 2 + (rz - c.state.pos.z) ** 2;
        if (dSq > 100) continue;
        const p = clampOutsideVehicleOBB(rx, rz, c, margin * 0.92);
        rx = p.x;
        rz = p.z;
      }
    }
    return { x: rx, z: rz };
  }

  function steerAroundVehicle(ox, oz, tx, tz, car, margin = 0.62) {
    const obb = getVehicleOBB(car, margin);
    if (!obb) return { x: tx, z: tz };
    const { cx, cz, sinH, cosH, hw, hl } = obb;
    const oLx = (ox - cx) * cosH - (oz - cz) * sinH;
    const oLz = (ox - cx) * sinH + (oz - cz) * cosH;
    const tLx = (tx - cx) * cosH - (tz - cz) * sinH;
    const tLz = (tx - cx) * sinH + (tz - cz) * cosH;

    let crosses = false;
    for (const t of [0.15, 0.35, 0.55, 0.75, 0.9]) {
      const sx = oLx + (tLx - oLx) * t;
      const sz = oLz + (tLz - oLz) * t;
      if (Math.abs(sx) < hw * 0.96 && Math.abs(sz) < hl * 0.96) {
        crosses = true;
        break;
      }
    }
    if (!crosses) return { x: tx, z: tz };

    // Walk around whichever bumper end (front +hl vs rear -hl) is closer and clearer to the target side
    const frontPathCost = Math.abs(hl - oLz) + Math.abs(hl - tLz);
    const rearPathCost = Math.abs(-hl - oLz) + Math.abs(-hl - tLz);
    const endZ = frontPathCost <= rearPathCost ? (hl + 0.16) : (-hl - 0.16);
    const sideSign = Math.abs(oLx) > 0.25 ? Math.sign(oLx) : (tLx >= 0 ? 1 : -1);
    const cornerLx = (Math.abs(oLz) > hl * 0.85) ? (Math.sign(tLx || sideSign) * (hw + 0.16)) : (sideSign * (hw + 0.18));
    const wpLx = (Math.abs(oLz) < hl * 0.85 && Math.sign(oLx) !== Math.sign(tLx) && Math.abs(oLx) > 0.2)
      ? sideSign * (hw + 0.18)
      : cornerLx;
    const wpLz = endZ;

    return {
      x: cx + wpLx * cosH + wpLz * sinH,
      z: cz - wpLx * sinH + wpLz * cosH,
    };
  }

  function getDriverWindowTarget(car) {
    if (!car?.state?.pos) return null;
    const cx = car.state.pos.x;
    const cz = car.state.pos.z;
    const h = car.state.heading || 0;
    const sinH = Math.sin(h);
    const cosH = Math.cos(h);
    const isNarrow = Boolean(car.state.isBike || car.state.isBicycle);
    let sideSign = -1; // Bangladesh RHD default (-rgt = right window)
    let fwdOff = isNarrow ? 0.08 : 0.18;
    const anchors = car.getCarDriverAnchors?.();
    if (!isNarrow && anchors?.seat) {
      const dx = anchors.seat.x - cx;
      const dz = anchors.seat.z - cz;
      const localX = dx * cosH - dz * sinH;
      const localZ = dx * sinH + dz * cosH;
      if (Math.abs(localX) > 0.10) sideSign = Math.sign(localX);
      fwdOff = THREE.MathUtils.clamp(localZ, -0.55, 0.72);
    }
    const sideOut = isNarrow ? 1.05 : ((car.state.halfWidth || 0.95) + 0.68);
    const hw = (isNarrow ? Math.max(0.42, car.state.halfWidth || 0.42) : (car.state.halfWidth || 0.94));
    const hl = (isNarrow ? Math.max(0.95, car.state.halfLength || 1.0) : (car.state.halfLength || 2.15));
    return {
      cx,
      cz,
      sinH,
      cosH,
      hw,
      hl,
      sideSign,
      driverX: cx + sinH * fwdOff + cosH * (sideSign * sideOut),
      driverZ: cz + cosH * fwdOff - sinH * (sideSign * sideOut),
      partnerX: cx + sinH * (hl + 1.18) - cosH * (sideSign * (hw + 0.80)),
      partnerZ: cz + cosH * (hl + 1.18) + sinH * (sideSign * (hw + 0.80)),
      sergeantX: cx - sinH * (hl + 1.18) + cosH * (sideSign * (hw + 0.78)),
      sergeantZ: cz - cosH * (hl + 1.18) - sinH * (sideSign * (hw + 0.78)),
    };
  }

  function moveCheckpointOfficer(unit, prefix, tx, tz, moveSpd, targetYaw, dt, avoidCar = latestPlayerCar) {
    const xKey = `${prefix}X`;
    const zKey = `${prefix}Z`;
    const spdKey = `${prefix}Speed`;
    const yawKey = `${prefix}Yaw`;
    const curX = unit[xKey];
    const curZ = unit[zKey];
    const steered = avoidCar ? steerAroundVehicle(curX, curZ, tx, tz, avoidCar, 0.62) : { x: tx, z: tz };
    const dxGoal = tx - curX;
    const dzGoal = tz - curZ;
    const dGoal = Math.hypot(dxGoal, dzGoal);
    const dx = steered.x - curX;
    const dz = steered.z - curZ;
    const d = Math.hypot(dx, dz);
    if (dGoal > 0.24 && d > 0.05) {
      const step = Math.min(d, moveSpd * dt);
      let nx = curX + (dx / d) * step;
      let nz = curZ + (dz / d) * step;
      const clamped = clampOutsideNearbyCars(nx, nz, unit[`${prefix}InCar`] ? unit.patrolCar : null, 0.56);
      unit[xKey] = clamped.x;
      unit[zKey] = clamped.z;
      unit[spdKey] = moveSpd;
      const moveYaw = (steered.x !== tx || steered.z !== tz) ? Math.atan2(dx, dz) : targetYaw;
      unit[yawKey] += wrapAngle(moveYaw - unit[yawKey]) * Math.min(1, dt * 6.5);
    } else {
      const clamped = clampOutsideNearbyCars(tx, tz, unit[`${prefix}InCar`] ? unit.patrolCar : null, 0.56);
      unit[xKey] = clamped.x;
      unit[zKey] = clamped.z;
      unit[spdKey] = 0;
      unit[yawKey] += wrapAngle(targetYaw - unit[yawKey]) * Math.min(1, dt * 6.5);
    }
  }

  function resetUnitHome(unit) {
    unit.officerInCar = false;
    unit.partnerInCar = false;
    unit.sergeantInCar = false;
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

    for (const [prefix, home] of [
      ['officer', unit.spec.officerHome],
      ['partner', unit.spec.partnerHome || unit.spec.officerHome],
      ['sergeant', unit.spec.sergeantHome || unit.spec.officerHome],
    ]) {
      const gy = computeGroundHeight({ x: home.x, y: 1.7, z: home.z }) || 0;
      unit[`${prefix}X`] = home.x;
      unit[`${prefix}Z`] = home.z;
      unit[`${prefix}Y`] = gy + 1.68;
      unit[`${prefix}Yaw`] = home.heading;
      unit[`${prefix}Speed`] = 0;
    }
  }

  function resetCheckpointPatrol() {
    setDocCheckVisible(false);
    state.phase = 'patrol';
    state.wantedStars = 0;
    state.activeUnitId = null;
    activeUnit = null;
    state.boardingTimer = 0;
    state.chaseElapsed = 0;
    state.interceptTimer = 0;
    state.outOfSightTimer = 0;
    state.evadeTimer = 0;
    state.docCheckTimer = 10.0;
    state.lastWarnSecond = 11;
    state.docCheckCar = null;
    state.seizedOnArrest = false;
    state.bustedTimer = 0;
    state.cuffProgress = 0;
    state.officerReadyBehind = false;
    state.ratchetSoundPlayed = false;
    state.camInitialized = false;
    state.bustedStage = 'none';
    state.stuckTimer = 0;
    state.stuckReverseTimer = 0;
    state.playerTrail.length = 0;
    state.bannerText = '';
    state.bannerCleared = false;

    for (const u of units) {
      resetUnitHome(u);
    }
    syncHUD();
  }

  let latestPlayerPos = null;
  let latestPlayerCar = null;
  let latestPlayerCharacter = null;

  function fileCaseAndArrest(unit, reasonMsg) {
    const targetCar = state.docCheckCar || latestPlayerCar;
    const playerPos = latestPlayerPos;
    const playerChar = latestPlayerCharacter;
    setDocCheckVisible(false);
    state.seizedOnArrest = Boolean(targetCar);
    if (targetCar) {
      onSeizeVehicle?.(targetCar);
    }
    onToast?.(`⚖️ ${reasonMsg}`);
    triggerBusted(unit, playerPos, null, playerChar, false);
  }

  function submitDocuments() {
    if (state.phase !== 'doc_check' || !activeUnit) return false;
    const validMetro = hasKhulnaMetroPlate(state.docCheckCar);
    if (validMetro) {
      const unit = activeUnit;
      setDocCheckVisible(false);
      unit.localPhase = 'cleared';
      unit.clearCooldown = 18.0;
      unit.stopHoldTimer = 0;
      unit.enteredStopBubble = false;
      unit.bannerCleared = true;
      unit.bannerText = '✅ খুলনা মেট্রো কাগজ ঠিক আছে — আপনি যান!';
      state.phase = 'patrol';
      state.activeUnitId = null;
      activeUnit = null;
      state.docCheckCar = null;
      audio.playClearChime();
      onToast?.('✅ খুলনা মেট্রো কাগজপত্র ভেরিফাইড — আপনি যান!');
      syncHUD();
      return true;
    }

    // No Khulna Metro plate -> police files a case, seizes car/bike, & arrests!
    fileCaseAndArrest(activeUnit, 'মামলা দায়ের! গাড়িতে খুলনা মেট্রো প্লেট না থাকায় গাড়ি জব্দ ও গ্রেপ্তার!');
    return false;
  }

  pdcShowBtnEl?.addEventListener('click', (e) => {
    e.stopPropagation();
    submitDocuments();
  });

  function startApproachDriver(unit, playerPos, playerCar) {
    if (state.phase !== 'patrol') return;
    activeUnit = unit;
    state.activeUnitId = unit.spec.id;
    state.phase = 'approach_driver';
    state.docCheckCar = playerCar || null;
    state.docCheckTimer = 10.0;
    state.lastWarnSecond = 11;
    state.bannerCleared = false;
    state.bannerText = '👮 পুলিশ গাড়ির পাশে আসছে কাগজপত্র চেক করার জন্য...';
    audio.playWhistle();
    syncHUD();
  }

  function startChase(unit, playerPos, reason = 'থামার সিগন্যাল অমান্য করে পালিয়েছ! পুলিশ ফরচুনার নিয়ে ধাওয়া করছে!') {
    if (
      state.phase === 'chasing'
      || state.phase === 'intercept_block'
      || state.phase === 'busted'
      || state.phase === 'approach_driver'
      || state.phase === 'doc_check'
    ) {
      return;
    }
    setDocCheckVisible(false);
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
      activeUnit.partnerInCar = true;
      activeUnit.sergeantInCar = true;
      state.boardingTimer = 0.45;
    } else {
      activeUnit.officerInCar = true;
      activeUnit.partnerInCar = true;
      activeUnit.sergeantInCar = true;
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
    setDocCheckVisible(false);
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
      activeUnit.officerInCar = false;
      const carH = activeUnit.patrolCar.state.heading;
      activeUnit.officerX = activeUnit.patrolCar.state.pos.x - Math.cos(carH) * 1.35;
      activeUnit.officerZ = activeUnit.patrolCar.state.pos.z + Math.sin(carH) * 1.35;
      state.officerReadyBehind = false;
    } else {
      activeUnit.officerInCar = false;
      state.officerReadyBehind = false;
    }
    if (activeUnit.partnerInCar || fromCarBlock) {
      activeUnit.partnerInCar = false;
      const carH = activeUnit.patrolCar.state.heading;
      activeUnit.partnerX = activeUnit.patrolCar.state.pos.x + Math.cos(carH) * 1.45;
      activeUnit.partnerZ = activeUnit.patrolCar.state.pos.z - Math.sin(carH) * 1.45;
    }
    if (activeUnit.sergeantInCar || fromCarBlock) {
      activeUnit.sergeantInCar = false;
      const carH = activeUnit.patrolCar.state.heading;
      activeUnit.sergeantX = activeUnit.patrolCar.state.pos.x + Math.cos(carH) * 1.45 - Math.sin(carH) * 1.25;
      activeUnit.sergeantZ = activeUnit.patrolCar.state.pos.z - Math.sin(carH) * 1.45 - Math.cos(carH) * 1.25;
    }

    activeUnit.officerY = (computeGroundHeight({ x: activeUnit.officerX, y: 1.7, z: activeUnit.officerZ }) || py) + 1.68;
    activeUnit.officerYaw = Math.atan2(playerPos.x - activeUnit.officerX, playerPos.z - activeUnit.officerZ);
    state.bustedCamAngle = facing + Math.PI + 0.62;
    syncHUD();
  }

  function recordPlayerBreadcrumb(px, pz) {
    const trail = state.playerTrail;
    const last = trail[trail.length - 1];
    if (!last || Math.hypot(px - last.x, pz - last.z) >= 7.5) {
      trail.push({ x: px, z: pz });
      if (trail.length > 56) trail.shift();
    }
  }

  function pickPursuitTarget(unit, px, pz) {
    const cx = unit.patrolCar.state.pos.x;
    const cz = unit.patrolCar.state.pos.z;
    const distDirect = Math.hypot(px - cx, pz - cz);

    while (state.playerTrail.length > 0) {
      const wp = state.playerTrail[0];
      if (Math.hypot(wp.x - cx, wp.z - cz) < 10.5) {
        state.playerTrail.shift();
      } else {
        break;
      }
    }

    if (distDirect <= 30) {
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
    let tx = targetX;
    let tz = targetZ;

    // On widened 26m Rupsha Expressway, keep target Z cleanly inside the active carriageway away from narrow brick median & outer edge
    if (cx > -1120 && cx < 995 && cz >= 746 && cz <= 792) {
      if (cz <= 764.0) {
        tz = THREE.MathUtils.clamp(tz, 754.2, 767.2);
      } else if (cz >= 770.0) {
        tz = THREE.MathUtils.clamp(tz, 770.2, 782.0);
      }
    }

    const dx = tx - cx;
    const dz = tz - cz;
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

    if (distToPlayer > 6.0 && absSpd < 0.85) {
      state.stuckTimer += dt;
      if (state.stuckTimer > 0.65) {
        state.stuckTimer = 0;
        state.stuckReverseTimer = 0.55;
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

    const steerInput = THREE.MathUtils.clamp(angleDiff * 1.95, -1, 1);
    const sharpTurn = Math.abs(angleDiff) > 0.98;
    let throttle = searchSlow ? 0.65 : 1.0;
    let brake = 0;

    if (sharpTurn && absSpd > 15) {
      throttle = 0.52;
      brake = 0.18;
    } else if (distToPlayer < 4.2 && absSpd > 9.5) {
      throttle = 0;
      brake = 0.72;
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

  function updateStationaryCheckpointUnit(unit, dt, px, pz, playerPos, playerSpeed, playerCar) {
    const { spec } = unit;
    const distHome = Math.hypot(px - spec.checkpointPos.x, pz - spec.checkpointPos.z);
    const distOfficer = Math.hypot(px - unit.officerX, pz - unit.officerZ);
    const distPartner = Math.hypot(px - unit.partnerX, pz - unit.partnerZ);
    const distSergeant = Math.hypot(px - unit.sergeantX, pz - unit.sergeantZ);
    const onMySide = spec.sameSide ? spec.sameSide(px, pz) : true;
    const partnerHome = spec.partnerHome || spec.officerHome;
    const partnerPatrolPos = spec.partnerPatrolPos || partnerHome;
    const sergeantHome = spec.sergeantHome || spec.officerHome;
    const sergeantDirectPos = spec.sergeantDirectPos || sergeantHome;

    let officerPose = null;
    let officerEmote = null;
    let partnerPose = null;
    let partnerEmote = null;
    let sergeantPose = null;
    let sergeantEmote = null;

    unit.partnerPatrolClock += dt;

    if (unit.localPhase === 'cleared') {
      unit.clearCooldown -= dt;
      officerEmote = unit.clearCooldown > 14.5 ? 'greet' : null;
      partnerPose = unit.clearCooldown > 15.2 ? 'radio_watch' : null;
      sergeantPose = unit.clearCooldown > 14.8 ? 'baton_direct' : null;
      if (unit.clearCooldown < 14.0) {
        unit.bannerText = '';
        moveCheckpointOfficer(unit, 'officer', spec.officerHome.x, spec.officerHome.z, 1.85, spec.officerHome.heading, dt, playerCar);
        moveCheckpointOfficer(unit, 'partner', partnerHome.x, partnerHome.z, 1.65, partnerHome.heading, dt, playerCar);
        moveCheckpointOfficer(unit, 'sergeant', sergeantHome.x, sergeantHome.z, 1.55, sergeantHome.heading, dt, playerCar);
      } else {
        for (const prefix of ['officer', 'partner', 'sergeant']) {
          unit[`${prefix}Speed`] = 0;
          const clamped = clampOutsideNearbyCars(unit[`${prefix}X`], unit[`${prefix}Z`], null, 0.56);
          unit[`${prefix}X`] = clamped.x;
          unit[`${prefix}Z`] = clamped.z;
          const aim = Math.atan2(px - unit[`${prefix}X`], pz - unit[`${prefix}Z`]);
          unit[`${prefix}Yaw`] += wrapAngle(aim - unit[`${prefix}Yaw`]) * Math.min(1, dt * 6);
        }
      }
      if (unit.clearCooldown <= 0 && distHome > spec.detectRadius + 6) {
        unit.localPhase = 'patrol';
      }
    } else if (unit.patrolCar.state.driving) {
      startChase(unit, playerPos, 'পুলিশের ফরচুনার গাড়ি নেওয়ার চেষ্টা! ধাওয়া শুরু!');
    } else if (onMySide && distHome <= spec.detectRadius) {
      const aimYaw = Math.atan2(px - unit.officerX, pz - unit.officerZ);
      const partAimYaw = Math.atan2(px - unit.partnerX, pz - unit.partnerZ);
      const sgtAimYaw = Math.atan2(px - unit.sergeantX, pz - unit.sergeantZ);
      // 3 distinct checkpoint roles per post: Lead flags vehicle, Partner checks radio/ANPR, Sergeant directs lane traffic with LED baton
      moveCheckpointOfficer(unit, 'officer', spec.roadCenterPos.x, spec.roadCenterPos.z, 1.85, aimYaw, dt, playerCar);
      moveCheckpointOfficer(unit, 'partner', partnerPatrolPos.x, partnerPatrolPos.z, 1.75, partAimYaw, dt, playerCar);
      moveCheckpointOfficer(unit, 'sergeant', sergeantDirectPos.x, sergeantDirectPos.z, 1.60, sgtAimYaw, dt, playerCar);
      officerPose = 'stop_signal';
      partnerPose = 'radio_watch';
      sergeantPose = 'baton_direct';

      if (!unit.whistlePlayedForStop && distHome <= spec.alertRadius) {
        unit.whistlePlayedForStop = true;
        audio.playWhistle();
      }
      if (distHome <= spec.enterBubbleRadius) {
        unit.enteredStopBubble = true;
      }

      if ((distOfficer <= 1.55 || distPartner <= 1.55 || distSergeant <= 1.55) && Math.abs(playerSpeed) > 4.8) {
        startChase(unit, playerPos, 'পুলিশ চেকপোস্টে ধাক্কা দিয়ে পালানোর চেষ্টা!');
      } else if (distHome <= spec.stopRadius && Math.abs(playerSpeed) <= 2.35) {
        unit.stopHoldTimer += dt;
        unit.blowPastTimer = 0;
        unit.bannerCleared = false;
        unit.bannerText = `✋ ${spec.labelBn} · থামুন — পুলিশ পাশে আসছে...`;
        if (unit.stopHoldTimer >= 0.55 && state.phase === 'patrol') {
          startApproachDriver(unit, playerPos, playerCar);
        }
      } else {
        unit.stopHoldTimer = Math.max(0, unit.stopHoldTimer - dt * 1.4);
        unit.bannerCleared = false;
        unit.bannerText = `✋ ${spec.labelBn}! সিগন্যাল, ব্যাটন ও ওয়্যারলেস চেক চলছে`;

        if (distHome <= spec.stopRadius && Math.abs(playerSpeed) > 4.5) {
          unit.blowPastTimer += dt;
        } else {
          unit.blowPastTimer = Math.max(0, unit.blowPastTimer - dt);
        }

        const fledOut = unit.enteredStopBubble && distHome > spec.fleeRadius && Math.abs(playerSpeed) > 2.2;
        const blastedThrough = unit.blowPastTimer >= 0.45;
        if (fledOut || blastedThrough) {
          startChase(unit, playerPos, `${spec.labelBn}-এর সিগন্যাল অমান্য করে পালানোর চেষ্টা! পুলিশ ফরচুনার নিয়ে ধাওয়া করছে!`);
        }
      }
    } else {
      unit.enteredStopBubble = false;
      unit.stopHoldTimer = 0;
      unit.blowPastTimer = 0;
      unit.whistlePlayedForStop = false;
      unit.bannerText = '';
      moveCheckpointOfficer(unit, 'officer', spec.officerHome.x, spec.officerHome.z, 1.85, spec.officerHome.heading, dt, playerCar);

      const cycle = unit.partnerPatrolClock % 14.0;
      if (cycle < 7.5) {
        moveCheckpointOfficer(unit, 'partner', partnerPatrolPos.x, partnerPatrolPos.z, 1.25, partnerHome.heading, dt, playerCar);
        if (cycle > 2.2) partnerPose = 'radio_watch';
      } else {
        moveCheckpointOfficer(unit, 'partner', partnerHome.x, partnerHome.z, 1.25, partnerHome.heading, dt, playerCar);
        if (cycle > 10.5) partnerPose = 'radio_watch';
      }

      moveCheckpointOfficer(unit, 'sergeant', sergeantHome.x, sergeantHome.z, 1.30, sergeantHome.heading, dt, playerCar);
      sergeantPose = 'sergeant_command';
    }

    return {
      distHome,
      roleStates: {
        officer: { pose: officerPose, emote: officerEmote },
        partner: { pose: partnerPose, emote: partnerEmote },
        sergeant: { pose: sergeantPose, emote: sergeantEmote },
      },
    };
  }

  function syncUnitActorMesh(unit, dt, roleStates = {}) {
    const isFarIdle = Boolean(
      unit !== activeUnit
      && latestPlayerPos
      && (((latestPlayerPos.x - unit.officerX) ** 2 + (latestPlayerPos.z - unit.officerZ) ** 2) > 165 * 165)
    );
    if (isFarIdle) {
      unit._farActorTick = (unit._farActorTick || 0) + 1;
      if (unit._farActorTick > 2 && (unit._farActorTick % 24) !== 0) return;
    } else {
      unit._farActorTick = 0;
    }

    const actors = [
      ['officer', unit.officerActor, unit.officerInCar],
      ['partner', unit.partnerActor, unit.partnerInCar],
      ['sergeant', unit.sergeantActor, unit.sergeantInCar],
    ];
    for (let i = 0; i < actors.length; i++) {
      const [prefix, actor, inCar] = actors[i];
      const rs = roleStates[prefix] || {};
      const rx = unit[`${prefix}X`];
      const rz = unit[`${prefix}Z`];
      const rYaw = unit[`${prefix}Yaw`];
      const rSpeed = unit[`${prefix}Speed`];
      const posObj = unit[`${prefix}Pos`];
      const gy = computeGroundHeight({ x: rx, y: 1.7, z: rz }) || 0;
      const ry = gy + 1.68;
      unit[`${prefix}Y`] = ry;
      posObj.set(rx, ry, rz);

      actor.state.emote = rs.emote || null;
      actor.state.facingYaw = rYaw;
      actor.update(dt, {
        position: posObj,
        yaw: rYaw + Math.PI,
        speed: rSpeed,
        maxSpeed: 7.5,
        grounded: true,
        isSprinting: rSpeed > 4.6,
        moveDirX: Math.sin(rYaw),
        moveDirZ: Math.cos(rYaw),
        inStudio: false,
        hideMesh: Boolean(inCar) || isFarIdle,
        customPose: rs.pose || null,
        customTargetWorld: rs.target || null,
        customPoseProgress: rs.progress || 0,
      });
    }
  }

  function update(dt, {
    inStudio,
    playerPos,
    playerSpeed,
    playerCar,
    playerCharacter,
    camera,
  }) {
    latestPlayerPos = playerPos;
    latestPlayerCar = playerCar;
    latestPlayerCharacter = playerCharacter;

    const showActors = !inStudio;
    for (const unit of units) {
      if (inStudio) {
        if (unit.patrolCar?.group && unit.patrolCar.group.visible) {
          unit.patrolCar.group.visible = false;
        }
        unit.propsGroup.visible = false;
      } else {
        const dHomeSq = (playerPos.x - unit.spec.checkpointPos.x) ** 2 + (playerPos.z - unit.spec.checkpointPos.z) ** 2;
        unit.propsGroup.visible = (unit === activeUnit) || dHomeSq < 185 * 185;
        if (unit === activeUnit && unit.patrolCar?.group && !unit.patrolCar.group.visible) {
          unit.patrolCar.group.visible = true;
        }
      }
    }

    if (inStudio) {
      setDocCheckVisible(false);
      for (const unit of units) {
        for (const [actor, posObj] of [
          [unit.officerActor, unit.officerPos],
          [unit.partnerActor, unit.partnerPos],
          [unit.sergeantActor, unit.sergeantPos],
        ]) {
          actor.update(dt, {
            position: posObj,
            yaw: 0,
            speed: 0,
            grounded: true,
            hideMesh: true,
          });
        }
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
      if (dHome < 230 || dCar < 230 || unit === activeUnit) {
        unit.patrolCar.ensureLoaded?.();
      }
    }

    // Smoothly halt pulled-over vehicle during inspection and walk AROUND car perimeter (never through the vehicle!)
    if ((state.phase === 'approach_driver' || state.phase === 'doc_check') && activeUnit) {
      const unit = activeUnit;
      let docTargets = null;
      if (playerCar) {
        state.docCheckCar = playerCar;
        playerCar.state.speed *= Math.max(0, 1 - dt * 6.5);
        playerCar.state.lateralVel *= Math.max(0, 1 - dt * 8.5);
        if (Math.abs(playerCar.state.speed) < 0.08) playerCar.state.speed = 0;
        if (Math.abs(playerCar.state.lateralVel) < 0.05) playerCar.state.lateralVel = 0;
        docTargets = getDriverWindowTarget(playerCar);
        state.docTargetX = docTargets.driverX;
        state.docTargetZ = docTargets.driverZ;
      } else {
        const aimAngle = Math.atan2(unit.officerX - px, unit.officerZ - pz);
        state.docTargetX = px + Math.sin(aimAngle) * 1.18;
        state.docTargetZ = pz + Math.cos(aimAngle) * 1.18;
      }

      if (state.phase === 'approach_driver') {
        const dxGoal = state.docTargetX - unit.officerX;
        const dzGoal = state.docTargetZ - unit.officerZ;
        const dWalkGoal = Math.hypot(dxGoal, dzGoal);
        const steered = playerCar
          ? steerAroundVehicle(unit.officerX, unit.officerZ, state.docTargetX, state.docTargetZ, playerCar, 0.56)
          : { x: state.docTargetX, z: state.docTargetZ };
        const dx = steered.x - unit.officerX;
        const dz = steered.z - unit.officerZ;
        const dStep = Math.hypot(dx, dz);
        if (dWalkGoal > 0.35 && dStep > 0.04) {
          const walkSpd = 2.45;
          const step = Math.min(dStep, walkSpd * dt);
          const nx = unit.officerX + (dx / dStep) * step;
          const nz = unit.officerZ + (dz / dStep) * step;
          const clamped = clampOutsideNearbyCars(nx, nz, null, 0.58);
          unit.officerX = clamped.x;
          unit.officerZ = clamped.z;
          unit.officerYaw += wrapAngle(Math.atan2(dx, dz) - unit.officerYaw) * Math.min(1, dt * 7);
          unit.officerSpeed = walkSpd;
        } else {
          const clamped = clampOutsideNearbyCars(state.docTargetX, state.docTargetZ, null, 0.58);
          unit.officerX = clamped.x;
          unit.officerZ = clamped.z;
          unit.officerSpeed = 0;
          unit.officerYaw = Math.atan2(px - unit.officerX, pz - unit.officerZ);
          state.phase = 'doc_check';
          state.docCheckTimer = 10.0;
          state.lastWarnSecond = 11;
          state.bannerText = '';
          setDocCheckVisible(true);
        }
      } else {
        // doc_check: 10-second inspection countdown outside the driver window (kept strictly outside car hull)
        const clamped = clampOutsideNearbyCars(state.docTargetX, state.docTargetZ, null, 0.58);
        unit.officerX = clamped.x;
        unit.officerZ = clamped.z;
        unit.officerSpeed = 0;
        unit.officerYaw += wrapAngle(Math.atan2(px - unit.officerX, pz - unit.officerZ) - unit.officerYaw) * Math.min(1, dt * 8);
        state.docCheckTimer = Math.max(0, state.docCheckTimer - dt);
        const curSec = Math.ceil(state.docCheckTimer);
        if (curSec <= 4 && curSec >= 1 && curSec < state.lastWarnSecond) {
          state.lastWarnSecond = curSec;
          audio.playTickWarn();
        }
        if (state.docCheckTimer <= 0) {
          fileCaseAndArrest(
            unit,
            hasKhulnaMetroPlate(state.docCheckCar)
              ? '১০ সেকেন্ডে কাগজ না দেখানোয় মামলা দায়ের — গাড়ি/বাইক জব্দ ও গ্রেপ্তার!'
              : 'খুলনা মেট্রো কাগজ না থাকায় মামলা দায়ের — গাড়ি/বাইক জব্দ ও গ্রেপ্তার!',
          );
          return;
        }
      }

      let partnerDocTargetX = px + Math.sin(unit.partnerYaw) * 1.4;
      let partnerDocTargetZ = pz + Math.cos(unit.partnerYaw) * 1.4;
      let sergeantDocTargetX = px + Math.sin(unit.sergeantYaw) * 1.8;
      let sergeantDocTargetZ = pz + Math.cos(unit.sergeantYaw) * 1.8;
      const partnerLookYaw = Math.atan2(px - unit.partnerX, pz - unit.partnerZ);
      const sergeantLookYaw = Math.atan2(px - unit.sergeantX, pz - unit.sergeantZ);
      if (docTargets) {
        partnerDocTargetX = docTargets.partnerX;
        partnerDocTargetZ = docTargets.partnerZ;
        sergeantDocTargetX = docTargets.sergeantX;
        sergeantDocTargetZ = docTargets.sergeantZ;
      } else {
        const aimAngle = Math.atan2(unit.officerX - px, unit.officerZ - pz);
        partnerDocTargetX = px + Math.sin(aimAngle + 1.65) * 2.15;
        partnerDocTargetZ = pz + Math.cos(aimAngle + 1.65) * 2.15;
        sergeantDocTargetX = px + Math.sin(aimAngle - 1.65) * 2.25;
        sergeantDocTargetZ = pz + Math.cos(aimAngle - 1.65) * 2.25;
      }

      moveCheckpointOfficer(unit, 'partner', partnerDocTargetX, partnerDocTargetZ, 1.95, partnerLookYaw, dt, playerCar);
      moveCheckpointOfficer(unit, 'sergeant', sergeantDocTargetX, sergeantDocTargetZ, 1.85, sergeantLookYaw, dt, playerCar);

      for (const u of units) {
        if (u === unit) {
          syncUnitActorMesh(u, dt, {
            partner: { pose: u.partnerSpeed < 0.3 ? 'plate_inspect' : null, target: playerPos },
            sergeant: { pose: u.sergeantSpeed < 0.3 ? 'flashlight_sweep' : null, target: playerPos },
          });
        } else {
          const res = updateStationaryCheckpointUnit(u, dt, px, pz, playerPos, playerSpeed, playerCar);
          syncUnitActorMesh(u, dt, res.roleStates);
        }
      }
      syncHUD();
      return;
    }

    // Fast Front-Block Maneuver when chasing a stuck/stopped vehicle
    if (state.phase === 'intercept_block' && activeUnit) {
      const unit = activeUnit;
      state.interceptTimer += dt;
      const pHeading = playerCar ? playerCar.state.heading : (playerCharacter?.state?.facingYaw ?? 0);
      const frontBlockX = px + Math.sin(pHeading) * 4.6;
      const frontBlockZ = pz + Math.cos(pHeading) * 4.6;
      const dBlock = Math.hypot(frontBlockX - unit.patrolCar.state.pos.x, frontBlockZ - unit.patrolCar.state.pos.z);

      if (Math.abs(playerSpeed) > 7.5 && dBlock > 8.0) {
        state.phase = 'chasing';
      } else if (dBlock <= 4.2 || state.interceptTimer >= 0.48) {
        triggerBusted(unit, playerPos, playerCar, playerCharacter, true);
        return;
      } else {
        drivePursuitFortuner(unit, dt, frontBlockX, frontBlockZ, dBlock, false);
        for (const pfx of ['officer', 'partner', 'sergeant']) {
          unit[`${pfx}X`] = unit.patrolCar.state.pos.x;
          unit[`${pfx}Z`] = unit.patrolCar.state.pos.z;
          unit[`${pfx}Yaw`] = unit.patrolCar.state.heading;
        }
      }

      for (const u of units) {
        if (u === unit) {
          syncUnitActorMesh(u, dt);
        } else {
          const idleRes = updateStationaryCheckpointUnit(u, dt, px, pz, playerPos, playerSpeed, playerCar);
          syncUnitActorMesh(u, dt, idleRes.roleStates);
        }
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
      const closeBehindDist = 0.41;
      const targetOffX = playerPos.x - Math.sin(facing) * closeBehindDist;
      const targetOffZ = playerPos.z - Math.cos(facing) * closeBehindDist;
      const dToBehind = Math.hypot(targetOffX - unit.officerX, targetOffZ - unit.officerZ);

      if (!state.officerReadyBehind && dToBehind > 0.06 && state.bustedTimer < 0.85) {
        const runSpd = 8.4;
        const steered = latestPlayerCar
          ? steerAroundVehicle(unit.officerX, unit.officerZ, targetOffX, targetOffZ, latestPlayerCar, 0.45)
          : { x: targetOffX, z: targetOffZ };
        const sdx = steered.x - unit.officerX;
        const sdz = steered.z - unit.officerZ;
        const sDist = Math.hypot(sdx, sdz) || dToBehind;
        const step = Math.min(sDist, runSpd * dt);
        const clamped = clampOutsideNearbyCars(
          unit.officerX + (sdx / sDist) * step,
          unit.officerZ + (sdz / sDist) * step,
          null,
          0.35,
        );
        unit.officerX = clamped.x;
        unit.officerZ = clamped.z;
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

      // Officer 2 (Partner): front-right perimeter guard; Officer 3 (Sergeant): rear-left baton command
      const guardX = playerPos.x + Math.sin(facing + 0.95) * 2.15;
      const guardZ = playerPos.z + Math.cos(facing + 0.95) * 2.15;
      moveCheckpointOfficer(unit, 'partner', guardX, guardZ, 6.2, Math.atan2(playerPos.x - unit.partnerX, playerPos.z - unit.partnerZ), dt, null);

      const sgtX = playerPos.x + Math.sin(facing - 2.35) * 2.35;
      const sgtZ = playerPos.z + Math.cos(facing - 2.35) * 2.35;
      moveCheckpointOfficer(unit, 'sergeant', sgtX, sgtZ, 5.6, Math.atan2(playerPos.x - unit.sergeantX, playerPos.z - unit.sergeantZ), dt, null);

      for (const u of units) {
        if (u === unit) {
          syncUnitActorMesh(u, dt, {
            officer: { pose: state.officerReadyBehind ? 'handcuffing' : null, target: state.playerTargetWristWorld, progress: state.cuffProgress },
            partner: { pose: u.partnerSpeed < 0.4 ? 'perimeter_guard' : null, target: playerPos, progress: state.cuffProgress },
            sergeant: { pose: u.sergeantSpeed < 0.4 ? 'sergeant_command' : null, target: playerPos, progress: state.cuffProgress },
          });
        } else {
          syncUnitActorMesh(u, dt);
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
          unit.officerSpeed = 7.8;
        }
        if (state.boardingTimer <= 0 || dDoor <= 0.55) {
          state.boardingTimer = 0;
          unit.officerInCar = true;
          unit.patrolCar.enterAICar?.();
          unit.patrolCar.setPoliceSirenMode?.('wail');
        }
      } else if (!unit.officerInCar) {
        const dx = px - unit.officerX;
        const dz = pz - unit.officerZ;
        const dFoot = Math.hypot(dx, dz);
        if (playerCar && dFoot > 11.0) {
          unit.officerInCar = true;
          unit.patrolCar.enterAICar?.();
          unit.patrolCar.setPoliceSirenMode?.('wail');
        } else if (dFoot <= 1.75 && !playerCar) {
          state.seizedOnArrest = false;
          triggerBusted(unit, playerPos, playerCar, playerCharacter, false);
          return;
        } else {
          const runSpd = 8.2;
          const steered = steerAroundVehicle(unit.officerX, unit.officerZ, px, pz, unit.patrolCar, 0.56);
          const sdx = steered.x - unit.officerX;
          const sdz = steered.z - unit.officerZ;
          const sDist = Math.hypot(sdx, sdz);
          const move = Math.min(Math.max(0, dFoot - 0.8), runSpd * dt);
          if (dFoot > 0.1 && sDist > 0.05) {
            const clamped = clampOutsideNearbyCars(
              unit.officerX + (sdx / sDist) * move,
              unit.officerZ + (sdz / sDist) * move,
              null,
              0.48,
            );
            unit.officerX = clamped.x;
            unit.officerZ = clamped.z;
            unit.officerYaw = Math.atan2(sdx, sdz);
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
          if (u.officerInCar || state.boardingTimer > 0) {
            for (const pfx of ['partner', 'sergeant']) {
              u[`${pfx}InCar`] = true;
              u[`${pfx}X`] = u.patrolCar.state.pos.x;
              u[`${pfx}Z`] = u.patrolCar.state.pos.z;
              u[`${pfx}Yaw`] = u.patrolCar.state.heading;
              u[`${pfx}Speed`] = 0;
            }
          } else {
            u.partnerInCar = false;
            u.sergeantInCar = false;
            const pFacing = playerCharacter?.state?.facingYaw ?? 0;
            for (const [pfx, angleOff, distR, spd] of [
              ['partner', 1.05, 2.25, 7.6],
              ['sergeant', -2.35, 2.45, 6.8],
            ]) {
              const fx = px + Math.sin(pFacing + angleOff) * distR;
              const fz = pz + Math.cos(pFacing + angleOff) * distR;
              moveCheckpointOfficer(u, pfx, fx, fz, spd, Math.atan2(px - u[`${pfx}X`], pz - u[`${pfx}Z`]), dt);
            }
          }
          syncUnitActorMesh(u, dt, {
            partner: { pose: (!u.partnerInCar && u.partnerSpeed < 0.4) ? 'perimeter_guard' : null, target: playerPos },
            sergeant: { pose: (!u.sergeantInCar && u.sergeantSpeed < 0.4) ? 'sergeant_command' : null, target: playerPos },
          });
        } else {
          const idleRes = updateStationaryCheckpointUnit(u, dt, px, pz, playerPos, playerSpeed, playerCar);
          syncUnitActorMesh(u, dt, idleRes.roleStates);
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
      const res = updateStationaryCheckpointUnit(u, dt, px, pz, playerPos, playerSpeed, playerCar);
      syncUnitActorMesh(u, dt, res.roleStates);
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
    return (
      state.phase === 'busted'
      || state.phase === 'intercept_block'
      || state.phase === 'approach_driver'
      || state.phase === 'doc_check'
    );
  }

  return {
    state,
    units,
    patrolCar: units[0].patrolCar,
    officerActor: units[0].officerActor,
    partnerActor: units[0].partnerActor,
    sergeantActor: units[0].sergeantActor,
    checkpointPos: CHECKPOINT_SPECS[0].checkpointPos,
    checkpointPositions: state.checkpointPositions,
    hasKhulnaMetroPlate,
    submitDocuments,
    isDocCheckOpen: () => state.docCheckOpen,
    update,
    isPlayerLocked,
    resetCheckpointPatrol,
    triggerTestChase: (unitId = 'rupsha_highway') => {
      const target = units.find((u) => u.spec.id === unitId) || units[0];
      startChase(target, latestPlayerPos || target.officerPos, 'টেস্ট ধাওয়া শুরু!');
    },
  };
}
