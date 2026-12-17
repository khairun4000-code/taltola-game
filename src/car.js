import * as THREE from 'three';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeStaticMeshes } from './scene-utils.js';
import { TALTOLA_HOUSE_OFFSET } from './khulna-geo.js';
import { rigAllCarDoors, createInteriorCockpitRig, createBuiltinCabinUpgrade, createBusCoachInterior, applyRichInteriorMaterialUpgrade } from './car-interior.js';
import { loadHighQualityTata2515 } from './tata-2515-truck.js';
import { attachBangladeshPoliceHardware } from './police-kit.js';
import {
  createBrta3DPlateAssembly,
  createBikeTailTidyBracket,
  createDefaultPlateSpec,
  convertPlateTextLang,
} from './brta-plate.js';

// Mastered GTA VI-grade real pedal-drivetrain multi-stem audio assets (shared across Bicycle, Rickshaw & Van!)
const BICYCLE_AUDIO_URLS = {
  cruise: './assets/audio/bicycle_pedal_cruise.wav?v=2',
  sprint: './assets/audio/bicycle_pedal_sprint.wav?v=2',
  fwMid: './assets/audio/bicycle_freewheel_mid.wav?v=2',
  fwFast: './assets/audio/bicycle_freewheel_fast.wav?v=2',
  engage: './assets/audio/bicycle_pedal_engage.wav?v=2',
};
let bicycleAudioRawPromise = null;
function loadBicycleAudioRawBuffers() {
  if (!bicycleAudioRawPromise) {
    const entries = Object.entries(BICYCLE_AUDIO_URLS);
    bicycleAudioRawPromise = Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return [key, null];
          return [key, await res.arrayBuffer()];
        } catch {
          return [key, null];
        }
      }),
    ).then((pairs) => Object.fromEntries(pairs));
  }
  return bicycleAudioRawPromise;
}

const BMW_BODY_PAINT_MATS = ['Mesheszx1Mtl', 'Meshesbody151Mtl'];
const BMW_WHEEL_RIM_MATS = ['Meshesm8rim1Mtl'];
const BMW_TIRE_MATS = ['Meshesm8rim0011Mtl'];

const BMW_WHEEL_QUADRANTS = [
  { key: 'FL', isFront: true, side: 1, cx: 288.9585, cy: -159.0625, cz: -1.5731 },
  { key: 'FR', isFront: true, side: -1, cx: 282.4390, cy: -159.0625, cz: -1.5731 },
  { key: 'RL', isFront: false, side: 1, cx: 289.0730, cy: -170.8565, cz: -1.5335 },
  { key: 'RR', isFront: false, side: -1, cx: 282.3225, cy: -170.8565, cz: -1.5335 },
];

export const BMW_PAINT_PRESETS = [
  { name: 'Isle of Man Green', hex: '#0c4d26' },
  { name: 'Toronto Red', hex: '#b3121e' },
  { name: 'Portimao Blue', hex: '#143c8c' },
  { name: 'Sao Paulo Yellow', hex: '#d9c61e' },
  { name: 'Alpine White', hex: '#eef2f6' },
  { name: 'Jet Black', hex: '#16181c' },
];

export const ALPHARD_PAINT_PRESETS = [
  { name: 'Platinum White', hex: '#f2f5f8' },
  { name: 'Burning Black', hex: '#15171c' },
  { name: 'Precious Gold', hex: '#b89b6a' },
  { name: 'Dark Emerald', hex: '#12352c' },
  { name: 'Silver Metallic', hex: '#b6bcc4' },
  { name: 'Royal Red', hex: '#8a1622' },
];

export const COROLLA_PAINT_PRESETS = [
  { name: 'Super White', hex: '#f1f4f7' },
  { name: 'Classic Silver', hex: '#aeb5bd' },
  { name: 'Black Sand', hex: '#181a1f' },
  { name: 'Barcelona Red', hex: '#a81622' },
  { name: 'Blueprint Blue', hex: '#1b3d7a' },
  { name: 'Slate Gray', hex: '#4b535e' },
];

export const PRIUS_PAINT_PRESETS = [
  { name: 'Blizzard Pearl White', hex: '#eef2f6' },
  { name: 'Midnight Black', hex: '#15181e' },
  { name: 'Barcelona Red', hex: '#b31824' },
  { name: 'Nautical Blue', hex: '#183c7a' },
  { name: 'Classic Silver', hex: '#b4bcc4' },
  { name: 'Sea Glass Pearl', hex: '#7a9490' },
];

export const NISSAN_SUNNY_PAINT_PRESETS = [
  { name: 'Classic Silver Metallic', hex: '#b4bcc6' },
  { name: 'Pearl White', hex: '#eef2f6' },
  { name: 'Midnight Black', hex: '#181a20' },
  { name: 'Sapphire Blue', hex: '#1b3f7a' },
  { name: 'Ruby Red', hex: '#9e1622' },
  { name: 'Champagne Gold', hex: '#c8b694' },
];

export const FORTUNER_PAINT_PRESETS = [
  { name: 'Attitude Black', hex: '#14171c' },
  { name: 'Platinum White', hex: '#f0f3f7' },
  { name: 'Silver Metallic', hex: '#b4bbc3' },
  { name: 'Avant-Garde Bronze', hex: '#594a3c' },
  { name: 'Super Red', hex: '#9c1722' },
  { name: 'Phantom Brown', hex: '#332822' },
];

export const HIACE_PAINT_PRESETS = [
  { name: 'Pearl White', hex: '#f4f6f9' },
  { name: 'Silver Metallic', hex: '#c2c8cf' },
  { name: 'Champagne Gold', hex: '#d6c7a9' },
  { name: 'Ocean Blue', hex: '#264c7d' },
  { name: 'Midnight Black', hex: '#22262e' },
  { name: 'Forest Green', hex: '#244a38' },
];

export const TOWNACE_PAINT_PRESETS = [
  { name: 'Factory Original', hex: '#ffffff' },
  { name: 'Pearl White', hex: '#f2f5f8' },
  { name: 'Silver Metallic', hex: '#bfc6ce' },
  { name: 'Champagne Beige', hex: '#dcd0b8' },
  { name: 'Khulna Sky Blue', hex: '#8db4d8' },
  { name: 'Emerald Green', hex: '#4a7c66' },
];

export const RICKSHAW_PAINT_PRESETS = [
  { name: 'Classic Art', hex: '#ffffff' },
  { name: 'Dhaka Red', hex: '#ffd6d6' },
  { name: 'Khulna Green', hex: '#d4ffe2' },
  { name: 'Golden Bangla', hex: '#fff0c4' },
  { name: 'Royal Blue', hex: '#d4e8ff' },
  { name: 'Sunset Rose', hex: '#ffe0f2' },
];

export const BIKE_PAINT_PRESETS = [
  { name: 'Factory Original', hex: '#ffffff' },
  { name: 'Rosso Corsa', hex: '#b91c1c' },
  { name: 'Yamaha Racing Blue', hex: '#16388f' },
  { name: 'Obsidian Black', hex: '#141820' },
  { name: 'Kawasaki Emerald', hex: '#146c43' },
  { name: 'Glacier Pearl', hex: '#e6ebf0' },
];

export const BMW_M5CS_PAINT_PRESETS = [
  { name: 'Frozen Deep Green', hex: '#1d382b' },
  { name: 'Frozen Brands Hatch Grey', hex: '#586068' },
  { name: 'Alpine White', hex: '#eef2f6' },
  { name: 'Black Sapphire', hex: '#15181e' },
  { name: 'Imola Red', hex: '#a81622' },
  { name: 'San Marino Blue', hex: '#163e8c' },
];

export const AUDI_QUATTRO_PAINT_PRESETS = [
  { name: 'Audi Sport HB (Factory)', hex: '#f4f6f9' },
  { name: 'Tornado Red', hex: '#b3141f' },
  { name: 'Zermatt Silver', hex: '#b6bec8' },
  { name: 'Copenhagen Blue', hex: '#193b75' },
  { name: 'Rally Graphite', hex: '#2a2e36' },
  { name: 'Quattro Yellow', hex: '#dfb718' },
];

export const AUDI_R8_PAINT_PRESETS = [
  { name: 'Ice Silver Metallic', hex: '#d4dae2' },
  { name: 'Brilliant Red', hex: '#b41420' },
  { name: 'Phantom Black Pearl', hex: '#16181e' },
  { name: 'Sepang Blue', hex: '#17408b' },
  { name: 'Suzuka Grey', hex: '#bcc3cb' },
  { name: 'Vegas Yellow', hex: '#dfb918' },
];

export const AUDI_R15_PAINT_PRESETS = [
  { name: 'Audi Sport Joest (Factory)', hex: '#f2f5f9' },
  { name: 'Matte Carbon Night', hex: '#1a1d24' },
  { name: 'Le Mans Crimson', hex: '#b41620' },
  { name: 'Daytona Grey', hex: '#484e57' },
  { name: 'Sprint Blue', hex: '#1d4ed8' },
  { name: 'Satin Gold', hex: '#c8a048' },
];

export const GSXR_PAINT_PRESETS = [
  { name: 'Suzuki Triton Blue (Factory)', hex: '#0e52ba' },
  { name: 'Pearl Glacier White', hex: '#f1f5f9' },
  { name: 'Metallic Matte Black', hex: '#171a21' },
  { name: 'MotoGP Racing Red', hex: '#b91c1c' },
  { name: 'Champion Yellow', hex: '#e2bd18' },
  { name: 'Titanium Silver', hex: '#94a3b8' },
];

export const BMW_M4_CSL_PAINT_PRESETS = [
  { name: 'Frozen Brooklyn Grey (Factory)', hex: '#6f7882' },
  { name: 'Sapphire Black', hex: '#14161b' },
  { name: 'Alpine White', hex: '#f1f4f8' },
  { name: 'Toronto Red', hex: '#b91c22' },
  { name: 'Isle of Man Green', hex: '#145842' },
  { name: 'Sao Paulo Yellow', hex: '#d4df38' },
];

export const BD_POLICE_NAVY_PRESETS = [
  { name: 'BD Police Tactical Navy', hex: '#143266' },
  { name: 'Highway Patrol Royal Blue', hex: '#183f80' },
  { name: 'SWAT Gloss Charcoal', hex: '#151922' },
  { name: 'VIP Escort Obsidian', hex: '#0b0e14' },
];

export const BD_POLICE_WHITE_PRESETS = [
  { name: 'BD Police Pearl White', hex: '#f4f7fb' },
  { name: 'Highway Intercept Silver', hex: '#d8e0eb' },
  { name: 'VIP Snow Pearl', hex: '#ffffff' },
];

export const BD_GOVT_PRADO_PRESETS = [
  { name: 'Govt Midnight Navy', hex: '#0c2042' },
  { name: 'Diplomatic Obsidian Black', hex: '#0d1016' },
  { name: 'Ministry Graphite Metallic', hex: '#2e3744' },
  { name: 'State Pearl White', hex: '#f2f5fa' },
];

export const BD_GOVT_CAMRY_PRESETS = [
  { name: 'Diplomatic Slate Grey', hex: '#596472' },
  { name: 'Diplomatic Escort Silver', hex: '#cfd6df' },
  { name: 'Protocol Obsidian Black', hex: '#11151d' },
  { name: 'Embassy Navy Blue', hex: '#0f2345' },
  { name: 'State Pearl White', hex: '#f3f5f8' },
];

export const BMW_M8_WIDE_PAINT_PRESETS = [
  { name: 'M Motorsport Widebody (Factory)', hex: '#ffffff' },
  { name: 'Frozen Marina Bay Blue', hex: '#184b8c' },
  { name: 'Black Sapphire Metallic', hex: '#14161b' },
  { name: 'Brands Hatch Grey', hex: '#59616b' },
  { name: 'Motegi Red Metallic', hex: '#a61c26' },
  { name: 'Alpine White', hex: '#f8fafc' },
];

export const CIVIC_TYPE_R_PAINT_PRESETS = [
  { name: 'Championship White (Factory)', hex: '#f3f1e8' },
  { name: 'Rallye Red', hex: '#cc1e28' },
  { name: 'Boost Blue Pearl', hex: '#186ae0' },
  { name: 'Sonic Grey Pearl', hex: '#6d747d' },
  { name: 'Crystal Black Pearl', hex: '#14161b' },
  { name: 'Phoenix Yellow', hex: '#dfb21a' },
];

export const HONDA_CRV_PAINT_PRESETS = [
  { name: 'Urban Slate Gray Pearl (Factory)', hex: '#68717a' },
  { name: 'Platinum White Pearl', hex: '#f1f4f7' },
  { name: 'Radiant Red Metallic', hex: '#b81c28' },
  { name: 'Canyon River Blue', hex: '#1d467a' },
  { name: 'Crystal Black Pearl', hex: '#14161b' },
  { name: 'Lunar Silver Metallic', hex: '#b4bac2' },
];

export const HONDA_VEZEL_PAINT_PRESETS = [
  { name: 'Premium Crystal Red (Factory)', hex: '#a41623' },
  { name: 'Platinum White Pearl', hex: '#f1f4f7' },
  { name: 'Sand Khaki Pearl', hex: '#948f7e' },
  { name: 'Slate Grey Pearl', hex: '#606870' },
  { name: 'Crystal Black Pearl', hex: '#14161b' },
  { name: 'Midnight Blue Beam', hex: '#182c52' },
];

export const KTM_DIRT_PAINT_PRESETS = [
  { name: 'KTM Factory Orange', hex: '#ff5a00' },
  { name: 'Red Bull Factory Navy', hex: '#1e3264' },
  { name: 'Six Days Glacier White', hex: '#f1f5f9' },
  { name: 'Enduro Racing Yellow', hex: '#e5a912' },
  { name: 'Stealth Matte Carbon', hex: '#20242c' },
];

export const CNG_PAINT_PRESETS = [
  { name: 'Dhaka/Khulna Green', hex: '#ffffff' },
  { name: 'Emerald Green', hex: '#d4ffe2' },
  { name: 'Golden Yellow', hex: '#fff0c4' },
  { name: 'Sky Blue', hex: '#d4e8ff' },
  { name: 'Crimson Red', hex: '#ffd6d6' },
];

export const EASYBIKE_PAINT_PRESETS = [
  { name: 'Dowedo Royal Maroon', hex: '#7a0b15' },
  { name: 'Khulna Emerald Green', hex: '#0d5e3a' },
  { name: 'Royal Blue', hex: '#133d82' },
  { name: 'Golden Yellow', hex: '#b87b0a' },
  { name: 'Deep Charcoal', hex: '#22262e' },
];

export const BICYCLE_PAINT_PRESETS = [
  { name: 'Atlas Jet Black', hex: '#101318' },
  { name: 'Heritage Green', hex: '#0f4c32' },
  { name: 'Royal Maroon', hex: '#7f1d1d' },
  { name: 'Navy Blue', hex: '#162d54' },
  { name: 'Vintage Silver', hex: '#8b95a5' },
];

export const VAN_PAINT_PRESETS = [
  { name: 'Classic Red & Green', hex: '#ffffff' },
  { name: 'Khulna Brick Red', hex: '#f2cccc' },
  { name: 'Forest Green', hex: '#ccebd6' },
  { name: 'Golden Teak', hex: '#f7e5c1' },
  { name: 'Royal Blue', hex: '#cce0f7' },
];

export const VAN_CORNER_SEAT_SPECS = [
  {
    id: 'front_left',
    label: 'Front-Left Corner',
    seat: [0.34, 0.915, -0.22],
    footL: [0.58, 0.38, -0.29],
    footR: [0.58, 0.38, -0.13],
    dismount: [1.05, 0, -0.22],
    yawOffset: Math.PI * 0.5,
  },
  {
    id: 'front_right',
    label: 'Front-Right Corner',
    seat: [-0.34, 0.915, -0.22],
    footL: [-0.58, 0.38, -0.13],
    footR: [-0.58, 0.38, -0.29],
    dismount: [-1.05, 0, -0.22],
    yawOffset: -Math.PI * 0.5,
  },
  {
    id: 'rear_left',
    label: 'Rear-Left Corner',
    seat: [0.26, 0.915, -1.06],
    footL: [0.16, 0.38, -1.30],
    footR: [0.36, 0.38, -1.30],
    dismount: [0.48, 0, -1.58],
    yawOffset: Math.PI,
  },
  {
    id: 'rear_right',
    label: 'Rear-Right Corner',
    seat: [-0.26, 0.915, -1.06],
    footL: [-0.36, 0.38, -1.30],
    footR: [-0.16, 0.38, -1.30],
    dismount: [-0.48, 0, -1.58],
    yawOffset: Math.PI,
  },
];

export const CAR_FLEET_CONFIGS = [
  {
    id: 'bmw_m3',
    name: 'BMW M3',
    badge: 'BMW M3 COMPETITION',
    assetUrl: './assets/bmw_m3.glb',
    targetLength: 4.35,
    width: 1.88,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z - 10.3],
    spawnHeading: 0.0,
    paintPresets: BMW_PAINT_PRESETS,
    gearCount: 8,
    maxSpeed: 44.5,
    boostMaxSpeed: 52.8,
    engineForce: 16.8,
    engineBaseFreq: 44,
    engineRangeFreq: 165,
    hornFreqs: [415, 520],
    camBack: 5.4,
    camHeight: 2.15,
    hoodHeight: 1.28,
    hoodForward: 0.65,
    exhaustTip: [-0.51, 0.242, -2.155],
    exhaustTips: [
      { pos: [-0.555, 0.242, -2.155], radius: 0.024, ringR: 0.031, pipe: true, pipeLen: 0.18 },
      { pos: [-0.465, 0.242, -2.155], radius: 0.024, ringR: 0.031, pipe: true, pipeLen: 0.18 },
      { pos: [0.465, 0.242, -2.155], radius: 0.024, ringR: 0.031, pipe: true, pipeLen: 0.18 },
      { pos: [0.555, 0.242, -2.155], radius: 0.024, ringR: 0.031, pipe: true, pipeLen: 0.18 },
    ],
    isBMW: true,
    isLegacyBMW: true,
    doorSplitRegions: [
      { key: 'FL', side: 1, minAbsX: 0.62, minY: 0.30, maxY: 1.32, minZ: -0.10, maxZ: 0.88 },
      { key: 'FR', side: -1, minAbsX: 0.62, minY: 0.30, maxY: 1.32, minZ: -0.10, maxZ: 0.88 },
      { key: 'RL', side: 1, minAbsX: 0.62, minY: 0.30, maxY: 1.32, minZ: -1.02, maxZ: -0.10 },
      { key: 'RR', side: -1, minAbsX: 0.62, minY: 0.30, maxY: 1.32, minZ: -1.02, maxZ: -0.10 },
    ],
    soundProfile: 'sports_i6',
  },
  {
    id: 'bmw_m5_cs',
    name: 'BMW M5 CS (2022)',
    badge: 'BMW M5 CS F90',
    assetUrl: './assets/bmw_m5_cs.glb',
    targetLength: 4.98,
    width: 2.12,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 18.2],
    spawnHeading: 0.0,
    paintPresets: BMW_M5CS_PAINT_PRESETS,
    bodyPaintMats: ['BMW_M5CSRewardRecycled_2022Paint_Material'],
    glassMats: ['BMW_M5CSRewardRecycled_2022Window_Material'],
    headlightMats: ['BMW_M5CSRewardRecycled_2022LightA_Material'],
    tailMats: ['RED_GLASS'],
    rimMats: ['__none__'],
    useMapForEmissive: true,
    wheelNameRegex: /Combined3DWheel/i,
    driverSideX: 0.391,
    hasBuiltInSteeringWheel: true,
    gearCount: 8,
    maxSpeed: 58.0,
    boostMaxSpeed: 66.0,
    engineForce: 20.4,
    engineBaseFreq: 38,
    engineRangeFreq: 168,
    hornFreqs: [415, 520],
    camBack: 5.7,
    camHeight: 2.22,
    hoodHeight: 1.32,
    hoodForward: 0.78,
    exhaustTip: [-0.616, 0.366, -2.397],
    exhaustTips: [
      { pos: [-0.616, 0.366, -2.397], radius: 0.025, ringR: 0.032, pipe: false },
      { pos: [-0.454, 0.366, -2.419], radius: 0.025, ringR: 0.032, pipe: false },
      { pos: [0.454, 0.366, -2.419], radius: 0.025, ringR: 0.032, pipe: false },
      { pos: [0.616, 0.366, -2.397], radius: 0.025, ringR: 0.032, pipe: false },
    ],
    isBMW: true,
    soundProfile: 'sports_v8',
  },
  {
    id: 'audi_r8_v10',
    name: 'Audi R8 5.2 FSI Quattro',
    badge: 'AUDI R8 V10 QUATTRO',
    assetUrl: './assets/audi_r8_v10.glb',
    targetLength: 4.43,
    width: 2.02,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 24.4],
    spawnHeading: 0.0,
    paintPresets: AUDI_R8_PAINT_PRESETS,
    bodyPaintMats: ['body'],
    glassMats: ['window'],
    clearGlassMats: ['glass', 'detail_glass_clear'],
    headlightMats: ['head_light'],
    tailMats: ['tail_light_lod0', 'detail_glass_red'],
    reverseMats: ['reverse_light_lod0'],
    chromeMats: ['chrome', 'mirrorLeft', 'mirrorRight', 'mirrorMiddle'],
    rimMats: ['material_51', 'outer_rim', 'inner_rim', 'chrome_rim'],
    tireMats: ['tire', 'wheel_black'],
    dashGlowMats: ['gauge_emissive', 'digital_gauge', 'gauge_needle'],
    useMapForEmissive: true,
    wheelNameRegex: /wheel_wheel_tire|rotor/i,
    driverSideX: 0.348,
    hasBuiltInSteeringWheel: true,
    builtInSteeringRegex: /cockpit_steering_wheel/i,
    builtInSteeringTiltX: 0.32,
    gearCount: 7,
    maxSpeed: 60.5,
    boostMaxSpeed: 68.5,
    engineForce: 21.2,
    engineBaseFreq: 46,
    engineRangeFreq: 195,
    hornFreqs: [440, 554],
    camBack: 5.3,
    camHeight: 2.05,
    hoodHeight: 1.18,
    hoodForward: 0.65,
    exhaustTip: [-0.683, 0.353, -2.114],
    exhaustTips: [
      { pos: [-0.683, 0.353, -2.114], radius: 0.036, ringR: 0.044, pipe: false },
      { pos: [0.666, 0.353, -2.114], radius: 0.036, ringR: 0.044, pipe: false },
    ],
    isBMW: false,
    soundProfile: 'super_v10',
  },
  {
    id: 'audi_quattro_s1',
    name: 'Audi Sport Quattro S1 (1986)',
    badge: 'AUDI QUATTRO S1 E2',
    assetUrl: './assets/audi_quattro_s1.glb',
    targetLength: 4.16,
    width: 1.84,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 30.2],
    spawnHeading: 0.0,
    paintPresets: AUDI_QUATTRO_PAINT_PRESETS,
    bodyPaintMats: ['body'],
    glassMats: ['window'],
    clearGlassMats: ['glass', 'detail_glass_clear'],
    headlightMats: ['head_light'],
    tailMats: ['tail_light_lod0'],
    reverseMats: ['reverse_light_lod0'],
    chromeMats: ['chrome', 'chrome_2', 'chrome_3', 'mirrorLeft', 'mirrorRight'],
    rimMats: ['material_54', 'outer_rim', 'inner_rim', 'wheel_emblem'],
    tireMats: ['tire', 'wheel_black'],
    dashGlowMats: ['digital_gauge', 'gauge_needle'],
    useMapForEmissive: true,
    wheelNameRegex: /wheel_wheel_tire|rotor/i,
    driverSideX: 0.288,
    hasBuiltInSteeringWheel: true,
    builtInSteeringRegex: /cockpit_steering_wheel/i,
    builtInSteeringTiltX: 0.36,
    gearCount: 6,
    maxSpeed: 50.5,
    boostMaxSpeed: 57.0,
    engineForce: 19.2,
    engineBaseFreq: 42,
    engineRangeFreq: 175,
    hornFreqs: [392, 494],
    camBack: 5.2,
    camHeight: 2.18,
    hoodHeight: 1.32,
    hoodForward: 0.58,
    exhaustTip: [-0.176, 0.278, -1.984],
    exhaustTips: [
      { pos: [-0.176, 0.278, -1.984], radius: 0.030, ringR: 0.038, pipe: false },
    ],
    isBMW: false,
    soundProfile: 'rally_i5',
  },
  {
    id: 'audi_r15_tdi',
    name: 'Audi R15 TDI LMP1 (2011)',
    badge: 'AUDI R15 TDI LE MANS',
    assetUrl: './assets/audi_r15_tdi.glb',
    targetLength: 4.65,
    width: 1.99,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 36.2],
    spawnHeading: 0.0,
    paintPresets: AUDI_R15_PAINT_PRESETS,
    bodyPaintMats: ['body'],
    clearGlassMats: ['glass', 'detail_glass_clear'],
    headlightMats: ['head_light'],
    tailMats: ['tail_light_lod0'],
    chromeMats: ['chrome', 'chrome_2', 'mirrorLeft', 'mirrorRight'],
    rimMats: ['material_36', 'outer_rim', 'inner_rim'],
    tireMats: ['sidewall', 'tread', 'wheel_black'],
    dashGlowMats: ['digital_gauge'],
    useMapForEmissive: true,
    wheelNameRegex: /tirea_TireA_sidewall|rotor/i,
    driverSideX: 0.185,
    hasBuiltInSteeringWheel: true,
    builtInSteeringRegex: /cockpit_steering_wheel_(?!metal)/i,
    builtInSteeringTiltX: 0.18,
    gearCount: 6,
    maxSpeed: 64.5,
    boostMaxSpeed: 74.0,
    engineForce: 23.0,
    engineBaseFreq: 36,
    engineRangeFreq: 145,
    hornFreqs: [466, 587],
    camBack: 5.5,
    camHeight: 1.98,
    hoodHeight: 1.05,
    hoodForward: 0.72,
    exhaustTip: [-0.291, 0.552, -1.168],
    exhaustTips: [
      { pos: [-0.291, 0.552, -1.168], radius: 0.032, ringR: 0.040, pipe: false, tiltX: -0.25 },
      { pos: [0.281, 0.549, -1.168], radius: 0.032, ringR: 0.040, pipe: false, tiltX: -0.25 },
    ],
    isBMW: false,
    soundProfile: 'race_tdi',
  },
  {
    id: 'bmw_m4_csl',
    name: 'BMW M4 CSL',
    badge: 'BMW M4 CSL G82',
    assetUrl: './assets/bmw_m4_csl.glb',
    targetLength: 4.79,
    width: 1.96,
    rotateY: -Math.PI / 2,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 42.6],
    spawnHeading: 0.0,
    paintPresets: BMW_M4_CSL_PAINT_PRESETS,
    bodyPaintMats: ['Car_Paint', 'Car_Paint_.001'],
    glassMats: ['Glass.001', 'glasss2222'],
    tailMats: ['Red_Light', 'red2'],
    headlightMats: ['lightt'],
    rimMats: ['Material_111', 'black222'],
    tireMats: ['Car_plastic_dark'],
    wheelNameRegex: /^(Circle\.?068|Circle\.?070|Object442|Line005)/i,
    caliperMatRegex: /^Material_1112$/i,
    caliperNameRegex: /(1112|2125659012|2125696013|black[._]?002|2125696015|black[._]?001)/i,
    hasBuiltInSteeringWheel: true,
    builtInSteeringTiltX: 0.36,
    driverSideX: 0.40,
    gearCount: 8,
    maxSpeed: 84.0,
    boostMaxSpeed: 88.8,
    engineForce: 33.8,
    engineBaseFreq: 48,
    engineRangeFreq: 196,
    hornFreqs: [392, 494],
    camBack: 5.5,
    camHeight: 1.98,
    hoodHeight: 1.08,
    hoodForward: 0.65,
    exhaustTip: [-0.36, 0.305, -2.35],
    exhaustTips: [
      { pos: [-0.38, 0.305, -2.35], radius: 0.030, ringR: 0.038, pipe: false },
      { pos: [-0.26, 0.305, -2.35], radius: 0.030, ringR: 0.038, pipe: false },
      { pos: [0.26, 0.305, -2.35], radius: 0.030, ringR: 0.038, pipe: false },
      { pos: [0.38, 0.305, -2.35], radius: 0.030, ringR: 0.038, pipe: false },
    ],
    isBMW: true,
    soundProfile: 'sports_i6',
  },
  {
    id: 'bmw_m8_widebody',
    name: 'BMW M8 Competition Widebody',
    badge: 'BMW M8 WIDEBODY',
    assetUrl: './assets/bmw_m8_widebody.glb',
    targetLength: 4.86,
    width: 2.10,
    rotateY: Math.PI,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 49.0],
    spawnHeading: 0.0,
    paintPresets: BMW_M8_WIDE_PAINT_PRESETS,
    bodyPaintMats: ['BMW_M8RewardRecycled_2020Paint_Material'],
    glassMats: ['BMW_M8RewardRecycled_2020Window_Material', 'BMW_M8RewardRecycled_2020WindowInside_Material'],
    tailMats: ['redlight'],
    headlightMats: ['whitelight'],
    rimMats: ['rim.001'],
    tireMats: ['tire.001'],
    wheelNameRegex: /^(Object_4[689]|Object_5[0-7])$/i,
    wheelMatRegex: /^(rim\.001|tire\.001|rotor|badge\.001)$/i,
    caliperMatRegex: /^col2$/i,
    caliperNameRegex: /^Object_47$/i,
    hasBuiltInSteeringWheel: true,
    builtInSteeringTiltX: 0.36,
    driverSideX: 0.39,
    gearCount: 8,
    maxSpeed: 86.5,
    boostMaxSpeed: 91.5,
    engineForce: 36.2,
    engineBaseFreq: 42,
    engineRangeFreq: 184,
    hornFreqs: [370, 466],
    camBack: 5.7,
    camHeight: 2.02,
    hoodHeight: 1.04,
    hoodForward: 0.68,
    exhaustTip: [-0.45, 0.24, -2.41],
    exhaustTips: [
      { pos: [-0.52, 0.24, -2.41], radius: 0.032, ringR: 0.040, pipe: false },
      { pos: [-0.36, 0.24, -2.41], radius: 0.032, ringR: 0.040, pipe: false },
      { pos: [0.36, 0.24, -2.41], radius: 0.032, ringR: 0.040, pipe: false },
      { pos: [0.52, 0.24, -2.41], radius: 0.032, ringR: 0.040, pipe: false },
    ],
    isBMW: true,
    soundProfile: 'sports_v8',
  },
  {
    id: 'honda_civic_type_r',
    name: 'Honda Civic Type R (FL5)',
    badge: 'HONDA CIVIC TYPE R FL5',
    assetUrl: './assets/honda_civic_type_r.glb',
    targetLength: 4.55,
    width: 1.92,
    rotateY: -Math.PI / 2,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 55.4],
    spawnHeading: 0.0,
    paintPresets: CIVIC_TYPE_R_PAINT_PRESETS,
    bodyPaintMats: ['body_white_ext [197212396]', 'body_white_ext [197212396] (UV-limited)', 'body_white_int [197212549]'],
    clearGlassMats: ['Shared_001_emblem_glass [197212541]'],
    glassMats: ['M_INPA_Glass [197212525]'],
    tailMats: ['taillamp_on_red [197212652]'],
    headlightMats: ['headlight_metal [197212598]', 'headlight_yellow [197212350]'],
    dashGlowMats: ['m_navi_display [197212588]', 'm_meter_display [197212546]'],
    rimMats: ['Shared_057_tire_boruto [197212446]'],
    tireMats: ['Shared_067_tire_left-SCN_006 [197212862]', 'tire_blake [197212634]'],
    wheelMatRegex: /^Shared_067_tire_left/i,
    caliperMatRegex: /^Shared_058_tire_caliper3/i,
    hasBuiltInSteeringWheel: true,
    builtInSteeringTiltX: 0.36,
    driverSideX: -0.361,
    gearCount: 6,
    maxSpeed: 76.5,
    boostMaxSpeed: 81.2,
    engineForce: 29.8,
    engineBaseFreq: 48,
    engineRangeFreq: 185,
    hornFreqs: [440, 554],
    camBack: 5.3,
    camHeight: 1.96,
    hoodHeight: 1.06,
    hoodForward: 0.62,
    exhaustTip: [0.0, 0.27, -2.20],
    exhaustTips: [
      { pos: [-0.095, 0.27, -2.20], radius: 0.024, ringR: 0.031, pipe: false },
      { pos: [0.0, 0.27, -2.21], radius: 0.028, ringR: 0.036, pipe: false },
      { pos: [0.095, 0.27, -2.20], radius: 0.024, ringR: 0.031, pipe: false },
    ],
    isBMW: false,
    soundProfile: 'sedan_sport',
  },
  {
    id: 'honda_crv_2026',
    name: 'Honda CR-V (2026)',
    badge: 'HONDA CR-V 2026',
    assetUrl: './assets/honda_crv_2026.glb',
    targetLength: 4.70,
    width: 1.94,
    rotateY: -Math.PI / 2,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.15, 0.01, TALTOLA_HOUSE_OFFSET.z + 61.6],
    spawnHeading: 0.0,
    paintPresets: HONDA_CRV_PAINT_PRESETS,
    bodyPaintMats: ['SlateGrayPearl [267389146]', 'SlateGrayPearl_sukima [268041987]'],
    clearGlassMats: [
      'CLEAR_PARTS_window [267388821]',
      'CLEAR_PARTS_headlight [267388788]',
      'CLEAR_PARTS_fog [267388819]',
      'CLEAR_PARTS [267388826]',
    ],
    glassMats: ['DARK_GLASS [267388803]'],
    tailMats: [
      'RED_FFMX_HH_PMMA [267388796]',
      'RED_FFMX_HH_PMMA_UP [267388850]',
      'RED_FFMX_HH_PMMA_under [267388828]',
      'RED_PLASTIC [267388832]',
      'CLEAR_PARTS_rearlight [267388791]',
      'CLEAR_PARTS_rearlight_naka [267388805]',
      'CLEAR_PARTS_rearlight_line [268685601]',
      'CLEAR_PARTS_rearlight_2 [268686054]',
    ],
    reverseMats: ['WHITE_PLASTIC_H_130 [267388793]', 'WHITE_PLASTIC_naka [268685803]'],
    headlightMats: [
      'ALUMINUM_EVAPORATION_DIRECT [267388839]',
      'ALUMINUM_EVAPORATION_DIRECT_H_130 [267388794]',
      'CLEAR_PARTS_headlight_line [268296028]',
      'CLEAR_PARTS_headlight_naka [267388804]',
    ],
    rimMats: ['NH_547_MIRROR_wheel [267388770]', 'NH_892M_MIRROR [267388764]'],
    tireMats: ['TIRE_TREAD_SYMMETRY [267388760]', 'TIRE_TREAD_SYMMETRY_SIDE [267388759]'],
    wheelMatRegex: /^(TIRE_TREAD_SYMMETRY|TIRE_TREAD_SYMMETRY_SIDE)/i,
    caliperMatRegex: /^ALUMINIUM_EXT_BRAKE/i,
    hasBuiltInSteeringWheel: true,
    builtInSteeringTiltX: 0.36,
    driverSideX: -0.39,
    gearCount: 6,
    maxSpeed: 54.0,
    boostMaxSpeed: 58.0,
    engineForce: 23.0,
    engineBaseFreq: 42,
    engineRangeFreq: 148,
    hornFreqs: [415, 523],
    camBack: 5.5,
    camHeight: 2.15,
    hoodHeight: 1.24,
    hoodForward: 0.60,
    exhaustTip: [-0.63, 0.364, -2.164],
    exhaustTips: [
      { pos: [-0.63, 0.364, -2.164], radius: 0.028, ringR: 0.036, pipe: false },
    ],
    isBMW: false,
    soundProfile: 'sedan_i4',
  },
  {
    id: 'honda_vezel_rs',
    name: 'Honda Vezel RS / HR-V',
    badge: 'HONDA VEZEL RS',
    assetUrl: './assets/honda_vezel_rs.glb',
    targetLength: 4.38,
    width: 1.86,
    rotateY: Math.PI / 2,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.15, 0.01, TALTOLA_HOUSE_OFFSET.z + 67.8],
    spawnHeading: 0.0,
    paintPresets: HONDA_VEZEL_PAINT_PRESETS,
    bodyPaintMats: ['M_Body_PremiumCrystalRed [247172773]', 'M_Body_PremiumCrystalRed_Blocker [267040717]'],
    clearGlassMats: [
      'M_Window [253622473]',
      'M_Window_Inner [254403971]',
      'M_HEADLIGHT_CLEAR_GLASS_N [250131672]',
      'M_HEADLIGHT_CLEAR_GLASS_ProjectorFog [253555658]',
      'M_CLEAR_PLASTIC_LAMP [250364292]',
    ],
    glassMats: ['M_Window_Privacy [253624864]', 'M_Window_Privacy_Inner [253635247]'],
    tailMats: [
      'M_RED_FFMX_HH_PMMA [252216015]',
      'M_RED_FFMX_HH_PMMA [250131666]',
      'M_RED_PLASTIC [250131694]',
      'M_RED_Reflecter [253878790]',
    ],
    reverseMats: ['M_WHITE_PLASTIC_TL [252216595]', 'M_WHITE_PLASTIC_TL_2 [253639970]'],
    headlightMats: ['M_HeadLight_Silver [251408522]', 'M_WHITE_PLASTIC [252225277]', 'M_WHITE_PLASTIC [250131665]'],
    rimMats: ['M_RIM_Common_Black [253538194]', 'M_ALUMINIUM_CLEAR_COAT_GRAY [267389248]', 'M_NH_547_MIRROR_Re [267768876]'],
    tireMats: ['M_TIRE_N [250131718]', 'M_TIRE_TREAD_N [250131655]'],
    wheelMatRegex: /^(M_TIRE_N|M_TIRE_TREAD_N|M_RIM_Common_Black|M_ALUMINIUM_CLEAR_COAT_GRAY|M_NH_547_MIRROR_Re|M_ALUMINUM_BRAKE_DISC)/i,
    caliperMatRegex: /^M_ALUMINIUM_EXT_BRAKE/i,
    hasBuiltInSteeringWheel: true,
    builtInSteeringTiltX: 0.36,
    driverSideX: -0.38,
    gearCount: 6,
    maxSpeed: 51.0,
    boostMaxSpeed: 55.0,
    engineForce: 21.8,
    engineBaseFreq: 44,
    engineRangeFreq: 155,
    hornFreqs: [430, 540],
    camBack: 5.2,
    camHeight: 2.08,
    hoodHeight: 1.18,
    hoodForward: 0.56,
    exhaustTip: [-0.45, 0.357, -1.998],
    exhaustTips: [
      { pos: [-0.45, 0.357, -1.998], radius: 0.025, ringR: 0.032, pipe: false },
    ],
    isBMW: false,
    soundProfile: 'sedan_i4',
  },
  {
    id: 'toyota_alphard',
    name: 'Toyota Alphard 2025',
    badge: 'TOYOTA ALPHARD 2025',
    assetUrl: './assets/toyota_alphard.glb',
    targetLength: 4.92,
    width: 1.92,
    rotateY: -Math.PI / 2, // Raw Alphard faces +X; rotate -90 deg Y so it faces +Z
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.15, 0.01, TALTOLA_HOUSE_OFFSET.z - 22.0],
    spawnHeading: 0.0,
    paintPresets: ALPHARD_PAINT_PRESETS,
    bodyPaintMats: ['C_089'],
    clearGlassMats: ['C_ClearGlass', 'C_IR_GreenGlass__1'],
    glassMats: ['C_PV_Glass', 'C_SmokeGlass_GR003', 'C_SuriGlass'],
    tailMats: ['C_red_glass'],
    headlightMats: ['C_13TR01__headlight_3'],
    wheelMatRegex: /^C_tire$/i,
    gearCount: 7,
    maxSpeed: 50.0,
    boostMaxSpeed: 53.5,
    engineForce: 16.5,
    engineBaseFreq: 34,
    engineRangeFreq: 118,
    hornFreqs: [370, 466],
    camBack: 5.9,
    camHeight: 2.48,
    hoodHeight: 1.56,
    hoodForward: 0.95,
    exhaustTip: [-0.58, 0.215, -2.355],
    exhaustTips: [{ pos: [-0.58, 0.215, -2.355], radius: 0.026, ringR: 0.033, pipe: true, pipeLen: 0.28 }],
    driverSideX: -0.384,
    hasBuiltInSteeringWheel: true,
    isBMW: false,
    shadowOnlyExterior: true,
    doorSplitMode: 'mesh',
    doorSplitRegions: [
      { key: 'FL', side: 1, minAbsX: 0.68, minY: 0.34, maxY: 1.86, minZ: 0.38, maxZ: 1.44 },
      { key: 'FR', side: -1, minAbsX: 0.68, minY: 0.34, maxY: 1.86, minZ: 0.38, maxZ: 1.44 },
      { key: 'RL', side: 1, minAbsX: 0.68, minY: 0.34, maxY: 1.86, minZ: -0.96, maxZ: 0.38, sliding: true },
      { key: 'RR', side: -1, minAbsX: 0.68, minY: 0.34, maxY: 1.86, minZ: -0.96, maxZ: 0.38, sliding: true },
    ],
    soundProfile: 'luxury_v6',
  },
  {
    id: 'toyota_corolla',
    name: 'Toyota Corolla 2017',
    badge: 'TOYOTA COROLLA 2017',
    assetUrl: './assets/toyota_corolla_game_ready.glb?v=4',
    targetLength: 4.55,
    width: 1.82,
    rotateY: Math.PI, // Game-ready GLB faces -Z; rotate 180deg so front faces +Z
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 6.4],
    spawnHeading: 0.0,
    paintPresets: COROLLA_PAINT_PRESETS,
    bodyPaintMats: ['body'],
    glassMats: ['d_glass', 'glass'],
    tailMats: ['emit_taillight', 'emit_brake'],
    headlightMats: ['emit_headlight', 'emit_fog'],
    chromeMats: ['chrome', 'int_chrome'],
    dashGlowMats: ['tex_gauges', 'tex_console'],
    khulnaPlateText: ['খুলনা মেট্রো-গ', '১২-৪৫৭৮'],
    khulnaPlatePos: { front: [0, 0.43, 2.27], rear: [0, 0.66, -2.27] },
    hasBuiltInSteeringWheel: true,
    isGameReadyCorolla: true,
    exhaustTip: [-0.434, 0.232, -2.120],
    exhaustTips: [{ pos: [-0.434, 0.232, -2.120], radius: 0.024, ringR: 0.030, pipe: false }],
    wheelNameRegex: /wheel|brakedisc/i,
    gearCount: 6,
    maxSpeed: 52.8,
    boostMaxSpeed: 56.5,
    engineForce: 17.5,
    engineBaseFreq: 38,
    engineRangeFreq: 135,
    hornFreqs: [440, 554],
    camBack: 5.5,
    camHeight: 2.15,
    hoodHeight: 1.28,
    hoodForward: 0.72,
    isBMW: false,
    doorRegexMap: {
      FL: /door_FL|doorglass_FL/i,
      FR: /door_FR|doorglass_FR/i,
      RL: /door_RL|doorglass_RL/i,
      RR: /door_RR|doorglass_RR/i,
    },
    soundProfile: 'sedan_i4',
  },
  {
    id: 'toyota_prius',
    name: 'Toyota Prius 2012',
    badge: 'TOYOTA PRIUS 2012',
    assetUrl: './assets/toyota_prius_game_ready.glb?v=4',
    targetLength: 4.48,
    width: 1.76,
    rotateY: Math.PI, // Game-ready GLB faces -Z; rotate 180deg so front faces +Z
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z + 0.8],
    spawnHeading: 0.0,
    paintPresets: PRIUS_PAINT_PRESETS,
    bodyPaintMats: ['Color.002'],
    glassMats: ['Windows.002'],
    tailMats: ['Brake.005', 'Light0041Mtl', 'Lightglass0031Mtl.002'],
    headlightMats: ['Headlight', 'Head_light.001'],
    reverseMats: ['Reverse.005'],
    chromeMats: ['Mirror.002', 'guong_trong.002'],
    dashGlowMats: ['Interiorbadge1Mtl'],
    khulnaPlateText: ['খুলনা মেট্রো-গ', '১৫-২০১২'],
    hasBuiltInSteeringWheel: true,
    isGameReadyPrius: true,
    exhaustTip: [-0.46, 0.235, -2.115],
    exhaustTips: [{ pos: [-0.46, 0.235, -2.115], radius: 0.022, ringR: 0.028, pipe: true, pipeLen: 0.24 }],
    gearCount: 6,
    maxSpeed: 50.0,
    boostMaxSpeed: 53.0,
    engineForce: 16.8,
    engineBaseFreq: 35,
    engineRangeFreq: 105,
    hornFreqs: [440, 554],
    camBack: 5.4,
    camHeight: 2.12,
    hoodHeight: 1.24,
    hoodForward: 0.72,
    isBMW: false,
    doorRegexMap: {
      FL: /^Door_FL$/i,
      FR: /^Door_FR$/i,
      RL: /^Door_RL$/i,
      RR: /^Door_RR$/i,
    },
    soundProfile: 'hybrid_ecvt',
  },
  {
    id: 'nissan_sunny',
    name: 'Nissan Sunny (N16) 2000',
    badge: 'NISSAN SUNNY N16 2000',
    assetUrl: './assets/nissan_sunny_game_ready.glb',
    targetLength: 4.50,
    width: 1.76,
    rotateY: Math.PI, // Game-ready GLB faces -Z; rotate 180 deg Y so it faces +Z in-game
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z - 4.8],
    spawnHeading: 0.0,
    groundOffset: 0.0,
    exhaustTip: [-0.448, 0.249, -2.147],
    exhaustTips: [{ pos: [-0.448, 0.249, -2.147], radius: 0.026, ringR: 0.033, pipe: false }],
    builtInSteeringNode: 'Steering_Wheel',
    paintPresets: NISSAN_SUNNY_PAINT_PRESETS,
    bodyPaintMats: ['Nissan_Metallic_Paint'],
    glassMats: ['Window_Tinted_Glass'],
    tailMats: ['emit_taillight', 'emit_brake'],
    headlightMats: ['emit_headlight', 'emit_fog'],
    chromeMats: ['Chrome_Polished'],
    dashGlowMats: ['tex_gauges', 'tex_console'],
    hasBuiltInSteeringWheel: true,
    wheelNameRegex: /^Wheel_(FL|FR|RL|RR)$/i,
    gearCount: 5,
    maxSpeed: 48.6,
    boostMaxSpeed: 51.5,
    engineForce: 15.8,
    engineBaseFreq: 40,
    engineRangeFreq: 132,
    hornFreqs: [430, 540],
    camBack: 5.4,
    camHeight: 2.12,
    hoodHeight: 1.24,
    hoodForward: 0.72,
    isBMW: false,
    hasNativeDoors: true,
    doorRegexMap: {
      FL: /^Door_FL$/i,
      FR: /^Door_FR$/i,
      RL: /^Door_RL$/i,
      RR: /^Door_RR$/i,
    },
    soundProfile: 'compact_i4',
  },
  {
    id: 'toyota_land_cruiser',
    name: 'Toyota Land Cruiser LC300 VXR',
    badge: 'TOYOTA LAND CRUISER LC300 VXR',
    assetUrl: './assets/toyota_land_cruiser_lc300.glb',
    targetLength: 5.00,
    width: 2.10,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.12, 0.01, TALTOLA_HOUSE_OFFSET.z + 12.2],
    spawnHeading: 0.0,
    groundOffset: 0.0,
    exhaustTip: [0.478, 0.445, -2.351],
    exhaustTips: [{ pos: [0.478, 0.445, -2.351], radius: 0.027, ringR: 0.034, pipe: false }],
    paintPresets: FORTUNER_PAINT_PRESETS,
    bodyPaintMats: ['CarPaint'],
    glassMats: ['ClearGlass', 'Light_glass'],
    tailMats: ['Light_Red_Back', 'Light_Red_Back_Lower', 'BackSpotLight'],
    headlightMats: ['SpotLight', 'LC300_Headlight_LED'],
    reverseMats: ['Light_White_Back'],
    chromeMats: ['Chrome', 'Mirror'],
    dashGlowMats: ['Screens', 'Buttons'],
    wheelNameRegex: /^polySurface109[6-9]_Wheel_0$|^Wheel_(FL|FR|RL|RR)$/i,
    wheelMatRegex: /^Wheel$/i,
    caliperNameRegex: /^polySurface(?:48[5-9]|49[129]|50[6-9]|51[6-9])_MetalBlack_0$/i,
    gearCount: 7,
    maxSpeed: 58.3,
    boostMaxSpeed: 62.5,
    engineForce: 20.5,
    engineBaseFreq: 30,
    engineRangeFreq: 122,
    hornFreqs: [360, 450],
    camBack: 6.1,
    camHeight: 2.55,
    hoodHeight: 1.52,
    hoodForward: 0.72,
    driverSideX: 0.421,
    hasBuiltInSteeringWheel: true,
    isBMW: false,
    doorGroupNames: { FL: 'FrontLeft_Door', FR: 'FrontRight_Door', RL: 'BackLeft_Door', RR: 'BackRight_Door' },
    soundProfile: 'suv_v6',
  },
  {
    id: 'toyota_fortuner',
    name: 'Toyota Fortuner 2021',
    badge: 'TOYOTA FORTUNER 2021',
    assetUrl: './assets/toyota_fortuner.glb',
    targetLength: 4.80,
    width: 1.90,
    rotateY: 0, // Raw Fortuner already faces +Z
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.15, 0.01, TALTOLA_HOUSE_OFFSET.z - 16.0],
    spawnHeading: 0.0,
    paintPresets: FORTUNER_PAINT_PRESETS,
    bodyPaintMats: ['carpaint'],
    clearGlassMats: ['windows_glass', 'glass_decal', 'Material_8'],
    tailMats: ['r_tailight', 'ind_tailighjt'],
    headlightMats: ['indicator_signal', 'indicator_arrow'],
    chromeMats: ['chrome', 'chrome_int', 'chrome_only'],
    dashGlowMats: ['decal_int'],
    rimMats: ['rim', 'material'],
    tireMats: ['tire', 'Material_18'],
    wheelNameRegex: /^WHEEL_(LF|RF|LR|RR)$/i,
    gearCount: 6,
    maxSpeed: 51.4,
    boostMaxSpeed: 55.0,
    engineForce: 17.8,
    engineBaseFreq: 28,
    engineRangeFreq: 110,
    hornFreqs: [360, 450],
    camBack: 5.8,
    camHeight: 2.42,
    hoodHeight: 1.54,
    hoodForward: 0.85,
    exhaustTip: [-0.455, 0.449, -2.230],
    exhaustTips: [{ pos: [-0.455, 0.449, -2.230], radius: 0.025, ringR: 0.032, pipe: false }],
    driverSideX: -0.375,
    hasBuiltInSteeringWheel: true,
    builtInSteeringNode: 'STEER_HR',
    isBMW: false,
    shadowOnlyExterior: true,
    doorGroupNames: {
      FL: 'Dummy003',
      FR: 'Dummy001',
      RL: 'Dummy005',
      RR: 'Dummy004',
    },
    soundProfile: 'suv_diesel',
  },
  {
    id: 'bd_police_escort_suv',
    name: 'BD Police VIP Escort SUV',
    badge: 'BANGLADESH POLICE VIP ESCORT',
    assetUrl: './assets/toyota_fortuner.glb',
    targetLength: 4.80,
    width: 1.92,
    rotateY: 0,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.35, 0.01, TALTOLA_HOUSE_OFFSET.z + 14.2],
    spawnHeading: 0.0,
    paintPresets: BD_POLICE_NAVY_PRESETS,
    bodyPaintMats: ['carpaint'],
    clearGlassMats: ['windows_glass', 'glass_decal', 'Material_8'],
    tailMats: ['r_tailight', 'ind_tailighjt'],
    headlightMats: ['indicator_signal', 'indicator_arrow'],
    chromeMats: ['chrome', 'chrome_int', 'chrome_only'],
    dashGlowMats: ['decal_int'],
    rimMats: ['rim', 'material'],
    tireMats: ['tire', 'Material_18'],
    wheelNameRegex: /^WHEEL_(LF|RF|LR|RR)$/i,
    doorGroupNames: { FL: 'Dummy003', FR: 'Dummy001', RL: 'Dummy005', RR: 'Dummy004' },
    hasBuiltInSteeringWheel: true,
    builtInSteeringNode: 'STEER_HR',
    driverSideX: -0.375,
    gearCount: 6,
    maxSpeed: 56.0,
    boostMaxSpeed: 60.0,
    engineForce: 21.0,
    engineBaseFreq: 32,
    engineRangeFreq: 120,
    hornFreqs: [465, 622],
    camBack: 5.8,
    camHeight: 2.38,
    hoodHeight: 1.46,
    hoodForward: 0.65,
    exhaustTip: [-0.47, 0.35, -2.32],
    exhaustTips: [{ pos: [-0.47, 0.35, -2.32], radius: 0.028, ringR: 0.036, pipe: true, pipeLen: 0.34, cngMuffler: true }],
    shadowOnlyExterior: true,
    isBMW: false,
    isPoliceUpgrade: true,
    soundProfile: 'suv_v6',
  },
  {
    id: 'bd_police_white_suv',
    name: 'BD Police White Escort SUV',
    badge: 'BD POLICE WHITE ESCORT SUV',
    assetUrl: './assets/honda_crv_2026.glb',
    targetLength: 4.70,
    width: 1.94,
    rotateY: -Math.PI / 2,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.35, 0.01, TALTOLA_HOUSE_OFFSET.z + 20.8],
    spawnHeading: 0.0,
    paintPresets: BD_POLICE_WHITE_PRESETS,
    bodyPaintMats: ['SlateGrayPearl [267389146]', 'SlateGrayPearl_sukima [268041987]'],
    chromeMats: [
      'CHROME_PARTS [267388767]',
      'CHROME_PARTS [267388833]',
      'CHROME_PARTS_emblem [267388771]',
      'CHROME_PARTS_emblem [267388813]',
    ],
    clearGlassMats: [
      'CLEAR_PARTS_window [267388821]',
      'CLEAR_PARTS_headlight [267388788]',
      'CLEAR_PARTS_fog [267388819]',
      'CLEAR_PARTS [267388826]',
    ],
    glassMats: ['DARK_GLASS [267388803]'],
    tailMats: [
      'RED_FFMX_HH_PMMA [267388796]',
      'RED_FFMX_HH_PMMA_UP [267388850]',
      'RED_FFMX_HH_PMMA_under [267388828]',
      'RED_PLASTIC [267388832]',
      'CLEAR_PARTS_rearlight [267388791]',
      'CLEAR_PARTS_rearlight_naka [267388805]',
      'CLEAR_PARTS_rearlight_line [268685601]',
      'CLEAR_PARTS_rearlight_2 [268686054]',
    ],
    reverseMats: ['WHITE_PLASTIC_H_130 [267388793]', 'WHITE_PLASTIC_naka [268685803]'],
    headlightMats: [
      'ALUMINUM_EVAPORATION_DIRECT [267388839]',
      'ALUMINUM_EVAPORATION_DIRECT_H_130 [267388794]',
      'CLEAR_PARTS_headlight_line [268296028]',
      'CLEAR_PARTS_headlight_naka [267388804]',
    ],
    plateMats: ['LICENSE_PLATE_ [267388834]'],
    khulnaPlateText: ['ঢাকা মেট্রো-ঘ', 'পুলিশ-০২'],
    rimMats: ['NH_547_MIRROR_wheel [267388770]', 'NH_892M_MIRROR [267388764]'],
    tireMats: ['TIRE_TREAD_SYMMETRY [267388760]', 'TIRE_TREAD_SYMMETRY_SIDE [267388759]'],
    wheelMatRegex: /^(TIRE_TREAD_SYMMETRY|TIRE_TREAD_SYMMETRY_SIDE)/i,
    caliperMatRegex: /^ALUMINIUM_EXT_BRAKE/i,
    hasBuiltInSteeringWheel: true,
    builtInSteeringTiltX: 0.36,
    driverSideX: -0.39,
    gearCount: 6,
    maxSpeed: 55.0,
    boostMaxSpeed: 59.0,
    engineForce: 22.5,
    engineBaseFreq: 32,
    engineRangeFreq: 118,
    hornFreqs: [465, 622],
    camBack: 5.5,
    camHeight: 2.15,
    hoodHeight: 1.24,
    hoodForward: 0.60,
    exhaustTip: [-0.63, 0.364, -2.17],
    exhaustTips: [{ pos: [-0.63, 0.364, -2.17], radius: 0.028, ringR: 0.036, pipe: true, pipeLen: 0.28, cngMuffler: true }],
    isBMW: false,
    isPoliceUpgrade: true,
    soundProfile: 'suv_diesel',
  },
  {
    id: 'bd_police_prado_vip',
    name: 'BD Govt Prado VIP (Flags)',
    badge: 'BANGLADESH GOVT PRADO VIP',
    assetUrl: './assets/toyota_land_cruiser_lc300.glb',
    targetLength: 5.00,
    width: 2.10,
    rotateY: 0,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.35, 0.01, TALTOLA_HOUSE_OFFSET.z + 27.4],
    spawnHeading: 0.0,
    paintPresets: BD_GOVT_PRADO_PRESETS,
    bodyPaintMats: ['CarPaint'],
    clearGlassMats: ['ClearGlass', 'Light_glass'],
    tailMats: ['Light_Red_Back', 'Light_Red_Back_Lower', 'GlassRed', 'BackSpotLight'],
    headlightMats: ['Front_Light', 'SpotLight', 'LC300_Headlight_LED'],
    reverseMats: ['Light_White_Back'],
    chromeMats: ['Chrome', 'Mirror'],
    dashGlowMats: ['Screens', 'Buttons'],
    rimMats: ['Metal_Grey'],
    tireMats: ['Wheel'],
    wheelNameRegex: /^polySurface109[6-9]_Wheel_0$|^Wheel_(FL|FR|RL|RR)$/i,
    wheelMatRegex: /^Wheel$/i,
    caliperNameRegex: /^polySurface(?:48[5-9]|49[129]|50[6-9]|51[6-9])_MetalBlack_0$/i,
    doorGroupNames: { FL: 'FrontLeft_Door', FR: 'FrontRight_Door', RL: 'BackLeft_Door', RR: 'BackRight_Door' },
    hasBuiltInSteeringWheel: true,
    driverSideX: 0.421,
    gearCount: 7,
    maxSpeed: 57.5,
    boostMaxSpeed: 61.5,
    engineForce: 21.0,
    engineBaseFreq: 30,
    engineRangeFreq: 122,
    hornFreqs: [380, 480],
    camBack: 6.0,
    camHeight: 2.45,
    hoodHeight: 1.50,
    hoodForward: 0.68,
    exhaustTip: [0.478, 0.425, -2.35],
    exhaustTips: [{ pos: [0.478, 0.425, -2.35], radius: 0.028, ringR: 0.036, pipe: true, pipeLen: 0.28 }],
    isBMW: false,
    isPoliceUpgrade: true,
    soundProfile: 'suv_v6',
  },
  {
    id: 'bd_police_camry_vip',
    name: 'BD VIP Escort Camry Sedan',
    badge: 'BD VIP ESCORT CAMRY SEDAN',
    assetUrl: './assets/toyota_corolla_game_ready.glb?v=4',
    targetLength: 4.55,
    width: 1.82,
    rotateY: Math.PI,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.35, 0.01, TALTOLA_HOUSE_OFFSET.z + 34.0],
    spawnHeading: 0.0,
    paintPresets: BD_GOVT_CAMRY_PRESETS,
    bodyPaintMats: ['body'],
    glassMats: ['glass', 'd_glass', 'bulb_glass_off', 'lamp_glass_bump'],
    chromeMats: ['chrome', 'chrome_bump', 'int_chrome'],
    plateMats: ['plate'],
    khulnaPlateText: ['ঢাকা মেট্রো-গ', 'ভিআইপি-০২'],
    dashGlowMats: ['tex_gauges', 'tex_console'],
    tailMats: ['r_glass', 'emit_taillight', 'emit_brake'],
    headlightMats: ['emit_headlight', 'emit_fog'],
    reverseMats: ['emit_reverse'],
    wheelNameRegex: /wheel|brakedisc/i,
    driverSideX: 0.395,
    isGameReadyCorolla: true,
    hasNativeDoors: true,
    hasBuiltInSteeringWheel: true,
    gearCount: 6,
    maxSpeed: 58.5,
    boostMaxSpeed: 62.5,
    engineForce: 21.0,
    engineBaseFreq: 34,
    engineRangeFreq: 132,
    hornFreqs: [410, 520],
    camBack: 5.5,
    camHeight: 2.15,
    hoodHeight: 1.22,
    hoodForward: 0.65,
    exhaustTip: [-0.434, 0.232, -2.120],
    exhaustTips: [{ pos: [-0.434, 0.232, -2.120], radius: 0.026, ringR: 0.034, pipe: true, pipeLen: 0.24 }],
    isBMW: false,
    isPoliceUpgrade: true,
    soundProfile: 'sedan_i4',
  },
  {
    id: 'toyota_hiace',
    name: 'Toyota HiAce 2005',
    badge: 'TOYOTA HIACE 2005',
    assetUrl: './assets/toyota_hiace.glb',
    targetLength: 4.85,
    width: 1.88,
    rotateY: -Math.PI / 2, // Raw HiAce grill faces +X; rotate -90 deg Y so it faces +Z
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.15, 0.01, TALTOLA_HOUSE_OFFSET.z - 28.0],
    spawnHeading: 0.0,
    paintPresets: HIACE_PAINT_PRESETS,
    bodyPaintMats: ['paint'],
    glassMats: ['glass', 'glass2'],
    tailMats: [],
    headlightMats: [],
    wheelNameRegex: /hiace_wheel/i,
    hasBuiltInSteeringWheel: true,
    driverSideX: 0.36,
    gearCount: 5,
    maxSpeed: 41.7,
    boostMaxSpeed: 44.5,
    engineForce: 14.5,
    engineBaseFreq: 30,
    engineRangeFreq: 102,
    hornFreqs: [390, 490],
    camBack: 6.1,
    camHeight: 2.55,
    hoodHeight: 1.58,
    hoodForward: 1.45,
    exhaustTip: [-0.60, 0.245, -2.405],
    exhaustTips: [{ pos: [-0.60, 0.245, -2.405], radius: 0.025, ringR: 0.032, pipe: true, pipeLen: 0.26 }],
    isBMW: false,
    doorSplitRegions: [
      { key: 'FL', side: 1, minAbsX: 0.66, minY: 0.32, maxY: 1.92, minZ: 0.72, maxZ: 1.92 },
      { key: 'FR', side: -1, minAbsX: 0.66, minY: 0.32, maxY: 1.92, minZ: 0.72, maxZ: 1.92 },
      { key: 'RL', side: 1, minAbsX: 0.66, minY: 0.32, maxY: 1.92, minZ: -0.82, maxZ: 0.72, sliding: true },
      { key: 'RR', side: -1, minAbsX: 0.66, minY: 0.32, maxY: 1.92, minZ: -0.82, maxZ: 0.72, sliding: true },
    ],
    soundProfile: 'van_diesel',
  },
  {
    id: 'toyota_townace',
    name: 'Toyota TownAce GL 2005',
    badge: 'TOYOTA TOWNACE GL 2005',
    assetUrl: './assets/toyota_townace.glb',
    targetLength: 4.50,
    width: 1.78,
    rotateY: 0, // Raw TownAce already faces +Z
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.18, 0.01, TALTOLA_HOUSE_OFFSET.z - 33.8],
    spawnHeading: 0.0,
    paintPresets: TOWNACE_PAINT_PRESETS,
    bodyPaintMats: ['Material'],
    glassMats: ['Material.004'],
    tailMats: ['Material.002'],
    headlightMats: ['Material.006'],
    useMapForEmissive: true,
    chromeMats: ['Material.005'],
    rimMats: ['Material.007'],
    tireMats: ['Material.009'],
    plateMats: ['Material.003'],
    khulnaPlateText: ['খুলনা মেট্রো-চ', '১১-৩২৯০'],
    driverSideX: -0.39,
    hasBuiltInSteeringWheel: false,
    wheelNameRegex: /^Cylinder(\.?\d+)?$/i,
    gearCount: 5,
    maxSpeed: 40.3,
    boostMaxSpeed: 43.0,
    engineForce: 14.0,
    engineBaseFreq: 34,
    engineRangeFreq: 108,
    hornFreqs: [400, 505],
    camBack: 5.8,
    camHeight: 2.42,
    hoodHeight: 1.52,
    hoodForward: 1.15,
    exhaustTip: [0.638, 0.332, -2.159],
    exhaustTips: [{ pos: [0.638, 0.332, -2.159], radius: 0.025, ringR: 0.032, pipe: false }],
    isBMW: false,
    soundProfile: 'van_petrol',
  },
  {
    id: 'bangladeshi_rickshaw_taltola',
    name: 'Bangladeshi Rickshaw',
    badge: 'BANGLADESHI RICKSHAW',
    assetUrl: './assets/bangladeshi_rickshaw.glb',
    targetLength: 2.44,
    width: 1.04,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.40, 0.01, TALTOLA_HOUSE_OFFSET.z - 48.2],
    spawnHeading: 0.0,
    paintPresets: RICKSHAW_PAINT_PRESETS,
    maxSpeed: 7.2,
    boostMaxSpeed: 9.5,
    engineForce: 9.2,
    camBack: 3.45,
    camHeight: 2.02,
    hoodHeight: 1.68,
    hoodForward: 0.14,
    isBMW: false,
    isRickshaw: true,
    soundProfile: 'pedal_rickshaw',
  },
  {
    id: 'bangladeshi_rickshaw_haji',
    name: 'Bangladeshi Rickshaw',
    badge: 'BANGLADESHI RICKSHAW',
    assetUrl: './assets/bangladeshi_rickshaw.glb',
    targetLength: 2.44,
    width: 1.04,
    rotateY: 0,
    spawnPos: [1.05, 0.01, 1.8],
    spawnHeading: 0.0,
    paintPresets: RICKSHAW_PAINT_PRESETS,
    maxSpeed: 7.2,
    boostMaxSpeed: 9.5,
    engineForce: 9.2,
    camBack: 3.45,
    camHeight: 2.02,
    hoodHeight: 1.68,
    hoodForward: 0.14,
    isBMW: false,
    isRickshaw: true,
    soundProfile: 'pedal_rickshaw',
  },
  {
    id: 'bike_125cc',
    name: '125cc Naked Sport',
    badge: '125CC NAKED MOTORCYCLE',
    assetUrl: './assets/bike_125cc.glb?v=3',
    targetLength: 2.08,
    width: 0.76,
    rotateY: 0,
    rotateX: 0.071,
    hideMats: ['ground'],
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.50, 0.006, TALTOLA_HOUSE_OFFSET.z - 1.2],
    spawnHeading: 0.0,
    paintPresets: BIKE_PAINT_PRESETS,
    maxSpeed: 27.78,
    boostMaxSpeed: 28.6,
    engineForce: 18.5,
    engineBaseFreq: 58,
    engineRangeFreq: 210,
    hornFreqs: [520, 660],
    camBack: 3.90,
    camHeight: 1.86,
    hoodHeight: 1.40,
    hoodForward: 0.10,
    exhaustTip: [-0.178, 0.378, -0.791],
    exhaustTips: [{ pos: [-0.178, 0.378, -0.791], radius: 0.020, ringR: 0.025, tiltX: 0.29, tiltY: 0.0 }],
    isBMW: false,
    isBike: true,
    bikeSportLean: true,
    bikeSplitMergedWheels: false,
    bikeRideLift: 0.036,
    bikeUniversalSusp: {
      frontSealY: 0.67,
      frontTripleY: 0.85,
      rearPivotZOff: 0.46,
      rearSwingTopY: 0.48,
      rearShockTopY: 0.72,
      rearMinX: -0.145,
      rearMaxX: 0.160,
    },
    bikeRig: {
      seat: [0, 0.935, -0.285],
      footL: [0.165, 0.425, 0.015],
      footR: [-0.165, 0.425, 0.015],
      steerPivot: [0, 1.02, 0.38],
      gripL: [0.250, 0.044, -0.127],
      gripR: [-0.250, 0.044, -0.127],
      headlight: { pos: [0, 0.914, 0.580], radius: 0.066, tiltX: -0.04, shape: 'round', innerRecessed: true },
      taillight: { pos: [0.004, 0.817, -0.902], width: 0.112, height: 0.038, innerRecessed: true },
      indicators: {
        front: [[-0.1445, 0.8824, 0.536], [0.1445, 0.8824, 0.536]],
        rear: [[-0.1432, 0.7240, -0.818], [0.1432, 0.7240, -0.818]],
      },
      frontDisc: { sideX: -0.047, radius: 0.122 },
      povEye: [0, 1.43, -0.08],
      povLook: [0, 0.94, 1.40],
    },
    gearCount: 5,
    soundProfile: 'bike_sport',
  },
  {
    id: 'honda_nxr_bros',
    name: 'Honda NXR Bros 2003',
    badge: 'HONDA NXR BROS 2003',
    assetUrl: './assets/honda_nxr_bros.glb',
    targetLength: 2.12,
    width: 0.82,
    rotateY: Math.PI,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.45, 0.01, TALTOLA_HOUSE_OFFSET.z - 44.9],
    spawnHeading: 0.0,
    paintPresets: BIKE_PAINT_PRESETS,
    bodyPaintMats: ['FairingGasTank'],
    maxSpeed: 30.56,
    boostMaxSpeed: 31.4,
    engineForce: 17.2,
    engineBaseFreq: 50,
    engineRangeFreq: 185,
    hornFreqs: [480, 610],
    camBack: 4.00,
    camHeight: 1.92,
    hoodHeight: 1.46,
    hoodForward: 0.08,
    exhaustTip: [-0.114, 0.805, -0.861],
    exhaustTips: [{ pos: [-0.114, 0.805, -0.861], radius: 0.019, ringR: 0.024, tiltX: 0.02, tiltY: 0.10 }],
    isBMW: false,
    isBike: true,
    bikeSportLean: false,
    bikeSplitMergedWheels: true,
    bikeRideLift: 0.044,
    bikeUniversalSusp: {
      frontSealY: 0.56,
      frontTripleY: 0.80,
      rearPivotZOff: 0.50,
      rearSwingTopY: 0.49,
      rearShockTopY: 0.73,
      rearMinX: -0.155,
      rearMaxX: 0.160,
    },
    bikeRig: {
      seat: [0, 1.045, -0.26],
      footL: [0.175, 0.420, 0.00],
      footR: [-0.175, 0.420, 0.00],
      steerPivot: [0, 1.04, 0.38],
      gripL: [0.335, 0.106, -0.160],
      gripR: [-0.335, 0.106, -0.160],
      headlight: { pos: [0, 0.987, 0.510], width: 0.104, height: 0.058, tiltX: -0.074, shape: 'rect', innerRecessed: true },
      taillight: { pos: [0, 0.946, -0.916], width: 0.132, height: 0.056, innerRecessed: true },
      indicators: {
        front: [[-0.1645, 1.0768, 0.400], [0.1645, 1.0768, 0.400]],
        rear: [[-0.1014, 0.9540, -0.890], [0.1014, 0.9540, -0.890]],
      },
      frontDisc: { sideX: -0.044, radius: 0.130 },
      povEye: [0, 1.46, -0.08],
      povLook: [0, 1.02, 1.45],
    },
    gearCount: 5,
    soundProfile: 'bike_dirt',
  },
  {
    id: 'pulsar_150',
    name: 'Bajaj Pulsar 150 Twin Disc',
    badge: 'BAJAJ PULSAR 150 TWIN DISC',
    assetUrl: './assets/pulsar.glb',
    targetLength: 2.06,
    width: 0.78,
    rotateY: 0,
    rotateX: 0,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.50, 0.006, TALTOLA_HOUSE_OFFSET.z - 4.8],
    spawnHeading: 0.0,
    paintPresets: BIKE_PAINT_PRESETS,
    bodyPaintMats: ['main_body'],
    clearGlassMats: ['ClearGlass'],
    smokedGlassMats: ['BlackGlass'],
    amberBulbMats: ['Indicator_Bulb_Yellow'],
    headlightMats: ['HeadLight'],
    tailMats: ['tail'],
    dashGlowMats: ['Instrumental_cluster'],
    plateMats: ['NumberPlate'],
    khulnaPlateText: ['খুলনা মেট্রো-ল', '১১-৪৭১৫'],
    tireMats: ['FrontTyre', 'FrontTyre.001', 'TyreRear', 'TyreRear.001'],
    chromeMats: ['Chrome', 'Chrome.001', 'SuspensionChrome', 'RearChrome', 'Exhaust_cap'],
    maxSpeed: 33.34,
    boostMaxSpeed: 34.4,
    engineForce: 19.8,
    engineBaseFreq: 56,
    engineRangeFreq: 215,
    hornFreqs: [510, 650],
    camBack: 3.90,
    camHeight: 1.86,
    hoodHeight: 1.40,
    hoodForward: 0.10,
    exhaustTip: [-0.241, 0.446, -0.800],
    exhaustTips: [{ pos: [-0.241, 0.446, -0.800], radius: 0.021, ringR: 0.027, tiltX: 0.04, tiltY: -0.14 }],
    isBMW: false,
    isBike: true,
    nativeBikeLights: true,
    bikeSportLean: true,
    bikeSplitMergedWheels: false,
    bikeAttachSteerExtraToAssembly: true,
    bikeRideLift: 0.036,
    bikeForkStanchionNode: 'Object_134',
    bikeForkSliderNodes: [
      'Object_30', 'Object_32',
      'Object_1014', 'Object_1016',
      'Object_1030', 'Object_1032', 'Object_1034', 'Object_1036', 'Object_1038', 'Object_1040',
      'Object_1042', 'Object_1044', 'Object_1046', 'Object_1048', 'Object_1050',
      'Object_1090', 'Object_1094', 'Object_1096', 'Object_1100', 'Object_1102', 'Object_1104',
      'Object_1106', 'Object_1108', 'Object_1110', 'Object_1114', 'Object_1116', 'Object_1118',
      'Object_1120', 'Object_1122', 'Object_1126', 'Object_1128', 'Object_1130', 'Object_1132',
      'Object_1134', 'Object_1136', 'Object_1166', 'Object_1168',
      'pasted__polySurface4389_582', 'pasted__Retopo_polySurface4421_581',
      'D_Cylinder_14', 'D_polySurface1149.001_15',
    ],
    bikeRearSwingarmConfig: {
      swingarmMeshName: 'Object_1020',
      nodeNames: [
        'Object_1011', 'Object_1012', 'Object_1018', 'Object_1020',
        'Object_1022', 'Object_1024', 'Object_1026',
      ],
      parentPrefixes: ['pasted__RearBreakCaliper'],
    },
    bikeRearShocksConfig: [
      {
        side: 'L',
        topAnchorNode: 'Object_947',
        botAnchorNode: 'Object_1142',
        upperNodes: ['Object_945', 'Object_949', 'Object_618'],
        springNodes: ['Object_1006', 'Object_5', 'Object_7', 'Object_9', 'Object_11', 'Object_13', 'Object_15'],
        lowerNodes: ['Object_1142', 'Object_1144'],
      },
      {
        side: 'R',
        topAnchorNode: 'Object_933',
        botAnchorNode: 'Object_1140',
        upperNodes: ['Object_935', 'Object_620'],
        springNodes: ['Object_1008', 'Object_18', 'Object_20', 'Object_22', 'Object_24', 'Object_26', 'Object_28'],
        lowerNodes: ['Object_1138', 'Object_1140'],
      },
    ],
    bikeWheelNodes: {
      front: 'front_wheel_579',
      rear: 'back_wheel_34',
      frontSteerExtra: ['pasted__polySurface4389_582', 'pasted__Retopo_polySurface4421_581', 'D_Cylinder_14', 'D_polySurface1149.001_15'],
      frontSteerAssemblyExtra: [
        'Object_168', 'Object_240', 'Object_242',
        'Object_562', 'Object_564',
        'Object_837', 'Object_568', 'Object_570', 'Object_164', 'Object_566',
      ],
    },
    bikeFrontSteerBounds: {
      minHandleY: 0.935,
      minHandleZ: 0.165,
      maxHandleZ: 0.46,
      minForkZ: 0.35,
      centerForkZ: 0.42,
    },
    bikeRig: {
      seat: [0, 0.925, -0.285],
      footL: [0.20, 0.415, -0.195],
      footR: [-0.20, 0.415, -0.195],
      steerPivot: [0, 1.00, 0.43],
      gripL: [0.305, 0.038, -0.217],
      gripR: [-0.305, 0.038, -0.217],
      headlight: {
        pos: [0.005, 0.842, 0.648],
        pilotL: [0.095, 0.916, 0.620],
        pilotR: [-0.086, 0.916, 0.620],
        beamZ: 0.055,
        nativeWolfEye: true,
      },
      taillight: {
        pos: [0.005, 0.868, -0.868],
        tiltX: -0.87,
        width: 0.106,
        height: 0.078,
        nativeTwinStrip: true,
      },
      frontDisc: { sideX: -0.065, radius: 0.141 },
      povEye: [0, 1.38, -0.10],
      povLook: [0, 0.90, 1.38],
    },
    gearCount: 5,
    soundProfile: 'bike_sport',
  },
  {
    id: 'honda_shadow_rs_2010',
    name: 'Honda Shadow RS 750',
    badge: 'HONDA SHADOW RS 2010',
    assetUrl: './assets/honda_shadow_rs_2010.glb',
    targetLength: 2.21,
    width: 0.88,
    rotateY: 0,
    rotateX: 0,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.50, 0.006, TALTOLA_HOUSE_OFFSET.z - 8.4],
    spawnHeading: 0.0,
    paintPresets: BIKE_PAINT_PRESETS,
    bodyPaintMats: ['Honda_Shadow_RS_2010_by_Alex_Ka'],
    clearGlassMats: ['spdglass'],
    headlightMats: ['headlight'],
    tailMats: ['brakelight'],
    tireMats: ['tire'],
    maxSpeed: 36.11,
    boostMaxSpeed: 38.0,
    engineForce: 19.2,
    engineBaseFreq: 40,
    engineRangeFreq: 165,
    hornFreqs: [440, 554],
    camBack: 4.10,
    camHeight: 1.88,
    hoodHeight: 1.32,
    hoodForward: 0.08,
    exhaustTip: [-0.223, 0.367, -0.965],
    exhaustTips: [{ pos: [-0.223, 0.367, -0.965], radius: 0.022, ringR: 0.028, tiltX: 0.02, tiltY: 0.0 }],
    isBMW: false,
    isBike: true,
    nativeBikeLights: true,
    bikeSportLean: false,
    bikeSplitMergedWheels: true,
    bikeSplitProfile: 'shadow_rs',
    bikeRideLift: 0.032,
    bikeUniversalSusp: {
      frontSealY: 0.65,
      frontTripleY: 0.83,
      rearPivotZOff: 0.52,
      rearSwingTopY: 0.44,
      rearShockTopY: 0.66,
      rearMinX: -0.155,
      rearMaxX: 0.165,
    },
    bikeRig: {
      seat: [0, 0.765, -0.32],
      footL: [0.22, 0.37, 0.06],
      footR: [-0.22, 0.37, 0.06],
      steerPivot: [0, 0.92, 0.413],
      gripL: [0.325, 0.106, -0.215],
      gripR: [-0.325, 0.106, -0.215],
      headlight: { pos: [0, 0.876, 0.534], radius: 0.065, beamZ: 0.04, nativeExternalLens: true },
      taillight: { pos: [0, 0.644, -1.086], width: 0.106, height: 0.051, nativeExternalLens: true },
      povEye: [0, 1.28, -0.14],
      povLook: [0, 0.88, 1.38],
    },
    gearCount: 5,
    soundProfile: 'bike_dirt',
  },
  {
    id: 'honda_concept_adventure',
    name: 'Honda Concept Adventure',
    badge: 'HONDA CONCEPT ADVENTURE',
    assetUrl: './assets/honda_concept_adventure.glb',
    targetLength: 2.20,
    width: 0.78,
    rotateY: Math.PI,
    rotateX: 0.00745,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.50, 0.006, TALTOLA_HOUSE_OFFSET.z - 12.0],
    spawnHeading: 0.0,
    paintPresets: BIKE_PAINT_PRESETS,
    maxSpeed: 38.89,
    boostMaxSpeed: 41.2,
    engineForce: 20.5,
    engineBaseFreq: 52,
    engineRangeFreq: 200,
    hornFreqs: [490, 620],
    camBack: 4.05,
    camHeight: 1.94,
    hoodHeight: 1.48,
    hoodForward: 0.08,
    exhaustTip: [-0.219, 0.556, -0.772],
    exhaustTips: [{ pos: [-0.219, 0.556, -0.772], radius: 0.021, ringR: 0.027, tiltX: 0.14, tiltY: -0.06 }],
    isBMW: false,
    isBike: true,
    nativeBikeLights: true,
    bikeSportLean: false,
    bikeSplitMergedWheels: true,
    bikeSplitProfile: 'concept_adventure',
    bikeRideLift: 0.042,
    bikeUniversalSusp: {
      frontSealY: 0.68,
      frontTripleY: 0.88,
      rearPivotZOff: 0.52,
      rearSwingTopY: 0.48,
      rearShockTopY: 0.72,
      rearMinX: -0.150,
      rearMaxX: 0.160,
      rearSkipRegex: /plane\.?004|plane\.?007|plane\.?008/i,
    },
    bikeRig: {
      seat: [0, 0.875, -0.32],
      footL: [0.18, 0.35, -0.05],
      footR: [-0.18, 0.35, -0.05],
      steerPivot: [0, 1.05, 0.372],
      gripL: [0.305, 0.108, -0.064],
      gripR: [-0.305, 0.108, -0.064],
      headlight: { pos: [0, 1.036, 0.659], width: 0.12, height: 0.09, beamZ: 0.06, nativeExternalLens: true },
      taillight: { pos: [0, 0.856, -0.945], width: 0.10, height: 0.04, nativeExternalLens: true },
      povEye: [0, 1.42, -0.10],
      povLook: [0, 1.06, 1.45],
    },
    gearCount: 6,
    soundProfile: 'bike_sport',
  },
  {
    id: 'suzuki_gsxr_600',
    name: 'Suzuki GSX-R600 (2017)',
    badge: 'SUZUKI GSX-R600',
    assetUrl: './assets/suzuki_gsxr_600.glb',
    targetLength: 2.04,
    width: 0.78,
    rotateY: 0,
    rotateX: 0,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.50, 0.006, TALTOLA_HOUSE_OFFSET.z + 5.8],
    spawnHeading: 0.0,
    paintPresets: GSXR_PAINT_PRESETS,
    bodyPaintMats: ['mat_livery_0_516_001'],
    headlightMats: ['mat_light516'],
    tireMats: ['mat_fronttyre001', 'mat_backtyre001'],
    rimMats: ['mat_rim516_001'],
    dashGlowMats: ['mat_gauge516'],
    chromeMats: ['mat_mirrorview'],
    maxSpeed: 52.0,
    boostMaxSpeed: 58.0,
    engineForce: 23.0,
    engineBaseFreq: 56,
    engineRangeFreq: 215,
    hornFreqs: [520, 660],
    camBack: 3.95,
    camHeight: 1.84,
    hoodHeight: 1.24,
    hoodForward: 0.12,
    exhaustTip: [-0.228, 0.678, -0.822],
    exhaustTips: [{ pos: [-0.228, 0.678, -0.822], radius: 0.022, ringR: 0.028, tiltX: 0.24, tiltY: -0.05 }],
    isBMW: false,
    isBike: true,
    nativeBikeLights: true,
    bikeSportLean: true,
    bikeSplitMergedWheels: true,
    bikeSplitProfile: 'gsxr_600',
    bikeRideLift: 0.028,
    bikeUniversalSusp: {
      frontSealY: 0.62,
      frontTripleY: 0.78,
      rearPivotZOff: 0.50,
      rearSwingTopY: 0.48,
      rearShockTopY: 0.68,
      rearMinX: -0.155,
      rearMaxX: 0.165,
    },
    bikeRig: {
      seat: [0, 0.805, -0.25],
      footL: [0.22, 0.39, -0.14],
      footR: [-0.22, 0.39, -0.14],
      steerPivot: [0, 0.87, 0.39],
      gripL: [0.281, -0.023, 0.054],
      gripR: [-0.287, -0.027, 0.070],
      headlight: { pos: [0, 0.79, 0.78], width: 0.16, height: 0.08, beamZ: 0.06, nativeExternalLens: true },
      taillight: { pos: [0, 0.921, -0.78], width: 0.12, height: 0.045, nativeExternalLens: true },
      povEye: [0, 1.24, -0.10],
      povLook: [0, 0.86, 1.38],
    },
    gearCount: 6,
    soundProfile: 'bike_sport',
  },
  {
    id: 'ktm_dirt_bike',
    name: 'KTM Enduro Dirt Bike',
    badge: 'KTM ENDURO DIRT BIKE',
    assetUrl: './assets/ktm_dirt_bike.glb',
    targetLength: 2.16,
    width: 0.88,
    rotateY: 0,
    rotateX: 0,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.50, 0.006, TALTOLA_HOUSE_OFFSET.z + 9.4],
    spawnHeading: 0.0,
    paintPresets: KTM_DIRT_PAINT_PRESETS,
    bodyPaintMats: ['Orange_Plastics', 'Fuel_Tank'],
    clearGlassMats: ['Glass'],
    tailMats: ['Red_Reflector'],
    rimMats: ['Rims'],
    tireMats: ['Rubber'],
    maxSpeed: 40.5,
    boostMaxSpeed: 44.0,
    engineForce: 23.0,
    engineBaseFreq: 52,
    engineRangeFreq: 190,
    hornFreqs: [520, 660],
    camBack: 4.1,
    camHeight: 1.92,
    hoodHeight: 1.38,
    hoodForward: 0.12,
    exhaustTip: [-0.125, 0.915, -0.825],
    exhaustTips: [{ pos: [-0.125, 0.915, -0.825], radius: 0.021, ringR: 0.027, tiltX: -0.10, tiltY: 0.0 }],
    isBMW: false,
    isBike: true,
    nativeBikeLights: true,
    bikeSportLean: false,
    bikeSplitMergedWheels: false,
    bikeSplitProfile: 'ktm_dirt',
    bikeRideLift: 0.048,
    bikeUniversalSusp: {
      frontSealY: 0.58,
      frontTripleY: 0.80,
      rearPivotZOff: 0.52,
      rearSwingTopY: 0.50,
      rearShockTopY: 0.76,
      rearMinX: -0.155,
      rearMaxX: 0.165,
    },
    bikeWheelNodes: {
      front: 'ktm_front_wheel',
      rear: 'ktm_rear_wheel',
      frontSteerExtra: ['ktm_front_steer', 'ktm_headlight'],
    },
    bikeAttachSteerExtraToAssembly: true,
    bikeFrontSteerBounds: { minHandleY: 99, minHandleZ: 99, maxHandleZ: -99, minForkZ: 99, centerForkZ: 99 },
    bikeRig: {
      seat: [0, 1.01, -0.18],
      footL: [0.205, 0.468, -0.172],
      footR: [-0.205, 0.468, -0.172],
      steerPivot: [0, 1.01, 0.34],
      gripL: [0.305, 0.184, -0.104],
      gripR: [-0.305, 0.183, -0.102],
      headlight: { pos: [0.002, 1.025, 0.465], width: 0.13, height: 0.11, beamZ: 0.05, nativeExternalLens: true },
      taillight: { pos: [0.005, 0.986, -0.917], width: 0.055, height: 0.025, nativeExternalLens: true },
      povEye: [0, 1.54, -0.02],
      povLook: [0, 1.06, 1.38],
    },
    gearCount: 6,
    soundProfile: 'bike_dirt',
  },
  {
    id: 'bangladeshi_cng',
    name: 'Bangladeshi CNG Auto',
    badge: 'BANGLADESHI CNG AUTO',
    assetUrl: './assets/bangladeshi_cng.glb',
    targetLength: 2.65,
    width: 1.32,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.35, 0.01, TALTOLA_HOUSE_OFFSET.z - 38.4],
    spawnHeading: 0.0,
    paintPresets: CNG_PAINT_PRESETS,
    glassMats: ['CNG_Glass'],
    hasBuiltInSteeringWheel: true,
    gearCount: 4,
    maxSpeed: 17.5,
    boostMaxSpeed: 19.2,
    engineForce: 12.8,
    engineBaseFreq: 42,
    engineRangeFreq: 95,
    hornFreqs: [460, 580],
    camBack: 3.65,
    camHeight: 1.92,
    hoodHeight: 1.48,
    hoodForward: 0.36,
    exhaustTip: [-0.235, 0.250, -1.165],
    exhaustTips: [{ pos: [-0.235, 0.250, -1.165], radius: 0.018, ringR: 0.023, tiltX: -0.08, pipe: true, pipeLen: 0.20, cngMuffler: true }],
    isBMW: false,
    isCNG: true,
    soundProfile: 'cng_putput',
  },
  {
    id: 'dowedo_autorickshaw',
    name: 'Dowedo Electric Auto-Rickshaw',
    badge: 'DOWEDO EASYBIKE EV',
    assetUrl: './assets/dowedo_autorickshaw.glb',
    targetLength: 2.846,
    width: 1.12,
    rotateY: 0,
    exactVertexBounds: true,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.35, 0.006, TALTOLA_HOUSE_OFFSET.z - 2.8],
    spawnHeading: 0.0,
    paintPresets: EASYBIKE_PAINT_PRESETS,
    bodyPaintMats: ['mat_red_paint'],
    clearGlassMats: ['mat_glass_clear'],
    headlightMats: ['mat_bulb_glow', 'mat_reflector'],
    tailMats: ['mat_red_light'],
    amberBulbMats: ['mat_amber_light'],
    hasBuiltInSteeringWheel: true,
    gearCount: 3,
    maxSpeed: 14.5,
    boostMaxSpeed: 17.5,
    engineForce: 14.8,
    engineBaseFreq: 95,
    engineRangeFreq: 210,
    hornFreqs: [520, 680],
    camBack: 3.45,
    camHeight: 1.88,
    hoodHeight: 1.36,
    hoodForward: 0.42,
    isBMW: false,
    isEasybike: true,
    soundProfile: 'easybike_ev',
  },
  {
    id: 'atlas_roadster_bicycle',
    name: 'Atlas Roadster Bicycle',
    badge: 'ATLAS ROADSTER BICYCLE',
    assetUrl: './assets/atlas_roadster_bicycle.glb?v=2',
    targetLength: 1.88,
    width: 0.63,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.50, 0.006, TALTOLA_HOUSE_OFFSET.z + 2.4],
    spawnHeading: 0.0,
    paintPresets: BICYCLE_PAINT_PRESETS,
    bodyPaintMats: ['Atlas_Frame_Black'],
    maxSpeed: 8.9,
    boostMaxSpeed: 11.5,
    engineForce: 10.5,
    camBack: 2.95,
    camHeight: 1.72,
    hoodHeight: 1.42,
    hoodForward: 0.14,
    isBMW: false,
    isRickshaw: true,
    isBicycle: true,
    soundProfile: 'pedal_bicycle',
  },
  {
    id: 'bangladeshi_cargo_van',
    name: 'Bangladeshi Cargo Van',
    badge: 'BANGLADESHI CARGO VAN',
    assetUrl: './assets/bangladeshi_cargo_van.glb',
    targetLength: 2.395,
    width: 1.042,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.40, 0.01, TALTOLA_HOUSE_OFFSET.z - 51.6],
    spawnHeading: 0.0,
    paintPresets: VAN_PAINT_PRESETS,
    maxSpeed: 6.7,
    boostMaxSpeed: 8.8,
    engineForce: 9.0,
    camBack: 3.55,
    camHeight: 2.02,
    hoodHeight: 1.62,
    hoodForward: 0.16,
    isBMW: false,
    isRickshaw: true,
    isVan: true,
    soundProfile: 'pedal_van',
  },
  {
    id: 'tata_2515',
    name: 'Tata LPT 2515 Truck',
    badge: 'TATA LPT 2515 (10-WHEELER)',
    assetUrl: './assets/tata_2515.glb',
    targetLength: 8.92,
    width: 2.45,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.00, 0.01, TALTOLA_HOUSE_OFFSET.z + 20.5],
    spawnHeading: 0.0,
    paintPresets: [
      { name: 'BD Highway Red', hex: '#b91c1c', trailerHex: '#1e3a8a' },
      { name: 'BD Emerald Green', hex: '#15803d', trailerHex: '#eab308' },
      { name: 'Tata Saffron', hex: '#d97706', trailerHex: '#1e293b' },
      { name: 'Highway Sky Blue', hex: '#0284c7', trailerHex: '#e2e8f0' },
      { name: 'Pearl White', hex: '#f8fafc', trailerHex: '#1e3a8a' },
    ],
    hasBuiltInSteeringWheel: true,
    gearCount: 6,
    maxSpeed: 24.4,
    boostMaxSpeed: 26.5,
    engineForce: 13.5,
    engineBaseFreq: 24,
    engineRangeFreq: 64,
    hornFreqs: [215, 275],
    camBack: 11.2,
    camHeight: 4.35,
    hoodHeight: 2.35,
    hoodForward: 3.15,
    exhaustTip: [-1.14, 3.537, 2.027],
    driverSideX: -0.58,
    isBMW: false,
    isTata2515: true,
    soundProfile: 'truck_diesel',
  },
  {
    id: 'hanif_bus',
    name: 'Hanif Enterprise AC Coach',
    badge: 'HANIF ENTERPRISE AC COACH',
    assetUrl: './assets/hanif_bus.glb',
    targetLength: 11.81,
    width: 2.59,
    rotateY: 0,
    spawnPos: [TALTOLA_HOUSE_OFFSET.x - 1.00, 0.01, TALTOLA_HOUSE_OFFSET.z + 33.5],
    spawnHeading: 0.0,
    paintPresets: [
      { name: 'Hanif AC Livery White', hex: '#ffffff' },
    ],
    bodyPaintMats: ['Bus_Body_Livery'],
    glassMats: ['Bus_Window_Glass'],
    clearGlassMats: ['Bus_Clear_Lens'],
    chromeMats: ['Bus_Chrome'],
    rimMats: ['Bus_Alloy_Rim'],
    tireMats: ['Bus_Tire_Rubber'],
    exhaustTip: [-0.781, 0.448, -5.902],
    exhaustTips: [
      { pos: [-0.716, 0.448, -5.902], radius: 0.036, ringR: 0.044, pipe: false },
      { pos: [-0.846, 0.448, -5.902], radius: 0.036, ringR: 0.044, pipe: false },
    ],
    hasBuiltInSteeringWheel: true,
    builtInSteeringNode: 'Bus_SteeringWheel',
    driverSideX: -0.66,
    gearCount: 6,
    maxSpeed: 34.5,
    boostMaxSpeed: 37.5,
    engineForce: 14.5,
    engineBaseFreq: 22,
    engineRangeFreq: 58,
    hornFreqs: [185, 232],
    camBack: 14.5,
    camHeight: 5.2,
    hoodHeight: 2.38,
    hoodForward: 5.45,
    isBMW: false,
    isBus: true,
    isGameReadyBus: true,
    soundProfile: 'truck_diesel',
  },
];

function createUnderbodyContactShadow(width, length) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Elliptical soft radial shadow contained cleanly inside the 128x256 canvas so edges fade to 0 alpha (no rectangular shadow strip!)
  ctx.save();
  ctx.translate(64, 128);
  ctx.scale(1, 2);
  const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 56);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(-64, -64, 128, 128);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.05, length * 0.99),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  );
  plane.rotation.x = -Math.PI * 0.5;
  plane.position.y = 0.006;
  plane.renderOrder = 2;
  return plane;
}

function splitMergedWheelMeshByQuadrant(mesh, q) {
  const srcGeom = mesh.geometry;
  const posAttr = srcGeom.attributes.position;
  const normAttr = srcGeom.attributes.normal;
  const uvAttr = srcGeom.attributes.uv;
  const indexAttr = srcGeom.index;

  const newIndices = [];
  const vertexMap = new Map();
  const newPositions = [];
  const newNormals = [];
  const newUVs = [];

  function addVertex(oldIdx) {
    if (vertexMap.has(oldIdx)) return vertexMap.get(oldIdx);
    const newIdx = newPositions.length / 3;
    vertexMap.set(oldIdx, newIdx);

    newPositions.push(
      posAttr.getX(oldIdx) - q.cx,
      posAttr.getY(oldIdx) - q.cy,
      posAttr.getZ(oldIdx) - q.cz,
    );
    if (normAttr) {
      newNormals.push(
        normAttr.getX(oldIdx),
        normAttr.getY(oldIdx),
        normAttr.getZ(oldIdx),
      );
    }
    if (uvAttr) {
      newUVs.push(uvAttr.getX(oldIdx), uvAttr.getY(oldIdx));
    }
    return newIdx;
  }

  const triCount = indexAttr ? indexAttr.count / 3 : posAttr.count / 3;
  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;

    const vx = posAttr.getX(i0);
    const vy = posAttr.getY(i0);
    const isLeft = vx > 285.7;
    const isFront = vy > -165.0;

    if (isLeft === (q.side === 1) && isFront === q.isFront) {
      newIndices.push(addVertex(i0), addVertex(i1), addVertex(i2));
    }
  }

  const subGeom = new THREE.BufferGeometry();
  subGeom.setAttribute('position', new THREE.Float32BufferAttribute(newPositions, 3));
  if (newNormals.length > 0) {
    subGeom.setAttribute('normal', new THREE.Float32BufferAttribute(newNormals, 3));
  } else {
    subGeom.computeVertexNormals();
  }
  if (newUVs.length > 0) {
    subGeom.setAttribute('uv', new THREE.Float32BufferAttribute(newUVs, 2));
  }
  subGeom.setIndex(newIndices);

  const subMesh = new THREE.Mesh(subGeom, mesh.material);
  subMesh.castShadow = true;
  subMesh.receiveShadow = true;
  return subMesh;
}

let _sharedCarbonFiberTex = null;
function getCarbonFiberTexture() {
  if (_sharedCarbonFiberTex) return _sharedCarbonFiberTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#15171c';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, x + 8, y + 8);
      if (alt) {
        g.addColorStop(0, '#2c313a');
        g.addColorStop(0.5, '#1d2026');
        g.addColorStop(1, '#111317');
      } else {
        g.addColorStop(0, '#101216');
        g.addColorStop(0.5, '#252932');
        g.addColorStop(1, '#161920');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 8, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = 4;
  _sharedCarbonFiberTex = tex;
  return tex;
}

function createScProjectExhaustMesh(posVec, glossList) {
  const grp = new THREE.Group();
  grp.name = 'CustomScProjectExhaust';
  // Sleek tapered titanium canister + woven carbon endcap + stainless spring clamps
  const tiMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c5ccd4'),
    metalness: 0.92,
    roughness: 0.22,
    clearcoat: 0.45,
    envMapIntensity: 1.9,
  });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: getCarbonFiberTexture(),
    color: new THREE.Color('#ffffff'),
    metalness: 0.16,
    roughness: 0.24,
    clearcoat: 0.85,
  });
  const burntTipMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#6b87c9'),
    metalness: 0.95,
    roughness: 0.16,
    clearcoat: 0.8,
  });
  const boreMat = new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.9, metalness: 0.2 });
  glossList.push(tiMat, carbonMat, burntTipMat);

  const linkPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 14), tiMat);
  linkPipe.rotation.x = Math.PI * 0.5;
  linkPipe.position.set(0, -0.025, 0.17);
  grp.add(linkPipe);

  const can = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.30, 18), tiMat);
  can.rotation.x = Math.PI * 0.5;
  grp.add(can);

  const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.049, 0.026, 18), carbonMat);
  strap.rotation.x = Math.PI * 0.5;
  strap.position.z = 0.03;
  grp.add(strap);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.068, 18), carbonMat);
  cap.rotation.x = Math.PI * 0.5;
  cap.position.z = -0.175;
  grp.add(cap);

  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.042, 16), burntTipMat);
  tip.rotation.x = Math.PI * 0.5;
  tip.position.z = -0.21;
  grp.add(tip);

  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.021, 14), boreMat);
  bore.rotation.y = Math.PI;
  bore.position.z = -0.232;
  grp.add(bore);
  const emitter = new THREE.Object3D();
  emitter.position.set(0, 0, -0.236);
  grp.add(emitter);
  grp.userData.emitter = emitter;

  const tx = posVec?.x ?? -0.21;
  const ty = Math.max(0.24, (posVec?.y ?? 0.38) - 0.064);
  const tz = (posVec?.z ?? -0.79) + 0.222;
  grp.position.set(tx, ty, tz);
  grp.rotation.x = 0.28; // Authentic upswept streetfighter canister angle (positive X tilts -Z rear tip upward)
  grp.rotation.y = 0.06;
  return grp;
}

/** Builds a detailed hollow chrome/steel exhaust nozzle (plus optional underbody tailpipe / CNG muffler) anchored at tipSpec.pos. */
function createExhaustMuzzleAssembly(tipSpec, mats, index = 0) {
  const grp = new THREE.Group();
  grp.name = `ExhaustMuzzle_${index}`;
  const rIn = tipSpec.radius || 0.022;
  const rOut = tipSpec.ringR || (rIn + 0.006);

  // Outer rolled stainless sleeve & front chamfer lip (sits cleanly over the pipe face with real 3D wall thickness)
  const sleeveLen = tipSpec.pipe ? 0.042 : 0.032;
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(rOut, rOut * 1.02, sleeveLen, 18, 1, true), mats.chrome);
  sleeve.rotation.x = Math.PI * 0.5;
  sleeve.position.z = tipSpec.pipe ? 0.015 : 0.007;
  grp.add(sleeve);

  const frontLip = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 18), mats.chrome);
  frontLip.rotation.y = Math.PI;
  frontLip.position.z = -0.009;
  grp.add(frontLip);

  // Recessed soot-black inner throat wall & back cap so the opening reads genuinely hollow from all rear angles
  const boreDepth = tipSpec.pipe ? 0.040 : 0.007;
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(rIn, rIn * 0.96, boreDepth, 16, 1, true), mats.soot);
  throat.rotation.x = Math.PI * 0.5;
  throat.position.z = -0.009 + boreDepth * 0.5;
  grp.add(throat);

  const boreCap = new THREE.Mesh(new THREE.CircleGeometry(rIn + 0.0005, 16), mats.soot);
  boreCap.rotation.y = Math.PI;
  boreCap.position.z = tipSpec.pipe ? (boreDepth - 0.012) : -0.0028;
  grp.add(boreCap);

  if (tipSpec.pipe) {
    const pLen = tipSpec.pipeLen || 0.24;
    const pRad = Math.max(0.014, rIn * 0.88);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(pRad, pRad, pLen, 12), mats.steel);
    pipe.rotation.x = Math.PI * 0.5;
    pipe.position.z = 0.02 + pLen * 0.5;
    grp.add(pipe);

    if (tipSpec.cngMuffler) {
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.20, 14), mats.steel);
      can.rotation.x = Math.PI * 0.5;
      can.position.set(0, 0.014, 0.16);
      grp.add(can);
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.08, 0.028), mats.steel);
      bracket.position.set(0, 0.056, 0.16);
      grp.add(bracket);
    }
  }

  const emitter = new THREE.Object3D();
  emitter.position.set(0, 0, -0.010);
  grp.add(emitter);

  if (Array.isArray(tipSpec.pos)) grp.position.set(...tipSpec.pos);
  if (tipSpec.tiltX) grp.rotation.x = tipSpec.tiltX;
  if (tipSpec.tiltY) grp.rotation.y = tipSpec.tiltY;
  return { grp, emitter };
}

function createFleetExhaustGroup(tips, glossyList) {
  const root = new THREE.Group();
  root.name = 'VehicleStockExhaustMuzzles';
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef4fc'),
    metalness: 0.96,
    roughness: 0.12,
    clearcoat: 0.75,
    envMapIntensity: 2.2,
    side: THREE.DoubleSide,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b4048'),
    metalness: 0.78,
    roughness: 0.42,
    envMapIntensity: 1.35,
  });
  const sootMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#07090d'),
    metalness: 0.15,
    roughness: 0.95,
    side: THREE.DoubleSide,
  });
  glossyList.push(chromeMat);

  const emitters = [];
  for (let i = 0; i < tips.length; i++) {
    const built = createExhaustMuzzleAssembly(tips[i], { chrome: chromeMat, steel: steelMat, soot: sootMat }, i);
    root.add(built.grp);
    emitters.push(built.emitter);
  }
  return { root, emitters };
}

function createCarAeroKit(box, glossList, accentList) {
  const grp = new THREE.Group();
  grp.name = 'CustomCarAeroKit';
  const sz = box.getSize(new THREE.Vector3());
  const min = box.min;
  const max = box.max;
  const w = Math.max(1.2, sz.x);

  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: getCarbonFiberTexture(),
    color: new THREE.Color('#ffffff'),
    metalness: 0.18,
    roughness: 0.20,
    clearcoat: 0.92,
  });
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x181b21, metalness: 0.85, roughness: 0.25 });
  const accentStripMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#dc2626'),
    metalness: 0.25,
    roughness: 0.20,
    clearcoat: 0.9,
  });
  const tiTipMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#7ca3f0'),
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.85,
  });
  glossList.push(carbonMat, accentStripMat, tiTipMat);
  accentList.push(accentStripMat);

  // 1. Carbon Front Lip Splitter + Red Pinstripe + Side Winglets
  const splitterGrp = new THREE.Group();
  splitterGrp.visible = false;
  const lipPlate = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.026, 0.22), carbonMat);
  lipPlate.position.set(0, Math.max(0.11, min.y + 0.125), max.z - 0.03);
  splitterGrp.add(lipPlate);
  const lipStripe = new THREE.Mesh(new THREE.BoxGeometry(w * 0.93, 0.010, 0.024), accentStripMat);
  lipStripe.position.set(0, lipPlate.position.y + 0.008, max.z + 0.072);
  splitterGrp.add(lipStripe);
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.085, 0.19), carbonMat);
    fin.position.set(sx * (w * 0.465), lipPlate.position.y + 0.042, max.z - 0.03);
    splitterGrp.add(fin);
  }
  grp.add(splitterGrp);

  // Sample rear deck/roof edge cleanly
  const wingZ = min.z + sz.z * 0.065;
  const wingY = Math.min(max.y - 0.02, Math.max(0.92, min.y + sz.y * 0.65));

  // 2. Low-Profile Carbon Ducktail Lip Spoiler
  const lipSpoilerGrp = new THREE.Group();
  lipSpoilerGrp.visible = false;
  const duckBlade = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.032, 0.12), carbonMat);
  duckBlade.rotation.x = -0.22;
  duckBlade.position.set(0, wingY + 0.018, wingZ - 0.01);
  lipSpoilerGrp.add(duckBlade);
  grp.add(lipSpoilerGrp);

  // 3. Aggressive Twin-Upright Carbon GT Wing
  const gtWingGrp = new THREE.Group();
  gtWingGrp.visible = false;
  const wingH = 0.19;
  const gtBlade = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.026, 0.24), carbonMat);
  gtBlade.position.set(0, wingY + wingH, wingZ - 0.02);
  gtBlade.rotation.x = 0.08;
  gtWingGrp.add(gtBlade);
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.022, wingH, 0.11), bracketMat);
    strut.position.set(sx * (w * 0.24), wingY + wingH * 0.5, wingZ - 0.01);
    gtWingGrp.add(strut);
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.14, 0.28), carbonMat);
    endplate.position.set(sx * (w * 0.43), wingY + wingH, wingZ - 0.02);
    gtWingGrp.add(endplate);
    const plateAccent = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.022, 0.24), accentStripMat);
    plateAccent.position.set(sx * (w * 0.431), wingY + wingH - 0.04, wingZ - 0.02);
    gtWingGrp.add(plateAccent);
  }
  grp.add(gtWingGrp);

  // 4. Dual Burnt-Titanium Exhaust Tips
  const dualExGrp = new THREE.Group();
  dualExGrp.visible = false;
  const dualExEmitters = [];
  const boreMat = new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.95, metalness: 0.18, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) {
    for (const pairOff of [-0.055, 0.055]) {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.042, 0.14, 14, 1, true), tiTipMat);
      tip.rotation.x = Math.PI * 0.5;
      tip.position.set(sx * (w * 0.30) + pairOff, Math.max(0.22, min.y + 0.24), min.z + 0.03);
      dualExGrp.add(tip);
      const throat = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.06, 12, 1, true), boreMat);
      throat.rotation.x = Math.PI * 0.5;
      throat.position.set(tip.position.x, tip.position.y, tip.position.z - 0.04);
      dualExGrp.add(throat);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.034, 12), boreMat);
      hole.rotation.y = Math.PI;
      hole.position.set(tip.position.x, tip.position.y, tip.position.z - 0.02);
      dualExGrp.add(hole);
      const lip = new THREE.Mesh(new THREE.RingGeometry(0.034, 0.040, 14), tiTipMat);
      lip.rotation.y = Math.PI;
      lip.position.set(tip.position.x, tip.position.y, tip.position.z - 0.071);
      dualExGrp.add(lip);
      const em = new THREE.Object3D();
      em.position.set(tip.position.x, tip.position.y, tip.position.z - 0.075);
      dualExGrp.add(em);
      dualExEmitters.push(em);
    }
  }
  grp.add(dualExGrp);

  return {
    grp,
    splitterGrp,
    lipSpoilerGrp,
    gtWingGrp,
    dualExGrp,
    dualExEmitters,
    reanchorRearDeck(deckY, deckZ) {
      lipSpoilerGrp.position.y = deckY - wingY;
      lipSpoilerGrp.position.z = deckZ - wingZ;
      gtWingGrp.position.y = deckY - wingY;
      gtWingGrp.position.z = deckZ - wingZ;
    },
  };
}

let _autoFlakeNormalTex = null;
function getAutoFlakeNormalMap() {
  if (_autoFlakeNormalTex) return _autoFlakeNormalTex;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const h1 = (((x * 73856093) ^ (y * 19349663) ^ 0x9e3779b9) >>> 0) % 256;
      const h2 = (((x * 83492791) ^ (y * 2971215073) ^ 0x517cc1b7) >>> 0) % 256;
      data[idx] = 114 + ((h1 % 29) | 0);
      data[idx + 1] = 114 + ((h2 % 29) | 0);
      data[idx + 2] = 252;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.needsUpdate = true;
  _autoFlakeNormalTex = tex;
  return tex;
}

const _paintGradeHsl = { h: 0, s: 0, l: 0 };
const _paintGradeRgb = { r: 0, g: 0, b: 0 };
function applyGradedAutomotiveColor(targetColor, hex, finish = 'gloss', keepRawWhite = false) {
  targetColor.set(hex);
  if (keepRawWhite) return targetColor;
  targetColor.getRGB(_paintGradeRgb, THREE.SRGBColorSpace);
  const chroma = Math.max(_paintGradeRgb.r, _paintGradeRgb.g, _paintGradeRgb.b)
    - Math.min(_paintGradeRgb.r, _paintGradeRgb.g, _paintGradeRgb.b);
  targetColor.getHSL(_paintGradeHsl, THREE.SRGBColorSpace);
  let { h, s, l } = _paintGradeHsl;
  const isNeutralTone = chroma < 0.12;
  if (finish === 'chrome') {
    s = isNeutralTone ? Math.min(0.06, s * 0.25) : Math.min(0.40, s * 0.40);
    l = l < 0.22 ? Math.max(0.28, l * 1.45) : THREE.MathUtils.clamp(l, 0.50, 0.88);
  } else if (finish === 'matte' || finish === 'satin') {
    if (isNeutralTone) {
      if (l > 0.78) s = Math.min(s, 0.12);
      l = l > 0.72
        ? THREE.MathUtils.clamp(l * 0.90, 0.04, 0.82)
        : THREE.MathUtils.clamp(l * 0.92, 0.04, 0.68);
    } else {
      s = Math.min(0.82, s * 0.86);
      l = THREE.MathUtils.clamp(l * 0.88, 0.05, 0.60);
    }
  } else {
    const isMetal = finish === 'metallic' || finish === 'pearl';
    if (isNeutralTone) {
      if (l > 0.78) s = Math.min(s, 0.10);
      l = l > 0.72
        ? THREE.MathUtils.clamp(l * 0.96, 0.04, 0.90)
        : THREE.MathUtils.clamp(l * 0.95, 0.04, 0.72);
    } else {
      // Preserve authentic OEM color luminance & rich balanced saturation (no 0.72x crush or toy neon oversaturation)
      s = Math.min(0.86, s * 0.96);
      const scale = isMetal ? 0.94 : 0.92;
      l = l < 0.18 ? Math.max(0.042, l * 0.94) : THREE.MathUtils.clamp(l * scale, 0.05, isMetal ? 0.64 : 0.62);
    }
  }
  targetColor.setHSL(h, s, l, THREE.SRGBColorSpace);
  return targetColor;
}

function createBodyMaterial(source, colorHex) {
  const baseColor = source.map
    ? (source.color ? source.color.clone() : new THREE.Color('#ffffff'))
    : applyGradedAutomotiveColor(new THREE.Color(), colorHex, 'gloss', false);
  const mat = new THREE.MeshPhysicalMaterial({
    name: source.name,
    color: baseColor,
    map: source.map || null,
    normalMap: source.normalMap || null,
    normalScale: source.normalScale ? source.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: source.roughnessMap || null,
    metalnessMap: source.metalnessMap || null,
    aoMap: source.aoMap || null,
    side: source.side,
    transparent: source.transparent,
    opacity: source.opacity,
    alphaTest: source.alphaTest,
    metalness: source.metalnessMap ? 1.0 : 0.16,
    roughness: source.roughnessMap ? 1.0 : 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    ior: 1.50,
    reflectivity: 0.92,
    envMapIntensity: 1.25,
  });
  mat.userData.origMap = mat.map || null;
  mat.userData.origNormalMap = mat.normalMap || null;
  mat.userData.origNormalScale = mat.normalScale ? mat.normalScale.clone() : new THREE.Vector2(1, 1);
  mat.userData.origRoughMap = mat.roughnessMap || null;
  mat.userData.origMetalMap = mat.metalnessMap || null;
  mat.userData.envMapScale = 0.82;
  mat.userData.clearcoatCap = 1.0;
  if (mat.map) mat.map.anisotropy = 8;
  if (mat.normalMap) mat.normalMap.anisotropy = 8;
  return mat;
}

function createWheelMaterial(source, colorHex = '#d8ebff') {
  const mat = new THREE.MeshStandardMaterial({
    name: source.name,
    color: new THREE.Color(colorHex),
    map: source.map || null,
    normalMap: source.normalMap || null,
    side: THREE.FrontSide,
    metalness: 0.86,
    roughness: 0.20,
    envMapIntensity: 1.25,
  });
  mat.userData.envMapScale = 0.94;
  return mat;
}

function ensureIndexedForBatch(geom) {
  if (geom.index) return geom;
  const count = geom.attributes.position?.count || 0;
  const idx = count > 65535 ? new Uint32Array(count) : new Uint16Array(count);
  for (let i = 0; i < count; i++) idx[i] = i;
  geom.setIndex(new THREE.BufferAttribute(idx, 1));
  return geom;
}

function toFloat32Attr(attr) {
  if (!attr) return null;
  if (attr.array instanceof Float32Array && !attr.normalized) return attr.clone();
  const itemSize = attr.itemSize;
  const count = attr.count;
  const out = new Float32Array(count * itemSize);
  for (let i = 0; i < count; i++) {
    out[i * itemSize] = attr.getX(i);
    if (itemSize >= 2) out[i * itemSize + 1] = attr.getY(i);
    if (itemSize >= 3) out[i * itemSize + 2] = attr.getZ(i);
    if (itemSize >= 4) out[i * itemSize + 3] = attr.getW(i);
  }
  return new THREE.BufferAttribute(out, itemSize, false);
}

function batchStaticCarMeshes(orientedWrapper, skipMeshesSet) {
  orientedWrapper.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
  const mat4 = new THREE.Matrix4();
  const buckets = new Map();
  const skipGeos = new Set();
  for (const m of skipMeshesSet) {
    if (m?.geometry) skipGeos.add(m.geometry);
  }

  orientedWrapper.traverse((child) => {
    if (!child.isMesh || !child.visible || child.isSkinnedMesh) return;
    let visCur = child.parent;
    while (visCur && visCur !== orientedWrapper) {
      if (!visCur.visible) return;
      visCur = visCur.parent;
    }
    if (orientedWrapper.visible === false) return;
    if (skipMeshesSet.has(child) || Array.isArray(child.material) || !child.material) return;
    const mat = child.material;
    const src = child.geometry;
    if (!src || !src.attributes?.position) return;

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', toFloat32Attr(src.attributes.position));
    if (src.attributes.normal) g.setAttribute('normal', toFloat32Attr(src.attributes.normal));
    if (src.attributes.uv) g.setAttribute('uv', toFloat32Attr(src.attributes.uv));
    if (mat.vertexColors && src.attributes.color) {
      g.setAttribute('color', toFloat32Attr(src.attributes.color));
    }
    if (src.index) g.setIndex(src.index.clone());
    if (!g.attributes.normal) g.computeVertexNormals();

    mat4.multiplyMatrices(invRoot, child.matrixWorld);
    g.applyMatrix4(mat4);
    if (mat4.determinant() < 0) {
      ensureIndexedForBatch(g);
      const idx = g.index;
      for (let i = 0; i < idx.count; i += 3) {
        const b = idx.getX(i + 1);
        const c = idx.getX(i + 2);
        idx.setX(i + 1, c);
        idx.setX(i + 2, b);
      }
      idx.needsUpdate = true;
    }

    const attrKey = `${Boolean(g.attributes.uv)}|${Boolean(mat.vertexColors && g.attributes.color)}`;
    const bucketKey = `${mat.uuid}|${child.castShadow}|${child.receiveShadow}|${child.renderOrder}|${attrKey}`;
    let b = buckets.get(bucketKey);
    if (!b) {
      b = { mat, cast: child.castShadow, receive: child.receiveShadow, order: child.renderOrder, meshes: [], geoms: [] };
      buckets.set(bucketKey, b);
    }
    b.meshes.push(child);
    b.geoms.push(g);
  });

  const staticGroup = new THREE.Group();
  staticGroup.name = 'CarStaticBatched';
  staticGroup.matrixAutoUpdate = false;
  staticGroup.updateMatrix();
  orientedWrapper.add(staticGroup);

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) {
      for (const g of b.geoms) g.dispose();
      b.meshes[0].matrixAutoUpdate = false;
      b.meshes[0].updateMatrix();
      continue;
    }
    const hasAnyIndex = b.geoms.some((geom) => Boolean(geom.index));
    if (hasAnyIndex) {
      for (const geom of b.geoms) ensureIndexedForBatch(geom);
    }
    const merged = mergeGeometries(b.geoms, false);
    for (const g of b.geoms) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.renderOrder = b.order;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    for (const old of b.meshes) {
      old.removeFromParent();
      if (old.geometry && !skipMeshesSet.has(old) && !skipGeos.has(old.geometry)) {
        old.geometry.dispose?.();
      }
    }
    staticGroup.add(mesh);
  }
}

function createCarShadowProxy(orientedWrapper) {
  orientedWrapper.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(orientedWrapper);
  const sz = box.getSize(new THREE.Vector3());
  const ct = box.getCenter(new THREE.Vector3());
  const invRoot = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
  const minLocal = box.min.clone().applyMatrix4(invRoot);
  ct.applyMatrix4(invRoot);

  const w = Math.max(0.55, sz.x * 0.90);
  const h = Math.max(0.65, sz.y * 0.92);
  const l = Math.max(1.4, sz.z * 0.90);

  const lower = new THREE.BoxGeometry(w, h * 0.44, l);
  lower.translate(ct.x, minLocal.y + h * 0.24, ct.z);
  const upper = new THREE.BoxGeometry(w * 0.84, h * 0.42, l * 0.54);
  upper.translate(ct.x, minLocal.y + h * 0.66, ct.z - l * 0.04);
  const proxyGeo = mergeGeometries([lower, upper], false);
  lower.dispose();
  upper.dispose();

  const proxyMat = new THREE.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    side: THREE.FrontSide,
    shadowSide: THREE.FrontSide,
  });
  const proxyMesh = new THREE.Mesh(proxyGeo, proxyMat);
  proxyMesh.name = 'CarShadowProxy';
  proxyMesh.castShadow = false;
  proxyMesh.receiveShadow = false;
  proxyMesh.matrixAutoUpdate = false;
  proxyMesh.updateMatrix();
  return proxyMesh;
}

/**
 * Automatically groups named wheel meshes (e.g. Toyota Corolla e180_wheel* & e180_brakedisc_*)
 * into 4 steering/spinning pivots (FL, FR, RL, RR) in normalized car space (+Z forward, +Y up).
 */
function rigGenericCarWheels(orientedWrapper, wheelRegex, wheelMatRegex = null, caliperMatRegex = null, caliperNameRegex = null) {
  if (!wheelRegex && !wheelMatRegex) return { wheels: [], wheelRadius: 0.34 };
  orientedWrapper.updateMatrixWorld(true);

  const hasCaliperMat = (obj) => {
    if (caliperNameRegex && caliperNameRegex.test(obj?.name || '')) return true;
    if (!caliperMatRegex || !obj?.material) return false;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    return mats.some((m) => caliperMatRegex.test(m?.name || ''));
  };

  const wheelMeshes = [];
  const allNonSkinned = [];
  orientedWrapper.traverse((child) => {
    if (!child.isMesh) return;
    if (hasCaliperMat(child)) return;
    if (!child.isSkinnedMesh) allNonSkinned.push(child);
    let matched = false;
    if (wheelRegex) {
      let cur = child;
      while (cur && cur !== orientedWrapper) {
        if (wheelRegex.test(cur.name || '')) {
          matched = true;
          break;
        }
        cur = cur.parent;
      }
    }
    if (!matched && wheelMatRegex && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      matched = mats.some((m) => wheelMatRegex.test(m?.name || ''));
    }
    if (matched) wheelMeshes.push(child);
  });

  if (wheelMeshes.length === 0) return { wheels: [], wheelRadius: 0.34 };

  const buckets = {
    FL: { isFront: true, meshes: [], box: new THREE.Box3() },
    FR: { isFront: true, meshes: [], box: new THREE.Box3() },
    RL: { isFront: false, meshes: [], box: new THREE.Box3() },
    RR: { isFront: false, meshes: [], box: new THREE.Box3() },
  };

  const tmpBox = new THREE.Box3();
  const tmpCenter = new THREE.Vector3();
  const tmpSize = new THREE.Vector3();
  const invWrapper = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
  const matchedSet = new Set();

  for (const mesh of wheelMeshes) {
    tmpBox.setFromObject(mesh);
    if (tmpBox.isEmpty()) continue;
    tmpBox.applyMatrix4(invWrapper);
    tmpBox.getCenter(tmpCenter);
    tmpBox.getSize(tmpSize);
    if (tmpCenter.y > 0.85) continue;

    // Split merged symmetric L+R axle or 4-quadrant FL/FR/RL/RR wheel meshes cleanly into individual spinning wheels
    if (Math.abs(tmpCenter.x) < 0.35 && tmpSize.x > 1.0 && !Array.isArray(mesh.material)) {
      const splitQuad = tmpSize.z > 1.8 && Math.abs(tmpCenter.z) < 0.45;
      const zones = splitQuad
        ? [
            { key: 'FL', renderOrder: 0, preserveShadow: true, material: mesh.material, test: (c) => c.x >= 0 && c.z >= 0 },
            { key: 'FR', renderOrder: 0, preserveShadow: true, material: mesh.material, test: (c) => c.x < 0 && c.z >= 0 },
            { key: 'RL', renderOrder: 0, preserveShadow: true, material: mesh.material, test: (c) => c.x >= 0 && c.z < 0 },
            { key: 'RR', renderOrder: 0, preserveShadow: true, material: mesh.material, test: (c) => c.x < 0 && c.z < 0 },
          ]
        : [
            { key: 'L', renderOrder: 0, preserveShadow: true, material: mesh.material, test: (c) => c.x >= 0 },
            { key: 'R', renderOrder: 0, preserveShadow: true, material: mesh.material, test: (c) => c.x < 0 },
          ];
      const splitParts = splitMeshByTriangleZones(mesh, invWrapper, zones);
      for (const part of splitParts) {
        part.updateMatrixWorld(true);
        tmpBox.setFromObject(part);
        if (tmpBox.isEmpty()) continue;
        tmpBox.applyMatrix4(invWrapper);
        tmpBox.getCenter(tmpCenter);
        if (Math.abs(tmpCenter.x) < 0.35) continue;
        const isFront = tmpCenter.z >= 0;
        const isLeft = tmpCenter.x >= 0;
        const key = (isFront ? 'F' : 'R') + (isLeft ? 'L' : 'R');
        buckets[key].meshes.push(part);
        buckets[key].box.union(tmpBox);
        matchedSet.add(part);
      }
      continue;
    }

    if (Math.abs(tmpCenter.x) < 0.35) continue;

    const isFront = tmpCenter.z >= 0;
    const isLeft = tmpCenter.x >= 0;
    const key = (isFront ? 'F' : 'R') + (isLeft ? 'L' : 'R');
    buckets[key].meshes.push(mesh);
    buckets[key].box.union(tmpBox);
    matchedSet.add(mesh);
  }

  // When matching by tire material (e.g. Alphard), capture inner chrome alloy rim, center cap, lug nuts & brake disc
  if (wheelMatRegex) {
    const centers = {};
    for (const [k, b] of Object.entries(buckets)) {
      if (b.meshes.length > 0) centers[k] = b.box.getCenter(new THREE.Vector3());
    }
    for (const mesh of allNonSkinned) {
      if (!mesh.visible || matchedSet.has(mesh)) continue;
      const mName = Array.isArray(mesh.material) ? (mesh.material[0]?.name || '') : (mesh.material?.name || '');
      if (mName === 'C_089' || /^Shared_000_guril_gure/i.test(mName)) continue;
      tmpBox.setFromObject(mesh);
      if (tmpBox.isEmpty()) continue;
      tmpBox.applyMatrix4(invWrapper);
      tmpBox.getCenter(tmpCenter);
      tmpBox.getSize(tmpSize);
      if (Math.max(tmpSize.x, tmpSize.y, tmpSize.z) > 0.72) continue;
      for (const [k, wc] of Object.entries(centers)) {
        if (Math.abs(tmpCenter.x - wc.x) < 0.21 && Math.abs(tmpCenter.y - wc.y) < 0.26 && Math.abs(tmpCenter.z - wc.z) < 0.14) {
          buckets[k].meshes.push(mesh);
          matchedSet.add(mesh);
          break;
        }
      }
    }
  }

  const builtWheels = [];
  let radiusSum = 0;
  let radiusCount = 0;
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  for (const b of Object.values(buckets)) {
    if (b.meshes.length === 0) continue;
    const center = b.box.getCenter(new THREE.Vector3());
    b.box.getSize(tmpSize);
    const wheelR = THREE.MathUtils.clamp(tmpSize.y * 0.5, 0.26, 0.48);
    radiusSum += wheelR;
    radiusCount++;

    const steerPivot = new THREE.Group();
    steerPivot.position.copy(center);
    orientedWrapper.add(steerPivot);

    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);
    orientedWrapper.updateMatrixWorld(true);

    for (const mesh of b.meshes) {
      if (mesh.isSkinnedMesh) {
        // Convert SkinnedMesh wheel (e.g. HiAce) into a safe rigid Mesh at the exact world matrix so it spins without SkinnedMesh errors!
        mesh.updateMatrixWorld(true);
        const rigid = new THREE.Mesh(mesh.geometry, mesh.material);
        rigid.castShadow = mesh.castShadow;
        rigid.receiveShadow = mesh.receiveShadow;
        mesh.matrixWorld.decompose(tmpPos, tmpQuat, tmpScale);
        rigid.position.copy(tmpPos);
        rigid.quaternion.copy(tmpQuat);
        rigid.scale.copy(tmpScale);
        rigid.updateMatrixWorld(true);
        spinPivot.attach(rigid);
        mesh.visible = false;
      } else {
        spinPivot.attach(mesh);
      }
    }

    if (spinPivot.children.length > 1) {
      batchStaticCarMeshes(spinPivot, new Set());
    }

    builtWheels.push({
      wheelRoot: steerPivot,
      spinGroup: spinPivot,
      isFront: b.isFront,
      steerAxis: 'y',
      spinAxis: 'x',
    });
  }

  return {
    wheels: builtWheels,
    wheelRadius: radiusCount > 0 ? radiusSum / radiusCount : 0.34,
  };
}

function isBikeTireMesh(ch, config) {
  const mName = Array.isArray(ch.material) ? (ch.material[0]?.name || '') : (ch.material?.name || '');
  if (config.bikeSplitProfile === 'concept_adventure') {
    const pNorm = String(ch.parent?.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
    const cNorm = String(ch.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
    return pNorm === 'plane001' || cNorm.startsWith('plane001');
  }
  if (config.bikeSplitProfile === 'shadow_rs') {
    return /^tire$/i.test(mName);
  }
  if (config.bikeSplitProfile === 'gsxr_600') {
    return /^mat_(front|back)tyre001$/i.test(mName);
  }
  return /TireMat/i.test(mName);
}

function getBikeNodeNormName(ch) {
  const own = String(ch.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const par = String(ch.parent?.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  return `${par} ${own}`;
}

/**
 * Splits a list of triangle indices into topological connected components (islands)
 * in wrapper coordinates so cables and cowls are never sliced mid-triangle during steering.
 */
function computeBikeMeshIslands(posAttr, indexAttr, toWrapper, triList) {
  if (!triList.length) return [];
  const nVerts = posAttr.count;
  const worldPos = new Float32Array(nVerts * 3);
  const visited = new Uint8Array(nVerts);
  const vertParent = new Int32Array(nVerts);
  const posKeyMap = new Map();
  const v = new THREE.Vector3();

  for (let k = 0; k < triList.length; k++) {
    const t = triList[k];
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
    for (const idx of [i0, i1, i2]) {
      if (visited[idx]) continue;
      visited[idx] = 1;
      v.fromBufferAttribute(posAttr, idx).applyMatrix4(toWrapper);
      worldPos[idx * 3] = v.x;
      worldPos[idx * 3 + 1] = v.y;
      worldPos[idx * 3 + 2] = v.z;
      const key = `${Math.round(v.x * 2000)}_${Math.round(v.y * 2000)}_${Math.round(v.z * 2000)}`;
      const prev = posKeyMap.get(key);
      if (prev !== undefined) {
        vertParent[idx] = prev;
      } else {
        vertParent[idx] = idx;
        posKeyMap.set(key, idx);
      }
    }
  }
  const find = (x) => {
    while (vertParent[x] !== x) {
      vertParent[x] = vertParent[vertParent[x]];
      x = vertParent[x];
    }
    return x;
  };
  const unite = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) vertParent[rb] = ra;
  };
  for (let k = 0; k < triList.length; k++) {
    const t = triList[k];
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
    unite(i0, i1);
    unite(i1, i2);
  }
  const islandMap = new Map();
  for (let k = 0; k < triList.length; k++) {
    const t = triList[k];
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
    const root = find(i0);
    let isl = islandMap.get(root);
    if (!isl) {
      isl = { tris: [], box: new THREE.Box3(), center: new THREE.Vector3() };
      islandMap.set(root, isl);
    }
    isl.tris.push(i0, i1, i2);
    for (const idx of [i0, i1, i2]) {
      isl.box.expandByPoint(v.set(worldPos[idx * 3], worldPos[idx * 3 + 1], worldPos[idx * 3 + 2]));
    }
  }
  const out = Array.from(islandMap.values());
  for (const isl of out) isl.box.getCenter(isl.center);
  return out;
}

function classifyNonWheelBikeIsland(isl, profile, matName, nodeTag) {
  const b = isl.box;
  const bc = isl.center;
  const dx = b.max.x - b.min.x;
  const dy = b.max.y - b.min.y;
  const dz = b.max.z - b.min.z;

  if (profile === 'concept_adventure') {
    if (/plane002/.test(nodeTag)) {
      return b.max.z < 0.46 ? 'frontSteer' : 'body';
    }
    if (/plane003/.test(nodeTag)) {
      // Whole fork tubes, risers, fork guards, calipers & lower front hugger; keep rally tower, beak & side fairings fixed
      const isSideFairing = b.min.y > 0.72 && b.max.y < 1.04 && b.min.z < 0.36 && b.max.z > 0.59;
      if (b.min.z >= 0.305 && b.min.y < 0.90 && b.max.z <= 0.86 && !isSideFairing) {
        return 'frontSteer';
      }
      return 'body';
    }
    if (/plane006/.test(nodeTag)) {
      // Flexible handlebar throttle/clutch cables bridging frame/radiator neck to handlebar controls
      if (b.min.y < 0.64 && b.max.y > 1.04 && b.max.z > 0.35 && b.min.z < 0.15) {
        return { flex: (v) => THREE.MathUtils.smoothstep(v.y, 0.72, 1.08) };
      }
      return 'body';
    }
    if (/plane007/.test(nodeTag)) {
      // Handlebars, grips, levers, handguards, mirrors & stem clamps only; keep rally tower & windscreen whole
      return (b.max.z <= 0.45 && b.min.y >= 0.85) ? 'frontSteer' : 'body';
    }
    return 'body';
  }

  if (profile === 'shadow_rs') {
    if (/^(headlight|spdglass|mirrors)$/i.test(matName)) return 'frontSteer';
    if (b.min.z < 0.06) return 'body';
    if (/^plasticdetails$/i.test(matName) && b.min.y >= 0.72 && b.min.y <= 0.85 && b.max.y >= 0.98 && b.max.z > 0.38) {
      return {
        flex: (v) => Math.max(
          THREE.MathUtils.smoothstep(v.y, 0.84, 0.99),
          THREE.MathUtils.smoothstep(Math.abs(v.x), 0.12, 0.23),
        ),
      };
    }
    if (/^black_plastic$/i.test(matName) && dx < 0.08 && b.min.y >= 0.62 && b.max.y <= 0.94 && b.min.z < 0.36 && b.max.z > 0.44) {
      return { flex: (v) => THREE.MathUtils.smoothstep(v.z, 0.34, 0.46) };
    }
    if (/Honda_Shadow_RS/i.test(matName)) {
      return (b.min.z > 0.38 && b.max.y < 0.74) ? 'frontSteer' : 'body';
    }
    const isHandlebarIsland = b.min.y >= 0.90 && b.min.z >= 0.08;
    const isForkOrLampIsland = b.min.z >= 0.35 && b.min.y >= 0.24 && dz < 0.50;
    return (isHandlebarIsland || isForkOrLampIsland) ? 'frontSteer' : 'body';
  }

  if (profile === 'gsxr_600') {
    if (/^mat_livery_0_516_001$/i.test(matName)) {
      return (b.min.z >= 0.40 && b.max.y <= 0.66 && Math.abs(bc.x) < 0.145) ? 'frontSteer' : 'body';
    }
    if (/^mat_mechanics516_001$/i.test(matName)) {
      return (b.min.z >= 0.37 && b.max.y <= 0.95 && Math.abs(bc.x) <= 0.16 && dz < 0.28) ? 'frontSteer' : 'body';
    }
    if (/^mat_cockpit516_001$/i.test(matName)) {
      if (b.min.y < 0.72 && b.max.y > 0.84 && b.min.z < 0.32 && b.max.z > 0.46) {
        return { flex: (v) => THREE.MathUtils.smoothstep(v.y, 0.70, 0.87) };
      }
      if (b.max.z > 0.56 && b.min.y > 0.90) return 'body';
      if (b.min.y >= 0.74 && b.max.y <= 0.92 && b.min.z >= 0.34 && b.max.z <= 0.60 && (Math.abs(bc.x) > 0.13 || b.min.y > 0.82)) {
        return 'frontSteer';
      }
      return 'body';
    }
    return 'body';
  }

  // Default ('bros' / Honda NXR Bros)
  if (/FrontSuspension|FrontLight|Dashboard/i.test(matName)) return 'frontSteer';
  if (/ScratchedSteel/i.test(matName) && dx < 0.08 && b.max.y >= 0.92 && b.min.y < 0.86 && b.max.z >= 0.34) {
    const yLo = Math.max(0.70, b.min.y + 0.08);
    const yHi = Math.max(yLo + 0.08, b.max.y - 0.04);
    return { flex: (v) => THREE.MathUtils.smoothstep(v.y, yLo, yHi) };
  }
  if (/FairingGasTank/i.test(matName)) {
    const isHighFender = b.min.z >= 0.26 && b.max.y < 0.90 && Math.abs(bc.x) < 0.12;
    const isHeadlightCowl = b.min.z >= 0.33 && b.min.y >= 0.85;
    return (isHighFender || isHeadlightCowl) ? 'frontSteer' : 'body';
  }
  const isBrosUpper = b.min.y >= 0.98 && b.min.z >= 0.10;
  const isBrosFork = b.min.z >= 0.32 && b.min.y >= 0.28 && dz < 0.65;
  return (isBrosUpper || isBrosFork) ? 'frontSteer' : 'body';
}

function splitMergedBikeMesh(mesh, invWrapper, frontC, rearC, wheelR, stemPivotPos, opts = {}) {
  const srcGeom = mesh.geometry;
  const posAttr = srcGeom?.attributes?.position;
  if (!posAttr) return null;
  const normAttr = srcGeom.attributes.normal;
  const uvAttr = srcGeom.attributes.uv;
  const indexAttr = srcGeom.index;

  const toWrapper = new THREE.Matrix4().multiplyMatrices(invWrapper, mesh.matrixWorld);
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const triC = new THREE.Vector3();

  const frontWheelTris = [];
  const rearWheelTris = [];
  const remainingTriIds = [];

  const profile = opts.splitProfile || 'bros';
  const allowWheel = Boolean(opts.allowWheel);
  const allowFrontSteer = Boolean(opts.allowFrontSteer);
  const matName = String(opts.matName || '');
  const nodeTag = String(opts.nodeTag || '');
  const wheelMaxX = opts.wheelMaxX ?? (opts.strictRimOnly ? 0.082 : 0.135);
  const rLim = opts.rLim ?? (opts.strictRimOnly ? (wheelR * 0.88) : (wheelR + 0.035));
  const rSq = rLim * rLim;
  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);

  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
    v0.fromBufferAttribute(posAttr, i0).applyMatrix4(toWrapper);
    v1.fromBufferAttribute(posAttr, i1).applyMatrix4(toWrapper);
    v2.fromBufferAttribute(posAttr, i2).applyMatrix4(toWrapper);
    triC.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3);

    const dFrontSq = (triC.y - frontC.y) ** 2 + (triC.z - frontC.z) ** 2;
    const dRearSq = (triC.y - rearC.y) ** 2 + (triC.z - rearC.z) ** 2;
    const fMinZ = profile === 'concept_adventure' ? 0.25 : (profile === 'shadow_rs' ? 0.35 : (profile === 'gsxr_600' ? 0.30 : 0.28));
    const rMaxZ = profile === 'shadow_rs' ? -0.35 : (profile === 'gsxr_600' ? -0.25 : -0.28);
    const isAdvChainRun = profile === 'concept_adventure'
      && /plane009/.test(nodeTag)
      && triC.z > -0.66
      && triC.x < -0.055
      && dRearSq > 0.12 * 0.12;

    if (allowWheel && Math.abs(triC.x) <= wheelMaxX && dFrontSq <= rSq && triC.z > fMinZ) {
      frontWheelTris.push(i0, i1, i2);
    } else if (allowWheel && !isAdvChainRun && Math.abs(triC.x) <= wheelMaxX && dRearSq <= rSq && triC.z < rMaxZ) {
      rearWheelTris.push(i0, i1, i2);
    } else {
      remainingTriIds.push(t);
    }
  }

  const frontSteerTris = [];
  const bodyTris = [];
  const flexEntries = [];

  if (allowFrontSteer && remainingTriIds.length) {
    const islands = computeBikeMeshIslands(posAttr, indexAttr, toWrapper, remainingTriIds);
    for (let k = 0; k < islands.length; k++) {
      const isl = islands[k];
      const cls = classifyNonWheelBikeIsland(isl, profile, matName, nodeTag);
      if (cls === 'frontSteer') {
        for (let m = 0; m < isl.tris.length; m++) frontSteerTris.push(isl.tris[m]);
      } else if (cls && typeof cls.flex === 'function') {
        flexEntries.push({ tris: isl.tris, weightFn: cls.flex });
      } else {
        for (let m = 0; m < isl.tris.length; m++) bodyTris.push(isl.tris[m]);
      }
    }
  } else {
    for (let k = 0; k < remainingTriIds.length; k++) {
      const t = remainingTriIds[k];
      const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
      const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
      bodyTris.push(i0, i1, i2);
    }
  }

  if (!frontWheelTris.length && !rearWheelTris.length && !frontSteerTris.length && !flexEntries.length) return null;

  function buildSub(indices, centerOffset, suffix) {
    if (!indices.length) return null;
    const map = new Map();
    const outPos = [];
    const outNorm = [];
    const outUv = [];
    const outIdx = [];
    const tmp = new THREE.Vector3();
    const normMat = new THREE.Matrix3().getNormalMatrix(toWrapper);
    const nTmp = new THREE.Vector3();
    for (let k = 0; k < indices.length; k++) {
      const old = indices[k];
      let ni = map.get(old);
      if (ni === undefined) {
        ni = outPos.length / 3;
        map.set(old, ni);
        tmp.fromBufferAttribute(posAttr, old).applyMatrix4(toWrapper);
        if (centerOffset) tmp.sub(centerOffset);
        outPos.push(tmp.x, tmp.y, tmp.z);
        if (normAttr) {
          nTmp.fromBufferAttribute(normAttr, old).applyMatrix3(normMat).normalize();
          outNorm.push(nTmp.x, nTmp.y, nTmp.z);
        }
        if (uvAttr) outUv.push(uvAttr.getX(old), uvAttr.getY(old));
      }
      outIdx.push(ni);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
    if (outNorm.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(outNorm, 3));
    else g.computeVertexNormals();
    if (outUv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
    g.setIndex(outIdx);
    const mOut = new THREE.Mesh(g, mesh.material);
    mOut.name = `${mesh.name || 'bikeMesh'}_${suffix}`;
    mOut.castShadow = mesh.castShadow;
    mOut.receiveShadow = mesh.receiveShadow;
    return mOut;
  }

  const flexMeshes = [];
  for (let i = 0; i < flexEntries.length; i++) {
    const fm = buildSub(flexEntries[i].tris, null, `flex_${i}`);
    if (fm) flexMeshes.push({ mesh: fm, weightFn: flexEntries[i].weightFn });
  }

  return {
    frontWheelMesh: buildSub(frontWheelTris, frontC, 'fw'),
    rearWheelMesh: buildSub(rearWheelTris, rearC, 'rw'),
    frontSteerMesh: buildSub(frontSteerTris, stemPivotPos, 'fs'),
    flexMeshes,
    bodyMesh: buildSub(bodyTris, null, 'body'),
  };
}

/**
 * Splits a mesh into sub-meshes in its original local coordinate space based on
 * wrapper-space triangle centroids and face normals. Triangles matching a zone
 * are emitted into a sibling mesh with that zone's material; unmatched triangles
 * remain on the original mesh.
 */
function splitMeshByTriangleZones(mesh, invWrapper, zones) {
  const srcGeom = mesh?.geometry;
  const posAttr = srcGeom?.attributes?.position;
  if (!posAttr || !mesh.parent || !Array.isArray(zones) || !zones.length) return [];

  const normAttr = srcGeom.attributes.normal;
  const uvAttr = srcGeom.attributes.uv;
  const indexAttr = srcGeom.index;
  mesh.updateMatrixWorld(true);
  const toWrapper = new THREE.Matrix4().multiplyMatrices(invWrapper, mesh.matrixWorld);
  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);

  const buckets = zones.map(() => []);
  const keepTris = [];
  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const triN = new THREE.Vector3();
  const triC = new THREE.Vector3();

  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
    v0.fromBufferAttribute(posAttr, i0).applyMatrix4(toWrapper);
    v1.fromBufferAttribute(posAttr, i1).applyMatrix4(toWrapper);
    v2.fromBufferAttribute(posAttr, i2).applyMatrix4(toWrapper);
    triC.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3);
    e1.subVectors(v1, v0);
    e2.subVectors(v2, v0);
    triN.crossVectors(e1, e2).normalize();

    let matched = -1;
    for (let z = 0; z < zones.length; z++) {
      if (zones[z].test(triC, triN)) {
        matched = z;
        break;
      }
    }
    if (matched >= 0) buckets[matched].push(i0, i1, i2);
    else keepTris.push(i0, i1, i2);
  }

  if (buckets.every((b) => b.length === 0)) return [];

  const buildLocalSubGeo = (indices) => {
    const map = new Map();
    const outPos = [];
    const outNorm = [];
    const outUv = [];
    const outIdx = [];
    for (let k = 0; k < indices.length; k++) {
      const old = indices[k];
      let ni = map.get(old);
      if (ni === undefined) {
        ni = outPos.length / 3;
        map.set(old, ni);
        outPos.push(posAttr.getX(old), posAttr.getY(old), posAttr.getZ(old));
        if (normAttr) outNorm.push(normAttr.getX(old), normAttr.getY(old), normAttr.getZ(old));
        if (uvAttr) outUv.push(uvAttr.getX(old), uvAttr.getY(old));
      }
      outIdx.push(ni);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
    if (outNorm.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(outNorm, 3));
    else g.computeVertexNormals();
    if (outUv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
    g.setIndex(outIdx);
    return g;
  };

  const created = [];
  for (let z = 0; z < zones.length; z++) {
    if (!buckets[z].length) continue;
    const subGeo = buildLocalSubGeo(buckets[z]);
    const subMesh = new THREE.Mesh(subGeo, zones[z].material);
    subMesh.name = `${mesh.name || 'mesh'}_${zones[z].key || `zone${z}`}`;
    subMesh.position.copy(mesh.position);
    subMesh.quaternion.copy(mesh.quaternion);
    subMesh.scale.copy(mesh.scale);
    subMesh.castShadow = Boolean(zones[z].preserveShadow && mesh.castShadow);
    subMesh.receiveShadow = Boolean(zones[z].preserveShadow && mesh.receiveShadow);
    subMesh.renderOrder = zones[z].renderOrder ?? 2;
    mesh.parent.add(subMesh);
    created.push(subMesh);
  }

  if (keepTris.length) {
    mesh.geometry = buildLocalSubGeo(keepTris);
  } else {
    mesh.visible = false;
  }
  srcGeom.dispose();
  return created;
}

function alignBikeCenterlineToTires(orientedWrapper, model, config) {
  if (!config?.isBike || !orientedWrapper || !model) return;
  orientedWrapper.updateMatrixWorld(true);
  const invWrapper = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
  const toWrapper = new THREE.Matrix4();
  const vTmp = new THREE.Vector3();
  const mBox = new THREE.Box3();
  const cTmp = new THREE.Vector3();
  const sTmp = new THREE.Vector3();

  let xSum = 0;
  let xCnt = 0;

  if (config.bikeWheelNodes) {
    for (const nodeName of [config.bikeWheelNodes.front, config.bikeWheelNodes.rear]) {
      const node = orientedWrapper.getObjectByName(nodeName);
      if (!node) continue;
      let bestBox = null;
      let bestWidth = 0;
      node.traverse((ch) => {
        if (!ch.isMesh || !ch.visible || !ch.geometry?.attributes?.position) return;
        toWrapper.multiplyMatrices(invWrapper, ch.matrixWorld);
        const pa = ch.geometry.attributes.position;
        mBox.makeEmpty();
        for (let i = 0; i < pa.count; i++) {
          vTmp.fromBufferAttribute(pa, i).applyMatrix4(toWrapper);
          mBox.expandByPoint(vTmp);
        }
        mBox.getSize(sTmp);
        if (mBox.min.y < 0.08 && sTmp.y > 0.35 && sTmp.x > bestWidth) {
          bestWidth = sTmp.x;
          bestBox = mBox.clone();
        }
      });
      if (bestBox) {
        bestBox.getCenter(cTmp);
        xSum += cTmp.x;
        xCnt++;
      }
    }
  } else if (config.bikeSplitMergedWheels) {
    const fBox = new THREE.Box3();
    const rBox = new THREE.Box3();
    orientedWrapper.traverse((ch) => {
      if (!ch.isMesh || !ch.visible || !ch.geometry?.attributes?.position) return;
      if (!isBikeTireMesh(ch, config)) return;
      toWrapper.multiplyMatrices(invWrapper, ch.matrixWorld);
      const pa = ch.geometry.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        vTmp.fromBufferAttribute(pa, i).applyMatrix4(toWrapper);
        if (Math.abs(vTmp.x) > 0.16 || vTmp.y > 0.78) continue;
        if (vTmp.z > 0.22) fBox.expandByPoint(vTmp);
        else if (vTmp.z < -0.22) rBox.expandByPoint(vTmp);
      }
    });
    if (!fBox.isEmpty()) { xSum += (fBox.min.x + fBox.max.x) * 0.5; xCnt++; }
    if (!rBox.isEmpty()) { xSum += (rBox.min.x + rBox.max.x) * 0.5; xCnt++; }
  } else {
    orientedWrapper.traverse((ch) => {
      if (!ch.isMesh || !ch.visible || !ch.geometry?.attributes?.position) return;
      toWrapper.multiplyMatrices(invWrapper, ch.matrixWorld);
      const pa = ch.geometry.attributes.position;
      mBox.makeEmpty();
      for (let i = 0; i < pa.count; i++) {
        vTmp.fromBufferAttribute(pa, i).applyMatrix4(toWrapper);
        mBox.expandByPoint(vTmp);
      }
      mBox.getCenter(cTmp);
      mBox.getSize(sTmp);
      const asp = Math.max(sTmp.y, sTmp.z) / Math.max(0.01, Math.min(sTmp.y, sTmp.z));
      if (mBox.min.y < 0.12 && sTmp.y > 0.24 && sTmp.z > 0.24 && asp < 1.24 && sTmp.x < 0.28 && Math.abs(cTmp.x) <= 0.16 && cTmp.y <= 0.62) {
        if (Math.abs(cTmp.z) > 0.32) {
          xSum += cTmp.x;
          xCnt++;
        }
      }
    });
  }

  if (xCnt > 0) {
    const tireMidX = THREE.MathUtils.clamp(xSum / xCnt, -0.06, 0.06);
    if (Math.abs(tireMidX) > 0.0002) {
      model.position.x -= tireMidX;
      orientedWrapper.updateMatrixWorld(true);
    }
  }
}

function rigMotorcycleWheels(orientedWrapper, config) {
  orientedWrapper.updateMatrixWorld(true);
  const invWrapper = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
  const tmpBox = new THREE.Box3();
  const tmpC = new THREE.Vector3();
  const tmpS = new THREE.Vector3();

  const stemPos = config.bikeRig?.steerPivot || [0, 1.02, 0.38];
  const frontAssemblyPivot = new THREE.Group();
  frontAssemblyPivot.name = 'BikeFrontSteeringAssembly';
  frontAssemblyPivot.position.set(0, stemPos[1], stemPos[2]);
  orientedWrapper.add(frontAssemblyPivot);
  orientedWrapper.updateMatrixWorld(true);

  const attachSteerRakeAxis = (wheelsList) => {
    const fw = wheelsList?.find((w) => w.isFront);
    if (!fw || !frontAssemblyPivot) return;
    const frontZ = frontAssemblyPivot.position.z + fw.wheelRoot.position.z;
    frontAssemblyPivot.userData.steerRakeAxis = new THREE.Vector3(
      0,
      Math.max(0.25, frontAssemblyPivot.position.y),
      frontAssemblyPivot.position.z - frontZ,
    ).normalize();
  };

  /**
   * Universal Zero-Gap Motorcycle Suspension Builder for ALL motorcycles (125cc, Honda Bros, Shadow RS,
   * Concept Adventure, Suzuki GSX-R600, KTM Enduro):
   * - Slides front wheel rigidly inside `BikeFrontForkSlider` along exact geometric fork rake axis while smoothly
   *   telescoping front fork stanchions/gaiters & rigidly translating lower sliders/calipers/low fenders (ZERO seam/gap!).
   * - Pivots rear wheel rigidly inside `BikeRearSwingarmPivot` around swingarm front bolt while smoothly pivoting
   *   the rear swingarm, drive chain, rear caliper & compressing rear shock coils/monoshock (protecting exhausts & bodywork!).
   */
  const installUniversalBikeSuspension = (wheelsList, flexCablesList = []) => {
    const uCfg = config.bikeUniversalSusp;
    if (!uCfg) return {};
    const fw = wheelsList?.find((w) => w.isFront) || null;
    const rw = wheelsList?.find((w) => !w.isFront) || null;
    if (!fw?.wheelRoot || !rw?.wheelRoot) return {};

    orientedWrapper.updateMatrixWorld(true);
    const invWrapU = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
    const wrapBoxOf = (obj) => {
      const b = new THREE.Box3().setFromObject(obj);
      return b.isEmpty() ? b : b.applyMatrix4(invWrapU);
    };
    const fb = wrapBoxOf(fw.wheelRoot);
    const rb = wrapBoxOf(rw.wheelRoot);
    const frontC = !fb.isEmpty() ? fb.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 0.33, 0.70);
    const rearC = !rb.isEmpty() ? rb.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 0.33, -0.66);

    // Exact geometric fork tube axis (front axle -> steering triple-clamp center)
    const forkSlideAxis = new THREE.Vector3(
      0,
      Math.max(0.25, frontAssemblyPivot.position.y - frontC.y),
      frontAssemblyPivot.position.z - frontC.z,
    ).normalize();

    // 1) Wrap front wheel root inside BikeFrontForkSlider (child of frontAssemblyPivot)
    frontAssemblyPivot.updateMatrixWorld(true);
    const frontForkSliderGroup = new THREE.Group();
    frontForkSliderGroup.name = 'BikeFrontForkSlider';
    frontForkSliderGroup.userData.forkSlideAxis = forkSlideAxis;
    frontAssemblyPivot.add(frontForkSliderGroup);
    frontForkSliderGroup.attach(fw.wheelRoot);

    // 2) Wrap rear wheel root inside BikeRearSwingarmPivot (child of orientedWrapper)
    const pivZ = rearC.z + (uCfg.rearPivotZOff || 0.48);
    const pivY = rearC.y + 0.035;
    const rearSwingarmPivot = new THREE.Group();
    rearSwingarmPivot.name = 'BikeRearSwingarmPivot';
    rearSwingarmPivot.position.set(0, pivY, pivZ);
    orientedWrapper.add(rearSwingarmPivot);
    rearSwingarmPivot.updateMatrixWorld(true);
    rearSwingarmPivot.attach(rw.wheelRoot);
    const rearSwingarmArmLen = Math.max(0.28, Math.abs(rearC.z - pivZ));

    // Build exclusion set (wheels, flex cables, shared geometries)
    const skipMeshes = new Set();
    frontForkSliderGroup.traverse((o) => skipMeshes.add(o));
    rearSwingarmPivot.traverse((o) => skipMeshes.add(o));
    for (const fc of (flexCablesList || [])) {
      if (fc?.mesh) skipMeshes.add(fc.mesh);
    }
    const seenGeos = new Set();

    // 3) Compact Typed-Array Front Fork Telescopic Skin Deformer (0.02ms/frame, ZERO gap!)
    const frontSealY = uCfg.frontSealY ?? (frontC.y + 0.30);
    const frontTripleY = uCfg.frontTripleY ?? (frontSealY + 0.18);
    const frontMinZ = Math.min(frontAssemblyPivot.position.z - 0.10, frontC.z - 0.42);
    const frontForkDeformers = [];
    const _vW = new THREE.Vector3();
    const _dirLocal = new THREE.Vector3();
    const _mToWrap = new THREE.Matrix4();
    const _mWrapToLocal = new THREE.Matrix4();

    frontAssemblyPivot.updateMatrixWorld(true);
    frontAssemblyPivot.traverse((ch) => {
      if (!ch.isMesh || !ch.visible || skipMeshes.has(ch) || !ch.geometry?.attributes?.position) return;
      if (seenGeos.has(ch.geometry)) return;
      const posAttr = ch.geometry.attributes.position;
      ch.updateMatrixWorld(true);
      _mToWrap.multiplyMatrices(invWrapU, ch.matrixWorld);
      _mWrapToLocal.copy(_mToWrap).invert();
      _dirLocal.copy(forkSlideAxis).transformDirection(_mWrapToLocal);
      // Preserve exact metric scale of mesh local space (transformDirection normalizes!)
      const p0 = new THREE.Vector3(0, 0, 0).applyMatrix4(_mWrapToLocal);
      const p1 = forkSlideAxis.clone().applyMatrix4(_mWrapToLocal);
      _dirLocal.subVectors(p1, p0);

      const idxList = [];
      const baseList = [];
      const wList = [];
      for (let i = 0; i < posAttr.count; i++) {
        const lx = posAttr.getX(i), ly = posAttr.getY(i), lz = posAttr.getZ(i);
        _vW.set(lx, ly, lz).applyMatrix4(_mToWrap);
        if (_vW.y >= frontTripleY || _vW.z < frontMinZ) continue;
        // Skip wide handguards / mirrors / handlebars that sit far out in X
        if (Math.abs(_vW.x) > 0.21) continue;
        const w = _vW.y <= frontSealY
          ? 1.0
          : THREE.MathUtils.clamp((frontTripleY - _vW.y) / Math.max(0.04, frontTripleY - frontSealY), 0, 1);
        if (w <= 0.002) continue;
        idxList.push(i);
        baseList.push(lx, ly, lz);
        wList.push(w);
      }
      if (idxList.length > 0) {
        seenGeos.add(ch.geometry);
        frontForkDeformers.push({
          posAttr,
          idx: new Int32Array(idxList),
          base: new Float32Array(baseList),
          weights: new Float32Array(wList),
          dirX: _dirLocal.x,
          dirY: _dirLocal.y,
          dirZ: _dirLocal.z,
        });
      }
    });

    // 4) Compact Typed-Array Rear Swingarm + Chain + Shock Skin Deformer (0.03ms/frame, ZERO gap, exhausts protected!)
    const rearSwingTopY = uCfg.rearSwingTopY ?? (rearC.y + 0.16);
    const rearShockTopY = uCfg.rearShockTopY ?? (rearSwingTopY + 0.22);
    const rearMinX = uCfg.rearMinX ?? -0.152;
    const rearMaxX = uCfg.rearMaxX ?? 0.162;
    const rearShockMinZ = rearC.z - 0.07;
    const rearSkipMatOrName = /exhaust|muffler|manifold|silencer|kickstand|seat|tank|glass|light|mirror|gauge|cockpit|dash|livery|fairing|orange_plastics|white_plastic|rubberleather|indicator|lantern|reflector|numberplate|logos|honda_shadow_rs_2010_by_alex_ka/i;
    const rearSkipExtra = uCfg.rearSkipRegex || null;
    const rearSwingDeformers = [];
    const _frontTreeSet = new Set();
    frontAssemblyPivot.traverse((o) => _frontTreeSet.add(o));

    orientedWrapper.updateMatrixWorld(true);
    orientedWrapper.traverse((ch) => {
      if (!ch.isMesh || !ch.visible || skipMeshes.has(ch) || _frontTreeSet.has(ch) || !ch.geometry?.attributes?.position) return;
      if (seenGeos.has(ch.geometry)) return;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      const tag = `${ch.name || ''} ${ch.parent?.name || ''} ${mats.map((m) => m?.name || '').join(' ')}`;
      if (rearSkipMatOrName.test(tag)) return;
      if (rearSkipExtra && rearSkipExtra.test(tag)) return;

      const posAttr = ch.geometry.attributes.position;
      ch.updateMatrixWorld(true);
      _mToWrap.multiplyMatrices(invWrapU, ch.matrixWorld);
      _mWrapToLocal.copy(_mToWrap).invert();
      const origL = new THREE.Vector3(0, 0, 0).applyMatrix4(_mWrapToLocal);
      const wrapYL = new THREE.Vector3(0, 1, 0).applyMatrix4(_mWrapToLocal).sub(origL);
      const wrapZL = new THREE.Vector3(0, 0, 1).applyMatrix4(_mWrapToLocal).sub(origL);

      const idxList = [];
      const baseList = [];
      const relList = [];
      const wList = [];
      for (let i = 0; i < posAttr.count; i++) {
        const lx = posAttr.getX(i), ly = posAttr.getY(i), lz = posAttr.getZ(i);
        _vW.set(lx, ly, lz).applyMatrix4(_mToWrap);
        if (_vW.z >= pivZ || _vW.y >= rearShockTopY || _vW.y < 0.08) continue;
        if (_vW.x < rearMinX || _vW.x > rearMaxX) continue;
        // Smooth transition from 0 at frame pivot bolt (pivZ) to 1 across swingarm/chain/caliper
        const wZ = THREE.MathUtils.smoothstep(pivZ - _vW.z, 0.0, 0.12);
        if (wZ <= 0.002) continue;
        let wY = 0;
        if (_vW.y <= rearSwingTopY) {
          wY = 1.0;
        } else if (_vW.z >= rearShockMinZ && _vW.z <= pivZ - 0.02) {
          // Rear shock springs / monoshock bridge smoothly from swingarm (1.0) to fixed subframe (0.0)
          wY = THREE.MathUtils.clamp((rearShockTopY - _vW.y) / Math.max(0.05, rearShockTopY - rearSwingTopY), 0, 1);
        }
        const w = wZ * wY;
        if (w <= 0.002) continue;
        idxList.push(i);
        baseList.push(lx, ly, lz);
        relList.push(_vW.y - pivY, _vW.z - pivZ);
        wList.push(w);
      }
      if (idxList.length > 0) {
        seenGeos.add(ch.geometry);
        rearSwingDeformers.push({
          posAttr,
          idx: new Int32Array(idxList),
          base: new Float32Array(baseList),
          relYZ: new Float32Array(relList),
          weights: new Float32Array(wList),
          yLX: wrapYL.x, yLY: wrapYL.y, yLZ: wrapYL.z,
          zLX: wrapZL.x, zLY: wrapZL.y, zLZ: wrapZL.z,
        });
      }
    });

    return {
      frontForkSliderGroup,
      rearSwingarmPivot,
      rearSwingarmArmLen,
      frontWheelZLocal: frontC.z,
      rearWheelZLocal: rearC.z,
      frontForkDeformers,
      rearSwingDeformers,
    };
  };

  if (config.bikeSplitMergedWheels) {
    const fBox = new THREE.Box3();
    const rBox = new THREE.Box3();
    const vTmp = new THREE.Vector3();
    const toW = new THREE.Matrix4();
    orientedWrapper.traverse((ch) => {
      if (!ch.isMesh || !ch.visible || !ch.geometry?.attributes?.position) return;
      if (!isBikeTireMesh(ch, config)) return;
      toW.multiplyMatrices(invWrapper, ch.matrixWorld);
      const posA = ch.geometry.attributes.position;
      for (let i = 0; i < posA.count; i++) {
        vTmp.fromBufferAttribute(posA, i).applyMatrix4(toW);
        if (Math.abs(vTmp.x) > 0.16 || vTmp.y > 0.78) continue;
        if (vTmp.z > 0.22) fBox.expandByPoint(vTmp);
        else if (vTmp.z < -0.22) rBox.expandByPoint(vTmp);
      }
    });
    const rawFrontX = !fBox.isEmpty() ? (fBox.min.x + fBox.max.x) * 0.5 : 0;
    const rawRearX = !rBox.isEmpty() ? (rBox.min.x + rBox.max.x) * 0.5 : rawFrontX;
    frontAssemblyPivot.position.x = rawFrontX;
    const frontC = !fBox.isEmpty()
      ? new THREE.Vector3(rawFrontX, (fBox.min.y + fBox.max.y) * 0.5, (fBox.min.z + fBox.max.z) * 0.5)
      : new THREE.Vector3(rawFrontX, 0.33, 0.69);
    const rearC = !rBox.isEmpty()
      ? new THREE.Vector3(rawRearX, (rBox.min.y + rBox.max.y) * 0.5, (rBox.min.z + rBox.max.z) * 0.5)
      : new THREE.Vector3(rawRearX, 0.33, -0.69);
    const fRad = !fBox.isEmpty() ? THREE.MathUtils.clamp((fBox.max.y - fBox.min.y) * 0.5, 0.26, 0.42) : 0.335;
    const rRad = !rBox.isEmpty() ? THREE.MathUtils.clamp((rBox.max.y - rBox.min.y) * 0.5, 0.26, 0.42) : 0.335;
    const wheelR = (fRad + rRad) * 0.5;

    const frontSteer = new THREE.Group();
    frontSteer.position.copy(frontC).sub(frontAssemblyPivot.position);
    frontAssemblyPivot.add(frontSteer);
    const frontSpin = new THREE.Group();
    frontSteer.add(frontSpin);

    const rearSteer = new THREE.Group();
    rearSteer.position.copy(rearC);
    orientedWrapper.add(rearSteer);
    const rearSpin = new THREE.Group();
    rearSteer.add(rearSpin);

    const allMeshes = [];
    orientedWrapper.traverse((ch) => {
      if (ch.isMesh && ch.visible) allMeshes.push(ch);
    });
    const flexCablesOut = [];
    const splitProfile = config.bikeSplitProfile || 'bros';
    for (const ch of allMeshes) {
      const mName = Array.isArray(ch.material) ? (ch.material[0]?.name || '') : (ch.material?.name || '');
      const nodeTag = getBikeNodeNormName(ch);
      let isPureWheel = false;
      let isRimCandidate = false;
      let isFrontSteerCandidate = false;
      let wheelMaxX;
      let rLim;

      if (splitProfile === 'concept_adventure') {
        const isTireNode = /plane001/.test(nodeTag);
        const isRimNode = /plane005/.test(nodeTag);
        const isSpokesNode = /plane009/.test(nodeTag);
        isPureWheel = isTireNode || isRimNode || isSpokesNode;
        isFrontSteerCandidate = /plane002|plane003|plane007|plane006/.test(nodeTag);
        wheelMaxX = isTireNode ? 0.11 : (isRimNode ? 0.08 : 0.125);
        rLim = isTireNode ? (wheelR + 0.04) : (isRimNode ? (wheelR + 0.01) : 0.285);
      } else if (splitProfile === 'shadow_rs') {
        isPureWheel = /^tire$/i.test(mName);
        isRimCandidate = /^(chrome|aluminiumdetails)$/i.test(mName);
        isFrontSteerCandidate = !/^tire$/i.test(mName);
        wheelMaxX = isPureWheel ? 0.105 : 0.082;
        rLim = isPureWheel ? (wheelR + 0.035) : (/^chrome$/i.test(mName) ? 0.252 : 0.22);
      } else if (splitProfile === 'gsxr_600') {
        isPureWheel = /^mat_(front|back)tyre001|mat_brake516$/i.test(mName);
        isRimCandidate = /^mat_rim516_001$/i.test(mName);
        isFrontSteerCandidate = /^(mat_mechanics516_001|mat_cockpit516_001|mat_livery_0_516_001)$/i.test(mName);
        wheelMaxX = isRimCandidate ? 0.155 : 0.105;
        rLim = isRimCandidate ? (wheelR + 0.015) : (wheelR + 0.04);
      } else {
        isPureWheel = /TireMat|BrakeDisk|Sprocket/i.test(mName);
        isRimCandidate = /Chrome|ScratchedSteel|Mirror/i.test(mName);
        isFrontSteerCandidate = !/Engine|Carburettor|ChainMat|Sprocket|BrakeDisk|TireMat/i.test(mName);
      }
      if (!isPureWheel && !isRimCandidate && !isFrontSteerCandidate) continue;

      const res = splitMergedBikeMesh(ch, invWrapper, frontC, rearC, Math.max(fRad, rRad), frontAssemblyPivot.position, {
        splitProfile,
        allowWheel: isPureWheel || isRimCandidate,
        strictRimOnly: isRimCandidate,
        allowFrontSteer: isFrontSteerCandidate,
        matName: mName,
        nodeTag,
        wheelMaxX,
        rLim,
      });
      if (!res) continue;
      if (res.frontWheelMesh) frontSpin.add(res.frontWheelMesh);
      if (res.rearWheelMesh) rearSpin.add(res.rearWheelMesh);
      if (res.frontSteerMesh) frontAssemblyPivot.add(res.frontSteerMesh);
      if (Array.isArray(res.flexMeshes)) {
        for (const fm of res.flexMeshes) {
          orientedWrapper.add(fm.mesh);
          flexCablesOut.push(fm);
        }
      }
      if (res.bodyMesh) orientedWrapper.add(res.bodyMesh);
      ch.visible = false;
    }

    // Align rear tire strictly onto front tire centerline X and ground level so leaned parking stays dead in-line
    rearSteer.position.x = rawFrontX;
    if (!fBox.isEmpty() && !rBox.isEmpty()) {
      const rearGroundLift = rBox.min.y - fBox.min.y;
      if (Math.abs(rearGroundLift) > 0.001 && Math.abs(rearGroundLift) < 0.025) {
        rearSteer.position.y -= rearGroundLift;
      }
    }

    const wheelsOut = [
      { wheelRoot: frontSteer, spinGroup: frontSpin, isFront: true, steerAxis: 'y', spinAxis: 'x', restY: frontSteer.position.y, parentSteers: true },
      { wheelRoot: rearSteer, spinGroup: rearSpin, isFront: false, steerAxis: 'y', spinAxis: 'x', restY: rearSteer.position.y },
    ];
    attachSteerRakeAxis(wheelsOut);
    const univSusp = installUniversalBikeSuspension(wheelsOut, flexCablesOut);
    return {
      wheels: wheelsOut,
      frontAssemblyPivot,
      flexCables: flexCablesOut,
      wheelRadius: wheelR,
      ...univSusp,
    };
  }

  if (config.bikeWheelNodes) {
    const frontNode = orientedWrapper.getObjectByName(config.bikeWheelNodes.front);
    const rearNode = orientedWrapper.getObjectByName(config.bikeWheelNodes.rear);
    const computeNodeVertexBox = (obj) => {
      const tireBox = new THREE.Box3();
      const fullBox = new THREE.Box3();
      const mBox = new THREE.Box3();
      const vTmp = new THREE.Vector3();
      const mSize = new THREE.Vector3();
      const toWrapper = new THREE.Matrix4();
      if (!obj) return fullBox;
      obj.traverse((ch) => {
        if (!ch.isMesh || !ch.visible || !ch.geometry?.attributes?.position) return;
        toWrapper.multiplyMatrices(invWrapper, ch.matrixWorld);
        const posA = ch.geometry.attributes.position;
        mBox.makeEmpty();
        for (let i = 0; i < posA.count; i++) {
          vTmp.fromBufferAttribute(posA, i).applyMatrix4(toWrapper);
          mBox.expandByPoint(vTmp);
        }
        fullBox.union(mBox);
        mBox.getSize(mSize);
        if (mBox.min.y < 0.08 && mSize.y > 0.35 && mSize.x > 0.04) {
          tireBox.union(mBox);
        }
      });
      return !tireBox.isEmpty() ? tireBox : fullBox;
    };
    const fBox = computeNodeVertexBox(frontNode);
    const rBox = computeNodeVertexBox(rearNode);
    const baseMinY = (!fBox.isEmpty() && !rBox.isEmpty()) ? Math.min(fBox.min.y, rBox.min.y) : 0;
    const fOwnX = !fBox.isEmpty() ? (fBox.min.x + fBox.max.x) * 0.5 : 0;
    const rOwnX = !rBox.isEmpty() ? (rBox.min.x + rBox.max.x) * 0.5 : 0;
    const usedSet = new Set();
    const builtWheels = [];
    let rSum = 0;
    let rCnt = 0;
    for (const [isFront, node, refBox, ownX] of [
      [true, frontNode, fBox, fOwnX],
      [false, rearNode, rBox, rOwnX],
    ]) {
      if (!node || refBox.isEmpty()) continue;
      const center = new THREE.Vector3(
        0,
        (refBox.min.y + refBox.max.y) * 0.5,
        (refBox.min.z + refBox.max.z) * 0.5,
      );
      refBox.getSize(tmpS);
      const wr = THREE.MathUtils.clamp(tmpS.y * 0.5, 0.25, 0.42);
      rSum += wr;
      rCnt++;
      const steerPivot = new THREE.Group();
      if (isFront) {
        steerPivot.position.copy(center).sub(frontAssemblyPivot.position);
        frontAssemblyPivot.add(steerPivot);
      } else {
        steerPivot.position.copy(center);
        orientedWrapper.add(steerPivot);
      }
      const spinPivot = new THREE.Group();
      steerPivot.add(spinPivot);
      orientedWrapper.updateMatrixWorld(true);
      const wMeshes = [];
      node.traverse((ch) => {
        if (ch.isMesh && ch.visible) {
          wMeshes.push(ch);
          usedSet.add(ch);
        }
      });
      for (const m of wMeshes) spinPivot.attach(m);
      if (spinPivot.children.length > 1) {
        batchStaticCarMeshes(spinPivot, new Set());
        spinPivot.traverse((ch) => {
          if (ch.isMesh) usedSet.add(ch);
        });
      }
      if (Math.abs(ownX) > 0.0001 && Math.abs(ownX) < 0.025) {
        steerPivot.position.x -= ownX;
      }
      const liftY = refBox.min.y - baseMinY;
      if (liftY > 0.0005 && liftY < 0.018) {
        steerPivot.position.y -= liftY;
      }
      builtWheels.push({
        wheelRoot: steerPivot,
        spinGroup: spinPivot,
        isFront,
        steerAxis: 'y',
        spinAxis: 'x',
        restY: steerPivot.position.y,
        parentSteers: isFront,
      });
    }

    const frontSteerRoot = builtWheels.find((w) => w.isFront)?.wheelRoot || null;
    if (frontSteerRoot && Array.isArray(config.bikeWheelNodes.frontSteerExtra)) {
      orientedWrapper.updateMatrixWorld(true);
      for (const extraName of config.bikeWheelNodes.frontSteerExtra) {
        const extraObj = orientedWrapper.getObjectByName(extraName);
        if (!extraObj) continue;
        const extraMeshes = [];
        extraObj.traverse((ch) => {
          if (ch.isMesh && ch.visible && !usedSet.has(ch)) {
            extraMeshes.push(ch);
            usedSet.add(ch);
          }
        });
        for (const em of extraMeshes) {
          if (!em.userData.origParentName && em.parent?.name) em.userData.origParentName = em.parent.name;
          (config.bikeAttachSteerExtraToAssembly ? frontAssemblyPivot : frontSteerRoot).attach(em);
        }
      }
    }
    if (Array.isArray(config.bikeWheelNodes.frontSteerAssemblyExtra)) {
      orientedWrapper.updateMatrixWorld(true);
      for (const extraName of config.bikeWheelNodes.frontSteerAssemblyExtra) {
        const extraObj = orientedWrapper.getObjectByName(extraName);
        if (!extraObj) continue;
        const extraMeshes = [];
        extraObj.traverse((ch) => {
          if (ch.isMesh && ch.visible && !usedSet.has(ch)) {
            extraMeshes.push(ch);
            usedSet.add(ch);
          }
        });
        for (const em of extraMeshes) {
          if (!em.userData.origParentName && em.parent?.name) em.userData.origParentName = em.parent.name;
          frontAssemblyPivot.attach(em);
        }
      }
    }

    orientedWrapper.updateMatrixWorld(true);
    const flexCablesFallback = [];
  const frontTurnMeshes = [];
    const th = config.bikeFrontSteerBounds || { minHandleY: 0.905, minHandleZ: 0.25, maxHandleZ: 0.55, minForkZ: 0.34, centerForkZ: 0.42 };
    orientedWrapper.traverse((ch) => {
      if (!ch.isMesh || !ch.visible || usedSet.has(ch)) return;
      tmpBox.setFromObject(ch);
      if (tmpBox.isEmpty()) return;
      tmpBox.applyMatrix4(invWrapper);
      tmpBox.getCenter(tmpC);
      tmpBox.getSize(tmpS);
      const isHandlebarOrMirror = tmpBox.min.y >= th.minHandleY && tmpC.z >= th.minHandleZ && tmpC.z <= th.maxHandleZ && tmpS.z < 0.38;
      const isFrontForkOrLamp = tmpC.z >= th.centerForkZ && tmpBox.min.z >= th.minForkZ && tmpS.z < 0.65;
      if (isHandlebarOrMirror || isFrontForkOrLamp) {
        frontTurnMeshes.push(ch);
      }
    });
    for (const fm of frontTurnMeshes) frontAssemblyPivot.attach(fm);

    attachSteerRakeAxis(builtWheels);

    // 1) REAL ZERO-GAP TELESCOPIC FRONT FORK SLIDER + INNER CHROME STANCHION EXTENSIONS
    // Slides lower fork legs + front mudguard + reflectors + brake caliper + front axle + front wheel strictly along steerRakeAxis!
    let frontForkSliderGroup = null;
    if (frontSteerRoot && Array.isArray(config.bikeForkSliderNodes) && config.bikeForkSliderNodes.length) {
      orientedWrapper.updateMatrixWorld(true);
      frontAssemblyPivot.updateMatrixWorld(true);
      frontForkSliderGroup = new THREE.Group();
      frontForkSliderGroup.name = 'BikeFrontForkSlider';
      frontAssemblyPivot.add(frontForkSliderGroup);
      frontForkSliderGroup.attach(frontSteerRoot);
      const sliderSeen = new Set();
      frontSteerRoot.traverse((ch) => sliderSeen.add(ch));
      for (const sName of config.bikeForkSliderNodes) {
        const sObj = orientedWrapper.getObjectByName(sName);
        if (!sObj || sliderSeen.has(sObj)) continue;
        const sMeshes = [];
        sObj.traverse((ch) => {
          if (ch.isMesh && !sliderSeen.has(ch)) {
            sMeshes.push(ch);
            sliderSeen.add(ch);
          }
        });
        for (const sm of sMeshes) {
          frontForkSliderGroup.attach(sm);
        }
      }
      // Measure actual upper chrome stanchion tube centers/radius from GLB geometry & add deep telescoping chrome extensions
      // inside the lower sliders so even at raised ride height + max rebound droop, there is 0.000mm gap!
      if (config.bikeForkStanchionNode) {
        const stanchionMesh = orientedWrapper.getObjectByName(config.bikeForkStanchionNode);
        if (stanchionMesh && stanchionMesh.isMesh && stanchionMesh.geometry?.attributes?.position) {
          stanchionMesh.updateMatrixWorld(true);
          const invWrapM = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
          const toWrap = new THREE.Matrix4().multiplyMatrices(invWrapM, stanchionMesh.matrixWorld);
          const posAttr = stanchionMesh.geometry.attributes.position;
          const vTmp = new THREE.Vector3();
          const sideVerts = [[], []];
          for (let i = 0; i < posAttr.count; i++) {
            vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(toWrap);
            sideVerts[vTmp.x >= 0 ? 0 : 1].push(vTmp.x, vTmp.y, vTmp.z);
          }
          const upAxis = new THREE.Vector3(0, 1, 0);
          const chromeMat = Array.isArray(stanchionMesh.material) ? stanchionMesh.material[0] : stanchionMesh.material;
          const exactForkAxes = [];
          const extLen = 0.28;
          for (let si = 0; si < 2; si++) {
            const arr = sideVerts[si];
            const n = arr.length / 3;
            if (n < 8) continue;
            let xMin = 9, xMax = -9, yMin = 9, yMax = -9;
            for (let i = 0; i < n; i++) {
              const vx = arr[i * 3], vy = arr[i * 3 + 1];
              if (vx < xMin) xMin = vx;
              if (vx > xMax) xMax = vx;
              if (vy < yMin) yMin = vy;
              if (vy > yMax) yMax = vy;
            }
            // Measure BOTH top-20% and bottom-20% slices of each chrome stanchion tube for exact 3D centerline & true fork rake axis!
            const topBand = yMax - (yMax - yMin) * 0.22;
            const botBand = yMin + (yMax - yMin) * 0.22;
            let tx = 0, ty = 0, tz = 0, tc = 0;
            let bx = 0, by = 0, bz = 0, bc = 0;
            for (let i = 0; i < n; i++) {
              const vx = arr[i * 3], vy = arr[i * 3 + 1], vz = arr[i * 3 + 2];
              if (vy >= topBand) { tx += vx; ty += vy; tz += vz; tc++; }
              if (vy <= botBand) { bx += vx; by += vy; bz += vz; bc++; }
            }
            const topPt = tc ? new THREE.Vector3(tx / tc, ty / tc, tz / tc) : new THREE.Vector3((xMin + xMax) * 0.5, yMax - 0.02, 0.48);
            const botPt = bc ? new THREE.Vector3(bx / bc, by / bc, bz / bc) : topPt.clone().add(new THREE.Vector3(0, -0.15, 0.095));
            const tubeAxis = new THREE.Vector3().subVectors(topPt, botPt);
            tubeAxis.x = 0; // Keep purely in YZ symmetry plane
            if (tubeAxis.lengthSq() > 1e-5) {
              tubeAxis.normalize();
              exactForkAxes.push(tubeAxis);
            } else {
              tubeAxis.set(0, 0.848, -0.530).normalize();
            }
            const cx = (topPt.x + botPt.x) * 0.5;
            const rad = THREE.MathUtils.clamp((xMax - xMin) * 0.43, 0.013, 0.0185);
            const alignQ = new THREE.Quaternion().setFromUnitVectors(upAxis, tubeAxis);
            const extMesh = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, extLen, 16), chromeMat);
            extMesh.name = `BikeForkChromeExt_${si === 0 ? 'L' : 'R'}`;
            extMesh.position.set(
              cx - tubeAxis.x * (extLen * 0.5),
              topPt.y - tubeAxis.y * (extLen * 0.5),
              topPt.z - tubeAxis.z * (extLen * 0.5),
            );
            extMesh.quaternion.copy(alignQ);
            orientedWrapper.add(extMesh);
            extMesh.updateMatrixWorld(true);
            frontAssemblyPivot.attach(extMesh);
          }
          if (exactForkAxes.length) {
            const avgAxis = new THREE.Vector3();
            for (const a of exactForkAxes) avgAxis.add(a);
            avgAxis.x = 0;
            avgAxis.normalize();
            frontForkSliderGroup.userData.forkSlideAxis = avgAxis;
          }
        }
      }
    }

    // 2) REAL PIVOTING REAR SWINGARM + TWIN NITROX GAS SHOCK LINKAGE (RUNTIME-MEASURED MILLIMETER-ACCURATE!)
    let rearSwingarmPivot = null;
    let rearSwingarmArmLen = 0.451;
    let frontWheelZLocal = 0.719;
    let rearWheelZLocal = -0.623;
    const frontWheelEntry = builtWheels.find((w) => w.isFront) || null;
    const rearWheelEntry = builtWheels.find((w) => !w.isFront) || null;
    orientedWrapper.updateMatrixWorld(true);
    const invWrapperMat = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
    const boxInWrapper = (obj) => {
      const b = new THREE.Box3().setFromObject(obj);
      if (b.isEmpty()) return b;
      return b.applyMatrix4(invWrapperMat);
    };
    if (frontWheelEntry?.wheelRoot) {
      const fb = boxInWrapper(frontWheelEntry.wheelRoot);
      if (!fb.isEmpty()) frontWheelZLocal = (fb.min.z + fb.max.z) * 0.5;
    }
    if (rearWheelEntry?.wheelRoot) {
      const rb = boxInWrapper(rearWheelEntry.wheelRoot);
      if (!rb.isEmpty()) rearWheelZLocal = (rb.min.z + rb.max.z) * 0.5;
    }

    const rearShockLinkages = [];
    const swCfg = config.bikeRearSwingarmConfig;
    if (rearWheelEntry?.wheelRoot && swCfg) {
      let pivX = 0, pivY = 0.40, pivZ = -0.17;
      const swMesh = swCfg.swingarmMeshName ? orientedWrapper.getObjectByName(swCfg.swingarmMeshName) : null;
      if (swMesh) {
        const swb = boxInWrapper(swMesh);
        if (!swb.isEmpty()) {
          pivX = 0;
          pivY = (swb.min.y + swb.max.y) * 0.5;
          pivZ = swb.max.z - 0.018; // Exact front frame pivot bolt of box-section swingarm!
        }
      } else if (Array.isArray(swCfg.pivot)) {
        [pivX, pivY, pivZ] = swCfg.pivot;
      }

      rearSwingarmPivot = new THREE.Group();
      rearSwingarmPivot.name = 'BikeRearSwingarmPivot';
      rearSwingarmPivot.position.set(pivX, pivY, pivZ);
      orientedWrapper.add(rearSwingarmPivot);
      rearSwingarmPivot.updateMatrixWorld(true);
      rearSwingarmArmLen = Math.max(0.28, Math.abs(rearWheelZLocal - pivZ));

      // Attach rear wheel root so tire + disc + rim pivot mechanically with the swingarm!
      rearSwingarmPivot.attach(rearWheelEntry.wheelRoot);
      const swSeen = new Set();
      rearWheelEntry.wheelRoot.traverse((ch) => swSeen.add(ch));
      const swAttachList = [];
      for (const nName of (swCfg.nodeNames || [])) {
        const obj = orientedWrapper.getObjectByName(nName);
        if (obj && !swSeen.has(obj)) {
          obj.traverse((ch) => {
            if (ch.isMesh && !swSeen.has(ch)) {
              swAttachList.push(ch);
              swSeen.add(ch);
            }
          });
        }
      }
      if (Array.isArray(swCfg.parentPrefixes) && swCfg.parentPrefixes.length) {
        orientedWrapper.traverse((ch) => {
          if (!ch.isMesh || swSeen.has(ch)) return;
          const pName = ch.parent?.name || ch.userData?.origParentName || '';
          if (swCfg.parentPrefixes.some((pf) => pName.startsWith(pf))) {
            swAttachList.push(ch);
            swSeen.add(ch);
          }
        });
      }
      for (const sm of swAttachList) {
        rearSwingarmPivot.attach(sm);
      }

      // Build Twin Rear Nitrox Gas Shock Linkages (Left & Right) measured directly from actual anchor nodes!
      if (Array.isArray(config.bikeRearShocksConfig)) {
        orientedWrapper.updateMatrixWorld(true);
        const negY = new THREE.Vector3(0, -1, 0);
        let sharedRodMat = null;
        for (const sc of config.bikeRearShocksConfig) {
          const topObj = sc.topAnchorNode ? orientedWrapper.getObjectByName(sc.topAnchorNode) : null;
          const botObj = sc.botAnchorNode ? orientedWrapper.getObjectByName(sc.botAnchorNode) : null;
          const topPos = new THREE.Vector3();
          const botPos = new THREE.Vector3();
          if (topObj) {
            const tb = boxInWrapper(topObj);
            if (!tb.isEmpty()) tb.getCenter(topPos);
          }
          if (botObj) {
            const bb = boxInWrapper(botObj);
            if (!bb.isEmpty()) bb.getCenter(botPos);
          }
          if (topPos.lengthSq() < 1e-4 && Array.isArray(sc.top)) topPos.set(...sc.top);
          if (botPos.lengthSq() < 1e-4 && Array.isArray(sc.bot)) botPos.set(...sc.bot);
          // Align shock plane X to midpoint of top/bot eyes so piston rod stays perfectly coaxial
          const shockX = (topPos.x + botPos.x) * 0.5;
          topPos.x = shockX;
          botPos.x = shockX;

          const restVec = new THREE.Vector3().subVectors(botPos, topPos);
          const restLen = Math.max(0.18, restVec.length());
          const restDir = restVec.clone().normalize();
          const restAxisQuat = new THREE.Quaternion().setFromUnitVectors(negY, restDir);

          // Upper pivot anchored at top subframe eye, oriented so local -Y points along the shock axis!
          const upperPivot = new THREE.Group();
          upperPivot.name = `BikeRearShockUpper_${sc.side}`;
          upperPivot.position.copy(topPos);
          upperPivot.quaternion.copy(restAxisQuat);
          orientedWrapper.add(upperPivot);

          // Child springGroup inside upperPivot: scaling scale.y compresses/extends coils purely along the shock axis!
          const springGroup = new THREE.Group();
          springGroup.name = `BikeRearShockSpring_${sc.side}`;
          upperPivot.add(springGroup);
          upperPivot.updateMatrixWorld(true);

          for (const uName of (sc.upperNodes || [])) {
            const uObj = orientedWrapper.getObjectByName(uName);
            if (!uObj) continue;
            if (!sharedRodMat && uObj.isMesh && /Chrome/i.test(uObj.material?.name || '')) {
              sharedRodMat = uObj.material;
            }
            upperPivot.attach(uObj);
          }
          for (const spName of (sc.springNodes || [])) {
            const spObj = orientedWrapper.getObjectByName(spName);
            if (spObj) springGroup.attach(spObj);
          }

          // Inner mirror-chrome damper piston rod anchored at top eye running all the way through the lower cup -> ZERO gap on droop!
          const rodMat = sharedRodMat || new THREE.MeshStandardMaterial({
            color: 0xe6ecf2, metalness: 0.96, roughness: 0.10, envMapIntensity: 1.4,
          });
          const rodLen = restLen * 1.14;
          const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0082, rodLen, 12), rodMat);
          rodMesh.name = `BikeRearShockPistonRod_${sc.side}`;
          rodMesh.position.set(0, -rodLen * 0.5, 0);
          upperPivot.add(rodMesh);

          // Lower shock cylinder & clevis anchored at moving swingarm bottom mount, oriented coaxially with upperPivot!
          const lowerPivot = new THREE.Group();
          lowerPivot.name = `BikeRearShockLower_${sc.side}`;
          lowerPivot.position.copy(botPos);
          lowerPivot.quaternion.copy(restAxisQuat);
          orientedWrapper.add(lowerPivot);
          lowerPivot.updateMatrixWorld(true);
          for (const lName of (sc.lowerNodes || [])) {
            const lObj = orientedWrapper.getObjectByName(lName);
            if (lObj) lowerPivot.attach(lObj);
          }

          rearShockLinkages.push({
            upperPivot,
            springGroup,
            lowerPivot,
            topPos,
            restLen,
            pivotY: pivY,
            pivotZ: pivZ,
            botX: shockX,
            botRelY: botPos.y - pivY,
            botRelZ: botPos.z - pivZ,
          });
        }
      }
    }

    // If this bike uses universal zero-gap suspension (e.g., KTM Enduro Dirt Bike) instead of discrete node linkages:
    if (!frontForkSliderGroup && !rearSwingarmPivot && config.bikeUniversalSusp) {
      const univSusp = installUniversalBikeSuspension(builtWheels, flexCablesFallback);
      return {
        wheels: builtWheels,
        frontAssemblyPivot,
        wheelRadius: rCnt ? rSum / rCnt : 0.31,
        ...univSusp,
      };
    }

    return {
      wheels: builtWheels,
      frontAssemblyPivot,
      frontForkSliderGroup,
      rearSwingarmPivot,
      rearSwingarmArmLen,
      rearShockLinkages,
      frontWheelZLocal,
      rearWheelZLocal,
      wheelRadius: rCnt ? rSum / rCnt : 0.31,
    };
  }

  const frontBucket = { meshes: [], tireBox: new THREE.Box3(), allBox: new THREE.Box3() };
  const rearBucket = { meshes: [], tireBox: new THREE.Box3(), allBox: new THREE.Box3() };
  const allSmallMeshes = [];
  orientedWrapper.traverse((ch) => {
    if (!ch.isMesh || !ch.visible) return;
    tmpBox.setFromObject(ch);
    if (tmpBox.isEmpty()) return;
    tmpBox.applyMatrix4(invWrapper);
    tmpBox.getCenter(tmpC);
    tmpBox.getSize(tmpS);
    if (Math.abs(tmpC.x) > 0.16 || tmpC.y > 0.62 || Math.max(tmpS.x, tmpS.y, tmpS.z) > 0.72) return;
    const aspectYZ = Math.max(tmpS.y, tmpS.z) / Math.max(0.01, Math.min(tmpS.y, tmpS.z));
    const isCircularWheelPart = tmpS.y > 0.24 && tmpS.z > 0.24 && aspectYZ < 1.24 && tmpS.x < 0.28;
    allSmallMeshes.push({ mesh: ch, box: tmpBox.clone(), center: tmpC.clone(), size: tmpS.clone(), isCircularWheelPart });
    if (isCircularWheelPart && tmpBox.min.y < 0.24) {
      if (tmpC.z > 0.38) {
        frontBucket.meshes.push(ch);
        frontBucket.tireBox.union(tmpBox);
        frontBucket.allBox.union(tmpBox);
      } else if (tmpC.z < -0.32) {
        rearBucket.meshes.push(ch);
        rearBucket.tireBox.union(tmpBox);
        rearBucket.allBox.union(tmpBox);
      }
    }
  });

  const fCenter = !frontBucket.tireBox.isEmpty() ? frontBucket.tireBox.getCenter(new THREE.Vector3()) : null;
  const rCenter = !rearBucket.tireBox.isEmpty() ? rearBucket.tireBox.getCenter(new THREE.Vector3()) : null;
  const usedSet = new Set([...frontBucket.meshes, ...rearBucket.meshes]);
  for (const item of allSmallMeshes) {
    if (usedSet.has(item.mesh)) continue;
    if (fCenter && Math.hypot(item.center.y - fCenter.y, item.center.z - fCenter.z) < 0.13 && item.size.y < 0.60 && item.size.z < 0.60) {
      frontBucket.meshes.push(item.mesh);
      usedSet.add(item.mesh);
    } else if (rCenter && Math.hypot(item.center.y - rCenter.y, item.center.z - rCenter.z) < 0.13 && item.size.y < 0.60 && item.size.z < 0.60) {
      rearBucket.meshes.push(item.mesh);
      usedSet.add(item.mesh);
    }
  }

  const builtWheels = [];
  let rSum = 0;
  let rCnt = 0;
  for (const [isFront, b] of [[true, frontBucket], [false, rearBucket]]) {
    if (!b.meshes.length) continue;
    const refBox = !b.tireBox.isEmpty() ? b.tireBox : b.allBox;
    const center = new THREE.Vector3(0, (refBox.min.y + refBox.max.y) * 0.5, (refBox.min.z + refBox.max.z) * 0.5);
    refBox.getSize(tmpS);
    const wr = THREE.MathUtils.clamp(tmpS.y * 0.5, 0.25, 0.42);
    rSum += wr; rCnt++;
    const steerPivot = new THREE.Group();
    if (isFront) {
      steerPivot.position.copy(center).sub(frontAssemblyPivot.position);
      frontAssemblyPivot.add(steerPivot);
    } else {
      steerPivot.position.copy(center);
      orientedWrapper.add(steerPivot);
    }
    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);
    orientedWrapper.updateMatrixWorld(true);
    for (const m of b.meshes) spinPivot.attach(m);
    // Add subtle metallic alloy rim spoke accents & valve stem so wheel rotation is crisp and unmistakable in motion
    const spokeAccentMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.85, roughness: 0.24 });
    spokeAccentMat.userData.isBikeSpoke = true;
    const rimR = wr * 0.72;
    const spokeGeo = new THREE.BoxGeometry(0.036, rimR * 1.92, 0.011);
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Mesh(spokeGeo, spokeAccentMat);
      sp.rotation.x = (k * Math.PI) / 3;
      spinPivot.add(sp);
      usedSet.add(sp);
    }
    const markerGeo = new THREE.BoxGeometry(0.052, 0.022, 0.034);
    const markerMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.65, roughness: 0.28 });
    markerMat.userData.isBikeSpoke = true;
    for (let s = 0; s < 2; s++) {
      const mk = new THREE.Mesh(markerGeo, markerMat);
      const ang = s * Math.PI;
      mk.position.set(0, Math.cos(ang) * (wr * 0.77), Math.sin(ang) * (wr * 0.77));
      mk.rotation.x = ang;
      spinPivot.add(mk);
      usedSet.add(mk);
    }
    if (spinPivot.children.length > 1) {
      batchStaticCarMeshes(spinPivot, new Set());
    }
    builtWheels.push({ wheelRoot: steerPivot, spinGroup: spinPivot, isFront, steerAxis: 'y', spinAxis: 'x', restY: steerPivot.position.y, parentSteers: isFront });
  }

  orientedWrapper.updateMatrixWorld(true);
  const flexCablesFallback = [];
  const frontTurnMeshes = [];
  const frontMudguardMeshes = [];
  const rearChainMeshes = [];
  const frontSteerRoot = builtWheels.find((w) => w.isFront)?.wheelRoot || null;
  const rearSteerRoot = builtWheels.find((w) => !w.isFront)?.wheelRoot || null;
  orientedWrapper.traverse((ch) => {
    if (!ch.isMesh || !ch.visible || usedSet.has(ch)) return;
    tmpBox.setFromObject(ch);
    if (tmpBox.isEmpty()) return;
    tmpBox.applyMatrix4(invWrapper);
    tmpBox.getCenter(tmpC);
    tmpBox.getSize(tmpS);
    // Attach front mudguard directly to frontSteerRoot (moves vertically WITH front wheel, NEVER clips into tire during suspension travel!)
    const isFrontMudguard = frontSteerRoot && tmpBox.max.z > 0.72 && tmpBox.min.z > 0.30 && tmpBox.min.y > 0.25 && tmpBox.max.y < 0.72 && Math.abs(tmpC.x) < 0.08 && tmpS.z > 0.32;
    if (isFrontMudguard) {
      frontMudguardMeshes.push(ch);
      return;
    }
    // Attach drive chain directly to rearSteerRoot (outside spinPivot) so the chain stays 100% aligned & seated on the rear sprocket!
    const isDriveChain = rearSteerRoot && tmpBox.min.z < -0.66 && tmpBox.max.z > -0.12 && tmpBox.min.x > 0.042 && tmpBox.max.x < 0.074 && tmpBox.min.y > 0.15 && tmpBox.max.y < 0.48;
    if (isDriveChain) {
      rearChainMeshes.push(ch);
      return;
    }
    // Turn the ENTIRE front steering assembly: handlebars + rubber grips + riser clamp + upper triple-tree + levers + mirrors + gauges + headlight + forks!
    // Exclude fuel tank & engine while including the steering stem & flex-bending front cables bridging neck to handlebars.
    const isHandlebarOrMirror = tmpBox.min.y >= 0.905 && tmpC.z >= 0.25 && tmpC.z <= 0.55 && tmpS.z < 0.35;
    const isFrontForkOrLamp = tmpC.z >= 0.42 && tmpBox.min.z >= 0.34 && tmpS.z < 0.65;
    const isSteerStemClamp = tmpBox.min.y >= 0.74 && tmpBox.max.y <= 0.97 && tmpC.z >= 0.36 && tmpBox.min.z >= 0.315 && Math.abs(tmpC.x) < 0.08 && tmpS.z < 0.22;
    if (isHandlebarOrMirror || isFrontForkOrLamp || isSteerStemClamp) {
      frontTurnMeshes.push(ch);
    } else if (tmpBox.max.y >= 0.82 && tmpBox.min.y < 0.88 && tmpBox.max.z >= 0.35 && tmpBox.min.z < 0.33 && Math.max(tmpS.x, tmpS.y, tmpS.z) > 0.18 && Math.min(tmpS.x, tmpS.y) < 0.18) {
      const yLo = Math.max(0.66, tmpBox.min.y + 0.08);
      const yHi = Math.max(yLo + 0.08, tmpBox.max.y - 0.04);
      flexCablesFallback.push({ mesh: ch, weightFn: (v) => THREE.MathUtils.smoothstep(v.y, yLo, yHi) });
    }
  });
  for (const fm of frontTurnMeshes) {
    if (!fm.userData.origParentName && fm.parent?.name) fm.userData.origParentName = fm.parent.name;
    frontAssemblyPivot.attach(fm);
  }
  if (frontSteerRoot) {
    for (const mg of frontMudguardMeshes) {
      if (!mg.userData.origParentName && mg.parent?.name) mg.userData.origParentName = mg.parent.name;
      frontSteerRoot.attach(mg);
    }
  }
  if (rearSteerRoot) {
    for (const chM of rearChainMeshes) {
      if (!chM.userData.origParentName && chM.parent?.name) chM.userData.origParentName = chM.parent.name;
      rearSteerRoot.attach(chM);
    }
  }

  attachSteerRakeAxis(builtWheels);
  const univSuspFallback = installUniversalBikeSuspension(builtWheels, flexCablesFallback);
  return {
    wheels: builtWheels,
    frontAssemblyPivot,
    flexCables: flexCablesFallback,
    wheelRadius: rCnt ? rSum / rCnt : 0.32,
    ...univSuspFallback,
  };
}

let cachedCNGTireTex = null;
function getCNGTireTexture() {
  if (cachedCNGTireTex) return cachedCNGTireTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1e23';
  ctx.fillRect(0, 0, 256, 256);
  // Crisp circumferential Bajaj 4.00-8 tread grooves & shoulder blocks so spinning is clearly visible!
  ctx.fillStyle = '#101216';
  for (const gx of [46, 98, 158, 210]) {
    ctx.fillRect(gx - 5, 0, 10, 256);
  }
  ctx.strokeStyle = '#0d0f12';
  ctx.lineWidth = 5;
  for (let y = 0; y < 256; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(44, y + 10);
    ctx.moveTo(256, y);
    ctx.lineTo(212, y + 10);
    ctx.moveTo(52, y + 5);
    ctx.lineTo(94, y + 13);
    ctx.moveTo(204, y + 5);
    ctx.lineTo(162, y + 13);
    ctx.moveTo(106, y);
    ctx.lineTo(150, y + 8);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 256; y += 22) {
    ctx.fillRect(110, y + 11, 36, 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  cachedCNGTireTex = tex;
  return tex;
}

function buildRealisticCNGWheel(radius = 0.245, width = 0.132, isFront = false, outboardSign = 1) {
  const wheelGroup = new THREE.Group();
  const hw = width * 0.5;
  const rimR = radius * 0.54; // Authentic chunky 8-inch Bajaj RE CNG wheel ratio

  const tireTex = getCNGTireTexture();
  const tireMat = new THREE.MeshStandardMaterial({
    name: 'CNG_Proc_Tire',
    color: 0x20242a,
    map: tireTex,
    roughness: 0.84,
    metalness: 0.06,
    envMapIntensity: 0.55,
  });
  tireMat.userData = { keepMaterial: true };

  const rimMat = new THREE.MeshStandardMaterial({
    name: 'CNG_Proc_Rim',
    color: 0xc2cbd4,
    roughness: 0.34,
    metalness: 0.66,
    envMapIntensity: 1.45,
  });
  rimMat.userData = { keepMaterial: true };

  const darkSteelMat = new THREE.MeshStandardMaterial({
    name: 'CNG_Proc_DarkSteel',
    color: 0x1d2228,
    roughness: 0.52,
    metalness: 0.55,
  });
  darkSteelMat.userData = { keepMaterial: true };

  const chromeLugMat = new THREE.MeshStandardMaterial({
    name: 'CNG_Proc_Lug',
    color: 0xe6edf4,
    roughness: 0.20,
    metalness: 0.90,
    envMapIntensity: 1.7,
  });
  chromeLugMat.userData = { keepMaterial: true };

  // 1) Rounded balloon tire profile (LatheGeometry around Y, rotated around Z so wheel axle = X!)
  const tirePts = [
    new THREE.Vector2(rimR - 0.004, -hw * 0.72),
    new THREE.Vector2(rimR + 0.022, -hw * 0.92),
    new THREE.Vector2(radius * 0.82, -hw * 1.02),
    new THREE.Vector2(radius * 0.96, -hw * 0.84),
    new THREE.Vector2(radius, -hw * 0.48),
    new THREE.Vector2(radius, hw * 0.48),
    new THREE.Vector2(radius * 0.96, hw * 0.84),
    new THREE.Vector2(radius * 0.82, hw * 1.02),
    new THREE.Vector2(rimR + 0.022, hw * 0.92),
    new THREE.Vector2(rimR - 0.004, hw * 0.72),
  ];
  const tireGeo = new THREE.LatheGeometry(tirePts, 32);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheelGroup.add(tireMesh);

  // Subtle raised sidewall molding ring on both sides
  for (const s of [-1, 1]) {
    const swRing = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.76, 0.004, 8, 28), darkSteelMat);
    swRing.rotation.y = Math.PI / 2;
    swRing.position.x = s * hw * 0.97;
    wheelGroup.add(swRing);
  }

  // 2) Stamped steel deep-dish split rim (authentic Bajaj RE CNG silver-grey steel rim)
  const rimPts = [
    new THREE.Vector2(0.018, -hw * 0.30),
    new THREE.Vector2(rimR * 0.56, -hw * 0.30),
    new THREE.Vector2(rimR * 0.78, -hw * 0.62),
    new THREE.Vector2(rimR + 0.006, -hw * 0.74),
    new THREE.Vector2(rimR + 0.010, -hw * 0.64),
    new THREE.Vector2(rimR - 0.008, -hw * 0.52),
    new THREE.Vector2(rimR - 0.008, hw * 0.52),
    new THREE.Vector2(rimR + 0.010, hw * 0.64),
    new THREE.Vector2(rimR + 0.006, hw * 0.74),
    new THREE.Vector2(rimR * 0.78, hw * 0.62),
    new THREE.Vector2(rimR * 0.56, hw * 0.30),
    new THREE.Vector2(0.018, hw * 0.30),
  ];
  const rimGeo = new THREE.LatheGeometry(rimPts, 28);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(rimMesh);

  // 3) Wheel face details: dark vent cutouts, domed center hubcap & 4 chrome lug nuts
  const faceSides = isFront ? [-1, 1] : [outboardSign];
  for (const s of faceSides) {
    // 6 radial cooling slots around the stamped steel disc
    const slotGeo = new THREE.BoxGeometry(0.008, 0.022, 0.014);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const slot = new THREE.Mesh(slotGeo, darkSteelMat);
      slot.position.set(s * hw * 0.44, Math.cos(ang) * rimR * 0.72, Math.sin(ang) * rimR * 0.72);
      slot.rotation.x = ang;
      wheelGroup.add(slot);
    }
    // Raised center hubcap dome
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.036, 0.026, 16), rimMat);
    hubCap.rotation.z = Math.PI / 2;
    hubCap.position.x = s * (hw * 0.38);
    wheelGroup.add(hubCap);

    const dustCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 0.018, 12), darkSteelMat);
    dustCap.rotation.z = Math.PI / 2;
    dustCap.position.x = s * (hw * 0.50);
    wheelGroup.add(dustCap);

    // 4 chrome lug nuts around bolt circle
    const lugGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.016, 6);
    lugGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const lug = new THREE.Mesh(lugGeo, chromeLugMat);
      lug.position.set(s * (hw * 0.36), Math.cos(ang) * 0.056, Math.sin(ang) * 0.056);
      wheelGroup.add(lug);
    }
  }

  // 4) Inboard dark iron brake drum
  const brakeDrum = new THREE.Mesh(new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, hw * 0.78, 18), darkSteelMat);
  brakeDrum.rotation.z = Math.PI / 2;
  brakeDrum.position.x = isFront ? 0 : -outboardSign * hw * 0.22;
  wheelGroup.add(brakeDrum);

  return wheelGroup;
}

// Single shared scene-level headlight SpotLight (1 permanently-visible SpotLight with intensity=0 when off).
// Eliminates ~20 per-vehicle SpotLights & PointLights so NUM_SPOT_LIGHTS=1 NEVER changes at runtime
// -> ZERO full-scene WebGL shader recompilation freezes + ~20% faster world fragment shaders!
const sharedHeadlightPoolByScene = new WeakMap();
function getSharedHeadlightPool(scene) {
  let pool = sharedHeadlightPoolByScene.get(scene);
  if (pool) return pool;
  const spot = new THREE.SpotLight(0xfff6dc, 0, 56, Math.PI * 0.28, 0.56, 1.35);
  spot.castShadow = false;
  spot.visible = true; // Permanently true -> ZERO shader recompiles!
  const tgt = new THREE.Object3D();
  scene.add(spot, tgt);
  spot.target = tgt;
  pool = { spots: [{ spot, tgt }], ownerId: null, tmpPos: new THREE.Vector3(), tmpTgt: new THREE.Vector3(), tmpPosB: new THREE.Vector3(), tmpTgtB: new THREE.Vector3() };
  sharedHeadlightPoolByScene.set(scene, pool);
  return pool;
}

/**
 * Creates a drivable 3D car (BMW M3, Toyota Alphard 2025, Toyota Corolla 2017, etc.)
 * with 4-wheel rigging, clearcoat reflections, engine/horn audio, and Khulna street collisions.
 */
export function createDrivableCar(scene, manager, config) {
  const baseCfgId = String(config.id || '').replace(/_spawn_.*$/, '');
  const paintPresets = config.paintPresets || BMW_PAINT_PRESETS;
  const root = new THREE.Group();
  root.name = `DrivableCar_${config.id}`;
  scene.add(root);

  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const contactShadowPivot = new THREE.Group();
  root.add(contactShadowPivot);
  const contactShadow = createUnderbodyContactShadow(
    (config.isBike || config.isBicycle) ? 0.34 : (config.width || 1.88),
    config.targetLength || 4.4,
  );
  contactShadowPivot.add(contactShadow);
  let contactShadowBaseOpacity = 0.40;

  // Instant glowing holographic vehicle spawn pad while GLB downloads/decodes so a spawned vehicle is NEVER invisible!
  let spawnPadGroup = null;
  let spawnPadPhase = 0;
  function clearSpawnPad() {
    if (!spawnPadGroup) return;
    spawnPadGroup.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        o.material?.dispose?.();
      }
    });
    root.remove(spawnPadGroup);
    spawnPadGroup = null;
  }
  if (!config.isTata2515) {
    spawnPadGroup = new THREE.Group();
    const padR = (config.isBike || config.isBicycle) ? 0.85 : Math.max(1.25, (config.width || 1.85) * 0.72);
    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(padR * 0.72, padR, 28),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 0.035;
    const padBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(padR * 0.65, padR * 0.88, 1.35, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.24, depthWrite: false })
    );
    padBeam.position.y = 0.68;
    spawnPadGroup.add(padRing, padBeam);
    root.add(spawnPadGroup);
  }

  const state = {
    id: config.id,
    name: config.name,
    badge: config.badge || config.name.toUpperCase(),
    loaded: false,
    driving: false,
    aiDriving: false,
    cameraMode: 'chase', // 'chase' | 'hood' | 'front'
    pos: new THREE.Vector3(...(config.spawnPos || [-0.35, 0.01, 4.8])),
    heading: config.spawnHeading ?? 0.0,
    speed: 0,
    lateralVel: 0,
    steerAngle: 0,
    wheelSpin: 0,
    pedalPhase: 0,
    standingPedal: false,
    standingBlend: 0,
    boostStamina: 10.0,
    boostCooldown: 0.0,
    rpm: 920,
    gear: 'N',
    velY: 0,
    grounded: true,
    pitch: 0,
    roll: 0,
    terrainPitch: 0,
    terrainRoll: 0,
    dynPitch: 0,
    dynPitchVel: 0,
    dynRoll: 0,
    dynRollVel: 0,
    suspHeave: 0,
    suspHeaveVel: 0,
    lastGroundY: config.spawnPos ? config.spawnPos[1] : 0.001,
    wheelTargetY: [0, 0, 0, 0],
    prevWheelRawY: [0, 0, 0, 0],
    wheelBumpOffset: [0, 0, 0, 0],
    wheelBumpVel: [0, 0, 0, 0],
    _wheelTerrainInit: false,
    curbAudioCooldown: 0,
    frontSuspOffset: 0,
    frontSuspVel: 0,
    rearSuspOffset: 0,
    rearSuspVel: 0,
    riderSag: 0,
    roadTravelDist: 0,
    _groundSettled: false,
    paintIndex: 0,
    paintName: paintPresets[0].name,
    isRickshaw: Boolean(config.isRickshaw),
    isBicycle: Boolean(config.isBicycle),
    isVan: Boolean(config.isVan),
    isBus: Boolean(config.isBus),
    isBike: Boolean(config.isBike),
    hasKickstand: Boolean(config.isBicycle || config.isBike),
    kickstandDeploy: (config.isBicycle || config.isBike) ? 1.0 : 0.0,
    isCNG: Boolean(config.isCNG),
    isPoliceVehicle: Boolean(config.isPoliceUpgrade),
    policeSirenMode: 'lights',
    policeYelpActive: false,
    bikeSportLean: Boolean(config.bikeSportLean),
    rideSeat: 'driver',
    passengerSeatIndex: 0,
    halfWidth: (config.width || 1.88) * 0.48,
    halfLength: (config.targetLength || 4.4) * 0.48,
    camBack: config.camBack || 5.4,
    camHeight: config.camHeight || 2.15,
    hoodHeight: config.hoodHeight || 1.28,
    hoodForward: config.hoodForward || 0.65,
    gearCount: config.gearCount || 6,
    headlightsMode: 0, // 0 = OFF, 1 = LOW BEAM, 2 = HIGH BEAM
    lastImpactIntensity: 0,
    crashCooldown: 0,
    poleHitCooldown: 0,
    health: 100,
    maxHealth: 100,
    slipIntensity: 0,
    lastGear: 'N',
    isGarageCustomizable: Boolean(
      !config.isRickshaw && !config.isVan && !config.isBicycle && !config.isCNG && !config.isEasybike
    ),
    garageMods: {
      paintHex: paintPresets[0].hex,
      paintFinish: 'gloss',
      accentHex: '#dc2626',
      customAccentActive: false,
      caliperHex: '#dc2626',
      customCaliperActive: false,
      rimHex: '',
      windowTint: 'stock',
      plateStyle: 'blank',
      plateSpec: createVehicleDefaultPlateSpec(),
      engineTier: 0,
      turboTier: 0,
      brakeTier: 0,
      stanceTier: 0,
      camberTier: 0,
      headlightHex: '#fff5e0',
      neonHex: null,
      parts: {
        mirrors: true,
        backPanel: true,
        rearFender: true,
        sareeGuard: true,
        visor: true,
        frontFender: true,
        frontSplitter: false,
        forkStyle: 'stock',
        exhaustMode: 'stock',
        headlightFinish: 'stock',
        indicatorFinish: 'stock',
        spoilerMode: 'stock',
        doorMode: 'all',
      },
    },
  };

  let brtaPlateFront = null;
  let brtaPlateRear = null;
  let brtaPlateFrontMount = null;
  let brtaPlateRearMount = null;
  let carFrontMountBase = null;
  let carRearMountBase = null;
  let bikeTailTidyAnchor = null;
  let bikeTailTidyBracket = null;
  let bikeRearMountSpec = null;
  let preBatchStockPlates = null;

  // Lightweight local headlight beam anchors backed by ONE shared scene-level SpotLight pool (zero shader bloat!)
  const sharedHeadlightPool = getSharedHeadlightPool(scene);
  const headlightBeams = [];
  if (!config.isRickshaw) {
    const hlOffsets = (config.isBike || config.isCNG || config.isEasybike) ? [0] : [-(config.width || 1.85) * 0.34, (config.width || 1.85) * 0.34];
    const hlZ = (config.targetLength || 4.4) * 0.48;
    const hlY = config.isBike ? 0.88 : (config.isEasybike ? 0.80 : (config.isCNG ? 0.72 : (config.isBus ? 0.96 : 0.76)));
    for (const ox of hlOffsets) {
      const src = new THREE.Object3D();
      src.position.set(ox, hlY, hlZ);
      const tgt = new THREE.Object3D();
      tgt.position.set(ox * 0.85, 0.15, hlZ + 18);
      bodyTiltGroup.add(src, tgt);
      headlightBeams.push({ src, tgt, hlZ, ox, intensity: 0, distance: 52, angle: Math.PI * 0.24 });
    }
  }

  let riggedWheels = [];
  let stanceWheels = [];
  let bikeRearDirZ = 1;
  let builtInSteeringWheel = null;
  let builtInSteeringSign = Math.abs(config.rotateY || 0) > 1.5 ? 1 : -1;
  let bikeFrontAssembly = null;
  let bikeFrontForkSliderGroup = null;
  let bikeRearSwingarmPivot = null;
  let bikeRearSwingarmArmLen = 0.451;
  let bikeFrontWheelZLocal = 0.719;
  let bikeRearWheelZLocal = -0.623;
  let bikeRearShockLinkages = [];
  let bikeFrontForkDeformers = [];
  let bikeRearSwingDeformers = [];
  let lastBikeFrontStroke = null;
  let lastBikeRearSwingAngle = null;
  const _shockNegY = new THREE.Vector3(0, -1, 0);
  const _shockLiveBot = new THREE.Vector3();
  const _shockLiveDir = new THREE.Vector3();
  const _shockLiveQuat = new THREE.Quaternion();
  let measuredWheelRadius = config.isRickshaw ? 0.365 : (config.isBike ? 0.32 : (config.isEasybike ? 0.251 : (config.isCNG ? 0.255 : 0.34)));
  let rickshawParts = null;
  let cngParts = null;
  let easybikeParts = null;
  const EASYBIKE_STEER_AXIS = new THREE.Vector3(0.0, 0.97 - 0.251, 0.80 - 1.16).normalize();
  let tataTruckApi = null;
  let corollaParts = null;
  let busParts = null;
  const busLightMats = { hl: [], fog: [], tail: [], brake: [], rev: [], ind: [], marker: [] };
  const policeStrobeUnits = [];
  let policeKitApi = null;
  let bikeDriverRig = null;
  let bikeKickstandPivot = null;
  let bikeKickstandPad = null;
  let bikeKickstandTipAnchor = null;
  let bikeNativeKickstandNode = null;
  let bikeHeadlightUnit = null;
  let bikeTaillightUnit = null;
  let bikeSteelDiscMat = null;
  const bikeFlexCables = [];
  let pendingBikeFlexSpecs = [];
  let lastBikeFlexSteer = null;
  const _pfZero = new THREE.Vector3(0, 1.0, 0.43);
  const _pfUp = new THREE.Vector3(0, 1, 0);
  const _pfV = new THREE.Vector3();
  const _pfQ = new THREE.Quaternion();
  let carDoors = {};
  let driverDoorOverride = null;
  let exteriorWrapper = null;
  let builtinCabinUpgrade = null;
  let cabinVisibleInRange = true;
  const baseCarCfgIdEarly = String(config.id || '').replace(/_spawn_.*$/, '');
  const hasDetailedBuiltInInterior = Boolean(
    config.isRickshaw
    || config.isBike
    || config.isGameReadyCorolla
    || config.isGameReadyPrius
    || config.isGameReadyBus
    || config.isCNG
    || config.isEasybike
    || config.isTata2515
    || config.isPoliceUpgrade
    || baseCarCfgIdEarly === 'toyota_fortuner'
    || baseCarCfgIdEarly === 'toyota_land_cruiser'
    || baseCarCfgIdEarly === 'nissan_sunny'
    || baseCarCfgIdEarly === 'bmw_m3'
    || baseCarCfgIdEarly === 'bmw_m5_cs'
    || baseCarCfgIdEarly === 'bmw_m4_csl'
    || baseCarCfgIdEarly === 'bmw_m8_widebody'
    || baseCarCfgIdEarly === 'audi_r8_v10'
    || baseCarCfgIdEarly === 'audi_quattro_s1'
    || baseCarCfgIdEarly === 'audi_r15_tdi'
    || baseCarCfgIdEarly === 'honda_civic_type_r'
    || baseCarCfgIdEarly === 'honda_crv_2026'
    || baseCarCfgIdEarly === 'honda_vezel_rs'
    || baseCarCfgIdEarly === 'toyota_alphard'
    || baseCarCfgIdEarly === 'toyota_hiace'
    || baseCarCfgIdEarly === 'toyota_townace',
  );
  const cockpitRig = hasDetailedBuiltInInterior ? null : createInteriorCockpitRig(config, paintPresets[0].hex);
  if (cockpitRig) bodyTiltGroup.add(cockpitRig.group);

  // Interactive 3D Motorcycle Rider Rig (left kickstand, steerable front forks & pillion mount)
  if (config.isBike) {
    const br = config.bikeRig || {};
    const baseBikeCfgId = String(config.id || '').replace(/_spawn_.*$/, '');
    const useNativeKickstand = baseBikeCfgId === 'ktm_dirt_bike';
    const rigGroup = new THREE.Group();
    rigGroup.name = `BikeRiderRig_${config.id}`;
    bodyTiltGroup.add(rigGroup);

    const seatAnchor = new THREE.Object3D();
    seatAnchor.position.set(...(br.seat || [0, 0.82, -0.22]));
    rigGroup.add(seatAnchor);
    const footL = new THREE.Object3D();
    footL.position.set(...(br.footL || [0.24, 0.34, -0.08]));
    rigGroup.add(footL);
    const footR = new THREE.Object3D();
    footR.position.set(...(br.footR || [-0.24, 0.34, -0.08]));
    rigGroup.add(footR);

    if (!useNativeKickstand) {
      // Authentic forged-steel Left-Side Motorcycle Kickstand bolted FLUSH to the lower frame cradle (zero air gap, strictly motorcycles!)
      const ksSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, metalness: 0.80, roughness: 0.30 });
      // Solid steel mounting gusset & clevis welded directly into the motorcycle frame (x = 0.00 -> +0.095)
      const ksMountArm = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.036, 0.044), ksSteelMat);
      ksMountArm.position.set(0.044, 0.314, -0.13);
      rigGroup.add(ksMountArm);
      const ksClevis = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.044, 0.042), ksSteelMat);
      ksClevis.position.set(0.088, 0.310, -0.13);
      rigGroup.add(ksClevis);

      const ksPivot = new THREE.Group();
      ksPivot.name = `BikeKickstandPivot_${config.id}`;
      ksPivot.position.set(0.088, 0.310, -0.13);
      ksPivot.rotation.order = 'ZYX';
      const ksBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.034, 10), ksSteelMat);
      ksBolt.rotation.z = Math.PI * 0.5;
      ksPivot.add(ksBolt);
      // Leg stowed flush along left lower frame/swingarm when deploy=0; rotates 120 deg forward-down when lowered to rest flush on asphalt
      const ksLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.347, 10), ksSteelMat);
      ksLeg.rotation.x = Math.PI * 0.5;
      ksLeg.position.set(0, -0.004, -0.1735);
      ksPivot.add(ksLeg);
      // Flat ground footpad aligned with tucked leg at deploy=0 and settled horizontally flush on asphalt at 120 deg
      const ksPad = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.010, 0.042), ksSteelMat);
      ksPad.position.set(0, -0.004, -0.347);
      ksPad.rotation.order = 'XYZ';
      ksPivot.add(ksPad);
      // Short heel kick-spur sticking outward (+X) so rider's left boot catches it cleanly
      const ksSpur = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.062, 8), ksSteelMat);
      ksSpur.rotation.z = Math.PI * 0.5;
      ksSpur.position.set(0.032, -0.006, -0.245);
      ksPivot.add(ksSpur);
      const ksTip = new THREE.Object3D();
      ksTip.position.set(0.038, -0.006, -0.275);
      ksPivot.add(ksTip);
      rigGroup.add(ksPivot);
      bikeKickstandPivot = ksPivot;
      bikeKickstandPad = ksPad;
      bikeKickstandTipAnchor = ksTip;
    }

    const steerPivot = new THREE.Group();
    steerPivot.position.set(...(br.steerPivot || [0, 1.06, 0.34]));
    rigGroup.add(steerPivot);
    const gripL = new THREE.Object3D();
    gripL.position.set(...(br.gripL || [0.34, 0.02, -0.04]));
    steerPivot.add(gripL);
    const gripR = new THREE.Object3D();
    gripR.position.set(...(br.gripR || [-0.34, 0.02, -0.04]));
    steerPivot.add(gripR);

    const povEyeLocal = new THREE.Vector3(...(br.povEye || [0, 1.40, -0.15]));
    const povLookLocal = new THREE.Vector3(...(br.povLook || [0, 1.20, 2.4]));

    bikeDriverRig = {
      rigGroup, seatAnchor, footL, footR, steerPivot, gripL, gripR,
      povEyeLocal, povLookLocal,
    };
  }

  // Interactive 3D Driver Seat + Rotating Steering Wheel with Left/Right Hand IK Grips for non-rickshaw cars
  let carDriverRig = null;
  if (!config.isRickshaw && !config.isBike) {
    const baseCarId = String(config.id || '').replace(/_spawn_.*$/, '');
    const seatPresets = {
      bmw_m3:              { x:  0.341, y: 0.45,  z:  0.06, wy: 0.362, wz: 0.406 },
      bmw_m5_cs:           { x:  0.391, y: 0.48,  z:  0.00, wy: 0.423, wz: 0.382 },
      bmw_m4_csl:          { x:  0.403, y: 0.55,  z: -0.04, wy: 0.408, wz: 0.401 },
      bmw_m8_widebody:     { x:  0.39,  y: 0.39,  z: -0.06, wy: 0.367, wz: 0.310 },
      audi_r8_v10:         { x:  0.348, y: 0.42,  z: -0.02, wy: 0.352, wz: 0.392 },
      audi_quattro_s1:     { x:  0.288, y: 0.43,  z: -0.06, wy: 0.359, wz: 0.170 },
      audi_r15_tdi:        { x:  0.185, y: 0.41,  z:  0.14, wy: 0.248, wz: 0.489 },
      honda_civic_type_r:  { x: -0.361, y: 0.47,  z: -0.06, wy: 0.385, wz: 0.444 },
      honda_crv_2026:      { x: -0.375, y: 0.675, z: -0.04, wy: 0.396, wz: 0.476 },
      honda_vezel_rs:      { x: -0.345, y: 0.65,  z: -0.04, wy: 0.390, wz: 0.452 },
      toyota_corolla:      { x:  0.395, y: 0.58,  z: -0.02, wy: 0.324, wz: 0.395 },
      toyota_prius:        { x:  0.357, y: 0.60,  z:  0.04, wy: 0.330, wz: 0.378 },
      nissan_sunny:        { x:  0.361, y: 0.455, z:  0.02, wy: 0.419, wz: 0.411 },
      toyota_land_cruiser: { x:  0.421, y: 0.86,  z:  0.00, wy: 0.371, wz: 0.435 },
      toyota_fortuner:     { x: -0.375, y: 0.845, z:  0.06, wy: 0.366, wz: 0.418 },
      bd_police_escort_suv:{ x: -0.375, y: 0.845, z:  0.06, wy: 0.366, wz: 0.418 },
      bd_police_white_suv: { x: -0.375, y: 0.675, z: -0.04, wy: 0.396, wz: 0.476 },
      bd_police_prado_vip: { x:  0.421, y: 0.86,  z:  0.00, wy: 0.371, wz: 0.435 },
      bd_police_camry_vip: { x:  0.395, y: 0.58,  z: -0.02, wy: 0.324, wz: 0.395 },
      toyota_alphard:      { x: -0.384, y: 0.835, z:  0.22, wy: 0.328, wz: 0.428 },
      toyota_hiace:        { x:  0.36,  y: 0.96,  z:  0.86, wy: 0.34,  wz: 0.44 },
      toyota_townace:      { x: -0.39,  y: 0.90,  z:  0.34, wy: 0.29,  wz: 0.37 },
      bangladeshi_cng:     { x:  0.00,  y: 0.86,  z:  0.10, wy: 0.25,  wz: 0.30 },
      dowedo_autorickshaw: { x:  0.00,  y: 0.825, z: 0.11, wy: 0.175, wz: 0.52 },
      tata_2515:           { x: -0.58,  y: 1.58,  z:  2.96, wy: 0.36,  wz: 0.44 },
      hanif_bus:           { x: -0.66,  y: 1.24,  z:  4.42, wy: 0.30,  wz: 0.40, addProcSeat: false },
    };
    const sp = seatPresets[baseCarId] || { x: (config.driverSideX ?? 0.34), y: 0.52, z: 0.08, wy: 0.34, wz: 0.42 };
    const seatX = sp.x;
    const seatY = sp.y;
    const seatZ = sp.z;

    const rigGroup = new THREE.Group();
    rigGroup.name = `DriverSteeringRig_${config.id}`;
    bodyTiltGroup.add(rigGroup);

    const seatAnchor = new THREE.Object3D();
    seatAnchor.position.set(seatX, seatY, seatZ);
    rigGroup.add(seatAnchor);

    const isThreeWheelerSeat = config.isCNG || config.isEasybike;
    const footL = new THREE.Object3D();
    footL.position.set(
      isThreeWheelerSeat ? 0.14 : seatX + 0.13,
      isThreeWheelerSeat ? 0.34 : Math.max(0.18, seatY - 0.22),
      isThreeWheelerSeat ? (config.isEasybike ? 0.59 : 0.62) : seatZ + 0.52,
    );
    rigGroup.add(footL);
    const footR = new THREE.Object3D();
    footR.position.set(
      isThreeWheelerSeat ? -0.14 : seatX - 0.13,
      isThreeWheelerSeat ? 0.34 : Math.max(0.18, seatY - 0.22),
      isThreeWheelerSeat ? (config.isEasybike ? 0.59 : 0.62) : seatZ + 0.52,
    );
    rigGroup.add(footR);

    // Sculpted Contoured Interior Driver Seat + Dash Cowl for cabins without built-in interior GLB seats
    const leatherDarkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.66, metalness: 0.08 });
    const trimAlloyMat = new THREE.MeshStandardMaterial({ color: 0x8e99aa, roughness: 0.32, metalness: 0.78 });
    if (sp.addProcSeat) {
      const seatMeshGrp = new THREE.Group();
      seatMeshGrp.position.set(seatX, seatY, seatZ);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.42), leatherDarkMat);
      cushion.position.set(0, -0.02, 0.09);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.50, 0.10), leatherDarkMat);
      backrest.position.set(0, 0.26, -0.13);
      backrest.rotation.x = -0.16;
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.17, 0.09), leatherDarkMat);
      headrest.position.set(0, 0.59, -0.17);
      headrest.rotation.x = -0.08;
      seatMeshGrp.add(cushion, backrest, headrest);
      rigGroup.add(seatMeshGrp);
    }

    // Visible 3D steering wheel + column + cluster cowl right in front of the driver inside the cabin
    const wheelPivot = new THREE.Group();
    wheelPivot.position.set(seatX, seatY + sp.wy, seatZ + sp.wz);
    wheelPivot.rotation.x = 0.38;
    rigGroup.add(wheelPivot);

    const wheelSpin = new THREE.Group();
    wheelPivot.add(wheelSpin);

    const procWheelVisuals = new THREE.Group();
    wheelSpin.add(procWheelVisuals);

    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.42, metalness: 0.25 });
    const rimMesh = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.019, 12, 28), wheelMat);
    const hubMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.060, 0.032, 18), wheelMat);
    hubMesh.rotation.x = Math.PI / 2;
    const emblemRing = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 8, 18), trimAlloyMat);
    emblemRing.position.z = -0.017;
    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.026, 0.016), trimAlloyMat);
    spokeH.position.y = -0.012;
    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.15, 0.016), trimAlloyMat);
    spokeV.position.y = -0.088;
    const topMarker = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.040, 0.040),
      new THREE.MeshStandardMaterial({ color: config.isBMW ? 0xd93829 : 0xcbd5e1, roughness: 0.35 }),
    );
    topMarker.position.y = 0.172;
    procWheelVisuals.add(rimMesh, hubMesh, emblemRing, spokeH, spokeV, topMarker);

    const procColumnGroup = new THREE.Group();
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.22, 12), leatherDarkMat);
    colShaft.rotation.x = Math.PI / 2;
    colShaft.position.z = 0.11;
    const turnStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.13, 8), leatherDarkMat);
    turnStalk.rotation.z = Math.PI / 2;
    turnStalk.position.set(0.085, 0.015, 0.055);
    const dashCowl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.20), leatherDarkMat);
    dashCowl.position.set(0, 0.10, 0.20);
    const clusterGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.30, 0.085),
      new THREE.MeshBasicMaterial({ color: config.isBMW ? 0x38bdf8 : 0x67e8f9 }),
    );
    clusterGlow.position.set(0, 0.095, 0.098);
    clusterGlow.rotation.y = Math.PI;
    procColumnGroup.add(colShaft, turnStalk, dashCowl, clusterGlow);
    wheelPivot.add(procColumnGroup);

    if (config.hasBuiltInSteeringWheel || config.isCNG || config.isEasybike) {
      procWheelVisuals.visible = false;
      procColumnGroup.visible = false;
    }

    const wheelCenter = new THREE.Object3D();
    wheelSpin.add(wheelCenter);
    const gripL = new THREE.Object3D();
    gripL.position.set(0.162, 0.047, -0.015);
    wheelSpin.add(gripL);
    const gripR = new THREE.Object3D();
    gripR.position.set(-0.162, 0.047, -0.015);
    wheelSpin.add(gripR);

    // CNG Back Passenger Seat Anchors (professionally seated on rear bench with shoes flat on floorboard!)
    let passengerSeat = null;
    let passengerFootL = null;
    let passengerFootR = null;
    if (config.isCNG) {
      passengerSeat = new THREE.Object3D();
      passengerSeat.position.set(-0.05, 0.85, -0.44);
      rigGroup.add(passengerSeat);
      passengerFootL = new THREE.Object3D();
      passengerFootL.position.set(0.09, 0.38, -0.14);
      rigGroup.add(passengerFootL);
      passengerFootR = new THREE.Object3D();
      passengerFootR.position.set(-0.19, 0.38, -0.14);
      rigGroup.add(passengerFootR);
    }

    carDriverRig = {
      rigGroup, seatAnchor, footL, footR, wheelPivot, wheelSpin,
      procWheelVisuals, procColumnGroup, wheelCenter, gripL, gripR,
      activeWheelNode: wheelSpin, activeWheelAxisSign: 1,
      passengerSeat, passengerFootL, passengerFootR,
    };
  }

  // Interactive 6-Seat Panoramic Passenger Cabin Rig for Hanif Enterprise AC Coach ([G] Passenger Mode + [1-6] Seat Switch)
  const BUS_PASSENGER_SEAT_SPECS = [
    { label: 'Row 1 Left Window', x: 0.76, y: 2.10, z: 3.22, footY: 1.80, footZ: 3.58 },
    { label: 'Row 2 Right Window', x: -0.76, y: 2.10, z: 2.26, footY: 1.80, footZ: 2.62 },
    { label: 'Row 3 Left Window', x: 0.76, y: 2.10, z: 1.38, footY: 1.80, footZ: 1.74 },
    { label: 'Row 4 Right Window', x: -0.76, y: 2.10, z: 0.45, footY: 1.80, footZ: 0.81 },
    { label: 'Row 5 Left Window', x: 0.76, y: 2.10, z: -0.40, footY: 1.80, footZ: -0.04 },
    { label: 'Row 6 Right Window', x: -0.76, y: 2.10, z: -1.15, footY: 1.80, footZ: -0.79 },
  ];
  const busSeatAnchors = [];
  if (config.isBus) {
    for (let i = 0; i < BUS_PASSENGER_SEAT_SPECS.length; i++) {
      const sp = BUS_PASSENGER_SEAT_SPECS[i];
      const seat = new THREE.Object3D();
      seat.position.set(sp.x, sp.y, sp.z);
      bodyTiltGroup.add(seat);
      const footL = new THREE.Object3D();
      footL.position.set(sp.x + 0.12, sp.footY, sp.footZ);
      bodyTiltGroup.add(footL);
      const footR = new THREE.Object3D();
      footR.position.set(sp.x - 0.12, sp.footY, sp.footZ);
      bodyTiltGroup.add(footR);
      const eye = new THREE.Object3D();
      eye.position.set(sp.x, sp.y + 0.56, sp.z + 0.10);
      bodyTiltGroup.add(eye);
      const look = new THREE.Object3D();
      look.position.set(sp.x + (sp.x >= 0 ? 1.85 : -1.85), sp.y + 0.42, sp.z + 4.4);
      bodyTiltGroup.add(look);
      const dismount = new THREE.Object3D();
      dismount.position.set(1.92, 0.0, 4.42);
      bodyTiltGroup.add(dismount);
      busSeatAnchors.push({ label: sp.label, seat, footL, footR, eye, look, dismount });
    }
  }

  function attachGripsToSteeringWheel(wheelNode) {
    if (!carDriverRig || !wheelNode) return;
    const prevZ = wheelNode.rotation.z;
    wheelNode.rotation.z = 0;
    root.updateMatrixWorld(true);

    // Measure rim geometry in wheelNode's own tilted local space so steering column shafts or stalks never bias center/radius/Z
    const invNode = new THREE.Matrix4().copy(wheelNode.matrixWorld).invert();
    const toLocal = new THREE.Matrix4();
    const vTmp = new THREE.Vector3();
    const fullBox = new THREE.Box3();
    const pts = [];
    wheelNode.traverse((o) => {
      if (!o.isMesh || !o.visible || !o.geometry?.attributes?.position) return;
      toLocal.multiplyMatrices(invNode, o.matrixWorld);
      const posAttr = o.geometry.attributes.position;
      const step = posAttr.count > 2400 ? 3 : 1;
      for (let i = 0; i < posAttr.count; i += step) {
        vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(toLocal);
        fullBox.expandByPoint(vTmp);
        pts.push(vTmp.x, vTmp.y, vTmp.z);
      }
    });

    if (!fullBox.isEmpty() && pts.length >= 9) {
      const boxCenter = fullBox.getCenter(new THREE.Vector3());
      const boxSize = fullBox.getSize(new THREE.Vector3());
      const minRadiusLimit = baseCfgId === 'audi_r15_tdi' ? 0.114 : 0.142;
      const maxRadiusLimit = (config.isBus || config.isTata2515) ? 0.222 : 0.184;
      const roughHalfW = Math.max(boxSize.x, boxSize.y) * 0.5;
      const rimThreshSq = (roughHalfW * 0.68) ** 2;

      let sumRimX = 0, sumRimY = 0, sumRimZ = 0, rimCnt = 0;
      let maxRimR = 0;
      for (let i = 0; i < pts.length; i += 3) {
        const rx = pts[i] - boxCenter.x;
        const ry = pts[i + 1] - boxCenter.y;
        const rSq = rx * rx + ry * ry;
        if (rSq >= rimThreshSq) {
          sumRimX += pts[i];
          sumRimY += pts[i + 1];
          sumRimZ += pts[i + 2];
          rimCnt++;
          const rVal = Math.sqrt(rSq);
          if (rVal > maxRimR) maxRimR = rVal;
        }
      }
      const cx = rimCnt > 0 ? (sumRimX / rimCnt) : boxCenter.x;
      const cy = rimCnt > 0 ? (sumRimY / rimCnt) : boxCenter.y;
      const cz = rimCnt > 0 ? (sumRimZ / rimCnt) : boxCenter.z;
      const radius = THREE.MathUtils.clamp(
        maxRimR > 0.08 ? Math.max(maxRimR - 0.017, maxRimR * 0.90) : roughHalfW * 0.90,
        minRadiusLimit,
        maxRadiusLimit,
      );

      // Compute exact world column forward axis pointing from driver into dash
      const bodyFwdW = new THREE.Vector3(0, 0, 1).transformDirection(bodyTiltGroup.matrixWorld).normalize();
      const bodyLeftW = new THREE.Vector3(1, 0, 0).transformDirection(bodyTiltGroup.matrixWorld).normalize();
      const bodyUpW = new THREE.Vector3(0, 1, 0).transformDirection(bodyTiltGroup.matrixWorld).normalize();
      const nodeZWorld = new THREE.Vector3(0, 0, 1).transformDirection(wheelNode.matrixWorld).normalize();
      const axisSign = nodeZWorld.dot(bodyFwdW) >= 0 ? 1 : -1;
      const colAxisW = nodeZWorld.clone().multiplyScalar(axisSign).normalize();

      // Orthonormal in-plane Left & Up basis perpendicular to the live steering column axis
      const planeLeftW = bodyLeftW.clone().addScaledVector(colAxisW, -bodyLeftW.dot(colAxisW)).normalize();
      const planeUpW = bodyUpW.clone().addScaledVector(colAxisW, -bodyUpW.dot(colAxisW)).normalize();

      const wC = wheelNode.localToWorld(new THREE.Vector3(cx, cy, cz));
      const gripAngle = baseCfgId === 'audi_r15_tdi' ? 0.02 : 0.28; // ~9:45 / 2:15 thumb-rest grip just above wheel spokes
      const cosA = Math.cos(gripAngle);
      const sinA = Math.sin(gripAngle);
      const wL = wC.clone().addScaledVector(planeLeftW, radius * cosA).addScaledVector(planeUpW, radius * sinA);
      const wR = wC.clone().addScaledVector(planeLeftW, -radius * cosA).addScaledVector(planeUpW, radius * sinA);

      wheelNode.add(carDriverRig.gripL, carDriverRig.gripR, carDriverRig.wheelCenter);
      carDriverRig.gripL.position.copy(wheelNode.worldToLocal(wL));
      carDriverRig.gripR.position.copy(wheelNode.worldToLocal(wR));
      carDriverRig.wheelCenter.position.copy(wheelNode.worldToLocal(wC));
      carDriverRig.activeWheelNode = wheelNode;
      carDriverRig.activeWheelAxisSign = axisSign;
      if (carDriverRig.procWheelVisuals) carDriverRig.procWheelVisuals.visible = false;
      if (carDriverRig.procColumnGroup) carDriverRig.procColumnGroup.visible = false;
    }
    wheelNode.rotation.z = prevZ;
  }

  function rigBoxSteeringWheel(wrapper, boxSpec, pivotName, tiltX = 0.36) {
    wrapper.updateMatrixWorld(true);
    const meshes = [];
    const unionBox = new THREE.Box3();
    const tmpBox = new THREE.Box3();
    const tmpCenter = new THREE.Vector3();
    const tmpSize = new THREE.Vector3();
    wrapper.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      tmpBox.setFromObject(o);
      if (tmpBox.isEmpty()) return;
      tmpBox.getCenter(tmpCenter);
      tmpBox.getSize(tmpSize);
      if (
        tmpCenter.x >= boxSpec.minX && tmpCenter.x <= boxSpec.maxX &&
        tmpCenter.y >= boxSpec.minY && tmpCenter.y <= boxSpec.maxY &&
        tmpCenter.z >= boxSpec.minZ && tmpCenter.z <= boxSpec.maxZ &&
        tmpSize.x < 0.48 && tmpSize.y < 0.48 && tmpSize.z < 0.48
      ) {
        meshes.push(o);
        unionBox.union(tmpBox);
      }
    });
    if (!meshes.length || unionBox.isEmpty()) return null;
    const center = unionBox.getCenter(new THREE.Vector3());
    const steerPivot = new THREE.Group();
    steerPivot.name = pivotName;
    steerPivot.position.copy(center);
    steerPivot.rotation.x = tiltX;
    wrapper.add(steerPivot);
    const steerSpin = new THREE.Group();
    steerSpin.name = `${pivotName}_Spin`;
    steerPivot.add(steerSpin);
    wrapper.updateMatrixWorld(true);
    for (const m of meshes) steerSpin.attach(m);
    return steerSpin;
  }

  function rigRegexSteeringWheel(wrapper, nameRegex, pivotName, tiltX = 0.36) {
    if (!nameRegex) return null;
    wrapper.updateMatrixWorld(true);
    const meshes = [];
    const unionBox = new THREE.Box3();
    const tmpBox = new THREE.Box3();
    wrapper.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      let match = nameRegex.test(o.name || '');
      if (!match && o.parent) match = nameRegex.test(o.parent.name || '');
      if (!match) return;
      tmpBox.setFromObject(o);
      if (tmpBox.isEmpty()) return;
      meshes.push(o);
      unionBox.union(tmpBox);
    });
    if (!meshes.length || unionBox.isEmpty()) return null;
    const center = unionBox.getCenter(new THREE.Vector3());
    const steerPivot = new THREE.Group();
    steerPivot.name = pivotName;
    steerPivot.position.copy(center);
    steerPivot.rotation.x = tiltX;
    wrapper.add(steerPivot);
    const steerSpin = new THREE.Group();
    steerSpin.name = `${pivotName}_Spin`;
    steerPivot.add(steerSpin);
    wrapper.updateMatrixWorld(true);
    for (const m of meshes) steerSpin.attach(m);
    return steerSpin;
  }

  // Realistic soft wispy radial-cloud tire-to-road friction smoke sprites
  const tireSmokePuffs = [];
  const smokeCanvas = document.createElement('canvas');
  smokeCanvas.width = 128;
  smokeCanvas.height = 128;
  const sCtx = smokeCanvas.getContext('2d');
  const blobs = [
    [64, 64, 52, 0.42], [46, 56, 36, 0.30], [82, 60, 34, 0.28],
    [58, 78, 34, 0.26], [70, 44, 30, 0.24], [44, 74, 28, 0.22],
  ];
  for (const [bx, by, br, ba] of blobs) {
    const g = sCtx.createRadialGradient(bx, by, 2, bx, by, br);
    g.addColorStop(0, `rgba(215, 218, 222, ${ba})`);
    g.addColorStop(0.55, `rgba(182, 188, 196, ${ba * 0.52})`);
    g.addColorStop(1, 'rgba(160, 166, 174, 0)');
    sCtx.fillStyle = g;
    sCtx.beginPath();
    sCtx.arc(bx, by, br, 0, Math.PI * 2);
    sCtx.fill();
  }
  const smokeTex = new THREE.CanvasTexture(smokeCanvas);
  let smokeCooldown = 0;

  function spawnTireFrictionPuff(worldX, worldY, worldZ) {
    if (tireSmokePuffs.length > 34) return;
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      color: new THREE.Color(0xcbd1d9),
      rotation: Math.random() * Math.PI * 2,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(worldX + (Math.random() - 0.5) * 0.14, worldY + 0.16, worldZ + (Math.random() - 0.5) * 0.14);
    sp.scale.setScalar(0.38 + Math.random() * 0.22);
    scene.add(sp);
    tireSmokePuffs.push({
      mesh: sp,
      age: 0,
      maxAge: 0.72 + Math.random() * 0.38,
      vx: (Math.random() - 0.5) * 0.85,
      vy: 0.38 + Math.random() * 0.36,
      vz: (Math.random() - 0.5) * 0.85,
      rotSpeed: (Math.random() - 0.5) * 1.4,
      startScale: 0.38 + Math.random() * 0.18,
    });
  }

  function updateTireSmoke(dt) {
    for (let i = tireSmokePuffs.length - 1; i >= 0; i--) {
      const p = tireSmokePuffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        scene.remove(p.mesh);
        p.mesh.material.dispose();
        tireSmokePuffs.splice(i, 1);
        continue;
      }
      const t = p.age / p.maxAge;
      const drag = Math.max(0, 1 - dt * 2.2);
      p.vx *= drag; p.vz *= drag;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(p.startScale + Math.pow(t, 0.72) * 1.75);
      p.mesh.material.rotation += p.rotSpeed * dt;
      p.mesh.material.opacity = Math.pow(1 - t, 1.8) * 0.28;
    }
  }

  // Exhaust emitter anchors placed directly inside the physical silencer bore(s) (handles stock, SC Project, Quad Ti & Tata diesel stack)
  const exhaustTipLocal = Array.isArray(config.exhaustTip) ? new THREE.Vector3(...config.exhaustTip) : null;
  let stockExhaustEmitters = [];
  let stockExhaustGroup = null;
  const exhaustSmokePuffs = [];
  const exhaustWorldPos = new THREE.Vector3();
  let exhaustSmokeCooldown = 0;
  let exhaustEmitterCursor = 0;

  function getActiveExhaustEmitters() {
    if (config.isBike) {
      const exMode = state.garageMods?.parts?.exhaustMode || 'stock';
      if (exMode === 'removed') return null;
      if (exMode === 'sc_project' && bikeScExhaustGroup?.userData?.emitter) {
        return [bikeScExhaustGroup.userData.emitter];
      }
    } else if (carAeroKit?.dualExGrp?.visible && carAeroKit.dualExEmitters?.length) {
      return carAeroKit.dualExEmitters;
    }
    return stockExhaustEmitters.length ? stockExhaustEmitters : null;
  }

  function hasActiveExhaust() {
    if (!state.loaded) return false;
    if (config.isBike && (state.garageMods?.parts?.exhaustMode || 'stock') === 'removed') return false;
    return Boolean(getActiveExhaustEmitters()?.length || exhaustTipLocal);
  }

  function spawnExhaustSmokePuff(throttleAmt, speedAbs) {
    if (!state.loaded || exhaustSmokePuffs.length > 34) return;
    root.updateMatrixWorld(true);
    const activeEmitters = getActiveExhaustEmitters();
    if (activeEmitters && activeEmitters.length) {
      const em = activeEmitters[exhaustEmitterCursor % activeEmitters.length];
      exhaustEmitterCursor = (exhaustEmitterCursor + 1) % activeEmitters.length;
      em.getWorldPosition(exhaustWorldPos);
    } else if (exhaustTipLocal) {
      exhaustWorldPos.copy(exhaustTipLocal);
      bodyTiltGroup.localToWorld(exhaustWorldPos);
    } else {
      return;
    }

    const isRevving = throttleAmt > 0 || speedAbs > 1.2;
    const isMoto = Boolean(config.isBike);
    const isBus = Boolean(config.isBus);
    const isTruck = Boolean(config.isTata2515);
    const isCng = Boolean(config.isCNG);
    const peakOpacity = isMoto
      ? (isRevving ? (0.17 + Math.random() * 0.05) : (0.10 + Math.random() * 0.04))
      : (isBus || isTruck
        ? (isRevving ? (0.32 + Math.random() * 0.10) : (0.18 + Math.random() * 0.06))
        : (isCng
          ? (isRevving ? (0.22 + Math.random() * 0.07) : (0.12 + Math.random() * 0.04))
          : (isRevving ? (0.13 + Math.random() * 0.04) : (0.08 + Math.random() * 0.025))));
    const startScale = isMoto
      ? (isRevving ? (0.092 + Math.random() * 0.025) : (0.072 + Math.random() * 0.018))
      : (isBus || isTruck
        ? (isRevving ? (0.14 + Math.random() * 0.04) : (0.11 + Math.random() * 0.03))
        : (isCng
          ? (isRevving ? (0.088 + Math.random() * 0.024) : (0.068 + Math.random() * 0.020))
          : (isRevving ? (0.095 + Math.random() * 0.028) : (0.075 + Math.random() * 0.024))));
    const puffColor = isMoto
      ? 0x9aa4ae
      : (isBus || isTruck ? (isRevving ? 0xb8c2cc : 0xcbd4dd) : 0xdbe1e8);
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0.001,
      depthWrite: false,
      color: new THREE.Color(puffColor),
      rotation: Math.random() * Math.PI * 2,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(
      exhaustWorldPos.x + (Math.random() - 0.5) * 0.012,
      exhaustWorldPos.y + (Math.random() - 0.5) * 0.010,
      exhaustWorldPos.z + (Math.random() - 0.5) * 0.012,
    );
    sp.scale.setScalar(startScale);
    scene.add(sp);

    const fx = Math.sin(state.heading);
    const fz = Math.cos(state.heading);
    const backPush = isTruck
      ? (isRevving ? (0.45 + Math.min(speedAbs * 0.12, 1.4)) : 0.22)
      : (isRevving
        ? (isBus ? (1.40 + Math.min(speedAbs * 0.14, 2.2)) : (1.10 + Math.min(speedAbs * 0.12, 1.8)))
        : (isMoto ? 0.52 : (isBus ? 0.58 : 0.42)));
    const upPush = isTruck
      ? (isRevving ? 0.85 : 0.62)
      : (isBus ? (isRevving ? 0.26 : 0.22) : (isRevving ? 0.20 : 0.18));
    exhaustSmokePuffs.push({
      mesh: sp,
      age: 0,
      maxAge: isMoto
        ? (isRevving ? (0.68 + Math.random() * 0.26) : (0.92 + Math.random() * 0.30))
        : (isBus || isTruck
          ? (isRevving ? (0.86 + Math.random() * 0.30) : (1.12 + Math.random() * 0.34))
          : (isRevving ? (0.62 + Math.random() * 0.30) : (0.80 + Math.random() * 0.34))),
      vx: -fx * backPush + (Math.random() - 0.5) * 0.10,
      vy: upPush + Math.random() * 0.09,
      vz: -fz * backPush + (Math.random() - 0.5) * 0.10,
      rotSpeed: (Math.random() - 0.5) * 0.9,
      startScale,
      growScale: isMoto
        ? (isRevving ? (0.46 + Math.random() * 0.16) : (0.34 + Math.random() * 0.12))
        : (isBus || isTruck
          ? (isRevving ? (0.64 + Math.random() * 0.22) : (0.46 + Math.random() * 0.14))
          : (isRevving ? (0.34 + Math.random() * 0.12) : (0.28 + Math.random() * 0.10))),
      peakOpacity,
    });
  }

  function updateExhaustSmoke(dt) {
    for (let i = exhaustSmokePuffs.length - 1; i >= 0; i--) {
      const p = exhaustSmokePuffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        scene.remove(p.mesh);
        p.mesh.material.dispose();
        exhaustSmokePuffs.splice(i, 1);
        continue;
      }
      const t = p.age / p.maxAge;
      const drag = Math.max(0, 1 - dt * 2.8);
      p.vx *= drag;
      p.vz *= drag;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(p.startScale + Math.pow(t, 0.78) * p.growScale);
      p.mesh.material.rotation += p.rotSpeed * dt;
      const fadeIn = Math.min(1, t / 0.16);
      const fadeOut = Math.pow(1 - t, 1.85);
      p.mesh.material.opacity = fadeIn * fadeOut * p.peakOpacity;
    }
  }
  let paintMaterials = [];
  let rimMaterials = [];
  let accentMats = [];
  let caliperMats = [];
  let windowTintMats = [];
  let plateRenderMats = [];
  const plateMeshes = [];
  let forkTintMats = [];
  const customPartsMap = {
    mirrors: [],
    backPanel: [],
    rearFender: [],
    sareeGuard: [],
    visor: [],
    frontFender: [],
    exhaustAll: [],
    exhaustMuff: [],
  };
  const rearPlateMeshes = [];
  const bikeRearIndBulbs = [];
  let garageRevTimer = 0;
  let bikeExhaustDetail = null;
  let bikeScExhaustGroup = null;
  let carAeroKit = null;
  let glossyMaterials = [];
  let carShadowMeshes = [];
  let realShadowMeshes = [];
  let shadowProxyMesh = null;
  let shadowMode = 'real'; // 'real' | 'proxy' | 'off'
  let tailMats = [];
  let drlMats = [];
  let reverseMats = [];
  let bikeHeadlightGlossMats = [];
  let bikeIndicatorGlossMats = [];
  const bikeLightDynamicMeshes = [];
  const registerBikeTintMat = (list, mat, opts = {}) => {
    if (!mat || list.includes(mat)) return mat;
    mat.userData = {
      ...(mat.userData || {}),
      ...opts,
      origLightColor: mat.color ? mat.color.clone() : new THREE.Color('#ffffff'),
      origLightEmissive: mat.emissive ? mat.emissive.clone() : new THREE.Color('#000000'),
      origLightEmissiveIntensity: mat.emissiveIntensity ?? 0,
      origLightMap: mat.map || null,
      origLightEmissiveMap: mat.emissiveMap || null,
      origLightTransparent: Boolean(mat.transparent),
      origLightOpacity: mat.opacity ?? 1,
      origLightMetalness: mat.metalness ?? 0.1,
      origLightRoughness: mat.roughness ?? 0.2,
      origLightClearcoat: 'clearcoat' in mat ? (mat.clearcoat ?? 0) : undefined,
      origLightClearcoatRoughness: 'clearcoatRoughness' in mat ? (mat.clearcoatRoughness ?? 0) : undefined,
      origLightDepthWrite: Boolean(mat.depthWrite),
      origLightEnv: mat.envMapIntensity ?? 1.0,
      origLightEnvScale: mat.userData?.envMapScale,
    };
    list.push(mat);
    if (!glossyMaterials.includes(mat)) glossyMaterials.push(mat);
    return mat;
  };
  let currentQuality = 'high';
  let shadowInRange = true;
  let activeEnvMap = null;

  // Lightweight additive Neon Underglow plane under chassis (ZERO extra WebGL lights -> 0 FPS impact!)
  const neonCanvas = document.createElement('canvas');
  neonCanvas.width = 64;
  neonCanvas.height = 64;
  const nCtx = neonCanvas.getContext('2d');
  const nGrad = nCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  nGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
  nGrad.addColorStop(0.45, 'rgba(255,255,255,0.42)');
  nGrad.addColorStop(1, 'rgba(255,255,255,0)');
  nCtx.fillStyle = nGrad;
  nCtx.fillRect(0, 0, 64, 64);
  const neonTex = new THREE.CanvasTexture(neonCanvas);
  const neonMat = new THREE.MeshBasicMaterial({
    map: neonTex,
    color: new THREE.Color('#22d3ee'),
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const neonUnderglowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry((config.width || 1.8) * 1.45, (config.targetLength || 4.2) * 1.12),
    neonMat,
  );
  neonUnderglowMesh.rotation.x = -Math.PI * 0.5;
  neonUnderglowMesh.position.y = 0.025;
  neonUnderglowMesh.visible = false;
  root.add(neonUnderglowMesh);

  // Multi-Profile Realistic Web Audio Synthesizer (distinct voice per vehicle class, zero harsh limiter bounce!)
  const soundProfile = config.soundProfile || (
    (config.isTata2515 || config.isBus) ? 'truck_diesel'
      : (config.isCNG ? 'cng_putput'
        : (config.isBicycle ? 'pedal_bicycle'
          : (config.isVan ? 'pedal_van'
            : (config.isRickshaw ? 'pedal_rickshaw'
              : (config.isBMW ? 'sports_i6'
                : (config.isGameReadyPrius ? 'hybrid_ecvt'
                  : (config.isBike ? 'bike_sport' : 'sedan_i4')))))))
  );
  const isPedalProfile = soundProfile.startsWith('pedal_');
  if (isPedalProfile) {
    loadBicycleAudioRawBuffers();
  }

  let audioCtx = null;
  let osc1 = null;
  let osc2 = null;
  let osc3 = null;
  let lfoOsc = null;
  let lfoGain = null;
  let engineFilter = null;
  let engineGain = null;
  let pedalNoiseBuf = null;
  let pedalNoiseSrc = null;
  let pedalFilter = null;
  let pedalGain = null;
  let lastCrankPhase = 0;
  let lastHubPhase = 0;
  let crankStrokeIdx = 0;
  let wasPedalingAudio = false;

  // GTA VI Multi-Layer Sampled Real Bicycle Audio Engine (seamless pedaling <-> freewheel coasting <-> engage)
  let bikeAudioReady = false;
  let bikeAudioLoading = false;
  let bikeMasterGain = null;
  let bikeToneLPF = null;
  let bikeCruiseSrc = null;
  let bikeCruiseGain = null;
  let bikeSprintSrc = null;
  let bikeSprintGain = null;
  let bikeFwMidSrc = null;
  let bikeFwMidGain = null;
  let bikeFwFastSrc = null;
  let bikeFwFastGain = null;
  let bikeEngageBuf = null;
  let lastEngageAt = -10;

  function initBicycleSampledAudio() {
    if (!isPedalProfile || !audioCtx || bikeAudioReady || bikeAudioLoading) return;
    bikeAudioLoading = true;
    const ctxRef = audioCtx;
    loadBicycleAudioRawBuffers()
      .then(async (rawMap) => {
        if (!ctxRef || ctxRef !== audioCtx || ctxRef.state === 'closed') {
          bikeAudioLoading = false;
          return;
        }
        const decoded = {};
        for (const [k, raw] of Object.entries(rawMap || {})) {
          if (!raw) continue;
          try {
            // Clone ArrayBuffer because decodeAudioData detaches its input buffer
            decoded[k] = await ctxRef.decodeAudioData(raw.slice(0));
          } catch {}
        }
        if (!ctxRef || ctxRef !== audioCtx || ctxRef.state === 'closed') {
          bikeAudioLoading = false;
          return;
        }
        if (!decoded.cruise || !decoded.fwMid) {
          bikeAudioLoading = false;
          return;
        }

        const comp = ctxRef.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 14;
        comp.ratio.value = 2.8;
        comp.attack.value = 0.008;
        comp.release.value = 0.16;

        bikeToneLPF = ctxRef.createBiquadFilter();
        bikeToneLPF.type = 'lowpass';
        bikeToneLPF.frequency.value = 4200;
        bikeToneLPF.Q.value = 0.62;

        bikeMasterGain = ctxRef.createGain();
        bikeMasterGain.gain.value = 0.42;

        bikeMasterGain.connect(bikeToneLPF);
        bikeToneLPF.connect(comp);
        comp.connect(ctxRef.destination);

        const mkLoop = (buf) => {
          const src = ctxRef.createBufferSource();
          src.buffer = buf;
          src.loop = true;
          const g = ctxRef.createGain();
          g.gain.value = 0.0;
          src.connect(g);
          g.connect(bikeMasterGain);
          src.start(0);
          return { src, g };
        };

        const c = mkLoop(decoded.cruise);
        bikeCruiseSrc = c.src;
        bikeCruiseGain = c.g;

        const sp = mkLoop(decoded.sprint || decoded.cruise);
        bikeSprintSrc = sp.src;
        bikeSprintGain = sp.g;

        const fm = mkLoop(decoded.fwMid);
        bikeFwMidSrc = fm.src;
        bikeFwMidGain = fm.g;

        const ff = mkLoop(decoded.fwFast || decoded.fwMid);
        bikeFwFastSrc = ff.src;
        bikeFwFastGain = ff.g;

        bikeEngageBuf = decoded.engage || null;
        bikeAudioReady = true;
        bikeAudioLoading = false;
      })
      .catch(() => {
        bikeAudioLoading = false;
      });
  }

  function playBicycleEngage(spdRatio = 0.4, fromCoast = true) {
    if (!audioCtx || !bikeMasterGain || !bikeEngageBuf || !state.driving) return;
    const now = audioCtx.currentTime;
    if (now - lastEngageAt < 0.24) return;
    lastEngageAt = now;
    try {
      const src = audioCtx.createBufferSource();
      src.buffer = bikeEngageBuf;
      src.playbackRate.value = THREE.MathUtils.clamp(0.88 + spdRatio * 0.26, 0.86, 1.20);
      const g = audioCtx.createGain();
      const peak = fromCoast ? (0.24 + spdRatio * 0.12) : 0.16;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.022);
      g.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.48, bikeEngageBuf.duration));
      src.connect(g);
      g.connect(bikeMasterGain);
      src.start(now);
    } catch {}
  }

  function ensureAudio() {
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      if (isPedalProfile && !bikeAudioReady && !bikeAudioLoading) {
        initBicycleSampledAudio();
      }
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      audioCtx = new AudioContextClass();

      if (isPedalProfile) {
        // Subtle asphalt tire-roll noise bed for Bicycle / Rickshaw / Cargo Van
        const bufLen = audioCtx.sampleRate * 1.5;
        const nBuf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
        const ch = nBuf.getChannelData(0);
        for (let i = 0; i < bufLen; i++) ch[i] = (Math.random() * 2 - 1) * 0.55;
        pedalNoiseBuf = nBuf;
        pedalNoiseSrc = audioCtx.createBufferSource();
        pedalNoiseSrc.buffer = nBuf;
        pedalNoiseSrc.loop = true;

        pedalFilter = audioCtx.createBiquadFilter();
        pedalFilter.type = 'bandpass';
        pedalFilter.frequency.value = 540;
        pedalFilter.Q.value = 1.3;

        pedalGain = audioCtx.createGain();
        pedalGain.gain.value = 0.0;

        pedalNoiseSrc.connect(pedalFilter);
        pedalFilter.connect(pedalGain);
        pedalGain.connect(audioCtx.destination);
        pedalNoiseSrc.start();

        initBicycleSampledAudio();
        return;
      }

      osc1 = audioCtx.createOscillator();
      osc2 = audioCtx.createOscillator();
      osc3 = audioCtx.createOscillator();
      engineFilter = audioCtx.createBiquadFilter();
      engineGain = audioCtx.createGain();
      engineGain.gain.value = 0.0;

      if (soundProfile === 'cng_putput') {
        // Authentic Bangladeshi Bajaj RE CNG: rhythmic single-cylinder "put-put-put-put" pulse!
        osc1.type = 'sawtooth';
        osc2.type = 'square';
        osc3.type = 'triangle';
        engineFilter.type = 'bandpass';
        engineFilter.frequency.value = 260;
        engineFilter.Q.value = 1.9;

        lfoOsc = audioCtx.createOscillator();
        lfoOsc.type = 'sine';
        lfoOsc.frequency.value = 11.5;
        lfoGain = audioCtx.createGain();
        lfoGain.gain.value = 0.022;
        lfoOsc.connect(lfoGain);
        lfoGain.connect(engineGain.gain);
        lfoOsc.start();
      } else if (soundProfile === 'truck_diesel') {
        // Heavy 6.7L Tata 2515 Diesel: deep throaty sub-bass rumble + low cylinder chug + subtle turbo whistle
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc3.type = 'sine';
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = 195;
        engineFilter.Q.value = 2.2;

        lfoOsc = audioCtx.createOscillator();
        lfoOsc.type = 'sine';
        lfoOsc.frequency.value = 9.0;
        lfoGain = audioCtx.createGain();
        lfoGain.gain.value = 0.012;
        lfoOsc.connect(lfoGain);
        lfoGain.connect(engineGain.gain);
        lfoOsc.start();
      } else if (soundProfile === 'hybrid_ecvt') {
        // Toyota Prius Hybrid: silky quiet electric inverter whine + gentle refined 4-cyl hum
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc3.type = 'sine';
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = 520;
        engineFilter.Q.value = 0.9;
      } else if (soundProfile === 'sports_i6' || soundProfile === 'sports_v8' || soundProfile === 'super_v10' || soundProfile === 'rally_i5' || soundProfile === 'race_tdi' || soundProfile === 'sedan_sport') {
        // Rich performance multi-cylinder growl (I6, Twin-Turbo V8, High-Rev V10, 5-Cyl Turbo Rally, Le Mans TDI, Type R VTEC)
        osc1.type = 'sawtooth';
        osc2.type = soundProfile === 'race_tdi' ? 'triangle' : 'sawtooth';
        osc3.type = (soundProfile === 'super_v10' || soundProfile === 'sedan_sport') ? 'sawtooth' : 'triangle';
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = soundProfile === 'super_v10' ? 620 : (soundProfile === 'sedan_sport' ? 540 : (soundProfile === 'race_tdi' ? 360 : (soundProfile === 'sports_v8' ? 430 : 480)));
        engineFilter.Q.value = (soundProfile === 'super_v10' || soundProfile === 'sedan_sport') ? 1.8 : 1.4;
      } else if (soundProfile === 'suv_v6' || soundProfile === 'suv_diesel' || soundProfile === 'luxury_v6') {
        // Muscular V6 / Turbo-Diesel SUV / Executive MPV
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc3.type = 'sine';
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = soundProfile === 'suv_diesel' ? 245 : 310;
        engineFilter.Q.value = 1.5;
      } else if (soundProfile === 'bike_sport' || soundProfile === 'bike_dirt') {
        // Crisp single-cylinder motorcycle revving note
        osc1.type = 'sawtooth';
        osc2.type = 'square';
        osc3.type = 'triangle';
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = soundProfile === 'bike_sport' ? 540 : 380;
        engineFilter.Q.value = 1.6;
      } else if (soundProfile === 'easybike_ev') {
        // Subtle electric BLDC hub-motor inverter whine
        osc1.type = 'sine';
        osc2.type = 'triangle';
        osc3.type = 'sine';
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = 620;
        engineFilter.Q.value = 1.2;
      } else {
        // Crisp Japanese 4-cylinder sedan / commercial van
        osc1.type = 'sawtooth';
        osc2.type = 'triangle';
        osc3.type = 'sine';
        engineFilter.type = 'lowpass';
        engineFilter.frequency.value = soundProfile === 'van_diesel' ? 240 : 350;
        engineFilter.Q.value = 1.1;
      }

      const g1 = audioCtx.createGain();
      const g2 = audioCtx.createGain();
      const g3 = audioCtx.createGain();
      g1.gain.value = soundProfile === 'hybrid_ecvt' ? 0.35 : 0.55;
      g2.gain.value = soundProfile === 'cng_putput' ? 0.30 : 0.32;
      g3.gain.value = soundProfile === 'truck_diesel' ? 0.25 : (soundProfile === 'hybrid_ecvt' ? 0.28 : 0.16);

      osc1.connect(g1); g1.connect(engineFilter);
      osc2.connect(g2); g2.connect(engineFilter);
      osc3.connect(g3); g3.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(audioCtx.destination);

      osc1.start();
      osc2.start();
      osc3.start();
    } catch {}
  }

  // Authentic Bangladeshi Bicycle / Rickshaw / Cargo Van Crank 'প্যাচ... প্যাচ...' creak under pedal load
  function playCrankPach(strokeIndex = 0, isSprint = false) {
    if (!audioCtx || !state.driving) return;
    try {
      const now = audioCtx.currentTime;
      const isLeftFoot = strokeIndex % 2 === 0;
      const footJitter = (isLeftFoot ? 1.04 : 0.94) * (0.97 + Math.random() * 0.06);
      const isBikePedal = soundProfile === 'pedal_bicycle';
      const isVanPedal = soundProfile === 'pedal_van';
      const baseF = (isBikePedal ? 630 : (isVanPedal ? 405 : 510)) * footJitter;
      const dur = isBikePedal ? 0.115 : (isVanPedal ? 0.145 : 0.128);
      const sprintGain = isSprint ? 1.25 : 1.0;

      // Layer 1: Resonant crank bottom-bracket metallic creak ('প্যাচ')
      const osc = audioCtx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(baseF * 0.92, now);
      osc.frequency.linearRampToValueAtTime(baseF * 1.14, now + dur * 0.28);
      osc.frequency.exponentialRampToValueAtTime(baseF * 0.62, now + dur);

      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(baseF * 1.45, now);
      bp.frequency.exponentialRampToValueAtTime(baseF * 0.95, now + dur);
      bp.Q.value = isBikePedal ? 7.8 : (isVanPedal ? 6.2 : 7.0);

      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 230;

      const g = audioCtx.createGain();
      const peak = (isBikePedal ? 0.058 : (isVanPedal ? 0.068 : 0.064)) * sprintGain;
      g.gain.setValueAtTime(0.0008, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.016);
      g.gain.exponentialRampToValueAtTime(peak * 0.55, now + dur * 0.58);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);

      osc.connect(bp);
      bp.connect(hp);
      hp.connect(g);
      g.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.015);

      // Layer 2: Short dry bearing/chain-tooth 'চ' friction scrape
      if (pedalNoiseBuf) {
        const nSrc = audioCtx.createBufferSource();
        nSrc.buffer = pedalNoiseBuf;
        const nBp = audioCtx.createBiquadFilter();
        nBp.type = 'bandpass';
        nBp.frequency.value = isBikePedal ? 2250 : (isVanPedal ? 1450 : 1850);
        nBp.Q.value = 4.6;
        const nG = audioCtx.createGain();
        nG.gain.setValueAtTime(0.0005, now + 0.01);
        nG.gain.exponentialRampToValueAtTime(0.024 * sprintGain, now + 0.028);
        nG.gain.exponentialRampToValueAtTime(0.0005, now + 0.065);
        nSrc.connect(nBp);
        nBp.connect(nG);
        nG.connect(audioCtx.destination);
        nSrc.start(now + 0.008, Math.random() * 0.8, 0.065);
      }
    } catch {}
  }

  // Authentic Freewheel Rear Hub 'ঝিন ঝিন ঝিন...' metallic pawl ratchet when coasting (pedals released)
  function playHubZhin(speedRatio = 0.6) {
    if (!audioCtx || !state.driving) return;
    try {
      const now = audioCtx.currentTime;
      const jitter = 0.97 + Math.random() * 0.06;
      const isBikePedal = soundProfile === 'pedal_bicycle';
      const isVanPedal = soundProfile === 'pedal_van';
      const f1 = (isBikePedal ? 3450 : (isVanPedal ? 2380 : 2850)) * jitter;
      const f2 = (isBikePedal ? 5280 : (isVanPedal ? 3680 : 4380)) * jitter;
      const volScale = THREE.MathUtils.clamp(0.45 + speedRatio * 0.65, 0.35, 1.1);
      const dur = isBikePedal ? 0.038 : (isVanPedal ? 0.044 : 0.041);

      // Metallic ringing pawl partials ('ঝিন')
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0008, now);
      g.gain.exponentialRampToValueAtTime(0.028 * volScale, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
      g.connect(audioCtx.destination);

      const o1 = audioCtx.createOscillator();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(f1, now);
      o1.frequency.exponentialRampToValueAtTime(f1 * 0.92, now + dur);
      o1.connect(g);
      o1.start(now);
      o1.stop(now + dur + 0.008);

      const o2 = audioCtx.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(f2, now);
      o2.frequency.exponentialRampToValueAtTime(f2 * 0.95, now + dur);
      const g2 = audioCtx.createGain();
      g2.gain.value = 0.55;
      o2.connect(g2);
      g2.connect(g);
      o2.start(now);
      o2.stop(now + dur + 0.008);

      // Crisp micro metallic click transient
      if (pedalNoiseBuf) {
        const cSrc = audioCtx.createBufferSource();
        cSrc.buffer = pedalNoiseBuf;
        const cBp = audioCtx.createBiquadFilter();
        cBp.type = 'bandpass';
        cBp.frequency.value = isBikePedal ? 5400 : (isVanPedal ? 3900 : 4600);
        cBp.Q.value = 3.8;
        const cG = audioCtx.createGain();
        cG.gain.setValueAtTime(0.0005, now);
        cG.gain.exponentialRampToValueAtTime(0.022 * volScale, now + 0.0015);
        cG.gain.exponentialRampToValueAtTime(0.0004, now + 0.011);
        cSrc.connect(cBp);
        cBp.connect(cG);
        cG.connect(audioCtx.destination);
        cSrc.start(now, Math.random() * 0.9, 0.015);
      }
    } catch {}
  }

  let screechNoiseSrc = null;
  let screechFilter = null;
  let screechGain = null;

  function updateEngineAudio(active, rpm, throttle, slip = 0) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    if (isPedalProfile) {
      if (!pedalGain || !pedalFilter) return;
      const spd = Math.abs(state.speed);

      // GTA VI-grade Multi-Stem Real Sampled Pedal Drivetrain Audio (shared across Bicycle, Rickshaw & Van!)
      if (bikeAudioReady && bikeCruiseGain && bikeSprintGain && bikeFwMidGain && bikeFwFastGain) {
        const isPedaling = throttle > 0.05;
        const spdRatio = THREE.MathUtils.clamp(spd / (config.maxSpeed || 9.0), 0, 1.35);
        const stand = THREE.MathUtils.clamp(state.standingBlend || 0, 0, 1);

        if (!active || (spd < 0.10 && !isPedaling)) {
          bikeCruiseGain.gain.setTargetAtTime(0.0, now, 0.085);
          bikeSprintGain.gain.setTargetAtTime(0.0, now, 0.085);
          bikeFwMidGain.gain.setTargetAtTime(0.0, now, 0.085);
          bikeFwFastGain.gain.setTargetAtTime(0.0, now, 0.085);
          pedalGain.gain.setTargetAtTime(0.0, now, 0.085);
          wasPedalingAudio = false;
          return;
        }

        // Smooth natural oiled-chain pickup when engaging pedals from coasting or standstill
        if (isPedaling && !wasPedalingAudio) {
          playBicycleEngage(Math.min(1, spdRatio), state.speed > 0.70);
        }
        wasPedalingAudio = isPedaling;

        // Subtle rubber tire-on-asphalt roll bed underneath all stems
        const rollBedVol = THREE.MathUtils.clamp(spd * 0.0010, 0, 0.0085);
        pedalFilter.frequency.setTargetAtTime(310 + spd * 38, now, 0.10);
        pedalGain.gain.setTargetAtTime(rollBedVol, now, 0.10);

        if (isPedaling) {
          // Warm, silky oiled-chain tone while pedaling (zero rusty harshness!) + gentle crank-cadence breathing
          const pedalLPF = THREE.MathUtils.clamp(2500 + spdRatio * 2000 + stand * 450, 2300, 4800);
          bikeToneLPF?.frequency.setTargetAtTime(pedalLPF, now, 0.09);

          bikeFwMidGain.gain.setTargetAtTime(0.0, now, 0.068);
          bikeFwFastGain.gain.setTargetAtTime(0.0, now, 0.068);

          const cadencePulse = 0.90 + 0.10 * Math.abs(Math.sin(state.pedalPhase));
          const sprintMix = THREE.MathUtils.clamp((spdRatio - 0.52) * 1.40 + stand * 0.82, 0, 1);
          const pedalEnergy = THREE.MathUtils.clamp(0.26 + spdRatio * 0.34 + stand * 0.12, 0.24, 0.70) * cadencePulse;
          const cruiseVol = pedalEnergy * Math.cos(sprintMix * Math.PI * 0.5);
          const sprintVol = pedalEnergy * Math.sin(sprintMix * Math.PI * 0.5);

          bikeCruiseSrc.playbackRate.setTargetAtTime(THREE.MathUtils.clamp(0.76 + spdRatio * 0.40, 0.74, 1.28), now, 0.10);
          bikeSprintSrc.playbackRate.setTargetAtTime(THREE.MathUtils.clamp(0.84 + spdRatio * 0.32 + stand * 0.12, 0.80, 1.34), now, 0.10);
          bikeCruiseGain.gain.setTargetAtTime(cruiseVol, now, 0.088);
          bikeSprintGain.gain.setTargetAtTime(sprintVol, now, 0.088);
        } else if (state.speed > 0.18) {
          // Pedals released while rolling forward -> crisp, silky freewheel hub ratchet ('tik-tik-tik-tik')!
          const coastLPF = THREE.MathUtils.clamp(4200 + spdRatio * 3400 - (state.isBraking ? 1200 : 0), 3000, 7800);
          bikeToneLPF?.frequency.setTargetAtTime(coastLPF, now, 0.09);

          bikeCruiseGain.gain.setTargetAtTime(0.0, now, 0.095);
          bikeSprintGain.gain.setTargetAtTime(0.0, now, 0.095);

          const fastT = THREE.MathUtils.smoothstep(spd, 2.8, 8.4);
          const brakeDamp = state.isBraking ? 0.78 : 1.0;
          const coastVol = THREE.MathUtils.clamp(0.18 + Math.min(1, spd / 7.2) * 0.38, 0.12, 0.56) * brakeDamp;
          const midVol = coastVol * Math.cos(fastT * Math.PI * 0.5);
          const fastVol = coastVol * Math.sin(fastT * Math.PI * 0.5);

          const midRate = THREE.MathUtils.clamp(0.42 + (spd / 5.6) * 0.76, 0.40, 1.34);
          const fastRate = THREE.MathUtils.clamp(0.72 + spdRatio * 0.46, 0.70, 1.34);
          bikeFwMidSrc.playbackRate.setTargetAtTime(midRate, now, 0.09);
          bikeFwFastSrc.playbackRate.setTargetAtTime(fastRate, now, 0.09);
          bikeFwMidGain.gain.setTargetAtTime(midVol, now, 0.095);
          bikeFwFastGain.gain.setTargetAtTime(fastVol, now, 0.095);
        } else {
          bikeCruiseGain.gain.setTargetAtTime(0.0, now, 0.08);
          bikeSprintGain.gain.setTargetAtTime(0.0, now, 0.08);
          bikeFwMidGain.gain.setTargetAtTime(0.0, now, 0.08);
          bikeFwFastGain.gain.setTargetAtTime(0.0, now, 0.08);
        }
        return;
      }

      if (!active || spd < 0.14) {
        pedalGain.gain.setTargetAtTime(0.0, now, 0.06);
        lastCrankPhase = state.pedalPhase;
        lastHubPhase = state.wheelSpin;
        return;
      }
      const isPedaling = throttle > 0.05;
      if (isPedaling !== wasPedalingAudio) {
        wasPedalingAudio = isPedaling;
        lastCrankPhase = state.pedalPhase;
        lastHubPhase = state.wheelSpin;
      }
      const spdRatio = THREE.MathUtils.clamp(spd / (config.maxSpeed || 8.5), 0, 1);

      if (isPedaling) {
        // Soft chain-roller hum + rhythmic crank 'প্যাচ... প্যাচ...' on every half pedal turn
        const chainVol = THREE.MathUtils.clamp(0.008 + spdRatio * 0.018, 0.008, 0.028);
        const centerF = (soundProfile === 'pedal_bicycle' ? 1350 : (soundProfile === 'pedal_van' ? 680 : 920)) + spd * 65;
        pedalFilter.frequency.setTargetAtTime(centerF, now, 0.06);
        pedalGain.gain.setTargetAtTime(chainVol, now, 0.06);

        if (Math.abs(state.pedalPhase - lastCrankPhase) >= Math.PI) {
          lastCrankPhase = state.pedalPhase;
          crankStrokeIdx += 1;
          playCrankPach(crankStrokeIdx, Boolean(state.standingPedal));
        }
      } else if (state.speed > 0.22) {
        // Pedals released while rolling forward -> Freewheel Hub 'ঝিন ঝিন ঝিন...' ratchet!
        const shimmerVol = THREE.MathUtils.clamp(0.005 + spdRatio * 0.010, 0.004, 0.015);
        const shimmerF = (soundProfile === 'pedal_bicycle' ? 4200 : (soundProfile === 'pedal_van' ? 2900 : 3500)) + spd * 85;
        pedalFilter.frequency.setTargetAtTime(shimmerF, now, 0.05);
        pedalGain.gain.setTargetAtTime(shimmerVol, now, 0.05);

        const hubStepRad = soundProfile === 'pedal_bicycle' ? 0.78 : (soundProfile === 'pedal_van' ? 0.92 : 0.85);
        if (Math.abs(state.wheelSpin - lastHubPhase) >= hubStepRad) {
          lastHubPhase = state.wheelSpin;
          playHubZhin(spdRatio);
        }
      } else {
        pedalGain.gain.setTargetAtTime(0.0, now, 0.06);
      }
      return;
    }

    if (!engineGain || !osc1 || !osc2 || !osc3 || !engineFilter) return;
    if (!active) {
      engineGain.gain.setTargetAtTime(0.0, now, 0.09);
      if (lfoGain) lfoGain.gain.setTargetAtTime(0.0, now, 0.09);
      if (screechGain) screechGain.gain.setTargetAtTime(0.0, now, 0.05);
      return;
    }

    const rpmNorm = THREE.MathUtils.clamp((rpm - 800) / 6200, 0, 1);
    const baseFreq = (config.engineBaseFreq || 34) + rpmNorm * (config.engineRangeFreq || 130);

    if (soundProfile === 'cng_putput') {
      // Rhythmic put-put-put-put single-cylinder Bajaj RE CNG chug!
      osc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
      osc2.frequency.setTargetAtTime(baseFreq * 2.0, now, 0.05);
      osc3.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
      engineFilter.frequency.setTargetAtTime(210 + rpmNorm * 420 + throttle * 90, now, 0.06);
      const putRate = 10.5 + rpmNorm * 22.0; // 10.5 Hz idle put-put -> 32 Hz cruising chug
      if (lfoOsc) lfoOsc.frequency.setTargetAtTime(putRate, now, 0.05);
      if (lfoGain) lfoGain.gain.setTargetAtTime(0.018 + throttle * 0.014, now, 0.06);
      engineGain.gain.setTargetAtTime(0.030 + throttle * 0.026, now, 0.07);
    } else if (soundProfile === 'easybike_ev') {
      const spdNorm = THREE.MathUtils.clamp(Math.abs(state.speed || 0) / 14.5, 0, 1);
      osc1.frequency.setTargetAtTime(95 + spdNorm * 210, now, 0.06);
      osc2.frequency.setTargetAtTime(190 + spdNorm * 420, now, 0.06);
      osc3.frequency.setTargetAtTime(380 + spdNorm * 640, now, 0.06);
      engineFilter.frequency.setTargetAtTime(420 + spdNorm * 900 + throttle * 200, now, 0.07);
      engineGain.gain.setTargetAtTime(0.008 + spdNorm * 0.016 + throttle * 0.012, now, 0.07);
    } else if (soundProfile === 'truck_diesel') {
      // Deep, heavy, throaty Tata 2515 6.7L diesel + subtle turbocharger whistle under load
      osc1.frequency.setTargetAtTime(baseFreq, now, 0.07);
      osc2.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.07);
      osc3.frequency.setTargetAtTime(340 + rpmNorm * 580, now, 0.09); // gentle turbo whistle
      engineFilter.frequency.setTargetAtTime(145 + rpmNorm * 210 + throttle * 65, now, 0.08);
      if (lfoOsc) lfoOsc.frequency.setTargetAtTime(7.5 + rpmNorm * 14.0, now, 0.07);
      if (lfoGain) lfoGain.gain.setTargetAtTime(0.010 + throttle * 0.008, now, 0.08);
      engineGain.gain.setTargetAtTime(0.044 + throttle * 0.036, now, 0.08);
    } else if (soundProfile === 'hybrid_ecvt') {
      // Silky quiet Prius electric motor whir + smooth low-volume petrol hum at higher speeds
      osc1.frequency.setTargetAtTime(baseFreq, now, 0.08);
      osc2.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.08);
      osc3.frequency.setTargetAtTime(220 + rpmNorm * 460, now, 0.08); // soft EV inverter hum
      engineFilter.frequency.setTargetAtTime(280 + rpmNorm * 360, now, 0.09);
      engineGain.gain.setTargetAtTime(0.018 + throttle * 0.020, now, 0.09);
    } else if (soundProfile === 'sports_i6' || soundProfile === 'sports_v8' || soundProfile === 'super_v10' || soundProfile === 'rally_i5' || soundProfile === 'race_tdi' || soundProfile === 'sedan_sport') {
      // Smooth, rich multi-cylinder performance engine note
      const isV8 = soundProfile === 'sports_v8';
      const isV10 = soundProfile === 'super_v10';
      const isI5 = soundProfile === 'rally_i5';
      const isTdi = soundProfile === 'race_tdi';
      const isSport4 = soundProfile === 'sedan_sport';
      osc1.frequency.setTargetAtTime(baseFreq, now, 0.06);
      osc2.frequency.setTargetAtTime(baseFreq * (isV8 ? 1.33 : (isV10 ? 1.67 : (isI5 ? 1.25 : (isSport4 ? 2.0 : 1.5)))), now, 0.06);
      osc3.frequency.setTargetAtTime(baseFreq * (isV8 ? 2.0 : (isV10 ? 2.5 : (isTdi ? 0.75 : (isSport4 ? 2.67 : 2.0)))), now, 0.06);
      engineFilter.frequency.setTargetAtTime((isTdi ? 220 : (isSport4 ? 320 : 280)) + rpmNorm * (isV10 ? 860 : 680) + throttle * 160, now, 0.07);
      engineGain.gain.setTargetAtTime((isTdi ? 0.032 : 0.036) + throttle * 0.042, now, 0.08);
    } else {
      // Smooth, distinct vehicle-specific engine voices (SUV V6, Diesel SUV, Sedan I4, Vans, Bikes)
      const modEx = state.garageMods?.parts?.exhaustMode || 'stock';
      const isSportEx = modEx === 'sc_project' || modEx === 'dual_ti' || modEx === 'removed';
      const h2 = (soundProfile === 'bike_sport' || soundProfile === 'bike_dirt') ? (isSportEx ? 1.5 : 2.0) : 1.5;
      const h3 = (soundProfile === 'suv_v6' || soundProfile === 'luxury_v6') ? 0.5 : (isSportEx ? 2.5 : 2.0);
      osc1.frequency.setTargetAtTime(baseFreq * (isSportEx ? 0.92 : 1.0), now, 0.06);
      osc2.frequency.setTargetAtTime(baseFreq * h2, now, 0.06);
      osc3.frequency.setTargetAtTime(baseFreq * h3, now, 0.06);
      const fBase = (soundProfile === 'suv_diesel' || soundProfile === 'van_diesel') ? 190 : (isSportEx ? 360 : 250);
      engineFilter.frequency.setTargetAtTime(fBase + rpmNorm * (isSportEx ? 640 : 440) + throttle * 140, now, 0.07);
      engineGain.gain.setTargetAtTime((0.028 + throttle * 0.034) * (isSportEx ? 1.25 : 1.0), now, 0.08);
    }

    // Realistic filtered-noise rubber tire skid ONLY during true handbrake drift / extreme slides (ZERO chirping on normal steering!)
    if (slip > 0.45) {
      if (!screechNoiseSrc) {
        try {
          const nLen = Math.floor(audioCtx.sampleRate * 1.2);
          const nBuf = audioCtx.createBuffer(1, nLen, audioCtx.sampleRate);
          const ch = nBuf.getChannelData(0);
          for (let i = 0; i < nLen; i++) ch[i] = (Math.random() * 2 - 1) * 0.55;
          screechNoiseSrc = audioCtx.createBufferSource();
          screechNoiseSrc.buffer = nBuf;
          screechNoiseSrc.loop = true;
          screechFilter = audioCtx.createBiquadFilter();
          screechFilter.type = 'bandpass';
          screechFilter.frequency.value = 1050;
          screechFilter.Q.value = 1.15;
          const sLow = audioCtx.createBiquadFilter();
          sLow.type = 'lowpass';
          sLow.frequency.value = 2400;
          screechGain = audioCtx.createGain();
          screechGain.gain.value = 0.0;
          screechNoiseSrc.connect(screechFilter);
          screechFilter.connect(sLow);
          sLow.connect(screechGain);
          screechGain.connect(audioCtx.destination);
          screechNoiseSrc.start();
        } catch {}
      }
      if (screechFilter && screechGain) {
        screechFilter.frequency.setTargetAtTime(920 + slip * 360, now, 0.08);
        screechGain.gain.setTargetAtTime(Math.min(0.032, (slip - 0.45) * 0.055), now, 0.08);
      }
    } else if (screechGain) {
      screechGain.gain.setTargetAtTime(0.0, now, 0.08);
    }
  }

  function playCurbBumpSound(intensity = 0.55) {
    if (!state.driving) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const vol = THREE.MathUtils.clamp(intensity * 0.22, 0.05, 0.24);
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(vol, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      g.connect(audioCtx.destination);
      const thump = audioCtx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(145 + intensity * 45, now);
      thump.frequency.exponentialRampToValueAtTime(48, now + 0.12);
      thump.connect(g);
      thump.start(now);
      thump.stop(now + 0.15);
    } catch {}
  }

  function playCrashSound(intensity) {
    if (!state.driving) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const vol = THREE.MathUtils.clamp(intensity * 0.24, 0.05, 0.28);
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(vol, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      g.connect(audioCtx.destination);
      const thud = audioCtx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(115 + intensity * 40, now);
      thud.frequency.exponentialRampToValueAtTime(28, now + 0.22);
      thud.connect(g);
      thud.start(now);
      thud.stop(now + 0.27);
    } catch {}
  }

  function playGearShiftPop() {
    // Smooth, refined automatic/manual shift without harsh rev-limiter "pew-pew" stutter
  }

  function playHorn() {
    ensureAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      if (config.isRickshaw) {
        for (const strikeOffset of [0, 0.14]) {
          const t0 = now + strikeOffset;
          const g = audioCtx.createGain();
          g.gain.setValueAtTime(0.001, t0);
          g.gain.exponentialRampToValueAtTime(0.13, t0 + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.32);
          g.connect(audioCtx.destination);
          for (const freq of [2680, 5360, 3920]) {
            const o = audioCtx.createOscillator();
            o.type = 'sine';
            o.frequency.value = freq;
            o.connect(g);
            o.start(t0);
            o.stop(t0 + 0.34);
          }
        }
        return;
      }
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.11, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      g.connect(audioCtx.destination);

      for (const freq of (config.hornFreqs || [415, 520])) {
        const o = audioCtx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq;
        const filt = audioCtx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 950;
        o.connect(filt);
        filt.connect(g);
        o.start(now);
        o.stop(now + 0.36);
      }
    } catch {}
  }

  function playDoorSound(closing = false) {
    ensureAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      const g = audioCtx.createGain();
      const o = audioCtx.createOscillator();
      if (closing) {
        o.type = 'triangle';
        o.frequency.setValueAtTime(145, now);
        o.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.22, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(now);
        o.stop(now + 0.2);
      } else {
        o.type = 'square';
        o.frequency.setValueAtTime(920, now);
        o.frequency.exponentialRampToValueAtTime(340, now + 0.055);
        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.09, now + 0.005);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(now);
        o.stop(now + 0.08);
      }
    } catch {}
  }

  function playSeatbeltSound() {
    ensureAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      for (const [offset, freq] of [[0, 2150], [0.055, 3100]]) {
        const t0 = now + offset;
        const g = audioCtx.createGain();
        const o = audioCtx.createOscillator();
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t0);
        g.gain.setValueAtTime(0.001, t0);
        g.gain.exponentialRampToValueAtTime(0.11, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
        o.connect(g);
        g.connect(audioCtx.destination);
        o.start(t0);
        o.stop(t0 + 0.07);
      }
    } catch {}
  }

  function playKickstandSound(isDown = false) {
    if (!state.hasKickstand) return;
    ensureAudio();
    if (!audioCtx) return;
    try {
      const now = audioCtx.currentTime;
      // Crisp metallic spring snap + steel stop clack (deeper solid clank on motorcycle, lighter spring clack on bicycle)
      const isMoto = Boolean(config.isBike);
      const hits = isDown
        ? [[0.0, isMoto ? 540 : 880, 0.09], [0.045, isMoto ? 195 : 310, 0.12]]
        : [[0.0, isMoto ? 720 : 1120, 0.10], [0.032, isMoto ? 1420 : 2150, 0.08]];
      for (const [offset, freq, dur] of hits) {
        const t0 = now + offset;
        const o = audioCtx.createOscillator();
        const f = audioCtx.createBiquadFilter();
        const g = audioCtx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(freq, t0);
        o.frequency.exponentialRampToValueAtTime(freq * 0.42, t0 + dur);
        f.type = 'bandpass';
        f.frequency.setValueAtTime(freq * 1.15, t0);
        f.Q.value = 3.2;
        g.gain.setValueAtTime(0.001, t0);
        g.gain.exponentialRampToValueAtTime(isMoto ? 0.16 : 0.12, t0 + 0.004);
        g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        o.connect(f);
        f.connect(g);
        g.connect(audioCtx.destination);
        o.start(t0);
        o.stop(t0 + dur + 0.015);
      }
    } catch {}
  }

  function setKickstandDeploy(val, playSound = false) {
    if (!state.hasKickstand) {
      state.kickstandDeploy = 0;
      return;
    }
    const next = THREE.MathUtils.clamp(Number(val) || 0, 0, 1);
    const prev = state.kickstandDeploy;
    state.kickstandDeploy = next;
    if (playSound && Math.abs(next - prev) > 0.01) {
      playKickstandSound(next > prev);
    }
    syncTransform();
  }

  // Custom High-Quality Tata LPT 2515 10-Wheeler Truck Rig (10 spinning wheels, openable cab doors, chrome steel & full lighting)
  // Pass enableRealLights: false so parked truck never adds 4 always-on dynamic lights to the open-world scene!
  if (config.isTata2515) {
    measuredWheelRadius = 0.505;
    loadHighQualityTata2515(config.assetUrl, { enableRealLights: false })
      .then((api) => {
        tataTruckApi = api;
        exteriorWrapper = api.root;
        bodyTiltGroup.add(exteriorWrapper);
        carDoors = {
          FL: { key: 'FL', pivot: api.doors.fl, openSign: -1, maxAngle: THREE.MathUtils.degToRad(64), current: 0, target: 0 },
          FR: { key: 'FR', pivot: api.doors.fr, openSign: 1, maxAngle: THREE.MathUtils.degToRad(64), current: 0, target: 0 },
        };
        if (api.steeringWheel) attachGripsToSteeringWheel(api.steeringWheel);
        if (Array.isArray(api.exhaustEmitters)) {
          stockExhaustEmitters = api.exhaustEmitters;
        }
        registerVehicleStanceWheels();
        mountVehicleBrtaPlates();
        state.loaded = true;
        state._groundSettled = false;
        setQualityMode(currentQuality);
        syncTransform();
      })
      .catch((err) => {
        console.warn('Tata 2515 load warning:', err);
      });
  }

  // Load GLB asynchronously on demand using shared Draco + Meshopt worker pool (with automatic retry on transient server hiccup)
  let loadStarted = false;
  let loadRetryCount = 0;
  let loadRetryTimer = null;
  let loadRetryAfter = 0;
  let fallbackBoxGroup = null;
  function ensureLoaded() {
    if (loadStarted || loadRetryTimer || config.isTata2515) return;
    if (loadRetryAfter && performance.now() < loadRetryAfter) return;
    loadRetryAfter = 0;
    loadStarted = true;
    const loader = createConfiguredGLTFLoader(config.isLegacyBMW ? manager : undefined);
    loader.load(
    config.assetUrl,
    (gltf) => {
      if (loadRetryTimer) { clearTimeout(loadRetryTimer); loadRetryTimer = null; }
      loadRetryCount = 0;
      if (fallbackBoxGroup) {
        bodyTiltGroup.remove(fallbackBoxGroup);
        fallbackBoxGroup.traverse((o) => { if (o.isMesh) { o.geometry?.dispose?.(); o.material?.dispose?.(); } });
        if (exteriorWrapper === fallbackBoxGroup) exteriorWrapper = null;
        fallbackBoxGroup = null;
      }
      const model = gltf.scene;
      model.updateMatrixWorld(true);

      if (config.hideMats && config.hideMats.length) {
        const hideSet = new Set(config.hideMats);
        model.traverse((ch) => {
          if (!ch.isMesh || !ch.material) return;
          const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
          if (mats.some((mm) => hideSet.has(mm?.name || ''))) {
            ch.visible = false;
          }
        });
      }
      // Remove the built-in bottom Double Center-Stand & static side-stand meshes from 125cc Naked Sport.
      // Match both GLTFLoader-sanitized names ('Cylinder028') and raw GLTF names ('Cylinder.028').
      if (baseCfgId === 'bike_125cc') {
        const doubleStandNorm = new Set(['cylinder028', 'cube021', 'cylinder041', 'beziercircle001']);
        model.traverse((ch) => {
          const normName = String(ch.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
          if (doubleStandNorm.has(normName)) {
            ch.visible = false;
            ch.traverse((sub) => { sub.visible = false; });
          }
        });
      }
      // Remove opaque flat indicator cards & blank plate overlay on Bajaj Pulsar 150 so 3D chrome-dish + amber LED bulbs & Khulna plate shine cleanly
      if (baseCfgId === 'pulsar_150') {
        const hidePulsarBlockers = new Set(['Object_843', 'Object_869', 'Object_943', 'Object_951', 'Object_959']);
        model.traverse((ch) => {
          if (hidePulsarBlockers.has(ch.name || '')) {
            ch.visible = false;
          }
        });
      }
      // Hide any stray right-hand-drive steering wheel node (e.g. TownAce st00) so only the front-left steering wheel is shown
      if (String(config.id || '').startsWith('toyota_townace')) {
        model.traverse((ch) => {
          if (/^st00/i.test(ch.name || '')) ch.visible = false;
        });
      }

      const orientedWrapper = new THREE.Group();
      orientedWrapper.add(model);

      let cngProcWheelFront = null;
      let cngProcWheelRearL = null;
      let cngProcWheelRearR = null;
      if (config.isCNG) {
        // Perfectly center & level the CNG body/windshield so rear symmetry is dead-even, and mount symmetrical Bajaj RE 4.00-8 wheels!
        const cngBody = model.getObjectByName('CNG_Body');
        const cngGlass = model.getObjectByName('CNG_Windshield_Glass');
        if (cngBody) {
          cngBody.rotation.z = 0;
          cngBody.updateMatrixWorld(true);
          const bodyBox = new THREE.Box3().setFromObject(cngBody);
          const bodyCenterX = (bodyBox.min.x + bodyBox.max.x) * 0.5;
          if (Math.abs(bodyCenterX) > 0.002 && Math.abs(bodyCenterX) < 0.35) {
            cngBody.position.x -= bodyCenterX;
            if (cngGlass) cngGlass.position.x -= bodyCenterX;
          }
        }
        if (cngGlass) cngGlass.rotation.z = 0;
        const fs = model.getObjectByName('CNG_Front_Steer');
        const wf = model.getObjectByName('Wheel_Front');
        const wrl = model.getObjectByName('Wheel_Rear_L');
        const wrr = model.getObjectByName('Wheel_Rear_R');
        if (fs) fs.position.x = 0;

        // Hide the warped/lumpy raw GLB wheel meshes so our crisp symmetrical procedural wheels define exact ground contact (y = 0.000) & spin cleanly
        for (const oldW of [wf, wrl, wrr]) {
          if (oldW) {
            oldW.visible = false;
            oldW.traverse((o) => { o.visible = false; });
          }
        }

        const cngR = 0.245;
        const rearZ = -0.82;
        // Exact left-right symmetric rear track (0.54m each side from centerline X=0!)
        const rearHalfTrack = 0.54;
        const rearLX = rearHalfTrack;
        const rearRX = -rearHalfTrack;

        if (fs) {
          cngProcWheelFront = buildRealisticCNGWheel(cngR, 0.125, true, 1);
          cngProcWheelFront.name = 'CNG_Proc_Wheel_Front';
          cngProcWheelFront.position.set(0, -(fs.position.y - cngR), 0.04);
          fs.add(cngProcWheelFront);
        }
        cngProcWheelRearL = buildRealisticCNGWheel(cngR, 0.136, false, 1);
        cngProcWheelRearL.name = 'CNG_Proc_Wheel_Rear_L';
        cngProcWheelRearL.position.set(rearLX, cngR, rearZ);
        model.add(cngProcWheelRearL);

        cngProcWheelRearR = buildRealisticCNGWheel(cngR, 0.136, false, -1);
        cngProcWheelRearR.name = 'CNG_Proc_Wheel_Rear_R';
        cngProcWheelRearR.position.set(rearRX, cngR, rearZ);
        model.add(cngProcWheelRearR);

        // Symmetrical dark-steel rear axle beam + centered differential housing + twin rear shock struts
        const axleMat = new THREE.MeshStandardMaterial({
          name: 'CNG_Proc_Axle',
          color: 0x1b2026,
          roughness: 0.52,
          metalness: 0.62,
        });
        axleMat.userData = { keepMaterial: true };
        const axleSpan = rearHalfTrack * 2 - 0.06;
        const axleTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, axleSpan, 12), axleMat);
        axleTube.rotation.z = Math.PI / 2;
        axleTube.position.set(0, cngR, rearZ);
        model.add(axleTube);
        const diffBox = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), axleMat);
        diffBox.scale.set(1.15, 0.92, 1.05);
        diffBox.position.set(0, cngR + 0.01, rearZ);
        model.add(diffBox);
        for (const sx of [rearHalfTrack - 0.12, -(rearHalfTrack - 0.12)]) {
          const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 10), axleMat);
          shock.position.set(sx, cngR + 0.14, rearZ);
          model.add(shock);
        }
      }
      if (config.rotateY) model.rotation.y = config.rotateY;
      if (config.rotateX) model.rotation.x = config.rotateX;
      if (config.rotateY || config.rotateX || config.isCNG) model.updateMatrixWorld(true);

      const bounds = new THREE.Box3();
      const vTmp = new THREE.Vector3();
      orientedWrapper.traverse((ch) => {
        if (!ch.isMesh || !ch.visible || !ch.geometry?.attributes?.position) return;
        const posAttr = ch.geometry.attributes.position;
        const step = config.exactVertexBounds ? 1 : (posAttr.count > 9000 ? 3 : 1);
        for (let i = 0; i < posAttr.count; i += step) {
          vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(ch.matrixWorld);
          bounds.expandByPoint(vTmp);
        }
      });
      if (bounds.isEmpty()) bounds.setFromObject(orientedWrapper);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = (config.targetLength || 4.35) / maxDim;

      model.scale.setScalar(scale);
      model.position.set(
        -center.x * scale,
        -bounds.min.y * scale,
        -center.z * scale,
      );
      orientedWrapper.updateMatrixWorld(true);

      const paintColorHex = paintPresets[state.paintIndex].hex;

      if (config.isLegacyBMW) {
        let caliperMeshObj = null;
        let rimMeshObj = null;
        let tireMeshObj = null;
        let wheelsParentNode = null;

        model.traverse((child) => {
          if (child.name === 'WHeelsandrims_2') {
            wheelsParentNode = child;
          }
          if (!child.isMesh || !child.material) return;

          const isArray = Array.isArray(child.material);
          const srcMats = isArray ? child.material : [child.material];

          const firstName = srcMats[0]?.name || '';
          child.castShadow = false;
          child.receiveShadow = firstName !== 'Meshesheadlight51Mtl' && firstName !== 'Mesheswindows1Mtl';

          const outMats = srcMats.map((mat) => {
            const mName = mat.name || '';

            if (BMW_BODY_PAINT_MATS.includes(mName)) {
              const pMat = createBodyMaterial(mat, paintColorHex);
              paintMaterials.push(pMat);
              glossyMaterials.push(pMat);
              return pMat;
            }
            if (mName === 'Mesheslivery1Mtl') {
              const lMat = createBodyMaterial(mat, paintColorHex);
              lMat.map = null;
              paintMaterials.push(lMat);
              glossyMaterials.push(lMat);
              return lMat;
            }
            if (mName === 'Meshesheadlight51Mtl') {
              const hlMat = new THREE.MeshPhysicalMaterial({
                name: mName,
                color: new THREE.Color('#10151e'),
                transparent: true,
                opacity: 0.18,
                depthWrite: false,
                roughness: 0.03,
                metalness: 0.15,
                clearcoat: 1.0,
                envMapIntensity: 1.6,
              });
              glossyMaterials.push(hlMat);
              return hlMat;
            }
            if (mName === 'Meshesled111Mtl') {
              const dMat = new THREE.MeshStandardMaterial({
                name: mName,
                color: new THREE.Color('#ffee22'),
                emissive: new THREE.Color('#ffdd00'),
                emissiveIntensity: 4.5,
                roughness: 0.08,
              });
              drlMats.push(dMat);
              return dMat;
            }
            if (mName === 'Mesheslight51Mtl') {
              const pLightMat = mat.clone();
              pLightMat.emissive = new THREE.Color('#d8eeff');
              pLightMat.emissiveIntensity = 1.4;
              pLightMat.envMapIntensity = 1.4;
              return pLightMat;
            }
            if (mName === 'Meshesredlight1Mtl' || mName === 'Meshestail71Mtl') {
              const tMat = new THREE.MeshStandardMaterial({
                name: mName,
                color: new THREE.Color('#ff1128'),
                emissive: new THREE.Color('#ff0820'),
                emissiveIntensity: 3.4,
                roughness: 0.10,
              });
              if (mName === 'Meshesredlight1Mtl') tailMats.push(tMat);
              return tMat;
            }
            if (mName === 'Meshesled11Mtl') {
              const ledMat = mat.clone();
              ledMat.emissive = new THREE.Color('#ffffff');
              ledMat.emissiveIntensity = 1.8;
              return ledMat;
            }
            if (mName === 'Mesheswindows1Mtl') {
              const winMat = new THREE.MeshPhysicalMaterial({
                name: mName,
                color: new THREE.Color('#0a1524'),
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.32,
                depthWrite: false,
                metalness: 0.45,
                roughness: 0.06,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04,
                reflectivity: 1.0,
                envMapIntensity: 1.8,
              });
              winMat.userData = {
                origGlassColor: winMat.color.clone(),
                origGlassOpacity: winMat.opacity,
                origGlassMetalness: winMat.metalness,
                origGlassRoughness: winMat.roughness,
                origGlassEnv: winMat.envMapIntensity,
              };
              windowTintMats.push(winMat);
              glossyMaterials.push(winMat);
              return winMat;
            }
            if (BMW_WHEEL_RIM_MATS.includes(mName)) {
              const rMat = createWheelMaterial(mat, '#d8ebff');
              glossyMaterials.push(rMat);
              return rMat;
            }
            if (BMW_TIRE_MATS.includes(mName)) {
              return new THREE.MeshStandardMaterial({
                name: mName,
                color: new THREE.Color('#1d2025'),
                map: mat.map || null,
                normalMap: mat.normalMap || null,
                roughness: 0.76,
                metalness: 0.06,
                envMapIntensity: 0.6,
                side: mat.side,
              });
            }
            if (mName === 'Caliper1Mtl') {
              const cMat = mat.clone();
              cMat.color.set('#087fd7');
              cMat.metalness = 0.42;
              cMat.roughness = 0.24;
              cMat.envMapIntensity = 1.1;
              cMat.userData = {
                ...(cMat.userData || {}),
                origCaliperColor: cMat.color.clone(),
                origCaliperMap: null,
                origMetalness: 0.42,
                origRoughness: 0.24,
              };
              caliperMats.push(cMat);
              accentMats.push(cMat);
              return cMat;
            }
            if (
              mName === 'Meshesblack151Mtl'
              || mName === 'Meshesff41Mtl'
              || mName === 'Meshespillars1Mtl'
              || mName === 'Meshesblack161Mtl'
            ) {
              const trimMat = new THREE.MeshStandardMaterial({
                name: mName,
                color: mName === 'Meshespillars1Mtl' ? new THREE.Color('#15181d') : new THREE.Color('#eef2f6'),
                map: mat.map || null,
                roughness: 0.22,
                metalness: 0.48,
                envMapIntensity: 1.25,
                side: THREE.FrontSide,
              });
              return trimMat;
            }

            const cloned = mat.clone();
            if ('transmission' in cloned && cloned.transmission > 0) cloned.transmission = 0;
            if (!cloned.transparent && !cloned.alphaTest && /int|black|dash|seat|pillar|rim|tire|caliper|chrome|logo/i.test(mName)) {
              cloned.side = THREE.FrontSide;
            }
            cloned.envMapIntensity = 1.15;
            if (/chrome|rim|mirror|logo/i.test(mName) || (cloned.metalness ?? 0) >= 0.45) {
              glossyMaterials.push(cloned);
            }
            return cloned;
          });

          if (!child.geometry.attributes.normal) {
            child.geometry.computeVertexNormals();
          }
          // Strip corrupt NaN/zero GLB vertex tangents (e.g., Pulsar 150 SEAT has 6,946/7,410 NaN tangents
          // which turn PBR normalMap lighting pure #000000 pitch-black with sharp gray polygon cutouts!)
          const tanAttr = child.geometry?.attributes?.tangent;
          if (tanAttr && tanAttr.count > 0) {
            let hasBadTangent = false;
            const step = Math.max(1, Math.floor(tanAttr.count / 96));
            for (let ti = 0; ti < tanAttr.count; ti += step) {
              const tx = tanAttr.getX(ti);
              const ty = tanAttr.getY(ti);
              const tz = tanAttr.getZ(ti);
              const tw = typeof tanAttr.getW === 'function' ? tanAttr.getW(ti) : 1;
              if (
                !Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz) || !Number.isFinite(tw)
                || (tx * tx + ty * ty + tz * tz) < 0.01
              ) {
                hasBadTangent = true;
                break;
              }
            }
            if (hasBadTangent) {
              child.geometry.deleteAttribute('tangent');
            }
          }
          child.material = isArray ? outMats : outMats[0];

          const finalMatName = (Array.isArray(child.material) ? child.material[0].name : child.material.name) || '';
          if (finalMatName === 'Caliper1Mtl') caliperMeshObj = child;
          if (finalMatName === 'Meshesm8rim1Mtl') rimMeshObj = child;
          if (finalMatName === 'Meshesm8rim0011Mtl') tireMeshObj = child;
        });

        if (wheelsParentNode && rimMeshObj && tireMeshObj) {
          const builtWheels = [];
          for (const q of BMW_WHEEL_QUADRANTS) {
            const steerPivot = new THREE.Group();
            steerPivot.position.set(q.cx, q.cy, q.cz);
            wheelsParentNode.add(steerPivot);

            if (caliperMeshObj) {
              steerPivot.add(splitMergedWheelMeshByQuadrant(caliperMeshObj, q));
            }

            const spinPivot = new THREE.Group();
            steerPivot.add(spinPivot);
            const subRim = splitMergedWheelMeshByQuadrant(rimMeshObj, q);
            const subTire = splitMergedWheelMeshByQuadrant(tireMeshObj, q);
            subRim.castShadow = false;
            subTire.castShadow = false;
            spinPivot.add(subRim);
            spinPivot.add(subTire);

            builtWheels.push({
              wheelRoot: steerPivot,
              spinGroup: spinPivot,
              isFront: q.isFront,
              steerAxis: 'z',
              spinAxis: 'x',
            });
          }

          if (caliperMeshObj) caliperMeshObj.visible = false;
          rimMeshObj.visible = false;
          tireMeshObj.visible = false;
          riggedWheels = builtWheels;
        }
        applyRichInteriorMaterialUpgrade(model, config);
      } else {
        // Generic high-detail Sketchfab car setup (Toyota Alphard 2025, Toyota Corolla 2017, Toyota TownAce GL 2005, etc.)
        const bodySet = new Set(config.bodyPaintMats || []);
        const glassSet = new Set(config.glassMats || []);
        const clearGlassSet = new Set(config.clearGlassMats || []);
        const smokedGlassSet = new Set(config.smokedGlassMats || []);
        const amberBulbSet = new Set(config.amberBulbMats || []);
        const tailSet = new Set(config.tailMats || []);
        const hlSet = new Set(config.headlightMats || []);
        const reverseSet = new Set(config.reverseMats || []);
        const chromeSet = new Set(config.chromeMats || []);
        const rimSet = new Set(config.rimMats || []);
        const tireSet = new Set(config.tireMats || []);
        const dashGlowSet = new Set(config.dashGlowMats || []);
        const plateSet = new Set(config.plateMats || []);
        const clonedMatCache = new Map();

        const renderPlateTex = (style = 'stock') => {
          if (!config.khulnaPlateText) return null;
          const pc = document.createElement('canvas');
          pc.width = 512;
          pc.height = 256;
          const pctx = pc.getContext('2d');
          const resolved = style === 'stock'
            ? (config.isPoliceUpgrade ? 'vip_red' : 'white_green')
            : style;
          const lines = resolved === 'dhaka_metro'
            ? ['ঢাকা মেট্রো-গ', config.khulnaPlateText[1] || '৩৯-৮৮২১']
            : (resolved === 'vip_red' && !config.isPoliceUpgrade
              ? ['বাংলাদেশ ভিআইপি', '০১-০০০১']
              : config.khulnaPlateText);
          if (resolved === 'vip_red') {
            const bg = pctx.createLinearGradient(0, 0, 0, 256);
            bg.addColorStop(0, '#991b1b');
            bg.addColorStop(1, '#6b1212');
            pctx.fillStyle = bg;
            pctx.fillRect(0, 0, 512, 256);
            pctx.strokeStyle = '#f8fafc';
            pctx.lineWidth = 14;
            pctx.strokeRect(12, 12, 488, 232);
            pctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
            pctx.lineWidth = 3;
            pctx.strokeRect(24, 24, 464, 208);
            pctx.fillStyle = '#ffffff';
            pctx.textAlign = 'center';
            pctx.textBaseline = 'middle';
            pctx.font = 'bold 58px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
            pctx.fillText(lines[0], 256, 92);
            pctx.font = 'bold 68px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
            pctx.fillText(lines[1], 256, 174);
          } else if (resolved === 'black_sport') {
            const bg = pctx.createLinearGradient(0, 0, 0, 256);
            bg.addColorStop(0, '#11151d');
            bg.addColorStop(1, '#07090d');
            pctx.fillStyle = bg;
            pctx.fillRect(0, 0, 512, 256);
            pctx.strokeStyle = '#f59e0b';
            pctx.lineWidth = 12;
            pctx.strokeRect(12, 12, 488, 232);
            pctx.fillStyle = '#fef3c7';
            pctx.textAlign = 'center';
            pctx.textBaseline = 'middle';
            pctx.font = 'bold 60px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
            pctx.fillText(lines[0], 256, 94);
            pctx.font = 'bold 70px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
            pctx.fillText(lines[1], 256, 176);
          } else {
            pctx.fillStyle = '#f8fafc';
            pctx.fillRect(0, 0, 512, 256);
            pctx.strokeStyle = '#0f172a';
            pctx.lineWidth = 14;
            pctx.strokeRect(10, 10, 492, 236);
            pctx.fillStyle = '#065f46';
            pctx.fillRect(20, 20, 472, 24);
            pctx.fillStyle = '#0f172a';
            pctx.textAlign = 'center';
            pctx.font = 'bold 68px sans-serif';
            pctx.fillText(lines[0], 256, 128);
            pctx.font = 'bold 76px sans-serif';
            pctx.fillText(lines[1], 256, 216);
          }
          const tex = new THREE.CanvasTexture(pc);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 8;
          return tex;
        };
        const khulnaPlateTex = renderPlateTex('stock');

        model.traverse((child) => {
          if (!child.isMesh || !child.material) return;
          if (!child.geometry.attributes.normal) {
            child.geometry.computeVertexNormals();
          }
          // Strip corrupt NaN/zero GLB vertex tangents (e.g., Pulsar 150 SEAT has 6,946/7,410 NaN tangents
          // which turn PBR normalMap lighting pure #000000 pitch-black with sharp gray polygon cutouts!)
          const tanAttr = child.geometry?.attributes?.tangent;
          if (tanAttr && tanAttr.count > 0) {
            let hasBadTangent = false;
            const step = Math.max(1, Math.floor(tanAttr.count / 96));
            for (let ti = 0; ti < tanAttr.count; ti += step) {
              const tx = tanAttr.getX(ti);
              const ty = tanAttr.getY(ti);
              const tz = tanAttr.getZ(ti);
              const tw = typeof tanAttr.getW === 'function' ? tanAttr.getW(ti) : 1;
              if (
                !Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz) || !Number.isFinite(tw)
                || (tx * tx + ty * ty + tz * tz) < 0.01
              ) {
                hasBadTangent = true;
                break;
              }
            }
            if (hasBadTangent) {
              child.geometry.deleteAttribute('tangent');
            }
          }

          const isArray = Array.isArray(child.material);
          const srcMats = isArray ? child.material : [child.material];
          const firstName = srcMats[0]?.name || '';

          const isGlass = glassSet.has(firstName) || clearGlassSet.has(firstName) || smokedGlassSet.has(firstName);
          const isBody = bodySet.has(firstName);
          const isTinyDetail = /spoke|chain|bolt|nut|rivet|nipple/i.test(`${child.name || ''} ${firstName}`);
          const shouldCast = Boolean(config.isRickshaw) && !isGlass && !isTinyDetail && (
            !config.shadowOnlyExterior || isBody || /hood|frame|wheel|tire|wood|bed|seat/i.test(firstName)
          );

          child.castShadow = shouldCast && shadowInRange;
          child.receiveShadow = !isGlass;
          if (shouldCast) carShadowMeshes.push(child);

          const outMats = srcMats.map((mat) => {
            if (mat.userData?.keepMaterial) {
              if ((mat.metalness ?? 0) >= 0.45) glossyMaterials.push(mat);
              return mat;
            }
            const mName = mat.name || '';
            if (baseCfgId === 'bd_police_escort_suv' || baseCfgId === 'toyota_fortuner') {
              if (child.name === 'Object037_chrome_0') {
                const stepMat = new THREE.MeshPhysicalMaterial({
                  name: 'FortunerRunningBoard',
                  color: new THREE.Color('#272d37'),
                  metalness: 0.42,
                  roughness: 0.42,
                  clearcoat: 0.25,
                  envMapIntensity: 0.72,
                });
                stepMat.userData.envMapScale = 0.36;
                glossyMaterials.push(stepMat);
                return stepMat;
              }
              if (mName === 'decal_int' && /EX_CARPAINT/i.test(child.name || '')) {
                const badgeMat = mat.clone();
                badgeMat.color = new THREE.Color('#d8e2ee');
                badgeMat.emissive = new THREE.Color('#000000');
                badgeMat.emissiveIntensity = 0;
                badgeMat.metalness = 0.85;
                badgeMat.roughness = 0.16;
                badgeMat.userData.envMapScale = 0.65;
                glossyMaterials.push(badgeMat);
                return badgeMat;
              }
              if (mName === 'r_glass') {
                const rubyMat = new THREE.MeshPhysicalMaterial({
                  name: 'FortunerRubyTailGlass',
                  color: new THREE.Color('#9e0f1c'),
                  side: THREE.DoubleSide,
                  transparent: true,
                  opacity: 0.72,
                  depthWrite: false,
                  metalness: 0.08,
                  roughness: 0.08,
                  clearcoat: 1.0,
                  clearcoatRoughness: 0.04,
                  envMapIntensity: 1.1,
                });
                rubyMat.userData.envMapScale = 0.55;
                glossyMaterials.push(rubyMat);
                return rubyMat;
              }
            }
            if (config.nativeBikeLights && child.name === 'Object_865' && tailSet.has(mName)) {
              const prCanvas = document.createElement('canvas');
              prCanvas.width = 64;
              prCanvas.height = 64;
              const prCtx = prCanvas.getContext('2d');
              prCtx.fillStyle = '#9f0d19';
              prCtx.fillRect(0, 0, 64, 64);
              for (let py = 0; py < 64; py += 8) {
                for (let px = 0; px < 64; px += 8) {
                  prCtx.fillStyle = ((px + py) / 8) % 2 === 0 ? '#ef233c' : '#b80f1e';
                  prCtx.beginPath();
                  prCtx.moveTo(px + 4, py);
                  prCtx.lineTo(px + 8, py + 4);
                  prCtx.lineTo(px + 4, py + 8);
                  prCtx.lineTo(px, py + 4);
                  prCtx.closePath();
                  prCtx.fill();
                  prCtx.fillStyle = 'rgba(255, 190, 195, 0.38)';
                  prCtx.fillRect(px + 3, py + 2, 2, 2);
                }
              }
              const prTex = new THREE.CanvasTexture(prCanvas);
              prTex.colorSpace = THREE.SRGBColorSpace;
              prTex.wrapS = prTex.wrapT = THREE.RepeatWrapping;
              prTex.repeat.set(3, 2);
              const reflMat = new THREE.MeshPhysicalMaterial({
                name: 'RearPassiveReflector',
                color: new THREE.Color('#e01626'),
                map: prTex,
                emissive: new THREE.Color('#6e060e'),
                emissiveIntensity: 0.24,
                roughness: 0.08,
                metalness: 0.28,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                envMapIntensity: 1.65,
              });
              glossyMaterials.push(reflMat);
              return reflMat;
            }
            if (clonedMatCache.has(mat)) return clonedMatCache.get(mat);
            let out;

            if (bodySet.has(mName)) {
              out = createBodyMaterial(mat, paintColorHex);
              if (baseCfgId === 'toyota_townace') {
                out.metalness = 0.36;
                out.roughness = 0.24;
                out.clearcoat = 1.0;
                out.clearcoatRoughness = 0.05;
                out.envMapIntensity = 1.25;
                out.userData.envMapScale = 0.84;
              } else if (config.isGameReadyBus) {
                if (out.map) out.map.anisotropy = 16;
                out.metalness = 0.08;
                out.roughness = 0.25;
                out.clearcoat = 0.96;
                out.clearcoatRoughness = 0.05;
                out.envMapIntensity = 1.20;
                out.userData.envMapScale = 0.80;
              } else if (config.isGameReadyPrius) {
                // True 2-layer automotive pearl paint (low metalness so it looks painted, NOT bare steel!)
                out.metalness = 0.18;
                out.roughness = 0.24;
                out.clearcoat = 1.0;
                out.clearcoatRoughness = 0.045;
                out.envMapIntensity = 1.25;
                out.userData.envMapScale = 0.82;
              } else if (baseCfgId === 'pulsar_150') {
                // Showroom wet-gloss 2K automotive lacquer + micro-metallic flake depth (0 GPU overhead, locked 60 FPS)
                out.metalness = 0.24;
                out.roughness = 0.11;
                out.clearcoat = 1.0;
                out.clearcoatRoughness = 0.022;
                out.envMapIntensity = 1.50;
                out.userData.envMapScale = 1.00;
                out.userData.clearcoatCap = 1.0;
                if (!out.normalMap) {
                  out.normalMap = getAutoFlakeNormalMap();
                  out.normalScale.set(0.020, 0.020);
                }
              } else if (baseCfgId === 'ktm_dirt_bike') {
                // Authentic molded Enduro semi-gloss polypropylene plastics
                out.metalness = 0.08;
                out.roughness = 0.22;
                out.clearcoat = 0.62;
                out.clearcoatRoughness = 0.10;
                out.envMapIntensity = 1.20;
                out.userData.envMapScale = 0.78;
                out.userData.clearcoatCap = 0.65;
              } else if (config.isBike) {
                // Extreme showroom 2K clearcoat gloss across all sport/cruiser/commuter motorcycles at zero FPS cost
                out.metalness = Math.max(out.metalness ?? 0.20, 0.22);
                out.roughness = 0.12;
                out.clearcoat = 1.0;
                out.clearcoatRoughness = 0.025;
                out.envMapIntensity = 1.48;
                out.userData.envMapScale = 0.96;
                out.userData.clearcoatCap = 1.0;
              } else if (baseCfgId === 'toyota_alphard') {
                // Clean multi-stage pearl paint without GLB C_089 AO/metallicRoughness dark band artifacts
                out.roughnessMap = null;
                out.metalnessMap = null;
                out.aoMap = null;
                out.userData.origRoughMap = null;
                out.userData.origMetalMap = null;
                out.metalness = 0.18;
                out.roughness = 0.23;
                out.clearcoat = 1.0;
                out.clearcoatRoughness = 0.042;
                out.envMapIntensity = 1.25;
                out.userData.envMapScale = 0.82;
                out.userData.clearcoatCap = 1.0;
              } else if (config.isPoliceUpgrade) {
                // High-gloss multi-stage automotive OEM clearcoat + metallic micro-flake depth matching top civilian fleet cars!
                out.roughnessMap = null;
                out.metalnessMap = null;
                out.userData.origRoughMap = null;
                out.userData.origMetalMap = null;
                const isSedanGrey = baseCfgId === 'bd_police_camry_vip';
                const isWhitePatrol = baseCfgId === 'bd_police_white_suv';
                out.metalness = isSedanGrey ? 0.40 : (isWhitePatrol ? 0.14 : 0.22);
                out.roughness = 0.22;
                out.clearcoat = 1.0;
                out.clearcoatRoughness = 0.040;
                out.envMapIntensity = 1.25;
                out.userData.envMapScale = isSedanGrey ? 0.88 : 0.84;
                out.userData.clearcoatCap = 1.0;
                if (!out.normalMap) {
                  out.normalMap = getAutoFlakeNormalMap();
                  out.normalScale.set(0.030, 0.030);
                }
              }
              paintMaterials.push(out);
              glossyMaterials.push(out);
            } else if (baseCfgId === 'pulsar_150' && (
              mName === 'Plastic' || mName === 'Plastic.001' || mName === 'BodyBlack' || mName === 'BodyBlack.001'
              || mName === 'SEAT' || mName === 'Iron' || mName === 'Exhaust'
              || mName === 'Suspension_ring.001' || mName === 'Suspension_ring.002'
              || mName === 'Suspension_Spring' || mName === 'RearSuspension'
              || mName === 'SuspensionMetal' || mName === 'SuspensionReflector'
              || mName === 'Disk' || mName === 'Disk.001' || mName === 'Disk_Blue'
              || mName === 'Chain01' || mName === 'Chain02'
              || mName === 'SwitchRed' || mName === 'ReddishScrew'
            )) {
              if (mName === 'Plastic.001') {
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#8690a0'),
                  metalness: 0.34,
                  roughness: 0.36,
                  clearcoat: 0.28,
                  envMapIntensity: 0.78,
                });
                out.userData.envMapScale = 0.42;
                out.userData.clearcoatCap = 0.28;
                glossyMaterials.push(out);
              } else if (mName === 'BodyBlack' || mName === 'BodyBlack.001') {
                // Deep jet-black piano-gloss obsidian trim (DoubleSide matches GLB so indicator housings NEVER cull transparent!)
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#0b0d12'),
                  metalness: 0.16,
                  roughness: 0.18,
                  clearcoat: 0.92,
                  clearcoatRoughness: 0.04,
                  envMapIntensity: 1.15,
                  side: THREE.DoubleSide,
                });
                out.userData.envMapScale = 0.72;
                out.userData.clearcoatCap = 0.92;
                glossyMaterials.push(out);
              } else if (mName === 'Iron') {
                // Gloss-satin metallic gunmetal grab rails, chassis brackets & engine hardware
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#151922'),
                  metalness: 0.68,
                  roughness: 0.22,
                  clearcoat: 0.70,
                  clearcoatRoughness: 0.08,
                  envMapIntensity: 1.22,
                });
                out.userData.envMapScale = 0.76;
                out.userData.clearcoatCap = 0.70;
                glossyMaterials.push(out);
              } else if (mName === 'Exhaust') {
                // Heat-resistant ceramic satin-black exhaust canister
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#12151b'),
                  metalness: 0.46,
                  roughness: 0.30,
                  clearcoat: 0.35,
                  clearcoatRoughness: 0.16,
                  envMapIntensity: 0.95,
                });
                out.userData.envMapScale = 0.56;
                out.userData.clearcoatCap = 0.35;
                glossyMaterials.push(out);
              } else if (mName === 'Suspension_ring.001' || mName === 'Suspension_ring.002') {
                // Endurance Nitrox championship anodized gold shock canisters & collars
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#e0ad38'),
                  metalness: 0.94,
                  roughness: 0.14,
                  clearcoat: 0.75,
                  clearcoatRoughness: 0.06,
                  envMapIntensity: 1.55,
                });
                out.userData.envMapScale = 1.08;
                out.userData.clearcoatCap = 0.75;
                glossyMaterials.push(out);
              } else if (mName === 'Suspension_Spring' || mName === 'RearSuspension') {
                // Glossy piano-black powder-coated progressive coil springs
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#12151c'),
                  metalness: 0.60,
                  roughness: 0.16,
                  clearcoat: 0.95,
                  clearcoatRoughness: 0.05,
                  envMapIntensity: 1.32,
                });
                out.userData.envMapScale = 0.84;
                out.userData.clearcoatCap = 0.95;
                glossyMaterials.push(out);
              } else if (mName === 'SuspensionMetal' || mName === 'SuspensionReflector') {
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#d0dae6'),
                  metalness: 0.92,
                  roughness: 0.16,
                  clearcoat: 0.45,
                  envMapIntensity: 1.35,
                });
                out.userData.envMapScale = 0.92;
                out.userData.clearcoatCap = 0.45;
                glossyMaterials.push(out);
              } else if (mName === 'Disk' || mName === 'Disk.001') {
                // Machined stainless-steel vented brake rotors
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#d6dfe9'),
                  metalness: 0.94,
                  roughness: 0.22,
                  clearcoat: 0.35,
                  envMapIntensity: 1.45,
                });
                out.userData.envMapScale = 0.96;
                out.userData.clearcoatCap = 0.35;
                glossyMaterials.push(out);
              } else if (mName === 'Disk_Blue') {
                // Anodized titanium-blue rotor carrier & brake hardware
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#1e3a5f'),
                  metalness: 0.78,
                  roughness: 0.24,
                  clearcoat: 0.65,
                  envMapIntensity: 1.25,
                });
                out.userData.envMapScale = 0.78;
                out.userData.clearcoatCap = 0.65;
                glossyMaterials.push(out);
              } else if (mName === 'Chain01' || mName === 'Chain02') {
                out = new THREE.MeshStandardMaterial({
                  name: mName,
                  color: new THREE.Color('#363c46'),
                  metalness: 0.88,
                  roughness: 0.28,
                  envMapIntensity: 1.15,
                });
                glossyMaterials.push(out);
              } else if (mName === 'SwitchRed' || mName === 'ReddishScrew') {
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#dc2626'),
                  metalness: 0.65,
                  roughness: 0.22,
                  clearcoat: 0.75,
                  envMapIntensity: 1.15,
                });
                glossyMaterials.push(out);
              } else if (mName === 'SEAT') {
                // Realistic sculpted charcoal-black Pulsar 150 leather seat (DoubleSide matches GLB so zero back-face holes!)
                out = new THREE.MeshStandardMaterial({
                  name: mName,
                  color: new THREE.Color('#22262e'),
                  normalMap: mat.normalMap || null,
                  normalScale: new THREE.Vector2(0.65, 0.65),
                  roughness: 0.62,
                  metalness: 0.05,
                  envMapIntensity: 0.80,
                  side: THREE.DoubleSide,
                });
              } else {
                // Deep satin-black OEM ABS rear mudguard & under-tail trim (DoubleSide prevents thin-shell see-through!)
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#0f1218'),
                  roughness: 0.42,
                  metalness: 0.08,
                  clearcoat: 0.28,
                  clearcoatRoughness: 0.20,
                  envMapIntensity: 0.92,
                  side: THREE.DoubleSide,
                });
                out.userData.envMapScale = 0.48;
                out.userData.clearcoatCap = 0.28;
                glossyMaterials.push(out);
              }
            } else if (config.isGameReadyBus && (mName === 'Bus_Trim_Black' || mName === 'Bus_Plate' || mName === 'Bus_Cabin_LED')) {
              if (mName === 'Bus_Trim_Black') {
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#0d1016'),
                  metalness: 0.18,
                  roughness: 0.22,
                  clearcoat: 0.85,
                  clearcoatRoughness: 0.08,
                  envMapIntensity: 1.35,
                });
                glossyMaterials.push(out);
              } else if (mName === 'Bus_Cabin_LED') {
                out = new THREE.MeshStandardMaterial({
                  name: mName,
                  color: new THREE.Color('#f0f6ff'),
                  emissive: new THREE.Color('#d8eaff'),
                  emissiveIntensity: 1.45,
                  roughness: 0.2,
                });
              } else {
                // Dark satin recessed pocket behind the workshop-customizable 3D BRTA Plate Assembly
                out = new THREE.MeshStandardMaterial({
                  name: mName,
                  color: new THREE.Color('#141820'),
                  roughness: 0.56,
                  metalness: 0.24,
                  envMapIntensity: 0.65,
                });
              }
            } else if (mName === 'Kit_GlossBlack') {
              out = new THREE.MeshPhysicalMaterial({
                name: mName,
                color: new THREE.Color('#0c0e13'),
                side: THREE.DoubleSide,
                metalness: 0.18,
                roughness: 0.14,
                clearcoat: 1.0,
                clearcoatRoughness: 0.04,
                envMapIntensity: 1.45,
              });
              glossyMaterials.push(out);
            } else if (clearGlassSet.has(mName)) {
              out = new THREE.MeshPhysicalMaterial({
                name: mName,
                color: new THREE.Color('#f4f8ff'),
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.14,
                depthWrite: false,
                metalness: 0.08,
                roughness: 0.03,
                clearcoat: 1.0,
                clearcoatRoughness: 0.02,
                reflectivity: 1.0,
                envMapIntensity: 1.45,
              });
              if (!config.isBike && !/headlight|fog|taillight|rearlight|lamp|emblem|bulb|mirror/i.test(mName)) {
                out.userData = {
                  origGlassColor: out.color.clone(),
                  origGlassOpacity: out.opacity,
                  origGlassMetalness: out.metalness,
                  origGlassRoughness: out.roughness,
                  origGlassEnv: out.envMapIntensity,
                };
                windowTintMats.push(out);
              }
              glossyMaterials.push(out);
            } else if (smokedGlassSet.has(mName)) {
              out = new THREE.MeshPhysicalMaterial({
                name: mName,
                color: new THREE.Color('#070b12'),
                side: THREE.DoubleSide,
                transparent: true,
                opacity: 0.80,
                depthWrite: false,
                metalness: 0.24,
                roughness: 0.04,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                reflectivity: 1.0,
                envMapIntensity: 1.85,
              });
              glossyMaterials.push(out);
            } else if (amberBulbSet.has(mName)) {
              out = new THREE.MeshPhysicalMaterial({
                name: mName,
                color: new THREE.Color('#ff8c00'),
                emissive: new THREE.Color('#ff6a00'),
                emissiveIntensity: 0.35,
                roughness: 0.14,
                metalness: 0.45,
                clearcoat: 0.8,
                envMapIntensity: 1.5,
              });
              glossyMaterials.push(out);
            } else if (glassSet.has(mName)) {
              if (config.isGameReadyCorolla) {
                const isHeadlightLens = mName === 'glass';
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color(isHeadlightLens ? '#f4f8ff' : '#d8e4ee'),
                  side: THREE.DoubleSide,
                  transparent: true,
                  opacity: isHeadlightLens ? 0.11 : 0.16,
                  depthWrite: false,
                  metalness: 0.08,
                  roughness: 0.04,
                  clearcoat: 1.0,
                  clearcoatRoughness: 0.03,
                  reflectivity: 0.9,
                  envMapIntensity: 1.35,
                });
              } else {
                const isPoliceGlass = Boolean(config.isPoliceUpgrade);
                const isPrivacyGlass = /privacy|dark_glass|smoke/i.test(mName);
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color(isPoliceGlass ? '#b8d0e8' : (config.isCNG ? '#142433' : (isPrivacyGlass ? '#4e6782' : '#96b4cf'))),
                  side: THREE.DoubleSide,
                  transparent: true,
                  opacity: isPoliceGlass ? 0.20 : (config.isGameReadyBus ? 0.19 : (config.isCNG ? 0.30 : (isPrivacyGlass ? 0.27 : 0.21))),
                  depthWrite: false,
                  metalness: isPoliceGlass ? 0.14 : (isPrivacyGlass ? 0.22 : 0.14),
                  roughness: config.isCNG || isPoliceGlass ? 0.04 : 0.05,
                  clearcoat: 1.0,
                  clearcoatRoughness: 0.04,
                  reflectivity: 1.0,
                  envMapIntensity: isPrivacyGlass ? 1.65 : 1.45,
                });
              }
              if (!config.isBike && !/headlight|fog|taillight|rearlight|lamp|bulb|mirror/i.test(mName)) {
                out.userData = {
                  origGlassColor: out.color.clone(),
                  origGlassOpacity: out.opacity,
                  origGlassMetalness: out.metalness,
                  origGlassRoughness: out.roughness,
                  origGlassEnv: out.envMapIntensity,
                };
                windowTintMats.push(out);
              }
              glossyMaterials.push(out);
            } else if (chromeSet.has(mName)) {
              out = new THREE.MeshPhysicalMaterial({
                name: mName,
                color: new THREE.Color('#f1f6fc'),
                metalness: 0.98,
                roughness: 0.05,
                clearcoat: 0.85,
                clearcoatRoughness: 0.03,
                envMapIntensity: 1.65,
              });
              out.userData.envMapScale = 1.24;
              out.userData.clearcoatCap = 0.85;
              glossyMaterials.push(out);
            } else if (rimSet.has(mName)) {
              const isFortunerRim = baseCfgId === 'bd_police_escort_suv' || baseCfgId === 'toyota_fortuner';
              out = createWheelMaterial(mat, mat.map ? '#ffffff' : (isFortunerRim ? '#cbd5e1' : '#dce7f3'));
              if (isFortunerRim || config.isPoliceUpgrade) {
                out.metalness = 0.84;
                out.roughness = 0.20;
                out.userData.envMapScale = 0.92;
              }
              out.userData = {
                ...(out.userData || {}),
                origRimColor: out.color.clone(),
                isBikeRim: baseCfgId === 'suzuki_gsxr_600',
                origRimMap: out.map || null,
              };
              rimMaterials.push(out);
              glossyMaterials.push(out);
            } else if (tireSet.has(mName)) {
              out = new THREE.MeshStandardMaterial({
                name: mName,
                color: new THREE.Color(baseCfgId === 'bd_police_escort_suv' ? '#171a1f' : '#1a1d22'),
                map: mat.map || null,
                normalMap: mat.normalMap || null,
                roughness: 0.84,
                metalness: 0.04,
                envMapIntensity: 0.45,
              });
            } else if (!config.isBike && (plateSet.has(mName) || /licenseplate|plate_rs|m_plate/i.test(mName))) {
              // Dark matte OEM pocket backing behind the proud 3D BRTA Plate (starts pure blank white)
              out = new THREE.MeshStandardMaterial({
                name: mName,
                color: new THREE.Color('#141820'),
                roughness: 0.56,
                metalness: 0.24,
                envMapIntensity: 0.65,
              });
            } else if (config.isGameReadyBus && /^(Light_Headlight|Light_Fog|Light_Taillight|Light_Brake|Light_Reverse|Light_Indicator|Light_Marker)$/.test(mName)) {
              out = mat.clone();
              if (mName === 'Light_Headlight') {
                out.emissive = new THREE.Color('#fff5e0');
                out.emissiveIntensity = 0.0;
                busLightMats.hl.push(out);
              } else if (mName === 'Light_Fog') {
                out.emissive = new THREE.Color('#ffeaad');
                out.emissiveIntensity = 0.0;
                busLightMats.fog.push(out);
              } else if (mName === 'Light_Taillight') {
                out.emissive = new THREE.Color('#ff141c');
                out.emissiveIntensity = 0.12;
                busLightMats.tail.push(out);
              } else if (mName === 'Light_Brake') {
                out.emissive = new THREE.Color('#ff1a1a');
                out.emissiveIntensity = 0.12;
                busLightMats.brake.push(out);
              } else if (mName === 'Light_Reverse') {
                out.emissive = new THREE.Color('#f8fbff');
                out.emissiveIntensity = 0.0;
                busLightMats.rev.push(out);
              } else if (mName === 'Light_Indicator') {
                out.emissive = new THREE.Color('#ff8c08');
                out.emissiveIntensity = 0.15;
                busLightMats.ind.push(out);
              } else if (mName === 'Light_Marker') {
                out.emissive = new THREE.Color('#ff8c0a');
                out.emissiveIntensity = 0.25;
                busLightMats.marker.push(out);
              }
            } else if (dashGlowSet.has(mName)) {
              out = mat.clone();
              if (out.map && !out.emissiveMap) out.emissiveMap = out.map;
              out.color = new THREE.Color('#ffffff');
              out.emissive = new THREE.Color(config.isBike ? '#7dd3fc' : (config.isGameReadyCorolla ? '#ffffff' : '#38bdf8'));
              out.emissiveIntensity = config.isBike ? 0.48 : (config.isGameReadyCorolla ? 2.45 : 1.15);
              out.roughness = 0.24;
            } else if (tailSet.has(mName)) {
              if (baseCfgId === 'pulsar_150') {
                // Authentic Bajaj Pulsar 150 clear crystal twin-blade optical tail lamp (clean silver-crystal when OFF, vivid ruby-red LED when ON/Braking!)
                out = new THREE.MeshPhysicalMaterial({
                  name: mName,
                  color: new THREE.Color('#eef4fa'),
                  map: mat.map || null,
                  emissive: new THREE.Color('#ff1022'),
                  emissiveIntensity: 0.0,
                  roughness: 0.08,
                  metalness: 0.42,
                  clearcoat: 1.0,
                  clearcoatRoughness: 0.03,
                  envMapIntensity: 1.45,
                  side: THREE.DoubleSide,
                });
                out.userData.envMapScale = 1.05;
                out.userData.clearcoatCap = 1.0;
                glossyMaterials.push(out);
              } else {
                out = mat.clone();
                if ('transmission' in out && out.transmission > 0) out.transmission = 0;
                if (config.nativeBikeLights) {
                  out.color = new THREE.Color('#ffffff');
                  out.emissive = new THREE.Color('#ff1424');
                  if (out.map) out.emissiveMap = out.map;
                  out.emissiveIntensity = 0.0;
                  out.roughness = 0.18;
                  out.metalness = 0.25;
                } else {
                  out.color = new THREE.Color('#d61424');
                  out.emissive = new THREE.Color('#ff1228');
                  if (config.useMapForEmissive && out.map && baseCfgId !== 'audi_quattro_s1' && baseCfgId !== 'audi_r15_tdi') {
                    out.emissiveMap = out.map;
                  }
                  out.emissiveIntensity = config.isGameReadyCorolla ? 1.5 : 2.1;
                }
              }
              tailMats.push(out);
            } else if (hlSet.has(mName)) {
              out = mat.clone();
              if ('transmission' in out && out.transmission > 0) out.transmission = 0;
              if (config.nativeBikeLights) {
                out.color = new THREE.Color('#ffffff');
                out.emissive = new THREE.Color('#fff4db');
                if (out.map) out.emissiveMap = out.map;
                out.emissiveIntensity = 0.0;
                out.metalness = 0.45;
                out.roughness = 0.14;
                out.envMapIntensity = 1.9;
                glossyMaterials.push(out);
              } else {
                out.emissive = new THREE.Color('#fff5e0');
                if (config.useMapForEmissive && out.map) out.emissiveMap = out.map;
                out.emissiveIntensity = config.isGameReadyCorolla ? 1.55 : (baseCfgId === 'toyota_townace' ? 0.65 : 2.0);
                if (baseCfgId === 'toyota_townace') {
                  out.roughness = 0.10;
                  out.metalness = 0.20;
                }
              }
              drlMats.push(out);
            } else if (reverseSet.has(mName)) {
              out = mat.clone();
              if ('transmission' in out && out.transmission > 0) out.transmission = 0;
              out.emissive = new THREE.Color('#ffffff');
              if (config.useMapForEmissive && out.map) out.emissiveMap = out.map;
              out.emissiveIntensity = 0.0;
              reverseMats.push(out);
            } else {
              out = mat.clone();
              if ('transmission' in out && out.transmission > 0) out.transmission = 0;
              if (config.isEasybike && mName === 'mat_speedo') {
                out.emissive = new THREE.Color('#dbeafe');
                if (out.map) out.emissiveMap = out.map;
                out.emissiveIntensity = 0.72;
              }
              if (config.isEasybike && mName === 'mat_mirror_glass') {
                out.metalness = 0.96;
                out.roughness = 0.04;
                out.envMapIntensity = 2.0;
                glossyMaterials.push(out);
              }
              if (config.isEasybike && (mName === 'mat_rear_canopy_art' || mName === 'mat_rear_transom_art')) {
                out.roughness = 0.52;
                if (out.map) out.map.anisotropy = 8;
              }
              if (baseCfgId === 'honda_shadow_rs_2010') {
                if (/^(chromedetails|mirrors)$/i.test(mName)) {
                  out.emissive?.set?.('#000000');
                  out.emissiveMap = null;
                  out.emissiveIntensity = 0;
                  out.metalness = 0.94;
                  out.roughness = 0.09;
                  out.userData.envMapScale = 1.12;
                  glossyMaterials.push(out);
                } else if (/^chrome$/i.test(mName)) {
                  out.metalness = 0.94;
                  out.roughness = 0.10;
                  out.userData.envMapScale = 1.10;
                  glossyMaterials.push(out);
                } else if (/^aluminiumdetails$/i.test(mName)) {
                  out.emissive?.set?.('#000000');
                  out.emissiveMap = null;
                  out.emissiveIntensity = 0;
                  out.metalness = 0.84;
                  out.roughness = 0.22;
                  out.userData.envMapScale = 0.92;
                  glossyMaterials.push(out);
                }
              }
              if (baseCfgId === 'suzuki_gsxr_600') {
                if (/^(mat_muffler846_001|exmanifold546_546_001)$/i.test(mName)) {
                  out.metalness = 0.84;
                  out.roughness = 0.24;
                  out.userData.envMapScale = 0.92;
                  glossyMaterials.push(out);
                } else if (/^mat_mechanics516_001$/i.test(mName)) {
                  out.metalness = Math.max(out.metalness ?? 0.5, 0.72);
                  out.roughness = Math.min(out.roughness ?? 0.4, 0.28);
                  out.userData.envMapScale = 0.85;
                  glossyMaterials.push(out);
                }
              }
              if (baseCfgId === 'ktm_dirt_bike' && /^(Titanium|Satin_Titanium|Dark_Metal)$/i.test(mName)) {
                out.metalness = /Titanium/i.test(mName) ? 0.82 : 0.68;
                out.roughness = /Titanium/i.test(mName) ? 0.24 : 0.32;
                out.userData.envMapScale = 0.88;
                glossyMaterials.push(out);
              }
              if (baseCfgId === 'honda_concept_adventure') {
                if (/^material_bike_008$/i.test(mName)) {
                  out.emissive = new THREE.Color('#ffffff');
                  out.emissiveIntensity = 0.85;
                } else if (/^(MATERIAL_BIKE_004|MATERIAL_BIKE_OO7)$/i.test(mName)) {
                  out.emissiveIntensity = 0.0;
                } else if (/^MATERIAL_BIKE_002$/i.test(mName)) {
                  out.emissiveIntensity = 0.35;
                } else if (/^material_bike_005$/i.test(mName)) {
                  out.metalness = 0.82;
                  out.roughness = 0.24;
                  out.envMapIntensity = 1.65;
                  glossyMaterials.push(out);
                }
              }
              if ((baseCfgId === 'bd_police_white_suv' || baseCfgId === 'honda_crv_2026') && /^INT_BASE/i.test(mName)) {
                out.color = new THREE.Color('#27303d');
                out.roughness = 0.56;
                out.metalness = 0.08;
                out.envMapIntensity = 0.85;
              }
              if ((baseCfgId === 'bd_police_white_suv' || baseCfgId === 'honda_crv_2026') && /^NH_731P_H_224/i.test(mName)) {
                out.color = new THREE.Color('#141820');
                out.roughness = 0.24;
                out.metalness = 0.28;
                out.envMapIntensity = 1.25;
              }
              if ((baseCfgId === 'bd_police_white_suv' || baseCfgId === 'honda_crv_2026' || baseCfgId === 'honda_vezel_rs') && /BLACK_PAINTED_PARTS/i.test(mName)) {
                out.color = new THREE.Color('#13171f');
                out.roughness = 0.20;
                out.metalness = 0.24;
                out.envMapIntensity = 1.35;
              }
              if (baseCfgId === 'honda_vezel_rs' && /^(M_INT|M_BLACK_PLASTIC_INT|M_BLACK_RUBBER_INT)/i.test(mName)) {
                out.color = new THREE.Color(mName.startsWith('M_INT') ? '#232934' : '#171c24');
                out.roughness = 0.56;
                out.metalness = 0.08;
                out.envMapIntensity = 0.85;
              }
              if (baseCfgId === 'bmw_m4_csl' && /^(Material_2125684715|Car_plastic_dark)$/i.test(mName)) {
                out.color = new THREE.Color(mName === 'Car_plastic_dark' ? '#171b22' : '#202630');
                out.roughness = 0.54;
                out.metalness = 0.10;
                out.envMapIntensity = 0.88;
              }
              if (baseCfgId === 'toyota_prius' && /^Interiorpisos002Paint1Mtl$/i.test(mName)) {
                out.color = new THREE.Color('#222731');
                out.roughness = 0.56;
                out.metalness = 0.08;
              }
              if ((baseCfgId === 'toyota_land_cruiser' || baseCfgId === 'bd_police_prado_vip') && /^Wood$/i.test(mName)) {
                out.roughness = 0.18;
                out.metalness = 0.12;
                out.envMapIntensity = 1.35;
              }
              if ((baseCfgId === 'toyota_land_cruiser' || baseCfgId === 'bd_police_prado_vip') && /^Black_Leather$/i.test(mName)) {
                out.color = new THREE.Color('#222730');
                out.roughness = 0.54;
                out.metalness = 0.06;
              }
              if (config.isGameReadyCorolla && /^int_(dash_dark|vent_dark|trim_light|leather_seat|leather_bolster)$/i.test(mName)) {
                out.color = new THREE.Color(
                  mName === 'int_dash_dark' ? '#1e242e'
                    : mName === 'int_trim_light' ? '#7a593a'
                      : mName === 'int_leather_seat' ? '#302a24'
                        : '#1b2028',
                );
                out.roughness = mName === 'int_trim_light' ? 0.22 : 0.52;
                out.metalness = mName === 'int_trim_light' ? 0.16 : 0.08;
                out.envMapIntensity = 1.15;
              }
              if (baseCfgId === 'bd_police_escort_suv' || baseCfgId === 'toyota_fortuner') {
                if (mName === 'Material_164') {
                  out.color = new THREE.Color('#dce6f2');
                  out.emissive = new THREE.Color('#dbeafe');
                  out.emissiveIntensity = 0.32;
                  out.metalness = 0.88;
                  out.roughness = 0.14;
                  out.userData.envMapScale = 0.68;
                  drlMats.push(out);
                  glossyMaterials.push(out);
                } else if (mName === 'grey') {
                  out.color = new THREE.Color('#232a35');
                  out.metalness = 0.56;
                  out.roughness = 0.30;
                  out.userData.envMapScale = 0.52;
                  glossyMaterials.push(out);
                } else if (mName === 'Material_20') {
                  out.color = new THREE.Color('#95a0af');
                  out.metalness = 0.74;
                  out.roughness = 0.24;
                  out.userData.envMapScale = 0.54;
                  glossyMaterials.push(out);
                } else if (/^(black_matt|black|Material_4)$/i.test(mName)) {
                  out.color = new THREE.Color('#13161c');
                  out.metalness = 0.08;
                  out.roughness = 0.54;
                }
              }
              const childTxt = `${child.name || ''} ${child.parent?.name || ''} ${mName}`;
              const isCaliperCand = (config.caliperMatRegex && config.caliperMatRegex.test(mName) && !/2125696013/i.test(mName))
                || /caliper|calliper/i.test(childTxt);
              if (isCaliperCand && !config.isBike && !/disc|disk|rotor/i.test(mName)) {
                out.userData = {
                  ...(out.userData || {}),
                  origCaliperColor: out.color ? out.color.clone() : new THREE.Color('#b91c1c'),
                  origCaliperMap: out.map || null,
                  origMetalness: out.metalness ?? 0.55,
                  origRoughness: out.roughness ?? 0.28,
                };
                if (!caliperMats.includes(out)) caliperMats.push(out);
              }
              if (!config.isRickshaw && !config.isGameReadyCorolla && !out.transparent && !out.alphaTest
                && /rim|tire|tyre|brake|rotor|caliper/i.test(mName)) {
                out.side = THREE.FrontSide;
              }
              if (config.isGameReadyCorolla && /int_leather|seat|bolster|door/i.test(mName)) {
                out.side = THREE.DoubleSide;
              }
              if ('envMapIntensity' in out) {
                const isChromeOrRim = /chrome|cr|rim|mirror|steel|titanium|alumin/i.test(mName);
                const isMatteTrim = /tire|tyre|rubber|seat|carpet|matte|matt|plastic/i.test(mName);
                out.envMapIntensity = isChromeOrRim ? 1.25 : (isMatteTrim ? 0.48 : 0.90);
                if (typeof out.userData.envMapScale !== 'number') {
                  out.userData.envMapScale = isChromeOrRim ? 1.02 : (isMatteTrim ? 0.42 : 0.78);
                }
                if (/chrome|cr|rim|mirror|wheel|alloy|steel|titanium|alumin/i.test(mName) || (out.metalness ?? 0) >= 0.45) {
                  if (!glossyMaterials.includes(out)) glossyMaterials.push(out);
                }
              }
            }
            if (out.side === THREE.DoubleSide && out.shadowSide == null && !out.transparent) {
              out.shadowSide = THREE.FrontSide;
            }
            if (out.map && out.map.anisotropy < 8) {
              out.map.anisotropy = 8;
            }
            if (out.normalMap && out.normalMap.anisotropy < 8) {
              out.normalMap.anisotropy = 8;
            }

            clonedMatCache.set(mat, out);
            return out;
          });

          child.material = isArray ? outMats : outMats[0];
          if (baseCfgId === 'toyota_alphard' && child.geometry?.attributes?.position) {
            if (outMats.some((m) => (m?.name || '') === 'C_089')) {
              try {
                child.geometry = toCreasedNormals(child.geometry, Math.PI * 0.25);
              } catch {
                child.geometry.computeVertexNormals();
              }
            }
          }
          if (!plateMeshes.includes(child) && outMats.some((m) => plateRenderMats.includes(m))) {
            plateMeshes.push(child);
          }
          if (baseCfgId === 'honda_concept_adventure' && !Array.isArray(child.material) && child.material) {
            const nodeNorm = getBikeNodeNormName(child);
            if (/plane001/.test(nodeNorm)) {
              const tireMat = child.material.clone();
              tireMat.name = 'AdvKnobbyTire';
              tireMat.roughness = 0.86;
              tireMat.metalness = 0.04;
              tireMat.userData = { ...(tireMat.userData || {}), isBikeTire: true };
              child.material = tireMat;
            } else if (/plane005/.test(nodeNorm)) {
              const rimMat = child.material.clone();
              rimMat.name = 'AdvRallyRim';
              rimMat.metalness = 0.82;
              rimMat.roughness = 0.22;
              rimMat.envMapIntensity = 1.65;
              rimMat.userData = {
                ...(rimMat.userData || {}),
                isBikeRim: true,
                origRimColor: rimMat.color ? rimMat.color.clone() : new THREE.Color('#ffffff'),
              };
              child.material = rimMat;
              glossyMaterials.push(rimMat);
            }
          }
        });

        applyRichInteriorMaterialUpgrade(model, config);

        if (config.isRickshaw) {
          model.traverse((child) => {
            if (!child.isMesh || !child.material) return;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            for (const mat of mats) {
              const mn = (mat.name || '').toLowerCase();
              if (mat.map) {
                mat.map.anisotropy = 8;
                mat.map.needsUpdate = true;
              }
              if (/chrome|spoke|aluminum|footwell|wheel_steel_rim|handlebar_steel/.test(mn)) {
                mat.metalness = Math.max(mat.metalness ?? 0.5, 0.88);
                mat.roughness = Math.min(mat.roughness ?? 0.5, 0.18);
                if ('envMapIntensity' in mat) mat.envMapIntensity = 1.9;
                glossyMaterials.push(mat);
              } else if (/hood_top|hood_side|hood_back|body_|van_wood_red|van_wood_green/.test(mn)) {
                mat.roughness = /van_wood/.test(mn) ? 0.52 : Math.min(mat.roughness ?? 0.6, 0.34);
                if ('envMapIntensity' in mat) mat.envMapIntensity = /van_wood/.test(mn) ? 0.95 : 1.35;
                paintMaterials.push(mat);
                glossyMaterials.push(mat);
              } else if (/paint_|frame_black|chassis_black|mudguard_steel/.test(mn)) {
                mat.roughness = Math.min(mat.roughness ?? 0.5, 0.28);
                mat.metalness = Math.max(mat.metalness ?? 0.2, 0.35);
                if ('envMapIntensity' in mat) mat.envMapIntensity = 1.45;
                glossyMaterials.push(mat);
              }
            }
          });

          const steering = model.getObjectByName('Steering_Assembly');
          const wheelFront = model.getObjectByName('Wheel_Front');
          const wheelRear = model.getObjectByName('Wheel_Rear');
          const wheelRearL = model.getObjectByName('Wheel_Rear_L');
          const wheelRearR = model.getObjectByName('Wheel_Rear_R');
          const rearSprocket = model.getObjectByName('Rear_Sprocket');
          const crank = model.getObjectByName('Crank_Assembly');
          const pedalL = model.getObjectByName('Pedal_L');
          const pedalR = model.getObjectByName('Pedal_R');
          const chainGroup = model.getObjectByName('Chain_Links');
          let chainLinks = null;
          let chainCurve = null;
          let chainLength = 1.0;
          if (chainGroup && chainGroup.children.length >= 8) {
            chainLinks = chainGroup.children.slice();
            const pts = chainLinks.map((ch) => ch.position.clone());
            chainCurve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.12);
            chainLength = Math.max(0.25, chainCurve.getLength());
          }
          if (config.isBicycle || config.isVan) {
            measuredWheelRadius = 0.355;
          }
          let gripAnchorL = null;
          let gripAnchorR = null;
          if (steering) {
            gripAnchorL = new THREE.Object3D();
            gripAnchorR = new THREE.Object3D();
            if (config.isBicycle) {
              gripAnchorL.position.set(0.286, 0.206, -0.150);
              gripAnchorR.position.set(-0.286, 0.206, -0.150);
            } else if (config.isVan) {
              gripAnchorL.position.set(0.293, 0.187, -0.155);
              gripAnchorR.position.set(-0.293, 0.187, -0.155);
            } else {
              gripAnchorL.position.set(0.294, 0.245, -0.137);
              gripAnchorR.position.set(-0.291, 0.245, -0.138);
            }
            steering.add(gripAnchorL);
            steering.add(gripAnchorR);
          }
          // Collect saddle meshes (Saddle_Assembly + any /saddle/i material mesh) so the saddle cleanly hides while the
          // rider's long panjabi covers it (zero back/cloth clipping!) and reappears automatically on [SHIFT] standing or dismount.
          const saddleMeshes = [];
          const saddleAsm = model.getObjectByName('Saddle_Assembly');
          if (saddleAsm) {
            saddleAsm.traverse((ch) => {
              if (ch.isMesh) saddleMeshes.push(ch);
            });
          }
          model.traverse((ch) => {
            if (!ch.isMesh || !ch.material || saddleMeshes.includes(ch)) return;
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            if (mats.some((mm) => /saddle/i.test(mm?.name || ''))) {
              saddleMeshes.push(ch);
            }
          });
          // Ergonomic upright seating anchor so back stays straight (16-20 deg) AND both hands lock 100% onto handlebar grips!
          const saddleAnchor = new THREE.Object3D();
          saddleAnchor.position.set(
            0,
            config.isBicycle ? 0.93 : (config.isVan ? 0.93 : 1.00),
            config.isBicycle ? -0.20 : (config.isVan ? 0.03 : -0.02),
          );
          orientedWrapper.add(saddleAnchor);
          const passengerAnchor = new THREE.Object3D();
          passengerAnchor.position.set(0, config.isBicycle ? 0.895 : 0.945, config.isBicycle ? -0.62 : -0.78);
          orientedWrapper.add(passengerAnchor);
          const passengerFootL = new THREE.Object3D();
          passengerFootL.position.set(config.isBicycle ? 0.22 : 0.15, config.isBicycle ? 0.42 : 0.62, config.isBicycle ? -0.50 : -0.34);
          orientedWrapper.add(passengerFootL);
          const passengerFootR = new THREE.Object3D();
          passengerFootR.position.set(config.isBicycle ? -0.22 : -0.15, config.isBicycle ? 0.42 : 0.62, config.isBicycle ? -0.50 : -0.34);
          orientedWrapper.add(passengerFootR);
          let vanSeats = null;
          if (config.isVan) {
            vanSeats = VAN_CORNER_SEAT_SPECS.map((spec) => {
              const seatObj = new THREE.Object3D();
              seatObj.position.set(...spec.seat);
              orientedWrapper.add(seatObj);
              const footLObj = new THREE.Object3D();
              footLObj.position.set(...spec.footL);
              orientedWrapper.add(footLObj);
              const footRObj = new THREE.Object3D();
              footRObj.position.set(...spec.footR);
              orientedWrapper.add(footRObj);
              const dismountObj = new THREE.Object3D();
              dismountObj.position.set(...spec.dismount);
              orientedWrapper.add(dismountObj);
              return {
                id: spec.id,
                label: spec.label,
                yawOffset: spec.yawOffset,
                seat: seatObj,
                footL: footLObj,
                footR: footRObj,
                dismount: dismountObj,
              };
            });
          }
          // Place ankle IK target at exact shoe-sole-to-ankle height (+0.118m) above pedal spindle so shoes rest cleanly ON TOP OF the pedals!
          const pedalFootL = new THREE.Object3D();
          pedalFootL.position.set(0.058, config.isBicycle ? 0.118 : (config.isVan ? 0.116 : 0.114), -0.026);
          if (pedalL) pedalL.add(pedalFootL);
          const pedalFootR = new THREE.Object3D();
          pedalFootR.position.set(-0.058, config.isBicycle ? 0.118 : (config.isVan ? 0.116 : 0.114), -0.026);
          if (pedalR) pedalR.add(pedalFootR);
          // Rig the EXISTING black rear kickstand meshes inside Frame_Static (Atlas Roadster Bicycle ONLY — zero extra geometry, NEVER on rickshaws/vans!)
          let kickstandPivot = null;
          let kickstandTipAnchor = null;
          if (config.isBicycle) {
            const frameStatic = model.getObjectByName('Frame_Static');
            if (frameStatic) {
              const ksMeshes = [];
              for (let i = 0; i < frameStatic.children.length; i++) {
                const ch = frameStatic.children[i];
                if (
                  ch.isMesh
                  && ch.position.x < -0.058
                  && ch.position.y > 0.18
                  && ch.position.y < 0.33
                  && ch.position.z < -0.70
                ) {
                  ksMeshes.push(ch);
                }
              }
              if (ksMeshes.length > 0) {
                // Mirror the existing GLB kickstand rod + rubber cap cleanly onto the OPPOSITE (+X, LEFT non-chain side!)
                // with positive normals (flip x position & y/z quaternion components — zero extra geometry, zero negative scale!)
                for (let i = 0; i < ksMeshes.length; i++) {
                  const m = ksMeshes[i];
                  m.position.x = -m.position.x;
                  m.quaternion.y = -m.quaternion.y;
                  m.quaternion.z = -m.quaternion.z;
                }
                model.updateMatrixWorld(true);
                kickstandPivot = new THREE.Group();
                kickstandPivot.name = 'BicycleKickstandPivot';
                kickstandPivot.position.set(0.062, 0.355, -0.575);
                kickstandPivot.rotation.order = 'ZYX';
                frameStatic.add(kickstandPivot);
                kickstandPivot.updateMatrixWorld(true);
                for (let i = 0; i < ksMeshes.length; i++) {
                  kickstandPivot.attach(ksMeshes[i]);
                }
                kickstandTipAnchor = new THREE.Object3D();
                kickstandTipAnchor.name = 'BicycleKickstandTip';
                kickstandTipAnchor.position.set(0.010, -0.105, -0.310);
                kickstandPivot.add(kickstandTipAnchor);
              }
            }
          }
          rickshawParts = {
            steering,
            steerRestQ: steering ? steering.quaternion.clone() : null,
            wheelFront,
            wheelRear,
            wheelRearL,
            wheelRearR,
            rearSprocket,
            crank,
            pedalL,
            pedalR,
            chainGroup,
            chainLinks,
            chainCurve,
            chainLength,
            gripAnchorL,
            gripAnchorR,
            saddleAnchor,
            saddleMeshes,
            passengerAnchor,
            passengerFootL,
            passengerFootR,
            vanSeats,
            pedalFootL,
            pedalFootR,
            kickstandPivot,
            kickstandTipAnchor,
          };
          // Batch rigid sub-assemblies (spokes, frame tubes, lugs, rims) while keeping steering, wheels, pedals, chain & kickstand 100% dynamic!
          const saddleSet = new Set(saddleMeshes);
          const frameStaticNode = model.getObjectByName('Frame_Static');
          if (frameStaticNode) {
            const frameSkip = new Set();
            [kickstandPivot, saddleAsm].forEach((n) => n?.traverse?.((o) => { if (o.isMesh) frameSkip.add(o); }));
            for (const sm of saddleSet) frameSkip.add(sm);
            batchStaticCarMeshes(frameStaticNode, frameSkip);
          }
          if (steering) {
            const steerSkip = new Set();
            [wheelFront, gripAnchorL, gripAnchorR].forEach((n) => n?.traverse?.((o) => { if (o.isMesh) steerSkip.add(o); }));
            for (const sm of saddleSet) steerSkip.add(sm);
            batchStaticCarMeshes(steering, steerSkip);
          }
          for (const wNode of [wheelFront, wheelRear, wheelRearL, wheelRearR]) {
            if (wNode) batchStaticCarMeshes(wNode, new Set());
          }
        } else if (config.isBike) {
          if (baseCfgId === 'honda_shadow_rs_2010') {
            orientedWrapper.updateMatrixWorld(true);
            const invPre = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
            let ksSrc = null;
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.material || Array.isArray(ch.material)) return;
              if ((ch.material.name || '') === 'black_plastic') ksSrc = ch;
            });
            if (ksSrc) {
              const hiddenKsMat = ksSrc.material.clone();
              const splitKs = splitMeshByTriangleZones(ksSrc, invPre, [{
                key: 'static_kickstand_hidden',
                renderOrder: 0,
                material: hiddenKsMat,
                test: (c) => c.x > 0.17 && c.y < 0.17 && c.z > -0.22 && c.z < 0.02,
              }]);
              if (splitKs[0]) splitKs[0].visible = false;
            }
          } else if (baseCfgId === 'honda_concept_adventure') {
            orientedWrapper.updateMatrixWorld(true);
            const invPre = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
            let p3Mesh = null;
            let p4Mesh = null;
            let p7Mesh = null;
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || Array.isArray(ch.material)) return;
              const nt = getBikeNodeNormName(ch);
              if (/plane003/.test(nt)) p3Mesh = ch;
              else if (/plane004/.test(nt)) p4Mesh = ch;
              else if (/plane007/.test(nt)) p7Mesh = ch;
            });
            const makeAdvPaintMat = (srcMat) => {
              const pm = createBodyMaterial(srcMat, paintColorHex);
              pm.metalness = 0.16;
              pm.roughness = 0.23;
              pm.clearcoat = 0.96;
              pm.clearcoatRoughness = 0.045;
              pm.userData.envMapScale = 0.82;
              pm.userData.clearcoatCap = 0.96;
              paintMaterials.push(pm);
              glossyMaterials.push(pm);
              return pm;
            };
            if (p3Mesh && p3Mesh.material) {
              const hlLedMat = p3Mesh.material.clone();
              hlLedMat.emissive = new THREE.Color('#fff5e0');
              hlLedMat.emissiveIntensity = 0.0;
              drlMats.push(hlLedMat);
              const beakPaintMat = makeAdvPaintMat(p3Mesh.material);
              splitMeshByTriangleZones(p3Mesh, invPre, [
                {
                  key: 'headlight_led',
                  renderOrder: 0,
                  material: hlLedMat,
                  test: (c) => c.z > 0.62 && c.y > 0.94,
                },
                {
                  key: 'beak_paint',
                  renderOrder: 0,
                  material: beakPaintMat,
                  test: (c) => c.z > 0.56 && c.y > 0.72 && c.y < 0.90,
                },
              ]);
            }
            if (p4Mesh && p4Mesh.material) {
              const tailLedMat = p4Mesh.material.clone();
              tailLedMat.emissive = new THREE.Color('#ff1e2d');
              tailLedMat.emissiveIntensity = 0.0;
              tailMats.push(tailLedMat);
              const shroudPaintMat = makeAdvPaintMat(p4Mesh.material);
              splitMeshByTriangleZones(p4Mesh, invPre, [
                {
                  key: 'taillight_led',
                  renderOrder: 0,
                  material: tailLedMat,
                  test: (c) => c.z < -0.88 && c.y > 0.74,
                },
                {
                  key: 'shroud_paint',
                  renderOrder: 0,
                  material: shroudPaintMat,
                  test: (c) => c.z > -0.22 && c.z < 0.39 && c.y > 0.65 && (Math.abs(c.x) > 0.085 || (c.z > 0.08 && c.y > 0.88)),
                },
              ]);
            }
            if (p7Mesh && p7Mesh.material) {
              const glassMat = p7Mesh.material.clone();
              glassMat.transparent = true;
              glassMat.depthWrite = false;
              glassMat.emissiveIntensity = 0.0;
              const hlGlassMat = p7Mesh.material.clone();
              hlGlassMat.transparent = true;
              hlGlassMat.opacity = 0.32;
              hlGlassMat.depthWrite = false;
              hlGlassMat.emissive = new THREE.Color('#fff5e0');
              hlGlassMat.emissiveIntensity = 0.0;
              drlMats.push(hlGlassMat);
              registerBikeTintMat(bikeHeadlightGlossMats, hlGlassMat);
              p7Mesh.material.transparent = false;
              p7Mesh.material.alphaTest = 0.35;
              p7Mesh.material.depthWrite = true;
              const splitAdvGlass = splitMeshByTriangleZones(p7Mesh, invPre, [
                {
                  key: 'windscreen',
                  renderOrder: 2,
                  material: glassMat,
                  test: (c) => c.y > 1.06 && c.z > 0.34 && Math.abs(c.x) <= 0.185,
                },
                {
                  key: 'hl_lens',
                  renderOrder: 2,
                  material: hlGlassMat,
                  test: (c) => c.z > 0.56 && c.y > 0.92 && c.y <= 1.06 && Math.abs(c.x) < 0.15,
                },
              ]);
              if (splitAdvGlass[1]) bikeLightDynamicMeshes.push(splitAdvGlass[1]);
            }
          } else if (baseCfgId === 'suzuki_gsxr_600') {
            orientedWrapper.updateMatrixWorld(true);
            const invPre = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
            let gsxLightMesh = null;
            let gsxGlassMesh = null;
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.material || Array.isArray(ch.material)) return;
              const mn = ch.material.name || '';
              if (/^mat_light516$/i.test(mn)) gsxLightMesh = ch;
              else if (/^mat_glass516_001$/i.test(mn)) gsxGlassMesh = ch;
              else if (/^mat_brake516$/i.test(mn)) {
                ch.material.metalness = 0.90;
                ch.material.roughness = 0.20;
                ch.material.envMapIntensity = 1.85;
                glossyMaterials.push(ch.material);
              }
            });
            if (gsxLightMesh && gsxLightMesh.material) {
              const tailLedMat = gsxLightMesh.material.clone();
              tailLedMat.name = 'GSXR_Taillight_Emissive';
              tailLedMat.color = new THREE.Color('#ffffff');
              tailLedMat.emissive = new THREE.Color('#ff1424');
              if (tailLedMat.map) tailLedMat.emissiveMap = tailLedMat.map;
              tailLedMat.emissiveIntensity = 0.0;
              tailLedMat.roughness = 0.16;
              tailMats.push(tailLedMat);
              splitMeshByTriangleZones(gsxLightMesh, invPre, [{
                key: 'gsxr_taillight',
                renderOrder: 0,
                preserveShadow: true,
                material: tailLedMat,
                test: (c) => c.z < -0.45,
              }]);
            }
            if (gsxGlassMesh && gsxGlassMesh.material) {
              const gm = gsxGlassMesh.material;
              gm.transparent = true;
              gm.opacity = 0.42;
              gm.depthWrite = false;
              gm.roughness = 0.04;
              gm.metalness = 0.12;
              if ('clearcoat' in gm) gm.clearcoat = 1.0;
              gm.side = THREE.DoubleSide;
              glossyMaterials.push(gm);
              const tailLensMat = gm.clone();
              tailLensMat.name = 'GSXR_Taillight_Lens';
              tailLensMat.color = new THREE.Color('#e11d48');
              tailLensMat.opacity = 0.56;
              splitMeshByTriangleZones(gsxGlassMesh, invPre, [{
                key: 'gsxr_tail_lens',
                renderOrder: 2,
                material: tailLensMat,
                test: (c) => c.z < -0.50,
              }]);
            }
          } else if (baseCfgId === 'ktm_dirt_bike') {
            const ksNode = orientedWrapper.getObjectByName('ktm_kickstand');
            if (ksNode) {
              // Rig the authentic GLB kickstand around its aluminum frame pivot so it folds flush along the left swingarm when riding
              orientedWrapper.updateMatrixWorld(true);
              const ktmKsPivot = new THREE.Group();
              ktmKsPivot.name = `KTMNativeKickstandPivot_${config.id}`;
              ktmKsPivot.position.set(0.138, 0.420, -0.200);
              ktmKsPivot.rotation.order = 'ZYX';
              orientedWrapper.add(ktmKsPivot);
              ktmKsPivot.updateMatrixWorld(true);
              ktmKsPivot.attach(ksNode);
              ksNode.visible = true;
              ksNode.traverse((ch) => { ch.visible = true; });
              const ksTip = new THREE.Object3D();
              ksTip.position.set(0.156, -0.413, 0.013);
              ktmKsPivot.add(ksTip);
              bikeKickstandPivot = ktmKsPivot;
              bikeKickstandPad = null;
              bikeKickstandTipAnchor = ksTip;
              bikeNativeKickstandNode = ktmKsPivot;
            }
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.material || Array.isArray(ch.material)) return;
              const mn = ch.material.name || '';
              if (/^Glass$/i.test(mn)) {
                const ktmHlMat = ch.material.clone();
                ktmHlMat.name = 'KTM_Headlight_Lens';
                ktmHlMat.color = new THREE.Color('#f8fafc');
                ktmHlMat.emissive = new THREE.Color('#fff5e0');
                ktmHlMat.emissiveIntensity = 0.0;
                ktmHlMat.transparent = true;
                ktmHlMat.opacity = 0.55;
                ktmHlMat.roughness = 0.08;
                ch.material = ktmHlMat;
                drlMats.push(ktmHlMat);
                registerBikeTintMat(bikeHeadlightGlossMats, ktmHlMat);
                bikeLightDynamicMeshes.push(ch);
              }
            });
          }

          alignBikeCenterlineToTires(orientedWrapper, model, config);
          const res = rigMotorcycleWheels(orientedWrapper, config);
          riggedWheels = res.wheels;
          bikeFrontAssembly = res.frontAssemblyPivot || null;
          bikeFrontForkSliderGroup = res.frontForkSliderGroup || null;
          bikeRearSwingarmPivot = res.rearSwingarmPivot || null;
          bikeRearSwingarmArmLen = res.rearSwingarmArmLen || 0.451;
          if (typeof res.frontWheelZLocal === 'number') bikeFrontWheelZLocal = res.frontWheelZLocal;
          if (typeof res.rearWheelZLocal === 'number') bikeRearWheelZLocal = res.rearWheelZLocal;
          bikeRearShockLinkages = res.rearShockLinkages || [];
          bikeFrontForkDeformers = res.frontForkDeformers || [];
          bikeRearSwingDeformers = res.rearSwingDeformers || [];
          lastBikeFrontStroke = null;
          lastBikeRearSwingAngle = null;
          if (Array.isArray(res.flexCables) && res.flexCables.length) {
            pendingBikeFlexSpecs = res.flexCables;
          }
          measuredWheelRadius = res.wheelRadius;

          // Build real 3D Transparent Headlight Glass + Chrome Reflector + Glowing Inner Bulb + Steering Beam toggled by [L]!
          const hlSpec = config.bikeRig?.headlight;
          const isFixedFairingHl = baseCfgId === 'suzuki_gsxr_600' || baseCfgId === 'honda_concept_adventure';
          const hlParent = isFixedFairingHl ? orientedWrapper : (bikeFrontAssembly || orientedWrapper);
          if (hlSpec && hlParent) {
            const hlLensGlassMat = new THREE.MeshPhysicalMaterial({
              color: 0xf4f8ff,
              transparent: true,
              opacity: 0.24,
              roughness: 0.04,
              metalness: 0.06,
              clearcoat: 1.0,
              clearcoatRoughness: 0.03,
              depthWrite: false,
            });
            orientedWrapper.updateMatrixWorld(true);
            const invW = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();

            // Make existing GLB headlight lens transparent glass (FrontLight on Honda Bros; front cap of Cylinder001 on 125cc)
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.material) return;
              const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
              const mName = mats.map((mm) => mm?.name || '').join(' ');
              if (/FrontLight/i.test(mName)) {
                ch.material = hlLensGlassMat;
                ch.renderOrder = 2;
                registerBikeTintMat(bikeHeadlightGlossMats, hlLensGlassMat);
                bikeLightDynamicMeshes.push(ch);
              }
            });
            if (baseCfgId === 'bike_125cc') {
              let cylHeadlightMesh = null;
              orientedWrapper.traverse((ch) => {
                if (cylHeadlightMesh || !ch.isMesh) return;
                const pNorm = String(ch.userData?.origParentName || ch.parent?.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
                const cNorm = String(ch.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
                if (pNorm === 'cylinder001' || cNorm === 'cylinder001') {
                  cylHeadlightMesh = ch;
                }
              });
              if (cylHeadlightMesh) {
                const split125Hl = splitMeshByTriangleZones(cylHeadlightMesh, invW, [{
                  key: 'lens',
                  material: hlLensGlassMat,
                  renderOrder: 2,
                  test: (c, n) => n.z > 0.65 && c.z > 0.575 && Math.hypot(c.x, c.y - 0.916) < 0.074,
                }]);
                if (split125Hl[0]) {
                  registerBikeTintMat(bikeHeadlightGlossMats, hlLensGlassMat);
                  bikeLightDynamicMeshes.push(split125Hl[0]);
                }
              }
            }

            const stemP = config.bikeRig?.steerPivot || [0, 1.02, 0.38];
            const hlGroup = new THREE.Group();
            hlGroup.name = `BikeHeadlightAssembly_${config.id}`;
            if (!isFixedFairingHl && bikeFrontAssembly) {
              hlGroup.position.set(hlSpec.pos[0] - stemP[0], hlSpec.pos[1] - stemP[1], hlSpec.pos[2] - stemP[2]);
            } else {
              hlGroup.position.set(hlSpec.pos[0], hlSpec.pos[1], hlSpec.pos[2]);
            }
            if (hlSpec.tiltX) hlGroup.rotation.x = hlSpec.tiltX;

            const reflectorMat = new THREE.MeshStandardMaterial({
              color: 0xeaf2fb,
              metalness: 0.96,
              roughness: 0.08,
              side: THREE.DoubleSide,
            });
            const bulbMat = new THREE.MeshStandardMaterial({
              color: 0xfff8e6,
              emissive: new THREE.Color(0xfff1c9),
              emissiveIntensity: 0.0,
              roughness: 0.12,
              metalness: 0.15,
            });
            const pilotMat = new THREE.MeshStandardMaterial({
              color: 0xe6f2ff,
              emissive: new THREE.Color(0xdbeafe),
              emissiveIntensity: 0.0,
              roughness: 0.10,
              metalness: 0.25,
            });

            if (hlSpec.nativeExternalLens) {
              // Authentic GLB headlight optics driven by drlMats; attach steerable beam anchor inside hlGroup cleanly
            } else if (hlSpec.nativeWolfEye) {
              // Authentic Bajaj Pulsar 150 Wolf-Eye inner H4 bulb + chrome shield + twin pilot park LEDs tucked INSIDE the real curved glass
              const h4Shield = new THREE.Mesh(
                new THREE.SphereGeometry(0.017, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
                reflectorMat,
              );
              h4Shield.rotation.x = Math.PI * 0.5;
              h4Shield.position.z = 0.012;
              hlGroup.add(h4Shield);

              const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), bulbMat);
              bulb.scale.set(1.0, 1.0, 1.25);
              bulb.position.z = 0.002;
              hlGroup.add(bulb);

              for (const pPos of [hlSpec.pilotL, hlSpec.pilotR]) {
                if (!pPos) continue;
                const pLed = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 12, 10), pilotMat);
                pLed.scale.set(1.45, 0.72, 1.15);
                pLed.position.set(pPos[0] - hlSpec.pos[0], pPos[1] - hlSpec.pos[1], pPos[2] - hlSpec.pos[2]);
                hlGroup.add(pLed);
              }
            } else if (hlSpec.shape === 'round') {
              // Round classic reflector + H4 bulb + chrome shield + twin lower pilot LEDs recessed strictly INSIDE the bucket behind the clear GLB lens
              const r = hlSpec.radius || 0.066;
              const housingBackMat = new THREE.MeshStandardMaterial({ color: 0x0f1217, roughness: 0.72, metalness: 0.25 });
              const cupBack = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 0.52, 0.028, 24, 1, true), housingBackMat);
              cupBack.rotation.x = Math.PI * 0.5;
              cupBack.position.z = -0.001;
              hlGroup.add(cupBack);

              const refl = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.99, r * 0.48, 0.026, 24, 1, true), reflectorMat);
              refl.rotation.x = Math.PI * 0.5;
              refl.position.z = 0.001;
              hlGroup.add(refl);

              const innerTrim = new THREE.Mesh(new THREE.RingGeometry(r * 0.85, r * 1.02, 24), reflectorMat);
              innerTrim.position.z = 0.014;
              hlGroup.add(innerTrim);

              const backDish = new THREE.Mesh(new THREE.CircleGeometry(r * 0.52, 24), reflectorMat);
              backDish.position.z = -0.012;
              hlGroup.add(backDish);

              const h4Shield = new THREE.Mesh(
                new THREE.SphereGeometry(0.0155, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
                reflectorMat,
              );
              h4Shield.rotation.x = Math.PI * 0.5;
              h4Shield.position.z = 0.007;
              hlGroup.add(h4Shield);

              const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), bulbMat);
              bulb.scale.set(1.0, 1.0, 1.20);
              bulb.position.z = -0.001;
              hlGroup.add(bulb);

              for (const sx of [-1, 1]) {
                const pLed = new THREE.Mesh(new THREE.SphereGeometry(0.0062, 10, 8), pilotMat);
                pLed.scale.set(1.2, 0.85, 1.1);
                pLed.position.set(sx * 0.026, -0.028, 0.004);
                hlGroup.add(pLed);
              }
            } else {
              // Rectangular Bros multi-facet chrome reflector tray + H4 bulb + shield + park LED strictly BEHIND the transparent FrontLight lens
              const hw = hlSpec.width || 0.110;
              const hh = hlSpec.height || 0.062;
              const housingBackMat = new THREE.MeshStandardMaterial({ color: 0x0f1217, roughness: 0.72, metalness: 0.25 });
              const rearCap = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.96, hh * 0.92, 0.005), housingBackMat);
              rearCap.position.z = -0.017;
              hlGroup.add(rearCap);

              const backDish = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.86, hh * 0.82), reflectorMat);
              backDish.position.z = -0.013;
              hlGroup.add(backDish);

              const wallT = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.96, 0.026), reflectorMat);
              wallT.rotation.x = Math.PI * 0.5 + 0.16;
              wallT.position.set(0, hh * 0.44, -0.002);
              const wallB = new THREE.Mesh(new THREE.PlaneGeometry(hw * 0.96, 0.026), reflectorMat);
              wallB.rotation.x = -Math.PI * 0.5 - 0.16;
              wallB.position.set(0, -hh * 0.44, -0.002);
              const wallL = new THREE.Mesh(new THREE.PlaneGeometry(0.026, hh * 0.88), reflectorMat);
              wallL.rotation.y = Math.PI * 0.5 + 0.16;
              wallL.position.set(hw * 0.46, 0, -0.002);
              const wallR = new THREE.Mesh(new THREE.PlaneGeometry(0.026, hh * 0.88), reflectorMat);
              wallR.rotation.y = -Math.PI * 0.5 - 0.16;
              wallR.position.set(-hw * 0.46, 0, -0.002);
              hlGroup.add(wallT, wallB, wallL, wallR);

              const h4Shield = new THREE.Mesh(
                new THREE.SphereGeometry(0.0135, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
                reflectorMat,
              );
              h4Shield.rotation.x = Math.PI * 0.5;
              h4Shield.position.z = 0.004;
              hlGroup.add(h4Shield);

              const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 14, 10), bulbMat);
              bulb.scale.set(1.05, 0.95, 1.15);
              bulb.position.z = -0.003;
              hlGroup.add(bulb);

              const pLed = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 10, 8), pilotMat);
              pLed.position.set(0, -hh * 0.28, 0.002);
              hlGroup.add(pLed);
            }

            if (headlightBeams.length > 0) {
              const b = headlightBeams[0];
              b.src.position.set(0, 0, hlSpec.beamZ || 0.028);
              b.tgt.position.set(0, -0.78, 18);
              b.hlZ = 0;
              b.ox = 0;
              hlGroup.add(b.src, b.tgt);
            }
            hlParent.add(hlGroup);
            bikeHeadlightUnit = { group: hlGroup, bulbMat, pilotMat, haloMat: null, reflectorMat };
          }

          // 2) AAA CNC Machined Stainless-Steel Front Brake Disc + Drilled Ventilation Ring + Anodized Caliper + Ultra Steel Sheen!
          const steelDiscMat = new THREE.MeshPhysicalMaterial({
            name: 'CustomSteelBrakeDisc',
            color: new THREE.Color('#bcc6d4'),
            metalness: 0.92,
            roughness: 0.24,
            clearcoat: 0.35,
            clearcoatRoughness: 0.14,
            envMapIntensity: 1.45,
            emissive: new THREE.Color('#141c28'),
            emissiveIntensity: currentQuality === 'ultra' ? 0.04 : 0.0,
            side: THREE.DoubleSide,
          });
          steelDiscMat.userData = { isBrakeDisc: true };
          glossyMaterials.push(steelDiscMat);
          bikeSteelDiscMat = steelDiscMat;

          const chromeForkMat = new THREE.MeshPhysicalMaterial({
            name: 'CustomBrakeDiscBobbin',
            color: new THREE.Color('#edf4fc'),
            metalness: 0.98,
            roughness: 0.08,
            clearcoat: 0.85,
            clearcoatRoughness: 0.04,
            envMapIntensity: 2.4,
          });
          chromeForkMat.userData = { isBrakeDisc: true };
          glossyMaterials.push(chromeForkMat);

          // Upgrade existing front brake disc & chrome/steel parts directly on the GLB!
          const frontWheelEntry = riggedWheels.find((w) => w.isFront);
          const isInsideObj = (node, target) => {
            let cur = node;
            while (cur) {
              if (cur === target) return true;
              cur = cur.parent;
            }
            return false;
          };
          orientedWrapper.traverse((ch) => {
            if (!ch.isMesh || !ch.material) return;
            const nName = ch.name || '';
            const pName = ch.parent?.name || '';
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            const mName = mats.map((mm) => mm?.name || '').join(' ');
            if (
              /BrakeDisk/i.test(mName)
              || /^Disk(\.001)?$/i.test(mName)
              || /Cylinder056/i.test(pName)
              || /Cylinder056/i.test(nName)
              || (baseCfgId === 'honda_shadow_rs_2010' && /^aluminiumdetails$/i.test(mName) && frontWheelEntry && isInsideObj(ch, frontWheelEntry.spinGroup))
            ) {
              ch.material = steelDiscMat;
            } else if (/Chrome|Mirror/i.test(mName)) {
              for (const mm of mats) {
                mm.metalness = 0.96;
                mm.roughness = 0.10;
                if ('envMapIntensity' in mm) mm.envMapIntensity = 2.3;
                glossyMaterials.push(mm);
              }
            } else if (/ScratchedSteel/i.test(mName)) {
              for (const mm of mats) {
                mm.metalness = 0.90;
                mm.roughness = 0.22;
                if ('envMapIntensity' in mm) mm.envMapIntensity = 1.95;
                glossyMaterials.push(mm);
              }
            }
          });

          // Mount CNC Drilled Stainless-Steel Outer Rotor + Carrier Bolts onto front spinPivot & Metallic Caliper onto front wheelRoot (skip on bikes with native discs!)
          const discSpec = config.bikeRig?.frontDisc;
          if (frontWheelEntry && discSpec && !config.nativeBikeLights) {
            const discGroup = new THREE.Group();
            discGroup.name = `BikeSteelBrakeDisc_${config.id}`;
            discGroup.position.set(discSpec.sideX, 0, 0);
            const rOut = discSpec.radius || 0.122;
            const rMid = rOut * 0.66;
            const rotorRing = new THREE.Mesh(new THREE.RingGeometry(rMid, rOut, 32), steelDiscMat);
            rotorRing.rotation.y = Math.PI * 0.5;
            discGroup.add(rotorRing);
            const rotorEdge = new THREE.Mesh(new THREE.CylinderGeometry(rOut, rOut, 0.0055, 32, 1, true), steelDiscMat);
            rotorEdge.rotation.z = Math.PI * 0.5;
            discGroup.add(rotorEdge);
            // Dark gunmetal inner floating carrier + 6 stainless bobbins & vent slots
            const carrierMat = new THREE.MeshStandardMaterial({ name: 'CustomBrakeDiscCarrier', color: 0x222831, metalness: 0.82, roughness: 0.28 });
            carrierMat.userData = { isBrakeDisc: true };
            const carrier = new THREE.Mesh(new THREE.RingGeometry(rOut * 0.30, rMid + 0.004, 24), carrierMat);
            carrier.rotation.y = Math.PI * 0.5;
            discGroup.add(carrier);
            const holeMat = new THREE.MeshStandardMaterial({ name: 'CustomBrakeDiscVent', color: 0x10141b, roughness: 0.7, metalness: 0.3 });
            holeMat.userData = { isBrakeDisc: true };
            const boltGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.009, 8);
            const holeGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 0.007, 6);
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * Math.PI * 2;
              const bobbin = new THREE.Mesh(boltGeo, chromeForkMat);
              bobbin.rotation.z = Math.PI * 0.5;
              bobbin.position.set(0, Math.cos(a) * rMid, Math.sin(a) * rMid);
              discGroup.add(bobbin);
              // Drilled rotor cooling holes (2 per sector)
              for (let h = 0; h < 2; h++) {
                const ha = a + 0.24 + h * 0.26;
                const hr = rMid + (rOut - rMid) * (h === 0 ? 0.38 : 0.72);
                const vent = new THREE.Mesh(holeGeo, holeMat);
                vent.rotation.z = Math.PI * 0.5;
                vent.position.set(0, Math.cos(ha) * hr, Math.sin(ha) * hr);
                discGroup.add(vent);
              }
            }
            frontWheelEntry.spinGroup.add(discGroup);

            // Anodized Gold/Bronze Nissin-style front brake caliper fixed to frontSteer gripping rear edge of spinning steel disc!
            const fCaliperMat = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color('#c89d3c'),
              metalness: 0.85,
              roughness: 0.24,
              clearcoat: 0.6,
              envMapIntensity: 1.85,
            });
            glossyMaterials.push(fCaliperMat);
            accentMats.push(fCaliperMat);
            const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.072, 0.048), fCaliperMat);
            caliper.position.set(discSpec.sideX - 0.005, 0.025, -rOut * 0.82);
            caliper.rotation.x = 0.22;
            frontWheelEntry.wheelRoot.add(caliper);
          }

          // Shared translucent amber lens material for split GLB turn-signal lenses & inner glowing diodes
          const amberLensMat = new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#f59e0b'),
            emissive: new THREE.Color('#78350f'),
            emissiveIntensity: 0.10,
            transparent: true,
            opacity: 0.62,
            roughness: 0.08,
            metalness: 0.06,
            clearcoat: 1.0,
            depthWrite: false,
          });
          const indBulbMat = new THREE.MeshStandardMaterial({
            color: new THREE.Color('#ffb72b'),
            emissive: new THREE.Color('#ff8c00'),
            emissiveIntensity: 0.45,
            roughness: 0.15,
            metalness: 0.15,
          });

          // 3) Real 3D Transparent Ruby-Red Taillight + Chrome Reflector + Inner LED Strips/Diodes strictly INSIDE the GLB lens!
          const tlSpec = config.bikeRig?.taillight;
          if (tlSpec && !tlSpec.nativeExternalLens) {
            const tlGroup = new THREE.Group();
            tlGroup.name = `BikeTaillightAssembly_${config.id}`;
            tlGroup.position.set(tlSpec.pos[0], tlSpec.pos[1], tlSpec.pos[2]);
            if (tlSpec.tiltX) tlGroup.rotation.x = tlSpec.tiltX;

            const tw = tlSpec.width || 0.118;
            const th = tlSpec.height || 0.044;
            const tlReflMat = new THREE.MeshStandardMaterial({
              color: 0xf1f5f9,
              metalness: 0.96,
              roughness: 0.09,
              side: THREE.DoubleSide,
            });
            const tlBulbMat = new THREE.MeshStandardMaterial({
              color: 0xff2a2a,
              emissive: new THREE.Color(0xff1414),
              emissiveIntensity: 0.0,
              roughness: 0.14,
              metalness: 0.1,
            });
            const stripMat = new THREE.MeshStandardMaterial({
              color: 0xb91c28,
              emissive: new THREE.Color(0xff1022),
              emissiveIntensity: 0.0,
              roughness: 0.16,
              metalness: 0.22,
            });
            const tlGlassMat = new THREE.MeshPhysicalMaterial({
              color: 0xcc0c18,
              emissive: new THREE.Color(0x660008),
              emissiveIntensity: 0.0,
              transparent: true,
              opacity: 0.34,
              roughness: 0.05,
              metalness: 0.05,
              clearcoat: 1.0,
              clearcoatRoughness: 0.03,
              depthWrite: false,
            });

            if (tlSpec.nativeTwinStrip) {
              // Use the native crystal twin-blade Pulsar 150 tail lamp meshes directly (`tailMats`) without any protruding external red strips!
              bikeTaillightUnit = null;
            } else {
              // Turn GLB rear taillight lens & indicator pods into clean transparent glass so LED strips sit INSIDE!
              orientedWrapper.updateMatrixWorld(true);
              const invW = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
              const irlToSplit = [];
              let p005Mesh = null;
              let p038Mesh = null;
              orientedWrapper.traverse((ch) => {
                if (!ch.isMesh || !ch.material) return;
                const pNorm = String(ch.userData?.origParentName || ch.parent?.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
                const cNorm = String(ch.name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
                const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
                const mName = mats.map((mm) => mm?.name || '').join(' ');
                if (baseCfgId === 'bike_125cc') {
                  if (pNorm === 'cube022' || cNorm === 'cube022') {
                    ch.material = tlGlassMat;
                    ch.renderOrder = 2;
                  } else if (pNorm === 'plane005' || cNorm === 'plane005') {
                    p005Mesh = ch;
                  } else if (pNorm === 'plane038' || cNorm === 'plane038') {
                    p038Mesh = ch;
                  }
                } else if (/IndicatorRearLantern/i.test(mName)) {
                  const inFront = Boolean(bikeFrontAssembly && (() => {
                    let cur = ch.parent;
                    while (cur) { if (cur === bikeFrontAssembly) return true; cur = cur.parent; }
                    return false;
                  })());
                  if (inFront) {
                    ch.material = amberLensMat;
                    ch.renderOrder = 2;
                    registerBikeTintMat(bikeIndicatorGlossMats, amberLensMat);
                    bikeLightDynamicMeshes.push(ch);
                  } else {
                    irlToSplit.push(ch);
                  }
                }
              });
              if (p005Mesh) {
                const splitFInd = splitMeshByTriangleZones(p005Mesh, invW, [{
                  key: 'frontIndLens',
                  material: amberLensMat,
                  renderOrder: 2,
                  test: (c, n) => Math.abs(c.x) > 0.125 && n.z > 0.60 && c.z > 0.541,
                }]);
                if (splitFInd[0]) {
                  registerBikeTintMat(bikeIndicatorGlossMats, amberLensMat);
                  bikeLightDynamicMeshes.push(splitFInd[0]);
                }
              }
              if (p038Mesh) {
                const splitRInd = splitMeshByTriangleZones(p038Mesh, invW, [{
                  key: 'rearIndLens',
                  material: amberLensMat,
                  renderOrder: 2,
                  test: (c, n) => Math.abs(c.x) > 0.125 && n.z < -0.60 && c.z < -0.824,
                }]);
                if (splitRInd[0]) {
                  registerBikeTintMat(bikeIndicatorGlossMats, amberLensMat);
                  bikeLightDynamicMeshes.push(splitRInd[0]);
                }
              }
              for (const irlMesh of irlToSplit) {
                const splitIrl = splitMeshByTriangleZones(irlMesh, invW, [
                  {
                    key: 'rearTailLens',
                    material: tlGlassMat,
                    renderOrder: 2,
                    test: (c) => Math.abs(c.x) <= 0.076 && c.z < -0.75,
                  },
                  {
                    key: 'rearIndLens',
                    material: amberLensMat,
                    renderOrder: 2,
                    test: (c) => Math.abs(c.x) > 0.076 && c.z < -0.75,
                  },
                ]);
                if (splitIrl[1]) {
                  registerBikeTintMat(bikeIndicatorGlossMats, amberLensMat);
                  bikeLightDynamicMeshes.push(splitIrl[1]);
                }
              }

              // Recessed chrome reflector backplate + dark backing cup + optical divider + twin glowing LED bars/diodes strictly INSIDE the GLB ruby lens!
              const dividerMat = new THREE.MeshStandardMaterial({ color: 0x101318, roughness: 0.45, metalness: 0.35 });
              const tlRearCup = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.88, th * 0.82, 0.006), dividerMat);
              tlRearCup.position.z = 0.013;
              tlGroup.add(tlRearCup);

              const tlBack = new THREE.Mesh(new THREE.PlaneGeometry(tw * 0.84, th * 0.78), tlReflMat);
              tlBack.rotation.y = Math.PI;
              tlBack.position.z = 0.009;
              tlGroup.add(tlBack);

              const divider = new THREE.Mesh(new THREE.BoxGeometry(0.012, th * 0.80, 0.005), dividerMat);
              divider.position.z = 0.004;
              tlGroup.add(divider);

              const stripGeo = new THREE.BoxGeometry(tw * 0.30, th * 0.72, 0.005);
              const diodeGeo = new THREE.SphereGeometry(0.0046, 10, 8);
              for (const sx of [-tw * 0.25, tw * 0.25]) {
                const bar = new THREE.Mesh(stripGeo, stripMat);
                bar.position.set(sx, 0, 0.002);
                tlGroup.add(bar);
                for (let dx = -1; dx <= 1; dx += 2) {
                  const diode = new THREE.Mesh(diodeGeo, tlBulbMat);
                  diode.position.set(sx + dx * (tw * 0.08), 0, -0.002);
                  tlGroup.add(diode);
                }
              }

              bodyTiltGroup.add(tlGroup);
              bikeTaillightUnit = { group: tlGroup, bulbMat: tlBulbMat, stripMat, glassMat: tlGlassMat, haloMat: null, glowLight: null };
            }
          }

          // 4) Precision Motorcycle Silencer Nozzle & Recessed Dark Inner Bore aligned with the real GLB exhaust tip
          const exhaustTipsSpec = Array.isArray(config.exhaustTips) && config.exhaustTips.length
            ? config.exhaustTips
            : (exhaustTipLocal ? [{ pos: exhaustTipLocal.toArray(), radius: 0.020, ringR: 0.026 }] : []);
          if (exhaustTipsSpec.length) {
            const builtBikeEx = createFleetExhaustGroup(exhaustTipsSpec, glossyMaterials);
            bodyTiltGroup.add(builtBikeEx.root);
            bikeExhaustDetail = builtBikeEx.root;
            stockExhaustGroup = builtBikeEx.root;
            stockExhaustEmitters = builtBikeEx.emitters;
          }

          // Matching Rear CNC Stainless-Steel Brake Rotor & Gold Caliper on rear wheel right side (-X) (skip on bikes with native discs!)
          const rearWheelEntry = riggedWheels.find((w) => !w.isFront);
          if (rearWheelEntry && discSpec && !config.nativeBikeLights) {
            const rDisc = new THREE.Group();
            rDisc.name = `BikeRearSteelDisc_${config.id}`;
            rDisc.position.set(-0.044, 0, 0);
            const rR = (discSpec.radius || 0.122) * 0.80;
            const rRing = new THREE.Mesh(new THREE.RingGeometry(rR * 0.62, rR, 28), steelDiscMat);
            rRing.rotation.y = Math.PI * 0.5;
            rDisc.add(rRing);
            const rEdge = new THREE.Mesh(new THREE.CylinderGeometry(rR, rR, 0.005, 28, 1, true), steelDiscMat);
            rEdge.rotation.z = Math.PI * 0.5;
            rDisc.add(rEdge);
            rearWheelEntry.spinGroup.add(rDisc);

            const rCaliperMat = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color('#c89d3c'),
              metalness: 0.85,
              roughness: 0.24,
              clearcoat: 0.6,
              envMapIntensity: 1.8,
            });
            glossyMaterials.push(rCaliperMat);
            accentMats.push(rCaliperMat);
            const rCal = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.054, 0.042), rCaliperMat);
            rCal.position.set(-0.048, rR * 0.78, 0.025);
            rearWheelEntry.wheelRoot.add(rCal);
          }

          // Recessed internal amber LED bulbs tucked cleanly INSIDE the translucent GLB indicator pods!
          const indSpec = config.bikeRig?.indicators;
          if (!config.nativeBikeLights && indSpec) {
            registerBikeTintMat(bikeIndicatorGlossMats, indBulbMat, { isIndicatorBulb: true });
            const stemP = config.bikeRig?.steerPivot || [0, 1.02, 0.38];
            const indGeo = new THREE.SphereGeometry(0.0075, 10, 8);
            if (Array.isArray(indSpec.front) && hlParent) {
              for (const [ix, iy, iz] of indSpec.front) {
                const bulb = new THREE.Mesh(indGeo, indBulbMat);
                bulb.position.set(
                  bikeFrontAssembly ? ix - stemP[0] : ix,
                  bikeFrontAssembly ? iy - stemP[1] : iy,
                  bikeFrontAssembly ? iz - stemP[2] : iz,
                );
                hlParent.add(bulb);
                bikeLightDynamicMeshes.push(bulb);
              }
            }
            if (Array.isArray(indSpec.rear)) {
              for (const [ix, iy, iz] of indSpec.rear) {
                const bulb = new THREE.Mesh(indGeo, indBulbMat);
                bulb.position.set(ix, iy, iz);
                bodyTiltGroup.add(bulb);
                bikeRearIndBulbs.push(bulb);
                bikeLightDynamicMeshes.push(bulb);
              }
            }
          }
        } else if (config.isCNG) {
          const frontSteer = model.getObjectByName('CNG_Front_Steer');
          const wheelFront = model.getObjectByName('Wheel_Front');
          const handlebar = model.getObjectByName('CNG_Handlebar');
          const wheelRearL = model.getObjectByName('Wheel_Rear_L');
          const wheelRearR = model.getObjectByName('Wheel_Rear_R');
          let gripL = null;
          let gripR = null;
          if (handlebar) {
            // Symmetrical chrome T-handlebar, ribbed black rubber grips, levers & illuminated CNG analog speedometer pod
            const cngDashGroup = new THREE.Group();
            cngDashGroup.name = 'CNG_Cockpit_DashPod';
            const chromeBarMat = new THREE.MeshStandardMaterial({ color: 0xd0d7e2, roughness: 0.24, metalness: 0.88 });
            const gripMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.84, metalness: 0.08 });
            const podMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.56, metalness: 0.22 });
            const barTube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.48, 12), chromeBarMat);
            barTube.rotation.z = Math.PI / 2;
            barTube.position.set(0, 0.04, -0.155);
            cngDashGroup.add(barTube);
            for (const sx of [1, -1]) {
              const rubberGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.125, 12), gripMat);
              rubberGrip.rotation.z = Math.PI / 2;
              rubberGrip.position.set(sx * 0.22, 0.04, -0.155);
              const lever = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.010, 0.016), chromeBarMat);
              lever.position.set(sx * 0.185, 0.036, -0.115);
              lever.rotation.y = sx * -0.14;
              cngDashGroup.add(rubberGrip, lever);
            }
            const podBody = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.085, 0.08), podMat);
            podBody.position.set(0, 0.075, -0.095);
            podBody.rotation.x = 0.42;
            const dialCanvas = document.createElement('canvas');
            dialCanvas.width = 256;
            dialCanvas.height = 128;
            const dCtx = dialCanvas.getContext('2d');
            if (dCtx) {
              dCtx.fillStyle = '#090d14';
              dCtx.fillRect(0, 0, 256, 128);
              dCtx.strokeStyle = '#334155';
              dCtx.lineWidth = 4;
              dCtx.beginPath();
              dCtx.arc(82, 68, 46, 0, Math.PI * 2);
              dCtx.fillStyle = '#0f172a';
              dCtx.fill();
              dCtx.stroke();
              dCtx.beginPath();
              dCtx.arc(82, 68, 38, Math.PI * 0.8, Math.PI * 2.2);
              dCtx.strokeStyle = '#38bdf8';
              dCtx.lineWidth = 5;
              dCtx.stroke();
              dCtx.strokeStyle = '#ef4444';
              dCtx.lineWidth = 3;
              dCtx.beginPath();
              dCtx.moveTo(82, 68);
              dCtx.lineTo(54, 46);
              dCtx.stroke();
              dCtx.fillStyle = '#e2e8f0';
              dCtx.font = 'bold 16px monospace';
              dCtx.textAlign = 'center';
              dCtx.fillText('KM/H', 82, 92);
              dCtx.fillStyle = '#1e293b';
              dCtx.fillRect(148, 28, 90, 76);
              dCtx.strokeStyle = '#22c55e';
              dCtx.lineWidth = 3;
              dCtx.strokeRect(148, 28, 90, 76);
              dCtx.fillStyle = '#4ade80';
              dCtx.font = 'bold 18px monospace';
              dCtx.fillText('GAS OK', 193, 56);
              dCtx.fillStyle = '#facc15';
              dCtx.font = 'bold 14px monospace';
              dCtx.fillText('METER ON', 193, 84);
            }
            const dialFace = new THREE.Mesh(
              new THREE.PlaneGeometry(0.175, 0.068),
              new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dialCanvas) }),
            );
            dialFace.position.set(0, 0, -0.042);
            dialFace.rotation.y = Math.PI;
            podBody.add(dialFace);
            cngDashGroup.add(podBody);
            handlebar.add(cngDashGroup);

            gripL = new THREE.Object3D();
            gripL.position.set(0.225, 0.04, -0.155);
            handlebar.add(gripL);
            gripR = new THREE.Object3D();
            gripR.position.set(-0.225, 0.04, -0.155);
            handlebar.add(gripR);
          }
          measuredWheelRadius = 0.245;
          cngParts = {
            frontSteer,
            wheelFront: cngProcWheelFront || wheelFront,
            handlebar,
            wheelRearL: cngProcWheelRearL || wheelRearL,
            wheelRearR: cngProcWheelRearR || wheelRearR,
            gripL,
            gripR,
          };
        } else if (config.isEasybike) {
          const FRONT_WHEEL_POS = new THREE.Vector3(0.0, 0.251, 1.16);
          const REAR_L_WHEEL_POS = new THREE.Vector3(0.46, 0.251, -1.0);
          const REAR_R_WHEEL_POS = new THREE.Vector3(-0.46, 0.251, -1.0);
          const STEER_PIVOT_POS = new THREE.Vector3(0.0, 0.97, 0.80);
          const STEERABLE_PREFIXES = [
            'Fork',
            'FrontMudguard',
            'FrontMudflap',
            'MudguardStay_',
            'FrontAxle',
            'Front_SpeedoCable',
            'Steering_',
            'Dashboard_',
            'Ignition_',
            'Headlight_',
            'Handlebar_',
          ];
          const frontSteer = new THREE.Group();
          frontSteer.name = 'Easybike_Front_Steer';
          frontSteer.position.copy(STEER_PIVOT_POS);
          model.add(frontSteer);

          const wheelFront = new THREE.Group();
          wheelFront.name = 'Easybike_Wheel_Front_Spin';
          wheelFront.position.copy(FRONT_WHEEL_POS).sub(STEER_PIVOT_POS);
          frontSteer.add(wheelFront);

          const wheelRearL = new THREE.Group();
          wheelRearL.name = 'Easybike_Wheel_Rear_L_Spin';
          wheelRearL.position.copy(REAR_L_WHEEL_POS);
          model.add(wheelRearL);

          const wheelRearR = new THREE.Group();
          wheelRearR.name = 'Easybike_Wheel_Rear_R_Spin';
          wheelRearR.position.copy(REAR_R_WHEEL_POS);
          model.add(wheelRearR);

          const collected = [];
          model.traverse((o) => {
            if (o !== model && o.isMesh) collected.push(o);
          });
          for (const mesh of collected) {
            const nm = mesh.name || '';
            if (nm.startsWith('Wheel_Front_')) {
              mesh.position.sub(FRONT_WHEEL_POS);
              wheelFront.add(mesh);
            } else if (nm.startsWith('Wheel_Rear_L_')) {
              mesh.position.sub(REAR_L_WHEEL_POS);
              wheelRearL.add(mesh);
            } else if (nm.startsWith('Wheel_Rear_R_')) {
              mesh.position.sub(REAR_R_WHEEL_POS);
              wheelRearR.add(mesh);
            } else if (STEERABLE_PREFIXES.some((p) => nm.startsWith(p))) {
              mesh.position.sub(STEER_PIVOT_POS);
              frontSteer.add(mesh);
            }
          }

          // Exact Left & Right handlebar grip anchors rotating dynamically with frontSteer
          const gripL = new THREE.Object3D();
          gripL.position.set(0.2725, 1.00 - STEER_PIVOT_POS.y, 0.634 - STEER_PIVOT_POS.z);
          frontSteer.add(gripL);

          const gripR = new THREE.Object3D();
          gripR.position.set(-0.2725, 1.00 - STEER_PIVOT_POS.y, 0.634 - STEER_PIVOT_POS.z);
          frontSteer.add(gripR);

          // Mount pooled SpotLight beam inside frontSteer so headlight beam sweeps with the handlebar!
          if (headlightBeams.length > 0) {
            const b = headlightBeams[0];
            b.src.position.set(0, 0.80 - STEER_PIVOT_POS.y, 0.955 - STEER_PIVOT_POS.z);
            b.tgt.position.set(0, -0.95, 18.0);
            b.hlZ = 0;
            b.ox = 0;
            frontSteer.add(b.src, b.tgt);
          }

          // Easybike uses sharedHeadlightPool SpotLight + emissive lenses (no per-vehicle PointLights that trigger shader recompiles)
          measuredWheelRadius = 0.251;
          easybikeParts = {
            frontSteer,
            wheelFront,
            wheelRearL,
            wheelRearR,
            gripL,
            gripR,
          };
        } else if (config.isGameReadyCorolla || config.isGameReadyPrius) {
          const find = (n) => orientedWrapper.getObjectByName(n) || null;
          const wheelFL = find('Wheel_FL');
          const wheelFR = find('Wheel_FR');
          const wheelRL = find('Wheel_RL');
          const wheelRR = find('Wheel_RR');
          const wheelFLSteer = find('Wheel_FL_Steer');
          const wheelFRSteer = find('Wheel_FR_Steer');
          let steeringWheel = find('Steering_Wheel');
          let corollaSteerSign = 1;
          if (config.isGameReadyPrius && steeringWheel) {
            orientedWrapper.updateMatrixWorld(true);
            const swBox = new THREE.Box3().setFromObject(steeringWheel);
            if (!swBox.isEmpty()) {
              const swCenter = swBox.getCenter(new THREE.Vector3());
              const invWrap = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
              swCenter.applyMatrix4(invWrap);
              const priusPivot = new THREE.Group();
              priusPivot.name = 'Prius_SteeringPivot';
              priusPivot.position.copy(swCenter);
              priusPivot.rotation.x = 0.47;
              orientedWrapper.add(priusPivot);
              const priusSpin = new THREE.Group();
              priusSpin.name = 'Prius_SteeringSpin';
              priusPivot.add(priusSpin);
              orientedWrapper.updateMatrixWorld(true);
              priusSpin.attach(steeringWheel);
              steeringWheel = priusSpin;
              corollaSteerSign = -1;
            }
          }
          const lightsGroup = find('Lights');
          corollaParts = {
            wheelFL, wheelFR, wheelRL, wheelRR,
            wheelFLSteer, wheelFRSteer,
            steeringWheel,
            steeringSign: corollaSteerSign,
            lightsGroup,
            headlights: [find('Light_Headlight_L'), find('Light_Headlight_R')].filter(Boolean),
            fogLights: [find('Light_Fog_L'), find('Light_Fog_R')].filter(Boolean),
            taillights: [find('Light_Taillight_L'), find('Light_Taillight_R')].filter(Boolean),
            brakeLights: [find('Light_Brake_L'), find('Light_Brake_R'), find('Light_Brake_Center')].filter(Boolean),
            reverseLights: [find('Light_Reverse_L'), find('Light_Reverse_R')].filter(Boolean),
            indLeft: [find('Light_Indicator_FL'), find('Light_Indicator_RL')].filter(Boolean),
            indRight: [find('Light_Indicator_FR'), find('Light_Indicator_RR')].filter(Boolean),
            domeLight: find('Light_Interior_Dome'),
            dashLight: find('Light_Dash_Cluster'),
          };
          for (const grp of [corollaParts.headlights, corollaParts.fogLights, corollaParts.taillights, corollaParts.brakeLights, corollaParts.reverseLights, corollaParts.indLeft, corollaParts.indRight]) {
            for (const obj of grp) obj.visible = false;
          }
          if (corollaParts.domeLight) corollaParts.domeLight.visible = false;
          if (corollaParts.dashLight) corollaParts.dashLight.visible = true;
          measuredWheelRadius = 0.32;
        } else if (config.isGameReadyBus) {
          const find = (n) => orientedWrapper.getObjectByName(n) || null;
          busParts = {
            wheelFL: find('Wheel_FL'),
            wheelFR: find('Wheel_FR'),
            wheelRL: find('Wheel_RL'),
            wheelRR: find('Wheel_RR'),
            wheelFLSteer: find('Wheel_FL_Steer'),
            wheelFRSteer: find('Wheel_FR_Steer'),
          };
          measuredWheelRadius = 0.495;
        } else {
          if (config.wheelNameRegex || config.wheelMatRegex) {
            const res = rigGenericCarWheels(orientedWrapper, config.wheelNameRegex, config.wheelMatRegex, config.caliperMatRegex || null, config.caliperNameRegex || null);
            riggedWheels = res.wheels;
            measuredWheelRadius = res.wheelRadius;
          }
        }
      }

      // Keep original full-detail exterior car geometry intact; wire native hinged doors for game-ready vehicles
      carDoors = {};
      if (config.isGameReadyCorolla || config.isGameReadyPrius || config.hasNativeDoors) {
        const doorDefs = [
          { key: 'FL', nodeName: 'Door_FL', side: -1 },
          { key: 'FR', nodeName: 'Door_FR', side: 1 },
          { key: 'RL', nodeName: 'Door_RL', side: -1 },
          { key: 'RR', nodeName: 'Door_RR', side: 1 },
        ];
        for (const def of doorDefs) {
          const pivot = orientedWrapper.getObjectByName(def.nodeName);
          if (pivot) {
            carDoors[def.key] = {
              key: def.key,
              pivot,
              side: def.side,
              sliding: false,
              restPos: pivot.position.clone(),
              current: 0,
              target: 0,
            };
          }
        }
      } else if (config.doorGroupNames) {
        orientedWrapper.updateMatrixWorld(true);
        const invWrapDoors = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
        const dBoxTmp = new THREE.Box3();
        for (const [key, nodeName] of Object.entries(config.doorGroupNames)) {
          const doorNode = orientedWrapper.getObjectByName(nodeName);
          if (!doorNode) continue;
          dBoxTmp.setFromObject(doorNode);
          if (dBoxTmp.isEmpty()) continue;
          dBoxTmp.applyMatrix4(invWrapDoors);
          const isLeft = key.endsWith('L');
          const pivot = new THREE.Group();
          pivot.name = `CarDoorPivot_${key}`;
          pivot.position.set(
            isLeft ? dBoxTmp.max.x : dBoxTmp.min.x,
            (dBoxTmp.min.y + dBoxTmp.max.y) * 0.5,
            dBoxTmp.max.z,
          );
          orientedWrapper.add(pivot);
          orientedWrapper.updateMatrixWorld(true);
          pivot.attach(doorNode);
          carDoors[key] = {
            key,
            pivot,
            side: isLeft ? -1 : 1,
            sliding: false,
            restPos: pivot.position.clone(),
            current: 0,
            target: 0,
          };
        }
      }

      const extractSteeringWheelByZone = (meshFilter, cx, cy, cz, rad, zMin, zMax, pivotName, tiltX = 0.36) => {
        orientedWrapper.updateMatrixWorld(true);
        const invPre = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
        const srcs = [];
        const swMeshes = [];
        const zoneBox = new THREE.Box3(
          new THREE.Vector3(cx - rad - 0.05, cy - rad - 0.05, zMin - 0.05),
          new THREE.Vector3(cx + rad + 0.05, cy + rad + 0.05, zMax + 0.05),
        );
        const candBox = new THREE.Box3();
        orientedWrapper.traverse((ch) => {
          if (!ch.isMesh || !ch.material || Array.isArray(ch.material)) return;
          if (!meshFilter(ch)) return;
          candBox.setFromObject(ch);
          if (candBox.isEmpty()) return;
          candBox.applyMatrix4(invPre);
          if (candBox.intersectsBox(zoneBox)) srcs.push(ch);
        });
        for (const ch of srcs) {
          const created = splitMeshByTriangleZones(ch, invPre, [{
            key: pivotName,
            renderOrder: 0,
            preserveShadow: true,
            material: ch.material,
            test: (c) => ((c.x - cx) ** 2 + (c.y - cy) ** 2) < rad * rad && c.z >= zMin && c.z <= zMax,
          }]);
          for (const sm of created) swMeshes.push(sm);
        }
        if (!swMeshes.length) return null;
        orientedWrapper.updateMatrixWorld(true);
        const swUnion = new THREE.Box3();
        const swMeshBox = new THREE.Box3();
        for (const sm of swMeshes) {
          swMeshBox.setFromObject(sm);
          if (!swMeshBox.isEmpty()) {
            swMeshBox.applyMatrix4(invPre);
            swUnion.union(swMeshBox);
          }
        }
        const pivotPos = !swUnion.isEmpty() ? swUnion.getCenter(new THREE.Vector3()) : new THREE.Vector3(cx, cy, cz);
        const swPivot = new THREE.Group();
        swPivot.name = pivotName;
        swPivot.position.copy(pivotPos);
        swPivot.rotation.x = tiltX;
        orientedWrapper.add(swPivot);
        const swSpin = new THREE.Group();
        swSpin.name = `${pivotName}_Spin`;
        swPivot.add(swSpin);
        orientedWrapper.updateMatrixWorld(true);
        for (const sm of swMeshes) swSpin.attach(sm);
        return swSpin;
      };

      const ensureEmptySteeringSpin = (cx, cy, cz, pivotName, tiltX = 0.36) => {
        const swPivot = new THREE.Group();
        swPivot.name = pivotName;
        swPivot.position.set(cx, cy, cz);
        swPivot.rotation.x = tiltX;
        orientedWrapper.add(swPivot);
        const swSpin = new THREE.Group();
        swSpin.name = `${pivotName}_Spin`;
        swPivot.add(swSpin);
        return swSpin;
      };

      if (baseCfgId === 'bmw_m5_cs') {
        orientedWrapper.updateMatrixWorld(true);
        const invPreM5 = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
        const m5Srcs = [];
        orientedWrapper.traverse((ch) => {
          if (!ch.isMesh || !ch.material || Array.isArray(ch.material)) return;
          if ((ch.material.name || '') === 'BMW_M5CSRewardRecycled_2022LightA_Material') m5Srcs.push(ch);
        });
        for (const ch of m5Srcs) {
          const m5TailMat = ch.material.clone();
          m5TailMat.name = 'BMW_M5CS_Taillight_Emissive';
          m5TailMat.color = new THREE.Color('#ff3040');
          m5TailMat.emissive = new THREE.Color('#ff1424');
          if (m5TailMat.map) m5TailMat.emissiveMap = m5TailMat.map;
          m5TailMat.emissiveIntensity = 1.9;
          tailMats.push(m5TailMat);
          splitMeshByTriangleZones(ch, invPreM5, [{
            key: 'm5_taillight',
            renderOrder: 0,
            preserveShadow: true,
            material: m5TailMat,
            test: (c) => c.z < -1.0,
          }]);
        }
        builtInSteeringWheel = extractSteeringWheelByZone(
          (ch) => /(Interior|Coloured|Badge|Carbon1M?)_Geo_lodA/i.test(ch.name || ''),
          0.394, 0.886, 0.378, 0.188, 0.285, 0.448, 'BMWM5CS_SteeringPivot', 0.35,
        );
        if (builtInSteeringWheel) builtInSteeringSign = -1;
      } else if (baseCfgId === 'bmw_m3') {
        builtInSteeringWheel = extractSteeringWheelByZone(
          (ch) => /interior|dash|chrome51/i.test(ch.material?.name || ''),
          0.341, 0.812, 0.466, 0.195, 0.375, 0.505, 'BMWM3_SteeringPivot', 0.36,
        );
        if (builtInSteeringWheel) builtInSteeringSign = -1;
      } else if (baseCfgId === 'bmw_m8_widebody') {
        orientedWrapper.updateMatrixWorld(true);
        const invPreM8 = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
        const m8Srcs = [];
        orientedWrapper.traverse((ch) => {
          if (!ch.isMesh || !ch.material || Array.isArray(ch.material)) return;
          m8Srcs.push(ch);
        });
        for (const ch of m8Srcs) {
          const mNm = ch.material.name || '';
          if (mNm === 'BMW_M8RewardRecycled_2020LightA_Material') {
            const m8TailMat = ch.material.clone();
            m8TailMat.name = 'BMW_M8_Taillight_Emissive';
            m8TailMat.color = new THREE.Color('#ff3040');
            m8TailMat.emissive = new THREE.Color('#ff1424');
            if (m8TailMat.map) m8TailMat.emissiveMap = m8TailMat.map;
            m8TailMat.emissiveIntensity = 1.9;
            tailMats.push(m8TailMat);
            const m8FrontDrvMat = ch.material.clone();
            m8FrontDrvMat.name = 'BMW_M8_Headlight_Emissive';
            m8FrontDrvMat.emissive = new THREE.Color('#fff5e0');
            if (m8FrontDrvMat.map) m8FrontDrvMat.emissiveMap = m8FrontDrvMat.map;
            m8FrontDrvMat.emissiveIntensity = 1.65;
            drlMats.push(m8FrontDrvMat);
            splitMeshByTriangleZones(ch, invPreM8, [
              {
                key: 'm8_taillight',
                renderOrder: 0,
                preserveShadow: true,
                material: m8TailMat,
                test: (c) => c.z < -1.0,
              },
              {
                key: 'm8_headlight',
                renderOrder: 0,
                preserveShadow: true,
                material: m8FrontDrvMat,
                test: (c) => c.z > 1.0,
              },
            ]);
          }
        }
        builtInSteeringWheel = extractSteeringWheelByZone(
          (ch) => /Interior|Badge/i.test(ch.material?.name || '') && !/Window|Light/i.test(ch.material?.name || ''),
          0.387, 0.760, 0.256, 0.195, 0.155, 0.355, 'BMWM8Wide_SteeringPivot', 0.36,
        );
        if (builtInSteeringWheel) builtInSteeringSign = -1;
      } else if (baseCfgId === 'audi_quattro_s1') {
        orientedWrapper.traverse((ch) => {
          if (!ch.isMesh || !ch.material || Array.isArray(ch.material)) return;
          const ownNm = ch.name || '';
          const parNm = ch.parent?.name || '';
          if ((/glass[LR]TL/i.test(ownNm) || /glass[LR]TL/i.test(parNm)) && ch.material.name === 'lights_glass') {
            const qTailMat = ch.material.clone();
            qTailMat.name = 'Quattro_Taillight_Glow';
            qTailMat.color = new THREE.Color('#ff2233');
            qTailMat.emissive = new THREE.Color('#ff1424');
            qTailMat.emissiveMap = null;
            qTailMat.emissiveIntensity = 2.4;
            qTailMat.transparent = true;
            qTailMat.opacity = 0.72;
            ch.material = qTailMat;
            tailMats.push(qTailMat);
          }
        });
      }

      if (config.builtInSteeringNode) {
        builtInSteeringWheel = model.getObjectByName(config.builtInSteeringNode) || null;
      } else if (config.builtInSteeringRegex) {
        builtInSteeringWheel = rigRegexSteeringWheel(
          orientedWrapper,
          config.builtInSteeringRegex,
          `${baseCfgId}_SteeringPivot`,
          config.builtInSteeringTiltX ?? 0.36,
        );
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'toyota_alphard') {
        builtInSteeringWheel = rigBoxSteeringWheel(orientedWrapper, { minX: -0.58, maxX: -0.19, minY: 0.99, maxY: 1.38, minZ: 0.53, maxZ: 0.725 }, 'AlphardSteeringPivot', 0.36);
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'toyota_land_cruiser' || baseCfgId === 'bd_police_prado_vip') {
        builtInSteeringWheel = rigBoxSteeringWheel(orientedWrapper, { minX: 0.22, maxX: 0.62, minY: 1.03, maxY: 1.43, minZ: 0.34, maxZ: 0.52 }, 'LC300SteeringPivot', 0.36);
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'bmw_m4_csl') {
        builtInSteeringWheel = extractSteeringWheelByZone(
          (ch) => /2125684715|car_plastic_dark/i.test(ch.material?.name || ''),
          0.403, 0.958, 0.361, 0.188, 0.28, 0.43, 'BMWM4CSL_SteeringPivot', 0.29,
        ) || rigBoxSteeringWheel(orientedWrapper, { minX: 0.20, maxX: 0.62, minY: 0.72, maxY: 1.12, minZ: 0.24, maxZ: 0.49 }, 'BMWM4CSLSteeringPivot', 0.29);
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'bmw_m8_widebody' && !builtInSteeringWheel) {
        builtInSteeringWheel = rigBoxSteeringWheel(orientedWrapper, { minX: 0.18, maxX: 0.60, minY: 0.68, maxY: 1.07, minZ: 0.20, maxZ: 0.46 }, 'BMWM8WideSteeringPivot', 0.36);
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'honda_civic_type_r') {
        builtInSteeringWheel = rigBoxSteeringWheel(orientedWrapper, { minX: -0.56, maxX: -0.17, minY: 0.67, maxY: 1.05, minZ: 0.28, maxZ: 0.47 }, 'CivicTypeRSteeringPivot', 0.36);
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'honda_crv_2026' || baseCfgId === 'bd_police_white_suv') {
        builtInSteeringWheel = extractSteeringWheelByZone(
          (ch) => /int_base/i.test(ch.material?.name || ''),
          -0.374, 1.071, 0.436, 0.20, 0.32, 0.53, 'HondaCRVSteeringPivot', 0.41,
        ) || ensureEmptySteeringSpin(-0.374, 1.071, 0.436, 'HondaCRVSteeringPivot', 0.41);
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'honda_vezel_rs') {
        builtInSteeringWheel = extractSteeringWheelByZone(
          (ch) => /^m_int/i.test(ch.material?.name || ''),
          -0.343, 1.040, 0.412, 0.20, 0.30, 0.51, 'HondaVezelSteeringPivot', 0.40,
        ) || ensureEmptySteeringSpin(-0.343, 1.040, 0.412, 'HondaVezelSteeringPivot', 0.40);
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'toyota_hiace') {
        builtInSteeringWheel = ensureEmptySteeringSpin(0.36, 1.30, 1.30, 'ToyotaHiAceSteeringPivot', 0.36);
        builtInSteeringSign = -1;
      } else if (baseCfgId === 'toyota_townace') {
        builtInSteeringWheel = ensureEmptySteeringSpin(-0.39, 1.19, 0.71, 'ToyotaTownAceSteeringPivot', 0.36);
        builtInSteeringSign = -1;
      }

      // Attach front brake calipers onto front steering knuckles (wheelRoot, NOT spinGroup) so calipers steer with wheels cleanly
      if (riggedWheels.length >= 2 && /^(bmw_m5_cs|bmw_m4_csl|bmw_m8_widebody|audi_r8_v10|audi_quattro_s1|audi_r15_tdi|honda_civic_type_r|honda_crv_2026|bd_police_white_suv|honda_vezel_rs|toyota_land_cruiser|bd_police_prado_vip)$/.test(baseCfgId)) {
        const flWheel = riggedWheels.find((w) => w.isFront && w.wheelRoot.position.x > 0);
        const frWheel = riggedWheels.find((w) => w.isFront && w.wheelRoot.position.x < 0);
        if (flWheel && frWheel) {
          orientedWrapper.updateMatrixWorld(true);
          const invCalW = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
          const calBox = new THREE.Box3();
          const calCtr = new THREE.Vector3();
          const calSz = new THREE.Vector3();
          const calMeshes = [];
          const calMatRe = config.caliperMatRegex || null;
          const calNameRe = config.caliperNameRegex || null;
          const frontWheelZ = (flWheel.wheelRoot.position.z + frWheel.wheelRoot.position.z) * 0.5;
          const frontWheelMaxY = Math.max(flWheel.wheelRoot.position.y, frWheel.wheelRoot.position.y) + 0.32;
          orientedWrapper.traverse((o) => {
            if (!o.isMesh) return;
            let isCal = Boolean(calNameRe && calNameRe.test(o.name || ''));
            if (!isCal && calMatRe && o.material) {
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              isCal = mats.some((m) => calMatRe.test(m?.name || ''));
            }
            if (!isCal) {
              let cur = o;
              while (cur && cur !== orientedWrapper) {
                if (/caliper|calliper/i.test(cur.name || '')) { isCal = true; break; }
                cur = cur.parent;
              }
            }
            if (isCal) calMeshes.push(o);
          });
          for (const cm of calMeshes) {
            calBox.setFromObject(cm);
            if (calBox.isEmpty()) continue;
            calBox.applyMatrix4(invCalW);
            calBox.getCenter(calCtr);
            calBox.getSize(calSz);
            if (calCtr.y > frontWheelMaxY) continue;
            if (Math.abs(calCtr.x) < 0.35 && calSz.x > 1.0 && calSz.z > 1.8 && !Array.isArray(cm.material)) {
              const splitCal = splitMeshByTriangleZones(cm, invCalW, [
                { key: 'FL', renderOrder: 0, preserveShadow: true, material: cm.material, test: (c) => c.x >= 0 && c.z >= 0.3 },
                { key: 'FR', renderOrder: 0, preserveShadow: true, material: cm.material, test: (c) => c.x < 0 && c.z >= 0.3 },
                { key: 'R', renderOrder: 0, preserveShadow: true, material: cm.material, test: (c) => c.z < 0.3 },
              ]);
              for (const sc of splitCal) {
                calBox.setFromObject(sc);
                if (calBox.isEmpty()) continue;
                calBox.applyMatrix4(invCalW);
                calBox.getCenter(calCtr);
                if (calCtr.z > 0.3 && Math.abs(calCtr.x) > 0.45 && Math.abs(calCtr.z - frontWheelZ) < 0.42) {
                  (calCtr.x >= 0 ? flWheel : frWheel).wheelRoot.attach(sc);
                }
              }
            } else if (calCtr.z > 0.3 && Math.abs(calCtr.x) > 0.45 && Math.abs(calCtr.z - frontWheelZ) < 0.42) {
              (calCtr.x >= 0 ? flWheel : frWheel).wheelRoot.attach(cm);
            }
          }
        }
      }

      // Batch all static chassis/interior child meshes by material (cuts 4,098 Alphard draw calls down to ~35!)
      const dynamicNodes = new Set();
      if (builtInSteeringWheel) {
        builtInSteeringWheel.traverse((o) => {
          if (o.isMesh) dynamicNodes.add(o);
        });
      }
      for (const w of riggedWheels) {
        w.wheelRoot?.traverse((o) => {
          if (o.isMesh) dynamicNodes.add(o);
        });
      }
      for (const d of Object.values(carDoors)) {
        d.pivot?.traverse((o) => {
          if (o.isMesh) dynamicNodes.add(o);
        });
      }
      if (corollaParts) {
        const dynRoots = [
          corollaParts.wheelFLSteer, corollaParts.wheelFRSteer,
          corollaParts.wheelFL, corollaParts.wheelFR, corollaParts.wheelRL, corollaParts.wheelRR,
          corollaParts.steeringWheel, corollaParts.lightsGroup,
        ];
        for (const r of dynRoots) {
          r?.traverse((o) => {
            if (o.isMesh) dynamicNodes.add(o);
          });
        }
      }
      if (busParts) {
        for (const r of [busParts.wheelFLSteer, busParts.wheelFRSteer, busParts.wheelFL, busParts.wheelFR, busParts.wheelRL, busParts.wheelRR]) {
          r?.traverse((o) => {
            if (o.isMesh) dynamicNodes.add(o);
          });
        }
      }
      if (bikeFrontAssembly) {
        bikeFrontAssembly.traverse((o) => {
          if (o.isMesh) dynamicNodes.add(o);
        });
      }
      if (bikeFrontForkSliderGroup) {
        bikeFrontForkSliderGroup.traverse((o) => {
          if (o.isMesh) dynamicNodes.add(o);
        });
      }
      if (bikeRearSwingarmPivot) {
        bikeRearSwingarmPivot.traverse((o) => {
          if (o.isMesh) dynamicNodes.add(o);
        });
      }
      if (bikeRearShockLinkages.length) {
        for (const lk of bikeRearShockLinkages) {
          lk.upperPivot?.traverse((o) => { if (o.isMesh) dynamicNodes.add(o); });
          lk.lowerPivot?.traverse((o) => { if (o.isMesh) dynamicNodes.add(o); });
        }
      }
      if (bikeFrontForkDeformers.length || bikeRearSwingDeformers.length) {
        const deformAttrSet = new Set();
        for (const d of bikeFrontForkDeformers) if (d?.posAttr) deformAttrSet.add(d.posAttr);
        for (const d of bikeRearSwingDeformers) if (d?.posAttr) deformAttrSet.add(d.posAttr);
        orientedWrapper.traverse((o) => {
          if (o.isMesh && o.geometry?.attributes?.position && deformAttrSet.has(o.geometry.attributes.position)) {
            dynamicNodes.add(o);
          }
        });
      }
      if (bikeNativeKickstandNode) {
        bikeNativeKickstandNode.traverse((o) => {
          if (o.isMesh) dynamicNodes.add(o);
        });
      }
      if (rickshawParts) {
        // Batch static child meshes inside each rigid spinning/steering sub-assembly (cuts 450+ spoke/fork/crank draw calls down to ~15!)
        const emptySkip = new Set();
        for (const wheelNode of [rickshawParts.wheelFront, rickshawParts.wheelRear, rickshawParts.wheelRearL, rickshawParts.wheelRearR, rickshawParts.rearSprocket, rickshawParts.pedalL, rickshawParts.pedalR]) {
          if (wheelNode?.isObject3D) batchStaticCarMeshes(wheelNode, emptySkip);
        }
        if (rickshawParts.crank?.isObject3D) {
          const pedalSkip = new Set();
          for (const pNode of [rickshawParts.pedalL, rickshawParts.pedalR]) {
            pNode?.traverse?.((o) => { if (o.isMesh) pedalSkip.add(o); });
          }
          batchStaticCarMeshes(rickshawParts.crank, pedalSkip);
        }
        if (rickshawParts.steering?.isObject3D) {
          const wheelSkip = new Set();
          rickshawParts.wheelFront?.traverse?.((o) => { if (o.isMesh) wheelSkip.add(o); });
          batchStaticCarMeshes(rickshawParts.steering, wheelSkip);
        }
        for (const v of Object.values(rickshawParts)) {
          if (v?.isObject3D) {
            v.traverse((o) => {
              if (o.isMesh) dynamicNodes.add(o);
            });
          }
        }
        if (rickshawParts.saddleMeshes) {
          for (const sm of rickshawParts.saddleMeshes) dynamicNodes.add(sm);
        }
      }
      if (cngParts) {
        for (const v of Object.values(cngParts)) {
          if (v?.isObject3D) {
            v.traverse((o) => {
              if (o.isMesh) dynamicNodes.add(o);
            });
          }
        }
      }
      if (easybikeParts) {
        const ebWheelSkip = new Set();
        for (const wGrp of [easybikeParts.wheelFront, easybikeParts.wheelRearL, easybikeParts.wheelRearR]) {
          if (wGrp) {
            batchStaticCarMeshes(wGrp, new Set());
            wGrp.traverse((o) => {
              if (o.isMesh) ebWheelSkip.add(o);
            });
          }
        }
        if (easybikeParts.frontSteer) {
          batchStaticCarMeshes(easybikeParts.frontSteer, ebWheelSkip);
        }
        for (const v of Object.values(easybikeParts)) {
          if (v?.isObject3D) {
            v.traverse((o) => {
              if (o.isMesh) dynamicNodes.add(o);
            });
          }
        }
      }
      const registerBikeFlexCable = (ch, invWrap, weightFn) => {
        if (!ch?.geometry?.attributes?.position) return;
        ch.geometry = ch.geometry.clone();
        ch.frustumCulled = false;
        ch.updateMatrixWorld(true);
        const chToWrap = new THREE.Matrix4().multiplyMatrices(invWrap, ch.matrixWorld);
        const wrapToCh = new THREE.Matrix4().copy(chToWrap).invert();
        const posAttr = ch.geometry.attributes.position;
        const origPos = new Float32Array(posAttr.array);
        const wrapCoords = new Float32Array(posAttr.count * 3);
        const weights = new Float32Array(posAttr.count);
        const vTmp = new THREE.Vector3();
        for (let i = 0; i < posAttr.count; i++) {
          vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(chToWrap);
          wrapCoords[i * 3] = vTmp.x;
          wrapCoords[i * 3 + 1] = vTmp.y;
          wrapCoords[i * 3 + 2] = vTmp.z;
          weights[i] = weightFn(vTmp);
        }
        bikeFlexCables.push({ mesh: ch, posAttr, origPos, wrapCoords, weights, wrapToCh });
        dynamicNodes.add(ch);
      };
      if (config.isBike && pendingBikeFlexSpecs.length) {
        orientedWrapper.updateMatrixWorld(true);
        const invWrapFlex = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
        for (const fc of pendingBikeFlexSpecs) {
          registerBikeFlexCable(fc.mesh, invWrapFlex, fc.weightFn);
        }
        pendingBikeFlexSpecs = [];
      }
      // Register modular Garage Removable Parts & Upgrades BEFORE static batching so every part toggles individually!
      if (state.isGarageCustomizable) {
        orientedWrapper.updateMatrixWorld(true);
        const invWrapParts = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
        const partV = new THREE.Vector3();
        const getAncName = (o) => {
          let nm = o.name || '';
          const isGeneric = (s) => !s || /^defaultMaterial(?:_\d+)?$/i.test(s);
          if (isGeneric(nm) && o.userData?.origParentName) {
            return o.userData.origParentName;
          }
          let p = o.parent;
          while (p && isGeneric(nm)) {
            if (p.name && p.name !== 'Sketchfab_model' && !p.name.startsWith('DrivableCar')) nm = p.name;
            p = p.parent;
          }
          return nm;
        };
        const clonePartMat = (mat) => {
          const cm = mat.clone();
          cm.userData = { ...(mat.userData || {}), origColor: mat.color ? mat.color.clone() : new THREE.Color('#ffffff'), origMetal: mat.metalness ?? 0.5, origRough: mat.roughness ?? 0.35 };
          glossyMaterials.push(cm);
          return cm;
        };

        if (config.isBike) {
          if (baseCfgId === 'pulsar_150') {
            const pMirrors = new Set(['Object_572', 'Object_574', 'Object_576', 'Object_578', 'Object_166', 'Object_536', 'Object_512', 'Object_518', 'Object_544']);
            const pBack = new Set(['Object_178', 'Object_294', 'Object_482']);
            const pRearFend = new Set(['Object_863', 'Object_869', 'Object_865', 'Object_274', 'Object_276', 'Object_278', 'Object_104', 'Object_951', 'Object_953', 'Object_955', 'Object_957', 'Object_959', 'Object_961', 'Object_963', 'Object_965', 'Object_979', 'Object_981']);
            const pSaree = new Set(['Object_282', 'Object_284', 'Object_286', 'Object_288', 'Object_290']);
            const pVisor = new Set(['Object_82']);
            const pFrontFend = new Set(['Object_1134', 'Object_1168']);
            const pForks = new Set(['Object_134', 'Object_136', 'Object_550']);
            const pIndLens = new Set(['Object_917', 'Object_937', 'Object_957', 'Object_965']);
            const pIndBulbs = new Set(['Object_845', 'Object_941', 'Object_953', 'Object_961']);
            const pBelly = new Set(['Object_234', 'Object_254']);
            const pLowerCables = new Set(['Object_202', 'Object_504', 'Object_506', 'Object_879', 'Object_1124']);
            let exMainMesh = null;
            let pIndLensMat = null;
            let pIndBulbMat = null;
            const pIndBulbMeshes = [];

            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible) return;
              const nm = ch.name || '';
              if (nm === 'Object_582' || nm === 'Object_871') {
                ch.visible = false;
                dynamicNodes.add(ch);
                return;
              }
              if (pLowerCables.has(nm) && ch.geometry?.attributes?.position) {
                let inFront = false;
                let curP = ch.parent;
                while (curP) {
                  if (curP === bikeFrontAssembly) { inFront = true; break; }
                  curP = curP.parent;
                }
                if (!inFront) {
                  registerBikeFlexCable(ch, invWrapParts, (vTmp) => {
                    if (nm === 'Object_202') return THREE.MathUtils.smoothstep(vTmp.y, 0.72, 0.96);
                    if (nm === 'Object_504') {
                      return Math.max(
                        THREE.MathUtils.smoothstep(vTmp.y, 0.855, 0.945),
                        THREE.MathUtils.smoothstep(vTmp.z, 0.345, 0.425),
                      );
                    }
                    if (nm === 'Object_506') {
                      return Math.max(
                        THREE.MathUtils.smoothstep(vTmp.y, 0.805, 0.905),
                        THREE.MathUtils.smoothstep(vTmp.z, 0.345, 0.430),
                      );
                    }
                    if (nm === 'Object_879') return THREE.MathUtils.smoothstep(vTmp.z, 0.325, 0.415);
                    return THREE.MathUtils.smoothstep(vTmp.z, 0.395, 0.485);
                  });
                }
              }
              if (pMirrors.has(nm)) customPartsMap.mirrors.push(ch);
              if (pBack.has(nm)) customPartsMap.backPanel.push(ch);
              if (pRearFend.has(nm)) customPartsMap.rearFender.push(ch);
              if (pSaree.has(nm)) customPartsMap.sareeGuard.push(ch);
              if (pVisor.has(nm)) customPartsMap.visor.push(ch);
              if (pFrontFend.has(nm)) customPartsMap.frontFender.push(ch);
              if (nm === 'Object_106') {
                customPartsMap.exhaustAll.push(ch);
                customPartsMap.exhaustMuff.push(ch);
              }
              if (nm === 'Object_877') exMainMesh = ch;
              if (pForks.has(nm) && ch.material && !Array.isArray(ch.material)) {
                const fm = clonePartMat(ch.material);
                ch.material = fm;
                forkTintMats.push(fm);
                dynamicNodes.add(ch);
              }
              if (nm === 'Object_86' && ch.material && !Array.isArray(ch.material)) {
                const pHlMat = ch.material.clone();
                pHlMat.name = 'Pulsar_Headlight_Glass';
                registerBikeTintMat(bikeHeadlightGlossMats, pHlMat, { isHeadlightLens: true });
                ch.material = pHlMat;
                dynamicNodes.add(ch);
              }
              if (nm === 'Object_88' && ch.material && !Array.isArray(ch.material)) {
                const pHlBezelMat = ch.material.clone();
                pHlBezelMat.name = 'Pulsar_Headlight_Bezel';
                registerBikeTintMat(bikeHeadlightGlossMats, pHlBezelMat);
                ch.material = pHlBezelMat;
                dynamicNodes.add(ch);
              }
              if ((nm === 'Object_78' || nm === 'Object_80' || nm === 'Object_92') && ch.material && !Array.isArray(ch.material)) {
                registerBikeTintMat(bikeHeadlightGlossMats, ch.material);
                dynamicNodes.add(ch);
              }
              if (nm === 'Object_218' && ch.material && !Array.isArray(ch.material)) {
                ch.renderOrder = 2;
                ch.castShadow = false;
                ch.receiveShadow = false;
                dynamicNodes.add(ch);
              }
              if (pIndLens.has(nm) && ch.material && !Array.isArray(ch.material)) {
                if (!pIndLensMat) {
                  pIndLensMat = ch.material.clone();
                  pIndLensMat.name = 'Pulsar_Indicator_Glass';
                  pIndLensMat.color?.set?.('#fff8ec');
                  pIndLensMat.emissive?.set?.('#ffb84d');
                  pIndLensMat.emissiveIntensity = 0.08;
                  pIndLensMat.metalness = 0.05;
                  pIndLensMat.roughness = 0.04;
                  pIndLensMat.clearcoat = 1.0;
                  pIndLensMat.clearcoatRoughness = 0.02;
                  pIndLensMat.envMapIntensity = 1.55;
                  pIndLensMat.transparent = true;
                  pIndLensMat.opacity = 0.36;
                  pIndLensMat.depthWrite = false;
                  pIndLensMat.side = THREE.DoubleSide;
                  registerBikeTintMat(bikeIndicatorGlossMats, pIndLensMat);
                }
                ch.material = pIndLensMat;
                ch.renderOrder = 2;
                ch.castShadow = false;
                ch.receiveShadow = false;
                dynamicNodes.add(ch);
              }
              if (pIndBulbs.has(nm) && ch.material && !Array.isArray(ch.material)) {
                if (!pIndBulbMat) {
                  pIndBulbMat = ch.material.clone();
                  pIndBulbMat.name = 'Pulsar_Indicator_Bulb';
                  pIndBulbMat.color?.set?.('#ff9d00');
                  pIndBulbMat.emissive?.set?.('#ff7300');
                  pIndBulbMat.emissiveIntensity = 0.95;
                  pIndBulbMat.metalness = 0.12;
                  pIndBulbMat.roughness = 0.12;
                  pIndBulbMat.clearcoat = 1.0;
                  pIndBulbMat.clearcoatRoughness = 0.03;
                  pIndBulbMat.side = THREE.DoubleSide;
                  registerBikeTintMat(bikeIndicatorGlossMats, pIndBulbMat, { isIndicatorBulb: true });
                }
                ch.material = pIndBulbMat;
                ch.renderOrder = 1;
                ch.castShadow = false;
                ch.receiveShadow = false;
                pIndBulbMeshes.push(ch);
                dynamicNodes.add(ch);
              }
              if (pBelly.has(nm) && ch.material && !Array.isArray(ch.material)) {
                const am = createBodyMaterial(ch.material, '#b91c1c');
                am.metalness = 0.16;
                am.roughness = 0.14;
                am.clearcoat = 0.96;
                am.clearcoatRoughness = 0.04;
                am.userData.envMapScale = 0.72;
                am.userData.clearcoatCap = 0.96;
                ch.material = am;
                accentMats.push(am);
                paintMaterials.push(am);
                glossyMaterials.push(am);
                dynamicNodes.add(ch);
              }
            });
            if (exMainMesh) {
              customPartsMap.exhaustAll.push(exMainMesh);
              const splitEx = splitMeshByTriangleZones(exMainMesh, invWrapParts, [{
                key: 'exhaust_muff',
                renderOrder: 0,
                material: Array.isArray(exMainMesh.material) ? exMainMesh.material[0] : exMainMesh.material,
                test: (c) => c.z < -0.18,
              }]);
              if (splitEx[0]) {
                customPartsMap.exhaustAll.push(splitEx[0]);
                customPartsMap.exhaustMuff.push(splitEx[0]);
              }
            }
            // Recessed 3D mirror-chrome reflector dishes strictly facing OUTWARD through lens (FrontSide only; solid black BodyBlack shell behind!)
            if (pIndBulbMeshes.length) {
              const pChromeDishMat = new THREE.MeshPhysicalMaterial({
                name: 'Pulsar_Indicator_ChromeDish',
                color: new THREE.Color('#e8eff8'),
                emissive: new THREE.Color('#ffd28a'),
                emissiveIntensity: 0.22,
                metalness: 0.72,
                roughness: 0.14,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                envMapIntensity: 1.65,
                side: THREE.FrontSide,
              });
              pChromeDishMat.userData.envMapScale = 1.15;
              registerBikeTintMat(bikeIndicatorGlossMats, pChromeDishMat);
              const dishGeo = new THREE.CircleGeometry(0.026, 20);
              const bBox = new THREE.Box3();
              const bCenter = new THREE.Vector3();
              const invFrontDish = bikeFrontAssembly ? new THREE.Matrix4().copy(bikeFrontAssembly.matrixWorld).invert() : null;
              for (const bMesh of pIndBulbMeshes) {
                bBox.setFromObject(bMesh);
                const isRearInd = bMesh.name === 'Object_953' || bMesh.name === 'Object_961';
                const targetParent = (!isRearInd && bikeFrontAssembly && invFrontDish) ? bikeFrontAssembly : orientedWrapper;
                bBox.getCenter(bCenter).applyMatrix4(targetParent === bikeFrontAssembly ? invFrontDish : invWrapParts);
                const dish = new THREE.Mesh(dishGeo, pChromeDishMat);
                dish.name = `Pulsar_IndDish_${bMesh.name}`;
                // Oval contour sized strictly inside the 10.6cm x 5.6cm lens rim and 2mm proud of BodyBlack housing wall
                dish.scale.set(1.75, 0.92, 1.0);
                dish.position.set(bCenter.x, bCenter.y, bCenter.z + (isRearInd ? -0.0005 : 0.0005));
                if (isRearInd) dish.rotation.y = Math.PI;
                dish.renderOrder = 0;
                dish.castShadow = false;
                dish.receiveShadow = false;
                targetParent.add(dish);
                dynamicNodes.add(dish);
                if (isRearInd) customPartsMap.rearFender.push(dish);
              }
            }
          } else if (baseCfgId === 'bike_125cc') {
            const bMirrors = new Set(['cube012', 'cylinder026']);
            const bBack = new Set(['plane013', 'cylinder015', 'cylinder016', 'cylinder017', 'cylinder018']);
            const bRearFend = new Set(['plane012', 'plane038', 'cube022']);
            const bSaree = new Set(['plane011']);
            const bVisor = new Set(['cylinder002', 'plane005']);
            const bFrontFend = new Set(['plane002']);
            const bBodyNodes = new Set(['plane001', 'plane013', 'plane002', 'plane008', 'plane006']);
            let b125PaintMat = null;
            let bForkMat = null;
            let bExMesh = null;

            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible) return;
              const nm = getAncName(ch);
              const normNm = nm.replace(/[^a-z0-9]/gi, '').toLowerCase();
              if (normNm === 'plane056') {
                ch.visible = false;
                dynamicNodes.add(ch);
                return;
              }
              if (bMirrors.has(normNm)) customPartsMap.mirrors.push(ch);
              if (bBack.has(normNm)) customPartsMap.backPanel.push(ch);
              if (bRearFend.has(normNm)) customPartsMap.rearFender.push(ch);
              if (bSaree.has(normNm)) customPartsMap.sareeGuard.push(ch);
              if (bVisor.has(normNm)) customPartsMap.visor.push(ch);
              if (bFrontFend.has(normNm)) customPartsMap.frontFender.push(ch);
              if (normNm === 'cylinder023') {
                customPartsMap.exhaustAll.push(ch);
                customPartsMap.exhaustMuff.push(ch);
              }
              if (normNm === 'cylinder022') bExMesh = ch;
              if (bBodyNodes.has(normNm) && ch.material && !Array.isArray(ch.material)) {
                if (!b125PaintMat) {
                  b125PaintMat = createBodyMaterial(ch.material, '#ffffff');
                  b125PaintMat.metalness = 0.16;
                  b125PaintMat.roughness = 0.22;
                  b125PaintMat.clearcoat = 0.96;
                  b125PaintMat.clearcoatRoughness = 0.045;
                  b125PaintMat.userData.envMapScale = 0.80;
                  b125PaintMat.userData.clearcoatCap = 0.96;
                  paintMaterials.push(b125PaintMat);
                  glossyMaterials.push(b125PaintMat);
                }
                ch.material = b125PaintMat;
              }
              if ((normNm === 'cylinder' || normNm === 'cylinder003') && ch.material && !Array.isArray(ch.material)) {
                if (!bForkMat) {
                  bForkMat = clonePartMat(ch.material);
                  forkTintMats.push(bForkMat);
                }
                ch.material = bForkMat;
                dynamicNodes.add(ch);
              }
            });
            if (bExMesh) {
              customPartsMap.exhaustAll.push(bExMesh);
              const splitEx = splitMeshByTriangleZones(bExMesh, invWrapParts, [{
                key: 'exhaust_muff',
                renderOrder: 0,
                material: Array.isArray(bExMesh.material) ? bExMesh.material[0] : bExMesh.material,
                test: (c) => c.z < -0.22,
              }]);
              if (splitEx[0]) {
                customPartsMap.exhaustAll.push(splitEx[0]);
                customPartsMap.exhaustMuff.push(splitEx[0]);
              }
            }
            // Recessed 3D mirror-chrome reflector dishes strictly facing OUTWARD through lens (FrontSide only; solid black BodyBlack shell behind!)
            if (pIndBulbMeshes.length) {
              const pChromeDishMat = new THREE.MeshPhysicalMaterial({
                name: 'Pulsar_Indicator_ChromeDish',
                color: new THREE.Color('#e8eff8'),
                emissive: new THREE.Color('#ffd28a'),
                emissiveIntensity: 0.22,
                metalness: 0.72,
                roughness: 0.14,
                clearcoat: 1.0,
                clearcoatRoughness: 0.03,
                envMapIntensity: 1.65,
                side: THREE.FrontSide,
              });
              pChromeDishMat.userData.envMapScale = 1.15;
              registerBikeTintMat(bikeIndicatorGlossMats, pChromeDishMat);
              const dishGeo = new THREE.CircleGeometry(0.026, 20);
              const bBox = new THREE.Box3();
              const bCenter = new THREE.Vector3();
              const invFrontDish = bikeFrontAssembly ? new THREE.Matrix4().copy(bikeFrontAssembly.matrixWorld).invert() : null;
              for (const bMesh of pIndBulbMeshes) {
                bBox.setFromObject(bMesh);
                const isRearInd = bMesh.name === 'Object_953' || bMesh.name === 'Object_961';
                const targetParent = (!isRearInd && bikeFrontAssembly && invFrontDish) ? bikeFrontAssembly : orientedWrapper;
                bBox.getCenter(bCenter).applyMatrix4(targetParent === bikeFrontAssembly ? invFrontDish : invWrapParts);
                const dish = new THREE.Mesh(dishGeo, pChromeDishMat);
                dish.name = `Pulsar_IndDish_${bMesh.name}`;
                // Oval contour sized strictly inside the 10.6cm x 5.6cm lens rim and 2mm proud of BodyBlack housing wall
                dish.scale.set(1.75, 0.92, 1.0);
                dish.position.set(bCenter.x, bCenter.y, bCenter.z + (isRearInd ? -0.0005 : 0.0005));
                if (isRearInd) dish.rotation.y = Math.PI;
                dish.renderOrder = 0;
                dish.castShadow = false;
                dish.receiveShadow = false;
                targetParent.add(dish);
                dynamicNodes.add(dish);
                if (isRearInd) customPartsMap.rearFender.push(dish);
              }
            }
          } else if (baseCfgId === 'honda_nxr_bros') {
            const splitSrcs = [];
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible) return;
              const mName = (Array.isArray(ch.material) ? ch.material[0]?.name : ch.material?.name) || '';
              if (/Mirror/i.test(mName)) {
                customPartsMap.mirrors.push(ch);
              } else if (/FairingGasTank|PlasticScratch|IndicatorRearLantern|Chrome|ScratchedSteel|FrontSuspension/i.test(mName)) {
                splitSrcs.push({ ch, mName });
              }
            });
            for (const { ch, mName } of splitSrcs) {
              const baseMat = Array.isArray(ch.material) ? ch.material[0] : ch.material;
              const zones = [];
              if (/Chrome|FrontSuspension/i.test(mName)) {
                const fMat = clonePartMat(baseMat);
                forkTintMats.push(fMat);
                zones.push({ key: 'mirrors', renderOrder: 0, material: baseMat, test: (c) => c.y > 1.18 && c.z > 0.14 });
                zones.push({ key: 'forks', renderOrder: 0, material: fMat, test: (c) => c.z > 0.36 && c.y > 0.38 && c.y < 1.00 && Math.abs(c.x) < 0.16 });
              } else if (/FairingGasTank|PlasticScratch/i.test(mName)) {
                zones.push({ key: 'rearFender', renderOrder: 0, material: baseMat, test: (c) => c.z < -0.80 && c.y > 0.48 && c.y < 0.89 });
                zones.push({ key: 'backPanel', renderOrder: 0, material: baseMat, test: (c) => c.z >= -0.78 && c.z < -0.34 && c.y > 0.72 && c.y < 0.96 });
                zones.push({ key: 'frontFender', renderOrder: 0, material: baseMat, test: (c) => c.z > 0.42 && c.y > 0.68 && c.y < 0.87 && Math.abs(c.x) < 0.14 });
                zones.push({ key: 'visor', renderOrder: 0, material: baseMat, test: (c) => c.z > 0.38 && c.y >= 0.87 });
                if (/PlasticScratch/i.test(mName)) {
                  zones.push({ key: 'exhaustMuff', renderOrder: 0, material: baseMat, test: (c) => c.x < -0.05 && c.z < -0.18 && c.y > 0.56 && c.y < 0.93 });
                }
              } else if (/IndicatorRearLantern/i.test(mName)) {
                zones.push({ key: 'rearFender', renderOrder: 0, material: baseMat, test: (c) => c.z < -0.70 });
              } else if (/ScratchedSteel/i.test(mName)) {
                zones.push({ key: 'exhaustMuff', renderOrder: 0, material: baseMat, test: (c) => c.x < -0.04 && c.z < -0.22 && c.y > 0.55 && c.y < 0.92 });
              }
              if (!zones.length) continue;
              const created = splitMeshByTriangleZones(ch, invWrapParts, zones);
              created.forEach((sm, idx) => {
                const zk = zones[idx]?.key;
                if (zk === 'mirrors') customPartsMap.mirrors.push(sm);
                else if (zk === 'rearFender') customPartsMap.rearFender.push(sm);
                else if (zk === 'backPanel') customPartsMap.backPanel.push(sm);
                else if (zk === 'frontFender') customPartsMap.frontFender.push(sm);
                else if (zk === 'visor') customPartsMap.visor.push(sm);
                else if (zk === 'exhaustMuff') {
                  customPartsMap.exhaustAll.push(sm);
                  customPartsMap.exhaustMuff.push(sm);
                } else if (zk === 'forks') dynamicNodes.add(sm);
              });
            }
          } else if (baseCfgId === 'honda_shadow_rs_2010') {
            const splitSrcs = [];
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible) return;
              const mName = (Array.isArray(ch.material) ? ch.material[0]?.name : ch.material?.name) || '';
              if (/^mirrors$/i.test(mName)) {
                customPartsMap.mirrors.push(ch);
              } else if (/^headlight$/i.test(mName) && !Array.isArray(ch.material)) {
                registerBikeTintMat(bikeHeadlightGlossMats, ch.material);
                dynamicNodes.add(ch);
              } else if (/^(Honda_Shadow_RS|chrome|aluminiumdetails|black_plastic|plasticdetails|black_mate|matedetails|brakelight|hondaR|sidereflectors)/i.test(mName)) {
                if (/^sidereflectors$/i.test(mName) && ch.material && !Array.isArray(ch.material)) {
                  const indMat = ch.material.clone();
                  indMat.name = 'Shadow_Indicator_Reflector';
                  registerBikeTintMat(bikeIndicatorGlossMats, indMat);
                  ch.material = indMat;
                  dynamicNodes.add(ch);
                }
                splitSrcs.push({ ch, mName });
              }
            });
            for (const { ch, mName } of splitSrcs) {
              const baseMat = Array.isArray(ch.material) ? ch.material[0] : ch.material;
              if (!baseMat) continue;
              const zones = [];
              if (/^chrome$/i.test(mName)) {
                const fMat = clonePartMat(baseMat);
                forkTintMats.push(fMat);
                zones.push({ key: 'mirrors', renderOrder: 0, material: baseMat, test: (c) => c.y > 1.07 && c.z > 0.12 && Math.abs(c.x) > 0.28 });
                zones.push({ key: 'forks', renderOrder: 0, material: fMat, test: (c) => c.z > 0.42 && c.y > 0.28 && c.y < 0.90 && Math.abs(c.x) < 0.16 });
                zones.push({ key: 'exhaustMuff', renderOrder: 0, material: baseMat, test: (c) => c.x < -0.13 && c.z < -0.50 && c.y > 0.18 && c.y < 0.55 });
                zones.push({ key: 'exhaustAll', renderOrder: 0, material: baseMat, test: (c) => c.x < -0.11 && c.z <= -0.10 && c.z >= -0.50 && c.y > 0.16 && c.y < 0.52 });
              } else if (/^aluminiumdetails$/i.test(mName)) {
                const fMat = clonePartMat(baseMat);
                forkTintMats.push(fMat);
                zones.push({ key: 'forks', renderOrder: 0, material: fMat, test: (c) => c.z > 0.44 && c.y > 0.26 && c.y < 0.90 && Math.abs(c.x) < 0.16 });
              } else if (/^Honda_Shadow_RS/i.test(mName)) {
                zones.push({ key: 'frontFender', renderOrder: 0, material: baseMat, test: (c) => c.z > 0.45 && c.y < 0.72 });
                zones.push({ key: 'rearFender', renderOrder: 0, material: baseMat, test: (c) => c.z < -0.82 && c.y < 0.68 });
              } else if (/^(brakelight|hondaR|sidereflectors)$/i.test(mName)) {
                zones.push({ key: 'rearFender', renderOrder: 0, material: baseMat, test: (c) => c.z < -0.92 && c.y < 0.62 });
              } else if (/^matedetails$/i.test(mName)) {
                zones.push({ key: 'exhaustMuff', renderOrder: 0, material: baseMat, test: (c) => c.x < -0.14 && c.z < -0.55 && c.y < 0.48 });
                zones.push({ key: 'backPanel', renderOrder: 0, material: baseMat, test: (c) => c.z >= -0.45 && c.z < -0.05 && c.y > 0.50 && c.y < 0.78 && Math.abs(c.x) > 0.11 });
              } else if (/^(black_mate|black_plastic|plasticdetails)$/i.test(mName)) {
                zones.push({ key: 'rearFender', renderOrder: 0, material: baseMat, test: (c) => c.z < -0.92 && c.y > 0.45 && c.y < 0.76 });
              }
              if (!zones.length) continue;
              const created = splitMeshByTriangleZones(ch, invWrapParts, zones);
              created.forEach((sm, idx) => {
                const zk = zones[idx]?.key;
                if (zk === 'mirrors') customPartsMap.mirrors.push(sm);
                else if (zk === 'rearFender') customPartsMap.rearFender.push(sm);
                else if (zk === 'backPanel') customPartsMap.backPanel.push(sm);
                else if (zk === 'frontFender') customPartsMap.frontFender.push(sm);
                else if (zk === 'exhaustMuff') {
                  customPartsMap.exhaustAll.push(sm);
                  customPartsMap.exhaustMuff.push(sm);
                } else if (zk === 'exhaustAll') customPartsMap.exhaustAll.push(sm);
                else if (zk === 'forks') dynamicNodes.add(sm);
              });
            }
          } else if (baseCfgId === 'honda_concept_adventure') {
            const splitSrcs = [];
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible || Array.isArray(ch.material)) return;
              const nt = getBikeNodeNormName(ch);
              if (/plane007.*windscreen/.test(nt)) {
                customPartsMap.visor.push(ch);
                return;
              }
              if (/plane003.*beakpaint/.test(nt)) {
                customPartsMap.frontFender.push(ch);
                return;
              }
              if (/plane003|plane004|plane006|plane007/.test(nt)) {
                splitSrcs.push({ ch, nt });
              }
            });
            for (const { ch, nt } of splitSrcs) {
              const baseMat = ch.material;
              if (!baseMat) continue;
              const zones = [];
              if (/plane007/.test(nt)) {
                zones.push({ key: 'mirrors', renderOrder: 0, material: baseMat, test: (c) => c.y > 1.22 && Math.abs(c.x) > 0.18 });
              } else if (/plane003/.test(nt) && !/headlightled/.test(nt)) {
                const fMat = clonePartMat(baseMat);
                forkTintMats.push(fMat);
                zones.push({ key: 'forks', renderOrder: 0, material: fMat, test: (c) => c.z > 0.34 && c.y > 0.28 && c.y < 0.88 && Math.abs(c.x) < 0.16 });
              } else if (/plane004/.test(nt) && !/shroudpaint|taillightled/.test(nt)) {
                zones.push({ key: 'rearFender', renderOrder: 0, material: baseMat, test: (c) => c.z < -0.82 && c.y > 0.48 && c.y < 0.82 });
              } else if (/plane006/.test(nt)) {
                zones.push({ key: 'exhaustMuff', renderOrder: 0, material: baseMat, test: (c) => c.x < -0.14 && c.z < -0.35 && c.y > 0.36 && c.y < 0.68 });
              }
              if (!zones.length) continue;
              const created = splitMeshByTriangleZones(ch, invWrapParts, zones);
              created.forEach((sm, idx) => {
                const zk = zones[idx]?.key;
                if (zk === 'mirrors') customPartsMap.mirrors.push(sm);
                else if (zk === 'rearFender') customPartsMap.rearFender.push(sm);
                else if (zk === 'exhaustMuff') {
                  customPartsMap.exhaustAll.push(sm);
                  customPartsMap.exhaustMuff.push(sm);
                } else if (zk === 'forks') dynamicNodes.add(sm);
              });
            }
          } else if (baseCfgId === 'suzuki_gsxr_600') {
            const gsxSplits = [];
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible || Array.isArray(ch.material)) return;
              const mNm = ch.material.name || '';
              if (/^mat_mirrorview$/i.test(mNm)) {
                customPartsMap.mirrors.push(ch);
              } else if (/^BASE_glass_edge$/i.test(mNm)) {
                customPartsMap.visor.push(ch);
              } else if (/^mat_muffler846_001$/i.test(mNm)) {
                customPartsMap.exhaustAll.push(ch);
                customPartsMap.exhaustMuff.push(ch);
              } else if (/^exmanifold546_546_001$/i.test(mNm)) {
                customPartsMap.exhaustAll.push(ch);
              } else if (/^(mat_cockpit516_001|mat_glass516_001|mat_livery_0_516_001|mat_mechanics516_001)$/i.test(mNm)) {
                gsxSplits.push({ ch, mNm });
              }
            });
            for (const { ch, mNm } of gsxSplits) {
              const baseMat = ch.material;
              if (!baseMat) continue;
              const zones = [];
              if (/^mat_cockpit516_001$/i.test(mNm)) {
                zones.push({ key: 'mirrors', renderOrder: 0, material: baseMat, test: (c) => c.y > 0.92 && Math.abs(c.x) > 0.16 && c.z > 0.45 });
              } else if (/^mat_glass516_001$/i.test(mNm)) {
                const gsxVisorMat = baseMat.clone();
                gsxVisorMat.name = 'GSXR_Visor_Glass';
                glossyMaterials.push(gsxVisorMat);
                const gsxHlGlassMat = baseMat.clone();
                gsxHlGlassMat.name = 'GSXR_Headlight_Glass';
                registerBikeTintMat(bikeHeadlightGlossMats, gsxHlGlassMat);
                zones.push({ key: 'visor', renderOrder: 2, material: gsxVisorMat, test: (c) => c.y > 0.85 && c.z > 0.40 });
                zones.push({ key: 'gsxr_hl_lens', renderOrder: 2, material: gsxHlGlassMat, test: (c) => c.z > 0.40 && c.y <= 0.85 });
              } else if (/^mat_livery_0_516_001$/i.test(mNm)) {
                zones.push({ key: 'frontFender', renderOrder: 0, material: baseMat, test: (c) => c.z > 0.45 && c.y > 0.36 && c.y < 0.65 && Math.abs(c.x) < 0.13 });
                zones.push({ key: 'rearFender', renderOrder: 0, material: baseMat, test: (c) => c.z < -0.75 && c.y < 0.86 });
              } else if (/^mat_mechanics516_001$/i.test(mNm)) {
                const fMat = clonePartMat(baseMat);
                forkTintMats.push(fMat);
                const zFork = (y) => 0.721 - 0.58 * (y - 0.299);
                zones.push({
                  key: 'forks',
                  renderOrder: 0,
                  material: fMat,
                  test: (c) => c.y > 0.25 && c.y < 0.92 && Math.abs(c.x) > 0.045 && Math.abs(c.x) < 0.16 && Math.abs(c.z - zFork(c.y)) < 0.085,
                });
              }
              if (!zones.length) continue;
              const created = splitMeshByTriangleZones(ch, invWrapParts, zones);
              created.forEach((sm, idx) => {
                const zk = zones[idx]?.key;
                if (zk === 'mirrors') customPartsMap.mirrors.push(sm);
                else if (zk === 'visor') customPartsMap.visor.push(sm);
                else if (zk === 'frontFender') customPartsMap.frontFender.push(sm);
                else if (zk === 'rearFender') customPartsMap.rearFender.push(sm);
                else if (zk === 'forks' || zk === 'gsxr_hl_lens') dynamicNodes.add(sm);
              });
            }
          } else if (baseCfgId === 'ktm_dirt_bike') {
            const ktmFenderSplits = [];
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible || Array.isArray(ch.material)) return;
              const mNm = ch.material.name || '';
              const nNm = `${ch.parent?.name || ''}_${ch.name || ''}`;
              if (/ktm_exhaust/i.test(nNm)) {
                customPartsMap.exhaustAll.push(ch);
                if (!/0$/.test(ch.name || '') && /Satin_Titanium|Dark_Metal/i.test(nNm)) {
                  customPartsMap.exhaustMuff.push(ch);
                }
              } else if (/^Titanium$/i.test(mNm)) {
                const fMat = clonePartMat(ch.material);
                forkTintMats.push(fMat);
                ch.material = fMat;
                dynamicNodes.add(ch);
              } else if (/Orange_Plastics|White plastic/i.test(mNm)) {
                ktmFenderSplits.push({ ch, nNm });
              }
            });
            for (const { ch, nNm } of ktmFenderSplits) {
              const baseMat = ch.material;
              if (!baseMat) continue;
              const zones = [];
              if (/ktm_front_steer/i.test(nNm)) {
                zones.push({ key: 'frontFender', renderOrder: 0, material: baseMat, test: (c) => c.z > 0.45 && c.y < 0.92 && Math.abs(c.x) < 0.20 });
              } else if (/ktm_body/i.test(nNm)) {
                zones.push({ key: 'rearFender', renderOrder: 0, material: baseMat, test: (c) => c.z < -0.74 && c.y < 0.93 });
              }
              if (!zones.length) continue;
              const created = splitMeshByTriangleZones(ch, invWrapParts, zones);
              created.forEach((sm, idx) => {
                const zk = zones[idx]?.key;
                if (zk === 'frontFender') customPartsMap.frontFender.push(sm);
                else if (zk === 'rearFender') customPartsMap.rearFender.push(sm);
              });
            }
          }

          bikeScExhaustGroup = createScProjectExhaustMesh(exhaustTipLocal, glossyMaterials);
          bikeScExhaustGroup.visible = false;
          bodyTiltGroup.add(bikeScExhaustGroup);
        } else {
          // Customizable Passenger Cars & SUVs: Exterior Mirrors split + Carbon Aero Kit + Dual Titanium Exhaust
          const wrapBox = new THREE.Box3();
          const doorMeshesSet = new Set();
          for (const d of Object.values(carDoors)) {
            d.pivot?.traverse((o) => { if (o.isMesh) doorMeshesSet.add(o); });
          }
          orientedWrapper.traverse((ch) => {
            if (!ch.isMesh || !ch.visible) return;
            if (riggedWheels.some((w) => {
              let cur = ch;
              while (cur) { if (cur === w.wheelRoot) return true; cur = cur.parent; }
              return false;
            })) return;
            const pa = ch.geometry?.attributes?.position;
            if (!pa) return;
            for (let i = 0; i < pa.count; i += 4) {
              partV.fromBufferAttribute(pa, i).applyMatrix4(ch.matrixWorld).applyMatrix4(invWrapParts);
              wrapBox.expandByPoint(partV);
            }
          });
          if (!wrapBox.isEmpty()) {
            const halfW = Math.max(0.75, (wrapBox.max.x - wrapBox.min.x) * 0.5);
            const lenZ = Math.max(2.5, wrapBox.max.z - wrapBox.min.z);
            const bodyH = Math.max(1.1, wrapBox.max.y - wrapBox.min.y);
            const isSuvBody = bodyH > 1.50;
            const mirMinY = isSuvBody ? 1.03 : 0.76;
            const mirMaxY = Math.min(wrapBox.max.y - 0.12, isSuvBody ? 1.56 : 1.24);
            const mirMinFracX = isSuvBody ? 0.805 : 0.820;
            const mirTipFracX = isSuvBody ? 0.840 : 0.845;
            const mirBoxTmp = new THREE.Box3();
            const mirCtrTmp = new THREE.Vector3();
            const isExteriorMirZone = (c) => Math.abs(c.x) > halfW * mirMinFracX && c.y > mirMinY && c.y < mirMaxY && c.z > 0.16 && c.z < lenZ * 0.24;
            const isStrictMirTipZone = (c) => Math.abs(c.x) > halfW * mirTipFracX && c.y > mirMinY && c.y < mirMaxY && c.z > 0.34 && c.z < 0.78;
            const isInteriorMirNamed = (nmStr, ctr) => /int_mirror|mirror_?middle|room.*mirror|rearview|interior.*mirror|steering/i.test(nmStr) || Math.abs(ctr.x) < halfW * 0.68;

            const mirrorZoneSrcs = [];
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible) return;
              const nm = ch.name || '';
              const mNm = (!Array.isArray(ch.material) ? ch.material?.name : '') || '';
              const combined = `${nm} ${ch.parent?.name || ''} ${mNm}`;
              if (/mirror/i.test(nm) || /mirrorLeft|mirrorRight|RearMirror/i.test(combined)) {
                mirBoxTmp.setFromObject(ch);
                if (!mirBoxTmp.isEmpty()) {
                  mirBoxTmp.applyMatrix4(invWrapParts).getCenter(mirCtrTmp);
                  if (!isInteriorMirNamed(combined, mirCtrTmp) && mirCtrTmp.y > mirMinY * 0.88 && mirCtrTmp.y < mirMaxY + 0.08 && mirCtrTmp.z > 0.10 && mirCtrTmp.z < lenZ * 0.28) {
                    customPartsMap.mirrors.push(ch);
                    return;
                  }
                }
              }
              if (doorMeshesSet.has(ch) || !ch.material || Array.isArray(ch.material)) return;
              if (/tire|rim|caliper|disc|brake|wheel|grill|guril|headlight|taillight/i.test(mNm)) return;
              if (plateMeshes.includes(ch)) return;
              if (/glass|window|light|lamp|amber|lens|clear/i.test(mNm)) {
                mirrorZoneSrcs.push({ ch, tipOnly: true });
                return;
              }
              mirrorZoneSrcs.push({ ch, tipOnly: false });
            });
            for (const { ch, tipOnly } of mirrorZoneSrcs) {
              const splitMir = splitMeshByTriangleZones(ch, invWrapParts, [{
                key: 'mirrors',
                renderOrder: 0,
                material: ch.material,
                test: tipOnly ? isStrictMirTipZone : isExteriorMirZone,
              }]);
              if (splitMir[0]) customPartsMap.mirrors.push(splitMir[0]);
            }
            // Mirror nodes attached inside doors (Corolla / Prius / Sunny / Fortuner / LC300)
            for (const d of Object.values(carDoors)) {
              if (!d.pivot || (d.key !== 'FL' && d.key !== 'FR')) continue;
              const doorSrcs = [];
              d.pivot.traverse((ch) => {
                if (!ch.isMesh || !ch.visible || Array.isArray(ch.material)) return;
                const combined = `${ch.name || ''} ${ch.parent?.name || ''} ${ch.material?.name || ''}`;
                if (/mirror|RearMirror/i.test(combined)) {
                  mirBoxTmp.setFromObject(ch);
                  if (!mirBoxTmp.isEmpty()) {
                    mirBoxTmp.applyMatrix4(invWrapParts).getCenter(mirCtrTmp);
                    if (!isInteriorMirNamed(combined, mirCtrTmp)) {
                      customPartsMap.mirrors.push(ch);
                      return;
                    }
                  }
                }
                const dmNm = ch.material?.name || '';
                const isLens = /glass|window|light|lamp|amber|lens|clear/i.test(dmNm);
                doorSrcs.push({ ch, tipOnly: isLens });
              });
              for (const { ch: dc, tipOnly } of doorSrcs) {
                const splitDoorMir = splitMeshByTriangleZones(dc, invWrapParts, [{
                  key: 'mirrors',
                  renderOrder: 0,
                  material: dc.material,
                  test: tipOnly ? isStrictMirTipZone : isExteriorMirZone,
                }]);
                if (splitDoorMir[0]) customPartsMap.mirrors.push(splitDoorMir[0]);
              }
            }

            carAeroKit = createCarAeroKit(wrapBox, glossyMaterials, accentMats);
            // Measure exact rear trunk/deck surface height at trailing edge for flush spoiler placement
            let deckMaxY = -99;
            let deckZ = wrapBox.min.z + 0.18;
            orientedWrapper.traverse((ch) => {
              if (!ch.isMesh || !ch.visible) return;
              const pa = ch.geometry?.attributes?.position;
              if (!pa) return;
              for (let i = 0; i < pa.count; i += 3) {
                partV.fromBufferAttribute(pa, i).applyMatrix4(ch.matrixWorld).applyMatrix4(invWrapParts);
                if (Math.abs(partV.x) < halfW * 0.45 && partV.z > wrapBox.min.z + 0.06 && partV.z < wrapBox.min.z + 0.35 && partV.y > 0.65) {
                  if (partV.y > deckMaxY) { deckMaxY = partV.y; deckZ = partV.z; }
                }
              }
            });
            if (deckMaxY > 0.65) carAeroKit.reanchorRearDeck(deckMaxY, deckZ);
            bodyTiltGroup.add(carAeroKit.grp);
          }
        }

        for (const list of Object.values(customPartsMap)) {
          for (const m of list) dynamicNodes.add(m);
        }
        for (const m of rearPlateMeshes) dynamicNodes.add(m);
        for (const m of plateMeshes) dynamicNodes.add(m);
        for (const m of bikeLightDynamicMeshes) dynamicNodes.add(m);
      }
      // Deduplicate identical cloned GLB materials + batch static sub-meshes inside steering fork, hinged doors & vehicle body!
      if (!config.isBicycle && !config.isRickshaw) {
        const dynamicMatSet = new Set([
          ...paintMaterials, ...accentMats, ...caliperMats, ...rimMaterials,
          ...drlMats, ...tailMats, ...reverseMats, ...windowTintMats,
          ...forkTintMats, ...bikeHeadlightGlossMats, ...bikeIndicatorGlossMats,
          ...plateRenderMats,
        ]);
        const staticMatDedup = new Map();
        orientedWrapper.traverse((o) => {
          if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
          const m = o.material;
          if (dynamicMatSet.has(m) || m.userData?.keepMaterial) return;
          const isGloss = glossyMaterials.includes(m) ? 1 : 0;
          const sig = [
            m.type,
            m.color?.getHex?.() ?? 0,
            m.emissive?.getHex?.() ?? 0,
            Math.round((m.emissiveIntensity ?? 0) * 100),
            Math.round((m.roughness ?? 0.5) * 100),
            Math.round((m.metalness ?? 0) * 100),
            Math.round((m.opacity ?? 1) * 100),
            m.transparent ? 1 : 0,
            m.depthWrite ? 1 : 0,
            m.side,
            Math.round((m.alphaTest ?? 0) * 100),
            m.vertexColors ? 1 : 0,
            Math.round((m.clearcoat ?? 0) * 100),
            Math.round((m.envMapIntensity ?? 1) * 100),
            m.map?.uuid || '',
            m.map?.repeat ? `${m.map.repeat.x},${m.map.repeat.y}` : '',
            m.normalMap?.uuid || '',
            m.roughnessMap?.uuid || '',
            m.metalnessMap?.uuid || '',
            m.emissiveMap?.uuid || '',
            m.userData?._uvScale ?? m.userData?.uvScale ?? '',
            isGloss,
          ].join('|');
          const hit = staticMatDedup.get(sig);
          if (hit) o.material = hit;
          else staticMatDedup.set(sig, m);
        });
        preBatchStockPlates = prepareVehicleStockPlatesBeforeBatch(orientedWrapper, dynamicNodes);
        if (bikeFrontAssembly) {
          const bikeSteerSkip = new Set();
          if (riggedWheels) {
            for (const bw of riggedWheels) {
              bw.wheelRoot?.traverse?.((o) => { if (o.isMesh) bikeSteerSkip.add(o); });
            }
          }
          for (const list of Object.values(customPartsMap)) {
            for (const m of list) bikeSteerSkip.add(m);
          }
          for (const m of plateMeshes) bikeSteerSkip.add(m);
          for (const m of dynamicNodes) bikeSteerSkip.add(m);
          batchStaticCarMeshes(bikeFrontAssembly, bikeSteerSkip);
          bikeFrontAssembly.traverse((o) => {
            if (o.isMesh) dynamicNodes.add(o);
          });
        }
        const mirrorSkipSet = new Set(customPartsMap.mirrors || []);
        for (const d of Object.values(carDoors)) {
          if (d?.pivot) {
            batchStaticCarMeshes(d.pivot, mirrorSkipSet);
            d.pivot.traverse((o) => {
              if (o.isMesh) dynamicNodes.add(o);
            });
          }
        }
        batchStaticCarMeshes(orientedWrapper, dynamicNodes);
      }

      // Build tight fallback proxy ONLY for 4-wheel+ vehicles at mid-range; bikes & bicycles NEVER use box shadow proxies!
      if (!config.isRickshaw && !config.isBike && !config.isBicycle) {
        shadowProxyMesh = createCarShadowProxy(orientedWrapper);
        orientedWrapper.add(shadowProxyMesh);
      }

      // Attach detailed hollow exhaust muzzles & live bore smoke emitters for all non-bike motorized vehicles (Cars, SUVs, Vans, CNG & Hanif Coach!)
      if (!config.isBike && !config.isRickshaw && Array.isArray(config.exhaustTips) && config.exhaustTips.length) {
        const builtVehEx = createFleetExhaustGroup(config.exhaustTips, glossyMaterials);
        bodyTiltGroup.add(builtVehEx.root);
        stockExhaustGroup = builtVehEx.root;
        stockExhaustEmitters = builtVehEx.emitters;
      }

      exteriorWrapper = orientedWrapper;
      bodyTiltGroup.add(orientedWrapper);
      if (config.isGameReadyBus) {
        builtinCabinUpgrade = createBusCoachInterior(config, {
          orientedWrapper,
          bodyTiltGroup,
          steeringWheel: builtInSteeringWheel,
        });
        if (builtinCabinUpgrade) bodyTiltGroup.add(builtinCabinUpgrade.group);
      } else if (hasDetailedBuiltInInterior && !config.isBike && !config.isRickshaw && !config.isCNG && !config.isEasybike && !config.isTata2515) {
        const activeWheelNode = builtInSteeringWheel || corollaParts?.steeringWheel || null;
        const resolvedDriverX = carDriverRig?.seatAnchor?.position?.x ?? config.driverSideX ?? 0.36;
        builtinCabinUpgrade = createBuiltinCabinUpgrade(config, resolvedDriverX, {
          orientedWrapper,
          bodyTiltGroup,
          carDoors,
          excludeRoot: activeWheelNode,
          steeringWheel: activeWheelNode,
          procWheelVisuals: carDriverRig?.procWheelVisuals || null,
          procColumnGroup: carDriverRig?.procColumnGroup || null,
        });
        if (builtinCabinUpgrade) bodyTiltGroup.add(builtinCabinUpgrade.group);
      }
      if (config.isPoliceUpgrade) {
        const policeBuild = attachBangladeshPoliceHardware(baseCfgId, {
          orientedWrapper,
          bodyTiltGroup,
          carDoors,
          paintMaterials,
          glossyMaterials,
          carShadowMeshes,
          policeStrobeUnits,
          config,
          getAudioCtx: () => { ensureAudio(); return audioCtx; },
          getMasterOut: () => audioCtx?.destination || null,
        });
        if (policeBuild?.policeKitApi) policeKitApi = policeBuild.policeKitApi;
      }
      mountVehicleBrtaPlates();
      registerVehicleStanceWheels();
      if (builtInSteeringWheel) {
        attachGripsToSteeringWheel(builtInSteeringWheel);
      } else if (corollaParts?.steeringWheel) {
        attachGripsToSteeringWheel(corollaParts.steeringWheel);
      }
      if (state.isGarageCustomizable) {
        const rimSetCollect = new Set(rimMaterials);
        const clonedRimBySrc = new Map();
        const wheelNodes = [];
        for (const w of riggedWheels) {
          if (w.spinGroup) wheelNodes.push(w.spinGroup);
          else if (w.wheelRoot) wheelNodes.push(w.wheelRoot);
        }
        if (corollaParts) {
          for (const wn of [corollaParts.wheelFL, corollaParts.wheelFR, corollaParts.wheelRL, corollaParts.wheelRR]) {
            if (wn) wheelNodes.push(wn);
          }
        }
        let sharedBikeRimMat = null;
        let sharedCarWheelRimMat = null;
        const rimBoxTmp = new THREE.Box3();
        const rimSzTmp = new THREE.Vector3();
        const explicitRimSet = new Set((config.rimMats || []).map((n) => String(n).toLowerCase()));
        const explicitTireSet = new Set((config.tireMats || []).map((n) => String(n).toLowerCase()));
        const collectRimsFrom = (obj) => {
          obj.updateMatrixWorld(true);
          const invWheel = new THREE.Matrix4().copy(obj.matrixWorld).invert();
          const meshesToProcess = [];
          obj.traverse((ch) => {
            if (ch.isMesh && ch.material) meshesToProcess.push(ch);
          });
          for (const ch of meshesToProcess) {
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            if (Array.isArray(ch.material)) continue;
            const mm = mats[0];
            if (!mm) continue;
            const mn = (mm.name || '').toLowerCase();
            if (mm.userData?.isBrakeDisc || mm.userData?.isBikeTire || explicitTireSet.has(mn)) continue;
            if (baseCfgId === 'honda_shadow_rs_2010' && mn === 'aluminiumdetails') continue;
            if (baseCfgId === 'honda_concept_adventure' && mn === 'material_bike_005') continue;
            if (/tire|tyre|rubber|brake|disc|disk|caliper|pad|chain|sprocket|rotor|bolt|c_tire/.test(mn)) continue;

            // Combined single-material baked BMW M5 CS wheels ('BMW_M5CSRewardRecycled_2022_Wheel1A_3D_3DWheel1A_Material'): split ONLY central spokes (< 63% radius) before explicitRimSet skip!
            if (!config.isBike && ((mm.map && mn === 'wheel') || mn.includes('3dwheel1a_material'))) {
              if (!sharedCarWheelRimMat) {
                sharedCarWheelRimMat = mm.clone();
                sharedCarWheelRimMat.name = 'CustomCarWheelRimMat';
                const origMetal = Math.max(0.55, mm.metalness ?? 0.55);
                const origRough = Math.min(0.32, mm.roughness ?? 0.28);
                sharedCarWheelRimMat.metalness = origMetal;
                sharedCarWheelRimMat.roughness = origRough;
                sharedCarWheelRimMat.userData = {
                  ...(mm.userData || {}),
                  splitCarSpokeRim: true,
                  origRimColor: mm.color ? mm.color.clone() : new THREE.Color('#ffffff'),
                  origMetalness: origMetal,
                  origRoughness: origRough,
                };
                rimSetCollect.add(sharedCarWheelRimMat);
                rimMaterials.push(sharedCarWheelRimMat);
                glossyMaterials.push(sharedCarWheelRimMat);
              }
              const rCutCar = measuredWheelRadius * 0.63;
              splitMeshByTriangleZones(ch, invWheel, [{
                key: 'car_rim_inner',
                renderOrder: 0,
                material: sharedCarWheelRimMat,
                test: (c) => (c.y * c.y + c.z * c.z) < rCutCar * rCutCar,
              }]);
              continue;
            }

            if (explicitRimSet.size > 0 && !explicitRimSet.has(mn)) continue;
            if (!config.isBike && /^(trim_black|wheel0021.*|wheel1mtl|meshesm8rim001.*|c_202b.*|c_21bk.*|c_11bk.*|c_13rd.*|c_nyuhaku|tx_.*)$/.test(mn)) continue;
            // Skip dark rubber untextured materials (e.g., Corolla 'material' [0.02,0.02,0.02]) while preserving silver alloy 'material' (e.g., Fortuner [0.8,0.8,0.8])
            if (!config.isBike && !mm.map && mn === 'material') {
              const cLum = mm.color ? (mm.color.r + mm.color.g + mm.color.b) / 3 : 0;
              if (cLum < 0.25) continue;
            }
            rimBoxTmp.setFromObject(ch);
            rimBoxTmp.getSize(rimSzTmp);
            if (config.isBike && !mm.userData?.isBikeSpoke && !mm.userData?.isBikeRim && Math.max(rimSzTmp.y, rimSzTmp.z) < 0.27) continue;

            // Baked single-material bikes (125cc): split ONLY central hub/spoke radius (< 46% wheel radius) so black tire bead triangles never turn white!
            if (config.isBike && mn === 'material' && !mm.userData?.isBikeSpoke) {
              if (!sharedBikeRimMat) {
                sharedBikeRimMat = new THREE.MeshStandardMaterial({
                  name: 'CustomBikeRimMat',
                  color: new THREE.Color('#7a8490'),
                  metalness: 0.78,
                  roughness: 0.26,
                  envMapIntensity: 1.25,
                });
                rimSetCollect.add(sharedBikeRimMat);
                rimMaterials.push(sharedBikeRimMat);
                glossyMaterials.push(sharedBikeRimMat);
              }
              const rCut = measuredWheelRadius * 0.46;
              splitMeshByTriangleZones(ch, invWheel, [{
                key: 'rim_inner',
                renderOrder: 0,
                material: sharedBikeRimMat,
                test: (c) => (c.y * c.y + c.z * c.z) < rCut * rCut,
              }]);
              continue;
            }

            if (rimSetCollect.has(mm)) continue;
            if (!config.isBike && explicitRimSet.size === 0 && mm.map && !/rim|alloy|silver|chrome|metallic/.test(mn)) {
              continue;
            }
            if (!/rim|alloy|wheel|metal|silver|chrome|iron|spok|aluminum|wheel.*|.*rim.*/.test(mn) && wheelNodes.length === 0 && !mm.userData?.isBikeSpoke && !explicitRimSet.has(mn)) {
              continue;
            }
            // Clone shared chassis/body materials WITHOUT wiping baked textures (.map) so textured wheels NEVER turn flat white!
            let isolatedMat = mm.userData?.isBikeSpoke ? mm : clonedRimBySrc.get(mm);
            if (!isolatedMat) {
              isolatedMat = mm.clone();
              isolatedMat.userData = {
                ...(mm.userData || {}),
                origRimColor: isolatedMat.color ? isolatedMat.color.clone() : new THREE.Color('#ffffff'),
                origRimMap: isolatedMat.map || null,
              };
              if (!mm.map) {
                isolatedMat.metalness = Math.max(0.76, isolatedMat.metalness ?? 0.8);
                isolatedMat.roughness = Math.min(0.26, isolatedMat.roughness ?? 0.22);
              } else {
                isolatedMat.metalness = Math.max(0.58, isolatedMat.metalness ?? 0.6);
                isolatedMat.roughness = Math.min(0.30, isolatedMat.roughness ?? 0.26);
              }
              if (!config.isBike) {
                isolatedMat.userData.origMetalness = isolatedMat.metalness;
                isolatedMat.userData.origRoughness = isolatedMat.roughness;
              }
              clonedRimBySrc.set(mm, isolatedMat);
              glossyMaterials.push(isolatedMat);
            }
            ch.material = isolatedMat;
            if (!rimSetCollect.has(isolatedMat)) {
              rimSetCollect.add(isolatedMat);
              rimMaterials.push(isolatedMat);
            }
          }
        };
        for (const wn of wheelNodes) collectRimsFrom(wn);
        if (config.isLegacyBMW) {
          const wRims = model.getObjectByName('WHeelsandrims_2');
          if (wRims) collectRimsFrom(wRims);
        }
        for (const rm of rimMaterials) {
          if (rm && !rm.userData?.origRimColor) {
            rm.userData = { ...(rm.userData || {}), origRimColor: rm.color ? rm.color.clone() : new THREE.Color('#ffffff') };
          }
        }
      }
      // Register real silhouette & wheel shadow casters AFTER all rim/part splits complete!
      // For ultra-dense CAD vehicles (>120 submeshes or >180K tris like Alphard/Fortuner/M5), prune tiny bolts/trim
      // from the sun shadow pass and use shadowProxyMesh for shadows if still >180K tris (keeps 100% full Ultra 4K visuals on screen!).
      const realShadowSeen = new Set(carShadowMeshes);
      const rawShadowCandidates = [];
      let rawShadowTris = 0;
      bodyTiltGroup.traverse((ch) => {
        if (!ch.isMesh || ch === shadowProxyMesh || ch === neonUnderglowMesh || realShadowSeen.has(ch)) return;
        const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
        const mNames = mats.map((m) => (m?.name || '').toLowerCase()).join(' ');
        const isTransparentGlass = mats.every((m) => m && (m.transparent || m.userData?.isBikeSpoke || /glass|window|headlight|taillight|indicator|bulb|decal|sprite|shadow/i.test(m.name || '')));
        if (isTransparentGlass) return;
        if (!config.isBike && !config.isBicycle && !config.isRickshaw && !config.isCNG) {
          if (/^(int_|interior|m_int|black_plastic_int|black_rubber_int)|carpet|stitch|headliner|leather|bolster|gauges|console|vent_dark|acnt_int|mirror_glass|plastic_egg|seat_cushion|floor_mat|dash_mat|pedals|speaker/i.test(mNames)) return;
        }
        realShadowSeen.add(ch);
        ch.receiveShadow = true;
        const geo = ch.geometry;
        const triCount = geo ? (geo.index ? geo.index.count / 3 : (geo.attributes?.position?.count || 0) / 3) : 0;
        rawShadowTris += triCount;
        rawShadowCandidates.push({ mesh: ch, tris: triCount });
      });
      if ((rawShadowCandidates.length > 120 || rawShadowTris > 180000) && shadowProxyMesh) {
        // Keep only substantial silhouette submeshes (skip tiny <0.24m bolts/badges) and cap shadow-pass triangles
        const _tmpBox = new THREE.Box3();
        const _tmpSz = new THREE.Vector3();
        let keptTris = 0;
        const keptMeshes = [];
        for (let i = 0; i < rawShadowCandidates.length; i++) {
          const item = rawShadowCandidates[i];
          const geo = item.mesh.geometry;
          if (geo) {
            if (!geo.boundingBox) geo.computeBoundingBox();
            if (geo.boundingBox) {
              _tmpBox.copy(geo.boundingBox).applyMatrix4(item.mesh.matrixWorld);
              _tmpBox.getSize(_tmpSz);
              if (Math.max(_tmpSz.x, _tmpSz.y, _tmpSz.z) < 0.24) continue;
            }
          }
          keptMeshes.push(item.mesh);
          keptTris += item.tris;
        }
        if (keptTris > 180000 || keptMeshes.length > 96) {
          // Use clean silhouette shadowProxyMesh for sun shadow pass (full 1.8M-tri Ultra 4K mesh renders untouched!)
          state._preferProxyShadow = true;
        } else {
          for (let i = 0; i < keptMeshes.length; i++) realShadowMeshes.push(keptMeshes[i]);
        }
      } else {
        for (let i = 0; i < rawShadowCandidates.length; i++) realShadowMeshes.push(rawShadowCandidates[i].mesh);
      }
      syncShadowCasters();
      state.loaded = true;
      state._groundSettled = false;
      clearSpawnPad();
      setQualityMode(currentQuality);
      if (activeEnvMap) setEnvironmentMap(activeEnvMap);
      syncTransform();
      config.onLoaded?.();
    },
    undefined,
    (err) => {
      console.warn(`Could not load car model (${config.name}), attempt ${loadRetryCount + 1}:`, err);
      loadStarted = false;
      if (loadRetryCount < 6) {
        loadRetryCount++;
        const delayMs = Math.min(5000, 1200 * loadRetryCount);
        if (!loadRetryTimer) {
          loadRetryTimer = setTimeout(() => {
            loadRetryTimer = null;
            if (!state.loaded || fallbackBoxGroup) ensureLoaded();
          }, delayMs);
        }
        return;
      }
      loadRetryAfter = performance.now() + 10000; // allow gentle retry if server recovers later
      clearSpawnPad();
      // Only after 6 retries fail, mount a temporary compact fallback (still replaced automatically if ensureLoaded succeeds later!)
      if (!exteriorWrapper) {
        const fbGroup = new THREE.Group();
        const fbW = config.isBike ? 0.42 : (config.width || 1.85);
        const fbL = config.isBike ? 1.85 : (config.targetLength || 4.35);
        const bodyMat = new THREE.MeshStandardMaterial({ color: paintPresets[0]?.hex || '#cbd5e1', roughness: 0.28, metalness: 0.45 });
        const glassMat = new THREE.MeshStandardMaterial({ color: 0x162432, roughness: 0.12, metalness: 0.35 });
        const lowerMesh = new THREE.Mesh(new THREE.BoxGeometry(fbW, config.isBike ? 0.48 : 0.62, fbL), bodyMat);
        lowerMesh.position.y = config.isBike ? 0.42 : 0.56;
        const cabinMesh = new THREE.Mesh(new THREE.BoxGeometry(fbW * 0.86, config.isBike ? 0.32 : 0.52, fbL * 0.46), glassMat);
        cabinMesh.position.set(0, config.isBike ? 0.80 : 1.08, -fbL * 0.05);
        fbGroup.add(lowerMesh, cabinMesh);
        fallbackBoxGroup = fbGroup;
        exteriorWrapper = fbGroup;
        bodyTiltGroup.add(fbGroup);
        syncTransform();
      }
    },
  );
  }
  syncTransform();
  if (!config.deferLoad) ensureLoaded();

  const steerAxisY = new THREE.Vector3(0, 1, 0);
  const steerDeltaQ = new THREE.Quaternion();

  function applyDoorPose(door) {
    if (!door || !door.pivot) return;
    const amt = THREE.MathUtils.clamp(door.current, 0, 1);
    if (door.sliding) {
      const popOut = Math.min(1, amt * 3.5) * 0.11;
      door.pivot.position.set(
        door.restPos.x + door.side * popOut,
        door.restPos.y,
        door.restPos.z - amt * 0.80,
      );
    } else {
      door.pivot.rotation.y = door.side * amt * 1.10;
    }
  }

  function setDriverDoorOpen(amount) {
    if (amount === null || amount === undefined) {
      driverDoorOverride = null;
      return;
    }
    const clamped = THREE.MathUtils.clamp(amount, 0, 1);
    driverDoorOverride = clamped;
    if (carDoors.FL) {
      carDoors.FL.current = clamped;
      carDoors.FL.target = clamped > 0.05 ? 1 : 0;
      applyDoorPose(carDoors.FL);
    }
    if (clamped <= 0.001) driverDoorOverride = null;
  }

  function toggleDoor(key) {
    if (config.isRickshaw) return false;
    const door = carDoors[key];
    if (!door) return false;
    driverDoorOverride = null;
    const nextOpen = door.target < 0.5 ? 1 : 0;
    door.target = nextOpen;
    playDoorSound(nextOpen === 0);
    return nextOpen === 1;
  }

  function toggleAllDoors() {
    if (config.isRickshaw) return false;
    const list = Object.values(carDoors);
    if (!list.length) return false;
    driverDoorOverride = null;
    const anyClosed = list.some((d) => d.target < 0.5);
    const nextTarget = anyClosed ? 1 : 0;
    for (const d of list) d.target = nextTarget;
    playDoorSound(nextTarget === 0);
    return nextTarget === 1;
  }

  function getDoorStates() {
    const out = { FL: false, FR: false, RL: false, RR: false, anyOpen: false, allOpen: false, count: 0 };
    const keysList = ['FL', 'FR', 'RL', 'RR'];
    let openCount = 0;
    for (const k of keysList) {
      if (carDoors[k]) {
        out.count++;
        const isOpen = carDoors[k].target >= 0.5;
        out[k] = isOpen;
        if (isOpen) openCount++;
      }
    }
    out.anyOpen = openCount > 0;
    out.allOpen = out.count > 0 && openCount === out.count;
    return out;
  }

  let appliedWindowTintKey = '';
  function syncWindowTintAppearance(force = false) {
    if (!windowTintMats.length) return;
    const tint = state.garageMods.windowTint || 'stock';
    const nativePovClear = Boolean(state.driving && state.cameraMode === 'interior' && !cockpitRig);
    const key = `${tint}|${nativePovClear ? 1 : 0}`;
    if (!force && key === appliedWindowTintKey) return;
    appliedWindowTintKey = key;
    for (const m of windowTintMats) {
      if (!m?.userData) continue;
      const origCol = m.userData.origGlassColor;
      const origOp = m.userData.origGlassOpacity ?? 0.34;
      const origMet = m.userData.origGlassMetalness ?? 0.35;
      const origRough = m.userData.origGlassRoughness ?? 0.06;
      const origEnv = m.userData.origGlassEnv ?? 1.85;
      if (nativePovClear) {
        if (origCol) m.color?.copy?.(origCol);
        m.opacity = Math.min(origOp, 0.12);
        m.metalness = 0.08;
        m.roughness = origRough;
        m.envMapIntensity = 0.8;
      } else if (tint === 'light') {
        m.color?.set?.('#0f172a');
        m.opacity = 0.56;
        m.metalness = 0.26;
        m.roughness = 0.04;
        m.envMapIntensity = 1.95;
      } else if (tint === 'dark') {
        m.color?.set?.('#070b12');
        m.opacity = 0.78;
        m.metalness = 0.22;
        m.roughness = 0.03;
        m.envMapIntensity = 2.05;
      } else if (tint === 'limo') {
        m.color?.set?.('#030508');
        m.opacity = 0.94;
        m.metalness = 0.16;
        m.roughness = 0.02;
        m.envMapIntensity = 2.25;
      } else {
        if (origCol) m.color?.copy?.(origCol);
        m.opacity = origOp;
        m.metalness = origMet;
        m.roughness = origRough;
        m.envMapIntensity = origEnv;
      }
      m.needsUpdate = true;
    }
  }

  function syncInteriorVisibility() {
    const inInterior = Boolean(state.driving && state.cameraMode === 'interior' && cockpitRig);
    if (cockpitRig) cockpitRig.group.visible = inInterior;
    if (exteriorWrapper) exteriorWrapper.visible = !inInterior;
    if (builtinCabinUpgrade) {
      builtinCabinUpgrade.group.visible = Boolean(cabinVisibleInRange || state.driving);
    }
    syncWindowTintAppearance();
  }

  function getInteriorCameraPose(outEye, outLook) {
    if (config.isGameReadyBus) {
      root.updateMatrixWorld(true);
      if (state.rideSeat === 'passenger' && busSeatAnchors.length) {
        const bSeat = busSeatAnchors[state.passengerSeatIndex % busSeatAnchors.length];
        bSeat.eye.getWorldPosition(outEye);
        bSeat.look.getWorldPosition(outLook);
      } else {
        outEye.set(-0.66, 1.82, 4.46);
        outLook.set(-0.66, 1.54, 9.2);
        bodyTiltGroup.localToWorld(outEye);
        bodyTiltGroup.localToWorld(outLook);
      }
      return true;
    }
    if (config.isCNG) {
      root.updateMatrixWorld(true);
      if (state.rideSeat === 'passenger') {
        outEye.set(-0.04, 1.38, -0.34);
        outLook.set(0.0, 1.18, 4.8);
      } else {
        outEye.set(0.0, 1.43, 0.18);
        outLook.set(0.0, 0.94, 1.55);
      }
      bodyTiltGroup.localToWorld(outEye);
      bodyTiltGroup.localToWorld(outLook);
      return true;
    }
    if (config.isEasybike) {
      root.updateMatrixWorld(true);
      outEye.set(0.0, 1.40, 0.12);
      outLook.set(0.0, 1.04, 1.60);
      bodyTiltGroup.localToWorld(outEye);
      bodyTiltGroup.localToWorld(outLook);
      return true;
    }
    if (config.isTata2515) {
      root.updateMatrixWorld(true);
      outEye.set(-0.58, 2.18, 3.04);
      outLook.set(-0.58, 1.76, 7.2);
      bodyTiltGroup.localToWorld(outEye);
      bodyTiltGroup.localToWorld(outLook);
      return true;
    }
    if (baseCfgId === 'nissan_sunny') {
      root.updateMatrixWorld(true);
      outEye.set(0.361, 1.06, 0.02);
      outLook.set(0.361, 0.74, 3.3);
      bodyTiltGroup.localToWorld(outEye);
      bodyTiltGroup.localToWorld(outLook);
      return true;
    }
    if (config.isGameReadyCorolla || config.isGameReadyPrius) {
      root.updateMatrixWorld(true);
      const ex = config.isGameReadyPrius ? 0.357 : 0.395;
      const ey = config.isGameReadyPrius ? 1.15 : 1.13;
      const ez = config.isGameReadyPrius ? 0.03 : 0.01;
      const lookDrop = config.isGameReadyPrius ? 0.32 : 0.48;
      const lookZ = config.isGameReadyPrius ? 3.3 : 3.1;
      outEye.set(ex, ey, ez);
      outLook.set(ex, ey - lookDrop, lookZ);
      bodyTiltGroup.localToWorld(outEye);
      bodyTiltGroup.localToWorld(outLook);
      return true;
    }
    if (config.isPoliceUpgrade || baseCfgId === 'toyota_fortuner' || baseCfgId === 'toyota_land_cruiser') {
      root.updateMatrixWorld(true);
      const pPoses = {
        bd_police_escort_suv: { ex: -0.375, ey: 1.43, ez: 0.04, ly: 0.98, lz: 3.2 },
        toyota_fortuner:      { ex: -0.375, ey: 1.43, ez: 0.04, ly: 0.98, lz: 3.2 },
        bd_police_white_suv:  { ex: -0.375, ey: 1.24, ez: 0.00, ly: 0.96, lz: 3.3 },
        bd_police_prado_vip:  { ex:  0.421, ey: 1.46, ez: 0.02, ly: 1.01, lz: 3.2 },
        toyota_land_cruiser:  { ex:  0.421, ey: 1.46, ez: 0.02, ly: 1.01, lz: 3.2 },
      };
      const pp = pPoses[baseCfgId];
      if (pp) {
        outEye.set(pp.ex, pp.ey, pp.ez);
        outLook.set(pp.ex, pp.ly, pp.lz);
        bodyTiltGroup.localToWorld(outEye);
        bodyTiltGroup.localToWorld(outLook);
        return true;
      }
    }
    if (
      baseCfgId === 'bmw_m3'
      || baseCfgId === 'bmw_m5_cs'
      || baseCfgId === 'bmw_m4_csl'
      || baseCfgId === 'bmw_m8_widebody'
      || baseCfgId === 'audi_r8_v10'
      || baseCfgId === 'audi_quattro_s1'
      || baseCfgId === 'audi_r15_tdi'
      || baseCfgId === 'honda_civic_type_r'
      || baseCfgId === 'honda_crv_2026'
      || baseCfgId === 'honda_vezel_rs'
      || baseCfgId === 'toyota_alphard'
      || baseCfgId === 'toyota_hiace'
      || baseCfgId === 'toyota_townace'
    ) {
      root.updateMatrixWorld(true);
      const poses = {
        bmw_m3: { ex: 0.341, ey: 1.05, ez: 0.00, ly: 0.61, lz: 3.1 },
        bmw_m5_cs: { ex: 0.391, ey: 1.12, ez: -0.02, ly: 0.68, lz: 3.1 },
        bmw_m4_csl: { ex: 0.403, ey: 1.12, ez: -0.04, ly: 0.80, lz: 3.4 },
        bmw_m8_widebody: { ex: 0.39, ey: 0.99, ez: -0.09, ly: 0.44, lz: 3.0 },
        audi_r8_v10: { ex: 0.348, ey: 0.99, ez: -0.02, ly: 0.54, lz: 3.1 },
        audi_quattro_s1: { ex: 0.288, ey: 1.02, ez: -0.10, ly: 0.70, lz: 3.2 },
        audi_r15_tdi: { ex: 0.185, ey: 0.94, ez: 0.12, ly: 0.65, lz: 3.5 },
        honda_civic_type_r: { ex: -0.361, ey: 1.08, ez: -0.05, ly: 0.64, lz: 3.1 },
        honda_crv_2026: { ex: -0.375, ey: 1.24, ez: -0.02, ly: 1.02, lz: 3.4 },
        honda_vezel_rs: { ex: -0.345, ey: 1.22, ez: -0.04, ly: 0.88, lz: 3.3 },
        toyota_alphard: { ex: -0.384, ey: 1.40, ez: 0.20, ly: 0.85, lz: 3.2 },
        toyota_hiace: { ex: 0.36, ey: 1.46, ez: 0.84, ly: 1.08, lz: 4.1 },
        toyota_townace: { ex: -0.39, ey: 1.39, ez: 0.30, ly: 1.02, lz: 3.8 },
      };
      const cp = poses[baseCfgId];
      outEye.set(cp.ex, cp.ey, cp.ez);
      outLook.set(cp.ex, cp.ly, cp.lz);
      bodyTiltGroup.localToWorld(outEye);
      bodyTiltGroup.localToWorld(outLook);
      return true;
    }
    if (!cockpitRig) return false;
    root.updateMatrixWorld(true);
    outEye.copy(cockpitRig.getEyeLocal());
    outLook.copy(cockpitRig.getLookLocal());
    bodyTiltGroup.localToWorld(outEye);
    bodyTiltGroup.localToWorld(outLook);
    return true;
  }

  const anchorCache = {
    saddle: new THREE.Vector3(),
    passengerSeat: new THREE.Vector3(),
    passengerFootL: new THREE.Vector3(),
    passengerFootR: new THREE.Vector3(),
    passengerYawOffset: 0,
    passengerSeatIndex: 0,
    passengerSeatLabel: '',
    pedalL: new THREE.Vector3(),
    pedalR: new THREE.Vector3(),
    gripL: new THREE.Vector3(),
    gripR: new THREE.Vector3(),
    kickstandTip: new THREE.Vector3(),
    hasKickstandTip: false,
  };

  const carDriverAnchorCache = {
    seat: new THREE.Vector3(),
    footL: new THREE.Vector3(),
    footR: new THREE.Vector3(),
    wheelCenter: new THREE.Vector3(),
    wheelAxis: new THREE.Vector3(0, 0.34, 0.94),
    gripL: new THREE.Vector3(),
    gripR: new THREE.Vector3(),
    kickstandTip: new THREE.Vector3(),
    hasKickstandTip: false,
  };

  function getCarDriverAnchors() {
    if (!carDriverRig) return null;
    root.updateMatrixWorld(true);
    if (config.isBus && state.rideSeat === 'passenger' && busSeatAnchors.length) {
      const bSeat = busSeatAnchors[state.passengerSeatIndex % busSeatAnchors.length];
      bSeat.seat.getWorldPosition(carDriverAnchorCache.seat);
      bSeat.footL.getWorldPosition(carDriverAnchorCache.footL);
      bSeat.footR.getWorldPosition(carDriverAnchorCache.footR);
      carDriverAnchorCache.isPassenger = true;
      carDriverAnchorCache.seatLabel = bSeat.label;
      carDriverAnchorCache.seatSide = BUS_PASSENGER_SEAT_SPECS[state.passengerSeatIndex % BUS_PASSENGER_SEAT_SPECS.length].x >= 0 ? 1 : -1;
      carDriverAnchorCache.hasKickstandTip = false;
      carDriverAnchorCache.isHandlebar = false;
      return carDriverAnchorCache;
    }
    carDriverAnchorCache.isPassenger = false;
    if (cockpitRig && state.cameraMode === 'interior') {
      cockpitRig.seatAnchor.getWorldPosition(carDriverAnchorCache.seat);
      cockpitRig.footL.getWorldPosition(carDriverAnchorCache.footL);
      cockpitRig.footR.getWorldPosition(carDriverAnchorCache.footR);
      cockpitRig.wheelCenter.getWorldPosition(carDriverAnchorCache.wheelCenter);
      cockpitRig.gripL.getWorldPosition(carDriverAnchorCache.gripL);
      cockpitRig.gripR.getWorldPosition(carDriverAnchorCache.gripR);
      carDriverAnchorCache.wheelAxis.set(0, Math.sin(0.36), Math.cos(0.36)).transformDirection(bodyTiltGroup.matrixWorld).normalize();
      carDriverAnchorCache.hasKickstandTip = false;
      carDriverAnchorCache.isHandlebar = false;
      return carDriverAnchorCache;
    }
    carDriverRig.seatAnchor.getWorldPosition(carDriverAnchorCache.seat);
    carDriverRig.footL.getWorldPosition(carDriverAnchorCache.footL);
    carDriverRig.footR.getWorldPosition(carDriverAnchorCache.footR);
    carDriverRig.wheelCenter.getWorldPosition(carDriverAnchorCache.wheelCenter);
    const activeWNode = carDriverRig.activeWheelNode || carDriverRig.wheelSpin;
    if (activeWNode) {
      carDriverAnchorCache.wheelAxis.set(0, 0, carDriverRig.activeWheelAxisSign || 1).transformDirection(activeWNode.matrixWorld).normalize();
    } else {
      carDriverAnchorCache.wheelAxis.set(0, 0.34, 0.94).transformDirection(bodyTiltGroup.matrixWorld).normalize();
    }
    if (cngParts?.gripL && cngParts?.gripR) {
      cngParts.gripL.getWorldPosition(carDriverAnchorCache.gripL);
      cngParts.gripR.getWorldPosition(carDriverAnchorCache.gripR);
      if (cngParts.handlebar) cngParts.handlebar.getWorldPosition(carDriverAnchorCache.wheelCenter);
    } else if (easybikeParts?.gripL && easybikeParts?.gripR) {
      easybikeParts.gripL.getWorldPosition(carDriverAnchorCache.gripL);
      easybikeParts.gripR.getWorldPosition(carDriverAnchorCache.gripR);
      if (easybikeParts.frontSteer) easybikeParts.frontSteer.getWorldPosition(carDriverAnchorCache.wheelCenter);
    } else {
      carDriverRig.gripL.getWorldPosition(carDriverAnchorCache.gripL);
      carDriverRig.gripR.getWorldPosition(carDriverAnchorCache.gripR);
    }
    carDriverAnchorCache.hasKickstandTip = false;
    carDriverAnchorCache.isHandlebar = Boolean(config.isCNG || config.isEasybike);
    return carDriverAnchorCache;
  }

  function getBikeRiderAnchors() {
    if (!bikeDriverRig) return null;
    root.updateMatrixWorld(true);
    bikeDriverRig.seatAnchor.getWorldPosition(carDriverAnchorCache.seat);
    bikeDriverRig.footL.getWorldPosition(carDriverAnchorCache.footL);
    bikeDriverRig.footR.getWorldPosition(carDriverAnchorCache.footR);
    bikeDriverRig.gripL.getWorldPosition(carDriverAnchorCache.gripL);
    bikeDriverRig.gripR.getWorldPosition(carDriverAnchorCache.gripR);
    if (bikeKickstandTipAnchor) {
      bikeKickstandTipAnchor.getWorldPosition(carDriverAnchorCache.kickstandTip);
      carDriverAnchorCache.hasKickstandTip = true;
    } else {
      carDriverAnchorCache.hasKickstandTip = false;
    }
    return carDriverAnchorCache;
  }

  function getBikePovCameraPose(outEye, outLook) {
    if (!bikeDriverRig) return false;
    root.updateMatrixWorld(true);
    outEye.copy(bikeDriverRig.povEyeLocal);
    outLook.copy(bikeDriverRig.povLookLocal);
    bodyTiltGroup.localToWorld(outEye);
    bodyTiltGroup.localToWorld(outLook);
    return true;
  }

  const rickTmpSaddle = new THREE.Vector3();
  const rickTmpGripL = new THREE.Vector3();
  const rickTmpGripR = new THREE.Vector3();
  const rickTmpPass = new THREE.Vector3();
  function getRickshawPovCameraPose(outEye, outLook) {
    if (!rickshawParts) return false;
    root.updateMatrixWorld(true);
    if (state.rideSeat === 'passenger') {
      if (config.isVan && rickshawParts.vanSeats?.length) {
        const idx = ((state.passengerSeatIndex % rickshawParts.vanSeats.length) + rickshawParts.vanSeats.length) % rickshawParts.vanSeats.length;
        rickshawParts.vanSeats[idx].seat.getWorldPosition(rickTmpPass);
      } else if (rickshawParts.passengerAnchor) {
        rickshawParts.passengerAnchor.getWorldPosition(rickTmpPass);
      } else {
        return false;
      }
      bodyTiltGroup.worldToLocal(rickTmpPass);
      outEye.set(rickTmpPass.x, rickTmpPass.y + 0.54, rickTmpPass.z + 0.14);
      outLook.set(rickTmpPass.x * 0.45, rickTmpPass.y + 0.34, rickTmpPass.z + 4.8);
      bodyTiltGroup.localToWorld(outEye);
      bodyTiltGroup.localToWorld(outLook);
      return true;
    }
    if (!rickshawParts.saddleAnchor || !rickshawParts.gripAnchorL || !rickshawParts.gripAnchorR) return false;
    rickshawParts.saddleAnchor.getWorldPosition(rickTmpSaddle);
    rickshawParts.gripAnchorL.getWorldPosition(rickTmpGripL);
    rickshawParts.gripAnchorR.getWorldPosition(rickTmpGripR);
    bodyTiltGroup.worldToLocal(rickTmpSaddle);
    bodyTiltGroup.worldToLocal(rickTmpGripL);
    bodyTiltGroup.worldToLocal(rickTmpGripR);
    const gripMidY = 0.5 * (rickTmpGripL.y + rickTmpGripR.y);
    const gripMidZ = 0.5 * (rickTmpGripL.z + rickTmpGripR.z);
    outEye.set(0, rickTmpSaddle.y + (config.isBicycle ? 0.47 : 0.50), rickTmpSaddle.z + (config.isBicycle ? 0.16 : 0.19));
    outLook.set(0, gripMidY - 0.08, gripMidZ + (config.isBicycle ? 1.35 : 1.55));
    bodyTiltGroup.localToWorld(outEye);
    bodyTiltGroup.localToWorld(outLook);
    return true;
  }

  const tmpVanSeatPos = new THREE.Vector3();
  function findNearestVanSeatIndex(worldPos) {
    if (!config.isVan || !rickshawParts?.vanSeats?.length || !worldPos) return 0;
    root.updateMatrixWorld(true);
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < rickshawParts.vanSeats.length; i++) {
      rickshawParts.vanSeats[i].seat.getWorldPosition(tmpVanSeatPos);
      const dx = worldPos.x - tmpVanSeatPos.x;
      const dz = worldPos.z - tmpVanSeatPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function getVanSeatPose(seatIdx = state.passengerSeatIndex) {
    if (!config.isVan || !rickshawParts?.vanSeats?.length) return null;
    root.updateMatrixWorld(true);
    const idx = ((seatIdx % 4) + 4) % 4;
    const s = rickshawParts.vanSeats[idx];
    const seatPos = new THREE.Vector3();
    const dismountPos = new THREE.Vector3();
    s.seat.getWorldPosition(seatPos);
    s.dismount.getWorldPosition(dismountPos);
    return {
      index: idx,
      id: s.id,
      label: s.label,
      yawOffset: s.yawOffset,
      seatPos,
      dismountPos,
    };
  }

  function getRickshawAnchors() {
    if (!rickshawParts) return null;
    root.updateMatrixWorld(true);
    rickshawParts.saddleAnchor.getWorldPosition(anchorCache.saddle);
    if (config.isVan && rickshawParts.vanSeats?.length) {
      const idx = ((state.passengerSeatIndex % rickshawParts.vanSeats.length) + rickshawParts.vanSeats.length) % rickshawParts.vanSeats.length;
      const s = rickshawParts.vanSeats[idx];
      s.seat.getWorldPosition(anchorCache.passengerSeat);
      s.footL.getWorldPosition(anchorCache.passengerFootL);
      s.footR.getWorldPosition(anchorCache.passengerFootR);
      anchorCache.passengerYawOffset = s.yawOffset;
      anchorCache.passengerSeatIndex = idx;
      anchorCache.passengerSeatLabel = s.label;
    } else {
      rickshawParts.passengerAnchor.getWorldPosition(anchorCache.passengerSeat);
      if (rickshawParts.passengerFootL) rickshawParts.passengerFootL.getWorldPosition(anchorCache.passengerFootL);
      if (rickshawParts.passengerFootR) rickshawParts.passengerFootR.getWorldPosition(anchorCache.passengerFootR);
      anchorCache.passengerYawOffset = 0;
      anchorCache.passengerSeatIndex = 0;
      anchorCache.passengerSeatLabel = '';
    }
    if (rickshawParts.pedalFootL) rickshawParts.pedalFootL.getWorldPosition(anchorCache.pedalL);
    if (rickshawParts.pedalFootR) rickshawParts.pedalFootR.getWorldPosition(anchorCache.pedalR);
    if (rickshawParts.gripAnchorL) rickshawParts.gripAnchorL.getWorldPosition(anchorCache.gripL);
    if (rickshawParts.gripAnchorR) rickshawParts.gripAnchorR.getWorldPosition(anchorCache.gripR);
    if (config.isBicycle && rickshawParts.kickstandTipAnchor) {
      rickshawParts.kickstandTipAnchor.getWorldPosition(anchorCache.kickstandTip);
      anchorCache.hasKickstandTip = true;
    } else {
      anchorCache.hasKickstandTip = false;
    }
    return anchorCache;
  }

  const chainPt = new THREE.Vector3();
  const chainTan = new THREE.Vector3();

  function registerVehicleStanceWheels() {
    if (config.isRickshaw || config.isBicycle) return;
    stanceWheels.length = 0;
    bodyTiltGroup.updateMatrixWorld(true);
    const bOriginW = new THREE.Vector3(0, 0, 0).applyMatrix4(bodyTiltGroup.matrixWorld);
    const bPlusXW = new THREE.Vector3(1, 0, 0).applyMatrix4(bodyTiltGroup.matrixWorld);
    const bPlusYW = new THREE.Vector3(0, 1, 0).applyMatrix4(bodyTiltGroup.matrixWorld);
    const bPlusZW = new THREE.Vector3(0, 0, 1).applyMatrix4(bodyTiltGroup.matrixWorld);
    const invMatTmp = new THREE.Matrix4();
    const wWorldTmp = new THREE.Vector3();
    const wBodyTmp = new THREE.Vector3();
    const oLocTmp = new THREE.Vector3();

    const getBasisInNode = (targetNode) => {
      invMatTmp.copy(targetNode.matrixWorld).invert();
      oLocTmp.copy(bOriginW).applyMatrix4(invMatTmp);
      return {
        xPerMeter: bPlusXW.clone().applyMatrix4(invMatTmp).sub(oLocTmp),
        yPerMeter: bPlusYW.clone().applyMatrix4(invMatTmp).sub(oLocTmp),
        zPerMeter: bPlusZW.clone().applyMatrix4(invMatTmp).sub(oLocTmp),
      };
    };

    const addStanceWheel = (offsetPivot, spinNode, isFront) => {
      if (!offsetPivot || !spinNode || !spinNode.parent) return null;
      spinNode.getWorldPosition(wWorldTmp);
      wBodyTmp.copy(wWorldTmp);
      bodyTiltGroup.worldToLocal(wBodyTmp);
      const sideSign = wBodyTmp.x >= 0 ? 1 : -1;

      const camberParent = spinNode.parent;
      const camberPivot = new THREE.Group();
      camberPivot.name = 'StanceCamberPivot';
      camberPivot.position.copy(spinNode.position);
      spinNode.position.set(0, 0, 0);
      camberParent.add(camberPivot);
      camberPivot.add(spinNode);
      camberPivot.updateMatrixWorld(true);

      const effectiveOffsetPivot = offsetPivot === spinNode ? camberPivot : offsetPivot;
      const offsetBasis = effectiveOffsetPivot.parent
        ? getBasisInNode(effectiveOffsetPivot.parent)
        : getBasisInNode(bodyTiltGroup);
      const camberBasis = getBasisInNode(camberParent);

      const upC = camberBasis.yPerMeter.clone().normalize();
      const xC = camberBasis.xPerMeter.clone().normalize();
      const inwardC = xC.clone().multiplyScalar(-sideSign).normalize();
      let camberAxisLocal = upC.clone().cross(inwardC);
      if (camberAxisLocal.lengthSq() < 1e-6) {
        camberAxisLocal.copy(camberBasis.zPerMeter).normalize().multiplyScalar(sideSign);
      } else {
        camberAxisLocal.normalize();
      }

      const ax = Math.abs(xC.x);
      const ay = Math.abs(xC.y);
      const az = Math.abs(xC.z);
      const axleAxisKey = ax >= ay && ax >= az ? 'x' : (ay >= az ? 'y' : 'z');

      const entry = {
        offsetPivot: effectiveOffsetPivot,
        camberPivot,
        isFront: Boolean(isFront),
        sideSign,
        bodyLocalPos: wBodyTmp.clone(),
        restPos: effectiveOffsetPivot.position.clone(),
        restQuat: camberPivot.quaternion.clone(),
        restScale: camberPivot.scale.clone(),
        outwardPerMeter: offsetBasis.xPerMeter.clone().multiplyScalar(sideSign),
        upPerMeter: offsetBasis.yPerMeter.clone(),
        fwdPerMeter: offsetBasis.zPerMeter.clone(),
        camberAxisLocal,
        axleAxisKey,
      };
      stanceWheels.push(entry);
      return entry;
    };

    if (corollaParts) {
      addStanceWheel(corollaParts.wheelFLSteer || corollaParts.wheelFL, corollaParts.wheelFL, true);
      addStanceWheel(corollaParts.wheelFRSteer || corollaParts.wheelFR, corollaParts.wheelFR, true);
      addStanceWheel(corollaParts.wheelRL, corollaParts.wheelRL, false);
      addStanceWheel(corollaParts.wheelRR, corollaParts.wheelRR, false);
    } else if (busParts) {
      addStanceWheel(busParts.wheelFLSteer || busParts.wheelFL, busParts.wheelFL, true);
      addStanceWheel(busParts.wheelFRSteer || busParts.wheelFR, busParts.wheelFR, true);
      addStanceWheel(busParts.wheelRL, busParts.wheelRL, false);
      addStanceWheel(busParts.wheelRR, busParts.wheelRR, false);
    } else if (tataTruckApi?.wheels) {
      const tw = tataTruckApi.wheels;
      addStanceWheel(tw.flSteer || tw.fl, tw.fl, true);
      addStanceWheel(tw.frSteer || tw.fr, tw.fr, true);
      addStanceWheel(tw.rl1, tw.rl1, false);
      addStanceWheel(tw.rr1, tw.rr1, false);
      addStanceWheel(tw.rl2, tw.rl2, false);
      addStanceWheel(tw.rr2, tw.rr2, false);
    } else if (cngParts) {
      addStanceWheel(cngParts.wheelFront, cngParts.wheelFront, true);
      addStanceWheel(cngParts.wheelRearL, cngParts.wheelRearL, false);
      addStanceWheel(cngParts.wheelRearR, cngParts.wheelRearR, false);
    } else if (easybikeParts) {
      addStanceWheel(easybikeParts.wheelFront, easybikeParts.wheelFront, true);
      addStanceWheel(easybikeParts.wheelRearL, easybikeParts.wheelRearL, false);
      addStanceWheel(easybikeParts.wheelRearR, easybikeParts.wheelRearR, false);
    } else {
      for (const w of riggedWheels) {
        addStanceWheel(w.wheelRoot, w.spinGroup, w.isFront);
      }
    }
    if (config.isBike && stanceWheels.length >= 2) {
      const fw = stanceWheels.find((s) => s.isFront);
      const rw = stanceWheels.find((s) => !s.isFront);
      if (fw && rw) {
        bikeRearDirZ = rw.bodyLocalPos.z >= fw.bodyLocalPos.z ? 1 : -1;
      }
    }
  }

  const camberQuatTmp = new THREE.Quaternion();
  function syncStanceWheels(stanceDrop, suspBodyLift = 0, dynPitch = 0, dynRoll = 0) {
    if (!stanceWheels.length) return;
    const camberTier = state.isGarageCustomizable ? (state.garageMods.camberTier || 0) : 0;
    const groundOffset = typeof config.groundOffset === 'number' ? Math.max(0.001, config.groundOffset) : 0.001;
    const sinTerrainPitch = Math.sin(state.terrainPitch || 0);
    const sinTerrainRoll = Math.sin(state.terrainRoll || 0);
    const hasCornerTerrain = Boolean(state._wheelTerrainInit);
    if (config.isBike) {
      const rearStretch = camberTier === 1 ? 0.062 : (camberTier === 2 ? 0.125 : 0);
      const frontWide = camberTier === 1 ? 1.12 : (camberTier === 2 ? 1.24 : 1.0);
      const rearWide = camberTier === 1 ? 1.32 : (camberTier === 2 ? 1.64 : 1.0);
      const sinBikePitch = Math.sin(dynPitch);
      for (let i = 0; i < stanceWheels.length; i++) {
        const sw = stanceWheels[i];
        const stretchSigned = sw.isFront ? 0 : (bikeRearDirZ * rearStretch);
        const cornerIdx = sw.isFront ? 0 : 2;
        const cornerY = hasCornerTerrain ? state.wheelTargetY[cornerIdx] : 0;
        const rigidTerrainY = state.pos.y - sw.bodyLocalPos.z * sinTerrainPitch;
        const cornerTerrainUp = hasCornerTerrain ? THREE.MathUtils.clamp((cornerY + groundOffset) - rigidTerrainY, -0.012, 0.016) : 0;
        const wheelBump = hasCornerTerrain ? THREE.MathUtils.clamp(state.wheelBumpOffset[cornerIdx] || 0, -0.008, 0.012) : 0;
        // When real telescopic front fork slider or pivoting rear swingarm is active, syncTransform() already
        // drives exact mechanical travel (front along steerRakeAxis, rear on swingarm arc) — zero double-movement!
        const bikeSusp = sw.isFront ? (state.frontSuspOffset || 0) : (state.rearSuspOffset || 0);
        const chassisCounterUp = -suspBodyLift + sw.bodyLocalPos.z * sinBikePitch;
        const skipBikeWheelVert = (sw.isFront && bikeFrontForkSliderGroup) || (!sw.isFront && bikeRearSwingarmPivot);
        const bikeWheelUp = skipBikeWheelVert
          ? 0
          : THREE.MathUtils.clamp(chassisCounterUp + cornerTerrainUp * 0.35 + wheelBump * 0.35 - bikeSusp * 0.25, -0.008, 0.024);
        const applyStanceDrop = skipBikeWheelVert ? 0 : stanceDrop;
        sw.offsetPivot.position
          .copy(sw.restPos)
          .addScaledVector(sw.upPerMeter, applyStanceDrop + bikeWheelUp)
          .addScaledVector(sw.fwdPerMeter, stretchSigned);
        sw.camberPivot.quaternion.copy(sw.restQuat);
        sw.camberPivot.scale.copy(sw.restScale);
        sw.camberPivot.scale[sw.axleAxisKey] *= sw.isFront ? frontWide : rearWide;
      }
      return;
    }
    const camberRad = camberTier === 1 ? 0.075 : (camberTier === 2 ? 0.168 : 0);
    const trackOut = camberTier === 1 ? 0.036 : (camberTier === 2 ? 0.068 : 0);
    const tireWide = camberTier === 1 ? 1.10 : (camberTier === 2 ? 1.22 : 1.0);
    const halfTireW = 0.108 * tireWide;
    const camberLift = camberRad > 0
      ? Math.max(0, measuredWheelRadius * (Math.cos(camberRad) - 1) + halfTireW * Math.sin(camberRad))
      : 0;
    const isSportCar = Boolean(config.isBMW || /audi_|civic_type_r/i.test(config.id || ''));
    const isHeavyTall = Boolean(
      config.isBus || config.isTata2515
      || /alphard|fortuner|land_cruiser|prado|crv|vezel|escort_suv|white_suv|hiace|townace|tata|hanif/i.test(config.id || ''),
    );
    const maxComp = Math.min(measuredWheelRadius * 0.44, isHeavyTall ? 0.165 : (isSportCar ? 0.125 : 0.145));
    const minDroop = -Math.min(measuredWheelRadius * 0.36, isHeavyTall ? 0.135 : 0.105);
    const sinPitch = Math.sin(dynPitch);
    const sinRoll = Math.sin(dynRoll);
    for (let i = 0; i < stanceWheels.length; i++) {
      const sw = stanceWheels[i];
      let cornerTerrainUp = 0;
      let wheelBump = 0;
      if (hasCornerTerrain) {
        const isCenterFront = sw.isFront && Math.abs(sw.bodyLocalPos.x) < 0.18;
        const cornerY = isCenterFront
          ? (state.wheelTargetY[0] + state.wheelTargetY[1]) * 0.5
          : state.wheelTargetY[sw.isFront ? (sw.sideSign >= 0 ? 0 : 1) : (sw.sideSign >= 0 ? 2 : 3)];
        wheelBump = isCenterFront
          ? (state.wheelBumpOffset[0] + state.wheelBumpOffset[1]) * 0.5
          : (state.wheelBumpOffset[sw.isFront ? (sw.sideSign >= 0 ? 0 : 1) : (sw.sideSign >= 0 ? 2 : 3)] || 0);
        const rigidTerrainY = state.pos.y - sw.bodyLocalPos.z * sinTerrainPitch + sw.bodyLocalPos.x * sinTerrainRoll;
        cornerTerrainUp = (cornerY + groundOffset) - rigidTerrainY;
      }
      // Counter-articulate each wheel vertically so tires absorb curbs cleanly & stay planted on uneven ground
      const dynCounterUp = -suspBodyLift + sw.bodyLocalPos.z * sinPitch - sw.bodyLocalPos.x * sinRoll;
      const wheelCounterUp = THREE.MathUtils.clamp(
        dynCounterUp + cornerTerrainUp + wheelBump,
        minDroop,
        maxComp,
      );
      const totalWheelLift = stanceDrop + camberLift + wheelCounterUp;
      sw.offsetPivot.position
        .copy(sw.restPos)
        .addScaledVector(sw.upPerMeter, totalWheelLift)
        .addScaledVector(sw.outwardPerMeter, trackOut);
      if (camberRad > 0) {
        camberQuatTmp.setFromAxisAngle(sw.camberAxisLocal, camberRad);
        sw.camberPivot.quaternion.copy(sw.restQuat).multiply(camberQuatTmp);
      } else {
        sw.camberPivot.quaternion.copy(sw.restQuat);
      }
      sw.camberPivot.scale.copy(sw.restScale);
      sw.camberPivot.scale[sw.axleAxisKey] *= tireWide;
    }
  }

  function syncTransform() {
    root.position.copy(state.pos);
    root.rotation.y = state.heading;
    const ks = state.hasKickstand ? THREE.MathUtils.clamp(state.kickstandDeploy || 0, 0, 1) : 0;
    const stanceDrop = state.isGarageCustomizable
      ? (config.isBike
        ? (state.garageMods.stanceTier === 1 ? 0.024 : (state.garageMods.stanceTier === 2 ? 0.044 : 0))
        : (state.garageMods.stanceTier === 1 ? 0.034 : (state.garageMods.stanceTier === 2 ? 0.062 : 0)))
      : 0;
    // Realistic parked kickstand lean onto LEFT +X kickstand side (~12.7 deg stock, reduced proportionally when lowered)
    const stanceLeanScale = (config.isBike && stanceDrop > 0) ? Math.max(0.56, 1.0 - stanceDrop * 6.5) : 1.0;
    const parkedLeanRoll = config.isBicycle ? (-0.105 * ks) : (config.isBike ? (-0.222 * ks * stanceLeanScale) : 0);
    const totalRoll = state.roll + parkedLeanRoll;
    const dynRoll = totalRoll - state.terrainRoll;
    const isTwoWheeler = Boolean(config.isBike || config.isBicycle);
    // Keep 4-wheel cars flush on the ground (only 2-wheelers need subtle tire-profile contact lift when leaning)
    const minSafeTwoWheelY = isTwoWheeler
      ? ((1 - Math.cos(dynRoll)) * (config.isBicycle ? 0.018 : 0.036) + Math.abs(Math.sin(dynRoll)) * (config.isBicycle ? 0.003 : 0.010))
      : 0;
    const bikeRideLift = (config.isBike && typeof config.bikeRideLift === 'number') ? config.bikeRideLift : 0;
    const rawHeave = config.isBike
      ? THREE.MathUtils.clamp(state.suspHeave * 0.92 + state.frontSuspOffset * 0.45 + state.rearSuspOffset * 0.55 + (state.riderSag || 0), -0.068, 0.032)
      : ((config.isRickshaw || config.isBicycle) ? 0 : state.suspHeave);
    const isCarTilt = !config.isBike && !config.isBicycle && !config.isRickshaw && !config.isCNG && !config.isEasybike;
    const suspBodyLift = isCarTilt
      ? THREE.MathUtils.clamp(rawHeave, -0.045, 0.038)
      : (config.isBike ? (minSafeTwoWheelY + bikeRideLift + rawHeave) : (config.isBicycle ? minSafeTwoWheelY : THREE.MathUtils.clamp(rawHeave, -0.022, 0.020)));
    const tiltBodyY = suspBodyLift - stanceDrop;
    bodyTiltGroup.position.y = tiltBodyY;
    bodyTiltGroup.rotation.x = state.pitch;
    bodyTiltGroup.rotation.z = totalRoll;
    contactShadowPivot.rotation.set(state.terrainPitch || 0, 0, state.terrainRoll || 0);
    contactShadowPivot.position.y = Math.min(0, state.suspHeave * 0.35);
    if (contactShadow.material) {
      const airGap = Math.max(0, state.pos.y - (state.lastGroundY ?? state.pos.y) - 0.05);
      contactShadow.material.opacity = contactShadowBaseOpacity * Math.max(0, 1 - airGap * 1.8);
    }
    if (bikeKickstandPivot) {
      if (bikeNativeKickstandNode && bikeKickstandPivot === bikeNativeKickstandNode) {
        const parkRz = 0.08 * stanceLeanScale;
        const pivotWorldY = tiltBodyY + 0.138 * Math.sin(totalRoll) + 0.420 * Math.cos(totalRoll);
        const cosNet = Math.max(0.25, Math.cos(totalRoll + parkRz));
        const cosTarget = THREE.MathUtils.clamp((pivotWorldY + 0.156 * Math.sin(totalRoll + parkRz) - 0.006) / (0.413 * cosNet), 0.25, 0.995);
        const deployRx = Math.acos(cosTarget);
        bikeKickstandPivot.rotation.set(
          THREE.MathUtils.lerp(1.48, deployRx, ks),
          THREE.MathUtils.lerp(-0.05, 0.0, ks),
          THREE.MathUtils.lerp(0.02, parkRz, ks),
        );
      } else {
        // Exact closed-form angle so kickstand footpad bottom meets asphalt cleanly at y ≈ 0 across stock & lowered stances
        const ksAz = 0.452 * stanceLeanScale;
        const pivotWorldY = tiltBodyY + 0.088 * Math.sin(totalRoll) + 0.310 * Math.cos(totalRoll);
        const cosNet = Math.max(0.25, Math.cos(totalRoll + ksAz));
        const sinTarget = THREE.MathUtils.clamp(((0.005 - pivotWorldY) / cosNet - 0.002) / 0.347, -0.995, -0.25);
        const deployAngleX = -Math.PI - Math.asin(sinTarget);
        bikeKickstandPivot.rotation.x = deployAngleX * ks;
        bikeKickstandPivot.rotation.z = ksAz * ks;
        if (bikeKickstandPad) {
          bikeKickstandPad.rotation.set(-deployAngleX * ks, 0, -(0.23 * stanceLeanScale) * ks);
        }
      }
    }
    if (contactShadow) {
      contactShadow.rotation.x = -Math.PI * 0.5 + state.terrainPitch;
      contactShadow.rotation.y = -state.terrainRoll;
      contactShadow.position.y = Math.max(0.012, 0.012 + Math.abs(Math.sin(state.terrainPitch)) * 0.12);
    }
    if (carDriverRig) {
      const usingSynthCockpit = Boolean(cockpitRig && state.cameraMode === 'interior');
      carDriverRig.rigGroup.visible = (state.driving && !usingSynthCockpit) || state.aiDriving;
      carDriverRig.wheelSpin.rotation.z = -state.steerAngle * 2.35;
    }
    if (builtInSteeringWheel) {
      builtInSteeringWheel.rotation.z = state.steerAngle * 2.35 * builtInSteeringSign;
    }
    const bikeSteerRad = state.steerAngle * 0.95;
    const rakeAxis = bikeFrontAssembly?.userData?.steerRakeAxis;
    if (bikeDriverRig) {
      if (rakeAxis) bikeDriverRig.steerPivot.quaternion.setFromAxisAngle(rakeAxis, bikeSteerRad);
      else bikeDriverRig.steerPivot.rotation.y = bikeSteerRad;
    }
    if (bikeFrontAssembly) {
      if (rakeAxis) bikeFrontAssembly.quaternion.setFromAxisAngle(rakeAxis, bikeSteerRad);
      else bikeFrontAssembly.rotation.y = bikeSteerRad;
    }
    // REAL ZERO-GAP TELESCOPIC FRONT FORK + PIVOTING REAR SWINGARM + TWIN NITROX GAS SHOCK LINKAGES!
    // Keeps both tires flush on road/footpaths/curbs while visibly telescoping front forks & pivoting rear swingarm/coils!
    if (bikeFrontForkSliderGroup || bikeRearSwingarmPivot) {
      const groundOffsetNow = typeof config.groundOffset === 'number' ? Math.max(0.001, config.groundOffset) : 0.001;
      const hasTerrain = Boolean(state._wheelTerrainInit);
      const sinTerrP = Math.sin(state.terrainPitch || 0);
      const sinDynP = Math.sin(state.dynPitch || 0);
      const chassisLiftRel = tiltBodyY - minSafeTwoWheelY;
      // Subtle organic road-surface play when riding fast (0 at standstill) so plush suspension feels alive
      const speedRoadRipple = (state.grounded && Math.abs(state.speed) > 2.2)
        ? Math.sin((state.wheelSpin || 0) * 0.85) * Math.min(0.0045, Math.abs(state.speed) * 0.00028)
        : 0;

      if (bikeFrontForkSliderGroup) {
        const forkAxis = bikeFrontForkSliderGroup.userData.forkSlideAxis || rakeAxis || _pfUp;
        const frontZ = bikeFrontWheelZLocal;
        const frontTerrainStep = hasTerrain
          ? THREE.MathUtils.clamp((state.wheelTargetY[0] + groundOffsetNow) - (state.pos.y - frontZ * sinTerrP), -0.045, 0.095)
          : 0;
        const frontBumpY = hasTerrain ? THREE.MathUtils.clamp(state.wheelBumpOffset?.[0] || 0, -0.025, 0.065) : 0;
        // Counter chassis ride height + pitch dive + live footpath/curb step height + dynamic fork compression!
        const frontRelY = THREE.MathUtils.clamp(
          -chassisLiftRel
          + frontZ * sinDynP
          + frontTerrainStep * 0.85
          + frontBumpY * 0.82
          - (state.frontSuspOffset || 0) * 0.35
          + speedRoadRipple,
          -0.062,
          0.115,
        );
        const forkStroke = frontRelY / Math.max(0.65, forkAxis.y);
        bikeFrontForkSliderGroup.position.copy(forkAxis).multiplyScalar(forkStroke);
        if (bikeFrontForkDeformers.length && (lastBikeFrontStroke === null || Math.abs(forkStroke - lastBikeFrontStroke) > 0.0004)) {
          lastBikeFrontStroke = forkStroke;
          for (let dIdx = 0; dIdx < bikeFrontForkDeformers.length; dIdx++) {
            const d = bikeFrontForkDeformers[dIdx];
            const posAttr = d.posAttr;
            const idx = d.idx;
            const base = d.base;
            const wts = d.weights;
            const dx = d.dirX * forkStroke;
            const dy = d.dirY * forkStroke;
            const dz = d.dirZ * forkStroke;
            for (let k = 0; k < idx.length; k++) {
              const w = wts[k];
              const bi = k * 3;
              posAttr.setXYZ(idx[k], base[bi] + dx * w, base[bi + 1] + dy * w, base[bi + 2] + dz * w);
            }
            posAttr.needsUpdate = true;
          }
        }
      }

      if (bikeRearSwingarmPivot) {
        const rearZ = bikeRearWheelZLocal;
        const rearTerrainStep = hasTerrain
          ? THREE.MathUtils.clamp((state.wheelTargetY[2] + groundOffsetNow) - (state.pos.y - rearZ * sinTerrP), -0.045, 0.095)
          : 0;
        const rearBumpY = hasTerrain ? THREE.MathUtils.clamp(state.wheelBumpOffset?.[2] || 0, -0.025, 0.065) : 0;
        const rearRelY = THREE.MathUtils.clamp(
          -chassisLiftRel
          + rearZ * sinDynP
          + rearTerrainStep * 0.85
          + rearBumpY * 0.82
          - (state.rearSuspOffset || 0) * 0.35
          - speedRoadRipple * 0.8,
          -0.062,
          0.115,
        );
        // Positive rotation.x swings negative-Z rear axle UP (+Y); negative rotation.x drops rear axle DOWN (-Y)
        const swingAngle = Math.asin(THREE.MathUtils.clamp(rearRelY / Math.max(0.28, bikeRearSwingarmArmLen), -0.34, 0.34));
        bikeRearSwingarmPivot.rotation.x = swingAngle;
        if (bikeRearSwingDeformers.length && (lastBikeRearSwingAngle === null || Math.abs(swingAngle - lastBikeRearSwingAngle) > 0.0004)) {
          lastBikeRearSwingAngle = swingAngle;
          const cA = Math.cos(swingAngle) - 1.0;
          const sA = Math.sin(swingAngle);
          for (let dIdx = 0; dIdx < bikeRearSwingDeformers.length; dIdx++) {
            const d = bikeRearSwingDeformers[dIdx];
            const posAttr = d.posAttr;
            const idx = d.idx;
            const base = d.base;
            const rel = d.relYZ;
            const wts = d.weights;
            const yLX = d.yLX, yLY = d.yLY, yLZ = d.yLZ;
            const zLX = d.zLX, zLY = d.zLY, zLZ = d.zLZ;
            for (let k = 0; k < idx.length; k++) {
              const w = wts[k];
              const bi = k * 3;
              const ri = k * 2;
              const ry = rel[ri];
              const rz = rel[ri + 1];
              const dYw = (ry * cA - rz * sA) * w;
              const dZw = (ry * sA + rz * cA) * w;
              posAttr.setXYZ(
                idx[k],
                base[bi] + dYw * yLX + dZw * zLX,
                base[bi + 1] + dYw * yLY + dZw * zLY,
                base[bi + 2] + dYw * yLZ + dZw * zLZ,
              );
            }
            posAttr.needsUpdate = true;
          }
        }

        // Solve exact live top-eye <-> moving-swingarm-eye geometry for both Twin Nitrox Gas Shocks (ZERO GAP!)
        if (bikeRearShockLinkages.length) {
          const cA = Math.cos(swingAngle);
          const sA = Math.sin(swingAngle);
          for (let i = 0; i < bikeRearShockLinkages.length; i++) {
            const lk = bikeRearShockLinkages[i];
            const by = lk.pivotY + lk.botRelY * cA - lk.botRelZ * sA;
            const bz = lk.pivotZ + lk.botRelY * sA + lk.botRelZ * cA;
            _shockLiveBot.set(lk.botX, by, bz);
            _shockLiveDir.subVectors(_shockLiveBot, lk.topPos);
            const liveLen = Math.max(0.14, _shockLiveDir.length());
            _shockLiveDir.divideScalar(liveLen);
            _shockLiveQuat.setFromUnitVectors(_shockNegY, _shockLiveDir);
            lk.upperPivot.quaternion.copy(_shockLiveQuat);
            lk.springGroup.scale.y = THREE.MathUtils.clamp(liveLen / lk.restLen, 0.62, 1.24);
            lk.lowerPivot.position.copy(_shockLiveBot);
            lk.lowerPivot.quaternion.copy(_shockLiveQuat);
          }
        }
      }
    }
    if (bikeFlexCables.length && (lastBikeFlexSteer === null || Math.abs(bikeSteerRad - lastBikeFlexSteer) > 0.0005)) {
      lastBikeFlexSteer = bikeSteerRad;
      const piv = bikeFrontAssembly?.position || _pfZero;
      const ax = rakeAxis || _pfUp;
      for (let c = 0; c < bikeFlexCables.length; c++) {
        const fc = bikeFlexCables[c];
        const { posAttr, origPos, wrapCoords, weights, wrapToCh } = fc;
        if (Math.abs(bikeSteerRad) < 0.001) {
          posAttr.array.set(origPos);
        } else {
          for (let i = 0; i < weights.length; i++) {
            const w = weights[i];
            if (w <= 0.001) {
              posAttr.setXYZ(i, origPos[i * 3], origPos[i * 3 + 1], origPos[i * 3 + 2]);
              continue;
            }
            _pfV.set(wrapCoords[i * 3] - piv.x, wrapCoords[i * 3 + 1] - piv.y, wrapCoords[i * 3 + 2] - piv.z);
            _pfQ.setFromAxisAngle(ax, bikeSteerRad * w);
            _pfV.applyQuaternion(_pfQ);
            _pfV.x += piv.x;
            _pfV.y += piv.y;
            _pfV.z += piv.z;
            _pfV.applyMatrix4(wrapToCh);
            posAttr.setXYZ(i, _pfV.x, _pfV.y, _pfV.z);
          }
        }
        posAttr.needsUpdate = true;
      }
    }
    syncPooledHeadlights();
    for (const d of Object.values(carDoors)) {
      applyDoorPose(d);
    }
    syncInteriorVisibility();
    if (cockpitRig && cockpitRig.group.visible) {
      cockpitRig.update(state);
    }
    if (builtinCabinUpgrade && builtinCabinUpgrade.group.visible) {
      builtinCabinUpgrade.update(state);
    }

    if (rickshawParts) {
      if (config.isBicycle && rickshawParts.kickstandPivot) {
        // Nearly straight vertical downward stance on LEFT (+X) side with rubber foot touching asphalt flush (y ≈ 0.00)!
        rickshawParts.kickstandPivot.rotation.x = -1.00 * ks;
        rickshawParts.kickstandPivot.rotation.z = 0.65 * ks;
      }
      if (rickshawParts.saddleMeshes?.length) {
        const hideSaddle = Boolean(state.driving && state.rideSeat === 'driver' && (state.standingBlend || 0) < 0.25);
        for (let i = 0; i < rickshawParts.saddleMeshes.length; i++) {
          rickshawParts.saddleMeshes[i].visible = !hideSaddle;
        }
      }
      if (rickshawParts.steering && rickshawParts.steerRestQ) {
        steerDeltaQ.setFromAxisAngle(steerAxisY, state.steerAngle * (config.isBicycle ? 0.78 : (config.isVan ? 1.0 : 1.15)));
        rickshawParts.steering.quaternion.copy(rickshawParts.steerRestQ).multiply(steerDeltaQ);
      }
      if (rickshawParts.wheelFront) rickshawParts.wheelFront.rotation.x = state.wheelSpin;
      if (rickshawParts.wheelRear) rickshawParts.wheelRear.rotation.x = state.wheelSpin;
      if (rickshawParts.wheelRearL) rickshawParts.wheelRearL.rotation.x = state.wheelSpin;
      if (rickshawParts.wheelRearR) rickshawParts.wheelRearR.rotation.x = state.wheelSpin;
      if (rickshawParts.rearSprocket) rickshawParts.rearSprocket.rotation.x = state.wheelSpin;
      if (rickshawParts.crank) rickshawParts.crank.rotation.x = state.pedalPhase;
      if (rickshawParts.pedalL) rickshawParts.pedalL.rotation.x = -state.pedalPhase;
      if (rickshawParts.pedalR) rickshawParts.pedalR.rotation.x = -state.pedalPhase;
      if (rickshawParts.chainLinks && rickshawParts.chainCurve) {
        const n = rickshawParts.chainLinks.length;
        const advance = (state.pedalPhase * (config.isBicycle ? 0.096 : (config.isVan ? 0.094 : 0.092))) / rickshawParts.chainLength;
        for (let i = 0; i < n; i++) {
          let u = (i / n + advance) % 1;
          if (u < 0) u += 1;
          rickshawParts.chainCurve.getPointAt(u, chainPt);
          rickshawParts.chainCurve.getTangentAt(u, chainTan);
          const lnk = rickshawParts.chainLinks[i];
          lnk.position.copy(chainPt);
          lnk.rotation.x = Math.atan2(-chainTan.y, chainTan.z);
        }
      }
      return;
    }

    if (tataTruckApi) {
      const w = tataTruckApi.wheels;
      for (const wn of ['fl', 'fr', 'rl1', 'rr1', 'rl2', 'rr2']) {
        if (w[wn]) w[wn].rotation.x = state.wheelSpin;
      }
      if (w.flSteer) w.flSteer.rotation.y = state.steerAngle;
      if (w.frSteer) w.frSteer.rotation.y = state.steerAngle;
      if (tataTruckApi.steeringWheel) tataTruckApi.steeringWheel.rotation.z = -state.steerAngle * 2.35;
      if (state.driving && tataTruckApi.updateCluster) {
        tataTruckApi.updateCluster(Math.abs(state.speed || 0) * 3.6, state.rpm || 720, state.gear || 'N');
      }
      if (carDoors.FL?.pivot) carDoors.FL.pivot.rotation.y = carDoors.FL.current * carDoors.FL.openSign;
      if (carDoors.FR?.pivot) carDoors.FR.pivot.rotation.y = carDoors.FR.current * carDoors.FR.openSign;
      tataTruckApi.applyLights({
        headlights: state.headlightsMode > 0,
        highBeam: state.headlightsMode >= 2,
        brake: state.driving && (state.isBraking || state.speed < -0.05 || state.lastImpactIntensity > 0.08),
        reverse: state.gear === 'R' || state.speed < -0.25,
        indLeft: false,
        indRight: false,
        hazard: false,
        blinkOn: false,
        cabinLight: state.headlightsMode > 0 || state.driving,
      });
      syncStanceWheels(stanceDrop, suspBodyLift, state.dynPitch, dynRoll);
      return;
    }

    syncReverseAndBrakeLights();

    if (cngParts) {
      if (cngParts.frontSteer) cngParts.frontSteer.rotation.y = state.steerAngle;
      if (cngParts.handlebar) cngParts.handlebar.rotation.y = state.steerAngle * 0.95;
      if (cngParts.wheelFront) cngParts.wheelFront.rotation.x = state.wheelSpin;
      if (cngParts.wheelRearL) cngParts.wheelRearL.rotation.x = state.wheelSpin;
      if (cngParts.wheelRearR) cngParts.wheelRearR.rotation.x = state.wheelSpin;
      syncStanceWheels(stanceDrop, suspBodyLift, state.dynPitch, dynRoll);
      return;
    }

    if (easybikeParts) {
      if (easybikeParts.frontSteer) {
        easybikeParts.frontSteer.quaternion.setFromAxisAngle(EASYBIKE_STEER_AXIS, state.steerAngle);
      }
      if (easybikeParts.wheelFront) easybikeParts.wheelFront.rotation.x = state.wheelSpin;
      if (easybikeParts.wheelRearL) easybikeParts.wheelRearL.rotation.x = state.wheelSpin;
      if (easybikeParts.wheelRearR) easybikeParts.wheelRearR.rotation.x = state.wheelSpin;
      syncStanceWheels(stanceDrop, suspBodyLift, state.dynPitch, dynRoll);
      return;
    }

    if (corollaParts) {
      // Spin all 4 wheels + locked lug nuts & Toyota hub logos together
      if (corollaParts.wheelFL) corollaParts.wheelFL.rotation.x = -state.wheelSpin;
      if (corollaParts.wheelFR) corollaParts.wheelFR.rotation.x = -state.wheelSpin;
      if (corollaParts.wheelRL) corollaParts.wheelRL.rotation.x = -state.wheelSpin;
      if (corollaParts.wheelRR) corollaParts.wheelRR.rotation.x = -state.wheelSpin;
      // Steer front wheels & turn the real 3-spoke steering wheel in sync
      if (corollaParts.wheelFLSteer) corollaParts.wheelFLSteer.rotation.y = state.steerAngle;
      if (corollaParts.wheelFRSteer) corollaParts.wheelFRSteer.rotation.y = state.steerAngle;
      if (corollaParts.steeringWheel) {
        corollaParts.steeringWheel.rotation.z = state.steerAngle * 2.35 * (corollaParts.steeringSign ?? 1);
      }
      // Sync workable bulbs (headlights, fog, taillights, brake, reverse, dome, dash)
      const engineOn = Boolean(state.driving || state.aiDriving);
      const hlOn = state.headlightsMode > 0;
      const hlHigh = state.headlightsMode === 2;
      const anyDoorOpen = Object.values(carDoors).some((d) => d.current > 0.06);
      for (const obj of corollaParts.headlights) obj.visible = hlOn;
      for (const obj of corollaParts.fogLights) obj.visible = hlHigh;
      for (const obj of corollaParts.taillights) obj.visible = engineOn || hlOn;
      for (const obj of corollaParts.brakeLights) obj.visible = Boolean(state.isBraking);
      for (const obj of corollaParts.reverseLights) obj.visible = engineOn && (state.gear === 'R' || state.speed < -0.25);
      for (const obj of corollaParts.indLeft) obj.visible = false;
      for (const obj of corollaParts.indRight) obj.visible = false;
      if (corollaParts.dashLight) corollaParts.dashLight.visible = true;
      if (corollaParts.domeLight) corollaParts.domeLight.visible = anyDoorOpen;
      syncStanceWheels(stanceDrop, suspBodyLift, state.dynPitch, dynRoll);
      return;
    }

    if (busParts) {
      if (busParts.wheelFL) busParts.wheelFL.rotation.x = state.wheelSpin;
      if (busParts.wheelFR) busParts.wheelFR.rotation.x = state.wheelSpin;
      if (busParts.wheelRL) busParts.wheelRL.rotation.x = state.wheelSpin;
      if (busParts.wheelRR) busParts.wheelRR.rotation.x = state.wheelSpin;
      if (busParts.wheelFLSteer) busParts.wheelFLSteer.rotation.y = state.steerAngle;
      if (busParts.wheelFRSteer) busParts.wheelFRSteer.rotation.y = state.steerAngle;
      syncStanceWheels(stanceDrop, suspBodyLift, state.dynPitch, dynRoll);
      return;
    }

    for (const w of riggedWheels) {
      if (w.isFront && !w.parentSteers) {
        if (w.steerAxis === 'y') {
          w.wheelRoot.rotation.y = state.steerAngle;
        } else {
          w.wheelRoot.rotation.z = -state.steerAngle;
        }
      }
      w.spinGroup.rotation.x = state.wheelSpin;
    }
    syncStanceWheels(stanceDrop, suspBodyLift, state.dynPitch, dynRoll);
  }

  function applyCarCollisions(houseRef, envRef, allCars = []) {
    const p = state.pos;
    let hitWall = false;

    // 1. Open-World Khulna City bounds (allows driving freely across the entire city & East Rupsha across the bridge!)
    const bounds = envRef?.city?.bounds || envRef?.city?.data?.meta?.bounds || [-985, 2240, -980, 1080];
    if (p.x < bounds[0] + 6) { p.x = bounds[0] + 6; hitWall = true; }
    else if (p.x > bounds[1] - 6) { p.x = bounds[1] - 6; hitWall = true; }
    if (p.z < bounds[2] + 6) { p.z = bounds[2] + 6; hitWall = true; }
    else if (p.z > bounds[3] - 6) { p.z = bounds[3] - 6; hitWall = true; }
    if (envRef?.banglaGarage?.applyCollisions?.(p, state.halfWidth * 0.85, p.y)) {
      hitWall = true;
    }

    // 2. Haji Mohsin Road, Fakir Bari Lane & SK Arshan Alif Tower local zone (leaves North/South Khulna roads open!)
    const inHajiZone = Math.abs(p.x) < 44 && Math.abs(p.z) < 34;
    let onTowerRamp = false;
    if (inHajiZone) {
      const inFakirBariLane = p.z >= 10.65 && p.z <= 13.75;
      const towerGateOpen = Boolean(envRef?.tower?.state?.gateOpen);
      const inTowerRampZ = towerGateOpen && p.z >= 19.3 && p.z <= 22.6;
      const inASBOpenZ = p.z >= 24.0 && p.z <= 26.2;

      const minX = inFakirBariLane ? -39.5 : (inTowerRampZ ? -9.0 : -2.15);
      const maxX = inASBOpenZ ? 5.2 : 2.15;

      if (p.x < minX) {
        p.x = minX;
        hitWall = true;
      } else if (p.x > maxX) {
        p.x = maxX;
        hitWall = true;
      }

      if (p.x < -2.4 && !inTowerRampZ) {
        if (p.z < 11.15) { p.z = 11.15; hitWall = true; }
        else if (p.z > 13.35) { p.z = 13.35; hitWall = true; }
      }
      if (inTowerRampZ && p.x < -2.6) {
        onTowerRamp = true;
        const rampT = THREE.MathUtils.clamp((-2.6 - p.x) / 1.75, 0, 1);
        p.y = 0.01 + rampT * 0.50;
      }
    }

    // 3. Taltola 5-Story House compound collision at TALTOLA_HOUSE_OFFSET
    const lx = p.x - TALTOLA_HOUSE_OFFSET.x;
    const lz = p.z - TALTOLA_HOUSE_OFFSET.z;
    if (Math.abs(lx) < 26 && Math.abs(lz) < 14) {
      const houseGateOpen = Boolean(houseRef?.state?.gateOpen);
      const inHouseGateZ = houseGateOpen && Math.abs(lz) <= 1.5;
      const wallMinX = inHouseGateZ ? 4.35 : 2.10;
      if (lx > wallMinX && lx < 22.0 && Math.abs(lz) < 8.4) {
        p.x = TALTOLA_HOUSE_OFFSET.x + wallMinX;
        hitWall = true;
      }
    }

    // 3b. Altapole Lane Head 6-Story Tower Empty Car Garage & [E] Main Car Gate + Opposite Goli Buildings
    const altGarageRes = envRef?.altapoleTower?.applyCarCollisions?.(p, state);
    if (altGarageRes?.hitWall) hitWall = true;
    const altGoliRes = envRef?.altapoleGoli?.applyCarCollisions?.(p, state);
    if (altGoliRes?.hitWall) hitWall = true;

    // 3c. Solid Landmark & City Building Collisions (slim two-wheeler radius on bikes/bicycles so fast riding never snags invisible car-wide walls!)
    const preX = p.x;
    const preZ = p.z;
    const landmarkColRad = (config.isBike || config.isBicycle) ? Math.max(state.halfWidth, 0.44) : Math.max(state.halfWidth, 0.95);
    envRef?.landmarks?.applyCollisions?.(p, landmarkColRad, Math.max(0, p.y), true);
    envRef?.corridors?.applyCollisions?.(p, landmarkColRad, Math.max(0, p.y), true);
    envRef?.city?.applyCityCollisions?.(p, landmarkColRad, Math.max(0, p.y), true, Boolean(config.isBike || config.isBicycle));
    if (Math.abs(p.x - preX) > 0.005 || Math.abs(p.z - preZ) > 0.005) hitWall = true;

    // 3d. Solid Roadside Utility Poles — pole sways & recovers + slight vehicle damage (invisible 100% health system)
    const impactSpdForPole = Math.hypot(state.speed, state.lateralVel);
    const poleColRad = (config.isBike || config.isBicycle) ? Math.max(state.halfWidth, 0.40) : Math.max(state.halfWidth, 0.72);
    const poleHit = envRef?.city?.applyPoleCollisions?.(p, poleColRad, {
      impactSpeed: impactSpdForPole,
      isVehicle: true,
      dirX: Math.sin(state.heading) * Math.sign(state.speed || 1),
      dirZ: Math.cos(state.heading) * Math.sign(state.speed || 1),
    });
    if (poleHit?.hit) {
      hitWall = true;
      if (state.poleHitCooldown <= 0 && impactSpdForPole > 0.8) {
        const slightDamage = THREE.MathUtils.clamp(0.8 + impactSpdForPole * 0.16, 0.8, 4.0);
        state.health = Math.max(0, Number((state.health - slightDamage).toFixed(1)));
        state.poleHitCooldown = 0.45;
      }
    }

    // 4. Prevent driving into Khulna lakes/ponds/river water (ignore water under high bridges/flyovers & bridge approach ramps!)
    const onRupshaBridgeCorridor = p.x >= 1042 && p.x <= 1790 && Math.abs(p.z - 758.0) <= 16.5;
    if (!onRupshaBridgeCorridor && p.y < 1.8 && envRef?.city?.isInWater?.(p.x, p.z)) {
      const fwdX = Math.sin(state.heading);
      const fwdZ = Math.cos(state.heading);
      p.x -= fwdX * Math.sign(state.speed || 1) * 1.2;
      p.z -= fwdZ * Math.sign(state.speed || 1) * 1.2;
      state.speed *= -0.25;
      hitWall = true;
    }

    // Vehicles pass cleanly through other vehicles; building, gate, wall, pole, and water collisions above remain solid.

    if (hitWall) {
      const impactSpeed = Math.hypot(state.speed, state.lateralVel);
      if (impactSpeed > 2.4 && state.crashCooldown <= 0) {
        const severity = THREE.MathUtils.clamp((impactSpeed - 2.0) / 18.0, 0.12, 1.0);
        state.lastImpactIntensity = Math.max(state.lastImpactIntensity, severity);
        state.crashCooldown = 0.26;
        if (!config.isRickshaw && !config.isBicycle) {
          state.frontSuspVel -= severity * 0.38;
          state.suspHeaveVel -= severity * 0.30;
          state.dynPitchVel += Math.sign(state.speed || 1) * severity * 0.24;
        }
        playCrashSound(severity);
      }
      if (config.isBike || config.isBicycle) {
        // Smooth glancing slide on two-wheelers instead of violent reverse-bouncing that glitches fast riding!
        state.speed *= 0.62;
        state.lateralVel *= 0.25;
      } else {
        state.speed = Math.abs(state.speed) > 5.0 ? -state.speed * 0.20 : state.speed * 0.50;
        state.lateralVel *= -0.32;
      }
    }
    return { onTowerRamp, inGarage: Boolean(altGarageRes?.inGarage || altGoliRes?.inGarage) };
  }

  const probeVec = new THREE.Vector3();
  function isOnRupshaBridgeDeckXZ(wx, wz) {
    return wx >= 1046.0 && wx <= 1787.0 && Math.abs(wz - 758.0) <= 15.2;
  }
  function sampleWheelGroundY(wx, wz, refFootY, envRef, groundHeightFn) {
    let bestY = null;
    if (envRef?.tower?.state?.gateOpen && wz >= 19.3 && wz <= 22.6 && wx < -2.6 && wx >= -9.2) {
      const rampT = THREE.MathUtils.clamp((-2.6 - wx) / 1.75, 0, 1);
      bestY = rampT * 0.50;
    }
    const onRupshaDeck = isOnRupshaBridgeDeckXZ(wx, wz);
    // On Rupsha Bridge climb/descent ramps & high river span, ALWAYS probe at deck level and NEVER reject steep arch slope!
    probeVec.set(wx, onRupshaDeck ? Math.max(refFootY + 1.68, 22.0) : (refFootY + 1.68), wz);
    const maxStepAccept = onRupshaDeck
      ? 24.0
      : (config.isBus ? 0.58 : (config.isTata2515 ? 0.52 : 0.42));
    if (typeof groundHeightFn === 'function') {
      const gy = groundHeightFn(probeVec, true, 0);
      if (typeof gy === 'number' && Number.isFinite(gy) && gy <= refFootY + maxStepAccept) {
        bestY = bestY === null ? gy : Math.max(bestY, gy);
      }
    } else {
      const ly = envRef?.landmarks?.getGroundHeight?.(probeVec) ?? 0;
      if (typeof ly === 'number' && Number.isFinite(ly) && ly <= refFootY + maxStepAccept) {
        bestY = bestY === null ? ly : Math.max(bestY, ly);
      }
    }
    return bestY === null ? 0.0 : bestY;
  }

  function update4WheelTerrainAndSuspension(dt, envRef, groundHeightFn, { accel = 0, turnRate = 0, brake = 0, handbrake = false, throttle = 0 } = {}) {
    const wb = Math.max(0.75, state.halfLength * 0.70);
    const tw = (config.isBike || config.isBicycle) ? 0.14 : Math.max(0.45, state.halfWidth * 0.82);
    const fx = Math.sin(state.heading);
    const fz = Math.cos(state.heading);
    const lx = Math.cos(state.heading);  // local +X (Left side of vehicle)
    const lz = -Math.sin(state.heading);
    const refY = state.pos.y;
    const speedMag = Math.abs(state.speed);
    if (state.curbAudioCooldown > 0) state.curbAudioCooldown = Math.max(0, state.curbAudioCooldown - dt);

    // Unconditionally stable spring-damper: critically damped (dampingRatio >= 1) or GTA-IV/V underdamped rebound (< 1)
    const dampSpring = (cur, tgt, vel, smoothTime, lim, dampingRatio = 1.0) => {
      if (dampingRatio < 0.999) {
        const subSteps = dt > 0.016 ? 2 : 1;
        const h = Math.min(0.018, dt / subSteps);
        const omega = Math.min(2.0 / Math.max(0.025, smoothTime), 0.55 / Math.max(0.002, h));
        let v = cur;
        let curVel = vel;
        for (let s = 0; s < subSteps; s++) {
          const acc = omega * omega * (tgt - v) - 2.0 * dampingRatio * omega * curVel;
          curVel += acc * h;
          v += curVel * h;
        }
        if (Math.abs(v) > lim) {
          v = Math.sign(v) * lim;
          return { val: v, vel: curVel * -0.15 };
        }
        return { val: v, vel: curVel };
      }
      const omega = 2.0 / Math.max(0.02, smoothTime);
      const x = omega * dt;
      const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);
      const diff = cur - tgt;
      const tmp = (vel + omega * diff) * dt;
      const nextVel = (vel - omega * tmp) * exp;
      let nextVal = tgt + (diff + tmp) * exp;
      if (Math.abs(nextVal) > lim) {
        nextVal = Math.sign(nextVal) * lim;
        return { val: nextVal, vel: 0 };
      }
      return { val: nextVal, vel: nextVel };
    };

    const isTwoWheeler = Boolean(config.isBike || config.isBicycle);
    const mvX = fx * state.speed + lx * state.lateralVel;
    const mvZ = fz * state.speed + lz * state.lateralVel;
    const mvMag = Math.hypot(mvX, mvZ);
    const isMovingTire = mvMag > 0.12;
    const leadDist = Math.min(0.28, (measuredWheelRadius || 0.34) * 0.65);
    const uX = isMovingTire ? (mvX / mvMag) : fx;
    const uZ = isMovingTire ? (mvZ / mvMag) : fz;

    // Sample tire contact patch (hub + tire leading edge along travel vector) so tires roll smoothly up curbs
    const sampleTireCorner = (wx, wz) => {
      const hHub = sampleWheelGroundY(wx, wz, refY, envRef, groundHeightFn);
      if (!isMovingTire) return hHub;
      const hLead = sampleWheelGroundY(wx + uX * leadDist, wz + uZ * leadDist, refY, envRef, groundHeightFn);
      return hLead > hHub + 0.04 ? (hHub + (hLead - hHub) * 0.42) : hHub;
    };

    const isCarFourWheel = !config.isBike && !config.isBicycle && !config.isRickshaw && !config.isCNG && !config.isEasybike;
    const isSportCar = isCarFourWheel && Boolean(config.isBMW || /audi_|civic_type_r/i.test(config.id || ''));
    const isHeavyTall = Boolean(
      config.isBus || config.isTata2515
      || /alphard|fortuner|land_cruiser|prado|crv|vezel|escort_suv|white_suv|hiace|townace|tata|hanif/i.test(config.id || ''),
    );

    const hC = sampleWheelGroundY(state.pos.x, state.pos.z, refY, envRef, groundHeightFn);
    let rawFL, rawFR, rawRL, rawRR;
    if (isTwoWheeler) {
      const hF = sampleTireCorner(state.pos.x + fx * wb, state.pos.z + fz * wb);
      const hR = sampleTireCorner(state.pos.x - fx * wb, state.pos.z - fz * wb);
      rawFL = hF;
      rawFR = hF;
      rawRL = hR;
      rawRR = hR;
    } else {
      rawFL = sampleTireCorner(state.pos.x + fx * wb + lx * tw, state.pos.z + fz * wb + lz * tw);
      rawFR = sampleTireCorner(state.pos.x + fx * wb - lx * tw, state.pos.z + fz * wb - lz * tw);
      rawRL = sampleTireCorner(state.pos.x - fx * wb + lx * tw, state.pos.z - fz * wb + lz * tw);
      rawRR = sampleTireCorner(state.pos.x - fx * wb - lx * tw, state.pos.z - fz * wb - lz * tw);
    }

    const rawCorners = [rawFL, rawFR, rawRL, rawRR];
    if (!state._wheelTerrainInit) {
      for (let c = 0; c < 4; c++) {
        state.wheelTargetY[c] = rawCorners[c];
        state.prevWheelRawY[c] = rawCorners[c];
        state.wheelBumpOffset[c] = 0;
        state.wheelBumpVel[c] = 0;
      }
      state._wheelTerrainInit = true;
    } else {
      let frontHit = 0;
      let rearHit = 0;
      let dropHit = 0;
      let frontLeftHit = false;
      let frontRightHit = false;
      let asymRollImpulse = 0;
      let maxCurbStep = 0;
      const upRate = isTwoWheeler ? 32.0 : (isHeavyTall ? 24.0 : 28.0);
      const downRate = 22.0;
      const wheelBumpTime = isHeavyTall ? 0.16 : (isSportCar ? 0.12 : 0.14);
      const wheelBumpLim = Math.min(0.062, (measuredWheelRadius || 0.34) * 0.18);

      for (let c = 0; c < 4; c++) {
        const prevRaw = state.prevWheelRawY[c];
        const curRaw = rawCorners[c];
        const rawDelta = curRaw - prevRaw;
        const isFront = c < 2;
        const sideSign = (c % 2 === 0) ? 1 : -1;

        const stepTrigger = isTwoWheeler ? 0.022 : 0.045;
        const speedTrigger = isTwoWheeler ? 0.20 : 0.55;
        if (rawDelta > stepTrigger && speedMag > speedTrigger) {
          if (rawDelta > maxCurbStep) maxCurbStep = rawDelta;
          state.wheelBumpVel[c] += Math.min(0.62, rawDelta * (isTwoWheeler ? 1.85 : 1.25) + speedMag * 0.018);
          if (isFront) {
            frontHit++;
            if (sideSign > 0) frontLeftHit = true;
            else frontRightHit = true;
          } else {
            rearHit++;
          }
          if (!isTwoWheeler) asymRollImpulse += sideSign * Math.min(0.085, rawDelta * 0.24);
        } else if (rawDelta < (isTwoWheeler ? -0.028 : -0.055) && speedMag > (isTwoWheeler ? 0.30 : 0.85)) {
          dropHit++;
          state.wheelBumpVel[c] -= Math.min(0.36, Math.abs(rawDelta) * (isTwoWheeler ? 1.15 : 0.75));
          if (isTwoWheeler) {
            if (isFront) state.frontSuspVel = (state.frontSuspVel || 0) + Math.min(0.32, Math.abs(rawDelta) * 0.95);
            else state.rearSuspVel = (state.rearSuspVel || 0) + Math.min(0.28, Math.abs(rawDelta) * 0.85);
          }
        }
        state.prevWheelRawY[c] = curRaw;

        const wAlpha = Math.min(1, dt * (curRaw > state.wheelTargetY[c] ? upRate : downRate));
        state.wheelTargetY[c] = THREE.MathUtils.lerp(state.wheelTargetY[c], curRaw, wAlpha);
        if (Math.abs(state.wheelTargetY[c] - curRaw) < 0.001) state.wheelTargetY[c] = curRaw;

        const wbRes = dampSpring(state.wheelBumpOffset[c], 0, state.wheelBumpVel[c], wheelBumpTime, wheelBumpLim, isTwoWheeler ? 0.66 : 0.76);
        state.wheelBumpOffset[c] = wbRes.val;
        state.wheelBumpVel[c] = wbRes.vel;
      }

      if (frontHit > 0 || rearHit > 0) {
        const impactScale = THREE.MathUtils.clamp(maxCurbStep * 4.2 * (0.48 + Math.min(speedMag, 20) * 0.06), 0.18, 1.0);
        if (isTwoWheeler) {
          // Footpath / Footover / Curb step-up: COMPRESS (negative velocity!) front fork first, then rear swingarm & Nitrox shocks!
          if (frontHit > 0) {
            state.frontSuspVel = (state.frontSuspVel || 0) - Math.min(0.68, maxCurbStep * 2.15 + impactScale * 0.24);
            state.dynPitchVel -= Math.min(0.28, maxCurbStep * 0.75 + impactScale * 0.10);
            state.suspHeaveVel -= Math.min(0.28, maxCurbStep * 0.65 + impactScale * 0.08);
          }
          if (rearHit > 0) {
            state.rearSuspVel = (state.rearSuspVel || 0) - Math.min(0.60, maxCurbStep * 1.95 + impactScale * 0.20);
            state.dynPitchVel += Math.min(0.24, maxCurbStep * 0.64 + impactScale * 0.08);
            state.suspHeaveVel -= Math.min(0.24, maxCurbStep * 0.55 + impactScale * 0.07);
          }
        } else if (!config.isRickshaw && !config.isBicycle) {
          if (frontHit > 0) {
            state.dynPitchVel -= Math.min(0.22, maxCurbStep * 0.42 + impactScale * 0.08);
            state.suspHeaveVel -= Math.min(0.22, maxCurbStep * 0.42 + impactScale * 0.06);
          }
          if (rearHit > 0) {
            state.dynPitchVel += Math.min(0.18, maxCurbStep * 0.34 + impactScale * 0.06);
            state.suspHeaveVel -= Math.min(0.16, maxCurbStep * 0.32 + impactScale * 0.05);
          }
          if (Math.abs(asymRollImpulse) > 0.001) {
            state.dynRollVel = (state.dynRollVel || 0) + asymRollImpulse * Math.min(1.15, 0.55 + speedMag * 0.045);
          }
          if (frontLeftHit !== frontRightHit && speedMag > 2.2) {
            const steerKick = (frontLeftHit ? 1 : -1) * Math.min(0.045, maxCurbStep * 0.12) * Math.min(1, speedMag / 14);
            state.steerAngle = THREE.MathUtils.clamp(state.steerAngle + steerKick, -0.58, 0.58);
          }
        }
        // Mild realistic curb-climb energy cost ONLY at speed (low creep speed passes cleanly with zero stall!)
        if (speedMag > 2.2) {
          state.speed *= (1.0 - Math.min(0.045, maxCurbStep * 0.12));
        }
        if (state.curbAudioCooldown <= 0) {
          playCurbBumpSound(THREE.MathUtils.clamp(speedMag / 15 + 0.24, 0.25, 0.88));
          state.curbAudioCooldown = 0.11;
        }
      } else if (dropHit > 0 && !config.isRickshaw && !config.isBicycle) {
        state.suspHeaveVel += Math.min(0.14, dropHit * 0.055);
      }
    }

    let hFront, hRear, hLeft, hRight, avgWheelY;
    const [wFL, wFR, wRL, wRR] = state.wheelTargetY;
    if (isTwoWheeler) {
      hFront = wFL;
      hRear = wRL;
      hLeft = hC;
      hRight = hC;
      avgWheelY = (hFront + hRear) * 0.5;
    } else {
      hFront = (wFL + wFR) * 0.5;
      hRear = (wRL + wRR) * 0.5;
      hLeft = (wFL + wRL) * 0.5;
      hRight = (wFR + wRR) * 0.5;
      avgWheelY = (wFL + wFR + wRL + wRR) * 0.25;
    }
    const groundOffset = typeof config.groundOffset === 'number' ? Math.max(0.001, config.groundOffset) : 0.001;
    // Straddling a narrow divider/curb under the center shouldn't levitate all 4 tires off the asphalt
    let roadBaseY = isTwoWheeler
      ? Math.max(hC, avgWheelY)
      : (hC > avgWheelY + 0.06 ? avgWheelY : Math.max(avgWheelY, avgWheelY * 0.75 + hC * 0.25));
    if (!isTwoWheeler) {
      const maxCornerH = Math.max(wFL, wFR, wRL, wRR);
      if (maxCornerH - roadBaseY > 0.22) {
        roadBaseY += (maxCornerH - roadBaseY - 0.22) * 0.35;
      }
    }
    const targetGroundY = roadBaseY + groundOffset;

    // 1) Real Vertical Gravity, Slope Tracking & Landing Physics
    const onRupshaDeckNow = isOnRupshaBridgeDeckXZ(state.pos.x, state.pos.z);
    const prevGroundY = Number.isFinite(state.lastGroundY) ? state.lastGroundY : targetGroundY;
    const stepDelta = targetGroundY - prevGroundY;
    if (onRupshaDeckNow) {
      // Lock vehicles smoothly & solidly onto Rupsha Bridge climb/arch/descent asphalt at ANY speed (zero falling through deck!)
      const bridgeFollow = Math.min(1, dt * 38.0);
      state.pos.y = THREE.MathUtils.lerp(state.pos.y, targetGroundY, bridgeFollow);
      if (state.pos.y < targetGroundY - 0.015 || Math.abs(state.pos.y - targetGroundY) < 0.004) {
        state.pos.y = targetGroundY;
      }
      state.velY = 0;
      state.grounded = true;
    } else if (state.pos.y > targetGroundY + 0.035 || state.velY > 0.08) {
      state.grounded = false;
      state.velY -= 19.6 * dt;
      state.pos.y += state.velY * dt;
      if (state.pos.y <= targetGroundY) {
        const impactSpeed = -state.velY;
        state.pos.y = targetGroundY;
        state.velY = 0;
        state.grounded = true;
        if (impactSpeed > 0.9) {
          state.suspHeaveVel -= Math.min(0.45, impactSpeed * 0.085);
          state.dynPitchVel += Math.min(0.18, impactSpeed * 0.025);
          if (config.isBike) {
            state.frontSuspVel = (state.frontSuspVel || 0) - Math.min(0.55, impactSpeed * 0.14);
            state.rearSuspVel = (state.rearSuspVel || 0) - Math.min(0.42, impactSpeed * 0.11);
          }
        }
      }
    } else {
      // Only become airborne when cresting a real upward ramp where the ground drops away beneath the car
      const rampDropLaunch = (stepDelta < -0.08 && state.terrainPitch < -0.05 && Math.abs(state.speed) > 14.0)
        ? Math.min(2.4, Math.abs(state.speed) * Math.sin(-state.terrainPitch) * 0.65)
        : 0;
      if (rampDropLaunch > 0.35) {
        state.velY = rampDropLaunch;
        state.grounded = false;
      } else {
        const climbAlpha = Math.min(1, dt * (targetGroundY > state.pos.y ? 26.0 : 20.0));
        state.pos.y = THREE.MathUtils.lerp(state.pos.y, targetGroundY, climbAlpha);
        if (Math.abs(state.pos.y - targetGroundY) < 0.002) state.pos.y = targetGroundY;
        state.velY = 0;
        state.grounded = true;

        if (stepDelta > 0.03 && Math.abs(state.speed) > 0.8) {
          state.suspHeaveVel -= Math.min(0.24, stepDelta * 0.75);
          state.dynPitchVel -= Math.min(0.12, stepDelta * 0.38);
          if (config.isBike) {
            state.frontSuspVel = (state.frontSuspVel || 0) - Math.min(0.42, stepDelta * 1.45);
            state.rearSuspVel = (state.rearSuspVel || 0) - Math.min(0.30, stepDelta * 1.05);
          }
        }
      }
    }
    state.lastGroundY = targetGroundY;

    // 2) Real 4-Wheel Terrain Pitch & Roll (deadzoned on flat roads to eliminate micro-jitter)
    const dPitchH = Math.abs(hFront - hRear) < 0.015 ? 0 : (hFront - hRear);
    const dRollH = Math.abs(hLeft - hRight) < 0.015 ? 0 : (hLeft - hRight);
    const rawTerrainPitch = state.grounded
      ? THREE.MathUtils.clamp(-Math.atan2(dPitchH, wb * 2.0), -0.48, 0.48)
      : THREE.MathUtils.clamp(-state.velY * 0.032, -0.36, 0.36);
    const rawTerrainRoll = (state.grounded && !config.isBicycle && !config.isBike)
      ? THREE.MathUtils.clamp(Math.atan2(dRollH, Math.max(0.65, tw * 2.0)), -0.24, 0.24)
      : 0;
    const alignRate = state.grounded ? 10.0 : 5.0;
    state.terrainPitch = THREE.MathUtils.lerp(state.terrainPitch, rawTerrainPitch, Math.min(1, dt * alignRate));
    state.terrainRoll = THREE.MathUtils.lerp(state.terrainRoll, rawTerrainRoll, Math.min(1, dt * alignRate));

    // Bicycles & rickshaws: planted rigid wheels + silky-smooth light weight-transfer pitch & natural corner lean
    if (config.isRickshaw || config.isBicycle) {
      state.suspHeave = 0;
      state.suspHeaveVel = 0;
      state.frontSuspOffset = 0;
      state.frontSuspVel = 0;
      state.rearSuspOffset = 0;
      state.rearSuspVel = 0;
      const speedMag = Math.abs(state.speed);
      const targetCyclePitch = THREE.MathUtils.clamp(
        ((brake > 0 || handbrake) && state.speed > 0.5 ? 0.010 : (throttle > 0 ? -0.008 : 0)),
        -0.012,
        0.012,
      );
      const cp = dampSpring(state.dynPitch, targetCyclePitch, state.dynPitchVel, 0.22, 0.014);
      state.dynPitch = cp.val;
      state.dynPitchVel = cp.vel;
      const targetDynRoll = (config.isBicycle && state.speed > 0.65)
        ? THREE.MathUtils.clamp(-turnRate * Math.min(state.speed, 14) * 0.018, -0.22, 0.22)
        : 0;
      state.dynRoll = THREE.MathUtils.lerp(state.dynRoll, targetDynRoll, Math.min(1, dt * 9.0));
      state.dynRollVel = 0;
      state.pitch = state.terrainPitch + state.dynPitch;
      state.roll = state.terrainRoll + state.dynRoll;
      return;
    }

    // Vehicle-class suspension profile: crisp, well-damped automotive travel for 4-wheelers & planted bikes/rickshaws
    const heaveTime = config.isCNG ? 0.14 : (config.isBike ? 0.16 : (isSportCar ? 0.14 : (isHeavyTall ? 0.20 : (isCarFourWheel ? 0.17 : 0.16))));
    const pitchTime = config.isCNG ? 0.14 : (config.isBike ? 0.17 : (isSportCar ? 0.15 : (isHeavyTall ? 0.21 : (isCarFourWheel ? 0.18 : 0.17))));
    const rollTime = config.isCNG ? 0.14 : (config.isBike ? 0.18 : (isSportCar ? 0.14 : (isHeavyTall ? 0.22 : (isCarFourWheel ? 0.18 : 0.17))));
    const zetaHeave = isCarFourWheel ? (isSportCar ? 0.90 : (isHeavyTall ? 0.80 : 0.85)) : 1.0;
    const zetaPitch = isCarFourWheel ? (isSportCar ? 0.88 : (isHeavyTall ? 0.78 : 0.84)) : 1.0;
    const zetaRoll = isCarFourWheel ? (isSportCar ? 0.88 : (isHeavyTall ? 0.76 : 0.82)) : 1.0;

    // 3) Chassis Vertical Suspension (smooth brake squat / bump absorption with zero flat-road sine bobbing)
    if (config.isBike) {
      const bikeBrakeSquat = ((brake > 0 || handbrake) && state.speed > 0.9) ? -0.015 : 0;
      const hv = dampSpring(state.suspHeave, bikeBrakeSquat, state.suspHeaveVel, 0.13, 0.048, 0.66);
      state.suspHeave = hv.val;
      state.suspHeaveVel = hv.vel;
    } else {
      const brakeCompression = (isCarFourWheel && (brake > 0 || handbrake) && state.speed > 1.2) ? -0.0055 : 0;
      const maxHeave = config.isCNG ? 0.014 : (isCarFourWheel ? (isHeavyTall ? 0.042 : 0.032) : 0.032);
      const hv = dampSpring(state.suspHeave, brakeCompression, state.suspHeaveVel, heaveTime, maxHeave, zetaHeave);
      state.suspHeave = hv.val;
      state.suspHeaveVel = hv.vel;
    }

    // 4) Realistic Weight-Transfer Pitch on Acceleration/Braking & Body Roll / Bike Lean
    const diveScale = config.isCNG ? 0.45 : (isSportCar ? 0.72 : (isHeavyTall ? 1.08 : (isCarFourWheel ? 0.90 : 0.75)));
    const brakeDive = (brake > 0 || handbrake) && state.speed > 0.6
      ? (config.isBike ? 0.032 : (isCarFourWheel ? 0.016 * diveScale : 0.012 * diveScale))
      : 0;
    const accelLift = throttle > 0 && state.speed >= -0.2
      ? (config.isBike ? -0.024 : (isCarFourWheel ? -(0.011 + Math.max(0, 1.0 - speedMag / 14.0) * 0.004) * diveScale : -0.009 * diveScale))
      : 0;
    const shiftNod = (isCarFourWheel && throttle > 0 && state.shiftDipTimer > 0) ? (0.006 * diveScale) : 0;
    const maxPitchLim = config.isCNG ? 0.018 : (config.isBike ? 0.046 : (isCarFourWheel ? (isHeavyTall ? 0.032 : (isSportCar ? 0.020 : 0.026)) : 0.028));
    const targetDynPitch = THREE.MathUtils.clamp(
      -accel * (config.isCNG ? 0.00035 : (config.isBike ? 0.00050 : (isCarFourWheel ? 0.00065 * diveScale : 0.00055 * diveScale))) + brakeDive + accelLift + shiftNod,
      -maxPitchLim,
      maxPitchLim,
    );
    const pt = dampSpring(state.dynPitch, targetDynPitch, state.dynPitchVel, pitchTime, maxPitchLim, zetaPitch);
    state.dynPitch = pt.val;
    state.dynPitchVel = pt.vel;

    // Speed-breaker suspension impulse near Hadis Park, Boro Maath & Judge Court speed humps
    if (speedMag > 2.0 && !config.isRickshaw) {
      const nearHump =
        (Math.abs(state.pos.x - -295.0) < 3.6 && Math.abs(state.pos.z - -831.0) < 0.65)
        || (Math.abs(state.pos.x - 40.0) < 3.6 && Math.abs(state.pos.z - -522.0) < 0.65)
        || (Math.abs(state.pos.x - 143.0) < 3.6 && Math.abs(state.pos.z - -684.0) < 0.75);
      if (nearHump) {
        const humpScale = config.isCNG ? 0.25 : 0.42;
        state.suspHeaveVel += Math.min(0.45, speedMag * 0.028) * dt * 12.0 * humpScale;
        state.dynPitchVel -= Math.min(0.45, speedMag * 0.030) * dt * 10.0 * humpScale;
        if (config.isBike) state.frontSuspVel -= Math.min(0.40, speedMag * 0.028) * dt * 12.0;
      }
    }

    // Real-world centrifugal body roll:
    // - Motorcycles (isBike) lean INTO the turn (right turn -> lean right, left turn -> lean left).
    // - All cars/SUVs/vans/trucks/CNG roll OUTWARD from centrifugal force (right turn -> roll left, left turn -> roll right).
    const rollGain = config.isCNG ? 0.0018 : (isSportCar ? 0.0020 : (isHeavyTall ? 0.0038 : (isCarFourWheel ? 0.0028 : 0.0028)));
    const maxRollLim = config.isBike ? 0.42 : (config.isCNG ? 0.028 : (isSportCar ? 0.032 : (isHeavyTall ? 0.052 : (isCarFourWheel ? 0.042 : 0.045))));
    const latRollForce = turnRate * state.speed;
    const targetDynRoll = config.isBike
      ? THREE.MathUtils.clamp(-turnRate * Math.min(speedMag, 26) * (config.bikeSportLean ? 0.022 : 0.019), -0.42, 0.42)
      : THREE.MathUtils.clamp(latRollForce * rollGain, -maxRollLim, maxRollLim);
    if (config.isBike) {
      // Smooth critically-damped lean ONLY when moving forward (upright while reversing or turning slowly!)
      const isBikeMovingForward = state.speed > 0.85 && !state.isReversing;
      const forwardLeanBlend = isBikeMovingForward ? THREE.MathUtils.smoothstep(state.speed, 0.85, 9.5) : 0;
      const targetBikeRoll = isBikeMovingForward
        ? THREE.MathUtils.clamp(-turnRate * Math.min(state.speed, 24) * forwardLeanBlend * (config.bikeSportLean ? 0.019 : 0.016), -0.30, 0.30)
        : 0;
      const rollResp = isBikeMovingForward ? 7.5 : 10.5;
      state.dynRoll = THREE.MathUtils.lerp(state.dynRoll, targetBikeRoll, Math.min(1, dt * rollResp));
      state.dynRollVel = 0;
    } else {
      const rl = dampSpring(state.dynRoll, targetDynRoll, state.dynRollVel || 0, rollTime, maxRollLim, zetaRoll);
      state.dynRoll = rl.val;
      state.dynRollVel = rl.vel;
    }

    // Combine Terrain Slope Orientation + Dynamic Suspension Tilt
    const suspPitch = config.isBike ? THREE.MathUtils.clamp((state.rearSuspOffset - state.frontSuspOffset) * 0.34, -0.018, 0.016) : 0;
    state.pitch = state.terrainPitch + state.dynPitch + suspPitch;
    state.roll = state.terrainRoll + state.dynRoll;
  }

  function cyclePaintColor() {
    state.paintIndex = (state.paintIndex + 1) % paintPresets.length;
    const preset = paintPresets[state.paintIndex];
    state.paintName = preset.name;
    for (const mat of paintMaterials) {
      mat.color.set(preset.hex);
    }
    cockpitRig?.setPaintColor(preset.hex);
    return preset;
  }

  function cycleCameraMode() {
    const order = config.isBike
      ? ['chase', 'pov', 'front']
      : (config.isRickshaw ? ['chase', 'pov', 'hood', 'front'] : ['chase', 'interior', 'hood', 'front']);
    const idx = order.indexOf(state.cameraMode);
    state.cameraMode = order[(idx + 1) % order.length];
    syncInteriorVisibility();
    return state.cameraMode;
  }

  function setCameraMode(mode) {
    const allowed = config.isBike
      ? ['chase', 'pov', 'front']
      : (config.isRickshaw ? ['chase', 'pov', 'hood', 'front'] : ['chase', 'interior', 'hood', 'front']);
    if (allowed.includes(mode)) {
      state.cameraMode = mode;
      syncInteriorVisibility();
    }
    return state.cameraMode;
  }

  function syncPooledHeadlights() {
    if (!headlightBeams.length) return;
    const activeOn = Boolean(state.driving && state.headlightsMode > 0);
    const slot = sharedHeadlightPool.spots[0];
    if (activeOn) {
      sharedHeadlightPool.ownerId = state.id;
      root.updateMatrixWorld(true);
      const b0 = headlightBeams[0];
      const b1 = headlightBeams[1];
      if (b0 && b0.intensity > 0) {
        b0.src.getWorldPosition(sharedHeadlightPool.tmpPos);
        b0.tgt.getWorldPosition(sharedHeadlightPool.tmpTgt);
        if (b1 && b1.intensity > 0) {
          b1.src.getWorldPosition(sharedHeadlightPool.tmpPosB);
          b1.tgt.getWorldPosition(sharedHeadlightPool.tmpTgtB);
          sharedHeadlightPool.tmpPos.lerp(sharedHeadlightPool.tmpPosB, 0.5);
          sharedHeadlightPool.tmpTgt.lerp(sharedHeadlightPool.tmpTgtB, 0.5);
          slot.spot.intensity = b0.intensity * 1.45;
          slot.spot.angle = Math.min(Math.PI * 0.36, b0.angle * 1.18);
        } else {
          slot.spot.intensity = b0.intensity;
          slot.spot.angle = b0.angle;
        }
        slot.spot.position.copy(sharedHeadlightPool.tmpPos);
        slot.tgt.position.copy(sharedHeadlightPool.tmpTgt);
        slot.tgt.updateMatrixWorld();
        slot.spot.distance = b0.distance;
        slot.spot.color.set(state.garageMods.headlightHex || '#fff5e0');
      } else {
        slot.spot.intensity = 0;
      }
    } else if (sharedHeadlightPool.ownerId === state.id) {
      sharedHeadlightPool.ownerId = null;
      slot.spot.intensity = 0;
    }
  }

  function syncBikeLightEmissiveState() {
    const isOn = state.headlightsMode > 0;
    const isHigh = state.headlightsMode === 2;
    const isBlackHl = config.isBike && state.garageMods?.parts?.headlightFinish === 'black_gloss';
    if (bikeHeadlightUnit) {
      if (bikeHeadlightUnit.reflectorMat) {
        bikeHeadlightUnit.reflectorMat.color.set(isBlackHl ? '#020305' : '#eaf2fb');
        bikeHeadlightUnit.reflectorMat.metalness = isBlackHl ? 0.08 : 0.96;
        bikeHeadlightUnit.reflectorMat.roughness = isBlackHl ? 0.04 : 0.08;
      }
      bikeHeadlightUnit.bulbMat.color.set(isBlackHl && !isOn ? '#020305' : '#fff8e6');
      bikeHeadlightUnit.bulbMat.emissiveIntensity = isHigh ? 9.5 : (isOn ? 5.2 : 0.0);
      if (bikeHeadlightUnit.pilotMat) {
        bikeHeadlightUnit.pilotMat.color.set(isBlackHl && !isOn ? '#020305' : '#e6f2ff');
        bikeHeadlightUnit.pilotMat.emissiveIntensity = isHigh
          ? 4.8
          : (isOn ? 3.2 : (state.driving && !isBlackHl ? 2.4 : 0.0));
      }
    }
    if (config.isBike) {
      for (const m of bikeHeadlightGlossMats) {
        if (m?.userData?.isBlackGlossActive && m.userData?.origLightTransparent) {
          m.opacity = isHigh ? 0.86 : (isOn ? 0.90 : 0.985);
        }
      }
    }
    if (config.isGameReadyCorolla) {
      for (const m of drlMats) m.emissiveIntensity = isHigh ? 2.4 : (isOn ? 1.55 : 0.0);
      for (const m of tailMats) m.emissiveIntensity = isOn ? 2.0 : 1.3;
    } else if (config.nativeBikeLights) {
      for (const m of drlMats) {
        if (m.userData?.isBlackGlossActive) {
          m.emissiveIntensity = isHigh ? 1.5 : (isOn ? 0.75 : 0.0);
        } else {
          m.emissiveIntensity = isHigh ? 3.8 : (isOn ? 2.1 : (state.driving ? 0.35 : 0.0));
        }
      }
      for (const m of tailMats) m.emissiveIntensity = isOn ? 1.8 : 0.0;
    } else {
      for (const m of drlMats) m.emissiveIntensity = isHigh ? 9.5 : (isOn ? 6.0 : 2.0);
      for (const m of tailMats) m.emissiveIntensity = isOn ? 4.2 : 1.8;
    }
  }

  function toggleHeadlights() {
    if (config.isRickshaw) return 0;
    state.headlightsMode = (state.headlightsMode + 1) % 3; // 0=OFF -> 1=LOW -> 2=HIGH
    const isOn = state.headlightsMode > 0;
    const isHigh = state.headlightsMode === 2;
    for (const b of headlightBeams) {
      if (config.isBike) {
        b.intensity = isHigh ? 34.0 : (isOn ? 18.0 : 0);
        b.distance = isHigh ? 95 : 58;
        b.angle = isHigh ? Math.PI * 0.28 : Math.PI * 0.22;
        b.tgt.position.set(0, isHigh ? -0.35 : -0.82, isHigh ? 28 : 18);
      } else if (config.isEasybike) {
        b.intensity = isHigh ? 30.0 : (isOn ? 16.0 : 0);
        b.distance = isHigh ? 82 : 50;
        b.angle = isHigh ? Math.PI * 0.28 : Math.PI * 0.22;
        b.tgt.position.set(0, isHigh ? -0.38 : -0.92, isHigh ? 24 : 16);
      } else if (config.isGameReadyCorolla) {
        b.intensity = isHigh ? 13.5 : (isOn ? 7.0 : 0);
        b.distance = isHigh ? 82 : 48;
        b.angle = isHigh ? Math.PI * 0.30 : Math.PI * 0.23;
        b.tgt.position.set(b.ox * 0.85, isHigh ? 0.55 : 0.12, b.hlZ + (isHigh ? 28 : 16));
      } else {
        b.intensity = isHigh ? 24.0 : (isOn ? 11.5 : 0);
        b.distance = isHigh ? 82 : 48;
        b.angle = isHigh ? Math.PI * 0.30 : Math.PI * 0.23;
        b.tgt.position.set(b.ox * 0.85, isHigh ? 0.55 : 0.12, b.hlZ + (isHigh ? 28 : 16));
      }
    }
    syncBikeLightEmissiveState();
    syncPoliceStrobes();
    syncTransform();
    return state.headlightsMode;
  }

  function syncPoliceStrobes() {
    if (!policeStrobeUnits.length) return;
    const yelpNow = Boolean(policeKitApi?.isYelpActive?.() || state.policeYelpActive);
    const modeAllowed = state.policeSirenMode !== 'off' || yelpNow;
    const sirenActive = modeAllowed && Boolean(state.driving || state.aiDriving || state.headlightsMode > 0 || yelpNow);
    if (!sirenActive) {
      for (const u of policeStrobeUnits) {
        u.mat.opacity = 0.0;
        u.mesh.visible = false;
      }
      return;
    }
    const tSec = performance.now() * 0.001;
    const rate = yelpNow ? 32 : (state.policeSirenMode === 'wail' ? 24 : 18);
    for (const u of policeStrobeUnits) {
      const burst = Math.sin(tSec * rate + u.phase * Math.PI) > 0.15 ? 0.92 : 0.10;
      u.mat.opacity = burst;
      u.mesh.visible = true;
    }
  }

  function togglePoliceSiren() {
    if (!state.isPoliceVehicle) return null;
    ensureAudio();
    const next = policeKitApi?.toggleSirenMode?.();
    if (next) state.policeSirenMode = next;
    else {
      state.policeSirenMode = state.policeSirenMode === 'off' ? 'lights' : (state.policeSirenMode === 'lights' ? 'wail' : 'off');
    }
    syncPoliceStrobes();
    return state.policeSirenMode;
  }

  function setPoliceSirenMode(targetMode) {
    if (!state.isPoliceVehicle) return null;
    const valid = targetMode === 'wail' || targetMode === 'lights' ? targetMode : 'off';
    if (valid !== 'off') ensureAudio();
    for (let i = 0; i < 3; i++) {
      if ((policeKitApi?.getSirenMode?.() || state.policeSirenMode) === valid) break;
      const next = policeKitApi?.toggleSirenMode?.();
      if (next) state.policeSirenMode = next;
      else state.policeSirenMode = valid;
    }
    state.policeSirenMode = valid;
    if (valid === 'off') {
      policeKitApi?.stopSiren?.();
      state.policeYelpActive = false;
    }
    syncPoliceStrobes();
    return state.policeSirenMode;
  }

  function setPoliceYelpHeld(on) {
    if (!state.isPoliceVehicle) return false;
    if (on) ensureAudio();
    policeKitApi?.setYelpHeld?.(Boolean(on));
    state.policeYelpActive = Boolean(policeKitApi?.isYelpActive?.() ?? on);
    syncPoliceStrobes();
    return state.policeYelpActive;
  }

  function pulsePoliceYelp(durationMs = 1500) {
    if (!state.isPoliceVehicle) return false;
    ensureAudio();
    policeKitApi?.pulseYelpBurst?.(durationMs);
    state.policeYelpActive = Boolean(policeKitApi?.isYelpActive?.() ?? true);
    syncPoliceStrobes();
    return true;
  }

  function syncBusLights() {
    if (!config.isGameReadyBus) return;
    const active = Boolean(state.driving || state.aiDriving);
    const hlOn = state.headlightsMode > 0;
    const hlHigh = state.headlightsMode === 2;
    const brakeOn = Boolean(state.driving && (state.isBraking || state.lastImpactIntensity > 0.08));
    const revOn = Boolean(active && (state.gear === 'R' || state.speed < -0.25));
    for (const m of busLightMats.hl) m.emissiveIntensity = hlHigh ? 7.5 : (hlOn ? 4.2 : 0.0);
    for (const m of busLightMats.fog) m.emissiveIntensity = hlHigh ? 5.8 : (hlOn ? 2.4 : 0.0);
    for (const m of busLightMats.tail) m.emissiveIntensity = hlOn ? 3.2 : (active ? 1.4 : 0.12);
    for (const m of busLightMats.brake) m.emissiveIntensity = brakeOn ? 7.8 : (hlOn ? 2.2 : 0.12);
    for (const m of busLightMats.rev) m.emissiveIntensity = revOn ? 5.5 : 0.0;
    for (const m of busLightMats.marker) m.emissiveIntensity = hlOn ? 2.4 : (active ? 1.2 : 0.18);
  }

  function syncReverseAndBrakeLights() {
    syncBusLights();
    if (reverseMats.length) {
      const revOn = Boolean(state.driving || state.aiDriving) && (state.gear === 'R' || state.speed < -0.25);
      for (const m of reverseMats) m.emissiveIntensity = revOn ? 4.8 : 0.0;
    }
    if (bikeTaillightUnit) {
      // Backlight ONLY lights up when Headlight [L] is ON or while actively Braking (NEVER always-on, NEVER glows number plate!)
      const tailOn = Boolean(state.headlightsMode > 0);
      const brakeNow = Boolean(state.driving && state.isBraking && state.speed > 0.25);
      bikeTaillightUnit.bulbMat.emissiveIntensity = brakeNow ? 10.5 : (tailOn ? 4.2 : 0.0);
      if (bikeTaillightUnit.stripMat) {
        bikeTaillightUnit.stripMat.emissiveIntensity = brakeNow ? 6.5 : (tailOn ? 2.8 : 0.0);
      }
      if (bikeTaillightUnit.glassMat) {
        bikeTaillightUnit.glassMat.emissiveIntensity = brakeNow ? 1.15 : (tailOn ? 0.35 : 0.0);
      }
      if (bikeTaillightUnit.glowLight) {
        bikeTaillightUnit.glowLight.intensity = currentQuality === 'low' ? 0 : (brakeNow ? 1.15 : 0.0);
      }
    }
    if (tailMats.length && !config.isGameReadyCorolla) {
      if (config.nativeBikeLights) {
        const tailOn = Boolean(state.headlightsMode > 0);
        const brakeNow = Boolean(state.driving && state.isBraking);
        const targetTail = baseCfgId === 'pulsar_150'
          ? (brakeNow ? 8.2 : (tailOn ? 3.4 : 0.0))
          : (brakeNow ? 4.8 : (tailOn ? 1.9 : 0.0));
        for (const m of tailMats) m.emissiveIntensity = targetTail;
      } else {
        const baseTail = state.headlightsMode > 0 ? 4.2 : (state.driving ? 2.1 : 1.6);
        const targetTail = state.isBraking
          ? (config.isEasybike ? 9.0 : Math.max(baseTail + 3.2, 6.2))
          : baseTail;
        for (const m of tailMats) m.emissiveIntensity = targetTail;
      }
    }
  }

  let aiControlInput = null;

  function enterAICar() {
    if (state.driving || config.isRickshaw || config.isBike) return false;
    state.aiDriving = true;
    aiControlInput = { throttle: 0, brake: 0, steerInput: 0, handbrake: false };
    if (!config.isGameReadyCorolla) {
      for (const m of drlMats) m.emissiveIntensity = 3.8;
    }
    return true;
  }

  function exitAICar() {
    state.aiDriving = false;
    aiControlInput = null;
    state.isBraking = false;
    state.policeYelpActive = false;
    if (!config.isGameReadyCorolla) {
      for (const m of drlMats) m.emissiveIntensity = 1.8;
      for (const m of tailMats) m.emissiveIntensity = 1.6;
    }
    syncPoliceStrobes();
    policeKitApi?.stopSiren?.();
    syncTransform();
  }

  function setAIControl(input) {
    if (!state.aiDriving) return;
    aiControlInput = input || { throttle: 0, brake: 0, steerInput: 0, handbrake: false };
  }

  function enterCar(seatMode = 'driver', passengerSeatIdx = null) {
    state.aiDriving = false;
    aiControlInput = null;
    state.driving = true;
    const isPassAllowed = Boolean(config.isRickshaw || config.isBus);
    state.rideSeat = (isPassAllowed && seatMode === 'passenger') ? 'passenger' : 'driver';
    state.cameraMode = (config.isBus && state.rideSeat === 'passenger') ? 'interior' : 'chase';
    if (state.hasKickstand) {
      state.kickstandDeploy = (config.isBicycle && state.rideSeat === 'passenger') ? 1.0 : 0.0;
    }
    if ((config.isVan || config.isBus) && typeof passengerSeatIdx === 'number' && Number.isFinite(passengerSeatIdx)) {
      const seatCount = config.isBus ? BUS_PASSENGER_SEAT_SPECS.length : 4;
      state.passengerSeatIndex = ((passengerSeatIdx % seatCount) + seatCount) % seatCount;
    }
    ensureAudio();
    if (config.nativeBikeLights || config.isBike) {
      syncBikeLightEmissiveState();
    } else if (!config.isGameReadyCorolla) {
      for (const m of drlMats) m.emissiveIntensity = 4.5;
    }
    if (hasActiveExhaust()) {
      spawnExhaustSmokePuff(0.4, 0);
      exhaustSmokeCooldown = 0.08;
    }
    syncInteriorVisibility();
    syncTransform();
  }

  function setPassengerSeatIndex(idx) {
    if (!config.isVan && !config.isBus) return 0;
    const seatCount = config.isBus ? BUS_PASSENGER_SEAT_SPECS.length : 4;
    state.passengerSeatIndex = ((idx % seatCount) + seatCount) % seatCount;
    return state.passengerSeatIndex;
  }

  function cyclePassengerSeat() {
    if (!config.isVan && !config.isBus) return 0;
    const seatCount = config.isBus ? BUS_PASSENGER_SEAT_SPECS.length : 4;
    state.passengerSeatIndex = (state.passengerSeatIndex + 1) % seatCount;
    return state.passengerSeatIndex;
  }

  function toggleRideSeat() {
    if ((!config.isRickshaw && !config.isBus) || !state.driving) return state.rideSeat;
    state.rideSeat = state.rideSeat === 'passenger' ? 'driver' : 'passenger';
    if (config.isBus) {
      state.cameraMode = state.rideSeat === 'passenger' ? 'interior' : 'chase';
      syncInteriorVisibility();
    }
    if (config.isBicycle) {
      state.kickstandDeploy = state.rideSeat === 'passenger' ? 1.0 : 0.0;
      syncTransform();
    }
    return state.rideSeat;
  }

  function exitCar(playerPos) {
    const wasVanPass = Boolean(config.isVan && state.rideSeat === 'passenger');
    const vanPose = wasVanPass ? getVanSeatPose(state.passengerSeatIndex) : null;
    const wasBusPass = Boolean(config.isBus && state.rideSeat === 'passenger' && busSeatAnchors.length);
    let busDismountPos = null;
    if (wasBusPass) {
      busDismountPos = new THREE.Vector3();
      busSeatAnchors[state.passengerSeatIndex % busSeatAnchors.length].dismount.getWorldPosition(busDismountPos);
    }
    state.driving = false;
    state.isBraking = false;
    state.policeYelpActive = false;
    state.rideSeat = 'driver';
    state._groundSettled = false;
    if (state.hasKickstand) {
      state.kickstandDeploy = 1.0;
      // Preserve parked handlebar & front wheel steering angle instead of snapping back to 0 on dismount
      state.dynRoll = 0;
      state.dynRollVel = 0;
      state.roll = state.terrainRoll;
    }
    syncInteriorVisibility();
    syncPoliceStrobes();
    policeKitApi?.stopSiren?.();
    updateEngineAudio(false, 920, 0);
    if (config.nativeBikeLights || config.isBike) {
      syncBikeLightEmissiveState();
    } else if (!config.isGameReadyCorolla) {
      for (const m of drlMats) m.emissiveIntensity = 1.8;
      for (const m of tailMats) m.emissiveIntensity = 1.6;
    }
    syncTransform();

    if (vanPose?.dismountPos) {
      playerPos.set(vanPose.dismountPos.x, state.pos.y + 1.68, vanPose.dismountPos.z);
      return;
    }
    if (busDismountPos) {
      playerPos.set(busDismountPos.x, state.pos.y + 1.68, busDismountPos.z);
      return;
    }
    const rightVec = new THREE.Vector3(Math.cos(state.heading), 0, -Math.sin(state.heading));
    const exitDist = config.isBicycle ? 0.95 : (config.isRickshaw ? 1.15 : (config.isBus ? 1.85 : 1.60));
    const exitOffset = state.pos.x < -0.6 ? exitDist : -exitDist;
    playerPos.set(
      state.pos.x + rightVec.x * exitOffset,
      state.pos.y + 1.68,
      state.pos.z + rightVec.z * exitOffset,
    );
  }

  function distanceToPlayer(playerPos) {
    // Check vertical elevation relative to vehicle's own ground height (works on ground, bridge deck, ramps, and rooftops!)
    if (Math.abs((playerPos.y - 1.68) - state.pos.y) > 2.8) return Infinity;
    return Math.hypot(playerPos.x - state.pos.x, playerPos.z - state.pos.z);
  }

  function isPlayerNear(playerPos) {
    return distanceToPlayer(playerPos) < 3.8;
  }

  function getPrompt(playerPos) {
    if (state.driving) {
      if (config.isVan) {
        const cornerName = VAN_CORNER_SEAT_SPECS[state.passengerSeatIndex % 4]?.label || 'Corner';
        return state.rideSeat === 'passenger'
          ? `[1-4] Switch 4 Corner Seats (${state.passengerSeatIndex + 1}/4 ${cornerName}) · [F] Drive Van · [G] Get Off`
          : `[F] Dismount ${state.name} · [G] Sit in Back (4 Corner Seats) · [H] Bell`;
      }
      if (config.isBicycle) {
        return state.rideSeat === 'passenger'
          ? '[G] Get Off Back Seat · [F] Switch to Rider Seat'
          : `[F] Dismount ${state.name} · [G] Sit on Back Seat · [H] Bell`;
      }
      if (config.isRickshaw) {
        return state.rideSeat === 'passenger'
          ? '[G] Exit Rickshaw · [F] Switch to Driver Seat'
          : '[F] Exit Rickshaw · [G] Sit in Passenger Seat';
      }
      if (config.isBus) {
        const seatName = BUS_PASSENGER_SEAT_SPECS[state.passengerSeatIndex % BUS_PASSENGER_SEAT_SPECS.length]?.label || 'Window';
        return state.rideSeat === 'passenger'
          ? `[1-6] Switch Window Seat (${state.passengerSeatIndex + 1}/6 ${seatName}) · [V] Cam · [F] Drive Bus · [G] Exit`
          : `[F] Exit ${state.name} · [G] Sit in Passenger Seat · [V] Cam`;
      }
      if (config.isBike) {
        return `[F] Dismount ${state.name} · [L] Headlight · [V] POV Cam`;
      }
      if (state.isPoliceVehicle) {
        return `[F] Exit ${state.name} · [G] Wail (${state.policeSirenMode === 'wail' ? 'ON' : state.policeSirenMode === 'lights' ? 'LIGHTS' : 'OFF'}) · [Y] Yelp Horn · [H] Horn · [L] Lights`;
      }
      return `[F] Exit ${state.name} · [E] Open Gate`;
    }
    if (isPlayerNear(playerPos)) {
      if (config.isBus) {
        return `[F] Drive ${state.name} · [G] Sit Inside Passenger Seat`;
      }
      if (config.isVan) {
        return `[F] Drive ${state.name} · [G] Sit in Back (4 Corners)`;
      }
      if (config.isBicycle) {
        return `[F] Ride ${state.name} · [G] Sit on Back Seat`;
      }
      if (config.isRickshaw) {
        return '[F] Drive Rickshaw · [G] Sit in Passenger Seat';
      }
      if (config.isBike) {
        return `[F] Ride ${state.name}`;
      }
      if (state.aiDriving) {
        return `[F] Take Over & Drive ${state.name}`;
      }
      return `[F] Enter & Drive ${state.name}`;
    }
    return null;
  }

  const fwd = new THREE.Vector3();
  const rgt = new THREE.Vector3();

  function update(delta, keys, houseRef, envRef, allCars = [], groundHeightFn = null) {
    const dt = Math.min(delta, 0.05);
    if (spawnPadGroup) {
      spawnPadPhase += dt * 4.5;
      const pulse = 0.92 + 0.12 * Math.sin(spawnPadPhase);
      spawnPadGroup.scale.set(pulse, 1, pulse);
      spawnPadGroup.rotation.y += dt * 1.4;
    }
    const isPassengerSitting = (config.isRickshaw || config.isBus) && state.rideSeat === 'passenger';
    const isAIDriven = Boolean(state.aiDriving && !state.driving);
    // Ultra-fast skip for distant/hidden parked vehicles with zero motion or particles (saves per-frame CPU across 16 parked vehicles!)
    if (!state.driving && !isAIDriven && !isPassengerSitting && !root.visible && tireSmokePuffs.length === 0 && exhaustSmokePuffs.length === 0 && Math.abs(state.speed) < 0.05) {
      return;
    }
    if (tireSmokePuffs.length > 0) updateTireSmoke(dt);
    if (exhaustSmokePuffs.length > 0) updateExhaustSmoke(dt);

    // Smoothly animate all 4 doors whether parked or driving
    let doorMoved = false;
    for (const d of Object.values(carDoors)) {
      if (d.key === 'FL' && driverDoorOverride !== null) continue;
      const prev = d.current;
      d.current = THREE.MathUtils.lerp(d.current, d.target, Math.min(1, dt * 8.5));
      if (Math.abs(d.current - d.target) < 0.002) d.current = d.target;
      if (Math.abs(d.current - prev) > 0.0005) doorMoved = true;
    }

    if ((!state.driving && !isAIDriven) || isPassengerSitting) {
      let moved = false;
      if (Math.abs(state.speed) > 0.05) {
        state.speed *= Math.max(0, 1 - dt * 4.2);
        fwd.set(Math.sin(state.heading), 0, Math.cos(state.heading));
        state.pos.addScaledVector(fwd, state.speed * dt);
        state.wheelSpin += (state.speed / measuredWheelRadius) * dt;
        applyCarCollisions(houseRef, envRef, allCars);
        update4WheelTerrainAndSuspension(dt, envRef, groundHeightFn, {});
        moved = true;
      } else if (state.speed !== 0) {
        state.speed = 0;
        moved = true;
      }
      const needsSettle = !state._groundSettled
        || !state.grounded
        || Math.abs(state.suspHeave) > 0.0008
        || Math.abs(state.dynPitch) > 0.0008
        || Math.abs(state.dynRoll) > 0.0008
        || Math.abs(state.frontSuspOffset) > 0.0005
        || Math.abs(state.rearSuspOffset) > 0.0005
        || Math.abs(state.riderSag || 0) > 0.0005;
      if (needsSettle) {
        update4WheelTerrainAndSuspension(dt, envRef, groundHeightFn, {});
        state.frontSuspOffset = THREE.MathUtils.lerp(state.frontSuspOffset, 0, Math.min(1, dt * 10));
        state.rearSuspOffset = THREE.MathUtils.lerp(state.rearSuspOffset, 0, Math.min(1, dt * 12));
        state.riderSag = THREE.MathUtils.lerp(state.riderSag || 0, 0, Math.min(1, dt * 8));
        if (Math.abs(state.riderSag) < 0.0004) state.riderSag = 0;
        if (Math.abs(state.suspHeave) < 0.0008 && Math.abs(state.suspHeaveVel) < 0.01) {
          state.suspHeave = 0;
          state.suspHeaveVel = 0;
        }
        if (Math.abs(state.dynPitch) < 0.0008 && Math.abs(state.dynPitchVel) < 0.01) {
          state.dynPitch = 0;
          state.dynPitchVel = 0;
        }
        if (Math.abs(state.dynRoll) < 0.0008 && Math.abs(state.dynRollVel || 0) < 0.01) {
          state.dynRoll = 0;
          state.dynRollVel = 0;
        }
        state.frontSuspVel = 0;
        state.rearSuspVel = 0;
        if (state.grounded && Math.abs(state.pos.y - state.lastGroundY) < 0.002 && Math.abs(state.suspHeave) < 0.0008 && Math.abs(state.dynPitch) < 0.0008 && Math.abs(state.dynRoll) < 0.0008) {
          state._groundSettled = true;
        }
        moved = true;
      }
      if (config.isBus && isPassengerSitting && hasActiveExhaust()) {
        exhaustSmokeCooldown -= dt;
        if (exhaustSmokeCooldown <= 0) {
          exhaustSmokeCooldown = 0.16 + Math.random() * 0.06;
          spawnExhaustSmokePuff(0, 0);
        }
      }
      if (policeStrobeUnits.length && state.headlightsMode > 0) syncPoliceStrobes();
      policeKitApi?.update?.(dt, state.speed, false, false, state.headlightsMode);
      if (garageRevTimer > 0) {
        garageRevTimer = Math.max(0, garageRevTimer - dt);
        const phase = garageRevTimer / 0.95;
        const revCurve = phase > 0.35 ? Math.sin(((1.0 - phase) / 0.65) * Math.PI * 0.5) : (phase / 0.35);
        const revRpm = 920 + revCurve * 5600;
        const revThrottle = phase > 0.35 ? 1.0 : 0.0;
        updateEngineAudio(true, revRpm, revThrottle, 0);
        if (hasActiveExhaust()) {
          exhaustSmokeCooldown -= dt * 5.2;
          if (exhaustSmokeCooldown <= 0) {
            exhaustSmokeCooldown = 0.055;
            spawnExhaustSmokePuff(0.95, 0);
          }
        }
        state.dynRollVel += Math.sin(performance.now() * 0.032) * revCurve * 0.45 * dt;
      } else {
        updateEngineAudio(false, 920, 0);
      }
      if (moved || doorMoved || isPassengerSitting || garageRevTimer > 0) syncTransform();
      return;
    }

    // Never allow kickstand to remain down while actively riding a bicycle or motorcycle!
    if ((state.driving || isAIDriven) && state.hasKickstand && !isPassengerSitting && state.kickstandDeploy > 0.001) {
      state.kickstandDeploy = Math.max(0, state.kickstandDeploy - dt * 8.0);
    }

    const throttle = isAIDriven
      ? (aiControlInput?.throttle || 0)
      : ((keys.has('KeyW') || keys.has('ArrowUp')) ? 1 : 0);
    const brake = isAIDriven
      ? (aiControlInput?.brake || 0)
      : ((keys.has('KeyS') || keys.has('ArrowDown')) ? 1 : 0);
    const steerInput = isAIDriven
      ? (aiControlInput?.steerInput || 0)
      : ((keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
        - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0));
    const handbrake = isAIDriven ? Boolean(aiControlInput?.handbrake) : keys.has('Space');
    const shiftPressed = isAIDriven ? Boolean(aiControlInput?.shift) : (keys.has('ShiftLeft') || keys.has('ShiftRight'));
    let boost = 1.0;
    if (config.isRickshaw) {
      if (state.boostCooldown > 0) {
        state.boostCooldown = Math.max(0, state.boostCooldown - dt);
        state.standingPedal = false;
        if (state.boostCooldown <= 0) state.boostStamina = 10.0;
      } else if (shiftPressed && throttle > 0 && state.boostStamina > 0) {
        state.standingPedal = true;
        state.boostStamina = Math.max(0, state.boostStamina - dt);
        if (state.boostStamina <= 0) {
          state.standingPedal = false;
          state.boostCooldown = 20.0;
        }
      } else {
        state.standingPedal = false;
        if (state.boostStamina < 10.0) {
          state.boostStamina = Math.min(10.0, state.boostStamina + 0.5 * dt);
        }
      }
      state.standingBlend = THREE.MathUtils.lerp(state.standingBlend, state.standingPedal ? 1.0 : 0.0, Math.min(1, dt * 7.5));
      boost = state.standingPedal ? 1.55 : 1.0;
    } else {
      boost = shiftPressed && throttle > 0 ? 1.42 : 1.0;
    }

    const pursuitBoost = Boolean(isAIDriven && aiControlInput?.pursuitBoost);
    const modTopMult = 1 + (state.garageMods.engineTier || 0) * 0.06 + (state.garageMods.turboTier || 0) * 0.07;
    const modPowerMult = 1 + (state.garageMods.engineTier || 0) * 0.14 + (state.garageMods.turboTier || 0) * 0.12;
    const maxForwardSpeed = Math.max(
      (boost > 1 ? (config.boostMaxSpeed || 35.0) : (config.maxSpeed || 25.0)) * modTopMult,
      pursuitBoost ? 64.0 : 0,
    );
    // Realistic progressive torque curve + gear shift pause + proportional aero drag across bikes, cars, and heavy vehicles!
    const speedFrac = THREE.MathUtils.clamp(Math.abs(state.speed) / Math.max(1, maxForwardSpeed), 0, 1);
    const accelScale = config.isRickshaw
      ? 0.78
      : (config.isBike
        ? 0.30
        : (config.isBMW
          ? 0.42
          : (config.isCNG
            ? 0.42
            : ((config.isTata2515 || config.isBus) ? 0.28 : 0.32))));
    const torqueCurve = config.isRickshaw ? 1.0 : (1.24 * (1.0 - 0.48 * Math.pow(speedFrac, 1.08)));
    state.shiftDipTimer = Math.max(0, (state.shiftDipTimer || 0) - dt);
    state.shiftCooldown = Math.max(0, (state.shiftCooldown || 0) - dt);
    const shiftMult = pursuitBoost ? 1.0 : (state.shiftDipTimer > 0 ? 0.58 : 1.0);
    const baseEngineF = (config.engineForce || 14.5) * accelScale * modPowerMult * (boost > 1 ? 1.12 : 1.0) * (pursuitBoost ? 1.85 : 1.0);
    const engineForce = baseEngineF * torqueCurve * shiftMult;
    const isCarFourWheel = !config.isBike && !config.isBicycle && !config.isRickshaw && !config.isCNG && !config.isEasybike;
    const isSportCar = isCarFourWheel && Boolean(config.isBMW || /audi_|civic_type_r/i.test(config.id || ''));
    const isHeavyTallCar = isCarFourWheel && Boolean(
      config.isBus || config.isTata2515
      || /alphard|fortuner|land_cruiser|prado|crv|vezel|escort_suv|white_suv|hiace|townace|tata|hanif/i.test(config.id || ''),
    );
    const modBrakeMult = 1 + (state.garageMods.brakeTier || 0) * 0.16;
    const baseBrakeForce = config.isBike
      ? 26.5
      : ((config.isTata2515 || config.isBus)
        ? (isCarFourWheel && !isAIDriven ? 20.0 : 20.5)
        : (isCarFourWheel && !isAIDriven ? (isHeavyTallCar ? 21.0 : (isSportCar ? 26.5 : 23.5)) : 25.5));
    const brakeForce = baseBrakeForce * modBrakeMult;
    // Realistic tire-asphalt rolling resistance + Coulomb low-speed stiction + lateral tire-scrub friction + aero drag
    const rollingCoeff = config.isBicycle ? 0.26 : (config.isRickshaw ? 0.34 : ((config.isTata2515 || config.isBus) ? 0.36 : 0.30));
    const rollingDrag = rollingCoeff * state.speed;
    const coulombStiction = (!throttle && state.grounded && Math.abs(state.speed) > 0.02 && Math.abs(state.speed) < 2.2)
      ? (0.55 * Math.sign(state.speed))
      : 0;
    const lateralScrubDrag = (state.grounded && Math.abs(state.lateralVel) > 0.35 && Math.abs(state.speed) > 0.5)
      ? (Math.min(4.8, Math.abs(state.lateralVel) * (handbrake ? 0.58 : 0.24)) * Math.sign(state.speed))
      : 0;
    const aeroDrag = (baseEngineF * (config.isRickshaw ? 0.72 : 0.56)) * Math.pow(speedFrac, 1.55) * Math.sign(state.speed);
    const drag = throttle > 0
      ? (aeroDrag + lateralScrubDrag)
      : (rollingDrag + coulombStiction + lateralScrubDrag + aeroDrag * 0.35);

    let accel = 0;
    if (throttle > 0) {
      if (state.speed < -0.35) accel += brakeForce;
      else accel += engineForce;
    }
    if (brake > 0) {
      if (state.speed > 0.35) accel -= brakeForce;
      else accel -= (config.isBike ? 4.4 : (config.isBicycle ? 3.2 : 9.8));
    }
    if (handbrake && Math.abs(state.speed) > 0.25) {
      accel -= Math.sign(state.speed) * (Math.abs(state.speed) > 2.0 ? 18.0 : 12.0);
    }

    // Realistic hill/stair slope gravity component (nose up = uphill load, nose down = downhill push)
    const slopeGravity = state.grounded ? Math.sin(state.terrainPitch) * 8.8 : 0;
    const prevSpeedSign = Math.sign(state.speed);
    state.speed += (accel + slopeGravity - drag) * dt;
    // Prevent Coulomb/handbrake friction from overshooting past zero into reverse jitter
    if (!throttle && !brake && prevSpeedSign !== 0 && Math.sign(state.speed) !== prevSpeedSign && Math.abs(state.terrainPitch) < 0.04) {
      state.speed = 0;
    }
    // Realistic foot-push reverse speed cap on Motorcycles (-2.35 m/s) & Bicycles (-1.75 m/s) for GTA V reverse duck-walk!
    const maxReverseSpeed = config.isBike ? -2.35 : (config.isBicycle ? -1.75 : -11.5);
    state.speed = THREE.MathUtils.clamp(state.speed, maxReverseSpeed, maxForwardSpeed);
    if (!throttle && !brake && Math.abs(state.speed) < 0.10 && Math.abs(state.terrainPitch) < 0.04) {
      state.speed = 0;
    }
    state.isReversing = Boolean(state.driving && (state.speed < -0.06 || (brake > 0 && state.speed <= 0.15)));

    if (state.crashCooldown > 0) state.crashCooldown = Math.max(0, state.crashCooldown - dt);
    if (state.poleHitCooldown > 0) state.poleHitCooldown = Math.max(0, state.poleHitCooldown - dt);
    if (state.lastImpactIntensity > 0) state.lastImpactIntensity = Math.max(0, state.lastImpactIntensity - dt * 3.4);

    // Crisp Speed-Sensitive Automotive Steering + Natural Self-Centering
    const absSpd = Math.abs(state.speed);
    const maxSteer = (isCarFourWheel && !isAIDriven)
      ? THREE.MathUtils.lerp(0.58, 0.38, Math.min(1, absSpd / 46))
      : THREE.MathUtils.lerp(0.56, 0.26, Math.min(1, absSpd / 36));
    const isCounterSteer = isCarFourWheel && !isAIDriven && steerInput !== 0 && Math.abs(state.lateralVel) > 1.2 && Math.sign(steerInput) === Math.sign(state.lateralVel);
    const carTurnResp = isSportCar ? 10.5 : (isHeavyTallCar ? 7.2 : 8.8);
    const carReturnResp = 8.5 + Math.min(8.0, absSpd * 0.35);
    const steerResp = (isCarFourWheel && !isAIDriven)
      ? (steerInput !== 0 ? carTurnResp * (isCounterSteer ? 1.45 : 1.0) : carReturnResp)
      : ((steerInput !== 0 ? (config.isBMW ? 11.5 : 8.8) : (6.5 + Math.min(8.0, absSpd * 0.45))) * (pursuitBoost ? 1.55 : 1.0));
    const casterTargetSteer = (isCarFourWheel && !isAIDriven && steerInput === 0 && Math.abs(state.lateralVel) > 1.8 && state.speed > 5.0)
      ? THREE.MathUtils.clamp(state.lateralVel * 0.032, -maxSteer * 0.45, maxSteer * 0.45)
      : (steerInput * maxSteer);
    // Keep turned handlebar & front wheel in place when stopped on two-wheelers; self-center only when rolling
    if (!(state.hasKickstand && steerInput === 0 && absSpd <= 0.45)) {
      state.steerAngle = THREE.MathUtils.lerp(state.steerAngle, casterTargetSteer, Math.min(1, dt * steerResp));
    }

    // Planted Realistic Tire Grip + Controlled Handbrake Drift (4-wheel player cars)
    const isDrifting = handbrake && absSpd > (isCarFourWheel && !isAIDriven ? 4.2 : 4.8);
    const trailBraking = isCarFourWheel && !isAIDriven && brake > 0 && absSpd > 9.0 && Math.abs(state.steerAngle) > 0.14;
    const powerSlide = isCarFourWheel && !isAIDriven
      ? (throttle > 0 && boost > 1.0 && isSportCar && Math.abs(state.steerAngle) > 0.18 && absSpd > 11.0)
      : (config.isBMW && throttle > 0 && boost > 1.0 && Math.abs(state.steerAngle) > 0.18 && absSpd > 8.0);
    const modAeroGrip = state.isGarageCustomizable && !config.isBike
      ? ((state.garageMods.parts?.spoilerMode === 'gt_wing' ? 0.08 : (state.garageMods.parts?.spoilerMode === 'lip' ? 0.035 : 0))
        + (state.garageMods.parts?.frontSplitter ? 0.045 : 0))
      : 0;
    const modStanceGrip = (state.garageMods.stanceTier || 0) * 0.055;
    const baseGrip = (isCarFourWheel && !isAIDriven)
      ? ((isSportCar ? 10.6 : (isHeavyTallCar ? 7.8 : 9.2)) * (1 + modAeroGrip + modStanceGrip))
      : ((config.isBMW ? 9.6 : (config.isBike ? 10.4 : (config.isCNG ? 7.0 : 8.0))) * (1 + modAeroGrip + modStanceGrip) * (pursuitBoost ? 1.45 : 1.0));
    const brakeWeightBite = (isCarFourWheel && !isAIDriven)
      ? (trailBraking ? 0.92 : (brake > 0 && absSpd > 3.0 ? 1.06 : 1.0))
      : ((brake > 0 && absSpd > 3.0) ? 1.14 : 1.0);
    const lowSpdGripFloor = (isCarFourWheel && !isAIDriven && absSpd < 2.5) ? 14.0 : 0;
    const grip = isDrifting
      ? (isCarFourWheel && !isAIDriven ? 2.45 : 2.15)
      : (powerSlide
        ? (isCarFourWheel && !isAIDriven ? 5.6 : 4.2)
        : Math.max(lowSpdGripFloor, baseGrip * brakeWeightBite));

    const yawMult = isDrifting
      ? (isCarFourWheel && !isAIDriven ? 1.38 : 1.48)
      : (powerSlide
        ? (isCarFourWheel && !isAIDriven ? 1.14 : 1.18)
        : (trailBraking ? 1.08 : 1.0));
    const wheelbaseScale = config.isBike
      ? 2.35
      : ((isCarFourWheel && !isAIDriven) ? (isHeavyTallCar ? 3.10 : 2.65) : 2.60);
    const speedYawAtten = (isCarFourWheel && !isAIDriven)
      ? (1.0 / (1.0 + absSpd * 0.048 + absSpd * absSpd * 0.0044))
      : (1.0 / (1.0 + absSpd * 0.024));
    const turnRate = state.steerAngle
      * (state.speed / wheelbaseScale)
      * yawMult
      * speedYawAtten;

    state.heading += turnRate * dt;

    // For player 4-wheel cars, centrifugal momentum pushes OUTWARD (-rgt on left turn where turnRate > 0) capped at realistic tire slip angles
    const slipFactor = (isCarFourWheel && !isAIDriven)
      ? (isDrifting ? 0.34 : (powerSlide ? 0.16 : (trailBraking ? 0.10 : 0.05)))
      : (isDrifting ? 0.42 : (powerSlide ? 0.24 : (absSpd > 14 ? 0.13 : 0.08)));
    const centrifugalSign = (isCarFourWheel && !isAIDriven) ? -1.0 : 1.0;
    let centrifugal = absSpd > 0.35 ? (centrifugalSign * turnRate * state.speed * slipFactor) : 0;
    if (isCarFourWheel && !isAIDriven) {
      const maxLatRatio = isDrifting ? 0.52 : (powerSlide ? 0.30 : 0.16);
      const maxLatSpd = absSpd * maxLatRatio;
      centrifugal = THREE.MathUtils.clamp(centrifugal, -maxLatSpd, maxLatSpd);
    }
    state.lateralVel = THREE.MathUtils.lerp(state.lateralVel, centrifugal, Math.min(1, dt * (absSpd <= 0.35 ? 16.0 : grip)));
    if (absSpd <= 0.20 && Math.abs(state.lateralVel) < 0.03) state.lateralVel = 0;
    state.slipIntensity = (isCarFourWheel && !isAIDriven)
      ? THREE.MathUtils.clamp((Math.abs(state.lateralVel) - 0.55) / 4.2 + (isDrifting ? 0.42 : (powerSlide ? 0.18 : 0)), 0, 1)
      : THREE.MathUtils.clamp((Math.abs(state.lateralVel) - 0.80) / 5.2 + (isDrifting ? 0.45 : 0), 0, 1);

    fwd.set(Math.sin(state.heading), 0, Math.cos(state.heading));
    rgt.set(Math.cos(state.heading), 0, -Math.sin(state.heading));

    // Substep high-speed motorcycle movement so fast riding NEVER tunnels into curbs/poles or glitches!
    const moveSteps = (config.isBike && Math.abs(state.speed) * dt > 0.45) ? 2 : 1;
    const stepDt = dt / moveSteps;
    for (let ms = 0; ms < moveSteps; ms++) {
      state.pos.addScaledVector(fwd, state.speed * stepDt);
      state.pos.addScaledVector(rgt, state.lateralVel * stepDt);
      applyCarCollisions(houseRef, envRef, allCars);
    }
    state.roadTravelDist += Math.abs(state.speed) * dt;

    const wheelRadius = measuredWheelRadius;
    state.wheelSpin += (state.speed / wheelRadius) * dt;

    // Tire-to-road friction smoke for 4-wheelers & CNGs (NO braking tire smoke on motorcycles or electric auto!)
    if (!config.isRickshaw && !config.isBike && !config.isEasybike) {
      smokeCooldown = Math.max(0, smokeCooldown - dt);
      const hardLaunch = throttle > 0 && (boost > 1.0 || (config.isCNG && Math.abs(state.speed) > 0.6 && Math.abs(state.speed) < 4.5)) && Math.abs(state.speed) < 6.5;
      const hardBrake = (brake > 0 || handbrake) && Math.abs(state.speed) > (config.isCNG ? 3.8 : 6.5);
      const cornerFriction = (config.isCNG && Math.abs(state.speed) > 5.0 && Math.abs(state.steerAngle) > 0.28) || (state.slipIntensity > 0.35 && Math.abs(state.speed) > 7.5);
      if ((isDrifting || hardLaunch || hardBrake || cornerFriction) && smokeCooldown <= 0) {
        smokeCooldown = isDrifting ? 0.045 : (config.isCNG ? 0.075 : 0.085);
        const rearDist = config.isCNG ? 0.82 : state.halfLength * 0.62;
        const trackHalf = config.isCNG ? 0.54 : state.halfWidth * 0.78;
        for (const side of [-1, 1]) {
          spawnTireFrictionPuff(
            state.pos.x - fwd.x * rearDist + rgt.x * trackHalf * side,
            state.pos.y,
            state.pos.z - fwd.z * rearDist + rgt.z * trackHalf * side,
          );
        }
      }
    }
    if (hasActiveExhaust()) {
      exhaustSmokeCooldown -= dt;
      if (exhaustSmokeCooldown <= 0) {
        const speedAbs = Math.abs(state.speed);
        const isRevving = throttle > 0 || speedAbs > 1.2;
        if (config.isBike) {
          exhaustSmokeCooldown = isRevving
            ? (0.060 + Math.random() * 0.028)
            : (0.145 + Math.random() * 0.065);
        } else {
          exhaustSmokeCooldown = isRevving
            ? (0.085 + Math.random() * 0.035)
            : (0.145 + Math.random() * 0.065);
        }
        spawnExhaustSmokePuff(throttle, speedAbs);
      }
    }
    if (config.isRickshaw) {
      const gearRatio = config.isBicycle ? 0.50 : (config.isVan ? 0.62 : 0.72);
      // Turn crank only when pedaling (throttle > 0); when pedals are released while rolling forward, freewheel hub coasts!
      const pedalRate = throttle > 0
        ? Math.max(throttle * 3.8, (state.speed / wheelRadius) * gearRatio)
        : (state.speed < -0.15 ? (state.speed / wheelRadius) * 0.5 : 0);
      state.pedalPhase += pedalRate * dt;
    }
    if (config.isBike) {
      // Plush Oil-Damped Motorcycle Telescopic Front Fork + Pivoting Rear Swingarm & Twin Nitrox Shock Suspension
      const targetRiderSag = state.driving ? -0.020 : 0.0;
      state.riderSag = THREE.MathUtils.lerp(state.riderSag || 0, targetRiderSag, Math.min(1, dt * 8.0));

      const speedFactor = THREE.MathUtils.clamp(Math.abs(state.speed) / 13.0, 0.28, 1.0);
      const frontBrakeDive = (brake > 0 || handbrake) && state.speed > 0.5
        ? (-0.044 * speedFactor)
        : (throttle > 0 ? 0.012 : 0);
      const rearAccelSquat = throttle > 0
        ? -0.032
        : ((brake > 0 || handbrake) && state.speed > 0.5 ? 0.010 : 0);
      const targetFrontSusp = THREE.MathUtils.clamp(frontBrakeDive, -0.054, 0.016);
      const targetRearSusp = THREE.MathUtils.clamp(rearAccelSquat, -0.042, 0.014);

      const stepBikeSpring = (cur, tgt, vel, smoothTime, lim, zeta = 0.66) => {
        const omega = 2.0 / Math.max(0.05, smoothTime);
        const x = omega * dt;
        const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);
        const change = cur - tgt;
        const temp = (vel + zeta * omega * change) * dt;
        const nextVel = (vel - omega * temp) * exp;
        const nextVal = THREE.MathUtils.clamp(tgt + (change + temp) * exp, -lim, lim);
        return { val: nextVal, vel: nextVel };
      };
      const fSpring = stepBikeSpring(state.frontSuspOffset, targetFrontSusp, state.frontSuspVel || 0, 0.12, 0.064, 0.66);
      const rSpring = stepBikeSpring(state.rearSuspOffset, targetRearSusp, state.rearSuspVel || 0, 0.13, 0.052, 0.68);
      state.frontSuspOffset = fSpring.val;
      state.frontSuspVel = fSpring.vel;
      state.rearSuspOffset = rSpring.val;
      state.rearSuspVel = rSpring.vel;
    }
    update4WheelTerrainAndSuspension(dt, envRef, groundHeightFn, { accel, turnRate, brake, handbrake, throttle });

    const absKmh = Math.abs(state.speed) * 3.6;
    const totalGears = state.gearCount || 6;
    // Scale gear thresholds to each vehicle's true maxSpeed so normal full-throttle driving cleanly shifts 1 -> 2 -> ... -> top gear!
    const topKmh = Math.max(25, (config.maxSpeed || 30.0) * 3.6);
    const gearThresholds = [0];
    for (let i = 1; i <= totalGears; i++) {
      gearThresholds.push(topKmh * Math.pow(i / totalGears, 1.18));
    }
    let g = 1;
    for (let i = 1; i <= totalGears; i++) {
      if (absKmh >= gearThresholds[i - 1]) g = i;
    }
    // Smooth gear hysteresis prevents rapid upshift/downshift chatter
    const prevG = typeof state.lastGear === 'number' ? state.lastGear : 1;
    if (g < prevG && absKmh > gearThresholds[prevG - 1] - Math.max(3.5, topKmh * 0.035)) {
      g = prevG;
    }
    state.gear = state.speed < -0.4 ? 'R' : (absKmh < 1 ? 'N' : g);
    if (typeof state.gear === 'number' && typeof state.lastGear === 'number' && state.gear > state.lastGear && throttle > 0 && state.shiftCooldown <= 0) {
      if (!config.isRickshaw) {
        state.shiftDipTimer = config.isBike ? 0.20 : 0.13;
        state.shiftCooldown = 0.65;
        state.dynPitchVel -= config.isBike ? 0.05 : 0.02;
      }
    }
    state.lastGear = state.gear;

    const gIdx = typeof g === 'number' ? g : 1;
    const gMin = gearThresholds[gIdx - 1] || 0;
    const gMax = gearThresholds[gIdx] || topKmh;
    const gearProgress = THREE.MathUtils.clamp((absKmh - gMin) / Math.max(1, gMax - gMin), 0, 1);
    const maxRpm = (config.isTata2515 || config.isBus) ? 2550 : (config.isBMW ? 7200 : (config.isCNG ? 5200 : 6200));
    const idleRpm = (config.isTata2515 || config.isBus) ? 650 : 880;
    // Smooth, steady top-gear highway cruise RPM (never bounces off a rev limiter!)
    const targetRpm = absKmh < 1
      ? idleRpm + throttle * ((config.isTata2515 || config.isBus) ? 950 : 2200)
      : THREE.MathUtils.clamp(idleRpm + 900 + gearProgress * (maxRpm - idleRpm - 1100) + (gIdx === totalGears ? throttle * 220 : 0), idleRpm, maxRpm);
    state.rpm = THREE.MathUtils.lerp(state.rpm, targetRpm, Math.min(1, dt * 6.5));

    state.isBraking = Boolean(brake > 0 || handbrake);
    syncPoliceStrobes();
    policeKitApi?.update?.(dt, state.speed, state.driving, isAIDriven, state.headlightsMode);
    if (state.isPoliceVehicle && policeKitApi?.isYelpActive) {
      state.policeYelpActive = Boolean(policeKitApi.isYelpActive());
    }
    if (config.isGameReadyCorolla) {
      for (const m of tailMats) {
        m.emissiveIntensity = state.isBraking ? 3.2 : 1.45;
      }
    } else {
      for (const m of tailMats) {
        m.emissiveIntensity = state.isBraking ? 7.0 : 2.2;
      }
    }

    let outAudioRpm = state.rpm;
    let outAudioThr = throttle;
    if (garageRevTimer > 0) {
      garageRevTimer = Math.max(0, garageRevTimer - dt);
      const phase = garageRevTimer / 0.95;
      const revCurve = phase > 0.35 ? Math.sin(((1.0 - phase) / 0.65) * Math.PI * 0.5) : (phase / 0.35);
      outAudioRpm = Math.max(state.rpm, 920 + revCurve * 5600);
      if (throttle <= 0 && phase > 0.35) outAudioThr = 1.0;
    }
    updateEngineAudio(true, outAudioRpm, outAudioThr, state.slipIntensity);
    // NaN/Infinity physics guard so a bad collision normal can never blow up transforms or crash rendering
    if (!Number.isFinite(state.pos.x) || !Number.isFinite(state.pos.y) || !Number.isFinite(state.pos.z)) {
      state.pos.set(config.startPos?.[0] ?? 0, config.startPos?.[1] ?? 0, config.startPos?.[2] ?? 0);
      state.speed = 0;
      state.lateralVel = 0;
    }
    if (!Number.isFinite(state.speed)) state.speed = 0;
    if (!Number.isFinite(state.lateralVel)) state.lateralVel = 0;
    if (!Number.isFinite(state.heading)) state.heading = 0;
    if (!Number.isFinite(state.pitch)) state.pitch = 0;
    if (!Number.isFinite(state.roll)) state.roll = 0;
    syncTransform();
  }

  function syncShadowCasters() {
    const active = shadowInRange && shadowMode !== 'off';
    const useProxy = active && (shadowMode === 'proxy' || Boolean(state._preferProxyShadow)) && Boolean(shadowProxyMesh);
    const useReal = active && !useProxy;
    if (shadowProxyMesh && shadowProxyMesh.castShadow !== useProxy) {
      shadowProxyMesh.castShadow = useProxy;
    }
    for (const mesh of realShadowMeshes) {
      if (mesh.castShadow !== useReal) mesh.castShadow = useReal;
    }
    for (const mesh of carShadowMeshes) {
      if (mesh !== shadowProxyMesh && mesh.castShadow !== useReal) {
        mesh.castShadow = useReal;
      }
    }
  }

  function setQualityMode(nextQuality) {
    currentQuality = nextQuality;
    const isTop = nextQuality === 'ultra' || nextQuality === 'extreme';
    const envIntensity = nextQuality === 'extreme' ? 1.44 : (isTop ? 1.34 : (nextQuality === 'high' ? 1.18 : (nextQuality === 'medium' ? 0.98 : 0.78)));
    const clearcoatVal = nextQuality === 'low' ? 0.65 : 1.0;

    syncShadowCasters();
    for (const mesh of carShadowMeshes) {
      if (mesh.name !== 'CarShadowProxy') {
        mesh.receiveShadow = true;
      }
    }
    const updatedMats = new Set();
    for (const mat of glossyMaterials) {
      if (!mat || updatedMats.has(mat)) continue;
      updatedMats.add(mat);
      if ('envMapIntensity' in mat) {
        const s = typeof mat.userData?.envMapScale === 'number' ? mat.userData.envMapScale : 0.90;
        mat.envMapIntensity = envIntensity * s;
      }
      if ('clearcoat' in mat) {
        const cap = typeof mat.userData?.clearcoatCap === 'number' ? mat.userData.clearcoatCap : 1.0;
        mat.clearcoat = Math.min(clearcoatVal, cap);
      }
      mat.needsUpdate = true;
    }
    // Keep non-glossy vehicle meshes (bike engines, exhausts, tires, trims, seats) balanced with subtle HDR IBL instead of black speculars
    bodyTiltGroup.traverse((ch) => {
      if (!ch.isMesh || !ch.material) return;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const mat of mats) {
        if (!mat || updatedMats.has(mat) || !('envMapIntensity' in mat)) continue;
        updatedMats.add(mat);
        const s = typeof mat.userData?.envMapScale === 'number' ? mat.userData.envMapScale : 0.45;
        mat.envMapIntensity = envIntensity * s;
        mat.needsUpdate = true;
      }
    });
    if (bikeSteelDiscMat) {
      // Crisp metallic CNC stainless-steel sheen on Extreme/Ultra/High!
      bikeSteelDiscMat.envMapIntensity = isTop ? 1.58 : (nextQuality === 'high' ? 1.35 : 1.0);
      bikeSteelDiscMat.emissiveIntensity = isTop ? 0.12 : (nextQuality === 'high' ? 0.05 : 0.0);
      bikeSteelDiscMat.needsUpdate = true;
    }
    contactShadow.visible = true;
    contactShadowBaseOpacity = (isTop || nextQuality === 'high') ? 0.38 : 0.66;
    if (contactShadow.material) {
      contactShadow.material.opacity = contactShadowBaseOpacity;
    }
  }

  function setEnvironmentMap(envTex) {
    activeEnvMap = envTex || null;
    const seenEnvMats = new Set();
    for (const mat of glossyMaterials) {
      if (!mat || seenEnvMats.has(mat)) continue;
      seenEnvMats.add(mat);
      if ('envMap' in mat && mat.envMap !== activeEnvMap) {
        mat.envMap = activeEnvMap;
        mat.needsUpdate = true;
      }
    }
    // Bind IBL to ALL vehicle meshes (including bike engines, frames, trims, forks & interiors) so metals never turn dark
    bodyTiltGroup.traverse((ch) => {
      if (!ch.isMesh || !ch.material) return;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const mat of mats) {
        if (!mat || seenEnvMats.has(mat)) continue;
        seenEnvMats.add(mat);
        if ('envMap' in mat && mat.envMap !== activeEnvMap) {
          mat.envMap = activeEnvMap;
          mat.needsUpdate = true;
        }
      }
    });
  }

  function setVisibilityAndShadow(visible, nearShadow, nearCabin = true) {
    if (root.visible !== visible) root.visible = visible;
    if (bodyTiltGroup && !bodyTiltGroup.visible) bodyTiltGroup.visible = true;
    cabinVisibleInRange = Boolean(visible && (nearCabin || state.driving));
    if (builtinCabinUpgrade && builtinCabinUpgrade.group.visible !== cabinVisibleInRange) {
      builtinCabinUpgrade.group.visible = cabinVisibleInRange;
    }
    let wantMode = 'off';
    if (visible && nearShadow) {
      wantMode = nearShadow === 'proxy' ? 'proxy' : 'real';
    }
    const wantShadow = wantMode !== 'off';
    if (shadowInRange !== wantShadow || shadowMode !== wantMode) {
      shadowInRange = wantShadow;
      shadowMode = wantMode;
      syncShadowCasters();
    }
  }

  function canCustomizeInGarage() {
    return Boolean(state.isGarageCustomizable);
  }

  function repairFull() {
    state.health = state.maxHealth;
    state.lastImpactIntensity = 0;
    state.crashCooldown = 0;
    state.poleHitCooldown = 0;
    return state.health;
  }

  function applyCustomPaint(hex, finish = state.garageMods.paintFinish || 'gloss') {
    if (!state.isGarageCustomizable) return false;
    state.garageMods.paintHex = hex;
    state.garageMods.paintFinish = finish;
    state.paintName = `Custom ${finish.toUpperCase()}`;
    const isFactoryHex = hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === (paintPresets[0]?.hex || '').toLowerCase();
    const isSedanMetallicGrey = baseCfgId === 'bd_police_camry_vip' && isFactoryHex;
    const finishSpecs = {
      gloss: config.isPoliceUpgrade
        ? { m: isSedanMetallicGrey ? 0.40 : (baseCfgId === 'bd_police_white_suv' ? 0.14 : 0.22), r: 0.22, cc: 1.0, ccR: 0.040, envScale: isSedanMetallicGrey ? 0.88 : 0.84, irid: 0, flake: 0.030 }
        : (baseCfgId === 'pulsar_150'
          ? { m: 0.14, r: 0.22, cc: 0.98, ccR: 0.045, envScale: 0.80, irid: 0, flake: 0.02 }
          : (baseCfgId === 'ktm_dirt_bike'
            ? { m: 0.06, r: 0.28, cc: 0.42, ccR: 0.14, envScale: 0.68, irid: 0, flake: 0 }
            : { m: 0.16, r: 0.23, cc: 1.0,  ccR: 0.045, envScale: 0.82, irid: 0, flake: 0.025 })),
      metallic: { m: 0.62, r: 0.24, cc: 0.98, ccR: 0.042, envScale: 0.92, irid: 0, flake: 0.085 },
      pearl:    { m: 0.22, r: 0.22, cc: 1.0,  ccR: 0.038, envScale: 0.88, irid: 0.92, flake: 0.050 },
      satin:    { m: 0.34, r: 0.38, cc: 0.24, ccR: 0.32,  envScale: 0.56, irid: 0, flake: 0.03 },
      matte:    { m: 0.06, r: 0.68, cc: 0.04, ccR: 0.45,  envScale: 0.34, irid: 0, flake: 0.035 },
      carbon:   { m: 0.16, r: 0.20, cc: 0.96, ccR: 0.04,  envScale: 0.82, irid: 0, flake: 0 },
      chrome:   { m: 0.96, r: 0.04, cc: 1.0,  ccR: 0.02,  envScale: 1.18, irid: 0, flake: 0 },
    };
    const spec = finishSpecs[finish] || finishSpecs.gloss;
    const carbonTex = finish === 'carbon' ? getCarbonFiberTexture() : null;
    const flakeNormalTex = spec.flake > 0 ? getAutoFlakeNormalMap() : null;
    const accentSet = new Set(accentMats);
    for (const mat of paintMaterials) {
      if (!mat) continue;
      const keepCustomAccent = Boolean(state.garageMods.customAccentActive && accentSet.has(mat));
      const origMap = mat.userData?.origMap || null;
      const keepDecalTex = Boolean(origMap) && (isFactoryHex || (baseCfgId === 'pulsar_150' && hex.toLowerCase() === '#111419'));
      if (!keepCustomAccent) {
        if (finish === 'carbon') {
          mat.map = carbonTex;
          mat.color.set('#ffffff');
        } else {
          mat.map = keepDecalTex ? origMap : null;
          applyGradedAutomotiveColor(mat.color, hex, finish, Boolean(keepDecalTex && isFactoryHex));
        }
      }
      const useFactoryPbrMaps = Boolean(keepDecalTex && isFactoryHex && finish === 'gloss');
      if ('roughnessMap' in mat) mat.roughnessMap = useFactoryPbrMaps ? (mat.userData?.origRoughMap || null) : null;
      if ('metalnessMap' in mat) mat.metalnessMap = useFactoryPbrMaps ? (mat.userData?.origMetalMap || null) : null;
      const origNorm = mat.userData?.origNormalMap || null;
      if ('normalMap' in mat) {
        if (origNorm) {
          mat.normalMap = origNorm;
          if (mat.normalScale && mat.userData?.origNormalScale) {
            mat.normalScale.copy(mat.userData.origNormalScale);
          }
        } else if (flakeNormalTex && !keepDecalTex) {
          mat.normalMap = flakeNormalTex;
          if (mat.normalScale) mat.normalScale.set(spec.flake, spec.flake);
        } else {
          mat.normalMap = null;
          if (mat.normalScale) mat.normalScale.set(1, 1);
        }
      }
      if ('metalness' in mat) mat.metalness = useFactoryPbrMaps && mat.metalnessMap ? 1.0 : spec.m;
      if ('roughness' in mat) mat.roughness = useFactoryPbrMaps && mat.roughnessMap ? 1.0 : spec.r;
      if ('clearcoat' in mat) mat.clearcoat = spec.cc;
      if ('clearcoatRoughness' in mat) mat.clearcoatRoughness = spec.ccR;
      if ('ior' in mat) mat.ior = 1.54;
      if ('iridescence' in mat) {
        mat.iridescence = spec.irid;
        mat.iridescenceIOR = 1.52;
      }
      mat.userData.envMapScale = spec.envScale;
      mat.userData.clearcoatCap = spec.cc;
      mat.needsUpdate = true;
    }
    setQualityMode(currentQuality);
    cockpitRig?.setPaintColor?.(hex);
    tataTruckApi?.setCabPaint?.(hex);
    return true;
  }

  function applyAccentTrimPaint(hex) {
    if (!state.isGarageCustomizable) return false;
    state.garageMods.accentHex = hex;
    state.garageMods.customAccentActive = true;
    const finish = state.garageMods.paintFinish || 'gloss';
    for (const mat of accentMats) {
      if (!mat) continue;
      if (state.garageMods.customCaliperActive && caliperMats.includes(mat)) continue;
      if (mat.userData?.origMap) mat.map = null;
      if (mat.color) applyGradedAutomotiveColor(mat.color, hex, finish, false);
      mat.needsUpdate = true;
    }
    return true;
  }

  function syncBikeLightFinishes() {
    if (!config.isBike) return;
    const p = state.garageMods?.parts || {};
    const applyGroup = (mats, isBlackGloss, glossOpacity) => {
      for (const mat of mats) {
        if (!mat || !mat.userData) continue;
        const ud = mat.userData;
        ud.isBlackGlossActive = Boolean(isBlackGloss);
        if (isBlackGloss) {
          if (ud.isIndicatorBulb) {
            mat.color?.set?.('#0a0d12');
            mat.emissive?.set?.('#000000');
            mat.emissiveIntensity = 0;
            mat.metalness = 0.35;
            mat.roughness = 0.08;
            mat.transparent = false;
            mat.opacity = 1;
            mat.depthWrite = true;
          } else {
            mat.color?.set?.('#010102');
            mat.map = null;
            if (!drlMats.includes(mat)) {
              mat.emissive?.set?.('#000000');
              mat.emissiveIntensity = 0;
            }
            mat.metalness = 0.04;
            mat.roughness = 0.018;
            if ('clearcoat' in mat) {
              mat.clearcoat = 1.0;
              mat.clearcoatRoughness = 0.014;
            }
            if ('reflectivity' in mat) mat.reflectivity = 0.90;
            mat.envMapIntensity = 1.15;
            ud.envMapScale = 0.46;
            ud.clearcoatCap = 1.0;
            if (ud.origLightTransparent) {
              mat.transparent = true;
              mat.opacity = glossOpacity;
              mat.depthWrite = true;
            } else {
              mat.transparent = false;
              mat.opacity = 1;
              mat.depthWrite = true;
            }
          }
        } else {
          if (ud.origLightColor && mat.color) mat.color.copy(ud.origLightColor);
          if (ud.origLightEmissive && mat.emissive) mat.emissive.copy(ud.origLightEmissive);
          mat.emissiveIntensity = ud.origLightEmissiveIntensity ?? 0;
          mat.map = ud.origLightMap || null;
          mat.emissiveMap = ud.origLightEmissiveMap || null;
          mat.transparent = Boolean(ud.origLightTransparent);
          mat.opacity = ud.origLightOpacity ?? 1;
          mat.metalness = ud.origLightMetalness ?? 0.1;
          mat.roughness = ud.origLightRoughness ?? 0.2;
          if ('clearcoat' in mat && ud.origLightClearcoat !== undefined) {
            mat.clearcoat = ud.origLightClearcoat;
            mat.clearcoatRoughness = ud.origLightClearcoatRoughness ?? 0.03;
          }
          mat.depthWrite = Boolean(ud.origLightDepthWrite);
          mat.envMapIntensity = ud.origLightEnv ?? 1.0;
          if (ud.origLightEnvScale !== undefined) ud.envMapScale = ud.origLightEnvScale;
          else delete ud.envMapScale;
          delete ud.clearcoatCap;
        }
        mat.needsUpdate = true;
      }
    };
    applyGroup(bikeHeadlightGlossMats, p.headlightFinish === 'black_gloss', 0.985);
    applyGroup(bikeIndicatorGlossMats, p.indicatorFinish === 'black_gloss', 0.96);
    syncBikeLightEmissiveState();
    setQualityMode(currentQuality);
  }

  function syncCustomPartsVisibility() {
    const p = state.garageMods.parts;
    const setArrVis = (arr, vis) => {
      for (let i = 0; i < arr.length; i++) {
        if (arr[i]) arr[i].visible = vis;
      }
    };
    setArrVis(customPartsMap.mirrors, p.mirrors !== false);
    if (config.isBike) {
      setArrVis(customPartsMap.backPanel, p.backPanel !== false);
      setArrVis(customPartsMap.rearFender, p.rearFender !== false);
      setArrVis(rearPlateMeshes, false);
      setArrVis(bikeRearIndBulbs, p.rearFender !== false);
      syncBikeRearPlateMount();
      setArrVis(customPartsMap.sareeGuard, p.sareeGuard !== false);
      setArrVis(customPartsMap.visor, p.visor !== false);
      setArrVis(customPartsMap.frontFender, p.frontFender !== false);

      const exMode = p.exhaustMode || 'stock';
      if (exMode === 'removed') {
        setArrVis(customPartsMap.exhaustAll, false);
        setArrVis(customPartsMap.exhaustMuff, false);
        if (bikeExhaustDetail) bikeExhaustDetail.visible = false;
        if (bikeScExhaustGroup) bikeScExhaustGroup.visible = false;
      } else if (exMode === 'sc_project') {
        setArrVis(customPartsMap.exhaustAll, true);
        setArrVis(customPartsMap.exhaustMuff, false);
        if (bikeExhaustDetail) bikeExhaustDetail.visible = false;
        if (bikeScExhaustGroup) bikeScExhaustGroup.visible = true;
      } else {
        setArrVis(customPartsMap.exhaustAll, true);
        setArrVis(customPartsMap.exhaustMuff, true);
        if (bikeExhaustDetail) bikeExhaustDetail.visible = true;
        if (bikeScExhaustGroup) bikeScExhaustGroup.visible = false;
      }

      const fStyle = p.forkStyle || 'stock';
      for (const fm of forkTintMats) {
        if (!fm) continue;
        if (fStyle === 'gold_usd') {
          fm.color.set('#d8a328');
          fm.metalness = 0.88;
          fm.roughness = 0.20;
        } else if (fStyle === 'stealth_black') {
          fm.color.set('#181c24');
          fm.metalness = 0.55;
          fm.roughness = 0.34;
        } else {
          if (fm.userData?.origColor) fm.color.copy(fm.userData.origColor);
          fm.metalness = fm.userData?.origMetal ?? 0.92;
          fm.roughness = fm.userData?.origRough ?? 0.14;
        }
        fm.needsUpdate = true;
      }
      syncBikeLightFinishes();
    } else {
      const dm = p.doorMode || 'all';
      for (const d of Object.values(carDoors)) {
        if (!d?.pivot) continue;
        if (dm === 'stripped') d.pivot.visible = false;
        else if (dm === 'front_off') d.pivot.visible = d.key !== 'FL' && d.key !== 'FR';
        else d.pivot.visible = true;
      }
      if (carAeroKit) {
        carAeroKit.splitterGrp.visible = Boolean(p.frontSplitter);
        carAeroKit.lipSpoilerGrp.visible = p.spoilerMode === 'lip';
        carAeroKit.gtWingGrp.visible = p.spoilerMode === 'gt_wing';
        carAeroKit.dualExGrp.visible = p.exhaustMode === 'dual_ti';
        if (stockExhaustGroup) stockExhaustGroup.visible = !carAeroKit.dualExGrp.visible;
      }
    }
  }

  const BIKE_BRTA_PLATE_MOUNTS = {
    bike_125cc: {
      fender: { pos: [0, 0.655, -0.960], rotX: -0.34 },
      tailTidy: { pos: [0, 0.728, -0.900], rotX: -0.52 },
      swingarm: { pos: [0, 0.36, -1.035], rotX: -0.22 },
    },
    honda_nxr_bros: {
      fender: { pos: [0, 0.745, -1.035], rotX: -0.36 },
      tailTidy: { pos: [0, 0.830, -0.940], rotX: -0.54 },
      swingarm: { pos: [0, 0.36, -1.035], rotX: -0.22 },
    },
    pulsar_150: {
      fender: { pos: [0, 0.680, -0.922], rotX: -0.34 },
      tailTidy: { pos: [0, 0.745, -0.875], rotX: -0.50 },
      swingarm: { pos: [0, 0.36, -1.040], rotX: -0.22 },
    },
    honda_shadow_rs_2010: {
      fender: { pos: [0, 0.540, -1.085], rotX: -0.28 },
      tailTidy: { pos: [0, 0.575, -1.060], rotX: -0.44 },
      swingarm: { pos: [0, 0.35, -1.115], rotX: -0.20 },
    },
    honda_concept_adventure: {
      fender: { pos: [0, 0.660, -1.052], rotX: -0.32 },
      tailTidy: { pos: [0, 0.750, -0.960], rotX: -0.52 },
      swingarm: { pos: [0, 0.36, -1.110], rotX: -0.20 },
    },
    suzuki_gsxr_600: {
      fender: { pos: [0, 0.685, -0.995], rotX: -0.36 },
      tailTidy: { pos: [0, 0.795, -0.880], rotX: -0.54 },
      swingarm: { pos: [0, 0.35, -1.040], rotX: -0.20 },
    },
    ktm_dirt_bike: {
      fender: { pos: [0, 0.840, -0.995], rotX: -0.46 },
      tailTidy: { pos: [0, 0.885, -0.945], rotX: -0.54 },
      swingarm: { pos: [0, 0.36, -1.095], rotX: -0.22 },
    },
  };

  const STOCK_PLATE_RE = /license.?plate|lic.?plate|number.?plate|manufacturer.?plate|reg.?plate|bus_plate|m_plate|shared_003_number|^plate$|^lp$/i;
  const EXTRA_STOCK_PLATE_MATS = {
    honda_vezel_rs: ['M_PLATE_RS [250131688]'],
    honda_civic_type_r: ['Shared_003_number1 [197212550]'],
    honda_crv_2026: ['LICENSE_PLATE_ [267388834]'],
    bd_police_white_suv: ['LICENSE_PLATE_ [267388834]'],
    toyota_corolla: ['plate', 'Material.003'],
    bd_police_camry_vip: ['plate', 'Material.003'],
    toyota_alphard: ['TX_908W_NUMBER_PLATE_A'],
    toyota_hiace: ['lp'],
    nissan_sunny: ['LicPlate_White', 'LicPlate_Black', 'LicPlate_Blue', 'LicPlate_Yellow'],
    pulsar_150: ['NumberPlate'],
    hanif_bus: ['Bus_Plate'],
  };
  const STOCK_PLATE_NODE_RES = {
    bmw_m4_csl: [/^Object_1[12]_(?:black|04)/i],
    honda_crv_2026: [/^HondaMesh_85\.001$/i],
    bd_police_white_suv: [/^HondaMesh_85\.001$/i],
    toyota_land_cruiser: [/^polySurface(?:1496|207)_Textures_A_0$/i],
    bd_police_prado_vip: [/^polySurface(?:1496|207)_Textures_A_0$/i],
    toyota_fortuner: [/^TOYOTA_FORTUNER_EX_CARPAINT.*decal_int/i],
    bd_police_escort_suv: [/^TOYOTA_FORTUNER_EX_CARPAINT.*decal_int/i],
    pulsar_150: [/^Object_(?:580|582|869|871)$/i],
    hanif_bus: [/^Bus_Plate_(?:Front|Rear)$/i],
  };

  const CAR_PLATE_OVERRIDES = {
    bmw_m3: { fY: 0.435, fPitch: 0.0, rY: 0.740 },
    bmw_m3_e92: { fY: 0.435, fPitch: 0.0, rY: 0.740 },
    bmw_m5_cs: { fY: 0.475, fPitch: -0.02, rY: 0.805 },
    bmw_m8_widebody: { fY: 0.445, rY: 0.505 },
    bmw_m4_csl: { fY: 0.468, fPitch: 0.0, rY: 0.782 },
    honda_civic_type_r: { fY: 0.424, rY: 0.703 },
    honda_crv_2026: { fY: 0.605, rY: 0.994 },
    bd_police_white_suv: { fY: 0.605, fPitch: 0.0, fW: 0.295, fH: 0.130, rY: 0.994 },
    toyota_alphard: { fY: 0.505, fPitch: 0.0, rY: 0.875 },
    toyota_hiace: { fY: 0.400, fPitch: 0.0, rY: 0.865 },
    toyota_corolla: { fY: 0.465, rY: 0.784 },
    bd_police_camry_vip: { fY: 0.465, rY: 0.784 },
    toyota_townace: { fY: 0.490, rY: 0.985 },
    toyota_fortuner: { fY: 0.593, fPitch: 0.0, rY: 1.032 },
    bd_police_escort_suv: { fY: 0.595, fPitch: 0.0, fW: 0.220, fH: 0.130, rY: 1.032 },
    toyota_land_cruiser: { fY: 0.527, fPitch: 0.0, rY: 0.949 },
    bd_police_prado_vip: { fY: 0.527, fPitch: 0.0, rY: 0.949 },
    toyota_prius: { fY: 0.455, fPitch: 0.02, rY: 0.820 },
    nissan_sunny: { fY: 0.422, fPitch: 0.02, rY: 0.787 },
    honda_vezel_rs: { fY: 0.535, rY: 0.560 },
    audi_r8_v10: { fY: 0.450, rY: 0.625 },
    audi_r15_tdi: { fY: 0.425, fZ: 1.968, fPitch: -0.20, fW: 0.215, fH: 0.052, fSingleLine: true, rY: 0.465, rZ: -2.244, rPitch: 0.0, rW: 0.210, rH: 0.115 },
    audi_quattro_s1: { fY: 0.295, fZ: 2.010, fPitch: -0.34, fW: 0.305, fH: 0.140, rY: 0.660 },
    bangladeshi_cng: { fY: 0.860, rY: 0.820 },
    dowedo_autorickshaw: { fY: 0.580, rY: 0.510 },
    tata_2515: { fY: 0.720, rY: 0.560, fW: 0.40, fH: 0.18, rW: 0.40, rH: 0.18 },
    hanif_bus: { fY: 0.557, rY: 0.744, fW: 0.41, fH: 0.185, rW: 0.41, rH: 0.185 },
  };

  function stripFortunerRearPlateSlab(mesh, invSpace) {
    const geo = mesh?.geometry;
    const pos = geo?.attributes?.position;
    if (!geo || !pos || !geo.index) return false;
    const idx = geo.index;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const matToLocal = new THREE.Matrix4().multiplyMatrices(invSpace, mesh.matrixWorld);
    const kept = [];
    let strippedCount = 0;
    for (let i = 0; i < idx.count; i += 3) {
      const i0 = idx.getX(i);
      const i1 = idx.getX(i + 1);
      const i2 = idx.getX(i + 2);
      a.fromBufferAttribute(pos, i0).applyMatrix4(matToLocal);
      b.fromBufferAttribute(pos, i1).applyMatrix4(matToLocal);
      c.fromBufferAttribute(pos, i2).applyMatrix4(matToLocal);
      const cx = (a.x + b.x + c.x) / 3;
      const cy = (a.y + b.y + c.y) / 3;
      const cz = (a.z + b.z + c.z) / 3;
      if (Math.abs(cx) < 0.26 && cy > 0.93 && cy < 1.13 && cz < -2.28) {
        strippedCount++;
      } else {
        kept.push(i0, i1, i2);
      }
    }
    if (!strippedCount) return false;
    const nextGeo = geo.clone();
    nextGeo.setIndex(kept);
    nextGeo.computeBoundingBox();
    nextGeo.computeBoundingSphere();
    mesh.geometry = nextGeo;
    return true;
  }

  function scanAndHideStockPlates(scanRoot, refSpaceMatrixWorld, skipMeshesSet = null) {
    if (!scanRoot) return { front: null, rear: null };
    let rootUpd = scanRoot;
    while (rootUpd.parent) rootUpd = rootUpd.parent;
    rootUpd.updateMatrixWorld(true);
    const invRef = new THREE.Matrix4().copy(refSpaceMatrixWorld).invert();
    const cfgPlateMats = new Set([...(config.plateMats || []), ...(EXTRA_STOCK_PLATE_MATS[baseCfgId] || [])]);
    const cfgPlateNodeRes = STOCK_PLATE_NODE_RES[baseCfgId] || [];
    const tmpBox = new THREE.Box3();
    const tmpSize = new THREE.Vector3();
    const tmpCenter = new THREE.Vector3();
    const vTmp = new THREE.Vector3();
    let stockFrontAnchor = null;
    let stockRearAnchor = null;

    scanRoot.traverse((o) => {
      if (!o.isMesh || !o.visible || o === shadowProxyMesh) return;
      if (baseCfgId === 'toyota_fortuner' || baseCfgId === 'bd_police_escort_suv') {
        if (/^Object175_decal_int/i.test(o.name || '')) {
          if (stripFortunerRearPlateSlab(o, invRef)) {
            if (skipMeshesSet) skipMeshesSet.add(o);
          }
          return;
        }
      }
      const matList = Array.isArray(o.material) ? o.material : [o.material];
      const matName = matList.map((m) => m?.name || '').join(' ');
      const nm = `${o.name || ''} ${matName}`;
      const isNodeMatch = cfgPlateNodeRes.some((re) => re.test(o.name || ''));
      const isMatMatch = cfgPlateMats.size > 0 && matList.some((m) => cfgPlateMats.has(m?.name || ''));
      const isRegexMatch = STOCK_PLATE_RE.test(nm);
      if (!isNodeMatch && !isMatMatch && !isRegexMatch) return;

      o.geometry?.computeBoundingBox?.();
      if (!o.geometry?.boundingBox || o.geometry.boundingBox.isEmpty()) return;
      tmpBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(invRef);
      tmpBox.getSize(tmpSize);
      tmpBox.getCenter(tmpCenter);

      // Guard regex-only matches against oversized chassis/body panels, while allowing merged front+rear plate pairs!
      if (!isNodeMatch && !isMatMatch && (tmpSize.x > 0.78 || Math.abs(tmpCenter.x) > 0.35)) return;
      if ((isNodeMatch || isMatMatch) && tmpSize.x > 0.85) return;

      o.visible = false;
      if (skipMeshesSet) skipMeshesSet.add(o);

      // Extract separate front / rear pocket anchors from vertex positions (works for both single & merged front+rear plates)
      const posAttr = o.geometry?.attributes?.position;
      if (posAttr && !config.isBike) {
        const fBox = new THREE.Box3();
        const rBox = new THREE.Box3();
        const mToRef = new THREE.Matrix4().multiplyMatrices(invRef, o.matrixWorld);
        for (let i = 0; i < posAttr.count; i++) {
          vTmp.fromBufferAttribute(posAttr, i).applyMatrix4(mToRef);
          if (Math.abs(vTmp.x) > 0.38) continue;
          if (vTmp.z > 0.45) fBox.expandByPoint(vTmp);
          else if (vTmp.z < -0.45) rBox.expandByPoint(vTmp);
        }
        if (!fBox.isEmpty()) {
          const fc = fBox.getCenter(new THREE.Vector3());
          if (!stockFrontAnchor) stockFrontAnchor = { y: fc.y, z: fBox.max.z };
        }
        if (!rBox.isEmpty()) {
          const rc = rBox.getCenter(new THREE.Vector3());
          if (!stockRearAnchor) stockRearAnchor = { y: rc.y, z: rBox.min.z };
        }
      }
    });
    return { front: stockFrontAnchor, rear: stockRearAnchor };
  }

  function prepareVehicleStockPlatesBeforeBatch(orientedWrapper, skipMeshesSet) {
    if (!state.isGarageCustomizable || !orientedWrapper) return null;
    orientedWrapper.updateMatrixWorld(true);
    return scanAndHideStockPlates(orientedWrapper, orientedWrapper.matrixWorld, skipMeshesSet);
  }

  function resolveBikeMountAnchor() {
    if (!bikeRearMountSpec) return { mode: 'fender', anchor: { pos: [0, 0.66, -0.96], rotX: -0.32 } };
    const p = state.garageMods.parts || {};
    const ps = state.garageMods.plateSpec || {};
    const fenderOff = p.rearFender === false || p.backPanel === false;
    const reqMode = ps.bikeMountMode || 'auto';
    const resolvedMode = reqMode === 'auto' ? (fenderOff ? 'tail_tidy' : 'fender') : reqMode;
    const anchor = resolvedMode === 'tail_tidy'
      ? bikeRearMountSpec.tailTidy
      : (resolvedMode === 'swingarm' ? bikeRearMountSpec.swingarm : bikeRearMountSpec.fender);
    return { mode: resolvedMode, anchor };
  }

  function syncBikeRearPlateMount() {
    if (!config.isBike || !brtaPlateRearMount || !bikeRearMountSpec) return;
    const ps = state.garageMods.plateSpec || {};
    const { mode, anchor } = resolveBikeMountAnchor();
    const offY = Number.isFinite(ps.bikeOffsetY) ? THREE.MathUtils.clamp(ps.bikeOffsetY, -0.18, 0.18) : 0;
    const offZ = Number.isFinite(ps.bikeOffsetZ) ? THREE.MathUtils.clamp(ps.bikeOffsetZ, -0.22, 0.22) : 0;
    const defaultTiltDeg = THREE.MathUtils.radToDeg(anchor.rotX || -0.32);
    const activeTiltDeg = Number.isFinite(ps.bikeTiltDeg) ? ps.bikeTiltDeg : defaultTiltDeg;
    const tiltRad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(activeTiltDeg, -55, 10));

    const px = anchor.pos[0];
    const py = anchor.pos[1] + offY;
    const pz = anchor.pos[2] + offZ;
    const showRear = ps.rearVisible !== false;
    const plateScale = THREE.MathUtils.clamp(Number(ps.bikePlateScale) || 1.0, 0.55, 1.40);
    const scaleZ = THREE.MathUtils.clamp(plateScale, 0.78, 1.20);

    brtaPlateRearMount.position.set(px, py, pz);
    brtaPlateRearMount.rotation.order = 'YXZ';
    brtaPlateRearMount.rotation.y = Math.PI;
    brtaPlateRearMount.rotation.x = tiltRad;
    brtaPlateRearMount.visible = showRear;

    if (brtaPlateRear?.group) {
      brtaPlateRear.group.scale.set(plateScale, plateScale, scaleZ);
    }
    if (bikeTailTidyBracket) {
      const bracketScale = THREE.MathUtils.clamp(plateScale, 0.62, 1.28);
      bikeTailTidyBracket.scale.set(bracketScale, bracketScale, 1);
      bikeTailTidyBracket.visible = showRear && mode === 'tail_tidy';
    }
  }

  function createVehicleDefaultPlateSpec() {
    return {
      ...createDefaultPlateSpec(),
      frontVisible: false,
      rearVisible: Boolean(config.isBike),
    };
  }

  function syncCarPlateMounts() {
    if (config.isBike) return;
    const ps = state.garageMods.plateSpec || createVehicleDefaultPlateSpec();
    const offY = Number.isFinite(ps.bikeOffsetY) ? THREE.MathUtils.clamp(ps.bikeOffsetY, -0.25, 0.25) : 0;
    const offZ = Number.isFinite(ps.bikeOffsetZ) ? THREE.MathUtils.clamp(ps.bikeOffsetZ, -0.25, 0.25) : 0;
    const tiltDeg = Number.isFinite(ps.bikeTiltDeg) ? THREE.MathUtils.clamp(ps.bikeTiltDeg, -45, 35) : 0;
    const tiltRad = THREE.MathUtils.degToRad(tiltDeg);
    const plateScale = THREE.MathUtils.clamp(Number(ps.bikePlateScale) || 1.0, 0.55, 1.40);
    const scaleZ = THREE.MathUtils.clamp(plateScale, 0.78, 1.20);

    if (brtaPlateFrontMount && carFrontMountBase) {
      brtaPlateFrontMount.position.set(
        carFrontMountBase.x,
        carFrontMountBase.y + offY,
        carFrontMountBase.z + offZ
      );
      brtaPlateFrontMount.rotation.x = carFrontMountBase.pitchX + tiltRad;
      brtaPlateFrontMount.visible = ps.frontVisible === true;
    }
    if (brtaPlateFront?.group) {
      brtaPlateFront.group.scale.set(plateScale, plateScale, scaleZ);
    }
    if (brtaPlateRearMount && carRearMountBase) {
      brtaPlateRearMount.position.set(
        carRearMountBase.x,
        carRearMountBase.y + offY,
        carRearMountBase.z - offZ
      );
      brtaPlateRearMount.rotation.order = 'YXZ';
      brtaPlateRearMount.rotation.y = Math.PI;
      brtaPlateRearMount.rotation.x = carRearMountBase.pitchX + tiltRad;
      brtaPlateRearMount.visible = ps.rearVisible === true;
    }
    if (brtaPlateRear?.group) {
      brtaPlateRear.group.scale.set(plateScale, plateScale, scaleZ);
    }
  }

  function mountVehicleBrtaPlates() {
    if (!state.isGarageCustomizable || brtaPlateFrontMount || brtaPlateRearMount) return;
    const spec = state.garageMods.plateSpec || createVehicleDefaultPlateSpec();

    if (config.isBike) {
      scanAndHideStockPlates(exteriorWrapper || bodyTiltGroup, bodyTiltGroup.matrixWorld, null);

      const bSpec = BIKE_BRTA_PLATE_MOUNTS[baseCfgId] || BIKE_BRTA_PLATE_MOUNTS.bike_125cc;
      bikeRearMountSpec = bSpec;

      // Motorcycles only carry rear BRTA plates (no front plate mounted over headlight/fork)
      spec.frontVisible = false;
      brtaPlateFront = null;
      brtaPlateFrontMount = null;

      brtaPlateRear = createBrta3DPlateAssembly({ width: 0.215, height: 0.148, singleLine: false, initialSpec: spec });
      brtaPlateRearMount = new THREE.Group();
      brtaPlateRearMount.name = `BikeRearBRTAPlateMount_${config.id}`;
      brtaPlateRearMount.add(brtaPlateRear.group);

      bikeTailTidyBracket = createBikeTailTidyBracket();
      brtaPlateRearMount.add(bikeTailTidyBracket);
      bodyTiltGroup.add(brtaPlateRearMount);

      syncBikeRearPlateMount();
      return;
    }

    // Cars / SUVs / Microbuses / Buses / Trucks: raycast strictly against clean vehicle body
    // (excluding aero splitters/spoilers/bullbars & hidden factory plate frames) and snap flush against bumper/tailgate metal!
    let worldRootForPlates = bodyTiltGroup;
    while (worldRootForPlates.parent) worldRootForPlates = worldRootForPlates.parent;
    worldRootForPlates.updateMatrixWorld(true);
    const bodyInv = new THREE.Matrix4().copy(bodyTiltGroup.matrixWorld).invert();
    const plateRay = new THREE.Raycaster();
    const plateTargets = [];
    const skipRayRe = /shadow|wheel|tire|rim|caliper|disc|rotor|glass|window|windshield|steering|driver|seat|exhaust|splitter|spoiler|bullbar|siren|strobe|flag|emblem|bus_plate/i;
    const bodyBox = new THREE.Box3();
    const tmpBox = new THREE.Box3();
    const tmpSize = new THREE.Vector3();
    const tmpCenter = new THREE.Vector3();

    const lateStock = scanAndHideStockPlates(exteriorWrapper || bodyTiltGroup, bodyTiltGroup.matrixWorld, null);
    const stockFrontAnchor = preBatchStockPlates?.front || lateStock.front;
    const stockRearAnchor = preBatchStockPlates?.rear || lateStock.rear;

    if (config.isGameReadyBus || config.isBus) {
      (exteriorWrapper || bodyTiltGroup).traverse((o) => {
        if (o.isMesh && /bus_plate/i.test(`${o.name || ''} ${o.material?.name || ''}`)) {
          o.visible = false;
        }
      });
    }

    const scanRoot = exteriorWrapper || bodyTiltGroup;
    scanRoot.traverse((o) => {
      if (!o.isMesh || !o.visible || o === shadowProxyMesh) return;
      const matList = Array.isArray(o.material) ? o.material : [o.material];
      const matName = matList.map((m) => m?.name || '').join(' ');
      const nm = `${o.name || ''} ${matName}`;
      if (skipRayRe.test(nm)) return;

      o.geometry?.computeBoundingBox?.();
      if (o.geometry?.boundingBox && !o.geometry.boundingBox.isEmpty()) {
        tmpBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(bodyInv);
        tmpBox.getSize(tmpSize);
        tmpBox.getCenter(tmpCenter);

        // Skip small side mirrors / corner lamps away from centerline so center bumper grilles (like Honda *_MIRROR) stay included
        if (tmpSize.x < 0.55 && Math.abs(tmpCenter.x) > 0.36) return;
        const mat = Array.isArray(o.material) ? o.material[0] : o.material;
        if (mat?.transparent && (mat.opacity ?? 1) < 0.78) return;
        plateTargets.push(o);
        if (tmpSize.z < 13.5) bodyBox.union(tmpBox);
      }
    });

    const halfLen = (config.targetLength || 4.4) * 0.5;
    const rawFrontZ = !bodyBox.isEmpty() ? bodyBox.max.z : halfLen;
    const rawRearZ = !bodyBox.isEmpty() ? bodyBox.min.z : -halfLen;
    const ov = CAR_PLATE_OVERRIDES[baseCfgId] || {};
    const frontY = ov.fY ?? stockFrontAnchor?.y ?? 0.44;
    const rearY = ov.rY ?? stockRearAnchor?.y ?? 0.74;

    const toWorldPos = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(bodyTiltGroup.matrixWorld);
    const toWorldDir = (dx, dy, dz) => new THREE.Vector3(dx, dy, dz).transformDirection(bodyTiltGroup.matrixWorld).normalize();

    const probeSurfaceMount = (probeY, isFront, fallbackZ) => {
      const startZ = isFront ? fallbackZ + 0.90 : fallbackZ - 0.90;
      const dirZ = isFront ? -1 : 1;
      const minAcceptableZ = isFront ? rawRearZ * 0.25 : rawRearZ - 0.18;
      const maxAcceptableZ = isFront ? rawFrontZ + 0.18 : rawFrontZ * 0.25;

      const sampleRow = (yOff) => {
        const vals = [];
        for (const dx of [-0.10, -0.05, 0, 0.05, 0.10]) {
          plateRay.set(toWorldPos(dx, probeY + yOff, startZ), toWorldDir(0, 0, dirZ));
          plateRay.far = 3.6;
          const hits = plateRay.intersectObjects(plateTargets, false);
          if (hits.length > 0) {
            const hl = hits[0].point.clone().applyMatrix4(bodyInv);
            if (hl.z >= minAcceptableZ && hl.z <= maxAcceptableZ) {
              vals.push(hl.z);
            }
          }
        }
        if (!vals.length) return null;
        // Pick outermost surface point across plate width so curved noses/bumpers never bury the center or corners
        return isFront ? Math.max(...vals) : Math.min(...vals);
      };

      const zTop = sampleRow(0.042);
      const zMid = sampleRow(0.0);
      const zBot = sampleRow(-0.042);

      let pitchX = 0;
      let isSmoothSlope = false;
      if (zTop !== null && zBot !== null) {
        // Ignore bumper shelves (>3.5cm over 8.4cm height) so vertical brackets don't pitch toward grille overhangs
        const dz = isFront ? (zBot - zTop) : (zTop - zBot);
        if (Math.abs(dz) <= 0.035) {
          isSmoothSlope = true;
          const rawPitch = -Math.atan2(dz, 0.084);
          pitchX = isFront
            ? THREE.MathUtils.clamp(rawPitch, -0.18, 0.06)
            : THREE.MathUtils.clamp(rawPitch, -0.22, 0.10);
        }
      }

      const valid = [zTop, zMid, zBot].filter((v) => v !== null);
      const baseZ = valid.length
        ? (isSmoothSlope && zMid !== null
          ? (isFront ? Math.max(zMid, (zTop + zBot) * 0.5) : Math.min(zMid, (zTop + zBot) * 0.5))
          : (isFront ? Math.max(...valid) : Math.min(...valid)))
        : fallbackZ;

      // Plate backing cradle extends 5mm (-0.005) behind z=0, so 5.5mm offset puts the cradle ~0.5mm flush on the body
      const clearance = 0.0055 + Math.abs(Math.sin(pitchX)) * 0.022;
      return {
        z: baseZ + (isFront ? clearance : -clearance),
        pitchX,
      };
    };

    const frontProbed = probeSurfaceMount(frontY, true, rawFrontZ);
    const rearProbed = probeSurfaceMount(rearY, false, rawRearZ);
    const frontMount = {
      z: ov.fZ ?? frontProbed.z,
      pitchX: ov.fPitch ?? frontProbed.pitchX,
    };
    const rearMount = {
      z: ov.rZ ?? rearProbed.z,
      pitchX: ov.rPitch ?? rearProbed.pitchX,
    };

    carFrontMountBase = { x: 0, y: frontY, z: frontMount.z, pitchX: frontMount.pitchX };
    carRearMountBase = { x: 0, y: rearY, z: rearMount.z, pitchX: rearMount.pitchX };

    brtaPlateFront = createBrta3DPlateAssembly({
      width: ov.fW || 0.315,
      height: ov.fH || 0.155,
      singleLine: Boolean(ov.fSingleLine),
      initialSpec: spec,
    });
    brtaPlateFrontMount = new THREE.Group();
    brtaPlateFrontMount.name = `CarFrontBRTAPlateMount_${config.id}`;
    brtaPlateFrontMount.add(brtaPlateFront.group);
    bodyTiltGroup.add(brtaPlateFrontMount);

    brtaPlateRear = createBrta3DPlateAssembly({
      width: ov.rW || 0.315,
      height: ov.rH || 0.155,
      singleLine: false,
      initialSpec: spec,
    });
    brtaPlateRearMount = new THREE.Group();
    brtaPlateRearMount.name = `CarRearBRTAPlateMount_${config.id}`;
    brtaPlateRearMount.add(brtaPlateRear.group);
    bodyTiltGroup.add(brtaPlateRearMount);
    syncCarPlateMounts();
  }

  function applyCustomPlate(patch = {}) {
    if (!state.isGarageCustomizable) return false;
    const prev = state.garageMods.plateSpec || createVehicleDefaultPlateSpec();
    const next = { ...prev, ...patch };
    if (patch.mode !== undefined) {
      next.mode = patch.mode === 'blank' ? 'blank' : 'custom';
    } else if (
      patch.line1 !== undefined || patch.line2 !== undefined || patch.lang !== undefined
      || (patch.theme !== undefined && patch.theme !== 'blank')
    ) {
      const hasAnyText = Boolean(String(next.line1 || '').trim() || String(next.line2 || '').trim());
      next.mode = hasAnyText || (patch.theme && patch.theme !== 'blank' && patch.theme !== 'brta_white') ? 'custom' : next.mode;
    }
    if (patch.theme === 'blank') {
      next.mode = 'blank';
      next.theme = 'brta_white';
    }
    if (patch.lang && patch.lang !== prev.lang) {
      if (patch.line1 === undefined) next.line1 = convertPlateTextLang(next.line1, patch.lang);
      if (patch.line2 === undefined) next.line2 = convertPlateTextLang(next.line2, patch.lang);
    }
    if (next.bikePlateScale !== undefined) {
      next.bikePlateScale = Number.isFinite(Number(next.bikePlateScale))
        ? THREE.MathUtils.clamp(Number(next.bikePlateScale), 0.55, 1.40)
        : 1.0;
    }
    if (next.plateTextScale !== undefined) {
      next.plateTextScale = Number.isFinite(Number(next.plateTextScale))
        ? THREE.MathUtils.clamp(Number(next.plateTextScale), 0.55, 1.45)
        : 1.0;
    }
    if (config.isBike) {
      next.frontVisible = false;
    }
    state.garageMods.plateSpec = next;
    state.garageMods.plateStyle = next.mode === 'blank' ? 'blank' : (next.theme || 'brta_white');

    if (config.isBike && patch.bikeMountMode !== undefined) {
      if (patch.bikeMountMode === 'tail_tidy') {
        state.garageMods.parts.rearFender = false;
      } else if (patch.bikeMountMode === 'fender') {
        state.garageMods.parts.rearFender = true;
      }
      syncCustomPartsVisibility();
    }

    if (brtaPlateFront) brtaPlateFront.applySpec(next);
    if (brtaPlateRear) brtaPlateRear.applySpec(next);
    if (config.isBike) {
      if (brtaPlateFrontMount) brtaPlateFrontMount.visible = false;
      syncBikeRearPlateMount();
    } else {
      syncCarPlateMounts();
    }
    return true;
  }

  function applyPartMods(patch = {}) {
    if (!state.isGarageCustomizable) return false;
    Object.assign(state.garageMods.parts, patch);
    if (config.isBike && patch.rearFender !== undefined && state.garageMods.plateSpec) {
      if (patch.rearFender === false && state.garageMods.plateSpec.bikeMountMode === 'fender') {
        state.garageMods.plateSpec.bikeMountMode = 'auto';
      } else if (patch.rearFender === true && state.garageMods.plateSpec.bikeMountMode === 'tail_tidy') {
        state.garageMods.plateSpec.bikeMountMode = 'auto';
      }
    }
    syncCustomPartsVisibility();
    return true;
  }

  function resetGarageStock() {
    if (!state.isGarageCustomizable) return false;
    state.garageMods.customAccentActive = false;
    state.garageMods.accentHex = '#dc2626';
    state.garageMods.customCaliperActive = false;
    state.garageMods.caliperHex = '#dc2626';
    state.garageMods.windowTint = 'stock';
    state.garageMods.plateStyle = 'blank';
    state.garageMods.plateSpec = createVehicleDefaultPlateSpec();
    state.garageMods.parts = {
      mirrors: true,
      backPanel: true,
      rearFender: true,
      sareeGuard: true,
      visor: true,
      frontFender: true,
      frontSplitter: false,
      forkStyle: 'stock',
      exhaustMode: 'stock',
      headlightFinish: 'stock',
      indicatorFinish: 'stock',
      spoilerMode: 'stock',
      doorMode: 'all',
    };
    state.garageMods.engineTier = 0;
    state.garageMods.turboTier = 0;
    state.garageMods.brakeTier = 0;
    state.garageMods.stanceTier = 0;
    state.garageMods.camberTier = 0;
    applyCustomPaint(paintPresets[0].hex, 'gloss');
    applyWheelRimPaint(null);
    applyCaliperPaint(null);
    applyWindowTint('stock');
    applyCustomPlate(createVehicleDefaultPlateSpec());
    applyLightMods({ headlightHex: '#fff5e0', neonHex: '' });
    syncCustomPartsVisibility();
    syncTransform();
    return true;
  }

  function applyWheelRimPaint(hex) {
    if (!state.isGarageCustomizable) return false;
    state.garageMods.rimHex = hex || '';
    for (const mat of rimMaterials) {
      if (!mat) continue;
      if (!hex && mat.userData?.origRimColor) {
        mat.color?.copy?.(mat.userData.origRimColor);
        if ((mat.userData.isBikeRim || !config.isBike) && !mat.userData.splitCarSpokeRim && 'origRimMap' in mat.userData) {
          mat.map = mat.userData.origRimMap;
        }
        if (mat.userData.splitCarSpokeRim || !config.isBike) {
          if (typeof mat.userData.origMetalness === 'number') mat.metalness = mat.userData.origMetalness;
          if (typeof mat.userData.origRoughness === 'number') mat.roughness = mat.userData.origRoughness;
        }
      } else if (hex) {
        if (!config.isBike && !mat.userData?.splitCarSpokeRim) {
          if (mat.map && !('origRimMap' in (mat.userData || {}))) {
            mat.userData = { ...(mat.userData || {}), origRimMap: mat.map };
          }
          mat.map = null;
          mat.metalness = Math.max(0.72, mat.metalness ?? 0.72);
          mat.roughness = Math.min(0.24, mat.roughness ?? 0.24);
        } else if (mat.userData?.isBikeRim) {
          mat.map = null;
        }
        mat.color?.set?.(hex);
        if (mat.userData?.splitCarSpokeRim) {
          // Baked silver/grey wheel textures darken multiplied tint: boost spoke RGB & ease metalness so metallic paint pops while dark gaps stay dark
          mat.color?.multiplyScalar?.(1.85);
          mat.metalness = 0.36;
          mat.roughness = 0.24;
        }
      }
      mat.needsUpdate = true;
    }
    return true;
  }

  function applyCaliperPaint(hex) {
    if (!state.isGarageCustomizable) return false;
    state.garageMods.customCaliperActive = Boolean(hex);
    state.garageMods.caliperHex = hex || '#dc2626';
    for (const mat of caliperMats) {
      if (!mat) continue;
      if (!hex) {
        if (mat.userData?.origCaliperColor) mat.color?.copy?.(mat.userData.origCaliperColor);
        if ('origCaliperMap' in (mat.userData || {})) mat.map = mat.userData.origCaliperMap;
        if (typeof mat.userData?.origMetalness === 'number') mat.metalness = mat.userData.origMetalness;
        if (typeof mat.userData?.origRoughness === 'number') mat.roughness = mat.userData.origRoughness;
      } else {
        if (mat.map && !('origCaliperMap' in (mat.userData || {}))) {
          mat.userData = { ...(mat.userData || {}), origCaliperMap: mat.map };
        }
        mat.map = null;
        mat.color?.set?.(hex);
        mat.metalness = 0.62;
        mat.roughness = 0.22;
      }
      mat.needsUpdate = true;
    }
    return true;
  }

  function applyWindowTint(tint) {
    if (!state.isGarageCustomizable || config.isBike) return false;
    const valid = ['stock', 'light', 'dark', 'limo'];
    state.garageMods.windowTint = valid.includes(tint) ? tint : 'stock';
    syncWindowTintAppearance(true);
    return true;
  }

  function applyPlateStyle(style) {
    if (!state.isGarageCustomizable) return false;
    const frontOn = !config.isBike;
    if (style === 'removed') {
      return applyCustomPlate({ frontVisible: false, rearVisible: false });
    }
    if (style === 'stock' || style === 'blank') {
      return applyCustomPlate({ mode: 'blank', theme: 'brta_white', frontVisible: frontOn, rearVisible: true });
    }
    const mappedTheme = style === 'dhaka_metro' ? 'brta_white' : style;
    return applyCustomPlate({ mode: 'custom', theme: mappedTheme, frontVisible: frontOn, rearVisible: true });
  }

  function revGarageEngine() {
    if (!state.isGarageCustomizable) return false;
    ensureAudio();
    garageRevTimer = 0.95;
    if (hasActiveExhaust()) {
      spawnExhaustSmokePuff(1.0, 0);
      spawnExhaustSmokePuff(0.9, 0);
    }
    updateEngineAudio(true, 3400, 1.0, 0);
    return true;
  }

  function applyPerformanceMods({ engineTier, turboTier, brakeTier, stanceTier, camberTier } = {}) {
    if (!state.isGarageCustomizable) return false;
    if (typeof engineTier === 'number') state.garageMods.engineTier = THREE.MathUtils.clamp(engineTier, 0, 3);
    if (typeof turboTier === 'number') state.garageMods.turboTier = THREE.MathUtils.clamp(turboTier, 0, 2);
    if (typeof brakeTier === 'number') state.garageMods.brakeTier = THREE.MathUtils.clamp(brakeTier, 0, 3);
    if (typeof stanceTier === 'number') state.garageMods.stanceTier = THREE.MathUtils.clamp(stanceTier, 0, 2);
    if (typeof camberTier === 'number') state.garageMods.camberTier = THREE.MathUtils.clamp(camberTier, 0, 2);
    syncTransform();
    return true;
  }

  function applyLightMods({ headlightHex, neonHex } = {}) {
    if (!state.isGarageCustomizable) return false;
    if (headlightHex) {
      state.garageMods.headlightHex = headlightHex;
      for (const m of drlMats) {
        if (m?.emissive) m.emissive.set(headlightHex);
        if (m?.color && !m.userData?.isBlackGlossActive) m.color.set(headlightHex);
        if (m?.userData?.origLightColor) m.userData.origLightColor.set(headlightHex);
        if (m?.userData?.origLightEmissive) m.userData.origLightEmissive.set(headlightHex);
      }
      if (bikeHeadlightUnit?.bulbMat) {
        bikeHeadlightUnit.bulbMat.emissive.set(headlightHex);
      }
      syncPooledHeadlights();
    }
    if (neonHex !== undefined) {
      state.garageMods.neonHex = neonHex || null;
      if (neonHex) {
        neonMat.color.set(neonHex);
        neonUnderglowMesh.visible = true;
      } else {
        neonUnderglowMesh.visible = false;
      }
    }
    return true;
  }

  function getGarageModState() {
    const gm = state.garageMods;
    const p = gm.parts || {};
    const topMult = 1 + (gm.engineTier || 0) * 0.06 + (gm.turboTier || 0) * 0.07;
    const powerMult = 1 + (gm.engineTier || 0) * 0.14 + (gm.turboTier || 0) * 0.12;
    const brakeMult = 1 + (gm.brakeTier || 0) * 0.16;
    const aeroGrip = !config.isBike
      ? ((p.spoilerMode === 'gt_wing' ? 0.08 : (p.spoilerMode === 'lip' ? 0.035 : 0)) + (p.frontSplitter ? 0.045 : 0))
      : 0;
    const stanceGrip = (gm.stanceTier || 0) * 0.055;
    const baseGripVal = (config.isBMW ? 9.6 : (config.isBike ? 10.4 : (config.isCNG ? 7.0 : 8.0))) * (1 + aeroGrip + stanceGrip);
    const baseBrakeVal = (config.isBike ? 26.5 : ((config.isTata2515 || config.isBus) ? 20.5 : 25.5)) * brakeMult;
    const topKmh = Math.round((config.maxSpeed || 25) * 3.6 * topMult);
    const boostKmh = Math.round((config.boostMaxSpeed || 35) * 3.6 * topMult);
    return {
      ...gm,
      parts: { ...p },
      plateSpec: { ...(gm.plateSpec || createVehicleDefaultPlateSpec()) },
      name: state.name,
      badge: state.badge,
      health: state.health,
      maxHealth: state.maxHealth,
      isBike: Boolean(config.isBike),
      isHeavyVehicle: Boolean(config.isTata2515 || config.isBus || config.isGameReadyBus),
      bikeResolvedMountMode: config.isBike ? resolveBikeMountAnchor().mode : 'none',
      hasDoors: Object.keys(carDoors).length > 0,
      mirrorLabel: baseCfgId === 'ktm_dirt_bike' ? 'Handguards' : 'Mirrors',
      capabilities: {
        paint: paintMaterials.length > 0 || Boolean(tataTruckApi),
        accent: accentMats.length > 0,
        rims: rimMaterials.length > 0,
        calipers: caliperMats.length > 0,
        windowTint: !config.isBike && windowTintMats.length > 0,
        plates: Boolean(state.isGarageCustomizable),
        bikePlateSetup: Boolean(config.isBike),
        mirrors: customPartsMap.mirrors.length > 0,
        backPanel: customPartsMap.backPanel.length > 0,
        rearFender: customPartsMap.rearFender.length > 0 || rearPlateMeshes.length > 0 || bikeRearIndBulbs.length > 0,
        sareeGuard: customPartsMap.sareeGuard.length > 0,
        visor: customPartsMap.visor.length > 0,
        frontFender: customPartsMap.frontFender.length > 0,
        forks: forkTintMats.length > 0,
        bikeExhaust: Boolean(bikeScExhaustGroup || customPartsMap.exhaustAll.length > 0 || customPartsMap.exhaustMuff.length > 0 || bikeExhaustDetail),
        bikeHeadlightTint: Boolean(config.isBike && bikeHeadlightGlossMats.length > 0),
        bikeIndicatorTint: Boolean(config.isBike && bikeIndicatorGlossMats.length > 0),
        doors: Object.keys(carDoors).length > 0,
        frontSplitter: Boolean(carAeroKit),
        spoiler: Boolean(carAeroKit),
        carExhaust: Boolean(carAeroKit),
      },
      specs: {
        topKmh,
        boostKmh,
        speedPct: Math.round(THREE.MathUtils.clamp(topKmh / 250, 0.18, 1) * 100),
        accelPct: Math.round(THREE.MathUtils.clamp(((config.engineForce || 14.5) * powerMult) / 34, 0.18, 1) * 100),
        brakePct: Math.round(THREE.MathUtils.clamp(baseBrakeVal / 40, 0.24, 1) * 100),
        handlingPct: Math.round(THREE.MathUtils.clamp(baseGripVal / 13.5, 0.22, 1) * 100),
      },
    };
  }

  return {
    group: root,
    state,
    enterCar,
    enterAICar,
    exitAICar,
    setAIControl,
    toggleRideSeat,
    setPassengerSeatIndex,
    cyclePassengerSeat,
    findNearestVanSeatIndex,
    getVanSeatPose,
    exitCar,
    distanceToPlayer,
    isPlayerNear,
    getPrompt,
    cyclePaintColor,
    cycleCameraMode,
    setCameraMode,
    toggleDoor,
    toggleAllDoors,
    getDoorStates,
    getInteriorCameraPose,
    toggleHeadlights,
    togglePoliceSiren,
    setPoliceSirenMode,
    setPoliceYelpHeld,
    pulsePoliceYelp,
    playHorn,
    playDoorSound,
    playSeatbeltSound,
    playKickstandSound,
    setKickstandDeploy,
    setDriverDoorOpen,
    getRickshawAnchors,
    getRickshawPovCameraPose,
    getCarDriverAnchors,
    getBikeRiderAnchors,
    getBikePovCameraPose,
    canCustomizeInGarage,
    repairFull,
    applyCustomPaint,
    applyAccentTrimPaint,
    applyWheelRimPaint,
    applyCaliperPaint,
    applyWindowTint,
    applyPlateStyle,
    applyCustomPlate,
    revGarageEngine,
    applyPerformanceMods,
    applyLightMods,
    applyPartMods,
    resetGarageStock,
    getGarageModState,
    spawnAt(x, z, heading = 0, baseGroundY = 0) {
      const groundOffset = typeof config.groundOffset === 'number' ? Math.max(0.001, config.groundOffset) : 0.001;
      const sy = (Number.isFinite(baseGroundY) ? baseGroundY : 0) + groundOffset;
      state.pos.set(x, sy, z);
      state.heading = heading;
      state.speed = 0;
      state.lateralVel = 0;
      state.steerAngle = 0;
      state.velY = 0;
      state.grounded = true;
      state.pitch = 0;
      state.roll = 0;
      state.terrainPitch = 0;
      state.terrainRoll = 0;
      state.dynPitch = 0;
      state.dynPitchVel = 0;
      state.dynRoll = 0;
      state.dynRollVel = 0;
      state.suspHeave = 0;
      state.suspHeaveVel = 0;
      state.lastGroundY = sy;
      state._groundSettled = false;
      state.wheelTargetY.fill(sy - groundOffset);
      state.prevWheelRawY.fill(sy - groundOffset);
      state.wheelBumpOffset.fill(0);
      state.wheelBumpVel.fill(0);
      state._wheelTerrainInit = false;
      state.curbAudioCooldown = 0;
      state.frontSuspOffset = 0;
      state.frontSuspVel = 0;
      state.rearSuspOffset = 0;
      state.rearSuspVel = 0;
      state.lastImpactIntensity = 0;
      state.crashCooldown = 0;
      state.poleHitCooldown = 0;
      state.health = state.maxHealth;
      state.slipIntensity = 0;
      state.kickstandDeploy = (state.hasKickstand && !state.driving) ? 1.0 : 0.0;
      syncTransform();
    },
    destroy() {
      if (loadRetryTimer) { clearTimeout(loadRetryTimer); loadRetryTimer = null; }
      state.driving = false;
      clearSpawnPad();
      policeKitApi?.stopSiren?.();
      updateEngineAudio(false, 920, 0);
      try { osc1?.stop?.(); } catch {}
      try { osc2?.stop?.(); } catch {}
      try { osc3?.stop?.(); } catch {}
      try { lfoOsc?.stop?.(); } catch {}
      try { pedalNoiseSrc?.stop?.(); } catch {}
      try { bikeCruiseSrc?.stop?.(); } catch {}
      try { bikeSprintSrc?.stop?.(); } catch {}
      try { bikeFwMidSrc?.stop?.(); } catch {}
      try { bikeFwFastSrc?.stop?.(); } catch {}
      try { screechNoiseSrc?.stop?.(); } catch {}
      osc1 = null;
      osc2 = null;
      osc3 = null;
      lfoOsc = null;
      pedalNoiseSrc = null;
      bikeCruiseSrc = null;
      bikeSprintSrc = null;
      bikeFwMidSrc = null;
      bikeFwFastSrc = null;
      bikeAudioReady = false;
      bikeAudioLoading = false;
      screechNoiseSrc = null;
      screechFilter = null;
      if (audioCtx) {
        try { audioCtx.close?.(); } catch {}
        audioCtx = null;
      }
      for (const p of tireSmokePuffs) {
        scene.remove(p.mesh);
        p.mesh.geometry?.dispose?.();
        p.mesh.material?.dispose?.();
      }
      tireSmokePuffs.length = 0;
      for (const p of exhaustSmokePuffs) {
        scene.remove(p.mesh);
        p.mesh.geometry?.dispose?.();
        p.mesh.material?.dispose?.();
      }
      exhaustSmokePuffs.length = 0;
      smokeTex?.dispose?.();
      // Dispose all vehicle-owned GPU textures (fixes ~180 MB/vehicle VRAM leak on Alphard/Civic/GSXR despawn!)
      const disposedTex = new Set();
      const disposeMatTex = (m) => {
        if (!m) return;
        const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'clearcoatNormalMap'];
        for (let i = 0; i < texKeys.length; i++) {
          const t = m[texKeys[i]];
          if (t && t !== activeEnvMap && !t.userData?._sharedTexture && !disposedTex.has(t)) {
            disposedTex.add(t);
            try { t.dispose?.(); } catch {}
          }
        }
        try { m.dispose?.(); } catch {}
      };
      root.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.geometry?.dispose?.();
        if (Array.isArray(obj.material)) {
          for (const m of obj.material) disposeMatTex(m);
        } else {
          disposeMatTex(obj.material);
        }
      });
      if (root.parent) root.parent.remove(root);
    },
    ensureLoaded,
    setVisibilityAndShadow,
    setEnvironmentMap,
    setQualityMode,
    update,
  };
}

/**
 * Builds the entire drivable car fleet (BMW M3, Toyota Alphard 2025, Toyota Corolla 2017).
 */
export function createDrivableCarFleet(scene, manager) {
  return CAR_FLEET_CONFIGS.map((cfg) => createDrivableCar(scene, manager, cfg));
}

export function createDrivableBMW(scene, manager) {
  return createDrivableCar(scene, manager, CAR_FLEET_CONFIGS[0]);
}
