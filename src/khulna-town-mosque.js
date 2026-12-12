import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, getSharedArchPointLights } from './scene-utils.js';
import { attachDerivedPBRMaps, applyRainWetSurfaceShader } from './aaa-shaders.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';
import { createHotelDoorSystem } from './hotel-door-system.js';
import { populateTownMosque4KDetails } from './khulna-town-mosque-detail.js';
import { populateTownMosqueRoyalMasterpiece } from './khulna-town-mosque-royal.js';
import {
  resolveCircleSegmentLocal,
  buildTrefoilMihrabAlcove,
  build1842HistoricDomeWing,
  buildCircularRadialWuduKhana,
  buildRealOutdoor2FStairAndRearWing,
  createRealisticCeilingFanKit,
  buildMosqueSwitchboards,
  buildDrinkingWaterFilterStation,
  buildEastBoundaryGate,
} from './khulna-town-mosque-arch.js';

/**
 * TOWN JAAM-E-MOSQUE, KHULNA (টাউন জামে মসজিদ · কে.ডি. ঘোষ রোড, খুলনা)
 * 1:1 PHOTOREALISTIC WALKABLE LANDMARK DISTRICT (GPS 22.8141699°N, 89.5722367°E)
 *
 * Authored directly from 2023–2025 Google Street View, Courtyard 360° Sphere & Interior photos:
 *  - Authentic 2-story flat-roofed concrete prayer hall (NO roof domes!) with crisp white pilasters,
 *    true ExtrudeGeometry pointed Islamic arches, terracotta brick spandrels, emerald-green vertical
 *    glazed ceramic parapet bands, dark-glazed grilled windows, and rooftop steel PA horn mast.
 *  - 1-story emerald-green enclosed veranda & entrance wing with cream vertical security grilles,
 *    interactive double doors, shoe racks, donation box, and walkable GF <-> 2F switchback staircase.
 *  - Iconic freestanding 30m SW Minaret: red-brick railed base plinth, peach-stucco square shaft w/
 *    sky-blue & white geometric Islamic jali panels, 5-tier corbeled gallery, cylindrical white/grey
 *    zig-zag chevron shaft, 2nd circular balcony w/ blue PA horns, 8-arch lantern w/ oval oculi & spire.
 *  - Walkable Ground & 2nd Floor Prayer Halls: cream glossy marble-tile floor w/ N–S Saf prayer lines,
 *    cylindrical columns w/ flared conical capitals & square ceiling drop-panels, 30 spinning white
 *    3-blade ceiling fans, ceramic dado tiles + Venetian plaster upper walls, dark-teak arched Mihrab,
 *    3-step Mimbar, gooseneck Imam mic, and glowing Digital Prayer-Time LED Board.
 *  - Walkable Octagonal Emerald-Green Wudu (Ablution) Pavilion w/ 4-step stainless-railed stairs & taps.
 *  - Full K.D. Ghosh Rd frontage: pointed-arch terracotta-jali South Gate, red-terracotta brick
 *    sidewalk, open concrete storm drain, dwarf brick-and-iron south fence, plus shaded Eastern Lane
 *    with exposed red-brick arched-grille boundary wall, utility poles & real Khulna trees.
 */

export const TOWN_MOSQUE_ANCHOR = {
  x: 306.5,
  y: 0.0,
  z: -711.0,
  rotY: -0.24,
};

const { x: AX, z: AZ, rotY: ROT_Y } = TOWN_MOSQUE_ANCHOR;
const COS_R = Math.cos(ROT_Y);
const SIN_R = Math.sin(ROT_Y);

export function townMosqueLocalToWorld(lx, ly, lz, out = new THREE.Vector3()) {
  out.set(
    AX + lx * COS_R + lz * SIN_R,
    ly,
    AZ - lx * SIN_R + lz * COS_R,
  );
  return out;
}

export function townMosqueWorldToLocalXZ(wx, wz) {
  const dx = wx - AX;
  const dz = wz - AZ;
  return {
    lx: dx * COS_R - dz * SIN_R,
    lz: dx * SIN_R + dz * COS_R,
  };
}

// Spawn directly on K.D. Ghosh Rd facing the iconic South Pointed-Arch Gate, 30m Minaret & Mosque Courtyard
const _spawnW = townMosqueLocalToWorld(-13.5, 0, 40.2);
const _lookW = townMosqueLocalToWorld(-9.5, 0, 14.0);
export const TOWN_MOSQUE_SPAWN = {
  x: Number(_spawnW.x.toFixed(2)),
  z: Number(_spawnW.z.toFixed(2)),
  lookX: Number(_lookW.x.toFixed(2)),
  lookZ: Number(_lookW.z.toFixed(2)),
};

const TM_MANGO_URL = './assets/town_mosque/khulna_mango_tree_hq.glb';
const TM_RAINTREE_URL = './assets/town_mosque/khulna_raintree_neem_hq.glb';
const TM_KAMRANGA_URL = './assets/town_mosque/khulna_kamranga_fruit_tree_hq.glb';
const TM_BAKUL_URL = './assets/town_mosque/khulna_bakul_shade_hq.glb';
const TM_PALM_URL = './assets/town_mosque/khulna_coconut_palm_hq.glb';
const TRIPO_KRISHNA_URL = './assets/krishnachura_tree.glb';
const KHULNA_BOUGAINVILLEA_URL = './assets/commerce_college/khulna_bougainvillea_shrub.glb';
const WEST_WALL_X = -25.2;

const GF_Y = 0.45;
const F2_Y = 5.05;
const ROOF_Y = 9.55;
const WUDU_Y = 0.72;

// Main 2-story Prayer Hall local footprint
const HALL_X0 = -15.6;
const HALL_X1 = 1.6;
const HALL_Z0 = -23.0;
const HALL_Z1 = 2.0;

// 1-story Emerald-Green Veranda & Open-Air 2F Terrace local footprint (`VER_Z0 = -17.6` meets Outdoor 2F Stair Gate!)
const VER_X0 = 1.6;
const VER_X1 = 7.4;
const VER_Z0 = -17.6;
const VER_Z1 = 1.8;

// Authentic Outdoor 2F Switchback Stairwell beside NE Washroom Corridor (1:1 YouTube walkthrough 15:46-16:22!)
const OUT_ST_MID_Y = 2.60;
const OUT_ST_Z_BOT = -19.35;
const OUT_ST_Z_TOP = -23.45;
const OUT_ST_Z_LAND = -25.15;

function seeded(seed = 228141) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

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

function resolveCircleDiskLocal(pt, r, cx, cz, diskR) {
  const dx = pt.lx - cx;
  const dz = pt.lz - cz;
  const minD = r + diskR;
  const dSq = dx * dx + dz * dz;
  if (dSq < minD * minD) {
    const d = Math.sqrt(Math.max(dSq, 1e-8));
    pt.lx = cx + (dx / d) * minD;
    pt.lz = cz + (dz / d) * minD;
    return true;
  }
  return false;
}

/* ============================================================================
 * 1. CUSTOM PROCEDURAL + PHOTOGRAPHIC PBR TEXTURE BANK
 * ========================================================================== */

