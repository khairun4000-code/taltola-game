import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, seededRandom, getSharedArchPointLights } from './scene-utils.js';
import { attachDerivedPBRMaps, applyRainWetSurfaceShader } from './aaa-shaders.js';
import { createSubdividedRectWaterGeometry } from './hyper-water.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';

/**
 * HOTEL CITY INN LIMITED — B-1, MAJID SARANI, KDA COMMERCIAL AREA, SHIB BARI MORE, KHULNA
 * 1:1 PHOTOREALISTIC ULTRA-EXTREME 3D ARCHITECTURE + MULTI-FLOOR WALKABLE INTERIORS + WORKING ELEVATOR
 *
 * Verified directly from Google Maps Street View (May 2024, 54 Majid Sarani -> 22.8210997, 89.5510777),
 * Satellite Aerial View & Official Hotel Interior/Rooftop Photographs:
 *  - Exact SE side of Majid Sarani, ~90m SW of Shib Bari More Roundabout, facing NW directly onto Majid Sarani
 *  - 9 Full Stories + Level 10 Stepped Penthouse & Iconic Curved White Slatted Rooftop Pergola (10-level silhouette):
 *      * Cantilevered Double-Height Dark-Charcoal Reflective Glass Podium Box (Levels 2-3) in thick White ACP Frame
 *      * Bold Diagonal White ACP Trapezoid Frame cutting across the NE Side-Lane Podium Curtain Wall
 *      * 6 Stacked Convex Curved Dark-Glass Corner Bays (Levels 4-9) w/ projecting white ACP slab spandrels
 *      * Signature Full-Height Cylindrical White Corner Column accented with dark charcoal ring bands at every floor
 *      * Flat SW White ACP Pier Grid w/ 2 columns of rectangular dark-glass windows & subtle spandrels
 *      * NE Dark Charcoal Vertical Spine w/ recessed service slot & stacked external white Split-AC units
 *      * Rooftop Illuminated 3D Block Letter "City Inn" Truss Sign + Suspended Green & Gold Circular Canopy Disc
 *  - Ground Floor Grand Arrival Portico & Streetscape:
 *      * 4 Tall Polished Stainless-Steel/Chrome Columns on dark granite plinths, flat white downlit soffit
 *      * Wide Black Granite Entry Steps, Openable Double Glass Lobby Doors ([E]), Silver Collapsible Accordion Gates
 *      * Iconic Brushed Stainless-Steel Abstract Starburst / Interlocking-Cube Forecourt Sculpture on granite plinth
 *      * NE Side Lane Orange/Terracotta Metal Diagonal-Lattice Planter Fence w/ lush Palms & Pink Bougainvillea
 *  - 6 Fully Furnished Walkable Explorable Floors + WORKING ANIMATED ELEVATOR ([E]/[L]) + ENCLOSED MARBLE STAIRWELL:
 *      * GF (0.60m): Double-Height Marble Lobby, Backlit Reception Desk, Diagonal Lattice Lounge, Café & Concierge
 *      * 2F (4.60m): Signature City Inn Restaurant (Sky-Blue Cloud & 3D Skyline Wall, Gold-Clad Column, Circular Sky Dome,
 *                    Yellow-and-Green Plaid Dining Tables, Carved Dark-Wood Chairs & Multi-Cuisine Buffet!)
 *      * 3F (8.40m): Grand Banquet & Conference Hall + Executive Boardroom (panoramic podium glass over Majid Sarani)
 *      * 5F (15.60m): Deluxe & Super Deluxe Guestrooms (501-506, openable doors [E], geometric LED cove tray ceilings,
 *                     King beds, curved wood TV consoles, grey Greek-key curtains & tiled bathrooms!)
 *      * 8F (25.80m): Executive Platinum Suites (801-802) + DIRECT WALK-OUT TO THE LEGENDARY ROOFTOP SWIMMING POOL DECK
 *                     (Large Rectangular Blue-Mosaic Pool + Raised Circular Jacuzzi/Kids Pool + Beige/Charcoal Striped Deck
 *                      + White S-Frame Sun Loungers + Stacked-Stone Vine-Draped Circular Oculus Pavilion!)
 *      * RF (32.60m): Level 10 Sky Lounge Penthouse & Iconic Curved White Slatted Rooftop Pergola Observatory!
 */

// Exact world anchor on SE side of Majid Sarani just SW of Shib Bari More (-855, -765)
// Local +Z faces NW directly onto Majid Sarani; Local -X faces NE (curved corner & side lane); Local +X faces SW!
export const HOTEL_CITY_INN_ANCHOR = {
  x: -885.8,
  z: -673.73,
  rotY: -2.1588,
};

const { x: CX, z: CZ, rotY: ROT_Y } = HOTEL_CITY_INN_ANCHOR;
const COS_R = Math.cos(ROT_Y);
const SIN_R = Math.sin(ROT_Y);

export function cityInnLocalToWorld(lx, ly, lz, out = new THREE.Vector3()) {
  out.set(
    CX + lx * COS_R + lz * SIN_R,
    ly,
    CZ - lx * SIN_R + lz * COS_R,
  );
  return out;
}

export function cityInnWorldToLocalXZ(wx, wz) {
  const dx = wx - CX;
  const dz = wz - CZ;
  return {
    lx: dx * COS_R - dz * SIN_R,
    lz: dx * SIN_R + dz * COS_R,
  };
}

// Spawn across Majid Sarani (exact Street View vantage!) looking directly at Hotel City Inn's full 10-story iconic facade!
const _spawnW = cityInnLocalToWorld(-2.5, 0.0, 29.5, new THREE.Vector3());
const _lookW = cityInnLocalToWorld(-1.5, 10.0, 8.0, new THREE.Vector3());
export const HOTEL_CITY_INN_SPAWN = {
  x: +_spawnW.x.toFixed(2),
  z: +_spawnW.z.toFixed(2),
  lookX: +_lookW.x.toFixed(2),
  lookZ: +_lookW.z.toFixed(2),
};

// Building Local Geometry Dimensions
const HALF_W = 12.2;      // lx ∈ [-12.2, +12.2] -> 24.4m wide
const Z_FRONT = 11.5;     // Main front tower line
const Z_PODIUM = 12.45;   // Cantilevered Levels 2-3 glass podium projection
const Z_MID_SPLIT = -3.0; // Front 10-level tower ends at -3.0; Rear 8-story pool wing runs -18.5 .. -3.0
const Z_BACK = -18.5;     // Rear wing back wall

// Floor Elevations
const GF_Y = 0.60;
const F2_Y = 4.60;
const F3_Y = 8.40;
const F4_Y = 12.20;
const F5_Y = 15.60;
const F6_Y = 19.00;
const F7_Y = 22.40;
const F8_Y = 25.80; // Executive Suites + 8th-Floor Rear Swimming Pool Deck!
const F9_Y = 29.20;
const RF_Y = 32.60; // Level 10 Sky Penthouse & Curved White Slatted Pergola!

const CITY_INN_STOPS = [
  { code: 'GF', label: 'GF · Grand Lobby, 24/7 Reception, Business Center & Café', y: GF_Y },
  { code: '2F', label: '2F · Orchid Restaurant (150) & Beli Restaurant (100)', y: F2_Y },
  { code: '3F', label: '3F · Convention Hall, Bridge Conference & Sweet Lily', y: F3_Y },
  { code: '5F', label: '5F · City Suite, Super Deluxe & Classic Rooms (501–504)', y: F5_Y },
  { code: '7F', label: '7F · Modern Fitness Center / Gym, Sauna & Health Club', y: F7_Y },
  { code: '8F', label: '8F · Platinum Suites & Rooftop Swimming Pool Deck', y: F8_Y },
  { code: 'RF', label: 'RF · Level 10 Sky Lounge & Curved Pergola Observatory', y: RF_Y },
];

// Central Vertical Core Coordinates (clean slab cutouts on EVERY walkable floor!)
const LIFT_X0 = -1.55, LIFT_X1 = 1.55, LIFT_Z0 = -2.45, LIFT_Z1 = 0.20;
const LIFT_LX = 0.0, LIFT_LZ = -1.12, LIFT_DOOR_Z = 0.20;

const STAIR_X0 = 1.85, STAIR_MID_X = 3.65, STAIR_X1 = 5.45;
const STAIR_Z0 = -2.55, STAIR_Z1 = 1.85;
const STAIR_FLIGHTS = [
  [GF_Y, F2_Y],
  [F2_Y, F3_Y],
  [F3_Y, F4_Y],
  [F4_Y, F5_Y],
  [F5_Y, F6_Y],
  [F6_Y, F7_Y],
  [F7_Y, F8_Y],
  [F8_Y, F9_Y],
  [F9_Y, RF_Y],
];

// Rooftop Pool Coordinates on 8F Rear Wing (y = F8_Y = 25.80, lz ∈ [-18.5, -3.0])
const POOL_CX = -5.6, POOL_CZ = -10.8, POOL_W = 5.4, POOL_D = 10.6;
const JACUZZI_CX = 0.2, JACUZZI_CZ = -14.8, JACUZZI_R = 2.05;

// Shared Architectural Key Light Rigs per stop (claimed dynamically via getSharedArchPointLights — ZERO permanent lights!)
const FLOOR_LIGHT_RIGS = [
  [
    { pos: [0.0, GF_Y + 3.4, 5.2], color: 0xffe0a6, intensity: 16.0, dist: 22 },
    { pos: [-5.2, GF_Y + 3.3, -6.5], color: 0xffd58a, intensity: 13.0, dist: 20 },
  ],
  [
    { pos: [-2.0, F2_Y + 3.2, 4.5], color: 0xfff0d4, intensity: 16.0, dist: 24 },
    { pos: [3.2, F2_Y + 3.2, -9.5], color: 0xffdfa2, intensity: 14.0, dist: 22 },
  ],
  [
    { pos: [-2.5, F3_Y + 3.2, 4.0], color: 0xffe8ba, intensity: 16.0, dist: 24 },
    { pos: [2.5, F3_Y + 3.2, -9.5], color: 0xfff2dc, intensity: 14.0, dist: 22 },
  ],
  [
    { pos: [-4.5, F5_Y + 2.9, 4.8], color: 0xffe4b2, intensity: 14.5, dist: 20 },
    { pos: [5.0, F5_Y + 2.9, -9.5], color: 0xffe6ba, intensity: 13.5, dist: 20 },
  ],
  [
    { pos: [-4.0, F7_Y + 2.9, 5.2], color: 0xe6f6ff, intensity: 15.0, dist: 22 },
    { pos: [2.5, F7_Y + 2.9, -9.5], color: 0xffe2ad, intensity: 14.0, dist: 20 },
  ],
  [
    { pos: [-4.0, F8_Y + 2.9, 5.0], color: 0xffe6bc, intensity: 14.0, dist: 20 },
    { pos: [5.5, F8_Y + 3.2, -8.0], color: 0xffd896, intensity: 14.5, dist: 22 },
  ],
  [
    { pos: [-2.0, RF_Y + 2.9, 3.2], color: 0xffe2a8, intensity: 14.0, dist: 20 },
    { pos: [3.0, RF_Y + 2.9, 6.2], color: 0xffd486, intensity: 12.0, dist: 18 },
  ],
];

const GLB_SOFA_URL = './assets/castle_salam/castle_chesterfield_sofa.glb';
const GLB_CHAIR_URL = './assets/castle_salam/castle_wingback_chair.glb';
const GLB_BED_URL = './assets/castle_salam/castle_luxury_bed_king.glb';
const GLB_PALM_URL = './assets/castle_salam/castle_areca_palm_pot.glb';
const GLB_BOUGAINVILLEA_URL = './assets/commerce_college/khulna_bougainvillea_shrub.glb';
const GLB_IXORA_URL = './assets/kda_median_ixora_bush.glb';

function resolveCircleAABB(pos, r, minX, maxX, minZ, maxZ) {
  const cx = THREE.MathUtils.clamp(pos.x, minX, maxX);
  const cz = THREE.MathUtils.clamp(pos.z, minZ, maxZ);
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const dSq = dx * dx + dz * dz;
  if (dSq < r * r) {
    if (dSq > 1e-8) {
      const d = Math.sqrt(dSq);
      pos.x += (dx / d) * (r - d);
      pos.z += (dz / d) * (r - d);
    } else {
      const dL = Math.abs(pos.x - minX);
      const dR = Math.abs(maxX - pos.x);
      const dN = Math.abs(pos.z - minZ);
      const dS = Math.abs(maxZ - pos.z);
      const mn = Math.min(dL, dR, dN, dS);
      if (mn === dL) pos.x = minX - r;
      else if (mn === dR) pos.x = maxX + r;
      else if (mn === dN) pos.z = minZ - r;
      else pos.z = maxZ + r;
    }
    return true;
  }
  return false;
}

// =========================================================================
// CUSTOM HIGH-RES CANVAS TEXTURES (1:1 FROM GOOGLE MAPS PHOTOS & STREET VIEW!)
// =========================================================================
function makeCityInnAcpPanelTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(7321);
  ctx.fillStyle = '#edeae4';
  ctx.fillRect(0, 0, S, S);
  const cols = 4, rows = 4, cw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const v = Math.round((rnd() - 0.5) * 8);
      ctx.fillStyle = `rgb(${238 + v},${235 + v},${229 + v})`;
      ctx.fillRect(col * cw + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  ctx.strokeStyle = 'rgba(92,96,102,0.42)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * rh); ctx.lineTo(S, i * rh); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeCityInnRooftopSignTex() {
  const W = 1536, H = 384;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  // Subtle dark open steel truss frame behind crisp 3D-style "City Inn" block letters
  ctx.fillStyle = '#141920';
  ctx.fillRect(14, 18, W - 28, H - 36);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 18, W - 28, H - 36);
  // Green & Gold twin-arc emblem on left
  ctx.save();
  ctx.translate(180, H * 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, 96, Math.PI * 0.85, Math.PI * 1.95);
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 22;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 68, Math.PI * 0.05, Math.PI * 1.25);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 18;
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.font = '900 210px "Segoe UI", "Manrope", Arial, sans-serif';
  ctx.fillText('City Inn', W * 0.56 + 6, H * 0.48 + 6);
  const g = ctx.createLinearGradient(0, 50, 0, H - 50);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.55, '#f1f5f9');
  g.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = g;
  ctx.fillText('City Inn', W * 0.56, H * 0.48);
  ctx.fillStyle = '#eab308';
  ctx.font = '800 36px "Segoe UI", sans-serif';
  ctx.fillText('LIMITED · KHULNA · INTERNATIONAL 3-STAR HOTEL', W * 0.56, H - 52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

function makeCityInnLogoDiscTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b4a2c';
  ctx.fillRect(0, 0, S, S);
  ctx.beginPath();
  ctx.arc(256, 256, 236, 0, Math.PI * 2);
  ctx.fillStyle = '#0d5e37';
  ctx.fill();
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#eab308';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(256, 178, 66, Math.PI * 0.9, Math.PI * 2.1);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px "Segoe UI", sans-serif';
  ctx.fillText('City Inn', 256, 272);
  ctx.fillStyle = '#fde047';
  ctx.font = '800 34px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সিটি ইন লিমিটেড · খুলনা', 256, 348);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRestaurantSkylineMuralTex() {
  const W = 1536, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // Iconic City Inn 2F Restaurant sky-blue cloud mural + dark-blue city skyline + white suspension-bridge wave ribs!
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#38bdf8');
  sky.addColorStop(0.62, '#7dd3fc');
  sky.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Soft white clouds
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  for (const [cx, cy, rx, ry] of [[220, 120, 120, 34], [580, 90, 150, 40], [1020, 130, 140, 36], [1340, 105, 110, 32]]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 55, cy - 16, rx * 0.6, ry * 0.75, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Dark-blue modern city skyline silhouette
  ctx.fillStyle = '#1e3a8a';
  const towers = [
    [40, 150, 68], [116, 220, 74], [198, 175, 62], [272, 260, 82], [364, 195, 70],
    [450, 290, 86], [548, 210, 64], [626, 245, 78], [720, 310, 92], [826, 220, 74],
    [912, 268, 80], [1004, 190, 66], [1082, 285, 84], [1180, 225, 74], [1268, 255, 88], [1370, 185, 92],
  ];
  for (const [tx, th, tw] of towers) {
    ctx.fillRect(tx, H - th, tw, th);
    ctx.fillStyle = 'rgba(254,240,138,0.45)';
    for (let wy = H - th + 16; wy < H - 22; wy += 24) {
      for (let wx = tx + 10; wx < tx + tw - 12; wx += 18) ctx.fillRect(wx, wy, 8, 12);
    }
    ctx.fillStyle = '#1e3a8a';
  }
  // White sweeping suspension-bridge / wave arch lines across skyline!
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, H - 90);
  ctx.bezierCurveTo(380, H - 310, 740, H - 60, 1120, H - 280);
  ctx.quadraticCurveTo(1340, H - 360, W, H - 140);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, H - 60);
  ctx.bezierCurveTo(420, H - 250, 780, H - 30, 1160, H - 220);
  ctx.quadraticCurveTo(1360, H - 300, W, H - 100);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

function makePlaidTableclothTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  // Iconic City Inn Restaurant yellow-and-green plaid tablecloths!
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(22,128,61,0.34)';
  for (let i = 0; i < S; i += 32) {
    ctx.fillRect(i, 0, 12, S);
    ctx.fillRect(0, i, S, 12);
  }
  ctx.fillStyle = 'rgba(202,138,4,0.32)';
  for (let i = 16; i < S; i += 32) {
    ctx.fillRect(i, 0, 4, S);
    ctx.fillRect(0, i, S, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makePoolDeckStripedTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(4191);
  // Exact City Inn Rooftop Pool Deck: light-beige square tiles inlaid with charcoal/black linear stripes!
  ctx.fillStyle = '#e5dccb';
  ctx.fillRect(0, 0, S, S);
  const step = 64;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const v = Math.round((rnd() - 0.5) * 10);
      ctx.fillStyle = `rgb(${228 + v},${219 + v},${203 + v})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  ctx.fillStyle = '#262b32';
  ctx.fillRect(0, 0, S, 20);
  ctx.fillRect(0, 256, S, 20);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeGreekKeyCurtainTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, S, S);
  // Vertical fabric pleat shading + Greek-key border stripe
  for (let x = 0; x < S; x += 24) {
    const g = ctx.createLinearGradient(x, 0, x + 24, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.04)');
    g.addColorStop(1, 'rgba(0,0,0,0.24)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 24, S);
  }
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 5;
  for (let y = 16; y < S; y += 32) {
    ctx.strokeRect(12, y, 20, 20);
    ctx.strokeRect(S - 32, y, 20, 20);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeHotelSignTex({ title, subtitle = '', bg = '#0f2940', fg = '#ffffff', accent = '#facc15', w = 768, h = 220 }) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = '800 48px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText(title, w * 0.5, subtitle ? h * 0.38 : h * 0.5, w - 48);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 26px "Segoe UI", "Noto Sans Bengali", sans-serif';
    ctx.fillText(subtitle, w * 0.5, h * 0.74, w - 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

export function buildKhulnaCityInn(parent, m, renderer = null, waterHub = null, sceneRef = null) {
  const root = new THREE.Group();
  root.name = 'HotelCityInnKhulna_1to1';
  root.position.set(CX, 0, CZ);
  root.rotation.y = ROT_Y;
  parent.add(root);

  const exteriorStatic = new THREE.Group();
  exteriorStatic.name = 'CityInn_ExteriorStatic';
  const forecourtStatic = new THREE.Group();
  forecourtStatic.name = 'CityInn_ForecourtStatic';
  const stairwellStatic = new THREE.Group();
  stairwellStatic.name = 'CityInn_StairwellStatic';
  const dynamicG = new THREE.Group();
  dynamicG.name = 'CityInn_Dynamic';
  root.add(forecourtStatic, exteriorStatic, stairwellStatic, dynamicG);

  // Per-floor cullable interior groups (0=GF, 1=2F, 2=3F, 3=5F, 4=8F+Pool, 5=RF Sky Lounge)
  const floorGroups = CITY_INN_STOPS.map((st, idx) => {
    const fg = new THREE.Group();
    fg.name = `CityInn_Floor_${st.code}_${idx}`;
    root.add(fg);
    return fg;
  });

  // World-space GLB furniture & foliage batcher (parented to `parent`, NOT rotated `root`)
  const tripoBatch = createTripoFoliageBatcher(parent);
  const addLocalGLB = (url, lx, ly, lz, h, localRotY = 0, opts = {}) => {
    const wPos = cityInnLocalToWorld(lx, ly, lz, new THREE.Vector3());
    tripoBatch.add(url, wPos.x, wPos.y, wPos.z, h, ROT_Y + localRotY, { castShadow: false, maxDist: 62, ...opts });
  };

  const texLoader = new THREE.TextureLoader();
  const maxAniso = Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 12);
  const archLightPool = getSharedArchPointLights(sceneRef || parent);

  const localColliders = []; // { minX, maxX, minZ, maxZ, minY, maxY }
  const interactiveDoors = [];
  const seats = [];
  const nightGlowMats = [];
  const pbrMats = [];

  const addLocalSolidBox = (targetG, minX, maxX, minZ, maxZ, minY, maxY, mat, opts = {}) => {
    box(
      targetG,
      [maxX - minX, maxY - minY, maxZ - minZ],
      [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
      mat,
      opts,
    );
    localColliders.push({ minX, maxX, minZ, maxZ, minY, maxY });
  };

  const addLocalSeat = (lx, ly, lz, localYaw, label) => {
    const w = cityInnLocalToWorld(lx, ly, lz, new THREE.Vector3());
    seats.push({ x: w.x, y: ly, z: w.z, yaw: ROT_Y + localYaw, label });
  };

  // =========================================================================
  // 1. REAL 2K PHOTO PBR MATERIAL LIBRARY (MATCHING HOTEL CASTLE SALAM BAR!)
  // =========================================================================
  const createPhotoPBR = (url, {
    color = 0xffffff,
    roughness = 0.68,
    metalness = 0.05,
    envMapIntensity = 0.55,
    pbrStrength = 1.9,
    normalScale = 0.54,
    rainWet = false,
    rainTag = 'ci_wet',
  } = {}) => {
    const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity });
    const tex = texLoader.load(url, (loadedTex) => {
      attachDerivedPBRMaps(mat, loadedTex, { strength: pbrStrength, roughBase: roughness, normalScale, size: 512 });
      mat.needsUpdate = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAniso;
    mat.map = tex;
    if (rainWet) applyRainWetSurfaceShader(mat, { darkScale: 0.60, puddleBias: 0.14, maxSpecularWet: 0.72, cacheTag: rainTag });
    pbrMats.push(mat);
    return mat;
  };

  const acpTex = makeCityInnAcpPanelTex();
  const acpWhiteMat = new THREE.MeshStandardMaterial({
    map: acpTex, color: 0xfaf8f4, roughness: 0.36, metalness: 0.16, envMapIntensity: 0.78,
  });
  attachDerivedPBRMaps(acpWhiteMat, acpTex, { strength: 1.4, roughBase: 0.36, normalScale: 0.38, size: 512 });
  pbrMats.push(acpWhiteMat);

  const acpCharcoalMat = new THREE.MeshStandardMaterial({
    map: acpTex, color: 0x262c34, roughness: 0.34, metalness: 0.28, envMapIntensity: 0.86,
  });
  attachDerivedPBRMaps(acpCharcoalMat, acpTex, { strength: 1.5, roughBase: 0.34, normalScale: 0.42, size: 512 });
  pbrMats.push(acpCharcoalMat);

  const creamMarbleMat = createPhotoPBR('./assets/castle_salam/textures/cream_porcelain_marble.webp', {
    color: 0xfbf9f4, roughness: 0.18, metalness: 0.06, envMapIntensity: 0.94, pbrStrength: 1.3, normalScale: 0.32,
  });
  const emperadorMarbleMat = createPhotoPBR('./assets/castle_salam/textures/emperador_lobby_marble.webp', {
    color: 0xeae2d8, roughness: 0.20, metalness: 0.08, envMapIntensity: 0.90, pbrStrength: 1.5, normalScale: 0.38,
  });
  const forecourtPaverMat = createPhotoPBR('./assets/commerce_college/textures/khulna_wall_plaster.webp', {
    color: 0xc8c5be, roughness: 0.78, metalness: 0.03, envMapIntensity: 0.42, pbrStrength: 1.9, normalScale: 0.56, rainWet: true, rainTag: 'ci_forecourt',
  });
  const travertineStoneMat = createPhotoPBR('./assets/castle_salam/textures/travertine_ledger_stone.webp', {
    color: 0xd9a878, roughness: 0.68, metalness: 0.04, envMapIntensity: 0.44, pbrStrength: 2.4, normalScale: 0.78,
  });
  const poolMosaicMat = createPhotoPBR('./assets/castle_salam/textures/teal_pool_mosaic.webp', {
    color: 0x72c8f4, roughness: 0.16, metalness: 0.12, envMapIntensity: 0.96, pbrStrength: 2.0, normalScale: 0.58,
  });
  poolMosaicMat.emissive.setHex(0x0b5274);
  poolMosaicMat.emissiveIntensity = 0.42;
  const poolBorderMat = createPhotoPBR('./assets/castle_salam/textures/teal_pool_mosaic.webp', {
    color: 0x1d4ed8, roughness: 0.18, metalness: 0.14, envMapIntensity: 0.96, pbrStrength: 2.0, normalScale: 0.58,
  });
  const woodWalnutMat = createPhotoPBR('./assets/castle_salam/textures/walnut_hardwood_planks.webp', {
    color: 0xc9966b, roughness: 0.40, metalness: 0.08, envMapIntensity: 0.62, pbrStrength: 1.8, normalScale: 0.50,
  });
  woodWalnutMat.emissive.setHex(0x281509);
  woodWalnutMat.emissiveIntensity = 0.18;

  const leatherCaramelMat = createPhotoPBR('./assets/castle_salam/textures/caramel_quilted_leather.webp', {
    color: 0xe6c8a8, roughness: 0.48, metalness: 0.04, envMapIntensity: 0.56, pbrStrength: 2.0, normalScale: 0.62,
  });
  const interiorPlasterMat = createPhotoPBR('./assets/commerce_college/textures/khulna_wall_plaster.webp', {
    color: 0xf8f4ec, roughness: 0.64, metalness: 0.02, envMapIntensity: 0.42, pbrStrength: 1.5, normalScale: 0.36,
  });
  const darkGraniteMat = createPhotoPBR('./assets/commerce_college/textures/pioneer_slate_tiles.webp', {
    color: 0x7c8490, roughness: 0.34, metalness: 0.10, envMapIntensity: 0.78, pbrStrength: 1.7, normalScale: 0.46,
  });
  const sideLaneConcreteMat = new THREE.MeshStandardMaterial({
    color: 0xa6a198, roughness: 0.80, metalness: 0.03, envMapIntensity: 0.38,
  });
  pbrMats.push(sideLaneConcreteMat);

  const poolDeckTex = makePoolDeckStripedTex();
  const poolDeckMat = new THREE.MeshStandardMaterial({ map: poolDeckTex, roughness: 0.58, metalness: 0.04, envMapIntensity: 0.52 });
  attachDerivedPBRMaps(poolDeckMat, poolDeckTex, { strength: 1.9, roughBase: 0.58, normalScale: 0.54, size: 512 });
  pbrMats.push(poolDeckMat);

  const curtainGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x071019,
    roughness: 0.04,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.90,
    envMapIntensity: 2.15,
  });
  const gymRubberMat = new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.86, metalness: 0.04 });
  const saunaCedarMat = new THREE.MeshStandardMaterial({ color: 0xc27c44, roughness: 0.62, metalness: 0.03 });
  const tealPostMat = new THREE.MeshStandardMaterial({ color: 0x2a7b88, roughness: 0.44, metalness: 0.52 });
  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbe5f8,
    roughness: 0.05,
    metalness: 0.10,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.34,
    envMapIntensity: 1.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.12, metalness: 0.94, envMapIntensity: 1.35 });
  const mirrorGoldMat = new THREE.MeshStandardMaterial({ color: 0xecc054, roughness: 0.14, metalness: 0.92, envMapIntensity: 1.38 });
  const darkMetalMat = m.darkMetal || new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.36, metalness: 0.72, envMapIntensity: 0.84 });
  const orangeFenceMat = new THREE.MeshStandardMaterial({ color: 0xd85c27, roughness: 0.44, metalness: 0.46, envMapIntensity: 0.65 });
  const cityGreenMat = new THREE.MeshStandardMaterial({ color: 0x0f7640, roughness: 0.42, metalness: 0.18 });
  const ceilingWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfcfaf5, emissive: 0x26221c, emissiveIntensity: 0.22, roughness: 0.78,
  });
  const aquaLedMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 1.55, roughness: 0.16,
  });
  const acWhiteMat = new THREE.MeshStandardMaterial({ color: 0xeaecee, roughness: 0.38, metalness: 0.22 });
  const loungeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.48, metalness: 0.06 });
  const vineGreenMat = new THREE.MeshStandardMaterial({ color: 0x2d7a36, roughness: 0.84 });
  const carpetRoyalMat = new THREE.MeshStandardMaterial({ color: 0x7c1d2c, roughness: 0.90, metalness: 0.02 });
  const towelTealMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.86 });
  const porcelainWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.18, metalness: 0.05 });
  const plaidClothMat = new THREE.MeshStandardMaterial({ map: makePlaidTableclothTex(), roughness: 0.84 });
  const curtainFabricMat = new THREE.MeshStandardMaterial({ map: makeGreekKeyCurtainTex(), roughness: 0.88, side: THREE.DoubleSide });
  const skylineMuralTex = makeRestaurantSkylineMuralTex();
  const skylineMuralMat = new THREE.MeshStandardMaterial({
    map: skylineMuralTex, emissive: 0xffffff, emissiveMap: skylineMuralTex, emissiveIntensity: 0.22, roughness: 0.42,
  });
  const skyDomeMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.72, roughness: 0.22,
  });
  const warmCoveMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc, emissive: 0xffd278, emissiveIntensity: 1.25, roughness: 0.18,
  });
  const coolLedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfffaf0, emissiveIntensity: 1.10, roughness: 0.18,
  });
  nightGlowMats.push(warmCoveMat);

  // Helper: Builds a walkable floor slab cleanly excluding BOTH Elevator Shaft & Stairwell Core!
  const addFloorSlabWithCutouts = (targetG, zMin, zMax, floorY, topMat, addCeilingBelow = true, uvScale = 2.0) => {
    const t = 0.18;
    const cy = floorY - t * 0.5;
    // Split into 4 clean rectangular quadrants around Core Hole: lx ∈ [-1.55, +5.45], lz ∈ [-2.55, +1.85]
    const quads = [
      [-HALF_W + 0.18, LIFT_X0, zMin, zMax],             // Full West/NE Wing (left of elevator)
      [STAIR_X1, HALF_W - 0.18, zMin, zMax],             // Full East/SW Wing (right of stairwell)
      [LIFT_X0, STAIR_X1, STAIR_Z1, zMax],               // Front Foyer Strip (+Z of vertical core)
      [LIFT_X0, STAIR_X1, zMin, STAIR_Z0],               // Rear Strip (-Z of vertical core)
      [LIFT_X1, STAIR_X0, STAIR_Z0, STAIR_Z1],           // Narrow mullion strip between elevator & stairs
      [LIFT_X0, LIFT_X1, LIFT_Z1, STAIR_Z1],             // Landing strip right in front of lift doors!
    ];
    for (const [x0, x1, zz0, zz1] of quads) {
      if (x1 - x0 < 0.05 || zz1 - zz0 < 0.05) continue;
      box(targetG, [x1 - x0, t, zz1 - zz0], [(x0 + x1) * 0.5, cy, (zz0 + zz1) * 0.5], topMat, { uvScale, castShadow: false });
      if (addCeilingBelow) {
        box(targetG, [x1 - x0, 0.06, zz1 - zz0], [(x0 + x1) * 0.5, floorY - t - 0.04, (zz0 + zz1) * 0.5], ceilingWhiteMat, { castShadow: false });
      }
    }
  };

  // Helper: Add interactive hinged interior wooden/glass door
  const addLocalHingedDoor = ({
    lx, ly, lz, width, height, axis = 'X', swingSign = 1, mat = woodWalnutMat, label = 'Door', startOpen = false, minY = 0,
  }) => {
    const absW = Math.abs(width);
    const wSign = width >= 0 ? 1 : -1;
    const piv = new THREE.Group();
    piv.position.set(lx, ly, lz);
    const g = new THREE.Group();
    if (axis === 'X') {
      box(g, [absW, height, 0.07], [width * 0.5, height * 0.5, 0], mat);
      box(g, [0.05, 0.22, 0.11], [wSign * Math.max(0.14, absW - 0.14), 1.05, 0], mirrorGoldMat);
    } else {
      box(g, [0.07, height, absW], [0, height * 0.5, width * 0.5], mat);
      box(g, [0.11, 0.22, 0.05], [0, 1.05, wSign * Math.max(0.14, absW - 0.14)], mirrorGoldMat);
    }
    mergeStaticMeshes(g);
    piv.add(g);
    const openAngle = swingSign * Math.PI * 0.48;
    if (startOpen) piv.rotation.y = openAngle;
    dynamicG.add(piv);
    const dcx = axis === 'X' ? lx + width * 0.5 : lx;
    const dcz = axis === 'Z' ? lz + width * 0.5 : lz;
    interactiveDoors.push({
      kind: 'door',
      label,
      pivot: piv,
      lx: dcx,
      lz: dcz,
      open: startOpen,
      angle: startOpen ? openAngle : 0,
      openAngle,
      collider: axis === 'X'
        ? { minX: Math.min(lx, lx + width), maxX: Math.max(lx, lx + width), minZ: lz - 0.16, maxZ: lz + 0.16, minY, maxY: minY + height + 0.2 }
        : { minX: lx - 0.16, maxX: lx + 0.16, minZ: Math.min(lz, lz + width), maxZ: Math.max(lz, lz + width), minY, maxY: minY + height + 0.2 },
    });
  };

  // =========================================================================
  // 2. FORECOURT LAY-BY, NE SIDE LANE, SCULPTURE & ORANGE BOUGAINVILLEA FENCE
  // =========================================================================
  {
    // Paved Majid Sarani arrival lay-by & seamless sidewalk transition wings (kissing Majid Sarani curb at lz = +18.8!)
    box(forecourtStatic, [31.0, 0.14, 11.2], [-0.5, 0.04, 13.4], forecourtPaverMat, { castShadow: false, uvScale: 2.4 });
    // Seamless concrete footpath transition shoulders bridging Majid Sarani red-white hex sidewalks cleanly into forecourt!
    box(forecourtStatic, [6.5, 0.22, 3.0], [-18.2, 0.11, 17.3], sideLaneConcreteMat, { castShadow: false });
    box(forecourtStatic, [6.5, 0.22, 3.0], [17.8, 0.11, 17.3], sideLaneConcreteMat, { castShadow: false });
    // Crisp white concrete roadside curb along Majid Sarani edge (leaving wide 14m center driveway flush!)
    box(forecourtStatic, [7.2, 0.20, 0.30], [-12.0, 0.10, 18.75], acpWhiteMat, { castShadow: false });
    box(forecourtStatic, [6.4, 0.20, 0.30], [10.6, 0.10, 18.75], acpWhiteMat, { castShadow: false });
    // Subtle angled parking bay lines on forecourt lay-by (open for player vehicles!)
    for (const px of [-5.8, -2.4, 1.0, 4.4]) {
      box(forecourtStatic, [0.10, 0.015, 4.2], [px, 0.118, 15.6], acpWhiteMat, { castShadow: false });
    }
    // NE Side Lane sunlit concrete approach along left side of Hotel City Inn (`lx = -18.8 .. -12.2, lz = -18.5 .. +18.5`)
    box(forecourtStatic, [6.8, 0.08, 37.5], [-15.6, 0.02, 0.0], sideLaneConcreteMat, { castShadow: false });

    // Iconic Orange/Terracotta Metal Diagonal-Lattice Planter Fence along NE Side Lane (1.5m OUTSIDE building wall — ZERO lobby clipping!)
    {
      const fx = -13.70;
      addLocalSolidBox(exteriorStatic, fx - 0.26, fx + 0.26, -17.5, 11.8, 0, 0.65, travertineStoneMat);
      box(exteriorStatic, [0.10, 0.08, 29.2], [fx, 1.56, -2.85], orangeFenceMat, { castShadow: false });
      box(exteriorStatic, [0.10, 0.08, 29.2], [fx, 0.72, -2.85], orangeFenceMat, { castShadow: false });
      for (let fz = -17.2; fz <= 11.4; fz += 1.45) {
        box(exteriorStatic, [0.06, 0.90, 0.06], [fx, 1.14, fz], orangeFenceMat, { castShadow: false });
        if (fz < 10.5) {
          rodBetween(exteriorStatic, [fx, 0.74, fz], [fx, 1.54, fz + 1.45], 0.020, orangeFenceMat, 5);
          rodBetween(exteriorStatic, [fx, 1.54, fz], [fx, 0.74, fz + 1.45], 0.020, orangeFenceMat, 5);
        }
      }
      localColliders.push({ minX: fx - 0.28, maxX: fx + 0.28, minZ: -17.5, maxZ: 11.8, minY: 0, maxY: 1.7 });
      // Lush pink/magenta bougainvillea & tropical palms lining the OUTER side of the NE orange planter fence (1.6m clear of interior walls!)
      for (const bz of [10.4, 6.2, 1.8, -3.5, -9.0, -14.5]) {
        addLocalGLB(GLB_BOUGAINVILLEA_URL, fx - 0.18, 0.65, bz, 1.48, bz * 0.4, { maxDist: 95 });
      }
      for (const pz of [8.2, -1.0, -11.8]) {
        addLocalGLB(GLB_PALM_URL, fx - 0.42, 0.06, pz, 2.35, pz * 0.5, { maxDist: 95 });
      }
    }

    // Iconic Brushed Stainless-Steel Abstract Starburst / Interlocking-Cube Forecourt Sculpture (exact final_step_89.png!)
    {
      const sx = -4.2, sz = 11.4;
      addLocalSolidBox(exteriorStatic, sx - 0.85, sx + 0.85, sz - 0.85, sz + 0.85, 0.08, 0.78, darkGraniteMat);
      // Warm architectural uplight collar washing the stainless sculpture!
      box(exteriorStatic, [1.56, 0.04, 1.56], [sx, 0.80, sz], warmCoveMat, { castShadow: false });
      const scG = new THREE.Group();
      scG.position.set(sx, 1.88, sz);
      for (const [rx, ry, rz] of [[0.45, 0.30, 0.65], [-0.50, 0.85, 0.35], [0.25, -0.55, 0.78]]) {
        const frame = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.068, 8, 4), chromeMat);
        frame.rotation.set(rx, ry, rz);
        scG.add(frame);
      }
      const coreOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mirrorGoldMat);
      scG.add(coreOrb);
      exteriorStatic.add(scG);
    }

    // Flanking Silver Collapsible / Accordion Metal Security Gates along Portico Sides (exact final_step_89.png!)
    for (const [gx0, gx1] of [[-11.8, -7.2], [5.8, 11.6]]) {
      const gw = gx1 - gx0, gcx = (gx0 + gx1) * 0.5;
      box(exteriorStatic, [gw, 0.06, 0.08], [gcx, 1.32, 11.95], chromeMat, { castShadow: false });
      box(exteriorStatic, [gw, 0.06, 0.08], [gcx, 0.14, 11.95], chromeMat, { castShadow: false });
      for (let bx = gx0; bx <= gx1; bx += 0.28) {
        box(exteriorStatic, [0.025, 1.22, 0.03], [bx, 0.73, 11.95], chromeMat, { castShadow: false });
      }
      localColliders.push({ minX: gx0, maxX: gx1, minZ: 11.8, maxZ: 12.1, minY: 0, maxY: 1.4 });
    }

    // Street Utility Pole & Small White "HOTEL RESTAURANT · City Inn" Pole Sign cleanly framing NE Corner on Majid Sarani!
    cylinder(exteriorStatic, 0.13, 0.18, 8.8, [-14.8, 4.4, 18.4], darkMetalMat, 8);
    rodBetween(exteriorStatic, [-14.8, 8.2, 18.4], [-14.8, 8.65, 20.1], 0.045, chromeMat, 6);
    box(exteriorStatic, [0.34, 0.12, 0.65], [-14.8, 8.68, 20.25], darkMetalMat, { castShadow: false });
    box(exteriorStatic, [0.24, 0.04, 0.45], [-14.8, 8.60, 20.25], warmCoveMat, { castShadow: false });
    const poleSignMat = new THREE.MeshStandardMaterial({
      map: makeHotelSignTex({ title: 'City Inn Ltd.', subtitle: 'HOTEL · RESTAURANT · RESORT', bg: '#ffffff', fg: '#b91c1c', accent: '#15803d', w: 512, h: 192 }),
      roughness: 0.36,
    });
    const poleSign = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.64, 0.08), poleSignMat);
    poleSign.position.set(-13.8, 3.65, 18.4);
    dynamicG.add(poleSign);

    // Planted Ixora median greenery + slim teal-steel median posts directly across Majid Sarani (exact final_step_89.png foreground!)
    box(forecourtStatic, [22.0, 0.16, 1.25], [-0.5, 0.08, 25.4], sideLaneConcreteMat, { castShadow: false });
    for (const mx of [-8.0, -3.2, 2.5, 7.5]) {
      addLocalGLB(GLB_IXORA_URL, mx, 0.14, 25.4, 1.12, mx * 0.6, { maxDist: 90 });
    }
    for (const px of [-5.6, -0.35, 5.0]) {
      cylinder(exteriorStatic, 0.035, 0.038, 0.86, [px, 0.56, 25.4], tealPostMat, 8);
    }
  }

  // =========================================================================
  // 3. ICONIC 1:1 EXTERIOR ARCHITECTURE (10-LEVEL SILHOUETTE — ZERO Z-FIGHTING!)
  // =========================================================================
  {
    // --- A) GROUND FLOOR ARRIVAL PORTICO (y = 0.08..4.60) ---
    // Wide Black Granite Entrance Steps ascending 0.08 -> GF_Y (0.60) + Brushed Stainless Handrails & Marble Planters!
    box(exteriorStatic, [14.6, 0.13, 2.2], [-0.4, 0.145, 10.6], darkGraniteMat, { uvScale: 2.0 });
    box(exteriorStatic, [14.4, 0.13, 1.65], [-0.4, 0.275, 10.25], darkGraniteMat, { uvScale: 2.0 });
    box(exteriorStatic, [14.2, 0.13, 1.10], [-0.4, 0.405, 9.95], darkGraniteMat, { uvScale: 2.0 });
    box(exteriorStatic, [14.0, 0.13, 0.58], [-0.4, 0.535, 9.70], darkGraniteMat, { uvScale: 2.0 });
    // Sleek stainless-steel arrival handrails & flanking black-gold marble urn planters
    for (const rx of [-6.9, 6.1]) {
      cylinder(exteriorStatic, 0.032, 0.032, 0.92, [rx, 0.56, 11.45], chromeMat, 8);
      cylinder(exteriorStatic, 0.032, 0.032, 0.92, [rx, 1.05, 9.55], chromeMat, 8);
      rodBetween(exteriorStatic, [rx, 1.00, 11.45], [rx, 1.48, 9.55], 0.032, chromeMat, 8);
    }
    for (const [px, pz] of [[-2.6, 9.25], [2.6, 9.25]]) {
      box(exteriorStatic, [0.76, 0.72, 0.76], [px, GF_Y + 0.36, pz], emperadorMarbleMat);
      box(exteriorStatic, [0.82, 0.07, 0.82], [px, GF_Y + 0.74, pz], mirrorGoldMat);
      addLocalGLB(GLB_PALM_URL, px, GF_Y + 0.74, pz, 1.65, px * 0.8, { maxDist: 68 });
    }
    // Luxury Brass & Velvet Bellboy Luggage Trolley parked neatly under left portico bay!
    {
      const tx = -8.2, tz = 10.2;
      box(exteriorStatic, [1.15, 0.12, 0.68], [tx, GF_Y + 0.18, tz], carpetRoyalMat);
      box(exteriorStatic, [1.22, 0.05, 0.74], [tx, GF_Y + 0.12, tz], mirrorGoldMat);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.028, 8, 18, Math.PI), mirrorGoldMat);
      arch.position.set(tx, GF_Y + 1.48, tz);
      exteriorStatic.add(arch);
      cylinder(exteriorStatic, 0.028, 0.028, 1.32, [tx - 0.54, GF_Y + 0.84, tz], mirrorGoldMat, 8);
      cylinder(exteriorStatic, 0.028, 0.028, 1.32, [tx + 0.54, GF_Y + 0.84, tz], mirrorGoldMat, 8);
    }
    // Raised Ground Floor Plinth Base
    box(exteriorStatic, [24.4, GF_Y, 28.0], [0, GF_Y * 0.5, -4.5], darkGraniteMat, { uvScale: 2.4 });

    // 4 Tall Cylindrical Dark-Gunmetal Stainless Portico Columns w/ Chrome Accent Rings on dark granite plinths (exact final_step_89.png!)
    for (const px of [-10.8, -5.2, 2.4, 10.6]) {
      addLocalSolidBox(exteriorStatic, px - 0.42, px + 0.42, 11.05, 11.88, 0.08, 0.72, darkGraniteMat);
      cylinder(exteriorStatic, 0.30, 0.32, 3.92, [px, 2.66, 11.46], darkMetalMat, 14);
      cylinder(exteriorStatic, 0.335, 0.335, 0.09, [px, 0.78, 11.46], chromeMat, 14);
      cylinder(exteriorStatic, 0.335, 0.335, 0.09, [px, 4.38, 11.46], chromeMat, 14);
      localColliders.push({ minX: px - 0.36, maxX: px + 0.36, minZ: 11.10, maxZ: 11.82, minY: 0, maxY: 4.6 });
    }
    // Flat Crisp White Cantilevered Portico Soffit (y = 4.52) w/ Surface-Mounted Black Cylindrical LED Downlights!
    box(exteriorStatic, [24.8, 0.18, 4.4], [0, 4.52, 10.25], acpWhiteMat);
    for (const lx of [-9.5, -5.8, -2.0, 1.8, 5.6, 9.4]) {
      for (const lz of [9.6, 11.3]) {
        cylinder(exteriorStatic, 0.11, 0.11, 0.12, [lx, 4.38, lz], darkMetalMat, 8);
        cylinder(exteriorStatic, 0.08, 0.08, 0.04, [lx, 4.31, lz], warmCoveMat, 8);
      }
    }
    // Suspended Green-and-Gold Circular City Inn Logo Disc under NE Portico Soffit (100% upright facing Majid Sarani!)
    const logoDiscTex = makeCityInnLogoDiscTex();
    const discMat = new THREE.MeshStandardMaterial({
      map: logoDiscTex, emissive: 0xffffff, emissiveMap: logoDiscTex, emissiveIntensity: 0.48, roughness: 0.24,
    });
    const logoDiscG = new THREE.Group();
    logoDiscG.position.set(-10.2, 3.42, 11.95);
    const discRim = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.14, 28, 1, true), mirrorGoldMat);
    discRim.rotation.x = Math.PI * 0.5;
    const discFront = new THREE.Mesh(new THREE.CircleGeometry(0.87, 28), discMat);
    discFront.position.z = 0.075;
    const discBack = new THREE.Mesh(new THREE.CircleGeometry(0.87, 28), discMat);
    discBack.position.z = -0.075;
    discBack.rotation.y = Math.PI;
    logoDiscG.add(discRim, discFront, discBack);
    dynamicG.add(logoDiscG);
    rodBetween(exteriorStatic, [-10.2, 4.44, 11.95], [-10.2, 4.28, 11.95], 0.03, chromeMat, 6);
    // Warm recessed golden-amber soffit accent ribbon matching final_step_89.png lobby ceiling glow!
    box(exteriorStatic, [17.8, 0.06, 0.16], [-0.4, 4.40, 9.05], warmCoveMat, { castShadow: false });

    // Ground Floor Recessed Glass Lobby Entrance Wall (lz = 8.4) + Illuminated Transom Plaque + Openable Double Glass Lobby Doors!
    addLocalSolidBox(exteriorStatic, -HALF_W, -2.0, 8.20, 8.55, GF_Y, F2_Y, curtainGlassMat);
    addLocalSolidBox(exteriorStatic, 2.0, HALF_W, 8.20, 8.55, GF_Y, F2_Y, curtainGlassMat);
    box(exteriorStatic, [4.1, 1.15, 0.30], [0, F2_Y - 0.58, 8.38], acpCharcoalMat);
    const doorTransomTex = makeHotelSignTex({ title: 'HOTEL CITY INN LTD.', subtitle: 'B-1 MAJID SARANI · KHULNA · WELCOME', bg: '#0c4a2e', fg: '#ffffff', accent: '#facc15', w: 768, h: 192 });
    const doorTransom = new THREE.Mesh(
      new THREE.PlaneGeometry(3.75, 0.84),
      new THREE.MeshStandardMaterial({ map: doorTransomTex, emissive: 0xffffff, emissiveMap: doorTransomTex, emissiveIntensity: 0.62, roughness: 0.24 }),
    );
    doorTransom.position.set(0, F2_Y - 0.56, 8.55);
    dynamicG.add(doorTransom);
    // Double Glass Lobby Entrance Doors (starts OPEN so player walks straight into the grand lobby!)
    const makeGlassDoorLeaf = (hx, dir, w) => {
      const piv = new THREE.Group();
      piv.position.set(hx, GF_Y + 0.02, 8.38);
      const g = new THREE.Group();
      box(g, [w, 2.75, 0.06], [dir * w * 0.5, 1.38, 0], clearGlassMat);
      box(g, [w, 0.12, 0.08], [dir * w * 0.5, 2.70, 0], darkMetalMat);
      box(g, [w, 0.14, 0.08], [dir * w * 0.5, 0.07, 0], darkMetalMat);
      box(g, [0.06, 0.72, 0.12], [dir * (w - 0.16), 1.18, 0], chromeMat);
      mergeStaticMeshes(g);
      piv.add(g);
      dynamicG.add(piv);
      return piv;
    };
    const mainDoorL = makeGlassDoorLeaf(-1.95, 1, 1.90);
    const mainDoorR = makeGlassDoorLeaf(1.95, -1, 1.90);
    mainDoorL.rotation.y = -Math.PI * 0.48;
    mainDoorR.rotation.y = Math.PI * 0.48;
    interactiveDoors.push({
      kind: 'double_gate',
      label: 'Hotel City Inn Main Glass Lobby Doors',
      leftPivot: mainDoorL,
      rightPivot: mainDoorR,
      lx: 0,
      lz: 8.38,
      open: true,
      angle: 1,
      openAngle: Math.PI * 0.48,
      collider: { minX: -2.0, maxX: 2.0, minZ: 8.15, maxZ: 8.60, minY: GF_Y, maxY: F2_Y },
    });

    // --- B) ICONIC CANTILEVERED DOUBLE-HEIGHT DARK-GLASS PODIUM BOX (Levels 2-3: y = 4.60 .. 12.20, lz = +12.45!) ---
    {
      const pBot = F2_Y, pTop = F4_Y, pH = pTop - pBot, pMidY = (pBot + pTop) * 0.5;
      // Thick Crisp White ACP Outer Perimeter Frame around the NW Front Curtain Wall (exact final_step_89.png!)
      box(exteriorStatic, [25.0, 0.42, 0.58], [0, pBot + 0.18, Z_PODIUM], acpWhiteMat);
      box(exteriorStatic, [25.0, 0.42, 0.58], [0, pTop - 0.18, Z_PODIUM], acpWhiteMat);
      box(exteriorStatic, [0.54, pH, 0.58], [-HALF_W - 0.04, pMidY, Z_PODIUM], acpWhiteMat);
      box(exteriorStatic, [0.54, pH, 0.58], [HALF_W + 0.04, pMidY, Z_PODIUM], acpWhiteMat);
      // Dark architectural spandrel backing band concealing 3F slab edge behind reflective black podium glass!
      box(exteriorStatic, [23.8, 0.54, 0.18], [0, F3_Y - 0.06, Z_PODIUM - 0.22], acpCharcoalMat, { castShadow: false });
      // Crisp brushed-steel "City Inn Limited" architectural fascia lettering mounted along portico white soffit edge!
      const fasciaTex = makeHotelSignTex({ title: 'CITY INN LIMITED', subtitle: 'B-1 MAJID SARANI · KHULNA', bg: '#f5f3ee', fg: '#0c4a2e', accent: '#b45309', w: 1024, h: 160 });
      const fasciaSign = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 0.54),
        new THREE.MeshStandardMaterial({ map: fasciaTex, roughness: 0.30, metalness: 0.12 }),
      );
      fasciaSign.position.set(0.0, pBot + 0.18, Z_PODIUM + 0.305);
      dynamicG.add(fasciaSign);
      // Glossy Dark-Charcoal Reflective Curtain-Wall Glass across the Front Podium Box + Thin Black Aluminum Mullions!
      box(exteriorStatic, [23.8, pH - 0.80, 0.14], [0, pMidY, Z_PODIUM - 0.06], curtainGlassMat);
      localColliders.push({ minX: -HALF_W, maxX: HALF_W, minZ: Z_PODIUM - 0.25, maxZ: Z_PODIUM + 0.25, minY: pBot, maxY: pTop });
      // Crisp vertical & horizontal black curtain-wall mullions (exact 7x5 fine reflective grid from final_step_89.png!)
      for (let mx = -10.5; mx <= 10.6; mx += 3.0) {
        box(exteriorStatic, [0.07, pH - 0.72, 0.18], [mx, pMidY, Z_PODIUM + 0.02], darkMetalMat, { castShadow: false });
      }
      for (const my of [pBot + 1.52, pBot + 3.04, pBot + 4.56, pBot + 6.08]) {
        box(exteriorStatic, [23.8, 0.08, 0.18], [0, my, Z_PODIUM + 0.02], darkMetalMat, { castShadow: false });
      }

      // NE Side-Lane Podium Curtain Wall (`lx = -HALF_W`) — EXACT TRAPEZOID SLANTED WHITE ACP FRAME (final_step_89.png left!)
      // Top spans lz = -3.6 .. +12.45, bottom slopes forward from lz = +2.2 .. +12.45!
      const sideTrap = new THREE.Shape();
      sideTrap.moveTo(2.2, pBot + 0.12);
      sideTrap.lineTo(Z_PODIUM - 0.10, pBot + 0.12);
      sideTrap.lineTo(Z_PODIUM - 0.10, pTop - 0.12);
      sideTrap.lineTo(-3.4, pTop - 0.12);
      sideTrap.closePath();
      const sideGlassGeo = new THREE.ExtrudeGeometry(sideTrap, { depth: 0.16, bevelEnabled: false });
      sideGlassGeo.rotateY(-Math.PI * 0.5);
      const sideGlassMesh = new THREE.Mesh(sideGlassGeo, curtainGlassMat);
      sideGlassMesh.position.set(-HALF_W - 0.02, 0, 0);
      exteriorStatic.add(sideGlassMesh);
      // White ACP perimeter beams tracing the exact trapezoid borders (bottom horizontal, top horizontal, slanted SE diagonal!)
      box(exteriorStatic, [0.54, 0.44, 10.5], [-HALF_W - 0.06, pBot + 0.22, 7.3], acpWhiteMat);
      box(exteriorStatic, [0.54, 0.44, 16.0], [-HALF_W - 0.06, pTop - 0.22, 4.55], acpWhiteMat);
      rodBetween(exteriorStatic, [-HALF_W - 0.10, pBot + 0.22, 2.2], [-HALF_W - 0.10, pTop - 0.22, -3.4], 0.24, acpWhiteMat, 6);
      for (let mz = 3.2; mz <= 11.4; mz += 2.6) {
        box(exteriorStatic, [0.18, pH - 0.55, 0.07], [-HALF_W - 0.10, pMidY, mz], darkMetalMat, { castShadow: false });
      }
      for (const my of [pBot + 1.52, pBot + 3.04, pBot + 4.56, pBot + 6.08]) {
        const tH = (my - pBot) / pH;
        const zBackAtY = 2.2 + (-3.4 - 2.2) * tH;
        const spanZ = (Z_PODIUM - 0.2) - zBackAtY;
        box(exteriorStatic, [0.18, 0.075, spanZ], [-HALF_W - 0.10, my, (zBackAtY + Z_PODIUM - 0.2) * 0.5], darkMetalMat, { castShadow: false });
      }
      // Complementary solid charcoal-ACP triangle sealing the lower-back wedge beneath the slanted white beam (ZERO gap!)
      const sideSolidTri = new THREE.Shape();
      sideSolidTri.moveTo(-3.4, pBot);
      sideSolidTri.lineTo(2.3, pBot);
      sideSolidTri.lineTo(-3.4, pTop);
      sideSolidTri.closePath();
      const sideTriGeo = new THREE.ExtrudeGeometry(sideSolidTri, { depth: 0.24, bevelEnabled: false });
      sideTriGeo.rotateY(-Math.PI * 0.5);
      const sideTriMesh = new THREE.Mesh(sideTriGeo, acpCharcoalMat);
      sideTriMesh.position.set(-HALF_W + 0.06, 0, 0);
      exteriorStatic.add(sideTriMesh);
      // Solid interior backing behind podium glass along NE side wall for collision safety
      localColliders.push({ minX: -HALF_W - 0.25, maxX: -HALF_W + 0.25, minZ: Z_MID_SPLIT, maxZ: Z_PODIUM, minY: pBot, maxY: pTop });
    }

    // --- C) FULL-HEIGHT PERIMETER SHELLS (SW Right Wall, Rear SE Wing, NE Dark Charcoal Spine & Stacked AC Condenser Slot!) ---
    // SW Wall (`lx = +HALF_W`) — Front Tower (GF..RF) & Rear 8-Story Wing (GF..F8_Y)
    addLocalSolidBox(exteriorStatic, HALF_W - 0.32, HALF_W, Z_MID_SPLIT, Z_FRONT, GF_Y, RF_Y, acpWhiteMat, { uvScale: 3.2 });
    addLocalSolidBox(exteriorStatic, HALF_W - 0.32, HALF_W, Z_BACK, Z_MID_SPLIT, GF_Y, F8_Y, acpWhiteMat, { uvScale: 3.2 });
    // Rear SE Wall (`lz = Z_BACK = -18.5`) — 8 Stories (GF..F8_Y)
    addLocalSolidBox(exteriorStatic, -HALF_W, HALF_W, Z_BACK, Z_BACK + 0.32, GF_Y, F8_Y, acpWhiteMat, { uvScale: 3.2 });
    // NE Wall (`lx = -HALF_W`) — Rear 8-Story Wing (GF..F8_Y) & Upper Front Tower (F4_Y..RF_Y)
    addLocalSolidBox(exteriorStatic, -HALF_W, -HALF_W + 0.32, Z_BACK, Z_MID_SPLIT, GF_Y, F8_Y, acpWhiteMat, { uvScale: 3.2 });
    addLocalSolidBox(exteriorStatic, -HALF_W, -HALF_W + 0.32, Z_MID_SPLIT, Z_FRONT - 2.6, F4_Y, RF_Y, acpCharcoalMat, { uvScale: 2.8 });
    // NE Side Ground Floor Wall (`lz = -3.0 .. +8.4`)
    addLocalSolidBox(exteriorStatic, -HALF_W, -HALF_W + 0.32, Z_MID_SPLIT, 8.4, GF_Y, F2_Y, darkGraniteMat);
    // Front Tower Back Wall above 8F Pool Deck (`lz = -3.0`, `y = F8_Y .. RF_Y`, leaving wide 4.0m Pool Deck Exit west of elevator at lx = -6.0 .. -2.0!)
    addLocalSolidBox(exteriorStatic, -HALF_W, -6.0, Z_MID_SPLIT - 0.16, Z_MID_SPLIT + 0.16, F8_Y, RF_Y, acpWhiteMat, { uvScale: 3.0 });
    addLocalSolidBox(exteriorStatic, -2.0, HALF_W, Z_MID_SPLIT - 0.16, Z_MID_SPLIT + 0.16, F8_Y, RF_Y, acpWhiteMat, { uvScale: 3.0 });
    box(exteriorStatic, [4.1, RF_Y - (F8_Y + 2.46), 0.32], [-4.0, F8_Y + 2.46 + (RF_Y - F8_Y - 2.46) * 0.5, Z_MID_SPLIT], acpWhiteMat);
    // Sleek open-frame glass portal & crisp unclipped illuminated sign leading straight out onto the 8F Rooftop Pool Deck!
    box(exteriorStatic, [0.10, 2.46, 0.36], [-5.96, F8_Y + 1.23, Z_MID_SPLIT], darkMetalMat, { castShadow: false });
    box(exteriorStatic, [0.10, 2.46, 0.36], [-2.04, F8_Y + 1.23, Z_MID_SPLIT], darkMetalMat, { castShadow: false });
    box(exteriorStatic, [4.0, 0.10, 0.36], [-4.0, F8_Y + 2.44, Z_MID_SPLIT], darkMetalMat, { castShadow: false });
    const poolSignTex = makeHotelSignTex({ title: '8F ROOFTOP SWIMMING POOL', subtitle: 'POOL DECK · JACUZZI · OCULUS PAVILION', bg: '#0b2545', fg: '#ffffff', accent: '#38bdf8', w: 768, h: 176 });
    const poolDoorSignMat = new THREE.MeshStandardMaterial({
      map: poolSignTex, emissive: 0xffffff, emissiveMap: poolSignTex, emissiveIntensity: 0.65, roughness: 0.25,
    });
    const poolDoorSign = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 0.50), poolDoorSignMat);
    poolDoorSign.position.set(-4.0, F8_Y + 2.74, Z_MID_SPLIT + 0.19);
    dynamicG.add(poolDoorSign);

    // NE Facade Signature Dark Charcoal Vertical Cladding Spine + Recessed Stacked External Split-AC Units!
    box(exteriorStatic, [0.22, RF_Y - F2_Y, 4.2], [-HALF_W - 0.10, (F2_Y + RF_Y) * 0.5, -5.2], acpCharcoalMat, { uvScale: 2.4 });
    for (const acY of [F4_Y + 0.9, F5_Y + 0.9, F6_Y + 0.9, F7_Y + 0.9, F8_Y + 0.9, F9_Y + 0.9]) {
      box(exteriorStatic, [0.36, 0.58, 0.86], [-HALF_W - 0.24, acY, 1.4], acWhiteMat, { castShadow: false });
      cylinder(exteriorStatic, 0.18, 0.18, 0.05, [-HALF_W - 0.43, acY, 1.25], darkMetalMat, 8);
      if (acY < F8_Y) {
        box(exteriorStatic, [0.36, 0.58, 0.86], [-HALF_W - 0.24, acY, -5.2], acWhiteMat, { castShadow: false });
      }
    }
    // NE Side Rear-Wing White Grid Windows (Levels 4-7)
    for (const wy of [F4_Y, F5_Y, F6_Y, F7_Y]) {
      for (const wz of [-9.0, -12.6, -16.0]) {
        box(exteriorStatic, [0.12, 1.85, 2.1], [-HALF_W - 0.06, wy + 1.65, wz], curtainGlassMat);
        box(exteriorStatic, [0.16, 0.16, 2.24], [-HALF_W - 0.08, wy + 2.64, wz], acpWhiteMat, { castShadow: false });
      }
    }

    // --- D) ICONIC UPPER TOWER FRONT FACADE (Levels 4–9: y = 12.20 .. 32.60 — EXACT final_step_89.png!) ---
    const upperFloors = [F4_Y, F5_Y, F6_Y, F7_Y, F8_Y, F9_Y];
    const floorH = 3.40;

    // 1) SIGNATURE FULL-HEIGHT CYLINDRICAL WHITE CORNER COLUMN W/ SLIM DARK CHARCOAL FLOOR RING COLLARS (`lx = -11.75, lz = +11.65`)!
    cylinder(exteriorStatic, 0.58, 0.60, RF_Y - F4_Y + 2.55, [-11.75, (F4_Y + RF_Y + 2.55) * 0.5, 11.65], acpWhiteMat, 18);
    for (const fy of [...upperFloors, RF_Y]) {
      cylinder(exteriorStatic, 0.625, 0.625, 0.26, [-11.75, fy + 0.04, 11.65], acpCharcoalMat, 18);
    }

    // 2) 6 STACKED CONVEX CURVED DARK-GLASS CORNER BAYS (`lx = -11.4 .. -0.95` — 100% WATERTIGHT FUSED INTO BOTH PIERS!)
    //    Gentle 1.65m convex sweep (`R = 8.5m`, `arcHalf = 0.65 rad`) cleanly spanning from left cylindrical column into central white fin pier!
    const curveCx = -6.15, curveCz = 3.20, curveGlassR = 8.45, curveSlabR = 9.05;
    const arcHalf = 0.65; // 8.45 * sin(0.65) = 5.11m -> lx = [-11.26, -1.04] (ZERO gaps on left OR right!)
    // Side return seal strips behind left cylindrical column & right central fin pier so interior NEVER leaks!
    addLocalSolidBox(exteriorStatic, -HALF_W, -11.05, 8.80, 11.75, F4_Y, RF_Y, acpCharcoalMat);
    addLocalSolidBox(exteriorStatic, -1.25, 0.30, 8.80, Z_FRONT - 0.30, F4_Y, RF_Y, acpWhiteMat);
    for (const fy of upperFloors) {
      // Curved Dark Reflective Glass Curtain Arc (full height between floor & eyebrow — ZERO slivers!)
      const gGeo = new THREE.CylinderGeometry(curveGlassR, curveGlassR, floorH - 0.48, 22, 1, true, -arcHalf, arcHalf * 2);
      const gMesh = new THREE.Mesh(gGeo, curtainGlassMat);
      gMesh.position.set(curveCx, fy + (floorH - 0.48) * 0.5, curveCz);
      exteriorStatic.add(gMesh);
      // Curved dark backing shell behind glass strictly on non-walkable floors (4F, 6F, 9F) — 5F, 7F Gym & 8F Suites stay open panoramic!
      if (fy === F4_Y || fy === F6_Y || fy === F9_Y) {
        const bkGeo = new THREE.CylinderGeometry(curveGlassR - 0.14, curveGlassR - 0.14, floorH - 0.48, 18, 1, true, -arcHalf, arcHalf * 2);
        const bkMesh = new THREE.Mesh(bkGeo, acpCharcoalMat);
        bkMesh.position.set(curveCx, fy + (floorH - 0.48) * 0.5, curveCz);
        exteriorStatic.add(bkMesh);
      }
      // 7 Crisp Bright Silver-Aluminum Vertical Mullions tracing the convex curve (exact final_step_89.png gleam!)
      for (let mIdx = 0; mIdx <= 6; mIdx++) {
        const a = -arcHalf + (mIdx / 6) * (arcHalf * 2);
        const mx = curveCx + Math.sin(a) * (curveGlassR + 0.04);
        const mz = curveCz + Math.cos(a) * (curveGlassR + 0.04);
        box(exteriorStatic, [0.06, floorH - 0.48, 0.07], [mx, fy + (floorH - 0.48) * 0.5, mz], chromeMat, { castShadow: false });
      }
      // Sleek Projecting Curved White ACP Spandrel Eyebrow Band + Crisp Shadow Reveal Lip (exact final_step_89.png!)
      const spShape = new THREE.Shape();
      const segs = 20;
      const slabHalf = 0.68;
      for (let s = 0; s <= segs; s++) {
        const a = -slabHalf + (s / segs) * (slabHalf * 2);
        const px = Math.sin(a) * curveSlabR, py = Math.cos(a) * curveSlabR;
        if (s === 0) spShape.moveTo(px, py);
        else spShape.lineTo(px, py);
      }
      for (let s = segs; s >= 0; s--) {
        const a = -slabHalf + (s / segs) * (slabHalf * 2);
        spShape.lineTo(Math.sin(a) * (curveGlassR - 0.55), Math.cos(a) * (curveGlassR - 0.55));
      }
      spShape.closePath();
      const spGeo = new THREE.ExtrudeGeometry(spShape, { depth: 0.56, bevelEnabled: false });
      spGeo.rotateX(Math.PI * 0.5);
      const spMesh = new THREE.Mesh(spGeo, acpWhiteMat);
      spMesh.position.set(curveCx, fy + floorH + 0.04, curveCz);
      spMesh.castShadow = true;
      spMesh.receiveShadow = true;
      exteriorStatic.add(spMesh);
    }
    // Solid front safety collider tracing curved corner bay on walkable upper floors (5F, 7F, 8F)
    localColliders.push({ minX: -11.4, maxX: -1.0, minZ: 11.45, maxZ: 12.15, minY: F4_Y, maxY: RF_Y });

    // 3) CENTRAL WHITE VERTICAL STRUCTURAL FIN PIER (`lx = -1.2 .. +0.3`, projecting proud + rising spire-tall above Level 10 pergola!)
    addLocalSolidBox(exteriorStatic, -1.20, 0.30, Z_FRONT - 0.35, Z_FRONT + 0.65, F4_Y, RF_Y + 3.65, acpWhiteMat, { uvScale: 2.6 });

    // 4) SW RIGHT FRONT BAY (`lx = +0.30 .. +12.2`, Levels 4–9): Flat White ACP Pier Grid w/ 2 Tidy Columns of Dark Windows!
    for (const fy of upperFloors) {
      // Horizontal white ACP spandrel beam + crisp projecting sunshade ledge + 3 vertical piers framing 2 dark-glass windows per floor!
      box(exteriorStatic, [12.0, 1.15, 0.42], [6.25, fy + 0.55, Z_FRONT], acpWhiteMat, { uvScale: 2.4 });
      box(exteriorStatic, [12.1, 0.12, 0.62], [6.25, fy + 0.05, Z_FRONT + 0.14], acpWhiteMat, { castShadow: false });
      box(exteriorStatic, [1.20, floorH, 0.46], [5.95, fy + floorH * 0.5, Z_FRONT], acpWhiteMat, { uvScale: 2.4 });
      box(exteriorStatic, [1.45, floorH, 0.46], [11.55, fy + floorH * 0.5, Z_FRONT], acpWhiteMat, { uvScale: 2.4 });
      for (const [wx0, wx1] of [[0.30, 5.35], [6.55, 10.82]]) {
        const ww = wx1 - wx0, wcx = (wx0 + wx1) * 0.5;
        box(exteriorStatic, [ww, 2.25, 0.14], [wcx, fy + 2.22, Z_FRONT - 0.04], curtainGlassMat);
        if (fy === F4_Y || fy === F6_Y || fy === F9_Y) {
          box(exteriorStatic, [ww - 0.08, 2.20, 0.06], [wcx, fy + 2.22, Z_FRONT - 0.16], acpCharcoalMat, { castShadow: false });
        }
        // Subtle vertical center mullion
        box(exteriorStatic, [0.06, 2.25, 0.18], [wcx, fy + 2.22, Z_FRONT + 0.02], chromeMat, { castShadow: false });
      }
    }
    localColliders.push({ minX: 0.25, maxX: HALF_W, minZ: Z_FRONT - 0.25, maxZ: Z_FRONT + 0.25, minY: F4_Y, maxY: RF_Y });

    // --- E) LEVEL 10 CROWN: TRUE 1:1 OPEN-LEFT / SLATTED-RIGHT WHITE ROOFTOP PERGOLA + NE PARAPET "City Inn" SIGN (EXACT final_step_89.png!) ---
    // Pure modern white architectural roof crown matching final_step_89.png (left half open sky portal, right half 6 vertical slatted fins!)
    box(exteriorStatic, [13.0, 0.44, 0.62], [-5.8, RF_Y + 2.68, Z_FRONT + 0.28], acpWhiteMat);
    box(exteriorStatic, [13.0, 0.38, 0.54], [-5.8, RF_Y + 1.52, Z_FRONT + 0.24], acpWhiteMat);
    // Clean stepped white parapet crowning the SW right bay (NO bulky black front billboard — matches real Street View 1:1!)
    box(exteriorStatic, [12.2, 0.42, 0.58], [6.2, RF_Y + 1.05, Z_FRONT + 0.15], acpWhiteMat);
    box(exteriorStatic, [12.2, 0.34, 0.46], [6.2, RF_Y + 2.18, Z_FRONT + 0.08], acpWhiteMat);
    box(exteriorStatic, [1.20, 2.25, 0.46], [5.95, RF_Y + 1.12, Z_FRONT + 0.08], acpWhiteMat);
    box(exteriorStatic, [1.45, 2.25, 0.46], [11.55, RF_Y + 1.12, Z_FRONT + 0.08], acpWhiteMat);
    for (let s = 0; s < 6; s++) {
      const rx = -5.6 + s * 0.80;
      box(exteriorStatic, [0.22, 1.18, 0.50], [rx, RF_Y + 2.10, Z_FRONT + 0.24], acpWhiteMat);
      box(exteriorStatic, [0.20, 0.32, 3.6], [rx, RF_Y + 2.68, Z_FRONT - 1.45], acpWhiteMat);
    }
    // Illuminated 3D "City Inn" Rooftop Main Signboard atop NE Parapet facing Shib Bari More & Side Lane!
    const roofSignTex = makeCityInnRooftopSignTex();
    const roofSignMat = new THREE.MeshStandardMaterial({
      map: roofSignTex, emissive: 0xffffff, emissiveMap: roofSignTex, emissiveIntensity: 0.58, roughness: 0.26, side: THREE.DoubleSide,
    });
    const neSign = new THREE.Mesh(new THREE.BoxGeometry(10.6, 2.55, 0.24), roofSignMat);
    neSign.position.set(-HALF_W - 0.14, RF_Y + 1.55, 3.4);
    neSign.rotation.y = -Math.PI * 0.5;
    dynamicG.add(neSign);
  }

  // =========================================================================
  // 4. WORKING ANIMATED ELEVATOR SHAFT & ENCLOSED MARBLE SWITCHBACK STAIRWELL
  // =========================================================================
  const state = {
    liftFloorIndex: 0,
    liftTargetIndex: 0,
    liftY: GF_Y,
    liftDirection: 0,
    liftPhase: 'idle', // 'idle' | 'closing' | 'moving' | 'opening'
    liftDoorOpen: 1.0,
    activeLightFloor: -1,
    qualityMode: 'high',
    lastTime: 0,
  };

  // Solid Elevator Shaft Perimeter Walls (leaving front door opening at lz = LIFT_DOOR_Z on ALL 6 STOPS!)
  const shaftTop = RF_Y + 3.8;
  addLocalSolidBox(stairwellStatic, LIFT_X0, LIFT_X0 + 0.20, LIFT_Z0, LIFT_Z1, GF_Y, shaftTop, interiorPlasterMat);
  addLocalSolidBox(stairwellStatic, LIFT_X1 - 0.20, LIFT_X1, LIFT_Z0, LIFT_Z1, GF_Y, shaftTop, interiorPlasterMat);
  addLocalSolidBox(stairwellStatic, LIFT_X0, LIFT_X1, LIFT_Z0, LIFT_Z0 + 0.20, GF_Y, shaftTop, interiorPlasterMat);
  // Front shaft jambs & hall frames on each walkable stop
  const hallDoorPairs = [];
  for (let i = 0; i < CITY_INN_STOPS.length; i++) {
    const sy = CITY_INN_STOPS[i].y;
    const hNext = i < CITY_INN_STOPS.length - 1 ? (CITY_INN_STOPS[i + 1].y - sy) : 3.6;
    addLocalSolidBox(stairwellStatic, LIFT_X0, -0.78, LIFT_Z1 - 0.16, LIFT_Z1 + 0.06, sy, sy + hNext, emperadorMarbleMat);
    addLocalSolidBox(stairwellStatic, 0.78, LIFT_X1, LIFT_Z1 - 0.16, LIFT_Z1 + 0.06, sy, sy + hNext, emperadorMarbleMat);
    // Non-overlapping lintel strictly spanning between the two jambs (`width = 1.56` — ZERO coplanar z-fighting!)
    box(stairwellStatic, [1.56, Math.max(0.5, hNext - 2.38), 0.22], [0, sy + 2.38 + Math.max(0.5, hNext - 2.38) * 0.5, LIFT_Z1 - 0.05], emperadorMarbleMat);
    // Glowing digital floor indicator above elevator portal
    box(stairwellStatic, [0.58, 0.22, 0.06], [0, sy + 2.58, LIFT_Z1 + 0.10], darkMetalMat, { castShadow: false });
    box(stairwellStatic, [0.46, 0.12, 0.04], [0, sy + 2.58, LIFT_Z1 + 0.13], warmCoveMat, { castShadow: false });

    // Sliding Brushed-Stainless Hall Doors for this floor stop!
    const dL = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.36, 0.06), chromeMat);
    const dR = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.36, 0.06), chromeMat);
    dL.position.set(-0.39, sy + 1.18, LIFT_Z1 + 0.02);
    dR.position.set(0.39, sy + 1.18, LIFT_Z1 + 0.02);
    dynamicG.add(dL, dR);
    hallDoorPairs.push({ stopIdx: i, y: sy, dL, dR });
  }
  // Fill non-stop exterior front shaft walls strictly on levels 4F, 6F & 9F (7F Fitness Gym is now a live elevator stop!)
  for (const [y0, y1] of [[F4_Y, F5_Y], [F6_Y, F7_Y], [F9_Y, RF_Y]]) {
    addLocalSolidBox(stairwellStatic, LIFT_X0, LIFT_X1, LIFT_Z1 - 0.18, LIFT_Z1 + 0.04, y0, y1, interiorPlasterMat);
  }

  // Animated Luxury Marble & Brushed-Gold Elevator Cabin!
  const cabinG = new THREE.Group();
  cabinG.position.set(LIFT_LX, GF_Y, LIFT_LZ);
  box(cabinG, [2.62, 0.12, 2.36], [0, -0.04, 0], emperadorMarbleMat, { castShadow: false });
  box(cabinG, [2.62, 0.14, 2.36], [0, 2.56, 0], ceilingWhiteMat, { castShadow: false });
  box(cabinG, [2.20, 0.05, 1.90], [0, 2.48, 0], warmCoveMat, { castShadow: false });
  box(cabinG, [0.08, 2.52, 2.36], [-1.28, 1.26, 0], woodWalnutMat, { castShadow: false });
  box(cabinG, [0.08, 2.52, 2.36], [1.28, 1.26, 0], woodWalnutMat, { castShadow: false });
  box(cabinG, [2.56, 2.52, 0.08], [0, 1.26, -1.16], chromeMat, { castShadow: false });
  // Brass handrails inside cabin
  box(cabinG, [2.25, 0.05, 0.05], [0, 0.96, -1.04], mirrorGoldMat, { castShadow: false });
  box(cabinG, [0.05, 0.05, 1.95], [-1.14, 0.96, 0], mirrorGoldMat, { castShadow: false });
  box(cabinG, [0.05, 0.05, 1.95], [1.14, 0.96, 0], mirrorGoldMat, { castShadow: false });
  const cabDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.36, 0.05), chromeMat);
  const cabDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.78, 2.36, 0.05), chromeMat);
  cabDoorL.position.set(-0.39, 1.18, 1.22);
  cabDoorR.position.set(0.39, 1.18, 1.22);
  cabinG.add(cabDoorL, cabDoorR);
  dynamicG.add(cabinG);

  function syncElevatorDoors() {
    cabinG.position.y = state.liftY;
    const slide = state.liftDoorOpen * 0.72;
    cabDoorL.position.x = -0.39 - slide;
    cabDoorR.position.x = 0.39 + slide;
    for (let i = 0; i < hallDoorPairs.length; i++) {
      const h = hallDoorPairs[i];
      const atThisFloor = Math.abs(state.liftY - h.y) < 0.16;
      const hs = atThisFloor ? slide : 0;
      h.dL.position.x = -0.39 - hs;
      h.dR.position.x = 0.39 + hs;
    }
  }
  syncElevatorDoors();

  // Enclosed Walkable Switchback Marble Stairwell (GF -> RF, `lx = 1.85..5.45, lz = -2.55..+1.85`)!
  {
    addLocalSolidBox(stairwellStatic, STAIR_X1 - 0.18, STAIR_X1, STAIR_Z0, STAIR_Z1, GF_Y, RF_Y + 3.2, interiorPlasterMat);
    addLocalSolidBox(stairwellStatic, STAIR_X0, STAIR_X1, STAIR_Z0, STAIR_Z0 + 0.18, GF_Y, RF_Y + 3.2, interiorPlasterMat);
    addLocalSolidBox(stairwellStatic, STAIR_X0, STAIR_X0 + 0.18, STAIR_Z0, STAIR_Z1, GF_Y, RF_Y + 3.2, interiorPlasterMat);
    // Center spine wall dividing up/down runs
    addLocalSolidBox(stairwellStatic, STAIR_MID_X - 0.08, STAIR_MID_X + 0.08, STAIR_Z0 + 1.05, STAIR_Z1 - 0.45, GF_Y, RF_Y + 1.1, emperadorMarbleMat);
    // Stairwell penthouse headhouse roof atop RF
    box(stairwellStatic, [7.6, 0.24, 4.8], [2.0, RF_Y + 3.65, -0.4], acpWhiteMat);

    for (const [yA, yB] of STAIR_FLIGHTS) {
      const yMid = (yA + yB) * 0.5;
      const steps = 10;
      const dz = (STAIR_Z1 - (STAIR_Z0 + 1.10)) / steps;
      const dy = (yMid - yA) / steps;
      // Lower half-flight: West lane (`1.95..3.55`) going -Z from front landing (`+1.80`) to mid-landing (`-1.45`)!
      for (let s = 0; s < steps; s++) {
        const sy = yA + (s + 1) * dy;
        const sz = (STAIR_Z1 - 0.05) - (s + 0.5) * dz;
        box(stairwellStatic, [1.56, Math.abs(dy) + 0.12, Math.abs(dz) + 0.04], [2.78, sy - Math.abs(dy) * 0.5, sz], creamMarbleMat, { castShadow: false });
      }
      // Mid-landing slab (`lz = -2.40..-1.38`)
      box(stairwellStatic, [3.35, 0.16, 1.08], [3.65, yMid - 0.08, -1.92], emperadorMarbleMat, { castShadow: false });
      // Upper half-flight: East lane (`3.75..5.28`) going +Z from mid-landing (`-1.40`) up to next floor (`+1.80`)!
      for (let s = 0; s < steps; s++) {
        const sy = yMid + (s + 1) * dy;
        const sz = (STAIR_Z0 + 1.12) + (s + 0.5) * dz;
        box(stairwellStatic, [1.56, Math.abs(dy) + 0.12, Math.abs(dz) + 0.04], [4.52, sy - Math.abs(dy) * 0.5, sz], creamMarbleMat, { castShadow: false });
      }
      // Brass continuous handrails along spine
      rodBetween(stairwellStatic, [3.50, yA + 0.92, STAIR_Z1 - 0.1], [3.50, yMid + 0.92, -1.45], 0.028, mirrorGoldMat, 5);
      rodBetween(stairwellStatic, [3.80, yMid + 0.92, -1.45], [3.80, yB + 0.92, STAIR_Z1 - 0.1], 0.028, mirrorGoldMat, 5);
    }
  }

  // =========================================================================
  // 5. FLOOR 0 — GF GRAND MARBLE LOBBY, RECEPTION, LATTICE LOUNGE & CAFÉ (0.60m)
  // =========================================================================
  {
    const fg = floorGroups[0];
    // Polished Cream & Emperador Marble Lobby Floor
    box(fg, [23.8, 0.08, 26.8], [0, GF_Y + 0.02, -5.0], creamMarbleMat, { uvScale: 2.2, castShadow: false });
    // Dark Emperador inlaid lobby rug border & gold trim medallion around central arrival hall
    box(fg, [9.2, 0.02, 7.2], [0, GF_Y + 0.065, 4.4], emperadorMarbleMat, { uvScale: 1.8, castShadow: false });
    box(fg, [9.38, 0.025, 0.08], [0, GF_Y + 0.07, 8.02], mirrorGoldMat, { castShadow: false });
    box(fg, [9.38, 0.025, 0.08], [0, GF_Y + 0.07, 0.78], mirrorGoldMat, { castShadow: false });
    // Grand Centerpiece Marble & Gold Floral Urn Pedestal at Lobby Focal Point!
    addLocalSolidBox(fg, -0.58, 0.58, 3.82, 4.98, GF_Y + 0.04, GF_Y + 1.02, emperadorMarbleMat);
    cylinder(fg, 0.44, 0.30, 0.52, [0, GF_Y + 1.28, 4.4], mirrorGoldMat, 14);
    addLocalGLB(GLB_BOUGAINVILLEA_URL, 0, GF_Y + 1.48, 4.4, 0.85, 0.4, { maxDist: 48 });
    // Circular Backlit Warm-Amber Recessed Tray Ceiling & 3-Tier Crystal-Gold Grand Chandelier!
    const trayRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.14, 8, 28), mirrorGoldMat);
    trayRing.rotation.x = Math.PI * 0.5;
    trayRing.position.set(0, F2_Y - 0.24, 4.4);
    fg.add(trayRing);
    const trayGlow = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.06, 6, 28), warmCoveMat);
    trayGlow.rotation.x = Math.PI * 0.5;
    trayGlow.position.set(0, F2_Y - 0.26, 4.4);
    fg.add(trayGlow);
    for (const [rTier, yDrop] of [[1.35, 0.55], [0.95, 0.88], [0.55, 1.18]]) {
      const chRing = new THREE.Mesh(new THREE.TorusGeometry(rTier, 0.045, 8, 22), mirrorGoldMat);
      chRing.rotation.x = Math.PI * 0.5;
      chRing.position.set(0, F2_Y - yDrop, 4.4);
      fg.add(chRing);
      const chGlow = new THREE.Mesh(new THREE.TorusGeometry(rTier - 0.04, 0.03, 6, 22), warmCoveMat);
      chGlow.rotation.x = Math.PI * 0.5;
      chGlow.position.set(0, F2_Y - yDrop - 0.04, 4.4);
      fg.add(chGlow);
    }
    cylinder(fg, 0.03, 0.03, 0.96, [0, F2_Y - 0.72, 4.4], mirrorGoldMat, 8);

    // Grand Marble & Gold Reception Counter along West/NE Lobby Wing (`lx = -9.2, lz = 1.5..6.8`)
    addLocalSolidBox(fg, -10.2, -8.8, 1.4, 6.8, GF_Y, GF_Y + 1.08, emperadorMarbleMat);
    box(fg, [1.55, 0.08, 5.55], [-9.5, GF_Y + 1.12, 4.1], creamMarbleMat);
    // Warm recessed architectural LED fascia & toe-kick lighting + Front-Desk Computers, Brass Bell & World Clocks!
    box(fg, [0.06, 0.07, 5.3], [-8.76, GF_Y + 0.96, 4.1], warmCoveMat, { castShadow: false });
    box(fg, [0.06, 0.06, 5.3], [-8.76, GF_Y + 0.14, 4.1], warmCoveMat, { castShadow: false });
    for (const mz of [2.8, 5.3]) {
      box(fg, [0.08, 0.36, 0.58], [-9.55, GF_Y + 1.38, mz], darkMetalMat);
      box(fg, [0.04, 0.30, 0.52], [-9.50, GF_Y + 1.38, mz], coolLedMat, { castShadow: false });
      box(fg, [0.16, 0.12, 0.16], [-9.55, GF_Y + 1.18, mz], darkMetalMat);
    }
    cylinder(fg, 0.07, 0.09, 0.06, [-9.05, GF_Y + 1.18, 4.1], mirrorGoldMat, 10); // Brass reception bell
    // Wood acoustic slats framing the backlit green-gold feature wall + 3 World Clocks (Khulna · Dubai · London)!
    for (let sz = 1.2; sz <= 7.0; sz += 0.34) {
      box(fg, [0.06, 3.4, 0.08], [-11.84, GF_Y + 1.80, sz], woodWalnutMat, { castShadow: false });
    }
    for (const cz of [2.5, 4.1, 5.7]) {
      const clkRim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 16), mirrorGoldMat);
      clkRim.rotation.z = Math.PI * 0.5;
      clkRim.position.set(-11.74, GF_Y + 3.38, cz);
      fg.add(clkRim);
      const clkFace = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.06, 16), coolLedMat);
      clkFace.rotation.z = Math.PI * 0.5;
      clkFace.position.set(-11.73, GF_Y + 3.38, cz);
      fg.add(clkFace);
    }
    // Backlit Green & Gold "HOTEL CITY INN LTD. · RECEPTION" Feature Backdrop Wall behind Reception!
    const recSignTex = makeHotelSignTex({ title: 'HOTEL CITY INN LTD.', subtitle: 'B-1 MAJID SARANI, KHULNA · +880 1711-298501', bg: '#0c4a2e', fg: '#ffffff', accent: '#facc15', w: 1024, h: 256 });
    const recSignMat = new THREE.MeshStandardMaterial({
      map: recSignTex, emissive: 0xffffff, emissiveMap: recSignTex, emissiveIntensity: 0.78, roughness: 0.24,
    });
    const recPanel = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.35), recSignMat);
    recPanel.position.set(-11.72, GF_Y + 2.30, 4.1);
    recPanel.rotation.y = Math.PI * 0.5;
    fg.add(recPanel);

    // Signature Open Dark-Framed Diagonal Gold Lattice Screen Divider (TRUE SEE-THROUGH OPEN FRAME!)
    for (const sx of [6.2]) {
      box(fg, [0.10, 3.6, 0.10], [sx, GF_Y + 1.8, 1.6], darkMetalMat, { castShadow: false });
      box(fg, [0.10, 3.6, 0.10], [sx, GF_Y + 1.8, 6.8], darkMetalMat, { castShadow: false });
      box(fg, [0.10, 0.10, 5.3], [sx, GF_Y + 3.55, 4.2], darkMetalMat, { castShadow: false });
      box(fg, [0.10, 0.12, 5.3], [sx, GF_Y + 0.10, 4.2], darkMetalMat, { castShadow: false });
      for (let d = -2.2; d <= 1.6; d += 0.65) {
        rodBetween(fg, [sx, GF_Y + 0.16, 4.2 + d], [sx, GF_Y + 3.50, 4.2 + d + 1.0], 0.026, mirrorGoldMat, 6);
        rodBetween(fg, [sx, GF_Y + 3.50, 4.2 + d], [sx, GF_Y + 0.16, 4.2 + d + 1.0], 0.026, mirrorGoldMat, 6);
      }
    }
    // Lobby Luxury Lounge Seating (Real 3D Chesterfield Sofas, Wingback Chairs, Marble Coffee Table & Areca Palms!)
    box(fg, [1.65, 0.44, 1.10], [8.8, GF_Y + 0.22, 4.4], emperadorMarbleMat);
    addLocalGLB(GLB_SOFA_URL, 8.8, GF_Y + 0.04, 6.2, 0.92, Math.PI, { maxDist: 52 });
    addLocalGLB(GLB_CHAIR_URL, 7.6, GF_Y + 0.04, 3.2, 0.96, 0.5, { maxDist: 52 });
    addLocalGLB(GLB_CHAIR_URL, 10.2, GF_Y + 0.04, 3.2, 0.96, -0.5, { maxDist: 52 });
    addLocalGLB(GLB_PALM_URL, -2.5, GF_Y + 0.04, 7.4, 1.95, 0.4, { maxDist: 58 });
    addLocalGLB(GLB_PALM_URL, 2.5, GF_Y + 0.04, 7.4, 1.95, 1.9, { maxDist: 58 });
    addLocalSeat(8.8, GF_Y + 0.48, 6.1, Math.PI, 'City Inn Lobby Chesterfield Sofa');

    // Rear Lobby Café Lounge & Pastry Bar (`lz = -12.0 .. -5.0`) w/ Espresso Machine, Illuminated Pastry Showcase & Menu Board!
    addLocalSolidBox(fg, -10.5, -5.2, -13.5, -12.3, GF_Y, GF_Y + 1.05, woodWalnutMat);
    box(fg, [5.4, 0.08, 1.3], [-7.85, GF_Y + 1.10, -12.9], creamMarbleMat);
    box(fg, [5.1, 0.05, 0.06], [-7.85, GF_Y + 0.95, -12.26], warmCoveMat, { castShadow: false });
    box(fg, [2.2, 0.62, 0.72], [-6.8, GF_Y + 1.42, -12.9], clearGlassMat);
    // Colorful layered pastries inside glass display + chrome espresso machine!
    for (const [px, pyOff, pMat] of [[-7.4, 1.24, leatherCaramelMat], [-6.8, 1.24, carpetRoyalMat], [-6.2, 1.24, mirrorGoldMat], [-7.1, 1.46, porcelainWhiteMat], [-6.4, 1.46, orangeFenceMat]]) {
      cylinder(fg, 0.14, 0.16, 0.12, [px, GF_Y + pyOff, -12.9], pMat, 10);
    }
    box(fg, [0.76, 0.54, 0.52], [-9.2, GF_Y + 1.40, -12.9], chromeMat); // Chrome espresso machine
    box(fg, [0.68, 0.10, 0.44], [-9.2, GF_Y + 1.18, -12.9], darkMetalMat);
    const cafeSignTex = makeHotelSignTex({ title: 'CITY INN CAFÉ LOUNGE & PASTRY SHOP', subtitle: 'BARISTA ESPRESSO · HANDMADE CONFECTIONERIES', bg: '#3b1d0c', fg: '#fffbeb', accent: '#facc15', w: 768, h: 176 });
    const cafeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.92),
      new THREE.MeshStandardMaterial({ map: cafeSignTex, emissive: 0xffffff, emissiveMap: cafeSignTex, emissiveIntensity: 0.58, roughness: 0.28 }),
    );
    cafeSign.position.set(-7.85, GF_Y + 2.58, -18.08);
    fg.add(cafeSign);
    for (const [tx, tz] of [[-5.0, -7.8], [-1.0, -7.8], [3.5, -7.8], [7.8, -7.8]]) {
      cylinder(fg, 0.62, 0.62, 0.06, [tx, GF_Y + 0.76, tz], creamMarbleMat, 14);
      cylinder(fg, 0.06, 0.16, 0.74, [tx, GF_Y + 0.37, tz], chromeMat, 8);
      cylinder(fg, 0.07, 0.06, 0.10, [tx - 0.18, GF_Y + 0.84, tz], porcelainWhiteMat, 8); // Coffee cup
      cylinder(fg, 0.07, 0.06, 0.10, [tx + 0.18, GF_Y + 0.84, tz], porcelainWhiteMat, 8);
      box(fg, [0.48, 0.46, 0.48], [tx, GF_Y + 0.24, tz + 0.85], leatherCaramelMat);
      box(fg, [0.48, 0.46, 0.48], [tx, GF_Y + 0.24, tz - 0.85], leatherCaramelMat);
      addLocalSeat(tx, GF_Y + 0.48, tz + 0.85, Math.PI, 'City Inn Café Lounge Seat');
    }

    // 24-Hour Executive Business Center Alcove (Rear-East GF Wing, `lx = +5.8..+11.8, lz = -18.1..-11.8`)
    box(fg, [0.08, 3.3, 4.4], [5.8, GF_Y + 1.65, -16.0], clearGlassMat, { castShadow: false });
    box(fg, [0.10, 3.3, 0.10], [5.8, GF_Y + 1.65, -13.8], darkMetalMat, { castShadow: false });
    localColliders.push({ minX: 5.65, maxX: 5.95, minZ: -18.2, maxZ: -13.8, minY: GF_Y, maxY: GF_Y + 3.4 });
    const bizSignTex = makeHotelSignTex({ title: '24/7 BUSINESS CENTER', subtitle: 'HIGH-SPEED WORKSTATIONS · PRINT & SCAN', bg: '#0f2940', fg: '#ffffff', accent: '#facc15', w: 640, h: 160 });
    const bizSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.78),
      new THREE.MeshStandardMaterial({ map: bizSignTex, emissive: 0xffffff, emissiveMap: bizSignTex, emissiveIntensity: 0.56, roughness: 0.26 }),
    );
    bizSign.position.set(8.8, GF_Y + 2.58, -18.08);
    fg.add(bizSign);
    addLocalSolidBox(fg, 6.4, 11.4, -17.9, -17.0, GF_Y, GF_Y + 0.78, woodWalnutMat);
    for (const bx of [7.3, 9.0, 10.6]) {
      box(fg, [0.08, 0.38, 0.62], [bx, GF_Y + 1.06, -17.45], darkMetalMat);
      box(fg, [0.04, 0.32, 0.56], [bx, GF_Y + 1.06, -17.40], coolLedMat, { castShadow: false });
      box(fg, [0.46, 0.44, 0.46], [bx, GF_Y + 0.24, -16.25], leatherCaramelMat);
    }
    addLocalSeat(9.0, GF_Y + 0.48, -16.25, 0, '24/7 Business Center Workstation Chair');
    // Multi-function office laser printer/copier on side credenza
    addLocalSolidBox(fg, 10.6, 11.6, -14.8, -13.4, GF_Y, GF_Y + 0.82, creamMarbleMat);
    box(fg, [0.58, 0.52, 0.56], [11.1, GF_Y + 1.08, -14.1], acWhiteMat);
    box(fg, [0.16, 0.08, 0.30], [10.9, GF_Y + 1.36, -14.1], darkMetalMat);
    // Ceiling recessed LED light panels across GF
    for (const lx of [-7.0, 0.0, 7.5]) {
      for (const lz of [-10.0, -5.0, 4.4]) {
        box(fg, [1.8, 0.05, 0.24], [lx, F2_Y - 0.22, lz], coolLedMat, { castShadow: false });
      }
    }
  }

  // =========================================================================
  // 6. FLOOR 1 — 2F SIGNATURE CITY INN RESTAURANT & LOUNGE (4.60m, 1:1 PHOTOS!)
  // =========================================================================
  {
    const fg = floorGroups[1];
    addFloorSlabWithCutouts(fg, Z_BACK + 0.2, Z_PODIUM - 0.15, F2_Y, creamMarbleMat, true, 2.0);

    // Signature Mirror-Gold Clad Central Column under Circular Sky-Blue Backlit Ceiling Dome (exact Google Maps photo!)
    addLocalSolidBox(fg, -6.4, -5.4, 5.0, 6.0, F2_Y, F3_Y - 0.2, mirrorGoldMat);
    const domeDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 0.06, 28), skyDomeMat);
    domeDisc.position.set(-5.9, F3_Y - 0.24, 5.5);
    fg.add(domeDisc);
    const domeRing = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.12, 8, 28), mirrorGoldMat);
    domeRing.rotation.x = Math.PI * 0.5;
    domeRing.position.set(-5.9, F3_Y - 0.26, 5.5);
    fg.add(domeRing);

    // Orchid Restaurant (150 seats) Signature Sculptural Geometric Wooden Rib Canopy & Slat Divider!
    for (const rz of [3.2, 4.4, 5.6, 6.8]) {
      rodBetween(fg, [-3.4, F2_Y, rz], [-2.1, F3_Y - 0.34, rz], 0.065, woodWalnutMat, 6);
      rodBetween(fg, [-2.1, F3_Y - 0.34, rz], [1.6, F3_Y - 0.34, rz], 0.065, woodWalnutMat, 6);
      rodBetween(fg, [1.6, F3_Y - 0.34, rz], [3.2, F2_Y, rz], 0.065, woodWalnutMat, 6);
    }
    const orchidSignTex = makeHotelSignTex({ title: 'ORCHID RESTAURANT · 150 SEATS', subtitle: 'PANORAMIC FINE DINING · +880 1612-298501', bg: '#3b1d0c', fg: '#fffbeb', accent: '#facc15', w: 768, h: 180 });
    const orchidSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.85),
      new THREE.MeshStandardMaterial({ map: orchidSignTex, emissive: 0xffffff, emissiveMap: orchidSignTex, emissiveIntensity: 0.62, roughness: 0.26 }),
    );
    orchidSign.position.set(-5.88, F2_Y + 2.38, 6.06);
    fg.add(orchidSign);
    // Decorative open wooden slat divider separating front Orchid wing from rear Beli wing (walkable!)
    for (let sx = -10.8; sx <= -5.2; sx += 0.42) {
      box(fg, [0.08, 3.4, 0.12], [sx, F2_Y + 1.7, -3.5], woodWalnutMat, { castShadow: false });
    }
    localColliders.push({ minX: -11.0, maxX: -5.0, minZ: -3.68, maxZ: -3.32, minY: F2_Y, maxY: F3_Y });

    // Iconic Sky-Blue Cloud Mural Feature Wall w/ TRUE 3D White Suspension-Bridge Wave Ribs & Sky-Blue Base Cove Light!
    const muralPlane = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 3.25), skylineMuralMat);
    muralPlane.position.set(HALF_W - 0.38, F2_Y + 1.82, -4.5);
    muralPlane.rotation.y = -Math.PI * 0.5;
    fg.add(muralPlane);
    box(fg, [0.06, 0.08, 16.0], [HALF_W - 0.44, F2_Y + 0.18, -4.5], aquaLedMat, { castShadow: false });
    // Sculpted 3D proud white wave arch cables across the skyline mural (exact Hotel City Inn 2F Restaurant photo!)
    for (let wi = 0; wi < 12; wi++) {
      const zA = -12.2 + wi * 1.28;
      const zB = zA + 1.28;
      const yA = F2_Y + 1.45 + Math.sin(wi * 0.55) * 0.72;
      const yB = F2_Y + 1.45 + Math.sin((wi + 1) * 0.55) * 0.72;
      rodBetween(fg, [HALF_W - 0.45, yA, zA], [HALF_W - 0.45, yB, zB], 0.042, acpWhiteMat, 6);
      rodBetween(fg, [HALF_W - 0.45, yA - 0.32, zA], [HALF_W - 0.45, yB - 0.32, zB], 0.024, chromeMat, 5);
    }

    // Yellow-and-Green Plaid Dining Tables w/ Porcelain Fine-Dining Plates, Golden Candles & Carved Dark-Wood Chairs!
    for (const [tx, tz] of [
      [-8.5, 8.8], [-3.2, 9.2], [2.8, 9.2], [8.2, 8.8],
      [-7.8, -6.5], [-2.0, -6.5], [4.0, -6.5], [8.5, -6.5],
      [-7.8, -12.5], [-2.0, -12.5], [4.0, -12.5], [8.5, -12.5],
    ]) {
      box(fg, [2.2, 0.12, 1.15], [tx, F2_Y + 0.78, tz], plaidClothMat);
      box(fg, [2.15, 0.42, 1.10], [tx, F2_Y + 0.52, tz], plaidClothMat);
      // Center table candle lantern + 4 white porcelain dinner plates & crystal goblets
      cylinder(fg, 0.055, 0.065, 0.16, [tx, F2_Y + 0.92, tz], warmCoveMat, 8);
      for (const czOff of [-0.34, 0.34]) {
        for (const cxOff of [-0.55, 0.55]) {
          cylinder(fg, 0.15, 0.12, 0.025, [tx + cxOff, F2_Y + 0.855, tz + czOff], porcelainWhiteMat, 10);
          cylinder(fg, 0.032, 0.026, 0.11, [tx + cxOff + 0.20, F2_Y + 0.90, tz + czOff], clearGlassMat, 6);
        }
      }
      for (const czOff of [-0.85, 0.85]) {
        for (const cxOff of [-0.55, 0.55]) {
          box(fg, [0.46, 0.45, 0.46], [tx + cxOff, F2_Y + 0.24, tz + czOff], woodWalnutMat);
          box(fg, [0.46, 0.52, 0.08], [tx + cxOff, F2_Y + 0.68, tz + czOff + (czOff > 0 ? 0.20 : -0.20)], woodWalnutMat);
        }
      }
      if (Math.abs(tx) < 5) addLocalSeat(tx, F2_Y + 0.48, tz + 0.85, Math.PI, 'City Inn Restaurant Dining Chair');
    }
    // Multi-Cuisine Buffet Chafing-Dish Counter w/ Glass Sneeze-Guard Canopy & Warmers (`lz = -17.0`)
    addLocalSolidBox(fg, -8.5, 6.5, -17.8, -16.4, F2_Y, F2_Y + 0.96, emperadorMarbleMat);
    box(fg, [15.2, 0.08, 1.52], [-1.0, F2_Y + 1.0, -17.1], creamMarbleMat);
    box(fg, [14.8, 0.05, 0.72], [-1.0, F2_Y + 1.62, -16.95], clearGlassMat, { castShadow: false });
    for (let bx = -7.2; bx <= 5.2; bx += 1.8) {
      box(fg, [0.68, 0.28, 0.46], [bx, F2_Y + 1.18, -17.1], chromeMat);
      box(fg, [0.32, 0.04, 0.20], [bx, F2_Y + 1.04, -17.1], warmCoveMat, { castShadow: false });
    }
    for (const px of [-8.0, -3.5, 1.0, 5.8]) {
      cylinder(fg, 0.025, 0.025, 0.62, [px, F2_Y + 1.32, -16.65], chromeMat, 6);
    }
    // Beli Restaurant (100 seats) Signboard + Coffered Recessed Tray Ceiling & Warm Gold Chandeliers across 2F!
    const restSignTex = makeHotelSignTex({ title: 'BELI RESTAURANT · LIVE BUFFET (100)', subtitle: 'CHINESE · INDIAN · CONTINENTAL · SPANISH · BENGALI', bg: '#0c4a2e', fg: '#ffffff', accent: '#facc15' });
    const restSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.1),
      new THREE.MeshStandardMaterial({
        map: restSignTex, emissive: 0xffffff, emissiveMap: restSignTex, emissiveIntensity: 0.62, roughness: 0.26,
      }),
    );
    restSign.position.set(-1.0, F2_Y + 2.55, -18.12);
    fg.add(restSign);
    // Architectural white plaster coffer ribs & warm recessed LED cove ceiling trays across main dining hall!
    for (const cz of [-13.5, -6.5, 8.2]) {
      box(fg, [21.0, 0.16, 0.36], [0, F3_Y - 0.28, cz + 2.6], ceilingWhiteMat, { castShadow: false });
      box(fg, [20.6, 0.05, 0.12], [0, F3_Y - 0.26, cz + 2.40], warmCoveMat, { castShadow: false });
    }
    for (const [cx0, cz0] of [[4.2, 8.0], [0.0, -9.5]]) {
      const rGold = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.07, 8, 24), mirrorGoldMat);
      rGold.rotation.x = Math.PI * 0.5;
      rGold.position.set(cx0, F3_Y - 0.28, cz0);
      fg.add(rGold);
      const rGlow = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.045, 6, 24), warmCoveMat);
      rGlow.rotation.x = Math.PI * 0.5;
      rGlow.position.set(cx0, F3_Y - 0.30, cz0);
      fg.add(rGlow);
    }
    for (const lx of [-8.0, 0.0, 8.0]) {
      for (const lz of [-13.5, -6.5, 8.0]) {
        box(fg, [2.2, 0.05, 0.24], [lx, F3_Y - 0.23, lz], warmCoveMat, { castShadow: false });
      }
    }
  }

  // =========================================================================
  // 7. FLOOR 2 — 3F GRAND BANQUET, CONFERENCE HALL & EXECUTIVE BOARDROOM (8.40m)
  // =========================================================================
  {
    const fg = floorGroups[2];
    addFloorSlabWithCutouts(fg, Z_BACK + 0.2, Z_PODIUM - 0.15, F3_Y, emperadorMarbleMat, true, 2.2);

    // Grand Conference Stage, Draped Curtains, VIP Red Carpet & Illuminated Ballroom Screen (`lz = -16.8`)
    addLocalSolidBox(fg, -6.5, 6.5, -17.8, -14.8, F3_Y, F3_Y + 0.46, woodWalnutMat);
    box(fg, [2.8, 0.02, 11.2], [0, F3_Y + 0.02, -9.2], carpetRoyalMat, { castShadow: false });
    box(fg, [0.78, 1.16, 0.56], [0, F3_Y + 1.04, -15.3], woodWalnutMat);
    rodBetween(fg, [0, F3_Y + 1.62, -15.25], [0, F3_Y + 1.88, -15.05], 0.015, chromeMat, 5); // Gooseneck mic
    const stageSignTex = makeHotelSignTex({ title: 'CITY INN CONVENTION & BRIDGE HALL', subtitle: 'GRAND BANQUET (1000) · BRIDGE CONFERENCE (150) · KHULNA', bg: '#0b2545', fg: '#ffffff', accent: '#facc15', w: 1024, h: 320 });
    const stageScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2, 2.35),
      new THREE.MeshStandardMaterial({ map: stageSignTex, emissive: 0xffffff, emissiveMap: stageSignTex, emissiveIntensity: 0.65, roughness: 0.22 }),
    );
    stageScreen.position.set(0, F3_Y + 2.02, -18.06);
    fg.add(stageScreen);
    for (const cx of [-4.6, 4.6]) {
      box(fg, [1.55, 3.2, 0.14], [cx, F3_Y + 1.8, -17.95], cityGreenMat);
      box(fg, [0.16, 3.2, 0.18], [cx - Math.sign(cx) * 0.72, F3_Y + 1.8, -17.92], mirrorGoldMat);
    }
    // Dedicated Glass-Framed "SWEET LILY MEETING ROOM (25)" (`lx = -11.4 .. -3.2, lz = 4.2 .. 11.4`)!
    box(fg, [0.08, 3.4, 4.2], [-3.1, F3_Y + 1.7, 9.2], clearGlassMat, { castShadow: false });
    box(fg, [0.08, 0.9, 2.8], [-3.1, F3_Y + 2.95, 5.7], clearGlassMat, { castShadow: false });
    localColliders.push({ minX: -3.22, maxX: -2.98, minZ: 7.1, maxZ: 11.4, minY: F3_Y, maxY: F4_Y });
    const lilySignTex = makeHotelSignTex({ title: 'SWEET LILY ROOM (25)', subtitle: 'EXECUTIVE BOARDROOM', bg: '#0b2545', fg: '#ffffff', accent: '#facc15', w: 512, h: 140 });
    const lilySign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.54),
      new THREE.MeshStandardMaterial({ map: lilySignTex, emissive: 0xffffff, emissiveMap: lilySignTex, emissiveIntensity: 0.55, roughness: 0.25 }),
    );
    lilySign.position.set(-3.04, F3_Y + 2.48, 5.7);
    lilySign.rotation.y = Math.PI * 0.5;
    fg.add(lilySign);
    box(fg, [4.8, 0.09, 1.55], [-7.4, F3_Y + 0.78, 7.6], woodWalnutMat);
    box(fg, [4.2, 0.72, 0.24], [-7.4, F3_Y + 0.38, 7.6], emperadorMarbleMat);
    for (const bx of [-9.0, -7.4, -5.8]) {
      for (const bz of [6.45, 8.75]) {
        box(fg, [0.52, 0.46, 0.50], [bx, F3_Y + 0.24, bz], leatherCaramelMat);
        box(fg, [0.52, 0.56, 0.09], [bx, F3_Y + 0.72, bz + (bz > 7.6 ? 0.22 : -0.22)], leatherCaramelMat);
      }
    }
    addLocalSeat(-7.4, F3_Y + 0.48, 8.75, Math.PI, 'Sweet Lily Meeting Room Chair');

    // Dedicated "CONCEPT CONFERENCE HALL (40)" Front-Right Glass Breakout Suite (`lx = +5.6..+11.8, lz = 4.4..11.2`)
    box(fg, [0.08, 3.4, 4.0], [5.5, F3_Y + 1.7, 9.2], clearGlassMat, { castShadow: false });
    localColliders.push({ minX: 5.38, maxX: 5.62, minZ: 7.2, maxZ: 11.4, minY: F3_Y, maxY: F4_Y });
    const conceptSignTex = makeHotelSignTex({ title: 'CONCEPT CONFERENCE (40)', subtitle: 'CORPORATE SEMINAR SUITE', bg: '#0c4a2e', fg: '#ffffff', accent: '#facc15', w: 512, h: 140 });
    const conceptSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.54),
      new THREE.MeshStandardMaterial({ map: conceptSignTex, emissive: 0xffffff, emissiveMap: conceptSignTex, emissiveIntensity: 0.55, roughness: 0.25 }),
    );
    conceptSign.position.set(5.44, F3_Y + 2.48, 5.7);
    conceptSign.rotation.y = -Math.PI * 0.5;
    fg.add(conceptSign);
    // Concept Presentation LED Screen on SW wall + breakout table
    const concScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 1.5),
      new THREE.MeshStandardMaterial({ map: conceptSignTex, emissive: 0xffffff, emissiveMap: conceptSignTex, emissiveIntensity: 0.48, roughness: 0.25 }),
    );
    concScreen.position.set(HALF_W - 0.36, F3_Y + 1.85, 7.2);
    concScreen.rotation.y = -Math.PI * 0.5;
    fg.add(concScreen);
    // Dressed Conference Banquet Round Tables w/ 4 Chairs & Gold Centerpieces!
    for (const [tx, tz] of [[-6.5, -8.5], [0.0, -8.5], [6.5, -8.5], [8.6, 6.8]]) {
      cylinder(fg, 1.35, 1.35, 0.08, [tx, F3_Y + 0.78, tz], creamMarbleMat, 16);
      cylinder(fg, 0.14, 0.34, 0.74, [tx, F3_Y + 0.37, tz], mirrorGoldMat, 10);
      cylinder(fg, 0.18, 0.12, 0.28, [tx, F3_Y + 0.96, tz], mirrorGoldMat, 10); // Centerpiece vase
      for (let ci = 0; ci < 4; ci++) {
        const ca = ci * Math.PI * 0.5 + 0.4;
        const chx = tx + Math.cos(ca) * 1.62;
        const chz = tz + Math.sin(ca) * 1.62;
        box(fg, [0.46, 0.46, 0.46], [chx, F3_Y + 0.24, chz], leatherCaramelMat);
      }
      addLocalSeat(tx, F3_Y + 0.48, tz + 1.55, Math.PI, 'Grand Banquet Hall Chair');
    }
    // 3 Grand Gold Ring Chandeliers across Banquet Hall
    for (const [cx0, cz0] of [[-6.0, 7.2], [5.5, 7.2], [0.0, -9.0]]) {
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.07, 8, 22), mirrorGoldMat);
      r1.rotation.x = Math.PI * 0.5;
      r1.position.set(cx0, F4_Y - 0.65, cz0);
      fg.add(r1);
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.04, 6, 22), warmCoveMat);
      r2.rotation.x = Math.PI * 0.5;
      r2.position.set(cx0, F4_Y - 0.68, cz0);
      fg.add(r2);
    }
    // Structural ceiling slab closing top of 3F Podium (`y = F4_Y = 12.20`)
    addFloorSlabWithCutouts(fg, Z_BACK + 0.2, Z_PODIUM - 0.15, F4_Y, acpWhiteMat, true, 2.4);
  }

  // =========================================================================
  // 8. FLOOR 3 — 5F DELUXE & SUPER DELUXE GUESTROOM FLOOR (Rooms 501–506, 15.60m)
  // =========================================================================
  {
    const fg = floorGroups[3];
    addFloorSlabWithCutouts(fg, Z_BACK + 0.2, Z_FRONT - 0.2, F5_Y, creamMarbleMat, true, 1.8);
    // Floor ceiling slab at F6_Y (19.00)
    addFloorSlabWithCutouts(fg, Z_BACK + 0.2, Z_FRONT - 0.2, F6_Y, creamMarbleMat, true, 1.8);

    // Central Hotel Corridor (`lx = -2.0 .. +2.0`, `lz = -17.5 .. +4.0`) + 4 Openable Walkable Deluxe Guestrooms!
    // Left Corridor Wall (Rooms 501 Front Curved Deluxe + 503 Rear Deluxe)
    addLocalSolidBox(fg, -2.25, -2.0, -18.2, -13.0, F5_Y, F6_Y, interiorPlasterMat);
    addLocalSolidBox(fg, -2.25, -2.0, -11.6, -5.2, F5_Y, F6_Y, interiorPlasterMat);
    addLocalSolidBox(fg, -2.25, -2.0, -3.8, 4.2, F5_Y, F6_Y, interiorPlasterMat);
    addLocalSolidBox(fg, -11.9, -2.0, -4.4, -4.15, F5_Y, F6_Y, interiorPlasterMat);
    addLocalSolidBox(fg, -11.9, -2.0, 4.0, 4.25, F5_Y, F6_Y, interiorPlasterMat);
    // Right Corridor Wall (Room 502 Front Super Deluxe w/ Doorway + Room 504 Rear Classic Room)
    addLocalSolidBox(fg, 5.65, 5.90, -18.2, -13.0, F5_Y, F6_Y, interiorPlasterMat);
    addLocalSolidBox(fg, 5.65, 5.90, -11.6, -4.2, F5_Y, F6_Y, interiorPlasterMat);
    addLocalSolidBox(fg, 5.65, 11.9, -4.4, -4.15, F5_Y, F6_Y, interiorPlasterMat);
    addLocalSolidBox(fg, 5.65, 6.20, 4.0, 4.25, F5_Y, F6_Y, interiorPlasterMat);
    addLocalSolidBox(fg, 7.45, 11.9, 4.0, 4.25, F5_Y, F6_Y, interiorPlasterMat);

    // Openable Espresso Wood Guestroom Doors ([E]!)
    addLocalHingedDoor({ lx: -2.12, ly: F5_Y + 0.02, lz: -5.15, width: 1.25, height: 2.30, axis: 'Z', swingSign: -1, label: 'Room 501 · City Suite', startOpen: true, minY: F5_Y });
    addLocalHingedDoor({ lx: 6.22, ly: F5_Y + 0.02, lz: 4.12, width: 1.22, height: 2.30, axis: 'X', swingSign: 1, label: 'Room 502 · Super Deluxe Room', startOpen: true, minY: F5_Y });
    addLocalHingedDoor({ lx: -2.12, ly: F5_Y + 0.02, lz: -12.95, width: 1.25, height: 2.30, axis: 'Z', swingSign: -1, label: 'Room 503 · Deluxe King Room', startOpen: true, minY: F5_Y });
    addLocalHingedDoor({ lx: 5.78, ly: F5_Y + 0.02, lz: -12.95, width: 1.25, height: 2.30, axis: 'Z', swingSign: 1, label: 'Room 504 · Classic Room', startOpen: true, minY: F5_Y });

    // Luxury Royal Burgundy Corridor Carpet Runner & Warm Wall Sconces (`lx = -1.6 .. +5.4, lz = -17.5 .. +3.6`)!
    box(fg, [2.8, 0.018, 13.8], [1.8, F5_Y + 0.02, -10.4], carpetRoyalMat, { castShadow: false });
    for (const sz of [-15.2, -9.4, -3.5]) {
      box(fg, [0.10, 0.32, 0.16], [-1.92, F5_Y + 2.18, sz], warmCoveMat, { castShadow: false });
      box(fg, [0.10, 0.32, 0.16], [5.58, F5_Y + 2.18, sz], warmCoveMat, { castShadow: false });
    }
    // Framed Khulna / Sundarbans Heritage Art Canvases along 5F Corridor
    for (const az of [-15.2, -9.4, -7.0]) {
      box(fg, [0.05, 0.96, 1.24], [-1.94, F5_Y + 1.65, az], woodWalnutMat, { castShadow: false });
      box(fg, [0.06, 0.80, 1.06], [-1.92, F5_Y + 1.65, az], cityGreenMat, { castShadow: false });
    }
    // Glowing Brass Room Number Plaques beside guestroom entrances (official Hotel City Inn room tiers!)
    for (const [px, pz, ry, num, tier] of [
      [-1.96, -3.6, Math.PI * 0.5, '501', 'CITY SUITE'],
      [8.0, 3.96, Math.PI, '502', 'SUPER DELUXE'],
      [-1.96, -11.4, Math.PI * 0.5, '503', 'DELUXE KING'],
      [5.62, -11.4, -Math.PI * 0.5, '504', 'CLASSIC ROOM'],
    ]) {
      const numMat = new THREE.MeshStandardMaterial({
        map: makeHotelSignTex({ title: `ROOM ${num}`, subtitle: tier, bg: '#1e1b18', fg: '#facc15', accent: '#eab308', w: 256, h: 128 }),
        emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.25,
      });
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.24), numMat);
      plaque.position.set(px, F5_Y + 1.72, pz);
      plaque.rotation.y = ry;
      fg.add(plaque);
    }

    // Furnish Rooms 501, 502 (Curved Front Bay Suites!) & 503, 504 (Rear Deluxe Rooms) — EXACT Google Maps Guestroom Photo + En-Suite Baths!
    const roomSpecs = [
      { cx: -6.8, cz: 7.4, bedX: -6.8, bedZ: 5.6, yaw: 0, lbl: 'Room 501 King Bed', bathX: -10.8, bathZ: 5.5 },
      { cx: 8.6, cz: 7.4, bedX: 8.8, bedZ: 5.6, yaw: 0, lbl: 'Room 502 King Bed', bathX: 6.4, bathZ: 5.5 },
      { cx: -7.0, cz: -10.5, bedX: -9.8, bedZ: -10.5, yaw: Math.PI * 0.5, lbl: 'Room 503 King Bed', bathX: -4.2, bathZ: -15.8 },
      { cx: 8.8, cz: -10.5, bedX: 10.0, bedZ: -10.5, yaw: -Math.PI * 0.5, lbl: 'Room 504 King Bed', bathX: 7.6, bathZ: -15.8 },
    ];
    for (const r of roomSpecs) {
      // Geometric Warm LED Cove Recessed Tray Ceiling (signature City Inn guestroom ceiling!)
      box(fg, [3.6, 0.05, 0.14], [r.cx, F6_Y - 0.24, r.cz - 1.6], warmCoveMat, { castShadow: false });
      box(fg, [3.6, 0.05, 0.14], [r.cx, F6_Y - 0.24, r.cz + 1.6], warmCoveMat, { castShadow: false });
      box(fg, [0.14, 0.05, 3.2], [r.cx - 1.75, F6_Y - 0.24, r.cz], warmCoveMat, { castShadow: false });
      box(fg, [0.14, 0.05, 3.2], [r.cx + 1.75, F6_Y - 0.24, r.cz], warmCoveMat, { castShadow: false });
      // Real 3D Luxury King Bed GLB + Bedside Nightstands w/ Warm Glowing Lamps + Study Desk w/ Laptop + Wardrobe + TV + Split AC!
      addLocalGLB(GLB_BED_URL, r.bedX, F5_Y + 0.04, r.bedZ, 1.25, r.yaw, { maxDist: 42 });
      addLocalSeat(r.bedX, F5_Y + 0.62, r.bedZ, r.yaw, r.lbl);
      // Flanking nightstands & warm fabric bedside lamps
      for (const sOff of [-1.45, 1.45]) {
        const nx = r.yaw === 0 ? r.bedX + sOff : r.bedX;
        const nz = r.yaw === 0 ? r.bedZ - 0.55 : r.bedZ + sOff;
        box(fg, [0.52, 0.54, 0.46], [nx, F5_Y + 0.27, nz], woodWalnutMat);
        cylinder(fg, 0.04, 0.06, 0.28, [nx, F5_Y + 0.68, nz], mirrorGoldMat, 8);
        cylinder(fg, 0.14, 0.18, 0.22, [nx, F5_Y + 0.90, nz], warmCoveMat, 10);
      }
      // Curved Wood TV Console + Flat-Screen TV + Study Desk w/ Laptop + Kettle Mini-Bar + Split AC
      box(fg, [1.55, 0.10, 0.44], [r.cx, F5_Y + 0.78, r.cz + 2.8], woodWalnutMat);
      box(fg, [1.32, 0.78, 0.07], [r.cx, F5_Y + 1.52, r.cz + 2.95], darkMetalMat);
      box(fg, [0.92, 0.28, 0.24], [r.cx, F5_Y + 2.85, r.cz + 2.85], acWhiteMat);
      // Espresso Wardrobe + Mini-Bar Counter
      box(fg, [1.35, 2.25, 0.58], [r.cx - 2.35, F5_Y + 1.12, r.cz - 1.2], woodWalnutMat);
      box(fg, [0.40, 0.03, 0.28], [r.cx + 1.15, F5_Y + 0.85, r.cz + 2.75], chromeMat); // Silver laptop on desk corner
      // Walk-In Glass-Partitioned Tiled En-Suite Bathroom Vanity & Rain Shower!
      box(fg, [0.06, 2.45, 1.95], [r.bathX, F5_Y + 1.24, r.bathZ], clearGlassMat, { castShadow: false });
      box(fg, [1.10, 0.84, 0.54], [r.bathX + (r.bathX < 0 ? 0.65 : -0.65), F5_Y + 0.42, r.bathZ - 0.65], emperadorMarbleMat);
      cylinder(fg, 0.24, 0.18, 0.14, [r.bathX + (r.bathX < 0 ? 0.65 : -0.65), F5_Y + 0.88, r.bathZ - 0.65], porcelainWhiteMat, 10);
      box(fg, [0.95, 1.05, 0.04], [r.bathX + (r.bathX < 0 ? 0.65 : -0.65), F5_Y + 1.56, r.bathZ - 0.90], chromeMat);
      // Grey Greek-Key Patterned Curtains framing guestroom windows!
      box(fg, [0.55, 2.5, 0.08], [r.cx - 1.85, F5_Y + 1.65, r.cz + 3.2], curtainFabricMat, { castShadow: false });
      box(fg, [0.55, 2.5, 0.08], [r.cx + 1.85, F5_Y + 1.65, r.cz + 3.2], curtainFabricMat, { castShadow: false });
    }
  }

  // =========================================================================
  // 9. FLOOR 4 — 7F MODERN FITNESS CENTER / GYM, CEDAR SAUNA & STEAM HEALTH CLUB (22.40m)
  // =========================================================================
  {
    const fg = floorGroups[4];
    addFloorSlabWithCutouts(fg, Z_BACK + 0.2, Z_FRONT - 0.2, F7_Y, gymRubberMat, true, 2.4);
    // Clean white ceiling soffit over Rear-East Health Club & Rear-West Hallway (8F front tower & pool deck sit at F8_Y)
    box(fg, [14.0, 0.08, 15.2], [4.9, F8_Y - 0.24, -10.6], ceilingWhiteMat, { castShadow: false });
    box(fg, [2.8, 0.08, 15.2], [-10.5, F8_Y - 0.24, -10.6], ceilingWhiteMat, { castShadow: false });
    box(fg, [7.0, 0.08, 2.0], [-5.6, F8_Y - 0.24, -3.9], ceilingWhiteMat, { castShadow: false });

    // Structural Pool-Underside Locker Core (`lx ∈ [-9.1, -2.1], lz ∈ [-16.9, -4.7]`) — zero head-clipping under 8F pool basin!
    addLocalSolidBox(fg, -9.1, -2.1, -16.9, -4.7, F7_Y, F8_Y - 0.2, interiorPlasterMat);
    // Walnut & Gold Health Club Lockers + Changing Bench along East face of Locker Core (`lx = -2.1`)
    for (let kz = -15.4; kz <= -5.8; kz += 0.95) {
      box(fg, [0.42, 2.05, 0.86], [-1.88, F7_Y + 1.04, kz], woodWalnutMat);
      box(fg, [0.04, 0.18, 0.04], [-1.66, F7_Y + 1.15, kz + 0.3], mirrorGoldMat);
    }
    box(fg, [0.52, 0.44, 3.6], [-0.95, F7_Y + 0.22, -10.6], woodWalnutMat);
    addLocalSeat(-0.95, F7_Y + 0.46, -10.6, Math.PI * 0.5, '7F Health Club Locker Bench');

    // Illuminated Fitness Center Marquee Plaque above panoramic entrance
    const gymSignTex = makeHotelSignTex({ title: 'CITY INN FITNESS CENTER & HEALTH CLUB', subtitle: 'CARDIO GYM · CEDAR DRY SAUNA · STEAM BATH', bg: '#0f172a', fg: '#ffffff', accent: '#38bdf8', w: 896, h: 180 });
    const gymSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 0.92),
      new THREE.MeshStandardMaterial({ map: gymSignTex, emissive: 0xffffff, emissiveMap: gymSignTex, emissiveIntensity: 0.62, roughness: 0.24 }),
    );
    gymSign.position.set(0.0, F7_Y + 2.86, 1.98);
    fg.add(gymSign);

    // Panoramic Front Cardio Row (`lz = +8.2`, facing Majid Sarani window!): 4 Motorized 3D Treadmills + 2 Spin Bikes
    for (const tx of [-9.2, -6.2, -3.2, 2.8]) {
      box(fg, [0.88, 0.16, 1.95], [tx, F7_Y + 0.10, 8.2], darkMetalMat); // Deck
      box(fg, [0.72, 0.03, 1.65], [tx, F7_Y + 0.19, 8.1], gymRubberMat, { castShadow: false }); // Running belt
      box(fg, [0.86, 0.28, 0.44], [tx, F7_Y + 0.26, 9.02], acpCharcoalMat); // Motor hood
      cylinder(fg, 0.035, 0.035, 1.18, [tx - 0.39, F7_Y + 0.72, 8.95], chromeMat, 8);
      cylinder(fg, 0.035, 0.035, 1.18, [tx + 0.39, F7_Y + 0.72, 8.95], chromeMat, 8);
      rodBetween(fg, [tx - 0.39, F7_Y + 1.06, 8.95], [tx - 0.39, F7_Y + 1.02, 8.25], 0.03, darkMetalMat, 6);
      rodBetween(fg, [tx + 0.39, F7_Y + 1.06, 8.95], [tx + 0.39, F7_Y + 1.02, 8.25], 0.03, darkMetalMat, 6);
      const con = box(fg, [0.84, 0.34, 0.16], [tx, F7_Y + 1.32, 8.98], darkMetalMat);
      con.rotation.x = -0.45;
      const scr = box(fg, [0.56, 0.22, 0.04], [tx, F7_Y + 1.34, 8.92], coolLedMat, { castShadow: false });
      scr.rotation.x = -0.45;
      localColliders.push({ minX: tx - 0.55, maxX: tx + 0.55, minZ: 7.1, maxZ: 9.4, minY: F7_Y, maxY: F7_Y + 1.5 });
    }
    for (const bx of [6.4, 9.2]) {
      box(fg, [0.58, 0.08, 1.28], [bx, F7_Y + 0.06, 8.2], darkMetalMat);
      cylinder(fg, 0.24, 0.24, 0.08, [bx, F7_Y + 0.42, 8.65], chromeMat, 14).rotation.z = Math.PI * 0.5; // Flywheel
      cylinder(fg, 0.035, 0.04, 0.88, [bx, F7_Y + 0.48, 7.82], chromeMat, 8);
      box(fg, [0.24, 0.07, 0.30], [bx, F7_Y + 0.94, 7.82], leatherCaramelMat);
      cylinder(fg, 0.035, 0.04, 0.98, [bx, F7_Y + 0.52, 8.58], chromeMat, 8);
      box(fg, [0.48, 0.05, 0.22], [bx, F7_Y + 1.04, 8.58], darkMetalMat);
      addLocalSeat(bx, F7_Y + 0.96, 7.82, 0, '7F Fitness Spin Bike');
    }

    // Strength Training Zone: Olympic Bench / Squat Rack, Loaded Barbell, 2-Tier Chrome Dumbbell Rack & Cable Multi-Gym
    // Olympic Bench Press Station (`lx = -8.4, lz = +3.6`)
    for (const rx of [-9.05, -7.75]) {
      cylinder(fg, 0.045, 0.045, 1.92, [rx, F7_Y + 0.98, 4.15], chromeMat, 8);
    }
    rodBetween(fg, [-9.55, F7_Y + 1.18, 4.15], [-7.25, F7_Y + 1.18, 4.15], 0.025, chromeMat, 8); // Barbell bar
    cylinder(fg, 0.24, 0.24, 0.08, [-9.42, F7_Y + 1.18, 4.15], darkMetalMat, 14).rotation.z = Math.PI * 0.5;
    cylinder(fg, 0.24, 0.24, 0.08, [-7.38, F7_Y + 1.18, 4.15], darkMetalMat, 14).rotation.z = Math.PI * 0.5;
    box(fg, [0.38, 0.48, 1.25], [-8.4, F7_Y + 0.26, 3.45], leatherCaramelMat);
    addLocalSeat(-8.4, F7_Y + 0.52, 3.35, 0, '7F Olympic Bench Press');

    // 2-Tier Chrome Dumbbell Rack (`lx = -5.4, lz = +3.2`)
    box(fg, [2.2, 0.88, 0.52], [-5.4, F7_Y + 0.44, 3.2], darkMetalMat);
    for (let di = 0; di < 5; di++) {
      const dx = -6.2 + di * 0.40;
      rodBetween(fg, [dx, F7_Y + 0.96, 3.08], [dx, F7_Y + 0.96, 3.32], 0.024, chromeMat, 6);
      cylinder(fg, 0.08, 0.08, 0.06, [dx, F7_Y + 0.96, 3.06], darkMetalMat, 10).rotation.x = Math.PI * 0.5;
      cylinder(fg, 0.08, 0.08, 0.06, [dx, F7_Y + 0.96, 3.34], darkMetalMat, 10).rotation.x = Math.PI * 0.5;
    }
    // Cable Pull-Down Multi-Gym Tower (`lx = -11.0, lz = +3.8`)
    addLocalSolidBox(fg, -11.55, -10.55, 3.35, 4.25, F7_Y, F7_Y + 2.15, darkMetalMat);
    rodBetween(fg, [-10.55, F7_Y + 2.10, 3.8], [-9.95, F7_Y + 2.10, 3.8], 0.032, chromeMat, 8);
    box(fg, [0.36, 0.44, 0.46], [-10.05, F7_Y + 0.24, 3.8], leatherCaramelMat);

    // Full-Height Gym Wall Mirror (`lx = +11.82`), Stretching/Yoga Mats & Hydration Towel Bar
    box(fg, [0.05, 2.65, 7.6], [HALF_W - 0.36, F7_Y + 1.42, 6.2], chromeMat, { castShadow: false });
    box(fg, [0.85, 0.025, 1.95], [7.8, F7_Y + 0.02, 4.4], towelTealMat, { castShadow: false });
    box(fg, [0.85, 0.025, 1.95], [9.6, F7_Y + 0.02, 4.4], carpetRoyalMat, { castShadow: false });
    addLocalSolidBox(fg, 10.6, 11.7, 0.6, 2.0, F7_Y, F7_Y + 0.96, creamMarbleMat);
    for (const tz of [0.95, 1.35]) {
      cylinder(fg, 0.12, 0.12, 0.32, [11.15, F7_Y + 1.08, tz], porcelainWhiteMat, 10).rotation.z = Math.PI * 0.5;
    }
    for (const [ax, az] of [[-7.0, 10.8], [6.8, 10.8]]) {
      box(fg, [1.05, 0.28, 0.24], [ax, F7_Y + 2.86, az], acWhiteMat);
    }

    // Rear-East Wellness Suite: Cedar Dry Sauna (`lx = +6.4..+11.8, lz = -18.0..-11.6`) + Glass Steam Room (`lx = +1.0..+5.2, lz = -18.0..-12.6`)
    addLocalSolidBox(fg, 6.2, 6.45, -18.1, -11.6, F7_Y, F8_Y - 0.2, saunaCedarMat);
    addLocalSolidBox(fg, 7.7, 11.8, -11.8, -11.55, F7_Y, F8_Y - 0.2, saunaCedarMat);
    addLocalHingedDoor({ lx: 6.48, ly: F7_Y + 0.02, lz: -11.68, width: 1.20, height: 2.25, axis: 'X', swingSign: 1, mat: saunaCedarMat, label: '7F Cedar Dry Sauna Room', startOpen: true, minY: F7_Y });
    // Interior cedar slat walls, glowing volcanic rock stove & 2-tier sauna benches!
    box(fg, [5.1, 2.6, 0.08], [9.1, F7_Y + 1.35, -18.05], saunaCedarMat, { castShadow: false });
    box(fg, [0.08, 2.6, 6.1], [11.78, F7_Y + 1.35, -14.8], saunaCedarMat, { castShadow: false });
    box(fg, [0.68, 0.78, 0.68], [11.1, F7_Y + 0.40, -12.6], darkMetalMat); // Sauna heater stove
    cylinder(fg, 0.28, 0.26, 0.14, [11.1, F7_Y + 0.84, -12.6], warmCoveMat, 12); // Glowing volcanic ember coals!
    box(fg, [4.6, 0.45, 0.85], [9.1, F7_Y + 0.24, -17.3], saunaCedarMat);
    box(fg, [4.6, 0.35, 0.65], [9.1, F7_Y + 0.78, -17.55], saunaCedarMat);
    addLocalSeat(9.1, F7_Y + 0.96, -17.55, 0, '7F Cedar Dry Sauna Bench');

    // Glass-Walled Steam Room (`lx = +1.0..+5.2, lz = -18.0..-12.6`)
    box(fg, [0.08, 3.1, 5.4], [1.0, F7_Y + 1.55, -15.3], clearGlassMat, { castShadow: false });
    box(fg, [0.08, 3.1, 5.4], [5.2, F7_Y + 1.55, -15.3], clearGlassMat, { castShadow: false });
    box(fg, [1.8, 3.1, 0.08], [4.3, F7_Y + 1.55, -12.6], clearGlassMat, { castShadow: false });
    localColliders.push({ minX: 0.9, maxX: 1.1, minZ: -18.1, maxZ: -12.5, minY: F7_Y, maxY: F8_Y });
    localColliders.push({ minX: 5.1, maxX: 5.3, minZ: -18.1, maxZ: -12.5, minY: F7_Y, maxY: F8_Y });
    localColliders.push({ minX: 3.4, maxX: 5.2, minZ: -12.72, maxZ: -12.48, minY: F7_Y, maxY: F8_Y });
    addLocalHingedDoor({ lx: 1.06, ly: F7_Y + 0.02, lz: -12.6, width: 1.25, height: 2.25, axis: 'X', swingSign: 1, mat: clearGlassMat, label: '7F Aromatherapy Steam Room', startOpen: true, minY: F7_Y });
    box(fg, [3.8, 0.52, 0.95], [3.1, F7_Y + 0.26, -17.3], porcelainWhiteMat);
    box(fg, [3.6, 0.06, 0.08], [3.1, F7_Y + 0.42, -16.82], aquaLedMat, { castShadow: false });
    addLocalSeat(3.1, F7_Y + 0.54, -17.3, 0, '7F Steam Bath Marble Bench');

    // Spa Relaxation Lounge (`lx = +3.2..+9.4, lz = -8.6..-5.2`)
    for (const [rx, rz] of [[4.2, -7.2], [8.2, -7.2]]) {
      addLocalGLB(GLB_CHAIR_URL, rx, F7_Y + 0.04, rz, 0.95, 0, { maxDist: 44 });
      addLocalSeat(rx, F7_Y + 0.48, rz, 0, '7F Health Club Spa Lounger');
    }
    addLocalGLB(GLB_PALM_URL, 10.6, F7_Y + 0.04, -5.0, 1.85, 0.7, { maxDist: 48 });

    // 7F Ceiling Recessed LED Panels
    for (const lx of [-8.0, 0.0, 8.0]) {
      box(fg, [2.2, 0.05, 0.24], [lx, F8_Y - 0.22, 6.2], coolLedMat, { castShadow: false });
    }
    for (const lz of [-10.0, -5.2]) {
      box(fg, [2.2, 0.05, 0.24], [4.8, F8_Y - 0.29, lz], coolLedMat, { castShadow: false });
    }
  }

  // =========================================================================
  // 10. FLOOR 5 — 8F PLATINUM / PRESIDENTIAL SUITES & LEGENDARY ROOFTOP SWIMMING POOL DECK (25.80m!)
  // =========================================================================
  {
    const fg = floorGroups[5];
    // Front Tower 8F Platinum Suite Floor (`lz = -3.0 .. +11.5`) + Ceiling at F9_Y (29.20)
    addFloorSlabWithCutouts(fg, Z_MID_SPLIT, Z_FRONT - 0.2, F8_Y, creamMarbleMat, true, 1.8);
    addFloorSlabWithCutouts(fg, Z_MID_SPLIT, Z_FRONT - 0.2, F9_Y, creamMarbleMat, true, 1.8);

    const platSignTex = makeHotelSignTex({ title: '801 PLATINUM PRESIDENTIAL SUITE', subtitle: 'VIP LIVING · PRIVATE ROOFTOP POOL ACCESS', bg: '#1e1b18', fg: '#facc15', accent: '#eab308', w: 640, h: 140 });
    const platSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.62),
      new THREE.MeshStandardMaterial({ map: platSignTex, emissive: 0xffffff, emissiveMap: platSignTex, emissiveIntensity: 0.56, roughness: 0.24 }),
    );
    platSign.position.set(0.0, F8_Y + 2.68, 2.02);
    fg.add(platSign);

    // Executive Platinum Suite Furniture overlooking curved NW Majid Sarani window!
    addLocalGLB(GLB_BED_URL, -6.5, F8_Y + 0.04, 6.2, 1.32, 0, { maxDist: 44 });
    addLocalGLB(GLB_SOFA_URL, 7.6, F8_Y + 0.04, 6.2, 0.94, Math.PI, { maxDist: 44 });
    box(fg, [1.60, 0.42, 0.95], [7.6, F8_Y + 0.21, 4.4], emperadorMarbleMat);
    for (const sOff of [-1.5, 1.5]) {
      box(fg, [0.52, 0.54, 0.46], [-6.5 + sOff, F8_Y + 0.27, 5.5], woodWalnutMat);
      cylinder(fg, 0.14, 0.18, 0.22, [-6.5 + sOff, F8_Y + 0.72, 5.5], warmCoveMat, 10);
    }
    addLocalSeat(-6.5, F8_Y + 0.62, 6.2, 0, '8F Platinum Suite King Bed');
    addLocalSeat(7.6, F8_Y + 0.48, 6.2, Math.PI, '8F Executive Lounge Sofa');
    for (const lx of [-6.5, 0.0, 7.5]) box(fg, [2.0, 0.05, 0.22], [lx, F9_Y - 0.22, 6.0], warmCoveMat, { castShadow: false });

    // === LEGENDARY 8TH-FLOOR REAR ROOFTOP SWIMMING POOL & OCULUS PAVILION DECK (`lz = -18.5 .. -3.0`) ===
    // 1) Beige Square Deck Tiles w/ Charcoal/Black Linear Stripes surrounding Pool Basin!
    const py = F8_Y;
    // Deck strips leaving rectangular Pool basin (`lx = -8.3..-2.9, lz = -16.1..-5.5`) recessed cleanly!
    box(fg, [3.9, 0.22, 15.5], [-10.25, py - 0.11, -10.75], poolDeckMat, { uvScale: 2.2, castShadow: false }); // NE Deck Strip
    box(fg, [15.1, 0.22, 15.5], [4.65, py - 0.11, -10.75], poolDeckMat, { uvScale: 2.2, castShadow: false });  // SW Lounge & Pavilion Deck
    box(fg, [5.6, 0.22, 2.5], [-5.6, py - 0.11, -4.25], poolDeckMat, { uvScale: 2.2, castShadow: false });     // North Pool Apron
    box(fg, [5.6, 0.22, 2.4], [-5.6, py - 0.11, -17.3], poolDeckMat, { uvScale: 2.2, castShadow: false });     // South Pool Apron

    // 2) Large Rectangular Blue-Mosaic Swimming Pool (`5.4m × 10.6m`, depth `1.35m`!)
    box(fg, [POOL_W + 0.3, 0.16, POOL_D + 0.3], [POOL_CX, py - 1.38, POOL_CZ], poolMosaicMat, { uvScale: 1.5, castShadow: false });
    box(fg, [0.16, 1.38, POOL_D], [POOL_CX - POOL_W * 0.5, py - 0.69, POOL_CZ], poolMosaicMat, { uvScale: 1.4, castShadow: false });
    box(fg, [0.16, 1.38, POOL_D], [POOL_CX + POOL_W * 0.5, py - 0.69, POOL_CZ], poolMosaicMat, { uvScale: 1.4, castShadow: false });
    box(fg, [POOL_W, 1.38, 0.16], [POOL_CX, py - 0.69, POOL_CZ - POOL_D * 0.5], poolMosaicMat, { uvScale: 1.4, castShadow: false });
    box(fg, [POOL_W, 1.38, 0.16], [POOL_CX, py - 0.69, POOL_CZ + POOL_D * 0.5], poolMosaicMat, { uvScale: 1.4, castShadow: false });
    // Deep-blue mosaic pool coping border + Brushed Chrome Pool Ladder!
    box(fg, [POOL_W + 0.65, 0.08, 0.32], [POOL_CX, py + 0.04, POOL_CZ + POOL_D * 0.5 + 0.14], poolBorderMat, { castShadow: false });
    box(fg, [POOL_W + 0.65, 0.08, 0.32], [POOL_CX, py + 0.04, POOL_CZ - POOL_D * 0.5 - 0.14], poolBorderMat, { castShadow: false });
    box(fg, [0.32, 0.08, POOL_D + 0.4], [POOL_CX - POOL_W * 0.5 - 0.14, py + 0.04, POOL_CZ], poolBorderMat, { castShadow: false });
    box(fg, [0.32, 0.08, POOL_D + 0.4], [POOL_CX + POOL_W * 0.5 + 0.14, py + 0.04, POOL_CZ], poolBorderMat, { castShadow: false });
    for (const lz of [POOL_CZ + 3.4, POOL_CZ + 4.1]) {
      cylinder(fg, 0.024, 0.024, 1.85, [POOL_CX + POOL_W * 0.5 - 0.14, py - 0.20, lz], chromeMat, 8);
    }
    // Underwater Aqua-Cyan Resort LED Strip Lighting along all 4 inner pool walls (crystal resort-blue glow day & night!)
    box(fg, [POOL_W - 0.24, 0.08, 0.05], [POOL_CX, py - 0.52, POOL_CZ + POOL_D * 0.5 - 0.11], aquaLedMat, { castShadow: false });
    box(fg, [POOL_W - 0.24, 0.08, 0.05], [POOL_CX, py - 0.52, POOL_CZ - POOL_D * 0.5 + 0.11], aquaLedMat, { castShadow: false });
    box(fg, [0.05, 0.08, POOL_D - 0.24], [POOL_CX - POOL_W * 0.5 + 0.11, py - 0.52, POOL_CZ], aquaLedMat, { castShadow: false });
    box(fg, [0.05, 0.08, POOL_D - 0.24], [POOL_CX + POOL_W * 0.5 - 0.11, py - 0.52, POOL_CZ], aquaLedMat, { castShadow: false });
    // Live Animated Hyper-Water Pool Surface!
    const poolWaterMat = waterHub
      ? waterHub.createWaterMaterial('pool', { polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
      : new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.08, metalness: 0.05, clearcoat: 1.0, transparent: true, opacity: 0.84 });
    const poolWaterMesh = new THREE.Mesh(createSubdividedRectWaterGeometry(POOL_W - 0.16, POOL_D - 0.16, 20, 32), poolWaterMat);
    poolWaterMesh.position.set(POOL_CX, py - 0.16, POOL_CZ);
    fg.add(poolWaterMesh);

    // 3) TRUE HOLLOW Raised Circular Blue-Mosaic Kids / Jacuzzi Pool (`r = 2.05m` w/ recessed crystal-blue water & aqua LED ring!)
    {
      const jWallShape = new THREE.Shape();
      jWallShape.absarc(0, 0, JACUZZI_R + 0.28, 0, Math.PI * 2, false);
      const jHole = new THREE.Path();
      jHole.absarc(0, 0, JACUZZI_R, 0, Math.PI * 2, true);
      jWallShape.holes.push(jHole);
      const jWallGeo = new THREE.ExtrudeGeometry(jWallShape, { depth: 0.64, bevelEnabled: false, curveSegments: 28 });
      jWallGeo.rotateX(-Math.PI * 0.5);
      const jWallMesh = new THREE.Mesh(jWallGeo, poolBorderMat);
      jWallMesh.position.set(JACUZZI_CX, py, JACUZZI_CZ);
      fg.add(jWallMesh);
      // Recessed bright turquoise mosaic basin floor + glowing underwater aqua LED ring!
      const jFloor = new THREE.Mesh(new THREE.CircleGeometry(JACUZZI_R + 0.02, 28), poolMosaicMat);
      jFloor.rotation.x = -Math.PI * 0.5;
      jFloor.position.set(JACUZZI_CX, py + 0.10, JACUZZI_CZ);
      fg.add(jFloor);
      const jLed = new THREE.Mesh(new THREE.TorusGeometry(JACUZZI_R - 0.05, 0.04, 6, 28), aquaLedMat);
      jLed.rotation.x = Math.PI * 0.5;
      jLed.position.set(JACUZZI_CX, py + 0.36, JACUZZI_CZ);
      fg.add(jLed);
      const jWater = new THREE.Mesh(new THREE.CircleGeometry(JACUZZI_R - 0.02, 28), poolWaterMat);
      jWater.rotation.x = -Math.PI * 0.5;
      jWater.position.set(JACUZZI_CX, py + 0.52, JACUZZI_CZ);
      fg.add(jWater);
    }

    // 4) Iconic Covered Poolside Pavilion w/ Rust/Ochre Stacked-Stone Columns & TRUE CIRCULAR OPEN-SKY OCULUS DRAPED IN HANGING GREEN VINES!
    {
      const pavCx = 6.2, pavCz = -8.4, pavW = 7.4, pavD = 7.2, pavH = 3.45;
      // Paired rust/ochre stacked-stone columns at all 4 pavilion corners
      for (const px of [pavCx - 3.2, pavCx + 3.2]) {
        for (const pz of [pavCz - 3.1, pavCz + 3.1]) {
          addLocalSolidBox(fg, px - 0.32, px + 0.32, pz - 0.32, pz + 0.32, py, py + pavH, travertineStoneMat, { uvScale: 1.6 });
        }
      }
      // Smooth white pavilion canopy slab pierced by a TRUE CIRCULAR OPEN-SKY OCULUS (r = 1.85m)!
      const oShape = new THREE.Shape();
      oShape.moveTo(-pavW * 0.5, -pavD * 0.5);
      oShape.lineTo(pavW * 0.5, -pavD * 0.5);
      oShape.lineTo(pavW * 0.5, pavD * 0.5);
      oShape.lineTo(-pavW * 0.5, pavD * 0.5);
      oShape.closePath();
      const hole = new THREE.Path();
      hole.absarc(0, 0, 1.85, 0, Math.PI * 2, true);
      oShape.holes.push(hole);
      const oGeo = new THREE.ExtrudeGeometry(oShape, { depth: 0.28, bevelEnabled: false, curveSegments: 24 });
      oGeo.rotateX(Math.PI * 0.5);
      const oMesh = new THREE.Mesh(oGeo, acpWhiteMat);
      oMesh.position.set(pavCx, py + pavH + 0.24, pavCz);
      oMesh.castShadow = true;
      fg.add(oMesh);
      // Warm LED oculus collar + Lush Hanging Green Vines draping gracefully down around the circular skylight!
      const oGlow = new THREE.Mesh(new THREE.TorusGeometry(1.90, 0.05, 6, 28), warmCoveMat);
      oGlow.rotation.x = Math.PI * 0.5;
      oGlow.position.set(pavCx, py + pavH + 0.02, pavCz);
      fg.add(oGlow);
      for (let v = 0; v < 22; v++) {
        const ang = (v / 22) * Math.PI * 2;
        const dropH = 0.55 + (v % 4) * 0.26;
        cylinder(fg, 0.055, 0.025, dropH, [pavCx + Math.cos(ang) * 1.84, py + pavH - dropH * 0.45, pavCz + Math.sin(ang) * 1.84], vineGreenMat, 5);
      }
      // Poolside Bar Counter, High Bar Stools, Backlit Mocktail Shelf & Warm Oculus Hanging Bulbs under the Pavilion!
      addLocalSolidBox(fg, pavCx + 1.8, pavCx + 2.8, pavCz - 2.2, pavCz + 2.2, py, py + 1.05, travertineStoneMat);
      box(fg, [1.12, 0.08, 4.5], [pavCx + 2.3, py + 1.09, pavCz], creamMarbleMat);
      box(fg, [0.06, 0.06, 4.3], [pavCx + 1.76, py + 0.96, pavCz], warmCoveMat, { castShadow: false });
      for (const bz of [-1.5, -0.5, 0.5, 1.5]) {
        cylinder(fg, 0.20, 0.20, 0.08, [pavCx + 1.15, py + 0.72, pavCz + bz], leatherCaramelMat, 12);
        cylinder(fg, 0.04, 0.14, 0.70, [pavCx + 1.15, py + 0.35, pavCz + bz], chromeMat, 8);
        cylinder(fg, 0.045, 0.032, 0.14, [pavCx + 2.05, py + 1.20, pavCz + bz], aquaLedMat, 8); // Tropical mocktail glass
        if (bz === -0.5 || bz === 0.5) addLocalSeat(pavCx + 1.15, py + 0.74, pavCz + bz, Math.PI * 0.5, '8F Poolside Bar Stool');
      }
      // Warm Edison pendant globes suspended softly around the vine-draped circular oculus!
      for (let p = 0; p < 6; p++) {
        const ang = (p / 6) * Math.PI * 2 + 0.25;
        const gx = pavCx + Math.cos(ang) * 1.45;
        const gz = pavCz + Math.sin(ang) * 1.45;
        cylinder(fg, 0.012, 0.012, 0.52, [gx, py + pavH - 0.26, gz], darkMetalMat, 5);
        cylinder(fg, 0.07, 0.07, 0.12, [gx, py + pavH - 0.55, gz], warmCoveMat, 8);
      }
    }

    // 5) White Curved Slatted S-Frame Sun Loungers w/ Turquoise Pool Towels & White Canvas Resort Umbrellas!
    for (const [lx, lz, flipX] of [
      [-1.15, -6.2, 1], [-1.15, -8.3, 1], [-1.15, -10.4, 1],
      [-10.2, -8.2, -1], [-10.2, -11.4, -1],
    ]) {
      box(fg, [1.85, 0.10, 0.72], [lx, py + 0.36, lz], loungeWhiteMat);
      box(fg, [0.58, 0.05, 0.62], [lx - flipX * 0.36, py + 0.43, lz], towelTealMat, { castShadow: false }); // Folded pool towel
      const back = box(fg, [0.72, 0.09, 0.70], [lx + flipX * 0.78, py + 0.56, lz], loungeWhiteMat);
      back.rotation.z = flipX * 0.48;
      box(fg, [1.65, 0.04, 0.05], [lx, py + 0.22, lz - 0.32], chromeMat, { castShadow: false });
      box(fg, [1.65, 0.04, 0.05], [lx, py + 0.22, lz + 0.32], chromeMat, { castShadow: false });
      if (lz === -8.3 || lz === -10.4) addLocalSeat(lx, py + 0.44, lz, -Math.PI * 0.5, 'City Inn Rooftop Pool Sun Lounger');
    }
    // 3 White Canvas Resort Umbrellas + Brushed Chrome Outdoor Poolside Rain Shower!
    for (const [ux, uz] of [[-0.4, -7.25], [-0.4, -9.35], [-10.8, -9.8]]) {
      cylinder(fg, 0.032, 0.038, 2.55, [ux, py + 1.28, uz], chromeMat, 8);
      cylinder(fg, 0.28, 0.32, 0.10, [ux, py + 0.05, uz], darkGraniteMat, 10);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.48, 8), loungeWhiteMat);
      canopy.position.set(ux, py + 2.52, uz);
      fg.add(canopy);
    }
    // Outdoor poolside stainless rain shower beside NE deck corner
    cylinder(fg, 0.04, 0.04, 2.35, [-10.8, py + 1.18, -5.8], chromeMat, 8);
    rodBetween(fg, [-10.8, py + 2.32, -5.8], [-10.35, py + 2.32, -5.8], 0.025, chromeMat, 6);
    cylinder(fg, 0.14, 0.12, 0.04, [-10.32, py + 2.26, -5.8], chromeMat, 10);
    // Warm architectural glowing deck bollards around pool perimeter!
    for (const [bx, bz] of [[-11.4, -7.2], [-11.4, -14.2], [-5.5, -17.8], [4.0, -17.8], [11.4, -14.2], [11.4, -6.5]]) {
      cylinder(fg, 0.075, 0.085, 0.62, [bx, py + 0.31, bz], darkMetalMat, 8);
      cylinder(fg, 0.068, 0.068, 0.14, [bx, py + 0.68, bz], warmCoveMat, 8);
    }

    // 6) Black Horizontal-Bar Metal Perimeter Safety Railings + Potted Palms & Warm Bollards!
    const buildPoolRail = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      for (const ry of [0.35, 0.65, 0.95, 1.16]) {
        const bar = box(fg, [0.055, 0.045, len], [mx, py + ry, mz], darkMetalMat, { castShadow: false });
        bar.rotation.y = yaw;
      }
      const posts = Math.max(2, Math.round(len / 2.6));
      for (let p = 0; p <= posts; p++) {
        const t = p / posts;
        box(fg, [0.07, 1.18, 0.07], [x0 + (x1 - x0) * t, py + 0.59, z0 + (z1 - z0) * t], darkMetalMat, { castShadow: false });
      }
      localColliders.push({
        minX: Math.min(x0, x1) - 0.22, maxX: Math.max(x0, x1) + 0.22,
        minZ: Math.min(z0, z1) - 0.22, maxZ: Math.max(z0, z1) + 0.22,
        minY: py, maxY: py + 1.35,
      });
    };
    buildPoolRail(-HALF_W + 0.22, Z_MID_SPLIT, -HALF_W + 0.22, Z_BACK + 0.22);
    buildPoolRail(-HALF_W + 0.22, Z_BACK + 0.22, HALF_W - 0.22, Z_BACK + 0.22);
    buildPoolRail(HALF_W - 0.22, Z_BACK + 0.22, HALF_W - 0.22, Z_MID_SPLIT);
    for (const [px, pz] of [[-11.2, -5.0], [-11.2, -16.8], [11.0, -16.8], [11.0, -4.5]]) {
      addLocalGLB(GLB_PALM_URL, px, py + 0.04, pz, 1.9, px * 0.3, { maxDist: 75 });
    }
  }

  // =========================================================================
  // 11. FLOOR 6 — RF LEVEL 10 SKY LOUNGE PENTHOUSE & CURVED PERGOLA OBSERVATORY (32.60m)
  // =========================================================================
  {
    const fg = floorGroups[6];
    addFloorSlabWithCutouts(fg, Z_MID_SPLIT + 0.1, Z_FRONT - 0.1, RF_Y, poolDeckMat, true, 2.0);
    // Safety Perimeter Parapet & Glass Balustrade overlooking Majid Sarani & Shib Bari More!
    for (const [rx0, rz0, rx1, rz1] of [
      [-HALF_W + 0.2, Z_MID_SPLIT + 0.2, HALF_W - 0.2, Z_MID_SPLIT + 0.2],
      [-HALF_W + 0.2, Z_MID_SPLIT + 0.2, -HALF_W + 0.2, Z_FRONT - 0.2],
      [HALF_W - 0.2, Z_MID_SPLIT + 0.2, HALF_W - 0.2, Z_FRONT - 0.2],
      [-HALF_W + 0.2, Z_FRONT - 0.2, HALF_W - 0.2, Z_FRONT - 0.2],
    ]) {
      const len = Math.hypot(rx1 - rx0, rz1 - rz0);
      const yaw = Math.atan2(rx1 - rx0, rz1 - rz0);
      const rail = box(fg, [0.12, 1.12, len], [(rx0 + rx1) * 0.5, RF_Y + 0.56, (rz0 + rz1) * 0.5], clearGlassMat, { castShadow: false });
      rail.rotation.y = yaw;
      const cap = box(fg, [0.16, 0.08, len], [(rx0 + rx1) * 0.5, RF_Y + 1.14, (rz0 + rz1) * 0.5], chromeMat, { castShadow: false });
      cap.rotation.y = yaw;
      localColliders.push({
        minX: Math.min(rx0, rx1) - 0.25, maxX: Math.max(rx0, rx1) + 0.25,
        minZ: Math.min(rz0, rz1) - 0.25, maxZ: Math.max(rz0, rz1) + 0.25,
        minY: RF_Y, maxY: RF_Y + 1.3,
      });
    }
    // Sky Observatory Coffee Tables, Sky Café Bar, Lounge Sofas, Potted Palms & Panoramic Brass Telescope!
    addLocalSolidBox(fg, -8.8, -4.4, 2.2, 3.1, RF_Y, RF_Y + 1.04, emperadorMarbleMat);
    box(fg, [4.55, 0.08, 1.05], [-6.6, RF_Y + 1.08, 2.65], creamMarbleMat);
    box(fg, [4.3, 0.05, 0.06], [-6.6, RF_Y + 0.94, 3.14], warmCoveMat, { castShadow: false });
    const skyBarSignTex = makeHotelSignTex({ title: 'CITY INN SKY TERRACE · LEVEL 10', subtitle: 'KHULNA PANORAMIC OBSERVATORY & CAFÉ', bg: '#0c4a2e', fg: '#ffffff', accent: '#facc15', w: 640, h: 150 });
    const skyBarSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.72),
      new THREE.MeshStandardMaterial({ map: skyBarSignTex, emissive: 0xffffff, emissiveMap: skyBarSignTex, emissiveIntensity: 0.62, roughness: 0.24 }),
    );
    skyBarSign.position.set(-6.6, RF_Y + 2.55, 0.45);
    fg.add(skyBarSign);
    addLocalGLB(GLB_SOFA_URL, 6.2, RF_Y + 0.04, 3.8, 0.94, 0, { maxDist: 65 });
    addLocalSeat(6.2, RF_Y + 0.48, 3.8, 0, 'Level 10 Sky Lounge Chesterfield Sofa');
    for (const [tx, tz] of [[-6.2, 6.8], [5.8, 6.8]]) {
      cylinder(fg, 0.72, 0.72, 0.06, [tx, RF_Y + 0.72, tz], creamMarbleMat, 14);
      cylinder(fg, 0.08, 0.18, 0.70, [tx, RF_Y + 0.35, tz], chromeMat, 8);
      cylinder(fg, 0.07, 0.08, 0.20, [tx, RF_Y + 0.85, tz], warmCoveMat, 8); // Table lantern
      addLocalGLB(GLB_CHAIR_URL, tx - 1.0, RF_Y + 0.04, tz, 0.94, Math.PI * 0.5, { maxDist: 65 });
      addLocalSeat(tx - 1.0, RF_Y + 0.48, tz, Math.PI * 0.5, 'City Inn Sky Observatory Seat');
    }
    // Panoramic Brass Viewing Telescope aimed across Majid Sarani & Shib Bari More!
    cylinder(fg, 0.05, 0.12, 1.25, [-2.4, RF_Y + 0.62, 10.2], darkMetalMat, 10);
    rodBetween(fg, [-2.4, RF_Y + 1.28, 9.95], [-2.4, RF_Y + 1.38, 10.68], 0.055, mirrorGoldMat, 10);
    for (const [px, pz] of [[-11.0, 9.8], [10.8, 9.8], [-11.0, -1.6], [10.8, -1.6]]) {
      addLocalGLB(GLB_PALM_URL, px, RF_Y + 0.04, pz, 1.85, px * 0.4, { maxDist: 75 });
    }
  }

  tripoBatch.build();
  mergeStaticMeshes(forecourtStatic);
  mergeStaticMeshes(exteriorStatic);
  mergeStaticMeshes(stairwellStatic);
  for (let i = 0; i < floorGroups.length; i++) mergeStaticMeshes(floorGroups[i]);

  // =========================================================================
  // 11. ELEVATOR LOGIC, STREAMING, MULTI-FLOOR WALKABLE HEIGHTS & COLLISIONS
  // =========================================================================
  const liftCabinWorld = cityInnLocalToWorld(LIFT_LX, GF_Y, LIFT_LZ, new THREE.Vector3());
  const liftExitWorld = cityInnLocalToWorld(LIFT_LX, GF_Y, LIFT_DOOR_Z + 1.55, new THREE.Vector3());
  const _tmpLightW = new THREE.Vector3();

  function nearestFloorIndex(footY) {
    let best = 0, bestD = Infinity;
    for (let i = 0; i < CITY_INN_STOPS.length; i++) {
      const d = Math.abs(footY - CITY_INN_STOPS[i].y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function isInTowerFootprint(pos, pad = 0) {
    if (!pos) return false;
    const { lx, lz } = cityInnWorldToLocalXZ(pos.x, pos.z);
    return lx >= -HALF_W - pad && lx <= HALF_W + pad && lz >= Z_BACK - pad && lz <= Z_PODIUM + pad;
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { lx, lz } = cityInnWorldToLocalXZ(pos.x, pos.z);
    const footY = (pos.y ?? 1.68) - 1.68;
    if (lx < -HALF_W || lx > HALF_W || lz < Z_BACK || lz > Z_PODIUM) return false;
    if (footY >= F8_Y - 0.3 && lz < Z_MID_SPLIT) return false; // Open-air 8F rooftop pool deck!
    if (footY >= RF_Y - 0.3) return false; // Open-air Level 10 sky observatory!
    if (footY < F2_Y - 0.2 && lz > 8.4) return false; // Open arrival portico!
    return true;
  }

  function isInsideLift(pos) {
    if (!pos) return false;
    const { lx, lz } = cityInnWorldToLocalXZ(pos.x, pos.z);
    const footY = (pos.y ?? 1.68) - 1.68;
    return lx >= LIFT_X0 + 0.1 && lx <= LIFT_X1 - 0.1 && lz >= LIFT_Z0 + 0.1 && lz <= LIFT_Z1 + 0.15 && Math.abs(footY - state.liftY) <= 1.8;
  }

  function isNearLiftLobby(pos) {
    if (!pos) return false;
    const { lx, lz } = cityInnWorldToLocalXZ(pos.x, pos.z);
    const footY = (pos.y ?? 1.68) - 1.68;
    const idx = nearestFloorIndex(footY);
    if (Math.abs(footY - CITY_INN_STOPS[idx].y) > 1.4) return false;
    return Math.hypot(lx - LIFT_LX, lz - (LIFT_DOOR_Z + 0.9)) <= 2.4;
  }

  function isLiftOpenAtY(footY) {
    return state.liftDoorOpen > 0.65 && Math.abs(footY - state.liftY) <= 0.65;
  }

  function goToFloor(idx) {
    const clamped = THREE.MathUtils.clamp(Math.round(idx), 0, CITY_INN_STOPS.length - 1);
    state.liftTargetIndex = clamped;
    const tgtY = CITY_INN_STOPS[clamped].y;
    if (Math.abs(tgtY - state.liftY) <= 0.05) {
      state.liftFloorIndex = clamped;
      state.liftDirection = 0;
      state.liftPhase = state.liftDoorOpen < 0.99 ? 'opening' : 'idle';
      return true;
    }
    state.liftDirection = tgtY > state.liftY ? 1 : -1;
    state.liftPhase = state.liftDoorOpen > 0.02 ? 'closing' : 'moving';
    return true;
  }

  function openDoors() {
    if (state.liftPhase === 'moving') return false;
    state.liftPhase = 'opening';
    return true;
  }

  function closeDoors() {
    if (state.liftPhase === 'moving') return false;
    state.liftPhase = 'closing';
    return true;
  }

  function findNearestDoor(pos, maxR = 3.2) {
    if (!pos || !isInTowerFootprint(pos, 5.0)) return null;
    const { lx, lz } = cityInnWorldToLocalXZ(pos.x, pos.z);
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null, bestD = maxR;
    for (const d of interactiveDoors) {
      if (Math.abs(footY - (d.collider?.minY ?? 0)) > 1.35) continue;
      const dist = Math.hypot(lx - d.lx, lz - d.lz);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  function getPrompt(pos) {
    if (!pos || !isInTowerFootprint(pos, 6.0)) return null;
    if (isInsideLift(pos) || isNearLiftLobby(pos)) {
      return '[E / L] Hotel City Inn Elevator · Select Floor (GF · 2F · 3F · 5F · 7F Gym · 8F Pool · RF)';
    }
    const d = findNearestDoor(pos, 3.2);
    if (d) return d.open ? `[E] Close ${d.label}` : `[E] Open ${d.label}`;
    return null;
  }

  function interact(pos) {
    if (!pos || !isInTowerFootprint(pos, 6.0)) return null;
    if (isInsideLift(pos) || isNearLiftLobby(pos)) {
      const footY = (pos.y ?? 1.68) - 1.68;
      const curIdx = nearestFloorIndex(footY);
      if (!isInsideLift(pos) && Math.abs(state.liftY - CITY_INN_STOPS[curIdx].y) > 0.3) {
        goToFloor(curIdx);
      } else {
        openDoors();
      }
      return 'open_lift_keypad';
    }
    const d = findNearestDoor(pos, 3.2);
    if (d) {
      d.open = !d.open;
      return { message: `${d.label} ${d.open ? 'Opened' : 'Closed'}` };
    }
    return null;
  }

  function toggleGate(pos) {
    const d = findNearestDoor(pos, 5.5);
    if (!d) return false;
    d.open = !d.open;
    return true;
  }

  function findNearestSeat(pos) {
    if (!pos || !isInTowerFootprint(pos, 4.0)) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null, bestD = 1.65;
    for (const s of seats) {
      if (Math.abs(footY - (s.y - 0.45)) > 1.45) continue;
      const dist = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (dist < bestD) { bestD = dist; best = { seatX: s.x, seatZ: s.z, seatY: s.y, yaw: s.yaw, label: s.label, dist }; }
    }
    return best;
  }

  function getGroundHeight(pos, isGrounded = true, velY = 0) {
    if (!pos) return 0;
    const { lx, lz } = cityInnWorldToLocalXZ(pos.x, pos.z);
    if (lx < -18.5 || lx > 15.0 || lz < Z_BACK - 1.5 || lz > 19.5) return 0;
    const footY = (pos.y ?? 1.68) - 1.68;
    const maxStepUp = isGrounded ? 0.65 : (velY > 0 ? 0.08 : 0.42);
    let bestY = 0.04;
    const tryY = (y) => { if (y <= footY + maxStepUp && y > bestY) bestY = y; };

    // Forecourt lay-by pavers
    if (lx >= -15.0 && lx <= 13.0 && lz >= 8.0 && lz <= 18.8) tryY(0.11);
    // Black Granite Portico Steps (lz = 9.4 .. 11.7)
    if (lx >= -7.8 && lx <= 7.0 && lz >= 9.4 && lz <= 11.7) {
      const t = THREE.MathUtils.clamp((11.7 - lz) / 2.3, 0, 1);
      tryY(0.11 + t * (GF_Y - 0.11));
    }
    // Inside Elevator Cabin!
    if (lx >= LIFT_X0 && lx <= LIFT_X1 && lz >= LIFT_Z0 && lz <= LIFT_Z1 + 0.15) {
      if (Math.abs(footY - state.liftY) <= 1.2) return state.liftY + 0.02;
    }
    // Inside Switchback Marble Stairwell!
    if (lx >= STAIR_X0 && lx <= STAIR_X1 && lz >= STAIR_Z0 && lz <= STAIR_Z1) {
      for (const [yA, yB] of STAIR_FLIGHTS) {
        const yMid = (yA + yB) * 0.5;
        if (lx <= STAIR_MID_X && lz >= -1.45 && lz <= STAIR_Z1) {
          const t = THREE.MathUtils.clamp((STAIR_Z1 - lz) / (STAIR_Z1 - (-1.45)), 0, 1);
          tryY(yA + t * (yMid - yA));
        }
        if (lz >= STAIR_Z0 && lz <= -1.35) tryY(yMid);
        if (lx >= STAIR_MID_X && lz >= -1.45 && lz <= STAIR_Z1) {
          const t = THREE.MathUtils.clamp((lz - (-1.45)) / (STAIR_Z1 - (-1.45)), 0, 1);
          tryY(yMid + t * (yB - yMid));
        }
      }
    }
    // Main Building Floors (outside lift shaft & stairwell!)
    const inCore = (lx >= LIFT_X0 && lx <= LIFT_X1 && lz >= LIFT_Z0 && lz <= LIFT_Z1)
      || (lx >= STAIR_X0 && lx <= STAIR_X1 && lz >= STAIR_Z0 && lz <= STAIR_Z1);
    if (!inCore && lx >= -HALF_W && lx <= HALF_W) {
      // GF Lobby
      if (lz >= Z_BACK && lz <= 9.6) tryY(GF_Y + 0.04);
      // 2F & 3F (extending into cantilevered podium box to Z_PODIUM!)
      if (lz >= Z_BACK && lz <= Z_PODIUM - 0.15) {
        tryY(F2_Y + 0.02);
        tryY(F3_Y + 0.02);
      }
      // 5F Deluxe Guestrooms & 7F Fitness Center / Gym & Sauna
      if (lz >= Z_BACK && lz <= Z_FRONT) {
        tryY(F5_Y + 0.02);
        tryY(F7_Y + 0.02);
      }
      // 8F Platinum Suites & Rooftop Swimming Pool Deck!
      if (lz >= Z_BACK && lz <= Z_FRONT) {
        const inPool = Math.abs(lx - POOL_CX) <= POOL_W * 0.5 - 0.12 && Math.abs(lz - POOL_CZ) <= POOL_D * 0.5 - 0.12;
        const inJacuzzi = Math.hypot(lx - JACUZZI_CX, lz - JACUZZI_CZ) <= JACUZZI_R + 0.28;
        if (inPool && footY >= F8_Y - 1.6 && footY <= F8_Y + 0.8) {
          tryY(F8_Y - 1.30);
        } else if (inJacuzzi) {
          tryY(F8_Y + 0.52);
        } else {
          tryY(F8_Y + 0.02);
        }
      }
      // RF Level 10 Sky Penthouse & Curved Pergola Terrace (Front Tower ONLY!)
      if (lz >= Z_MID_SPLIT && lz <= Z_FRONT) tryY(RF_Y + 0.02);
    }
    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    if (!pos) return;
    const { lx, lz } = cityInnWorldToLocalXZ(pos.x, pos.z);
    if (lx < -18.5 || lx > 15.0 || lz < Z_BACK - 2.0 || lz > 20.0) return;

    const lPos = { x: lx, z: lz };
    if (isVehicle) {
      // Keep vehicles on the forecourt lay-by & NE side lane, never driving inside the hotel lobby!
      resolveCircleAABB(lPos, radius, -HALF_W - 0.3, HALF_W + 0.3, Z_BACK - 0.3, 9.6);
      resolveCircleAABB(lPos, radius, -5.2, -3.2, 10.4, 12.4); // Sculpture plinth
    } else {
      for (let i = 0; i < localColliders.length; i++) {
        const c = localColliders[i];
        if (footY > c.maxY - 0.15 || footY + 1.65 < c.minY) continue;
        if (lPos.x + radius < c.minX || lPos.x - radius > c.maxX || lPos.z + radius < c.minZ || lPos.z - radius > c.maxZ) continue;
        resolveCircleAABB(lPos, radius, c.minX, c.maxX, c.minZ, c.maxZ);
      }
      // Elevator closed-door safety barrier
      if (!isLiftOpenAtY(footY) && footY >= GF_Y - 0.2 && footY <= RF_Y + 1.5) {
        resolveCircleAABB(lPos, radius, LIFT_X0 + 0.1, LIFT_X1 - 0.1, LIFT_DOOR_Z - 0.12, LIFT_DOOR_Z + 0.12);
      }
      for (let i = 0; i < interactiveDoors.length; i++) {
        const d = interactiveDoors[i];
        const c = d.collider;
        if (d.open || footY > c.maxY - 0.15 || footY + 1.65 < c.minY) continue;
        resolveCircleAABB(lPos, radius, c.minX, c.maxX, c.minZ, c.maxZ);
      }
    }
    const backW = cityInnLocalToWorld(lPos.x, pos.y ?? 1.68, lPos.z, new THREE.Vector3());
    pos.x = backW.x;
    pos.z = backW.z;
  }

  let visDistSq = 310 * 310;
  let lastShadowOn = null;

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - CX, dz = playerPos.z - CZ;
    const distSq = dx * dx + dz * dz;
    const want = distSq <= visDistSq;
    if (root.visible !== want) root.visible = want;
    if (!want) {
      if (state.activeLightFloor >= 0) {
        state.activeLightFloor = -1;
        archLightPool?.release('city_inn');
      }
      return;
    }

    tripoBatch.syncVisibility?.(playerPos);

    const footY = (playerPos.y ?? 1.68) - 1.68;
    const inside = isInTowerFootprint(playerPos, 3.5);
    const activeIdx = nearestFloorIndex(footY);
    for (let i = 0; i < floorGroups.length; i++) {
      // Outdoors: show GF Lobby, 2F Orchid/Beli Restaurants, 8F Rooftop Pool (idx 5) & RF Sky Terrace (idx 6)!
      // Indoors: show active floor ± 1 + always keep 8F Pool visible when near top!
      const show = inside
        ? (Math.abs(i - activeIdx) <= 1 || i === 5)
        : ((i === 0 && distSq <= 75 * 75) || (i === 1 && distSq <= 65 * 65) || (i === 5 && distSq <= 145 * 145) || (i === 6 && distSq <= 145 * 145));
      if (floorGroups[i].visible !== show) floorGroups[i].visible = show;
    }

    const wantShadow = distSq <= 64 * 64;
    if (lastShadowOn !== wantShadow) {
      lastShadowOn = wantShadow;
      exteriorStatic.traverse((o) => {
        if (!o.isMesh) return;
        if (o.userData._origCS === undefined) o.userData._origCS = o.castShadow;
        o.castShadow = wantShadow ? o.userData._origCS : false;
      });
    }

    // Shared Architectural Bounce Lights (ZERO permanent lights, 60+ FPS safe!)
    const wantLightFloor = (inside && state.qualityMode !== 'low') ? activeIdx : (distSq < 28 * 28 && state.qualityMode !== 'low' ? 0 : -1);
    if (state.activeLightFloor !== wantLightFloor) {
      state.activeLightFloor = wantLightFloor;
      if (wantLightFloor < 0) {
        archLightPool?.release('city_inn');
      } else {
        const rig = FLOOR_LIGHT_RIGS[wantLightFloor] || FLOOR_LIGHT_RIGS[0];
        const specs = rig.map((s) => {
          cityInnLocalToWorld(s.pos[0], s.pos[1], s.pos[2], _tmpLightW);
          return { x: _tmpLightW.x, y: _tmpLightW.y, z: _tmpLightW.z, color: s.color, intensity: s.intensity, distance: s.dist, decay: 1.45 };
        });
        archLightPool?.claim('city_inn', specs);
      }
    }
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    state.qualityMode = q;
    const isExtreme = q === 'extreme';
    const d = q === 'low' ? 200 : (q === 'medium' ? 260 : (q === 'high' ? 310 : (isExtreme ? 360 : 340)));
    visDistSq = d * d;
    tripoBatch.setQualityMode?.(q, softwareFast);
    const isLow = q === 'low';
    const normBoost = isExtreme ? 1.18 : (q === 'ultra' ? 1.08 : 1.0);
    const envBoost = isExtreme ? 1.24 : (q === 'ultra' ? 1.12 : 1.0);
    for (const mat of pbrMats) {
      if (mat?.userData?.pbrNormalMap) {
        mat.normalMap = isLow ? null : mat.userData.pbrNormalMap;
        mat.roughnessMap = (isLow || q === 'medium') ? null : (mat.userData.pbrRoughnessMap || null);
        if (mat.normalScale && mat.normalMap) {
          if (mat.userData._ciBaseNS === undefined) mat.userData._ciBaseNS = mat.normalScale.x;
          const ns = mat.userData._ciBaseNS * normBoost;
          mat.normalScale.set(ns, ns);
        }
      }
      if (typeof mat?.envMapIntensity === 'number') {
        if (mat.userData._ciBaseEnv === undefined) mat.userData._ciBaseEnv = mat.envMapIntensity;
        mat.envMapIntensity = isLow ? mat.userData._ciBaseEnv * 0.65 : mat.userData._ciBaseEnv * envBoost;
      }
      mat.needsUpdate = true;
    }
  }

  function setEnvironmentMap(envTex = null) {
    tripoBatch.setEnvironmentMap?.(envTex);
    for (const em of [curtainGlassMat, clearGlassMat, chromeMat, mirrorGoldMat, creamMarbleMat, emperadorMarbleMat, poolMosaicMat, acpWhiteMat, acpCharcoalMat]) {
      em.envMap = envTex || null;
      em.needsUpdate = true;
    }
  }

  function setNightFactor(nf = 0) {
    const k = THREE.MathUtils.clamp(nf, 0, 1);
    for (const mat of nightGlowMats) mat.emissiveIntensity = 0.85 + k * 1.95;
  }

  function getWaterInfo(x, z, footY = 0) {
    if (footY < F8_Y - 1.75 || footY > F8_Y + 0.95) return null;
    const { lx, lz } = cityInnWorldToLocalXZ(x, z);
    if (Math.abs(lx - POOL_CX) <= POOL_W * 0.5 - 0.12 && Math.abs(lz - POOL_CZ) <= POOL_D * 0.5 - 0.12) {
      return { inWater: true, surfaceY: F8_Y - 0.16 };
    }
    return null;
  }

  function getZoneName(x, z, footY = 0) {
    if (!isInTowerFootprint({ x, z }, 4.5)) return null;
    if (footY >= RF_Y - 0.5) return 'HOTEL CITY INN · LEVEL 10 SKY PERGOLA OBSERVATORY';
    if (footY >= F8_Y - 1.6) {
      const { lz } = cityInnWorldToLocalXZ(x, z);
      return lz < Z_MID_SPLIT ? 'HOTEL CITY INN · 8F ROOFTOP SWIMMING POOL DECK' : 'HOTEL CITY INN · 8F PLATINUM SUITES';
    }
    if (footY >= F7_Y - 0.5) return 'HOTEL CITY INN · 7F FITNESS CENTER, GYM & SAUNA HEALTH CLUB';
    if (footY >= F5_Y - 0.5) return 'HOTEL CITY INN · 5F CITY SUITE & DELUXE GUESTROOMS';
    if (footY >= F3_Y - 0.5) return 'HOTEL CITY INN · 3F CONVENTION, BRIDGE & SWEET LILY HALLS';
    if (footY >= F2_Y - 0.5) return 'HOTEL CITY INN · 2F ORCHID & BELI RESTAURANTS';
    return 'হোটেল সিটি ইন লিমিটেড · HOTEL CITY INN LTD., MAJID SARANI';
  }

  function update(time, playerPos = null, skipSyncVisibility = false) {
    if (playerPos && !skipSyncVisibility) syncVisibility(playerPos);
    if (!root.visible) return;
    const dt = state.lastTime > 0 ? THREE.MathUtils.clamp(time - state.lastTime, 0.001, 0.05) : 0.016;
    state.lastTime = time;

    // Animate hinged interior & double glass lobby doors
    const dStep = Math.min(1, dt * 5.6);
    for (const d of interactiveDoors) {
      if (d.kind === 'double_gate') {
        const tgt = d.open ? 1 : 0;
        if (Math.abs(tgt - d.angle) > 0.001) {
          d.angle += (tgt - d.angle) * dStep;
          d.leftPivot.rotation.y = -d.openAngle * d.angle;
          d.rightPivot.rotation.y = d.openAngle * d.angle;
        }
      } else if (d.kind === 'door') {
        const tgt = d.open ? d.openAngle : 0;
        if (Math.abs(tgt - d.angle) > 0.001) {
          d.angle += (tgt - d.angle) * dStep;
          d.pivot.rotation.y = d.angle;
        }
      }
    }

    // Animate Working Elevator Cabin & Sliding Stainless Doors!
    if (state.liftPhase === 'closing') {
      state.liftDoorOpen = Math.max(0, state.liftDoorOpen - dt * 2.5);
      syncElevatorDoors();
      if (state.liftDoorOpen <= 0.01) {
        state.liftDoorOpen = 0;
        const tgtY = CITY_INN_STOPS[state.liftTargetIndex].y;
        state.liftPhase = Math.abs(tgtY - state.liftY) > 0.04 ? 'moving' : 'idle';
        syncElevatorDoors();
      }
    } else if (state.liftPhase === 'moving') {
      const tgtY = CITY_INN_STOPS[state.liftTargetIndex].y;
      const diff = tgtY - state.liftY;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 6.4);
      const prevY = state.liftY;
      state.liftY += step;
      state.liftFloorIndex = nearestFloorIndex(state.liftY);
      syncElevatorDoors();
      if (playerPos) {
        const { lx, lz } = cityInnWorldToLocalXZ(playerPos.x, playerPos.z);
        if (lx >= LIFT_X0 && lx <= LIFT_X1 && lz >= LIFT_Z0 && lz <= LIFT_Z1 + 0.12 && Math.abs((playerPos.y - 1.68) - prevY) <= 1.8) {
          playerPos.y += step;
        }
      }
      if (Math.abs(tgtY - state.liftY) <= 0.025) {
        state.liftY = tgtY;
        state.liftFloorIndex = state.liftTargetIndex;
        state.liftDirection = 0;
        state.liftPhase = 'opening';
        syncElevatorDoors();
      }
    } else if (state.liftPhase === 'opening') {
      state.liftDoorOpen = Math.min(1, state.liftDoorOpen + dt * 2.5);
      syncElevatorDoors();
      if (state.liftDoorOpen >= 0.99) {
        state.liftDoorOpen = 1;
        state.liftPhase = 'idle';
        syncElevatorDoors();
      }
    }
  }

  const liftController = {
    eyebrowTitle: 'HOTEL CITY INN LTD. · B-1 MAJID SARANI, KHULNA',
    state,
    stops: CITY_INN_STOPS,
    liftCabinCenter: { x: liftCabinWorld.x, z: liftCabinWorld.z },
    liftExitPos: { x: liftExitWorld.x, z: liftExitWorld.z },
    isInTowerFootprint,
    isInsideLift,
    isNearLiftLobby,
    isLiftOpenAtY,
    nearestFloorIndex,
    goToFloor,
    openDoors,
    closeDoors,
  };

  return {
    root,
    liftController,
    syncVisibility,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    update,
    getPrompt,
    interact,
    toggleGate,
    findNearestSeat,
    isInTowerFootprint,
    isInsideBuilding,
    getWaterInfo,
    getZoneName,
    getGroundHeight,
    applyCollisions,
  };
}
