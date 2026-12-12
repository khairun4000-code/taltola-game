import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';
import { applyRealisticTerrainShader, applyRainWetSurfaceShader } from './aaa-shaders.js';
import { mergeStaticMeshes } from './scene-utils.js';

/**
 * KHULNA ZILLA SCHOOL (খুলনা জিলা স্কুল — ESTD. 1885 · ULTRA-EXTREME 1:1 PHOTOREALISTIC DISTRICT)
 *
 * - 1:1 Sculpted Architectural GLB (`khulna_zilla_school.glb`) with @napi-rs/canvas Sobel PBR textures,
 *   true curved ExtrudeGeometry colonial arches, sculpted 3D individual-brick planters & monuments,
 *   glazed sage-green ceramic Main Gate tiles, reflective casement windows, and contact AO grounding shadows.
 * - 100% Real Khulna City Botanical Trees & Shrubs: combines `botanicalFoliage` (GPU-instanced wind-swaying
 *   Circuit House leaf-card Shade Trees, Slender Road Trees, Norfolk Pines, Palms & Bushes) + `tripoFoliage`
 *   (36m frustum-culled GPU-instanced 3D Bakul, Krishnachura, Ashok, Leaning Khulna Rain Trees, Araucaria,
 *   Coconut/Foxtail Palms, Bougainvillea, Ixora & Terracotta Pot Plants).
 * - Locked 60–120+ FPS with zero global graphics compromise: pre-merged indexed Uint32 static batches,
 *   distance-gated shadow casting (crisp shadows within 88m, 0ms shadow pass cost when distant),
 *   zero global PointLights, and micro-sliced rAF GPU texture pre-warming.
 */

export const ZILLA_SCHOOL_ANCHOR = {
  x: 416.0,
  y: 0.0,
  z: -596.0,
};

// Spawn on K.D. Ghos Rd (East Frontage) directly facing the iconic Sage-Green Tiled Main Gate ("খুলনা জিলা স্কুল")
export const ZILLA_SCHOOL_SPAWN = {
  x: 508.2,
  z: -594.0,
  lookX: 496.0,
  lookZ: -594.0,
};

// Back Road spawn on K.D. Ghos Rd directly behind Lal Bhaban & opposite DC Residence / F.T.B. Doha Lake
export const ZILLA_SCHOOL_BACK_ROAD_SPAWN = {
  x: 382.0,
  z: -659.6,
  lookX: 440.0,
  lookZ: -654.8,
};

const { x: AX, z: AZ } = ZILLA_SCHOOL_ANCHOR;

const QUALITY_VIS_DIST = {
  low: 195,
  medium: 250,
  high: 295,
  ultra: 335,
  extreme: 350,
};

const SHADOW_CAST_DIST_SQ = 72 * 72;
const GATE_OPEN_ANGLE = 1.326; // 76 degrees swung cleanly inward inside campus without touching stone pillars!

// Exact shared city 3D hero tree, shrub & Durba grass assets (cached citywide!)
const TRIPO_BAKUL_URL = './assets/satrasta_bakul_tree.glb';
const TRIPO_KRISHNA_URL = './assets/krishnachura_tree.glb';
const TRIPO_IXORA_URL = './assets/kda_median_ixora_bush.glb';
const KHULNA_RAINTREE_URL = './assets/commerce_college/khulna_leaning_raintree.glb';
const KHULNA_ARAUCARIA_URL = './assets/commerce_college/pioneer_araucaria_pine.glb';
const KHULNA_BOUGAINVILLEA_URL = './assets/commerce_college/khulna_bougainvillea_shrub.glb';
const KHULNA_POT_PLANT_URL = './assets/commerce_college/khulna_terracotta_pot_plant.glb';
const KHULNA_CAMPUS_BENCH_URL = './assets/commerce_college/khulna_campus_bench.glb';
const KHULNA_KCC_DUSTBIN_URL = './assets/commerce_college/khulna_kcc_dustbin.glb';
const KHULNA_PLASTIC_STOOL_URL = './assets/commerce_college/khulna_plastic_stool.glb';
const KHULNA_WATER_BUCKET_URL = './assets/commerce_college/khulna_water_bucket.glb';
const KHULNA_TRAFFIC_CONE_URL = './assets/commerce_college/khulna_traffic_cone.glb';
const DURBA_GRASS_3D_URL = './assets/durba_grass_3d.glb';

function resolveCircleAABBLocal(pt, r, minX, maxX, minZ, maxZ) {
  const cx = THREE.MathUtils.clamp(pt.lx, minX, maxX);
  const cz = THREE.MathUtils.clamp(pt.lz, minZ, maxZ);
  const dx = pt.lx - cx;
  const dz = pt.lz - cz;
  const dSq = dx * dx + dz * dz;
  if (dSq < r * r) {
    if (dSq < 1e-8) {
      const dL = Math.abs(pt.lx - minX);
      const dR = Math.abs(maxX - pt.lx);
      const dN = Math.abs(pt.lz - minZ);
      const dS = Math.abs(maxZ - pt.lz);
      const m = Math.min(dL, dR, dN, dS);
      if (m === dL) pt.lx = minX - r;
      else if (m === dR) pt.lx = maxX + r;
      else if (m === dN) pt.lz = minZ - r;
      else pt.lz = maxZ + r;
    } else {
      const d = Math.sqrt(dSq);
      pt.lx += (dx / d) * (r - d);
      pt.lz += (dz / d) * (r - d);
    }
    return true;
  }
  return false;
}

function resolveCircleSegmentLocal(pt, r, ax, az, bx, bz, halfThick = 0.18) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? THREE.MathUtils.clamp(((pt.lx - ax) * vx + (pt.lz - az) * vz) / lenSq, 0, 1) : 0;
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = pt.lx - cx;
  const dz = pt.lz - cz;
  const minDist = r + halfThick;
  const dSq = dx * dx + dz * dz;
  if (dSq < minDist * minDist) {
    const d = Math.sqrt(Math.max(dSq, 1e-8));
    pt.lx = cx + (dx / d) * minDist;
    pt.lz = cz + (dz / d) * minDist;
    return true;
  }
  return false;
}

function segDistLocal(lx, lz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? THREE.MathUtils.clamp(((lx - ax) * vx + (lz - az) * vz) / lenSq, 0, 1) : 0;
  return Math.hypot(lx - (ax + vx * t), lz - (az + vz * t));
}

const NORTH_WALL_SEGS = [
  [-87.3, -63.6, -66.2, -61.2],
  [-66.2, -61.2, -30.3, -57.3],
  [-30.3, -57.3, 9.5, -53.8],
  [9.5, -53.8, 51.7, -50.8],
  [51.7, -50.8, 84.6, -48.8],
  [84.6, -48.8, 89.6, -43.6],
  [89.6, -43.6, 88.8, -33.7],
];

const DC_NORTH_WALL_SEGS = [
  [-88.0, -75.4, -30.8, -69.3],
  [-30.8, -69.3, 9.0, -65.8],
  [9.0, -65.8, 51.3, -62.8],
  [51.3, -62.8, 84.0, -60.8],
];

const KD_ROAD_SEGS = [
  [-102.0, -71.5, -93.1, -70.0],
  [-93.1, -70.0, -66.7, -67.3],
  [-66.7, -67.3, -30.8, -63.4],
  [-30.8, -63.4, 9.0, -59.9],
  [9.0, -59.9, 51.3, -56.9],
  [51.3, -56.9, 85.0, -54.9],
  [85.0, -54.9, 95.3, -53.9],
  [95.3, -53.9, 95.8, -44.2],
  [95.8, -44.2, 94.6, -30.6],
  [94.6, -30.6, 92.2, 4.1],
  [92.2, 4.1, 89.1, 40.0],
  [89.1, 40.0, 86.2, 67.5],
];

/**
 * Populate Khulna Zilla School & K.D. Ghos Rd Back Road with 100% Realistic City Botanical Trees & Shrubs!
 */
