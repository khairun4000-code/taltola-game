import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

/**
 * HOTEL CASTLE SALAM — G-8 KDA AVENUE, ROYAL MORE, KHULNA
 * Photorealistic 1:1 Architectural & Walkable Rebuild (Matches B03, S13, B08, S08, B05)
 *
 * Authentic Features:
 *  - Signature Dusty-Rose Pink & Warm Cream Masonry Structural Frame with PBR weathered plaster
 *  - Reflective Ocean-Blue Upper Curtain Glazing + Projecting Curved/Stepped Balcony Slabs & Split ACs
 *  - Right/West Entrance Wing: Deep Emerald-Green Curtain Glass (B08) + Dark Maroon Beveled Canopy
 *    with Glowing White Cursive "Hotel Castle Salam" Script + Silver Collapsible Side Gate
 *  - Left/East Ground Portico: Pink Cylindrical Columns & Guest Sedan Parking Bay
 *  - Full Walkable Interior:
 *      * GF (y = 0.22m): Marble Reception Lobby, Chesterfield Lounge, "The Avenue Restaurant" & Lift/Stairs
 *      * 3F (y = 6.72m) & 6F (y = 16.47m): Furnished Executive Balcony Suites & Carpeted Corridors
 *      * RF (y = 22.97m): Rooftop Infinity Swimming Pool, Sun Loungers, Glass Balustrade & Castle Gym Pavilion
 *  - Zero-Lag Performance:
 *      * Static geometry merged into 2 buckets (`exteriorShellG` + distance-culled `interiorG`)
 *      * Zero PointLights (uses emissive night scaling + main.js indoorLight)
 *      * Quality-aware PBR maps (`Low Smooth` = crisp 1.0x CPU fast path; `Ultra 4K` = full PBR + clearcoat)
 */

export const HOTEL_CASTLE_SALAM_ANCHOR = {
  x: -704.8,
  z: -255.8,
  rotY: Math.PI - 0.16, // Faces NNW directly across Royal More toward Chingri Chattar & Hotel Royal
};

const { x: CX, z: CZ, rotY: ROT_Y } = HOTEL_CASTLE_SALAM_ANCHOR;
const COS_R = Math.cos(ROT_Y);
const SIN_R = Math.sin(ROT_Y);

const W = 24.8;
const D = 14.8;
const GF_H = 4.55;
const FL_H = 3.25;
// Total 7 stories + walkable rooftop infinity pool deck:
// GF=0.22, 2F=4.55, 3F=7.80, 4F=11.05, 5F=14.30, 6F=17.55, 7F=20.80, RF=24.05
const WALK_FLOORS = [0.22, 7.80, 17.55, 24.05];

const CASTLE_LIFT_STOPS = [
  { code: 'GF', label: 'GF · Reception & The Avenue Restaurant', y: 0.22 },
  { code: '3F', label: '3F · Deluxe Balcony Suites', y: 7.80 },
  { code: '6F', label: '6F · Royal Castle Executive Suites', y: 17.55 },
  { code: 'RF', label: 'RF · Rooftop Infinity Pool & Gym', y: 24.05 },
];

const LIFT_LX = 0.6;
const LIFT_LZ = -5.3;

export function castleSalamLocalToWorld(lx, ly, lz, out = new THREE.Vector3()) {
  out.set(
    CX + lx * COS_R + lz * SIN_R,
    ly,
    CZ - lx * SIN_R + lz * COS_R,
  );
  return out;
}

export function castleSalamWorldToLocalXZ(wx, wz) {
  const dx = wx - CX;
  const dz = wz - CZ;
  return {
    lx: dx * COS_R - dz * SIN_R,
    lz: dx * SIN_R + dz * COS_R,
  };
}

