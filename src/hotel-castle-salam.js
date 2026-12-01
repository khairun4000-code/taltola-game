import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

/**
 * HOTEL CASTLE SALAM — G-8 KDA AVENUE, ROYAL MORE, KHULNA
 * 1:1 Photo-Accurate Asymmetrical Rebuild from B03, S13, B08 & B05 + Walkable Interior & Terrace-9 Roof
 *
 * Exact Real-World Architecture (Facing SSE from Royal More Circle):
 *  - Authentic Muted Warm Taupe / Mauve-Stone Concrete Cladding (#ad9894 / #8e7975) — zero cartoon pink!
 *  - LEFT WING (East, lx < 0, 6 stories, H = 20.8m):
 *      * GF: Long dark glossy mahogany canopy with crisp white trim, white gridded soffit & glowing white
 *        cursive "Hotel Castle Salam" script (B08), silver diamond-lattice gate on left & open lobby entry!
 *      * 2F: Deeply recessed 2-story bright emerald-green mullioned curtain glass wall (B08, S13).
 *      * 3F–6F: 4×4 deeply recessed square concrete window alcoves with green-tinted windows, white split
 *        AC outdoor units on sills, and vertical white "Hotel Castle Salam" restaurant banner (S13).
 *  - CENTER ROUNDED CORE TOWER (lx ∈ [-1.8, +1.8], H = 23.8m + 26.4m Elevator Penthouse):
 *      * Smooth curved-front vertical lift/stair core dividing the two wings.
 *      * Ground base: Dark black-bronze granite monument sign wall ("Hotel Castle Salam / হোটেল ক্যাসেল সালাম"
 *        with gold 3-star crest) framed by lush multi-frond green Areca palms (B03, S13).
 *  - RIGHT WING (West, lx > 0, 7-story concrete portal frame, H = 23.8m):
 *      * Bold outer concrete portal frame enclosing a 5-story floor-to-ceiling sky-blue reflective mullioned
 *        curtain-glass atrium (B03, S13).
 *      * Far-Right Corner: Lower 3-story projecting solid concrete block + Upper 3 cantilevered wrap-around
 *        corner balconies with slim round corner column & 3-rail stainless steel balustrades (B03, S13)!
 *  - ROOFTOP ("Terrace-9" & Infinity Pool, y = 23.80m):
 *      * Freestanding open-work 3D cursive metal rooftop sign "Hotel Castle Salam" on steel struts (B03, S13),
 *        tubular steel safety rails, waterfall-edge Rooftop Infinity Pool, Terrace-9 BBQ Lounge & Gym!
 *  - ZERO fake placeholder vehicles!
 */

export const HOTEL_CASTLE_SALAM_ANCHOR = {
  x: -704.8,
  z: -255.8,
  rotY: Math.PI - 0.16, // +Z faces NNW toward Chingri Chattar; lx < 0 is East (Left), lx > 0 is West (Right)
};

const { x: CX, z: CZ, rotY: ROT_Y } = HOTEL_CASTLE_SALAM_ANCHOR;
const COS_R = Math.cos(ROT_Y);
const SIN_R = Math.sin(ROT_Y);

const W = 26.4;
const D = 15.2;
const LEFT_ROOF_Y = 20.80;
const RIGHT_ROOF_Y = 23.80;

const CASTLE_LIFT_STOPS = [
  { code: 'GF', label: 'GF · Lobby Lounge & The Avenue', y: 0.20 },
  { code: '3F', label: '3F · Deluxe Atrium Suites', y: 9.10 },
  { code: '5F', label: '5F · Castle Executive Suites', y: 16.30 },
  { code: 'RF', label: 'RF · Terrace-9 & Infinity Pool', y: RIGHT_ROOF_Y },
];

const LIFT_LX = 0.0;
const LIFT_LZ = -4.8;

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

function makeTaupeConcreteTex(hex, seedVal = 311, { streak = 0.08, panelGrid = false } = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle architectural plaster aggregate & natural tonal variation
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = rnd() > 0.5
      ? `rgba(255,250,246,${0.025 + rnd() * 0.04})`
      : `rgba(42,30,28,${0.025 + rnd() * 0.048})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 2 + rnd() * 5, 2 + rnd() * 4);
  }
  // Subtle Khulna monsoon weathering streaks beneath sills
  for (let i = 0; i < 38; i++) {
    const x = rnd() * 512;
    const h = 36 + rnd() * 135;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(34,24,22,${streak})`);
    g.addColorStop(1, 'rgba(34,24,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 3 + rnd() * 7, h);
  }
  if (panelGrid) {
    ctx.strokeStyle = 'rgba(55,40,38,0.13)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 512; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeMullionedCurtainGlassTex(tint = 'blue', cols = 6, rows = 10) {
  const Wc = 512;
  const Hc = 512;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const ctx = c.getContext('2d');
  const ec = document.createElement('canvas');
  ec.width = Wc;
  ec.height = Hc;
  const ectx = ec.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, Wc, Hc);

  const rnd = seeded(tint === 'blue' ? 701 : 709);
  const g = ctx.createLinearGradient(0, 0, Wc * 0.35, Hc);
  if (tint === 'blue') {
    g.addColorStop(0, '#2c7fb8');
    g.addColorStop(0.45, '#13538a');
    g.addColorStop(1, '#0b2b4c');
  } else {
    g.addColorStop(0, '#30b878');
    g.addColorStop(0.5, '#168050');
    g.addColorStop(1, '#0b4228');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, Wc, Hc);

  // Subtle diagonal sky-cloud reflection band + interior vertical blinds/curtains
  const cw = Wc / cols;
  const rh = Hc / rows;
  for (let r = 0; r < rows; r++) {
    for (let cl = 0; cl < cols; cl++) {
      const px = cl * cw;
      const py = r * rh;
      const v = (rnd() - 0.5) * 0.12;
      ctx.fillStyle = v > 0 ? `rgba(220,245,255,${v})` : `rgba(8,20,32,${-v})`;
      ctx.fillRect(px + 3, py + 3, cw - 6, rh - 6);
      // Subtle interior hotel drape edge
      ctx.fillStyle = 'rgba(240,235,220,0.10)';
      ctx.fillRect(px + 4, py + 4, (cw - 8) * 0.22, rh - 8);

      // Realistic night-lit guest suites (~30% of panes glow softly through curtains at night!)
      if (rnd() > 0.70 && r > 0 && r < rows - 1) {
        const warm = rnd() > 0.25;
        ectx.fillStyle = warm ? 'rgba(255,214,145,0.85)' : 'rgba(186,230,253,0.70)';
        ectx.fillRect(px + 6, py + 6, cw - 12, rh - 12);
        // Dark curtain silhouette inside lit window for realism
        ectx.fillStyle = 'rgba(20,16,14,0.65)';
        ectx.fillRect(px + 6, py + 6, (cw - 12) * 0.24, rh - 12);
      }
    }
  }

  // Crisp dark-anodized aluminum curtain-wall mullions
  ctx.fillStyle = tint === 'blue' ? '#0f1f30' : '#0d291c';
  for (let cl = 0; cl <= cols; cl++) ctx.fillRect(Math.round(cl * cw) - 3, 0, 6, Hc);
  for (let r = 0; r <= rows; r++) ctx.fillRect(0, Math.round(r * rh) - 2, Wc, 5);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  return { map, emissiveMap };
}

