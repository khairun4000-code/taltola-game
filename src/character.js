import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { VOICE_CLIPS, VOICE_BUS } from './voice-clips.js';
import { createAAAFacialController, applyAAASkinShader, AAA_EMOTION_PRESETS } from './aaa-facial-system.js';

const MODEL_URL = './assets/player-bangladeshi.glb?v=v8clean';
const IPHONE_MODEL_URL = './assets/iphone_18_pro_max_burgundy.glb';
const DRACO_PATH = './draco/gltf/';
const PLAYER_EYE_HEIGHT = 1.68;

let sharedBurgundyIphonePromise = null;
function loadSharedBurgundyIPhone() {
  if (!sharedBurgundyIphonePromise) {
    const phoneLoader = new GLTFLoader();
    sharedBurgundyIphonePromise = new Promise((resolve) => {
      phoneLoader.load(
        IPHONE_MODEL_URL,
        (gltf) => {
          const src = gltf.scene;
          src.traverse((ch) => {
            if (!ch.isMesh) return;
            ch.castShadow = false;
            ch.receiveShadow = false;
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            for (let i = 0; i < mats.length; i++) {
              const m = mats[i];
              if (!m) continue;
              if (/Screen/i.test(m.name || '')) {
                // Keep OLED Burgundy iPhone 18 Pro Max screen vividly lit & crisp!
                m.emissiveIntensity = Math.max(m.emissiveIntensity || 1.0, 1.35);
                m.roughness = 0.08;
              } else if (/Cherry_Backpanel|Cherry_Side|Cherry_Apple|Lens|Glass/i.test(m.name || '')) {
                m.envMapIntensity = 1.45;
              }
            }
          });
          resolve(src);
        },
        undefined,
        () => resolve(null),
      );
    });
  }
  return sharedBurgundyIphonePromise;
}

export const CHARACTER_ROSTER = [
  {
    id: 'aaa_hero',
    name: 'Shourjo · AAA Digital Human',
    shortName: 'Shourjo',
    subtitle: 'Black Polo · 52 ARKit · EN/BN Lip-Sync',
    modelUrl: './assets/player-aaa-hero.glb?v=v15hands4k',
    studioX: 0.0,
    studioYaw: 0.0,
  },
  {
    id: 'sabit',
    name: 'Sabit · Cream Panjabi',
    shortName: 'Sabit',
    subtitle: 'Classic Hero · Cream Panjabi',
    modelUrl: './assets/player-bangladeshi.glb?v=v8clean',
    studioX: -1.16,
    studioYaw: 0.16,
  },
  {
    id: 'kurta_blue',
    name: 'Huzzatullah · Blue Panjabi',
    shortName: 'Huzzatullah',
    subtitle: 'HD Face · Blue Panjabi',
    modelUrl: './assets/player-kurta-blue.glb?v=v2hd',
    studioX: 1.16,
    studioYaw: -0.16,
  },
];

const CLIP_FALLBACKS = {
  Angry1: 'Flex',
  Angry2: 'Combo',
  Greet: 'Wave',
  StandingRelax: 'Idle',
  Dribble: 'Dance1',
};

// Full Apple ARKit 52-Blendshape speech visemes (driven across AvatarHead, AvatarEyelashes & AvatarTeethLower!)
const SPEECH_VISEMES = {
  SIL: { jawOpen: 0.00, mouthClose: 0.04, mouthSmileLeft: 0.08, mouthSmileRight: 0.07 },
  AA:  { jawOpen: 0.44, mouthLowerDownLeft: 0.24, mouthLowerDownRight: 0.24, mouthUpperUpLeft: 0.14, mouthUpperUpRight: 0.14, cheekSquintLeft: 0.10, cheekSquintRight: 0.10 },
  AH:  { jawOpen: 0.30, mouthStretchLeft: 0.20, mouthStretchRight: 0.20, mouthUpperUpLeft: 0.12, mouthUpperUpRight: 0.12, mouthLowerDownLeft: 0.14, mouthLowerDownRight: 0.14 },
  EE:  { jawOpen: 0.18, mouthStretchLeft: 0.56, mouthStretchRight: 0.56, mouthSmileLeft: 0.28, mouthSmileRight: 0.26, mouthUpperUpLeft: 0.22, mouthUpperUpRight: 0.22, cheekSquintLeft: 0.16, cheekSquintRight: 0.16 },
  OH:  { jawOpen: 0.28, mouthFunnel: 0.72, mouthPucker: 0.28, mouthShrugLower: 0.16 },
  OO:  { jawOpen: 0.14, mouthFunnel: 0.42, mouthPucker: 0.78, mouthShrugUpper: 0.14, mouthShrugLower: 0.18 },
  PP:  { jawOpen: 0.00, mouthClose: 0.55, mouthPressLeft: 0.72, mouthPressRight: 0.72, mouthRollLower: 0.26, mouthRollUpper: 0.22 },
  FF:  { jawOpen: 0.10, mouthRollLower: 0.78, mouthUpperUpLeft: 0.26, mouthUpperUpRight: 0.26, mouthShrugLower: 0.20 },
  TH:  { jawOpen: 0.26, mouthLowerDownLeft: 0.22, mouthLowerDownRight: 0.22, mouthUpperUpLeft: 0.18, mouthUpperUpRight: 0.18, jawForward: 0.12 },
  SS:  { jawOpen: 0.14, mouthStretchLeft: 0.38, mouthStretchRight: 0.38, mouthUpperUpLeft: 0.26, mouthUpperUpRight: 0.26, mouthLowerDownLeft: 0.20, mouthLowerDownRight: 0.20, mouthDimpleLeft: 0.14, mouthDimpleRight: 0.14 },
  KK:  { jawOpen: 0.34, mouthLowerDownLeft: 0.18, mouthLowerDownRight: 0.18, mouthUpperUpLeft: 0.12, mouthUpperUpRight: 0.12, mouthFunnel: 0.15 },
};

// Realistic Bengali/conversational speech syllable timeline: [viseme, durationSec, stress(0..1)]
const SPEECH_TIMELINE = [
  ['PP', 0.085, 0.2], ['AA', 0.150, 0.9], ['TH', 0.095, 0.3], ['OH', 0.155, 0.7],
  ['SS', 0.095, 0.2], ['EE', 0.140, 0.6], ['PP', 0.080, 0.1], ['AH', 0.125, 0.5],
  ['TH', 0.090, 0.3], ['OO', 0.145, 0.8], ['SIL', 0.280, 0.0],
  ['KK', 0.115, 0.6], ['EE', 0.135, 0.7], ['FF', 0.095, 0.3], ['AA', 0.160, 1.0],
  ['TH', 0.090, 0.4], ['AH', 0.120, 0.4], ['PP', 0.085, 0.2], ['OH', 0.155, 0.8],
  ['SS', 0.090, 0.2], ['AA', 0.140, 0.6], ['TH', 0.090, 0.3], ['EE', 0.130, 0.5],
  ['SIL', 0.360, 0.0],
  ['AA', 0.140, 0.8], ['PP', 0.085, 0.2], ['AH', 0.125, 0.5], ['TH', 0.095, 0.4],
  ['OO', 0.145, 0.7], ['FF', 0.095, 0.3], ['EE', 0.135, 0.7], ['KK', 0.115, 0.5],
  ['OH', 0.150, 0.9], ['TH', 0.090, 0.3], ['AA', 0.135, 0.6], ['PP', 0.080, 0.2],
  ['SIL', 0.320, 0.0],
];
const SPEECH_TOTAL_DUR = SPEECH_TIMELINE.reduce((acc, s) => acc + s[1], 0);

const ARKIT_MORPH_KEYS = [
  'jawOpen', 'jawForward', 'jawLeft', 'jawRight',
  'mouthClose', 'mouthFunnel', 'mouthPucker',
  'mouthSmileLeft', 'mouthSmileRight',
  'mouthStretchLeft', 'mouthStretchRight',
  'mouthUpperUpLeft', 'mouthUpperUpRight',
  'mouthLowerDownLeft', 'mouthLowerDownRight',
  'mouthRollLower', 'mouthRollUpper',
  'mouthPressLeft', 'mouthPressRight',
  'mouthShrugLower', 'mouthShrugUpper',
  'mouthDimpleLeft', 'mouthDimpleRight',
  'mouthFrownLeft', 'mouthFrownRight',
  'cheekSquintLeft', 'cheekSquintRight', 'cheekPuff',
  'noseSneerLeft', 'noseSneerRight',
  'browInnerUp', 'browOuterUpLeft', 'browOuterUpRight', 'browDownLeft', 'browDownRight',
  'eyeBlinkLeft', 'eyeBlinkRight', 'eyeSquintLeft', 'eyeSquintRight', 'eyeWideLeft', 'eyeWideRight',
  'eyeLookInLeft', 'eyeLookOutLeft', 'eyeLookInRight', 'eyeLookOutRight',
  'eyeLookUpLeft', 'eyeLookUpRight', 'eyeLookDownLeft', 'eyeLookDownRight',
];

const EMOTE_CLIP_MAP = {
  pocket: 'Pocket',
  wave: 'Wave',
  kick: 'Kick',
  kick2: 'Kick2',
  combo: 'Combo',
  flex: 'Flex',
  dance1: 'Dance1',
  dance2: 'Dance2',
  cheer: 'Cheer',
  clap: 'Clap',
  phone: 'PhoneCall',
  mobile: 'MobileGame',
  laugh: 'Laugh',
  warmup: 'WarmUp',
  hug: 'Hug',
  sit: 'Sit',
  climb: 'Climb',
  fall: 'Fall',
  jumpdown: 'JumpDown',
  flip: 'Flip',
  dive: 'Dive',
  swim: 'Swim',
  hit: 'HitBody',
  idlelook: 'IdleLook',
  greet: 'Greet',
  angry1: 'Angry1',
  angry2: 'Angry2',
  dribble: 'Dribble',
  relax: 'StandingRelax',
};

const EMOTE_DURATIONS = {
  dance1: 8.0,
  dance2: 9.0,
  cheer: 5.5,
  clap: 5.5,
  wave: 3.4,
  kick: 1.4,
  kick2: 1.2,
  combo: 2.6,
  flex: 3.6,
  phone: 9.0,
  mobile: 9.0,
  laugh: 5.0,
  warmup: 7.0,
  hug: 4.5,
  pocket: 35.0,
  sit: 3600.0,
  climb: 2.8,
  fall: 3.0,
  jumpdown: 1.6,
  flip: 2.4,
  dive: 2.2,
  swim: 8.0,
  hit: 1.2,
};

const ONCE_CLIPS = new Set(['PunchL', 'PunchR', 'Kick', 'Kick2', 'JumpDown', 'HitBody', 'Dive', 'Flip']);

function wrapAngleDelta(diff) {
  return Math.atan2(Math.sin(diff), Math.cos(diff));
}

function findBoneBySuffix(rootObj, suffix) {
  let found = null;
  const target = suffix.toLowerCase();
  rootObj.traverse((obj) => {
    if (!found && obj.isBone && obj.name.toLowerCase().endsWith(target)) {
      found = obj;
    }
  });
  return found;
}

/**
 * Loads the rigged Bangladeshi character GLB (Mixamo skeleton + 30 NLA mocap clips)
 * and drives locomotion, parkour (Climb, Fall, JumpDown, Flip, Dive, Swim),
 * 4-move combat, lifestyle emotes, and crisp 4K PBR rendering across all quality tiers.
 */