function resolveCircleAABB(pt, r, minX, maxX, minZ, maxZ) {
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

function seeded(seed = 1996) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCastlePlasterTex(hex, seedVal = 311, { streak = 0.09, fineTile = false } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural plaster aggregate & troweled variation
  for (let i = 0; i < 5500; i++) {
    ctx.fillStyle = rnd() > 0.5
      ? `rgba(255,250,248,${0.03 + rnd() * 0.05})`
      : `rgba(48,24,28,${0.025 + rnd() * 0.055})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 5, 2 + rnd() * 4);
  }
  // Authentic humid Khulna monsoon sill streaks
  for (let i = 0; i < 42; i++) {
    const x = rnd() * 512;
    const h = 40 + rnd() * 150;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(38,22,24,${streak})`);
    g.addColorStop(1, 'rgba(38,22,24,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 3 + rnd() * 8, h);
  }
  if (fineTile) {
    ctx.strokeStyle = 'rgba(70,35,40,0.16)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }
    for (let x = 0; x < 512; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeLobbyMarbleTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(808);
  ctx.fillStyle = '#f5efe6';
  ctx.fillRect(0, 0, 512, 512);

  // Cream Calacatta marble veins & 128px floor tile joints
  ctx.strokeStyle = 'rgba(168,142,118,0.22)';
  ctx.lineWidth = 2.2;
  for (let v = 0; v < 26; v++) {
    ctx.beginPath();
    let x = rnd() * 512;
    let y = rnd() * 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rnd() - 0.35) * 95;
      y += (rnd() - 0.35) * 95;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,104,90,0.28)';
  ctx.lineWidth = 2;
  for (let p = 0; p < 512; p += 128) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

function makePoolMosaicTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(991);
  for (let y = 0; y < 256; y += 16) {
    for (let x = 0; x < 256; x += 16) {
      const b = 185 + Math.floor(rnd() * 55);
      const g = 135 + Math.floor(rnd() * 48);
      ctx.fillStyle = `rgb(${22 + Math.floor(rnd() * 20)}, ${g}, ${b})`;
      ctx.fillRect(x + 1, y + 1, 14, 14);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  return tex;
}

function makeCanopyCursiveSignTex() {
  const Wc = 1024;
  const Hc = 224;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const ctx = c.getContext('2d');

  // Deep maroon/burgundy beveled fascia matching Photo B08!
  const g = ctx.createLinearGradient(0, 0, 0, Hc);
  g.addColorStop(0, '#6b272d');
  g.addColorStop(0.5, '#4c191e');
  g.addColorStop(1, '#2f0d11');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, Wc, Hc);

  ctx.strokeStyle = 'rgba(248,250,252,0.55)';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, Wc - 16, Hc - 16);

  // Subtle gold crown emblem on left
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(74, 138);
  ctx.lineTo(64, 86);
  ctx.lineTo(88, 108);
  ctx.lineTo(106, 76);
  ctx.lineTo(124, 108);
  ctx.lineTo(148, 86);
  ctx.lineTo(138, 138);
  ctx.closePath();
  ctx.fill();

  // Authentic white cursive script "Hotel Castle Salam" (exact B08 match!)
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.45)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic bold 88px "Brush Script MT", "Segoe Script", "Georgia", serif';
  ctx.fillText('Hotel Castle Salam', Wc * 0.54, Hc * 0.50, Wc - 190);
  ctx.restore();

  ctx.fillStyle = '#fde68a';
  ctx.textAlign = 'center';
  ctx.font = '600 21px "Manrope", "Segoe UI", sans-serif';
  ctx.fillText('G-8 KDA AVENUE · ROYAL MORE, KHULNA', Wc * 0.54, Hc * 0.84);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCastleSignTex({ title, sub = '', bg = '#4c191e', fg = '#ffffff', accent = '#fde047', w = 768, h = 192 }) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, bg);
  g.addColorStop(1, '#1a090c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 48px "Manrope", "Noto Sans Bengali", sans-serif';
  ctx.fillText(title, w * 0.5, sub ? h * 0.40 : h * 0.52, w - 48);
  if (sub) {
    ctx.fillStyle = accent;
    ctx.font = '600 25px "Noto Sans Bengali", "Manrope", sans-serif';
    ctx.fillText(sub, w * 0.5, h * 0.76, w - 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addExecutiveSedan(parent, mats, x, y, z, rotY, paintMat) {
  const car = new THREE.Group();
  car.position.set(x, y, z);
  car.rotation.y = rotY;
  // Lower body, bumpers, hood & cabin greenhouse
  box(car, [1.74, 0.54, 4.35], [0, 0.48, 0], paintMat);
  box(car, [1.54, 0.50, 2.18], [0, 0.98, -0.14], mats.blueGlass);
  box(car, [1.48, 0.08, 1.85], [0, 1.24, -0.14], paintMat);
  // Chrome grille, headlights & taillights
  box(car, [0.92, 0.22, 0.06], [0, 0.48, 2.19], mats.chrome);
  for (const sx of [-0.62, 0.62]) {
    box(car, [0.34, 0.14, 0.06], [sx, 0.52, 2.19], mats.warmGlow);
    box(car, [0.36, 0.14, 0.06], [sx, 0.54, -2.19], mats.redTail);
  }
  for (const [wx, wz] of [[-0.86, 1.32], [0.86, 1.32], [-0.86, -1.30], [0.86, -1.30]]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), mats.tire);
    tire.rotation.z = Math.PI * 0.5;
    tire.position.set(wx, 0.32, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 8), mats.chrome);
    rim.rotation.z = Math.PI * 0.5;
    rim.position.set(wx, 0.32, wz);
    car.add(tire, rim);
  }
  parent.add(car);
}

export function buildHotelCastleSalamWorld(parent, waterHub = null, renderer = null) {
  const root = new THREE.Group();
  root.name = 'HotelCastleSalam_G8_KDA_Photorealistic';
  root.position.set(CX, 0, CZ);
  root.rotation.y = ROT_Y;
  root.updateMatrix();
  root.matrixAutoUpdate = false;
  parent.add(root);

  const exteriorShellG = new THREE.Group();
  const interiorG = new THREE.Group();
  const liftAnimG = new THREE.Group();
  root.add(exteriorShellG, interiorG, liftAnimG);

  // --- PBR Material Library ---
  const pinkTex = makeCastlePlasterTex('#d88c94', 211, { streak: 0.10, fineTile: true });
  const pinkDeepTex = makeCastlePlasterTex('#b56670', 212, { streak: 0.12 });
  const creamTex = makeCastlePlasterTex('#f2ebe1', 215, { streak: 0.06 });
  const marbleTex = makeLobbyMarbleTex();
  const poolTileTex = makePoolMosaicTex();

  const pinkMat = new THREE.MeshStandardMaterial({ map: pinkTex, roughness: 0.72, metalness: 0.03, envMapIntensity: 0.78 });
  attachDerivedPBRMaps(pinkMat, pinkTex, { strength: 2.0, roughBase: 0.72, normalScale: 0.65 });

  const pinkDeepMat = new THREE.MeshStandardMaterial({ map: pinkDeepTex, roughness: 0.75, metalness: 0.03, envMapIntensity: 0.72 });
  attachDerivedPBRMaps(pinkDeepMat, pinkDeepTex, { strength: 2.1, roughBase: 0.75, normalScale: 0.65 });

  const creamTrimMat = new THREE.MeshStandardMaterial({ map: creamTex, roughness: 0.66, metalness: 0.04, envMapIntensity: 0.85 });
  attachDerivedPBRMaps(creamTrimMat, creamTex, { strength: 1.5, roughBase: 0.66, normalScale: 0.50 });

  const lobbyMarbleMat = new THREE.MeshPhysicalMaterial({
    map: marbleTex,
    roughness: 0.20,
    metalness: 0.04,
    clearcoat: 0.78,
    envMapIntensity: 1.25,
  });
  attachDerivedPBRMaps(lobbyMarbleMat, marbleTex, { strength: 1.2, roughBase: 0.22, normalScale: 0.35 });

  const poolMosaicMat = new THREE.MeshStandardMaterial({ map: poolTileTex, roughness: 0.28, metalness: 0.08 });
  attachDerivedPBRMaps(poolMosaicMat, poolTileTex, { strength: 1.8, roughBase: 0.28, normalScale: 0.55 });

  const mats = {
    pink: pinkMat,
    pinkDeep: pinkDeepMat,
    cream: creamTrimMat,
    marble: lobbyMarbleMat,
    poolMosaic: poolMosaicMat,
    maroonCanopy: new THREE.MeshStandardMaterial({ color: 0x541d22, roughness: 0.42, metalness: 0.22, envMapIntensity: 0.9 }),
    blackGranite: new THREE.MeshPhysicalMaterial({ color: 0x181c22, roughness: 0.18, metalness: 0.14, clearcoat: 0.85, envMapIntensity: 1.35 }),
    blueGlass: new THREE.MeshPhysicalMaterial({
      color: 0x164e78,
      roughness: 0.06,
      metalness: 0.30,
      clearcoat: 0.98,
      envMapIntensity: 1.90,
    }),
    emeraldGlass: new THREE.MeshPhysicalMaterial({
      color: 0x126b56,
      roughness: 0.07,
      metalness: 0.20,
      clearcoat: 0.94,
      transparent: true,
      opacity: 0.66,
      envMapIntensity: 1.75,
    }),
    clearBalustrade: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.06,
      metalness: 0.10,
      transparent: true,
      opacity: 0.44,
      clearcoat: 0.95,
      envMapIntensity: 1.5,
    }),
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.92, clearcoat: 0.85, envMapIntensity: 1.8 }),
    brass: new THREE.MeshPhysicalMaterial({ color: 0xd99b26, roughness: 0.22, metalness: 0.86, clearcoat: 0.72, envMapIntensity: 1.6 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x1e252d, roughness: 0.44, metalness: 0.72 }),
    teakWood: new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.52, metalness: 0.06 }),
    walnutPanel: new THREE.MeshStandardMaterial({ color: 0x3f2212, roughness: 0.46, metalness: 0.08 }),
    leatherBurgundy: new THREE.MeshStandardMaterial({ color: 0x691e26, roughness: 0.48, metalness: 0.05 }),
    linenWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82, metalness: 0.01 }),
    redCarpet: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.88 }),
    corridorCarpet: new THREE.MeshStandardMaterial({ color: 0x4a1d24, roughness: 0.90 }),
    acWhite: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.52, metalness: 0.12 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0x1f6b37, roughness: 0.86 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0x9a3d2e, roughness: 0.82 }),
    carPearl: new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.16, metalness: 0.35, clearcoat: 0.95, envMapIntensity: 1.5 }),
    carMidnight: new THREE.MeshPhysicalMaterial({ color: 0x172554, roughness: 0.18, metalness: 0.55, clearcoat: 0.95, envMapIntensity: 1.5 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.88 }),
    redTail: new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xb91c1c, emissiveIntensity: 0.45 }),
    warmGlow: new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: 0xffca6b, emissiveIntensity: 0.55, roughness: 0.22 }),
    coolGlow: new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.40, roughness: 0.22 }),
    poolGlow: new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.65, roughness: 0.18 }),
  };

  const canopySignTex = makeCanopyCursiveSignTex();
  const canopySignMat = new THREE.MeshStandardMaterial({
    map: canopySignTex,
    emissive: 0xffffff,
    emissiveMap: canopySignTex,
    emissiveIntensity: 0.52,
    roughness: 0.26,
  });

  const roofSignTex = makeCastleSignTex({
    title: 'HOTEL CASTLE SALAM',
    sub: 'হোটেল ক্যাসেল সালাম · রয়্যাল মোড়, খুলনা',
    bg: '#4c191e',
    accent: '#fde047',
  });
  const roofSignMat = new THREE.MeshStandardMaterial({
    map: roofSignTex,
    emissive: 0xffffff,
    emissiveMap: roofSignTex,
    emissiveIntensity: 0.48,
    roughness: 0.28,
  });

  const avenueSignTex = makeCastleSignTex({
    title: 'THE AVENUE RESTAURANT',
    sub: 'THAI · CHINESE · BANGLA · CONTINENTAL CUISINE',
    bg: '#14382d',
    accent: '#fbbf24',
    w: 640,
    h: 144,
  });
  const avenueSignMat = new THREE.MeshStandardMaterial({
    map: avenueSignTex,
    emissive: 0xffffff,
    emissiveMap: avenueSignTex,
    emissiveIntensity: 0.44,
    roughness: 0.30,
  });

  const emissiveEntries = [
    { mat: mats.warmGlow, day: 0.38, night: 1.85 },
    { mat: mats.coolGlow, day: 0.26, night: 1.55 },
    { mat: mats.poolGlow, day: 0.32, night: 1.95 },
    { mat: canopySignMat, day: 0.48, night: 1.75 },
    { mat: roofSignMat, day: 0.42, night: 1.70 },
    { mat: avenueSignMat, day: 0.42, night: 1.55 },
  ];

  // =========================================================================
  // 1. EXTERIOR ARCHITECTURAL SHELL (B03, S13, B08, S08, B05)
  // =========================================================================
  // Raised Granite & Tiled Forecourt Apron + Entry Steps + Red Carpet
  box(exteriorShellG, [W + 3.2, 0.22, D + 4.4], [0, 0.11, 1.5], mats.cream, { castShadow: false, uvScale: 2.5 });
  box(exteriorShellG, [12.4, 0.24, 3.4], [-5.2, 0.12, D * 0.5 + 1.3], mats.blackGranite, { castShadow: false });
  box(exteriorShellG, [3.6, 0.25, 3.2], [-4.5, 0.13, D * 0.5 + 1.25], mats.redCarpet, { castShadow: false });

  // Ground-Floor Rear & Side Solid Walls (leaving front lobby glass & open parking portico)
  box(exteriorShellG, [W, GF_H, 0.38], [0, GF_H * 0.5, -D * 0.5 + 0.19], mats.pink, { uvScale: 2.8 });
  box(exteriorShellG, [0.38, GF_H, D], [-W * 0.5 + 0.19, GF_H * 0.5, 0], mats.pink, { uvScale: 2.6 });
  box(exteriorShellG, [0.38, GF_H, D - 4.2], [W * 0.5 - 0.19, GF_H * 0.5, -2.1], mats.pink, { uvScale: 2.4 });
  // Partition wall between Indoor Lobby/Restaurant (lx <= 2.4) and Open Parking Portico (lx > 2.4)
  box(exteriorShellG, [0.34, GF_H, D - 0.4], [2.4, GF_H * 0.5, 0], mats.pinkDeep, { uvScale: 2.2 });

  // Deep Emerald-Green Curtain Glass Entrance Facade (B08!) with Open Double Doorway at lx ∈ [-5.8, -3.2]
  const frontGlassZ = D * 0.5 - 0.22;
  box(exteriorShellG, [6.0, 3.85, 0.16], [-9.1, 2.12, frontGlassZ], mats.emeraldGlass, { castShadow: false });
  box(exteriorShellG, [5.2, 3.85, 0.16], [-0.4, 2.12, frontGlassZ], mats.emeraldGlass, { castShadow: false });
  // Transom glass above open double-glass doorway
  box(exteriorShellG, [2.6, 1.35, 0.16], [-4.5, 3.38, frontGlassZ], mats.emeraldGlass, { castShadow: false });
  // Open glass doors swung slightly inward welcoming guests
  for (const [dx, rot] of [[-5.75, 0.42], [-3.25, -0.42]]) {
    const door = box(exteriorShellG, [1.22, 2.48, 0.06], [dx + (dx < -4.5 ? 0.48 : -0.48), 1.46, frontGlassZ - 0.42], mats.emeraldGlass, { castShadow: false });
    door.rotation.y = rot;
    box(exteriorShellG, [0.06, 0.72, 0.08], [dx + (dx < -4.5 ? 0.85 : -0.85), 1.35, frontGlassZ - 0.56], mats.brass, { castShadow: false });
  }
  // Chrome mullions & Silver Collapsible Gate bay on far-right corner (exact B08!)
  for (const mx of [-12.0, -9.0, -5.85, -3.15, -0.2, 2.2]) {
    box(exteriorShellG, [0.10, 4.1, 0.22], [mx, 2.25, frontGlassZ + 0.02], mats.chrome);
  }
  for (let gx = -11.9; gx <= -10.5; gx += 0.22) {
    box(exteriorShellG, [0.03, 2.55, 0.08], [gx, 1.48, frontGlassZ + 0.14], mats.chrome, { castShadow: false });
  }

  // Iconic Dark Maroon Entrance Canopy + Glowing White Cursive "Hotel Castle Salam" (exact B08!)
  const canX = -4.8;
  const canW = 13.8;
  const canD = 3.1;
  const canZ = D * 0.5 + 1.25;
  box(exteriorShellG, [canW, 0.76, canD], [canX, 4.22, canZ], mats.maroonCanopy);
  box(exteriorShellG, [canW + 0.28, 0.14, canD + 0.28], [canX, 4.66, canZ], mats.cream);
  // Canopy soffit warm downlights
  for (const lx of [-10.2, -7.5, -4.8, -2.1, 0.6]) {
    cylinder(exteriorShellG, 0.12, 0.12, 0.05, [lx, 3.83, canZ + 0.4], mats.warmGlow, 8);
  }
  for (const px of [-11.2, 1.6]) {
    box(exteriorShellG, [0.62, 4.1, 0.62], [px, 2.15, canZ + 1.1], mats.pink);
    box(exteriorShellG, [0.74, 0.28, 0.74], [px, 0.34, canZ + 1.1], mats.blackGranite);
  }
  const canSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 1.02), canopySignMat);
  canSignMesh.position.set(canX, 4.24, canZ + canD * 0.5 + 0.03);
  exteriorShellG.add(canSignMesh);

  // Left/East Covered Portico & Parked Executive Sedans (lx ∈ [2.6, 12.2])
  box(exteriorShellG, [9.8, 0.18, D - 0.6], [7.4, 0.12, 0.2], mats.blackGranite, { castShadow: false });
  for (const px of [3.2, 7.6, 11.9]) {
    cylinder(exteriorShellG, 0.30, 0.34, GF_H, [px, GF_H * 0.5, D * 0.5 - 0.35], mats.pink, 12);
    cylinder(exteriorShellG, 0.38, 0.40, 0.32, [px, 0.28, D * 0.5 - 0.35], mats.blackGranite, 12);
  }
  addExecutiveSedan(exteriorShellG, mats, 5.4, 0.21, 3.6, 0.06, mats.carPearl);
  addExecutiveSedan(exteriorShellG, mats, 9.7, 0.21, 3.6, -0.05, mats.carMidnight);

  // Upper Floors (2F through 7F, y = 4.55m to 24.05m):
  // Authentic Dusty-Pink Pilasters + Projecting Balconies + Deep Ocean-Blue Curtain Glazing (B03, S13!)
  const upperH = 24.05 - GF_H;
  const upperMidY = GF_H + upperH * 0.5;
  // Core perimeter walls & blue glass curtain bays (with hollow walkable interior for 3F & 6F!)
  box(exteriorShellG, [W, 0.34, D], [0, GF_H + 0.17, 0], mats.cream);
  box(exteriorShellG, [W, upperH, 0.34], [0, upperMidY, -D * 0.5 + 0.17], mats.pink, { uvScale: 3.2 });
  box(exteriorShellG, [0.34, upperH, D], [-W * 0.5 + 0.17, upperMidY, 0], mats.pink, { uvScale: 3.0 });
  box(exteriorShellG, [0.34, upperH, D], [W * 0.5 - 0.17, upperMidY, 0], mats.pink, { uvScale: 3.0 });
  // Front recessed reflective blue glass curtain wall (semi-opaque exterior look, open balcony doors on 3F/6F)
  box(exteriorShellG, [W - 1.4, upperH - 0.3, 0.22], [0, upperMidY, D * 0.5 - 0.28], mats.blueGlass);

  // 5 Bold Vertical Dusty-Pink Structural Pilasters framing the front & side bays (exact B03!)
  for (const px of [-W * 0.5 + 0.65, -6.1, 0.0, 6.1, W * 0.5 - 0.65]) {
    box(exteriorShellG, [1.28, 24.05 + 1.35, 1.12], [px, (24.05 + 1.35) * 0.5, D * 0.5 + 0.18], mats.pink, { uvScale: 3.0 });
    box(exteriorShellG, [0.32, 24.05 + 1.35, 1.18], [px, (24.05 + 1.35) * 0.5, D * 0.5 + 0.22], mats.cream);
  }

  const rnd = seeded(1998);
  for (let f = 0; f < 6; f++) {
    const fy = GF_H + f * FL_H;
    // Projecting pink & cream horizontal balcony slab across the front facade
    box(exteriorShellG, [W + 0.65, 0.30, D + 1.15], [0, fy, 0.35], mats.pink);
    box(exteriorShellG, [W + 0.72, 0.11, 1.32], [0, fy + 0.20, D * 0.5 + 0.52], mats.cream);

    for (const bx of [-9.15, -3.05, 3.05, 9.15]) {
      // Stepped pink masonry & chrome balcony balustrade (matches B03 & S13!)
      box(exteriorShellG, [4.65, 0.62, 0.14], [bx, fy + 0.52, D * 0.5 + 1.06], mats.pinkDeep);
      box(exteriorShellG, [4.72, 0.07, 0.18], [bx, fy + 0.86, D * 0.5 + 1.06], mats.cream);
      rodBetween(exteriorShellG, [bx - 2.25, fy + 1.04, D * 0.5 + 1.06], [bx + 2.25, fy + 1.04, D * 0.5 + 1.06], 0.025, mats.chrome, 6);

      // Exterior split AC unit with bracket on alternating balcony niches
      if ((f + Math.round(bx)) % 2 === 0) {
        box(exteriorShellG, [0.76, 0.52, 0.32], [bx + 1.65, fy + 2.38, D * 0.5 + 0.16], mats.acWhite);
        cylinder(exteriorShellG, 0.18, 0.18, 0.04, [bx + 1.52, fy + 2.38, D * 0.5 + 0.33], mats.steelDark, 8);
      }

      // Warm/cool evening lit hotel room glow panels behind blue glazing
      if (rnd() > 0.38) {
        box(
          exteriorShellG,
          [3.4, 1.75, 0.08],
          [bx, fy + 1.68, D * 0.5 - 0.12],
          rnd() > 0.3 ? mats.warmGlow : mats.coolGlow,
          { castShadow: false },
        );
      }
      // Rear & side windows
      box(exteriorShellG, [3.4, 1.62, 0.12], [bx, fy + 1.65, -D * 0.5 - 0.04], mats.blueGlass, { castShadow: false });
    }
    for (const sx of [-1, 1]) {
      for (const wz of [-4.4, 0, 4.4]) {
        box(exteriorShellG, [0.12, 1.62, 2.35], [sx * (W * 0.5 + 0.04), fy + 1.65, wz], mats.blueGlass, { castShadow: false });
      }
    }
  }

  // =========================================================================
  // 2. ROOFTOP INFINITY SWIMMING POOL, FITNESS PAVILION & CROWN SIGN (y = 24.05m)
  // =========================================================================
  const roofY = 24.05;
  box(exteriorShellG, [W + 0.7, 0.36, D + 0.7], [0, roofY - 0.18, 0], mats.cream);
  // Glass infinity balustrade along front overlooking Chingri Chattar + Pink side/rear parapets
  box(exteriorShellG, [W - 1.2, 1.12, 0.10], [0, roofY + 0.56, D * 0.5 + 0.22], mats.clearBalustrade, { castShadow: false });
  box(exteriorShellG, [W + 0.4, 0.08, 0.16], [0, roofY + 1.14, D * 0.5 + 0.22], mats.chrome);
  box(exteriorShellG, [W + 0.7, 1.28, 0.32], [0, roofY + 0.64, -D * 0.5 - 0.12], mats.pinkDeep);
  box(exteriorShellG, [0.32, 1.28, D + 0.7], [-W * 0.5 - 0.12, roofY + 0.64, 0], mats.pinkDeep);
  box(exteriorShellG, [0.32, 1.28, D + 0.7], [W * 0.5 + 0.12, roofY + 0.64, 0], mats.pinkDeep);

  // Raised Infinity Swimming Pool Basin on West/Center Rooftop Deck (lx ∈ [-10.6, 1.2], lz ∈ [-0.8, 5.8])
  const poolCX = -4.7;
  const poolCZ = 2.5;
  const poolW = 11.4;
  const poolD = 6.2;
  // Pool outer teak & granite sun deck + mosaic basin walls
  box(exteriorShellG, [poolW + 1.8, 0.58, poolD + 1.8], [poolCX, roofY + 0.29, poolCZ], mats.teakWood);
  box(exteriorShellG, [poolW, 0.14, poolD], [poolCX, roofY + 0.22, poolCZ], mats.poolMosaic);
  // Underwater LED glow strips
  box(exteriorShellG, [poolW - 0.6, 0.08, 0.08], [poolCX, roofY + 0.42, poolCZ - poolD * 0.46], mats.poolGlow, { castShadow: false });
  box(exteriorShellG, [poolW - 0.6, 0.08, 0.08], [poolCX, roofY + 0.42, poolCZ + poolD * 0.46], mats.poolGlow, { castShadow: false });

  const poolWaterMat = waterHub
    ? waterHub.createWaterMaterial('pond', { polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
    : new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.28,
      roughness: 0.05,
      metalness: 0.12,
      transparent: true,
      opacity: 0.84,
      clearcoat: 1.0,
      envMapIntensity: 1.9,
    });
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(poolW - 0.2, poolD - 0.2), poolWaterMat);
  poolWater.rotation.x = -Math.PI * 0.5;
  poolWater.position.set(poolCX, roofY + 0.54, poolCZ);
  root.add(poolWater);

  // Rooftop Sun Loungers & Resort Umbrellas beside the Infinity Pool
  for (let i = 0; i < 3; i++) {
    const lx = -9.2 + i * 3.4;
    const lz = -2.4;
    box(exteriorShellG, [0.85, 0.28, 1.95], [lx, roofY + 0.22, lz], mats.teakWood);
    box(exteriorShellG, [0.78, 0.10, 1.82], [lx, roofY + 0.40, lz], mats.linenWhite);
    if (i !== 1) {
      cylinder(exteriorShellG, 0.04, 0.05, 2.35, [lx + 1.1, roofY + 1.18, lz], mats.chrome, 6);
      const umb = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.48, 8), mats.maroonCanopy);
      umb.position.set(lx + 1.1, roofY + 2.42, lz);
      exteriorShellG.add(umb);
    }
  }

  // Rooftop Glass Fitness & Lift Penthouse Pavilion (lx ∈ [-1.5, 11.5], lz ∈ [-6.8, -1.8])
  box(exteriorShellG, [13.2, 3.35, 5.0], [5.0, roofY + 1.675, -4.2], mats.pink);
  box(exteriorShellG, [13.5, 0.24, 5.3], [5.0, roofY + 3.42, -4.2], mats.cream);
  box(exteriorShellG, [7.6, 2.55, 0.16], [6.8, roofY + 1.45, -1.68], mats.emeraldGlass, { castShadow: false });

  // Iconic Crown Illuminated Rooftop Signboard facing Royal More Circle!
  box(exteriorShellG, [15.4, 2.35, 0.26], [0, roofY + 4.65, D * 0.5 - 0.65], mats.steelDark);
  for (const sx of [-6.4, 0, 6.4]) {
    cylinder(exteriorShellG, 0.10, 0.12, 3.6, [sx, roofY + 1.8, D * 0.5 - 0.65], mats.steelDark, 6);
  }
  const roofSignFace = new THREE.Mesh(new THREE.PlaneGeometry(15.0, 2.15), roofSignMat);
  roofSignFace.position.set(0, roofY + 4.65, D * 0.5 - 0.50);
  exteriorShellG.add(roofSignFace);

  // =========================================================================
  // 3. WALKABLE INTERIOR: LOBBY, THE AVENUE RESTAURANT, STAIRS & SUITES
  // (Placed in `interiorG` for automatic distance culling!)
  // =========================================================================
  // Ground-Floor Polished Calacatta Marble Floor & Coffered Ceiling
  box(interiorG, [14.6, 0.22, D - 0.5], [-4.9, 0.11, 0], mats.marble, { castShadow: false });
  box(interiorG, [14.4, 0.14, D - 0.6], [-4.9, GF_H - 0.12, 0], mats.cream, { castShadow: false });
  for (const lz of [-4.2, 0.0, 4.2]) {
    box(interiorG, [11.6, 0.08, 0.24], [-4.9, GF_H - 0.20, lz], mats.warmGlow, { castShadow: false });
  }

  // Reception Desk (West wall lx = -9.8, lz = 1.2) + Backlit Brass Emblem Wall
  box(interiorG, [2.2, 3.4, 5.2], [-11.0, 1.9, 1.0], mats.walnutPanel);
  box(interiorG, [1.15, 1.12, 4.6], [-9.2, 0.78, 1.0], mats.teakWood);
  box(interiorG, [1.28, 0.10, 4.75], [-9.2, 1.36, 1.0], mats.marble);
  box(interiorG, [0.08, 0.85, 3.8], [-9.85, 2.45, 1.0], mats.warmGlow, { castShadow: false });

  // Tufted Burgundy Chesterfield Lobby Sofas & Brass Coffee Table
  for (const sz of [3.8, 1.4]) {
    box(interiorG, [1.95, 0.45, 0.82], [-1.6, 0.44, sz], mats.leatherBurgundy);
    box(interiorG, [1.95, 0.48, 0.20], [-1.6, 0.78, sz + (sz > 2.5 ? 0.34 : -0.34)], mats.leatherBurgundy);
  }
  box(interiorG, [1.25, 0.38, 0.72], [-1.6, 0.41, 2.6], mats.marble);

  // "The Avenue Restaurant" (Rear-West GF Dining Hall: lx ∈ [-11.6, -2.5], lz ∈ [-6.8, -1.2])
  const aveSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.92), avenueSignMat);
  aveSignMesh.position.set(-7.2, 3.45, -6.92);
  interiorG.add(aveSignMesh);
  // Buffet counter & 4 white-linen dining tables with chairs
  box(interiorG, [6.4, 0.96, 0.88], [-7.4, 0.70, -6.2], mats.teakWood);
  box(interiorG, [6.5, 0.08, 0.95], [-7.4, 1.20, -6.2], mats.marble);
  for (const [tx, tz] of [[-9.4, -3.8], [-6.2, -3.8], [-9.4, -1.8], [-6.2, -1.8]]) {
    cylinder(interiorG, 0.58, 0.58, 0.06, [tx, 0.96, tz], mats.linenWhite, 12);
    cylinder(interiorG, 0.08, 0.24, 0.74, [tx, 0.58, tz], mats.brass, 8);
    for (const [cx, cz] of [[-0.68, 0], [0.68, 0], [0, -0.68], [0, 0.68]]) {
      box(interiorG, [0.42, 0.44, 0.42], [tx + cx, 0.44, tz + cz], mats.leatherBurgundy);
    }
  }

  // Interactive Elevator Shaft & Stainless Doors at (LIFT_LX = 0.6, LIFT_LZ = -5.3)
  for (const stop of CASTLE_LIFT_STOPS) {
    const sy = stop.y;
    box(interiorG, [2.35, 2.75, 0.24], [LIFT_LX, sy + 1.38, LIFT_LZ + 1.08], mats.blackGranite);
    box(interiorG, [1.38, 2.25, 0.28], [LIFT_LX, sy + 1.12, LIFT_LZ + 1.09], mats.chrome);
    box(interiorG, [0.55, 0.18, 0.06], [LIFT_LX, sy + 2.45, LIFT_LZ + 1.22], mats.warmGlow, { castShadow: false });
  }
  // Moving lift cabin inside shaft
  const cabinG = new THREE.Group();
  cabinG.position.set(LIFT_LX, CASTLE_LIFT_STOPS[0].y, LIFT_LZ);
  box(cabinG, [2.1, 0.14, 1.9], [0, -0.07, 0], mats.marble);
  box(cabinG, [2.1, 2.55, 0.10], [0, 1.28, -0.92], mats.walnutPanel);
  box(cabinG, [0.10, 2.55, 1.9], [-1.02, 1.28, 0], mats.chrome);
  box(cabinG, [0.10, 2.55, 1.9], [1.02, 1.28, 0], mats.chrome);
  box(cabinG, [1.7, 0.06, 1.5], [0, 2.52, 0], mats.warmGlow, { castShadow: false });
  liftAnimG.add(cabinG);

  // Walkable Upper Suite Floors (3F = 7.80m & 6F = 17.55m)
  for (const fy of [7.80, 17.55]) {
    box(interiorG, [W - 0.8, 0.24, D - 0.8], [0, fy - 0.12, 0], mats.marble, { castShadow: false });
    box(interiorG, [W - 2.0, 0.04, 2.4], [0, fy + 0.02, -1.8], mats.corridorCarpet, { castShadow: false });
    // 3 Furnished King Beds facing the Royal More view
    for (const sx of [-7.8, 0.0, 7.8]) {
      box(interiorG, [2.15, 0.52, 2.25], [sx, fy + 0.26, 2.8], mats.teakWood);
      box(interiorG, [1.98, 0.26, 2.05], [sx, fy + 0.62, 2.8], mats.linenWhite);
      box(interiorG, [2.25, 1.15, 0.14], [sx, fy + 0.82, 1.65], mats.leatherBurgundy);
      box(interiorG, [1.85, 0.08, 0.55], [sx, fy + 0.78, 3.45], mats.maroonCanopy);
    }
  }

  // Walkable Interior Stairwell connecting GF -> 3F -> 6F -> RF (lx ∈ [-2.8, -0.8], lz ∈ [-6.8, -2.4])
  const stairFlights = [
    [0.22, 7.80],
    [7.80, 17.55],
    [17.55, 24.05],
  ];
  for (const [y0, y1] of stairFlights) {
    const steps = 16;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const sy = THREE.MathUtils.lerp(y0, y1, t);
      const sz = THREE.MathUtils.lerp(-2.5, -6.5, t);
      box(interiorG, [1.65, 0.16, 0.34], [-1.85, sy, sz], mats.marble, { castShadow: false });
    }
    rodBetween(interiorG, [-1.02, y0 + 0.9, -2.5], [-1.02, y1 + 0.9, -6.5], 0.03, mats.brass, 5);
  }

  // =========================================================================
  // 4. MATERIAL TAGGING & STATIC DRAW-CALL BATCHING
  // =========================================================================
  const allMats = [];
  const reflectiveMats = [];
  const seenMats = new Set();
  const shellMeshes = [];

  root.updateMatrixWorld(true);
  const tagBucket = (grp, isShell) => {
    grp.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of matList) {
        if (!mat || seenMats.has(mat)) continue;
        seenMats.add(mat);
        mat.userData._origNormalMap = mat.normalMap || null;
        mat.userData._origRoughnessMap = mat.roughnessMap || null;
        mat.userData._origClearcoat = mat.isMeshPhysicalMaterial ? (mat.clearcoat || 0) : 0;
        mat.userData._origEnvInt = typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : 0.85;
        allMats.push(mat);
        if (mat.isMeshPhysicalMaterial || (mat.metalness && mat.metalness > 0.15) || mat.roughness < 0.42) {
          reflectiveMats.push(mat);
        }
      }
      obj.castShadow = isShell && !obj.material?.transparent;
      obj.receiveShadow = isShell;
    });
  };
  tagBucket(exteriorShellG, true);
  tagBucket(interiorG, false);

  try { mergeStaticMeshes(exteriorShellG); } catch {}
  try { mergeStaticMeshes(interiorG); } catch {}

  for (const grp of [exteriorShellG, interiorG]) {
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
        if (grp === exteriorShellG) {
          obj.userData._canCastShadow = obj.castShadow;
          obj.userData._canReceiveShadow = obj.receiveShadow;
          shellMeshes.push(obj);
        }
      }
    });
  }

  // =========================================================================
  // 5. LIFT CONTROLLER, WALKABLE FLOORS, COLLISIONS & QUALITY HOOKS
  // =========================================================================
  const liftCabinWorld = castleSalamLocalToWorld(LIFT_LX, 0, LIFT_LZ);
  const liftExitWorld = castleSalamLocalToWorld(LIFT_LX, 0, LIFT_LZ + 1.65);

  const state = {
    qualityMode: 'high',
    softwareFast: false,
    intDistSq: 68 * 68,
    liftFloorIndex: 0,
    liftTargetIndex: 0,
    liftY: CASTLE_LIFT_STOPS[0].y,
    liftPhase: 'idle',
    liftDirection: 0,
    liftDoorOpen: 1,
    lastTime: 0,
  };

  function nearestFloorIndex(y = 0) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < CASTLE_LIFT_STOPS.length; i++) {
      const d = Math.abs(y - CASTLE_LIFT_STOPS[i].y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function isInTowerFootprint(pos, pad = 2.5) {
    if (!pos) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx) <= W * 0.5 + pad && Math.abs(lz) <= D * 0.5 + pad;
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    const footY = pos.y - 1.68;
    if (footY < 23.5) {
      if (footY < 4.3) {
        return lx >= -W * 0.5 + 0.25 && lx <= 2.35 && Math.abs(lz) <= D * 0.5 - 0.15;
      }
      return Math.abs(lx) <= W * 0.5 - 0.15 && Math.abs(lz) <= D * 0.5 + 0.85;
    }
    return false;
  }

  function isInsideLift(pos) {
    if (!pos) return false;
    const footY = pos.y - 1.68;
    if (Math.abs(footY - state.liftY) > 2.45) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx - LIFT_LX) <= 1.25 && Math.abs(lz - LIFT_LZ) <= 1.15;
  }

  function isNearLiftLobby(pos) {
    if (!pos) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx - LIFT_LX) <= 2.35 && lz >= LIFT_LZ - 1.2 && lz <= LIFT_LZ + 2.85;
  }

  function isLiftOpenAtY(y = 0) {
    return state.liftDoorOpen >= 0.65 && Math.abs(state.liftY - y) <= 0.65;
  }

  function goToFloor(targetIdx) {
    const idx = THREE.MathUtils.clamp(targetIdx | 0, 0, CASTLE_LIFT_STOPS.length - 1);
    state.liftTargetIndex = idx;
    const targetY = CASTLE_LIFT_STOPS[idx].y;
    if (Math.abs(targetY - state.liftY) < 0.05) {
      state.liftFloorIndex = idx;
      state.liftPhase = 'opening';
      state.liftDirection = 0;
      return;
    }
    state.liftDirection = targetY > state.liftY ? 1 : -1;
    state.liftPhase = state.liftDoorOpen > 0.08 ? 'closing' : 'moving';
  }

  function openDoors() {
    if (state.liftPhase === 'idle' || state.liftPhase === 'closing') state.liftPhase = 'opening';
  }

  function closeDoors() {
    if (state.liftPhase === 'idle' || state.liftPhase === 'opening') state.liftPhase = 'closing';
  }

  function getPrompt(playerPos) {
    if (!playerPos || !isNearLiftLobby(playerPos)) return null;
    const cur = CASTLE_LIFT_STOPS[state.liftFloorIndex] || CASTLE_LIFT_STOPS[0];
    if (isInsideLift(playerPos)) {
      return `Press [E] · Hotel Castle Salam Lift (${cur.code} — Select Floor / Rooftop Pool)`;
    }
    return `Press [E] · Call Hotel Castle Salam Lift (${cur.code})`;
  }

  function interact(playerPos) {
    if (!playerPos || !isNearLiftLobby(playerPos)) return null;
    const footY = playerPos.y - 1.68;
    const nearIdx = nearestFloorIndex(footY);
    if (!isInsideLift(playerPos) && Math.abs(state.liftY - CASTLE_LIFT_STOPS[nearIdx].y) > 0.45) {
      goToFloor(nearIdx);
      return { type: 'lift_called', floor: CASTLE_LIFT_STOPS[nearIdx].code };
    }
    openDoors();
    return { type: 'open_lift_keypad', tower: liftController };
  }

  function getGroundHeight(pos, isGrounded = true, velY = 0) {
    if (!pos) return 0;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    if (Math.abs(lx) > W * 0.5 + 2.2 || lz < -D * 0.5 - 1.5 || lz > D * 0.5 + 3.8) return 0;

    const footY = pos.y - 1.68;

    // Inside moving lift cabin
    if (Math.abs(lx - LIFT_LX) <= 1.15 && Math.abs(lz - LIFT_LZ) <= 1.05 && Math.abs(footY - state.liftY) <= 2.2) {
      return state.liftY;
    }

    // Interior staircase ramp (lx ∈ [-2.85, -0.85], lz ∈ [-6.65, -2.35])
    if (lx >= -2.85 && lx <= -0.85 && lz >= -6.65 && lz <= -2.35) {
      const t = THREE.MathUtils.clamp((-2.5 - lz) / 4.0, 0, 1);
      for (const [y0, y1] of stairFlights) {
        const rampY = THREE.MathUtils.lerp(y0, y1, t);
        if (footY >= rampY - 1.5 && footY <= rampY + 2.2) return rampY;
      }
    }

    // Rooftop Infinity Pool Basin & Deck (y = 24.05)
    if (Math.abs(lx) <= W * 0.5 + 0.3 && Math.abs(lz) <= D * 0.5 + 0.3 && footY >= 22.6) {
      if (Math.abs(lx - poolCX) <= poolW * 0.5 - 0.2 && Math.abs(lz - poolCZ) <= poolD * 0.5 - 0.2) {
        return roofY + 0.28;
      }
      if (Math.abs(lx - poolCX) <= poolW * 0.5 + 0.85 && Math.abs(lz - poolCZ) <= poolD * 0.5 + 0.85) {
        return roofY + 0.58;
      }
      return roofY;
    }

    // Upper walkable floors (6F = 17.55, 3F = 7.80)
    for (let i = WALK_FLOORS.length - 2; i >= 1; i--) {
      const fy = WALK_FLOORS[i];
      if (Math.abs(lx) <= W * 0.5 + 0.2 && lz >= -D * 0.5 + 0.1 && lz <= D * 0.5 + 0.95) {
        const snapUp = isGrounded ? 1.05 : (velY <= 0.1 ? 0.55 : 0.2);
        if (footY >= fy - snapUp && footY <= fy + 2.85) return fy;
      }
    }

    // Forecourt & Ground Floor Marble Lobby
    if (Math.abs(lx) <= W * 0.5 + 1.5 && lz >= -D * 0.5 - 0.5 && lz <= D * 0.5 + 3.5) {
      return 0.22;
    }
    return 0;
  }

  function getCeilingHeight(pos, groundY = 0) {
    if (!pos || isInsideLift(pos)) return null;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    if (Math.abs(lx) > W * 0.5 || Math.abs(lz) > D * 0.5) return null;
    if (lx >= -2.9 && lx <= -0.8 && lz >= -6.7 && lz <= -2.3) return null;
    if (groundY >= 0.18 && groundY < 4.0) return GF_H - 0.28;
    if (groundY >= 7.2 && groundY < 10.5) return 7.80 + FL_H - 0.28;
    if (groundY >= 17.0 && groundY < 20.3) return 17.55 + FL_H - 0.28;
    return null;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    const pt = castleSalamWorldToLocalXZ(pos.x, pos.z);
    if (Math.abs(pt.lx) > W * 0.5 + 4.0 || Math.abs(pt.lz) > D * 0.5 + 5.0) return;

    let hit = false;
    if (isVehicle) {
      hit = resolveCircleAABB(pt, radius, -W * 0.5, W * 0.5, -D * 0.5, D * 0.5) || hit;
    } else if (footY < 4.2) {
      // Rear wall, West wall, East wall, Partition wall at lx = 2.4
      hit = resolveCircleAABB(pt, radius, -W * 0.5, W * 0.5, -D * 0.5 - 0.2, -D * 0.5 + 0.38) || hit;
      hit = resolveCircleAABB(pt, radius, -W * 0.5 - 0.2, -W * 0.5 + 0.38, -D * 0.5, D * 0.5) || hit;
      hit = resolveCircleAABB(pt, radius, W * 0.5 - 0.38, W * 0.5 + 0.2, -D * 0.5, D * 0.5 - 4.0) || hit;
      hit = resolveCircleAABB(pt, radius, 2.22, 2.58, -D * 0.5, D * 0.5 - 0.2) || hit;
      // Front emerald glass wall leaving open doorway lx ∈ [-5.8, -3.2]
      hit = resolveCircleAABB(pt, radius, -W * 0.5, -5.85, D * 0.5 - 0.38, D * 0.5 + 0.05) || hit;
      hit = resolveCircleAABB(pt, radius, -3.15, 2.45, D * 0.5 - 0.38, D * 0.5 + 0.05) || hit;
      // Parked sedans in portico
      hit = resolveCircleAABB(pt, radius, 4.45, 6.35, 1.4, 5.8) || hit;
      hit = resolveCircleAABB(pt, radius, 8.75, 10.65, 1.4, 5.8) || hit;
      // Reception desk
      hit = resolveCircleAABB(pt, radius, -10.0, -8.55, -1.35, 3.35) || hit;
    } else if (footY < 26.0) {
      // Upper floor perimeter balustrades / rooftop parapets keep player safely inside
      hit = resolveCircleAABB(pt, radius, -W * 0.5 - 0.3, W * 0.5 + 0.3, -D * 0.5 - 0.3, -D * 0.5 + 0.25) || hit;
      hit = resolveCircleAABB(pt, radius, -W * 0.5 - 0.3, -W * 0.5 + 0.25, -D * 0.5, D * 0.5 + 1.0) || hit;
      hit = resolveCircleAABB(pt, radius, W * 0.5 - 0.25, W * 0.5 + 0.3, -D * 0.5, D * 0.5 + 1.0) || hit;
      const frontLimit = footY >= 23.5 ? (D * 0.5 + 0.18) : (D * 0.5 + 0.98);
      hit = resolveCircleAABB(pt, radius, -W * 0.5, W * 0.5, frontLimit, frontLimit + 0.35) || hit;
    }

    if (hit) {
      pos.x = CX + pt.lx * COS_R + pt.lz * SIN_R;
      pos.z = CZ - pt.lx * SIN_R + pt.lz * COS_R;
    }
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    state.qualityMode = q;
    state.softwareFast = Boolean(softwareFast);
    const isLow = q === 'low';
    const isMed = q === 'medium';
    const isUltra = q === 'ultra';
    state.intDistSq = isLow ? (40 * 40) : (isMed ? (56 * 56) : (isUltra ? (88 * 88) : (70 * 70)));

    const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
    const targetAniso = softwareFast
      ? 1
      : (isLow ? Math.min(2, maxAniso) : (isMed ? Math.min(4, maxAniso) : (isUltra ? maxAniso : Math.min(8, maxAniso))));

    for (let i = 0; i < allMats.length; i++) {
      const mat = allMats[i];
      const wantNorm = (isLow || softwareFast) ? null : (mat.userData._origNormalMap || null);
      const wantRough = (isLow || isMed || softwareFast) ? null : (mat.userData._origRoughnessMap || null);
      let dirty = false;
      if (mat.normalMap !== wantNorm) { mat.normalMap = wantNorm; dirty = true; }
      if (mat.roughnessMap !== wantRough) { mat.roughnessMap = wantRough; dirty = true; }
      if (mat.isMeshPhysicalMaterial) {
        const wantCC = isUltra ? (mat.userData._origClearcoat || 0) : 0;
        if (mat.clearcoat !== wantCC) { mat.clearcoat = wantCC; dirty = true; }
      }
      if (typeof mat.envMapIntensity === 'number') {
        const envMult = (isLow || softwareFast) ? 0.0 : (isUltra ? 1.25 : 1.0);
        mat.envMapIntensity = (mat.userData._origEnvInt ?? 0.85) * envMult;
      }
      for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) {
        if (t && t.anisotropy !== targetAniso) {
          t.anisotropy = targetAniso;
          t.needsUpdate = true;
        }
      }
      if (dirty) mat.needsUpdate = true;
    }

    const castShad = !isLow && !softwareFast;
    for (let i = 0; i < shellMeshes.length; i++) {
      const m = shellMeshes[i];
      m.castShadow = castShad && Boolean(m.userData._canCastShadow);
      m.receiveShadow = !softwareFast && Boolean(m.userData._canReceiveShadow);
    }
  }

  function setEnvironmentMap(envTex = null) {
    const nextEnv = state.qualityMode === 'low' ? null : (envTex || null);
    for (let i = 0; i < reflectiveMats.length; i++) {
      const m = reflectiveMats[i];
      if (m.envMap !== nextEnv) {
        m.envMap = nextEnv;
        m.needsUpdate = true;
      }
    }
  }

  function setNightFactor(nf = 0) {
    const clamped = THREE.MathUtils.clamp(nf, 0, 1);
    for (let i = 0; i < emissiveEntries.length; i++) {
      const e = emissiveEntries[i];
      e.mat.emissiveIntensity = e.day + (e.night - e.day) * clamped;
    }
  }

  function syncInteriorVisibility(playerPos) {
    if (!playerPos || !root.visible) return;
    const dx = playerPos.x - CX;
    const dz = playerPos.z - CZ;
    const want = dx * dx + dz * dz <= state.intDistSq;
    if (interiorG.visible !== want) interiorG.visible = want;
  }

  function update(time, playerPos = null) {
    const dt = state.lastTime > 0 ? Math.min(0.05, Math.max(0.001, time - state.lastTime)) : 0.016;
    state.lastTime = time;

    if (state.liftPhase === 'closing') {
      state.liftDoorOpen = Math.max(0, state.liftDoorOpen - dt * 1.9);
      if (state.liftDoorOpen <= 0.01) {
        state.liftDoorOpen = 0;
        const tgtY = CASTLE_LIFT_STOPS[state.liftTargetIndex].y;
        state.liftPhase = Math.abs(tgtY - state.liftY) > 0.03 ? 'moving' : 'idle';
      }
    } else if (state.liftPhase === 'moving') {
      const tgtY = CASTLE_LIFT_STOPS[state.liftTargetIndex].y;
      const diff = tgtY - state.liftY;
      const step = Math.sign(diff) * Math.min(Math.abs(diff), dt * 4.8);
      const prevY = state.liftY;
      state.liftY += step;
      cabinG.position.y = state.liftY;
      if (playerPos) {
        const { lx, lz } = castleSalamWorldToLocalXZ(playerPos.x, playerPos.z);
        if (Math.abs(lx - LIFT_LX) <= 1.15 && Math.abs(lz - LIFT_LZ) <= 1.05 && Math.abs((playerPos.y - 1.68) - prevY) <= 1.6) {
          playerPos.y += step;
        }
      }
      if (Math.abs(tgtY - state.liftY) <= 0.02) {
        state.liftY = tgtY;
        cabinG.position.y = tgtY;
        state.liftFloorIndex = state.liftTargetIndex;
        state.liftDirection = 0;
        state.liftPhase = 'opening';
      }
    } else if (state.liftPhase === 'opening') {
      state.liftDoorOpen = Math.min(1, state.liftDoorOpen + dt * 1.9);
      if (state.liftDoorOpen >= 0.99) {
        state.liftDoorOpen = 1;
        state.liftPhase = 'idle';
      }
    }
  }

  const liftController = {
    eyebrowTitle: 'HOTEL CASTLE SALAM · G-8 KDA AVENUE',
    state,
    stops: CASTLE_LIFT_STOPS,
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
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    syncInteriorVisibility,
    isInTowerFootprint,
    isInsideBuilding,
    getPrompt,
    interact,
    getGroundHeight,
    getCeilingHeight,
    applyCollisions,
    update,
  };
}