function makePlasterTex(baseHex = '#ece6db', seedVal = 1101, warmMottle = true) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 95; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 18 + rnd() * 58;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rnd() > 0.48
      ? 'rgba(255,253,246,0.10)'
      : (warmMottle ? 'rgba(132,116,94,0.09)' : 'rgba(92,98,104,0.08)'));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(65,58,48,0.055)';
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 3.5, 1.2 + rnd() * 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeSafTileFloorTex() {
  // Large-format cream/beige glossy marble tiles with crisp North-South prayer Saf lines (1:1 Dec 2024 interior photo!)
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(22819);
  ctx.fillStyle = '#ddd0b9';
  ctx.fillRect(0, 0, S, S);

  // Subtle tile-to-tile beige marble tonal variation (4 cols x 4 rows per 2.4m x 2.4m = 60cm tiles; Saf line every 1.2m!)
  const cells = 4;
  const step = S / cells;
  for (let ry = 0; ry < cells; ry++) {
    for (let rx = 0; rx < cells; rx++) {
      const jit = Math.floor((rnd() - 0.5) * 14);
      ctx.fillStyle = `rgb(${220 + jit},${207 + jit},${184 + jit})`;
      ctx.fillRect(rx * step + 2, ry * step + 2, step - 4, step - 4);
    }
  }
  // Delicate natural marble clouds & veins
  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = rnd() > 0.4 ? 'rgba(155,134,104,0.16)' : 'rgba(255,250,240,0.22)';
    ctx.lineWidth = 1.2 + rnd() * 2.5;
    ctx.beginPath();
    let x = rnd() * S;
    let y = rnd() * S;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rnd() - 0.35) * 110;
      y += (rnd() - 0.35) * 110;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // Grout joints
  ctx.strokeStyle = 'rgba(116, 102, 82, 0.42)';
  ctx.lineWidth = 3;
  for (let p = 0; p <= S; p += step) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke();
  }
  // Bold dark Saf (prayer row) alignment lines running along Z (X = 0 and X = S/2 -> every 1.25m east-west!)
  ctx.fillStyle = '#4a3d2e';
  ctx.fillRect(0, 0, 7, S);
  ctx.fillRect(S * 0.5 - 3, 0, 7, S);
  ctx.fillStyle = 'rgba(180,145,86,0.55)';
  ctx.fillRect(8, 0, 2, S);
  ctx.fillRect(S * 0.5 + 5, 0, 2, S);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeCofferedCeilingTex() {
  // Warm heritage coffered gypsum ceiling plaster with subtle carved geometric bays & natural stucco patina (ZERO flat white!)
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(99214);
  ctx.fillStyle = '#ddd2be';
  ctx.fillRect(0, 0, S, S);
  // 2x2 subtle recessed architectural gypsum coffer frames
  const cell = S * 0.5;
  for (let ry = 0; ry < 2; ry++) {
    for (let rx = 0; rx < 2; rx++) {
      const x0 = rx * cell;
      const y0 = ry * cell;
      ctx.fillStyle = '#d3c5ad';
      ctx.fillRect(x0 + 8, y0 + 8, cell - 16, cell - 16);
      ctx.strokeStyle = 'rgba(136, 114, 82, 0.42)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 16, y0 + 16, cell - 32, cell - 32);
      ctx.fillStyle = '#e2d7c3';
      ctx.fillRect(x0 + 24, y0 + 24, cell - 48, cell - 48);
      ctx.strokeStyle = 'rgba(182, 148, 88, 0.34)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0 + 32, y0 + 32, cell - 64, cell - 64);
    }
  }
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,250,240,0.06)' : 'rgba(84,70,52,0.055)';
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 3.0, 1.5 + rnd() * 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeDadoCeramicTileTex() {
  // Lower 1.65m light cream glazed ceramic interior wall tiles + subtle blue-gold top border
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(33011);
  ctx.fillStyle = '#e7dfd0';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 64) {
    for (let x = 0; x < S; x += 128) {
      const d = Math.floor((rnd() - 0.5) * 10);
      ctx.fillStyle = `rgb(${232 + d},${224 + d},${208 + d})`;
      ctx.fillRect(x + 2, y + 2, 124, 60);
    }
  }
  ctx.strokeStyle = 'rgba(148,136,118,0.45)';
  ctx.lineWidth = 2.5;
  for (let y = 0; y <= S; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
  }
  for (let x = 0; x <= S; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeRedBrickWallTex(seedVal = 4412) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#9c9286';
  ctx.fillRect(0, 0, S, S);
  const rows = 12;
  const cols = 6;
  const rh = S / rows;
  const bw = S / cols;
  for (let r = 0; r < rows; r++) {
    const ox = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + ox + 2;
      const by = r * rh + 2;
      const d = Math.floor((rnd() - 0.5) * 30);
      ctx.fillStyle = `rgb(${156 + d},${70 + Math.floor(d * 0.5)},${56 + Math.floor(d * 0.4)})`;
      ctx.fillRect(bx, by, bw - 4, rh - 4);
      // Slight Khulna monsoon weathering / moss speckle
      if (rnd() > 0.72) {
        ctx.fillStyle = 'rgba(42,38,30,0.16)';
        ctx.fillRect(bx, by, bw - 4, (rh - 4) * 0.45);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeTerracottaSidewalkTex() {
  // Authentic K.D. Ghos Rd red-terracotta square tiled sidewalk in front of Town Jaam-E-Mosque!
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(5519);
  ctx.fillStyle = '#968b80';
  ctx.fillRect(0, 0, S, S);
  const n = 4;
  const st = S / n;
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      const d = Math.floor((rnd() - 0.5) * 18);
      ctx.fillStyle = `rgb(${194 + d},${98 + Math.floor(d * 0.5)},${84 + Math.floor(d * 0.45)})`;
      ctx.fillRect(col * st + 3, r * st + 3, st - 6, st - 6);
    }
  }
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,244,232,0.06)' : 'rgba(54,42,34,0.07)';
    ctx.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeCourtyardLawnTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(6617);
  ctx.fillStyle = '#487f35';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 24 + rnd() * 68;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rnd() > 0.48 ? 'rgba(104,158,64,0.22)' : 'rgba(52,88,36,0.24)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 14000; i++) {
    const p = rnd();
    ctx.fillStyle = p > 0.65 ? 'rgba(138,188,78,0.28)' : (p > 0.25 ? 'rgba(46,90,34,0.32)' : 'rgba(128,118,74,0.16)');
    ctx.fillRect(rnd() * S, rnd() * S, 1.5, 3 + rnd() * 3.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makePlazaConcreteTex() {
  // Warm pinkish-grey weathered concrete forecourt slabs (matching step_14_shot_1 & step_6_shot_4!)
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(7712);
  ctx.fillStyle = '#bfb4ad';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 75; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 24 + rnd() * 72;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(235,222,216,0.14)' : 'rgba(116,104,98,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,250,248,0.06)' : 'rgba(64,56,52,0.07)';
    ctx.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  ctx.strokeStyle = 'rgba(84,74,68,0.24)';
  ctx.lineWidth = 2;
  for (let p = 0; p < S; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(S, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeStormDrainConcreteTex() {
  // Weathered damp grey concrete roadside storm drain (with wet mossy sides & thin runoff glint — NEVER pitch black!)
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(8821);
  ctx.fillStyle = '#6b7077';
  ctx.fillRect(0, 0, S, S);
  // Subtle damp mossy shading along sides & darker recessed runoff streak along center
  const g = ctx.createLinearGradient(0, 0, S, 0);
  g.addColorStop(0.0, 'rgba(72,79,70,0.42)');
  g.addColorStop(0.28, 'rgba(116,120,124,0.12)');
  g.addColorStop(0.50, 'rgba(56,66,76,0.48)');
  g.addColorStop(0.72, 'rgba(116,120,124,0.12)');
  g.addColorStop(1.0, 'rgba(72,79,70,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(205,208,210,0.11)' : 'rgba(54,58,62,0.13)';
    ctx.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  // Subtle precast concrete culvert seam & transverse silt drain bars
  ctx.fillStyle = 'rgba(66,70,75,0.45)';
  ctx.fillRect(0, 124, S, 5);
  ctx.fillStyle = 'rgba(160,164,168,0.28)';
  ctx.fillRect(0, 129, S, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 2;
  return tex;
}

function makePrayerTimeBoardTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#091511';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#d4af52';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 368);
  ctx.strokeStyle = '#1f8a5b';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, 476, 348);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5d478';
  ctx.font = '900 28px "Manrope", sans-serif';
  ctx.fillText('টাউন জামে মসজিদ · খুলনা', 256, 56);
  ctx.fillStyle = '#86efac';
  ctx.font = '700 15px "Manrope", sans-serif';
  ctx.fillText('TOWN JAAM-E-MOSQUE · নামাজের সময়সূচী', 256, 82);
  ctx.fillStyle = '#d4af52';
  ctx.fillRect(42, 96, 428, 2);

  const rows = [
    ['ফজর (FAJR)', '04:50 AM'],
    ['জোহর (DHUHR)', '01:15 PM'],
    ['আসর (ASR)', '04:30 PM'],
    ['মাগরিব (MAGHRIB)', '05:55 PM'],
    ['এশা (ISHA)', '07:45 PM'],
    ['জুমআ (JUMU\'AH)', '01:15 PM'],
  ];
  for (let i = 0; i < rows.length; i++) {
    const ry = 136 + i * 38;
    ctx.fillStyle = i === 5 ? 'rgba(31,138,91,0.34)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(36, ry - 24, 440, 32);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ecfdf5';
    ctx.font = '700 18px "Manrope", sans-serif';
    ctx.fillText(rows[i][0], 54, ry - 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff4d4d';
    ctx.font = '900 20px "Consolas", monospace';
    ctx.fillText(rows[i][1], 458, ry - 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMosquePlaqueTex(line1, line2, bg = '#125c3e', border = '#f3d478', txt = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 148);
  ctx.textAlign = 'center';
  ctx.fillStyle = txt;
  ctx.font = '900 34px "Manrope", sans-serif';
  ctx.fillText(line1, 256, 70);
  ctx.fillStyle = border;
  ctx.font = '700 19px "Manrope", sans-serif';
  ctx.fillText(line2, 256, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNoticeBoardTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eef2f5';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 312);
  ctx.fillStyle = '#156a47';
  ctx.fillRect(14, 16, 228, 42);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px "Manrope", sans-serif';
  ctx.fillText('নোটিশ বোর্ড · মসজিদ', 128, 43);
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 13px "Manrope", sans-serif';
  ctx.fillText('টাউন জামে মসজিদ, খুলনা', 128, 92);
  ctx.font = '600 11px "Manrope", sans-serif';
  ctx.fillStyle = '#475569';
  ctx.fillText('• মসজিদের পবিত্রতা বজায় রাখুন', 128, 128);
  ctx.fillText('• মোবাইল ফোন সাইলেন্ট রাখুন', 128, 154);
  ctx.fillText('• জুতা নির্ধারিত র‍্যাকে রাখুন', 128, 180);
  ctx.fillText('• ওযুখানা পূর্ব চত্বরে অবস্থিত', 128, 206);
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(28, 242, 200, 44);
  ctx.fillStyle = '#fef3c7';
  ctx.font = '800 13px "Manrope", sans-serif';
  ctx.fillText('কে.ডি. ঘোষ রোড · খুলনা ৯০০০', 128, 269);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================================
 * 2. TRUE CURVED POINTED ISLAMIC ARCH GEOMETRY HELPER (`ExtrudeGeometry`)
 * ========================================================================== */

function createPointedArchSpandrelMesh(width, height, springY, archW, apexY, depth, mat, uvScale = 1.6) {
  const hw = width * 0.5;
  const ahw = Math.min(archW * 0.5, hw - 0.08);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-ahw, 0);
  shape.lineTo(-ahw, springY);
  // Crisp two-centered Islamic pointed arch curve (left -> apex -> right)
  shape.quadraticCurveTo(-ahw * 0.86, springY + (apexY - springY) * 0.62, 0, apexY);
  shape.quadraticCurveTo(ahw * 0.86, springY + (apexY - springY) * 0.62, ahw, springY);
  shape.lineTo(ahw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth * 0.5);
  // Normalize UVs by uvScale so textures tile crisply without distortion!
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) / uvScale, uv.getY(i) / uvScale);
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createPointedArchTrimMesh(springY, archW, apexY, rimWidth, depth, mat) {
  const ahw = archW * 0.5;
  const ohw = ahw + rimWidth;
  const oApex = apexY + rimWidth * 1.15;
  const shape = new THREE.Shape();
  shape.moveTo(-ohw, 0);
  shape.lineTo(-ohw, springY);
  shape.quadraticCurveTo(-ohw * 0.86, springY + (oApex - springY) * 0.62, 0, oApex);
  shape.quadraticCurveTo(ohw * 0.86, springY + (oApex - springY) * 0.62, ohw, springY);
  shape.lineTo(ohw, 0);
  shape.lineTo(ahw, 0);
  shape.lineTo(ahw, springY);
  shape.quadraticCurveTo(ahw * 0.86, springY + (apexY - springY) * 0.62, 0, apexY);
  shape.quadraticCurveTo(-ahw * 0.86, springY + (apexY - springY) * 0.62, -ahw, springY);
  shape.lineTo(-ahw, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

function createCeilingFanRotorGeo() {
  const g = new THREE.Group();
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.06, 12));
  g.add(hub);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.014, 0.11));
    blade.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
    blade.rotation.y = -a;
    g.add(blade);
  }
  return g;
}

/* ============================================================================
 * 3. MAIN BUILDER: buildKhulnaTownMosque()
 * ========================================================================== */

export function buildKhulnaTownMosque(parent, sharedMats = null, renderer = null, botanicalFoliage = null) {
  const root = new THREE.Group();
  root.name = 'KhulnaTownJaamEMosque_District';
  root.position.set(AX, 0, AZ);
  root.rotation.y = ROT_Y;
  root.updateMatrix();
  root.matrixAutoUpdate = false;
  parent.add(root);

  const staticG = new THREE.Group();
  staticG.name = 'TownMosque_Static';
  const ultraDetailG = new THREE.Group();
  ultraDetailG.name = 'TownMosque_Ultra4KDetails';
  const dynamicG = new THREE.Group();
  dynamicG.name = 'TownMosque_Dynamic';
  root.add(staticG, ultraDetailG, dynamicG);

  const doorSystem = createHotelDoorSystem({ worldToLocalXZ: townMosqueWorldToLocalXZ });
  const spinFans = [];
  const emissiveEntries = [];
  const allMats = [];

  // Detect initial boot quality upfront so ?quality=low never allocates heavy derived PBR maps or high anisotropy!
  let bootQuality = 'high';
  try {
    const qp = new URLSearchParams(window.location.search).get('quality');
    const saved = window.localStorage.getItem('taltola_quality');
    bootQuality = (qp || saved || 'high').toLowerCase();
  } catch {}
  let currentQualityTier = bootQuality === 'low' ? 0 : (bootQuality === 'medium' ? 1 : (bootQuality === 'ultra' ? 3 : 2));
  let currentSoftwareFast = false;
  const pendingPBRTasks = [];
  const getTargetAniso = () => {
    const maxA = renderer?.capabilities?.getMaxAnisotropy?.() || 8;
    if (currentQualityTier === 0) return currentSoftwareFast ? 1 : Math.min(2, maxA);
    if (currentQualityTier === 1) return Math.min(4, maxA);
    if (currentQualityTier === 2) return Math.min(8, maxA);
    return Math.min(16, maxA);
  };

  // Base asset URL helper
  const baseAssetUrl = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL.replace(/\/$/, '')
    : '';
  const texLoader = new THREE.TextureLoader();
  const loadPhotoTex = (relPath, { repeat = [1, 1], mirroredX = false, srgb = true } = {}, onReady = null) => {
    const t = texLoader.load(
      `${baseAssetUrl}/${relPath.replace(/^\//, '')}`,
      (loaded) => {
        if (srgb) loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.wrapS = mirroredX ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.repeat.set(repeat[0], repeat[1]);
        loaded.anisotropy = getTargetAniso();
        loaded.needsUpdate = true;
        if (onReady) onReady(loaded);
      },
    );
    return t;
  };

  // --- Shared Photorealistic PBR Material Bank (ZERO flat untextured white!) ---
  const whitePlasterTex = makePlasterTex('#eee9df', 1101, true);
  const interiorPlasterTex = makePlasterTex('#ece5d8', 1105, true);
  const peachStuccoTex = makePlasterTex('#e0c3a0', 1109, true);
  const concreteGreyTex = makePlasterTex('#b4b0a8', 1113, false);
  const emeraldPaintTex = makePlasterTex('#229965', 1117, false);
  const redBrickTex = makeRedBrickWallTex(4412);
  const safTileTex = makeSafTileFloorTex();
  const dadoTileTex = makeDadoCeramicTileTex();
  const cofferedCeilingTex = makeCofferedCeilingTex();
  const terracottaTileTex = makeTerracottaSidewalkTex();
  const lawnTex = makeCourtyardLawnTex();
  const plazaConcTex = makePlazaConcreteTex();
  const prayerBoardTex = makePrayerTimeBoardTex();
  const noticeBoardTex = makeNoticeBoardTex();
  const mosquePlaqueTex = makeMosquePlaqueTex('টাউন জামে মসজিদ · খুলনা', 'TOWN JAAM-E-MOSQUE · K.D. GHOSH ROAD');

  const whitePlasterMat = new THREE.MeshStandardMaterial({ color: 0xebe2d0, map: whitePlasterTex, roughness: 0.78, metalness: 0.02 });
  whitePlasterMat.userData.uvScale = 2.2;

  const interiorPlasterMat = new THREE.MeshStandardMaterial({ color: 0xe6dac5, map: interiorPlasterTex, roughness: 0.78, metalness: 0.02 });
  interiorPlasterMat.userData.uvScale = 2.1;

  const pillarMarbleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: interiorPlasterTex,
    roughness: 0.36,
    metalness: 0.03,
    clearcoat: 0.42,
    clearcoatRoughness: 0.24,
  });
  pillarMarbleMat.userData.uvScale = 1.65;

  const ceilingPlasterMat = new THREE.MeshStandardMaterial({
    color: 0xeae0ce,
    map: cofferedCeilingTex,
    emissive: 0xe8dec9,
    emissiveIntensity: 0.16,
    roughness: 0.84,
    metalness: 0.01,
  });
  ceilingPlasterMat.userData.uvScale = 2.6;
  attachDerivedPBRMaps(ceilingPlasterMat, cofferedCeilingTex, { size: 256, strength: 1.85, roughBase: 0.84, normalScale: 0.48 });

  const peachStuccoMat = new THREE.MeshStandardMaterial({ color: 0xe6c8a4, map: peachStuccoTex, roughness: 0.76, metalness: 0.02 });
  peachStuccoMat.userData.uvScale = 2.2;

  const concreteGreyMat = new THREE.MeshStandardMaterial({ color: 0xc2beb6, map: concreteGreyTex, roughness: 0.84, metalness: 0.03 });
  concreteGreyMat.userData.uvScale = 2.4;
  attachDerivedPBRMaps(concreteGreyMat, concreteGreyTex, { size: 256, strength: 2.0, roughBase: 0.84, normalScale: 0.58 });

  const emeraldPaintMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: emeraldPaintTex, roughness: 0.68, metalness: 0.03 });
  emeraldPaintMat.userData.uvScale = 2.2;
  attachDerivedPBRMaps(emeraldPaintMat, emeraldPaintTex, { size: 256, strength: 1.6, roughBase: 0.68, normalScale: 0.42 });

  const emeraldTileMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: emeraldPaintTex, roughness: 0.30, metalness: 0.05, clearcoat: 0.55 });
  emeraldTileMat.userData.uvScale = 1.55;

  const redBrickMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: redBrickTex, roughness: 0.86, metalness: 0.02 });
  redBrickMat.userData.uvScale = 1.95;

  const redJaliMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: redBrickTex, roughness: 0.84, metalness: 0.03 });
  redJaliMat.userData.uvScale = 1.35;

  const blueJaliMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: whitePlasterTex, roughness: 0.52, metalness: 0.06 });
  blueJaliMat.userData.uvScale = 1.35;

  const chevronMinaretMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: whitePlasterTex, roughness: 0.72, metalness: 0.03 });

  const safFloorMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: safTileTex, roughness: 0.22, metalness: 0.04, clearcoat: 0.68, clearcoatRoughness: 0.16 });
  safFloorMat.userData.uvScale = 2.45;

  const dadoTileMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: dadoTileTex, roughness: 0.28, metalness: 0.04, clearcoat: 0.50 });
  dadoTileMat.userData.uvScale = 1.35;

  const terracottaSidewalkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: terracottaTileTex, roughness: 0.84, metalness: 0.02 });
  terracottaSidewalkMat.userData.uvScale = 1.85;
  attachDerivedPBRMaps(terracottaSidewalkMat, terracottaTileTex, { size: 256, strength: 2.0, roughBase: 0.84, normalScale: 0.58 });

  const lawnMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: lawnTex, roughness: 0.94, metalness: 0.0 });
  lawnMat.userData.uvScale = 3.8;

  const plazaConcMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: plazaConcTex, roughness: 0.86, metalness: 0.02 });
  plazaConcMat.userData.uvScale = 3.0;
  attachDerivedPBRMaps(plazaConcMat, plazaConcTex, { size: 256, strength: 1.8, roughBase: 0.86, normalScale: 0.50 });

  const laneAsphaltMat = new THREE.MeshStandardMaterial({ color: 0x5c6168, map: concreteGreyTex, roughness: 0.88, metalness: 0.02 });
  laneAsphaltMat.userData.uvScale = 3.6;
  applyRainWetSurfaceShader(laneAsphaltMat, { wetReflect: 0.35 });

  const stormDrainTex = makeStormDrainConcreteTex();
  const stormDrainMat = new THREE.MeshStandardMaterial({ color: 0xd0d4d8, map: stormDrainTex, roughness: 0.88, metalness: 0.04 });
  stormDrainMat.userData.uvScale = 1.6;

  const darkDrainMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.92 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.42, metalness: 0.68 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.18, metalness: 0.90 });
  const hornBlueMat = new THREE.MeshStandardMaterial({ color: 0x286fa8, roughness: 0.44, metalness: 0.22 });
  const teakWoodMat = new THREE.MeshPhysicalMaterial({ color: 0x5c2e16, roughness: 0.36, clearcoat: 0.42 });
  const carvedTeakMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: whitePlasterTex, roughness: 0.34, metalness: 0.04, clearcoat: 0.48, envMapIntensity: 0.95 });
  carvedTeakMat.userData.uvScale = 1.45;
  const safCarpetMat = new THREE.MeshStandardMaterial({ color: 0x146d46, roughness: 0.92, metalness: 0.02 });
  const imamRugMat = new THREE.MeshStandardMaterial({ color: 0x16784d, roughness: 0.90, metalness: 0.03 });
  const bookGreenMat = new THREE.MeshStandardMaterial({ color: 0x0f5e3b, roughness: 0.52, metalness: 0.08 });
  const bookBurgundyMat = new THREE.MeshStandardMaterial({ color: 0x7c1d2a, roughness: 0.48, metalness: 0.10 });
  const bookNavyMat = new THREE.MeshStandardMaterial({ color: 0x173256, roughness: 0.48, metalness: 0.10 });
  const shrubLushMat = new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.84, metalness: 0.0 });
  const shrubSunlitMat = new THREE.MeshStandardMaterial({ color: 0x528f44, roughness: 0.80, metalness: 0.0 });
  const royalInlayMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: plazaConcTex, roughness: 0.34, metalness: 0.04, clearcoat: 0.48, clearcoatRoughness: 0.22 });
  const mosaicFriezeMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: emeraldPaintTex, roughness: 0.26, metalness: 0.14, clearcoat: 0.62 });
  const stainedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: 0xffd584,
    emissiveIntensity: 0.46,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 0.9,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });
  emissiveEntries.push({ mat: stainedGlassMat, day: 0.46, night: 1.05 });
  const goldAccentMat = new THREE.MeshPhysicalMaterial({ color: 0xd9ae4c, roughness: 0.24, metalness: 0.88 });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x243e4c,
    roughness: 0.06,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  const wuduWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.78,
  });
  const warmLedMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffd782, emissiveIntensity: 1.15, roughness: 0.22 });
  const interiorLedMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffd782, emissiveIntensity: 1.15, roughness: 0.22 });
  const fanWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.42, metalness: 0.12 });
  const fanKit = createRealisticCeilingFanKit({ chromeMat });
  const prayerBoardMat = new THREE.MeshStandardMaterial({ map: prayerBoardTex, emissive: 0xffffff, emissiveMap: prayerBoardTex, emissiveIntensity: 0.65, roughness: 0.22 });
  const mosquePlaqueMat = new THREE.MeshStandardMaterial({ map: mosquePlaqueTex, emissive: 0xffffff, emissiveMap: mosquePlaqueTex, emissiveIntensity: 0.22, roughness: 0.34 });
  const noticeBoardMat = new THREE.MeshStandardMaterial({ map: noticeBoardTex, roughness: 0.56 });

  const applyAsyncDerivedPBR = (mat, tex, opts) => {
    const run = () => {
      attachDerivedPBRMaps(mat, tex, opts);
      mat.userData._origNormalMap = mat.normalMap || null;
      mat.userData._origRoughnessMap = mat.roughnessMap || null;
      if (currentQualityTier === 0) {
        mat.normalMap = null;
        mat.roughnessMap = null;
      } else if (currentQualityTier === 1) {
        mat.roughnessMap = null;
      }
      if (mat.map) {
        mat.map.anisotropy = getTargetAniso();
        mat.map.needsUpdate = true;
      }
      mat.needsUpdate = true;
    };
    if (currentQualityTier === 0) {
      // VRAM guard: defer synthetic 512px Sobel PBR generation when booting in Low Smooth until switching to Med/High/Ultra!
      pendingPBRTasks.push(run);
      if (mat.map) {
        mat.map.anisotropy = getTargetAniso();
        mat.map.needsUpdate = true;
      }
      mat.needsUpdate = true;
      return;
    }
    run();
  };
  const flushPendingPBR = () => {
    while (pendingPBRTasks.length > 0) {
      const fn = pendingPBRTasks.shift();
      try { fn(); } catch {}
    }
  };

  // Stream bespoke 1024px WebP PBR textures + reuse shared hotel lime-plaster & gypsum WebP maps!
  loadPhotoTex('assets/town_mosque/chevron_minaret.webp', { repeat: [3, 1.5], mirroredX: true }, (tex) => {
    chevronMinaretMat.map = tex;
    applyAsyncDerivedPBR(chevronMinaretMat, tex, { size: 512, strength: 3.4, roughBase: 0.72, roughSpread: 0.16, normalScale: 0.95 });
  });
  loadPhotoTex('assets/town_mosque/blue_jali.webp', { repeat: [1, 1] }, (tex) => {
    blueJaliMat.map = tex;
    applyAsyncDerivedPBR(blueJaliMat, tex, { size: 512, strength: 2.5, roughBase: 0.48, roughSpread: 0.16, normalScale: 0.78 });
  });
  loadPhotoTex('assets/town_mosque/green_tile.webp', { repeat: [1, 1] }, (tex) => {
    emeraldTileMat.map = tex;
    applyAsyncDerivedPBR(emeraldTileMat, tex, { size: 512, strength: 2.1, roughBase: 0.30, roughSpread: 0.14, normalScale: 0.58 });
  });
  loadPhotoTex('assets/town_mosque/red_jali_brick.webp', { repeat: [1, 1] }, (tex) => {
    redJaliMat.map = tex;
    applyAsyncDerivedPBR(redJaliMat, tex, { size: 512, strength: 2.8, roughBase: 0.84, roughSpread: 0.16, normalScale: 0.86 });
  });
  loadPhotoTex('assets/town_mosque/heritage_stucco_weathered.webp', { repeat: [1, 1] }, (tex) => {
    whitePlasterMat.color.setHex(0xebe2d0);
    whitePlasterMat.map = tex;
    applyAsyncDerivedPBR(whitePlasterMat, tex, { size: 512, strength: 2.25, roughBase: 0.78, roughSpread: 0.16, normalScale: 0.60 });
    peachStuccoMat.color.setHex(0xe3c29c);
    peachStuccoMat.map = tex;
    applyAsyncDerivedPBR(peachStuccoMat, tex, { size: 512, strength: 2.25, roughBase: 0.76, roughSpread: 0.16, normalScale: 0.62 });
  });
  loadPhotoTex('assets/town_mosque/mosque_mosaic_terrazzo_floor.webp', { repeat: [1, 1] }, (tex) => {
    safFloorMat.color.setHex(0xffffff);
    safFloorMat.map = tex;
    applyAsyncDerivedPBR(safFloorMat, tex, { size: 512, strength: 1.85, roughBase: 0.24, roughSpread: 0.14, normalScale: 0.42 });
  });
  loadPhotoTex('assets/town_mosque/mosque_marble_pillar_veined.webp', { repeat: [1.5, 2.2], mirroredX: true }, (tex) => {
    tex.wrapT = THREE.MirroredRepeatWrapping;
    pillarMarbleMat.color.setHex(0xffffff);
    pillarMarbleMat.map = tex;
    applyAsyncDerivedPBR(pillarMarbleMat, tex, { size: 512, strength: 2.15, roughBase: 0.36, roughSpread: 0.14, normalScale: 0.54 });
  });
  loadPhotoTex('assets/town_mosque/mosque_dado_emerald_mosaic.webp', { repeat: [1, 1] }, (tex) => {
    dadoTileMat.color.setHex(0xffffff);
    dadoTileMat.map = tex;
    applyAsyncDerivedPBR(dadoTileMat, tex, { size: 512, strength: 2.25, roughBase: 0.28, roughSpread: 0.15, normalScale: 0.58 });
  });
  loadPhotoTex('assets/town_mosque/mihrab_carved_teak.webp', { repeat: [1, 1] }, (tex) => {
    carvedTeakMat.color.setHex(0xffffff);
    carvedTeakMat.map = tex;
    applyAsyncDerivedPBR(carvedTeakMat, tex, { size: 512, strength: 2.85, roughBase: 0.34, roughSpread: 0.16, normalScale: 0.88 });
    teakWoodMat.color.setHex(0xf0dfd0);
    teakWoodMat.map = tex;
    applyAsyncDerivedPBR(teakWoodMat, tex, { size: 512, strength: 2.4, roughBase: 0.36, roughSpread: 0.14, normalScale: 0.72 });
  });
  loadPhotoTex('assets/town_mosque/prayer_carpet_saf.webp', { repeat: [11, 1] }, (tex) => {
    safCarpetMat.color.setHex(0xffffff);
    safCarpetMat.map = tex;
    applyAsyncDerivedPBR(safCarpetMat, tex, { size: 512, strength: 1.55, roughBase: 0.92, roughSpread: 0.08, normalScale: 0.42 });
  });
  loadPhotoTex('assets/town_mosque/prayer_carpet_saf.webp', { repeat: [0.33, 1] }, (tex) => {
    tex.offset.set(0.335, 0);
    imamRugMat.color.setHex(0xffffff);
    imamRugMat.map = tex;
    applyAsyncDerivedPBR(imamRugMat, tex, { size: 512, strength: 1.45, roughBase: 0.90, roughSpread: 0.08, normalScale: 0.38 });
  });
  loadPhotoTex('assets/town_mosque/courtyard_royal_marble_inlay.webp', { repeat: [1, 1], mirroredX: true }, (tex) => {
    tex.wrapT = THREE.MirroredRepeatWrapping;
    royalInlayMat.color.setHex(0xffffff);
    royalInlayMat.map = tex;
    applyAsyncDerivedPBR(royalInlayMat, tex, { size: 512, strength: 1.95, roughBase: 0.34, roughSpread: 0.14, normalScale: 0.54 });
  });
  loadPhotoTex('assets/town_mosque/islamic_calligraphy_frieze.webp', { repeat: [1, 1] }, (tex) => {
    mosaicFriezeMat.color.setHex(0xffffff);
    mosaicFriezeMat.map = tex;
    applyAsyncDerivedPBR(mosaicFriezeMat, tex, { size: 512, strength: 2.35, roughBase: 0.26, roughSpread: 0.14, normalScale: 0.72 });
  });
  loadPhotoTex('assets/town_mosque/stained_glass_islamic_arch.webp', { repeat: [1.4, 1.0], mirroredX: true }, (tex) => {
    tex.wrapT = THREE.MirroredRepeatWrapping;
    stainedGlassMat.map = tex;
    stainedGlassMat.emissiveMap = tex;
    applyAsyncDerivedPBR(stainedGlassMat, tex, { size: 512, strength: 1.85, roughBase: 0.14, roughSpread: 0.10, normalScale: 0.48 });
  });
  loadPhotoTex('assets/royal_more/textures/royal_suite_plaster.webp', { repeat: [1, 1] }, (tex) => {
    interiorPlasterMat.color.setHex(0xe6dac5);
    interiorPlasterMat.map = tex;
    applyAsyncDerivedPBR(interiorPlasterMat, tex, { size: 512, strength: 2.35, roughBase: 0.78, roughSpread: 0.15, normalScale: 0.66 });
  });
  loadPhotoTex('assets/royal_more/textures/red_brick_pillar.webp', { repeat: [1, 1] }, (tex) => {
    redBrickMat.map = tex;
    applyAsyncDerivedPBR(redBrickMat, tex, { size: 512, strength: 2.3, roughBase: 0.86, roughSpread: 0.14, normalScale: 0.68 });
  });
  // Reuse already-cached Khulna Durba photographic lawn grass (bright rich turf on Low Smooth; crisp normal map on Med/High/Ultra!)
  loadPhotoTex('assets/commerce_college/textures/khulna_durba_grass.webp', { repeat: [1, 1], mirroredX: true }, (tex) => {
    tex.wrapT = THREE.MirroredRepeatWrapping;
    lawnMat.color.setHex(0xbbe696);
    lawnMat.map = tex;
    lawnMat.needsUpdate = true;
  });
  if (currentQualityTier > 0) {
    loadPhotoTex('assets/commerce_college/textures/khulna_durba_grass_n.webp', { repeat: [1, 1], mirroredX: true, srgb: false }, (ntex) => {
      ntex.wrapT = THREE.MirroredRepeatWrapping;
      lawnMat.userData._origNormalMap = ntex;
      if (currentQualityTier > 0) lawnMat.normalMap = ntex;
      lawnMat.normalScale = new THREE.Vector2(0.55, 0.55);
      lawnMat.needsUpdate = true;
    });
  } else {
    pendingPBRTasks.push(() => {
      loadPhotoTex('assets/commerce_college/textures/khulna_durba_grass_n.webp', { repeat: [1, 1], mirroredX: true, srgb: false }, (ntex) => {
        ntex.wrapT = THREE.MirroredRepeatWrapping;
        lawnMat.userData._origNormalMap = ntex;
        if (currentQualityTier > 0) lawnMat.normalMap = ntex;
        lawnMat.normalScale = new THREE.Vector2(0.55, 0.55);
        lawnMat.needsUpdate = true;
      });
    });
  }
  // Crisp crushed-stone dark charcoal-pitch urban asphalt tarmac for the shaded Eastern lane (never flat untextured void!)
  loadPhotoTex('assets/town_mosque/town_mosque_asphalt_road.webp', { repeat: [1, 1] }, (tex) => {
    laneAsphaltMat.color.setHex(0xa2a8b0);
    laneAsphaltMat.map = tex;
    applyAsyncDerivedPBR(laneAsphaltMat, tex, { size: 512, strength: 2.2, roughBase: 0.88, roughSpread: 0.14, normalScale: 0.65 });
  });
  // Reuse already-cached seamless photographic tropical canopy foliage texture on all courtyard hedge beds & flower urns!
  loadPhotoTex('assets/commerce_college/textures/khulna_tropical_canopy_leaves.webp', { repeat: [2, 2] }, (tex) => {
    shrubLushMat.color.setHex(0xcfe8c4);
    shrubLushMat.map = tex;
    shrubLushMat.needsUpdate = true;
    shrubSunlitMat.color.setHex(0xe8f8d2);
    shrubSunlitMat.map = tex;
    shrubSunlitMat.needsUpdate = true;
  });
  const loadShrubNorm = () => {
    loadPhotoTex('assets/commerce_college/textures/khulna_tropical_canopy_leaves_n.webp', { repeat: [2, 2], srgb: false }, (ntex) => {
      for (const sm of [shrubLushMat, shrubSunlitMat]) {
        sm.userData._origNormalMap = ntex;
        if (currentQualityTier > 0) sm.normalMap = ntex;
        sm.normalScale = new THREE.Vector2(0.75, 0.75);
        sm.needsUpdate = true;
      }
    });
  };
  if (currentQualityTier > 0) loadShrubNorm();
  else pendingPBRTasks.push(loadShrubNorm);

  // Collision boxes stored by vertical elevation band: { minX, maxX, minZ, maxZ, yMin, yMax }
  const colliders = [];
  const diskColliders = [];
  const segmentColliders = [];
  const pushCol = (minX, maxX, minZ, maxZ, yMin = -0.5, yMax = 12.0) => {
    colliders.push({
      minX: Math.min(minX, maxX),
      maxX: Math.max(minX, maxX),
      minZ: Math.min(minZ, maxZ),
      maxZ: Math.max(minZ, maxZ),
      yMin,
      yMax,
    });
  };

  /* ==========================================================================
   * A. COURTYARD GROUND, LAWN, PAVED PLAZA, K.D. GHOSH SIDEWALK & EASTERN LANE
   * ======================================================================== */
  // 1) Main Concrete Forecourt & Expanded West Gate Approach Walkway (`WEST_WALL_X = -25.2`, y = 0.09m)
  box(staticG, [46.6, 0.18, 35.0], [-1.9, 0.0, -8.5], plazaConcMat, { castShadow: false });
  box(staticG, [15.6, 0.18, 26.2], [-17.4, 0.0, 20.6], plazaConcMat, { castShadow: false });

  // 2) South-Central Lush Green Courtyard Lawn (y = 0.06m) + low brick garden border w/ crisp marble coping cap
  box(staticG, [30.8, 0.12, 24.8], [5.8, 0.0, 21.0], lawnMat, { castShadow: false });
  box(staticG, [31.0, 0.14, 0.22], [5.8, 0.07, 8.6], redBrickMat, { castShadow: false });
  box(staticG, [31.08, 0.036, 0.29], [5.8, 0.148, 8.6], whitePlasterMat, { castShadow: false });
  box(staticG, [0.22, 0.14, 24.8], [-9.6, 0.07, 21.0], redBrickMat, { castShadow: false });
  box(staticG, [0.29, 0.036, 24.88], [-9.6, 0.148, 21.0], whitePlasterMat, { castShadow: false });

  // 3) K.D. Ghosh Rd North Red-Terracotta Sidewalk (y = 0.14m), Weathered Concrete Storm Drain & Gate Bridge Apron
  box(staticG, [9.2, 0.24, 1.65], [-20.6, 0.02, 34.45], terracottaSidewalkMat, { castShadow: false });
  box(staticG, [32.6, 0.24, 1.65], [5.4, 0.02, 34.45], terracottaSidewalkMat, { castShadow: false });
  box(staticG, [9.2, 0.28, 0.16], [-20.6, 0.03, 35.32], concreteGreyMat, { castShadow: false });
  box(staticG, [32.6, 0.28, 0.16], [5.4, 0.03, 35.32], concreteGreyMat, { castShadow: false });
  // Open Concrete Storm Drain Channel running along K.D. Ghosh Rd (textured damp grey concrete — never flat black!)
  box(staticG, [47.4, 0.08, 0.62], [-1.7, 0.01, 35.72], stormDrainMat, { castShadow: false });
  box(staticG, [9.2, 0.20, 0.18], [-20.6, 0.02, 36.10], concreteGreyMat, { castShadow: false });
  box(staticG, [32.6, 0.20, 0.18], [5.4, 0.02, 36.10], concreteGreyMat, { castShadow: false });
  // Flat Concrete Entrance Apron bridging the Storm Drain smoothly into the Main South Gate!
  box(staticG, [5.6, 0.18, 3.0], [-13.5, 0.01, 34.8], plazaConcMat, { castShadow: false });

  // 4) Shaded Eastern Asphalt Lane + Textured Weathered Concrete Storm Drain + Slotted Cast-Iron Grates + Warm Heritage Opposite Wall
  box(staticG, [5.8, 0.10, 65.5], [25.0, 0.01, 4.5], laneAsphaltMat, { castShadow: false });
  // Subtle concrete edge shoulder kerbs framing both asphalt margins naturally (no sharp polygon cutoff!)
  box(staticG, [0.28, 0.11, 65.0], [22.28, 0.012, 4.5], concreteGreyMat, { castShadow: false });
  box(staticG, [0.34, 0.12, 60.0], [27.96, 0.018, 3.2], concreteGreyMat, { castShadow: false });
  box(staticG, [0.58, 0.07, 60.0], [21.78, 0.01, 4.0], stormDrainMat, { castShadow: false });
  box(staticG, [0.16, 0.16, 60.0], [22.12, 0.04, 4.0], concreteGreyMat, { castShadow: false });
  // Periodic recessed cast-iron storm-drain silt grates along Eastern Lane & K.D. Ghosh Rd front drain!
  for (const gz of [-18, -8, 12, 22, 30]) {
    box(staticG, [0.52, 0.03, 0.88], [21.78, 0.055, gz], darkMetalMat, { castShadow: false });
    for (let sb = -0.34; sb <= 0.35; sb += 0.13) {
      box(staticG, [0.46, 0.038, 0.04], [21.78, 0.059, gz + sb], concreteGreyMat, { castShadow: false });
    }
  }
  for (const gx of [-21.5, -5.5, 4.5, 14.5]) {
    box(staticG, [0.92, 0.03, 0.54], [gx, 0.055, 35.72], darkMetalMat, { castShadow: false });
    for (let sb = -0.36; sb <= 0.37; sb += 0.14) {
      box(staticG, [0.045, 0.038, 0.46], [gx + sb, 0.059, 35.72], concreteGreyMat, { castShadow: false });
    }
  }
  // Opposite (East) side warm sunlit weathered heritage compound wall (replaces flat dark grey slab!)
  box(staticG, [0.32, 0.44, 58.0], [28.3, 0.22, 2.5], redBrickMat);
  box(staticG, [0.28, 1.62, 58.0], [28.3, 1.24, 2.5], peachStuccoMat);
  box(staticG, [0.38, 0.14, 58.2], [28.3, 2.10, 2.5], redBrickMat);
  pushCol(28.1, 28.5, -26.5, 31.5, 0, 3.0);
  for (let lz = -24; lz <= 30; lz += 4.5) {
    box(staticG, [0.44, 2.24, 0.44], [28.3, 1.12, lz], whitePlasterMat);
    box(staticG, [0.50, 0.09, 0.50], [28.3, 2.26, lz], redBrickMat);
  }
  // Trailing magenta-crimson, coral-pink & emerald ivy-vine garlands cascading organically along 5 bays of the opposite East Lane wall
  const bougBloomMat = new THREE.MeshStandardMaterial({ color: 0xc92a6d, roughness: 0.78, metalness: 0.0 });
  const bougCoralMat = new THREE.MeshStandardMaterial({ color: 0xde4b5a, roughness: 0.78, metalness: 0.0 });
  const bougLeafGeo = new THREE.DodecahedronGeometry(0.29, 0);
  const bougPetalGeo = new THREE.DodecahedronGeometry(0.105, 0);
  const vineSpecs = [
    [-12.2, 1.35, 0.52, bougCoralMat, 10],
    [-1.5,  1.62, 0.68, bougBloomMat, 12],
    [5.8,   1.10, 0.44, null,          8], // Pure lush trailing green creeper opposite open East Gate
    [11.5,  1.58, 0.64, bougBloomMat, 12],
    [19.6,  1.42, 0.56, bougCoralMat, 10],
  ];
  for (const [bzCenter, halfSpan, maxDroop, bMat, count] of vineSpecs) {
    for (let k = 0; k < count; k++) {
      const t = (k / (count - 1)) * 2 - 1;
      const bz = bzCenter + t * halfSpan;
      const droop = (1 - t * t) * maxDroop;
      const by = 2.18 - droop * (k % 2 === 0 ? 0.42 : 1.08);
      const bx = 28.08 - (k % 2 === 0 ? 0.04 : 0.13);
      const sc = 0.72 + (1 - Math.abs(t)) * 0.46;
      const leafM = new THREE.Mesh(bougLeafGeo, k % 3 === 0 ? shrubSunlitMat : shrubLushMat);
      leafM.position.set(bx, by, bz);
      leafM.scale.set(0.58 * sc, 0.96 * sc, 1.04 * sc);
      leafM.rotation.set(k * 0.5, k * 1.1, k * 0.3);
      staticG.add(leafM);
      if (bMat) {
        for (let b = 0; b < 2; b++) {
          const fl = new THREE.Mesh(bougPetalGeo, bMat);
          fl.position.set(bx - 0.14 - b * 0.03, by + (b === 0 ? 0.11 : -0.13), bz + (b === 0 ? -0.14 : 0.15));
          fl.scale.set(0.85, 1.1, 1.15);
          staticG.add(fl);
        }
      }
    }
  }
  // Concrete utility poles + porcelain ceramic insulators + curved streetlight arms + parabolic catenary overhead power cables
  const poleZs = [-20, -6, 8, 22, 33.5];
  for (let i = 0; i < poleZs.length; i++) {
    const pz = poleZs[i];
    cylinder(staticG, 0.11, 0.16, 7.6, [27.6, 3.8, pz], concreteGreyMat, 8);
    box(staticG, [0.92, 0.08, 0.08], [27.3, 6.75, pz], darkMetalMat);
    // Tiny white glazed ceramic pin insulators mounted atop crossarm
    for (const ix of [27.62, 27.28, 26.94]) {
      cylinder(staticG, 0.036, 0.044, 0.11, [ix, 6.84, pz], fanWhiteMat, 6);
    }
    // Curved galvanized streetlight arm jutting west over lane
    rodBetween(staticG, [27.55, 6.2, pz], [26.35, 6.65, pz], 0.032, chromeMat, 6);
    box(staticG, [0.42, 0.10, 0.18], [26.20, 6.66, pz], darkMetalMat);
    const lamp = box(staticG, [0.34, 0.05, 0.14], [26.20, 6.60, pz], warmLedMat, { castShadow: false });
    if (i === 0) emissiveEntries.push({ mat: warmLedMat, day: 0.45, night: 1.65 });
    void lamp;
    if (i > 0) {
      const pz0 = poleZs[i - 1];
      const segs = 5;
      for (const [wxCable, yBase, sag] of [[27.62, 6.88, 0.46], [27.28, 6.88, 0.50], [26.94, 6.88, 0.44], [27.50, 5.75, 0.36]]) {
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const y0 = yBase - 4 * sag * t0 * (1 - t0);
          const y1 = yBase - 4 * sag * t1 * (1 - t1);
          rodBetween(staticG, [wxCable, y0, pz0 + (pz - pz0) * t0], [wxCable, y1, pz0 + (pz - pz0) * t1], 0.014, darkMetalMat, 4);
        }
      }
    }
  }

  /* ==========================================================================
   * B. SOUTH POINTED-ARCH JALI GATE & 4-SIDE COMPOUND BOUNDARY WALLS
   * ======================================================================== */
  // 1) Iconic Pointed-Arch Terracotta-Jali Main South Gate (`lx = -13.5, lz = 33.5`)
  const gateX = -13.5;
  const gateZ = 33.5;
  // Bright heritage cream-plaster piers + emerald ceramic plinth bases + molded cornice beam (crisp in BOTH Low Smooth & Ultra 4K!)
  box(staticG, [0.60, 0.48, 0.62], [gateX - 2.18, 0.24, gateZ], emeraldTileMat);
  box(staticG, [0.60, 0.48, 0.62], [gateX + 2.18, 0.24, gateZ], emeraldTileMat);
  box(staticG, [0.54, 4.02, 0.56], [gateX - 2.18, 2.48, gateZ], whitePlasterMat);
  box(staticG, [0.54, 4.02, 0.56], [gateX + 2.18, 2.48, gateZ], whitePlasterMat);
  box(staticG, [5.14, 0.36, 0.64], [gateX, 4.52, gateZ], whitePlasterMat);
  box(staticG, [5.28, 0.12, 0.72], [gateX, 4.74, gateZ], emeraldTileMat);
  pushCol(gateX - 2.48, gateX - 1.88, gateZ - 0.32, gateZ + 0.32, 0, 5.0);
  pushCol(gateX + 1.88, gateX + 2.48, gateZ - 0.32, gateZ + 0.32, 0, 5.0);

  // Terracotta perforated jali spandrel around pointed Islamic arch + crisp white bevel trim!
  const gateArch = createPointedArchSpandrelMesh(3.84, 4.34, 1.55, 3.30, 3.72, 0.28, redJaliMat, 1.15);
  gateArch.position.set(gateX, 0.05, gateZ);
  staticG.add(gateArch);
  const gateTrimF = createPointedArchTrimMesh(1.55, 3.30, 3.72, 0.14, 0.34, whitePlasterMat);
  gateTrimF.position.set(gateX, 0.05, gateZ);
  staticG.add(gateTrimF);
  // Folded-wide-open dark steel collapsible gate pockets tucked neatly behind inner piers (zero walkway obstruction!)
  box(staticG, [3.86, 0.045, 0.055], [gateX, 0.11, gateZ - 0.17], darkMetalMat, { castShadow: false });
  for (const gs of [-1, 1]) {
    const px = gateX + gs * 1.72;
    for (let bar = 0; bar < 4; bar++) {
      box(staticG, [0.022, 2.38, 0.028], [px - gs * bar * 0.058, 1.30, gateZ - 0.17], darkMetalMat);
    }
    box(staticG, [0.22, 0.035, 0.04], [px - gs * 0.09, 2.49, gateZ - 0.17], darkMetalMat);
    box(staticG, [0.22, 0.035, 0.04], [px - gs * 0.09, 1.32, gateZ - 0.17], darkMetalMat);
  }

  // Notice board stand just west of South Gate (matching May 2024 Street View!)
  cylinder(staticG, 0.035, 0.04, 1.95, [gateX - 3.6, 0.98, gateZ + 0.45], darkMetalMat, 6);
  cylinder(staticG, 0.035, 0.04, 1.95, [gateX - 2.8, 0.98, gateZ + 0.45], darkMetalMat, 6);
  box(staticG, [0.92, 1.12, 0.06], [gateX - 3.2, 1.48, gateZ + 0.45], darkMetalMat);
  const nbFace = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.04), noticeBoardMat);
  nbFace.position.set(gateX - 3.2, 1.48, gateZ + 0.485);
  staticG.add(nbFace);

  // 2) South Boundary Dwarf Brick Wall + Terracotta Jali Piers + Vertical Iron Railing (`lx = -11.0 .. +21.3`)
  // Expanded West stub (`-25.2 .. -16.0`) in warm heritage cream stucco + red-brick lower dado + brick coping + pilasters!
  box(staticG, [9.2, 0.56, 0.30], [-20.6, 0.28, gateZ], redBrickMat);
  box(staticG, [9.2, 1.38, 0.26], [-20.6, 1.25, gateZ], whitePlasterMat);
  box(staticG, [9.3, 0.14, 0.34], [-20.6, 2.00, gateZ], redBrickMat);
  for (const px of [-24.8, -21.8, -18.8]) {
    box(staticG, [0.40, 2.14, 0.40], [px, 1.07, gateZ], whitePlasterMat);
    box(staticG, [0.46, 0.08, 0.46], [px, 2.17, gateZ], redBrickMat);
  }
  pushCol(WEST_WALL_X - 0.15, -15.9, gateZ - 0.18, gateZ + 0.18, 0, 2.6);

  // East open dwarf brick wall + vertical steel bars (`-11.0 .. +21.3`)
  const sfStart = -11.0;
  const sfEnd = 21.3;
  const sfLen = sfEnd - sfStart;
  const sfMid = (sfStart + sfEnd) * 0.5;
  box(staticG, [sfLen, 0.68, 0.28], [sfMid, 0.34, gateZ], redBrickMat);
  box(staticG, [sfLen, 0.08, 0.32], [sfMid, 0.70, gateZ], concreteGreyMat);
  box(staticG, [sfLen, 0.12, 0.24], [sfMid, 1.84, gateZ], concreteGreyMat);
  pushCol(sfStart, sfEnd, gateZ - 0.18, gateZ + 0.18, 0, 2.5);
  for (let fx = sfStart; fx <= sfEnd + 0.05; fx += 3.23) {
    box(staticG, [0.28, 1.96, 0.32], [fx, 0.98, gateZ], concreteGreyMat);
    if (fx < sfEnd - 1.5) {
      // Terracotta perforated jali accent pier next to concrete post (matching step_117_shot_1!)
      box(staticG, [0.64, 0.95, 0.22], [fx + 0.46, 0.54, gateZ], redJaliMat);
      for (let bx = fx + 0.92; bx < Math.min(sfEnd - 0.15, fx + 3.08); bx += 0.24) {
        cylinder(staticG, 0.014, 0.014, 1.08, [bx, 1.26, gateZ], darkMetalMat, 5);
      }
      box(staticG, [2.20, 0.03, 0.03], [fx + 2.0, 1.55, gateZ], darkMetalMat);
      box(staticG, [2.20, 0.03, 0.03], [fx + 2.0, 0.94, gateZ], darkMetalMat);
    }
  }

  // 3) Expanded West Compound Wall (`lx = -25.2` — gives wide clearance left of the relocated 30m Minaret!)
  box(staticG, [0.26, 1.95, 59.8], [WEST_WALL_X, 0.98, 3.6], whitePlasterMat);
  box(staticG, [0.34, 0.14, 59.8], [WEST_WALL_X, 1.98, 3.6], redBrickMat);
  pushCol(WEST_WALL_X - 0.2, WEST_WALL_X + 0.2, -26.3, 33.6, 0, 2.8);
  for (let wz = -24; wz <= 32; wz += 4.6) {
    box(staticG, [0.40, 2.12, 0.40], [WEST_WALL_X, 1.06, wz], whitePlasterMat);
  }

  // 4) North Compound Wall (`lz = -26.2`, spanning expanded WEST_WALL_X `-25.2` -> `+21.5`)
  box(staticG, [46.7, 2.05, 0.28], [-1.85, 1.02, -26.2], whitePlasterMat);
  box(staticG, [46.7, 0.14, 0.34], [-1.85, 2.06, -26.2], redBrickMat);
  pushCol(WEST_WALL_X - 0.15, 21.5, -26.4, -26.0, 0, 2.8);

  // 5) East Red-Brick Compound Wall w/ Arched Wrought-Iron Cutouts (`lx = +21.3`) + OPEN EAST SIDE GATE (`lz = 4.2..7.6`!)
  const EAST_GATE_Z = 5.9;
  const EAST_GATE_W = 3.40;
  const egZ0 = EAST_GATE_Z - EAST_GATE_W * 0.5; // 4.2
  const egZ1 = EAST_GATE_Z + EAST_GATE_W * 0.5; // 7.6
  box(staticG, [0.34, 0.42, egZ0 - (-26.2)], [21.3, 0.21, (-26.2 + egZ0) * 0.5], concreteGreyMat);
  box(staticG, [0.34, 0.42, 33.5 - egZ1], [21.3, 0.21, (egZ1 + 33.5) * 0.5], concreteGreyMat);
  pushCol(21.1, 21.5, -26.2, egZ0 - 0.02, 0, 2.6);
  pushCol(21.1, 21.5, egZ1 + 0.02, 33.5, 0, 2.6);
  buildEastBoundaryGate(staticG, 21.3, EAST_GATE_Z, EAST_GATE_W, {
    whitePlasterMat,
    redBrickMat,
    emeraldTileMat,
    goldAccentMat,
    darkMetalMat,
    plazaConcMat,
  }, pushCol);
  for (let ez = -24.2; ez <= 31.5; ez += 4.1) {
    // Solid exposed red-brick panel (skip where the open East Side Gate spans `4.0..7.8`!)
    if (ez + 1.15 < egZ0 - 0.20 || ez - 1.15 > egZ1 + 0.20) {
      box(staticG, [0.26, 1.62, 2.25], [21.3, 1.23, ez], redBrickMat);
    }
    // Adjacent open arched wrought-iron grille bay (1.85m wide)
    const gz = ez + 2.05;
    if (gz < 32.5 && (gz + 0.94 < egZ0 - 0.18 || gz - 0.94 > egZ1 + 0.18)) {
      box(staticG, [0.24, 0.26, 1.85], [21.3, 0.54, gz], redBrickMat);
      // Curved wrought-iron semicircular arch top + horizontal & vertical steel grille wires
      const archR = 0.86;
      const segs = 10;
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI;
        const a1 = ((s + 1) / segs) * Math.PI;
        rodBetween(
          staticG,
          [21.3, 1.38 + Math.sin(a0) * archR, gz + Math.cos(a0) * archR],
          [21.3, 1.38 + Math.sin(a1) * archR, gz + Math.cos(a1) * archR],
          0.016,
          darkMetalMat,
          4,
        );
      }
      for (const vo of [-0.56, -0.28, 0.0, 0.28, 0.56]) {
        const topY = 1.38 + Math.sqrt(Math.max(0.01, archR * archR - vo * vo));
        rodBetween(staticG, [21.3, 0.66, gz + vo], [21.3, topY, gz + vo], 0.012, darkMetalMat, 4);
      }
      for (const hy of [0.94, 1.24, 1.54, 1.84]) {
        const dy = Math.max(0, hy - 1.38);
        const halfSpan = dy > 0 ? Math.sqrt(Math.max(0.02, archR * archR - dy * dy)) : archR;
        rodBetween(staticG, [21.3, hy, gz - halfSpan], [21.3, hy, gz + halfSpan], 0.011, darkMetalMat, 4);
      }
    }
  }

  /* ==========================================================================
   * C. ICONIC FREESTANDING 30-METER MINARET (shifted cleanly LEFT of South Gate: `lx = -19.8, lz = 25.8`!)
   * ======================================================================== */
  const minX = -19.8;
  const minZ = 25.8;
  // 1) Red-Brick Rectangular Base Planter Plinth seated flush to ground (y = -0.02..0.88, ZERO underside gap!) + White Railing
  box(staticG, [4.55, 0.90, 4.55], [minX, 0.43, minZ], redBrickMat);
  box(staticG, [4.65, 0.08, 4.65], [minX, 0.89, minZ], concreteGreyMat);
  box(staticG, [4.58, 0.38, 0.14], [minX, 0.22, minZ + 2.28], emeraldPaintMat);
  pushCol(minX - 2.38, minX + 2.38, minZ - 2.38, minZ + 2.38, 0, 12.0);
  // Crisp white vertical railing encircling the red-brick plinth
  for (const side of [-1, 1]) {
    box(staticG, [4.46, 0.035, 0.035], [minX, 1.56, minZ + side * 2.20], whitePlasterMat);
    box(staticG, [0.035, 0.035, 4.46], [minX + side * 2.20, 1.56, minZ], whitePlasterMat);
    for (let o = -2.1; o <= 2.11; o += 0.28) {
      cylinder(staticG, 0.014, 0.014, 0.66, [minX + o, 1.24, minZ + side * 2.20], whitePlasterMat, 5);
      cylinder(staticG, 0.014, 0.014, 0.66, [minX + side * 2.20, 1.24, minZ + o], whitePlasterMat, 5);
    }
  }

  // 2) Lower Square Peach-Stucco Shaft (`3.30m x 3.30m, y = 0.90..11.4m`) + White Corner Flutes + Sky-Blue Islamic Jali Arched Panels
  box(staticG, [3.32, 10.50, 3.32], [minX, 6.15, minZ], peachStuccoMat);
  box(staticG, [3.46, 0.14, 3.46], [minX, 1.00, minZ], whitePlasterMat);
  for (const [cxOff, czOff] of [[-1.64, -1.64], [1.64, -1.64], [-1.64, 1.64], [1.64, 1.64]]) {
    box(staticG, [0.15, 10.46, 0.15], [minX + cxOff, 6.15, minZ + czOff], whitePlasterMat);
  }
  for (let face = 0; face < 4; face++) {
    const fg = new THREE.Group();
    fg.position.set(minX, 1.85, minZ);
    fg.rotation.y = face * Math.PI * 0.5;
    // Recessed sky-blue geometric Islamic jali panel inside crisp white pointed-arch frame
    box(fg, [1.24, 7.25, 0.06], [0, 3.65, 1.66], blueJaliMat, { uvScale: 1.25 });
    const fTrim = createPointedArchTrimMesh(6.55, 1.22, 7.62, 0.16, 0.14, whitePlasterMat);
    fTrim.position.set(0, 0, 1.67);
    fg.add(fTrim);
    box(fg, [1.54, 0.14, 0.14], [0, -0.05, 1.67], whitePlasterMat);
    staticG.add(fg);
  }

  // 3) 1st Corbeled Square Gallery Balcony (`y = 11.4..13.55m`)
  const corbelSteps = [
    [3.50, 0.24, 11.52],
    [3.74, 0.24, 11.76],
    [3.98, 0.24, 12.00],
    [4.22, 0.24, 12.24],
    [4.46, 0.28, 12.50],
  ];
  for (const [cw, ch, cy] of corbelSteps) {
    box(staticG, [cw, ch, cw], [minX, cy, minZ], peachStuccoMat);
    box(staticG, [cw + 0.05, 0.055, cw + 0.05], [minX, cy + ch * 0.45, minZ], whitePlasterMat);
  }
  // Pierced decorative balustrade around 1st square gallery
  for (const s of [-1, 1]) {
    box(staticG, [4.36, 0.82, 0.14], [minX, 13.06, minZ + s * 2.12], blueJaliMat);
    box(staticG, [0.14, 0.82, 4.36], [minX + s * 2.12, 13.06, minZ], blueJaliMat);
    box(staticG, [4.46, 0.10, 0.22], [minX, 13.50, minZ + s * 2.12], whitePlasterMat);
    box(staticG, [0.22, 0.10, 4.46], [minX + s * 2.12, 13.50, minZ], whitePlasterMat);
  }

  // 4) Middle Cylindrical Sculpted Chevron Shaft (`r = 1.48m, y = 13.5..19.6m`, matching step_103_shot_4!)
  cylinder(staticG, 1.46, 1.52, 6.20, [minX, 16.55, minZ], chevronMinaretMat, 32);

  // 5) 2nd Corbeled Circular Gallery Balcony (`y = 19.6..21.25m`) + 4 Blue PA Horn Loudspeakers
  for (let t = 0; t < 4; t++) {
    const r0 = 1.54 + t * 0.12;
    cylinder(staticG, r0 + 0.06, r0, 0.22, [minX, 19.72 + t * 0.22, minZ], concreteGreyMat, 28);
    cylinder(staticG, r0 + 0.09, r0 + 0.09, 0.055, [minX, 19.83 + t * 0.22, minZ], whitePlasterMat, 28);
  }
  cylinder(staticG, 1.94, 1.94, 0.68, [minX, 20.84, minZ], blueJaliMat, 28);
  cylinder(staticG, 2.00, 2.00, 0.10, [minX, 21.20, minZ], whitePlasterMat, 28);
  // 4 Iconic Sky-Blue PA Horn Speakers protruding around 2nd Circular Balcony!
  for (let h = 0; h < 4; h++) {
    const ang = h * Math.PI * 0.5 + 0.4;
    const hg = new THREE.Group();
    hg.position.set(minX + Math.cos(ang) * 1.96, 21.25, minZ + Math.sin(ang) * 1.96);
    hg.rotation.y = -ang + Math.PI * 0.5;
    hg.rotation.x = 0.22;
    cylinder(hg, 0.24, 0.06, 0.42, [0, 0.12, 0.20], hornBlueMat, 12);
    staticG.add(hg);
  }

  // 6) Open 8-Arch Pointed Lantern (`y = 21.25..24.45m`) w/ Dark Interior Drum & Oval Oculus Vents
  cylinder(staticG, 0.88, 0.88, 3.05, [minX, 22.80, minZ], darkDrainMat, 16);
  const lanternR = 1.30;
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const px = minX + Math.cos(a) * lanternR;
    const pz = minZ + Math.sin(a) * lanternR;
    cylinder(staticG, 0.13, 0.15, 2.50, [px, 22.50, pz], whitePlasterMat, 8);
    // Small oval oculus vent above every arch opening
    const am = a + Math.PI / 8;
    const vx = minX + Math.cos(am) * (lanternR + 0.04);
    const vz = minZ + Math.sin(am) * (lanternR + 0.04);
    cylinder(staticG, 0.11, 0.11, 0.12, [vx, 24.06, vz], darkDrainMat, 8);
  }
  cylinder(staticG, 1.38, 1.38, 0.65, [minX, 24.10, minZ], whitePlasterMat, 24);
  // Warm interior lantern beacon glow for night mode
  cylinder(staticG, 0.72, 0.72, 1.50, [minX, 22.65, minZ], warmLedMat, 12);

  // 7) Upper Stepped Cornice, Octagonal Blind-Arcade Drum & Ribbed Finial Dome + Spire (`y = 24.4..30.2m`)
  for (let t = 0; t < 3; t++) {
    const r = 1.46 + t * 0.14;
    cylinder(staticG, r, r - 0.05, 0.24, [minX, 24.55 + t * 0.24, minZ], concreteGreyMat, 24);
    cylinder(staticG, r + 0.04, r + 0.04, 0.06, [minX, 24.67 + t * 0.24, minZ], whitePlasterMat, 24);
  }
  cylinder(staticG, 1.18, 1.30, 1.25, [minX, 25.82, minZ], peachStuccoMat, 8);
  cylinder(staticG, 1.28, 1.28, 0.14, [minX, 26.48, minZ], whitePlasterMat, 8);
  // Sculpted Onion/Conical Finial Dome (`LatheGeometry`) + Spire
  const domePts = [
    new THREE.Vector2(1.06, 0.0),
    new THREE.Vector2(1.08, 0.45),
    new THREE.Vector2(0.95, 1.05),
    new THREE.Vector2(0.72, 1.65),
    new THREE.Vector2(0.42, 2.20),
    new THREE.Vector2(0.14, 2.65),
    new THREE.Vector2(0.0, 2.85),
  ];
  const domeMesh = new THREE.Mesh(new THREE.LatheGeometry(domePts, 16), whitePlasterMat);
  domeMesh.position.set(minX, 26.55, minZ);
  staticG.add(domeMesh);
  cylinder(staticG, 0.025, 0.05, 1.35, [minX, 29.80, minZ], goldAccentMat, 8);

  /* ==========================================================================
   * D. WALKABLE 2-STORY MAIN MOSQUE BUILDING (FLAT-ROOFED + POINTED ARCHES!)
   * ======================================================================== */
  const hallW = HALL_X1 - HALL_X0; // 17.2m
  const hallD = HALL_Z1 - HALL_Z0; // 25.0m
  const hallCX = (HALL_X0 + HALL_X1) * 0.5; // -7.0
  const hallCZ = (HALL_Z0 + HALL_Z1) * 0.5; // -10.5

  // 1) Emerald-Green Plinth Base + Glossy Cream Saf-Line Marble Floors (GF & 2F) + Flat Gypsum Ceilings + Roof Slab
  box(staticG, [hallW + 0.24, 0.44, hallD + 0.24], [hallCX, 0.22, hallCZ], emeraldPaintMat);
  box(staticG, [hallW - 0.10, 0.06, hallD - 0.10], [hallCX, GF_Y - 0.02, hallCZ], safFloorMat, { castShadow: false });
  // 2nd Floor Slab (ceiling of GF + floor of 2F)
  box(staticG, [hallW + 0.16, 0.12, hallD + 0.16], [hallCX, F2_Y - 0.18, hallCZ], ceilingPlasterMat, { castShadow: false });
  box(staticG, [hallW - 0.08, 0.08, hallD - 0.08], [hallCX, F2_Y - 0.04, hallCZ], safFloorMat, { castShadow: false });
  // Roof Slab + Authentic Bangladeshi Mosque Rooftop Details (expansion seams, parapet inner curb, access hatch skylight & twin ribbed water tanks!)
  box(staticG, [hallW + 0.20, 0.14, hallD + 0.20], [hallCX, ROOF_Y - 0.18, hallCZ], ceilingPlasterMat, { castShadow: false });
  box(staticG, [hallW + 0.24, 0.12, hallD + 0.24], [hallCX, ROOF_Y - 0.04, hallCZ], concreteGreyMat, { castShadow: false });
  for (const rz of [-18.5, -13.2, -7.8, -2.5]) {
    box(staticG, [hallW - 0.8, 0.035, 0.14], [hallCX, ROOF_Y + 0.02, rz], whitePlasterMat, { castShadow: false });
  }
  for (const rx of [-11.3, -7.0, -2.7]) {
    box(staticG, [0.14, 0.035, hallD - 0.8], [rx, ROOF_Y + 0.02, hallCZ], whitePlasterMat, { castShadow: false });
  }
  // Low plastered rooftop maintenance hatch + skylight frame
  box(staticG, [2.15, 0.62, 1.85], [-3.2, ROOF_Y + 0.31, -19.2], whitePlasterMat);
  box(staticG, [2.35, 0.12, 2.05], [-3.2, ROOF_Y + 0.66, -19.2], emeraldTileMat);
  // Twin classic ribbed overhead rooftop water storage tanks (rear-NW corner, no brand text) on low red-brick plinth
  box(staticG, [3.55, 0.38, 1.75], [-12.6, ROOF_Y + 0.19, -20.5], redBrickMat);
  for (const tx of [-13.45, -11.75]) {
    cylinder(staticG, 0.68, 0.70, 1.48, [tx, ROOF_Y + 1.12, -20.5], darkMetalMat, 14);
    for (const ry of [0.72, 1.10, 1.48]) {
      cylinder(staticG, 0.73, 0.73, 0.06, [tx, ROOF_Y + ry, -20.5], darkMetalMat, 14);
    }
    cylinder(staticG, 0.28, 0.30, 0.14, [tx, ROOF_Y + 1.92, -20.5], darkMetalMat, 10);
  }
  box(staticG, [2.1, 0.06, 0.06], [-12.6, ROOF_Y + 0.56, -19.62], concreteGreyMat);

  // Continuous Emerald-Green Glazed Ceramic Parapet/Fascia Bands wrapping ALL 4 sides at 2F Balcony & Roofline!
  const addGreenBandWrap = (yMid, hBand, splitEast2FDoors = false) => {
    const out = 0.18;
    const zMinE = HALL_Z0 - out - 0.09;
    const zMaxE = HALL_Z1 + out + 0.09;
    const eastSpans = splitEast2FDoors
      ? [[zMinE, -17.75], [-15.75, zMaxE]]
      : [[zMinE, zMaxE]];
    box(staticG, [hallW + out * 2 + 0.18, hBand, 0.20], [hallCX, yMid, HALL_Z1 + out], emeraldTileMat);
    box(staticG, [hallW + out * 2 + 0.18, hBand, 0.20], [hallCX, yMid, HALL_Z0 - out], emeraldTileMat);
    box(staticG, [0.20, hBand, hallD + out * 2 + 0.18], [HALL_X0 - out, yMid, hallCZ], emeraldTileMat);
    for (const [za, zb] of eastSpans) {
      box(staticG, [0.20, hBand, zb - za], [HALL_X1 + out, yMid, (za + zb) * 0.5], emeraldTileMat);
    }
    // Crisp white concrete drip-edge coping lip along top & bottom of each emerald-green fascia band
    for (const dy of [-hBand * 0.52, hBand * 0.52]) {
      box(staticG, [hallW + out * 2 + 0.26, 0.08, 0.26], [hallCX, yMid + dy, HALL_Z1 + out], whitePlasterMat);
      box(staticG, [hallW + out * 2 + 0.26, 0.08, 0.26], [hallCX, yMid + dy, HALL_Z0 - out], whitePlasterMat);
      box(staticG, [0.26, 0.08, hallD + out * 2 + 0.26], [HALL_X0 - out, yMid + dy, hallCZ], whitePlasterMat);
      for (const [za, zb] of eastSpans) {
        box(staticG, [0.26, 0.08, zb - za + 0.04], [HALL_X1 + out, yMid + dy, (za + zb) * 0.5], whitePlasterMat);
      }
    }
  };
  addGreenBandWrap(5.12, 0.96, true); // 2nd Floor balcony/cornice fascia (split flush at both 2F East terrace doors!)
  addGreenBandWrap(9.82, 1.04, false); // Roofline parapet fascia

  // Rooftop Iconic Steel Lattice PA Speaker Mast (`x = -2.5, z = -2.0`, matching step_117_shot_4!)
  const mastX = -2.6;
  const mastZ = -1.8;
  for (const [ox, oz] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) {
    cylinder(staticG, 0.025, 0.032, 4.9, [mastX + ox, ROOF_Y + 2.45, mastZ + oz], chromeMat, 6);
  }
  for (let my = 0.6; my <= 4.4; my += 0.95) {
    box(staticG, [0.50, 0.03, 0.50], [mastX, ROOF_Y + my, mastZ], chromeMat);
  }
  // Small pitched metal gable weather cap + 4 blue PA horn loudspeakers
  box(staticG, [0.95, 0.08, 0.82], [mastX, ROOF_Y + 4.95, mastZ], chromeMat);
  for (let h = 0; h < 4; h++) {
    const a = h * Math.PI * 0.5 + 0.35;
    const hg = new THREE.Group();
    hg.position.set(mastX + Math.cos(a) * 0.34, ROOF_Y + 3.95, mastZ + Math.sin(a) * 0.34);
    hg.rotation.y = -a + Math.PI * 0.5;
    hg.rotation.x = 0.18;
    cylinder(hg, 0.24, 0.06, 0.44, [0, 0, 0.22], hornBlueMat, 12);
    staticG.add(hg);
  }

  // 2) Exterior & Interior Pointed-Arch Window Bays + White Square Pilasters (BOTH GF & 2F!)
  const buildArchBayWall = (startPt, endPt, bays, baseY, floorH, outwardRotY, {
    skipDoorBayIdx = -1,
    skipDoorBayIdx2 = -1,
    isSolidQibla = false,
  } = {}) => {
    const dx = endPt[0] - startPt[0];
    const dz = endPt[1] - startPt[1];
    const totalLen = Math.hypot(dx, dz);
    const bayW = totalLen / bays;
    const wallY = baseY;

    for (let i = 0; i <= bays; i++) {
      const t = i / bays;
      const px = startPt[0] + dx * t;
      const pz = startPt[1] + dz * t;
      // Projecting crisp white square pilaster separating each pointed-arch bay
      box(staticG, [0.52, floorH, 0.52], [px, wallY + floorH * 0.5, pz], whitePlasterMat);
    }

    for (let i = 0; i < bays; i++) {
      const t = (i + 0.5) / bays;
      const bx = startPt[0] + dx * t;
      const bz = startPt[1] + dz * t;
      const bg = new THREE.Group();
      bg.position.set(bx, wallY, bz);
      bg.rotation.y = outwardRotY;

      const isOpenDoor = (i === skipDoorBayIdx || i === skipDoorBayIdx2);

      if (isSolidQibla && i >= 1 && i <= bays - 2) {
        // Interior West Qibla wall: solid glazed ceramic dado lower wall + Venetian plaster upper wall
        box(bg, [bayW - 0.40, 1.65, 0.32], [0, 0.825, 0], dadoTileMat);
        box(bg, [bayW - 0.40, floorH - 1.65, 0.32], [0, 1.65 + (floorH - 1.65) * 0.5, 0], interiorPlasterMat);
      } else if (isOpenDoor) {
        // Transom header above interactive doorway (`y = 2.45 .. floorH`)
        const trH = floorH - 2.45;
        box(bg, [bayW - 0.40, trH, 0.30], [0, 2.45 + trH * 0.5, 0], interiorPlasterMat);
        // Side cheeks framing the 1.90m wide double doorway cleanly
        const sideW = Math.max(0.15, (bayW - 0.44 - 1.94) * 0.5);
        box(bg, [sideW, 2.45, 0.30], [-(1.94 + sideW) * 0.5, 1.225, 0], dadoTileMat);
        box(bg, [sideW, 2.45, 0.30], [(1.94 + sideW) * 0.5, 1.225, 0], dadoTileMat);
      } else {
        // Authentic Town Jaam-E-Mosque Pointed-Arch Bay (deep sill + terracotta spandrel + white arch trim + clear reflective window + mullions!)
        const sillH = 0.68;
        box(bg, [bayW - 0.44, sillH, 0.30], [0, sillH * 0.5, 0], whitePlasterMat);
        // Projecting beveled exterior stone window sill ledge (0.38m deep!)
        box(bg, [bayW - 0.38, 0.085, 0.40], [0, sillH + 0.02, 0.03], whitePlasterMat);
        box(bg, [bayW - 0.46, sillH + 0.04, 0.04], [0, sillH * 0.5, -0.15], dadoTileMat);

        const spH = floorH - sillH;
        const archW = bayW - 0.88;
        const springY = spH * 0.48;
        const apexY = spH * 0.86;
        // Exterior Terracotta-Red Spandrel + Crisp White Pointed-Arch Bevel Outline
        const spMesh = createPointedArchSpandrelMesh(bayW - 0.44, spH, springY, archW, apexY, 0.28, redBrickMat, 1.6);
        spMesh.position.set(0, sillH, 0);
        bg.add(spMesh);
        const trimOut = createPointedArchTrimMesh(springY, archW, apexY, 0.11, 0.34, whitePlasterMat);
        trimOut.position.set(0, sillH, 0);
        bg.add(trimOut);
        // Interior sky-blue patterned tile arch border accent (matching step_103_shot_3_photo_4.png!)
        const trimIn = createPointedArchTrimMesh(springY, archW, apexY, 0.16, 0.04, blueJaliMat);
        trimIn.position.set(0, sillH, -0.155);
        bg.add(trimIn);

        // Recessed Sunlit Reflective Window Glazing + Crisp Steel Mullions & Security Bars
        box(bg, [archW + 0.06, apexY + 0.04, 0.04], [0, sillH + apexY * 0.5, 0.02], windowGlassMat, { castShadow: false });
        for (const mx of [-archW * 0.26, 0, archW * 0.26]) {
          const mH = mx === 0 ? apexY : (springY + (apexY - springY) * 0.52);
          box(bg, [0.045, mH, 0.075], [mx, sillH + mH * 0.5, 0.02], darkMetalMat);
        }
        box(bg, [archW, 0.048, 0.075], [0, sillH + springY * 0.52, 0.02], darkMetalMat);
        box(bg, [archW, 0.052, 0.075], [0, sillH + springY, 0.02], darkMetalMat);
      }
      staticG.add(bg);
    }
  };

  // Ground Floor Walls (`y = 0.45 .. 4.85`, height = 4.40m)
  buildArchBayWall([HALL_X0, HALL_Z1], [HALL_X1, HALL_Z1], 4, GF_Y, 4.40, 0);
  buildArchBayWall([HALL_X1, HALL_Z0], [HALL_X0, HALL_Z0], 4, GF_Y, 4.40, Math.PI);
  buildArchBayWall([HALL_X0, HALL_Z0], [HALL_X0, HALL_Z1], 6, GF_Y, 4.40, -Math.PI * 0.5, { isSolidQibla: true });
  // East Wall separating Prayer Hall from Veranda Wing (2 interactive double doors at bays 1 & 3 -> lz = -12.58 & -4.25!)
  buildArchBayWall([HALL_X1, HALL_Z1], [HALL_X1, HALL_Z0], 6, GF_Y, 4.40, Math.PI * 0.5, {
    skipDoorBayIdx: 1,
    skipDoorBayIdx2: 3,
  });

  // 2nd Floor Walls (`y = 5.05 .. 9.35`, height = 4.30m) — single direct entrance door at Bay 4 (`lz = -16.75`) from compact 2F Stair Vestibule (NO oversized fake 2F balcony!)
  buildArchBayWall([HALL_X0, HALL_Z1], [HALL_X1, HALL_Z1], 4, F2_Y, 4.30, 0);
  buildArchBayWall([HALL_X1, HALL_Z0], [HALL_X0, HALL_Z0], 4, F2_Y, 4.30, Math.PI);
  buildArchBayWall([HALL_X0, HALL_Z0], [HALL_X0, HALL_Z1], 6, F2_Y, 4.30, -Math.PI * 0.5, { isSolidQibla: true });
  buildArchBayWall([HALL_X1, HALL_Z1], [HALL_X1, HALL_Z0], 6, F2_Y, 4.30, Math.PI * 0.5, {
    skipDoorBayIdx: 4,
  });

  // Solid Airtight Colliders for Main Mosque Perimeter Walls split accurately by GF vs 2F doorway elevations!
  pushCol(HALL_X0 - 0.25, HALL_X1 + 0.25, HALL_Z1 - 0.22, HALL_Z1 + 0.22, 0, 10.5); // South wall
  pushCol(HALL_X0 - 0.25, HALL_X1 + 0.25, HALL_Z0 - 0.22, HALL_Z0 + 0.22, 0, 10.5); // North wall
  pushCol(HALL_X0 - 0.22, HALL_X0 + 0.22, HALL_Z0 - 0.25, HALL_Z1 + 0.25, 0, 10.5); // West Qibla wall
  // Ground Floor East Wall (`y = 0..4.88`): leaves Bay 1 (`-4.25 ± 0.95`) and Bay 3 (`-12.58 ± 0.95`) open
  pushCol(HALL_X1 - 0.20, HALL_X1 + 0.20, -3.28, HALL_Z1 + 0.18, 0, 4.88);
  pushCol(HALL_X1 - 0.20, HALL_X1 + 0.20, -11.61, -5.22, 0, 4.88);
  pushCol(HALL_X1 - 0.20, HALL_X1 + 0.20, HALL_Z0 - 0.18, -13.55, 0, 4.88);
  // 2nd Floor East Wall (`y = 4.92..10.5`): solid windows everywhere except Bay 4 (`-16.75 ± 0.95`) 2F Stair Entrance Door!
  pushCol(HALL_X1 - 0.20, HALL_X1 + 0.20, -15.78, HALL_Z1 + 0.18, 4.92, 10.5);
  pushCol(HALL_X1 - 0.20, HALL_X1 + 0.20, HALL_Z0 - 0.18, -17.72, 4.92, 10.5);

  // 3) Interior Prayer Hall Signature Columns + Flared Conical Capitals + Square Drop Panels + 30 Spinning Fans!
  const addPrayerHallInterior = (fy, floorH, isGround) => {
    const colXs = [-11.3, -2.7];
    const colZs = [-18.8, -13.3, -7.7, -2.2];
    const ceilY = fy + floorH;

    for (const cx of colXs) {
      for (const cz of colZs) {
        // Warm veined Botticino travertine marble shaft + grounded octagonal emerald-and-brass plinth base (visible in BOTH Low & 4K!)
        cylinder(staticG, 0.26, 0.28, floorH - 0.56, [cx, fy + (floorH - 0.56) * 0.5, cz], pillarMarbleMat, 18);
        cylinder(staticG, 0.38, 0.40, 0.14, [cx, fy + 0.07, cz], emeraldTileMat, 8);
        cylinder(staticG, 0.34, 0.36, 0.06, [cx, fy + 0.17, cz], goldAccentMat, 8);
        cylinder(staticG, 0.31, 0.32, 0.16, [cx, fy + 0.27, cz], dadoTileMat, 18);
        // Antique-brass astragal necking ring + veined marble flared conical capital
        cylinder(staticG, 0.285, 0.285, 0.06, [cx, ceilY - 0.59, cz], goldAccentMat, 18);
        cylinder(staticG, 0.58, 0.26, 0.44, [cx, ceilY - 0.36, cz], pillarMarbleMat, 18);
        // Sculpted square veined-marble drop-panel (marble faces downward so underside NEVER turns dark on Low Smooth!) rimmed by gold molding
        box(staticG, [2.08, 0.145, 2.08], [cx, ceilY - 0.10, cz], pillarMarbleMat);
        box(staticG, [2.16, 0.042, 2.16], [cx, ceilY - 0.082, cz], goldAccentMat);
        diskColliders.push({ cx, cz, r: 0.32, yMin: fy - 0.2, yMax: ceilY });
      }
    }

    // Subtle glazed emerald ceramic perimeter skirting baseboard + stepped upper plaster crown cornice molding
    box(staticG, [0.04, 0.11, hallD - 0.55], [HALL_X0 + 0.18, fy + 0.06, hallCZ], emeraldTileMat, { castShadow: false });
    box(staticG, [hallW - 0.55, 0.11, 0.04], [hallCX, fy + 0.06, HALL_Z0 + 0.18], emeraldTileMat, { castShadow: false });
    box(staticG, [hallW - 0.55, 0.11, 0.04], [hallCX, fy + 0.06, HALL_Z1 - 0.18], emeraldTileMat, { castShadow: false });
    for (const [cw, cd, cxM, czM] of [
      [0.14, hallD - 0.28, HALL_X0 + 0.21, hallCZ],
      [0.14, hallD - 0.28, HALL_X1 - 0.21, hallCZ],
      [hallW - 0.28, 0.14, hallCX, HALL_Z0 + 0.21],
      [hallW - 0.28, 0.14, hallCX, HALL_Z1 - 0.21],
    ]) {
      box(staticG, [cw, 0.11, cd], [cxM, ceilY - 0.075, czM], whitePlasterMat, { castShadow: false });
    }

    // Carved Burmese-Teak & Brass Dado Wainscoting Rail along West Qibla Wall (`y = fy + 1.66m`)
    box(staticG, [0.08, 0.08, hallD - 0.8], [HALL_X0 + 0.22, fy + 1.66, hallCZ], carvedTeakMat);
    box(staticG, [0.09, 0.028, hallD - 0.8], [HALL_X0 + 0.23, fy + 1.71, hallCZ], goldAccentMat);

    // Front 5 Woven Emerald-Gold Saf Prayer Carpet Rows + Imam Prayer Mat (in staticG -> 1 draw call, ALWAYS rich on Low Smooth too, while rear bays showcase the speckled Terrazzo Mosaic floor!)
    for (let row = 0; row < 5; row++) {
      const rx = HALL_X0 + 1.45 + row * 1.32;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(21.8, 1.24), safCarpetMat);
      strip.rotation.x = -Math.PI * 0.5;
      strip.rotation.z = Math.PI * 0.5;
      strip.position.set(rx, fy + 0.014, hallCZ);
      staticG.add(strip);
    }
    const imamMat = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.50), imamRugMat);
    imamMat.rotation.x = -Math.PI * 0.5;
    imamMat.rotation.z = Math.PI * 0.5;
    imamMat.position.set(HALL_X0 + 0.96, fy + 0.016, -10.5);
    staticG.add(imamMat);

    // 15 Realistic Bangladeshi Heritage Ceiling Fans (OFF by default — controlled via wall switchboard!) + Toggleable Recessed Warm LED Downlights
    const fanXs = [-13.4, -7.0, -0.6];
    const fanZs = [-20.2, -15.4, -10.5, -5.6, -0.8];
    for (const fx of fanXs) {
      for (const fz of fanZs) {
        fanKit.createFanAssembly(staticG, dynamicG, spinFans, fx, ceilY, fz, 0.52);
        cylinder(staticG, 0.12, 0.12, 0.03, [fx, ceilY - 0.02, fz + 1.15], interiorLedMat, 10);
      }
    }

    // West Qibla Wall: Authentic Wide 3-Cusped (Trefoil) Emerald-Marble & Recessed Carved-Teak Mihrab Alcove
    const mihZ = -10.5;
    buildTrefoilMihrabAlcove(staticG, HALL_X0 + 0.78, fy, mihZ, {
      emeraldTileMat,
      goldAccentMat,
      carvedTeakMat,
      whitePlasterMat,
      mosaicFriezeMat,
      warmLedMat,
      interiorLedMat,
    });

    if (isGround) {
      // Carved 3-Step Dark-Teak Khutbah Mimbar (`lz = -13.65`, cleanly beside north edge of 4.65m trefoil Mihrab!)
      const mimZ = -13.65;
      for (let st = 0; st < 3; st++) {
        box(staticG, [1.05 - st * 0.26, 0.28, 0.96], [HALL_X0 + 0.85 - st * 0.13, fy + 0.14 + st * 0.28, mimZ], carvedTeakMat);
      }
      box(staticG, [0.12, 1.85, 0.98], [HALL_X0 + 0.38, fy + 1.25, mimZ], carvedTeakMat);
      box(staticG, [0.82, 0.08, 0.98], [HALL_X0 + 0.72, fy + 2.20, mimZ], carvedTeakMat);
      pushCol(HALL_X0 + 0.22, HALL_X0 + 1.42, mimZ - 0.54, mimZ + 0.54, fy, fy + 2.4);

      // Imam Standing Gooseneck Microphone inside Mihrab recess
      cylinder(staticG, 0.14, 0.16, 0.04, [HALL_X0 + 1.05, fy + 0.02, mihZ + 0.35], darkMetalMat, 10);
      cylinder(staticG, 0.014, 0.016, 1.32, [HALL_X0 + 1.05, fy + 0.68, mihZ + 0.35], chromeMat, 6);
    }
    // Glowing Bengali Digital Prayer-Time LED Board on BOTH GF & 2F Qibla Walls (`lz = -7.05` south of trefoil Mihrab!)
    const boardM = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.08), prayerBoardMat);
    boardM.position.set(HALL_X0 + 0.34, fy + 2.55, -7.05);
    boardM.rotation.y = Math.PI * 0.5;
    staticG.add(boardM);
    box(staticG, [0.06, 1.16, 1.54], [HALL_X0 + 0.30, fy + 2.55, -7.05], teakWoodMat);

    // 4 Corner Wall-Mounted PA Echo Sound Boxes high up on walls
    for (const [sx, sz, ry] of [
      [HALL_X0 + 0.38, HALL_Z0 + 1.6, Math.PI * 0.25],
      [HALL_X0 + 0.38, HALL_Z1 - 1.6, Math.PI * 0.75],
      [HALL_X1 - 0.38, HALL_Z0 + 1.6, -Math.PI * 0.25],
      [HALL_X1 - 0.38, HALL_Z1 - 1.6, -Math.PI * 0.75],
    ]) {
      const spk = new THREE.Group();
      spk.position.set(sx, fy + 3.35, sz);
      spk.rotation.y = ry;
      box(spk, [0.30, 0.44, 0.24], [0, 0, 0], darkMetalMat);
      staticG.add(spk);
    }
  };

  addPrayerHallInterior(GF_Y, 4.40, true);
  addPrayerHallInterior(F2_Y, 4.30, false);

  // Interactive Wall Switchboards (`ফ্যান সুইচ` on tiled cheek + `লাইট সুইচ` proudly mounted on adjacent white pilaster front face!)
  const switchSpecs = [
    { x: HALL_X1 - 0.19, y: GF_Y + 1.48, z: -2.96, rotY: -Math.PI * 0.5, kind: 'fan', floorY: GF_Y },
    { x: HALL_X1 - 0.285, y: GF_Y + 1.48, z: -2.17, rotY: -Math.PI * 0.5, kind: 'light', floorY: GF_Y },
    { x: HALL_X1 - 0.19, y: F2_Y + 1.48, z: -15.42, rotY: -Math.PI * 0.5, kind: 'fan', floorY: F2_Y },
    { x: HALL_X1 - 0.285, y: F2_Y + 1.48, z: -14.67, rotY: -Math.PI * 0.5, kind: 'light', floorY: F2_Y },
  ];
  const switchboardCtrl = buildMosqueSwitchboards(staticG, dynamicG, switchSpecs, { fanWhiteMat });

  // Interactive Bangladeshi Mosque 19L Drinking Water Filter Stations w/ one-time disposable cups & stainless steel glass!
  const waterFilterSpots = [
    { x: HALL_X1 - 0.46, y: GF_Y, z: -1.42, rotY: -Math.PI * 0.5 },
    { x: HALL_X1 - 0.46, y: F2_Y, z: -13.55, rotY: -Math.PI * 0.5 },
  ];
  const sharedFilterMats = {};
  for (const wf of waterFilterSpots) {
    buildDrinkingWaterFilterStation(staticG, wf.x, wf.y, wf.z, wf.rotY, { fanWhiteMat, darkMetalMat, chromeMat, concreteGreyMat }, pushCol, sharedFilterMats);
  }
  let fansOn = false;        // Fans start OFF by default; player toggles via interactive wall switchboard!
  let fanSpeedFactor = 0.0;  // Smooth rotational spool-up / coast-down inertia
  let interiorLightsOn = true;
  switchboardCtrl.syncIndicators(fansOn, interiorLightsOn);

  // Preserved 1842 Original 3-Story Single-Dome Historic Heritage Wing on West/SW Side (`05:44–06:38`, kf_01 & kf_02!)
  build1842HistoricDomeWing(staticG, {
    whitePlasterMat,
    peachStuccoMat,
    hornBlueMat,
    darkDrainMat,
    darkMetalMat,
    carvedTeakMat,
    concreteGreyMat,
    goldAccentMat,
  }, pushCol);

  /* ==========================================================================
   * E. COLONNADED 1-STORY EMERALD VERANDA + OPEN-AIR 2F EAST TERRACE (`11:44–13:14` & `16:22`)
   * ======================================================================== */
  const verW = VER_X1 - VER_X0; // 5.8m
  const verD = VER_Z1 - VER_Z0; // 19.4m (`-17.6 .. +1.8`)
  const verCX = (VER_X0 + VER_X1) * 0.5; // 4.5
  const verCZ = (VER_Z0 + VER_Z1) * 0.5; // -7.9

  // Veranda Ground Floor (`y = 0.45m`) + South Entry Stoop (`y = 0.09 -> 0.45m`) + East Covered Walkway Stoop
  box(staticG, [verW + 0.14, 0.44, verD + 0.14], [verCX, 0.22, verCZ], emeraldPaintMat);
  box(staticG, [verW - 0.06, 0.06, verD - 0.06], [verCX, GF_Y - 0.02, verCZ], safFloorMat, { castShadow: false });
  // Clean two-tone South entry stoop steps (`lx = 3.2..5.8, lz = 1.8..2.65` — cream marble riser + Terrazzo tread + brass nosing!)
  box(staticG, [2.8, 0.14, 0.46], [4.5, 0.14, 2.42], pillarMarbleMat);
  box(staticG, [2.82, 0.036, 0.48], [4.5, 0.228, 2.42], safFloorMat);
  box(staticG, [2.80, 0.020, 0.036], [4.5, 0.246, 2.64], goldAccentMat);
  box(staticG, [2.8, 0.28, 0.42], [4.5, 0.21, 2.02], pillarMarbleMat);
  box(staticG, [2.82, 0.036, 0.44], [4.5, 0.368, 2.02], safFloorMat);
  box(staticG, [2.80, 0.020, 0.036], [4.5, 0.386, 2.22], goldAccentMat);
  // Clean two-tone East walkway stoop steps at East Grille Gate (`lx = 7.4..8.2, lz = -5.2..-3.3`)
  box(staticG, [0.46, 0.14, 2.3], [7.98, 0.14, -4.25], pillarMarbleMat);
  box(staticG, [0.48, 0.036, 2.32], [7.98, 0.228, -4.25], safFloorMat);
  box(staticG, [0.036, 0.020, 2.30], [8.20, 0.246, -4.25], goldAccentMat);
  box(staticG, [0.42, 0.28, 2.3], [7.62, 0.21, -4.25], pillarMarbleMat);
  box(staticG, [0.44, 0.036, 2.32], [7.62, 0.368, -4.25], safFloorMat);
  box(staticG, [0.036, 0.020, 2.30], [7.82, 0.386, -4.25], goldAccentMat);

  // Flat 1-Story Emerald Veranda Roof Slab w/ crisp waterproofing expansion dividers (sleek low cornice — NO oversized 2F balcony!)
  box(staticG, [verW + 0.20, 0.18, verD + 0.20], [verCX, F2_Y - 0.10, verCZ], concreteGreyMat, { castShadow: false });
  for (const vz of [-11.5, -8.0, -4.5, -1.0]) {
    box(staticG, [verW - 0.4, 0.03, 0.12], [verCX, F2_Y + 0.005, vz], whitePlasterMat, { castShadow: false });
  }
  box(staticG, [verW - 0.10, 0.06, verD - 0.10], [verCX, F2_Y - 0.22, verCZ], ceilingPlasterMat, { castShadow: false });
  box(staticG, [verW + 0.24, 0.50, 0.20], [verCX, F2_Y + 0.25, VER_Z1 + 0.04], emeraldTileMat);
  box(staticG, [verW + 0.30, 0.07, 0.26], [verCX, F2_Y + 0.51, VER_Z1 + 0.04], whitePlasterMat);
  box(staticG, [0.20, 0.50, verD + 0.24], [VER_X1 + 0.04, F2_Y + 0.25, verCZ], emeraldTileMat);
  box(staticG, [0.26, 0.07, verD + 0.30], [VER_X1 + 0.04, F2_Y + 0.51, verCZ], whitePlasterMat);
  box(staticG, [2.25, 0.50, 0.20], [6.30, F2_Y + 0.25, VER_Z0 - 0.04], emeraldTileMat);
  box(staticG, [2.30, 0.07, 0.26], [6.30, F2_Y + 0.51, VER_Z0 - 0.04], whitePlasterMat);
  pushCol(VER_X0, VER_X1 + 0.2, VER_Z1 - 0.12, VER_Z1 + 0.22, 4.95, 6.2);
  pushCol(VER_X1 - 0.12, VER_X1 + 0.22, VER_Z0 - 0.18, VER_Z1 + 0.18, 4.95, 6.2);

  // Authentic Colonnade of 4 Round Veined-Marble Columns + 3 Detailed Ceiling Fans down center of Veranda Corridor
  for (const vz of [-1.4, -5.8, -10.2, -14.6]) {
    cylinder(staticG, 0.20, 0.22, 4.35, [4.50, GF_Y + 2.18, vz], pillarMarbleMat, 14);
    cylinder(staticG, 0.28, 0.30, 0.18, [4.50, GF_Y + 0.09, vz], emeraldTileMat, 12);
    cylinder(staticG, 0.25, 0.26, 0.05, [4.50, GF_Y + 0.20, vz], goldAccentMat, 12);
    diskColliders.push({ cx: 4.50, cz: vz, r: 0.24, yMin: 0, yMax: 4.85 });
  }
  for (const fz of [-3.6, -8.0, -12.4]) {
    fanKit.createFanAssembly(staticG, dynamicG, spinFans, 4.50, F2_Y - 0.24, fz, 0.50);
  }

  // Veranda Exterior Emerald-Green Walls w/ Authentic Wide Security-Grilled Windows (`step_14_shot_1` & `kf_05`!)
  // South wall (`lz = 1.8`, leaving central 1.96m interactive double door at `lx = 4.5` + flanking grilled veranda windows!)
  box(staticG, [1.92, 0.92, 0.24], [2.56, GF_Y + 0.46, VER_Z1], emeraldPaintMat);
  box(staticG, [1.92, 1.48, 0.24], [2.56, GF_Y + 3.66, VER_Z1], emeraldPaintMat);
  box(staticG, [0.34, 4.40, 0.28], [1.77, GF_Y + 2.20, VER_Z1], emeraldPaintMat);
  box(staticG, [0.34, 4.40, 0.28], [3.35, GF_Y + 2.20, VER_Z1], emeraldPaintMat);
  box(staticG, [1.92, 0.92, 0.24], [6.44, GF_Y + 0.46, VER_Z1], emeraldPaintMat);
  box(staticG, [1.92, 1.48, 0.24], [6.44, GF_Y + 3.66, VER_Z1], emeraldPaintMat);
  box(staticG, [0.34, 4.40, 0.28], [5.65, GF_Y + 2.20, VER_Z1], emeraldPaintMat);
  box(staticG, [0.34, 4.40, 0.28], [7.23, GF_Y + 2.20, VER_Z1], emeraldPaintMat);
  for (const wxS of [2.56, 6.44]) {
    box(staticG, [1.34, 0.075, 0.36], [wxS, GF_Y + 0.92, VER_Z1 + 0.03], whitePlasterMat);
    box(staticG, [1.38, 0.07, 0.38], [wxS, GF_Y + 2.94, VER_Z1 + 0.04], whitePlasterMat);
    box(staticG, [1.24, 2.00, 0.05], [wxS, GF_Y + 1.92, VER_Z1], windowGlassMat, { castShadow: false });
    for (let gx = wxS - 0.52; gx <= wxS + 0.54; gx += 0.22) {
      cylinder(staticG, 0.012, 0.012, 1.98, [gx, GF_Y + 1.92, VER_Z1 + 0.06], fanWhiteMat, 5);
    }
    for (const gy of [GF_Y + 1.42, GF_Y + 1.92, GF_Y + 2.42]) {
      box(staticG, [1.22, 0.025, 0.025], [wxS, gy, VER_Z1 + 0.06], fanWhiteMat);
    }
  }
  // Crisp white vertical corner molding beads on Veranda exterior SE & NE corners (seated flush onto plaza y = 0.09)
  box(staticG, [0.20, 4.76, 0.20], [VER_X1 + 0.06, 2.47, VER_Z1 + 0.06], whitePlasterMat);
  box(staticG, [0.20, 4.76, 0.20], [VER_X1 + 0.06, 2.47, VER_Z0 - 0.06], whitePlasterMat);
  box(staticG, [2.04, 2.02, 0.24], [4.50, GF_Y + 2.38 + 1.01, VER_Z1], emeraldPaintMat);
  pushCol(VER_X0, 3.52, VER_Z1 - 0.18, VER_Z1 + 0.18, 0, 4.85);
  pushCol(5.48, VER_X1 + 0.18, VER_Z1 - 0.18, VER_Z1 + 0.18, 0, 4.85);

  // Bengali Mosque Welcome Plaque above Main South Veranda Entrance + crisp gilded outer molding frame!
  box(staticG, [2.22, 0.74, 0.045], [4.50, GF_Y + 3.22, VER_Z1 + 0.158], goldAccentMat);
  const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.12, 0.65), mosquePlaqueMat);
  pMesh.position.set(4.50, GF_Y + 3.22, VER_Z1 + 0.185);
  staticG.add(pMesh);
  // Flanking pair of antique-brass entrance porch globe sconces beside welcome plaque
  const sconceGlobeGeo = new THREE.SphereGeometry(0.085, 10, 8);
  for (const sxOff of [-1.18, 1.18]) {
    const sx = 4.50 + sxOff;
    cylinder(staticG, 0.065, 0.065, 0.03, [sx, GF_Y + 3.22, VER_Z1 + 0.15], goldAccentMat, 8);
    box(staticG, [0.03, 0.03, 0.14], [sx, GF_Y + 3.22, VER_Z1 + 0.22], goldAccentMat);
    const gl = new THREE.Mesh(sconceGlobeGeo, warmLedMat);
    gl.position.set(sx, GF_Y + 3.30, VER_Z1 + 0.28);
    staticG.add(gl);
  }
  // Crisp emerald-and-gold woven welcome floor mats (`পাপোশ`) outside mosque entry thresholds
  const addWelcomeMat = (mx, my, mz, mw, md) => {
    box(staticG, [mw + 0.09, 0.014, md + 0.09], [mx, my + 0.007, mz], goldAccentMat, { castShadow: false });
    box(staticG, [mw, 0.018, md], [mx, my + 0.009, mz], emeraldTileMat, { castShadow: false });
    box(staticG, [mw - 0.18, 0.020, md - 0.18], [mx, my + 0.010, mz], safCarpetMat, { castShadow: false });
  };
  addWelcomeMat(4.50, 0.09, 2.98, 1.72, 0.66);          // South Veranda ground stoop entry
  addWelcomeMat(4.50, GF_Y + 0.01, 1.32, 1.56, 0.58);   // Just inside South Veranda double door
  addWelcomeMat(2.26, GF_Y + 0.01, -4.25, 0.62, 1.58);  // Outside GF Prayer Hall South door
  addWelcomeMat(2.26, GF_Y + 0.01, -12.58, 0.62, 1.58); // Outside GF Prayer Hall North door
  addWelcomeMat(2.26, F2_Y + 0.004, -16.75, 0.62, 1.58);// Outside 2F Prayer Hall direct Vestibule door

  // East Veranda Wall (`lx = 7.4`) with Security-Grilled Bays + Open Walkway Gate at `lz = -4.25` (`kf_05`!)
  box(staticG, [0.24, 1.35, verD], [VER_X1, GF_Y + 3.72, verCZ], emeraldPaintMat);
  box(staticG, [0.24, 0.92, 5.1], [VER_X1, GF_Y + 0.46, -0.75], emeraldPaintMat);
  box(staticG, [0.24, 0.92, 12.3], [VER_X1, GF_Y + 0.46, -11.45], emeraldPaintMat);
  pushCol(VER_X1 - 0.18, VER_X1 + 0.18, -3.28, VER_Z1 + 0.18, 0, 4.85);
  pushCol(VER_X1 - 0.18, VER_X1 + 0.18, VER_Z0 - 0.18, -5.22, 0, 4.85);
  for (let wi = 0; wi <= 4; wi++) {
    const wz = VER_Z0 + (wi / 4) * verD;
    box(staticG, [0.30, 4.40, 0.42], [VER_X1, GF_Y + 2.20, wz], emeraldPaintMat);
    if (wi < 4) {
      const wMid = wz + verD / 8;
      if (Math.abs(wMid - (-4.25)) < 1.8) continue; // Open East Veranda Gate Bay connecting to Wudu & 2F Outdoor Stairs!
      const winSpan = verD / 4 - 0.46;
      box(staticG, [0.36, 0.075, winSpan + 0.12], [VER_X1 + 0.03, GF_Y + 0.92, wMid], whitePlasterMat);
      box(staticG, [0.38, 0.07, winSpan + 0.16], [VER_X1 + 0.04, GF_Y + 3.07, wMid], whitePlasterMat);
      box(staticG, [0.05, 2.15, winSpan], [VER_X1, GF_Y + 1.98, wMid], windowGlassMat, { castShadow: false });
      for (let gz = wMid - winSpan * 0.45; gz <= wMid + winSpan * 0.46; gz += 0.24) {
        cylinder(staticG, 0.012, 0.012, 2.14, [VER_X1 + 0.06, GF_Y + 1.98, gz], fanWhiteMat, 5);
      }
      for (const gy of [GF_Y + 1.42, GF_Y + 1.98, GF_Y + 2.54]) {
        box(staticG, [0.025, 0.025, winSpan], [VER_X1 + 0.06, gy, wMid], fanWhiteMat);
      }
    }
  }
  // North Veranda Wall (`lz = -17.6`)
  box(staticG, [verW + 0.14, 4.40, 0.24], [verCX, GF_Y + 2.20, VER_Z0], emeraldPaintMat);
  pushCol(VER_X0, VER_X1 + 0.18, VER_Z0 - 0.18, VER_Z0 + 0.18, 0, 4.85);

  // Veranda Shoe Racks (`জুতার তাক`, kept clear of East walkway gate `-4.25`)
  for (const rz of [-1.2, -8.6]) {
    box(staticG, [0.42, 0.92, 2.10], [VER_X1 - 0.36, GF_Y + 0.46, rz], teakWoodMat);
    pushCol(VER_X1 - 0.62, VER_X1 - 0.10, rz - 1.08, rz + 1.08, 0, 1.5);
  }

  // 5 Realistic Interactive Double Doors (Veranda South, GF Hall South/North, 2F Hall North & 2F Stair Terrace Gate!)
  doorSystem.addHingedDoor({
    parent: dynamicG,
    x: 4.50,
    y: GF_Y,
    z: VER_Z1,
    width: 1.88,
    height: 2.34,
    axis: 'x',
    swingDir: -1,
    label: 'টাউন জামে মসজিদ · প্রধান প্রবেশদ্বার',
    style: 'walnut',
    isDouble: true,
    hasGlassWindow: true,
    hasRfid: false,
    startOpen: true,
  });
  doorSystem.addHingedDoor({
    parent: dynamicG,
    x: HALL_X1,
    y: GF_Y,
    z: -4.25,
    width: 1.88,
    height: 2.36,
    axis: 'z',
    swingDir: -1,
    label: 'মূল নামাজ ঘর · দক্ষিণ দরজা',
    style: 'walnut',
    isDouble: true,
    hasGlassWindow: true,
    hasRfid: false,
    startOpen: true,
  });
  doorSystem.addHingedDoor({
    parent: dynamicG,
    x: HALL_X1,
    y: GF_Y,
    z: -12.58,
    width: 1.88,
    height: 2.36,
    axis: 'z',
    swingDir: -1,
    label: 'মূল নামাজ ঘর · উত্তর দরজা',
    style: 'walnut',
    isDouble: true,
    hasGlassWindow: true,
    hasRfid: false,
    startOpen: false,
  });
  doorSystem.addHingedDoor({
    parent: dynamicG,
    x: HALL_X1,
    y: F2_Y,
    z: -16.75,
    width: 1.88,
    height: 2.36,
    axis: 'z',
    swingDir: -1,
    label: '২য় তলা নামাজ ঘর (Upper Prayer Hall)',
    style: 'walnut',
    isDouble: true,
    hasGlassWindow: true,
    hasRfid: false,
    startOpen: true,
  });

  // REAL OUTDOOR 2F STAIRCASE (smooth sloped stringers + compact covered 2F Entrance Vestibule), TIN-SHED WALKWAY, IMAM QUARTERS & WASHROOMS!
  buildRealOutdoor2FStairAndRearWing(
    staticG,
    {
      whitePlasterMat,
      concreteGreyMat,
      redBrickMat,
      emeraldPaintMat,
      emeraldTileMat,
      dadoTileMat,
      safFloorMat,
      pillarMarbleMat,
      carvedTeakMat,
      teakWoodMat,
      darkMetalMat,
      darkDrainMat,
      chromeMat,
      goldAccentMat,
      warmLedMat,
    },
    { GF_Y, F2_Y, HALL_X1, VER_X1, pushCol },
  );

  /* ==========================================================================
   * F. AUTHENTIC CIRCULAR (`গোলাকার`) RADIAL-SPOKE WUDU KHANA (`16.0, -1.2, r=4.35`, tucked clear of promenade & East Gate!)
   * ======================================================================== */
  const wx = 16.0;
  const wz = -1.2;
  const wR = 4.35;
  buildCircularRadialWuduKhana(
    staticG,
    dynamicG,
    spinFans,
    fanKit,
    {
      plazaConcMat,
      safFloorMat,
      goldAccentMat,
      chromeMat,
      pillarMarbleMat,
      emeraldTileMat,
      emeraldPaintMat,
      ceilingPlasterMat,
      fanWhiteMat,
      warmLedMat,
      dadoTileMat,
      interiorPlasterMat,
      stormDrainMat,
      darkDrainMat,
      wuduWaterMat,
    },
    { wx, wz, wR, WUDU_Y, diskColliders, segmentColliders },
  );

  /* ==========================================================================
   * G. REAL KHULNA BOTANICAL TREES (COCONUT PALMS, RAIN-TREES & KRISHNACHURA!)
   * ======================================================================== */
  // World-origin foliage holder so createTripoFoliageBatcher sector culling uses world coordinates cleanly!
  const foliageHolder = new THREE.Group();
  foliageHolder.name = 'KhulnaTownMosque_Foliage';
  parent.add(foliageHolder);

  const tripoFoliage = createTripoFoliageBatcher(foliageHolder, sharedMats?.shaderUniforms || null);
  const addTripoLocal = (url, lx, ly, lz, h, rotY = 0) => {
    const w = townMosqueLocalToWorld(lx, ly, lz);
    tripoFoliage.add(url, w.x, w.y, w.z, h, rotY);
  };
  // 4K HERITAGE DETAIL LAYER (`ultraDetailG` — merged static batches, toggled by Low / Med / High / Ultra 4K!)
  populateTownMosque4KDetails(
    ultraDetailG,
    {
      whitePlasterMat,
      peachStuccoMat,
      concreteGreyMat,
      emeraldPaintMat,
      redBrickMat,
      dadoTileMat,
      plazaConcMat,
      terracottaSidewalkMat,
      darkDrainMat,
      darkMetalMat,
      chromeMat,
      carvedTeakMat,
      safCarpetMat,
      imamRugMat,
      bookGreenMat,
      bookBurgundyMat,
      bookNavyMat,
      shrubLushMat,
      shrubSunlitMat,
      royalInlayMat,
      mosaicFriezeMat,
      stainedGlassMat,
      goldAccentMat,
      wuduWaterMat,
      warmLedMat: interiorLedMat,
      fanWhiteMat,
    },
    {
      GF_Y, F2_Y, ROOF_Y, WUDU_Y,
      HALL_X0, HALL_X1, HALL_Z0, HALL_Z1,
      VER_X0, VER_X1, VER_Z0, VER_Z1,
      minX, minZ, wx, wz, wR,
      pushCol,
    },
  );

  // "MORE BEAUTIFUL THAN REALITY" ROYAL HERITAGE MASTERPIECE LAYER (Merlons, Guldastas, Coffered Ceiling,
  // 10-Row Saf Carpets, 3-Tier Crystal Chandelier, Stained Glass, Inlaid Promenade, Lotus Chhatri Ghat & Pigeons!)
  const royalMasterpiece = populateTownMosqueRoyalMasterpiece(
    ultraDetailG,
    dynamicG,
    {
      whitePlasterMat,
      peachStuccoMat,
      concreteGreyMat,
      emeraldPaintMat,
      emeraldTileMat,
      redBrickMat,
      dadoTileMat,
      plazaConcMat,
      terracottaSidewalkMat,
      darkDrainMat,
      darkMetalMat,
      chromeMat,
      carvedTeakMat,
      safCarpetMat,
      imamRugMat,
      shrubLushMat,
      shrubSunlitMat,
      royalInlayMat,
      mosaicFriezeMat,
      stainedGlassMat,
      goldAccentMat,
      wuduWaterMat,
      warmLedMat,
      interiorLedMat,
      fanWhiteMat,
    },
    {
      GF_Y, F2_Y, ROOF_Y, WUDU_Y,
      HALL_X0, HALL_X1, HALL_Z0, HALL_Z1,
      VER_X0, VER_X1, VER_Z0, VER_Z1,
      minX, minZ, wx, wz, wR,
    },
  );

  // Quality-Tiered Real-Time Warm Architectural PointLights (0 on Low Smooth -> 1 Med -> 3 High -> 5 Ultra 4K!)
  const ultraLightDefs = [
    { pos: [hallCX, GF_Y + 3.45, hallCZ], color: 0xffe2ad, dayI: 10.5, nightI: 18.0, dist: 24, minTier: 1 }, // GF Main Prayer Hall
    { pos: [HALL_X0 + 1.8, GF_Y + 2.45, -10.5], color: 0xffcf7a, dayI: 8.5, nightI: 14.5, dist: 14, minTier: 2 }, // Carved Mihrab Focal Glow
    { pos: [hallCX, F2_Y + 3.35, hallCZ], color: 0xffe2ad, dayI: 9.5, nightI: 16.5, dist: 24, minTier: 2 }, // 2F Upper Prayer Hall
    { pos: [4.5, GF_Y + 3.25, -5.5], color: 0xffdf9e, dayI: 6.5, nightI: 13.0, dist: 16, minTier: 3 }, // Veranda Foyer
    { pos: [wx, WUDU_Y + 2.35, wz], color: 0xffe6b6, dayI: 5.5, nightI: 14.0, dist: 16, minTier: 3 }, // Octagonal Wudu Pavilion
  ];
  // Use shared scene-root PointLight pool instead of local toggled PointLights (ZERO NUM_POINT_LIGHTS shader recompiles!)
  const ultraLightWorldDefs = ultraLightDefs.map((ld, idx) => {
    const wp = townMosqueLocalToWorld(ld.pos[0], ld.pos[1], ld.pos[2]);
    return { x: wp.x, y: wp.y, z: wp.z, color: ld.color, dist: ld.dist, dayI: ld.dayI, nightI: ld.nightI, minTier: ld.minTier, isInterior: idx < 4 };
  });
  let _mosqueLightsClaimed = false;
  let _lastMosquePos = null;

  // Lightweight Feathered-Alpha AAA Bangladeshi Trees (4,072 tris each — 5x lighter than old blocky 20K-tri GLB!)
  // Mango (`আম`), Feathery Rain-Tree/Neem (`রেইনট্রি`), Bakul (`বকুল`), Courtyard Kamranga Fruit Tree (`কামরাঙ্গা`) & Krishnachura (`কৃষ্ণচূড়া`)!
  // Helper: circular red-brick & dark-soil tree planter ring so NO trunk abruptly clips flat concrete or lawn!
  const addTreeBrickRing = (tx, ty, tz, r = 0.72) => {
    cylinder(staticG, r, r + 0.05, 0.22, [tx, ty + 0.09, tz], redBrickMat, 14);
    cylinder(staticG, r - 0.10, r - 0.08, 0.24, [tx, ty + 0.09, tz], darkDrainMat, 14);
  };
  addTripoLocal(TM_KAMRANGA_URL, -6.6, 0.06, 12.6, 6.8, 0.8); // Requested courtyard fruit tree (`কামরাঙ্গা/ফলের গাছ`) at front NW lawn corner!
  addTreeBrickRing(-6.6, 0.06, 12.6, 0.74);
  diskColliders.push({ cx: -6.6, cz: 12.6, r: 0.42, yMin: 0, yMax: 3.5 });

  addTripoLocal(TM_MANGO_URL, 13.8, 0.06, -8.5, 9.2, 1.1);    // Iconic shady Mango tree between Veranda Walkway, shifted Wudu Khana & Imam Quarters!
  addTreeBrickRing(13.8, 0.09, -8.5, 0.82);
  addTripoLocal(TM_BAKUL_URL, 17.6, 0.06, 16.0, 9.2, 0.6);
  addTreeBrickRing(17.6, 0.06, 16.0, 0.82);
  addTripoLocal(TM_RAINTREE_URL, -20.8, 0.08, 12.2, 8.8, 2.2);
  addTreeBrickRing(-20.8, 0.09, 12.2, 0.84);
  addTripoLocal(TM_RAINTREE_URL, 30.8, 0.04, 17.5, 10.2, 3.1);
  addTripoLocal(TM_BAKUL_URL, -29.4, 0.02, 18.8, 9.6, 1.2);
  addTripoLocal(TM_MANGO_URL, -29.2, 0.02, -4.5, 9.4, 0.4);
  addTripoLocal(TM_RAINTREE_URL, -29.6, 0.02, -20.5, 9.8, 2.0);
  addTripoLocal(TM_BAKUL_URL, -11.5, 0.02, -31.2, 9.8, 2.7);
  addTripoLocal(TM_MANGO_URL, 4.5, 0.02, -31.0, 9.6, 1.9);
  addTripoLocal(TM_RAINTREE_URL, 16.8, 0.02, -29.8, 9.6, 0.8);
  addTripoLocal(TM_BAKUL_URL, 30.4, 0.02, -17.5, 9.6, 2.1);
  addTripoLocal(TM_RAINTREE_URL, -35.2, 0.02, 25.2, 10.0, 1.5);
  addTripoLocal(TM_MANGO_URL, -34.2, 0.02, -25.8, 9.8, 0.3);
  // User-favorite vivid orange-red flowering Krishnachura trees along eastern red-brick boundary wall
  addTripoLocal(TRIPO_KRISHNA_URL, 18.4, 0.06, 23.2, 8.8, 0.9);
  addTreeBrickRing(18.4, 0.06, 23.2, 0.84);
  addTripoLocal(TRIPO_KRISHNA_URL, 29.6, 0.04, -4.5, 8.6, 2.5);
  // Flowering Bougainvillea shrubs tucked neatly into corners (clear of South Gate approach!)
  addTripoLocal(KHULNA_BOUGAINVILLEA_URL, -23.4, 0.08, 30.8, 2.0, 0.5);
  addTripoLocal(KHULNA_BOUGAINVILLEA_URL, 19.4, 0.06, 30.8, 2.0, 1.8);

  // Graceful 18-Frond Pinnate Coconut Palm HQ GLBs (1,136 tris each, tender green coconuts — replaces spiky old palms!)
  const palmLocals = [
    [-8.9, 34.4, 11.2, 0.4],
    [6.5, 34.4, 11.8, 1.9],
    [18.2, 34.4, 10.6, 3.2],
    [-23.6, 19.5, 11.4, 4.5],
    [-23.4, -14.5, 12.0, 5.4],
    [22.4, -23.5, 11.6, 2.7],
  ];
  for (const [px, pz, ph, prot] of palmLocals) {
    // Compensate for loadNormalizedGLB bounding-box centering of the gently leaning palm crown so flared root lands dead-center!
    const rx = -0.0666 * ph;
    const rz = -0.0037 * ph;
    const offWX = rx * Math.cos(prot) + rz * Math.sin(prot);
    const offWZ = -rx * Math.sin(prot) + rz * Math.cos(prot);
    const w = townMosqueLocalToWorld(px, 0.06, pz);
    tripoFoliage.add(TM_PALM_URL, w.x - offWX, w.y, w.z - offWZ, ph, prot);
    if (px >= WEST_WALL_X && px <= 21.5) addTreeBrickRing(px, 0.10, pz, 0.62);
    diskColliders.push({ cx: px, cz: pz, r: 0.28, yMin: 0, yMax: 5.0 });
  }
  tripoFoliage.build();
  void botanicalFoliage;

  // Baked Soft Contact-AO Wall Skirts, Pillar Base AO Collars & Dappled Tree-Shade Discs (2 merged draw calls total — crisp grounded depth even with shadows OFF on Low Smooth!)
  const makeAoGradientTex = () => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0.0, 'rgba(14, 18, 14, 0.34)');
    g.addColorStop(0.32, 'rgba(14, 18, 14, 0.15)');
    g.addColorStop(0.72, 'rgba(14, 18, 14, 0.04)');
    g.addColorStop(1.0, 'rgba(14, 18, 14, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 16, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const makeDappledShadeTex = () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const rg = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    rg.addColorStop(0.0, 'rgba(12, 24, 10, 0.34)');
    rg.addColorStop(0.46, 'rgba(12, 24, 10, 0.24)');
    rg.addColorStop(0.78, 'rgba(14, 24, 12, 0.10)');
    rg.addColorStop(1.0, 'rgba(14, 24, 12, 0.0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 128, 128);
    // Subtle sunlit leaf-gap dapples using destination-out so shade reads naturally beneath tropical trees
    ctx.globalCompositeOperation = 'destination-out';
    const dRnd = seeded(90517);
    for (let i = 0; i < 28; i++) {
      const ang = dRnd() * Math.PI * 2;
      const rad = 14 + dRnd() * 38;
      const dx = 64 + Math.cos(ang) * rad;
      const dy = 64 + Math.sin(ang) * rad;
      const dr = 3.5 + dRnd() * 6.5;
      const dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, dr);
      dg.addColorStop(0, 'rgba(0,0,0,0.42)');
      dg.addColorStop(1, 'rgba(0,0,0,0.0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };
  const aoSkirtMat = new THREE.MeshBasicMaterial({
    map: makeAoGradientTex(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const treeShadeMat = new THREE.MeshBasicMaterial({
    map: makeDappledShadeTex(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const DIR_ROT = { S: 0, E: Math.PI * 0.5, N: Math.PI, W: -Math.PI * 0.5 };
  const addAoSkirt = (wallX, wallZ, len, depth, outDir, y = 0.098) => {
    const geo = new THREE.PlaneGeometry(len, depth);
    geo.rotateX(-Math.PI * 0.5);
    geo.translate(0, 0, depth * 0.5);
    const m = new THREE.Mesh(geo, aoSkirtMat);
    m.position.set(wallX, y, wallZ);
    m.rotation.y = DIR_ROT[outDir];
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 1;
    staticG.add(m);
  };
  const addAoRing = (cx, cz, rIn, rOut, segs, y) => {
    const geo = new THREE.RingGeometry(rIn, rOut, segs, 1);
    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const r = Math.hypot(posAttr.getX(i), posAttr.getY(i));
      const t = THREE.MathUtils.clamp((r - rIn) / (rOut - rIn), 0, 1);
      uvAttr.setXY(i, 0.5, 1.0 - t);
    }
    geo.rotateX(-Math.PI * 0.5);
    const m = new THREE.Mesh(geo, aoSkirtMat);
    m.position.set(cx, y, cz);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 1;
    staticG.add(m);
  };
  const addTreeShade = (cx, cz, r, y, rot = 0) => {
    const geo = new THREE.PlaneGeometry(r * 2, r * 2);
    geo.rotateX(-Math.PI * 0.5);
    const m = new THREE.Mesh(geo, treeShadeMat);
    m.position.set(cx, y, cz);
    m.rotation.y = rot;
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 1;
    staticG.add(m);
  };
  // Main Mosque & 1842 Heritage Wing plinth contact AO skirts
  addAoSkirt(hallCX, HALL_Z1 + 0.12, hallW + 0.24, 0.95, 'S', 0.098);
  addAoSkirt(hallCX, HALL_Z0 - 0.12, hallW + 0.24, 0.95, 'N', 0.098);
  addAoSkirt(HALL_X0 - 0.12, -13.35, 19.3, 0.90, 'W', 0.098);
  addAoSkirt(-17.9, 1.70, 3.16, 0.85, 'S', 0.098);
  addAoSkirt(-17.9, -3.70, 3.16, 0.85, 'N', 0.098);
  addAoSkirt(-19.45, -1.0, 5.46, 0.90, 'W', 0.098);
  // 1F Emerald Veranda plinth skirts (skip narrow stoop openings cleanly)
  addAoSkirt(2.35, VER_Z1 + 0.07, 1.50, 0.80, 'S', 0.098);
  addAoSkirt(6.65, VER_Z1 + 0.07, 1.50, 0.80, 'S', 0.098);
  addAoSkirt(VER_X1 + 0.07, -0.65, 4.90, 0.82, 'E', 0.098);
  addAoSkirt(VER_X1 + 0.07, -11.50, 12.2, 0.82, 'E', 0.098);
  addAoSkirt(verCX, VER_Z0 - 0.07, verW + 0.14, 0.80, 'N', 0.098);
  // 30m Minaret brick base plinth (all 4 sides)
  addAoSkirt(minX, minZ + 2.34, 4.65, 0.92, 'S', 0.098);
  addAoSkirt(minX, minZ - 2.28, 4.65, 0.92, 'N', 0.098);
  addAoSkirt(minX + 2.28, minZ, 4.65, 0.92, 'E', 0.098);
  addAoSkirt(minX - 2.28, minZ, 4.65, 0.92, 'W', 0.098);
  // Circular Wudu Khana curved base ring AO
  addAoRing(wx, wz, wR + 0.08, wR + 1.05, 24, 0.098);
  // Imam Quarters & Washroom Block plinth skirts
  addAoSkirt(16.3, -11.32, 8.36, 0.82, 'S', 0.098);
  addAoSkirt(16.3, -16.88, 8.36, 0.78, 'N', 0.098);
  addAoSkirt(12.12, -14.1, 5.56, 0.78, 'W', 0.098);
  addAoSkirt(15.9, -20.6, 9.0, 0.80, 'S', 0.098);
  addAoSkirt(11.4, -22.7, 4.2, 0.78, 'W', 0.098);
  // Compound boundary walls, lawn border curb & opposite East Lane heritage wall shoulder
  addAoSkirt(WEST_WALL_X + 0.14, 3.6, 59.4, 0.82, 'E', 0.098);
  addAoSkirt(-1.85, -26.06, 46.4, 0.82, 'S', 0.098);
  addAoSkirt(21.14, -10.9, 30.2, 0.78, 'W', 0.098);
  addAoSkirt(21.14, 21.0, 24.4, 0.78, 'W', 0.069);
  addAoSkirt(-20.6, gateZ - 0.16, 9.0, 0.78, 'N', 0.098);
  addAoSkirt(5.8, gateZ - 0.15, 30.6, 0.78, 'N', 0.069);
  addAoSkirt(5.8, 8.48, 30.8, 0.42, 'N', 0.098);
  addAoSkirt(-9.72, 21.0, 24.6, 0.42, 'W', 0.098);
  addAoSkirt(27.79, 3.2, 59.6, 0.78, 'W', 0.068);
  // Soft radial contact AO collars hugging all 16 interior GF & 2F marble prayer-hall pillars + 4 Veranda columns + 8 Wudu columns
  for (const fy of [GF_Y, F2_Y]) {
    for (const cx of [-11.3, -2.7]) {
      for (const cz of [-18.8, -13.3, -7.7, -2.2]) {
        addAoRing(cx, cz, 0.37, 0.92, 18, fy + 0.0185);
      }
    }
  }
  for (const vz of [-1.4, -5.8, -10.2, -14.6]) {
    addAoRing(4.50, vz, 0.28, 0.76, 14, GF_Y + 0.014);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    addAoRing(wx + Math.cos(a) * (wR - 0.43), wz + Math.sin(a) * (wR - 0.43), 0.21, 0.56, 12, WUDU_Y + 0.014);
  }
  // Soft dappled tropical canopy shadow discs on lawn (y = 0.069) & paved plaza (y = 0.098) + tight sidewalk palm collar AO
  addTreeShade(-6.6, 12.6, 3.7, 0.069, 0.5);   // Kamranga courtyard fruit tree
  addTreeShade(17.6, 16.0, 4.5, 0.069, 1.4);   // Bakul shade tree
  addTreeShade(18.4, 23.2, 4.3, 0.069, 2.3);   // Krishnachura tree
  addTreeShade(13.8, -8.5, 4.4, 0.098, 0.9);   // Mango tree beside Wudu Khana
  addTreeShade(-20.8, 12.2, 4.3, 0.098, 2.1);  // West Rain-Tree
  addTreeShade(-23.0, 19.5, 2.5, 0.098, 0.7);  // West compound Coconut Palm
  addTreeShade(-22.9, -14.5, 2.6, 0.098, 1.8); // NW compound Coconut Palm
  for (const spx of [-8.9, 6.5, 18.2]) {
    addAoRing(spx, 34.4, 0.60, 0.84, 16, 0.148);
  }
  // Damp bevel contact AO along North & South cheeks of the open East Side Gate drain bridge apron
  addAoSkirt(22.12, egZ0 - 0.02, 1.35, 0.34, 'N', 0.066);
  addAoSkirt(22.12, egZ1 + 0.02, 1.35, 0.34, 'S', 0.066);

  // Subtle Real-World Macro Weathering Patina Overlays (lawn sun/clover variation + concrete/roof জলছাদ aging + asphalt tire tracks = 3 draw calls total!)
  const makeLawnPatinaTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const r = seeded(77312);
    // Faint organic diagonal caretaker lawnmower light/shade stripes
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(0.42);
    for (let x = -220; x <= 220; x += 28) {
      ctx.fillStyle = (Math.round(x / 28) % 2 === 0) ? 'rgba(220, 244, 140, 0.055)' : 'rgba(20, 56, 18, 0.055)';
      ctx.fillRect(x, -220, 14, 440);
    }
    ctx.restore();
    // Broad organic sunlit clover-warmth & cool moisture patches breaking tile repetition across the wide field
    for (let i = 0; i < 42; i++) {
      const px = r() * 256;
      const py = r() * 256;
      const pr = 22 + r() * 48;
      const warm = i % 2 === 0;
      const rg = ctx.createRadialGradient(px, py, 2, px, py, pr);
      rg.addColorStop(0, warm ? 'rgba(196, 218, 92, 0.14)' : 'rgba(22, 68, 22, 0.13)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    // Gentle humid darker turf vignette hugging all 4 brick lawn curbs
    ctx.strokeStyle = 'rgba(18, 44, 16, 0.18)';
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const makeConcretePatinaTex = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 256);
    const r = seeded(55109);
    for (let i = 0; i < 56; i++) {
      const px = r() * 256;
      const py = r() * 256;
      const pr = 16 + r() * 44;
      const dark = i % 3 !== 0;
      const rg = ctx.createRadialGradient(px, py, 2, px, py, pr);
      rg.addColorStop(0, dark ? 'rgba(38, 44, 40, 0.11)' : 'rgba(232, 222, 200, 0.11)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(34, 40, 36, 0.14)';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const makeRoadWeatherTex = () => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 256);
    // Warm dusty Khulna kerbside silt gradients hugging both road margins
    const gL = ctx.createLinearGradient(0, 0, 34, 0);
    gL.addColorStop(0, 'rgba(156, 146, 128, 0.24)');
    gL.addColorStop(0.55, 'rgba(138, 130, 116, 0.08)');
    gL.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gL;
    ctx.fillRect(0, 0, 34, 256);
    const gR = ctx.createLinearGradient(128, 0, 92, 0);
    gR.addColorStop(0, 'rgba(156, 146, 128, 0.24)');
    gR.addColorStop(0.55, 'rgba(138, 130, 116, 0.08)');
    gR.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gR;
    ctx.fillRect(92, 0, 36, 256);
    // Softly darkened twin commuter tire tracks down the asphalt lane
    for (const tx of [44, 84]) {
      const tg = ctx.createLinearGradient(tx - 13, 0, tx + 13, 0);
      tg.addColorStop(0, 'rgba(0,0,0,0)');
      tg.addColorStop(0.5, 'rgba(12, 14, 18, 0.16)');
      tg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tg;
      ctx.fillRect(tx - 13, 0, 26, 256);
    }
    const r = seeded(31904);
    for (let i = 0; i < 34; i++) {
      const px = 14 + r() * 100;
      const py = r() * 256;
      const pr = 10 + r() * 24;
      const rg = ctx.createRadialGradient(px, py, 1, px, py, pr);
      rg.addColorStop(0, i % 2 === 0 ? 'rgba(18, 20, 24, 0.11)' : 'rgba(130, 128, 122, 0.09)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const makeOverlayMat = (tex) => new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const addFlatPatina = (w, d, x, y, z, mat) => {
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI * 0.5);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 0;
    staticG.add(m);
  };
  const lawnPatinaMat = makeOverlayMat(makeLawnPatinaTex());
  const concretePatinaMat = makeOverlayMat(makeConcretePatinaTex());
  const roadWeatherMat = makeOverlayMat(makeRoadWeatherTex());
  addFlatPatina(30.5, 24.5, 5.8, 0.064, 21.0, lawnPatinaMat);
  addFlatPatina(46.2, 34.0, -1.9, 0.094, -8.65, concretePatinaMat);
  addFlatPatina(15.2, 25.8, -17.4, 0.094, 20.6, concretePatinaMat);
  addFlatPatina(hallW - 0.1, hallD - 0.1, hallCX, ROOF_Y + 0.028, hallCZ, concretePatinaMat);
  addFlatPatina(verW - 0.1, verD - 0.1, verCX, F2_Y + 0.002, verCZ, concretePatinaMat);
  addFlatPatina(5.55, 64.8, 25.0, 0.064, 4.5, roadWeatherMat);

  // Record all materials across BOTH staticG (Low..Ultra) and ultraDetailG (Med..Ultra 4K) & merge cleanly!
  root.updateMatrixWorld(true);
  const seenMats = new Set();
  const registerMat = (mat) => {
    if (!mat || seenMats.has(mat)) return;
    seenMats.add(mat);
    mat.userData._origNormalMap = mat.normalMap || null;
    mat.userData._origRoughnessMap = mat.roughnessMap || null;
    mat.userData._origAoMap = mat.aoMap || null;
    mat.userData._origBumpMap = mat.bumpMap || null;
    mat.userData._origEnvMap = mat.envMap || null;
    mat.userData._origClearcoat = mat.isMeshPhysicalMaterial ? (mat.clearcoat || 0) : 0;
    mat.userData._origMetalness = typeof mat.metalness === 'number' ? mat.metalness : 0;
    mat.userData._origAlphaToCoverage = Boolean(mat.alphaToCoverage);
    mat.userData._origEnvInt = typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : 0.65;
    allMats.push(mat);
  };
  const collectMats = (grp) => {
    grp.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const mat of list) registerMat(mat);
    });
  };
  // Build 4 GPU-instanced meshes for ALL 36 realistic 18-part ceiling fan rotors (648 -> 4 draw calls!)
  fanKit.finalizeInstancedRotors(dynamicG);
  collectMats(staticG);
  collectMats(ultraDetailG);
  collectMats(dynamicG);
  for (const fm of fanKit.fanMats) registerMat(fm);
  for (const sm of switchboardCtrl.switchMats) registerMat(sm);
  try { mergeStaticMeshes(staticG); } catch {}
  try { mergeStaticMeshes(ultraDetailG); } catch {}

  // Record original mesh shadow flags so Low Smooth cleanly disables shadows and Med/High/Ultra restores them verbatim
  const shadowMeshes = [];
  const collectShadowMeshes = (grp) => {
    grp.traverse((o) => {
      if (!o.isMesh) return;
      o.userData._origCastShadow = Boolean(o.castShadow);
      o.userData._origReceiveShadow = Boolean(o.receiveShadow);
      shadowMeshes.push(o);
    });
  };
  collectShadowMeshes(staticG);
  collectShadowMeshes(dynamicG);
  collectShadowMeshes(ultraDetailG);

  /* ==========================================================================
   * H. WALKABLE ELEVATIONS, STAIR INTERPOLATION, COLLISIONS & 4-TIER QUALITY API
   * ======================================================================== */
  let visDistSq = (currentQualityTier === 0 ? 175 : 295) ** 2;
  let ultraDetailDistSq = 115 * 115;
  let currentNightFactor = 0;
  let lastTime = 0;

  function getGroundHeight(pos) {
    if (!pos) return 0;
    const { lx, lz } = townMosqueWorldToLocalXZ(pos.x, pos.z);
    if (lx < -28.5 || lx > 30 || lz < -28 || lz > 38) return 0;

    const footY = pos.y - 1.68;

    // 1) Main 2-Story Prayer Hall (GF = 0.45m, 2F = 5.05m)
    if (lx >= HALL_X0 - 0.15 && lx <= HALL_X1 + 0.15 && lz >= HALL_Z0 - 0.15 && lz <= HALL_Z1 + 0.15) {
      return footY >= 3.25 ? F2_Y : GF_Y;
    }

    // 2) REAL OUTDOOR 2F SWITCHBACK STAIRCASE (`x = 2.95..7.55, z = -18.0..-25.15`, wide turnaround aisle at `z = -17.6..-19.35`!)
    if (lx >= 2.95 && lx <= 7.55 && lz >= OUT_ST_Z_LAND - 0.15 && lz <= -18.0) {
      if (lz <= OUT_ST_Z_TOP + 0.08) return OUT_ST_MID_Y;
      // Flight 1 (East lane `x >= 5.20`: rises North from z=-19.35 (0.09m) -> z=-23.45 (2.60m))
      if (lx >= 5.20) {
        if (lz >= OUT_ST_Z_BOT) return 0.09;
        const t = THREE.MathUtils.clamp((OUT_ST_Z_BOT - lz) / (OUT_ST_Z_BOT - OUT_ST_Z_TOP), 0, 1);
        return 0.09 + t * (OUT_ST_MID_Y - 0.09);
      }
      // Flight 2 + short upper bridge (West return lane `x < 5.20`: rises South from z=-23.45 (2.60m) -> z=-19.35 (5.05m) into 2F Vestibule!)
      if (footY >= 1.55) {
        if (lz >= OUT_ST_Z_BOT - 0.05) return F2_Y;
        const t = THREE.MathUtils.clamp((lz - OUT_ST_Z_TOP) / (OUT_ST_Z_BOT - OUT_ST_Z_TOP), 0, 1);
        return OUT_ST_MID_Y + t * (F2_Y - OUT_ST_MID_Y);
      }
      return 0.09;
    }

    // 3) Compact Covered 2F Stair Entrance Vestibule (`x = 1.6..5.25, z = -18.2..-14.75, y = F2_Y = 5.05m`)
    if (lx >= VER_X0 - 0.15 && lx <= 5.28 && lz >= -18.25 && lz <= -14.72 && footY >= 3.25) {
      return F2_Y;
    }

    // 4) 1-Story Colonnaded Veranda Ground Floor (`GF = 0.45m` — NO oversized walkable 2F balcony south of `-14.75`!)
    if (lx >= VER_X0 - 0.15 && lx <= VER_X1 + 0.15 && lz >= VER_Z0 - 0.15 && lz <= VER_Z1 + 0.15) {
      return GF_Y;
    }
    // South Veranda entry stoop (`lz = 1.8..2.70`) & East Veranda walkway stoop (`lx = 7.4..8.28, lz = -5.4..-3.1`)
    if (lx >= 3.0 && lx <= 6.0 && lz > VER_Z1 && lz <= 2.70) {
      const t = THREE.MathUtils.clamp((2.68 - lz) / (2.68 - VER_Z1), 0, 1);
      return 0.09 + t * (GF_Y - 0.09);
    }
    if (lx > VER_X1 && lx <= 8.28 && lz >= -5.4 && lz <= -3.1 && footY < 2.2) {
      const t = THREE.MathUtils.clamp((8.25 - lx) / (8.25 - VER_X1), 0, 1);
      return 0.09 + t * (GF_Y - 0.09);
    }

    // 5) Walkable Circular Radial-Spoke Wudu Pavilion (`16.0, -1.2, wR = 4.35`) + 4-Step West Entry Stairs
    const dWudu = Math.hypot(lx - wx, lz - wz);
    if (dWudu <= wR + 0.12) return WUDU_Y;
    const wStepMinX = wx - wR - 1.32;
    const wStepMaxX = wx - wR + 0.08;
    if (lx >= wStepMinX && lx <= wStepMaxX && lz >= wz - 1.42 && lz <= wz + 1.42) {
      const t = THREE.MathUtils.clamp((lx - wStepMinX) / (wStepMaxX - wStepMinX), 0, 1);
      return 0.09 + t * (WUDU_Y - 0.09);
    }

    // 6) Red-Terracotta Sidewalk & Expanded Courtyard Plaza (`WEST_WALL_X = -25.2`)
    if (lx >= WEST_WALL_X - 0.3 && lx <= 21.8 && lz >= 33.6 && lz <= 35.3) {
      if (lx >= -16.2 && lx <= -10.8) return 0.10;
      return 0.14;
    }
    if (lx >= WEST_WALL_X - 0.3 && lx <= 21.3 && lz >= -26.2 && lz <= 33.6) {
      return (lx >= -9.6 && lz >= 8.6) ? 0.06 : 0.09;
    }
    return 0;
  }

  function getCeilingHeight(pos, footY = 0) {
    if (!pos) return null;
    const { lx, lz } = townMosqueWorldToLocalXZ(pos.x, pos.z);
    if (lx >= HALL_X0 && lx <= HALL_X1 && lz >= HALL_Z0 && lz <= HALL_Z1) {
      return footY >= 3.25 ? (ROOF_Y - 0.36) : (F2_Y - 0.36);
    }
    if (lx >= VER_X0 && lx <= 5.25 && lz >= -18.2 && lz <= -14.75 && footY >= 3.25) {
      return F2_Y + 2.66; // Compact covered 2F Stair Entrance Vestibule canopy!
    }
    if (lx >= VER_X0 && lx <= VER_X1 && lz >= VER_Z0 && lz <= VER_Z1) {
      return F2_Y - 0.36;
    }
    if (Math.hypot(lx - wx, lz - wz) <= wR) {
      return WUDU_Y + 2.70;
    }
    return null;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0) {
    if (!pos) return;
    const pt = townMosqueWorldToLocalXZ(pos.x, pos.z);
    if (pt.lx < -28.5 || pt.lx > 31 || pt.lz < -29 || pt.lz > 38) return;

    const origX = pt.lx;
    const origZ = pt.lz;
    const blockLocal = (x0, x1, z0, z1) => resolveCircleAABBLocal(pt, radius, x0, x1, z0, z1);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        if (footY + 0.35 < c.yMin || footY > c.yMax) continue;
        resolveCircleAABBLocal(pt, radius, c.minX, c.maxX, c.minZ, c.maxZ);
      }
      for (let i = 0; i < diskColliders.length; i++) {
        const d = diskColliders[i];
        if (footY + 0.35 < d.yMin || footY > d.yMax) continue;
        resolveCircleDiskLocal(pt, radius, d.cx, d.cz, d.r);
      }
      for (let i = 0; i < segmentColliders.length; i++) {
        const s = segmentColliders[i];
        if (footY + 0.35 < s.yMin || footY > s.yMax) continue;
        resolveCircleSegmentLocal(pt, radius, s.x0, s.z0, s.x1, s.z1, s.halfThick);
      }
      doorSystem.applyDoorCollisions(pt, radius, footY, blockLocal);
    }

    if (pt.lx !== origX || pt.lz !== origZ) {
      const w = townMosqueLocalToWorld(pt.lx, pos.y, pt.lz);
      pos.x = w.x;
      pos.z = w.z;
    }
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { lx, lz } = townMosqueWorldToLocalXZ(pos.x, pos.z);
    if (lx >= HALL_X0 && lx <= HALL_X1 && lz >= HALL_Z0 && lz <= HALL_Z1) return true;
    if (lx >= VER_X0 && lx <= VER_X1 && lz >= VER_Z0 && lz <= VER_Z1) return true;
    return false;
  }

  function isInMosqueZone(pos) {
    if (!pos) return false;
    const { lx, lz } = townMosqueWorldToLocalXZ(pos.x, pos.z);
    return lx >= WEST_WALL_X && lx <= 21.3 && lz >= -26.0 && lz <= 33.4;
  }

  function syncInteriorLightingVisuals() {
    interiorLedMat.color.setHex(interiorLightsOn ? 0xfff8e6 : 0x9ca3af);
    interiorLedMat.emissiveIntensity = interiorLightsOn ? THREE.MathUtils.lerp(0.85, 1.85, currentNightFactor) : 0.0;
    ceilingPlasterMat.emissiveIntensity = interiorLightsOn ? 0.19 : 0.03;
    if (royalMasterpiece.crystalMat) {
      royalMasterpiece.crystalMat.emissiveIntensity = interiorLightsOn ? 0.45 : 0.02;
    }
    switchboardCtrl.syncIndicators(fansOn, interiorLightsOn);
  }

  function refreshLightsForQualityAndDist(dSq, playerPos = _lastMosquePos) {
    if (playerPos) _lastMosquePos = playerPos;
    const archPool = getSharedArchPointLights(parent);
    if (!archPool) return;
    const nearLights = root.visible && dSq <= 72 * 72 && currentQualityTier >= 1;
    if (!nearLights || !_lastMosquePos) {
      if (_mosqueLightsClaimed) {
        archPool.release('town_mosque');
        _mosqueLightsClaimed = false;
      }
      return;
    }
    const tierMul = currentQualityTier >= 3 ? 1.15 : 0.92;
    const active = [];
    for (let i = 0; i < ultraLightWorldDefs.length; i++) {
      const ld = ultraLightWorldDefs[i];
      if (currentQualityTier < ld.minTier || (ld.isInterior && !interiorLightsOn)) continue;
      const intensity = THREE.MathUtils.lerp(ld.dayI, ld.nightI, currentNightFactor) * tierMul;
      if (intensity <= 0.02) continue;
      const dx = ld.x - _lastMosquePos.x;
      const dz = ld.z - _lastMosquePos.z;
      active.push({ x: ld.x, y: ld.y, z: ld.z, color: ld.color, intensity, distance: ld.dist, decay: 1.5, dSq: dx * dx + dz * dz });
    }
    if (active.length === 0) {
      if (_mosqueLightsClaimed) {
        archPool.release('town_mosque');
        _mosqueLightsClaimed = false;
      }
      return;
    }
    active.sort((a, b) => a.dSq - b.dSq);
    archPool.claim('town_mosque', active.slice(0, 2));
    _mosqueLightsClaimed = true;
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - AX;
    const dz = playerPos.z - AZ;
    const dSq = dx * dx + dz * dz;
    const want = dSq <= visDistSq;
    if (root.visible !== want) root.visible = want;
    if (foliageHolder.visible !== want) foliageHolder.visible = want;
    // Ultra 4K detail layer: strictly OFF on Low Smooth, distance-gated on Med/High, full-range on Ultra 4K!
    const wantUltra = want && currentQualityTier >= 1 && (currentQualityTier >= 3 || dSq <= ultraDetailDistSq);
    if (ultraDetailG.visible !== wantUltra) ultraDetailG.visible = wantUltra;
    if (want) {
      tripoFoliage.syncVisibility?.(playerPos);
      refreshLightsForQualityAndDist(dSq, playerPos);
    } else if (_mosqueLightsClaimed) {
      getSharedArchPointLights(parent)?.release('town_mosque');
      _mosqueLightsClaimed = false;
    }
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    currentSoftwareFast = Boolean(softwareFast);
    currentQualityTier = (q === 'low' || softwareFast) ? 0 : (q === 'medium' ? 1 : ((q === 'ultra' || q === 'extreme') ? 3 : 2));
    if (currentQualityTier > 0) flushPendingPBR();
    const d = currentQualityTier === 0 ? 175 : (currentQualityTier === 1 ? 245 : (currentQualityTier === 2 ? 295 : 335));
    visDistSq = d * d;
    ultraDetailDistSq = currentQualityTier === 1 ? (74 * 74) : (115 * 115);
    const targetAniso = getTargetAniso();
    const isLow = currentQualityTier === 0;
    const isMed = currentQualityTier === 1;
    const isUltra = currentQualityTier === 3;

    ultraDetailG.visible = !isLow;

    for (let i = 0; i < allMats.length; i++) {
      const mat = allMats[i];
      const wantNorm = isLow ? null : (mat.userData._origNormalMap || null);
      const wantRough = (isLow || isMed) ? null : (mat.userData._origRoughnessMap || null);
      const wantAo = isLow ? null : (mat.userData._origAoMap || null);
      const wantBump = isLow ? null : (mat.userData._origBumpMap || null);
      const wantEnv = isLow ? null : (mat.userData._origEnvMap || null);
      let dirty = false;
      if (mat.normalMap !== wantNorm) { mat.normalMap = wantNorm; dirty = true; }
      if (mat.roughnessMap !== wantRough) { mat.roughnessMap = wantRough; dirty = true; }
      if ('aoMap' in mat && mat.aoMap !== wantAo) { mat.aoMap = wantAo; dirty = true; }
      if ('bumpMap' in mat && mat.bumpMap !== wantBump) { mat.bumpMap = wantBump; dirty = true; }
      if ('envMap' in mat && mat.envMap !== wantEnv) { mat.envMap = wantEnv; dirty = true; }
      if (mat.isMeshPhysicalMaterial) {
        const wantCC = isLow ? 0 : (mat.userData._origClearcoat || 0);
        if (mat.clearcoat !== wantCC) { mat.clearcoat = wantCC; dirty = true; }
      }
      if (typeof mat.metalness === 'number') {
        const origM = mat.userData._origMetalness ?? mat.metalness;
        // Clamp high-metalness surfaces down to 0.06 on Low when envMap is null so zero dark/black brass or rails appear!
        const wantM = (isLow && origM > 0.18) ? 0.06 : origM;
        if (mat.metalness !== wantM) { mat.metalness = wantM; dirty = true; }
      }
      if ('alphaToCoverage' in mat) {
        const wantA2C = isLow ? false : Boolean(mat.userData._origAlphaToCoverage);
        if (mat.alphaToCoverage !== wantA2C) { mat.alphaToCoverage = wantA2C; dirty = true; }
      }
      if (typeof mat.envMapIntensity === 'number') {
        const baseE = mat.userData._origEnvInt ?? 0.65;
        mat.envMapIntensity = isLow ? 0.0 : (isUltra ? baseE * 1.22 : baseE);
      }
      if (mat.map && mat.map.anisotropy !== targetAniso) {
        mat.map.anisotropy = targetAniso;
        mat.map.needsUpdate = true;
      }
      if (dirty) mat.needsUpdate = true;
    }
    for (let i = 0; i < shadowMeshes.length; i++) {
      const m = shadowMeshes[i];
      m.castShadow = isLow ? false : m.userData._origCastShadow;
      m.receiveShadow = isLow ? false : m.userData._origReceiveShadow;
    }
    tripoFoliage.setQualityMode?.(q, softwareFast);
    royalMasterpiece.syncRoyalQuality(currentQualityTier, currentNightFactor);
    syncInteriorLightingVisuals();
    refreshLightsForQualityAndDist(0);
  }

  function setEnvironmentMap(envTex = null) {
    for (const mat of [safFloorMat, dadoTileMat, pillarMarbleMat, emeraldTileMat, windowGlassMat, wuduWaterMat, chromeMat, goldAccentMat, teakWoodMat, carvedTeakMat, royalInlayMat, mosaicFriezeMat, stainedGlassMat, ...fanKit.fanMats]) {
      mat.userData._origEnvMap = envTex;
      mat.envMap = currentQualityTier === 0 ? null : envTex;
      mat.needsUpdate = true;
    }
    tripoFoliage.setEnvironmentMap?.(currentQualityTier === 0 ? null : envTex);
  }

  function setNightFactor(nf = 0) {
    currentNightFactor = THREE.MathUtils.clamp(nf, 0, 1);
    for (let i = 0; i < emissiveEntries.length; i++) {
      const e = emissiveEntries[i];
      e.mat.emissiveIntensity = THREE.MathUtils.lerp(e.day, e.night, currentNightFactor);
    }
    prayerBoardMat.emissiveIntensity = THREE.MathUtils.lerp(0.55, 1.15, currentNightFactor);
    mosquePlaqueMat.emissiveIntensity = THREE.MathUtils.lerp(0.18, 0.85, currentNightFactor);
    royalMasterpiece.syncRoyalQuality(currentQualityTier, currentNightFactor);
    syncInteriorLightingVisuals();
    refreshLightsForQualityAndDist(0);
  }

  function update(time, playerPos = null, skipSyncVisibility = false) {
    if (playerPos && !skipSyncVisibility) syncVisibility(playerPos);
    if (!root.visible) return;
    const dt = lastTime > 0 ? Math.min(0.05, Math.max(0.001, time - lastTime)) : 0.016;
    lastTime = time;
    // Smooth motor spool-up / coast-down for mosque ceiling fans (starts OFF until toggled at wall switchboard!)
    const targetSpeed = fansOn ? 1.0 : 0.0;
    if (Math.abs(fanSpeedFactor - targetSpeed) > 0.001) {
      const step = dt * 0.65;
      fanSpeedFactor = fanSpeedFactor < targetSpeed
        ? Math.min(targetSpeed, fanSpeedFactor + step)
        : Math.max(targetSpeed, fanSpeedFactor - step);
    }
    if (playerPos && (playerPos.x - AX) ** 2 + (playerPos.z - AZ) ** 2 < 78 * 78) {
      fanKit.syncRotors(dt, fanSpeedFactor);
      royalMasterpiece.updateRoyal(time, currentQualityTier, currentNightFactor);
    }
    doorSystem.update(dt, playerPos);
  }

  function findNearbyUtility(pos) {
    const { lx, lz } = townMosqueWorldToLocalXZ(pos.x, pos.z);
    const footY = pos.y - 1.68;
    let best = null;
    let bestD = 1.65;
    for (const s of switchSpecs) {
      if (Math.abs(footY - s.floorY) > 1.8) continue;
      const d = Math.hypot(lx - s.x, lz - s.z);
      if (d < bestD) { bestD = d; best = { type: s.kind }; }
    }
    for (const wf of waterFilterSpots) {
      if (Math.abs(footY - wf.y) > 1.8) continue;
      const d = Math.hypot(lx - wf.x, lz - wf.z);
      if (d < bestD) { bestD = d; best = { type: 'water' }; }
    }
    return best;
  }

  function getPrompt(pos) {
    if (!pos) return null;
    const util = findNearbyUtility(pos);
    if (util) {
      if (util.type === 'fan') {
        return fansOn ? '🌀 ফ্যান বন্ধ করতে [E] চাপুন (বর্তমানে চালু)' : '🌀 ফ্যান চালু করতে [E] চাপুন (বর্তমানে বন্ধ)';
      }
      if (util.type === 'light') {
        return interiorLightsOn ? '💡 মসজিদের লাইট নিভাতে [E] চাপুন' : '💡 মসজিদের লাইট জ্বালাতে [E] চাপুন';
      }
      if (util.type === 'water') {
        return '🥤 বিশুদ্ধ খাবার পানি পান করতে [E] চাপুন (ওয়ান-টাইম গ্লাস)';
      }
    }
    const dp = doorSystem.getPrompt(pos);
    if (dp) return dp;
    const { lx, lz } = townMosqueWorldToLocalXZ(pos.x, pos.z);
    if (Math.hypot(lx - wx, lz - wz) <= wR + 0.6 && Math.hypot(lx - wx, lz - wz) >= 1.2) {
      return '💧 টাউন জামে মসজিদ ওযুখানা — ওযু করতে [E] চাপুন';
    }
    return null;
  }

  function interact(pos) {
    if (!pos) return null;
    const util = findNearbyUtility(pos);
    if (util) {
      if (util.type === 'fan') {
        fansOn = !fansOn;
        switchboardCtrl.syncIndicators(fansOn, interiorLightsOn);
        return { handled: true, message: fansOn ? '🌀 মসজিদের সকল সিলিং ফ্যান চালু করা হয়েছে।' : '🌀 মসজিদের সকল সিলিং ফ্যান বন্ধ করা হয়েছে।' };
      }
      if (util.type === 'light') {
        interiorLightsOn = !interiorLightsOn;
        syncInteriorLightingVisuals();
        refreshLightsForQualityAndDist(0);
        return { handled: true, message: interiorLightsOn ? '💡 মসজিদের লাইট জ্বালানো হয়েছে।' : '💡 মসজিদের লাইট নিভানো হয়েছে।' };
      }
      if (util.type === 'water') {
        return { handled: true, message: '🥤 ওয়ান-টাইম গ্লাসে ঠাণ্ডা বিশুদ্ধ পানি পান করেছেন!' };
      }
    }
    const dr = doorSystem.interact(pos);
    if (dr) return dr;
    const { lx, lz } = townMosqueWorldToLocalXZ(pos.x, pos.z);
    if (Math.hypot(lx - wx, lz - wz) <= wR + 0.6) {
      return { handled: true, message: '💧 টাউন জামে মসজিদের ওযুখানায় ওযু সম্পন্ন হয়েছে।' };
    }
    return null;
  }

  if (currentQualityTier === 0) {
    setQualityMode('low', false);
  } else {
    syncInteriorLightingVisuals();
  }

  return {
    group: root,
    doorSystem,
    syncVisibility,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    getGroundHeight,
    getCeilingHeight,
    applyCollisions,
    getPrompt,
    interact,
    getUtilityState: () => ({ fansOn, fanSpeedFactor, interiorLightsOn }),
    isInsideBuilding,
    isInMosqueZone,
    update,
  };
}