export function createPlayerCharacter(scene, manager, options = {}) {
  const modelUrl = options.modelUrl || MODEL_URL;
  const isAAAHero = options.id === 'aaa_hero';
  let aaaFacial = null;
  let activeCamera = options.camera || null;
  const root = new THREE.Group();
  root.name = options.id ? `PlayerCharacter_${options.id}` : 'PlayerCharacter';
  scene.add(root);

  const modelHolder = new THREE.Group();
  modelHolder.name = 'PlayerModelHolder';
  root.add(modelHolder);

  // Soft underfoot contact shadow disc for instant grounding even on Low · Smooth HD
  const cCanvas = document.createElement('canvas');
  cCanvas.width = cCanvas.height = 64;
  const cCtx = cCanvas.getContext('2d');
  const cGrad = cCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  cGrad.addColorStop(0, 'rgba(6, 10, 12, 0.56)');
  cGrad.addColorStop(0.55, 'rgba(6, 10, 12, 0.28)');
  cGrad.addColorStop(1, 'rgba(6, 10, 12, 0)');
  cCtx.fillStyle = cGrad;
  cCtx.fillRect(0, 0, 64, 64);
  const cTex = new THREE.CanvasTexture(cCanvas);
  const contactShadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.68),
    new THREE.MeshBasicMaterial({ map: cTex, transparent: true, opacity: 0.26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  );
  contactShadowMesh.rotation.x = -Math.PI / 2;
  contactShadowMesh.position.y = 0.003;
  contactShadowMesh.renderOrder = 2;
  contactShadowMesh.castShadow = false;
  contactShadowMesh.receiveShadow = false;
  contactShadowMesh.visible = false;
  root.add(contactShadowMesh);

  // Subtle pooled underfoot ground-friction dust puffs during sprinting & landings (zero FPS hit across all tiers)
  const footDustPool = [];
  const dustCanvas = document.createElement('canvas');
  dustCanvas.width = dustCanvas.height = 48;
  const dustCtx = dustCanvas.getContext('2d');
  const dustGrad = dustCtx.createRadialGradient(24, 24, 2, 24, 24, 22);
  dustGrad.addColorStop(0, 'rgba(195, 182, 162, 0.42)');
  dustGrad.addColorStop(0.55, 'rgba(176, 165, 148, 0.18)');
  dustGrad.addColorStop(1, 'rgba(160, 150, 136, 0)');
  dustCtx.fillStyle = dustGrad;
  dustCtx.fillRect(0, 0, 48, 48);
  const footDustTex = new THREE.CanvasTexture(dustCanvas);
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: footDustTex, transparent: true, opacity: 0, depthWrite: false }),
    );
    sp.visible = false;
    scene.add(sp);
    footDustPool.push({ sprite: sp, age: 1, life: 0.42, vx: 0, vy: 0, vz: 0, baseScale: 0.18 });
  }
  let footDustCursor = 0;
  let footDustCooldown = 0;
  let prevGroundedState = true;
  function spawnFootFrictionDust(wx, wy, wz, vx = 0, vz = 0, scale = 0.20) {
    const p = footDustPool[footDustCursor];
    footDustCursor = (footDustCursor + 1) % footDustPool.length;
    p.age = 0;
    p.life = 0.36 + Math.random() * 0.14;
    p.vx = vx + (Math.random() - 0.5) * 0.25;
    p.vy = 0.22 + Math.random() * 0.16;
    p.vz = vz + (Math.random() - 0.5) * 0.25;
    p.baseScale = scale;
    p.sprite.position.set(wx, wy + 0.04, wz);
    p.sprite.scale.setScalar(scale);
    p.sprite.material.opacity = 0.45;
    p.sprite.visible = true;
  }
  function updateFootFrictionDust(dt) {
    for (let i = 0; i < footDustPool.length; i++) {
      const p = footDustPool[i];
      if (!p.sprite.visible) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.sprite.visible = false;
        continue;
      }
      const u = p.age / p.life;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vx *= Math.max(0, 1 - dt * 3.5);
      p.vz *= Math.max(0, 1 - dt * 3.5);
      p.vy *= Math.max(0, 1 - dt * 2.2);
      p.sprite.scale.setScalar(p.baseScale * (1 + u * 1.45));
      p.sprite.material.opacity = (1 - u) * (1 - u) * 0.42;
    }
  }

  const state = {
    loaded: false,
    cameraMode: 'back',
    thirdPerson: true,
    studioAnim: 'idle',
    straightGaze: true,
    expression: 'normal',
    talking: false,
    micActive: false,
    voicePlaying: false,
    voiceExpression: null,
    sacredSilence: false,
    speechLevel: 0,
    attackTimer: 0,
    attackType: 0,
    emote: null,
    emoteTimer: 0,
    emoteClock: 0,
    walkCycle: 0,
    facingYaw: Math.PI,
    activeClip: 'Idle',
  };

  let mixer = null;
  let activeClipName = null;
  let activeAction = null;
  let currentQuality = 'high';
  let blinkClock = 0.8;
  let idleStillClock = 0;
  let idleFootDownBlend = 0;
  let reverseWalkBlend = 0;
  let reverseWalkPhase = 0;
  let baseGroundY = 0.007;
  let soleLiftOffset = 0;
  let calibratedFootToSole = 0.095;
  let calibratedToeToSole = 0.032;
  const _footCheckL = new THREE.Vector3();
  const _footCheckR = new THREE.Vector3();
  const _toeCheckL = new THREE.Vector3();
  const _toeCheckR = new THREE.Vector3();
  let headBone = null;
  let neckBone = null;
  let jawBone = null;
  let lLidTop = null;
  let rLidTop = null;
  let hipsBone = null;
  let spineBone = null;
  let spine1Bone = null;
  let spine2Bone = null;
  let leftUpLeg = null;
  let leftLeg = null;
  let leftFoot = null;
  let leftToe = null;
  let rightUpLeg = null;
  let rightLeg = null;
  let rightFoot = null;
  let rightToe = null;
  let leftShoulder = null;
  let leftArm = null;
  let leftArmRoll = null;
  let leftForeArm = null;
  let leftForeArmRoll = null;
  let leftHand = null;
  let rightShoulder = null;
  let rightArm = null;
  let rightArmRoll = null;
  let rightForeArm = null;
  let rightForeArmRoll = null;
  let rightHand = null;
  let handheldPhoneMesh = null;
  let phonePalmFrame = null;
  let phoneActive = false;
  let phoneDrawBlend = 0; // 0 = stowed in pocket, 1 = held in front of chest (fast GTA V draw/stow!)
  let phoneScrollClock = 0;
  let phoneTapTimer = 0;
  const phonePocketPos = new THREE.Vector3();
  const phoneHoldTarget = new THREE.Vector3();
  const phoneCurrTarget = new THREE.Vector3();
  const phoneRestWristPos = new THREE.Vector3();
  const phoneGazeTarget = new THREE.Vector3();
  const phoneGripFingersR = [];
  let leftThumb1 = null;
  let leftThumb2 = null;
  let leftThumb3 = null;
  let leftThumb4 = null;
  let rightThumb1 = null;
  let rightThumb2 = null;
  let rightThumb3 = null;
  let rightThumb4 = null;
  const restLeftThumb1Q = new THREE.Quaternion();
  const restLeftThumb2Q = new THREE.Quaternion();
  const restLeftThumb3Q = new THREE.Quaternion();
  const restRightThumb1Q = new THREE.Quaternion();
  const restRightThumb2Q = new THREE.Quaternion();
  const restRightThumb3Q = new THREE.Quaternion();
  const phoneEnvMaterials = [];
  const jawRestQ = new THREE.Quaternion();
  const lLidRestQ = new THREE.Quaternion();
  const rLidRestQ = new THREE.Quaternion();
  const restHipsQ = new THREE.Quaternion();
  const restHipsPos = new THREE.Vector3();
  const _hipsParentQuat = new THREE.Quaternion();
  const restHipsUpLocal = new THREE.Vector3(0, 1, 0);
  const _hipsDelta = new THREE.Vector3();
  const restSpineQ = new THREE.Quaternion();
  const restSpine1Q = new THREE.Quaternion();
  const restSpine2Q = new THREE.Quaternion();
  const restNeckQ = new THREE.Quaternion();
  const restHeadQ = new THREE.Quaternion();
  const restLeftUpLegQ = new THREE.Quaternion();
  const restLeftLegQ = new THREE.Quaternion();
  const restLeftFootQ = new THREE.Quaternion();
  const restRightUpLegQ = new THREE.Quaternion();
  const restRightLegQ = new THREE.Quaternion();
  const restRightFootQ = new THREE.Quaternion();
  const restLeftShoulderQ = new THREE.Quaternion();
  const restLeftArmQ = new THREE.Quaternion();
  const restLeftArmRollQ = new THREE.Quaternion();
  const restLeftForeArmQ = new THREE.Quaternion();
  const restLeftForeArmRollQ = new THREE.Quaternion();
  const restLeftHandQ = new THREE.Quaternion();
  const restRightShoulderQ = new THREE.Quaternion();
  const restRightArmQ = new THREE.Quaternion();
  const restRightArmRollQ = new THREE.Quaternion();
  const restRightForeArmQ = new THREE.Quaternion();
  const restRightForeArmRollQ = new THREE.Quaternion();
  const restRightHandQ = new THREE.Quaternion();
  let leftPalmSpan = 0.102;
  let rightPalmSpan = 0.102;
  const fingerGripEntries = [];
  const leftHandLocalBasisInv = new THREE.Matrix4();
  const rightHandLocalBasisInv = new THREE.Matrix4();
  const leftForeArmBackLocal = new THREE.Vector3(0, 0, 1);
  const rightForeArmBackLocal = new THREE.Vector3(0, 0, 1);
  let hasLeftHandBasis = false;
  let hasRightHandBasis = false;
  let hasLeftForeArmBack = false;
  let hasRightForeArmBack = false;

  const actions = {};
  const meshEntries = [];
  const morphMeshes = [];

  // Full 52-ARKit Morph Target smoothing & co-articulated speech / Web Audio Formant Lip-Sync state
  const morphCur = Object.fromEntries(ARKIT_MORPH_KEYS.map((k) => [k, 0]));
  let talkClock = 0;
  let gazeClock = 0;
  let headNodPhase = 0;
  let headPitchSmooth = 0;
  let headYawSmooth = 0;
  let headRollSmooth = 0;
  let prevAudioEnergy = 0;
  let nextBlinkTime = 2.6;
  let blinkElapsed = 0;
  let audioCtx = null;
  let audioAnalyser = null;
  let audioFreqData = null;
  let micStream = null;
  let externalAudioSource = null;

  function ensureAudioAnalyser() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (!audioAnalyser) {
      audioAnalyser = audioCtx.createAnalyser();
      audioAnalyser.fftSize = 256;
      audioAnalyser.smoothingTimeConstant = 0.55;
      audioFreqData = new Uint8Array(audioAnalyser.frequencyBinCount);
    }
    return audioAnalyser;
  }

  async function startMicLipSync() {
    if (state.micActive) return true;
    if (!navigator.mediaDevices?.getUserMedia) return false;
    try {
      const analyser = ensureAudioAnalyser();
      if (!analyser) return false;
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const micSource = audioCtx.createMediaStreamSource(micStream);
      micSource.connect(analyser);
      state.micActive = true;
      state.talking = false;
      return true;
    } catch {
      state.micActive = false;
      return false;
    }
  }

  function stopMicLipSync() {
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    state.micActive = false;
    state.speechLevel = 0;
  }

  async function toggleMicLipSync() {
    if (state.micActive) {
      stopMicLipSync();
      return false;
    }
    return await startMicLipSync();
  }

  function connectAudioElement(audioEl) {
    const analyser = ensureAudioAnalyser();
    if (!analyser || !audioEl) return false;
    try {
      externalAudioSource = audioCtx.createMediaElementSource(audioEl);
      externalAudioSource.connect(analyser);
      analyser.connect(audioCtx.destination);
      return true;
    } catch {
      return false;
    }
  }

  let voiceAudioEl = null;
  let voiceSourceNode = null;
  let voiceOnEndCb = null;
  let voicePlayToken = 0;
  const decodedBufferCache = new Map();
  const missingVoiceUrls = new Set();
  let fightVoiceCooldownUntil = 0;
  let fightVoiceIdx = 0;

  // Unlock AudioContext synchronously on first user click/key so Web Audio voices NEVER get blocked!
  function unlockVoiceAudio() {
    ensureAudioAnalyser();
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }
  window.addEventListener('pointerdown', unlockVoiceAudio, { capture: true, passive: true });
  window.addEventListener('keydown', unlockVoiceAudio, { capture: true, passive: true });

  function finishVoicePlayback(token) {
    if (token !== voicePlayToken) return;
    voiceSourceNode = null;
    state.voicePlaying = false;
    state.voiceExpression = null;
    state.speechLevel = 0;
    VOICE_BUS.release(options.id, stopVoiceClip);
    const cb = voiceOnEndCb;
    voiceOnEndCb = null;
    cb?.();
  }

  function stopVoiceClip() {
    voicePlayToken++;
    if (voiceSourceNode) {
      try {
        voiceSourceNode.onended = null;
        voiceSourceNode.stop();
        voiceSourceNode.disconnect();
      } catch {}
      voiceSourceNode = null;
    }
    if (voiceAudioEl) {
      try {
        voiceAudioEl.onended = null;
        voiceAudioEl.pause();
        voiceAudioEl.currentTime = 0;
      } catch {}
    }
    state.voicePlaying = false;
    state.voiceExpression = null;
    state.speechLevel = 0;
    voiceOnEndCb = null;
    VOICE_BUS.release(options.id, stopVoiceClip, 80);
  }

  async function loadDecodedAudioBuffer(url) {
    if (decodedBufferCache.has(url)) return decodedBufferCache.get(url);
    const res = await fetch(url);
    if (!res.ok) {
      missingVoiceUrls.add(url);
      throw new Error(`HTTP ${res.status}`);
    }
    const arrBuf = await res.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrBuf.slice(0));
    decodedBufferCache.set(url, decoded);
    return decoded;
  }

  async function playVoiceClip(urls, { expression = null, volume = 1.0, onEnd = null, interruptSelf = false } = {}) {
    if (state.sacredSilence) {
      onEnd?.();
      return false;
    }
    if (!VOICE_BUS.canSpeak(options.id, { interruptSelf })) {
      onEnd?.();
      return false;
    }
    const candidates = (Array.isArray(urls) ? urls : [urls]).filter((u) => u && !missingVoiceUrls.has(u));
    if (!candidates.length) {
      onEnd?.();
      return false;
    }
    stopVoiceClip();
    if (!VOICE_BUS.claim(options.id, stopVoiceClip)) {
      onEnd?.();
      return false;
    }
    const token = ++voicePlayToken;
    voiceOnEndCb = onEnd || null;
    const clampedVol = THREE.MathUtils.clamp(volume, 0, 1);

    const analyser = ensureAudioAnalyser();
    if (audioCtx && audioCtx.state === 'suspended') {
      try { await audioCtx.resume(); } catch {}
    }

    // Primary path: Web Audio API AudioBufferSourceNode ONLY when AudioContext is actually running!
    // (Prevents silent playback if AudioContext stayed suspended outside a direct user gesture.)
    if (audioCtx && analyser && audioCtx.state === 'running') {
      for (const url of candidates) {
        if (token !== voicePlayToken) return false;
        try {
          const resolvedUrl = new URL(url, window.location.href).href;
          const buffer = await loadDecodedAudioBuffer(resolvedUrl);
          if (token !== voicePlayToken) return false;
          if (audioCtx.state !== 'running') {
            try { await audioCtx.resume(); } catch {}
          }
          if (audioCtx.state !== 'running') break;
          const src = audioCtx.createBufferSource();
          src.buffer = buffer;
          const gainNode = audioCtx.createGain();
          gainNode.gain.value = clampedVol;
          src.connect(gainNode);
          gainNode.connect(analyser);
          analyser.connect(audioCtx.destination);
          voiceSourceNode = src;
          state.voicePlaying = true;
          state.voiceExpression = expression || null;
          src.onended = () => finishVoicePlayback(token);
          src.start(0);
          return true;
        } catch {}
      }
    }

    // Reliable fallback path: direct HTML5 Audio element (never muted by suspended AudioContext!)
    for (const url of candidates) {
      if (token !== voicePlayToken) return false;
      try {
        const resolvedUrl = new URL(url, window.location.href).href;
        if (!voiceAudioEl) {
          voiceAudioEl = new Audio();
          voiceAudioEl.preload = 'auto';
        }
        voiceAudioEl.volume = clampedVol;
        voiceAudioEl.src = resolvedUrl;
        voiceAudioEl.currentTime = 0;
        voiceAudioEl.onended = () => finishVoicePlayback(token);
        voiceAudioEl.onerror = () => finishVoicePlayback(token);
        state.voicePlaying = true;
        state.voiceExpression = expression || null;
        await voiceAudioEl.play();
        return true;
      } catch {
        state.voicePlaying = false;
        state.voiceExpression = null;
      }
    }

    finishVoicePlayback(token);
    return false;
  }

  function playCombatVoice({ force = false } = {}) {
    return false;
  }

  function isVoicePlaying() {
    return Boolean(state.voicePlaying);
  }

  function setTalking(enabled) {
    if (enabled && state.sacredSilence) return false;
    state.talking = Boolean(enabled);
    if (state.talking && state.micActive) stopMicLipSync();
    return state.talking;
  }

  function toggleTalking() {
    if (state.sacredSilence) return false;
    return setTalking(!state.talking);
  }

  function setSacredSilence(enabled) {
    const next = Boolean(enabled);
    state.sacredSilence = next;
    if (next) {
      if (state.voicePlaying) stopVoiceClip();
      if (state.talking) state.talking = false;
      if (state.attackTimer > 0) state.attackTimer = 0;
      if (state.emote === 'kick' || state.emote === 'kick2' || state.emote === 'combo' || state.emote === 'angry1' || state.emote === 'angry2') {
        state.emote = null;
        state.emoteTimer = 0;
      }
      if (state.expression === 'angry') state.expression = 'normal';
    }
    return state.sacredSilence;
  }



  function setMorphWeights(targets, dt) {
    if (!morphMeshes.length) return;
    for (const key of ARKIT_MORPH_KEYS) {
      const tgt = THREE.MathUtils.clamp(targets[key] || 0, 0, 1);
      let atk = 22.0;
      let rel = 15.0;
      if (key.startsWith('eyeBlink') || key.startsWith('mouthPress') || key === 'mouthClose' || key.startsWith('mouthRoll')) {
        atk = 28.0;
        rel = 18.0;
      } else if (key.startsWith('brow') || key.startsWith('cheek') || key.startsWith('eyeSquint') || key.startsWith('mouthSmile')) {
        atk = 9.0;
        rel = 7.0;
      } else if (key.startsWith('eyeLook')) {
        atk = 14.0;
        rel = 10.0;
      }
      const speed = tgt > morphCur[key] ? atk : rel;
      morphCur[key] += (tgt - morphCur[key]) * Math.min(1, dt * speed);
    }
    for (const mesh of morphMeshes) {
      const dict = mesh.morphTargetDictionary;
      const infl = mesh.morphTargetInfluences;
      if (!dict || !infl) continue;
      for (const key of ARKIT_MORPH_KEYS) {
        const idx = dict[key];
        if (idx !== undefined) {
          infl[idx] = morphCur[key];
        }
      }
    }
  }

  const qTempA = new THREE.Quaternion();
  const qTempB = new THREE.Quaternion();
  const eulerTemp = new THREE.Euler(0, 0, 0, 'XYZ');

  let pendingEnvMap = null;
  function applyMeshQuality(quality) {
    currentQuality = quality || 'high';
    // Keep hero & partner characters 100% crisp with full PBR maps, shadows, and clean filtering on EVERY quality tier!
    if (contactShadowMesh.material) {
      contactShadowMesh.material.opacity = currentQuality === 'low' ? 0.52 : 0.28;
    }
    for (const entry of meshEntries) {
      entry.mesh.castShadow = currentQuality !== 'low' && !entry.skipShadowCast;
      entry.mesh.receiveShadow = !entry.noReceiveShadow;
      entry.mesh.material = entry.pbrMat;
    }
  }
  function setEnvironmentMap(envTex) {
    pendingEnvMap = envTex || null;
    for (const entry of meshEntries) {
      const m = entry.pbrMat;
      if (m && 'envMap' in m && m.envMap !== pendingEnvMap) {
        m.envMap = pendingEnvMap;
        m.needsUpdate = true;
      }
    }
    for (let i = 0; i < phoneEnvMaterials.length; i++) {
      const m = phoneEnvMaterials[i];
      if (m && 'envMap' in m && m.envMap !== pendingEnvMap) {
        m.envMap = pendingEnvMap;
        m.needsUpdate = true;
      }
    }
  }

  function resolveClipAction(clipName) {
    if (actions[clipName]) return actions[clipName];
    const fb = CLIP_FALLBACKS[clipName];
    if (fb && actions[fb]) return actions[fb];
    return actions.Idle || null;
  }

  function playClip(clipName, { fade = 0.16, loopOnce = false, timeScale = 1.0, restart = false } = {}) {
    const action = resolveClipAction(clipName);
    if (!action) return;

    action.timeScale = timeScale;
    action.setLoop(loopOnce ? THREE.LoopOnce : THREE.LoopRepeat, loopOnce ? 1 : Infinity);
    action.clampWhenFinished = loopOnce;

    if (activeAction === action && !restart) {
      return;
    }

    action.enabled = true;
    if (restart || activeAction !== action) {
      action.reset();
    }
    action.play();
    if (activeAction && activeAction !== action) {
      activeAction.crossFadeTo(action, fade, true);
    }
    activeAction = action;
    activeClipName = clipName;
    state.activeClip = clipName;
  }

  const dracoLoader = new DRACOLoader(manager);
  dracoLoader.setDecoderPath(DRACO_PATH);
  const loader = new GLTFLoader(manager);
  loader.setDRACOLoader(dracoLoader);

  loader.load(modelUrl, (gltf) => {
    const model = gltf.scene;
    model.name = 'BangladeshiPlayerRig';
    modelHolder.add(model);

    const isPoliceChar = /^police/i.test(options.id || '');
    const isTripoHero = options.id === 'kurta_blue' || isPoliceChar;
    const isPoliceAlt = isPoliceChar && options.id !== 'police';

    model.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.frustumCulled = false;
      const srcMat = obj.material;
      const matName = (srcMat?.name || obj.name || '').toLowerCase();
      const isHair = matName.includes('hair') || matName.includes('short');
      const isEyelash = matName.includes('eyelash') || matName.includes('lash');
      const isFacialHair = matName.includes('brow');
      const isAlphaDetail = isHair || isFacialHair;
      const isEyeBall = matName.includes('eyeball') || (!isFacialHair && matName.includes('low-poly'));

      const isInnerMouth = matName.includes('innermouth');
      const isTeeth = matName.includes('teeth');
      const isTongue = matName.includes('tongue');

      const isHeadMat = matName.includes('head') || matName.includes('face') || matName.includes('skin_head');
      const isAAABodyMat = isAAAHero && matName.includes('aaa_body');
      const isAAAHeadMat = isAAAHero && matName.includes('aaa_head');
      const isKurtaBodyMat = !isAAAHero && !isHeadMat && !isAlphaDetail && !isEyelash && !isEyeBall && !isInnerMouth && !isTeeth && !isTongue && (isTripoHero || matName.includes('panjabi') || matName.includes('kurta'));

      srcMat.transparent = Boolean(isAAAHero && isEyeBall);
      srcMat.depthWrite = !(isAAAHero && isEyeBall);
      if (isAAAHero && isEyeBall) {
        srcMat.opacity = 0.14;
      }
      srcMat.alphaTest = isAAAHero ? 0 : (isHair ? 0.22 : isFacialHair ? 0.18 : 0);
      // Preserve DoubleSide on head/hair meshes (GLBs use doubleSided geometry — FrontSide cracks inverted face/eye/lip triangles!)
      srcMat.side = (isTeeth || isTongue || isEyeBall) ? THREE.FrontSide : THREE.DoubleSide;
      // BackSide shadow casting on solid torso/cloth/head meshes mathematically eliminates grazing-angle diagonal shadow-acne streaks
      // on curved cream Panjabi backs at ALL sun angles while casting full razor-crisp body shadows & receiving building/tree shadows!
      srcMat.shadowSide = (isAlphaDetail || isEyelash || isEyeBall || isInnerMouth || isTeeth || isTongue)
        ? THREE.FrontSide
        : THREE.BackSide;
      if (isTripoHero && 'metalness' in srcMat) {
        srcMat.metalness = 0.0;
      }
      if (isAAAHeadMat) {
        // Use calibrated 4K ORM map 1:1 (roughnessFactor=1.0) so skin pores stay matte ~0.83, lips subtly dewy ~0.56, hair ~0.89
        if ('metalness' in srcMat) srcMat.metalness = 0.0;
        if ('metalnessMap' in srcMat) srcMat.metalnessMap = null;
        if ('roughness' in srcMat) srcMat.roughness = 1.0;
        if ('envMapIntensity' in srcMat) srcMat.envMapIntensity = 0.28;
        if ('specularIntensity' in srcMat) srcMat.specularIntensity = 0.32;
        applyAAASkinShader(srcMat, { useDQS: false });
      } else if (isAAABodyMat) {
        // Use calibrated ORM map 1:1: matte skin arms (~0.83 matching face!), rich cotton polo (~0.855),
        // matte chinos (~0.88), and brushed stainless steel wristwatch & single bracelet ONLY (metalness ~0.88)!
        if ('metalness' in srcMat) srcMat.metalness = 1.0;
        if ('roughness' in srcMat) srcMat.roughness = 1.0;
        if ('envMapIntensity' in srcMat) srcMat.envMapIntensity = 0.44;
        if ('specularIntensity' in srcMat) srcMat.specularIntensity = 0.38;
        applyAAASkinShader(srcMat, { useDQS: true });
      } else if (isKurtaBodyMat) {
        // Keep clean textile fabric detail on Panjabi/Kurta models while eliminating metallic sheen artifacts
        if ('metalnessMap' in srcMat) srcMat.metalnessMap = null;
        if ('roughness' in srcMat) srcMat.roughness = Math.max(0.76, srcMat.roughness ?? 0.80);
        if ('envMapIntensity' in srcMat) srcMat.envMapIntensity = 0.28;
        if ('specularIntensity' in srcMat) srcMat.specularIntensity = 0.24;
      }
      obj.userData._isCharacterMesh = true;
      if (srcMat.map) {
        srcMat.map.anisotropy = isAAAHero ? 8 : 16;
        srcMat.map.minFilter = THREE.LinearMipmapLinearFilter;
        srcMat.map.magFilter = THREE.LinearFilter;
        srcMat.map.needsUpdate = true;
      }
      if (srcMat.normalMap) {
        srcMat.normalMap.anisotropy = isAAAHero ? 4 : 16;
        srcMat.normalMap.needsUpdate = true;
      }
      if (srcMat.roughnessMap) {
        srcMat.roughnessMap.anisotropy = isAAAHero ? 4 : 16;
        srcMat.roughnessMap.needsUpdate = true;
      }
      if (isHeadMat && !isAAAHeadMat) {
        if ('envMapIntensity' in srcMat) srcMat.envMapIntensity = 0.22;
        if ('specularIntensity' in srcMat) srcMat.specularIntensity = 0.18;
        if ('roughness' in srcMat) srcMat.roughness = Math.max(0.64, srcMat.roughness ?? 0.68);
      }
      if ((isAlphaDetail || isEyeBall || isInnerMouth || isTeeth || isTongue) && 'envMapIntensity' in srcMat) {
        srcMat.envMapIntensity = isInnerMouth ? 0.14 : isTongue ? 0.22 : isTeeth ? 0.30 : isEyeBall ? (isAAAHero ? 1.55 : 1.15) : 0.18;
      }
      if (isAlphaDetail && !isAAAHeadMat) {
        if ('roughness' in srcMat) srcMat.roughness = Math.max(0.84, srcMat.roughness ?? 0.86);
        if ('specularIntensity' in srcMat) srcMat.specularIntensity = 0.20;
      }
      if (isEyeBall && typeof srcMat.roughness === 'number') {
        srcMat.roughness = isAAAHero ? 0.05 : 0.08;
      }
      if ((isTeeth || isTongue) && typeof srcMat.roughness === 'number') {
        srcMat.roughness = isTeeth ? 0.30 : 0.38;
      }
      if ('normalScale' in srcMat && srcMat.normalScale) {
        if (isAAAHeadMat) {
          srcMat.normalScale.set(0.78, 0.78);
        } else if (isAAABodyMat) {
          srcMat.normalScale.set(0.95, 0.95);
        } else if (isKurtaBodyMat) {
          srcMat.normalScale.set(isPoliceAlt ? 0.72 : 0.44, isPoliceAlt ? 0.72 : 0.44);
        } else if (isHeadMat) {
          srcMat.normalScale.set(0.26, 0.26);
        } else {
          srcMat.normalScale.set(0.75, 0.75);
        }
      }
      if (options.faceStyle?.hairTint && (isHair || isFacialHair) && srcMat.color) {
        srcMat.color.lerp(new THREE.Color(options.faceStyle.hairTint), 0.75);
      }
      srcMat.needsUpdate = true;

      if (!isAAAHero && obj.morphTargetDictionary && obj.morphTargetInfluences) {
        morphMeshes.push(obj);
      }

      meshEntries.push({
        mesh: obj,
        skipShadowCast: isFacialHair || isEyelash || isEyeBall || isInnerMouth || isTeeth || isTongue,
        pbrMat: srcMat,
      });
    });

    if (isAAAHero) {
      aaaFacial = createAAAFacialController(model);
    }

    headBone = findBoneBySuffix(model, 'Head');
    neckBone = findBoneBySuffix(model, 'Neck');
    jawBone = findBoneBySuffix(model, 'Jaw');
    lLidTop = findBoneBySuffix(model, 'LeftOrbicularisTop');
    rLidTop = findBoneBySuffix(model, 'RightOrbicularisTop');
    hipsBone = findBoneBySuffix(model, 'Hips');
    spineBone = findBoneBySuffix(model, 'Spine');
    spine1Bone = findBoneBySuffix(model, 'Spine1');
    spine2Bone = findBoneBySuffix(model, 'Spine2');
    leftUpLeg = findBoneBySuffix(model, 'LeftUpLeg');
    leftLeg = findBoneBySuffix(model, 'LeftLeg');
    leftFoot = findBoneBySuffix(model, 'LeftFoot');
    leftToe = findBoneBySuffix(model, 'LeftToeBase');
    rightUpLeg = findBoneBySuffix(model, 'RightUpLeg');
    rightLeg = findBoneBySuffix(model, 'RightLeg');
    rightFoot = findBoneBySuffix(model, 'RightFoot');
    rightToe = findBoneBySuffix(model, 'RightToeBase');
    leftShoulder = findBoneBySuffix(model, 'LeftShoulder');
    leftArm = findBoneBySuffix(model, 'LeftArm');
    leftArmRoll = findBoneBySuffix(model, 'LeftArmRoll');
    leftForeArm = findBoneBySuffix(model, 'LeftForeArm');
    leftForeArmRoll = findBoneBySuffix(model, 'LeftForeArmRoll');
    leftHand = findBoneBySuffix(model, 'LeftHand');
    rightShoulder = findBoneBySuffix(model, 'RightShoulder');
    rightArm = findBoneBySuffix(model, 'RightArm');
    rightArmRoll = findBoneBySuffix(model, 'RightArmRoll');
    rightForeArm = findBoneBySuffix(model, 'RightForeArm');
    rightForeArmRoll = findBoneBySuffix(model, 'RightForeArmRoll');
    rightHand = findBoneBySuffix(model, 'RightHand');
    if (rightHand) {
      // Calibrated anatomical palm frame (rotated to exact RightHand local basis once knuckle bones are read below!)
      // Inside phonePalmFrame: +X = pinky side, +Y = wrist->fingertips, -Z = palm normal (toward eyes), +Z = back of hand
      phonePalmFrame = new THREE.Group();
      phonePalmFrame.name = 'RightPalmCalibratedFrame';
      rightHand.add(phonePalmFrame);

      const phoneGroup = new THREE.Group();
      phoneGroup.name = 'HandheldSmartphoneProp';
      // Seated cleanly INSIDE the cupped fold of the right palm: Shourjo's palm span is 14.3cm (vs 10.2cm) so center the
      // 13.7cm iPhone higher up in his palm (Y=+0.092, above the silver bracelet) and facing cleanly inward (-Z)!
      if (isAAAHero) {
        phoneGroup.position.set(0.013, 0.090, -0.028);
        phoneGroup.rotation.set(-0.10, 0.0, 0.01);
      } else {
        phoneGroup.position.set(0.012, 0.022, -0.029);
        phoneGroup.rotation.set(0.0, 0.0, 0.0);
      }
      phoneGroup.visible = false;
      phonePalmFrame.add(phoneGroup);
      handheldPhoneMesh = phoneGroup;

      // Load real Burgundy iPhone 18 Pro Max 3D GLB model into the calibrated, scale-normalized right palm frame!
      loadSharedBurgundyIPhone().then((srcModel) => {
        if (!srcModel || !handheldPhoneMesh) return;
        const phoneClone = srcModel.clone(true);
        // Exact true-to-life iPhone 18 Pro Max smartphone size (~13.7cm tall x 6.6cm wide — NOT tiny, NOT a tablet!)
        // (phonePalmFrame compensates for KurtaBlueArmature's 1.71x scale so Sabit & Huzzatullah get identical real-world size!)
        phoneClone.scale.setScalar(0.84);
        // Flip 180 deg around Y so OLED screen (+Z in GLB) faces -Z (out of palm toward character's eyes!)
        // and the deep glossy Burgundy triple-camera rear sits cleanly against the cradled fingers!
        phoneClone.rotation.set(0.0, Math.PI, isAAAHero ? -0.04 : -0.02);
        phoneClone.position.set(0, 0, 0);
        phoneClone.traverse((ch) => {
          if (!ch.isMesh || !ch.material) return;
          const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
          for (let i = 0; i < mats.length; i++) {
            const m = mats[i];
            if (!m) continue;
            if ('envMap' in m) {
              phoneEnvMaterials.push(m);
              if (pendingEnvMap) {
                m.envMap = pendingEnvMap;
                m.needsUpdate = true;
              }
            }
          }
        });
        handheldPhoneMesh.add(phoneClone);
      });
    }
    if (jawBone) jawRestQ.copy(jawBone.quaternion);
    if (lLidTop) lLidRestQ.copy(lLidTop.quaternion);
    if (rLidTop) rLidRestQ.copy(rLidTop.quaternion);

    mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      actions[clip.name] = mixer.clipAction(clip);
    }

    playClip('Idle', { fade: 0.01 });
    mixer.update(0);

    // Snapshot exact clean straight-ahead Idle rest quaternions & upright armature up-axis so IK, head lock & root-motion stripping NEVER drift or sink into the ground!
    if (hipsBone) {
      restHipsQ.copy(hipsBone.quaternion);
      restHipsPos.copy(hipsBone.position);
      if (hipsBone.parent) {
        root.updateMatrixWorld(true);
        hipsBone.parent.getWorldQuaternion(_hipsParentQuat).invert();
        restHipsUpLocal.set(0, 1, 0).applyQuaternion(_hipsParentQuat).normalize();
      }
    }
    if (spineBone) restSpineQ.copy(spineBone.quaternion);
    if (spine1Bone) restSpine1Q.copy(spine1Bone.quaternion);
    if (spine2Bone) restSpine2Q.copy(spine2Bone.quaternion);
    if (neckBone) restNeckQ.copy(neckBone.quaternion);
    if (headBone) restHeadQ.copy(headBone.quaternion);
    if (headBone && options.faceStyle && (options.faceStyle.glasses || options.faceStyle.mustache)) {
      root.updateMatrixWorld(true);
      const facePropGroup = new THREE.Group();
      facePropGroup.name = 'PoliceFaceAccessoryProps';
      const headWorldPos = new THREE.Vector3();
      headBone.getWorldPosition(headWorldPos);
      // Compute headBone local basis matching character-facing (+Z in root) and lateral (+X right/left)
      const rootFwdWorld = new THREE.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())).normalize();
      const rootRightWorld = new THREE.Vector3(1, 0, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())).normalize();
      const rootUpWorld = new THREE.Vector3(0, 1, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion())).normalize();

      let eyeCenterWorld = headWorldPos.clone().addScaledVector(rootUpWorld, 0.055).addScaledVector(rootFwdWorld, 0.095);
      let eyeSpan = 0.068;
      if (lLidTop && rLidTop) {
        const wL = new THREE.Vector3();
        const wR = new THREE.Vector3();
        lLidTop.getWorldPosition(wL);
        rLidTop.getWorldPosition(wR);
        eyeSpan = THREE.MathUtils.clamp(wL.distanceTo(wR), 0.052, 0.095);
        eyeCenterWorld.lerpVectors(wL, wR, 0.5).addScaledVector(rootUpWorld, -0.004).addScaledVector(rootFwdWorld, 0.012);
      }
      const pOrigin = headBone.worldToLocal(eyeCenterWorld.clone());
      const pRight = headBone.worldToLocal(eyeCenterWorld.clone().addScaledVector(rootRightWorld, 1.0)).sub(pOrigin);
      const pUp = headBone.worldToLocal(eyeCenterWorld.clone().addScaledVector(rootUpWorld, 1.0)).sub(pOrigin);
      const pFwd = headBone.worldToLocal(eyeCenterWorld.clone().addScaledVector(rootFwdWorld, 1.0)).sub(pOrigin);
      const localUnitPerMeter = pRight.length() || 1.0;
      const basisMat = new THREE.Matrix4().makeBasis(pRight.clone().normalize(), pUp.clone().normalize(), pFwd.clone().normalize());
      facePropGroup.position.copy(pOrigin);
      facePropGroup.quaternion.setFromRotationMatrix(basisMat);
      facePropGroup.scale.setScalar(localUnitPerMeter);

      if (options.faceStyle.glasses) {
        const isAviator = options.faceStyle.glasses === 'aviator';
        const frameMat = new THREE.MeshStandardMaterial({
          color: isAviator ? 0xd4af37 : 0x16181c,
          metalness: isAviator ? 0.85 : 0.35,
          roughness: isAviator ? 0.28 : 0.48,
        });
        const lensMat = new THREE.MeshStandardMaterial({
          color: isAviator ? 0x101820 : 0x090b0f,
          metalness: 0.72,
          roughness: 0.14,
        });
        const halfEye = eyeSpan * 0.5;
        const lensW = isAviator ? 0.046 : 0.044;
        const lensH = isAviator ? 0.036 : 0.026;
        for (const side of [-1, 1]) {
          const lens = new THREE.Mesh(new THREE.BoxGeometry(lensW, lensH, 0.008), lensMat);
          lens.position.set(side * halfEye, -0.002, 0.014);
          facePropGroup.add(lens);
          const rim = new THREE.Mesh(new THREE.BoxGeometry(lensW + 0.005, lensH + 0.005, 0.005), frameMat);
          rim.position.set(side * halfEye, -0.002, 0.012);
          facePropGroup.add(rim);
          const temple = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.095), frameMat);
          temple.position.set(side * (halfEye + lensW * 0.48), 0.004, -0.034);
          facePropGroup.add(temple);
        }
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(eyeSpan - lensW * 0.55, 0.004, 0.005), frameMat);
        bridge.position.set(0, 0.005, 0.014);
        facePropGroup.add(bridge);
      }

      if (options.faceStyle.mustache) {
        const mStyle = options.faceStyle.mustache;
        const hairColor = mStyle === 'salt_pepper' ? 0x56524e : 0x171311;
        const stacheMat = new THREE.MeshStandardMaterial({
          color: hairColor,
          roughness: 0.86,
          metalness: 0.0,
        });
        const width = mStyle === 'chevron' ? 0.056 : 0.048;
        const height = mStyle === 'chevron' ? 0.014 : 0.010;
        const stache = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.016), stacheMat);
        stache.position.set(0, -0.050, 0.014);
        facePropGroup.add(stache);
      }
      headBone.add(facePropGroup);
    }
    if (leftUpLeg) restLeftUpLegQ.copy(leftUpLeg.quaternion);
    if (leftLeg) restLeftLegQ.copy(leftLeg.quaternion);
    if (leftFoot) restLeftFootQ.copy(leftFoot.quaternion);
    if (rightUpLeg) restRightUpLegQ.copy(rightUpLeg.quaternion);
    if (rightLeg) restRightLegQ.copy(rightLeg.quaternion);
    if (rightFoot) restRightFootQ.copy(rightFoot.quaternion);
    if (leftShoulder) restLeftShoulderQ.copy(leftShoulder.quaternion);
    if (leftArm) restLeftArmQ.copy(leftArm.quaternion);
    if (leftArmRoll) restLeftArmRollQ.copy(leftArmRoll.quaternion);
    if (leftForeArm) restLeftForeArmQ.copy(leftForeArm.quaternion);
    if (leftForeArmRoll) restLeftForeArmRollQ.copy(leftForeArmRoll.quaternion);
    if (leftHand) restLeftHandQ.copy(leftHand.quaternion);
    if (rightShoulder) restRightShoulderQ.copy(rightShoulder.quaternion);
    if (rightArm) restRightArmQ.copy(rightArm.quaternion);
    if (rightArmRoll) restRightArmRollQ.copy(rightArmRoll.quaternion);
    if (rightForeArm) restRightForeArmQ.copy(rightForeArm.quaternion);
    if (rightForeArmRoll) restRightForeArmRollQ.copy(rightForeArmRoll.quaternion);
    if (rightHand) restRightHandQ.copy(rightHand.quaternion);

    // Snapshot all finger & thumb bones and compute true anatomical per-bone flexion axes into the palm
    // so BOTH Left and Right hands curl symmetrically into cylindrical grips on ALL character skeletons!
    fingerGripEntries.length = 0;
    phoneGripFingersR.length = 0;
    const fingerNames = ['Index', 'Middle', 'Ring', 'Pinky'];
    const handRootRef = leftHand || rightHand;
    if (handRootRef) root.updateMatrixWorld(true);
    for (const side of ['Left', 'Right']) {
      const th1 = findBoneBySuffix(model, `${side}HandThumb1`);
      const th2 = findBoneBySuffix(model, `${side}HandThumb2`);
      const th3 = findBoneBySuffix(model, `${side}HandThumb3`);
      const th4 = findBoneBySuffix(model, `${side}HandThumb4`);
      if (side === 'Left') {
        leftThumb1 = th1;
        leftThumb2 = th2;
        leftThumb3 = th3;
        leftThumb4 = th4;
        if (th1) restLeftThumb1Q.copy(th1.quaternion);
        if (th2) restLeftThumb2Q.copy(th2.quaternion);
        if (th3) restLeftThumb3Q.copy(th3.quaternion);
      } else {
        rightThumb1 = th1;
        rightThumb2 = th2;
        rightThumb3 = th3;
        rightThumb4 = th4;
        if (th1) restRightThumb1Q.copy(th1.quaternion);
        if (th2) restRightThumb2Q.copy(th2.quaternion);
        if (th3) restRightThumb3Q.copy(th3.quaternion);
      }

      // Measure exact orthonormal anatomical local basis of LeftHand & RightHand from child knuckle bones
      // (eliminates Mixamo RightHand ~52 deg axial twist so BOTH hands sit 100% flat & symmetric on handlebar grips & iPhone!)
      const handBone = side === 'Left' ? leftHand : rightHand;
      const idx1 = findBoneBySuffix(model, `${side}HandIndex1`);
      const mid1 = findBoneBySuffix(model, `${side}HandMiddle1`);
      const pky1 = findBoneBySuffix(model, `${side}HandPinky1`);
      let handPalmCurlAxis = new THREE.Vector3(side === 'Left' ? -1 : 1, 0, 0);
      if (idx1 && mid1 && pky1) {
        if (handBone) {
          const hw = new THREE.Vector3();
          const mw = new THREE.Vector3();
          const iw = new THREE.Vector3();
          handBone.getWorldPosition(hw);
          mid1.getWorldPosition(mw);
          idx1.getWorldPosition(iw);
          const measuredSpan = hw.distanceTo(mw.lerp(iw, 0.5));
          if (measuredSpan > 0.05 && measuredSpan < 0.25) {
            if (side === 'Left') leftPalmSpan = measuredSpan;
            else rightPalmSpan = measuredSpan;
          }
        }
        const lFwd = mid1.position.clone().normalize();
        const lThumb = new THREE.Vector3().subVectors(idx1.position, pky1.position);
        lThumb.addScaledVector(lFwd, -lThumb.dot(lFwd)).normalize();
        const lX = side === 'Left' ? lThumb.clone() : lThumb.clone().negate();
        const lBack = new THREE.Vector3().crossVectors(lX, lFwd).normalize();
        lX.crossVectors(lFwd, lBack).normalize();
        handPalmCurlAxis.copy(lX).negate().normalize();
        const basisM = new THREE.Matrix4().makeBasis(lX, lFwd, lBack);
        const foreBone = side === 'Left' ? leftForeArm : rightForeArm;
        if (handBone && foreBone && handBone.matrixWorld && foreBone.matrixWorld) {
          const foreToHand = new THREE.Matrix4().copy(foreBone.matrixWorld).invert().multiply(handBone.matrixWorld);
          const foreBack = lBack.clone().transformDirection(foreToHand).normalize();
          if (side === 'Left') {
            leftForeArmBackLocal.copy(foreBack);
            hasLeftForeArmBack = true;
          } else {
            rightForeArmBackLocal.copy(foreBack);
            hasRightForeArmBack = true;
          }
        }
        if (side === 'Left') {
          leftHandLocalBasisInv.copy(basisM).transpose();
          hasLeftHandBasis = true;
          if (leftHand && isPoliceAlt) {
            root.updateMatrixWorld(true);
            const lScale = new THREE.Vector3();
            leftHand.getWorldScale(lScale);
            const invLS = 1 / Math.max(0.2, lScale.y || 1);
            const lpFrame = new THREE.Group();
            lpFrame.name = 'LeftPalmCalibratedFrame';
            lpFrame.quaternion.setFromRotationMatrix(basisM);
            lpFrame.scale.setScalar(invLS);
            leftHand.add(lpFrame);
            leftPalmFrame = lpFrame;
          }
        } else {
          rightHandLocalBasisInv.copy(basisM).transpose();
          hasRightHandBasis = true;
          if (phonePalmFrame && rightHand) {
            root.updateMatrixWorld(true);
            const handWorldScale = new THREE.Vector3();
            rightHand.getWorldScale(handWorldScale);
            const invS = 1 / Math.max(0.2, handWorldScale.y || 1);
            phonePalmFrame.quaternion.setFromRotationMatrix(basisM);
            phonePalmFrame.scale.setScalar(invS);
          }
        }
      }

      const sign = side === 'Left' ? -1 : 1;
      for (const fName of fingerNames) {
        for (let seg = 1; seg <= 3; seg++) {
          const b = findBoneBySuffix(model, `${side}Hand${fName}${seg}`);
          if (b) {
            const curl = isAAAHero
              ? (seg === 1 ? 0.72 : (seg === 2 ? 1.08 : 0.58))
              : (seg === 1 ? 0.42 : (seg === 2 ? 0.72 : 0.55));
            const fFactor = fName === 'Pinky' ? 0.90 : (fName === 'Ring' ? 0.95 : 1.0);
            const wheelCurl = (isAAAHero
              ? (seg === 1 ? 0.54 : (seg === 2 ? 0.88 : 0.52))
              : (seg === 1 ? 0.46 : (seg === 2 ? 0.76 : 0.52))) * fFactor;
            let gripDeltaQ;
            let wheelGripDeltaQ;
            let localCurlAxis = null;
            if (handBone && b.matrixWorld && handBone.matrixWorld) {
              const handToBone = new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(handBone.matrixWorld);
              localCurlAxis = handPalmCurlAxis.clone().transformDirection(handToBone).normalize();
              gripDeltaQ = new THREE.Quaternion().setFromAxisAngle(localCurlAxis, curl);
              wheelGripDeltaQ = new THREE.Quaternion().setFromAxisAngle(localCurlAxis, wheelCurl);
            } else {
              gripDeltaQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(sign * curl, 0, 0));
              wheelGripDeltaQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(sign * wheelCurl, 0, 0));
            }
            fingerGripEntries.push({ bone: b, restQ: b.quaternion.clone(), gripDeltaQ, wheelGripDeltaQ });
            if (side === 'Right') {
              if (isAAAHero && localCurlAxis) {
                // Soft anatomical finger cup around rear & side edges of the iPhone using true palm flexion axis!
                const pCurl = seg === 1 ? 0.18 : (seg === 2 ? 0.42 : 0.28);
                phoneGripFingersR.push({ bone: b, restQ: b.quaternion.clone(), angle: pCurl, curlAxis: localCurlAxis });
              } else {
                const pCurl = fName === 'Pinky'
                  ? (seg === 1 ? -0.14 : (seg === 2 ? 0.14 : 0.18))
                  : (seg === 1 ? -0.28 : (seg === 2 ? 0.08 : 0.16));
                phoneGripFingersR.push({ bone: b, restQ: b.quaternion.clone(), angle: pCurl, curlAxis: null });
              }
            }
          }
        }
      }
    }

    // Measure TRUE skinned shoe-sole lowest Y in live Idle pose (must call skeleton.update() before getVertexPosition!)
    root.updateMatrixWorld(true);
    const invHolder = new THREE.Matrix4().copy(modelHolder.matrixWorld).invert();
    const skinnedVert = new THREE.Vector3();
    // Smooth excessive UpLeg binding on outer lateral Panjabi side-slit hem vertices (skip for tailored-trouser AAA hero
    // so Shourjo's 30-pass Laplacian glute weights and descending DQS dominant-bone order stay 100% intact!)
    if (!isAAAHero && hipsBone && leftUpLeg && rightUpLeg && leftLeg) {
      const hipsPosH = new THREE.Vector3();
      const kneePosH = new THREE.Vector3();
      hipsBone.getWorldPosition(hipsPosH).applyMatrix4(invHolder);
      leftLeg.getWorldPosition(kneePosH).applyMatrix4(invHolder);
      const minSkirtY = kneePosH.y + 0.08;
      const maxSkirtY = hipsPosH.y + 0.04;
      model.traverse((obj) => {
        if (!obj.isSkinnedMesh || !obj.skeleton || !obj.geometry?.attributes?.skinIndex || !obj.geometry?.attributes?.skinWeight) return;
        const bones = obj.skeleton.bones || [];
        const hIdx = bones.indexOf(hipsBone);
        const lUpIdx = bones.indexOf(leftUpLeg);
        const rUpIdx = bones.indexOf(rightUpLeg);
        if (hIdx < 0 || (lUpIdx < 0 && rUpIdx < 0)) return;
        const armIdxSet = new Set();
        for (let b = 0; b < bones.length; b++) {
          if (/Arm|Hand|Thumb|Index|Middle|Ring|Pinky|Shoulder/i.test(bones[b]?.name || '')) armIdxSet.add(b);
        }
        const posAttr = obj.geometry.attributes.position;
        const idxAttr = obj.geometry.attributes.skinIndex;
        const wgtAttr = obj.geometry.attributes.skinWeight;
        obj.skeleton.update?.();
        let changed = false;
        for (let i = 0; i < posAttr.count; i++) {
          let hasArm = false;
          let legSlot = -1;
          let legW = 0;
          let hipsSlot = -1;
          for (let k = 0; k < 4; k++) {
            const bi = idxAttr.getComponent(i, k);
            const bw = wgtAttr.getComponent(i, k);
            if (bw > 0.05 && armIdxSet.has(bi)) { hasArm = true; break; }
            if (bi === hIdx) hipsSlot = k;
            if ((bi === lUpIdx || bi === rUpIdx) && bw > legW) { legW = bw; legSlot = k; }
          }
          if (hasArm || legSlot < 0 || legW < 0.25) continue;
          obj.getVertexPosition(i, skinnedVert);
          skinnedVert.applyMatrix4(obj.matrixWorld).applyMatrix4(invHolder);
          const absX = Math.abs(skinnedVert.x - hipsPosH.x);
          if (skinnedVert.y < minSkirtY || skinnedVert.y > maxSkirtY || absX <= 0.140) continue;
          const latT = THREE.MathUtils.clamp((absX - 0.140) / 0.062, 0, 1);
          const topT = THREE.MathUtils.clamp((skinnedVert.y - minSkirtY) / 0.14, 0, 1);
          const frontMask = (skinnedVert.z - hipsPosH.z) > 0.045
            ? THREE.MathUtils.clamp(1 - (skinnedVert.z - hipsPosH.z - 0.045) / 0.055, 0.25, 1)
            : 1.0;
          const moveW = legW * 0.64 * latT * topT * frontMask;
          if (moveW <= 0.02) continue;
          const wArr = [wgtAttr.getX(i), wgtAttr.getY(i), wgtAttr.getZ(i), wgtAttr.getW(i)];
          const iArr = [idxAttr.getX(i), idxAttr.getY(i), idxAttr.getZ(i), idxAttr.getW(i)];
          wArr[legSlot] = Math.max(0, wArr[legSlot] - moveW);
          if (hipsSlot >= 0) {
            wArr[hipsSlot] += moveW;
          } else {
            let minSlot = 0;
            for (let k = 1; k < 4; k++) {
              if (wArr[k] < wArr[minSlot]) minSlot = k;
            }
            iArr[minSlot] = hIdx;
            wArr[minSlot] = wArr[minSlot] + moveW;
          }
          const sum = wArr[0] + wArr[1] + wArr[2] + wArr[3];
          if (sum > 1e-5) {
            for (let k = 0; k < 4; k++) wArr[k] /= sum;
            idxAttr.setXYZW(i, iArr[0], iArr[1], iArr[2], iArr[3]);
            wgtAttr.setXYZW(i, wArr[0], wArr[1], wArr[2], wArr[3]);
            changed = true;
          }
        }
        if (changed) {
          idxAttr.needsUpdate = true;
          wgtAttr.needsUpdate = true;
        }
      });
    }
    let trueMinY = Infinity;
    model.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
      const posAttr = obj.geometry.attributes.position;
      const step = posAttr.count > 6000 ? 2 : 1;
      if (obj.isSkinnedMesh && typeof obj.getVertexPosition === 'function') {
        obj.skeleton?.update?.();
        for (let i = 0; i < posAttr.count; i += step) {
          obj.getVertexPosition(i, skinnedVert);
          skinnedVert.applyMatrix4(obj.matrixWorld).applyMatrix4(invHolder);
          if (Number.isFinite(skinnedVert.y) && skinnedVert.y < trueMinY) trueMinY = skinnedVert.y;
        }
      } else {
        for (let i = 0; i < posAttr.count; i += step) {
          skinnedVert.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld).applyMatrix4(invHolder);
          if (Number.isFinite(skinnedVert.y) && skinnedVert.y < trueMinY) trueMinY = skinnedVert.y;
        }
      }
    });
    const ROAD_FLUSH_CLEARANCE = 0.0025; // Keeps shoe soles flush ON TOP of road asphalt without floating gap above shadow!
    if (Number.isFinite(trueMinY) && Math.abs(trueMinY) < 0.55) {
      baseGroundY = -trueMinY + ROAD_FLUSH_CLEARANCE;
      modelHolder.position.y = baseGroundY;
    } else {
      const box = new THREE.Box3().setFromObject(model);
      if (Number.isFinite(box.min.y) && Math.abs(box.min.y) < 0.35) {
        baseGroundY = -box.min.y + ROAD_FLUSH_CLEARANCE;
        modelHolder.position.y = baseGroundY;
      }
    }
    // Calibrate exact ankle-to-sole AND toe-to-sole vertical heights in Idle so Walk/Run/IdleLook/Emotes NEVER dip heels or toes into asphalt!
    root.updateMatrixWorld(true);
    if (leftFoot && rightFoot) {
      leftFoot.getWorldPosition(_footCheckL);
      rightFoot.getWorldPosition(_footCheckR);
      const minFootRelY = Math.min(_footCheckL.y, _footCheckR.y) - root.position.y;
      if (Number.isFinite(minFootRelY) && minFootRelY > 0.02 && minFootRelY < 0.30) {
        calibratedFootToSole = Math.max(0.025, minFootRelY - ROAD_FLUSH_CLEARANCE);
      }
    }
    if (leftToe && rightToe) {
      leftToe.getWorldPosition(_toeCheckL);
      rightToe.getWorldPosition(_toeCheckR);
      const minToeRelY = Math.min(_toeCheckL.y, _toeCheckR.y) - root.position.y;
      if (Number.isFinite(minToeRelY) && minToeRelY > 0.01 && minToeRelY < 0.22) {
        calibratedToeToSole = Math.max(0.024, minToeRelY - ROAD_FLUSH_CLEARANCE);
      }
    }

    applyMeshQuality(currentQuality);
    if (pendingEnvMap) setEnvironmentMap(pendingEnvMap);
    state.loaded = true;
  });

  function setQualityMode(nextQuality) {
    applyMeshQuality(nextQuality);
  }

  function cycleCameraMode() {
    const order = ['back', 'front', 'first'];
    const idx = order.indexOf(state.cameraMode);
    const next = order[(idx + 1) % order.length];
    state.cameraMode = next;
    state.thirdPerson = next !== 'first';
    return next;
  }

  function triggerAttack(kind = null) {
    if (state.sacredSilence) return null;
    const nextKind = kind !== null ? kind : state.attackType % 4;
    state.attackType = (nextKind + 1) % 4;
    state.attackTimer = nextKind >= 2 ? 0.68 : 0.46;
    state.emote = null;
    if (mixer) {
      const clipName = nextKind === 3 ? 'Kick2' : nextKind === 2 ? 'Kick' : nextKind === 1 ? 'PunchR' : 'PunchL';
      playClip(clipName, { fade: 0.08, loopOnce: true, restart: true });
    }
    // Fight voices are NOT played blindly in empty air — they trigger strictly in synced
    // back-and-forth turns via autonomous-partner.js when Sabit & Huzzatullah fight nearby!
    return nextKind;
  }

  function triggerEmote(emoteName, cameraYaw = null) {
    if (state.sacredSilence && (emoteName === 'kick' || emoteName === 'kick2' || emoteName === 'combo' || emoteName === 'angry1' || emoteName === 'angry2')) {
      return null;
    }
    if (state.emote === emoteName) {
      state.emote = null;
      state.emoteTimer = 0;
      return null;
    }
    state.emote = emoteName;
    state.emoteClock = 0;
    state.attackTimer = 0;
    state.emoteTimer = EMOTE_DURATIONS[emoteName] || 4.0;
    if (cameraYaw !== null && state.cameraMode === 'back') {
      state.facingYaw = cameraYaw;
    }
    if (mixer && EMOTE_CLIP_MAP[emoteName]) {
      const clipName = EMOTE_CLIP_MAP[emoteName];
      const oneShot = ONCE_CLIPS.has(clipName) && emoteName !== 'combo';
      playClip(clipName, { fade: 0.14, loopOnce: oneShot, restart: true });
    }
    const isFightMove = emoteName === 'kick' || emoteName === 'kick2' || emoteName === 'combo' || emoteName === 'angry1' || emoteName === 'angry2';
    if (!isFightMove) {
      const emoteVoices = VOICE_CLIPS.emotes?.[emoteName];
      if (emoteVoices?.length && !state.voicePlaying && !VOICE_BUS.isAnySpeaking()) {
        const expr = emoteName === 'laugh' || emoteName === 'wave' ? 'happy' : 'normal';
        playVoiceClip(emoteVoices, { expression: expr, volume: 0.90 });
      }
    }
    return state.emote;
  }

  function setExpression(nextExpr) {
    state.expression = nextExpr || 'normal';
    if (aaaFacial) {
      const mapLegacy = {
        normal: 'neutral',
        happy: 'happiness',
        smile: 'happiness',
        angry: 'anger',
        sad: 'sadness',
        surprised: 'surprise',
        fear: 'fear',
        disgust: 'disgust',
      };
      const key = mapLegacy[state.expression] || (AAA_EMOTION_PRESETS[state.expression] ? state.expression : 'neutral');
      aaaFacial.setEmotion(key, 1.0);
    }
    return state.expression;
  }

  function setFacialEmotion(emotionName, intensity = 1.0) {
    if (aaaFacial) {
      return aaaFacial.setEmotion(emotionName, intensity);
    }
    return setExpression(emotionName);
  }

  function speakDialogue(text, opts = {}) {
    if (aaaFacial) {
      return aaaFacial.speak(text, opts);
    }
    return null;
  }

  function stopDialogue() {
    if (aaaFacial) aaaFacial.stopSpeaking();
  }

  function setActiveCamera(cam) {
    activeCamera = cam || null;
  }

  function applyProceduralHeadAndFace(dt, lockHeadStraight = false) {
    // 1. Natural involuntary eye blink every 3.0 - 5.4s (crisp close, soft open, tiny micro-asymmetry)
    blinkElapsed += dt;
    let blinkAmt = 0;
    const blinkDur = 0.18;
    if (blinkElapsed >= nextBlinkTime) {
      const p = (blinkElapsed - nextBlinkTime) / blinkDur;
      if (p >= 1.0) {
        blinkElapsed = 0;
        nextBlinkTime = 2.9 + ((Math.sin(blinkClock * 7.13) * 0.5 + 0.5) * 2.5);
      } else {
        blinkAmt = p < 0.36 ? (p / 0.36) : (1.0 - (p - 0.36) / 0.64);
        blinkAmt = blinkAmt * blinkAmt * (3 - 2 * blinkAmt);
      }
    }
    blinkClock += dt;

    // 2. Real-time Full 52-ARKit Facial Performance (synced across AvatarHead, AvatarEyelashes & AvatarTeethLower!)
    const m = {
      eyeBlinkLeft: blinkAmt,
      eyeBlinkRight: blinkAmt,
    };

    // Subtle organic living eye micro-saccades so gaze never looks frozen like a mannequin
    gazeClock += dt;
    const lookX = Math.sin(gazeClock * 0.73) * Math.sin(gazeClock * 0.31) * 0.14;
    const lookY = Math.sin(gazeClock * 0.57 + 1.2) * 0.08;
    if (lookX > 0) {
      m.eyeLookOutLeft = lookX;
      m.eyeLookInRight = lookX;
    } else if (lookX < 0) {
      m.eyeLookInLeft = -lookX;
      m.eyeLookOutRight = -lookX;
    }
    if (lookY > 0) {
      m.eyeLookUpLeft = lookY;
      m.eyeLookUpRight = lookY;
    } else if (lookY < 0) {
      m.eyeLookDownLeft = -lookY;
      m.eyeLookDownRight = -lookY;
    }

    let speechStress = 0;

    // 4-Band Formant FFT Live Mic / ElevenLabs Voice Audio Lip-Sync -> Full Apple ARKit Visemes!
    let audioDriven = false;
    const hasLiveWebAudio = Boolean(state.micActive || voiceSourceNode || externalAudioSource);
    if (hasLiveWebAudio && audioAnalyser && audioFreqData) {
      audioAnalyser.getByteFrequencyData(audioFreqData);
      let bLow = 0, bMid1 = 0, bMid2 = 0, bHigh = 0;
      for (let i = 1; i < 6; i++) bLow += audioFreqData[i];       // ~170-900 Hz (O/U + fundamental)
      for (let i = 6; i < 14; i++) bMid1 += audioFreqData[i];     // ~1.0-2.2 kHz (AA/AH open vowel F1)
      for (let i = 14; i < 28; i++) bMid2 += audioFreqData[i];    // ~2.2-4.5 kHz (EE/EH front vowel F2)
      for (let i = 28; i < 58; i++) bHigh += audioFreqData[i];    // ~4.5-9.5 kHz (S/F/Sh/T fricatives)
      const low = bLow / (5 * 255);
      const mid1 = bMid1 / (8 * 255);
      const mid2 = bMid2 / (14 * 255);
      const high = bHigh / (30 * 255);
      const energy = low * 0.34 + mid1 * 0.38 + mid2 * 0.20 + high * 0.08;
      state.speechLevel = energy;

      if (energy > 0.022) {
        audioDriven = true;
        talkClock += dt;
        const norm = THREE.MathUtils.clamp((energy - 0.022) * 4.2, 0, 1);
        const syllableWave = 0.72 + 0.28 * Math.sin(talkClock * 17.5);
        const f1Open = THREE.MathUtils.clamp((mid1 * 0.78 + low * 0.48) * 2.4, 0, 1);
        const roundO = THREE.MathUtils.clamp((low - mid2 * 1.10) * 3.0, 0, 1);
        const wideE  = THREE.MathUtils.clamp((mid2 - low * 0.50) * 3.0, 0, 1);
        const fric   = THREE.MathUtils.clamp((high - low * 0.38) * 4.0, 0, 1);

        m.jawOpen = Math.min(0.95, norm * (0.48 + f1Open * 0.48) * syllableWave);
        const ld = Math.min(0.45, m.jawOpen * 0.62);
        const uu = Math.min(0.38, norm * 0.18 + wideE * 0.20 + fric * 0.18);
        m.mouthLowerDownLeft = ld;
        m.mouthLowerDownRight = ld;
        m.mouthUpperUpLeft = uu;
        m.mouthUpperUpRight = uu;
        m.mouthFunnel = roundO * norm * 0.78;
        m.mouthPucker = Math.max(0, roundO - 0.28) * norm * 0.76;
        m.mouthStretchLeft = wideE * norm * 0.64;
        m.mouthStretchRight = wideE * norm * 0.64;
        m.mouthRollLower = fric * norm * 0.75;
        m.mouthShrugLower = (roundO * 0.25 + fric * 0.22) * norm;
        m.mouthSmileLeft = 0.08 + wideE * norm * 0.24;
        m.mouthSmileRight = 0.06 + wideE * norm * 0.22;
        const activeVoiceExpr = state.voiceExpression || state.expression;
        if (activeVoiceExpr === 'angry') {
          m.jawOpen = Math.min(0.92, (m.jawOpen || 0) * 1.32);
          m.browDownLeft = 0.85;
          m.browDownRight = 0.85;
          m.noseSneerLeft = 0.45;
          m.noseSneerRight = 0.45;
          m.mouthFrownLeft = 0.40;
          m.mouthFrownRight = 0.40;
          m.eyeSquintLeft = 0.28;
          m.eyeSquintRight = 0.28;
          m.mouthSmileLeft = 0;
          m.mouthSmileRight = 0;
        } else if (activeVoiceExpr === 'happy') {
          m.jawOpen = Math.min(0.86, (m.jawOpen || 0) * 1.25);
          m.mouthSmileLeft = 0.82;
          m.mouthSmileRight = 0.80;
          m.cheekSquintLeft = 0.52;
          m.cheekSquintRight = 0.50;
          m.eyeSquintLeft = 0.30;
          m.eyeSquintRight = 0.28;
          m.browInnerUp = THREE.MathUtils.clamp(norm * 0.52, 0, 0.44);
        } else {
          m.browInnerUp = THREE.MathUtils.clamp((norm - 0.28) * 0.68, 0, 0.46);
          m.browOuterUpLeft = m.browInnerUp * 0.45;
          m.browOuterUpRight = m.browInnerUp * 0.45;
          m.cheekSquintLeft = norm * 0.16;
          m.cheekSquintRight = norm * 0.16;
        }
        speechStress = norm;
      } else if (state.micActive || voiceSourceNode) {
        audioDriven = true;
        if (prevAudioEnergy > 0.05) {
          m.mouthClose = 0.48;
          m.mouthPressLeft = 0.56;
          m.mouthPressRight = 0.56;
        }
        if ((state.voiceExpression || state.expression) === 'angry') {
          m.browDownLeft = 0.78;
          m.browDownRight = 0.78;
          m.noseSneerLeft = 0.34;
          m.noseSneerRight = 0.34;
          m.mouthFrownLeft = 0.32;
          m.mouthFrownRight = 0.32;
        } else if ((state.voiceExpression || state.expression) === 'happy') {
          m.mouthSmileLeft = 0.68;
          m.mouthSmileRight = 0.66;
        }
      }
      prevAudioEnergy = energy;
    }

    // Co-Articulated Natural Human Phoneme Timeline (when Talk toggle, PhoneCall, OR HTML5 fallback voice is active!)
    const isAutoTalking = !audioDriven && (state.talking || state.voicePlaying || activeClipName === 'PhoneCall');
    if (isAutoTalking) {
      talkClock += dt;
      const tLoop = talkClock % SPEECH_TOTAL_DUR;
      let acc = 0;
      let curIdx = 0;
      let localT = 0;
      for (let i = 0; i < SPEECH_TIMELINE.length; i++) {
        const dur = SPEECH_TIMELINE[i][1];
        if (tLoop <= acc + dur) {
          curIdx = i;
          localT = (tLoop - acc) / dur;
          break;
        }
        acc += dur;
      }
      const nextIdx = (curIdx + 1) % SPEECH_TIMELINE.length;
      const [curCode, , curStress] = SPEECH_TIMELINE[curIdx];
      const [nxtCode, , nxtStress] = SPEECH_TIMELINE[nextIdx];
      const curPose = SPEECH_VISEMES[curCode] || SPEECH_VISEMES.SIL;
      const nxtPose = SPEECH_VISEMES[nxtCode] || SPEECH_VISEMES.SIL;

      const coBlend = localT > 0.65 ? ((localT - 0.65) / 0.35) : 0;
      const sBlend = coBlend * coBlend * (3 - 2 * coBlend);

      for (const k in curPose) {
        const v0 = curPose[k] || 0;
        const v1 = nxtPose[k] || 0;
        m[k] = v0 + (v1 - v0) * sBlend;
      }
      for (const k in nxtPose) {
        if (k in curPose) continue;
        m[k] = (nxtPose[k] || 0) * sBlend;
      }
      speechStress = curStress + (nxtStress - curStress) * sBlend;
      const browPulse = speechStress * (0.22 + 0.14 * Math.sin(talkClock * 2.1));
      m.browInnerUp = Math.max(m.browInnerUp || 0, browPulse);
      m.browOuterUpLeft = browPulse * 0.45;
      m.browOuterUpRight = browPulse * 0.45;
      m.cheekSquintLeft = Math.max(m.cheekSquintLeft || 0, 0.06 + speechStress * 0.12);
      m.cheekSquintRight = Math.max(m.cheekSquintRight || 0, 0.06 + speechStress * 0.12);
      state.speechLevel = Math.max(m.jawOpen || 0, (m.mouthFunnel || 0) * 0.7, (m.mouthStretchLeft || 0) * 0.5);
    } else if (!audioDriven) {
      state.speechLevel = 0;
      if (activeClipName === 'Laugh') {
        talkClock += dt;
        const chuckle = 0.28 + Math.max(0, Math.sin(talkClock * 12.5)) * 0.32;
        m.jawOpen = chuckle;
        m.mouthUpperUpLeft = 0.32;
        m.mouthUpperUpRight = 0.32;
        m.mouthLowerDownLeft = 0.18;
        m.mouthLowerDownRight = 0.18;
        m.mouthSmileLeft = 0.88;
        m.mouthSmileRight = 0.85;
        m.cheekSquintLeft = 0.62;
        m.cheekSquintRight = 0.60;
        m.eyeSquintLeft = 0.38;
        m.eyeSquintRight = 0.36;
        m.browInnerUp = 0.18;
      } else if (activeClipName === 'Wave' || activeClipName === 'Cheer' || activeClipName === 'Clap') {
        talkClock += dt;
        m.mouthSmileLeft = 0.66;
        m.mouthSmileRight = 0.62;
        m.cheekSquintLeft = 0.32;
        m.cheekSquintRight = 0.30;
        m.eyeSquintLeft = 0.18;
        m.eyeSquintRight = 0.18;
        if (activeClipName === 'Wave') {
          m.jawOpen = Math.max(0, Math.sin(talkClock * 8.2)) * 0.22;
          m.mouthUpperUpLeft = 0.14;
          m.mouthUpperUpRight = 0.14;
        }
      } else if ((state.voiceExpression || state.expression) === 'angry') {
        m.browDownLeft = 0.76;
        m.browDownRight = 0.76;
        m.noseSneerLeft = 0.38;
        m.noseSneerRight = 0.38;
        m.mouthFrownLeft = 0.36;
        m.mouthFrownRight = 0.36;
        m.eyeSquintLeft = 0.26;
        m.eyeSquintRight = 0.26;
      } else if (state.expression === 'happy') {
        m.mouthSmileLeft = 0.74;
        m.mouthSmileRight = 0.70;
        m.cheekSquintLeft = 0.38;
        m.cheekSquintRight = 0.36;
      } else if (state.expression === 'surprised') {
        m.jawOpen = 0.44;
        m.mouthFunnel = 0.36;
        m.browInnerUp = 0.75;
        m.browOuterUpLeft = 0.60;
        m.browOuterUpRight = 0.60;
        m.eyeWideLeft = 0.45;
        m.eyeWideRight = 0.45;
      } else {
        // Gentle relaxed micro-warmth at rest so face feels alive
        m.mouthSmileLeft = 0.06;
        m.mouthSmileRight = 0.05;
      }
    }

    setMorphWeights(m, dt);

    // 3. Natural Conversational Head & Neck Micro-Motion (nods & subtle tilts synced to speech stress!)
    let targetPitch = 0;
    let targetYaw = 0;
    let targetRoll = 0;
    if (speechStress > 0.05) {
      headNodPhase += dt * (2.6 + speechStress * 1.4);
      targetPitch = Math.sin(headNodPhase * 1.65) * 0.032 * speechStress + 0.012 * speechStress;
      targetYaw = Math.sin(headNodPhase * 0.72 + 0.8) * 0.038 * (0.4 + speechStress * 0.6);
      targetRoll = Math.cos(headNodPhase * 0.95) * 0.024 * (0.4 + speechStress * 0.6);
    }
    const nodLerp = Math.min(1, dt * 6.5);
    headPitchSmooth += (targetPitch - headPitchSmooth) * nodLerp;
    headYawSmooth += (targetYaw - headYawSmooth) * nodLerp;
    headRollSmooth += (targetRoll - headRollSmooth) * nodLerp;

    if (headBone && neckBone && !lockHeadStraight) {
      const basePitch = state.straightGaze ? 0 : 0.03;
      const baseYaw   = state.straightGaze ? 0 : 0.22;
      const baseRoll  = state.straightGaze ? 0 : -0.04;
      const p = basePitch + headPitchSmooth;
      const y = baseYaw + headYawSmooth;
      const r = baseRoll + headRollSmooth;
      if (Math.abs(p) + Math.abs(y) + Math.abs(r) > 0.001) {
        eulerTemp.set(p, y, r);
        qTempA.setFromEuler(eulerTemp);
        headBone.quaternion.multiply(qTempA);
        eulerTemp.set(p * 0.42, y * 0.45, r * 0.35);
        qTempB.setFromEuler(eulerTemp);
        neckBone.quaternion.multiply(qTempB);
      }
    }

    let lidOffset = -0.02 - blinkAmt * 0.28;
    let jawPitch = 0;
    if (state.expression === 'angry') lidOffset -= 0.09;
    else if (state.expression === 'surprised') {
      lidOffset = 0.08;
      jawPitch = 0.08;
    } else if (state.expression === 'happy') {
      lidOffset -= 0.025;
      jawPitch = 0.03;
    }

    if (lLidTop && rLidTop) {
      lLidTop.quaternion.copy(lLidRestQ);
      rLidTop.quaternion.copy(rLidRestQ);
      if (Math.abs(lidOffset) > 0.002) {
        eulerTemp.set(lidOffset, 0, 0);
        qTempA.setFromEuler(eulerTemp);
        lLidTop.quaternion.multiply(qTempA);
        rLidTop.quaternion.multiply(qTempA);
      }
    }
    if (jawBone) {
      jawBone.quaternion.copy(jawRestQ);
      if (Math.abs(jawPitch) > 0.002) {
        eulerTemp.set(jawPitch, 0, 0);
        qTempA.setFromEuler(eulerTemp);
        jawBone.quaternion.multiply(qTempA);
      }
    }
  }

  // Reusable scratch math objects for exact World-Space 2-Bone Analytical IK (zero Mixamo axis glitches!)
  const ikA = new THREE.Vector3();
  const ikB = new THREE.Vector3();
  const ikC = new THREE.Vector3();
  const ikDirAT = new THREE.Vector3();
  const ikDirAB = new THREE.Vector3();
  const ikDirAK = new THREE.Vector3();
  const ikPolePerp = new THREE.Vector3();
  const ikK = new THREE.Vector3();
  const ikParentQ = new THREE.Quaternion();
  const ikCurQ = new THREE.Quaternion();
  const ikDeltaQ = new THREE.Quaternion();
  const ikHipsWorld = new THREE.Vector3();
  const ikFwd = new THREE.Vector3();
  const ikRight = new THREE.Vector3();
  const ikUp = new THREE.Vector3(0, 1, 0);
  const ikTarget = new THREE.Vector3();
  const ikPole = new THREE.Vector3();
  const ikClampedTarget = new THREE.Vector3();

  function solveTwoBoneIK(upperBone, lowerBone, endBone, targetWorldPos, poleWorldPos, allowFullReach = false) {
    if (!upperBone || !lowerBone || !endBone || !upperBone.parent) return;
    upperBone.parent.updateWorldMatrix(true, false);
    upperBone.updateWorldMatrix(false, true);

    upperBone.getWorldPosition(ikA);
    lowerBone.getWorldPosition(ikB);
    endBone.getWorldPosition(ikC);

    const l1Base = ikA.distanceTo(ikB);
    const l2Base = ikB.distanceTo(ikC);
    if (l1Base < 0.01 || l2Base < 0.01) return;

    ikDirAT.subVectors(targetWorldPos, ikA);
    const rawDist = ikDirAT.length();
    if (rawDist < 0.001) return;

    // Gentle clavicle-free arm reach cap (max 3% micro-fit so turning corners NEVER telescopes arms or shrinks hands!)
    let ext = 1.0;
    if (allowFullReach && rawDist > (l1Base + l2Base) * 0.985) {
      ext = THREE.MathUtils.clamp(rawDist / ((l1Base + l2Base) * 0.985), 1.0, 1.035);
      upperBone.scale.setScalar(ext);
      endBone.scale.setScalar(1 / ext);
      upperBone.updateWorldMatrix(false, true);
      upperBone.getWorldPosition(ikA);
      lowerBone.getWorldPosition(ikB);
      endBone.getWorldPosition(ikC);
    }

    const l1 = ikA.distanceTo(ikB);
    const l2 = ikB.distanceTo(ikC);
    const minDist = Math.abs(l1 - l2) + 0.025;
    const maxDist = (l1 + l2) * (allowFullReach ? 0.996 : 0.976);
    const kneeRatio = allowFullReach ? 0.985 : 0.94;
    // Soft-knee distance clamp prevents sudden elbow/knee snap & high-frequency vibration near full reach!
    let dist = rawDist;
    if (dist < minDist) {
      dist = minDist;
    } else if (dist > maxDist * kneeRatio) {
      const kneeStart = maxDist * kneeRatio;
      const span = Math.max(0.001, maxDist - kneeStart);
      dist = kneeStart + span * Math.tanh((dist - kneeStart) / span);
    }
    ikDirAT.multiplyScalar(1 / rawDist);
    ikClampedTarget.copy(ikA).addScaledVector(ikDirAT, dist);

    ikPolePerp.subVectors(poleWorldPos, ikA);
    const proj = ikPolePerp.dot(ikDirAT);
    ikPolePerp.addScaledVector(ikDirAT, -proj);
    if (ikPolePerp.lengthSq() < 1e-6) {
      ikPolePerp.set(0, 1, 0);
    } else {
      ikPolePerp.normalize();
    }

    const cosAlpha = THREE.MathUtils.clamp((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
    const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));
    ikK.copy(ikA).addScaledVector(ikDirAT, l1 * cosAlpha).addScaledVector(ikPolePerp, l1 * sinAlpha);

    // 1. Rotate upperBone in world space so B -> K
    ikDirAB.subVectors(ikB, ikA).normalize();
    ikDirAK.subVectors(ikK, ikA).normalize();
    ikDeltaQ.setFromUnitVectors(ikDirAB, ikDirAK);
    upperBone.parent.getWorldQuaternion(ikParentQ);
    upperBone.getWorldQuaternion(ikCurQ);
    ikCurQ.premultiply(ikDeltaQ);
    upperBone.quaternion.copy(ikParentQ).invert().multiply(ikCurQ);

    // 2. Rotate lowerBone in world space so C -> ikClampedTarget (exact C1 continuity, zero near-reach jitter!)
    upperBone.updateWorldMatrix(false, true);
    lowerBone.getWorldPosition(ikB);
    endBone.getWorldPosition(ikC);
    ikDirAB.subVectors(ikC, ikB).normalize();
    ikDirAK.subVectors(ikClampedTarget, ikB).normalize();
    if (ikDirAB.lengthSq() > 1e-6 && ikDirAK.lengthSq() > 1e-6) {
      ikDeltaQ.setFromUnitVectors(ikDirAB, ikDirAK);
      lowerBone.parent.getWorldQuaternion(ikParentQ);
      lowerBone.getWorldQuaternion(ikCurQ);
      ikCurQ.premultiply(ikDeltaQ);
      lowerBone.quaternion.copy(ikParentQ).invert().multiply(ikCurQ);
      lowerBone.updateWorldMatrix(false, true);
    }
  }

  function alignHipsToWorldPoint(targetPoint) {
    if (!hipsBone || !targetPoint) return;
    root.updateMatrixWorld(true);
    hipsBone.getWorldPosition(ikHipsWorld);
    root.position.x += targetPoint.x - ikHipsWorld.x;
    root.position.y += targetPoint.y - ikHipsWorld.y;
    root.position.z += targetPoint.z - ikHipsWorld.z;
    root.updateMatrixWorld(true);
  }

  function resetUpperAndLimbBonesToRest() {
    if (hipsBone) {
      hipsBone.quaternion.copy(restHipsQ);
      hipsBone.position.copy(restHipsPos);
    }
    if (spineBone) spineBone.quaternion.copy(restSpineQ);
    if (spine1Bone) spine1Bone.quaternion.copy(restSpine1Q);
    if (spine2Bone) spine2Bone.quaternion.copy(restSpine2Q);
    if (neckBone) neckBone.quaternion.copy(restNeckQ);
    if (headBone) headBone.quaternion.copy(restHeadQ);
    if (leftUpLeg) leftUpLeg.quaternion.copy(restLeftUpLegQ);
    if (leftLeg) leftLeg.quaternion.copy(restLeftLegQ);
    if (leftFoot) leftFoot.quaternion.copy(restLeftFootQ);
    if (rightUpLeg) rightUpLeg.quaternion.copy(restRightUpLegQ);
    if (rightLeg) rightLeg.quaternion.copy(restRightLegQ);
    if (rightFoot) rightFoot.quaternion.copy(restRightFootQ);
    if (leftShoulder) leftShoulder.quaternion.copy(restLeftShoulderQ);
    if (leftArm) { leftArm.quaternion.copy(restLeftArmQ); leftArm.scale.set(1, 1, 1); }
    if (leftArmRoll) leftArmRoll.quaternion.copy(restLeftArmRollQ);
    if (leftForeArm) leftForeArm.quaternion.copy(restLeftForeArmQ);
    if (leftForeArmRoll) leftForeArmRoll.quaternion.copy(restLeftForeArmRollQ);
    if (leftHand) { leftHand.quaternion.copy(restLeftHandQ); leftHand.scale.set(1, 1, 1); }
    if (rightShoulder) rightShoulder.quaternion.copy(restRightShoulderQ);
    if (rightArm) { rightArm.quaternion.copy(restRightArmQ); rightArm.scale.set(1, 1, 1); }
    if (rightArmRoll) rightArmRoll.quaternion.copy(restRightArmRollQ);
    if (rightForeArm) rightForeArm.quaternion.copy(restRightForeArmQ);
    if (rightForeArmRoll) rightForeArmRoll.quaternion.copy(restRightForeArmRollQ);
    if (rightHand) { rightHand.quaternion.copy(restRightHandQ); rightHand.scale.set(1, 1, 1); }
    if (leftThumb1) { leftThumb1.quaternion.copy(restLeftThumb1Q); leftThumb1.scale.set(1, 1, 1); }
    if (leftThumb2) leftThumb2.quaternion.copy(restLeftThumb2Q);
    if (leftThumb3) leftThumb3.quaternion.copy(restLeftThumb3Q);
    if (rightThumb1) { rightThumb1.quaternion.copy(restRightThumb1Q); rightThumb1.scale.set(1, 1, 1); }
    if (rightThumb2) rightThumb2.quaternion.copy(restRightThumb2Q);
    if (rightThumb3) rightThumb3.quaternion.copy(restRightThumb3Q);
    for (let i = 0; i < fingerGripEntries.length; i++) {
      const f = fingerGripEntries[i];
      f.bone.quaternion.copy(f.restQ);
    }
  }

  const _hgPos = new THREE.Vector3();
  const _hgY = new THREE.Vector3();
  const _hgZ = new THREE.Vector3();
  const _hgX = new THREE.Vector3();
  const _hgMat = new THREE.Matrix4();
  const _hgWorldQ = new THREE.Quaternion();
  const _hgParentQ = new THREE.Quaternion();
  const _barAxis = new THREE.Vector3();
  const _barUp = new THREE.Vector3();
  const _barFwd = new THREE.Vector3();
  const _aimA = new THREE.Vector3();
  const _aimB = new THREE.Vector3();
  const _aimD1 = new THREE.Vector3();
  const _aimD2 = new THREE.Vector3();
  const _aimQ = new THREE.Quaternion();
  const _aimParentQ = new THREE.Quaternion();
  const _aimCurQ = new THREE.Quaternion();
  const _thumbTgt = new THREE.Vector3();
  const _inwardV = new THREE.Vector3();

  /**
   * Computes an orthonormal world-space basis attached to the live rotated & banked handlebar:
   * _barAxis = Left->Right grip vector, _barUp = bike-up perpendicular to bar, _barFwd = forward perpendicular.
   */
  function computeHandlebarBasis(gripL, gripR) {
    if (gripL && gripR) {
      _barAxis.subVectors(gripR, gripL);
    } else {
      _barAxis.copy(ikRight).negate();
    }
    if (_barAxis.lengthSq() < 1e-6) _barAxis.copy(ikRight).negate();
    else _barAxis.normalize();
    _barUp.copy(ikUp).addScaledVector(_barAxis, -ikUp.dot(_barAxis));
    if (_barUp.lengthSq() < 1e-6) _barUp.copy(ikUp);
    else _barUp.normalize();
    _barFwd.crossVectors(_barUp, _barAxis).normalize();
  }

  /**
   * Rotates a bone in world space so the vector from bone -> childBone aligns smoothly toward targetWorldPos.
   */
  function aimBoneTowardWorldPoint(bone, childBone, targetWorldPos, blend = 1.0) {
    if (!bone || !childBone || !bone.parent || !targetWorldPos) return;
    bone.parent.updateWorldMatrix(true, false);
    bone.updateWorldMatrix(false, true);
    bone.getWorldPosition(_aimA);
    childBone.getWorldPosition(_aimB);
    _aimD1.subVectors(_aimB, _aimA);
    _aimD2.subVectors(targetWorldPos, _aimA);
    if (_aimD1.lengthSq() < 1e-8 || _aimD2.lengthSq() < 1e-8) return;
    _aimD1.normalize();
    _aimD2.normalize();
    _aimQ.setFromUnitVectors(_aimD1, _aimD2);
    if (blend < 0.999) _aimQ.slerp(_wCurQ.identity(), 1 - blend);
    bone.parent.getWorldQuaternion(_aimParentQ);
    bone.getWorldQuaternion(_aimCurQ);
    _aimCurQ.premultiply(_aimQ);
    bone.quaternion.copy(_aimParentQ).invert().multiply(_aimCurQ);
  }

  // Orient a Mixamo hand in TRUE WORLD SPACE using the live turned handlebar basis
  // so BOTH palms sit 100% flat face-down ON TOP of the handlebar tube at all steer angles!
  function orientHandOverGrip(handBone, gripPos, otherGripPos, isLeft) {
    if (!handBone || !handBone.parent || !gripPos) return;
    handBone.parent.updateWorldMatrix(true, false);
    handBone.updateMatrixWorld(false);
    handBone.getWorldPosition(_hgPos);

    if (otherGripPos) {
      if (isLeft) computeHandlebarBasis(gripPos, otherGripPos);
      else computeHandlebarBasis(otherGripPos, gripPos);
    } else {
      computeHandlebarBasis(null, null);
    }

    // Align knuckles cleanly along the grip without twisting inward into the switch pod
    _hgX.copy(_barAxis);
    _hgZ.copy(_barUp).multiplyScalar(0.92).addScaledVector(_barFwd, 0.34);
    _hgZ.addScaledVector(_hgX, -_hgZ.dot(_hgX));
    if (_hgZ.lengthSq() < 1e-6) _hgZ.copy(_barUp);
    else _hgZ.normalize();

    _hgY.crossVectors(_hgZ, _hgX).normalize();
    _hgZ.crossVectors(_hgX, _hgY).normalize();

    _hgMat.makeBasis(_hgX, _hgY, _hgZ);
    if (isLeft && hasLeftHandBasis) {
      _hgMat.multiply(leftHandLocalBasisInv);
    } else if (!isLeft && hasRightHandBasis) {
      _hgMat.multiply(rightHandLocalBasisInv);
    }
    _hgWorldQ.setFromRotationMatrix(_hgMat);
    handBone.parent.getWorldQuaternion(_hgParentQ);
    handBone.quaternion.copy(_hgParentQ).invert().multiply(_hgWorldQ);
  }

  function poseThumbOnSwitchPod(th1, th2, th3, th4, gripPos, isLeft) {
    if (!th1 || !th2 || !th3 || !gripPos) return;
    // Compact natural thumb proportions (eliminates oversized/pinched Mixamo thumb silhouette in POV)
    th1.scale.setScalar(0.86);
    _inwardV.copy(_barAxis).multiplyScalar(isLeft ? 1 : -1);
    // Rest thumb gently forward/inward atop the switch pod rim without folding sharply backward into knuckles
    _thumbTgt.copy(gripPos).addScaledVector(_inwardV, 0.032).addScaledVector(_barFwd, 0.016).addScaledVector(_barUp, 0.022);
    aimBoneTowardWorldPoint(th1, th2, _thumbTgt, 0.72);
    _thumbTgt.copy(gripPos).addScaledVector(_inwardV, 0.050).addScaledVector(_barFwd, 0.022).addScaledVector(_barUp, 0.012);
    aimBoneTowardWorldPoint(th2, th3, _thumbTgt, 0.72);
    if (th4) {
      _thumbTgt.copy(gripPos).addScaledVector(_inwardV, 0.060).addScaledVector(_barFwd, 0.024).addScaledVector(_barUp, 0.004);
      aimBoneTowardWorldPoint(th3, th4, _thumbTgt, 0.72);
    }
  }

  function applyHandlebarFingerGrip(gripL = null, gripR = null) {
    if (gripL && gripR) computeHandlebarBasis(gripL, gripR);
    else computeHandlebarBasis(null, null);

    // Orient BOTH palms cleanly face-down over the horizontal handlebar grips (world space)
    if (gripL && leftHand) {
      orientHandOverGrip(leftHand, gripL, gripR, true);
    } else if (leftHand) {
      eulerTemp.set(-0.24, 0.14, 0.32);
      qTempA.setFromEuler(eulerTemp);
      leftHand.quaternion.copy(restLeftHandQ).multiply(qTempA);
    }
    if (gripR && rightHand) {
      orientHandOverGrip(rightHand, gripR, gripL, false);
    } else if (rightHand) {
      eulerTemp.set(0.24, -0.14, -0.32);
      qTempA.setFromEuler(eulerTemp);
      rightHand.quaternion.copy(restRightHandQ).multiply(qTempA);
    }

    // Curl the 4 main gripping fingers cleanly around the rubber grip sleeve
    for (let i = 0; i < fingerGripEntries.length; i++) {
      const f = fingerGripEntries[i];
      if (f.gripDeltaQ) {
        f.bone.quaternion.copy(f.restQ).multiply(f.gripDeltaQ);
      } else {
        if (f.axis === 'z') eulerTemp.set(0, 0, f.angle);
        else eulerTemp.set(f.angle, 0, 0);
        qTempA.setFromEuler(eulerTemp);
        f.bone.quaternion.copy(f.restQ).multiply(qTempA);
      }
    }

    // Rest BOTH compact thumbs naturally inward on TOP of the lower switch horn / start button!
    if (gripL && gripR) {
      poseThumbOnSwitchPod(leftThumb1, leftThumb2, leftThumb3, leftThumb4, gripL, true);
      poseThumbOnSwitchPod(rightThumb1, rightThumb2, rightThumb3, rightThumb4, gripR, false);
    } else {
      if (leftThumb1) leftThumb1.scale.setScalar(0.84);
      if (rightThumb1) rightThumb1.scale.setScalar(0.84);
    }
  }

  const _cwRad = new THREE.Vector3();
  const _cwShaft = new THREE.Vector3();
  const _cwWristL = new THREE.Vector3();
  const _cwWristR = new THREE.Vector3();
  const _cwTan = new THREE.Vector3();

  const _faPos = new THREE.Vector3();
  const _faHandPos = new THREE.Vector3();
  const _faDir = new THREE.Vector3();
  const _faCurBack = new THREE.Vector3();
  const _faTgtBack = new THREE.Vector3();
  const _faTwistQ = new THREE.Quaternion();
  const _faCurQ = new THREE.Quaternion();
  const _faParentQ = new THREE.Quaternion();
  const _faIdentQ = new THREE.Quaternion();

  function alignForearmTwistToHand(foreBone, handBone, targetBackW, foreBackLocal, blend = 0.82, rollBone = null) {
    if (!foreBone || !handBone || !foreBone.parent) return;
    foreBone.parent.updateWorldMatrix(true, false);
    foreBone.updateMatrixWorld(true);
    foreBone.getWorldPosition(_faPos);
    handBone.getWorldPosition(_faHandPos);
    _faDir.subVectors(_faHandPos, _faPos);
    if (_faDir.lengthSq() < 1e-6) return;
    _faDir.normalize();
    _faCurBack.copy(foreBackLocal).transformDirection(foreBone.matrixWorld);
    _faCurBack.addScaledVector(_faDir, -_faCurBack.dot(_faDir));
    _faTgtBack.copy(targetBackW).addScaledVector(_faDir, -targetBackW.dot(_faDir));
    if (_faCurBack.lengthSq() < 1e-6 || _faTgtBack.lengthSq() < 1e-6) return;
    _faCurBack.normalize();
    _faTgtBack.normalize();
    _faTwistQ.setFromUnitVectors(_faCurBack, _faTgtBack);
    // When a distal ForeArmRoll twist bone is present (Shourjo rig), split axial pronation smoothly:
    // ~42% on ForeArm (mid-shaft) and ~84% total onto distal ForeArmRoll -> zero forearm kink or folded sliver!
    const foreBlend = rollBone ? (blend * 0.48) : blend;
    if (foreBlend < 0.999) _faTwistQ.slerp(_faIdentQ, 1 - foreBlend);
    foreBone.parent.getWorldQuaternion(_faParentQ);
    foreBone.getWorldQuaternion(_faCurQ);
    _faCurQ.premultiply(_faTwistQ);
    foreBone.quaternion.copy(_faParentQ).invert().multiply(_faCurQ);
    foreBone.updateMatrixWorld(true);

    if (rollBone) {
      rollBone.quaternion.set(0, 0, 0, 1);
      rollBone.updateMatrixWorld(true);
      _faCurBack.copy(foreBackLocal).transformDirection(rollBone.matrixWorld);
      _faCurBack.addScaledVector(_faDir, -_faCurBack.dot(_faDir));
      if (_faCurBack.lengthSq() >= 1e-6) {
        _faCurBack.normalize();
        _faTwistQ.setFromUnitVectors(_faCurBack, _faTgtBack);
        const remBlend = THREE.MathUtils.clamp(blend * 0.80, 0, 0.92);
        if (remBlend < 0.999) _faTwistQ.slerp(_faIdentQ, 1 - remBlend);
        foreBone.getWorldQuaternion(_faParentQ);
        rollBone.getWorldQuaternion(_faCurQ);
        _faCurQ.premultiply(_faTwistQ);
        rollBone.quaternion.copy(_faParentQ).invert().multiply(_faCurQ);
        rollBone.updateMatrixWorld(true);
      }
    }
  }

  const _cwRimUp = new THREE.Vector3();

  // Compute wrist & palm axes matching natural driving posture: forearms angle upward from below, back of hand faces driver/outer, palm hugs rim
  function computeSteeringWheelHandTargets(gripPos, wheelCenter, wheelAxis, outWrist, isLeft = true) {
    if (wheelAxis && wheelAxis.lengthSq() > 0.2) {
      _cwShaft.copy(wheelAxis).normalize();
    } else {
      _cwShaft.copy(ikFwd).addScaledVector(ikUp, 0.36).normalize();
    }
    _cwRad.subVectors(gripPos, wheelCenter);
    _cwRad.addScaledVector(_cwShaft, -_cwRad.dot(_cwShaft));
    if (_cwRad.lengthSq() < 1e-6) {
      _cwRad.copy(ikRight);
    } else {
      _cwRad.normalize();
    }
    _cwRimUp.crossVectors(_cwShaft, _cwRad).normalize();
    if (!isLeft) _cwRimUp.negate();

    const palmSpan = isLeft ? leftPalmSpan : rightPalmSpan;
    // Straight athletic grip matching reference: forearm -> wrist -> knuckles align cleanly, palm sits flat along rim curve
    _hgY.copy(_cwShaft).multiplyScalar(0.78).addScaledVector(_cwRimUp, 0.58).addScaledVector(_cwRad, -0.05).normalize();
    _hgZ.copy(_cwRad).multiplyScalar(0.84).addScaledVector(_cwShaft, -0.34).addScaledVector(_cwRimUp, 0.22).normalize();
    _hgX.crossVectors(_hgY, _hgZ).normalize();
    _hgZ.crossVectors(_hgX, _hgY).normalize();
    if (outWrist) {
      outWrist.copy(gripPos)
        .addScaledVector(_cwRad, 0.008)
        .addScaledVector(_cwShaft, -0.005)
        .addScaledVector(_cwRimUp, 0.004)
        .addScaledVector(_hgY, -(palmSpan * 0.95));
    }
  }

  // Orient Mixamo hand straight & clean along the rim with thumb pointing straight up along the front thumb bolster
  function orientHandOnSteeringWheel(handBone, gripPos, wheelCenter, isLeft, wheelAxis = null) {
    if (!handBone || !handBone.parent || !gripPos || !wheelCenter) return;
    handBone.parent.updateWorldMatrix(true, false);
    handBone.updateMatrixWorld(false);

    computeSteeringWheelHandTargets(gripPos, wheelCenter, wheelAxis, null, isLeft);

    _hgMat.makeBasis(_hgX, _hgY, _hgZ);
    if (isLeft && hasLeftHandBasis) {
      _hgMat.multiply(leftHandLocalBasisInv);
    } else if (!isLeft && hasRightHandBasis) {
      _hgMat.multiply(rightHandLocalBasisInv);
    }
    _hgWorldQ.setFromRotationMatrix(_hgMat);
    handBone.parent.getWorldQuaternion(_hgParentQ);
    handBone.quaternion.copy(_hgParentQ).invert().multiply(_hgWorldQ);

    // Keep thumb straight & tidy pointing up along the driver-facing rim bolster (never hooked sideways)
    const th1 = isLeft ? leftThumb1 : rightThumb1;
    const th2 = isLeft ? leftThumb2 : rightThumb2;
    const th3 = isLeft ? leftThumb3 : rightThumb3;
    const th4 = isLeft ? leftThumb4 : rightThumb4;
    if (th1 && th2 && th3) {
      const spanScale = (isLeft ? leftPalmSpan : rightPalmSpan) / 0.102;
      const thumbScale = Math.min(0.84, 0.84 / Math.max(1.0, spanScale * 0.86));
      th1.scale.setScalar(thumbScale);
      const thumbSpan = Math.min(1.12, spanScale);
      _cwTan.copy(_cwRimUp).multiplyScalar(0.94).addScaledVector(_cwRad, -0.28).normalize();
      _thumbTgt.copy(gripPos).addScaledVector(_cwTan, 0.014 * thumbSpan).addScaledVector(_cwShaft, -0.022).addScaledVector(_cwRad, -0.002);
      aimBoneTowardWorldPoint(th1, th2, _thumbTgt, 0.88);
      _thumbTgt.copy(gripPos).addScaledVector(_cwTan, 0.029 * thumbSpan).addScaledVector(_cwShaft, -0.017).addScaledVector(_cwRad, -0.004);
      aimBoneTowardWorldPoint(th2, th3, _thumbTgt, 0.88);
      if (th4) {
        _thumbTgt.copy(gripPos).addScaledVector(_cwTan, 0.042 * thumbSpan).addScaledVector(_cwShaft, -0.011).addScaledVector(_cwRad, -0.006);
        aimBoneTowardWorldPoint(th3, th4, _thumbTgt, 0.88);
      }
    }
  }

  function applyClenchedFingersOnly(forWheel = false) {
    for (let i = 0; i < fingerGripEntries.length; i++) {
      const f = fingerGripEntries[i];
      const dq = (forWheel && f.wheelGripDeltaQ) ? f.wheelGripDeltaQ : f.gripDeltaQ;
      if (dq) {
        f.bone.quaternion.copy(f.restQ).multiply(dq);
      } else {
        if (f.axis === 'z') eulerTemp.set(0, 0, f.angle);
        else eulerTemp.set(f.angle, 0, 0);
        qTempA.setFromEuler(eulerTemp);
        f.bone.quaternion.copy(f.restQ).multiply(qTempA);
      }
    }
  }

  function lockHeadAndNeckStraight() {
    if (neckBone) neckBone.quaternion.copy(restNeckQ);
    if (headBone) headBone.quaternion.copy(restHeadQ);
  }

  const _wParentQ = new THREE.Quaternion();
  const _wCurQ = new THREE.Quaternion();
  const _wRotQ = new THREE.Quaternion();
  const _wAxis = new THREE.Vector3();
  const _armShL = new THREE.Vector3();
  const _armShR = new THREE.Vector3();
  const _armElL = new THREE.Vector3();
  const _armHdL = new THREE.Vector3();
  const _gripTgtL = new THREE.Vector3();
  const _gripTgtR = new THREE.Vector3();
  const _idleFootL = new THREE.Vector3();
  const _blendFootL = new THREE.Vector3();
  const _idleFootR = new THREE.Vector3();
  const _blendFootR = new THREE.Vector3();
  const _bikeBankLeft = new THREE.Vector3();
  const _bikeBankUp = new THREE.Vector3();
  const _footFwdTgt = new THREE.Vector3();

  // Apply pitch (forward lean > 0, recline < 0), yaw (turn left > 0), and roll (bank matching bodyTiltGroup.rotation.z)
  // in TRUE WORLD SPACE relative to character heading (immune to mixamorig:Hips -90° Y bind rotation!)
  function applyWorldBoneDelta(bone, restQ, heading, pitchFwd = 0, yawLeft = 0, rollBank = 0) {
    if (!bone || !bone.parent) return;
    bone.quaternion.copy(restQ);
    if (Math.abs(pitchFwd) < 1e-4 && Math.abs(yawLeft) < 1e-4 && Math.abs(rollBank) < 1e-4) return;
    bone.parent.updateWorldMatrix(true, false);
    bone.updateMatrixWorld(false);
    bone.parent.getWorldQuaternion(_wParentQ);
    bone.getWorldQuaternion(_wCurQ);
    if (Math.abs(rollBank) >= 1e-4) {
      _wAxis.set(Math.sin(heading), 0, Math.cos(heading));
      _wRotQ.setFromAxisAngle(_wAxis, rollBank);
      _wCurQ.premultiply(_wRotQ);
    }
    if (Math.abs(pitchFwd) >= 1e-4) {
      _wAxis.set(Math.cos(heading), 0, -Math.sin(heading));
      _wRotQ.setFromAxisAngle(_wAxis, pitchFwd);
      _wCurQ.premultiply(_wRotQ);
    }
    if (Math.abs(yawLeft) >= 1e-4) {
      _wAxis.set(0, 1, 0);
      _wRotQ.setFromAxisAngle(_wAxis, yawLeft);
      _wCurQ.premultiply(_wRotQ);
    }
    bone.quaternion.copy(_wParentQ).invert().multiply(_wCurQ);
  }

  const _armReachCheckB = new THREE.Vector3();
  const _armReachCheckC = new THREE.Vector3();

  /**
   * Solves both arms & hands onto a turning/banking handlebar using the original
   * elevated on-grip wrist posture rotated strictly in the live handlebar basis,
   * gentle far-side clavicle follow near full lock, and seamless arm-reach lock
   * so hands stay ON TOP of the grips without pushing the chest into POV camera.
   */
  function solveBikeHandlebarArms(gripL, gripR, poleOrigin, heading, baseFwdLean, baseTorsoYaw, elbowOpts = {}) {
    if (!gripL || !gripR || !leftArm || !leftForeArm || !leftHand || !rightArm || !rightForeArm || !rightHand) return { extraFwd: 0, extraYaw: 0 };
    computeHandlebarBasis(gripL, gripR);

    // Seat wrists behind/above rubber grips scaled cleanly to actual palmSpan so Shourjo's longer 13.8cm palm
    // rests squarely on top of the bar and his curled fingers wrap dead-center around the rubber grip tube!
    const extraSpanL = Math.max(0, leftPalmSpan - 0.102);
    const extraSpanR = Math.max(0, rightPalmSpan - 0.102);
    const backOffL = -0.073 - extraSpanL * 0.96;
    const upOffL = 0.048 + extraSpanL * 0.90;
    const backOffR = -0.073 - extraSpanR * 0.96;
    const upOffR = 0.048 + extraSpanR * 0.90;
    const outOff = isAAAHero ? 0.008 : 0.014;
    _gripTgtL.copy(gripL).addScaledVector(_barFwd, backOffL).addScaledVector(_barUp, upOffL).addScaledVector(_barAxis, -outOff);
    _gripTgtR.copy(gripR).addScaledVector(_barFwd, backOffR).addScaledVector(_barUp, upOffR).addScaledVector(_barAxis, outOff);

    const getArmLength = (u, l, e) => {
      u.updateWorldMatrix(false, true);
      u.getWorldPosition(_armShL);
      l.getWorldPosition(_armReachCheckB);
      e.getWorldPosition(_armReachCheckC);
      return _armShL.distanceTo(_armReachCheckB) + _armReachCheckB.distanceTo(_armReachCheckC);
    };
    const armLenL = getArmLength(leftArm, leftForeArm, leftHand);
    const armLenR = getArmLength(rightArm, rightForeArm, rightHand);

    // Gentle clavicle assist ONLY near full reach (> 96.5% arm span) with capped 0.16 blend (zero asymmetric shoulder lump!)
    root.updateMatrixWorld(true);
    leftArm.getWorldPosition(_armShL);
    rightArm.getWorldPosition(_armShR);
    const dL0 = _armShL.distanceTo(_gripTgtL);
    const dR0 = _armShR.distanceTo(_gripTgtR);
    if (leftShoulder && dL0 > armLenL * 0.965) {
      aimBoneTowardWorldPoint(leftShoulder, leftArm, _gripTgtL, THREE.MathUtils.clamp((dL0 - armLenL * 0.965) / Math.max(0.05, armLenL * 0.25), 0, 0.16));
    }
    if (rightShoulder && dR0 > armLenR * 0.965) {
      aimBoneTowardWorldPoint(rightShoulder, rightArm, _gripTgtR, THREE.MathUtils.clamp((dR0 - armLenR * 0.965) / Math.max(0.05, armLenR * 0.25), 0, 0.16));
    }

    const eFwd = elbowOpts.fwd ?? 0.12;
    const eOut = elbowOpts.out ?? 0.34;
    const eDrop = elbowOpts.drop ?? 0.14;
    const bankL = elbowOpts.bankLeft || ikRight;
    const bankU = elbowOpts.bankUp || ikUp;
    ikPole.copy(poleOrigin).addScaledVector(ikFwd, eFwd).addScaledVector(bankL, eOut).addScaledVector(bankU, -eDrop);
    solveTwoBoneIK(leftArm, leftForeArm, leftHand, _gripTgtL, ikPole, true);

    ikPole.copy(poleOrigin).addScaledVector(ikFwd, eFwd).addScaledVector(bankL, -eOut).addScaledVector(bankU, -eDrop);
    solveTwoBoneIK(rightArm, rightForeArm, rightHand, _gripTgtR, ikPole, true);

    // Split axial pronation across ForeArm + ForeArmRoll BEFORE locking Hand palm orientation (eliminates distal forearm twist pinch!)
    _hgZ.copy(_barUp).multiplyScalar(0.92).addScaledVector(_barFwd, 0.34);
    _hgZ.addScaledVector(_barAxis, -_hgZ.dot(_barAxis));
    if (_hgZ.lengthSq() < 1e-6) _hgZ.copy(_barUp);
    else _hgZ.normalize();
    if (hasLeftForeArmBack) alignForearmTwistToHand(leftForeArm, leftHand, _hgZ, leftForeArmBackLocal, 0.88, leftForeArmRoll);
    if (hasRightForeArmBack) alignForearmTwistToHand(rightForeArm, rightHand, _hgZ, rightForeArmBackLocal, 0.88, rightForeArmRoll);

    applyHandlebarFingerGrip(gripL, gripR);
    return { extraFwd: 0, extraYaw: 0 };
  }

  function applyRickshawRidingPose(ride, dt = 0.016) {
    if (!ride || !ride.active || !ride.anchors) return;
    const a = ride.anchors;
    const h = ride.heading || 0;
    ikFwd.set(Math.sin(h), 0, Math.cos(h));
    ikRight.set(Math.cos(h), 0, -Math.sin(h));

    if (ride.seat === 'passenger') {
      const isBikePass = Boolean(ride.isBicycle);
      const isVanPass = Boolean(ride.isVan);
      const seatYaw = h + (a.passengerYawOffset || 0);
      if (isVanPass && Math.abs(a.passengerYawOffset || 0) > 0.001) {
        state.facingYaw = seatYaw;
        root.rotation.y = seatYaw;
        ikFwd.set(Math.sin(seatYaw), 0, Math.cos(seatYaw));
        ikRight.set(Math.cos(seatYaw), 0, -Math.sin(seatYaw));
      }
      resetUpperAndLimbBonesToRest();
      const passHeading = isVanPass ? seatYaw : h;
      applyWorldBoneDelta(spineBone, restSpineQ, passHeading, isBikePass ? 0.06 : (isVanPass ? 0.04 : -0.08), 0, 0);
      lockHeadAndNeckStraight();
      root.updateMatrixWorld(true);

      ikTarget.copy(a.passengerSeat);
      alignHipsToWorldPoint(ikTarget);

      // Lock BOTH passenger shoes cleanly on rickshaw footwell, bicycle footrests, or dangling cleanly off the van flatbed edge!
      if (a.passengerFootL && a.passengerFootR) {
        const kneeFwd = isBikePass ? 0.52 : (isVanPass ? 0.56 : 0.78);
        const kneeOut = isBikePass ? 0.28 : 0.16;
        const kneeLift = isBikePass ? 0.10 : (isVanPass ? 0.08 : 0.22);
        ikPole.copy(a.passengerSeat).addScaledVector(ikFwd, kneeFwd).addScaledVector(ikRight, kneeOut);
        ikPole.y += kneeLift;
        solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, a.passengerFootL, ikPole);

        ikPole.copy(a.passengerSeat).addScaledVector(ikFwd, kneeFwd).addScaledVector(ikRight, -kneeOut);
        ikPole.y += kneeLift;
        solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, a.passengerFootR, ikPole);
      }

      // Rest passenger hands naturally on lap/knees, bicycle carrier, or wooden van flatbed edge!
      const handFwd = isBikePass ? 0.14 : (isVanPass ? 0.06 : 0.24);
      const handOut = isBikePass ? 0.18 : (isVanPass ? 0.23 : 0.16);
      const handDrop = isBikePass ? 0.06 : (isVanPass ? 0.05 : 0.04);
      ikTarget.copy(a.passengerSeat).addScaledVector(ikFwd, handFwd).addScaledVector(ikRight, handOut);
      ikTarget.y -= handDrop;
      ikPole.copy(a.passengerSeat).addScaledVector(ikRight, 0.34).addScaledVector(ikFwd, -0.06);
      ikPole.y -= 0.12;
      solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole);

      ikTarget.copy(a.passengerSeat).addScaledVector(ikFwd, handFwd).addScaledVector(ikRight, -handOut);
      ikTarget.y -= handDrop;
      ikPole.copy(a.passengerSeat).addScaledVector(ikRight, -0.34).addScaledVector(ikFwd, -0.06);
      ikPole.y -= 0.12;
      solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole);
      lockHeadAndNeckStraight();
      return;
    }

    // 1. Hard-reset ALL torso/head/limb bones to exact neutral symmetric pose
    resetUpperAndLimbBonesToRest();

    // 2. Straight, dignified, natural Bangladeshi cycling posture (NEVER hunched waist or sideways tilt!)
    const isBike = Boolean(ride.isBicycle);
    const isVan = Boolean(ride.isVan);
    const stand = THREE.MathUtils.clamp(ride.standingBlend || 0, 0, 1);
    const steerYaw = THREE.MathUtils.clamp(ride.steerAngle || 0, -0.60, 0.60);
    // GTA V-style two-foot alternating reverse duck-walk when reversing on Bicycle, or single left-foot-down when stopped idle!
    const wantRevWalk = isBike && Boolean(ride.isReversing || (ride.speed || 0) < -0.06) && !ride.standingPedal;
    const wantFootDown = isBike && !wantRevWalk && Math.abs(ride.speed || 0) < 0.38 && !ride.standingPedal;
    reverseWalkBlend = THREE.MathUtils.lerp(reverseWalkBlend, wantRevWalk ? 1.0 : 0.0, Math.min(1, dt * 9.0));
    idleFootDownBlend = THREE.MathUtils.lerp(idleFootDownBlend, wantFootDown ? 1.0 : 0.0, Math.min(1, dt * 8.5));
    if (reverseWalkBlend > 0.02) {
      reverseWalkPhase += Math.max(2.6, Math.abs(ride.speed || 0) * 4.8) * dt;
    }
    const revSwayRoll = isBike ? (Math.sin(reverseWalkPhase) * 0.028 * reverseWalkBlend) : 0;
    const idleFootRoll = isBike ? (-0.045 * idleFootDownBlend) : 0;
    const leanRoll = isBike ? THREE.MathUtils.clamp((ride.roll || 0) + idleFootRoll + revSwayRoll, -0.20, 0.20) : 0;

    // Gentle straight-back forward lean (~16 deg straight, smoothly up to ~21 deg on sharp turns — zero waist hunching!)
    const totalPitch = THREE.MathUtils.clamp(
      (isBike ? 0.29 : (isVan ? 0.27 : 0.25)) + stand * 0.06 + Math.abs(steerYaw) * 0.14 - idleFootDownBlend * 0.04 - reverseWalkBlend * 0.06,
      0.18,
      0.39,
    );
    const totalYaw = steerYaw * 0.48;
    if (hipsBone) {
      applyWorldBoneDelta(hipsBone, restHipsQ, h, 0, 0, leanRoll);
    }
    applyWorldBoneDelta(spineBone, restSpineQ, h, totalPitch * 0.36, totalYaw * 0.38, 0);
    applyWorldBoneDelta(spine1Bone, restSpine1Q, h, totalPitch * 0.34, totalYaw * 0.34, 0);
    applyWorldBoneDelta(spine2Bone, restSpine2Q, h, totalPitch * 0.30, totalYaw * 0.28, 0);
    lockHeadAndNeckStraight();
    root.updateMatrixWorld(true);

    // Seat hips ergonomically over the saddle (smoothly rises on [SHIFT] standing sprint, saddle hides cleanly while seated!)
    ikTarget.copy(a.saddle).addScaledVector(ikFwd, stand * 0.09);
    ikTarget.y += 0.08 + stand * 0.18 - idleFootDownBlend * 0.05 - reverseWalkBlend * 0.05;
    alignHipsToWorldPoint(ikTarget);

    // 3. Exact 2-Bone World-Space Leg IK: GTA V two-foot reverse duck-walk OR idle left-foot-down OR pedaling!
    const groundY = typeof ride.groundY === 'number' ? ride.groundY : Math.max(0, a.saddle.y - 0.93);
    if (isBike && reverseWalkBlend > 0.005) {
      const phL = reverseWalkPhase;
      const phR = reverseWalkPhase + Math.PI;
      const strideL = Math.sin(phL) * 0.21;
      const liftL = Math.max(0, Math.cos(phL)) * 0.085;
      _idleFootL.copy(a.saddle).addScaledVector(ikRight, 0.35).addScaledVector(ikFwd, 0.12 + strideL);
      _idleFootL.y = groundY + 0.105 + liftL;
      _blendFootL.lerpVectors(a.pedalL, _idleFootL, reverseWalkBlend);
      ikPole.copy(ikTarget).addScaledVector(ikFwd, 0.54 + strideL * 0.45).addScaledVector(ikRight, 0.38);
      ikPole.y -= 0.08;
      solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, _blendFootL, ikPole);

      const strideR = Math.sin(phR) * 0.21;
      const liftR = Math.max(0, Math.cos(phR)) * 0.085;
      _idleFootR.copy(a.saddle).addScaledVector(ikRight, -0.35).addScaledVector(ikFwd, 0.12 + strideR);
      _idleFootR.y = groundY + 0.105 + liftR;
      _blendFootR.lerpVectors(a.pedalR, _idleFootR, reverseWalkBlend);
      ikPole.copy(ikTarget).addScaledVector(ikFwd, 0.54 + strideR * 0.45).addScaledVector(ikRight, -0.38);
      ikPole.y -= 0.08;
      solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, _blendFootR, ikPole);
    } else {
      if (isBike && idleFootDownBlend > 0.005) {
        _idleFootL.copy(a.saddle).addScaledVector(ikRight, 0.34).addScaledVector(ikFwd, 0.16);
        _idleFootL.y = groundY + 0.105;
        _blendFootL.lerpVectors(a.pedalL, _idleFootL, idleFootDownBlend);
        ikPole.copy(ikTarget).addScaledVector(ikFwd, THREE.MathUtils.lerp(0.78, 0.56, idleFootDownBlend)).addScaledVector(ikRight, THREE.MathUtils.lerp(0.17, 0.36, idleFootDownBlend));
        ikPole.y += THREE.MathUtils.lerp(0.14, -0.10, idleFootDownBlend);
        solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, _blendFootL, ikPole);
      } else {
        ikPole.copy(ikTarget).addScaledVector(ikFwd, 0.78).addScaledVector(ikRight, 0.17);
        ikPole.y += 0.14;
        solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, a.pedalL, ikPole);
      }

      ikPole.copy(ikTarget).addScaledVector(ikFwd, 0.78).addScaledVector(ikRight, -0.17);
      ikPole.y += 0.14;
      solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, a.pedalR, ikPole);
    }

    // 4. Exact 2-Bone World-Space Arm IK + clavicle reach + compact switch-resting thumbs so BOTH hands stay 100% locked across full lock!
    const armExtra = solveBikeHandlebarArms(a.gripL, a.gripR, ikTarget, h, totalPitch, totalYaw, {
      fwd: isBike ? 0.08 : 0.10,
      out: isBike ? 0.38 : 0.42,
      drop: isBike ? 0.18 : 0.14,
    });

    // 5. Keep neck & head upright and straight forward down the road!
    const turnLook = THREE.MathUtils.clamp(steerYaw * 0.22, -0.18, 0.18);
    const netPitch = totalPitch + armExtra.extraFwd;
    const netYaw = totalYaw + armExtra.extraYaw;
    applyWorldBoneDelta(neckBone, restNeckQ, h, -netPitch * 0.45, -netYaw * 0.45 + turnLook * 0.4, -leanRoll * 0.25);
    applyWorldBoneDelta(headBone, restHeadQ, h, -netPitch * 0.48, -netYaw * 0.50 + turnLook * 0.6, -leanRoll * 0.30);
  }

  function applyCarDrivingPose(cd) {
    if (!cd || !cd.active || !cd.anchors) return;
    const a = cd.anchors;
    const h = cd.heading || 0;
    ikFwd.set(Math.sin(h), 0, Math.cos(h));
    ikRight.set(Math.cos(h), 0, -Math.sin(h));

    // 1. Clean rest reset (zero drift/spin)
    resetUpperAndLimbBonesToRest();

    if (a.isPassenger) {
      // Relaxed passenger coach seating posture (upright/reclined back on cushion, hands resting comfortably on knees/lap!)
      const sideYaw = (a.seatSide || 1) * 0.14;
      applyWorldBoneDelta(spineBone, restSpineQ, h, -0.08, 0, 0);
      applyWorldBoneDelta(spine1Bone, restSpine1Q, h, -0.04, 0, 0);
      lockHeadAndNeckStraight();
      root.updateMatrixWorld(true);

      ikTarget.copy(a.seat);
      alignHipsToWorldPoint(ikTarget);

      ikPole.copy(a.seat).addScaledVector(ikFwd, 0.70).addScaledVector(ikRight, 0.15);
      ikPole.y += 0.14;
      solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, a.footL, ikPole);

      ikPole.copy(a.seat).addScaledVector(ikFwd, 0.70).addScaledVector(ikRight, -0.15);
      ikPole.y += 0.14;
      solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, a.footR, ikPole);

      ikTarget.copy(a.seat).addScaledVector(ikFwd, 0.25).addScaledVector(ikRight, 0.16);
      ikTarget.y -= 0.03;
      ikPole.copy(a.seat).addScaledVector(ikRight, 0.34).addScaledVector(ikFwd, -0.05);
      ikPole.y -= 0.10;
      solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole);

      ikTarget.copy(a.seat).addScaledVector(ikFwd, 0.25).addScaledVector(ikRight, -0.16);
      ikTarget.y -= 0.03;
      ikPole.copy(a.seat).addScaledVector(ikRight, -0.34).addScaledVector(ikFwd, -0.05);
      ikPole.y -= 0.10;
      solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole);

      applyWorldBoneDelta(neckBone, restNeckQ, h, 0.04, sideYaw * 0.45, 0);
      applyWorldBoneDelta(headBone, restHeadQ, h, 0.04, sideYaw * 0.55, 0);
      return;
    }

    // 2. Natural reclined car-seat posture in true world space (zero sideways tilt!)
    applyWorldBoneDelta(spineBone, restSpineQ, h, -0.14, 0, 0);
    applyWorldBoneDelta(spine1Bone, restSpine1Q, h, -0.06, 0, 0);
    lockHeadAndNeckStraight();
    root.updateMatrixWorld(true);

    // 3. Seat hips directly on the car driver seat
    ikTarget.copy(a.seat);
    alignHipsToWorldPoint(ikTarget);

    // 4. 2-Bone IK for both legs seated toward the pedals
    ikPole.copy(a.seat).addScaledVector(ikFwd, 0.72).addScaledVector(ikRight, 0.16);
    ikPole.y += 0.18;
    solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, a.footL, ikPole);

    ikPole.copy(a.seat).addScaledVector(ikFwd, 0.72).addScaledVector(ikRight, -0.16);
    ikPole.y += 0.18;
    solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, a.footR, ikPole);

    // 5. 2-Bone IK locking Left & Right wrists + palms + thumbs onto the live rotating steering wheel (or CNG handlebar!)
    if (a.gripL && a.gripR) {
      const useWheel = Boolean(a.wheelCenter && !a.isHandlebar);
      if (useWheel) {
        computeSteeringWheelHandTargets(a.gripL, a.wheelCenter, a.wheelAxis, _cwWristL, true);
        computeSteeringWheelHandTargets(a.gripR, a.wheelCenter, a.wheelAxis, _cwWristR, false);

        // Gentle clavicle follow near full lock so arms reach comfortably across 75-degree turns
        if (leftArm && leftForeArm && leftHand && rightArm && rightForeArm && rightHand) {
          root.updateMatrixWorld(true);
          leftArm.getWorldPosition(_armShL);
          leftForeArm.getWorldPosition(_armReachCheckB);
          leftHand.getWorldPosition(_armReachCheckC);
          const armLenL = _armShL.distanceTo(_armReachCheckB) + _armReachCheckB.distanceTo(_armReachCheckC);
          const dL0 = _armShL.distanceTo(_cwWristL);
          if (leftShoulder && dL0 > armLenL * 0.94) {
            aimBoneTowardWorldPoint(leftShoulder, leftArm, _cwWristL, THREE.MathUtils.clamp((dL0 - armLenL * 0.94) / Math.max(0.05, armLenL * 0.24), 0, 0.22));
          }
          rightArm.getWorldPosition(_armShR);
          rightForeArm.getWorldPosition(_armReachCheckB);
          rightHand.getWorldPosition(_armReachCheckC);
          const armLenR = _armShR.distanceTo(_armReachCheckB) + _armReachCheckB.distanceTo(_armReachCheckC);
          const dR0 = _armShR.distanceTo(_cwWristR);
          if (rightShoulder && dR0 > armLenR * 0.94) {
            aimBoneTowardWorldPoint(rightShoulder, rightArm, _cwWristR, THREE.MathUtils.clamp((dR0 - armLenR * 0.94) / Math.max(0.05, armLenR * 0.24), 0, 0.22));
          }
        }

        const wheelTiltFactorL = THREE.MathUtils.clamp((a.gripL.y - a.wheelCenter.y) * 1.4, -0.22, 0.22);
        const wheelTiltFactorR = THREE.MathUtils.clamp((a.gripR.y - a.wheelCenter.y) * 1.4, -0.22, 0.22);

        ikPole.copy(a.seat)
          .addScaledVector(ikFwd, 0.08 + Math.max(0, wheelTiltFactorL) * 0.16)
          .addScaledVector(ikRight, 0.28);
        ikPole.y += -0.22 + wheelTiltFactorL * 0.38;
        solveTwoBoneIK(leftArm, leftForeArm, leftHand, _cwWristL, ikPole, true);

        ikPole.copy(a.seat)
          .addScaledVector(ikFwd, 0.08 + Math.max(0, wheelTiltFactorR) * 0.16)
          .addScaledVector(ikRight, -0.28);
        ikPole.y += -0.22 + wheelTiltFactorR * 0.38;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, _cwWristR, ikPole, true);

        if (hasLeftForeArmBack) {
          computeSteeringWheelHandTargets(a.gripL, a.wheelCenter, a.wheelAxis, null, true);
          alignForearmTwistToHand(leftForeArm, leftHand, _hgZ, leftForeArmBackLocal, 0.90, leftForeArmRoll);
        }
        if (hasRightForeArmBack) {
          computeSteeringWheelHandTargets(a.gripR, a.wheelCenter, a.wheelAxis, null, false);
          alignForearmTwistToHand(rightForeArm, rightHand, _hgZ, rightForeArmBackLocal, 0.90, rightForeArmRoll);
        }
        applyClenchedFingersOnly(true);
        orientHandOnSteeringWheel(leftHand, a.gripL, a.wheelCenter, true, a.wheelAxis);
        orientHandOnSteeringWheel(rightHand, a.gripR, a.wheelCenter, false, a.wheelAxis);
      } else {
        // Handlebar grip (CNG): lock both palms onto turned handlebar grips with clavicle follow & compact thumbs
        solveBikeHandlebarArms(a.gripL, a.gripR, a.seat, h, 0.06, 0, {
          fwd: 0.12,
          out: 0.56,
          drop: 0.06,
        });
      }
    }

    // 6. Keep head & neck straight forward while subtly glancing into steering turns (never clips roof or tilts sideways)
    const steerGlanceYaw = (a.gripL && a.gripR && !a.isHandlebar)
      ? THREE.MathUtils.clamp((a.gripR.y - a.gripL.y) * 1.1, -0.22, 0.22)
      : 0;
    applyWorldBoneDelta(neckBone, restNeckQ, h, 0.09, steerGlanceYaw * 0.45, 0);
    applyWorldBoneDelta(headBone, restHeadQ, h, 0.08, steerGlanceYaw, 0);
  }

  function applyBikeRidingPose(bike, dt = 0.016) {
    if (!bike || !bike.active || !bike.anchors) return;
    const a = bike.anchors;
    const h = bike.heading || 0;
    ikFwd.set(Math.sin(h), 0, Math.cos(h));
    ikRight.set(Math.cos(h), 0, -Math.sin(h));

    // 1. Clean rest reset (symmetric motorcycle posture)
    resetUpperAndLimbBonesToRest();

    // 2. Natural motorcycle forward lean + corner banking + GTA V two-foot reverse duck-walk OR idle left-foot-down!
    const wantRevWalk = Boolean(bike.isReversing || (bike.speed || 0) < -0.06);
    const wantFootDown = !wantRevWalk && Math.abs(bike.speed || 0) < 0.45;
    reverseWalkBlend = THREE.MathUtils.lerp(reverseWalkBlend, wantRevWalk ? 1.0 : 0.0, Math.min(1, dt * 9.0));
    idleFootDownBlend = THREE.MathUtils.lerp(idleFootDownBlend, wantFootDown ? 1.0 : 0.0, Math.min(1, dt * 8.5));
    if (reverseWalkBlend > 0.02) {
      reverseWalkPhase += Math.max(2.8, Math.abs(bike.speed || 0) * 4.8) * dt;
    }
    const revSwayRoll = Math.sin(reverseWalkPhase) * 0.030 * reverseWalkBlend;
    const steerYaw = THREE.MathUtils.clamp(bike.steerAngle || 0, -0.55, 0.55);
    const leanRoll = THREE.MathUtils.clamp((bike.roll || 0) - 0.045 * idleFootDownBlend + revSwayRoll, -0.32, 0.32);
    // Banked bike axes (+X left, +Y up rotated around +Z forward by leanRoll) so knees, elbows & torso bank seamlessly together!
    const cosR = Math.cos(leanRoll);
    const sinR = Math.sin(leanRoll);
    _bikeBankLeft.copy(ikRight).multiplyScalar(cosR).addScaledVector(ikUp, sinR);
    _bikeBankUp.copy(ikUp).multiplyScalar(cosR).addScaledVector(ikRight, -sinR);

    // Athletic forward tuck into fast corners keeps outer arm comfortably bent and clear of POV eye!
    const fwdLean = THREE.MathUtils.clamp(
      (bike.sportLean ? 0.34 : 0.25) + Math.abs(steerYaw) * 0.06 + Math.abs(leanRoll) * 0.16 - 0.03 * idleFootDownBlend - 0.06 * reverseWalkBlend,
      0.18,
      0.44,
    );
    const torsoYaw = steerYaw * 0.36;
    applyWorldBoneDelta(hipsBone, restHipsQ, h, 0, 0, leanRoll * 0.72);
    applyWorldBoneDelta(spineBone, restSpineQ, h, fwdLean * 0.42, torsoYaw * 0.38, leanRoll * 0.20);
    applyWorldBoneDelta(spine1Bone, restSpine1Q, h, fwdLean * 0.34, torsoYaw * 0.34, leanRoll * 0.05);
    applyWorldBoneDelta(spine2Bone, restSpine2Q, h, fwdLean * 0.24, torsoYaw * 0.28, 0);
    lockHeadAndNeckStraight();
    root.updateMatrixWorld(true);

    // 3. Seat hips squarely inside the motorcycle saddle (hugging tank cleanly behind POV camera!)
    // On tall dirt/enduro bikes when stopped, shift slightly onto left cheek without sinking hips into seat foam.
    const groundY = typeof bike.groundY === 'number' ? bike.groundY : Math.max(0, a.seat.y - 1.00);
    const tallSeatExcess = Math.max(0, (a.seat.y - groundY) - 0.965);
    const idleCheekShift = tallSeatExcess > 0 ? Math.min(0.055, tallSeatExcess * 0.85) * idleFootDownBlend : 0;
    const idleCheekDrop = tallSeatExcess > 0 ? Math.min(0.032, tallSeatExcess * 0.45) * idleFootDownBlend : 0;
    const revCheekDrop = tallSeatExcess > 0 ? Math.min(0.032, tallSeatExcess * 0.45) * reverseWalkBlend : 0;
    ikTarget.copy(a.seat).addScaledVector(ikFwd, -0.012).addScaledVector(ikRight, idleCheekShift);
    ikTarget.y -= 0.018 + 0.020 * idleFootDownBlend + idleCheekDrop + 0.030 * reverseWalkBlend + revCheekDrop;
    alignHipsToWorldPoint(ikTarget);

    // 4. 2-Bone IK: GTA V two-foot alternating reverse duck-walk OR idle left-foot-down OR both boots hugging tank & planted on footpegs!
    if (reverseWalkBlend > 0.005) {
      const phL = reverseWalkPhase;
      const phR = reverseWalkPhase + Math.PI;
      const strideL = Math.sin(phL) * 0.22;
      const liftL = Math.max(0, Math.cos(phL)) * 0.09;
      const revFootOut = tallSeatExcess > 0 ? 0.30 : 0.36;
      const revBaseY = tallSeatExcess > 0 ? (groundY + 0.125) : (groundY + 0.105);
      _idleFootL.copy(a.seat).addScaledVector(ikRight, revFootOut).addScaledVector(ikFwd, 0.14 + strideL);
      _idleFootL.y = revBaseY + liftL;
      _blendFootL.lerpVectors(a.footL, _idleFootL, reverseWalkBlend);
      ikPole.copy(a.seat).addScaledVector(ikFwd, 0.48 + strideL * 0.45).addScaledVector(ikRight, 0.36);
      ikPole.y -= 0.08;
      solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, _blendFootL, ikPole);

      const strideR = Math.sin(phR) * 0.22;
      const liftR = Math.max(0, Math.cos(phR)) * 0.09;
      _idleFootR.copy(a.seat).addScaledVector(ikRight, -revFootOut).addScaledVector(ikFwd, 0.14 + strideR);
      _idleFootR.y = revBaseY + liftR;
      _blendFootR.lerpVectors(a.footR, _idleFootR, reverseWalkBlend);
      ikPole.copy(a.seat).addScaledVector(ikFwd, 0.48 + strideR * 0.45).addScaledVector(ikRight, -0.36);
      ikPole.y -= 0.08;
      solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, _blendFootR, ikPole);
    } else {
      if (idleFootDownBlend > 0.005) {
        const idleFootOut = tallSeatExcess > 0 ? 0.28 : 0.36;
        const idleFootAnkleY = tallSeatExcess > 0 ? groundY + 0.125 : groundY + 0.105;
        _idleFootL.copy(a.seat).addScaledVector(ikRight, idleFootOut).addScaledVector(ikFwd, 0.14);
        _idleFootL.y = idleFootAnkleY;
        _blendFootL.lerpVectors(a.footL, _idleFootL, idleFootDownBlend);
        ikPole.copy(a.seat).addScaledVector(ikFwd, THREE.MathUtils.lerp(0.56, 0.48, idleFootDownBlend)).addScaledVector(_bikeBankLeft, THREE.MathUtils.lerp(0.20, 0.34, idleFootDownBlend)).addScaledVector(_bikeBankUp, THREE.MathUtils.lerp(0.05, -0.09, idleFootDownBlend));
        solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, _blendFootL, ikPole);
        if (leftToe) {
          _footFwdTgt.copy(_blendFootL).addScaledVector(ikFwd, 0.16).addScaledVector(_bikeBankUp, -0.05);
          aimBoneTowardWorldPoint(leftFoot, leftToe, _footFwdTgt, 0.65);
        }
      } else {
        ikPole.copy(a.seat).addScaledVector(ikFwd, 0.56).addScaledVector(_bikeBankLeft, 0.20).addScaledVector(_bikeBankUp, 0.05);
        solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, a.footL, ikPole);
        if (leftToe) {
          _footFwdTgt.copy(a.footL).addScaledVector(ikFwd, 0.16).addScaledVector(_bikeBankUp, -0.03);
          aimBoneTowardWorldPoint(leftFoot, leftToe, _footFwdTgt, 0.65);
        }
      }

      ikPole.copy(a.seat).addScaledVector(ikFwd, 0.56).addScaledVector(_bikeBankLeft, -0.20).addScaledVector(_bikeBankUp, 0.05);
      solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, a.footR, ikPole);
      if (rightToe) {
        _footFwdTgt.copy(a.footR).addScaledVector(ikFwd, 0.16).addScaledVector(_bikeBankUp, -0.03);
        aimBoneTowardWorldPoint(rightFoot, rightToe, _footFwdTgt, 0.65);
      }
    }

    // 5. Exact turned- & banked-handlebar Arm IK + natural switch-resting thumbs!
    const armExtra = solveBikeHandlebarArms(a.gripL, a.gripR, a.seat, h, fwdLean, torsoYaw, {
      fwd: 0.12,
      out: 0.34,
      drop: 0.14,
      bankLeft: _bikeBankLeft,
      bankUp: _bikeBankUp,
    });

    // 6. Keep head looking straight forward along the road (compensating torso forward lean & steering yaw in world space)
    const turnLook = THREE.MathUtils.clamp((bike.steerAngle || 0) * 0.22, -0.18, 0.18);
    const netPitch = fwdLean + armExtra.extraFwd;
    const netYaw = torsoYaw + armExtra.extraYaw;
    applyWorldBoneDelta(neckBone, restNeckQ, h, -netPitch * 0.45, -netYaw * 0.45 + turnLook * 0.35, -leanRoll * 0.28);
    applyWorldBoneDelta(headBone, restHeadQ, h, -netPitch * 0.50, -netYaw * 0.50 + turnLook * 0.65, -leanRoll * 0.34);
  }

  function applyLedgeHangPose(lh) {
    if (!lh || !lh.active) return;
    const h = lh.yaw || 0;
    ikFwd.set(Math.sin(h), 0, Math.cos(h));
    ikRight.set(Math.cos(h), 0, -Math.sin(h));

    resetUpperAndLimbBonesToRest();
    lockHeadAndNeckStraight();
    root.updateMatrixWorld(true);

    if (hipsBone) hipsBone.getWorldPosition(ikHipsWorld);
    else ikHipsWorld.copy(root.position).setY(root.position.y + 0.95);

    // Both arms raised high above the head gripping the wall top edge!
    if (leftArm && leftForeArm && leftHand && rightArm && rightForeArm && rightHand) {
      ikTarget.copy(ikHipsWorld).addScaledVector(ikFwd, 0.26).addScaledVector(ikRight, 0.24);
      ikTarget.y += 0.96;
      ikPole.copy(ikHipsWorld).addScaledVector(ikFwd, 0.35).addScaledVector(ikRight, 0.42);
      ikPole.y += 0.60;
      solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole);

      ikTarget.copy(ikHipsWorld).addScaledVector(ikFwd, 0.26).addScaledVector(ikRight, -0.24);
      ikTarget.y += 0.96;
      ikPole.copy(ikHipsWorld).addScaledVector(ikFwd, 0.35).addScaledVector(ikRight, -0.42);
      ikPole.y += 0.60;
      solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole);
    }
    // Knees slightly bent against the wall while hanging
    if (leftUpLeg && leftLeg && leftFoot && rightUpLeg && rightLeg && rightFoot) {
      ikTarget.copy(ikHipsWorld).addScaledVector(ikFwd, 0.08).addScaledVector(ikRight, 0.12);
      ikTarget.y -= 0.72;
      ikPole.copy(ikHipsWorld).addScaledVector(ikFwd, 0.55).addScaledVector(ikRight, 0.14);
      ikPole.y -= 0.32;
      solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, ikTarget, ikPole);

      ikTarget.copy(ikHipsWorld).addScaledVector(ikFwd, 0.02).addScaledVector(ikRight, -0.12);
      ikTarget.y -= 0.78;
      ikPole.copy(ikHipsWorld).addScaledVector(ikFwd, 0.55).addScaledVector(ikRight, -0.14);
      ikPole.y -= 0.36;
      solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, ikTarget, ikPole);
    }
    lockHeadAndNeckStraight();
  }

  function applyVehicleAnimPose(va) {
    if (!va || !va.type) return;
    const h = va.heading || 0;
    ikFwd.set(Math.sin(h), 0, Math.cos(h));
    ikRight.set(Math.cos(h), 0, -Math.sin(h));
    const p = THREE.MathUtils.clamp(va.progress || 0, 0, 1);

    if (va.type === 'bike_mount' || va.type === 'bike_dismount') {
      resetUpperAndLimbBonesToRest();
      root.updateMatrixWorld(true);
      const phase = va.phase || '';
      const pp = THREE.MathUtils.clamp(va.phaseProgress || 0, 0, 1);
      const isKickPhase = phase === 'kickstand_up' || phase === 'kickstand_down';
      const u = isKickPhase ? 1.0 : (phase === 'dismount_leg' ? (1 - pp) : pp);
      const swingArc = Math.sin(u * Math.PI);
      applyWorldBoneDelta(spineBone, restSpineQ, h, u * 0.22, 0, 0);
      root.updateMatrixWorld(true);
      if (va.anchors) {
        if (isKickPhase) {
          // Seated on motorcycle: right boot on footpeg, left boot reaches down to flick side-stand UP or push it DOWN!
          alignHipsToWorldPoint(va.anchors.seat);
          if (rightUpLeg && rightLeg && rightFoot) {
            ikPole.copy(va.anchors.seat).addScaledVector(ikFwd, 0.68).addScaledVector(ikRight, -0.32);
            ikPole.y += 0.08;
            solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, va.anchors.footR, ikPole);
          }
          if (leftUpLeg && leftLeg && leftFoot) {
            const kickReach = Math.sin(pp * Math.PI);
            if (va.anchors.hasKickstandTip && va.anchors.kickstandTip) {
              ikTarget.lerpVectors(va.anchors.footL, va.anchors.kickstandTip, Math.min(1, kickReach * 1.35));
              ikTarget.y = Math.max(0.08, ikTarget.y + 0.04);
            } else {
              ikTarget.copy(va.anchors.footL).addScaledVector(ikRight, kickReach * 0.16).addScaledVector(ikFwd, -kickReach * 0.18);
              ikTarget.y = THREE.MathUtils.lerp(va.anchors.footL.y, 0.10, kickReach);
            }
            ikPole.copy(va.anchors.seat).addScaledVector(ikFwd, 0.42).addScaledVector(ikRight, 0.44);
            ikPole.y += 0.04;
            solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, ikTarget, ikPole);
          }
        } else {
          if (rightUpLeg && rightLeg && rightFoot) {
            ikTarget.copy(va.anchors.footR);
            ikTarget.addScaledVector(ikRight, (1 - u) * 0.72);
            ikTarget.addScaledVector(ikFwd, -swingArc * 0.28);
            ikTarget.y = THREE.MathUtils.lerp(0.10, va.anchors.footR.y, u) + swingArc * 0.68;
            ikPole.copy(va.anchors.seat).addScaledVector(ikFwd, 0.60).addScaledVector(ikRight, -0.35);
            ikPole.y += 0.22;
            solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, ikTarget, ikPole);
          }
          if (u > 0.35 && leftUpLeg && leftLeg && leftFoot) {
            const lu = (u - 0.35) / 0.65;
            ikTarget.copy(va.anchors.footL);
            ikTarget.addScaledVector(ikRight, (1 - lu) * 0.32);
            ikTarget.y = THREE.MathUtils.lerp(0.10, va.anchors.footL.y, lu);
            ikPole.copy(va.anchors.seat).addScaledVector(ikFwd, 0.68).addScaledVector(ikRight, 0.32);
            ikPole.y += 0.08;
            solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, ikTarget, ikPole);
          }
        }
        if ((isKickPhase || u > 0.14) && leftArm && leftForeArm && leftHand && rightArm && rightForeArm && rightHand) {
          ikPole.copy(va.anchors.seat).addScaledVector(ikFwd, 0.16).addScaledVector(ikRight, 0.50);
          ikPole.y += 0.06;
          solveTwoBoneIK(leftArm, leftForeArm, leftHand, va.anchors.gripL, ikPole);
          ikPole.copy(va.anchors.seat).addScaledVector(ikFwd, 0.16).addScaledVector(ikRight, -0.50);
          ikPole.y += 0.06;
          solveTwoBoneIK(rightArm, rightForeArm, rightHand, va.anchors.gripR, ikPole);
          applyHandlebarFingerGrip(va.anchors.gripL, va.anchors.gripR);
        }
      }
      lockHeadAndNeckStraight();
    } else if (va.type === 'rickshaw_mount_driver' || va.type === 'rickshaw_dismount_driver') {
      resetUpperAndLimbBonesToRest();
      const isBike = Boolean(va.isBicycle);
      const phase = va.phase || '';
      const pp = THREE.MathUtils.clamp(va.phaseProgress || 0, 0, 1);

      if (isBike && (phase === 'kickstand_up' || phase === 'kickstand_down')) {
        // Standing beside LEFT (+ikRight) kickstand: hold left handlebar steady while right foot flicks rear kickstand UP or pushes it DOWN!
        const kickReach = Math.sin(pp * Math.PI);
        applyWorldBoneDelta(spineBone, restSpineQ, h, 0.10 + kickReach * 0.08, -0.16, 0);
        root.updateMatrixWorld(true);
        if (va.anchors && rightUpLeg && rightLeg && rightFoot) {
          if (va.anchors.hasKickstandTip && va.anchors.kickstandTip) {
            rightFoot.getWorldPosition(ikTarget);
            ikTarget.lerp(va.anchors.kickstandTip, Math.min(1, kickReach * 1.35));
            ikTarget.y = Math.max(0.11, ikTarget.y + 0.03);
          } else {
            rightFoot.getWorldPosition(ikTarget);
            ikTarget.addScaledVector(ikFwd, -kickReach * 0.24).addScaledVector(ikRight, -kickReach * 0.18);
            ikTarget.y += kickReach * 0.14;
          }
          ikPole.copy(ikTarget).addScaledVector(ikFwd, 0.58).addScaledVector(ikRight, 0.14);
          ikPole.y += 0.30;
          solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, ikTarget, ikPole);
        }
        if (va.anchors && rightArm && rightForeArm && rightHand) {
          // Right hand steadies the left handlebar grip while kicking the left-side rear stand
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.10).addScaledVector(ikRight, 0.35);
          ikPole.y -= 0.10;
          solveTwoBoneIK(rightArm, rightForeArm, rightHand, va.anchors.gripL, ikPole);
          applyHandlebarFingerGrip();
        }
        lockHeadAndNeckStraight();
      } else if (isBike) {
        // Bicycle leg swing from LEFT (+ikRight) kickstand side cleanly over saddle onto pedals!
        const u = phase === 'dismount_leg' ? (1 - pp) : pp;
        const swingArc = Math.sin(u * Math.PI);
        applyWorldBoneDelta(spineBone, restSpineQ, h, u * 0.28, 0, 0);
        root.updateMatrixWorld(true);
        if (va.anchors && rightUpLeg && rightLeg && rightFoot) {
          ikTarget.copy(va.anchors.pedalR);
          ikTarget.addScaledVector(ikRight, (1 - u) * 0.64);
          ikTarget.addScaledVector(ikFwd, -swingArc * 0.24);
          ikTarget.y = THREE.MathUtils.lerp(0.11, va.anchors.pedalR.y, u) + swingArc * 0.58;
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.62).addScaledVector(ikRight, -0.26);
          ikPole.y += 0.22;
          solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, ikTarget, ikPole);
        }
        if (va.anchors && u > 0.38 && leftUpLeg && leftLeg && leftFoot) {
          const lu = (u - 0.38) / 0.62;
          ikTarget.copy(va.anchors.pedalL);
          ikTarget.addScaledVector(ikRight, (1 - lu) * 0.34);
          ikTarget.y = THREE.MathUtils.lerp(0.11, va.anchors.pedalL.y, lu);
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.64).addScaledVector(ikRight, 0.22);
          ikPole.y += 0.14;
          solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, ikTarget, ikPole);
        }
        if (va.anchors && u > 0.12 && leftArm && leftForeArm && leftHand && rightArm && rightForeArm && rightHand) {
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.10).addScaledVector(ikRight, 0.40);
          ikPole.y -= 0.14;
          solveTwoBoneIK(leftArm, leftForeArm, leftHand, va.anchors.gripL, ikPole);
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.10).addScaledVector(ikRight, -0.40);
          ikPole.y -= 0.14;
          solveTwoBoneIK(rightArm, rightForeArm, rightHand, va.anchors.gripR, ikPole);
          applyHandlebarFingerGrip(va.anchors.gripL, va.anchors.gripR);
        }
        lockHeadAndNeckStraight();
      } else {
        // Rickshaw & Cargo Van (no kickstand): standard mount/dismount
        const u = va.type === 'rickshaw_dismount_driver' ? (1 - p) : p;
        applyWorldBoneDelta(spineBone, restSpineQ, h, u * 0.24, 0, 0);
        root.updateMatrixWorld(true);
        const swingArc = Math.sin(u * Math.PI);
        if (va.anchors && rightUpLeg && rightLeg && rightFoot) {
          root.updateMatrixWorld(true);
          ikTarget.copy(va.anchors.pedalR);
          ikTarget.addScaledVector(ikRight, (1 - u) * 0.65);
          ikTarget.y = THREE.MathUtils.lerp(0.12, va.anchors.pedalR.y, u) + swingArc * 0.58;
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.65).addScaledVector(ikRight, -0.25);
          ikPole.y += 0.25;
          solveTwoBoneIK(rightUpLeg, rightLeg, rightFoot, ikTarget, ikPole);
        }
        if (va.anchors && u > 0.45 && leftUpLeg && leftLeg && leftFoot) {
          const lu = (u - 0.45) / 0.55;
          ikTarget.copy(va.anchors.pedalL);
          ikTarget.addScaledVector(ikRight, (1 - lu) * 0.35);
          ikTarget.y = THREE.MathUtils.lerp(0.12, va.anchors.pedalL.y, lu);
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.65).addScaledVector(ikRight, 0.20);
          ikPole.y += 0.15;
          solveTwoBoneIK(leftUpLeg, leftLeg, leftFoot, ikTarget, ikPole);
        }
        if (va.anchors && u > 0.22 && leftArm && leftForeArm && leftHand && rightArm && rightForeArm && rightHand) {
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.12).addScaledVector(ikRight, 0.50);
          ikPole.y += 0.12;
          solveTwoBoneIK(leftArm, leftForeArm, leftHand, va.anchors.gripL, ikPole);
          ikPole.copy(va.anchors.saddle).addScaledVector(ikFwd, 0.12).addScaledVector(ikRight, -0.50);
          ikPole.y += 0.12;
          solveTwoBoneIK(rightArm, rightForeArm, rightHand, va.anchors.gripR, ikPole);
          applyHandlebarFingerGrip(va.anchors.gripL, va.anchors.gripR);
        }
      }
    } else if (va.type === 'car_enter' || va.type === 'car_exit') {
      // Reach hand to car door handle (phase 1) or pull seatbelt diagonally across chest (phase 4)
      if (va.phase === 'open_door' || va.phase === 'close_door') {
        if (va.handTarget && rightArm && rightForeArm && rightHand) {
          root.updateMatrixWorld(true);
          rightArm.getWorldPosition(ikPole);
          ikPole.addScaledVector(ikRight, -0.35).addScaledVector(ikUp, -0.30);
          solveTwoBoneIK(rightArm, rightForeArm, rightHand, va.handTarget, ikPole);
        }
      } else if (va.phase === 'seatbelt') {
        // Right hand reaches up to left shoulder and pulls seatbelt diagonally down to right hip!
        if (leftArm && rightArm && rightForeArm && rightHand && spine1Bone) {
          root.updateMatrixWorld(true);
          const tBelt = THREE.MathUtils.clamp(va.phaseProgress || 0, 0, 1);
          spine1Bone.getWorldPosition(ikTarget);
          // Sweep from upper-left shoulder across chest to right hip buckle
          ikTarget.addScaledVector(ikRight, THREE.MathUtils.lerp(0.24, -0.22, tBelt));
          ikTarget.y += THREE.MathUtils.lerp(0.26, -0.24, tBelt);
          ikTarget.addScaledVector(ikFwd, 0.22);
          ikPole.copy(ikTarget).addScaledVector(ikRight, -0.45).addScaledVector(ikFwd, 0.25);
          solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole);
        }
      }
    }
  }

  // 3D Steel Handcuffs, KMP Wireless Radio, Inspection Clipboard, Speed Radar & ANPR Tablet Props
  let handcuffsGroup = null;
  let cuffLeftRing = null;
  let cuffRightRing = null;
  let cuffChainMeshes = [];
  let leftPalmFrame = null;
  let walkieTalkieGroup = null;
  let walkieLedMat = null;
  let clipboardGroup = null;
  let speedRadarGroup = null;
  let radarScreenMat = null;
  let anprTabletGroup = null;
  let tabletScreenMat = null;
  let trafficBatonGroup = null;
  let batonGlowMat = null;
  let flashlightGroup = null;
  let flashlightLensMat = null;
  let customPoseClock = 0;
  const _cuffWristL = new THREE.Vector3();
  const _cuffWristR = new THREE.Vector3();
  const _cuffMid = new THREE.Vector3();
  const _cuffSpan = new THREE.Vector3();
  const _cuffChest = new THREE.Vector3();
  const _cuffHips = new THREE.Vector3();
  const _cuffUp = new THREE.Vector3(0, 1, 0);
  const _cuffZAxis = new THREE.Vector3(0, 0, 1);
  const _cuffRotQ = new THREE.Quaternion();

  function ensureHandcuffsProp() {
    if (handcuffsGroup) return handcuffsGroup;
    const g = new THREE.Group();
    g.name = 'PoliceSteelHandcuffs';
    g.visible = false;
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      metalness: 0.92,
      roughness: 0.20,
    });
    const ringGeo = new THREE.TorusGeometry(0.044, 0.009, 10, 22);
    const lockGeo = new THREE.BoxGeometry(0.020, 0.024, 0.022);
    const makeRing = () => {
      const wrap = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, steelMat);
      ring.rotation.x = Math.PI * 0.5;
      wrap.add(ring);
      const lock = new THREE.Mesh(lockGeo, steelMat);
      lock.position.set(0, 0.01, 0.044);
      wrap.add(lock);
      return wrap;
    };
    cuffLeftRing = makeRing();
    cuffRightRing = makeRing();
    g.add(cuffLeftRing, cuffRightRing);

    const linkGeo = new THREE.TorusGeometry(0.013, 0.0042, 6, 14);
    cuffChainMeshes = [];
    for (let i = 0; i < 4; i++) {
      const link = new THREE.Mesh(linkGeo, steelMat);
      if (i % 2 === 1) link.rotation.y = Math.PI * 0.5;
      g.add(link);
      cuffChainMeshes.push(link);
    }
    root.add(g);
    handcuffsGroup = g;
    return handcuffsGroup;
  }

  function ensureWalkieTalkieProp() {
    if (walkieTalkieGroup) return walkieTalkieGroup;
    const g = new THREE.Group();
    g.name = 'PoliceWalkieTalkie';
    g.visible = false;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.58, metalness: 0.18 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x0b0f14, roughness: 0.85, metalness: 0.05 });
    const grillMat = new THREE.MeshStandardMaterial({ color: 0x2b3440, roughness: 0.72, metalness: 0.25 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.1 });
    walkieLedMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x22c55e,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.122, 0.028), bodyMat);
    g.add(chassis);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.068, 0.030), gripMat);
    grip.position.set(0, -0.022, 0);
    g.add(grip);
    const speaker = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.038, 0.006), grillMat);
    speaker.position.set(0, 0.026, 0.015);
    g.add(speaker);
    const ptt = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.026, 0.014), accentMat);
    ptt.position.set(-0.024, 0.015, 0);
    g.add(ptt);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.016, 10), bodyMat);
    knob.position.set(0.006, 0.068, 0);
    g.add(knob);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0055, 0.115, 8), gripMat);
    antenna.position.set(-0.012, 0.118, 0);
    g.add(antenna);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), walkieLedMat);
    led.position.set(0.012, 0.052, 0.013);
    g.add(led);

    // Seat upright inside calibrated right palm (+Y toward fingertips, -Z toward officer face)
    g.position.set(0.004, 0.024, -0.024);
    g.rotation.set(0.08, Math.PI, -0.04);
    if (phonePalmFrame) {
      phonePalmFrame.add(g);
    } else if (rightHand) {
      rightHand.add(g);
    }
    walkieTalkieGroup = g;
    return walkieTalkieGroup;
  }

  function ensureClipboardProp() {
    if (clipboardGroup) return clipboardGroup;
    const g = new THREE.Group();
    g.name = 'PoliceInspectionClipboard';
    g.visible = false;
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x0f2547, roughness: 0.62, metalness: 0.12 });
    const paperMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, metalness: 0.0 });
    const clipMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.25, metalness: 0.88 });
    const inkMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.8 });

    const board = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.27, 0.007), boardMat);
    g.add(board);
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.23, 0.003), paperMat);
    paper.position.set(0, -0.006, -0.0045);
    g.add(paper);
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.002), inkMat);
    headerBar.position.set(0, 0.075, -0.006);
    g.add(headerBar);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.024, 0.014), clipMat);
    clip.position.set(0, 0.122, -0.006);
    g.add(clip);

    // Held comfortably in left palm facing chest/officer
    g.position.set(-0.04, 0.055, -0.024);
    g.rotation.set(-0.42, 0.18, 0.10);
    if (leftPalmFrame) {
      leftPalmFrame.add(g);
    } else if (leftHand) {
      leftHand.add(g);
    }
    clipboardGroup = g;
    return clipboardGroup;
  }

  function ensureSpeedRadarProp() {
    if (speedRadarGroup) return speedRadarGroup;
    const g = new THREE.Group();
    g.name = 'PoliceSpeedRadarGun';
    g.visible = false;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.28 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.84, metalness: 0.05 });
    const lensMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.7, roughness: 0.15, metalness: 0.4 });
    radarScreenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.35, roughness: 0.2 });

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.044), gripMat);
    g.add(handle);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.185, 14), bodyMat);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0.072, 0.045);
    g.add(barrel);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.012, 14), lensMat);
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(0, 0.072, 0.138);
    g.add(lens);
    const readout = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.034, 0.008), radarScreenMat);
    readout.position.set(0, 0.074, -0.048);
    g.add(readout);

    g.position.set(0.006, 0.025, -0.028);
    g.rotation.set(0.08, Math.PI, -0.02);
    if (phonePalmFrame) {
      phonePalmFrame.add(g);
    } else if (rightHand) {
      rightHand.add(g);
    }
    speedRadarGroup = g;
    return speedRadarGroup;
  }

  function ensureAnprTabletProp() {
    if (anprTabletGroup) return anprTabletGroup;
    const g = new THREE.Group();
    g.name = 'PoliceAnprTablet';
    g.visible = false;
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.68, metalness: 0.15 });
    tabletScreenMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.25, roughness: 0.18 });
    const badgeBarMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.45, roughness: 0.35 });

    const caseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.15, 0.014), bumperMat);
    g.add(caseMesh);
    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.184, 0.122, 0.004), tabletScreenMat);
    screen.position.set(0, 0, -0.007);
    g.add(screen);
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.002), badgeBarMat);
    header.position.set(0, 0.045, -0.0095);
    g.add(header);

    g.position.set(-0.045, 0.048, -0.024);
    g.rotation.set(-0.36, 0.16, 0.08);
    if (leftPalmFrame) {
      leftPalmFrame.add(g);
    } else if (leftHand) {
      leftHand.add(g);
    }
    anprTabletGroup = g;
    return anprTabletGroup;
  }

  function ensureTrafficBatonProp() {
    if (trafficBatonGroup) return trafficBatonGroup;
    const g = new THREE.Group();
    g.name = 'PoliceTrafficBaton';
    g.visible = false;
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78, metalness: 0.10 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.25, metalness: 0.85 });
    batonGlowMat = new THREE.MeshStandardMaterial({
      color: 0xff2b38,
      emissive: 0xef4444,
      emissiveIntensity: 1.55,
      roughness: 0.25,
    });
    const whiteBandMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xf8fafc,
      emissiveIntensity: 0.35,
      roughness: 0.32,
    });

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.13, 12), handleMat);
    g.add(handle);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.018, 0.018, 12), collarMat);
    collar.position.set(0, 0.072, 0);
    g.add(collar);
    const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.24, 14), batonGlowMat);
    wand.position.set(0, 0.20, 0);
    g.add(wand);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.0172, 0.0172, 0.048, 14), whiteBandMat);
    stripe.position.set(0, 0.22, 0);
    g.add(stripe);

    // Held upright in calibrated right palm (+Y upward out of fist)
    g.position.set(0.004, 0.036, -0.026);
    g.rotation.set(-0.18, 0, -0.06);
    if (phonePalmFrame) {
      phonePalmFrame.add(g);
    } else if (rightHand) {
      rightHand.add(g);
    }
    trafficBatonGroup = g;
    return trafficBatonGroup;
  }

  function ensurePoliceFlashlightProp() {
    if (flashlightGroup) return flashlightGroup;
    const g = new THREE.Group();
    g.name = 'PoliceTacticalFlashlight';
    g.visible = false;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42, metalness: 0.65 });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.85 });
    flashlightLensMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0xbae6fd,
      emissiveIntensity: 1.65,
      roughness: 0.12,
    });

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.014, 0.16, 12), bodyMat);
    shaft.rotation.x = Math.PI * 0.5;
    g.add(shaft);
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.017, 0.042, 14), bodyMat);
    bezel.rotation.x = Math.PI * 0.5;
    bezel.position.set(0, 0, 0.092);
    g.add(bezel);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.008, 14), ringMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 0, 0.078);
    g.add(collar);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.006, 14), flashlightLensMat);
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(0, 0, 0.114);
    g.add(lens);

    g.position.set(0.005, 0.032, -0.026);
    g.rotation.set(0.08, Math.PI, -0.04);
    if (phonePalmFrame) {
      phonePalmFrame.add(g);
    } else if (rightHand) {
      rightHand.add(g);
    }
    flashlightGroup = g;
    return flashlightGroup;
  }

  const _cuffRestL = new THREE.Vector3();
  const _cuffRestR = new THREE.Vector3();
  const _cuffBeltPos = new THREE.Vector3();

  function updateCustomPoliceAndCuffPose(dt, customPose, customTargetWorld, horizSpeed = 0, customPoseProgress = 0) {
    const hcGroup = ensureHandcuffsProp();
    const wtGroup = ensureWalkieTalkieProp();
    const cbGroup = ensureClipboardProp();
    const srGroup = ensureSpeedRadarProp();
    const tabGroup = ensureAnprTabletProp();
    const tbGroup = ensureTrafficBatonProp();
    const flGroup = ensurePoliceFlashlightProp();
    if (!customPose || !root.visible || !state.loaded) {
      hcGroup.visible = false;
      wtGroup.visible = false;
      cbGroup.visible = false;
      srGroup.visible = false;
      tabGroup.visible = false;
      tbGroup.visible = false;
      flGroup.visible = false;
      customPoseClock = 0;
      return;
    }

    customPoseClock += dt;
    root.updateMatrixWorld(true);
    const h = state.facingYaw || 0;
    ikFwd.set(Math.sin(h), 0, Math.cos(h));
    ikRight.set(Math.cos(h), 0, -Math.sin(h)); // +ikRight = character LEFT, -ikRight = character RIGHT

    const wantsRadio = customPose === 'radio_watch' || customPose === 'plate_inspect' || customPose === 'perimeter_guard';
    const wantsRadar = customPose === 'radar_scan';
    const wantsTablet = customPose === 'radar_scan' || customPose === 'tablet_verify';
    const wantsBaton = customPose === 'baton_direct' || customPose === 'sergeant_command';
    const wantsFlashlight = customPose === 'flashlight_sweep';
    wtGroup.visible = wantsRadio;
    cbGroup.visible = customPose === 'plate_inspect';
    srGroup.visible = wantsRadar;
    tabGroup.visible = wantsTablet;
    tbGroup.visible = wantsBaton;
    flGroup.visible = wantsFlashlight;
    if (wantsRadio && walkieLedMat) {
      const rxPulse = (Math.sin(customPoseClock * 6.5) > 0.25) ? 2.2 : 0.35;
      walkieLedMat.emissive.setHex(customPose === 'perimeter_guard' ? 0xf59e0b : 0x22c55e);
      walkieLedMat.emissiveIntensity = rxPulse;
    }
    if (wantsRadar && radarScreenMat) {
      radarScreenMat.emissiveIntensity = 1.0 + Math.sin(customPoseClock * 4.5) * 0.45;
    }
    if (wantsTablet && tabletScreenMat) {
      tabletScreenMat.emissiveIntensity = 1.1 + Math.sin(customPoseClock * 3.8) * 0.35;
    }
    if (wantsBaton && batonGlowMat) {
      batonGlowMat.emissiveIntensity = customPose === 'baton_direct'
        ? (1.3 + Math.sin(customPoseClock * 7.5) * 0.65)
        : 0.95;
    }
    if (wantsFlashlight && flashlightLensMat) {
      flashlightLensMat.emissiveIntensity = 1.35 + Math.sin(customPoseClock * 3.0) * 0.45;
    }

    if (customPose === 'flashlight_sweep') {
      hcGroup.visible = false;
      if (spine2Bone && hipsBone && rightArm && rightForeArm && rightHand) {
        const sweep = Math.sin(customPoseClock * 1.45) * 0.22;
        applyWorldBoneDelta(neckBone, restNeckQ, h, 0.04, sweep * 0.45, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, 0.06, sweep * 0.55, 0);
        root.updateMatrixWorld(true);

        spine2Bone.getWorldPosition(_cuffChest);
        ikTarget.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.42)
          .addScaledVector(ikRight, -0.14 + sweep * 0.35);
        ikTarget.y -= 0.04;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.04)
          .addScaledVector(ikRight, -0.44);
        ikPole.y -= 0.16;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);

        if (leftArm && leftForeArm && leftHand && horizSpeed <= 0.18) {
          hipsBone.getWorldPosition(_cuffHips);
          ikTarget.copy(_cuffHips)
            .addScaledVector(ikFwd, 0.04)
            .addScaledVector(ikRight, 0.24);
          ikTarget.y -= 0.01;
          ikPole.copy(_cuffChest)
            .addScaledVector(ikFwd, -0.12)
            .addScaledVector(ikRight, 0.38);
          ikPole.y -= 0.18;
          solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole);
        }
        applyClenchedFingersOnly();
      }
      return;
    }

    if (customPose === 'baton_direct' || customPose === 'sergeant_command') {
      hcGroup.visible = false;
      if (spine2Bone && hipsBone && rightArm && rightForeArm && rightHand) {
        const isDirecting = customPose === 'baton_direct';
        const sweep = isDirecting ? Math.sin(customPoseClock * 3.4) * 0.24 : 0;
        const lookScan = Math.sin(customPoseClock * 0.9) * 0.14;
        applyWorldBoneDelta(neckBone, restNeckQ, h, 0, lookScan * 0.45, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, 0, lookScan * 0.55, 0);
        root.updateMatrixWorld(true);

        spine2Bone.getWorldPosition(_cuffChest);
        if (isDirecting) {
          ikTarget.copy(_cuffChest)
            .addScaledVector(ikFwd, 0.36)
            .addScaledVector(ikRight, -0.26 + sweep);
          ikTarget.y += 0.22 + Math.cos(customPoseClock * 3.4) * 0.08;
        } else {
          ikTarget.copy(_cuffChest)
            .addScaledVector(ikFwd, 0.22)
            .addScaledVector(ikRight, -0.22);
          ikTarget.y += 0.04;
        }
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.02)
          .addScaledVector(ikRight, -0.46);
        ikPole.y -= 0.12;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);

        if (leftArm && leftForeArm && leftHand && horizSpeed <= 0.18) {
          hipsBone.getWorldPosition(_cuffHips);
          ikTarget.copy(_cuffHips)
            .addScaledVector(ikFwd, isDirecting ? 0.05 : -0.10)
            .addScaledVector(ikRight, isDirecting ? 0.24 : 0.16);
          ikTarget.y -= 0.01;
          ikPole.copy(_cuffChest)
            .addScaledVector(ikFwd, -0.18)
            .addScaledVector(ikRight, 0.38);
          ikPole.y -= 0.18;
          solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole);
        }
        applyClenchedFingersOnly();
      }
      return;
    }

    if (customPose === 'radar_scan') {
      hcGroup.visible = false;
      if (spine2Bone && hipsBone && rightArm && rightForeArm && rightHand) {
        const panYaw = Math.sin(customPoseClock * 0.85) * 0.20;
        applyWorldBoneDelta(neckBone, restNeckQ, h, -0.02, panYaw * 0.45, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, -0.02, panYaw * 0.55, 0);
        root.updateMatrixWorld(true);

        spine2Bone.getWorldPosition(_cuffChest);
        // Right hand aims handheld KMP speed radar gun outward along approaching lane
        ikTarget.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.44)
          .addScaledVector(ikRight, -0.18 + Math.sin(customPoseClock * 0.85) * 0.08);
        ikTarget.y += 0.08;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.04)
          .addScaledVector(ikRight, -0.44);
        ikPole.y -= 0.14;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);

        if (leftArm && leftForeArm && leftHand && horizSpeed <= 0.18) {
          hipsBone.getWorldPosition(_cuffHips);
          ikTarget.copy(_cuffHips)
            .addScaledVector(ikFwd, 0.24)
            .addScaledVector(ikRight, 0.15);
          ikTarget.y += 0.10;
          ikPole.copy(_cuffChest)
            .addScaledVector(ikFwd, -0.10)
            .addScaledVector(ikRight, 0.38);
          ikPole.y -= 0.18;
          solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole, true);
        }
        applyClenchedFingersOnly();
      }
      return;
    }

    if (customPose === 'tablet_verify') {
      hcGroup.visible = false;
      if (spineBone && spine2Bone && hipsBone && rightArm && rightForeArm && rightHand && leftArm && leftForeArm && leftHand) {
        applyWorldBoneDelta(spineBone, restSpineQ, h, 0.08, -0.04, 0);
        applyWorldBoneDelta(neckBone, restNeckQ, h, 0.14, 0, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, 0.22, Math.sin(customPoseClock * 1.5) * 0.07, 0);
        root.updateMatrixWorld(true);

        spine2Bone.getWorldPosition(_cuffChest);
        hipsBone.getWorldPosition(_cuffHips);

        // Left arm supports glowing ANPR tablet in front of torso
        ikTarget.copy(_cuffHips)
          .addScaledVector(ikFwd, 0.29)
          .addScaledVector(ikRight, 0.10);
        ikTarget.y += 0.18;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, -0.06)
          .addScaledVector(ikRight, 0.38);
        ikPole.y -= 0.16;
        solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole, true);

        // Right index/hand taps tablet screen verifying plate & registration match
        const tapBob = Math.sin(customPoseClock * 4.2) * 0.018;
        ikTarget.copy(_cuffHips)
          .addScaledVector(ikFwd, 0.32 + tapBob)
          .addScaledVector(ikRight, -0.04 + Math.cos(customPoseClock * 2.1) * 0.03);
        ikTarget.y += 0.20;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.02)
          .addScaledVector(ikRight, -0.38);
        ikPole.y -= 0.14;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);
        applyClenchedFingersOnly();
      }
      return;
    }

    if (customPose === 'radio_watch') {
      hcGroup.visible = false;
      if (spine2Bone && hipsBone && rightArm && rightForeArm && rightHand) {
        const scanYaw = Math.sin(customPoseClock * 0.95) * 0.18;
        applyWorldBoneDelta(neckBone, restNeckQ, h, -0.02, scanYaw * 0.45, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, -0.02, scanYaw * 0.55, 0);
        root.updateMatrixWorld(true);

        spine2Bone.getWorldPosition(_cuffChest);
        // Right hand lifts KMP walkie-talkie close to right collarbone/chin while watching oncoming traffic
        const talkBob = Math.sin(customPoseClock * 2.2) * 0.015;
        ikTarget.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.23)
          .addScaledVector(ikRight, -0.11);
        ikTarget.y += 0.14 + talkBob;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, -0.02)
          .addScaledVector(ikRight, -0.42);
        ikPole.y -= 0.16;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);

        if (leftArm && leftForeArm && leftHand && horizSpeed <= 0.18) {
          hipsBone.getWorldPosition(_cuffHips);
          ikTarget.copy(_cuffHips)
            .addScaledVector(ikFwd, -0.10)
            .addScaledVector(ikRight, 0.12);
          ikTarget.y -= 0.02;
          ikPole.copy(_cuffChest)
            .addScaledVector(ikFwd, -0.22)
            .addScaledVector(ikRight, 0.34);
          ikPole.y -= 0.20;
          solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole);
        }
        applyClenchedFingersOnly();
      }
      return;
    }

    if (customPose === 'plate_inspect') {
      hcGroup.visible = false;
      if (spineBone && spine2Bone && hipsBone && rightArm && rightForeArm && rightHand && leftArm && leftForeArm && leftHand) {
        applyWorldBoneDelta(spineBone, restSpineQ, h, 0.10, 0.05, 0);
        applyWorldBoneDelta(neckBone, restNeckQ, h, 0.10, 0, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, 0.16, Math.sin(customPoseClock * 1.4) * 0.08, 0);
        root.updateMatrixWorld(true);

        spine2Bone.getWorldPosition(_cuffChest);
        hipsBone.getWorldPosition(_cuffHips);

        // Left hand cradles inspection clipboard in front of abdomen/chest
        ikTarget.copy(_cuffHips)
          .addScaledVector(ikFwd, 0.28)
          .addScaledVector(ikRight, 0.13);
        ikTarget.y += 0.16;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, -0.05)
          .addScaledVector(ikRight, 0.38);
        ikPole.y -= 0.18;
        solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole, true);

        // Right hand keys walkie-talkie / verifies number plate with patrol HQ
        ikTarget.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.24)
          .addScaledVector(ikRight, -0.13);
        ikTarget.y += 0.11 + Math.sin(customPoseClock * 2.5) * 0.015;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, -0.02)
          .addScaledVector(ikRight, -0.40);
        ikPole.y -= 0.16;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);
        applyClenchedFingersOnly();
      }
      return;
    }

    if (customPose === 'perimeter_guard') {
      hcGroup.visible = false;
      if (spine2Bone && hipsBone && rightArm && rightForeArm && rightHand && leftArm && leftForeArm && leftHand) {
        applyWorldBoneDelta(spineBone, restSpineQ, h, 0.05, -0.08, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, 0.04, 0, 0);
        root.updateMatrixWorld(true);

        spine2Bone.getWorldPosition(_cuffChest);
        hipsBone.getWorldPosition(_cuffHips);

        // Right hand transmits status on radio at shoulder
        ikTarget.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.20)
          .addScaledVector(ikRight, -0.12);
        ikTarget.y += 0.15;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, -0.04)
          .addScaledVector(ikRight, -0.40);
        ikPole.y -= 0.14;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);

        // Left hand poised forward-out at duty belt / caution gesture
        ikTarget.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.28)
          .addScaledVector(ikRight, 0.22);
        ikTarget.y -= 0.12;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, -0.08)
          .addScaledVector(ikRight, 0.42);
        ikPole.y -= 0.18;
        solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole, true);
        applyClenchedFingersOnly();
      }
      return;
    }

    if (customPose === 'stop_signal') {
      hcGroup.visible = false;
      if (spine2Bone && hipsBone && rightArm && rightForeArm && rightHand) {
        spine2Bone.getWorldPosition(_cuffChest);
        // Raise one hand up high and motion toward the side of the road ("ek haat uchu kore side a ashar signal")
        const sideWave = Math.sin(customPoseClock * 4.4) * 0.14;
        ikTarget.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.24)
          .addScaledVector(ikRight, -0.24 + sideWave);
        ikTarget.y += 0.44 + Math.cos(customPoseClock * 4.4) * 0.04;
        ikPole.copy(_cuffChest)
          .addScaledVector(ikFwd, 0.10)
          .addScaledVector(ikRight, -0.44);
        ikPole.y += 0.12;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);
        if (leftArm && leftForeArm && leftHand && horizSpeed <= 0.15) {
          hipsBone.getWorldPosition(_cuffHips);
          ikTarget.copy(_cuffHips)
            .addScaledVector(ikFwd, 0.06)
            .addScaledVector(ikRight, 0.25);
          ikTarget.y -= 0.02;
          ikPole.copy(_cuffChest)
            .addScaledVector(ikFwd, -0.10)
            .addScaledVector(ikRight, 0.36);
          ikPole.y -= 0.18;
          solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole);
        }
        applyWorldBoneDelta(neckBone, restNeckQ, h, -0.04, 0, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, -0.05, 0, 0);
      }
      return;
    }

    if (customPose === 'handcuffing') {
      if (hipsBone && spineBone && spine2Bone && leftArm && leftForeArm && leftHand && rightArm && rightForeArm && rightHand) {
        const t = Math.max(0, customPoseProgress || 0);
        const cuffingPhase = t < 1.85;
        // Apply torso & head lean FIRST before reading world positions & solving IK so hands stay locked onto target!
        const spineLean = cuffingPhase ? 0.12 : 0.05;
        const headLookDown = cuffingPhase ? 0.28 : 0.10;
        applyWorldBoneDelta(spineBone, restSpineQ, h, spineLean, 0, 0);
        applyWorldBoneDelta(neckBone, restNeckQ, h, headLookDown * 0.45, 0, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, headLookDown, 0, 0);
        root.updateMatrixWorld(true);

        hipsBone.getWorldPosition(_cuffHips);
        spine2Bone.getWorldPosition(_cuffChest);
        if (customTargetWorld) {
          _cuffMid.copy(customTargetWorld);
        } else {
          _cuffMid.copy(_cuffHips).addScaledVector(ikFwd, 0.26);
          _cuffMid.y -= 0.02;
        }

        // Duty belt holster on right hip
        _cuffBeltPos.copy(_cuffHips)
          .addScaledVector(ikRight, -0.21)
          .addScaledVector(ikFwd, 0.03);
        _cuffBeltPos.y -= 0.03;

        // Left hand: grips suspect's left wrist during cuffing, then holds suspect's left upper arm/shoulder firmly
        if (t < 1.85) {
          ikTarget.copy(_cuffMid).addScaledVector(ikRight, 0.075);
          ikTarget.y += 0.02;
        } else {
          const holdBlend = THREE.MathUtils.clamp((t - 1.85) / 0.35, 0, 1);
          ikTarget.copy(_cuffMid).addScaledVector(ikRight, THREE.MathUtils.lerp(0.075, 0.16, holdBlend));
          ikTarget.y += THREE.MathUtils.lerp(0.02, 0.34, holdBlend);
          ikTarget.addScaledVector(ikFwd, THREE.MathUtils.lerp(0, 0.04, holdBlend));
        }
        ikPole.copy(_cuffChest).addScaledVector(ikFwd, 0.04).addScaledVector(ikRight, 0.34);
        ikPole.y -= 0.16;
        solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole, true);

        // Right hand: unholsters handcuffs from belt (0..0.38s) -> brings to suspect's wrists (0.38..0.85s) -> ratchets lock (0.85..1.85s) -> holds chain
        if (t < 0.38) {
          const u = THREE.MathUtils.clamp(t / 0.38, 0, 1);
          rightHand.getWorldPosition(_cuffRestR);
          ikTarget.lerpVectors(_cuffRestR, _cuffBeltPos, u * (2 - u));
        } else if (t < 0.85) {
          const u = THREE.MathUtils.clamp((t - 0.38) / 0.47, 0, 1);
          const smoothU = u * u * (3 - 2 * u);
          ikTarget.copy(_cuffMid).addScaledVector(ikRight, -0.055);
          ikTarget.lerpVectors(_cuffBeltPos, ikTarget, smoothU);
        } else if (t < 1.85) {
          const ratchet = Math.sin((t - 0.85) * 16.0) * 0.022;
          ikTarget.copy(_cuffMid).addScaledVector(ikRight, -0.045 + ratchet);
          ikTarget.y += Math.cos((t - 0.85) * 16.0) * 0.015;
        } else {
          ikTarget.copy(_cuffMid).addScaledVector(ikRight, -0.02);
          ikTarget.y += 0.01;
        }
        ikPole.copy(_cuffChest).addScaledVector(ikFwd, 0.02).addScaledVector(ikRight, -0.35);
        ikPole.y -= 0.16;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);
        applyClenchedFingersOnly();

        // Show handcuffs in officer's right hand while bringing from belt before snapping onto player's wrists at 0.85s
        if (t >= 0.32 && t < 0.85) {
          root.updateMatrixWorld(true);
          rightHand.getWorldPosition(_cuffWristR);
          root.worldToLocal(_cuffWristR);
          cuffLeftRing.position.copy(_cuffWristR);
          cuffRightRing.position.copy(_cuffWristR).addScaledVector(_cuffZAxis, 0.05);
          for (let i = 0; i < cuffChainMeshes.length; i++) {
            cuffChainMeshes[i].position.lerpVectors(cuffLeftRing.position, cuffRightRing.position, (i + 1) / (cuffChainMeshes.length + 1));
          }
          hcGroup.visible = true;
        } else {
          hcGroup.visible = false;
        }
      } else {
        hcGroup.visible = false;
      }
      return;
    }

    if (customPose === 'handcuffed') {
      if (hipsBone && spineBone && spine2Bone && leftArm && leftForeArm && leftHand && rightArm && rightForeArm && rightHand) {
        const t = Math.max(0, customPoseProgress || 0);
        const sweepBlend = THREE.MathUtils.clamp(t / 0.52, 0, 1);
        const smoothSweep = sweepBlend * sweepBlend * (3 - 2 * sweepBlend);

        // Apply restrained forward torso & bowed head lean FIRST before IK!
        applyWorldBoneDelta(spineBone, restSpineQ, h, 0.14 * smoothSweep, 0, 0);
        applyWorldBoneDelta(neckBone, restNeckQ, h, 0.14 * smoothSweep, 0, 0);
        applyWorldBoneDelta(headBone, restHeadQ, h, 0.22 * smoothSweep, 0, 0);
        root.updateMatrixWorld(true);

        leftHand.getWorldPosition(_cuffRestL);
        rightHand.getWorldPosition(_cuffRestR);
        hipsBone.getWorldPosition(_cuffHips);
        spine2Bone.getWorldPosition(_cuffChest);

        // Lock BOTH hands straight behind the lower back/buttocks ("dui hat soja pachar oikhane")
        const cuffCenter = _cuffMid.copy(_cuffHips)
          .addScaledVector(ikFwd, -0.19);
        cuffCenter.y -= 0.04;

        ikTarget.copy(cuffCenter).addScaledVector(ikRight, 0.054);
        if (smoothSweep < 0.999) {
          // Arc outward around hips so hands never clip through waist while sweeping behind back
          _cuffRestL.addScaledVector(ikRight, Math.sin(smoothSweep * Math.PI) * 0.14);
          ikTarget.lerpVectors(_cuffRestL, ikTarget, smoothSweep);
        }
        ikPole.copy(_cuffChest).addScaledVector(ikFwd, -0.26).addScaledVector(ikRight, 0.28);
        ikPole.y -= 0.08;
        solveTwoBoneIK(leftArm, leftForeArm, leftHand, ikTarget, ikPole, true);

        ikTarget.copy(cuffCenter).addScaledVector(ikRight, -0.054);
        if (smoothSweep < 0.999) {
          _cuffRestR.addScaledVector(ikRight, -Math.sin(smoothSweep * Math.PI) * 0.14);
          ikTarget.lerpVectors(_cuffRestR, ikTarget, smoothSweep);
        }
        ikPole.copy(_cuffChest).addScaledVector(ikFwd, -0.26).addScaledVector(ikRight, -0.28);
        ikPole.y -= 0.08;
        solveTwoBoneIK(rightArm, rightForeArm, rightHand, ikTarget, ikPole, true);

        applyClenchedFingersOnly();

        // Snap chrome 3D handcuffs cleanly onto actual LeftHand & RightHand world positions once officer brings cuffs at t >= 0.85s
        if (t >= 0.85) {
          root.updateMatrixWorld(true);
          leftHand.getWorldPosition(_cuffWristL);
          rightHand.getWorldPosition(_cuffWristR);
          root.worldToLocal(_cuffWristL);
          root.worldToLocal(_cuffWristR);

          cuffLeftRing.position.copy(_cuffWristL);
          cuffRightRing.position.copy(_cuffWristR);

          _cuffSpan.subVectors(_cuffWristR, _cuffWristL);
          const spanLen = Math.max(0.01, _cuffSpan.length());
          _cuffSpan.multiplyScalar(1 / spanLen);
          _cuffRotQ.setFromUnitVectors(_cuffUp, _cuffSpan);
          cuffLeftRing.quaternion.copy(_cuffRotQ);
          cuffRightRing.quaternion.copy(_cuffRotQ);

          for (let i = 0; i < cuffChainMeshes.length; i++) {
            const frac = (i + 1) / (cuffChainMeshes.length + 1);
            const link = cuffChainMeshes[i];
            link.position.lerpVectors(_cuffWristL, _cuffWristR, frac);
            link.quaternion.setFromUnitVectors(_cuffZAxis, _cuffSpan);
            if (i % 2 === 1) link.rotateZ(Math.PI * 0.5);
          }
          hcGroup.visible = true;
        } else {
          hcGroup.visible = false;
        }
      } else {
        hcGroup.visible = false;
      }
      return;
    }

    hcGroup.visible = false;
  }

  function update(delta, {
    position,
    yaw = 0,
    speed = 0,
    maxSpeed = 4.35,
    grounded = true,
    isSprinting = false,
    isFalling = false,
    isFlipping = false,
    isClimbing = false,
    isDiving = false,
    isSwimming = false,
    landRecoveryClip = null,
    moveDirX = 0,
    moveDirZ = 0,
    inStudio = false,
    studioPos = null,
    studioYaw = 0,
    hideMesh = false,
    hideHeadOnly = false,
    rickshawRide = null,
    bikeRide = null,
    carDrive = null,
    ledgeHang = null,
    vehicleAnim = null,
    customClip = null,
    customPose = null,
    customTargetWorld = null,
    customPoseProgress = 0,
  }) {
    const rawDt = Number.isFinite(delta) ? delta : 0.016;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    updateFootFrictionDust(dt);
    const isRidingRickshaw = Boolean(rickshawRide && rickshawRide.active);
    const isRidingBike = Boolean(bikeRide && bikeRide.active);
    const isDrivingCar = Boolean(carDrive && carDrive.active);
    const isLedgeHanging = Boolean(ledgeHang && ledgeHang.active);
    const isVehicleAnim = Boolean(vehicleAnim && vehicleAnim.type);
    const shouldShow = !hideMesh && (inStudio || isRidingRickshaw || isRidingBike || isDrivingCar || isLedgeHanging || isVehicleAnim || state.cameraMode !== 'first');
    root.visible = shouldShow;
    // Grounded soft underfoot contact AO so feet stay locked to asphalt across day, dusk, night & indoor shade
    contactShadowMesh.visible = Boolean(
      shouldShow
      && grounded
      && !isSwimming
      && !inStudio
      && !isRidingRickshaw
      && !isRidingBike
      && !isDrivingCar
      && !isLedgeHanging
      && !isVehicleAnim
      && state.emote !== 'sit'
    );
    if (contactShadowMesh.visible && contactShadowMesh.material) {
      contactShadowMesh.material.opacity = currentQuality === 'low' ? 0.52 : 0.28;
    }

    if (!inStudio && position && Number.isFinite(position.x) && Number.isFinite(position.y) && Number.isFinite(position.z)) {
      root.position.set(position.x, position.y - PLAYER_EYE_HEIGHT, position.z);
    } else if (inStudio) {
      if (studioPos) {
        root.position.set(studioPos.x || 0, studioPos.y || 0, studioPos.z || 0);
      } else {
        root.position.set(0, 0, 0);
      }
      root.rotation.y = Number.isFinite(studioYaw) ? studioYaw : 0;
    }

    // Clean base vertical holder offset (separated from soleLiftOffset to eliminate vertical feedback jitter!)
    const baseHolderY = (!inStudio && isSwimming) ? (baseGroundY - 0.42) : baseGroundY;
    if (!Number.isFinite(soleLiftOffset)) soleLiftOffset = 0;
    if (inStudio || isSwimming || isVehicleAnim || isRidingRickshaw || isRidingBike || isDrivingCar || isLedgeHanging || !grounded) {
      soleLiftOffset = THREE.MathUtils.lerp(soleLiftOffset, 0, Math.min(1, dt * 14.0));
    }
    modelHolder.position.y = baseHolderY;

    if (state.attackTimer > 0) {
      state.attackTimer = Math.max(0, state.attackTimer - dt);
    }
    if (state.emote && !inStudio) {
      state.emoteClock += dt;
      state.emoteTimer -= dt;
      if (state.emoteTimer <= 0) {
        state.emote = null;
      }
    }

    const dirLen = Math.hypot(moveDirX, moveDirZ);
    const horizSpeed = dirLen > 0.05 ? speed : 0;
    if (!inStudio) {
      if (isClimbing || isDiving || isSwimming || !grounded) {
        if (state.emote && state.emote !== 'sit') state.emote = null;
      } else if (state.emote && state.emote !== 'sit' && (horizSpeed > 0.45 && (state.emote !== 'pocket' || isSprinting))) {
        state.emote = null;
      }

      if (isVehicleAnim) {
        state.facingYaw = vehicleAnim.facingYaw ?? vehicleAnim.heading ?? state.facingYaw;
        modelHolder.rotation.z = 0;
        modelHolder.rotation.x = 0;
      } else if (isRidingRickshaw) {
        state.facingYaw = rickshawRide.heading;
        modelHolder.rotation.z = 0;
        modelHolder.rotation.x = 0;
      } else if (isRidingBike) {
        state.facingYaw = bikeRide.heading;
        modelHolder.rotation.z = 0;
        modelHolder.rotation.x = 0;
      } else if (isDrivingCar) {
        state.facingYaw = carDrive.heading;
        modelHolder.rotation.z = 0;
        modelHolder.rotation.x = 0;
      } else if (isLedgeHanging) {
        state.facingYaw = ledgeHang.yaw;
        modelHolder.rotation.z = 0;
        modelHolder.rotation.x = 0;
      } else if (isClimbing || isDiving) {
        // Keep facing toward climb/dive direction
      } else if (horizSpeed > 0.15) {
        state.walkCycle += dt * (isSprinting ? 10.5 : 7.2);
        const moveYaw = Math.atan2(moveDirX, moveDirZ);
        const yawDiff = wrapAngleDelta(moveYaw - state.facingYaw);
        state.facingYaw += yawDiff * Math.min(1, dt * 12.0);
        // Subtle, rock-steady sprint banking without jarring forward pitch wobble
        const speedFrac = THREE.MathUtils.clamp((horizSpeed - 1.5) / 6.0, 0, 1);
        const targetBank = THREE.MathUtils.clamp(-yawDiff * 0.18 * speedFrac, -0.10, 0.10);
        const targetFwdLean = (isSprinting ? 0.032 : 0.0) * speedFrac;
        modelHolder.rotation.z = THREE.MathUtils.lerp(modelHolder.rotation.z, targetBank, Math.min(1, dt * 8.0));
        modelHolder.rotation.x = THREE.MathUtils.lerp(modelHolder.rotation.x, targetFwdLean, Math.min(1, dt * 8.0));
      } else if (state.emote && state.emote !== 'sit' && state.cameraMode === 'back') {
        modelHolder.rotation.z = THREE.MathUtils.lerp(modelHolder.rotation.z, 0, Math.min(1, dt * 10.0));
        modelHolder.rotation.x = THREE.MathUtils.lerp(modelHolder.rotation.x, 0, Math.min(1, dt * 10.0));
      } else if (state.emote !== 'sit' && state.cameraMode === 'first') {
        const defaultFacing = yaw + Math.PI;
        state.facingYaw += wrapAngleDelta(defaultFacing - state.facingYaw) * Math.min(1, dt * 9.0);
        modelHolder.rotation.z = THREE.MathUtils.lerp(modelHolder.rotation.z, 0, Math.min(1, dt * 10.0));
        modelHolder.rotation.x = THREE.MathUtils.lerp(modelHolder.rotation.x, 0, Math.min(1, dt * 10.0));
      } else {
        modelHolder.rotation.z = THREE.MathUtils.lerp(modelHolder.rotation.z, 0, Math.min(1, dt * 10.0));
        modelHolder.rotation.x = THREE.MathUtils.lerp(modelHolder.rotation.x, 0, Math.min(1, dt * 10.0));
      }
      root.rotation.y = state.facingYaw;
    }

    if (!state.loaded || !mixer) return;

    let targetClip = 'Idle';
    let targetScale = 1.0;
    let loopOnce = false;
    let fadeTime = 0.16;

    if (inStudio) {
      const a = state.studioAnim || 'idle';
      if (state.attackTimer > 0) {
        const idx = (state.attackType + 3) % 4;
        targetClip = idx === 3 ? 'Kick2' : idx === 2 ? 'Kick' : idx === 1 ? 'PunchR' : 'PunchL';
        loopOnce = true;
      } else if (a === 'walk') {
        targetClip = 'Walk';
      } else if (a === 'run') {
        targetClip = 'Run';
      } else if (a === 'jump') {
        targetClip = 'Jump';
      } else if (a === 'fight') {
        targetClip = 'Combo';
      } else {
        targetClip = EMOTE_CLIP_MAP[a] || 'Idle';
      }
      // In Studio, always loop previews so the user can inspect Climb/Fall/JumpDown/Dive/Flip continuously!
      loopOnce = state.attackTimer > 0;
    } else if (isClimbing) {
      targetClip = 'Climb';
      targetScale = 1.25;
      fadeTime = 0.10;
      idleStillClock = 0;
    } else if (isDiving) {
      targetClip = 'Dive';
      targetScale = 1.15;
      loopOnce = true;
      fadeTime = 0.08;
      idleStillClock = 0;
    } else if (isSwimming) {
      targetClip = 'Swim';
      targetScale = horizSpeed > 0.25 ? 1.15 : 0.65;
      fadeTime = 0.20;
      idleStillClock = 0;
    } else if (!grounded) {
      idleStillClock = 0;
      if (isFlipping && actions.Flip) {
        targetClip = 'Flip';
        targetScale = 1.35;
        loopOnce = true;
        fadeTime = 0.08;
      } else if (isFalling && actions.Fall) {
        targetClip = 'Fall';
        targetScale = 1.05;
        fadeTime = 0.14;
      } else {
        targetClip = 'Jump';
        targetScale = 1.1;
        fadeTime = 0.10;
      }
    } else if (landRecoveryClip && actions[landRecoveryClip]) {
      targetClip = landRecoveryClip;
      targetScale = 1.12;
      loopOnce = true;
      fadeTime = 0.08;
      idleStillClock = 0;
    } else if (state.attackTimer > 0) {
      const idx = (state.attackType + 3) % 4;
      targetClip = idx === 3 ? 'Kick2' : idx === 2 ? 'Kick' : idx === 1 ? 'PunchR' : 'PunchL';
      loopOnce = true;
      fadeTime = 0.08;
      idleStillClock = 0;
    } else if (state.emote === 'sit') {
      targetClip = 'Sit';
      idleStillClock = 0;
    } else if (customClip) {
      idleStillClock = 0;
      targetClip = typeof customClip === 'string' ? customClip : (customClip.name || 'Idle');
      loopOnce = typeof customClip === 'object' ? Boolean(customClip.loopOnce) : false;
      targetScale = (typeof customClip === 'object' && customClip.timeScale) ? customClip.timeScale : 1.0;
      fadeTime = 0.16;
    } else if (horizSpeed > 0.18) {
      idleStillClock = 0;
      const sprint = isSprinting || horizSpeed > maxSpeed * 1.06;
      targetClip = sprint ? 'Run' : 'Walk';
      const refSpeed = sprint ? Math.max(maxSpeed * 1.45, 6.4) : Math.max(maxSpeed * 0.92, 3.8);
      targetScale = Math.min(1.42, Math.max(0.70, horizSpeed / refSpeed));
    } else if (state.emote && EMOTE_CLIP_MAP[state.emote]) {
      idleStillClock = 0;
      targetClip = EMOTE_CLIP_MAP[state.emote];
      loopOnce = ONCE_CLIPS.has(targetClip) && state.emote !== 'combo';
    } else {
      // Gently look around naturally after standing idle > 5.5s
      idleStillClock += dt;
      const cycle = idleStillClock % 14.0;
      targetClip = (cycle > 5.5 && cycle < 11.5 && actions.IdleLook) ? 'IdleLook' : 'Idle';
      fadeTime = 0.35;
    }

    const needsCleanIdleReset = isRidingRickshaw
      || isRidingBike
      || isDrivingCar
      || isLedgeHanging
      || (isVehicleAnim && (vehicleAnim.type === 'rickshaw_mount_driver' || vehicleAnim.type === 'rickshaw_dismount_driver' || vehicleAnim.type === 'bike_mount' || vehicleAnim.type === 'bike_dismount'));

    if (isVehicleAnim) {
      if (vehicleAnim.clip) {
        targetClip = vehicleAnim.clip;
        targetScale = vehicleAnim.timeScale ?? 1.0;
        loopOnce = Boolean(vehicleAnim.loopOnce);
        fadeTime = 0.0;
      }
    } else if (isRidingRickshaw) {
      if (rickshawRide.seat === 'passenger') {
        targetClip = 'Sit';
        targetScale = 0.45;
        loopOnce = false;
        fadeTime = 0.0;
      } else {
        targetClip = 'Idle';
        targetScale = 1.0;
        loopOnce = false;
        fadeTime = 0.0;
      }
    } else if (isDrivingCar) {
      targetClip = 'Idle';
      targetScale = 1.0;
      loopOnce = false;
      fadeTime = 0.0;
    }

    if (needsCleanIdleReset) {
      mixer.stopAllAction();
      activeAction = null;
      activeClipName = null;
    } else {
      playClip(targetClip, {
        fade: fadeTime,
        loopOnce,
        timeScale: targetScale,
      });
      if (activeAction) {
        activeAction.timeScale = targetScale;
      }
      mixer.update(dt);
      // Lock root horizontal drift in armature upright space (ignoring dynamic sprint lean/bank tilt) so sprinting/turning NEVER sinks the character into the ground!
      if (hipsBone && hipsBone.parent && !isVehicleAnim && !isRidingRickshaw && !isRidingBike && !isDrivingCar) {
        _hipsDelta.copy(hipsBone.position).sub(restHipsPos);
        const vert = _hipsDelta.dot(restHipsUpLocal);
        hipsBone.position.copy(restHipsPos).addScaledVector(restHipsUpLocal, vert);
      }
      // Real-time heel + toe anti-sinking floor guard: keeps BOTH soles & toe tips cleanly ON TOP of road asphalt during Idle, Walk, Run & Emotes (zero jitter, zero sinking!)
      if (grounded && !isSwimming && !inStudio && !isVehicleAnim && !isRidingRickshaw && !isRidingBike && !isDrivingCar && !isLedgeHanging && state.emote !== 'sit' && leftFoot && rightFoot) {
        root.updateMatrixWorld(true);
        leftFoot.getWorldPosition(_footCheckL);
        rightFoot.getWorldPosition(_footCheckR);
        let minSoleY = Math.min(_footCheckL.y, _footCheckR.y) - calibratedFootToSole;
        if (leftToe && rightToe) {
          leftToe.getWorldPosition(_toeCheckL);
          rightToe.getWorldPosition(_toeCheckR);
          const minToeSoleY = Math.min(_toeCheckL.y, _toeCheckR.y) - calibratedToeToSole;
          if (Number.isFinite(minToeSoleY) && minToeSoleY < minSoleY) {
            minSoleY = minToeSoleY;
          }
        }
        const roadFloorY = root.position.y + 0.0025;
        if (Number.isFinite(minSoleY) && minSoleY < roadFloorY) {
          const neededLift = THREE.MathUtils.clamp(roadFloorY - minSoleY, 0, 0.022);
          // Smooth damped upward & downward vertical tracking (eliminates step-to-step torso/back vertical bounce while keeping soles flush on asphalt!)
          const liftRate = neededLift >= soleLiftOffset ? 11.0 : 8.5;
          soleLiftOffset = THREE.MathUtils.lerp(soleLiftOffset, neededLift, Math.min(1, dt * liftRate));
        } else {
          soleLiftOffset = THREE.MathUtils.lerp(soleLiftOffset, 0, Math.min(1, dt * 8.5));
          if (soleLiftOffset < 0.0005) soleLiftOffset = 0;
        }
        modelHolder.position.y = baseHolderY + soleLiftOffset;

        // Subtle grounded foot-friction dust on fast sprint steps & jump landings
        footDustCooldown = Math.max(0, footDustCooldown - dt);
        if (!prevGroundedState && grounded) {
          spawnFootFrictionDust(_footCheckL.x, root.position.y, _footCheckL.z, -moveDirX * 0.3, -moveDirZ * 0.3, 0.28);
          spawnFootFrictionDust(_footCheckR.x, root.position.y, _footCheckR.z, -moveDirX * 0.3, -moveDirZ * 0.3, 0.28);
        } else if (isSprinting && horizSpeed > 4.6 && footDustCooldown <= 0) {
          const lowerFoot = _footCheckL.y <= _footCheckR.y ? _footCheckL : _footCheckR;
          if (lowerFoot.y - calibratedFootToSole <= roadFloorY + 0.035) {
            spawnFootFrictionDust(lowerFoot.x, root.position.y, lowerFoot.z, -moveDirX * 0.45, -moveDirZ * 0.45, 0.21);
            footDustCooldown = 0.20;
          }
        }
      } else {
        modelHolder.position.y = baseHolderY + soleLiftOffset;
      }
      prevGroundedState = Boolean(grounded);
    }

    if (isVehicleAnim) {
      idleFootDownBlend = 0;
      reverseWalkBlend = 0;
      applyVehicleAnimPose(vehicleAnim);
      lockHeadAndNeckStraight();
    } else if (isRidingRickshaw) {
      applyRickshawRidingPose(rickshawRide, dt);
    } else if (isRidingBike) {
      applyBikeRidingPose(bikeRide, dt);
    } else if (isDrivingCar) {
      idleFootDownBlend = 0;
      reverseWalkBlend = 0;
      applyCarDrivingPose(carDrive);
    } else if (isLedgeHanging) {
      idleFootDownBlend = 0;
      reverseWalkBlend = 0;
      applyLedgeHangPose(ledgeHang);
    } else {
      idleFootDownBlend = 0;
      reverseWalkBlend = 0;
    }

    // Fast GTA V-style pocket draw/stow + single-hand Burgundy iPhone 18 Pro Max hold + right-thumb scrolling + direct gaze!
    const canHoldPhone = !inStudio && !isRidingRickshaw && !isRidingBike && !isDrivingCar && !isVehicleAnim && !isLedgeHanging;
    const wantPhoneOut = phoneActive && canHoldPhone;
    const prevDraw = phoneDrawBlend;
    if (wantPhoneOut) {
      // Snappy ~0.30s GTA V pocket draw (fast, smooth, never jerky!)
      phoneDrawBlend = Math.min(1, phoneDrawBlend + dt * 3.35);
    } else if (canHoldPhone && phoneDrawBlend > 0) {
      // Crisp ~0.24s pocket stow when closing [P]
      phoneDrawBlend = Math.max(0, phoneDrawBlend - dt * 4.2);
    } else {
      phoneDrawBlend = 0;
    }
    if (phoneTapTimer > 0) phoneTapTimer = Math.max(0, phoneTapTimer - dt);
    if (wantPhoneOut) phoneScrollClock += dt;

    const phoneAnimActive = phoneDrawBlend > 0.005 && canHoldPhone;
    if (handheldPhoneMesh) {
      // Appears right as the right hand pulls out of the pocket (blend >= 0.28) and hides cleanly as it enters pocket!
      const showMesh = phoneAnimActive && phoneDrawBlend >= 0.28;
      if (handheldPhoneMesh.visible !== showMesh) handheldPhoneMesh.visible = showMesh;
      if (showMesh) {
        const popT = THREE.MathUtils.clamp((phoneDrawBlend - 0.28) / 0.26, 0, 1);
        const sc = THREE.MathUtils.lerp(0.84, 1.0, popT * (2 - popT));
        handheldPhoneMesh.scale.setScalar(sc);
      }
    }

    if (phoneAnimActive && spine2Bone && hipsBone && rightArm && rightForeArm && rightHand) {
      if (rightArmRoll) rightArmRoll.quaternion.copy(restRightArmRollQ);
      if (rightForeArmRoll) rightForeArmRoll.quaternion.copy(restRightForeArmRollQ);
      root.updateMatrixWorld(true);
      const h = state.facingYaw || 0;
      ikFwd.set(Math.sin(h), 0, Math.cos(h));
      ikRight.set(Math.cos(h), 0, -Math.sin(h)); // +ikRight = character's LEFT, -ikRight = character's RIGHT!

      // Capture the animated natural wrist position before IK so draw-in & stow-out blend seamlessly (zero snap/glitch!)
      rightHand.getWorldPosition(phoneRestWristPos);

      // Right trouser/panjabi pocket position
      hipsBone.getWorldPosition(phonePocketPos);
      phonePocketPos.addScaledVector(ikRight, -0.19).addScaledVector(ikFwd, 0.06);
      phonePocketPos.y -= 0.07;

      // Comfortable upright chest-level smartphone hold along a straight elbow->forearm->wrist line (zero bent wrist!)
      spine2Bone.getWorldPosition(phoneHoldTarget);
      if (isAAAHero) {
        phoneHoldTarget.addScaledVector(ikFwd, 0.36).addScaledVector(ikRight, -0.14);
        phoneHoldTarget.y -= 0.02;
      } else {
        phoneHoldTarget.addScaledVector(ikFwd, 0.34).addScaledVector(ikRight, -0.07);
        phoneHoldTarget.y += 0.03;
      }

      // Two-stage GTA V trajectory:
      // Stage 1 (0.00 -> 0.30): right hand dips briskly to right pocket
      // Stage 2 (0.30 -> 1.00): right hand sweeps out & up in a clean natural arc to reading height (zero torso clipping!)
      if (phoneDrawBlend < 0.30) {
        const u = phoneDrawBlend / 0.30;
        const e = u * u * (3 - 2 * u);
        phoneCurrTarget.lerpVectors(phoneRestWristPos, phonePocketPos, e);
      } else {
        const u = (phoneDrawBlend - 0.30) / 0.70;
        const easeOut = 1 - Math.pow(1 - u, 3);
        phoneCurrTarget.lerpVectors(phonePocketPos, phoneHoldTarget, easeOut);
        // Subtle outward sweep around hip/chest as phone clears pocket
        const arcOut = Math.sin(u * Math.PI);
        phoneCurrTarget.addScaledVector(ikRight, -0.055 * arcOut);
        phoneCurrTarget.addScaledVector(ikFwd, 0.045 * arcOut);
      }

      // Relaxed natural elbow beside right torso so forearm slopes smoothly up (~43 deg) into wrist (zero crooked wrist!)
      if (isAAAHero) {
        ikPole.copy(spine2Bone.getWorldPosition(ikPole)).addScaledVector(ikRight, -0.25).addScaledVector(ikFwd, 0.04);
        ikPole.y -= 0.36;
      } else {
        ikPole.copy(phoneCurrTarget).addScaledVector(ikRight, -0.26).addScaledVector(ikFwd, -0.16);
        ikPole.y -= 0.36;
      }
      solveTwoBoneIK(rightArm, rightForeArm, rightHand, phoneCurrTarget, ikPole);

      // Orient RightHand in TRUE WORLD SPACE using exact calibrated rightHandLocalBasisInv
      // so palm faces cleanly UP & BACK toward the character's eyes (zero wrist twist or clipping!)
      const holdWeight = THREE.MathUtils.clamp((phoneDrawBlend - 0.25) / 0.55, 0, 1);
      if (holdWeight > 0.01 && rightHand.parent) {
        const smoothW = holdWeight * holdWeight * (3 - 2 * holdWeight);
        rightHand.parent.updateWorldMatrix(true, false);
        rightHand.updateMatrixWorld(false);
        rightHand.parent.getWorldQuaternion(_hgParentQ);

        if (isAAAHero) {
          // Lock +wY (wrist -> fingertips) almost colinear with the forearm so there is ZERO crooked wrist kink,
          // and angle OLED screen (-wZ) up-back-inward cleanly toward Shourjo's eyes!
          _hgY.copy(ikUp).multiplyScalar(0.68).addScaledVector(ikFwd, 0.72).addScaledVector(ikRight, 0.12).normalize();
          _hgZ.copy(ikFwd).multiplyScalar(0.66).addScaledVector(ikRight, -0.48).addScaledVector(ikUp, -0.58);
          _hgZ.addScaledVector(_hgY, -_hgZ.dot(_hgY)).normalize();
          _hgX.crossVectors(_hgY, _hgZ).normalize();
        } else {
          // Pinky side (+wX) -> character's left (+ikRight) turned naturally inward toward chest center
          _hgX.copy(ikRight).multiplyScalar(0.90).addScaledVector(ikFwd, 0.42).normalize();
          // Back of hand (+wZ) -> mostly forward (+0.88) & slightly down (-0.46) so phone stands UPRIGHT (~63 deg)
          // with glowing screen (-wZ) facing cleanly back & slightly up into the character's eyes!
          _hgZ.copy(ikFwd).multiplyScalar(0.88);
          _hgZ.y -= 0.46;
          _hgZ.addScaledVector(_hgX, -_hgZ.dot(_hgX)).normalize();
          // Wrist -> fingertips (+wY) = wZ × wX -> diagonal-upward toward eyes!
          _hgY.crossVectors(_hgZ, _hgX).normalize();
          _hgZ.crossVectors(_hgX, _hgY).normalize();
        }

        if (isAAAHero && hasRightForeArmBack) {
          alignForearmTwistToHand(rightForeArm, rightHand, _hgZ, rightForeArmBackLocal, 0.86 * smoothW, rightForeArmRoll);
          rightHand.parent.updateWorldMatrix(true, false);
          rightHand.parent.getWorldQuaternion(_hgParentQ);
        }

        _hgMat.makeBasis(_hgX, _hgY, _hgZ);
        if (hasRightHandBasis) {
          _hgMat.multiply(rightHandLocalBasisInv);
        }
        _hgWorldQ.setFromRotationMatrix(_hgMat);
        qTempA.copy(_hgParentQ).invert().multiply(_hgWorldQ);
        rightHand.quaternion.slerp(qTempA, smoothW);

        // Gently cradle the rear & left edge of the Burgundy iPhone with right 4 fingers (zero screen clipping!)
        for (let i = 0; i < phoneGripFingersR.length; i++) {
          const f = phoneGripFingersR[i];
          if (f.curlAxis) {
            qTempB.setFromAxisAngle(f.curlAxis, f.angle * smoothW);
          } else {
            eulerTemp.set(f.angle * smoothW, 0, 0);
            qTempB.setFromEuler(eulerTemp);
          }
          qTempA.copy(f.restQ).multiply(qTempB);
          f.bone.quaternion.slerp(qTempA, smoothW);
        }

        // Live Right-Thumb scrolling & tapping directly on the glowing iPhone screen!
        // Idle: smooth natural thumb micro-scroll across screen; Button press (triggerPhoneTap): crisp thumb tap + swipe!
        const idleScroll = Math.sin(phoneScrollClock * 2.6) * 0.14 + Math.sin(phoneScrollClock * 5.8) * 0.05;
        const tapPulse = phoneTapTimer > 0 ? Math.sin((phoneTapTimer / 0.30) * Math.PI) : 0;
        const thumbSweepZ = (0.34 + idleScroll * 0.55 + tapPulse * 0.24) * smoothW;
        const thumbPressX = (0.32 + Math.max(0, Math.sin(phoneScrollClock * 2.6 - 0.5)) * 0.16 + tapPulse * 0.42) * smoothW;
        const thumbTipX = (0.36 + tapPulse * 0.48) * smoothW;
        if (rightThumb1) {
          eulerTemp.set(thumbPressX * 0.35, 0, thumbSweepZ);
          qTempB.setFromEuler(eulerTemp);
          rightThumb1.quaternion.copy(restRightThumb1Q).multiply(qTempB);
        }
        if (rightThumb2) {
          eulerTemp.set(thumbPressX, 0, 0);
          qTempB.setFromEuler(eulerTemp);
          rightThumb2.quaternion.copy(restRightThumb2Q).multiply(qTempB);
        }
        if (rightThumb3) {
          eulerTemp.set(thumbTipX, 0, 0);
          qTempB.setFromEuler(eulerTemp);
          rightThumb3.quaternion.copy(restRightThumb3Q).multiply(qTempB);
        }
      }

      // Subtle natural downward glance (~10 deg total nod on Shourjo so jawline & facial likeness stay 100% sharp!)
      const gazeW = THREE.MathUtils.clamp((phoneDrawBlend - 0.15) / 0.65, 0, 1);
      const gazeSmooth = gazeW * gazeW * (3 - 2 * gazeW);
      if (gazeSmooth > 0.01) {
        if (isAAAHero) {
          applyWorldBoneDelta(neckBone, restNeckQ, h, 0.06 * gazeSmooth, -0.05 * gazeSmooth, 0);
          applyWorldBoneDelta(headBone, restHeadQ, h, 0.11 * gazeSmooth, -0.07 * gazeSmooth, 0);
        } else {
          applyWorldBoneDelta(neckBone, restNeckQ, h, 0.25 * gazeSmooth, -0.08 * gazeSmooth, 0);
          applyWorldBoneDelta(headBone, restHeadQ, h, 0.34 * gazeSmooth, -0.10 * gazeSmooth, 0);
        }
      }
    } else if (prevDraw > 0 && !phoneAnimActive) {
      // Cleanly restore right thumb & finger bones on the frame stowing completes
      for (let i = 0; i < phoneGripFingersR.length; i++) {
        phoneGripFingersR[i].bone.quaternion.copy(phoneGripFingersR[i].restQ);
      }
      if (rightThumb1) rightThumb1.quaternion.copy(restRightThumb1Q);
      if (rightThumb2) rightThumb2.quaternion.copy(restRightThumb2Q);
      if (rightThumb3) rightThumb3.quaternion.copy(restRightThumb3Q);
    }

    if (phonePalmFrame && root.visible && isDrivingCar) {
      // keep existing vehicle branch untouched
    }

    updateCustomPoliceAndCuffPose(dt, customPose, customTargetWorld, horizSpeed, customPoseProgress);

    if (root.visible) {
      if (!aaaFacial) {
        applyProceduralHeadAndFace(dt, Boolean(isRidingRickshaw || isRidingBike || isDrivingCar || isVehicleAnim || phoneAnimActive || customPose));
      } else {
        const voiceLvl = Math.max(VOICE_BUS?.getLevel?.() || 0, state.talking ? 0.35 : 0);
        let phoneLookPos = null;
        if (phoneAnimActive && phoneDrawBlend > 0.35 && handheldPhoneMesh) {
          handheldPhoneMesh.getWorldPosition(phoneGazeTarget);
          phoneLookPos = phoneGazeTarget;
        }
        aaaFacial.update(dt, {
          camera: activeCamera,
          lookTargetWorld: phoneLookPos,
          audioLevel: voiceLvl,
        });
      }
      if (isVehicleAnim) {
        lockHeadAndNeckStraight();
      }
      if (headBone) {
        headBone.scale.setScalar(hideHeadOnly ? 0.0001 : 1.0);
      }
    } else if (headBone) {
      headBone.scale.setScalar(1.0);
    }
  }

  function setPhoneInHand(visible) {
    phoneActive = Boolean(visible);
    if (!phoneActive) phoneTapTimer = 0;
  }

  function triggerPhoneTap() {
    if (phoneActive) phoneTapTimer = 0.30;
  }

  return {
    root,
    state,
    morphMeshes,
    setPhoneInHand,
    triggerPhoneTap,
    triggerAttack,
    triggerEmote,
    setExpression,
    setFacialEmotion,
    speakDialogue,
    stopDialogue,
    setActiveCamera,
    get aaaFacial() { return aaaFacial; },
    setSacredSilence,
    setTalking,
    toggleTalking,
    playVoiceClip,
    playCombatVoice,
    stopVoiceClip,
    isVoicePlaying,
    startMicLipSync,
    stopMicLipSync,
    toggleMicLipSync,
    connectAudioElement,
    setQualityMode,
    setEnvironmentMap,
    cycleCameraMode,
    getPickMeshes: () => meshEntries.map((m) => m.mesh),
    getBoneWorldPosition: (suffix, outVec = new THREE.Vector3()) => {
      if (!state.loaded || !modelHolder) return null;
      const b = suffix === 'LeftHand' ? leftHand : suffix === 'RightHand' ? rightHand : suffix === 'Hips' ? hipsBone : findBoneBySuffix(modelHolder, suffix);
      if (!b) return null;
      root.updateMatrixWorld(true);
      b.getWorldPosition(outVec);
      return outVec;
    },
    update,
  };
}