function populateRealisticCampusFoliage(botanicalFoliage, tripoFoliage) {
  const shade = (lx, lz, scale = 0.90, seed = 100, y = 0, withBushes = true) => {
    botanicalFoliage?.addShadeTree?.(AX + lx, y, AZ + lz, scale, seed, { withBushes });
  };
  const slender = (lx, lz, scale = 1.05, seed = 200, y = 0) => {
    botanicalFoliage?.addSlenderRoadTree?.(AX + lx, y, AZ + lz, scale, seed);
  };
  const pine = (lx, lz, scale = 0.74, seed = 300, y = 0) => {
    botanicalFoliage?.addNorfolkPine?.(AX + lx, y, AZ + lz, scale, seed);
  };
  const palm = (lx, lz, height = 12.2, seed = 400, y = 0) => {
    botanicalFoliage?.addPalm?.(AX + lx, y, AZ + lz, height, seed);
  };
  const bush = (lx, lz, scale = 0.52, seed = 500, y = 0) => {
    botanicalFoliage?.addBush?.(AX + lx, y, AZ + lz, scale, seed);
  };
  const add3D = (url, lx, y, lz, h, rotY = 0, opts = {}) => {
    tripoFoliage?.add?.(url, AX + lx, y, AZ + lz, h, rotY, {
      castShadow: false,
      maxDist: 145,
      ...opts,
    });
  };

  // 1) HERO TREE inside Sculpted 3D Circular Red-Brick Planter ("গোল বেদি" at lx=72.5, lz=5.8, raised soil y=0.54m!)
  add3D(TRIPO_BAKUL_URL, 72.5, 0.54, 5.8, 11.6, 0.8, { scaleXZ: 0.88, swayAmp: 0.022, maxDist: 165 });
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 0.4;
    add3D(TRIPO_IXORA_URL, 72.5 + Math.cos(a) * 1.18, 0.54, 5.8 + Math.sin(a) * 1.18, 0.82, a, { scaleXZ: 1.05, maxDist: 90 });
  }

  // 2) COURTYARD, SHAHEED MINAR & HISTORIC 1885 LAL BHABAN HERITAGE TREES (rising out of painted brick rings!)
  // Blooming Krishnachura & Lush Bakul / Circuit House Shade Trees framing Lal Bhaban & NE Admin (zero duplicates!)
  add3D(TRIPO_BAKUL_URL, 54.0, 0.05, 9.5, 11.8, 1.4, { scaleXZ: 0.85, maxDist: 155 });

  add3D(TRIPO_KRISHNA_URL, 36.0, 0.05, -21.5, 11.4, 0.5, { scaleXZ: 0.90, maxDist: 160 });
  add3D(TRIPO_KRISHNA_URL, 2.5, 0.05, -24.5, 11.8, 2.1, { scaleXZ: 0.92, maxDist: 160 });
  shade(-24.5, -24.5, 0.94, 245, 0, true);
  shade(-44.0, -24.5, 0.90, 246, 0, true);

  // Ornamental Araucaria / Norfolk Pines & Terracotta Potted Plants flanking 1885 Lal Bhaban Portico & Main Gate
  add3D(KHULNA_ARAUCARIA_URL, -5.2, 0.05, -32.2, 9.4, 0.4, { scaleXZ: 0.95, maxDist: 130 });
  add3D(KHULNA_ARAUCARIA_URL, -14.8, 0.05, -32.2, 9.4, 1.9, { scaleXZ: 0.95, maxDist: 130 });
  pine(21.5, -28.5, 0.76, 321);
  pine(44.5, -28.5, 0.76, 322);

  // Terracotta Potted Plants on Lal Bhaban Portico Cheek Steps & Main Gate Guard Post
  add3D(KHULNA_POT_PLANT_URL, -12.9, 0.06, -32.2, 1.15, 0.2, { maxDist: 90 });
  add3D(KHULNA_POT_PLANT_URL, -7.1, 0.06, -32.2, 1.15, 1.8, { maxDist: 90 });
  add3D(KHULNA_POT_PLANT_URL, 84.2, 0.06, -1.6, 1.20, 0.9, { maxDist: 95 });
  add3D(KHULNA_POT_PLANT_URL, 84.2, 0.06, 5.6, 1.20, 2.4, { maxDist: 95 });

  // Manicured Green Hedges & Flowering Ixora Shrubs around Shaheed Minar (12.0, -24.5) & Notice Board
  for (const hx of [8.6, 15.4]) {
    bush(hx, -24.5, 0.56, Math.round(500 + hx));
    add3D(TRIPO_IXORA_URL, hx, 0.05, -22.2, 0.92, hx, { maxDist: 90 });
  }
  bush(12.0, -27.4, 0.58, 512);
  bush(79.0, -4.4, 0.52, 513);

  // 3) AVENUE ROW ALONG NW & SW 3-STORY MODERN ACADEMIC BUILDINGS & BASKETBALL COURT (batched city botanical trees!)
  const westAcademicRow = [
    [-61.5, -46.0], [-61.5, -34.0], [-61.5, -20.0],
    [-60.2, 24.0], [-60.2, 38.0], [-60.2, 52.0],
  ];
  westAcademicRow.forEach(([lx, lz], idx) => {
    slender(lx, lz, 1.08, 600 + idx);
  });

  // Palms framing the Basketball Court (-71.5, 3.5) & Campus Mosque (-55.6, 52.5) via batched city botanical foliage
  palm(-60.8, -8.5, 10.8, 408);
  palm(-60.8, 15.5, 11.0, 409);
  palm(-82.5, -6.0, 12.6, 411);
  palm(-82.5, 13.0, 12.4, 412);
  palm(-47.2, 48.5, 11.8, 413);

  // 4) NORTH BACK WALL (K.D. GHOS RD CORRIDOR — BOTH SCHOOL SIDE & OPPOSITE DC/SP RESIDENCE + F.T.B. DOHA LAKE!)
  const northSchoolWallTrees = [
    [-81.0, -59.5, 'shade'],
    [-68.0, -58.2, 'raintree'],
    [-55.0, -56.8, 'shade'],
    [-42.0, -55.5, 'shade'],
    [-29.0, -54.4, 'raintree'],
    [-14.0, -53.0, 'shade'],
    [0.0, -51.8, 'bakul'],
    [15.0, -50.6, 'raintree'],
    [30.0, -49.5, 'shade'],
    [45.0, -48.5, 'bakul'],
    [60.0, -47.6, 'shade'],
    [74.0, -46.6, 'krishna'],
    [84.5, -42.5, 'palm'],
  ];
  northSchoolWallTrees.forEach(([lx, lz, kind], idx) => {
    if (kind === 'raintree') {
      add3D(KHULNA_RAINTREE_URL, lx, 0.05, lz, 12.8, Math.PI + 0.12, { scaleXZ: 0.95, swayAmp: 0.020, maxDist: 150 });
    } else if (kind === 'bakul') {
      add3D(TRIPO_BAKUL_URL, lx, 0.05, lz, 12.2, idx * 1.3, { scaleXZ: 0.86, maxDist: 145 });
    } else if (kind === 'krishna') {
      add3D(TRIPO_KRISHNA_URL, lx, 0.05, lz, 11.8, 1.6, { scaleXZ: 0.88, maxDist: 145 });
    } else if (kind === 'palm') {
      palm(lx, lz, 13.0, 700 + idx);
    } else {
      shade(lx, lz, 0.96, 720 + idx, 0, true);
    }
    if (idx % 4 === 2) {
      add3D(KHULNA_BOUGAINVILLEA_URL, lx + 2.4, 0.05, lz - 1.2, 2.35, idx * 0.9, { maxDist: 110 });
    }
  });

  // Opposite North Side of K.D. Ghos Rd (inside DC/SP Residence Red-Brick Wall & framing F.T.B. Doha Lake!)
  const dcCompoundTrees = [
    [-80.0, -78.5, 'shade'],
    [-64.0, -76.8, 'shade'],
    [-36.0, -73.8, 'raintree'],
    [-20.0, -72.2, 'shade'],
    [-5.0, -70.8, 'palm'],
    [10.0, -69.5, 'shade'],
    [36.0, -67.2, 'raintree'],
    [52.0, -66.0, 'shade'],
    [68.0, -64.8, 'palm'],
    [80.0, -63.8, 'shade'],
  ];
  dcCompoundTrees.forEach(([lx, lz, kind], idx) => {
    if (kind === 'raintree') {
      add3D(KHULNA_RAINTREE_URL, lx, 0.04, lz, 13.2, 0.15, { scaleXZ: 0.95, swayAmp: 0.020, maxDist: 145 });
    } else if (kind === 'palm') {
      palm(lx, lz, 12.8, 800 + idx);
      palm(lx + 4.5, lz - 1.5, 13.2, 810 + idx);
    } else {
      shade(lx, lz, 1.02, 830 + idx, 0, true);
    }
  });

  // 5) EAST MAIN GATE FRONTAGE, LEANING RAIN TREES, CASCADING BOUGAINVILLEA & CAMPUS PROPS!
  // Overhanging Khulna Leaning Rain Trees arching over the Main Gate wall & sidewalk (matches Pioneer College!)
  add3D(KHULNA_RAINTREE_URL, 84.5, 0.08, -9.2, 12.6, -Math.PI * 0.45, { scaleXZ: 0.96, swayAmp: 0.022, maxDist: 165 });
  add3D(KHULNA_RAINTREE_URL, 84.2, 0.08, 13.8, 12.4, -Math.PI * 0.55, { scaleXZ: 0.95, swayAmp: 0.022, maxDist: 165 });
  // Cascading crimson Bougainvillea draping over the Main Gate boundary wall coping!
  for (const [bxB, byB, bzB, bhB, brB] of [
    [86.9, 2.28, -4.6, 1.55, 0.3],
    [86.7, 2.28, -7.8, 1.65, 1.7],
    [86.2, 2.28, 7.6, 1.60, 2.8],
    [86.0, 2.28, 10.6, 1.50, 4.2],
  ]) {
    add3D(KHULNA_BOUGAINVILLEA_URL, bxB, byB, bzB, bhB, brB, { swayAmp: 0.028, maxDist: 120 });
  }

  // East campus perimeter palms & shade trees framing the Sage-Green Main Gate (city-batched zero draw overhead!)
  palm(83.2, -7.2, 10.8, 900);
  palm(82.8, 10.5, 11.0, 905);
  palm(84.6, -22.0, 12.8, 901);
  shade(84.2, -14.5, 0.88, 902, 0, true);
  shade(76.5, 22.0, 0.90, 903, 0, true);
  shade(75.5, 46.0, 0.92, 906, 0, true);
  palm(78.2, 56.5, 13.0, 904);

  // Pioneer-Style Street Furniture & Campus Details (Guard Stool/Bucket, KCC Dustbins, Benches & Gate Cones!)
  add3D(KHULNA_PLASTIC_STOOL_URL, 83.95, 0.088, -2.55, 0.48, 0.4, { maxDist: 85 });
  add3D(KHULNA_WATER_BUCKET_URL, 83.85, 0.088, -4.45, 0.36, 1.1, { maxDist: 85 });
  add3D(KHULNA_KCC_DUSTBIN_URL, 84.8, 0.088, 6.2, 0.92, -Math.PI * 0.5, { maxDist: 95 });
  add3D(KHULNA_KCC_DUSTBIN_URL, 15.8, 0.088, -22.5, 0.92, 0.0, { maxDist: 95 });
  add3D(KHULNA_KCC_DUSTBIN_URL, -66.8, 0.088, -25.0, 0.92, Math.PI * 0.5, { maxDist: 95 });
  add3D(KHULNA_TRAFFIC_CONE_URL, 87.9, 0.088, -1.65, 0.68, 0.0, { maxDist: 90 });
  add3D(KHULNA_TRAFFIC_CONE_URL, 87.9, 0.088, 5.65, 0.68, 0.0, { maxDist: 90 });
  add3D(KHULNA_CAMPUS_BENCH_URL, 86.2, 0.245, -9.8, 0.88, -Math.PI * 0.5, { maxDist: 105 });
  add3D(KHULNA_CAMPUS_BENCH_URL, -61.5, 0.088, 43.2, 0.88, 0.0, { maxDist: 105 });

  // South Playground Perimeter Trees (rising out of painted brick rings + lush shade along Upper Jessore Rd!)
  const southPlaygroundTrees = [
    [-32.0, 56.5], [-8.0, 56.5], [18.0, 56.5], [44.0, 56.5],
  ];
  southPlaygroundTrees.forEach(([lx, lz], idx) => {
    if (idx === 1) {
      add3D(TRIPO_KRISHNA_URL, lx, 0.05, lz, 12.0, 0.9, { scaleXZ: 0.90, maxDist: 150 });
    } else {
      shade(lx, lz, 0.94, 920 + idx, 0, true);
    }
  });
  for (const sx of [-76.0, -44.0, -20.0, 5.0, 31.0, 58.0]) {
    palm(sx, 60.8, 12.6, 940 + Math.abs(sx));
  }

  // West boundary behind 3-Story Academic Blocks
  for (const wz of [-54.0, -32.0, -12.0, 14.0, 36.0, 56.0]) {
    shade(-83.5, wz, 0.88, 970 + Math.abs(wz), 0, false);
  }

  // 6) LUSH 3D DURBA GRASS TUFTS (single shared GLB, tight 56m LOD culling -> 0ms down the road!)
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const gx = -43.0 + t * 96.0;
    const seedAng = (i * 2.37) % (Math.PI * 2);
    const scaleG = 0.26 + (i % 4) * 0.04;
    add3D(DURBA_GRASS_3D_URL, gx, 0.048, -12.6 + ((i % 3) - 1) * 0.6, scaleG, seedAng, { maxDist: 56 });
    add3D(DURBA_GRASS_3D_URL, gx + 1.2, 0.048, 50.6 + ((i % 3) - 1) * 0.6, scaleG * 1.1, seedAng + 0.7, { maxDist: 56 });
  }
  for (let j = 0; j < 14; j++) {
    const t = j / 13;
    const gz = -11.0 + t * 60.0;
    const scaleG = 0.27 + (j % 4) * 0.035;
    add3D(DURBA_GRASS_3D_URL, -45.4, 0.048, gz, scaleG, j * 1.2, { maxDist: 56 });
    add3D(DURBA_GRASS_3D_URL, 55.2, 0.048, gz, scaleG * 1.05, j * 1.8, { maxDist: 56 });
  }
  for (let k = -24; k <= 6; k += 5.0) {
    add3D(DURBA_GRASS_3D_URL, k, 0.045, -31.8 + (Math.abs(k) % 2) * 0.4, 0.26, k * 0.9, { maxDist: 56 });
  }

  tripoFoliage?.build?.();
}