function makeCanopyCursiveTex() {
  const Wc = 1024;
  const Hc = 160;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const ctx = c.getContext('2d');
  const ec = document.createElement('canvas');
  ec.width = Wc;
  ec.height = Hc;
  const ectx = ec.getContext('2d');

  // Exact B08 glossy dark mahogany-brown canopy fascia with crisp white top & bottom border!
  const g = ctx.createLinearGradient(0, 0, 0, Hc);
  g.addColorStop(0, '#5a2520');
  g.addColorStop(0.5, '#421815');
  g.addColorStop(1, '#2b0e0c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, Wc, Hc);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, Wc - 8, Hc - 8);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, Wc, Hc);
  ectx.strokeStyle = 'rgba(255,255,255,0.45)';
  ectx.lineWidth = 6;
  ectx.strokeRect(4, 4, Wc - 8, Hc - 8);

  for (const target of [ctx, ectx]) {
    target.fillStyle = '#ffffff';
    target.textAlign = 'center';
    target.textBaseline = 'middle';
    target.font = 'italic bold 82px "Brush Script MT", "Segoe Script", "Georgia", serif';
    target.fillText('Hotel Castle Salam', Wc * 0.52, Hc * 0.52, Wc - 120);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  return { map, emissiveMap };
}

function makeCanopySoffitGridTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  for (let p = 0; p <= 256; p += 64) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  return tex;
}

function makeGraniteMonumentTex() {
  const Wc = 768;
  const Hc = 384;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const ctx = c.getContext('2d');
  const ec = document.createElement('canvas');
  ec.width = Wc;
  ec.height = Hc;
  const ectx = ec.getContext('2d');

  // Polished dark black-bronze granite base sign (exact B03 & S13!)
  const g = ctx.createLinearGradient(0, 0, Wc, Hc);
  g.addColorStop(0, '#1e1b18');
  g.addColorStop(0.5, '#12100e');
  g.addColorStop(1, '#211d1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, Wc, Hc);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, Wc, Hc);

  for (const t of [ctx, ectx]) {
    t.fillStyle = '#f5c451';
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.font = 'bold 34px "Georgia", serif';
    t.fillText('★  ★  ★', Wc * 0.5, 92);
    t.font = 'italic bold 74px "Brush Script MT", "Segoe Script", "Georgia", serif';
    t.fillText('Hotel Castle Salam', Wc * 0.5, 198, Wc - 64);
    t.fillStyle = '#e5e7eb';
    t.font = '600 32px "Noto Sans Bengali", "Segoe UI", sans-serif';
    t.fillText('হোটেল ক্যাসেল সালাম', Wc * 0.5, 282);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  return { map, emissiveMap };
}

function makeOpenworkRooftopScriptTex() {
  const Wc = 1024;
  const Hc = 256;
  const c = document.createElement('canvas');
  c.width = Wc;
  c.height = Hc;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, Wc, Hc);

  // Thin steel support rail at base + freestanding 3D cursive letters (exact B03 & S13 skyline sign!)
  ctx.fillStyle = '#334155';
  ctx.fillRect(40, Hc - 26, Wc - 80, 10);
  for (let x = 90; x <= Wc - 90; x += 140) {
    ctx.fillRect(x, 85, 7, Hc - 105);
  }

  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#3f2e2b';
  ctx.lineWidth = 10;
  ctx.font = 'italic bold 118px "Brush Script MT", "Segoe Script", "Georgia", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText('Hotel Castle Salam', Wc * 0.5, Hc * 0.52, Wc - 64);
  ctx.fillStyle = '#fff8eb';
  ctx.fillText('Hotel Castle Salam', Wc * 0.5, Hc * 0.52, Wc - 64);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeVerticalHotelBannerTex() {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 768;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(0, 0, 192, 768);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 176, 752);

  ctx.fillStyle = '#78350f';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px "Georgia", serif';
  ctx.fillText('CS', 96, 88);
  ctx.font = '600 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText('হোটেল ক্যাসেল সালাম', 96, 155, 164);
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 34px "Noto Sans Bengali", sans-serif';
  ctx.fillText('দ্য অ্যাভিনিউ', 96, 285, 164);
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 32px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সেট মেন্যু', 96, 395, 164);
  ctx.fillStyle = '#b91c1c';
  ctx.fillText('রুফটপ বুফে', 96, 505, 164);
  ctx.fillStyle = '#475569';
  ctx.font = '600 18px "Manrope", sans-serif';
  ctx.fillText('TERRACE-9', 96, 620);
  ctx.fillText('G-8 KDA AVE', 96, 660);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCollapsibleGateTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141619';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  for (let x = 8; x < 256; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 48) {
    for (let x = 8; x < 232; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + 24, y + 48);
      ctx.moveTo(x + 24, y); ctx.lineTo(x, y + 48);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLobbyMarbleTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(808);
  ctx.fillStyle = '#f3ece1';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(162,138,114,0.20)';
  ctx.lineWidth = 2;
  for (let v = 0; v < 22; v++) {
    ctx.beginPath();
    let x = rnd() * 512;
    let y = rnd() * 512;
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (rnd() - 0.35) * 90;
      y += (rnd() - 0.35) * 90;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(115,100,88,0.24)';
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
      ctx.fillStyle = `rgb(${20 + Math.floor(rnd() * 18)}, ${g}, ${b})`;
      ctx.fillRect(x + 1, y + 1, 14, 14);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  return tex;
}

function addArecaPalmCluster(parent, foliageMat, potMat, x, y, z) {
  cylinder(parent, 0.36, 0.28, 0.52, [x, y + 0.26, z], potMat, 8);
  for (let f = 0; f < 9; f++) {
    const a = (f / 9) * Math.PI * 2 + (x * 0.7);
    const spread = 0.85 + (f % 3) * 0.28;
    const h = 1.85 + (f % 2) * 0.45;
    rodBetween(
      parent,
      [x, y + 0.45, z],
      [x + Math.cos(a) * spread, y + h, z + Math.sin(a) * spread],
      0.045,
      foliageMat,
      5,
    );
    const frond = box(parent, [0.34, 0.04, 0.95], [x + Math.cos(a) * (spread * 0.75), y + h * 0.82, z + Math.sin(a) * (spread * 0.75)], foliageMat);
    frond.rotation.y = a;
    frond.rotation.x = 0.35;
  }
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

  // --- Authentic Muted Taupe / Mauve-Stone PBR Materials (Exact B03, S13, B08!) ---
  const taupeTex = makeTaupeConcreteTex('#ad9893', 211, { streak: 0.085, panelGrid: true });
  const taupeShadeTex = makeTaupeConcreteTex('#87736f', 212, { streak: 0.11 });
  const taupeTrimTex = makeTaupeConcreteTex('#c5b4af', 215, { streak: 0.05 });
  const marbleTex = makeLobbyMarbleTex();
  const poolTileTex = makePoolMosaicTex();

  const taupeMat = new THREE.MeshStandardMaterial({ map: taupeTex, roughness: 0.76, metalness: 0.03, envMapIntensity: 0.70 });
  attachDerivedPBRMaps(taupeMat, taupeTex, { strength: 2.0, roughBase: 0.76, normalScale: 0.65 });

  const taupeShadeMat = new THREE.MeshStandardMaterial({ map: taupeShadeTex, roughness: 0.80, metalness: 0.03, envMapIntensity: 0.62 });
  attachDerivedPBRMaps(taupeShadeMat, taupeShadeTex, { strength: 2.1, roughBase: 0.80, normalScale: 0.65 });

  const taupeTrimMat = new THREE.MeshStandardMaterial({ map: taupeTrimTex, roughness: 0.70, metalness: 0.04, envMapIntensity: 0.75 });
  attachDerivedPBRMaps(taupeTrimMat, taupeTrimTex, { strength: 1.6, roughBase: 0.70, normalScale: 0.50 });

  const lobbyMarbleMat = new THREE.MeshPhysicalMaterial({
    map: marbleTex,
    roughness: 0.22,
    metalness: 0.04,
    clearcoat: 0.75,
    envMapIntensity: 1.2,
  });
  attachDerivedPBRMaps(lobbyMarbleMat, marbleTex, { strength: 1.2, roughBase: 0.22, normalScale: 0.35 });

  const poolMosaicMat = new THREE.MeshStandardMaterial({ map: poolTileTex, roughness: 0.28, metalness: 0.08 });
  attachDerivedPBRMaps(poolMosaicMat, poolTileTex, { strength: 1.8, roughBase: 0.28, normalScale: 0.55 });

  const blueCurtain = makeMullionedCurtainGlassTex('blue', 6, 10);
  const blueCurtainMat = new THREE.MeshPhysicalMaterial({
    map: blueCurtain.map,
    emissive: 0xffffff,
    emissiveMap: blueCurtain.emissiveMap,
    emissiveIntensity: 0.12,
    roughness: 0.07,
    metalness: 0.28,
    clearcoat: 0.96,
    envMapIntensity: 1.85,
  });

  const greenCurtain = makeMullionedCurtainGlassTex('green', 6, 5);
  const greenCurtainMat = new THREE.MeshPhysicalMaterial({
    map: greenCurtain.map,
    emissive: 0xffffff,
    emissiveMap: greenCurtain.emissiveMap,
    emissiveIntensity: 0.14,
    roughness: 0.08,
    metalness: 0.22,
    clearcoat: 0.94,
    envMapIntensity: 1.75,
  });

  const recessedGreenWin = makeMullionedCurtainGlassTex('green', 2, 2);
  const recessedGreenWinMat = new THREE.MeshPhysicalMaterial({
    map: recessedGreenWin.map,
    emissive: 0xffffff,
    emissiveMap: recessedGreenWin.emissiveMap,
    emissiveIntensity: 0.12,
    roughness: 0.10,
    metalness: 0.20,
    clearcoat: 0.88,
    envMapIntensity: 1.5,
  });

  const canopySign = makeCanopyCursiveTex();
  const canopyFasciaMat = new THREE.MeshStandardMaterial({
    map: canopySign.map,
    emissive: 0xffffff,
    emissiveMap: canopySign.emissiveMap,
    emissiveIntensity: 0.55,
    roughness: 0.22,
    metalness: 0.18,
  });

  const soffitTex = makeCanopySoffitGridTex();
  const soffitMat = new THREE.MeshStandardMaterial({
    map: soffitTex,
    emissive: 0xfff5e0,
    emissiveMap: soffitTex,
    emissiveIntensity: 0.22,
    roughness: 0.55,
  });

  const monumentSign = makeGraniteMonumentTex();
  const monumentMat = new THREE.MeshPhysicalMaterial({
    map: monumentSign.map,
    emissive: 0xffe49e,
    emissiveMap: monumentSign.emissiveMap,
    emissiveIntensity: 0.48,
    roughness: 0.16,
    metalness: 0.20,
    clearcoat: 0.88,
  });

  const roofScriptTex = makeOpenworkRooftopScriptTex();
  const roofScriptMat = new THREE.MeshStandardMaterial({
    map: roofScriptTex,
    emissive: 0xfff3d1,
    emissiveMap: roofScriptTex,
    emissiveIntensity: 0.45,
    transparent: true,
    alphaTest: 0.18,
    side: THREE.DoubleSide,
    roughness: 0.30,
  });

  const vBannerTex = makeVerticalHotelBannerTex();
  const vBannerMat = new THREE.MeshStandardMaterial({ map: vBannerTex, roughness: 0.65, side: THREE.DoubleSide });

  const gateTex = makeCollapsibleGateTex();
  const gateMat = new THREE.MeshStandardMaterial({ map: gateTex, roughness: 0.42, metalness: 0.68 });

  const mats = {
    taupe: taupeMat,
    taupeShade: taupeShadeMat,
    taupeTrim: taupeTrimMat,
    marble: lobbyMarbleMat,
    poolMosaic: poolMosaicMat,
    mahoganyCanopy: new THREE.MeshStandardMaterial({ color: 0x3f1714, roughness: 0.28, metalness: 0.20 }),
    blackGranite: new THREE.MeshPhysicalMaterial({ color: 0x191a1d, roughness: 0.20, metalness: 0.14, clearcoat: 0.82, envMapIntensity: 1.3 }),
    clearGlass: new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, roughness: 0.06, metalness: 0.10, transparent: true, opacity: 0.42, clearcoat: 0.92, envMapIntensity: 1.5 }),
    chrome: new THREE.MeshPhysicalMaterial({ color: 0xdbe3ec, roughness: 0.18, metalness: 0.90, clearcoat: 0.80, envMapIntensity: 1.7 }),
    brass: new THREE.MeshPhysicalMaterial({ color: 0xd49b28, roughness: 0.24, metalness: 0.85, clearcoat: 0.70, envMapIntensity: 1.5 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.46, metalness: 0.70 }),
    teakWood: new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.52, metalness: 0.06 }),
    walnutPanel: new THREE.MeshStandardMaterial({ color: 0x3b2012, roughness: 0.46, metalness: 0.08 }),
    leatherCognac: new THREE.MeshStandardMaterial({ color: 0x6b2d22, roughness: 0.48, metalness: 0.05 }),
    linenWhite: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82 }),
    corridorCarpet: new THREE.MeshStandardMaterial({ color: 0x452220, roughness: 0.90 }),
    acWhite: new THREE.MeshStandardMaterial({ color: 0xe5e9ee, roughness: 0.50, metalness: 0.12 }),
    foliage: new THREE.MeshStandardMaterial({ color: 0x1e5e2f, roughness: 0.84 }),
    terracotta: new THREE.MeshStandardMaterial({ color: 0x6e473b, roughness: 0.84 }),
    warmGlow: new THREE.MeshStandardMaterial({ color: 0xfff3d1, emissive: 0xffc864, emissiveIntensity: 0.50, roughness: 0.24 }),
    poolGlow: new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.55, roughness: 0.18 }),
  };

  const emissiveEntries = [
    { mat: blueCurtainMat, day: 0.06, night: 1.35 },
    { mat: greenCurtainMat, day: 0.08, night: 1.40 },
    { mat: recessedGreenWinMat, day: 0.06, night: 1.25 },
    { mat: canopyFasciaMat, day: 0.35, night: 1.85 },
    { mat: soffitMat, day: 0.14, night: 1.35 },
    { mat: monumentMat, day: 0.28, night: 1.75 },
    { mat: roofScriptMat, day: 0.18, night: 1.95 },
    { mat: mats.warmGlow, day: 0.30, night: 1.80 },
    { mat: mats.poolGlow, day: 0.25, night: 1.85 },
  ];

  // =========================================================================
  // 1. FORECOURT PAVING (ZERO FAKE PLACEHOLDER CARS!)
  // =========================================================================
  box(exteriorShellG, [W + 2.4, 0.20, D + 4.2], [0, 0.10, 1.5], mats.taupeTrim, { castShadow: false, uvScale: 3.0 });
  box(exteriorShellG, [10.8, 0.22, 2.8], [-7.4, 0.11, D * 0.5 + 1.0], mats.blackGranite, { castShadow: false });

  // =========================================================================
  // 2. LEFT WING (EAST, lx ∈ [-13.2, -1.8], 6 STORIES, H = 20.80m — B03, S13, B08!)
  // =========================================================================
  const leftW = 11.4;
  const leftCX = -7.5;
  // Side, rear & interior spine walls of Left Wing
  box(exteriorShellG, [leftW, LEFT_ROOF_Y, 0.36], [leftCX, LEFT_ROOF_Y * 0.5, -D * 0.5 + 0.18], mats.taupe, { uvScale: 3.0 });
  box(exteriorShellG, [0.36, LEFT_ROOF_Y, D], [-13.02, LEFT_ROOF_Y * 0.5, 0], mats.taupe, { uvScale: 2.8 });
  box(exteriorShellG, [leftW, 0.32, D], [leftCX, LEFT_ROOF_Y - 0.16, 0], mats.taupeTrim);

  // GF: Collapsible silver steel gate on far-left bay (B05!) + Open Walkable Hotel Entrance on right bay!
  box(exteriorShellG, [4.6, 3.35, 0.18], [-10.5, 1.85, D * 0.5 - 0.22], gateMat);
  box(exteriorShellG, [0.52, 3.95, 0.65], [-12.9, 1.98, D * 0.5 + 0.05], mats.taupe);
  box(exteriorShellG, [0.56, 3.95, 0.65], [-7.9, 1.98, D * 0.5 + 0.05], mats.taupe);
  // Open Hotel Entrance Vestibule (lx ∈ [-7.6, -2.2]): flanking bronze-tinted sidelights, open center doorway lx ∈ [-6.2, -3.6]
  box(exteriorShellG, [1.35, 3.35, 0.14], [-7.0, 1.85, D * 0.5 - 0.22], greenCurtainMat);
  box(exteriorShellG, [1.35, 3.35, 0.14], [-2.85, 1.85, D * 0.5 - 0.22], greenCurtainMat);
  box(exteriorShellG, [2.7, 0.85, 0.14], [-4.92, 3.12, D * 0.5 - 0.22], greenCurtainMat);

  // Iconic B08 Projecting Dark Mahogany Entrance Canopy with White Cursive "Hotel Castle Salam" & Gridded Soffit!
  const canW = 11.2;
  const canD = 2.35;
  const canZ = D * 0.5 + 1.05;
  box(exteriorShellG, [canW, 0.56, canD], [leftCX, 3.74, canZ], mats.mahoganyCanopy);
  const canFront = new THREE.Mesh(new THREE.PlaneGeometry(canW, 0.54), canopyFasciaMat);
  canFront.position.set(leftCX, 3.74, canZ + canD * 0.5 + 0.02);
  exteriorShellG.add(canFront);
  const canSoffit = new THREE.Mesh(new THREE.PlaneGeometry(canW - 0.2, canD - 0.15), soffitMat);
  canSoffit.rotation.x = Math.PI * 0.5;
  canSoffit.position.set(leftCX, 3.45, canZ);
  exteriorShellG.add(canSoffit);

  // 2F Double-Height Bright Emerald-Green Curtain Glass Bay (y = 4.10..8.85m — Exact B08 & S13!)
  box(exteriorShellG, [leftW, 0.36, 0.85], [leftCX, 4.12, D * 0.5 - 0.18], mats.taupe);
  box(exteriorShellG, [0.68, 4.75, 0.85], [-12.86, 6.50, D * 0.5 - 0.18], mats.taupe);
  box(exteriorShellG, [0.68, 4.75, 0.85], [-2.14, 6.50, D * 0.5 - 0.18], mats.taupe);
  box(exteriorShellG, [leftW - 1.2, 4.65, 0.16], [leftCX, 6.52, D * 0.5 - 0.42], greenCurtainMat);

  // 3F–6F: 4×4 Deeply Recessed Square Concrete Box-Grid Windows + Split ACs on Sills (Exact B03 & S13!)
  const gridStartY = 8.95;
  const gridFlH = 2.92;
  // 5 vertical concrete piers & 5 horizontal beams forming deep 0.78m 3D square alcoves!
  const pierXs = [-12.90, -10.20, -7.50, -4.80, -2.10];
  for (const px of pierXs) {
    box(exteriorShellG, [0.60, LEFT_ROOF_Y - gridStartY, 0.86], [px, (LEFT_ROOF_Y + gridStartY) * 0.5, D * 0.5 - 0.16], mats.taupe);
  }
  for (let r = 0; r <= 4; r++) {
    const by = gridStartY + r * gridFlH;
    box(exteriorShellG, [leftW, 0.46, 0.88], [leftCX, by, D * 0.5 - 0.16], mats.taupe);
  }
  // Recessed inner spandrel back-wall + green windows + white split AC outdoor units perched in alcoves!
  for (let r = 0; r < 4; r++) {
    const wy = gridStartY + r * gridFlH + 0.23;
    for (let cIdx = 0; cIdx < 4; cIdx++) {
      const wx = -11.55 + cIdx * 2.70;
      // Alcove side cheeks & recessed window
      box(exteriorShellG, [2.16, 0.56, 0.22], [wx, wy + 0.28, D * 0.5 - 0.58], mats.taupeShade);
      box(exteriorShellG, [2.10, 1.92, 0.12], [wx, wy + 1.48, D * 0.5 - 0.62], recessedGreenWinMat);
      // Authentic Split AC Outdoor Unit perched on sill inside columns 2 & 3 (exact B03 & S13!)
      if (cIdx >= 2 || (cIdx === 0 && r % 2 === 0)) {
        box(exteriorShellG, [0.68, 0.46, 0.28], [wx - 0.58, wy + 0.26, D * 0.5 - 0.26], mats.acWhite);
        cylinder(exteriorShellG, 0.16, 0.16, 0.04, [wx - 0.66, wy + 0.26, D * 0.5 - 0.11], mats.steelDark, 8);
      }
    }
  }
  // Vertical Hanging Hotel Restaurant Banner on 2nd Pier from Left (Exact S13!)
  const vBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 7.6), vBannerMat);
  vBanner.position.set(-10.20, 13.6, D * 0.5 + 0.32);
  exteriorShellG.add(vBanner);

  // Thin Tubular Steel Safety Railing along Left Wing Roof Edge (B03!)
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.85, D * 0.5 + 0.1], [-2.0, LEFT_ROOF_Y + 0.85, D * 0.5 + 0.1], 0.025, mats.steelDark, 5);
  rodBetween(exteriorShellG, [-13.0, LEFT_ROOF_Y + 0.45, D * 0.5 + 0.1], [-2.0, LEFT_ROOF_Y + 0.45, D * 0.5 + 0.1], 0.02, mats.steelDark, 5);
  for (let rx = -12.8; rx <= -2.2; rx += 2.6) {
    cylinder(exteriorShellG, 0.025, 0.025, 0.88, [rx, LEFT_ROOF_Y + 0.44, D * 0.5 + 0.1], mats.steelDark, 5);
  }

  // =========================================================================
  // 3. CENTER ROUNDED-CORNER CORE TOWER & GRANITE MONUMENT SIGN (lx ∈ [-1.8, +1.8])
  // =========================================================================
  box(exteriorShellG, [3.6, RIGHT_ROOF_Y, D], [0, RIGHT_ROOF_Y * 0.5, 0], mats.taupe, { uvScale: 3.0 });
  // Smooth curved/rounded front nose of the central core shaft (exact B03 & S13!)
  cylinder(exteriorShellG, 1.82, 1.82, RIGHT_ROOF_Y, [0, RIGHT_ROOF_Y * 0.5, D * 0.5 - 0.95], mats.taupe, 18);
  // 7th-Floor Elevator Machine Penthouse atop Center Core + Lightning Rod (B03!)
  box(exteriorShellG, [4.4, 2.65, 4.8], [-0.3, RIGHT_ROOF_Y + 1.325, D * 0.5 - 3.6], mats.taupeTrim);
  box(exteriorShellG, [1.45, 1.15, 0.14], [-0.3, RIGHT_ROOF_Y + 1.55, D * 0.5 - 1.16], mats.steelDark);
  cylinder(exteriorShellG, 0.02, 0.03, 3.2, [-1.8, RIGHT_ROOF_Y + 4.1, D * 0.5 - 2.4], mats.steelDark, 5);

  // Ground-Level Dark Black-Bronze Granite Monument Sign Wall + Lush Areca Palms (Exact B03 & S13!)
  box(exteriorShellG, [5.8, 2.75, 0.46], [0.4, 1.55, D * 0.5 + 0.95], mats.blackGranite);
  const monFace = new THREE.Mesh(new THREE.PlaneGeometry(5.55, 2.45), monumentMat);
  monFace.position.set(0.4, 1.58, D * 0.5 + 1.20);
  exteriorShellG.add(monFace);
  addArecaPalmCluster(exteriorShellG, mats.foliage, mats.terracotta, -2.55, 0.20, D * 0.5 + 1.15);
  addArecaPalmCluster(exteriorShellG, mats.foliage, mats.terracotta, 3.55, 0.20, D * 0.5 + 1.15);

  // =========================================================================
  // 4. RIGHT WING (WEST, lx ∈ [+1.8, +13.2], 7 STORIES, H = 23.80m — B03 & S13!)
  // =========================================================================
  const rightW = 11.4;
  const rightCX = 7.5;
  // Rear, West side & Roof slabs
  box(exteriorShellG, [rightW, RIGHT_ROOF_Y, 0.36], [rightCX, RIGHT_ROOF_Y * 0.5, -D * 0.5 + 0.18], mats.taupe, { uvScale: 3.0 });
  box(exteriorShellG, [0.36, RIGHT_ROOF_Y, D - 2.6], [13.02, RIGHT_ROOF_Y * 0.5, -1.3], mats.taupe, { uvScale: 3.0 });

  // Bold Outer Taupe Concrete Portal Frame (left column lx = +2.15, deep overhanging top beam y = 22.35..23.80m!)
  box(exteriorShellG, [0.76, RIGHT_ROOF_Y, 1.35], [2.15, RIGHT_ROOF_Y * 0.5, D * 0.5 + 0.12], mats.taupe);
  box(exteriorShellG, [rightW + 0.35, 1.48, 1.85], [rightCX, RIGHT_ROOF_Y - 0.74, D * 0.5 + 0.35], mats.taupe);
  box(exteriorShellG, [rightW + 0.45, 0.34, D + 0.5], [rightCX, RIGHT_ROOF_Y - 0.17, 0], mats.taupeTrim);

  // Massive 5-Story Sky/Ocean-Blue Mullioned Reflective Curtain-Glass Atrium (lx ∈ [2.5, 9.6], y = 2.8..22.35m!)
  box(exteriorShellG, [7.2, 19.6, 0.20], [6.05, 12.55, D * 0.5 - 0.28], blueCurtainMat);
  // Side return blue glass strip on West corner
  box(exteriorShellG, [0.20, 11.6, 3.2], [12.88, 16.6, D * 0.5 - 1.4], blueCurtainMat);

  // Far-Right Corner Lower 3-Story Projecting Concrete Block (lx ∈ [8.95, 13.2], y = 0..10.9m — Exact B03 & S13!)
  box(exteriorShellG, [4.25, 10.9, 2.35], [11.08, 5.45, D * 0.5 + 0.12], mats.taupe);
  box(exteriorShellG, [4.38, 0.24, 2.48], [11.08, 10.95, D * 0.5 + 0.12], mats.taupeTrim);
  // Two square recessed blue windows on 2F & 3F of the projecting corner block!
  for (const wy of [4.85, 8.35]) {
    box(exteriorShellG, [1.55, 1.55, 0.16], [11.08, wy, D * 0.5 + 1.24], blueCurtainMat);
    box(exteriorShellG, [1.75, 0.16, 0.32], [11.08, wy - 0.82, D * 0.5 + 1.28], mats.taupeShade);
  }

  // Upper 3 Cantilevered Corner Balconies (y = 14.35, 17.85, 21.35m? Wait: 4F=14.1, 5F=17.5, 6F=20.9 -> slabs at 14.0, 17.3, 20.6? No: 3 balcony slabs between y=10.95 and y=22.35 -> y = 14.2, 17.6, 21.0? Look at B03: 3 projecting thick slabs at y = 13.8, 16.9, 20.0m with slim round corner column & 3-rail stainless railings!)
  cylinder(exteriorShellG, 0.18, 0.18, 11.4, [12.75, 16.65, D * 0.5 + 1.02], mats.taupeTrim, 10);
  for (const by of [13.85, 16.95, 20.05]) {
    // Thick cantilevered concrete slab wrapping the front-right corner
    box(exteriorShellG, [4.35, 0.58, 2.35], [11.05, by, D * 0.5 + 0.15], mats.taupe);
    // 3-Bar Horizontal Stainless-Steel Railings along front & right edge (exact B03 & S13!)
    for (const ry of [0.52, 0.80, 1.08]) {
      rodBetween(exteriorShellG, [8.92, by + ry, D * 0.5 + 1.26], [13.15, by + ry, D * 0.5 + 1.26], 0.022, mats.chrome, 5);
      rodBetween(exteriorShellG, [13.15, by + ry, D * 0.5 + 1.26], [13.15, by + ry, D * 0.5 - 0.95], 0.022, mats.chrome, 5);
    }
    for (const postX of [9.0, 11.05, 13.12]) {
      cylinder(exteriorShellG, 0.024, 0.024, 0.86, [postX, by + 0.68, D * 0.5 + 1.26], mats.chrome, 5);
    }
  }
  // Top floor stainless railing under the portal cornice (y = 20.05 -> 22.35)
  for (const ry of [0.52, 0.80, 1.08]) {
    rodBetween(exteriorShellG, [8.92, 10.95 + ry, D * 0.5 + 1.26], [13.15, 10.95 + ry, D * 0.5 + 1.26], 0.022, mats.chrome, 5);
  }

  // =========================================================================
  // 5. ROOFTOP: OPEN-WORK CURSIVE SKYLINE SIGN + TERRACE-9 INFINITY POOL (y = 23.80m)
  // =========================================================================
  // Authentic Freestanding Open-Work Cursive "Hotel Castle Salam" Skyline Sign on Front-Right Roof Edge (B03 & S13!)
  const roofSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.95), roofScriptMat);
  roofSignPlane.position.set(8.2, RIGHT_ROOF_Y + 0.98, D * 0.5 + 0.95);
  exteriorShellG.add(roofSignPlane);
  for (const sx of [4.6, 8.2, 11.8]) {
    rodBetween(exteriorShellG, [sx, RIGHT_ROOF_Y + 1.55, D * 0.5 + 0.92], [sx, RIGHT_ROOF_Y + 0.05, D * 0.5 - 0.45], 0.035, mats.steelDark, 5);
  }

  // Rooftop Safety Railings around Terrace-9 Perimeter
  box(exteriorShellG, [W - 0.6, 1.08, 0.08], [0, RIGHT_ROOF_Y + 0.54, D * 0.5 - 0.15], mats.clearGlass, { castShadow: false });
  rodBetween(exteriorShellG, [-13.0, RIGHT_ROOF_Y + 1.10, D * 0.5 - 0.15], [13.0, RIGHT_ROOF_Y + 1.10, D * 0.5 - 0.15], 0.035, mats.chrome, 6);
  box(exteriorShellG, [rightW, 1.15, 0.30], [rightCX, RIGHT_ROOF_Y + 0.58, -D * 0.5 + 0.15], mats.taupeShade);
  box(exteriorShellG, [0.30, 1.15, D], [13.05, RIGHT_ROOF_Y + 0.58, 0], mats.taupeShade);

  // "Terrace-9" Rooftop Infinity Pool (with Waterfall Feature Wall) on Right/West Roof Deck!
  const poolCX = 7.4;
  const poolCZ = 1.8;
  const poolW = 8.8;
  const poolD = 5.4;
  box(exteriorShellG, [poolW + 1.6, 0.54, poolD + 1.6], [poolCX, RIGHT_ROOF_Y + 0.27, poolCZ], mats.teakWood);
  box(exteriorShellG, [poolW, 0.14, poolD], [poolCX, RIGHT_ROOF_Y + 0.20, poolCZ], mats.poolMosaic);
  // Stone Waterfall Feature Wall on East Edge of Pool
  box(exteriorShellG, [0.42, 1.45, 3.6], [poolCX - poolW * 0.5 - 0.35, RIGHT_ROOF_Y + 0.95, poolCZ], mats.blackGranite);
  box(exteriorShellG, [0.08, 1.10, 2.8], [poolCX - poolW * 0.5 - 0.11, RIGHT_ROOF_Y + 0.92, poolCZ], mats.poolGlow, { castShadow: false });

  const poolWaterMat = waterHub
    ? waterHub.createWaterMaterial('pond', { polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
    : new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.24,
      roughness: 0.05,
      metalness: 0.12,
      transparent: true,
      opacity: 0.85,
      clearcoat: 1.0,
      envMapIntensity: 1.85,
    });
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(poolW - 0.2, poolD - 0.2), poolWaterMat);
  poolWater.rotation.x = -Math.PI * 0.5;
  poolWater.position.set(poolCX, RIGHT_ROOF_Y + 0.50, poolCZ);
  root.add(poolWater);

  // Terrace-9 Teak Sun Loungers & BBQ Mocktail Pergola + Glass Gym Pavilion
  for (let i = 0; i < 3; i++) {
    const lx = 4.2 + i * 3.1;
    box(exteriorShellG, [0.82, 0.26, 1.85], [lx, RIGHT_ROOF_Y + 0.20, -2.5], mats.teakWood);
    box(exteriorShellG, [0.76, 0.09, 1.74], [lx, RIGHT_ROOF_Y + 0.37, -2.5], mats.linenWhite);
  }
  // Glass-walled Castle Fitness Center overlooking the Infinity Pool (lx ∈ [3.2, 12.2], lz ∈ [-6.9, -4.0])
  box(exteriorShellG, [8.8, 2.95, 2.8], [7.8, RIGHT_ROOF_Y + 1.48, -5.5], mats.taupe);
  box(exteriorShellG, [7.8, 2.35, 0.14], [7.8, RIGHT_ROOF_Y + 1.32, -4.05], greenCurtainMat);

  // Step-down stair from Right Roof (23.80m) to Left Wing Lower Terrace (20.80m)
  box(exteriorShellG, [leftW, 0.30, D], [leftCX, LEFT_ROOF_Y - 0.15, 0], mats.taupeTrim);
  for (let s = 0; s < 8; s++) {
    const t = (s + 0.5) / 8;
    box(exteriorShellG, [1.8, 0.18, 0.36], [-2.8, THREE.MathUtils.lerp(LEFT_ROOF_Y, RIGHT_ROOF_Y, t), THREE.MathUtils.lerp(-1.2, -4.2, t)], mats.taupeTrim);
  }

  // =========================================================================
  // 6. WALKABLE INTERIOR (LOBBY LOUNGE, MÖVENPICK, THE AVENUE, SUITES & LIFT)
  // =========================================================================
  box(interiorG, [W - 0.8, 0.20, D - 0.8], [0, 0.10, 0], mats.marble, { castShadow: false });
  box(interiorG, [W - 1.0, 0.14, D - 1.0], [0, 3.88, 0], mats.taupeTrim, { castShadow: false });
  for (const lz of [-4.2, 0.0, 4.2]) {
    box(interiorG, [18.0, 0.06, 0.22], [0, 3.80, lz], mats.warmGlow, { castShadow: false });
  }

  // Reception Desk, Lobby Lounge Sofas & Mövenpick Ice-Cream Counter
  box(interiorG, [4.6, 1.12, 1.05], [-5.2, 0.76, -1.8], mats.walnutPanel);
  box(interiorG, [4.75, 0.09, 1.18], [-5.2, 1.36, -1.8], mats.marble);
  box(interiorG, [4.8, 2.2, 0.18], [-5.2, 2.1, -2.65], mats.walnutPanel);
  // Mövenpick Lounge Counter & Seating on Right Atrium Ground Floor
  box(interiorG, [3.8, 1.05, 0.92], [6.5, 0.72, -3.5], mats.teakWood);
  box(interiorG, [3.9, 0.42, 0.85], [6.5, 1.45, -3.5], mats.clearGlass);
  for (const [tx, tz] of [[5.2, 1.5], [8.6, 1.5], [5.2, 4.2], [8.6, 4.2]]) {
    cylinder(interiorG, 0.56, 0.56, 0.06, [tx, 0.94, tz], mats.linenWhite, 12);
    cylinder(interiorG, 0.08, 0.24, 0.72, [tx, 0.56, tz], mats.brass, 8);
    for (const [cx, cz] of [[-0.66, 0], [0.66, 0], [0, -0.66], [0, 0.66]]) {
      box(interiorG, [0.42, 0.44, 0.42], [tx + cx, 0.42, tz + cz], mats.leatherCognac);
    }
  }

  // Interactive Elevator Doors & Moving Cabin at Center Core (LIFT_LX = 0.0, LIFT_LZ = -4.8)
  for (const stop of CASTLE_LIFT_STOPS) {
    const sy = stop.y;
    box(interiorG, [2.30, 2.68, 0.22], [LIFT_LX, sy + 1.34, LIFT_LZ + 1.05], mats.blackGranite);
    box(interiorG, [1.36, 2.22, 0.26], [LIFT_LX, sy + 1.11, LIFT_LZ + 1.06], mats.chrome);
  }
  const cabinG = new THREE.Group();
  cabinG.position.set(LIFT_LX, CASTLE_LIFT_STOPS[0].y, LIFT_LZ);
  box(cabinG, [2.05, 0.14, 1.85], [0, -0.07, 0], mats.marble);
  box(cabinG, [2.05, 2.50, 0.10], [0, 1.25, -0.90], mats.walnutPanel);
  box(cabinG, [0.10, 2.50, 1.85], [-0.98, 1.25, 0], mats.chrome);
  box(cabinG, [0.10, 2.50, 1.85], [0.98, 1.25, 0], mats.chrome);
  box(cabinG, [1.6, 0.05, 1.4], [0, 2.48, 0], mats.warmGlow, { castShadow: false });
  liftAnimG.add(cabinG);

  // Walkable Upper Guest Floors (3F = 9.10m & 5F = 16.30m) + Interior Stair Flights
  for (const fy of [9.10, 16.30]) {
    box(interiorG, [W - 0.8, 0.22, D - 0.8], [0, fy - 0.11, 0], mats.marble, { castShadow: false });
    box(interiorG, [W - 2.4, 0.03, 2.2], [0, fy + 0.02, -1.8], mats.corridorCarpet, { castShadow: false });
    for (const sx of [-7.5, 5.8]) {
      box(interiorG, [2.1, 0.50, 2.2], [sx, fy + 0.25, 2.6], mats.teakWood);
      box(interiorG, [1.95, 0.24, 2.0], [sx, fy + 0.60, 2.6], mats.linenWhite);
      box(interiorG, [2.2, 1.10, 0.14], [sx, fy + 0.80, 1.48], mats.leatherCognac);
    }
  }

  const stairFlights = [
    [0.20, 9.10],
    [9.10, 16.30],
    [16.30, RIGHT_ROOF_Y],
  ];
  for (const [y0, y1] of stairFlights) {
    const steps = 16;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      box(interiorG, [1.55, 0.16, 0.32], [2.65, THREE.MathUtils.lerp(y0, y1, t), THREE.MathUtils.lerp(-2.2, -6.4, t)], mats.marble, { castShadow: false });
    }
  }

  // =========================================================================
  // 7. STATIC GEOMETRY BATCHING & MATERIAL TAGGING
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
        mat.userData._origEnvInt = typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity : 0.80;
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

  const liftCabinWorld = castleSalamLocalToWorld(LIFT_LX, 0, LIFT_LZ);
  const liftExitWorld = castleSalamLocalToWorld(LIFT_LX, 0, LIFT_LZ + 1.65);

  const state = {
    qualityMode: 'high',
    softwareFast: false,
    intDistSq: 64 * 64,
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
    return footY < RIGHT_ROOF_Y - 0.5 && Math.abs(lx) <= W * 0.5 - 0.2 && Math.abs(lz) <= D * 0.5 - 0.1;
  }

  function isInsideLift(pos) {
    if (!pos) return false;
    const footY = pos.y - 1.68;
    if (Math.abs(footY - state.liftY) > 2.45) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx - LIFT_LX) <= 1.2 && Math.abs(lz - LIFT_LZ) <= 1.15;
  }

  function isNearLiftLobby(pos) {
    if (!pos) return false;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    return Math.abs(lx - LIFT_LX) <= 2.3 && lz >= LIFT_LZ - 1.2 && lz <= LIFT_LZ + 2.8;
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
      return `Press [E] · Hotel Castle Salam Lift (${cur.code} — Terrace-9 / Suites)`;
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
    if (Math.abs(lx) > W * 0.5 + 1.8 || lz < -D * 0.5 - 1.2 || lz > D * 0.5 + 3.4) return 0;

    const footY = pos.y - 1.68;
    if (Math.abs(lx - LIFT_LX) <= 1.15 && Math.abs(lz - LIFT_LZ) <= 1.05 && Math.abs(footY - state.liftY) <= 2.2) {
      return state.liftY;
    }

    // Interior stairs (lx ∈ [1.8, 3.5], lz ∈ [-6.5, -2.1])
    if (lx >= 1.8 && lx <= 3.5 && lz >= -6.5 && lz <= -2.1) {
      const t = THREE.MathUtils.clamp((-2.2 - lz) / 4.2, 0, 1);
      for (const [y0, y1] of stairFlights) {
        const rampY = THREE.MathUtils.lerp(y0, y1, t);
        if (footY >= rampY - 1.5 && footY <= rampY + 2.2) return rampY;
      }
    }

    // Rooftop Terrace-9 & Infinity Pool (y = 23.80m on Right Wing, y = 20.80m on Left Wing)
    if (Math.abs(lx) <= W * 0.5 + 0.3 && Math.abs(lz) <= D * 0.5 + 0.3 && footY >= 19.6) {
      if (lx >= -1.8) {
        if (Math.abs(lx - poolCX) <= poolW * 0.5 - 0.2 && Math.abs(lz - poolCZ) <= poolD * 0.5 - 0.2) {
          return RIGHT_ROOF_Y + 0.24;
        }
        if (Math.abs(lx - poolCX) <= poolW * 0.5 + 0.8 && Math.abs(lz - poolCZ) <= poolD * 0.5 + 0.8) {
          return RIGHT_ROOF_Y + 0.54;
        }
        return RIGHT_ROOF_Y;
      }
      return LEFT_ROOF_Y;
    }

    for (const fy of [16.30, 9.10]) {
      if (Math.abs(lx) <= W * 0.5 && Math.abs(lz) <= D * 0.5 + 0.8) {
        const snapUp = isGrounded ? 1.05 : (velY <= 0.1 ? 0.55 : 0.2);
        if (footY >= fy - snapUp && footY <= fy + 2.85) return fy;
      }
    }

    if (Math.abs(lx) <= W * 0.5 + 1.2 && lz >= -D * 0.5 - 0.4 && lz <= D * 0.5 + 3.0) {
      return 0.20;
    }
    return 0;
  }

  function getCeilingHeight(pos, groundY = 0) {
    if (!pos || isInsideLift(pos)) return null;
    const { lx, lz } = castleSalamWorldToLocalXZ(pos.x, pos.z);
    if (Math.abs(lx) > W * 0.5 || Math.abs(lz) > D * 0.5) return null;
    if (lx >= 1.7 && lx <= 3.6 && lz >= -6.6 && lz <= -2.0) return null;
    if (groundY >= 0.16 && groundY < 3.6) return 3.65;
    if (groundY >= 8.6 && groundY < 11.8) return 12.10;
    if (groundY >= 15.8 && groundY < 19.2) return 19.60;
    return null;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    const pt = castleSalamWorldToLocalXZ(pos.x, pos.z);
    if (Math.abs(pt.lx) > W * 0.5 + 3.5 || Math.abs(pt.lz) > D * 0.5 + 4.5) return;

    let hit = false;
    if (isVehicle) {
      hit = resolveCircleAABB(pt, radius, -W * 0.5, W * 0.5, -D * 0.5, D * 0.5 + 1.2) || hit;
    } else if (footY < 3.9) {
      // Perimeter walls leaving open hotel entrance at lx ∈ [-6.2, -3.6]
      hit = resolveCircleAABB(pt, radius, -W * 0.5, W * 0.5, -D * 0.5 - 0.2, -D * 0.5 + 0.36) || hit;
      hit = resolveCircleAABB(pt, radius, -W * 0.5 - 0.2, -W * 0.5 + 0.36, -D * 0.5, D * 0.5) || hit;
      hit = resolveCircleAABB(pt, radius, W * 0.5 - 0.36, W * 0.5 + 0.2, -D * 0.5, D * 0.5 + 1.0) || hit;
      hit = resolveCircleAABB(pt, radius, -W * 0.5, -6.25, D * 0.5 - 0.35, D * 0.5 + 0.1) || hit;
      hit = resolveCircleAABB(pt, radius, -3.55, W * 0.5, D * 0.5 - 0.35, D * 0.5 + 0.1) || hit;
      // Exterior granite monument sign wall
      hit = resolveCircleAABB(pt, radius, -2.55, 3.35, D * 0.5 + 0.65, D * 0.5 + 1.25) || hit;
    } else if (footY < 26.0) {
      hit = resolveCircleAABB(pt, radius, -W * 0.5 - 0.3, W * 0.5 + 0.3, -D * 0.5 - 0.3, -D * 0.5 + 0.25) || hit;
      hit = resolveCircleAABB(pt, radius, -W * 0.5 - 0.3, -W * 0.5 + 0.25, -D * 0.5, D * 0.5 + 1.0) || hit;
      hit = resolveCircleAABB(pt, radius, W * 0.5 - 0.25, W * 0.5 + 0.3, -D * 0.5, D * 0.5 + 1.0) || hit;
      hit = resolveCircleAABB(pt, radius, -W * 0.5, W * 0.5, D * 0.5 - 0.2, D * 0.5 + 0.2) || hit;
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
    state.intDistSq = isLow ? (38 * 38) : (isMed ? (54 * 54) : (isUltra ? (84 * 84) : (66 * 66)));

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
        mat.envMapIntensity = (mat.userData._origEnvInt ?? 0.80) * envMult;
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