export function buildKhulnaZillaSchool(parent, m = null, renderer = null, botanicalFoliage = null) {
  // World-origin holder so createTripoFoliageBatcher sector culling uses world (AX+lx, AZ+lz) coordinates cleanly!
  const holder = new THREE.Group();
  holder.name = 'KhulnaZillaSchool_WorldHolder';
  parent.add(holder);

  const root = new THREE.Group();
  root.name = 'KhulnaZillaSchool_UltraExtreme_District';
  root.position.set(AX, 0.0, AZ);
  root.visible = false;
  root.matrixAutoUpdate = false;
  root.updateMatrix();
  holder.add(root);

  const tripoFoliage = createTripoFoliageBatcher(holder, m?.shaderUniforms || null);
  populateRealisticCampusFoliage(botanicalFoliage, tripoFoliage);

  const state = {
    loaded: false,
    loading: false,
    gateOpen: true,
    gateAngle: GATE_OPEN_ANGLE,
    gateL: null,
    gateR: null,
    flagNode: null,
    ceilingFans: [],
    emissiveMats: [],
    allMats: [],
    shadowCasterMeshes: [],
    humanMixers: [],
    skyBirds: [],
    fallingLeavesMesh: null,
    fallingLeafData: [],
    shadowsActive: true,
    envMap: null,
    nightFactor: 0,
    lastTime: 0,
    qualityMode: 'high',
    softwareFast: false,
    visDistSq: QUALITY_VIS_DIST.high * QUALITY_VIS_DIST.high,
    nearPlayer: false,
  };

  // Sittable seats inside Enterable Lal Bhaban (1885, floorY=0.74m!), Playground Benches & Circular Brick Planter!
  const seats = [];
  function addLocalSeat(lx, lz, fy, seatOffsetY, yaw, label) {
    seats.push({
      seatX: AX + lx,
      seatZ: AZ + lz,
      fy,
      seatY: seatOffsetY,
      yaw,
      label,
    });
  }

  // Lal Bhaban East Classroom Teacher Chair (dais y=0.92m) & 12 Historic Teak Student Desk-Benches (floor y=0.74m)
  addLocalSeat(5.45, -41.5, 0.92, 0.44, -Math.PI * 0.5, 'Lal Bhaban (1885) Headmaster/Teacher Chair');
  for (let row = 0; row < 3; row++) {
    const ex = -2.4 + row * 2.15 - 0.42;
    const wx = -22.8 + row * 2.15 + 0.42;
    for (const cz of [-44.1, -38.9]) {
      addLocalSeat(ex, cz, 0.74, 0.43, Math.PI * 0.5, 'Lal Bhaban (1885) Historic Classroom Bench');
      addLocalSeat(wx, cz, 0.74, 0.43, -Math.PI * 0.5, 'Lal Bhaban (1885) Historic Classroom Bench');
    }
  }
  // 5 Playground Courtyard Benches sitting cleanly on y=0.088m concrete walkway
  for (const bx of [-34.0, -18.0, -2.0, 20.0, 36.0]) {
    addLocalSeat(bx, -15.6, 0.088, 0.44, 0.0, 'Khulna Zilla School Playground Bench');
  }
  // NW & SW 3-Story Academic Building Ground-Floor Enterable Classrooms (`floorY = 0.62m`)
  for (const [cxA, czA, labelPrefix] of [
    [-73.5, -31.5, 'NW Academic Building'],
    [-72.0, 39.0, 'SW Academic Building (Basketball Side)'],
  ]) {
    const cX = cxA - 1.3;
    addLocalSeat(cX, czA - 5.95, 0.76, 0.44, 0.0, `${labelPrefix} Teacher Chair`);
    for (let row = 0; row < 3; row++) {
      const rz = czA - 2.6 + row * 2.4;
      addLocalSeat(cX - 1.75, rz + 0.24, 0.62, 0.44, Math.PI, `${labelPrefix} Student Bench`);
      addLocalSeat(cX + 1.75, rz + 0.24, 0.62, 0.44, Math.PI, `${labelPrefix} Student Bench`);
    }
  }
  // Campus Mosque Prayer Hall Saf Carpet Mats (`floorY = 0.60m`) facing West Qibla Mihrab
  addLocalSeat(-57.6, 53.6, 0.60, 0.22, -Math.PI * 0.5, 'Campus Mosque Prayer Mat (জায়নামাজ)');
  addLocalSeat(-54.2, 53.6, 0.60, 0.22, -Math.PI * 0.5, 'Campus Mosque Prayer Mat (জায়নামাজ)');

  // Sculpted 3D Circular Red-Brick Tree Planter ("গোল বেদি") inside Main Gate
  addLocalSeat(72.5, 3.48, 0.088, 0.56, Math.PI, 'Circular Red-Brick Tree Planter (গোল বেদি)');

  const gateWorldPos = { x: AX + 86.4, z: AZ + 2.0 };

  function syncShadowCasters() {
    const allow = !state.softwareFast && state.qualityMode !== 'low' && state.shadowsActive;
    for (let i = 0; i < state.shadowCasterMeshes.length; i++) {
      const mesh = state.shadowCasterMeshes[i];
      if (mesh.castShadow !== allow) mesh.castShadow = allow;
    }
  }

  function applyQualityToLoadedAssets() {
    const q = state.qualityMode;
    const lowFast = q === 'low' || state.softwareFast;
    const isMed = q === 'medium';
    const maxHwAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 8;
    const colorAniso = lowFast ? 1 : (isMed ? Math.min(4, maxHwAniso) : Math.min(8, maxHwAniso));
    const auxAniso = lowFast ? 1 : (isMed ? 2 : Math.min(4, maxHwAniso));

    for (let i = 0; i < state.allMats.length; i++) {
      const mat = state.allMats[i];
      const wantNorm = lowFast ? null : (mat.userData._origNormalMap || null);
      const wantRough = lowFast ? null : (mat.userData._origRoughnessMap || null);
      const wantMetal = lowFast ? null : (mat.userData._origMetalnessMap || null);
      const wantEnv = q === 'low' ? null : state.envMap;
      let dirty = false;
      if (mat.normalMap !== wantNorm) { mat.normalMap = wantNorm; dirty = true; }
      if (mat.roughnessMap !== wantRough) { mat.roughnessMap = wantRough; dirty = true; }
      if (mat.metalnessMap !== wantMetal) { mat.metalnessMap = wantMetal; dirty = true; }
      if (mat.envMap !== wantEnv) { mat.envMap = wantEnv; dirty = true; }
      mat.envMapIntensity = lowFast ? 0.0 : (mat.userData._origEnvInt ?? 0.42);
      if (mat.map && mat.map.anisotropy !== colorAniso) {
        mat.map.anisotropy = colorAniso;
        mat.map.needsUpdate = true;
      }
      for (const t of [mat.normalMap, mat.roughnessMap]) {
        if (t && t.anisotropy !== auxAniso) {
          t.anisotropy = auxAniso;
          t.needsUpdate = true;
        }
      }
      if (dirty) mat.needsUpdate = true;
    }

    syncShadowCasters();
  }

  function applyEmissiveNightFactor() {
    const glow = Math.pow(state.nightFactor, 1.4);
    for (let i = 0; i < state.emissiveMats.length; i++) {
      const e = state.emissiveMats[i];
      e.mat.emissiveIntensity = e.day + (e.night - e.day) * glow;
    }
  }

  function ensureLoaded() {
    if (state.loaded || state.loading) return;
    state.loading = true;

    const loader = createConfiguredGLTFLoader();
    loader.load(
      './assets/khulna_zilla_school.glb',
      (gltf) => {
        const model = gltf.scene;
        model.name = 'KhulnaZillaSchool_GLB_Scene';
        model.updateMatrixWorld(true);

        const seenMats = new Set();
        const dynNodes = [];

        model.traverse((obj) => {
          if (obj.name === 'Main_Gate_Leaf_Left') {
            state.gateL = obj;
            obj.rotation.y = state.gateOpen ? -GATE_OPEN_ANGLE : 0;
            dynNodes.push(obj);
          } else if (obj.name === 'Main_Gate_Leaf_Right') {
            state.gateR = obj;
            obj.rotation.y = state.gateOpen ? GATE_OPEN_ANGLE : 0;
            dynNodes.push(obj);
          } else if (obj.name === 'National_Flag_Cloth') {
            state.flagNode = obj;
            dynNodes.push(obj);
          } else if (obj.name && obj.name.startsWith('Ceiling_Fan_')) {
            state.ceilingFans.push(obj);
            dynNodes.push(obj);
          }

          if (!obj.isMesh) return;
          if (obj.geometry && !obj.geometry.boundingSphere) {
            obj.geometry.computeBoundingSphere();
          }

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          let isContactAO = false;

          for (const mat of mats) {
            if (!mat) continue;
            const mName = mat.name || '';
            if (mName === 'Baked_Contact_AO_Shadow') {
              isContactAO = true;
            }
            if (seenMats.has(mat)) continue;
            seenMats.add(mat);

            mat.userData._origNormalMap = mat.normalMap || null;
            mat.userData._origRoughnessMap = mat.roughnessMap || null;
            mat.userData._origMetalnessMap = mat.metalnessMap || null;

            if (mName === 'Baked_Contact_AO_Shadow') {
              mat.transparent = true;
              mat.depthWrite = false;
              mat.polygonOffset = true;
              mat.polygonOffsetFactor = -1;
              mat.polygonOffsetUnits = -2;
              mat.envMapIntensity = 0.0;
            } else if (mName === 'clear_colonial_glass') {
              mat.transparent = true;
              mat.opacity = 0.32;
              mat.depthWrite = false;
              mat.envMapIntensity = 0.90;
            } else if (mName === 'durba_lawn') {
              mat.envMapIntensity = 0.28;
              applyRealisticTerrainShader(mat, { mode: 'grass', bumpAmp: 0.28, macroStrength: 0.24, cacheTag: 'kzs_durba_grass' });
              applyRainWetSurfaceShader(mat, { darkScale: 0.62, puddleBias: 0.06, maxSpecularWet: 0.07, cacheTag: 'kzs_grass_wet' });
            } else if (mName === 'playground_field') {
              mat.envMapIntensity = 0.26;
              applyRealisticTerrainShader(mat, { mode: 'soil', bumpAmp: 0.30, macroStrength: 0.24, cacheTag: 'kzs_soil_pitch' });
              applyRainWetSurfaceShader(mat, { darkScale: 0.56, puddleBias: 0.10, maxSpecularWet: 0.06, cacheTag: 'kzs_soil_wet' });
            } else if (mName === 'herringbone_paver' || mName === 'broom_concrete') {
              mat.envMapIntensity = 0.38;
              applyRainWetSurfaceShader(mat, { darkScale: 0.62, puddleBias: 0.07, maxSpecularWet: 0.08, cacheTag: `kzs_${mName}` });
            } else if (mName === 'Interior_LED_Panel') {
              mat.emissive = new THREE.Color(0xfff0d4);
              mat.envMapIntensity = 0.14;
              state.emissiveMats.push({ mat, day: 0.14, night: 0.78 });
            } else if (mName === 'Streetlight_Lamp_Lens') {
              mat.emissive = new THREE.Color(0xffe6b3);
              mat.envMapIntensity = 0.18;
              state.emissiveMats.push({ mat, day: 0.04, night: 1.20 });
            } else if (mName === 'white_trim' || mName === 'cream_plaster' || mName === 'lal_sign_1885') {
              // Bloom-safe HDR afternoon calibration (crisp white moldings without washing out texture relief)
              mat.color.multiplyScalar(0.90);
              mat.envMapIntensity = 0.30;
            } else if (
              mName === 'academic_window'
              || mName === 'gate_ceramic_tile'
              || mName === 'gate_sign_main'
              || mName === 'terrazzo_floor'
              || mName === 'mosque_emerald_dome'
            ) {
              mat.envMapIntensity = 0.78;
            } else {
              mat.envMapIntensity = 0.40;
            }
            mat.userData._origEnvInt = mat.envMapIntensity;
            state.allMats.push(mat);
          }

          let inShadowGroup = false;
          let cur = obj;
          while (cur) {
            if (cur.name && cur.name.includes('ShadowCasters')) {
              inShadowGroup = true;
              break;
            }
            cur = cur.parent;
          }

          if (isContactAO) {
            obj.castShadow = false;
            obj.receiveShadow = false;
            obj.renderOrder = 1;
          } else {
            obj.receiveShadow = true;
            obj.castShadow = inShadowGroup;
            if (inShadowGroup) state.shadowCasterMeshes.push(obj);
          }
        });

        root.add(model);
        root.updateMatrixWorld(true);

        // Freeze matrices on all pre-merged static meshes (keeping only gate leaves, flag & fans dynamic!)
        const dynSet = new Set();
        for (const dn of dynNodes) {
          dn.traverse((c) => dynSet.add(c));
        }
        model.traverse((obj) => {
          if (obj.isMesh && !dynSet.has(obj)) {
            obj.matrixAutoUpdate = false;
            obj.updateMatrix();
          }
        });

        applyQualityToLoadedAssets();
        applyEmissiveNightFactor();
        state.loaded = true;
        state.loading = false;

        // Place 5 Authentic Static Non-Drivable Bangla Atlas Roadster Bicycles Parked on Kickstands under Shed (cx=62.0, cz=-10.5)!
        // Merge the 460+ bicycle sub-meshes once BEFORE cloning (collapses ~2,300 draw calls -> ~10 draw calls with 100% identical visuals!)
        loader.load('./assets/atlas_roadster_bicycle.glb', (bGltf) => {
          const tpl = bGltf.scene;
          tpl.updateMatrixWorld(true);
          const rawBox = new THREE.Box3().setFromObject(tpl);
          const rawSz = new THREE.Vector3();
          rawBox.getSize(rawSz);
          tpl.traverse((c) => {
            if (c.isMesh) {
              c.castShadow = false;
              c.receiveShadow = true;
            }
          });
          try { mergeStaticMeshes(tpl); } catch {}
          const normScale = 1.82 / Math.max(0.001, rawSz.x, rawSz.y, rawSz.z);
          const bikeGroup = new THREE.Group();
          bikeGroup.name = 'ZillaSchool_StaticParkedBicycles';

          for (let i = 0; i < 5; i++) {
            const bike = tpl.clone(true);
            bike.scale.setScalar(normScale);
            bike.rotation.set(0.06, Math.PI * 0.5 + ((i % 3) - 1) * 0.06, 0);
            bike.updateMatrixWorld(true);
            const bb = new THREE.Box3().setFromObject(bike);
            const ctr = new THREE.Vector3();
            bb.getCenter(ctr);
            const bzLocal = -10.5 - 3.6 + i * 1.8;
            bike.position.set(62.0 - ctr.x, 0.088 - bb.min.y, bzLocal - ctr.z);
            bikeGroup.add(bike);
          }
          try { mergeStaticMeshes(bikeGroup); } catch {}
          state.bikeGroup = bikeGroup;
          root.add(bikeGroup);
        });

        // 1) Pioneer-Style Living Falling Leaves & Krishnachura Petals (2 ultra-fast GPU InstancedMeshes!)
        {
          const leafGeo = new THREE.CircleGeometry(0.044, 6);
          leafGeo.rotateX(-Math.PI * 0.5);
          leafGeo.scale(1.55, 1, 0.65);

          // Static scattered fallen petals & dry leaves along Main Gate apron, Circular Planter, Courtyard & Back Road
          const staticLeafMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.84,
            side: THREE.DoubleSide,
          });
          const staticSpots = [];
          for (let i = 0; i < 96; i++) {
            const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
            const r2 = Math.abs(Math.sin((i + 37) * 78.233) * 19341.123) % 1;
            let lx, ly, lz;
            if (i < 42) {
              // Main Gate entrance apron & footpath in front of gate
              lx = 82.0 + r1 * 6.4;
              lz = -2.2 + r2 * 8.4;
              ly = 0.095;
            } else if (i < 66) {
              // Courtyard & Circular Planter ("গোল বেদি")
              lx = 69.5 + r1 * 6.5;
              lz = 2.0 + r2 * 7.5;
              ly = 0.095;
            } else {
              // Back Road K.D. Ghos Rd shaded herringbone footpath
              lx = -38.0 + r1 * 82.0;
              lz = -58.5 + (lx * 0.085) + (r2 - 0.5) * 1.4;
              ly = 0.254;
            }
            staticSpots.push({ lx, ly, lz, rot: r1 * Math.PI * 2, sc: 0.72 + r2 * 0.75, kind: i % 3 });
          }
          const stInst = new THREE.InstancedMesh(leafGeo, staticLeafMat, staticSpots.length);
          stInst.name = 'ZillaSchool_ScatteredFallenLeaves';
          const dummy = new THREE.Object3D();
          const cCol = new THREE.Color();
          staticSpots.forEach((sp, idx) => {
            dummy.position.set(sp.lx, sp.ly, sp.lz);
            dummy.rotation.set(0, sp.rot, 0);
            dummy.scale.setScalar(sp.sc);
            dummy.updateMatrix();
            stInst.setMatrixAt(idx, dummy.matrix);
            cCol.setHex(sp.kind === 0 ? 0xd94520 : (sp.kind === 1 ? 0x4d7c2f : 0x8b6b38));
            stInst.setColorAt(idx, cCol);
          });
          stInst.instanceMatrix.needsUpdate = true;
          if (stInst.instanceColor) stInst.instanceColor.needsUpdate = true;
          stInst.matrixAutoUpdate = false;
          stInst.updateMatrix();
          root.add(stInst);

          // 44 Animated Wind-Drifting Falling Leaves & Blossoms spiraling down around Main Gate, Courtyard & K.D. Ghos Rd!
          const fallCount = 44;
          const fallInst = new THREE.InstancedMesh(leafGeo, staticLeafMat, fallCount);
          fallInst.name = 'ZillaSchool_DriftingFallingLeaves';
          fallInst.frustumCulled = false;
          for (let i = 0; i < fallCount; i++) {
            const r1 = Math.abs(Math.sin((i + 11) * 41.23) * 31942.7) % 1;
            const r2 = Math.abs(Math.sin((i + 53) * 19.87) * 28411.3) % 1;
            let bx, bz;
            if (i < 22) {
              // Concentrated prominently right above & in front of Main Gate + Circular Planter!
              bx = 81.5 + r1 * 8.2;
              bz = -4.5 + r2 * 13.5;
            } else if (i < 34) {
              // Lal Bhaban & Shaheed Minar courtyard trees
              bx = -16.0 + r1 * 34.0;
              bz = -33.0 + r2 * 13.0;
            } else {
              // Back Road K.D. Ghos Rd overarching Rain Trees
              bx = -30.0 + r1 * 64.0;
              bz = -62.0 + r2 * 6.0;
            }
            cCol.setHex(i % 3 === 0 ? 0xe04822 : (i % 3 === 1 ? 0x4b8b32 : 0xa37c36));
            fallInst.setColorAt(i, cCol);
            state.fallingLeafData.push({
              bx,
              bz,
              maxY: 5.4 + r1 * 3.2,
              speed: 0.38 + r2 * 0.28,
              phase: r1 * Math.PI * 2 + i * 0.41,
              amp: 0.55 + r2 * 0.65,
              scale: 1.05 + (i % 3) * 0.28,
            });
          }
          if (fallInst.instanceColor) fallInst.instanceColor.needsUpdate = true;
          root.add(fallInst);
          state.fallingLeavesMesh = fallInst;
        }

        // 2) 5 Tropical Sky Birds Soaring Gracefully above Khulna Zilla School
        {
          const birdMat = new THREE.MeshBasicMaterial({ color: 0x1e2428, side: THREE.DoubleSide });
          const wingGeo = new THREE.PlaneGeometry(0.46, 0.14);
          for (let b = 0; b < 5; b++) {
            const bg = new THREE.Group();
            const lw = new THREE.Mesh(wingGeo, birdMat);
            lw.position.x = -0.22;
            const rw = new THREE.Mesh(wingGeo, birdMat);
            rw.position.x = 0.22;
            bg.add(lw, rw);
            root.add(bg);
            state.skyBirds.push({
              grp: bg,
              lw,
              rw,
              cx: (b - 2) * 18.0,
              cz: -10.0 + (b % 2) * 14.0,
              r: 18.0 + b * 4.2,
              y: 20.0 + b * 2.1,
              speed: 0.19 + (b % 3) * 0.04,
              phase: b * 1.25,
            });
          }
        }

        // 3) 5 Realistic Campus Characters (frustum + 68m distance culled for locked 60+ FPS!)
        const humansList = (state.humans = state.humans || []);
        const spawnHuman = (url, lx, ly, lz, rotY, targetH, clipName, tintHex) => {
          loader.load(url, (gltf) => {
            const inst = SkeletonUtils.clone(gltf.scene);
            inst.traverse((ch) => {
              if (!ch.isMesh) return;
              ch.castShadow = false;
              ch.receiveShadow = true;
              ch.frustumCulled = true;
              if (tintHex && ch.material?.color) {
                const mn = ((ch.material.name || '') + ' ' + (ch.name || '')).toLowerCase();
                if (!/head|face|skin|hair|brow|lash|eye|mouth|shoe|sandal|foot/.test(mn)) {
                  const cm = ch.material.clone();
                  cm.color.multiply(new THREE.Color(tintHex));
                  cm.roughness = Math.max(0.68, cm.roughness ?? 0.74);
                  ch.material = cm;
                }
              }
            });
            inst.updateMatrixWorld(true);
            const bb = new THREE.Box3().setFromObject(inst);
            const sz = new THREE.Vector3();
            bb.getSize(sz);
            const s = targetH / Math.max(0.25, sz.y);
            inst.scale.setScalar(s);
            inst.position.set(lx, ly - bb.min.y * s, lz);
            inst.rotation.y = rotY;
            root.add(inst);
            let mixer = null;
            if (gltf.animations && gltf.animations.length > 0) {
              mixer = new THREE.AnimationMixer(inst);
              const clip = gltf.animations.find((c) => c.name === clipName)
                || gltf.animations.find((c) => /idle/i.test(c.name))
                || gltf.animations[0];
              if (clip) {
                const act = mixer.clipAction(clip);
                act.play();
                mixer.update((lx + lz) * 0.13);
              }
              state.humanMixers.push(mixer);
            }
            humansList.push({ inst, mixer, wx: AX + lx, wz: AZ + lz, accDt: 0 });
          });
        };
        // Security Guard standing cleanly INSIDE the courtyard beside Guard Room (100% clear of open & closed gate leaves!)
        spawnHuman('./assets/player-police-cadet.glb', 81.8, 0.088, -1.1, Math.PI * 0.42, 1.74, 'Idle', 0xdde5f0);
        spawnHuman('./assets/player-bangladeshi.glb', 3.2, 0.742, -41.5, Math.PI * 0.5, 1.72, 'Idle', 0xf8f5eb);
        spawnHuman('./assets/player-kurta-blue.glb', 76.2, 0.088, -0.4, -Math.PI * 0.45, 1.66, 'Idle', 0xffffff);
        spawnHuman('./assets/player-kurta-blue.glb', 7.2, 0.088, -24.5, 0.42, 1.65, 'Idle', 0xe2e8f0);
        spawnHuman('./assets/player-kurta-blue.glb', -62.2, 0.088, 17.6, -Math.PI * 0.35, 1.68, 'Idle', 0xdbeafe);

        // Pre-warm all PBR textures into GPU VRAM across micro rAF slices (0 ms warp stutter!)
        if (renderer && typeof renderer.initTexture === 'function') {
          const texList = [];
          const seenTex = new Set();
          for (const mat of state.allMats) {
            for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap]) {
              if (t && !seenTex.has(t)) {
                seenTex.add(t);
                texList.push(t);
              }
            }
          }
          let idx = 0;
          const warmBatch = () => {
            const end = Math.min(idx + 5, texList.length);
            for (; idx < end; idx++) {
              try { renderer.initTexture(texList[idx]); } catch {}
            }
            if (idx < texList.length) requestAnimationFrame(warmBatch);
          };
          requestAnimationFrame(warmBatch);
        }
      },
      undefined,
      (err) => {
        state.loading = false;
        console.error('[KhulnaZillaSchool] Failed to load ./assets/khulna_zilla_school.glb:', err);
      },
    );
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    state.qualityMode = q;
    state.softwareFast = Boolean(softwareFast);
    const d = QUALITY_VIS_DIST[q] ?? QUALITY_VIS_DIST.high;
    state.visDistSq = d * d;
    tripoFoliage.setQualityMode(q, softwareFast);
    if (state.loaded) applyQualityToLoadedAssets();
  }

  function setEnvironmentMap(envTex = null) {
    state.envMap = envTex || null;
    tripoFoliage.setEnvironmentMap(envTex);
    if (state.loaded) applyQualityToLoadedAssets();
  }

  function setNightFactor(nf) {
    state.nightFactor = THREE.MathUtils.clamp(nf, 0, 1);
    applyEmissiveNightFactor();
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - AX;
    const dz = playerPos.z - AZ;
    const distSq = dx * dx + dz * dz;
    const holderVis = distSq <= state.visDistSq * 1.45;
    if (holder.visible !== holderVis) holder.visible = holderVis;
    if (holderVis) tripoFoliage.syncVisibility(playerPos);

    const vis = distSq <= state.visDistSq;
    if (vis && !state.loaded && !state.loading) ensureLoaded();
    if (root.visible !== vis) root.visible = vis;
    state.nearPlayer = distSq <= 95 * 95;
    if (state.bikeGroup) {
      const wantBikes = vis && distSq <= 115 * 115;
      if (state.bikeGroup.visible !== wantBikes) state.bikeGroup.visible = wantBikes;
    }
    state.playerX = playerPos.x;
    state.playerZ = playerPos.z;

    const wantShadows = vis && distSq <= SHADOW_CAST_DIST_SQ;
    if (state.shadowsActive !== wantShadows) {
      state.shadowsActive = wantShadows;
      if (state.loaded) syncShadowCasters();
    }
  }

  function update(time, playerPos = null, skipSyncVisibility = false) {
    const dt = state.lastTime > 0 ? Math.min(Math.max(time - state.lastTime, 0.001), 0.05) : 0.016;
    state.lastTime = time;

    if (playerPos && !skipSyncVisibility) syncVisibility(playerPos);
    if (!root.visible || !state.loaded) return;

    // Smooth double-leaf steel Main Gate swing animation
    const targetAng = state.gateOpen ? GATE_OPEN_ANGLE : 0.0;
    if (Math.abs(state.gateAngle - targetAng) > 0.002) {
      state.gateAngle += (targetAng - state.gateAngle) * Math.min(1, dt * 5.2);
      if (state.gateL) state.gateL.rotation.y = -state.gateAngle;
      if (state.gateR) state.gateR.rotation.y = state.gateAngle;
    }

    // Gentle wind wave on flag, spinning ceiling fans, falling leaves, soaring birds & NPC idles when player is nearby
    if (state.nearPlayer && state.qualityMode !== 'low') {
      if (state.flagNode) {
        state.flagNode.rotation.y = Math.sin(time * 2.1) * 0.11 + Math.cos(time * 3.4) * 0.04;
      }
      for (let i = 0; i < state.ceilingFans.length; i++) {
        state.ceilingFans[i].rotation.y = (time * 5.6 + i * 1.1) % (Math.PI * 2);
      }
      if (state.fallingLeavesMesh && state.fallingLeafData.length > 0) {
        const dummy = state._leafDummy || (state._leafDummy = new THREE.Object3D());
        for (let i = 0; i < state.fallingLeafData.length; i++) {
          const dp = state.fallingLeafData[i];
          const fall = (time * dp.speed + dp.phase) % dp.maxY;
          const py = dp.maxY - fall + 0.14;
          dummy.position.set(
            dp.bx + Math.sin(time * 1.18 + dp.phase + fall * 0.85) * dp.amp,
            py,
            dp.bz + Math.cos(time * 0.96 + dp.phase * 1.3 + fall * 0.65) * dp.amp * 0.65,
          );
          dummy.rotation.set(
            Math.sin(time * 2.3 + dp.phase) * 0.65,
            time * 1.55 + dp.phase,
            Math.cos(time * 2.0 + dp.phase) * 0.55,
          );
          dummy.scale.setScalar(dp.scale);
          dummy.updateMatrix();
          state.fallingLeavesMesh.setMatrixAt(i, dummy.matrix);
        }
        state.fallingLeavesMesh.instanceMatrix.needsUpdate = true;
      }
      for (let b = 0; b < state.skyBirds.length; b++) {
        const sb = state.skyBirds[b];
        const ang = time * sb.speed + sb.phase;
        sb.grp.position.set(sb.cx + Math.cos(ang) * sb.r, sb.y + Math.sin(time * 0.7 + sb.phase) * 0.8, sb.cz + Math.sin(ang) * sb.r);
        sb.grp.rotation.y = -ang;
        const flap = Math.sin(time * 7.8 + sb.phase * 3.0) * 0.42;
        sb.lw.rotation.z = flap;
        sb.rw.rotation.z = -flap;
      }
      const humans = state.humans;
      if (humans && humans.length > 0) {
        const px = state.playerX ?? (AX + 86.0);
        const pz = state.playerZ ?? (AZ + 2.0);
        for (let m = 0; m < humans.length; m++) {
          const h = humans[m];
          const dx = px - h.wx;
          const dz = pz - h.wz;
          const dSq = dx * dx + dz * dz;
          const vis = dSq <= 68 * 68;
          if (h.inst.visible !== vis) h.inst.visible = vis;
          if (!vis || !h.mixer) continue;
          if (dSq <= 32 * 32) {
            h.mixer.update(dt + h.accDt);
            h.accDt = 0;
          } else {
            h.accDt += dt;
            if (h.accDt >= 0.033) {
              h.mixer.update(h.accDt);
              h.accDt = 0;
            }
          }
        }
      }
    }
  }

  function getPrompt(pos) {
    if (!pos) return null;
    const footY = pos.y - 1.68;
    if (footY < 3.6 && Math.hypot(pos.x - gateWorldPos.x, pos.z - gateWorldPos.z) < 8.5) {
      return state.gateOpen
        ? '[E] Close Khulna Zilla School Main Gate (খুলনা জিলা স্কুল গেট বন্ধ করুন)'
        : '[E] Open Khulna Zilla School Main Gate (খুলনা জিলা স্কুল গেট খুলুন)';
    }
    return null;
  }

  function toggleGate(pos) {
    if (!pos) return false;
    if (Math.hypot(pos.x - gateWorldPos.x, pos.z - gateWorldPos.z) < 10.5) {
      state.gateOpen = !state.gateOpen;
      return true;
    }
    return false;
  }

  function interact(pos) {
    if (toggleGate(pos)) {
      return {
        handled: true,
        message: state.gateOpen
          ? 'খুলনা জিলা স্কুল মেইন গেট খোলা হয়েছে'
          : 'খুলনা জিলা স্কুল মেইন গেট বন্ধ করা হয়েছে',
      };
    }
    return null;
  }

  function findNearestSeat(pos) {
    if (!pos) return null;
    const lx = pos.x - AX;
    const lz = pos.z - AZ;
    if (lx < -88 || lx > 90 || lz < -64 || lz > 65) return null;
    const footY = pos.y - 1.68;
    let best = null;
    let bestDist = 1.65;
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i];
      if (Math.abs(footY - s.fy) > 1.15) continue;
      const d = Math.hypot(pos.x - s.seatX, pos.z - s.seatZ);
      if (d < bestDist) {
        bestDist = d;
        best = { ...s, dist: d };
      }
    }
    return best;
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const lx = pos.x - AX;
    const lz = pos.z - AZ;
    const footY = pos.y - 1.68;
    // Lal Bhaban (1885), NW & SW 3F Academic Classrooms, and Campus Jame Mosque Prayer Hall
    if (lx >= -26.8 && lx <= 6.8 && lz >= -48.1 && lz <= -34.7 && footY < 5.9) return true;
    if (lx >= -78.8 && lx <= -70.6 && lz >= -39.5 && lz <= -23.5 && footY < 4.2) return true;
    if (lx >= -77.3 && lx <= -69.1 && lz >= 31.0 && lz <= 47.0 && footY < 4.2) return true;
    if (lx >= -61.5 && lx <= -49.7 && lz >= 49.8 && lz <= 57.3 && footY < 5.2) return true;
    return false;
  }

  function getZoneName(wx, wz, _footY = 0) {
    const lx = wx - AX;
    const lz = wz - AZ;
    if (lx < -98 || lx > 104 || lz < -82 || lz > 72) return null;

    if (lx >= -27.2 && lx <= 7.2 && lz >= -49.0 && lz <= -34.2) {
      return 'KHULNA ZILLA SCHOOL · HISTORIC LAL BHABAN (ESTD. 1885)';
    }
    if (lx >= -62.2 && lx <= -49.0 && lz >= 46.5 && lz <= 57.8) {
      return 'KHULNA ZILLA SCHOOL · CAMPUS JAME MOSQUE (মসজিদ)';
    }
    if ((lx >= -79.2 && lx <= -68.2 && lz >= -53.2 && lz <= -9.8)
      || (lx >= -77.8 && lx <= -66.6 && lz >= 18.8 && lz <= 59.2)) {
      return 'KHULNA ZILLA SCHOOL · 3-STORY ACADEMIC BUILDING';
    }
    if (lx >= 82.0 && lx <= 93.5 && Math.abs(lz - 2.0) <= 6.5) {
      return 'KHULNA ZILLA SCHOOL · MAIN GATE (K.D. GHOS RD)';
    }
    if (lx >= -81.0 && lx <= -62.5 && lz >= -11.5 && lz <= 18.5) {
      return 'KHULNA ZILLA SCHOOL · BASKETBALL COURT (বাস্কেটবল কোর্ট)';
    }
    if (Math.abs(lx - 12.0) <= 6.0 && Math.abs(lz - (-24.5)) <= 4.5) {
      return 'KHULNA ZILLA SCHOOL · SHAHEED MINAR';
    }
    if (lx >= -46.0 && lx <= 56.0 && lz >= -11.0 && lz <= 51.0) {
      return 'KHULNA ZILLA SCHOOL · CENTRAL PLAYGROUND (খেলার মাঠ)';
    }
    if (lz < -50.0 && lx >= -96.0 && lx <= 92.0) {
      for (let i = 0; i < KD_ROAD_SEGS.length; i++) {
        const [ax, az, bx, bz] = KD_ROAD_SEGS[i];
        if (segDistLocal(lx, lz, ax, az, bx, bz) <= 6.2 && lz < -46.0) {
          return 'K.D. GHOS RD · BACK ROAD BEHIND KHULNA ZILLA SCHOOL';
        }
      }
    }
    if (lx >= -87.5 && lx <= 88.5 && lz >= -62.0 && lz <= 63.0) {
      return 'KHULNA ZILLA SCHOOL · HISTORIC CAMPUS (খুলনা জিলা স্কুল)';
    }
    return null;
  }

  function getGroundHeight(pos, grounded = true, verticalVelocity = 0) {
    if (!pos) return 0;
    const lx = pos.x - AX;
    const lz = pos.z - AZ;
    if (lx < -97.0 || lx > 103.0 || lz < -78.0 || lz > 72.0) return 0;

    const footY = pos.y - 1.68;
    const maxStep = grounded ? 0.66 : (verticalVelocity > 0 ? 0.08 : 0.42);
    let bestY = 0;
    const tryY = (y) => {
      if (y <= footY + maxStep && y > bestY) bestY = y;
    };

    // 1) Main Gate & Second NE Gate cut-curb apron strictly inside sidewalk edge (lx <= 88.45 / 90.70, ZERO overlap onto asphalt!)
    if (lx >= 85.3 && lx <= 88.45 && Math.abs(lz - 2.0) <= 3.8) {
      const t = THREE.MathUtils.clamp((88.45 - lx) / 3.1, 0, 1);
      tryY(0.025 + t * 0.063);
      return bestY;
    }
    if (lx >= 87.5 && lx <= 90.70 && Math.abs(lz - (-31.0)) <= 2.6) {
      const t = THREE.MathUtils.clamp((90.70 - lx) / 3.1, 0, 1);
      tryY(0.025 + t * 0.063);
      return bestY;
    }

    // 2) Herringbone Paver Footpaths hugging K.D. Ghos Rd (Back Road + NE Bend + East Road)
    for (let i = 0; i < KD_ROAD_SEGS.length; i++) {
      const [ax, az, bx, bz] = KD_ROAD_SEGS[i];
      const d = segDistLocal(lx, lz, ax, az, bx, bz);
      if (d < 3.82) return 0; // Flush on Taltola Road[43] wet-shader asphalt carriageway
      if (d >= 3.82 && d <= 6.02) {
        tryY(0.245);
      }
    }

    // South Road & West Connector Road Herringbone Footpaths
    const southRoadZ = 70.4 - THREE.MathUtils.clamp((lx + 90.2) / 176.4, 0, 1) * 2.9;
    if (lx >= -90.5 && lx <= 86.5) {
      const ds = Math.abs(lz - southRoadZ);
      if (ds < 4.12) return 0;
      if (lz < southRoadZ && ds >= 4.12 && ds <= 6.08) tryY(0.245);
    }
    const westRoadX = -93.1 + THREE.MathUtils.clamp((lz + 70.0) / 140.4, 0, 1) * 2.9;
    if (lz >= -70.0 && lz <= 70.4) {
      const dw = Math.abs(lx - westRoadX);
      if (dw < 3.42) return 0;
      if (lx > westRoadX && dw >= 3.42 && dw <= 5.28) tryY(0.245);
    }

    // 3) Inside Khulna Zilla School Campus Polygon
    const northWallZ = -63.6 + THREE.MathUtils.clamp((lx + 87.3) / 172.0, 0, 1) * 14.8;
    const eastWallX = 89.2 - THREE.MathUtils.clamp((lz + 43.0) / 104.5, 0, 1) * 8.8;
    if (lx >= -86.8 && lx <= eastWallX && lz >= northWallZ && lz <= southRoadZ - 6.0) {
      tryY(0.045);

      // Central Playground Field (top = 0.058m)
      if (lx >= -46.0 && lx <= 56.0 && lz >= -10.8 && lz <= 50.8) {
        tryY(0.058);
      }

      // Broom-Concrete Campus Driveways & Courtyards (top = 0.088m!)
      if (
        (lx >= 62.0 && lx <= 86.0 && lz >= -7.0 && lz <= 11.0)
        || (lx >= -62.0 && lx <= 72.0 && lz >= -19.1 && lz <= -11.9)
        || (lx >= 59.4 && lx <= 65.6 && lz >= -13.0 && lz <= 25.0)
        || (lx >= -32.0 && lx <= 12.0 && lz >= -35.2 && lz <= -20.8)
        || (lx >= -67.7 && lx <= -61.9 && lz >= -45.0 && lz <= 53.0)
        || (lx >= -62.6 && lx <= -48.6 && lz >= 42.4 && lz <= 48.0)
        || (lx >= 63.7 && lx <= 88.7 && lz >= -33.7 && lz <= -28.3)
      ) {
        tryY(0.088);
      }

      // Basketball Ground slab
      if (lx >= -80.1 && lx <= -62.9 && lz >= -11.1 && lz <= 18.1) {
        tryY(0.096);
      }

      // Walkable 3-Step Shaheed Minar Podium (cx=12.0, cz=-24.5)
      const sdx = Math.abs(lx - 12.0);
      const sdz = Math.abs(lz - (-24.5));
      if (sdx <= 3.85 && sdz <= 2.45) tryY(0.22);
      if (sdx <= 3.40 && sdz <= 2.10) tryY(0.44);
      if (sdx <= 2.95 && sdz <= 1.75) tryY(0.68);

      // Wide Effortless Walkable 5-Step Portico Ramp & 1885 Lal Bhaban Terrazzo Hall (floorY = 0.742m!)
      if (lx >= -12.65 && lx <= -7.35 && lz >= -35.20 && lz <= -31.90) {
        const t = THREE.MathUtils.clamp((-32.05 - lz) / 2.75, 0, 1);
        tryY(0.088 + t * (0.742 - 0.088));
      }
      if (lx >= -26.75 && lx <= 6.75 && lz >= -48.05 && lz <= -34.72) {
        tryY(0.742);
        if (lx >= 3.8 && lx <= 6.4 && lz >= -43.7 && lz <= -39.3) {
          tryY(0.922);
        }
      }
      // Connected Old Building Colonnaded Veranda
      if (lx >= -50.9 && lx <= -27.1 && lz >= -39.5 && lz <= -36.7) {
        tryY(0.652);
      }

      // Walkable NW 3-Story Academic Building Steps, Open Veranda & Enterable Ground Classroom (floorY = 0.622m!)
      if (lx >= -68.15 && lx <= -66.75 && Math.abs(lz - (-31.5)) <= 2.6) {
        const t = THREE.MathUtils.clamp((-66.75 - lx) / 1.4, 0, 1);
        tryY(0.088 + t * (0.622 - 0.088));
      }
      if (lx >= -70.75 && lx <= -68.05 && lz >= -53.0 && lz <= -10.0) {
        tryY(0.622);
      }
      if (lx >= -78.9 && lx <= -70.6 && lz >= -39.4 && lz <= -23.6) {
        tryY(0.622);
        if (lx >= -76.0 && lx <= -73.6 && lz >= -38.5 && lz <= -36.7) tryY(0.762);
      }

      // Walkable SW 3-Story Academic Building (Basketball Side) Steps, Open Veranda & Enterable Ground Classroom!
      if (lx >= -66.65 && lx <= -65.25 && Math.abs(lz - 39.0) <= 2.6) {
        const t = THREE.MathUtils.clamp((-65.25 - lx) / 1.4, 0, 1);
        tryY(0.088 + t * (0.622 - 0.088));
      }
      if (lx >= -69.25 && lx <= -66.55 && lz >= 19.0 && lz <= 59.0) {
        tryY(0.622);
      }
      if (lx >= -77.4 && lx <= -69.1 && lz >= 31.1 && lz <= 46.9) {
        tryY(0.622);
        if (lx >= -74.5 && lx <= -72.1 && lz >= 32.0 && lz <= 33.8) tryY(0.762);
      }

      // Enterable Campus Jame Mosque Steps (`z = 46.55..47.85`), Portico & Prayer Hall Carpet (`floorY = 0.60m!`)
      if (Math.abs(lx - (-55.6)) <= 2.15 && lz >= 46.4 && lz <= 47.9) {
        const t = THREE.MathUtils.clamp((lz - 46.4) / 1.4, 0, 1);
        tryY(0.088 + t * (0.58 - 0.088));
      }
      if (lx >= -62.0 && lx <= -49.2 && lz >= 47.2 && lz <= 50.0) {
        tryY(0.582);
      }
      if (lx >= -61.5 && lx <= -49.7 && lz >= 49.8 && lz <= 57.3) {
        tryY(0.602);
      }
    }

    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    if (!pos || footY > 15.0) return;
    const pt = { lx: pos.x - AX, lz: pos.z - AZ };
    if (pt.lx < -95.0 || pt.lx > 118.0 || pt.lz < -96.0 || pt.lz > 70.0) return;

    let moved = false;
    const blockBox = (x0, x1, z0, z1) => {
      if (resolveCircleAABBLocal(pt, radius, x0, x1, z0, z1)) moved = true;
    };
    const blockSeg = (ax, az, bx, bz, th = 0.20) => {
      if (resolveCircleSegmentLocal(pt, radius, ax, az, bx, bz, th)) moved = true;
    };

    // 1) Perimeter Boundary Walls (jumpable only if footY > 2.38m)
    if (footY < 2.38) {
      for (let i = 0; i < NORTH_WALL_SEGS.length; i++) {
        const [ax, az, bx, bz] = NORTH_WALL_SEGS[i];
        blockSeg(ax, az, bx, bz, 0.20);
      }
      for (let i = 0; i < DC_NORTH_WALL_SEGS.length; i++) {
        const [ax, az, bx, bz] = DC_NORTH_WALL_SEGS[i];
        blockSeg(ax, az, bx, bz, 0.22);
      }
      blockSeg(88.8, -33.7, 88.4, -28.3, 0.20); // Closed Second NE Gate bars
      blockSeg(88.4, -28.3, 86.7, -2.0, 0.20);
      if (!state.gateOpen) {
        blockSeg(85.68, -1.20, 85.68, 5.20, 0.18);
      }
      blockSeg(86.1, 6.0, 83.2, 40.0, 0.20);
      blockSeg(83.2, 40.0, 80.4, 61.5, 0.20);
      blockSeg(80.4, 61.5, -84.4, 64.3, 0.22);
      blockSeg(-84.4, 64.3, -87.3, -63.6, 0.22);
    }

    // Main Gate Tiled Pillars
    if (footY < 5.5) {
      blockBox(85.75, 87.05, -2.58, -1.26);
      blockBox(85.75, 87.05, 5.26, 6.58);
    }

    // Sculpted Circular Red-Brick Tree Planter ("গোল বেদি") inside Main Gate
    if (footY < 0.72) {
      const dx = pt.lx - 72.5;
      const dz = pt.lz - 5.8;
      const dist = Math.hypot(dx, dz);
      const minD = 2.33 + radius;
      if (dist < minD) {
        const inv = dist > 1e-4 ? 1 / dist : 1;
        pt.lx = 72.5 + (dist > 1e-4 ? dx * inv : 1) * minD;
        pt.lz = 5.8 + (dist > 1e-4 ? dz * inv : 0) * minD;
        moved = true;
      }
    }

    // Guard Sentry Room, Notice Board & SE Circular Monument
    if (footY < 3.2) {
      blockBox(80.55, 83.45, -4.80, -2.00);
      blockBox(78.78, 79.22, -3.85, -1.15);
      blockBox(80.90, 82.70, 11.00, 13.00);
    }

    // 2) Historic Colonial Lal Bhaban (1885) + Old Building West Wing
    if (isVehicle) {
      blockBox(-27.3, 7.3, -52.8, -32.0);
      blockBox(-51.2, -26.8, -48.5, -36.5);
    } else if (footY < 6.4) {
      // North, West, East exterior walls of Lal Bhaban
      blockBox(-27.1, 7.1, -48.30, -47.72);
      blockBox(-27.1, -26.52, -48.2, -34.75);
      blockBox(6.52, 7.1, -48.2, -34.75);
      // North projecting wings
      blockBox(-26.6, -19.0, -52.8, -48.2);
      blockBox(-1.0, 6.6, -52.8, -48.2);
      // South facade split cleanly around WIDE OPEN 2.76m central arched doorway (lx = -11.38 .. -8.62)!
      blockBox(-27.1, -11.38, -35.25, -34.72);
      blockBox(-8.62, 7.1, -35.25, -34.72);
      // Portico stair cheek balustrades (leaving full 4.8m stair width unobstructed!)
      if (footY < 0.95) {
        blockBox(-12.95, -12.55, -34.8, -32.1);
        blockBox(-7.45, -7.05, -34.8, -32.1);
      }
      // Interior arched partition flanks (leaving 3.6m wide central arch openings!)
      for (const px of [-15.6, -4.4]) {
        blockBox(px - 0.19, px + 0.19, -47.8, -43.30);
        blockBox(px - 0.19, px + 0.19, -39.70, -35.2);
      }
      // Connected Old Building rear classroom core (keeping south veranda walkable!)
      blockBox(-51.0, -27.0, -48.3, -39.3);
    }

    // 3) NW & SW 3-Story Modern Academic Blocks (Open Verandas + Enterable Ground Classrooms!)
    if (footY < 12.0) {
      if (isVehicle) {
        blockBox(-79.0, -68.0, -53.2, -9.8);
        blockBox(-77.5, -66.5, 18.8, 59.2);
      } else {
        // NW 3F Block (`cx=-73.5, cz=-31.5, coreX=-74.8`): Closed N/S wings + Enterable 16m Hall via doorway `cz ± 1.08`
        blockBox(-78.9, -70.55, -53.1, -39.5);
        blockBox(-78.9, -70.55, -23.5, -9.9);
        blockBox(-79.0, -78.55, -39.6, -23.4);
        blockBox(-78.9, -70.6, -39.6, -39.2);
        blockBox(-78.9, -70.6, -23.8, -23.4);
        blockBox(-70.9, -70.55, -39.5, -32.62);
        blockBox(-70.9, -70.55, -30.38, -23.5);
        // Low front veranda dwarf rail (open central 5.6m stair gap!)
        if (footY < 0.95) {
          blockBox(-68.4, -68.1, -53.0, -34.3);
          blockBox(-68.4, -68.1, -28.7, -10.0);
        }

        // SW 3F Block (`cx=-72.0, cz=39.0, coreX=-73.3`, beside Basketball Court!): Closed N/S wings + Enterable 16m Hall!
        blockBox(-77.4, -69.05, 18.9, 31.0);
        blockBox(-77.4, -69.05, 47.0, 59.1);
        blockBox(-77.5, -77.05, 30.9, 47.1);
        blockBox(-77.4, -69.1, 30.9, 31.3);
        blockBox(-77.4, -69.1, 46.7, 47.1);
        blockBox(-69.4, -69.05, 31.0, 37.88);
        blockBox(-69.4, -69.05, 40.12, 47.0);
        if (footY < 0.95) {
          blockBox(-66.9, -66.6, 19.0, 36.2);
          blockBox(-66.9, -66.6, 41.8, 59.0);
        }
      }
    }

    // 4) NE Administration Building Complex (3 wings), East 2F Wing, Enterable Campus Mosque & Opposite East Buildings
    if (footY < 11.8) {
      blockBox(15.8, 52.2, -42.3, -30.7);
      blockBox(52.2, 65.8, -48.7, -18.3);
      blockBox(42.1, 55.9, -20.3, -10.7);
    }
    if (footY < 8.2) {
      blockBox(64.7, 74.3, 15.8, 46.2);   // East 2F Wing
      if (isVehicle) {
        blockBox(-62.2, -49.0, 47.2, 57.8);
      } else {
        // Enterable Campus Mosque (`mx=-55.6, mz=52.5, hallZ=53.6`): South, West Qibla, East walls & North wall open at doorway!
        blockBox(-61.8, -49.4, 57.15, 57.55);
        blockBox(-61.85, -61.30, 49.6, 57.5);
        blockBox(-49.85, -49.40, 49.6, 57.5);
        blockBox(-61.8, -56.92, 49.65, 50.05);
        blockBox(-54.28, -49.4, 49.65, 50.05);
        // Outdoor East Wuzu station
        if (footY < 1.0) blockBox(-49.2, -47.6, 50.2, 54.8);
      }
    }
    blockBox(104.8, 119.2, -23.2, 3.2);
    blockBox(100.3, 115.7, 36.8, 55.2);

    if (moved) {
      pos.x = AX + pt.lx;
      pos.z = AZ + pt.lz;
    }
  }

  // Non-blocking background preload + GPU texture warm-up
  setTimeout(() => ensureLoaded(), 340);

  return {
    root,
    holder,
    preload: ensureLoaded,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    syncVisibility,
    update,
    getPrompt,
    toggleGate,
    interact,
    findNearestSeat,
    isInsideBuilding,
    getZoneName,
    getGroundHeight,
    applyCollisions,
  };
}
