import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, dedupeStaticMaterials } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';
import { decorateCorridorPole, addBigNetaWallPoster } from './khulna-street-props.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { KHULNA_TREE_SPECIES, createKhulnaTreeQueue } from './khulna-tree-library.js';

/**
 * KHULNA KABORKHANA MORE · HAJI MOHSIN ROAD · SOUTH CENTRAL ROAD · ALTAPOLE LINK
 * (আলিয়া মাদ্রাসা খানজাহান আলী রোড ↔ কবরখানা মোড় ↔ হাজী মহসিন রোড ↔ সাউথ সেন্ট্রাল রোড ↔ আলতাপোল লেন)
 *
 * High-graphics, 60+ FPS open-world Khulna corridor featuring:
 *  1) Continuous Bangladeshi Pitch-Asphalt Roadway + Raised Walkable Red-Brick Footpaths (0.22m)
 *  2) Kaborkhana More (কবরখানা মোড়, x = -9.9, z = 111.2):
 *       - Roundabout Island, Directional Highway Gantry, Historic Kaborkhana Cemetery Wall & Arch Gate
 *       - Mosque #1: কবরখানা মোড় কেন্দ্রীয় জামে মসজিদ (Green Dome, Tall Minaret, Arched Windows)
 *       - Corner Commercial Plazas, Pharmacies, Bakeries & Tea Stalls
 *  3) Khan Jahan Ali Road (Kaborkhana More -> Khulna Alia Kamil Madrasah & Model Mosque):
 *       - Islamic Bookstores (ইসলামি কুতুবখানা), Hardware, Clinics, Restaurants & Model Mosque Approach
 *  4) Extended Haji Mohsin Road (South z = 42..111 & North z = -28..-337):
 *       - High-detail multi-story buildings & ground-floor shops on BOTH sides
 *       - Multiple realistic concrete side alleys (গলি) branching East & West with alley houses & wires
 *       - Mosque #2: বায়তুল আমান জামে মসজিদ (x = -15.5, z = -168) with Dome, Minaret & Marble Steps
 *  5) South Central Road (x = 0, z = -337 -> x = 157.4, z = -296.2) connecting straight into Altapole Lane:
 *       - T-Junction with directional gantry, lined with high-detail shops, coaching hubs, cafes & houses
 *
 * Performance: 3 spatial distance-culled slices + mergeStaticMeshes() + PBR derived maps (locked 60+ FPS).
 */

const FOOTPATH_H = 0.16;

function seeded(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ============================================================================
 * HIGH-RES PROCEDURAL PBR TEXTURES
 * ========================================================================== */

function makePitchRoadTexture({ seedVal = 401, centerStripe = null, edgeStripe = null } = {}) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  ctx.fillStyle = '#383a3d';
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(26,28,32,0.28)' : 'rgba(66,70,76,0.18)';
    ctx.fillRect(36 + rnd() * (S - 72), rnd() * S, 24 + rnd() * 64, 20 + rnd() * 52);
  }
  for (const lx of [S * 0.25, S * 0.39, S * 0.61, S * 0.75]) {
    const g = ctx.createLinearGradient(lx - 24, 0, lx + 24, 0);
    g.addColorStop(0, 'rgba(20,22,26,0)');
    g.addColorStop(0.5, 'rgba(18,20,24,0.22)');
    g.addColorStop(1, 'rgba(20,22,26,0)');
    ctx.fillStyle = g;
    ctx.fillRect(lx - 24, 0, 48, S);
  }
  for (let i = 0; i < 5500; i++) {
    const v = 42 + Math.floor(rnd() * 38);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},${0.18 + rnd() * 0.24})`;
    const sz = 1.2 + rnd() * 2.2;
    ctx.fillRect(rnd() * S, rnd() * S, sz, sz);
  }
  const leftG = ctx.createLinearGradient(0, 0, 26, 0);
  leftG.addColorStop(0, 'rgba(54,56,60,0.26)');
  leftG.addColorStop(1, 'rgba(54,56,60,0)');
  ctx.fillStyle = leftG;
  ctx.fillRect(0, 0, 26, S);
  const rightG = ctx.createLinearGradient(S, 0, S - 26, 0);
  rightG.addColorStop(0, 'rgba(54,56,60,0.26)');
  rightG.addColorStop(1, 'rgba(54,56,60,0)');
  ctx.fillStyle = rightG;
  ctx.fillRect(S - 26, 0, 26, S);

  if (edgeStripe) {
    ctx.fillStyle = edgeStripe;
    ctx.fillRect(22, 0, 7, S);
    ctx.fillRect(S - 29, 0, 7, S);
  }
  if (centerStripe) {
    ctx.fillStyle = centerStripe;
    ctx.fillRect(S * 0.5 - 6, 28, 12, 168);
    ctx.fillRect(S * 0.5 - 6, 284, 12, 168);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makePhotorealKhulnaFootpathTex(seedVal = 419) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  // Authentic weathered Khulna KCC concrete sidewalk slabs (warm dusty stone-grey — replaces loud pink/white zigzags!)
  ctx.fillStyle = '#8b877f';
  ctx.fillRect(0, 0, S, S);

  // Subtle weathered concrete tile grid (4x4 slabs with realistic mortar/drain grooves & per-slab tonal variation)
  const N = 4;
  const cell = S / N;
  for (let ry = 0; ry < N; ry++) {
    for (let rx = 0; rx < N; rx++) {
      const shade = 134 + Math.floor((rnd() - 0.5) * 20);
      const warm = Math.floor(rnd() * 8);
      ctx.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.5) - 2},${shade - 8})`;
      ctx.fillRect(rx * cell + 3, ry * cell + 3, cell - 6, cell - 6);
      // Subtle recessed inner bevel highlight + shadow on each precast KCC concrete slab
      ctx.strokeStyle = 'rgba(235,230,220,0.20)';
      ctx.lineWidth = 2;
      ctx.strokeRect(rx * cell + 5, ry * cell + 5, cell - 10, cell - 10);
      // Occasional subtle terracotta-muted KCC tactile border paver row along outer edge
      if (rx === 0) {
        ctx.fillStyle = 'rgba(138,82,66,0.22)';
        ctx.fillRect(rx * cell + 4, ry * cell + 4, cell * 0.42, cell - 8);
      }
    }
  }
  // Crisp recessed dark concrete slab expansion joints + subtle monsoon moss staining in joints
  ctx.strokeStyle = 'rgba(34,34,32,0.58)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= N; i++) {
    ctx.beginPath(); ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * cell); ctx.lineTo(S, i * cell); ctx.stroke();
  }
  for (let m = 0; m < 18; m++) {
    const mx = Math.floor(rnd() * N) * cell + (rnd() - 0.5) * 14;
    const my = rnd() * S;
    ctx.fillStyle = 'rgba(42,56,36,0.22)';
    ctx.fillRect(mx - 6, my, 12, 18 + rnd() * 28);
  }
  // Fine stone sand-blasted micro-aggregate & weathered roadside silt dust
  for (let i = 0; i < 14000; i++) {
    const v = rnd() > 0.5 ? (168 + Math.floor(rnd() * 42)) : (48 + Math.floor(rnd() * 46));
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},${0.08 + rnd() * 0.14})`;
    const sz = 1.0 + rnd() * 2.4;
    ctx.fillRect(rnd() * S, rnd() * S, sz, sz);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeSteelAlmirahTexture(baseHex = '#7c2d26') {
  const W = 256, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // Glossy painted steel enamel vertical gradient
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, baseHex);
  g.addColorStop(0.28, baseHex);
  g.addColorStop(0.5, baseHex);
  g.addColorStop(1, baseHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Subtle curved metallic sheen across double doors
  const sheen = ctx.createLinearGradient(0, 0, W, H * 0.4);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.02)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);
  // Outer recessed door frame, center double-door seam & lower kickplate plinth
  ctx.strokeStyle = 'rgba(12,16,22,0.68)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 14, W - 20, H - 54);
  ctx.fillStyle = 'rgba(10,14,18,0.75)';
  ctx.fillRect(W * 0.5 - 3, 14, 6, H - 54);
  ctx.fillStyle = 'rgba(15,18,22,0.55)';
  ctx.fillRect(0, H - 38, W, 38);
  // Decorative embossed door trim panels & brushed chrome lock handles
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 34, W * 0.5 - 36, H - 102);
  ctx.strokeRect(W * 0.5 + 12, 34, W * 0.5 - 36, H - 102);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(W * 0.5 - 24, H * 0.44, 12, 48);
  ctx.fillRect(W * 0.5 + 12, H * 0.44, 12, 48);
  ctx.fillStyle = '#334155';
  ctx.fillRect(W * 0.5 + 15, H * 0.46, 6, 12);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makePlasterTexture(baseHex, seedVal = 421, { brick = false, streak = 0.10 } = {}) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  // Soft organic lime-plaster trowel clouds (eliminates harsh pixelated 4K bump noise!)
  for (let i = 0; i < 36; i++) {
    const cx = rnd() * S;
    const cy = rnd() * S;
    const r = 36 + rnd() * 88;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, rnd() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(38,32,26,0.055)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine sand-plaster micro-grain
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.032)' : `rgba(28,24,18,${0.02 + rnd() * 0.035})`;
    const sz = 1.2 + rnd() * 2.2;
    ctx.fillRect(rnd() * S, rnd() * S, sz, sz);
  }
  // Realistic soft monsoon drip weathering beneath upper slab edges
  for (let i = 0; i < 34; i++) {
    const x = rnd() * S;
    const h = 42 + rnd() * 145;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(26,30,24,${streak})`);
    g.addColorStop(1, 'rgba(26,30,24,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 5 + rnd() * 10, h);
  }
  if (brick) {
    ctx.strokeStyle = 'rgba(24,16,12,0.24)';
    ctx.lineWidth = 2.0;
    for (let y = 0; y < S; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y);
      ctx.stroke();
      const off = ((y / 24) % 2) * 24;
      for (let x = off; x < S; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 24);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeCurbStripeTexture(c1 = '#c8962a', c2 = '#22262b') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  const rnd = seeded(c1 === '#c8962a' ? 4097 : 4099);
  for (let x = 0; x < 512; x += 128) {
    const isFirst = (x / 128) % 2 === 0;
    ctx.fillStyle = isFirst ? c1 : c2;
    ctx.fillRect(x, 0, 128, 128);
    // Subtle sun-bleached top bevel & gritty gutter dust along base
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,250,235,0.14)');
    g.addColorStop(0.28, 'rgba(0,0,0,0)');
    g.addColorStop(0.75, 'rgba(24,22,18,0.16)');
    g.addColorStop(1, 'rgba(14,14,14,0.42)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 128, 128);
    // Concrete block expansion seam
    ctx.fillStyle = 'rgba(18,18,16,0.52)';
    ctx.fillRect(x, 0, 3, 128);
    ctx.fillStyle = 'rgba(225,218,205,0.14)';
    ctx.fillRect(x + 3, 0, 2, 128);
  }
  // Weathered aggregate speckles, concrete chips & tire scuff streaks
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rnd() > 0.5 ? `rgba(218,210,194,${0.05 + rnd() * 0.12})` : `rgba(20,22,24,${0.06 + rnd() * 0.14})`;
    ctx.fillRect(rnd() * 512, rnd() * 128, 1.5 + rnd() * 3.2, 1.5 + rnd() * 3.0);
  }
  for (let s = 0; s < 14; s++) {
    ctx.fillStyle = `rgba(18,18,20,${0.10 + rnd() * 0.14})`;
    ctx.fillRect(rnd() * 480, 44 + rnd() * 72, 12 + rnd() * 28, 3 + rnd() * 7);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeShutterTexture(baseHex = '#566473') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(baseHex.charCodeAt(1) * 31 + baseHex.charCodeAt(3) * 17);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(0, y, 256, 2.5);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, y + 6.5, 256, 3.0);
  }
  // Realistic recessed roller-drum top overhang drop shadow + monsoon base splash grime & vertical guide-rail wear
  const topShad = ctx.createLinearGradient(0, 0, 0, 44);
  topShad.addColorStop(0, 'rgba(8,10,14,0.52)');
  topShad.addColorStop(1, 'rgba(8,10,14,0)');
  ctx.fillStyle = topShad;
  ctx.fillRect(0, 0, 256, 44);
  const bg = ctx.createLinearGradient(0, 175, 0, 256);
  bg.addColorStop(0, 'rgba(18,16,14,0)');
  bg.addColorStop(1, 'rgba(16,14,12,0.40)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 175, 256, 81);
  ctx.fillStyle = 'rgba(12,14,18,0.24)';
  ctx.fillRect(0, 0, 9, 256);
  ctx.fillRect(247, 0, 9, 256);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(15,15,18,0.08)';
    ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 4, 2 + rnd() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeSignTexture({
  title,
  subtitle = '',
  bg = '#0f3d2e',
  fg = '#ffffff',
  accent = '#fde047',
  border = '#ffffff',
  width = 640,
  height = 176,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(28,32,36,0.58)';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, width - 6, height - 6);
  ctx.fillStyle = accent;
  ctx.fillRect(10, 12, 6, height - 24);

  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText(title, 30, subtitle ? height * 0.39 : height * 0.5, width - 48);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '600 20px "Manrope", "Noto Sans Bengali", sans-serif';
    ctx.fillText(subtitle, 30, height * 0.72, width - 48);
  }
  // Authentic sun-faded Bangladeshi panaflex monsoon weathering & subtle edge rust patina
  const topDrip = ctx.createLinearGradient(0, 0, 0, height * 0.30);
  topDrip.addColorStop(0, 'rgba(22,20,16,0.28)');
  topDrip.addColorStop(1, 'rgba(22,20,16,0)');
  ctx.fillStyle = topDrip;
  ctx.fillRect(0, 0, width, height * 0.30);
  ctx.fillStyle = 'rgba(218,210,196,0.10)';
  ctx.fillRect(0, 0, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Custom multi-style Bangladeshi commercial & landmark signboard generator
 * (supports white/blue/red/yellow/green brand layouts, bilingual headers, stripes & badges).
 */
function makeCustomBannerTexture({
  title,
  subtitle = '',
  topTag = '',
  bg = '#ffffff',
  headerBg = null,
  fg = '#0f172a',
  subFg = '#b91c1c',
  stripeA = null,
  stripeB = null,
  border = '#1e3a8a',
  align = 'center',
  width = 768,
  height = 200,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (headerBg) {
    ctx.fillStyle = headerBg;
    ctx.fillRect(0, 0, width, height * (topTag ? 0.34 : 0.24));
  }
  if (stripeA) {
    ctx.fillStyle = stripeA;
    ctx.fillRect(0, height - 22, width, 11);
  }
  if (stripeB) {
    ctx.fillStyle = stripeB;
    ctx.fillRect(0, height - 11, width, 11);
  }

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(255,255,255,0.12)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.14)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (border) {
    ctx.strokeStyle = 'rgba(30,34,38,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, width - 6, height - 6);
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  const tx = align === 'center' ? width * 0.5 : 36;
  const maxW = width - 64;

  if (topTag) {
    ctx.fillStyle = headerBg ? '#fef08a' : subFg;
    ctx.font = '700 22px "Noto Sans Bengali", "Manrope", sans-serif';
    ctx.fillText(topTag, tx, height * 0.18, maxW);
  }

  ctx.fillStyle = fg;
  ctx.font = `800 ${topTag ? 42 : 46}px "Noto Sans Bengali", "Segoe UI", sans-serif`;
  const titleY = topTag ? height * 0.56 : (headerBg ? height * 0.50 : (subtitle ? height * 0.39 : height * 0.52));
  ctx.fillText(title, tx, titleY, maxW);

  if (subtitle) {
    ctx.fillStyle = subFg;
    ctx.font = '700 22px "Noto Sans Bengali", "Manrope", sans-serif';
    ctx.fillText(subtitle, tx, topTag ? height * 0.82 : height * 0.76, maxW);
  }

  // Realistic sun-baked Khulna panaflex signboard weathering: soft top dust grime + metal frame bolts
  const topGrime = ctx.createLinearGradient(0, 0, 0, height * 0.22);
  topGrime.addColorStop(0, 'rgba(20,18,16,0.20)');
  topGrime.addColorStop(1, 'rgba(20,18,16,0)');
  ctx.fillStyle = topGrime;
  ctx.fillRect(0, 0, width, height * 0.22);
  const botGrime = ctx.createLinearGradient(0, height * 0.82, 0, height);
  botGrime.addColorStop(0, 'rgba(20,18,16,0)');
  botGrime.addColorStop(1, 'rgba(20,18,16,0.16)');
  ctx.fillStyle = botGrime;
  ctx.fillRect(0, height * 0.82, width, height * 0.18);
  ctx.fillStyle = 'rgba(180,190,202,0.58)';
  for (const [rx, ry] of [[16, 16], [width - 16, 16], [16, height - 16], [width - 16, height - 16]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeCorrugatedTinTexture(baseHex = '#9aa6b2', seedVal = 701) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 12) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 4, S);
    ctx.fillStyle = 'rgba(20,26,32,0.28)';
    ctx.fillRect(x + 6, 0, 5, S);
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rnd() > 0.65 ? 'rgba(138,76,42,0.16)' : 'rgba(35,38,42,0.10)';
    ctx.fillRect(rnd() * S, rnd() * S, 3 + rnd() * 6, 3 + rnd() * 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makePhotorealKhulnaAsphaltTex(seedVal = 447) {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  // Authentic sun-baked weathered Khulna N7 slate-grey aggregate asphalt (matches Street View — never plastic pitch-black!)
  ctx.fillStyle = '#4e535b';
  ctx.fillRect(0, 0, S, S);

  // Soft organic rolled-bitumen tonal variation & subtle warm mineral dust patches
  for (let i = 0; i < 56; i++) {
    const cx = rnd() * S;
    const cy = rnd() * S;
    const r = 55 + rnd() * 150;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    const tone = rnd();
    if (tone > 0.62) {
      g.addColorStop(0, 'rgba(108,110,112,0.16)');
    } else if (tone > 0.28) {
      g.addColorStop(0, 'rgba(42,46,52,0.19)');
    } else {
      g.addColorStop(0, 'rgba(116,108,96,0.11)');
    }
    g.addColorStop(1, 'rgba(78,83,91,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense multi-scale crushed granite, basalt & quartz stone aggregate (coarse clumps survive mipmapping at 15-45m!)
  for (let i = 0; i < 6500; i++) {
    const v = rnd() > 0.55 ? (102 + Math.floor(rnd() * 44)) : (36 + Math.floor(rnd() * 34));
    ctx.fillStyle = `rgba(${v + 3},${v + 2},${v},${0.16 + rnd() * 0.22})`;
    const sz = 2.8 + rnd() * 3.8;
    ctx.fillRect(rnd() * S, rnd() * S, sz, sz);
  }
  for (let i = 0; i < 34000; i++) {
    const pick = rnd();
    const v = pick > 0.72 ? (106 + Math.floor(rnd() * 52)) : (38 + Math.floor(rnd() * 50));
    const warm = pick > 0.86 ? 8 : 0;
    ctx.fillStyle = `rgba(${v + warm},${v + Math.floor(warm * 0.7)},${v + 2},${0.20 + rnd() * 0.30})`;
    const sz = 1.0 + rnd() * 2.4;
    ctx.fillRect(rnd() * S, rnd() * S, sz, sz);
  }

  // Subtle realistic hairline tar-sealed seams & surface wear streaks
  ctx.strokeStyle = 'rgba(30,33,38,0.22)';
  ctx.lineWidth = 1.3;
  for (let k = 0; k < 10; k++) {
    let x = rnd() * S;
    let y = rnd() * S;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 16; s++) {
      x += (rnd() - 0.5) * 34;
      y += (rnd() - 0.5) * 34;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

/**
 * Photorealistic Depth-Shaded Bangladeshi Shopfront Interior Showcase Texture
 * (types: 'general' | 'pharmacy' | 'paint' | 'atm') — natural muted tones, realistic shelves & glass depth!
 */
function makeShopInteriorTexture(kind = 'general', seedVal = 771) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  // Realistic recessed shop interior depth gradient (naturally shaded in daylight, never cartoonish candy boxes!)
  const bg = ctx.createLinearGradient(0, 0, 0, S);
  if (kind === 'atm') {
    bg.addColorStop(0, '#c7e6dc');
    bg.addColorStop(0.24, '#114232');
    bg.addColorStop(1, '#072219');
  } else if (kind === 'pharmacy') {
    bg.addColorStop(0, '#e5f2ee');
    bg.addColorStop(0.20, '#324858');
    bg.addColorStop(0.68, '#1b2c3b');
    bg.addColorStop(1, '#101d28');
  } else if (kind === 'paint') {
    bg.addColorStop(0, '#d8dee4');
    bg.addColorStop(0.22, '#2d3744');
    bg.addColorStop(0.70, '#18202b');
    bg.addColorStop(1, '#0e131b');
  } else {
    bg.addColorStop(0, '#e5decb');
    bg.addColorStop(0.22, '#3a424d');
    bg.addColorStop(0.72, '#1c222b');
    bg.addColorStop(1, '#10151c');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Perspective side wall shadows for genuine interior room depth
  const sideL = ctx.createLinearGradient(0, 0, 96, 0);
  sideL.addColorStop(0, 'rgba(6,10,16,0.68)');
  sideL.addColorStop(1, 'rgba(6,10,16,0)');
  ctx.fillStyle = sideL;
  ctx.fillRect(0, 0, 96, S);
  const sideR = ctx.createLinearGradient(S, 0, S - 96, 0);
  sideR.addColorStop(0, 'rgba(6,10,16,0.68)');
  sideR.addColorStop(1, 'rgba(6,10,16,0)');
  ctx.fillStyle = sideR;
  ctx.fillRect(S - 96, 0, 96, S);

  // Recessed fluorescent ceiling tube light casting soft realistic downward illumination
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(58, 22, S - 116, 12);
  const glow = ctx.createLinearGradient(0, 22, 0, 140);
  glow.addColorStop(0, 'rgba(255,252,240,0.48)');
  glow.addColorStop(1, 'rgba(255,252,240,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(24, 22, S - 48, 118);

  if (kind === 'atm') {
    // Realistic Islami Bank 24/7 glass vestibule with brushed-steel NCR ATM kiosk & recessed screen
    ctx.fillStyle = '#0b5a42';
    ctx.fillRect(62, 58, 388, 42);
    ctx.fillStyle = '#e2f5ee';
    ctx.font = 'bold 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ISLAMI BANK 24/7 ATM', 256, 86);
    // Stainless steel kiosk housing with metallic side bevel
    const kGrad = ctx.createLinearGradient(148, 0, 364, 0);
    kGrad.addColorStop(0, '#475569');
    kGrad.addColorStop(0.45, '#94a3b8');
    kGrad.addColorStop(1, '#334155');
    ctx.fillStyle = kGrad;
    ctx.fillRect(156, 116, 200, 354);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(174, 146, 164, 122);
    ctx.fillStyle = '#1e6fa8';
    ctx.fillRect(182, 154, 148, 106);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(192, 166, 128, 18);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(184, 294, 102, 48);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(298, 294, 32, 14);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(298, 318, 32, 6);
  } else if (kind === 'paint') {
    // 1:1 Authentic Street-View BERGER Hardware & Paint Store (`seg_00_09`):
    // Deep shaded shop packed with white/muted Berger paint tins, hanging brushes/rollers & royal-blue metal shelf frame!
    const tinCols = ['#e6e9ee', '#d4dce6', '#c9d4e0', '#b83c36', '#25528c', '#c89b38', '#2a6b4e', '#dfe4ea'];
    for (let row = 0; row < 4; row++) {
      const sy = 96 + row * 94;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(18, sy + 64, S - 36, 11);
      for (let x = 28; x < S - 54; x += 48) {
        const col = tinCols[Math.floor(rnd() * tinCols.length)];
        const th = 42 + Math.floor(rnd() * 18);
        const tw = 34 + Math.floor(rnd() * 8);
        // Cylindrical shaded paint bucket (left highlight, right core shadow)
        ctx.fillStyle = col;
        ctx.fillRect(x, sy + 64 - th, tw, th);
        const cg = ctx.createLinearGradient(x, 0, x + tw, 0);
        cg.addColorStop(0, 'rgba(255,255,255,0.28)');
        cg.addColorStop(0.38, 'rgba(255,255,255,0)');
        cg.addColorStop(1, 'rgba(8,12,18,0.44)');
        ctx.fillStyle = cg;
        ctx.fillRect(x, sy + 64 - th, tw, th);
        // Rim lid & subtle brand stripe
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(x - 2, sy + 60 - th, tw + 4, 6);
        ctx.fillStyle = row % 2 === 0 ? 'rgba(29,78,216,0.65)' : 'rgba(185,28,28,0.58)';
        ctx.fillRect(x + 3, sy + 64 - th * 0.56, tw - 6, 9);
      }
    }
    // Royal-blue welded metal shopfront cage/display rack exactly like `seg_00_09`!
    ctx.fillStyle = '#1d4ed8';
    for (const px of [12, 134, 252, 372, 490]) ctx.fillRect(px, 24, 10, S - 24);
    for (const py of [24, 276, 396, 488]) ctx.fillRect(12, py, S - 24, 10);
    // Hanging paint rollers, brushes & hemp ropes along top bar
    for (let hx = 46; hx < S - 46; hx += 44) {
      ctx.fillStyle = '#a89272';
      ctx.fillRect(hx, 34, 6, 54 + (hx % 28));
    }
  } else if (kind === 'pharmacy') {
    // 1:1 Authentic Street-View `নিউ হক ফার্মেসী` (`seg_00_08`):
    // Crisp stocked backlit pharmacy cabinets with hundreds of realistic small medicine cartons + glass sales counter!
    const medCols = ['#eef2f6', '#dbe6f0', '#c7e2d6', '#d8cfbe', '#c9d7e8', '#e2c8c4', '#cedee8', '#f1ebd8'];
    const bandCols = ['#1e4d82', '#176b4c', '#9e2f2f', '#365674', '#b47a26'];
    for (let row = 0; row < 5; row++) {
      const sy = 62 + row * 58;
      // Shelf cast shadow + aluminum shelf lip
      ctx.fillStyle = 'rgba(8,14,22,0.52)';
      ctx.fillRect(20, sy, S - 40, 12);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(18, sy + 48, S - 36, 6);
      for (let x = 24; x < S - 28; ) {
        const bw = 11 + Math.floor(rnd() * 14);
        const bh = 22 + Math.floor(rnd() * 22);
        ctx.fillStyle = medCols[Math.floor(rnd() * medCols.length)];
        ctx.fillRect(x, sy + 48 - bh, bw, bh);
        ctx.fillStyle = bandCols[Math.floor(rnd() * bandCols.length)];
        ctx.fillRect(x + 1, sy + 48 - bh + 4, bw - 2, 5);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x + bw - 2, sy + 48 - bh, 2, bh);
        x += bw + 3;
      }
    }
    // Lower foreground glass medicine showcase counter + deep blue wood base (exact match to `seg_00_08`!)
    ctx.fillStyle = '#1b3d6e';
    ctx.fillRect(0, 366, S, 146);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(16, 372, S - 32, 64);
    for (let mx = 26; mx < S - 42; mx += 26) {
      ctx.fillStyle = medCols[Math.floor(rnd() * medCols.length)];
      ctx.fillRect(mx, 384 + (mx % 8), 20, 40);
      ctx.fillStyle = bandCols[Math.floor(rnd() * bandCols.length)];
      ctx.fillRect(mx + 2, 392, 16, 6);
    }
    ctx.fillStyle = 'rgba(210,235,252,0.34)';
    ctx.fillRect(16, 372, S - 32, 64);
  } else {
    // Realistic shaded Bangladeshi bookstore / stationery / telecom shop interior (muted books & boxed stock!)
    const stockCols = ['#c8beb0', '#96a8b8', '#b89476', '#7b9484', '#a87d76', '#d4ccb8', '#687b92', '#8c7e6c'];
    for (let row = 0; row < 4; row++) {
      const sy = 80 + row * 72;
      ctx.fillStyle = 'rgba(8,10,14,0.48)';
      ctx.fillRect(18, sy, S - 36, 16);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(18, sy + 54, S - 36, 7);
      for (let x = 24; x < S - 28; ) {
        const bw = 12 + Math.floor(rnd() * 14);
        const bh = 26 + Math.floor(rnd() * 24);
        ctx.fillStyle = stockCols[Math.floor(rnd() * stockCols.length)];
        ctx.fillRect(x, sy + 54 - bh, bw, bh);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x + 2, sy + 54 - bh + 5, bw - 5, 4);
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.fillRect(x + bw - 3, sy + 54 - bh, 3, bh);
        x += bw + 3;
      }
    }
    // Warm timber & glass front sales counter
    ctx.fillStyle = '#4a3a2d';
    ctx.fillRect(0, 382, S, 130);
    ctx.fillStyle = 'rgba(215,232,246,0.26)';
    ctx.fillRect(18, 390, S - 36, 48);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(16, 386, S - 32, 5);
  }

  // Subtle realistic exterior sky reflection across glass (soft, never chalky!)
  ctx.fillStyle = 'rgba(214,234,250,0.14)';
  ctx.beginPath();
  ctx.moveTo(-40, 195); ctx.lineTo(S + 40, 48); ctx.lineTo(S + 40, 118); ctx.lineTo(-40, 265);
  ctx.closePath();
  ctx.fill();

  // Brushed aluminum storefront frame mullion borders
  ctx.strokeStyle = kind === 'paint' ? '#1e40af' : '#9aa6b4';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, S - 14, S - 14);
  if (kind !== 'paint') {
    ctx.fillStyle = '#9aa6b4';
    ctx.fillRect(S * 0.5 - 4, 0, 8, S);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 Authentic Street-View Ochre-Yellow Ornamental Balcony Jali / Security Grille Screen Texture
 * (matches the iconic 3-storey terracotta-rose `নিউ হক ফার্মেসী` building in `seg_03_03`!)
 */
function makeOchreJaliGrilleTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = 256;
  const ctx = c.getContext('2d');
  // Deep shaded open veranda cavity behind the ornate iron/concrete grille
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#181412');
  bg.addColorStop(0.55, '#2b241f');
  bg.addColorStop(1, '#3b3028');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, 256);
  // Warm ochre-mustard ornamental diamond & scroll security lattice
  ctx.strokeStyle = '#c8a65a';
  ctx.lineWidth = 6;
  for (let x = 0; x <= S; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
  }
  ctx.strokeStyle = '#d8b96e';
  ctx.lineWidth = 4.5;
  for (let x = 0; x < S; x += 64) {
    for (let y = 0; y < 256; y += 64) {
      ctx.beginPath();
      ctx.moveTo(x + 32, y + 6);
      ctx.lineTo(x + 58, y + 32);
      ctx.lineTo(x + 32, y + 58);
      ctx.lineTo(x + 6, y + 32);
      ctx.closePath();
      ctx.stroke();
    }
  }
  // Upper & lower concrete ochre trim bands
  ctx.fillStyle = '#c4a254';
  ctx.fillRect(0, 0, S, 16);
  ctx.fillRect(0, 240, S, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 Authentic Street-View `BERGER` Rainbow Paint-Splash Dealer Signboard (`seg_00_09`)!
 */
function makeBergerRainbowBannerTexture() {
  const W = 820, H = 220;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // Vibrant painterly Berger color-splash top half (red -> amber -> green -> deep blue)
  const splash = ctx.createLinearGradient(0, 0, W, 0);
  splash.addColorStop(0.00, '#c81e1e');
  splash.addColorStop(0.18, '#ea580c');
  splash.addColorStop(0.36, '#15803d');
  splash.addColorStop(0.62, '#1d4ed8');
  splash.addColorStop(1.00, '#312e81');
  ctx.fillStyle = splash;
  ctx.fillRect(0, 0, W, H);
  // Crisp angled white mountain-wave lower band (exact Berger Bangladesh dealer branding!)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.68);
  ctx.lineTo(W * 0.68, H * 0.48);
  ctx.lineTo(W, H * 0.64);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#1d4ed8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.68); ctx.lineTo(W * 0.68, H * 0.48); ctx.lineTo(W, H * 0.64);
  ctx.stroke();
  // Bold BERGER wordmark + Bengali subtitle
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.fillText('BERGER', W * 0.46, 58);
  ctx.font = '700 24px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText('বার্জার পেইন্টস বাংলাদেশ লিমিটেড', W * 0.46, 104);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 24px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText('মেসার্স খুলনা পেইন্টস এন্ড হার্ডওয়্যার · ৩৩ হাজী মহসিন রোড', W * 0.44, 174);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 24px "Segoe UI", sans-serif';
  ctx.fillText('BERGER', W * 0.88, 168);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 Authentic Street-View Khulna HSC/ICT Coaching Banners Strip along 85 KJA Compound Wall (`seg_02_06`)!
 */
function makeKjaCoachingWallStripTexture() {
  const W = 1024, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbd0d4';
  ctx.fillRect(0, 0, W, H);
  const panels = [
    { x: 12,  w: 320, bg: '#1e293b', head: '#2563eb', title: 'সবুজ স্যারের ICT', sub: 'HSC স্পেশাল ব্যাচ · খুলনা', fg: '#fde047' },
    { x: 352, w: 320, bg: '#facc15', head: '#1e3a8a', title: "NAZMUL'S BATCH", sub: 'ADMISSION · BBA · GST', fg: '#1e3a8a' },
    { x: 692, w: 320, bg: '#fef08a', head: '#b91c1c', title: 'শুভ স্যারের ICT ল্যাব', sub: 'HSC ফাইনাল · স্পেশাল কোর্স', fg: '#b91c1c' },
  ];
  for (const p of panels) {
    ctx.fillStyle = p.bg;
    ctx.fillRect(p.x, 12, p.w, H - 24);
    ctx.fillStyle = p.head;
    ctx.fillRect(p.x, 12, p.w, 48);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(p.x, 12, p.w, H - 24);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 20px "Noto Sans Bengali", "Segoe UI", sans-serif';
    ctx.fillText('ভর্তি চলছে · ৮৫ খানজাহান আলী রোড', p.x + p.w * 0.5, 36, p.w - 16);
    ctx.fillStyle = p.fg;
    ctx.font = '900 34px "Noto Sans Bengali", "Segoe UI", sans-serif';
    ctx.fillText(p.title, p.x + p.w * 0.5, 118, p.w - 20);
    ctx.fillStyle = p.bg === '#1e293b' ? '#e2e8f0' : '#0f172a';
    ctx.font = '700 22px "Noto Sans Bengali", "Segoe UI", sans-serif';
    ctx.fillText(p.sub, p.x + p.w * 0.5, 186, p.w - 20);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeAcCondenserTexture() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dde2e7';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, S - 8, S - 8);
  // Circular dark condenser fan grille on left + louvre vents on right
  ctx.fillStyle = '#1e252c';
  ctx.beginPath();
  ctx.arc(44, 64, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (const r of [12, 22, 31]) {
    ctx.beginPath();
    ctx.arc(44, 64, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let y = 26; y <= 102; y += 8) {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(88, y, 28, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTropicalLeafClusterTexture(seedVal = 811) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.clearRect(0, 0, S, S);

  // Subtle dark botanical twigs radiating from center of foliage spray
  ctx.strokeStyle = 'rgba(62,44,28,0.68)';
  ctx.lineWidth = 4;
  for (let t = 0; t < 7; t++) {
    const a = (t / 7) * Math.PI * 2 + (rnd() - 0.5) * 0.4;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.lineTo(256 + Math.cos(a) * 145, 256 + Math.sin(a) * 145);
    ctx.stroke();
  }

  // Authentic humid-Bengal Khulna rain-tree / neem / mahogany compound leaflet palette (rich natural olive-emerald — never neon CG green!)
  const deepGreens = ['#112e16', '#163a1c', '#1b4421'];
  const midGreens = ['#204f24', '#275c2b', '#2f682f', '#1d4923'];
  const sunlitGreens = ['#427630', '#518636', '#61923f'];

  for (let pass = 0; pass < 3; pass++) {
    const palette = pass === 0 ? deepGreens : (pass === 1 ? midGreens : sunlitGreens);
    const count = pass === 0 ? 115 : (pass === 1 ? 140 : 65);
    const maxR = pass === 0 ? 182 : (pass === 1 ? 210 : 195);
    for (let i = 0; i < count; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = Math.pow(rnd(), pass === 2 ? 0.55 : 0.72) * maxR;
      const cx = 256 + Math.cos(ang) * rad;
      const cy = 256 + Math.sin(ang) * rad - (pass === 2 ? 22 : 0);
      const lw = (16 + rnd() * 24) * (pass === 2 ? 0.85 : 1.0);
      const lh = 6 + rnd() * 11;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang + (rnd() - 0.5) * 1.4);
      ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
      ctx.beginPath();
      // Pointed botanical leaf blade (bezier curve, not oval blob!)
      ctx.moveTo(-lw, 0);
      ctx.quadraticCurveTo(0, -lh * 1.45, lw, 0);
      ctx.quadraticCurveTo(0, lh * 1.45, -lw, 0);
      ctx.fill();
      if (pass >= 1) {
        ctx.strokeStyle = pass === 2 ? 'rgba(220,248,165,0.34)' : 'rgba(180,225,130,0.20)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-lw * 0.72, 0);
        ctx.lineTo(lw * 0.72, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeTreeBarkTexture(seedVal = 817) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#4f3a2a';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(28,18,12,0.34)' : 'rgba(116,96,76,0.22)';
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3, 12 + rnd() * 28);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function applyCorridorWallWeathering(material) {
  if (!material || material.userData?._corridorWeatherPatched) return material;
  material.userData._corridorWeatherPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}khulna-corridor-weather-v3`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCorrWPos;\nvarying vec3 vCorrWNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vCorrWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vCorrWNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCorrWPos;\nvarying vec3 vCorrWNorm;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _cVert = 1.0 - abs(vCorrWNorm.y);
        float _cMac = sin(vCorrWPos.x * 0.17 + vCorrWPos.z * 0.15) * cos(vCorrWPos.y * 0.22 - vCorrWPos.z * 0.08);
        float _cStr = sin(vCorrWPos.x * 2.2 + vCorrWPos.z * 1.9) * 0.5 + 0.5;
        float _cStreakFine = sin(vCorrWPos.x * 5.8 - vCorrWPos.z * 5.1) * 0.5 + 0.5;
        // Tight sidewalk-contact plinth ambient occlusion (y = 0.16..0.58m) + rising dampness splash zone (y = 0..1.35m)
        float _cContactAO = (1.0 - smoothstep(0.14, 0.58, vCorrWPos.y)) * _cVert;
        float _cDamp = (1.0 - smoothstep(0.16, 1.32 + 0.26 * _cStr, vCorrWPos.y)) * _cVert;
        // Authentic per-storey tropical Khulna rainwater drip staining beneath every slab/cornice (~3.05m pitch!)
        float _cFloorFrac = fract(max(0.0, vCorrWPos.y - 0.80) / 3.05);
        float _cDrip = smoothstep(0.75, 1.0, _cFloorFrac) * (0.45 + 0.55 * _cStreakFine) * _cVert * step(2.6, vCorrWPos.y);
        diffuseColor.rgb *= clamp(1.0 + _cMac * 0.055 - _cContactAO * 0.18 - _cDamp * 0.16 - _cDrip * 0.16, 0.62, 1.06);`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * World-space photoreal Khulna bitumen asphalt shader (v7): eliminates repeating tile seams across 300m,
 * adds organic sun-baked resurfacing patches, subtle dark sealed-tar veins & warm alluvial roadside dust
 * while staying strictly dry matte crushed-granite (`roughness 0.82..0.96`, ZERO wet-plastic glare stripes!).
 */
function applyCorridorAsphaltShader(material, detailUniform, { dustyLift = 0.056, baseGain = 1.68 } = {}) {
  if (!material || material.userData?._corridorAsphaltPatched) return material;
  material.userData._corridorAsphaltPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}khulna-corridor-asphalt-v9-${Math.round(dustyLift * 1000)}`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uCorrDetail = detailUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAsphWPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vAsphWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCorrDetail;\nvarying vec3 vAsphWPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Authentic sun-bleached warm dusty Khulna bitumen-grey tone (matches Street View seg_01_05..seg_03_03 — NEVER jet-black runway!)
        diffuseColor.rgb = diffuseColor.rgb * ${baseGain.toFixed(2)} + vec3(${(dustyLift * 1.06).toFixed(4)}, ${(dustyLift * 0.99).toFixed(4)}, ${(dustyLift * 0.89).toFixed(4)});
        if (uCorrDetail > 0.5) {
          float _aMac1 = sin(vAsphWPos.x * 0.055 + vAsphWPos.z * 0.048) * cos(vAsphWPos.x * 0.036 - vAsphWPos.z * 0.078);
          float _aMac2 = sin(vAsphWPos.x * 0.21 - vAsphWPos.z * 0.25) * 0.5 + 0.5;
          float _aPatch = smoothstep(0.35, 0.72, sin(vAsphWPos.x * 0.11 - vAsphWPos.z * 0.09) * cos(vAsphWPos.x * 0.07 + vAsphWPos.z * 0.13) * 0.5 + 0.5);
          float _aDustDrift = smoothstep(0.25, 0.82, sin(vAsphWPos.x * 0.085 - vAsphWPos.z * 0.062) * 0.5 + 0.5);
          float _aCoarse = fract(sin(dot(floor(vAsphWPos.xz * 7.5), vec2(12.9898, 78.233))) * 43758.5453);
          float _aGrit = fract(sin(dot(floor(vAsphWPos.xz * 26.0), vec2(39.346, 11.135))) * 43758.5453);
          float _tarVein = smoothstep(0.978, 0.996, abs(sin(vAsphWPos.x * 0.38 + vAsphWPos.z * 0.31 + sin(vAsphWPos.z * 0.16) * 2.2)));
          float _aShade = 1.0 + _aMac1 * 0.095 + (_aMac2 - 0.5) * 0.055 - _aPatch * 0.085 + (_aCoarse - 0.5) * 0.055 + (_aGrit - 0.5) * 0.042 - _tarVein * 0.12;
          diffuseColor.rgb *= clamp(_aShade, 0.78, 1.14);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.245, 0.228, 0.200), _aDustDrift * 0.16);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uCorrDetail > 0.5) {
          float _rMac = sin(vAsphWPos.x * 0.13 + vAsphWPos.z * 0.11) * 0.045;
          float _rPatch = cos(vAsphWPos.x * 0.06 - vAsphWPos.z * 0.08) * 0.035;
          roughnessFactor = clamp(roughnessFactor + _rMac + _rPatch, 0.84, 0.97);
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * World-space concrete footpath & hazard-curb grounding shader: adds 1.5m concrete slab expansion-joint creases,
 * authentic monsoon grime where the curb meets the pitch road (y < 0.075m) & organic tonal variation across 300m!
 */
function applyCorridorGroundWeathering(material, detailUniform, { jointPitch = 1.5, isCurb = false } = {}) {
  if (!material || material.userData?._corridorGroundPatched) return material;
  material.userData._corridorGroundPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}khulna-ground-${isCurb ? 'curb' : 'walk'}-v1`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uCorrDetail = detailUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrdWPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGrdWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCorrDetail;\nvarying vec3 vGrdWPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uCorrDetail > 0.5) {
          float _gMac = sin(vGrdWPos.x * 0.21 + vGrdWPos.z * 0.19) * cos(vGrdWPos.x * 0.11 - vGrdWPos.z * 0.17);
          float _gBaseGrime = (1.0 - smoothstep(0.012, ${isCurb ? '0.095' : '0.06'}, vGrdWPos.y)) * ${isCurb ? '0.24' : '0.10'};
          float _gSlabU = abs(fract((vGrdWPos.x * 0.86 + vGrdWPos.z * 0.50) / ${jointPitch.toFixed(2)}) - 0.5);
          float _gJoint = (1.0 - smoothstep(0.46, 0.50, _gSlabU)) * ${isCurb ? '0.0' : '0.09'};
          diffuseColor.rgb *= clamp(1.0 + _gMac * 0.065 - _gBaseGrime - _gJoint, 0.72, 1.07);
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * World-space weathered paint scuff shader for white zebra crosswalks & dashed lane markings:
 * breaks sterile solid-white CG paint with subtle tire-track abrasion & bitumen show-through!
 */
function applyRoadLineWearShader(material, detailUniform) {
  if (!material || material.userData?._roadLineWearPatched) return material;
  material.userData._roadLineWearPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}khulna-roadline-wear-v1`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uCorrDetail = detailUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLineWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLineWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCorrDetail;\nvarying vec3 vLineWPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uCorrDetail > 0.5) {
          float _lScuff = sin(vLineWPos.x * 1.35 + vLineWPos.z * 0.92) * cos(vLineWPos.x * 0.72 - vLineWPos.z * 1.48);
          float _lGrit = fract(sin(dot(floor(vLineWPos.xz * 18.0), vec2(12.9898, 78.233))) * 43758.5453);
          float _lFade = clamp(0.92 + _lScuff * 0.14 - _lGrit * 0.14, 0.70, 1.02);
          diffuseColor.rgb *= _lFade;
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Sunlit Tropical Bengal Foliage Subsurface Scattering (SSS) Shader:
 * Infuses backlit solar transmission & warm sky-wrap translucency through fiery Krishnachura blossoms
 * and emerald Raintree/Bakul leaves during Day & Sunset (automatically 0.0 at Night via uDayVis)!
 */
function applyTropicalFoliageSSS(material, isKrishnachura, detailUniform, dayVisUniform) {
  if (!material || material.userData?._foliageSssPatched) return material;
  material.userData._foliageSssPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}khulna-foliage-sss-${isKrishnachura ? 'krishna' : 'leaf'}-v2`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uCorrDetail = detailUniform;
    shader.uniforms.uDayVis = dayVisUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFolWPos;\nvarying vec3 vFolWNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 _fLP = vec4( transformed, 1.0 );
        vec3 _fLN = objectNormal;
        #ifdef USE_INSTANCING
          _fLP = instanceMatrix * _fLP;
          _fLN = mat3( instanceMatrix ) * _fLN;
        #endif
        vFolWPos = ( modelMatrix * _fLP ).xyz;
        vFolWNorm = normalize( mat3( modelMatrix ) * _fLN );`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCorrDetail;\nuniform float uDayVis;\nvarying vec3 vFolWPos;\nvarying vec3 vFolWNorm;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (uCorrDetail > 0.5 && uDayVis > 0.01) {
          vec3 _vDir = normalize(cameraPosition - vFolWPos);
          vec3 _sDir = normalize(vec3(-0.78, 0.42, 0.47));
          float _backlit = pow(clamp(dot(-_vDir, _sDir), 0.0, 1.0), 2.4);
          float _sunWrap = smoothstep(-0.22, 0.85, dot(vFolWNorm, _sDir));
          float _skyLift = smoothstep(0.05, 0.90, vFolWNorm.y);
          // Per-pixel discrimination: fiery crimson petals get scarlet SSS, green leaves get warm olive-gold chlorophyll transmission (ZERO neon green!)
          float _isBlossom = ${isKrishnachura ? 'smoothstep(0.06, 0.22, diffuseColor.r - diffuseColor.g)' : '0.0'};
          vec3 _leafSss = vec3(0.78, 0.84, 0.34) * (0.05 + 0.16 * _sunWrap + 0.10 * _skyLift + 0.38 * _backlit);
          vec3 _petalSss = vec3(1.00, 0.36, 0.08) * (0.18 + 0.22 * _skyLift + 0.46 * _backlit);
          totalEmissiveRadiance += diffuseColor.rgb * mix(_leafSss, _petalSss, _isBlossom) * uDayVis;
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Iconic Khulna fallen crimson-orange Krishnachura petal scatter decal texture (1 shared alpha texture -> 1 merged draw call!).
 */
function makeFallenKrishnachuraPetalsTexture(seedVal = 919) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.clearRect(0, 0, S, S);
  const reds = ['#c92418', '#df3816', '#eb5318', '#b51d14', '#f06a1e', '#991b1b'];
  const leaves = ['#2f5a24', '#3f6b2c', '#5c5234'];
  for (let i = 0; i < 340; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.62) * 232;
    const x = 256 + Math.cos(a) * rad;
    const y = 256 + Math.sin(a) * rad;
    const isLeaf = rnd() < 0.18;
    const pw = isLeaf ? (6 + rnd() * 7) : (4.5 + rnd() * 6.5);
    const ph = isLeaf ? (2.2 + rnd() * 2.5) : (2.6 + rnd() * 3.8);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * Math.PI * 2);
    ctx.globalAlpha = 0.72 + rnd() * 0.25;
    ctx.fillStyle = isLeaf ? leaves[Math.floor(rnd() * leaves.length)] : reds[Math.floor(rnd() * reds.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, pw, ph, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1.0;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Zero-cost soft radial sodium-amber ground light-pool decal for Sunset & Night streetlamps + shopfronts!
 */
function makeGroundLightPoolTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
  g.addColorStop(0.0, 'rgba(255, 224, 152, 0.95)');
  g.addColorStop(0.28, 'rgba(255, 198, 112, 0.60)');
  g.addColorStop(0.62, 'rgba(245, 162, 74, 0.20)');
  g.addColorStop(1.0, 'rgba(240, 140, 50, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWindowEmissiveMaskTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, S, S);
  const drawPane = (x, y, w, h, bright) => {
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, `rgb(${Math.round(bright * 235)},${Math.round(bright * 222)},${Math.round(bright * 200)})`);
    g.addColorStop(0.55, `rgb(${Math.round(bright * 255)},${Math.round(bright * 244)},${Math.round(bright * 220)})`);
    g.addColorStop(1, `rgb(${Math.round(bright * 175)},${Math.round(bright * 160)},${Math.round(bright * 140)})`);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    // Subtle vertical fabric curtain folds along outer pane edge
    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.fillRect(x, y, w * 0.24, h);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(x + w * 0.28, y, w * 0.08, h);
  };
  drawPane(20, 18, S - 40, 34, 0.70);
  drawPane(20, 66, 98, S - 86, 0.96);
  drawPane(138, 66, 98, S - 86, 0.80);
  // Crisp dark MS horizontal & vertical security grill bar silhouettes
  ctx.fillStyle = '#050608';
  for (const gy of [106, 150, 194]) ctx.fillRect(16, gy, S - 32, 5);
  for (const gx of [68, 186]) ctx.fillRect(gx, 64, 4, S - 82);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCorridorBank(m) {
  const texLoader = new THREE.TextureLoader();
  let pendingPhotoLoads = 0;
  const markPhotoReady = () => {
    if (typeof window !== 'undefined') {
      window.__CORRIDOR_PHOTO_PENDING__ = pendingPhotoLoads;
    }
  };
  const loadPhotoTex = (url, { srgb = true, repeat = [1, 1], anisotropy = 12 } = {}) => {
    pendingPhotoLoads++;
    markPhotoReady();
    const tex = texLoader.load(
      url,
      () => { pendingPhotoLoads = Math.max(0, pendingPhotoLoads - 1); markPhotoReady(); },
      undefined,
      () => { pendingPhotoLoads = Math.max(0, pendingPhotoLoads - 1); markPhotoReady(); },
    );
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    if (repeat[0] !== 1 || repeat[1] !== 1) tex.repeat.set(repeat[0], repeat[1]);
    tex.anisotropy = anisotropy;
    return tex;
  };
  const loadClampPhotoTex = (url, { srgb = true, anisotropy = 12 } = {}) => {
    pendingPhotoLoads++;
    markPhotoReady();
    const tex = texLoader.load(
      url,
      () => { pendingPhotoLoads = Math.max(0, pendingPhotoLoads - 1); markPhotoReady(); },
      undefined,
      () => { pendingPhotoLoads = Math.max(0, pendingPhotoLoads - 1); markPhotoReady(); },
    );
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = anisotropy;
    return tex;
  };

  // Shared 4-Map Real Photographic Khulna PBR Sets (Bespoke DSLR Weathered Stucco Plaster + Real Khulna Compound Walls & Pavers!)
  const plasterDiff = loadPhotoTex('./assets/corridor/khulna_kja_plaster_d.webp', { srgb: true, anisotropy: 12 });
  const agedPlasterDiff = loadPhotoTex('./assets/commerce_college/textures/khulna_aged_plaster_facade.webp', { srgb: true });
  const whitewashDiff = loadPhotoTex('./assets/royal_more/textures/weathered_whitewash.webp', { srgb: true });
  const plasterNorm = loadPhotoTex('./assets/corridor/khulna_kja_plaster_n.webp', { srgb: false, anisotropy: 12 });
  const plasterRough = loadPhotoTex('./assets/corridor/khulna_kja_plaster_r.webp', { srgb: false, anisotropy: 8 });
  const plasterAo = loadPhotoTex('./assets/commerce_college/textures/khulna_smooth_plaster_ao.webp', { srgb: false });

  const roadwallADiff = loadPhotoTex('./assets/commerce_college/textures/khulna_roadwall_a.webp', { srgb: true });
  const roadwallANorm = loadPhotoTex('./assets/commerce_college/textures/khulna_roadwall_a_n.webp', { srgb: false });
  const roadwallARough = loadPhotoTex('./assets/commerce_college/textures/khulna_roadwall_a_r.webp', { srgb: false });
  const roadwallAAo = loadPhotoTex('./assets/commerce_college/textures/khulna_roadwall_a_ao.webp', { srgb: false });

  const roadwallBDiff = loadPhotoTex('./assets/commerce_college/textures/khulna_roadwall_b.webp', { srgb: true });
  const roadwallBNorm = loadPhotoTex('./assets/commerce_college/textures/khulna_roadwall_b_n.webp', { srgb: false });
  const roadwallBRough = loadPhotoTex('./assets/commerce_college/textures/khulna_roadwall_b_r.webp', { srgb: false });
  const roadwallBAo = loadPhotoTex('./assets/commerce_college/textures/khulna_roadwall_b_ao.webp', { srgb: false });

  const redBrickDiff = loadPhotoTex('./assets/royal_more/textures/red_brick_pillar.webp', { srgb: true });
  const brickNorm = loadPhotoTex('./assets/commerce_college/textures/khulna_exposed_grey_brick_n.webp', { srgb: false });
  const brickRough = loadPhotoTex('./assets/commerce_college/textures/khulna_exposed_grey_brick_r.webp', { srgb: false });

  const shutterNeutralDiff = loadPhotoTex('./assets/commerce_college/textures/khulna_shutter_albedo_neutral.webp', { srgb: true });
  const shutterNorm = loadPhotoTex('./assets/commerce_college/textures/khulna_rolling_shutter_n.webp', { srgb: false });
  const shutterRough = loadPhotoTex('./assets/commerce_college/textures/khulna_rolling_shutter_r.webp', { srgb: false });
  const shutterAo = loadPhotoTex('./assets/commerce_college/textures/khulna_rolling_shutter_ao.webp', { srgb: false });

  // Bespoke 1024x1024 Seamless 3-Map DSLR Khulna Crushed-Granite Bitumen Asphalt PBR Set!
  const asphaltPhotoDiff = loadPhotoTex('./assets/corridor/khulna_kja_asphalt_d.webp', { srgb: true, anisotropy: 16 });
  const asphaltPhotoNorm = loadPhotoTex('./assets/corridor/khulna_kja_asphalt_n.webp', { srgb: false, anisotropy: 12 });
  const asphaltPhotoRough = loadPhotoTex('./assets/corridor/khulna_kja_asphalt_r.webp', { srgb: false, anisotropy: 8 });

  // Bespoke 1024x1024 Seamless 3-Map DSLR Khulna Concrete Sidewalk Footpath PBR Set!
  const sidewalkPhotoDiff = loadPhotoTex('./assets/corridor/khulna_kja_footpath_d.webp', { srgb: true, anisotropy: 16 });
  const sidewalkPhotoNorm = loadPhotoTex('./assets/corridor/khulna_kja_footpath_n.webp', { srgb: false, anisotropy: 12 });
  const sidewalkPhotoRough = loadPhotoTex('./assets/corridor/khulna_kja_footpath_r.webp', { srgb: false, anisotropy: 8 });
  const khulnaPaversDiff = loadPhotoTex('./assets/royal_more/textures/khulna_pavers.webp', { srgb: true });
  const gutterWeatherTex = loadPhotoTex('./assets/commerce_college/textures/khulna_road_gutter_weathering.webp', { srgb: true, repeat: [1.0, 1.0] });

  const rustedTinDiff = loadPhotoTex('./assets/royal_more/textures/corrugated_rusted_tin.webp', { srgb: true, repeat: [2.2, 1.4] });
  const thaiWindowPhotoTex = loadClampPhotoTex('./assets/corridor/khulna_thai_window_photo.webp', { srgb: true });
  const thaiWindowPhotoTexB = loadClampPhotoTex('./assets/corridor/khulna_thai_window_photo_b.webp', { srgb: true });
  const bergerShopPhotoTex = loadClampPhotoTex('./assets/corridor/berger_paint_shop_interior.webp', { srgb: true });
  const pharmacyShopPhotoTex = loadClampPhotoTex('./assets/corridor/new_haque_pharmacy_interior.webp', { srgb: true });
  const pharmacyModernPhotoTex = loadClampPhotoTex('./assets/royal_more/textures/interior_pharmacy.webp', { srgb: true });
  const bakeryShopPhotoTex = loadClampPhotoTex('./assets/commerce_college/textures/khulna_zubair_bakery_interior.webp', { srgb: true });
  const crockeryShopPhotoTex = loadClampPhotoTex('./assets/commerce_college/textures/khulna_noor_crockery_showcase.webp', { srgb: true });
  const clinicShopPhotoTex = loadClampPhotoTex('./assets/commerce_college/textures/khulna_clinic_reception_photo.webp', { srgb: true });
  const atmShopPhotoTex = loadClampPhotoTex('./assets/royal_more/textures/interior_bank_atm.webp', { srgb: true });
  const bookstorePhotoTex = loadClampPhotoTex('./assets/commerce_college/textures/book_depot_interior.webp', { srgb: true });
  const postersDiff = loadPhotoTex('./assets/commerce_college/textures/khulna_street_posters_collage.webp', { srgb: true });
  const postersNorm = loadPhotoTex('./assets/commerce_college/textures/khulna_street_posters_collage_n.webp', { srgb: false });
  const postersRough = loadPhotoTex('./assets/commerce_college/textures/khulna_street_posters_collage_r.webp', { srgb: false });
  const durbaGrassDiff = loadPhotoTex('./assets/commerce_college/textures/khulna_durba_grass.webp', { srgb: true, repeat: [14, 7] });
  const durbaGrassNorm = loadPhotoTex('./assets/commerce_college/textures/khulna_durba_grass_n.webp', { srgb: false, repeat: [14, 7] });
  const windowEmissiveMaskTex = makeWindowEmissiveMaskTexture();

  const mkPlaster = (hex, _seedVal, rough = 0.86, opts = {}) => {
    const isBrick = Boolean(opts.brick);
    const diffMap = isBrick
      ? redBrickDiff
      : (opts.variant === 'aged' ? agedPlasterDiff : (opts.variant === 'whitewash' ? whitewashDiff : plasterDiff));
    const mat = new THREE.MeshStandardMaterial({
      map: diffMap,
      normalMap: isBrick ? brickNorm : plasterNorm,
      normalScale: new THREE.Vector2(isBrick ? 0.72 : 0.70, isBrick ? 0.72 : 0.70),
      roughnessMap: isBrick ? brickRough : plasterRough,
      aoMap: isBrick ? null : plasterAo,
      aoMapIntensity: isBrick ? 0.0 : 0.38,
      color: new THREE.Color(hex),
      roughness: rough,
      metalness: 0.02,
      envMapIntensity: 0.58,
    });
    applyCorridorWallWeathering(mat);
    return mat;
  };

  const mkPitch = (opts, poly = -2) => {
    const tex = makePitchRoadTexture(opts);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.80,
      metalness: 0.04,
      envMapIntensity: 0.40,
      polygonOffset: true,
      polygonOffsetFactor: poly,
      polygonOffsetUnits: poly,
    });
    attachDerivedPBRMaps(mat, tex, { strength: 2.0, roughBase: 0.80, normalScale: 0.65 });
    return mat;
  };

  const pitchHighway = mkPitch({ seedVal: 401, centerStripe: 'rgba(250,204,21,0.88)', edgeStripe: 'rgba(241,245,249,0.75)' }, -2);
  const pitchRoad = mkPitch({ seedVal: 403, centerStripe: 'rgba(241,245,249,0.82)', edgeStripe: 'rgba(241,245,249,0.58)' }, -2);
  const pitchLane = mkPitch({ seedVal: 405, centerStripe: null, edgeStripe: null }, -2);
  const pitchJunction = mkPitch({ seedVal: 407, centerStripe: null, edgeStripe: null }, -3);
  pitchJunction.map.repeat.set(3.5, 3.5);

  // Authentic weathered Khulna dusty grey concrete drain-slab footpath (matches Street View seg_01_05..seg_02_07!)
  const footpathMat = new THREE.MeshStandardMaterial({
    map: sidewalkPhotoDiff,
    normalMap: sidewalkPhotoNorm,
    normalScale: new THREE.Vector2(0.76, 0.76),
    roughnessMap: sidewalkPhotoRough,
    color: 0xb6b0a4,
    roughness: 0.93,
    metalness: 0.01,
    envMapIntensity: 0.24,
  });

  // 1:1 Authentic Street-View 33 Haji Mohsin Rd West Side Red-Oxide Cement Footpath (`লাল ঢালাই ফুটপাথ`, seg_00_08 & seg_00_09!)
  const redOxideFootpathMat = new THREE.MeshStandardMaterial({
    map: sidewalkPhotoDiff,
    normalMap: sidewalkPhotoNorm,
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughnessMap: sidewalkPhotoRough,
    color: 0x9b5a55,
    roughness: 0.92,
    metalness: 0.01,
    envMapIntensity: 0.22,
  });

  // Plain weathered dusty concrete curb (replaces fake bright yellow-black highway stripes on outer sidewalks & 33 Haji Mohsin Rd!)
  const plainConcreteCurbMat = new THREE.MeshStandardMaterial({
    map: whitewashDiff,
    normalMap: plasterNorm,
    normalScale: new THREE.Vector2(0.68, 0.68),
    roughnessMap: plasterRough,
    color: 0xa29d92,
    roughness: 0.93,
    metalness: 0.01,
    envMapIntensity: 0.24,
  });
  const redOxideCurbMat = new THREE.MeshStandardMaterial({
    map: whitewashDiff,
    normalMap: plasterNorm,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: plasterRough,
    color: 0x874542,
    roughness: 0.92,
    metalness: 0.01,
    envMapIntensity: 0.22,
  });

  const khulnaPaversMat = new THREE.MeshStandardMaterial({
    map: khulnaPaversDiff,
    normalMap: brickNorm,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughnessMap: brickRough,
    color: 0xc9c2b8,
    roughness: 0.88,
    metalness: 0.02,
    envMapIntensity: 0.54,
  });

  const roadwallCoachingMat = new THREE.MeshStandardMaterial({
    map: roadwallADiff,
    normalMap: roadwallANorm,
    normalScale: new THREE.Vector2(0.68, 0.68),
    roughnessMap: roadwallARough,
    aoMap: roadwallAAo,
    aoMapIntensity: 0.45,
    color: 0xdcd8ce,
    roughness: 0.90,
    metalness: 0.01,
    envMapIntensity: 0.54,
  });

  const roadwallDampMat = new THREE.MeshStandardMaterial({
    map: roadwallBDiff,
    normalMap: roadwallBNorm,
    normalScale: new THREE.Vector2(0.60, 0.60),
    roughnessMap: roadwallBRough,
    aoMap: roadwallBAo,
    aoMapIntensity: 0.42,
    color: 0xd8d3c7,
    roughness: 0.89,
    metalness: 0.01,
    envMapIntensity: 0.54,
  });

  const poleConcreteMat = new THREE.MeshStandardMaterial({
    map: whitewashDiff,
    normalMap: plasterNorm,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: plasterRough,
    color: 0xb6b3aa,
    roughness: 0.90,
    metalness: 0.02,
    envMapIntensity: 0.55,
  });

  const poleSafetyRedMat = new THREE.MeshStandardMaterial({
    color: 0x9c2824,
    roughness: 0.74,
    metalness: 0.06,
    envMapIntensity: 0.45,
  });

  const gutterWeatherMat = new THREE.MeshStandardMaterial({
    map: gutterWeatherTex,
    color: 0xa29d93,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    roughness: 0.94,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });

  const corrugatedTinMat = new THREE.MeshStandardMaterial({
    map: rustedTinDiff,
    normalMap: shutterNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.56,
    metalness: 0.48,
    envMapIntensity: 0.72,
  });

  const leafClusterTex = makeTropicalLeafClusterTexture(811);
  const leafClusterMat = new THREE.MeshStandardMaterial({
    map: leafClusterTex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.80,
    metalness: 0.0,
    envMapIntensity: 0.32,
  });
  const leafDarkTex = makeTropicalLeafClusterTexture(819);
  const leafDarkMat = new THREE.MeshStandardMaterial({
    map: leafDarkTex,
    color: 0xc2d4bc,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.84,
    metalness: 0.0,
    envMapIntensity: 0.28,
  });
  const barkTex = makeTreeBarkTexture(817);
  const barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.94, metalness: 0.01 });
  attachDerivedPBRMaps(barkMat, barkTex, { strength: 2.2, roughBase: 0.94, normalScale: 0.68 });

  // Authentic Khulna roadside utility-pole stacked Bengali/English coaching poster wrap (1 shared material -> 1 draw call!)
  const polePosterWrapTex = (() => {
    const W = 256, H = 512;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#ddd4c4';
    ctx.fillRect(0, 0, W, H);
    const flyers = [
      { y: 8,   h: 112, bg: '#facc15', head: '#b91c1c', title: 'BCS', sub: 'বিশেষ ব্যাচ · ভর্তি চলছে', fg: '#991b1b' },
      { y: 128, h: 118, bg: '#f8fafc', head: '#1e3a8a', title: 'ICT ল্যাব', sub: 'HSC স্পেশাল · খুলনা', fg: '#1e3a8a' },
      { y: 254, h: 118, bg: '#fef2f2', head: '#dc2626', title: 'UCC', sub: 'বিশ্ববিদ্যালয় ভর্তি কোচিং', fg: '#991b1b' },
      { y: 380, h: 120, bg: '#ecfdf5', head: '#065f46', title: 'Bright', sub: 'একাডেমী · ৩য়-আলিম', fg: '#064e3b' },
    ];
    for (const fl of flyers) {
      ctx.fillStyle = fl.bg;
      ctx.fillRect(10, fl.y, W - 20, fl.h);
      ctx.fillStyle = fl.head;
      ctx.fillRect(10, fl.y, W - 20, 30);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(10, fl.y, W - 20, fl.h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 17px "Noto Sans Bengali", "Segoe UI", sans-serif';
      ctx.fillText('ভর্তি চলছে · খুলনা শাখা', W * 0.5, fl.y + 15);
      ctx.fillStyle = fl.fg;
      ctx.font = '900 34px "Noto Sans Bengali", "Segoe UI", sans-serif';
      ctx.fillText(fl.title, W * 0.5, fl.y + 62);
      ctx.fillStyle = '#1e293b';
      ctx.font = '700 17px "Noto Sans Bengali", "Segoe UI", sans-serif';
      ctx.fillText(fl.sub, W * 0.5, fl.y + 96);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.anisotropy = 4;
    return t;
  })();
  const polePosterWrapMat = new THREE.MeshStandardMaterial({
    map: polePosterWrapTex,
    color: 0xdcd6ca,
    roughness: 0.86,
    metalness: 0.01,
    envMapIntensity: 0.40,
  });

  // REAL 3-Map DSLR Crushed-Granite Khulna Bitumen Asphalt (sun-bleached warm dusty grey-charcoal — matches Street View seg_01_05..seg_03_03!)
  const detailUniform = { value: 1.0 };
  const dayVisUniform = { value: 1.0 };
  const freshAsphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltPhotoDiff,
    normalMap: asphaltPhotoNorm,
    normalScale: new THREE.Vector2(0.76, 0.76),
    roughnessMap: asphaltPhotoRough,
    color: 0xe6e0d4,
    roughness: 0.91,
    metalness: 0.01,
    envMapIntensity: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  applyCorridorAsphaltShader(freshAsphaltMat, detailUniform, { dustyLift: 0.056, baseGain: 1.65 });

  // Slightly warmer sun-bleached dusty neighborhood asphalt specifically for narrow 33 Haji Mohsin Rd (`seg_03_02`, `seg_03_03`, `seg_00_09`)!
  const hajiRoadAsphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltPhotoDiff,
    normalMap: asphaltPhotoNorm,
    normalScale: new THREE.Vector2(0.74, 0.74),
    roughnessMap: asphaltPhotoRough,
    color: 0xf2e8d6,
    roughness: 0.93,
    metalness: 0.01,
    envMapIntensity: 0.20,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  applyCorridorAsphaltShader(hajiRoadAsphaltMat, detailUniform, { dustyLift: 0.082, baseGain: 1.72 });

  applyCorridorGroundWeathering(footpathMat, detailUniform, { jointPitch: 1.5, isCurb: false });
  applyCorridorGroundWeathering(redOxideFootpathMat, detailUniform, { jointPitch: 1.5, isCurb: false });
  applyCorridorGroundWeathering(plainConcreteCurbMat, detailUniform, { jointPitch: 1.5, isCurb: true });
  applyCorridorGroundWeathering(redOxideCurbMat, detailUniform, { jointPitch: 1.5, isCurb: true });

  // Fallen Crimson Krishnachura Petals Blanket (`highDetailG` -> 1 merged draw call, 0 Low Smooth cost!)
  const fallenPetalsMat = new THREE.MeshStandardMaterial({
    map: makeFallenKrishnachuraPetalsTexture(919),
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    roughness: 0.88,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -6,
    polygonOffsetUnits: -6,
  });
  const groundGlowTex = makeGroundLightPoolTexture();
  // Zero-GPU-PointLight Warm Sodium-Amber Night & Sunset Ground Light Pool (1 additive draw call, hidden in Daylight!)
  const nightLightPoolMat = new THREE.MeshBasicMaterial({
    map: groundGlowTex,
    color: 0xffc978,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -7,
    polygonOffsetUnits: -7,
  });
  nightLightPoolMat.visible = false;
  // Soft Humid-Night Atmospheric Streetlamp & Lantern Halo Glow (1 merged additive draw call, hidden in Daylight!)
  const lampHaloMat = new THREE.MeshBasicMaterial({
    map: groundGlowTex,
    color: 0xffe0a0,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  lampHaloMat.visible = false;
  // Soft Emerald-Green Night Halo for Pharmacy `+` Cross Lightbox (hidden in Day!)
  const greenHaloMat = new THREE.MeshBasicMaterial({
    map: groundGlowTex,
    color: 0x34d399,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  greenHaloMat.visible = false;
  // Authentic Hand-Carved Bangladeshi Segun (Teak) Wood Double-Door Wardrobe PBR Material!
  const teakAlmirahTex = (() => {
    const W = 512, H = 512;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const rnd = seeded(947);
    ctx.fillStyle = '#5c341a';
    ctx.fillRect(0, 0, W, H);
    // Rich natural vertical Segun woodgrain bands & warm varnish highlights
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rnd() > 0.48 ? 'rgba(38,18,8,0.22)' : 'rgba(138,84,42,0.18)';
      ctx.fillRect(rnd() * W, 0, 1.5 + rnd() * 5.0, H);
    }
    // Carved top crown cornice & dark base plinth
    ctx.fillStyle = '#3b1f0d';
    ctx.fillRect(0, 0, W, 30);
    ctx.fillRect(0, H - 34, W, 34);
    ctx.fillStyle = '#7c4a26';
    ctx.fillRect(8, 12, W - 16, 10);
    // Double carved wooden doors with recessed beveled upper & lower decorative panels + brass handles
    for (const dx of [18, 264]) {
      ctx.strokeStyle = '#2d1608';
      ctx.lineWidth = 6;
      ctx.strokeRect(dx, 42, 230, H - 88);
      for (const [py, ph] of [[62, 184], [268, 174]]) {
        ctx.fillStyle = '#4e2a13';
        ctx.fillRect(dx + 22, py, 186, ph);
        ctx.strokeStyle = '#8b572e';
        ctx.lineWidth = 4;
        ctx.strokeRect(dx + 24, py + 2, 182, ph - 4);
        ctx.strokeStyle = '#2a1306';
        ctx.lineWidth = 3;
        ctx.strokeRect(dx + 34, py + 12, 162, ph - 24);
      }
    }
    // Center seam + antique brass vertical handles & keyhole plates
    ctx.fillStyle = '#1f0e04';
    ctx.fillRect(253, 36, 6, H - 72);
    ctx.fillStyle = '#d4a438';
    ctx.fillRect(232, 215, 10, 56);
    ctx.fillRect(270, 215, 10, 56);
    ctx.fillStyle = '#f5d276';
    ctx.fillRect(234, 219, 4, 48);
    ctx.fillRect(272, 219, 4, 48);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  })();
  const teakAlmirahMat = new THREE.MeshPhysicalMaterial({
    map: teakAlmirahTex,
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.36,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.35,
  });
  attachDerivedPBRMaps(teakAlmirahMat, teakAlmirahTex, { strength: 2.2, roughBase: 0.44, normalScale: 0.65 });
  // Subtle Khulna residential balcony drying-linen fabric materials
  const linenCoralMat = new THREE.MeshStandardMaterial({ color: 0xb84a48, roughness: 0.92, side: THREE.DoubleSide });
  const linenTealMat = new THREE.MeshStandardMaterial({ color: 0x2e6f73, roughness: 0.92, side: THREE.DoubleSide });
  const linenGoldMat = new THREE.MeshStandardMaterial({ color: 0xc9963b, roughness: 0.92, side: THREE.DoubleSide });
  // Red rooftop telecom aviation warning beacon light
  const beaconRedMat = new THREE.MeshStandardMaterial({
    color: 0xef4444, emissive: 0xff2222, emissiveIntensity: 0.45, roughness: 0.25,
  });
  // Dark-blue solar panel photovoltaic glass for Khulna rooftops
  const solarPanelMat = new THREE.MeshStandardMaterial({
    color: 0x162b4d, roughness: 0.22, metalness: 0.45, envMapIntensity: 0.45,
  });
  // Reflective tinted glass balcony balustrade & traffic signal LED lens materials
  const balconyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b6e8c, transparent: true, opacity: 0.56, roughness: 0.12, metalness: 0.12, clearcoat: 0.55, envMapIntensity: 0.48,
  });
  const signalGreenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.65, roughness: 0.20 });
  const signalAmberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.25 });
  const signalRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.25, roughness: 0.25 });
  const coconutGreenMat = new THREE.MeshStandardMaterial({ color: 0x316626, roughness: 0.56, metalness: 0.03 });
  const rumbleYellowMat = applyRoadLineWearShader(
    new THREE.MeshStandardMaterial({ color: 0xd9a826, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    detailUniform,
  );

  // REAL DSLR Photographic Shopfront Showcase Materials (7 distinct real Khulna shops — crisp, rich, ZERO milky sky glare!)
  const mkPhotoShowcaseMat = (tex, dayEm = 0.08, nightEm = 1.38) => {
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      color: 0xe8e4dc,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: dayEm,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.18,
      clearcoatRoughness: 0.18,
      envMapIntensity: 0.18,
    });
    return { mat, day: dayEm, night: nightEm };
  };
  const shopGen = mkPhotoShowcaseMat(bookstorePhotoTex, 0.08, 1.35);
  const shopPharm = mkPhotoShowcaseMat(pharmacyShopPhotoTex, 0.12, 1.48);
  const shopPharmModern = mkPhotoShowcaseMat(pharmacyModernPhotoTex, 0.10, 1.45);
  const shopBakery = mkPhotoShowcaseMat(bakeryShopPhotoTex, 0.09, 1.42);
  const shopCrockery = mkPhotoShowcaseMat(crockeryShopPhotoTex, 0.07, 1.32);
  const shopClinic = mkPhotoShowcaseMat(clinicShopPhotoTex, 0.10, 1.40);
  const shopPaint = mkPhotoShowcaseMat(bergerShopPhotoTex, 0.06, 1.35);
  const shopAtm = mkPhotoShowcaseMat(atmShopPhotoTex, 0.16, 1.62);
  const ochreJaliTex = makeOchreJaliGrilleTexture();
  const ochreJaliMat = new THREE.MeshStandardMaterial({ map: ochreJaliTex, roughness: 0.82, metalness: 0.14 });
  attachDerivedPBRMaps(ochreJaliMat, ochreJaliTex, { strength: 2.2, roughBase: 0.82, normalScale: 0.68 });
  const bergerRainbowTex = makeBergerRainbowBannerTexture();
  const bergerRainbowMat = new THREE.MeshStandardMaterial({
    map: bergerRainbowTex, color: 0xe8e5de, emissive: 0xffffff, emissiveMap: bergerRainbowTex, emissiveIntensity: 0.0, roughness: 0.56,
  });
  const kjaCoachingWallTex = makeKjaCoachingWallStripTexture();
  const kjaCoachingWallMat = new THREE.MeshStandardMaterial({ map: kjaCoachingWallTex, color: 0xdedad0, roughness: 0.84, metalness: 0.02 });
  const acCondenserMat = new THREE.MeshStandardMaterial({ map: makeAcCondenserTexture(), color: 0xdad8d2, roughness: 0.58, metalness: 0.20 });
  const catEyeYellowMat = new THREE.MeshStandardMaterial({ color: 0xdfc45e, emissive: 0xd9a81e, emissiveIntensity: 0.22, roughness: 0.28 });
  const drainGrateMat = new THREE.MeshStandardMaterial({ color: 0x2a2f34, roughness: 0.72, metalness: 0.58 });
  const pharmacyCrossGlow = new THREE.MeshStandardMaterial({ color: 0x38b864, emissive: 0x16a34a, emissiveIntensity: 0.45, roughness: 0.30 });
  const bougainvilleaMat = new THREE.MeshStandardMaterial({ color: 0xb82442, roughness: 0.76, side: THREE.DoubleSide });
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xcf8416, roughness: 0.76, side: THREE.DoubleSide });
  const heritageShutterGreen = new THREE.MeshStandardMaterial({ color: 0x204a36, roughness: 0.72, metalness: 0.06 });
  const terracottaPotMat = new THREE.MeshStandardMaterial({ color: 0x994a30, roughness: 0.88 });
  const transformerSteelMat = new THREE.MeshStandardMaterial({ color: 0x5c6268, roughness: 0.62, metalness: 0.52 });
  const ceramicWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e4e8, roughness: 0.24, metalness: 0.04 });
  const birdDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.78, side: THREE.DoubleSide });
  const verandaShadowMat = new THREE.MeshStandardMaterial({ map: plasterDiff, color: 0x544e46, roughness: 0.94, metalness: 0.01 });
  // REAL DSLR Photographic Reflective Bangladeshi Thai-Aluminum Windows (deep rich glass with subtle sky glint — ZERO chalky white wash!)
  const realGlassWindowMat = new THREE.MeshPhysicalMaterial({
    map: thaiWindowPhotoTex, color: 0xe8e6e0, roughness: 0.20, metalness: 0.12, clearcoat: 0.28, clearcoatRoughness: 0.14, envMapIntensity: 0.34,
  });
  const realGlassWindowMatB = new THREE.MeshPhysicalMaterial({
    map: thaiWindowPhotoTexB, color: 0xe8e6e0, roughness: 0.20, metalness: 0.12, clearcoat: 0.28, clearcoatRoughness: 0.14, envMapIntensity: 0.34,
  });
  const royalBlueGlassMat = new THREE.MeshPhysicalMaterial({
    map: thaiWindowPhotoTex, color: 0x3b76d2, roughness: 0.16, metalness: 0.18, clearcoat: 0.36, clearcoatRoughness: 0.10, envMapIntensity: 0.44,
  });
  const royalBlueGlassMatB = new THREE.MeshPhysicalMaterial({
    map: thaiWindowPhotoTexB, color: 0x3b76d2, roughness: 0.16, metalness: 0.18, clearcoat: 0.36, clearcoatRoughness: 0.10, envMapIntensity: 0.44,
  });
  const smokedRibbonGlassMat = new THREE.MeshPhysicalMaterial({
    map: thaiWindowPhotoTex, color: 0x262d36, roughness: 0.18, metalness: 0.22, clearcoat: 0.34, clearcoatRoughness: 0.12, envMapIntensity: 0.38,
  });
  const streetPostersMat = new THREE.MeshStandardMaterial({
    map: postersDiff, normalMap: postersNorm, normalScale: new THREE.Vector2(0.45, 0.45), roughnessMap: postersRough,
    color: 0xddd8ce, roughness: 0.88, metalness: 0.01,
  });

  // REAL Photographic Bangladeshi Durba Grass for Kaborkhana Cemetery lawn (`khulna_durba_grass.webp` + normal!)
  const cemeteryTurfMat = new THREE.MeshStandardMaterial({
    map: durbaGrassDiff,
    normalMap: durbaGrassNorm,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: 0xc2c8b6,
    roughness: 0.95,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });

  // Sun-faded weathered KCC center-median yellow-black curb (muted ochre & dusty charcoal — ZERO neon Lego stripes!)
  const curbYB = makeCurbStripeTexture('#a48a46', '#323539');
  curbYB.repeat.set(1.15, 1);
  const curbRW = makeCurbStripeTexture('#8c3c34', '#cbc5b8');
  curbRW.repeat.set(1.15, 1);
  const curbYellowBlackMat = new THREE.MeshStandardMaterial({ map: curbYB, roughness: 0.92, metalness: 0.01 });
  attachDerivedPBRMaps(curbYellowBlackMat, curbYB, { strength: 2.0, roughBase: 0.92, normalScale: 0.62 });
  applyCorridorGroundWeathering(curbYellowBlackMat, detailUniform, { jointPitch: 1.5, isCurb: true });
  const curbRedWhiteMat = new THREE.MeshStandardMaterial({ map: curbRW, roughness: 0.90, metalness: 0.01 });
  const mkAlmirah = (hex) => new THREE.MeshPhysicalMaterial({
    map: makeSteelAlmirahTexture(hex), roughness: 0.32, metalness: 0.56, clearcoat: 0.54, clearcoatRoughness: 0.24,
  });
  const almirahRedMat = mkAlmirah('#7c2d26');
  const almirahGreenMat = mkAlmirah('#1e523e');
  const almirahBlueMat = mkAlmirah('#33547a');
  const almirahSilverMat = mkAlmirah('#7c848c');
  const pvcPipeMat = new THREE.MeshStandardMaterial({ color: 0xaab0b6, roughness: 0.54, metalness: 0.12 });
  const planterSoilMat = new THREE.MeshStandardMaterial({ color: 0x3b3026, roughness: 0.96, metalness: 0.01 });
  attachDerivedPBRMaps(curbRedWhiteMat, curbRW, { strength: 2.0, roughBase: 0.88, normalScale: 0.62 });

  // REAL 4-Map Photographic Corrugated Rolling Steel Shutters (`khulna_shutter_albedo_neutral.webp` + `_n`/`_r`/`_ao`!)
  const mkPbrShutter = (hex, rough = 0.56, metal = 0.44) => new THREE.MeshStandardMaterial({
    map: shutterNeutralDiff,
    normalMap: shutterNorm,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: shutterRough,
    aoMap: shutterAo,
    aoMapIntensity: 0.45,
    color: new THREE.Color(hex),
    roughness: rough,
    metalness: metal,
    envMapIntensity: 0.72,
  });

  const taltolaRoad = m?.road || pitchHighway;
  const bank = {
    pitchHighway: freshAsphaltMat,
    pitchRoad: freshAsphaltMat,
    hajiRoadAsphalt: hajiRoadAsphaltMat,
    pitchLane: taltolaRoad,
    pitchJunction: freshAsphaltMat,
    cemeteryTurf: cemeteryTurfMat,
    footpath: footpathMat,
    redOxideFootpath: redOxideFootpathMat,
    plainConcreteCurb: plainConcreteCurbMat,
    redOxideCurb: redOxideCurbMat,
    khulnaPavers: khulnaPaversMat,
    roadwallCoaching: roadwallCoachingMat,
    roadwallDamp: roadwallDampMat,
    poleConcrete: poleConcreteMat,
    poleSafetyRed: poleSafetyRedMat,
    polePosterWrap: polePosterWrapMat,
    gutterWeather: gutterWeatherMat,
    fallenPetals: fallenPetalsMat,
    nightLightPool: nightLightPoolMat,
    lampHalo: lampHaloMat,
    greenHalo: greenHaloMat,
    teakAlmirah: teakAlmirahMat,
    linenCoral: linenCoralMat,
    linenTeal: linenTealMat,
    linenGold: linenGoldMat,
    beaconRed: beaconRedMat,
    solarPanel: solarPanelMat,
    balconyGlass: balconyGlassMat,
    signalGreen: signalGreenMat,
    signalAmber: signalAmberMat,
    signalRed: signalRedMat,
    coconutGreen: coconutGreenMat,
    rumbleYellow: rumbleYellowMat,
    dayVisUniform,
    curbYellowBlack: curbYellowBlackMat,
    curbRedWhite: curbRedWhiteMat,
    roadLineWhite: applyRoadLineWearShader(
      new THREE.MeshStandardMaterial({ color: 0xa5a196, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      detailUniform,
    ),
    shutterBlue: mkPbrShutter('#3d5268', 0.56, 0.44),
    shutterGrey: mkPbrShutter('#646b72', 0.58, 0.42),
    shutterRust: mkPbrShutter('#623f2e', 0.62, 0.36),
    shutterGreen: mkPbrShutter('#2f4f40', 0.56, 0.44),
    shutterTeal: mkPbrShutter('#345a56', 0.56, 0.42),
    shutterWhite: mkPbrShutter('#bdbab2', 0.56, 0.36),
    concrete: m.concrete || mkPlaster('#9b968d', 411, 0.90, { variant: 'whitewash' }),
    darkConcrete: m.darkConcrete || mkPlaster('#545558', 412, 0.90, { variant: 'whitewash' }),
    brick: m.brick || mkPlaster('#b59080', 413, 0.88, { brick: true }),
    // Warm, sun-baked earthy Khulna exterior plaster tones (ZERO chalky white or cold grey glare!)
    creamWall: mkPlaster('#dcc8a8', 421, 0.85, { variant: 'aged' }),
    sandWall: mkPlaster('#c9b192', 422, 0.86, { variant: 'aged' }),
    terracottaWall: mkPlaster('#a8796b', 423, 0.88, { brick: true }),
    ochreWall: mkPlaster('#c8a164', 424, 0.86, { variant: 'aged' }),
    paleBlueWall: mkPlaster('#9fb2c2', 425, 0.84),
    powderBlueWall: mkPlaster('#7e9ab2', 431, 0.84),
    skyBlueWall: mkPlaster('#6c90ac', 432, 0.83),
    mintWall: mkPlaster('#a2b4a6', 426, 0.85),
    mintTealWall: mkPlaster('#708e82', 433, 0.85),
    whiteWall: mkPlaster('#d9cfbe', 427, 0.84, { variant: 'whitewash' }),
    crispModernWhite: mkPlaster('#e6e5e0', 449, 0.83, { variant: 'whitewash' }),
    paleIceBlueWall: mkPlaster('#9ab6c9', 451, 0.86, { variant: 'aged' }),
    mohsinSilverGrey: mkPlaster('#b5bec5', 453, 0.86, { variant: 'whitewash' }),
    mohsinSkyBlue: mkPlaster('#5c9cc8', 455, 0.82),
    yellowGateMat: mkPlaster('#cfa946', 457, 0.84),
    bambooMat: new THREE.MeshStandardMaterial({ color: 0x766c54, roughness: 0.94, metalness: 0.01 }),
    smokedRibbonGlass: smokedRibbonGlassMat,
    peachWall: mkPlaster('#ceaa94', 428, 0.85, { variant: 'aged' }),
    coralPinkWall: mkPlaster('#b57569', 434, 0.85),
    mustardYellowWall: mkPlaster('#c79f56', 435, 0.85),
    deepMaroonWall: mkPlaster('#64282e', 436, 0.86),
    heritageBrickRed: mkPlaster('#92493f', 437, 0.88, { brick: true }),
    weatheredGreyCream: mkPlaster('#c5b9a8', 438, 0.88, { variant: 'whitewash' }),
    greyGreenWall: mkPlaster('#7e8b7d', 439, 0.86),
    slateTrim: mkPlaster('#424c58', 429, 0.72),
    corrugatedTin: corrugatedTinMat,
    blueTarp: new THREE.MeshStandardMaterial({ color: 0x244f88, roughness: 0.74, side: THREE.DoubleSide }),
    leafCluster: leafClusterMat,
    leafDark: leafDarkMat,
    bark: barkMat,
    botanicalQueue: createKhulnaTreeQueue(),
    pbrMaterials: [],
    marbleWhite: new THREE.MeshPhysicalMaterial({ map: plasterDiff, color: 0xd9d0c0, roughness: 0.44, metalness: 0.03, clearcoat: 0.30 }),
    mosqueGreen: new THREE.MeshPhysicalMaterial({ color: 0x1b5c42, roughness: 0.48, metalness: 0.10, clearcoat: 0.42 }),
    mosqueEmerald: new THREE.MeshStandardMaterial({ color: 0x144535, roughness: 0.62, metalness: 0.08 }),
    goldMat: new THREE.MeshPhysicalMaterial({ color: 0xd4a438, roughness: 0.30, metalness: 0.82, clearcoat: 0.50 }),
    aluminum: new THREE.MeshStandardMaterial({ color: 0x8a929a, roughness: 0.48, metalness: 0.42, envMapIntensity: 0.32 }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x262b31, roughness: 0.56, metalness: 0.46, envMapIntensity: 0.30 }),
    teakWood: new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.78 }),
    awningGreen: new THREE.MeshStandardMaterial({ color: 0x225c3c, roughness: 0.74 }),
    awningBlue: new THREE.MeshStandardMaterial({ color: 0x264c7d, roughness: 0.74 }),
    awningRed: new THREE.MeshStandardMaterial({ color: 0x8c2d2d, roughness: 0.74 }),
    awningOrange: new THREE.MeshStandardMaterial({ color: 0x9c4c26, roughness: 0.74 }),
    glassCurtain: realGlassWindowMat,
    glassCurtainB: realGlassWindowMatB,
    glassShop: shopGen.mat,
    shopShowcaseGeneral: shopGen.mat,
    shopShowcasePharmacy: shopPharm.mat,
    shopShowcasePharmacyModern: shopPharmModern.mat,
    shopShowcaseBakery: shopBakery.mat,
    shopShowcaseCrockery: shopCrockery.mat,
    shopShowcaseClinic: shopClinic.mat,
    shopShowcasePaint: shopPaint.mat,
    shopShowcaseAtm: shopAtm.mat,
    acBox: acCondenserMat,
    catEyeYellow: catEyeYellowMat,
    drainGrate: drainGrateMat,
    pharmacyCrossGlow,
    bougainvillea: bougainvilleaMat,
    marigold: marigoldMat,
    heritageShutterGreen,
    terracottaPot: terracottaPotMat,
    transformerSteel: transformerSteelMat,
    ceramicWhite: ceramicWhiteMat,
    birdDark: birdDarkMat,
    ochreJali: ochreJaliMat,
    bergerRainbow: bergerRainbowMat,
    kjaCoachingWall: kjaCoachingWallMat,
    verandaShadow: verandaShadowMat,
    royalBlueGlass: royalBlueGlassMat,
    royalBlueGlassB: royalBlueGlassMatB,
    streetPosters: streetPostersMat,
    rawConcreteGrey: mkPlaster('#8b9095', 441, 0.90, { variant: 'whitewash' }),
    rustAwning: new THREE.MeshStandardMaterial({ color: 0x8a3d30, roughness: 0.78 }),
    emeraldGate: new THREE.MeshStandardMaterial({ color: 0x1e6b3a, roughness: 0.56, metalness: 0.36 }),
    almirahRed: almirahRedMat,
    almirahGreen: almirahGreenMat,
    almirahBlue: almirahBlueMat,
    almirahSilver: almirahSilverMat,
    pvcPipe: pvcPipeMat,
    planterSoil: planterSoilMat,
    detailUniform,
    atmShowcaseMat: shopAtm.mat,
    waterTank: new THREE.MeshPhysicalMaterial({ color: 0x181d22, roughness: 0.44, clearcoat: 0.28 }),
    grassTurf: cemeteryTurfMat,
    flowerRed: new THREE.MeshStandardMaterial({ color: 0xb02a2a, roughness: 0.86 }),
    flowerGold: new THREE.MeshStandardMaterial({ color: 0xc9881a, roughness: 0.86 }),
    tireBlack: new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.88 }),
    wireMat: m.wire || new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.85 }),
    warmWindowLit: null,
    coolWindowLit: null,
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffd580, emissiveIntensity: 0.55 }),
    emissiveList: [],
  };
  // Pair sunlit DSLR window photography with crisp mullion-and-grill masked interior glow at sunset & night (ZERO flat yellow rectangles!)
  bank.warmWindowLit = new THREE.MeshPhysicalMaterial({
    map: thaiWindowPhotoTex, color: 0xe8e6e0, roughness: 0.20, metalness: 0.12, clearcoat: 0.28,
    emissive: 0xffc864, emissiveMap: windowEmissiveMaskTex, emissiveIntensity: 0.0, envMapIntensity: 0.34,
  });
  bank.coolWindowLit = new THREE.MeshPhysicalMaterial({
    map: thaiWindowPhotoTexB, color: 0xe8e6e0, roughness: 0.20, metalness: 0.12, clearcoat: 0.28,
    emissive: 0xcbe8ff, emissiveMap: windowEmissiveMaskTex, emissiveIntensity: 0.0, envMapIntensity: 0.34,
  });

  bank.emissiveList.push(
    { mat: bank.warmWindowLit, day: 0.0, night: 1.05 },
    { mat: bank.coolWindowLit, day: 0.0, night: 0.82 },
    { mat: bank.lampGlow, day: 0.25, night: 3.20 },
    shopGen,
    shopPharm,
    shopPharmModern,
    shopBakery,
    shopCrockery,
    shopClinic,
    shopPaint,
    shopAtm,
    { mat: catEyeYellowMat, day: 0.22, night: 2.10 },
    { mat: pharmacyCrossGlow, day: 0.42, night: 2.30 },
    { mat: bergerRainbowMat, day: 0.0, night: 1.35 },
    { mat: beaconRedMat, day: 0.35, night: 3.20 },
    { mat: signalGreenMat, day: 1.40, night: 3.40 },
  );

  // Register all derived-PBR & clearcoat physical materials so Low Smooth stays silky-fast & crystal sharp!
  bank.physicalMaterials = [];
  for (const val of Object.values(bank)) {
    if (val && val.isMaterial && val !== taltolaRoad) {
      if (val.normalMap || val.roughnessMap) {
        bank.pbrMaterials.push({ mat: val, normalMap: val.normalMap, roughnessMap: val.roughnessMap });
      }
      if (val.isMeshPhysicalMaterial && val.clearcoat > 0) {
        bank.physicalMaterials.push({ mat: val, clearcoat: val.clearcoat });
      }
    }
  }

  return bank;
}

/* ============================================================================
 * PHYSICS REGISTRY (WALKABLE RAISED FOOTPATHS + SOLID BUILDING COLLISIONS)
 * ========================================================================== */

function createCorridorPhysics() {
  const circles = [];
  const obbs = [];
  const slabs = [];

  function addCircle(x, z, r, maxH = 12.0) {
    circles.push({ x, z, r, maxH });
  }
  function addOBB(cx, cz, width, depth, rotY = 0, maxH = 24.0) {
    obbs.push({ cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), maxH });
  }
  function addWalkableSlab(cx, cz, width, depth, rotY = 0, topY = FOOTPATH_H) {
    slabs.push({ cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), topY });
  }

  function getGroundHeight(pos) {
    if (!pos) return 0.0;
    if (pos.x < -75 || pos.x > 296 || pos.z < -390 || pos.z > 286) return 0.0;
    let bestY = 0.0;
    for (let i = 0; i < slabs.length; i++) {
      const s = slabs[i];
      const dx = pos.x - s.cx;
      const dz = pos.z - s.cz;
      if (Math.abs(dx) > s.hx + s.hz + 2 || Math.abs(dz) > s.hx + s.hz + 2) continue;
      const lx = dx * s.cos - dz * s.sin;
      const lz = dx * s.sin + dz * s.cos;
      if (Math.abs(lx) <= s.hx + 0.02 && Math.abs(lz) <= s.hz + 0.02) {
        if (s.topY > bestY) bestY = s.topY;
      }
    }
    return bestY;
  }

  function resolveOBB(pos, radius, footY, b) {
    if (footY >= b.maxH) return;
    const dx = pos.x - b.cx;
    const dz = pos.z - b.cz;
    const maxE = b.hx + b.hz + radius + 0.5;
    if (Math.abs(dx) > maxE || Math.abs(dz) > maxE) return;
    let lx = dx * b.cos - dz * b.sin;
    let lz = dx * b.sin + dz * b.cos;
    const clx = THREE.MathUtils.clamp(lx, -b.hx, b.hx);
    const clz = THREE.MathUtils.clamp(lz, -b.hz, b.hz);
    const rx = lx - clx;
    const rz = lz - clz;
    const dSq = rx * rx + rz * rz;
    if (dSq < radius * radius) {
      if (dSq > 1e-8) {
        const d = Math.sqrt(dSq);
        const push = radius - d;
        lx += (rx / d) * push;
        lz += (rz / d) * push;
      } else {
        const px = b.hx - Math.abs(lx);
        const pz = b.hz - Math.abs(lz);
        if (px < pz) lx = lx >= 0 ? (b.hx + radius) : -(b.hx + radius);
        else lz = lz >= 0 ? (b.hz + radius) : -(b.hz + radius);
      }
      pos.x = b.cx + lx * b.cos + lz * b.sin;
      pos.z = b.cz - lx * b.sin + lz * b.cos;
    }
  }

  function applyCollisions(pos, radius = 0.34, footY = 0) {
    if (!pos) return;
    if (pos.x < -75 || pos.x > 296 || pos.z < -390 || pos.z > 286) return;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      if (footY >= c.maxH) continue;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq);
        if (d > 1e-5) {
          pos.x += (dx / d) * (minD - d);
          pos.z += (dz / d) * (minD - d);
        } else {
          pos.x += minD;
        }
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obbs.length; i++) {
        resolveOBB(pos, radius, footY, obbs[i]);
      }
    }
  }

  return { addCircle, addOBB, addWalkableSlab, getGroundHeight, applyCollisions };
}

/* ============================================================================
 * REUSABLE HIGH-DETAIL ROAD, FOOTPATH, SHOP-BUILDING, ALLEY & MOSQUE BUILDERS
 * ========================================================================== */

function addRotBox(parent, size, pos, mat, rotY = 0, opts = {}) {
  const mesh = box(parent, size, pos, mat, opts);
  if (rotY) mesh.rotation.y = rotY;
  return mesh;
}

/**
 * Pure [0..1] full-face UV box for windows, illuminated shopfront showcases & ATM glass panels
 * (avoids world-scale UV tiling/clamping so interior shelves & window frames fill 100% edge-to-edge!).
 */
function addFullUvBox(parent, size, pos, mat) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

/**
 * Shared 2048x2048 Signboard Texture Atlas (4 cols x 8 rows = 32 crisp 512x256 slots per GPU texture).
 * Eliminates ~110+ individual CanvasTexture draw calls across the 3km corridor -> merges ALL signboards
 * into just 3–4 batched draw calls for massive FPS gains on BOTH integrated GPUs and 4K Extreme (RTX 5060)!
 */
function allocSignAtlasSlot(bank, srcCanvas) {
  if (!bank._signAtlases) bank._signAtlases = [];
  // 2 cols x 8 rows = 16 full-width 1024x256 razor-sharp slots per 2048x2048 GPU atlas page!
  const COLS = 2, ROWS = 8, SLOT_W = 1024, SLOT_H = 256, AW = COLS * SLOT_W, AH = ROWS * SLOT_H;
  let page = bank._signAtlases[bank._signAtlases.length - 1];
  if (!page || page.used >= COLS * ROWS) {
    const canvas = document.createElement('canvas');
    canvas.width = AW;
    canvas.height = AH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e242b';
    ctx.fillRect(0, 0, AW, AH);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      color: 0xd8d2c6,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.0,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    bank.emissiveList.push({ mat, day: 0.0, night: 0.92 });
    page = { canvas, ctx, tex, mat, used: 0 };
    bank._signAtlases.push(page);
  }
  const idx = page.used++;
  const col = idx % COLS;
  const row = Math.floor(idx / COLS);
  const px = col * SLOT_W;
  const py = row * SLOT_H;
  page.ctx.drawImage(srcCanvas, px + 2, py + 2, SLOT_W - 4, SLOT_H - 4);
  page.tex.needsUpdate = true;
  const padU = 3 / AW;
  const padV = 3 / AH;
  const u0 = px / AW + padU;
  const u1 = (px + SLOT_W) / AW - padU;
  const v1 = 1.0 - (py / AH + padV);
  const v0 = 1.0 - ((py + SLOT_H) / AH - padV);
  return { mat: page.mat, u0, u1, v0, v1 };
}

function makeAtlasMappedBoxGeo(w, h, d, slot) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const du = slot.u1 - slot.u0;
  const dv = slot.v1 - slot.v0;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, slot.u0 + uv.getX(i) * du, slot.v0 + uv.getY(i) * dv);
  }
  uv.needsUpdate = true;
  return geo;
}

function addSignBox(dynamicG, bank, opts, pos, rotY, w, h) {
  const tmpTex = makeSignTexture(opts);
  const slot = allocSignAtlasSlot(bank, tmpTex.image);
  tmpTex.dispose();
  const grp = new THREE.Group();
  grp.position.set(pos[0], pos[1], pos[2]);
  grp.rotation.y = rotY;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.12), bank.steelDark);
  bezel.castShadow = false;
  const face = new THREE.Mesh(makeAtlasMappedBoxGeo(w, h, 0.145, slot), slot.mat);
  face.castShadow = false;
  face.receiveShadow = true;
  grp.add(bezel, face);
  dynamicG.add(grp);
  return grp;
}

function addBannerBox(dynamicG, bank, opts, pos, rotY, w, h) {
  const tmpTex = makeCustomBannerTexture(opts);
  const slot = allocSignAtlasSlot(bank, tmpTex.image);
  tmpTex.dispose();
  const grp = new THREE.Group();
  grp.position.set(pos[0], pos[1], pos[2]);
  grp.rotation.y = rotY;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.12), bank.steelDark);
  bezel.castShadow = false;
  const face = new THREE.Mesh(makeAtlasMappedBoxGeo(w, h, 0.145, slot), slot.mat);
  face.castShadow = false;
  face.receiveShadow = true;
  grp.add(bezel, face);
  dynamicG.add(grp);
  return grp;
}

/**
 * Authentic Bangladeshi Horizontal Projecting Shop Lightbox (`bKash`, `নগদ`, `ফার্মেসি`, `পেইন্টস · BERGER`)
 * proportioned cleanly to the 1024x256 signboard atlas so text stays razor-sharp with ZERO distortion!
 */
function addShopBladeSign(staticG, dynamicG, bank, {
  title, sub = '', bg = '#e11d48', fg = '#ffffff', accent = '#fef08a',
  x, y, z, rotY,
}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  staticG.add(g);
  // Wall-bolted dark steel anchor plate + twin horizontal mounting arms so blade signs never look floating!
  box(g, [0.10, 0.64, 0.06], [0, 0, 0.02], bank.steelDark, { castShadow: false });
  box(g, [0.055, 0.055, 0.98], [0, 0.24, 0.49], bank.steelDark, { castShadow: false });
  box(g, [0.055, 0.055, 0.98], [0, -0.24, 0.49], bank.steelDark, { castShadow: false });

  const tmpTex = makeCustomBannerTexture({
    title, subtitle: sub, bg, fg, subFg: accent, border: '#ffffff', width: 640, height: 220,
  });
  const slot = allocSignAtlasSlot(bank, tmpTex.image);
  tmpTex.dispose();
  const board = new THREE.Mesh(makeAtlasMappedBoxGeo(0.10, 0.56, 0.92, slot), slot.mat);
  board.position.set(x + Math.sin(rotY) * 0.62, y, z + Math.cos(rotY) * 0.62);
  board.rotation.y = rotY;
  board.castShadow = false;
  board.receiveShadow = true;
  dynamicG.add(board);
}

/**
 * Crisp White Painted Asphalt Directional Arrow (`straight`, `left`, `right`).
 */
function addPaintedRoadArrow(staticG, bank, cx, cz, yaw, dir = 'straight') {
  const g = new THREE.Group();
  g.position.set(cx, 0.012, cz);
  g.rotation.y = yaw;
  staticG.add(g);
  box(g, [0.24, 0.010, 2.35], [0, 0, 0], bank.roadLineWhite, { castShadow: false });
  const tipL = box(g, [0.22, 0.010, 0.92], [-0.28, 0, 1.05], bank.roadLineWhite, { castShadow: false });
  tipL.rotation.y = -0.68;
  const tipR = box(g, [0.22, 0.010, 0.92], [0.28, 0, 1.05], bank.roadLineWhite, { castShadow: false });
  tipR.rotation.y = 0.68;
  if (dir === 'left' || dir === 'right') {
    const s = dir === 'left' ? 1 : -1;
    box(g, [0.85, 0.010, 0.22], [s * 0.42, 0, 0.25], bank.roadLineWhite, { castShadow: false });
    const h1 = box(g, [0.20, 0.010, 0.58], [s * 0.82, 0, 0.44], bank.roadLineWhite, { castShadow: false });
    h1.rotation.y = s * 0.75;
    const h2 = box(g, [0.20, 0.010, 0.58], [s * 0.82, 0, 0.06], bank.roadLineWhite, { castShadow: false });
    h2.rotation.y = -s * 0.75;
  }
}

/**
 * Chamfered Rounded Yellow-Black KCC Median Bullnose + Reflective Hazard Bollard at every median U-turn / junction break!
 */
function addMedianBullnose(staticG, highDetailG, bank, x, z) {
  cylinder(staticG, 0.43, 0.45, 0.24, [x, 0.12, z], bank.curbYellowBlack, 10);
  cylinder(staticG, 0.37, 0.38, 0.045, [x, 0.255, z], bank.concrete, 10);
  if (highDetailG) {
    cylinder(highDetailG, 0.055, 0.065, 0.92, [x, 0.70, z], bank.curbYellowBlack, 8);
    const topGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.14, 8), bank.catEyeYellow);
    topGlow.position.set(x, 1.12, z);
    highDetailG.add(topGlow);
  }
}

/**
 * Authentic Bangladeshi Roadside Tea Stall (`চা-নাস্তার টং`) tucked cleanly on outer shopfront veranda
 * (wooden tea counter, steaming kettle, colorful biscuit jars & wooden customer bench — ZERO road blocking!).
 */
function addRoadsideTeaStall(highDetailG, bank, { cx, cz, rotY }) {
  if (!highDetailG) return;
  const g = new THREE.Group();
  g.position.set(cx, FOOTPATH_H, cz);
  g.rotation.y = rotY;
  highDetailG.add(g);
  box(g, [1.65, 0.92, 0.58], [0, 0.46, 0], bank.teakWood);
  box(g, [1.72, 0.07, 0.66], [0, 0.94, 0], bank.marbleWhite, { castShadow: false });
  cylinder(g, 0.11, 0.13, 0.22, [-0.42, 1.09, 0.04], bank.aluminum, 8);
  for (const [jx, mat] of [[0.08, bank.flowerRed], [0.34, bank.marigold], [0.58, bank.awningGreen]]) {
    cylinder(g, 0.08, 0.08, 0.26, [jx, 1.11, 0.08], bank.glassCurtain, 8);
    cylinder(g, 0.085, 0.085, 0.05, [jx, 1.25, 0.08], mat, 8);
  }
  box(g, [1.55, 0.07, 0.36], [2.05, 0.44, -0.05], bank.teakWood);
  box(g, [0.08, 0.44, 0.32], [1.42, 0.22, -0.05], bank.teakWood);
  box(g, [0.08, 0.44, 0.32], [2.68, 0.22, -0.05], bank.teakWood);
  // Classic colorful Bangladeshi roadside tea-stall plastic stools tucked neatly beside the bench!
  for (const [sx, sz, mat] of [[-1.18, 0.12, bank.awningRed], [-1.62, -0.04, bank.awningBlue]]) {
    cylinder(g, 0.15, 0.17, 0.04, [sx, 0.44, sz], mat, 8);
    cylinder(g, 0.024, 0.024, 0.42, [sx - 0.10, 0.21, sz - 0.08], mat, 5);
    cylinder(g, 0.024, 0.024, 0.42, [sx + 0.10, 0.21, sz - 0.08], mat, 5);
    cylinder(g, 0.024, 0.024, 0.42, [sx, 0.21, sz + 0.11], mat, 5);
  }
}

function addFallenPetalsPatch(highDetailG, bank, x, z, radius = 3.2, y = 0.0115, rotY = 0) {
  if (!highDetailG || !bank.fallenPetals) return;
  const msh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), bank.fallenPetals);
  msh.rotation.x = -Math.PI * 0.5;
  msh.rotation.z = rotY;
  msh.position.set(x, y, z);
  msh.receiveShadow = true;
  highDetailG.add(msh);
}

function addNightLightPool(dynamicG, bank, x, z, radius = 5.4, y = 0.014) {
  if (!dynamicG || !bank.nightLightPool) return;
  const msh = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), bank.nightLightPool);
  msh.rotation.x = -Math.PI * 0.5;
  msh.position.set(x, y, z);
  dynamicG.add(msh);
}

/**
 * Crossed-plane soft warm atmospheric halo centered on a streetlamp or lantern at Sunset & Night (1 merged draw call!).
 */
function addLampHalo(dynamicG, bank, x, y, z, size = 1.65) {
  if (!dynamicG || !bank.lampHalo) return;
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(size, size), bank.lampHalo);
  p1.position.set(x, y, z);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(size, size), bank.lampHalo);
  p2.position.set(x, y, z);
  p2.rotation.y = Math.PI * 0.5;
  dynamicG.add(p1, p2);
}

/**
 * Authentic Khulna Rooftop Red-and-White Cellular Telecom Lattice Mast + 4G Sector Panels + Solar Panel Array (`highDetailG`!).
 */
function addRooftopTelecomMast(highDetailG, dynamicG, bank, x, yBase, z) {
  if (!highDetailG) return;
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  highDetailG.add(g);
  const h = 11.5;
  const w0 = 0.72, w1 = 0.34;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  // 4 tapered alternating red & white steel lattice legs + horizontal braces
  for (let seg = 0; seg < 5; seg++) {
    const t0 = seg / 5, t1 = (seg + 1) / 5;
    const y0 = t0 * h, y1 = t1 * h;
    const r0 = w0 + (w1 - w0) * t0;
    const r1 = w0 + (w1 - w0) * t1;
    const mat = seg % 2 === 0 ? bank.poleSafetyRed : bank.marbleWhite;
    for (let c = 0; c < 4; c++) {
      const [cx, cz] = corners[c];
      const [nx, nz] = corners[(c + 1) % 4];
      rodBetween(g, [cx * r0, y0, cz * r0], [cx * r1, y1, cz * r1], 0.036, mat, 5);
      rodBetween(g, [cx * r1, y1, cz * r1], [nx * r1, y1, nz * r1], 0.024, mat, 4);
      rodBetween(g, [cx * r0, y0, cz * r0], [nx * r1, y1, nz * r1], 0.018, mat, 4);
    }
  }
  // 3 vertical white 4G/5G cellular sector antenna panels + microwave drum dish
  for (let a = 0; a < 3; a++) {
    const ang = (a / 3) * Math.PI * 2 + 0.4;
    const px = Math.cos(ang) * 0.56, pz = Math.sin(ang) * 0.56;
    addRotBox(g, [0.24, 1.45, 0.14], [px, h - 1.1, pz], bank.marbleWhite, -ang, { castShadow: false });
  }
  const mw = cylinder(g, 0.32, 0.32, 0.14, [0.52, h - 2.8, 0.0], bank.marbleWhite, 10);
  mw.rotation.z = Math.PI * 0.5;
  // Lightning rod + glowing red aviation warning beacon on top!
  cylinder(g, 0.018, 0.025, 1.4, [0, h + 0.7, 0], bank.aluminum, 5);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bank.beaconRed);
  beacon.position.set(x, yBase + h + 1.42, z);
  dynamicG.add(beacon);
  // Adjacent angled rooftop solar panel pair
  for (const sx of [-2.4, -1.1]) {
    const sp = box(g, [1.10, 0.05, 1.75], [sx, 0.65, 1.4], bank.solarPanel, { castShadow: false });
    sp.rotation.x = 0.36;
    cylinder(g, 0.025, 0.025, 0.65, [sx, 0.32, 1.4], bank.aluminum, 5);
  }
}

/**
 * Crisp Khulna City Corporation Blue-and-White Corner Street-Name Signpost (`খানজাহান আলী রোড` / `৩৩ হাজী মহসিন রোড`).
 */
function addKccStreetNamePost(staticG, dynamicG, bank, x, z, rotY, titleBn, subEn) {
  cylinder(staticG, 0.042, 0.052, 3.15, [x, 1.575, z], bank.aluminum, 7);
  cylinder(staticG, 0.11, 0.13, 0.24, [x, 0.12, z], bank.concrete, 7);
  addBannerBox(
    dynamicG, bank,
    { title: titleBn, subtitle: subEn, bg: '#1e3a8a', fg: '#ffffff', subFg: '#fde047', border: '#ffffff', width: 512, height: 148 },
    [x, 2.95, z], rotY, 1.75, 0.48,
  );
}

/**
 * Authentic Khulna Metropolitan Police (KMP) Galvanized Cantilever Overhead Traffic Signal Mast
 * with 3-lens hooded LED signal head (Red/Amber/Green), digital countdown box & night glow halo!
 */
function addKmpTrafficSignalMast(staticG, dynamicG, highDetailG, bank, phys, { x, z, rotY = 0, armLen = 4.6, armDir = 1 }) {
  phys.addCircle(x, z, 0.24, 6.2);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  staticG.add(g);
  const dg = new THREE.Group();
  dg.position.set(x, 0, z);
  dg.rotation.y = rotY;
  dynamicG.add(dg);
  // Concrete plinth + galvanized octagonal mast + curved cantilever overhead arm
  box(g, [0.58, 0.48, 0.58], [0, 0.24, 0], bank.curbYellowBlack, { castShadow: false });
  cylinder(g, 0.10, 0.14, 6.1, [0, 3.05, 0], bank.aluminum, 8);
  rodBetween(g, [0, 5.55, 0], [armDir * armLen * 0.55, 5.92, 0], 0.062, bank.aluminum, 6);
  rodBetween(g, [armDir * armLen * 0.55, 5.92, 0], [armDir * armLen, 5.92, 0], 0.052, bank.aluminum, 6);
  // Dark weatherproof double-sided signal housing + 3 sun-hooded LED lenses facing BOTH incoming directions (+Z & -Z)!
  const hx = armDir * armLen * 0.78;
  box(g, [0.46, 1.32, 0.38], [hx, 5.52, 0], bank.steelDark);
  for (const dirZ of [1, -1]) {
    for (const [ly, mat] of [[5.90, bank.signalRed], [5.52, bank.signalAmber], [5.14, bank.signalGreen]]) {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 12), mat);
      lens.rotation.x = Math.PI * 0.5;
      lens.position.set(hx, ly, dirZ * 0.20);
      dg.add(lens);
      box(g, [0.28, 0.04, 0.18], [hx, ly + 0.125, dirZ * 0.26], bank.steelDark, { castShadow: false });
    }
    if (bank.greenHalo) {
      const gh = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.55), bank.greenHalo);
      gh.position.set(hx, 5.14, dirZ * 0.30);
      dg.add(gh);
    }
  }
  if (highDetailG) {
    const hg = new THREE.Group();
    hg.position.set(x, 0, z);
    hg.rotation.y = rotY;
    highDetailG.add(hg);
    box(hg, [0.48, 0.92, 0.34], [-armDir * 0.36, 1.15, 0], bank.transformerSteel);
    box(hg, [0.50, 0.10, 0.36], [-armDir * 0.36, 1.62, 0], bank.steelDark, { castShadow: false });
  }
}

/**
 * 5-bar Yellow Thermoplastic Highway Speed-Calming Rumble Strips before zebra crosswalks & junctions!
 */
function addYellowRumbleStrips(staticG, bank, cx, cz, yaw, roadWidth = 6.2) {
  const g = new THREE.Group();
  g.position.set(cx, 0.0125, cz);
  g.rotation.y = yaw;
  staticG.add(g);
  for (let i = -2; i <= 2; i++) {
    box(g, [roadWidth, 0.014, 0.18], [0, 0, i * 0.52], bank.rumbleYellow, { castShadow: false });
  }
}

/**
 * Authentic Khulna Roadside Green Coconut & Fruit Umbrella Stall (`ডাবের দোকান` — ZERO cartoon NPCs!)
 * with red-and-white striped octagonal umbrella, wooden stand & glossy green coconut pyramid (`highDetailG`!).
 */
function addCoconutUmbrellaStall(highDetailG, bank, { cx, cz, rotY = 0 }) {
  if (!highDetailG) return;
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  highDetailG.add(g);
  // Wooden stall stand + corner framing + tabletop
  box(g, [1.65, 0.86, 0.92], [0, 0.43, 0], bank.teakWood);
  for (const sx of [-0.80, 0.80]) {
    box(g, [0.06, 0.88, 0.96], [sx, 0.44, 0], bank.steelDark, { castShadow: false });
  }
  box(g, [1.78, 0.06, 1.04], [0, 0.88, 0], bank.creamWall, { castShadow: false });
  // Pyramid of natural 3D green coconuts (`ডাব`) stacked neatly on wooden stall!
  const cocoPts = [
    [-0.48, 0.99, -0.20], [-0.22, 0.99, -0.22], [0.04, 0.99, -0.20], [0.32, 0.99, -0.18],
    [-0.36, 0.99, 0.12], [-0.10, 0.99, 0.14], [0.18, 0.99, 0.12], [0.46, 0.99, 0.10],
    [-0.34, 1.16, -0.05], [-0.08, 1.16, -0.04], [0.18, 1.16, -0.05], [-0.18, 1.32, -0.04],
  ];
  for (const [ox, oy, oz] of cocoPts) {
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.102, 7, 6), bank.coconutGreen);
    coco.scale.set(1.0, 1.16, 1.0);
    coco.position.set(ox, oy, oz);
    g.add(coco);
  }
  // Yellow banana bunch & woven basket beside coconuts
  box(g, [0.42, 0.24, 0.34], [0.56, 1.02, -0.18], bank.marigold, { castShadow: false });
  // Weathered striped red-and-cream Khulna roadside shade umbrella (`ছাতা`) rising over the stall!
  cylinder(g, 0.028, 0.032, 2.55, [0, 1.32, -0.08], bank.aluminum, 7);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const panel = new THREE.Mesh(
      new THREE.ConeGeometry(1.38, 0.44, 1, 1, true, a, Math.PI * 0.25),
      i % 2 === 0 ? bank.awningRed : bank.creamWall,
    );
    panel.position.set(0, 2.52, -0.08);
    panel.material.side = THREE.DoubleSide;
    g.add(panel);
  }
}

/**
 * Sleek Landscape Backlit KCC Municipal Citylight Display Kiosk (`খুলনা সিটি কর্পোরেশন · সবুজ খুলনা`)
 * matched cleanly to the 4:1 landscape signboard atlas so Bengali typography stays razor-sharp with ZERO squish!
 */
function addKccCitylightKiosk(staticG, dynamicG, bank, { cx, cz, rotY = 0 }) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);
  box(g, [1.96, 0.24, 0.38], [0, 0.12, 0], bank.darkConcrete, { castShadow: false });
  cylinder(g, 0.055, 0.065, 1.15, [-0.74, 0.72, 0], bank.steelDark, 8);
  cylinder(g, 0.055, 0.065, 1.15, [0.74, 0.72, 0], bank.steelDark, 8);
  box(g, [2.12, 0.96, 0.18], [0, 1.66, 0], bank.steelDark);
  addBannerBox(
    dynamicG, bank,
    {
      topTag: 'খুলনা সিটি কর্পোরেশন · KCC',
      title: 'পরিচ্ছন্ন খুলনা · সবুজ শহর',
      subtitle: 'নির্দিষ্ট স্থানে ময়লা ফেলুন · পরিবেশ সুন্দর রাখুন',
      bg: '#065f46', headerBg: '#044232', fg: '#ffffff', subFg: '#fde047', border: '#ffffff', width: 640, height: 220,
    },
    [cx + Math.sin(rotY) * 0.05, 1.66, cz + Math.cos(rotY) * 0.05], rotY, 1.98, 0.84,
  );
}

function addKccPedestrianGuardrail(highDetailG, bank, x0, z0, x1, z1) {
  if (!highDetailG) return;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  if (len < 1.2) return;
  const mx = (x0 + x1) * 0.5;
  const mz = (z0 + z1) * 0.5;
  const yaw = Math.atan2(dx, dz);
  const y0 = FOOTPATH_H;
  addRotBox(highDetailG, [0.055, 0.055, len], [mx, y0 + 0.96, mz], bank.mosqueGreen, yaw, { castShadow: false });
  addRotBox(highDetailG, [0.045, 0.045, len], [mx, y0 + 0.52, mz], bank.marbleWhite, yaw, { castShadow: false });
  const posts = Math.max(2, Math.round(len / 1.8));
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    cylinder(highDetailG, 0.032, 0.036, 0.98, [x0 + dx * t, y0 + 0.49, z0 + dz * t], bank.mosqueGreen, 6);
  }
}

/**
 * Weathered KCC / WZPDCL Roadside Electric Feeder Pillar Box & Round Cast-Iron Footpath Manhole
 * tucked neatly along utility pole edges (`highDetailG` — 0 cost on Low Smooth!).
 */
function addRoadsideUtilityBoxAndManhole(highDetailG, bank, x, z, rotY) {
  if (!highDetailG) return;
  const g = new THREE.Group();
  g.position.set(x, FOOTPATH_H, z);
  g.rotation.y = rotY;
  highDetailG.add(g);
  box(g, [0.76, 0.22, 0.54], [0, 0.11, 0], bank.concrete, { castShadow: false });
  box(g, [0.68, 1.08, 0.44], [0, 0.76, 0], bank.transformerSteel);
  box(g, [0.74, 0.08, 0.50], [0, 1.32, 0], bank.slateTrim, { castShadow: false });
  // Yellow lightning danger sticker
  box(g, [0.16, 0.16, 0.02], [0, 0.92, 0.23], bank.catEyeYellow, { castShadow: false });
  // Round cast-iron KCC manhole cover flush on nearby footpath
  cylinder(highDetailG, 0.34, 0.34, 0.025, [x + Math.cos(rotY) * 1.4, FOOTPATH_H + 0.012, z - Math.sin(rotY) * 1.4], bank.drainGrate, 12);
}

/**
 * Authentic KCC Covered Passenger Waiting Shed (`কবরখানা মোড় যাত্রী ছাউনি`) with curved corrugated roof,
 * green-and-white Khulna City Corporation back panel & passenger bench!
 */
function addKccWaitingShed(staticG, dynamicG, bank, phys, { cx, cz, rotY }) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  box(g, [5.8, 0.20, 2.4], [0, 0.10, 0], bank.concrete, { castShadow: false });
  box(g, [5.4, 2.45, 0.14], [0, 1.42, -0.92], bank.mosqueGreen);
  box(g, [5.4, 0.42, 0.16], [0, 2.45, -0.90], bank.marbleWhite);
  for (const px of [-2.55, 0, 2.55]) {
    cylinder(g, 0.055, 0.065, 2.55, [px, 1.45, 0.85], bank.aluminum, 8);
  }
  const roof = box(g, [6.2, 0.12, 2.75], [0, 2.78, 0.05], bank.corrugatedTin);
  roof.rotation.x = 0.10;
  // Passenger seating bench
  box(g, [4.6, 0.08, 0.46], [0, 0.58, -0.45], bank.teakWood);
  for (const bx of [-1.9, 0, 1.9]) {
    box(g, [0.10, 0.42, 0.40], [bx, 0.36, -0.45], bank.steelDark);
  }
  addBannerBox(
    dynamicG, bank,
    {
      title: 'কবরখানা মোড় যাত্রী ছাউনি · কেসিসি',
      subtitle: 'KHULNA CITY CORPORATION PASSENGER SHELTER',
      bg: '#065f46', fg: '#ffffff', subFg: '#fde047', border: '#ffffff', width: 640, height: 150,
    },
    [cx + Math.sin(rotY) * 1.05, 2.78, cz + Math.cos(rotY) * 1.05],
    rotY, 4.8, 0.68,
  );
  phys.addOBB(cx, cz, 5.8, 2.2, rotY, 2.8);
}

/**
 * Explicit species-accurate Khulna City botanical tree placer using our 13-species Blender 4.5 library
 * (`raintree`, `neem`, `mango`, `mahogany`, `banyan`, `kadam`, `jackfruit`, `coconut`, `supari`, `debdaru`, `banana`, `papaya`, `krishnachura`).
 */
function addKhulnaTree(bank, species, x, z, targetH = null, seedVal = 801) {
  const spec = KHULNA_TREE_SPECIES[species] || KHULNA_TREE_SPECIES.neem;
  const list = bank.botanicalQueue[species] || bank.botanicalQueue.neem;
  const rotY = ((Math.abs(seedVal) * 1.6180339) % 1) * Math.PI * 2;
  const h = targetH != null ? targetH : (spec.defaultH * (0.90 + ((Math.abs(seedVal) % 17) / 17) * 0.22));
  list.push([x, z, h, rotY, 0.0]);
}

function addRealisticLeafyTree(_staticG, _highDetailG, bank, x, z, scale = 1.0, seedVal = 801) {
  const pool = ['neem', 'mango', 'mahogany', 'kadam', 'raintree', 'jackfruit'];
  const sp = pool[Math.abs(seedVal) % pool.length];
  const baseH = KHULNA_TREE_SPECIES[sp].defaultH;
  addKhulnaTree(bank, sp, x, z, baseH * (0.86 + ((Math.abs(seedVal) % 13) / 13) * 0.20) * scale, seedVal);
}

function addKrishnachuraTree(bank, x, z, scale = 1.0, seedVal = 777) {
  // Street-safe species selector: uses airy Neem/Kadam/Mahogany along KJA Rd where Street View shows green trees
  const sp = seedVal % 2 === 0 ? 'neem' : 'kadam';
  addKhulnaTree(bank, sp, x, z, KHULNA_TREE_SPECIES[sp].defaultH * 0.92 * scale, seedVal);
}

function addCoconutPalm(_staticG, bank, x, z, h = 12.0, seedVal = 905) {
  addKhulnaTree(bank, 'coconut', x, z, h, seedVal);
}

/**
 * Builds a smooth polyline sampler returning { totalLen, sample(s) } where:
 *   ux, uz = forward unit vector; nex, nez = NE normal (right when going NW, left when going SE); yaw = atan2(ux, uz)
 */
function createPolylineSampler(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const totalLen = cum[cum.length - 1];
  function sample(sRaw) {
    const s = THREE.MathUtils.clamp(sRaw, 0, totalLen);
    for (let i = 0; i < cum.length - 1; i++) {
      if (s >= cum[i] && (s <= cum[i + 1] || i === cum.length - 2)) {
        const seg = Math.max(1e-5, cum[i + 1] - cum[i]);
        const t = (s - cum[i]) / seg;
        const dx = pts[i + 1][0] - pts[i][0];
        const dz = pts[i + 1][1] - pts[i][1];
        const x = pts[i][0] + dx * t;
        const z = pts[i][1] + dz * t;
        const ux = dx / seg;
        const uz = dz / seg;
        // NE normal (into Alia Campus)
        const nex = uz;
        const nez = -ux;
        const yaw = Math.atan2(dx, dz);
        return { x, z, ux, uz, nex, nez, yaw };
      }
    }
    return { x: pts[0][0], z: pts[0][1], ux: 1, uz: 0, nex: 0, nez: -1, yaw: Math.PI * 0.5 };
  }
  return { totalLen, sample };
}

/**
 * Adds subtle weathered white dashed lane dividers along divided highway polylines
 * (matches real Khulna N7 Khan Jahan Ali Rd `seg_01_05`..`seg_02_08` — NO bright highway outer edge lines!).
 */
function addHighwayLaneMarkings(staticG, bank, sampler, {
  roadHalfW = 7.0,
  divided = true,
  skipDiscs = [],
} = {}) {
  const isSkipped = (x, z) => {
    for (let i = 0; i < skipDiscs.length; i++) {
      const [sx, sz, sr] = skipDiscs[i];
      if (Math.hypot(x - sx, z - sz) < sr) return true;
    }
    return false;
  };
  // Subtle worn dashed white lane dividers on divided N7 highway only
  for (let s = 18; s < sampler.totalLen - 6; s += 9.5) {
    const p = sampler.sample(s + 2.0);
    if (isSkipped(p.x, p.z)) continue;
    if (divided) {
      for (const side of [-1, 1]) {
        const lx = p.x + p.nex * side * (roadHalfW * 0.50);
        const lz = p.z + p.nez * side * (roadHalfW * 0.50);
        addRotBox(staticG, [0.11, 0.008, 2.8], [lx, 0.0108, lz], bank.roadLineWhite, p.yaw, { castShadow: false });
      }
    }
  }
}

/**
 * Raised KCC Black-and-Yellow Concrete Center Median Divider + Double-Arm Median Streetlamps
 * along Khan Jahan Ali Road (82 -> 88 -> 105 Khan Jahan Ali Rd) with clean U-turn / junction breaks!
 */
function addKjaCenterMedianAndLamps(staticG, dynamicG, highDetailG, bank, phys, sampler, breakDiscs = []) {
  const isBroken = (x, z, pad = 0) => {
    for (let i = 0; i < breakDiscs.length; i++) {
      const [bx, bz, br] = breakDiscs[i];
      if (Math.hypot(x - bx, z - bz) < br + pad) return true;
    }
    return false;
  };

  // Continuous 4.5m median segments (0.86m wide, 0.25m high) with striped hazard curbs & crisp concrete top cap
  const step = 4.5;
  for (let s = 22.0; s < sampler.totalLen - 8.0; s += step) {
    const p = sampler.sample(s + step * 0.5);
    if (isBroken(p.x, p.z, 1.8)) continue;
    addRotBox(staticG, [0.86, 0.24, step + 0.04], [p.x, 0.12, p.z], bank.curbYellowBlack, p.yaw, { castShadow: false, uvScale: 1.8 });
    addRotBox(staticG, [0.76, 0.045, step + 0.04], [p.x, 0.255, p.z], bank.concrete, p.yaw, { castShadow: false });
    phys.addOBB(p.x, p.z, 0.90, step + 0.04, p.yaw, 0.45);
    // Authentic clean concrete KCC center road divider (matches real Street View `seg_01_04`/`seg_02_07` — ZERO fake red bushes in concrete!)
    if (highDetailG) {
      if (Math.floor(s / step) % 2 === 0 && !isBroken(p.x, p.z, 4.0)) {
        // Reflective yellow cat's-eye road studs flanking median curb edge
        for (const side of [-1, 1]) {
          addRotBox(highDetailG, [0.11, 0.032, 0.14], [p.x + p.nex * side * 0.52, 0.022, p.z + p.nez * side * 0.52], bank.catEyeYellow, p.yaw, { castShadow: false });
        }
      }
    }
  }

  // Cast-iron recessed storm-drain curb grates along BOTH highway gutters every 18m (High/4K Exclusive!)
  if (highDetailG) {
    for (let s = 26.0; s < sampler.totalLen - 12.0; s += 18.0) {
      const p = sampler.sample(s);
      if (isBroken(p.x, p.z, 4.5)) continue;
      for (const side of [-1, 1]) {
        const gx = p.x + p.nex * side * 6.55;
        const gz = p.z + p.nez * side * 6.55;
        addRotBox(highDetailG, [0.46, 0.018, 0.86], [gx, 0.014, gz], bank.drainGrate, p.yaw, { castShadow: false });
        addRotBox(highDetailG, [0.34, 0.022, 0.06], [gx, 0.018, gz], bank.steelDark, p.yaw, { castShadow: false });
      }
    }
  }

  // Sleek Gracefully Arched KCC Double-Arm Streetlamps every 34m on concrete median pedestals
  for (let s = 34.0; s < sampler.totalLen - 12.0; s += 34.0) {
    const p = sampler.sample(s);
    if (isBroken(p.x, p.z, 4.5)) continue;
    phys.addCircle(p.x, p.z, 0.24, 7.6);
    cylinder(staticG, 0.18, 0.24, 0.48, [p.x, 0.24, p.z], bank.concrete, 8);
    cylinder(staticG, 0.078, 0.122, 7.45, [p.x, 3.92, p.z], bank.aluminum, 8);
    if (highDetailG) {
      // Dark cast-iron decorative lower pole base sleeve & upper twin-arm collar ring
      cylinder(highDetailG, 0.118, 0.155, 0.92, [p.x, 0.92, p.z], bank.steelDark, 8);
      cylinder(highDetailG, 0.11, 0.11, 0.14, [p.x, 7.12, p.z], bank.steelDark, 8);
    }
    for (const side of [-1, 1]) {
      const p1 = [p.x, 7.12, p.z];
      const p2 = [p.x + p.nex * side * 0.40, 7.62, p.z + p.nez * side * 0.40];
      const p3 = [p.x + p.nex * side * 0.88, 7.88, p.z + p.nez * side * 0.88];
      const ax = p.x + p.nex * side * 1.28;
      const az = p.z + p.nez * side * 1.28;
      rodBetween(staticG, p1, p2, 0.034, bank.aluminum, 6);
      rodBetween(staticG, p2, p3, 0.030, bank.aluminum, 6);
      rodBetween(staticG, p3, [ax, 7.84, az], 0.026, bank.aluminum, 6);
      addRotBox(staticG, [0.50, 0.09, 0.22], [ax, 7.86, az], bank.steelDark, p.yaw, { castShadow: false });
      addRotBox(dynamicG, [0.38, 0.045, 0.16], [ax, 7.80, az], bank.lampGlow, p.yaw, { castShadow: false });
      addLampHalo(dynamicG, bank, ax, 7.72, az, 1.85);
      addNightLightPool(dynamicG, bank, p.x + p.nex * side * 3.1, p.z + p.nez * side * 3.1, 5.8, 0.015);
    }
  }
}

function addPitchRoadAlongPolyline(staticG, pts, roadHalfW, mat, yTop = 0.002) {
  if (!pts || pts.length < 2) return;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i < pts.length; i++) {
    const [x, z] = pts[i];
    let nx = 0;
    let nz = 0;
    if (i > 0) {
      const dx = x - pts[i - 1][0];
      const dz = z - pts[i - 1][1];
      const l = Math.hypot(dx, dz) || 1;
      nx += -dz / l;
      nz += dx / l;
    }
    if (i < pts.length - 1) {
      const dx = pts[i + 1][0] - x;
      const dz = pts[i + 1][1] - z;
      const l = Math.hypot(dx, dz) || 1;
      nx += -dz / l;
      nz += dx / l;
    }
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl;
    nz /= nl;
    const lx = x - nx * roadHalfW;
    const lz = z - nz * roadHalfW;
    const rx = x + nx * roadHalfW;
    const rz = z + nz * roadHalfW;
    positions.push(lx, yTop, lz, rx, yTop, rz);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(lx / 3.8, lz / 3.8, rx / 3.8, rz / 3.8);
    if (i > 0) {
      const b = (i - 1) * 2;
      indices.push(b, b + 1, b + 3, b, b + 3, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  staticG.add(mesh);
}

function addSidewalkAlongPolyline(staticG, bank, phys, pts, roadHalfW, sideSign, {
  walkWidth = 1.75,
  curbMat = bank.plainConcreteCurb,
  walkMat = null,
  clearanceDiscs = [],
} = {}) {
  const slabMat = walkMat || bank.footpath;
  const offset = roadHalfW + walkWidth * 0.5 + 0.08;
  const curbOffset = roadHalfW + 0.10;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.5) continue;
    const yaw = Math.atan2(dx, dz);
    const perpX = dz / segLen;
    const perpZ = -dx / segLen;

    const steps = Math.max(1, Math.ceil(segLen / 1.8));
    const stepLen = segLen / steps;
    for (let s = 0; s < steps; s++) {
      const t0 = s / steps;
      const t1 = (s + 1) / steps;
      const tm = (s + 0.5) / steps;
      const mx = x0 + dx * tm;
      const mz = z0 + dz * tm;
      const sx = mx + perpX * sideSign * offset;
      const sz = mz + perpZ * sideSign * offset;

      let blocked = false;
      for (const tc of [t0, tm, t1]) {
        const px = x0 + dx * tc;
        const pz = z0 + dz * tc;
        for (const testOff of [curbOffset, offset, roadHalfW + 0.08 + walkWidth]) {
          const tx = px + perpX * sideSign * testOff;
          const tz = pz + perpZ * sideSign * testOff;
          for (const [jx, jz, jr] of clearanceDiscs) {
            if (Math.hypot(tx - jx, tz - jz) < jr) {
              blocked = true;
              break;
            }
          }
          if (blocked) break;
        }
        if (blocked) break;
      }
      if (blocked) continue;

      const segH = FOOTPATH_H + ((i + s) % 2) * 0.002;
      addRotBox(staticG, [walkWidth, segH, stepLen + 0.16], [sx, segH * 0.5, sz], slabMat, yaw, {
        castShadow: false,
        uvScale: 2.2,
      });
      phys.addWalkableSlab(
        sx - perpX * sideSign * 0.045,
        sz - perpZ * sideSign * 0.045,
        walkWidth + 0.11,
        stepLen + 0.16,
        yaw,
        FOOTPATH_H,
      );
      addRotBox(
        staticG,
        [0.22, segH + 0.02, stepLen + 0.18],
        [mx + perpX * sideSign * curbOffset, (segH + 0.02) * 0.5, mz + perpZ * sideSign * curbOffset],
        curbMat,
        yaw,
        { castShadow: false, uvScale: 2.2 },
      );
    }
  }
}

function addZebraCrosswalk(parent, bank, cx, cz, yaw, roadWidth = 7.6) {
  const grp = new THREE.Group();
  grp.position.set(cx, 0.012, cz);
  grp.rotation.y = yaw;
  const count = Math.floor(roadWidth / 0.88);
  const start = -((count - 1) * 0.88) * 0.5;
  for (let i = 0; i < count; i++) {
    box(grp, [0.42, 0.012, 2.15], [start + i * 0.88, 0, 0], bank.roadLineWhite, { castShadow: false });
  }
  parent.add(grp);
}

function addStreetLamp(staticG, dynamicG, bank, phys, x, z, rotY = 0) {
  phys.addCircle(x, z, 0.20, 7.0);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  cylinder(g, 0.085, 0.13, 6.8, [0, 3.4, 0], bank.aluminum, 8);
  cylinder(g, 0.18, 0.22, 0.30, [0, 0.15, 0], bank.darkConcrete, 8);
  box(g, [1.35, 0.06, 0.08], [0.68, 6.68, 0], bank.aluminum);
  box(g, [0.42, 0.09, 0.18], [1.30, 6.74, 0], bank.steelDark);
  staticG.add(g);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.14), bank.lampGlow);
  bulb.position.set(x + Math.cos(rotY) * 1.30, 6.68, z - Math.sin(rotY) * 1.30);
  bulb.rotation.y = rotY;
  dynamicG.add(bulb);
  addLampHalo(dynamicG, bank, x + Math.cos(rotY) * 1.30, 6.60, z - Math.sin(rotY) * 1.30, 1.55);
}

/**
 * High-Detail Bangladeshi Multi-Story Commercial + Residential Building
 * with ground-floor shops (glass fronts, roller shutters, colorful awnings, backlit Bengali signboards),
 * upper-floor balconies, window chajjas, AC outdoor units, rooftop parapets, mumty & water tanks!
 */
function addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
  cx, cz, rotY = 0, w = 14.5, d = 9.5, floors = 4,
  wallMat, trimMat, accentMat, awningMat, shutterMat,
  showcaseMat = null,
  showOpenBay = false,
  windowMat = null,
  signTitle, signSub, signBg = '#064e3b', upperSign = null,
  seed = 501,
}) {
  const rnd = seeded(seed);
  const gfH = 3.65;
  const flH = 3.0;
  const totalH = FOOTPATH_H + gfH + (floors - 1) * flH;

  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.5);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Ground-floor shop base & REAL 0.42m RECESSED SHADED ARCADE SHOPFRONTS (casts genuine architectural overhang shadows!)
  const gfRecess = 0.42;
  const shopZ = d * 0.5 - gfRecess;
  box(g, [w + 0.35, FOOTPATH_H, d + 0.65], [0, FOOTPATH_H * 0.5, 0.2], bank.concrete, { castShadow: false });
  // Recessed ground-floor rear wall core + deep concrete overhang fascia beam above shopfronts
  box(g, [w, gfH, d - gfRecess], [0, FOOTPATH_H + gfH * 0.5, -gfRecess * 0.5], wallMat, { uvScale: 2.8 });
  box(g, [w + 0.06, 0.88, gfRecess + 0.14], [0, FOOTPATH_H + gfH - 0.44, d * 0.5 - gfRecess * 0.5], wallMat);
  // Shaded arcade ceiling soffit beneath overhanging beam
  box(g, [w - 0.1, 0.08, gfRecess + 0.06], [0, FOOTPATH_H + 2.76, d * 0.5 - gfRecess * 0.5], bank.verandaShadow, { castShadow: false });

  const shopBays = Math.max(2, Math.floor(w / 3.4));
  const bayW = (w - 0.6) / shopBays;
  const sMat = shutterMat || bank.shutterGrey;
  const autoShopShowcase = (() => {
    if (showcaseMat) return showcaseMat;
    const t = `${signTitle || ''} ${signSub || ''}`;
    if (/ফার্মেসি|মেডিকেল|হোমিও|ডেন্টাল|ডায়াগনস্টিক|ক্লিনিক/i.test(t)) return bank.shopShowcasePharmacyModern;
    if (/কনফেকশনারি|বেকারি|সুপার|ডিপার্টমেন্টাল|গ্রোসারি|মিষ্টান্ন|নাস্তা/i.test(t)) return bank.shopShowcaseBakery;
    if (/হার্ডওয়্যার|টাইলস|গ্লাস|স্টীল|ইলেকট্রিক|টেইলার্স|মোটরস|পার্টস/i.test(t)) return bank.shopShowcaseCrockery;
    if (/অপটিক্যাল|মোবাইল|ইলেকট্রনিক্স|কসমেটিক্স|ফ্যাশন|সেলুন|ব্যাংক/i.test(t)) return bank.shopShowcaseClinic;
    if (/বই|লাইব্রেরি|স্টেশনারি|একাডেমী|কম্পিউটার|কোচিং/i.test(t)) return bank.shopShowcaseGeneral;
    const pool = [bank.shopShowcaseBakery, bank.shopShowcaseCrockery, bank.shopShowcaseClinic, bank.shopShowcaseGeneral, bank.shopShowcasePharmacyModern];
    return pool[Math.abs(seed) % pool.length];
  })();
  const glassFrontMat = autoShopShowcase;
  for (let i = 0; i < shopBays; i++) {
    const bx = -(w - 0.6) * 0.5 + (i + 0.5) * bayW;
    const isGlassBay = Boolean(showOpenBay || showcaseMat) && i === Math.floor(shopBays * 0.5);
    // Thick concrete structural arcade column framing each recessed shop bay!
    box(g, [0.34, gfH, gfRecess + 0.24], [bx - bayW * 0.5, FOOTPATH_H + gfH * 0.5, d * 0.5 - gfRecess * 0.42], trimMat);
    if (isGlassBay) {
      // Recessed Photographic Shopfront Showcase tucked inside the 0.42m shaded concrete arcade + entrance welcome mat!
      box(g, [bayW - 0.28, 0.14, 0.48], [bx, FOOTPATH_H + 0.07, shopZ + 0.24], bank.marbleWhite, { castShadow: false });
      box(g, [Math.min(1.35, bayW * 0.52), 0.018, 0.42], [bx, FOOTPATH_H + 0.15, shopZ + 0.34], bank.darkConcrete, { castShadow: false });
      box(g, [bayW - 0.30, 0.24, 0.18], [bx, FOOTPATH_H + 0.14, shopZ + 0.06], accentMat);
      addFullUvBox(dg, [bayW - 0.34, 2.38, 0.12], [bx, FOOTPATH_H + 1.46, shopZ + 0.05], glassFrontMat);
      box(g, [bayW - 0.28, 0.08, 0.22], [bx, FOOTPATH_H + 2.68, shopZ + 0.06], bank.aluminum);
      box(dg, [bayW * 0.60, 0.04, 0.06], [bx, FOOTPATH_H + 2.68, shopZ + 0.24], bank.lampGlow, { castShadow: false });
      // Folded wrought-iron collapsible security gate (`কলাপসিবল গেট`) neatly retracted against left shop jamb!
      for (let cg = 0; cg < 4; cg++) {
        box(g, [0.025, 2.38, 0.06], [bx - (bayW - 0.36) * 0.5 + 0.06 + cg * 0.065, FOOTPATH_H + 1.36, shopZ + 0.16], bank.steelDark, { castShadow: false });
      }
      // Authentic Bangladeshi hanging colorful foil sachet packet strips (`শ্যাম্পু/চিপস মালা`) on right shopfront jamb!
      const stripCols = [bank.awningRed, bank.marigold, bank.awningGreen, bank.awningOrange];
      for (let ps = 0; ps < 5; ps++) {
        box(g, [0.11, 0.14, 0.03], [bx + (bayW - 0.38) * 0.5 - 0.14, FOOTPATH_H + 2.34 - ps * 0.18, shopZ + 0.20], stripCols[(ps + seed) % stripCols.length], { castShadow: false });
      }
    } else {
      // Recessed Real-PBR Corrugated Roller Shutter Shop Bay with steel drum hood, bottom lock-bar & overhead arcade bulkhead lamp!
      box(g, [bayW - 0.30, 2.55, 0.12], [bx, FOOTPATH_H + 1.32, shopZ + 0.05], sMat);
      box(g, [bayW - 0.24, 0.22, 0.26], [bx, FOOTPATH_H + 2.66, shopZ + 0.10], bank.steelDark);
      box(g, [bayW - 0.28, 0.07, 0.14], [bx, FOOTPATH_H + 0.08, shopZ + 0.07], bank.steelDark);
      box(g, [0.16, 0.16, 0.06], [bx, FOOTPATH_H + 0.24, shopZ + 0.11], bank.aluminum);
      if (i % 2 === 0) {
        box(g, [0.22, 0.06, 0.14], [bx, FOOTPATH_H + 2.71, shopZ + 0.30], bank.steelDark, { castShadow: false });
        box(dg, [0.16, 0.03, 0.10], [bx, FOOTPATH_H + 2.68, shopZ + 0.30], bank.lampGlow, { castShadow: false });
      }
    }
  }
  box(g, [0.34, gfH, gfRecess + 0.24], [(w - 0.6) * 0.5, FOOTPATH_H + gfH * 0.5, d * 0.5 - gfRecess * 0.42], trimMat);

  // Slanted Shopfront Awning Canopy (skip bright rolled fabric tube on corrugated-tin shops for authentic raw Khulna look!)
  const awning = box(g, [w + 0.25, 0.10, 1.28], [0, FOOTPATH_H + 2.84, d * 0.5 + 0.52], awningMat || bank.corrugatedTin);
  awning.rotation.x = 0.15;
  if (awningMat && awningMat !== bank.corrugatedTin) {
    const tarpRoll = cylinder(g, 0.068, 0.068, w - 0.4, [0, FOOTPATH_H + 2.68, d * 0.5 + 1.08], seed % 2 === 0 ? bank.blueTarp : bank.awningGreen, 8);
    tarpRoll.rotation.z = Math.PI * 0.5;
  }
  for (const sx of [-w * 0.44, 0, w * 0.44]) {
    rodBetween(g, [sx, FOOTPATH_H + 2.74, d * 0.5 + 1.05], [sx, FOOTPATH_H + 2.22, d * 0.5 + 0.04], 0.024, bank.steelDark, 4);
  }
  box(g, [w + 0.45, 0.24, d + 0.45], [0, FOOTPATH_H + gfH + 0.12, 0], trimMat);
  // Signature Bangladeshi grey vertical PVC rainwater downpipe running down right façade corner with steel clamp rings!
  cylinder(g, 0.055, 0.055, totalH - 0.35, [w * 0.5 - 0.16, 0.35 + (totalH - 0.35) * 0.5, d * 0.5 + 0.10], bank.pvcPipe, 7);
  for (let py = 2.0; py < totalH - 0.6; py += 3.0) {
    box(g, [0.15, 0.06, 0.16], [w * 0.5 - 0.16, py, d * 0.5 + 0.08], bank.steelDark, { castShadow: false });
  }

  // Upper Floors + Balconies + Windows + Sunshades + AC Outdoor Units
  const upperH = (floors - 1) * flH;
  if (upperH > 0) {
    box(g, [w, upperH, d], [0, FOOTPATH_H + gfH + 0.24 + upperH * 0.5, 0], wallMat, { uvScale: 3.0 });
    const uBays = Math.max(3, Math.floor(w / 3.6));
    const uBayW = w / uBays;
    for (let f = 1; f < floors; f++) {
      const fy = FOOTPATH_H + gfH + 0.24 + (f - 1) * flH;
      box(g, [w + 0.36, 0.18, d + 0.36], [0, fy + flH, 0], trimMat);
      for (let b = 0; b < uBays; b++) {
        const bx = -w * 0.5 + (b + 0.5) * uBayW;
        const lit = rnd() > 0.44;
        const altWin = (b + f * 3 + seed) % 2 === 1;
        const baseWinMat = windowMat
          ? (windowMat === bank.royalBlueGlass && altWin ? bank.royalBlueGlassB : windowMat)
          : (altWin ? bank.glassCurtainB : bank.glassCurtain);
        const winM = lit ? (rnd() > 0.4 ? bank.warmWindowLit : bank.coolWindowLit) : baseWinMat;
        const fPane = new THREE.Mesh(new THREE.BoxGeometry(uBayW * 0.60, 1.54, 0.14), winM);
        fPane.position.set(bx, fy + 1.48, d * 0.5 + 0.04);
        (lit ? dg : g).add(fPane);
        // 3D Recessed Plaster Window Surround Mouldings (sill + flanking jamb piers!)
        box(g, [uBayW * 0.66, 0.09, 0.24], [bx, fy + 0.67, d * 0.5 + 0.09], trimMat);
        box(g, [0.10, 1.62, 0.18], [bx - uBayW * 0.32, fy + 1.48, d * 0.5 + 0.06], trimMat, { castShadow: false });
        box(g, [0.10, 1.62, 0.18], [bx + uBayW * 0.32, fy + 1.48, d * 0.5 + 0.06], trimMat, { castShadow: false });
        if ((b + f) % 2 === 0) {
          // Cantilevered Residential Balcony + Parapet + Iron Rail + Vertical Balusters + Terracotta Potted Plant!
          box(g, [uBayW * 0.78, 0.15, 0.85], [bx, fy + 0.12, d * 0.5 + 0.38], trimMat);
          box(g, [uBayW * 0.78, 0.62, 0.12], [bx, fy + 0.46, d * 0.5 + 0.78], accentMat);
          box(g, [uBayW * 0.78, 0.06, 0.06], [bx, fy + 0.96, d * 0.5 + 0.78], bank.steelDark);
          for (const rb of [-0.32, -0.10, 0.10, 0.32]) {
            box(g, [0.03, 0.32, 0.03], [bx + uBayW * rb, fy + 0.80, d * 0.5 + 0.78], bank.steelDark);
          }
          // Authentic Bangladeshi full-height MS steel balcony safety grill cage on occasional upper floors!
          if (f >= 2 && (b + f + seed) % 3 === 0) {
            for (const rb of [-0.36, -0.18, 0.0, 0.18, 0.36]) {
              box(g, [0.024, 1.88, 0.024], [bx + uBayW * rb, fy + 1.92, d * 0.5 + 0.78], bank.steelDark, { castShadow: false });
            }
            box(g, [uBayW * 0.76, 0.03, 0.03], [bx, fy + 1.88, d * 0.5 + 0.78], bank.steelDark, { castShadow: false });
          }
          if ((b + f) % 4 === 0) {
            cylinder(g, 0.15, 0.11, 0.28, [bx + uBayW * 0.24, fy + 0.34, d * 0.5 + 0.56], bank.terracottaPot, 7);
            const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.55), bank.leafCluster);
            pl.position.set(bx + uBayW * 0.24, fy + 0.66, d * 0.5 + 0.56);
            const pl2 = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.55), bank.leafDark);
            pl2.position.set(bx + uBayW * 0.24, fy + 0.66, d * 0.5 + 0.56);
            pl2.rotation.y = Math.PI * 0.5;
            g.add(pl, pl2);
          } else if (f >= 2 && (b + f + seed) % 3 === 1) {
            // Authentic Khulna residential folded towel / sari draped neatly over upper balcony handrail!
            const lMat = (f + seed) % 3 === 0 ? bank.linenCoral : ((f + b) % 2 === 0 ? bank.linenTeal : bank.linenGold);
            box(g, [0.56, 0.42, 0.035], [bx - uBayW * 0.16, fy + 0.74, d * 0.5 + 0.82], lMat, { castShadow: false });
            box(g, [0.56, 0.05, 0.08], [bx - uBayW * 0.16, fy + 0.96, d * 0.5 + 0.78], lMat, { castShadow: false });
          }
        } else {
          // Window Sunshade (Chajja) + Split AC Outdoor Box
          box(g, [uBayW * 0.68, 0.12, 0.34], [bx, fy + 2.32, d * 0.5 + 0.16], trimMat);
          if (rnd() > 0.45) {
            box(g, [0.66, 0.44, 0.28], [bx + uBayW * 0.20, fy + 0.46, d * 0.5 + 0.16], bank.acBox);
            // Steel L-support brackets & black AC copper/drain conduit line
            box(g, [0.05, 0.05, 0.30], [bx + uBayW * 0.20 - 0.24, fy + 0.22, d * 0.5 + 0.15], bank.steelDark, { castShadow: false });
            box(g, [0.05, 0.05, 0.30], [bx + uBayW * 0.20 + 0.24, fy + 0.22, d * 0.5 + 0.15], bank.steelDark, { castShadow: false });
            cylinder(g, 0.022, 0.022, 0.82, [bx + uBayW * 0.20 + 0.36, fy + 0.32, d * 0.5 + 0.09], bank.steelDark, 5);
          }
        }
        // Rear windows
        box(g, [uBayW * 0.52, 1.45, 0.12], [bx, fy + 1.48, -d * 0.5 - 0.04], bank.glassCurtain, { castShadow: false });
      }
      // Side-wall framed reflective windows + concrete chajja sunshades & sills on BOTH left & right ends!
      for (const side of [-1, 1]) {
        for (const sz of [-d * 0.24, d * 0.24]) {
          const sWinLit = (f + (sz > 0 ? 1 : 0)) % 3 === 0;
          const sPane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.42, 1.82), sWinLit ? bank.warmWindowLit : bank.glassCurtain);
          sPane.position.set(side * (w * 0.5 + 0.04), fy + 1.48, sz);
          (sWinLit ? dg : g).add(sPane);
          box(g, [0.30, 0.11, 2.10], [side * (w * 0.5 + 0.14), fy + 2.24, sz], trimMat);
          box(g, [0.22, 0.09, 1.98], [side * (w * 0.5 + 0.10), fy + 0.72, sz], trimMat);
        }
      }
    }
  }

  // Rooftop Parapet, Coping Cap, Stair Mumty, Black Gazi Water Tank & Authentic Bangladeshi DTH Dish!
  box(g, [w + 0.24, 0.88, 0.22], [0, totalH + 0.44, d * 0.5], accentMat);
  box(g, [w + 0.34, 0.12, 0.30], [0, totalH + 0.92, d * 0.5], trimMat);
  box(g, [w + 0.24, 0.88, 0.22], [0, totalH + 0.44, -d * 0.5], accentMat);
  box(g, [0.22, 0.88, d], [-w * 0.5, totalH + 0.44, 0], accentMat);
  box(g, [0.22, 0.88, d], [w * 0.5, totalH + 0.44, 0], accentMat);
  box(g, [2.8, 2.05, 3.0], [-w * 0.16, totalH + 1.02, 0], trimMat);
  box(g, [3.2, 0.18, 3.4], [-w * 0.16, totalH + 2.08, 0], accentMat);
  box(g, [1.45, 0.45, 1.45], [w * 0.22, totalH + 0.22, -0.7], bank.brick);
  cylinder(g, 0.56, 0.60, 1.25, [w * 0.22, totalH + 1.08, -0.7], bank.waterTank, 10);
  // Rooftop PVC water-tank supply line feeding into stair mumty
  cylinder(g, 0.035, 0.035, 1.10, [w * 0.22 - 0.62, totalH + 0.60, -0.7], bank.pvcPipe, 6);
  box(g, [0.68, 0.06, 0.06], [w * 0.22 - 0.30, totalH + 1.12, -0.7], bank.pvcPipe, { castShadow: false });
  // Small rooftop Akash DTH dish near front parapet corner
  cylinder(g, 0.03, 0.04, 0.85, [w * 0.38, totalH + 1.22, d * 0.32], bank.steelDark, 6);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.14, 0.12, 10), bank.aluminum);
  dish.position.set(w * 0.38, totalH + 1.68, d * 0.32);
  dish.rotation.x = 0.68;
  g.add(dish);

  if (signTitle) {
    addSignBox(
      dg,
      bank,
      { title: signTitle, subtitle: signSub, bg: signBg, accent: '#fef3c7', width: 640 },
      [0, FOOTPATH_H + 3.36, d * 0.5 + 0.22],
      0,
      Math.min(w - 2.4, 5.4),
      0.86,
    );
  }
  if (upperSign && floors >= 3) {
    addSignBox(
      dg,
      bank,
      upperSign,
      [0, FOOTPATH_H + gfH + 2.95, d * 0.5 + 0.30],
      0,
      Math.min(w - 1.6, 8.4),
      1.04,
    );
  }
}

/**
 * Builds a Realistic Khulna Side Alley (গলি) branching off Haji Mohsin Road or South Central Road
 * with concrete lane paving, boundary walls, small neighborhood houses & overhanging wire!
 */
function addSideAlley(staticG, dynamicG, bank, phys, {
  x0, z0, dirX, dirZ, len = 24.0, width = 3.6, nameBn = 'আবাসিক গলি',
}) {
  const yaw = Math.atan2(dirX, dirZ);
  const mx = x0 + dirX * (len * 0.5);
  const mz = z0 + dirZ * (len * 0.5);
  const perpX = dirZ;
  const perpZ = -dirX;

  // Paved Concrete Alley Surface
  addRotBox(staticG, [width, 0.08, len], [mx, 0.04, mz], bank.concrete, yaw, { castShadow: false, uvScale: 2.5 });

    // Low weathered boundary walls + small alley houses flanking the lane
  for (const side of [-1, 1]) {
    const wx = mx + perpX * side * (width * 0.5 + 0.22);
    const wz = mz + perpZ * side * (width * 0.5 + 0.22);
    addRotBox(staticG, [0.28, 1.85, len - 2.0], [wx, 0.925, wz], side > 0 ? bank.roadwallDamp : bank.brick, yaw, { uvScale: 2.2 });
    phys.addOBB(wx, wz, 0.36, len - 2.0, yaw, 2.0);

    // Detailed 2-Story Inner Alley House set back down the lane (real Thai windows, cornices, parapet & water tank — never blank CG cubes!)
    const hx = x0 + dirX * (len * 0.62) + perpX * side * (width * 0.5 + 3.8);
    const hz = z0 + dirZ * (len * 0.62) + perpZ * side * (width * 0.5 + 3.8);
    const hg = new THREE.Group();
    hg.position.set(hx, 0, hz);
    hg.rotation.y = yaw;
    staticG.add(hg);
    const hw = 6.2, hh = 6.4, hd = 8.5;
    box(hg, [hw, hh, hd], [0, hh * 0.5, 0], side > 0 ? bank.mintWall : bank.peachWall, { uvScale: 2.6 });
    box(hg, [hw + 0.32, 0.20, hd + 0.32], [0, 3.25, 0], bank.marbleWhite);
    box(hg, [hw + 0.40, 0.24, hd + 0.40], [0, hh + 0.10, 0], bank.terracottaWall);
    box(hg, [hw + 0.16, 0.78, 0.20], [0, hh + 0.55, hd * 0.5], side > 0 ? bank.mintWall : bank.peachWall);
    box(hg, [hw + 0.16, 0.78, 0.20], [0, hh + 0.55, -hd * 0.5], side > 0 ? bank.mintWall : bank.peachWall);
    box(hg, [0.20, 0.78, hd], [-hw * 0.5, hh + 0.55, 0], side > 0 ? bank.mintWall : bank.peachWall);
    box(hg, [0.20, 0.78, hd], [hw * 0.5, hh + 0.55, 0], side > 0 ? bank.mintWall : bank.peachWall);
    cylinder(hg, 0.48, 0.52, 1.05, [0.8, hh + 0.75, -1.2], bank.waterTank, 8);
    for (const fy of [1.65, 4.75]) {
      // Road-facing gable windows (-Z local faces Haji Mohsin Rd!) + alley-facing windows!
      for (const wx of [-1.55, 1.55]) {
        addFullUvBox(hg, [1.55, 1.28, 0.12], [wx, fy, -hd * 0.5 - 0.04], fy > 3 ? bank.glassCurtain : bank.glassCurtainB);
        box(hg, [1.80, 0.10, 0.28], [wx, fy + 0.68, -hd * 0.5 - 0.12], bank.marbleWhite);
      }
      for (const wz of [-2.0, 2.0]) {
        const sFace = side > 0 ? -1 : 1;
        addFullUvBox(hg, [0.12, 1.28, 1.65], [sFace * (hw * 0.5 + 0.04), fy, wz], bank.glassCurtain);
        box(hg, [0.28, 0.10, 1.85], [sFace * (hw * 0.5 + 0.12), fy + 0.68, wz], bank.marbleWhite);
      }
    }
    phys.addOBB(hx, hz, hw, hd, yaw, 7.0);
  }

  // Alley Entrance Nameplate Sign on Pole
  const sx = x0 + dirX * 2.5 + perpX * (width * 0.5 + 0.35);
  const sz = z0 + dirZ * 2.5 + perpZ * (width * 0.5 + 0.35);
  cylinder(staticG, 0.055, 0.07, 3.6, [sx, 1.8, sz], bank.steelDark, 6);
  addSignBox(
    dynamicG,
    bank,
    { title: nameBn, subtitle: 'হাজী মহসিন রোড শাখা গলি · খুলনা', bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047', width: 460, height: 140 },
    [sx, 3.35, sz],
    yaw + Math.PI * 0.5,
    2.2,
    0.66,
  );
}

/**
 * Builds a High-Detail 3-Story Bangladeshi Neighborhood Mosque (জামে মসজিদ)
 * with marble entry steps, green dome + golden crescent finial, tall minaret with loudspeakers,
 * arched green-tinted windows, illuminated calligraphy fascia & courtyard lamps!
 */
function addNeighborhoodMosque(staticG, dynamicG, bank, phys, {
  cx, cz, rotY = 0, w = 15.0, d = 13.0, title, subtitle,
}) {
  const H = 9.4;
  phys.addOBB(cx, cz, w, d, rotY, H + 5);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // White Marble Plinth & Wide Front Steps (facing +Z locally)
  box(g, [w + 1.4, 0.50, d + 1.4], [0, 0.25, 0], bank.marbleWhite);
  box(g, [5.6, 0.18, 1.6], [0, 0.09, d * 0.5 + 1.2], bank.marbleWhite);
  box(g, [5.6, 0.34, 0.9], [0, 0.17, d * 0.5 + 0.8], bank.marbleWhite);

  // 3-Story White Marble & Emerald-Green Main Mosque Structure
  box(g, [w, H, d], [0, 0.50 + H * 0.5, 0], bank.marbleWhite, { uvScale: 3.0 });
  box(g, [w + 0.55, 0.42, d + 0.55], [0, 0.50 + H + 0.21, 0], bank.mosqueGreen);
  // Decorative Roof Parapet & Corner Pinnacles
  box(g, [w + 0.3, 0.95, 0.24], [0, 0.50 + H + 0.85, d * 0.5], bank.marbleWhite);
  box(g, [w + 0.3, 0.95, 0.24], [0, 0.50 + H + 0.85, -d * 0.5], bank.marbleWhite);
  for (const sx of [-w * 0.5, w * 0.5]) {
    for (const sz of [-d * 0.5, d * 0.5]) {
      cylinder(g, 0.26, 0.32, 1.85, [sx, 0.50 + H + 1.1, sz], bank.mosqueGreen, 10);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bank.goldMat);
      finial.position.set(sx, 0.50 + H + 2.1, sz);
      g.add(finial);
    }
  }

  // Grand Emerald Central Dome + Golden Crescent Finial
  cylinder(g, 3.85, 3.95, 1.15, [0, 0.50 + H + 0.95, 0], bank.marbleWhite, 22);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3.8, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), bank.mosqueGreen);
  dome.position.set(0, 0.50 + H + 1.50, 0);
  g.add(dome);
  cylinder(g, 0.055, 0.08, 1.85, [0, 0.50 + H + 6.1, 0], bank.goldMat, 8);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bank.goldMat);
  orb.position.set(0, 0.50 + H + 5.7, 0);
  g.add(orb);

  // Tall 21m Corner Minaret with Balcony Gallery, Green Dome Cap & Loudspeakers
  const minX = w * 0.5 - 1.1;
  const minZ = d * 0.5 - 1.1;
  cylinder(g, 0.92, 1.15, 19.5, [minX, 9.75, minZ], bank.marbleWhite, 14);
  cylinder(g, 1.42, 1.38, 0.42, [minX, 14.5, minZ], bank.mosqueGreen, 14);
  cylinder(g, 1.36, 1.32, 0.38, [minX, 18.2, minZ], bank.mosqueGreen, 14);
  const minDome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), bank.mosqueGreen);
  minDome.position.set(minX, 19.5, minZ);
  g.add(minDome);
  cylinder(g, 0.04, 0.06, 1.5, [minX, 21.1, minZ], bank.goldMat, 6);

  // Arched Facade Windows & Illuminated Central Entrance Portal
  box(g, [3.2, 3.0, 0.24], [0, 2.0, d * 0.5 + 0.04], bank.mosqueEmerald);
  box(g, [3.5, 0.24, 0.34], [0, 3.55, d * 0.5 + 0.08], bank.goldMat);
  for (let f = 0; f < 3; f++) {
    const fy = 1.9 + f * 3.0;
    for (const wx of [-4.8, -2.4, 2.4, 4.8]) {
      box(dg, [1.35, 1.95, 0.14], [wx, fy, d * 0.5 + 0.05], f === 0 ? bank.warmWindowLit : bank.coolWindowLit, { castShadow: false });
      box(g, [1.55, 0.16, 0.22], [wx, fy + 1.05, d * 0.5 + 0.06], bank.mosqueGreen);
    }
  }

  addSignBox(
    dg,
    bank,
    { title, subtitle, bg: '#064e3b', fg: '#ffffff', accent: '#fde047', border: '#fde047', width: 640 },
    [0, 4.25, d * 0.5 + 0.28],
    0,
    9.2,
    1.22,
  );
}

/* ============================================================================
 * 1:1 REAL-WORLD HERO BUILDERS (KHULNA ALIA MADRASAH -> KABORKHANA -> 33 HAJI MOHSIN RD)
 * ========================================================================== */

/**
 * Historic Khulna Kaborkhana Cemetery Cream-and-Deep-Maroon Panelled Boundary Wall
 * with upper wrought-iron diamond/pointed-arch grille windows, Ornate White Scalloped Islamic Arch Gate,
 * and lush multi-layered tropical leafy trees behind (zero low-poly cones!).
 */
function addKaborkhanaCemeteryWallAndGate(staticG, dynamicG, highDetailG, bank, phys, sampler, roadHalfW = 7.0) {
  const wallOff = roadHalfW + 2.45;
  const wallStart = 12.0;
  const wallEnd = 66.0;
  const gateS = 26.5;
  const gateGapHalf = 3.2;

  // 1) 1:1 Authentic Street-View White Lime-Plastered Cemetery Wall with RED-BRICK ARCHED OPENINGS & Iron Grilles (`seg_02_09`)!
  const bayLen = 3.4;
  let bayIdx = 0;
  for (let s = wallStart; s < wallEnd; s += bayLen) {
    const sm = s + bayLen * 0.5;
    if (Math.abs(sm - gateS) < gateGapHalf) continue;
    const p = sampler.sample(sm);
    const wx = p.x - p.nex * wallOff;
    const wz = p.z - p.nez * wallOff;
    const rotY = Math.atan2(p.nex, p.nez); // +Z faces NE toward Khan Jahan Ali Rd

    const g = new THREE.Group();
    g.position.set(wx, 0, wz);
    g.rotation.y = rotY;
    staticG.add(g);

    // Lower white masonry plinth & plastered wall base + crisp red-brick top cornice coping (`seg_02_09`)
    box(g, [bayLen + 0.04, 0.42, 0.44], [0, 0.21, 0], bank.weatheredGreyCream, { castShadow: false });
    box(g, [bayLen - 0.24, 0.84, 0.36], [0, 0.84, 0], bank.whiteWall);
    // White vertical structural pilasters between arched openings + red-brick top coping beam
    box(g, [0.46, 2.74, 0.48], [-bayLen * 0.5, 1.37, 0], bank.whiteWall);
    box(g, [0.54, 0.16, 0.56], [-bayLen * 0.5, 2.78, 0], bank.heritageBrickRed, { castShadow: false });
    box(g, [bayLen + 0.08, 0.18, 0.48], [0, 2.68, 0], bank.heritageBrickRed, { castShadow: false });
    // Red-brick jamb pilasters + semicircular red-brick arch crown framing the open iron grille (`seg_02_09`)!
    box(g, [0.22, 1.32, 0.40], [-1.18, 1.88, 0], bank.heritageBrickRed);
    box(g, [0.22, 1.32, 0.40], [1.18, 1.88, 0], bank.heritageBrickRed);
    const archTrim = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.13, 8, 18, Math.PI),
      bank.heritageBrickRed,
    );
    archTrim.position.set(0, 1.54, 0);
    g.add(archTrim);
    // White spandrel wall fills flanking the red-brick arch top corners
    box(g, [0.48, 0.52, 0.36], [-1.22, 2.34, 0], bank.whiteWall, { castShadow: false });
    box(g, [0.48, 0.52, 0.36], [1.22, 2.34, 0], bank.whiteWall, { castShadow: false });
    // Dark vertical wrought-iron security bars inside arched opening (lets lush green cemetery trees shine through!)
    for (const gx of [-0.90, -0.54, -0.18, 0.18, 0.54, 0.90]) {
      const barH = Math.sqrt(Math.max(0.08, 1.12 * 1.12 - gx * gx)) + 0.36;
      box(g, [0.036, barH, 0.036], [gx, 1.26 + barH * 0.5, 0], bank.steelDark, { castShadow: false });
    }
    box(g, [2.16, 0.04, 0.04], [0, 1.62, 0], bank.steelDark, { castShadow: false });
    // Alternating classic white spherical globe lamps perched on wall pilasters (`seg_02_09`!)
    if (bayIdx % 3 === 1) {
      const lx = wx - Math.cos(rotY) * (bayLen * 0.5);
      const lz = wz + Math.sin(rotY) * (bayLen * 0.5);
      cylinder(staticG, 0.04, 0.05, 0.22, [lx, 2.94, lz], bank.steelDark, 6);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bank.lampGlow);
      globe.position.set(lx, 3.12, lz);
      dynamicG.add(globe);
      addLampHalo(dynamicG, bank, lx, 3.12, lz, 0.92);
    }
    bayIdx++;
    phys.addOBB(wx, wz, bayLen, 0.55, rotY, 2.8);
  }

  // Wrap-around SW corner cemetery wall facing Kaborkhana More junction (x = -29..-10, z = 125.5)
  for (let cx = -27.5; cx <= -10.5; cx += 3.4) {
    const cz = 125.5;
    box(staticG, [3.44, 0.42, 0.44], [cx, 0.21, cz], bank.weatheredGreyCream, { castShadow: false });
    box(staticG, [3.16, 0.84, 0.36], [cx, 0.84, cz], bank.whiteWall);
    box(staticG, [0.46, 2.74, 0.48], [cx - 1.7, 1.37, cz], bank.whiteWall);
    box(staticG, [3.44, 0.18, 0.48], [cx, 2.68, cz], bank.heritageBrickRed, { castShadow: false });
    const cArch = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.12, 8, 14, Math.PI), bank.heritageBrickRed);
    cArch.position.set(cx, 1.54, cz);
    staticG.add(cArch);
    for (const gx of [-0.75, -0.25, 0.25, 0.75]) {
      box(staticG, [0.036, 1.05, 0.036], [cx + gx, 1.82, cz], bank.steelDark, { castShadow: false });
    }
  }
  phys.addOBB(-19.0, 125.5, 20.5, 0.65, 0, 2.8);

  // 2) 1:1 Authentic White Sculptural SUNBURST / RADIAL-LATTICE ARCH Entrance Gate at s = gateS (`seg_02_09`!)
  const gp = sampler.sample(gateS);
  const gwx = gp.x - gp.nex * (wallOff + 0.15);
  const gwz = gp.z - gp.nez * (wallOff + 0.15);
  const gRotY = Math.atan2(gp.nex, gp.nez);

  const gg = new THREE.Group();
  gg.position.set(gwx, 0, gwz);
  gg.rotation.y = gRotY;
  staticG.add(gg);

  // Stepped white fluted masonry gate pilasters with recessed molding + warm lantern globes (`seg_02_09`)
  for (const sx of [-2.95, 2.95]) {
    box(gg, [1.18, 4.95, 1.12], [sx, 2.475, 0], bank.whiteWall);
    box(gg, [1.32, 0.45, 1.24], [sx, 0.225, 0], bank.weatheredGreyCream);
    box(gg, [1.34, 0.22, 1.28], [sx, 3.85, 0], bank.marbleWhite);
    box(gg, [1.36, 0.26, 1.30], [sx, 5.04, 0], bank.marbleWhite);
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bank.marbleWhite);
    fin.position.set(sx, 5.42, 0);
    gg.add(fin);
    const lX = gwx + Math.cos(gRotY) * sx + Math.sin(gRotY) * 0.68;
    const lZ = gwz - Math.sin(gRotY) * sx + Math.cos(gRotY) * 0.68;
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bank.lampGlow);
    globe.position.set(lX, 3.45, lZ);
    dynamicG.add(globe);
    addLampHalo(dynamicG, bank, lX, 3.45, lZ, 1.15);
    phys.addCircle(gwx + Math.cos(gRotY) * sx, gwz - Math.sin(gRotY) * sx, 0.64, 5.2);
  }
  // White architectural entablature header + signature semicircular SUNBURST RADIAL-SPOKE ARCH CROWN (`seg_02_09`!)
  box(gg, [7.10, 1.38, 0.92], [0, 5.05, 0], bank.whiteWall);
  box(gg, [7.35, 0.20, 1.04], [0, 5.80, 0], bank.marbleWhite);
  box(gg, [7.35, 0.14, 1.02], [0, 4.32, 0], bank.heritageBrickRed);
  // Iconic Semicircular Sunburst Lattice Crown above center of gate (`seg_02_09` right!)
  const sunOuter = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.18, 10, 24, Math.PI), bank.marbleWhite);
  sunOuter.position.set(0, 5.84, 0);
  gg.add(sunOuter);
  const sunInner = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.12, 8, 18, Math.PI), bank.marbleWhite);
  sunInner.position.set(0, 5.84, 0);
  gg.add(sunInner);
  for (let ri = 0; ri <= 8; ri++) {
    const a = (ri / 8) * Math.PI;
    const spoke = box(gg, [0.11, 1.66, 0.18], [Math.cos(a) * 0.86, 5.84 + Math.sin(a) * 0.86, 0], bank.marbleWhite, { castShadow: false });
    spoke.rotation.z = a - Math.PI * 0.5;
  }
  // Wrought-iron double cemetery gate leaves (solid lower maroon steel plate + pointed iron spears)
  for (const sx of [-1.18, 1.18]) {
    box(gg, [2.22, 0.86, 0.08], [sx, 0.48, 0], bank.heritageBrickRed, { castShadow: false });
    box(gg, [2.22, 0.08, 0.08], [sx, 2.75, 0], bank.steelDark, { castShadow: false });
    for (let k = -0.88; k <= 0.89; k += 0.32) {
      box(gg, [0.04, 2.02, 0.04], [sx + k, 1.78, 0], bank.steelDark, { castShadow: false });
    }
  }
  box(gg, [5.8, 0.14, 1.6], [0, 0.07, 1.15], bank.concrete, { castShadow: false });

  addBannerBox(
    dynamicG,
    bank,
    {
      topTag: 'ইন্না লিল্লাহি ওয়া ইন্না ইলাইহি রাজিউন',
      title: 'খুলনা কেন্দ্রীয় কবরখানা',
      subtitle: 'KHULNA CENTRAL GRAVEYARD · কবরখানা মোড়, খুলনা',
      bg: '#f8f5ef',
      headerBg: '#6b1f29',
      fg: '#5a1620',
      subFg: '#1f2937',
      border: '#6b1f29',
      width: 768,
      height: 210,
    },
    [gwx + Math.sin(gRotY) * 0.48, 4.98, gwz + Math.cos(gRotY) * 0.48],
    gRotY,
    5.8,
    1.18,
  );

  // 3) Natural Weathered Cemetery Lawn + Subtle White Masonry Grave Markers + 12 Lush Leafy Shade Trees!
  const midP = sampler.sample(39.0);
  const turfX = midP.x - midP.nex * (wallOff + 9.5);
  const turfZ = midP.z - midP.nez * (wallOff + 9.5);
  const cemYaw = Math.atan2(midP.nex, midP.nez);
  addRotBox(staticG, [56.0, 0.04, 18.0], [turfX, 0.02, turfZ], bank.cemeteryTurf, cemYaw, { castShadow: false });
  // Neat paved concrete central walkway inside cemetery gate + Traditional Domed Janaza Pavilion + low white masonry grave plinths!
  addRotBox(staticG, [2.2, 0.05, 16.5], [gp.x - gp.nex * (wallOff + 8.5), 0.035, gp.z - gp.nez * (wallOff + 8.5)], bank.concrete, gRotY, { castShadow: false });
  {
    const px = gp.x - gp.nex * (wallOff + 11.8);
    const pz = gp.z - gp.nez * (wallOff + 11.8);
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
    pg.rotation.y = gRotY;
    staticG.add(pg);
    box(pg, [6.4, 0.36, 5.2], [0, 0.18, 0], bank.marbleWhite);
    for (const sx of [-2.6, 2.6]) {
      for (const sz of [-2.0, 2.0]) {
        cylinder(pg, 0.16, 0.19, 3.2, [sx, 1.96, sz], bank.marbleWhite, 8);
      }
    }
    box(pg, [6.6, 0.32, 5.4], [0, 3.68, 0], bank.marbleWhite);
    box(pg, [6.8, 0.18, 5.6], [0, 3.92, 0], bank.mosqueGreen);
    const jDome = new THREE.Mesh(new THREE.SphereGeometry(1.75, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), bank.mosqueGreen);
    jDome.position.set(0, 4.02, 0);
    pg.add(jDome);
    cylinder(pg, 0.03, 0.05, 0.75, [0, 6.08, 0], bank.goldMat, 6);
  }
  for (let gs = 18; gs <= 60; gs += 6.0) {
    if (Math.abs(gs - gateS) < 4.0) continue;
    const gsp = sampler.sample(gs);
    for (const bo of [4.8, 9.2]) {
      const mx = gsp.x - gsp.nex * (wallOff + bo);
      const mz = gsp.z - gsp.nez * (wallOff + bo);
      addRotBox(staticG, [1.8, 0.34, 0.85], [mx, 0.17, mz], bank.weatheredGreyCream, Math.atan2(gsp.nex, gsp.nez), { castShadow: false });
    }
  }

  // 1:1 Authentic Street-View Khulna Central Kaborkhana Cemetery Botanical Mix (`seg_02_09`!):
  // Tall straight Mahogany, curved Coconut & compact Supari palms, ancient Banyan with aerial prop roots,
  // wide-umbrella Raintree, Mango, Kadam, Jackfruit & tall slender Debdaru spires framing the Janaza pavilion!
  const cemSpeciesPlan = [
    [15, 4.4,  'mahogany',  13.2, 831],
    [19, 10.2, 'banyan',    12.4, 843], // Ancient spreading Banyan with hanging aerial prop roots inside graveyard!
    [22, 4.8,  'supari',    10.8, 851], // Compact Supari palm peeking right over wall beside gate (`seg_02_09`!)
    [24, 11.2, 'debdaru',   11.4, 859], // Slender weeping Debdaru spire flanking Janaza pavilion
    [29, 11.2, 'debdaru',   11.0, 863],
    [32, 4.2,  'mahogany',  13.0, 871], // Tall straight Mahogany right behind red-brick arches (`seg_02_09`!)
    [36, 10.6, 'raintree',  11.8, 879], // Wide-umbrella Rain Tree shade canopy
    [41, 4.8,  'coconut',   12.6, 887], // Curved Coconut Palm arching above the wall (`seg_02_09`!)
    [46, 10.8, 'mango',     10.4, 895],
    [51, 5.4,  'kadam',     11.6, 903], // Tiered horizontal Kadam / Bakul
    [56, 9.6,  'jackfruit', 10.0, 911], // Jackfruit (`কাঁঠাল`) inside cemetery compound
    [60, 4.8,  'neem',      10.6, 919], // Airy feathery Neem near Taltola corner
    [63, 10.4, 'supari',    12.6, 927],
  ];
  for (const [ts, backOff, sp, th, sd] of cemSpeciesPlan) {
    const tp = sampler.sample(ts);
    addKhulnaTree(bank, sp, tp.x - tp.nex * (wallOff + backOff), tp.z - tp.nez * (wallOff + backOff), th, sd);
  }
  // SW wrap-around Kaborkhana Cemetery wall trees (`-27..-10, z=129..142`) — varied authentic species!
  for (const [tx, tz, sp, th, sd] of [
    [-26.5, 130.5, 'mahogany', 12.8, 871],
    [-18.5, 133.5, 'raintree', 11.6, 883],
    [-11.5, 131.0, 'neem',     10.4, 897],
    [-22.0, 140.0, 'kadam',    11.8, 911],
    [-14.0, 139.0, 'mango',    10.2, 923],
    [-28.0, 136.5, 'coconut',  12.4, 929],
    [-15.5, 129.8, 'supari',   12.2, 933],
  ]) {
    addKhulnaTree(bank, sp, tx, tz, th, sd);
  }
}

/**
 * 86 Khan Jahan Ali Road: Historic 2-Storey Deep Brick-Red Colonial/Heritage Building
 * with white-trimmed arched upper-floor windows, white cornice & central iron-railed balcony!
 */
function addRedHeritageBuilding(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 16.0, d = 9.0 }) {
  const gfH = 3.7;
  const ufH = 3.4;
  const totalH = FOOTPATH_H + gfH + ufH;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Plinth + Deep Brick-Red 2-storey historic massing + crisp white horizontal cornice moldings
  box(g, [w + 0.35, FOOTPATH_H, d + 0.55], [0, FOOTPATH_H * 0.5, 0.15], bank.concrete, { castShadow: false });
  box(g, [w, gfH + ufH, d], [0, FOOTPATH_H + (gfH + ufH) * 0.5, 0], bank.heritageBrickRed, { uvScale: 2.6 });
  box(g, [w + 0.42, 0.24, d + 0.42], [0, FOOTPATH_H + gfH, 0], bank.marbleWhite);
  box(g, [w + 0.54, 0.28, d + 0.54], [0, totalH + 0.14, 0], bank.marbleWhite);
  // White corner vertical pilasters
  for (const sx of [-w * 0.5 + 0.25, 0, w * 0.5 - 0.25]) {
    box(g, [0.42, gfH + ufH, 0.22], [sx, FOOTPATH_H + (gfH + ufH) * 0.5, d * 0.5 + 0.04], bank.marbleWhite);
  }
  // White-trimmed arched upper-floor windows with moulded keystones & flanking colonial dark-green wooden shutters (4 bays!)
  const winXs = [-w * 0.34, -w * 0.12, w * 0.12, w * 0.34];
  for (const wx of winXs) {
    box(g, [1.85, 1.95, 0.18], [wx, FOOTPATH_H + gfH + 1.65, d * 0.5 + 0.04], bank.marbleWhite);
    addFullUvBox(g, [1.45, 1.65, 0.22], [wx, FOOTPATH_H + gfH + 1.58, d * 0.5 + 0.06], bank.glassCurtain);
    // Flanking dark-green colonial louvered wooden shutters + white keystone cap
    box(g, [0.36, 1.72, 0.08], [wx - 1.08, FOOTPATH_H + gfH + 1.60, d * 0.5 + 0.09], bank.heritageShutterGreen);
    box(g, [0.36, 1.72, 0.08], [wx + 1.08, FOOTPATH_H + gfH + 1.60, d * 0.5 + 0.09], bank.heritageShutterGreen);
    box(g, [0.32, 0.36, 0.24], [wx, FOOTPATH_H + gfH + 2.98, d * 0.5 + 0.09], bank.marbleWhite);
    const archCap = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.18, 14, 1, false, 0, Math.PI), bank.marbleWhite);
    archCap.rotation.z = Math.PI * 0.5;
    archCap.rotation.y = Math.PI * 0.5;
    archCap.position.set(wx, FOOTPATH_H + gfH + 2.52, d * 0.5 + 0.06);
    g.add(archCap);
    // Ground-floor wooden/shutter heritage doors with transom fanlight
    box(g, [2.15, 2.72, 0.18], [wx, FOOTPATH_H + 1.38, d * 0.5 + 0.04], bank.marbleWhite);
    box(g, [1.75, 2.45, 0.22], [wx, FOOTPATH_H + 1.28, d * 0.5 + 0.06], bank.teakWood);
  }
  // Central projecting colonial iron-railed balcony
  box(g, [5.4, 0.18, 0.95], [0, FOOTPATH_H + gfH + 0.08, d * 0.5 + 0.44], bank.marbleWhite);
  box(g, [5.4, 0.08, 0.08], [0, FOOTPATH_H + gfH + 1.02, d * 0.5 + 0.86], bank.steelDark);
  for (let rx = -2.4; rx <= 2.45; rx += 0.48) {
    box(g, [0.04, 0.88, 0.04], [rx, FOOTPATH_H + gfH + 0.56, d * 0.5 + 0.86], bank.steelDark, { castShadow: false });
  }
  // Ornate heritage rooftop parapet with white cornice & central pediment
  box(g, [w + 0.2, 0.95, 0.26], [0, totalH + 0.62, d * 0.5], bank.heritageBrickRed);
  box(g, [w + 0.34, 0.14, 0.36], [0, totalH + 1.12, d * 0.5], bank.marbleWhite);
  box(g, [4.6, 0.65, 0.32], [0, totalH + 1.42, d * 0.5], bank.marbleWhite);
  addBannerBox(
    dg,
    bank,
    {
      title: '৮৬ খানজাহান আলী রোড · ঐতিহ্যবাহী ভবন',
      subtitle: 'HERITAGE COMMERCIAL HOUSE · KHULNA',
      bg: '#6b1f29',
      fg: '#ffffff',
      subFg: '#fef08a',
      border: '#f8fafc',
      width: 640,
      height: 150,
    },
    [0, FOOTPATH_H + 3.22, d * 0.5 + 0.24],
    0,
    6.8,
    0.84,
  );
}

/**
 * 85 Khan Jahan Ali Road (`seg_02_06` 1:1 Real Street View!):
 * Prominent roadside boundary wall covered edge-to-edge in giant hand-painted HSC coaching ads
 * (`সবুজ স্যারের ICT`, `NAZMUL'S BATCH`, `শুভ স্যারের ICT ল্যাব`), weathered dark-green `Energypac`
 * signboard behind overhanging lush green trees, and gritty 1-storey weathered concrete shop
 * (`আল-আমিন ডে...`) with rusty brown rolling shutters & mossy roof parapet!
 */
function add85KjaShopRowWithEnergypac(staticG, dynamicG, highDetailG, bank, phys, { cx, cz, rotY, w = 19.5, d = 7.6 }) {
  const gfH = 3.35;
  phys.addOBB(cx, cz, w, d, rotY, gfH + 3.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // LEFT/NW HALF (-9.6 .. +1.6): Low roadside compound wall plastered edge-to-edge with `seg_02_06` HSC coaching ads!
  const wallW = 11.4;
  const wallCx = -w * 0.5 + wallW * 0.5;
  box(g, [wallW, 2.35, 0.36], [wallCx, 1.175, d * 0.5 - 0.15], bank.rawConcreteGrey);
  box(g, [wallW + 0.14, 0.12, 0.44], [wallCx, 2.40, d * 0.5 - 0.15], bank.weatheredGreyCream, { castShadow: false });
  addFullUvBox(g, [wallW - 0.35, 2.05, 0.05], [wallCx, 1.18, d * 0.5 + 0.06], bank.kjaCoachingWall);
  // Courtyard concrete apron behind wall + authentic weathered dark-green `Energypac` steel-mounted billboard (`seg_02_06`!)
  box(g, [wallW + 0.6, 0.05, d - 0.4], [wallCx, 0.025, -0.2], bank.concrete, { castShadow: false });
  for (const px of [wallCx - 3.0, wallCx + 1.4]) {
    box(g, [0.16, 5.2, 0.16], [px, 2.6, d * 0.5 - 1.45], bank.steelDark);
  }
  addBannerBox(
    dg,
    bank,
    {
      topTag: 'POWER · ENGINEERING',
      title: 'Energypac',
      subtitle: 'এনার্জিপ্যাক ইঞ্জিনিয়ারিং লিমিটেড · খুলনা',
      bg: '#234a34',
      headerBg: '#1b3b29',
      fg: '#e6eee8',
      subFg: '#cbd8ce',
      border: '#385c46',
      width: 720,
      height: 220,
    },
    [wallCx - 0.8, 4.15, d * 0.5 - 1.32],
    0,
    6.4,
    1.85,
  );

  // RIGHT/SE HALF (+1.8 .. +9.75): Gritty 1-storey weathered concrete shop (`আল-আমিন`, `seg_02_06` right!)
  const shopW = w - wallW - 0.2;
  const shopCx = w * 0.5 - shopW * 0.5;
  box(g, [shopW + 0.25, FOOTPATH_H, d + 0.4], [shopCx, FOOTPATH_H * 0.5, 0.14], bank.concrete, { castShadow: false });
  box(g, [shopW, gfH, d], [shopCx, FOOTPATH_H + gfH * 0.5, 0], bank.rawConcreteGrey, { uvScale: 2.6 });
  box(g, [shopW + 0.45, 0.20, d + 0.72], [shopCx, FOOTPATH_H + gfH + 0.10, 0.28], bank.weatheredGreyCream);
  box(g, [shopW + 0.10, 0.92, 0.26], [shopCx, FOOTPATH_H + gfH + 0.62, d * 0.5 + 0.04], bank.weatheredGreyCream);
  // Two rusty brown / grey weathered rolling shutter bays (`seg_02_06` right!)
  const sbw = (shopW - 0.5) * 0.5;
  for (let i = 0; i < 2; i++) {
    const bx = shopCx - (shopW - 0.5) * 0.25 + i * sbw;
    box(g, [sbw - 0.24, 2.48, 0.12], [bx, FOOTPATH_H + 1.28, d * 0.5 + 0.04], i === 0 ? bank.shutterRust : bank.shutterGrey);
    box(g, [sbw - 0.18, 0.18, 0.22], [bx, FOOTPATH_H + 2.58, d * 0.5 + 0.08], bank.steelDark);
  }
  addBannerBox(
    dg, bank,
    { title: 'আল-আমিন ডেকোরেটর ও টেলিকম', subtitle: '৮৫ খানজাহান আলী রোড · খুলনা', bg: '#1e2b36', fg: '#e2e8f0', subFg: '#cbd5e1', border: '#475569', width: 560, height: 145 },
    [shopCx, FOOTPATH_H + 3.06, d * 0.5 + 0.20], 0, shopW - 0.4, 0.62,
  );
}

/**
 * 86 Khan Jahan Ali Road (`seg_02_04` 1:1 Real Street View!):
 * Iconic 3-Storey Pale Ice-Blue Chamfered Corner Open-Veranda Building with dark shaded open balconies
 * on every floor, slim blue piers, thin iron grill bars, flat entrance canopy & adjacent weathered 2-storey house!
 */
function add86KjaPaleBlueCornerBuilding(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 17.5, d = 9.2 }) {
  const mainW = 11.8;
  const oldW = w - mainW - 0.3;
  const mainOffX = -w * 0.5 + mainW * 0.5;
  const oldOffX = w * 0.5 - oldW * 0.5;
  const gfH = 3.55;
  const flH = 2.95;
  const totalH = FOOTPATH_H + gfH + flH * 2;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // 1) Main 3-Storey Pale Ice-Blue Chamfered Open-Veranda Corner Block (`seg_02_04` center-right!)
  // Full-width concrete plinth spanning BOTH blue corner block & adjacent weathered house (eliminates green grass sliver!)
  box(g, [w + 0.35, FOOTPATH_H, d + 0.60], [0, FOOTPATH_H * 0.5, 0.16], bank.concrete, { castShadow: false });
  // Ground floor recessed shaded shop/entry opening + projecting flat blue concrete entrance canopy
  box(g, [mainW, gfH, d - 0.6], [mainOffX, FOOTPATH_H + gfH * 0.5, -0.3], bank.paleIceBlueWall, { uvScale: 2.6 });
  box(g, [3.6, 2.55, 0.14], [mainOffX + 3.2, FOOTPATH_H + 1.32, d * 0.5 - 0.22], bank.shutterGrey);
  box(g, [3.7, 0.20, 0.24], [mainOffX + 3.2, FOOTPATH_H + 2.62, d * 0.5 - 0.18], bank.steelDark);
  box(g, [4.6, 0.26, 1.45], [mainOffX + 3.2, FOOTPATH_H + 2.96, d * 0.5 + 0.35], bank.paleIceBlueWall);
  box(g, [3.4, 2.52, 0.14], [mainOffX - 3.6, FOOTPATH_H + 1.30, d * 0.5 - 0.22], bank.shutterGrey);
  box(g, [2.8, 2.52, 0.14], [mainOffX - 0.2, FOOTPATH_H + 1.30, d * 0.5 - 0.22], bank.shutterBlue);

  // Recessed dark core behind open veranda galleries on Floor 1 & Floor 2 (`seg_02_04`!)
  box(g, [mainW, flH * 2, d - 1.25], [mainOffX, FOOTPATH_H + gfH + flH, -0.625], bank.paleIceBlueWall, { uvScale: 2.8 });
  box(g, [mainW - 0.4, flH * 2 - 0.2, 0.12], [mainOffX, FOOTPATH_H + gfH + flH, d * 0.5 - 1.22], bank.verandaShadow, { castShadow: false });
  for (let f = 0; f < 2; f++) {
    const fy = FOOTPATH_H + gfH + f * flH;
    box(g, [mainW + 0.26, 0.20, d + 0.35], [mainOffX, fy, 0.10], bank.paleIceBlueWall);
    box(g, [mainW + 0.08, 0.96, 0.20], [mainOffX, fy + 0.56, d * 0.5 + 0.06], bank.paleIceBlueWall);
    box(g, [mainW + 0.16, 0.28, 0.24], [mainOffX, fy + flH - 0.15, d * 0.5 + 0.06], bank.paleIceBlueWall);
    for (let pi = 0; pi <= 4; pi++) {
      const px = mainOffX - (mainW - 0.6) * 0.5 + pi * ((mainW - 0.6) / 4);
      box(g, [0.34, flH, 0.34], [px, fy + flH * 0.5, d * 0.5 + 0.04], bank.paleIceBlueWall);
      if (pi < 4) {
        const bx = px + (mainW - 0.6) / 8;
        for (const gx of [-0.8, -0.25, 0.25, 0.8]) {
          box(g, [0.025, 1.55, 0.025], [bx + gx, fy + 1.82, d * 0.5 + 0.06], bank.steelDark, { castShadow: false });
        }
      }
    }
    // Side-wall open veranda bays on the SE face (`seg_02_04` right elevation!)
    box(g, [0.22, 0.96, d - 0.4], [mainOffX + mainW * 0.5 + 0.04, fy + 0.56, 0], bank.paleIceBlueWall);
    box(g, [0.12, 1.55, d - 1.4], [mainOffX + mainW * 0.5 - 0.08, fy + 1.82, 0], bank.verandaShadow, { castShadow: false });
  }
  box(g, [mainW + 0.24, 0.92, 0.24], [mainOffX, totalH + 0.46, d * 0.5 + 0.06], bank.paleIceBlueWall);
  box(g, [2.6, 1.85, 2.8], [mainOffX - 1.8, totalH + 0.92, -0.6], bank.paleIceBlueWall);

  // 2) Adjacent Weathered Old 2-Storey Dark-Grey Plaster House (`seg_02_04` far right edge!)
  const oldH = 6.2;
  box(g, [oldW, oldH, d - 0.8], [oldOffX, FOOTPATH_H + oldH * 0.5, -0.4], bank.rawConcreteGrey, { uvScale: 2.4 });
  box(g, [oldW + 0.2, 0.22, d - 0.5], [oldOffX, FOOTPATH_H + oldH + 0.1, -0.4], bank.weatheredGreyCream);
  box(g, [oldW - 0.6, 2.45, 0.12], [oldOffX, FOOTPATH_H + 1.28, d * 0.5 - 0.36], bank.shutterRust);
  addFullUvBox(g, [1.85, 1.45, 0.14], [oldOffX, FOOTPATH_H + 4.45, d * 0.5 - 0.36], bank.glassCurtainB);
  box(g, [2.2, 0.12, 0.34], [oldOffX, FOOTPATH_H + 5.25, d * 0.5 - 0.26], bank.weatheredGreyCream);
}

/**
 * 82 Khan Jahan Ali Road (`seg_02_07` & `seg_02_08` 1:1 Real Street View!):
 * Iconic 7-Storey Peach-Terracotta & Cool-Grey Apartment Tower with stacked projecting WHITE box balconies
 * and BRIGHT COBALT-BLUE reflective glass doors + dark grey closed ground shutters!
 */
function add82KjaCobaltBlueTower(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 17.5, d = 9.6 }) {
  const gfH = 3.65;
  const flH = 3.0;
  const floors = 7;
  const totalH = FOOTPATH_H + gfH + (floors - 1) * flH;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.5);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Main tower core (peach-terracotta flanking vertical bands + slate-grey center band matching `seg_02_07`!)
  box(g, [w + 0.3, FOOTPATH_H, d + 0.5], [0, FOOTPATH_H * 0.5, 0.16], bank.concrete, { castShadow: false });
  box(g, [w, totalH - FOOTPATH_H, d], [0, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, 0], bank.peachWall, { uvScale: 3.0 });
  box(g, [w * 0.42, totalH - FOOTPATH_H, d + 0.08], [0, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, 0.02], bank.mohsinSilverGrey, { uvScale: 3.0 });

  // Ground floor raw grey closed shutters (`seg_02_07`!)
  const bays = 4;
  const bw = (w - 0.8) / bays;
  for (let i = 0; i < bays; i++) {
    const bx = -(w - 0.8) * 0.5 + (i + 0.5) * bw;
    box(g, [0.34, gfH, 0.36], [bx - bw * 0.5, FOOTPATH_H + gfH * 0.5, d * 0.5], bank.rawConcreteGrey);
    box(g, [bw - 0.28, 2.55, 0.14], [bx, FOOTPATH_H + 1.32, d * 0.5 + 0.04], i % 2 === 0 ? bank.shutterGrey : bank.shutterBlue);
    box(g, [bw - 0.22, 0.20, 0.24], [bx, FOOTPATH_H + 2.66, d * 0.5 + 0.08], bank.steelDark);
  }
  box(g, [w + 0.35, 0.22, d + 0.42], [0, FOOTPATH_H + gfH, 0.08], bank.crispModernWhite);

  // 6 Upper Floors: Stacked Projecting Crisp-White Balcony Boxes + Bright Cobalt-Blue Reflective Glass (`seg_02_07`!)
  for (let f = 1; f < floors; f++) {
    const fy = FOOTPATH_H + gfH + (f - 1) * flH;
    box(g, [w + 0.32, 0.16, d + 0.32], [0, fy + flH, 0], bank.crispModernWhite);
    for (const [bx, isBalc] of [[-5.6, true], [0.0, true], [5.6, false]]) {
      const lit = (f * 3 + (bx > 0 ? 1 : 0)) % 5 === 0;
      const blueWin = (f + (bx < 0 ? 1 : 0)) % 2 === 0 ? bank.royalBlueGlass : bank.royalBlueGlassB;
      addFullUvBox(lit ? dg : g, [3.3, 1.85, 0.14], [bx, fy + 1.56, d * 0.5 + 0.04], lit ? bank.warmWindowLit : blueWin);
      if (isBalc) {
        // Signature stacked projecting crisp white concrete balcony boxes from `seg_02_07`!
        box(g, [3.85, 0.16, 1.05], [bx, fy + 0.10, d * 0.5 + 0.52], bank.crispModernWhite);
        box(g, [3.85, 0.96, 0.16], [bx, fy + 0.56, d * 0.5 + 0.96], bank.crispModernWhite);
        box(g, [0.16, 0.96, 1.02], [bx - 1.84, fy + 0.56, d * 0.5 + 0.50], bank.crispModernWhite);
        box(g, [0.16, 0.96, 1.02], [bx + 1.84, fy + 0.56, d * 0.5 + 0.50], bank.crispModernWhite);
        // Slim black MS vertical security bars above white balcony box
        for (const rb of [-1.2, -0.4, 0.4, 1.2]) {
          box(g, [0.025, 1.75, 0.025], [bx + rb, fy + 1.92, d * 0.5 + 0.94], bank.steelDark, { castShadow: false });
        }
      } else {
        box(g, [3.5, 0.12, 0.34], [bx, fy + 2.52, d * 0.5 + 0.16], bank.crispModernWhite);
        if (f % 2 === 0) box(g, [0.66, 0.44, 0.28], [bx + 1.2, fy + 0.46, d * 0.5 + 0.18], bank.acBox);
      }
    }
    // Side walls with cobalt-blue windows
    for (const side of [-1, 1]) {
      for (const sz of [-2.4, 2.4]) {
        addFullUvBox(g, [0.14, 1.52, 2.2], [side * (w * 0.5 + 0.05), fy + 1.52, sz], bank.royalBlueGlass);
        box(g, [0.30, 0.11, 2.45], [side * (w * 0.5 + 0.14), fy + 2.34, sz], bank.crispModernWhite);
      }
    }
  }
  box(g, [w + 0.20, 0.95, 0.24], [0, totalH + 0.48, d * 0.5], bank.crispModernWhite);
  box(g, [3.2, 2.4, 3.2], [0, totalH + 1.2, -0.4], bank.mohsinSilverGrey);
  cylinder(g, 0.56, 0.60, 1.25, [4.2, totalH + 0.68, -0.8], bank.waterTank, 10);
}

/**
 * 82 KJA West Neighbour (`seg_02_07` center-left): Gritty 2-Storey Exposed Dark-Brick & Concrete Roadside Shop
 * with weathered red-and-white `রবি` fascia board bridging 82 KJA Tower toward Kaborkhana More!
 */
function add82KjaDarkBrickRobiShop(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 11.5, d = 8.4 }) {
  const h = 6.6;
  phys.addOBB(cx, cz, w, d, rotY, h + 1.0);
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);
  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  box(g, [w, h, d], [0, FOOTPATH_H + h * 0.5, 0], bank.terracottaWall, { uvScale: 2.2 });
  box(g, [w + 0.24, 0.22, d + 0.26], [0, FOOTPATH_H + 3.45, 0.05], bank.rawConcreteGrey);
  box(g, [w + 0.16, 0.72, 0.24], [0, FOOTPATH_H + h + 0.36, d * 0.5], bank.terracottaWall);
  // 3 gritty shutter bays + corrugated tin eave
  const tin = box(g, [w + 0.3, 0.08, 1.25], [0, FOOTPATH_H + 2.82, d * 0.5 + 0.52], bank.corrugatedTin);
  tin.rotation.x = 0.18;
  for (const [bx, sh] of [[-3.5, bank.shutterRust], [0, bank.shutterGrey], [3.5, bank.shutterBlue]]) {
    box(g, [3.1, 2.52, 0.14], [bx, FOOTPATH_H + 1.30, d * 0.5 + 0.04], sh);
    box(g, [3.2, 0.18, 0.22], [bx, FOOTPATH_H + 2.62, d * 0.5 + 0.08], bank.steelDark);
  }
  for (const wx of [-3.2, 0, 3.2]) {
    addFullUvBox(g, [1.65, 1.35, 0.12], [wx, FOOTPATH_H + 4.95, d * 0.5 + 0.04], bank.glassCurtainB);
    box(g, [1.95, 0.10, 0.28], [wx, FOOTPATH_H + 5.72, d * 0.5 + 0.12], bank.rawConcreteGrey);
  }
  addBannerBox(
    dg, bank,
    { title: 'রবি · মোবাইল ও স্টোর', subtitle: '৮২ খানজাহান আলী রোড', bg: '#991b1b', fg: '#ffffff', subFg: '#fde68a', border: '#7f1d1d', width: 480, height: 145 },
    [-1.8, FOOTPATH_H + 3.22, d * 0.5 + 0.22], 0, 4.6, 0.74,
  );
}

/**
 * 87-88 Khan Jahan Ali Road: 2-Storey Cream Commercial Block featuring
 * Islami Bank Bangladesh ATM Booth + Molla Steel & Furniture + Rainbow (রংধনু) Shops + BCS Pole Banner!
 */
function addIslamiBankAtmAndMollaSteel(staticG, dynamicG, highDetailG, bank, phys, { cx, cz, rotY, w = 18.5, d = 8.2 }) {
  const gfH = 3.65;
  const ufH = 3.15;
  const totalH = FOOTPATH_H + gfH + ufH;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.0);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  box(g, [w + 0.3, FOOTPATH_H, d + 0.5], [0, FOOTPATH_H * 0.5, 0.18], bank.concrete, { castShadow: false });
  box(g, [w, gfH + ufH, d], [0, FOOTPATH_H + (gfH + ufH) * 0.5, 0], bank.creamWall, { uvScale: 2.8 });
  box(g, [w + 0.35, 0.22, d + 0.35], [0, FOOTPATH_H + gfH, 0], bank.marbleWhite);
  box(g, [w + 0.35, 0.22, d + 0.35], [0, totalH, 0], bank.marbleWhite);
  box(g, [w + 0.20, 0.85, 0.22], [0, totalH + 0.42, d * 0.5], bank.creamWall);

  // Left Bay (x = -6.0): Glowing Green & White ISLAMI BANK BANGLADESH ATM Booth with Full-Frame Illuminated ATM Interior!
  box(g, [5.4, gfH, 0.26], [-6.1, FOOTPATH_H + gfH * 0.5, d * 0.5 + 0.04], bank.mosqueGreen);
  box(g, [4.2, 0.14, 0.42], [-6.1, FOOTPATH_H + 0.07, d * 0.5 + 0.24], bank.marbleWhite, { castShadow: false });
  addFullUvBox(dg, [3.8, 2.38, 0.14], [-6.1, FOOTPATH_H + 1.28, d * 0.5 + 0.12], bank.shopShowcaseAtm);
  box(g, [0.08, 2.40, 0.20], [-6.1, FOOTPATH_H + 1.28, d * 0.5 + 0.16], bank.aluminum);
  addBannerBox(
    dg,
    bank,
    {
      topTag: '24 HOURS FAST CASH · 87 KHAN JAHAN ALI RD',
      title: 'এটিএম · ইসলামী ব্যাংক বাংলাদেশ লিঃ',
      subtitle: 'ISLAMI BANK BANGLADESH PLC · ATM BOOTH',
      bg: '#006a4e',
      headerBg: '#004d38',
      fg: '#ffffff',
      subFg: '#fef08a',
      border: '#ffffff',
      width: 680,
      height: 190,
    },
    [-6.1, FOOTPATH_H + 3.22, d * 0.5 + 0.28],
    0,
    5.6,
    1.05,
    { emissiveDay: 0.38, emissiveNight: 1.70 },
  );

  // Center Bay (x = 0.0): মোল্লা স্টীল এন্ড ফার্নিচার (Red/White signboard + metallic steel almirah display tucked neatly under awning!)
  box(g, [5.6, 2.55, 0.14], [0.0, FOOTPATH_H + 1.32, d * 0.5 + 0.05], bank.shutterGrey);
  if (highDetailG) {
    const hg = new THREE.Group();
    hg.position.set(cx, 0, cz);
    hg.rotation.y = rotY;
    highDetailG.add(hg);
    addFullUvBox(hg, [0.88, 1.84, 0.38], [-1.35, FOOTPATH_H + 0.92, d * 0.5 + 0.22], bank.almirahSilver);
    addFullUvBox(hg, [0.88, 1.84, 0.38], [1.35, FOOTPATH_H + 0.92, d * 0.5 + 0.22], bank.almirahBlue);
  }
  addBannerBox(
    dg,
    bank,
    {
      topTag: '৮৭ খানজাহান আলী রোড · খুলনা',
      title: 'মোল্লা স্টীল এন্ড ফার্নিচার',
      subtitle: 'আলমারি, খাট ও অফিস ফার্নিচার শোরুম',
      bg: '#ffffff',
      headerBg: '#b91c1c',
      fg: '#b91c1c',
      subFg: '#0f172a',
      border: '#b91c1c',
      width: 680,
      height: 195,
    },
    [0.0, FOOTPATH_H + 3.22, d * 0.5 + 0.28],
    0,
    5.8,
    1.05,
  );

  // Right Bay (x = +6.1): রংধনু · RAINBOW Corrugated Shutter Shop
  box(g, [5.4, 2.55, 0.14], [6.1, FOOTPATH_H + 1.32, d * 0.5 + 0.05], bank.shutterBlue);
  addBannerBox(
    dg,
    bank,
    {
      title: 'রংধনু · RAINBOW',
      subtitle: 'পেইন্টস, গ্লাস ও হার্ডওয়্যার হাউস · ৮৮ কেজেএ রোড',
      bg: '#1e1b4b',
      fg: '#ffffff',
      subFg: '#fde047',
      stripeA: '#ef4444',
      stripeB: '#22c55e',
      border: '#facc15',
      width: 620,
      height: 180,
    },
    [6.1, FOOTPATH_H + 3.22, d * 0.5 + 0.28],
    0,
    5.6,
    1.02,
  );

  // Upper floor recessed full-UV DSLR Thai-aluminum windows (alternating Variant A & B!) & concrete chajja sunshades
  for (let wi = 0; wi < 4; wi++) {
    const wx = [-6.0, -2.0, 2.0, 6.0][wi];
    addFullUvBox(g, [2.2, 1.55, 0.14], [wx, FOOTPATH_H + gfH + 1.52, d * 0.5 + 0.04], wi % 2 === 0 ? bank.glassCurtain : bank.glassCurtainB);
    box(g, [2.5, 0.14, 0.42], [wx, FOOTPATH_H + gfH + 2.38, d * 0.5 + 0.18], bank.marbleWhite);
    box(g, [2.36, 0.09, 0.24], [wx, FOOTPATH_H + gfH + 0.72, d * 0.5 + 0.10], bank.marbleWhite);
  }
  // Detailed side-wall architectural elevation (windows, chajjas, pilasters, AC unit, PVC downpipe & rooftop stairhead/tank — eliminates blank cream side wall in Shot 02!)
  for (const side of [-1, 1]) {
    const sx = side * (w * 0.5 + 0.04);
    for (const sz of [-1.9, 1.9]) {
      addFullUvBox(g, [0.14, 1.52, 2.05], [sx, FOOTPATH_H + gfH + 1.52, sz], sz > 0 ? bank.glassCurtain : bank.glassCurtainB);
      box(g, [0.38, 0.13, 2.32], [sx + side * 0.14, FOOTPATH_H + gfH + 2.34, sz], bank.marbleWhite);
      box(g, [0.24, 0.09, 2.18], [sx + side * 0.08, FOOTPATH_H + gfH + 0.74, sz], bank.marbleWhite);
    }
    box(g, [0.24, gfH + ufH, 0.36], [sx, FOOTPATH_H + (gfH + ufH) * 0.5, d * 0.5 - 0.12], bank.marbleWhite);
    box(g, [0.24, gfH + ufH, 0.36], [sx, FOOTPATH_H + (gfH + ufH) * 0.5, -d * 0.5 + 0.12], bank.marbleWhite);
    box(g, [0.28, 0.44, 0.66], [sx + side * 0.14, FOOTPATH_H + gfH + 0.52, 0.0], bank.acBox);
    cylinder(g, 0.055, 0.055, totalH - 0.3, [sx + side * 0.10, (totalH + 0.3) * 0.5, d * 0.5 - 0.55], bank.pvcPipe, 7);
  }
  box(g, [2.8, 1.95, 2.8], [-2.5, totalH + 0.98, -0.4], bank.marbleWhite);
  box(g, [3.1, 0.16, 3.1], [-2.5, totalH + 1.98, -0.4], bank.terracottaWall);
  cylinder(g, 0.52, 0.56, 1.15, [3.2, totalH + 0.62, -0.8], bank.waterTank, 10);
}

/**
 * 88 Khan Jahan Ali Road (Immediately NW of Khulna Alia Kamil Madrasah Main Gate — `seg_01_05`!):
 * 1:1 Authentic 3-Storey Warm Mustard/Ochre Concrete `জান্নাতুন খাতুন এতিমখানা` Academic Streetfront Block
 * with DEEP RECESSED COLONNADED HORIZONTAL VERANDA GALLERIES on Floor 1 & Floor 2, rhythmic square piers,
 * continuous horizontal chajja slabs, ground-floor book/stationery shops & bright blue tarp awnings!
 */
function addJannatunKhatunEtimkhanaFront(staticG, dynamicG, highDetailG, bank, phys, { cx, cz, rotY, w = 23.0, d = 2.6 }) {
  const gfH = 3.35;
  const flH = 2.95;
  const totalH = FOOTPATH_H + gfH + flH * 2;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Main ground + upper solid rear core recessed by 0.95m behind the front veranda line (authentic 3D veranda depth!)
  box(g, [w + 0.2, FOOTPATH_H, d + 0.4], [0, FOOTPATH_H * 0.5, 0.12], bank.concrete, { castShadow: false });
  box(g, [w, gfH, d], [0, FOOTPATH_H + gfH * 0.5, 0], bank.ochreWall, { uvScale: 2.6 });
  // Recessed dark-shaded upper core wall behind the colonnaded open veranda galleries (`seg_01_05`!)
  box(g, [w, flH * 2, d - 0.90], [0, FOOTPATH_H + gfH + flH, -0.45], bank.ochreWall, { uvScale: 2.8 });
  box(g, [w - 0.4, flH * 2 - 0.2, 0.10], [0, FOOTPATH_H + gfH + flH, d * 0.5 - 0.90], bank.verandaShadow, { castShadow: false });

  // Continuous horizontal veranda floor slabs, projecting sunshade lintels & solid mustard parapet walls across Floors 1 & 2!
  for (let f = 0; f < 2; f++) {
    const fy = FOOTPATH_H + gfH + f * flH;
    box(g, [w + 0.40, 0.22, d + 0.65], [0, fy, 0.18], bank.creamWall);
    // Solid lower veranda balustrade wall (0.98m tall)
    box(g, [w + 0.08, 0.98, 0.22], [0, fy + 0.56, d * 0.5 + 0.06], bank.ochreWall);
    box(g, [w + 0.18, 0.10, 0.28], [0, fy + 1.08, d * 0.5 + 0.06], bank.creamWall);
    // Projecting upper drop-beam / sunshade lintel
    box(g, [w + 0.24, 0.34, 0.30], [0, fy + flH - 0.18, d * 0.5 + 0.08], bank.ochreWall);
    // Rhythmic square veranda colonnade piers + recessed arched/framed windows inside the shaded corridor!
    const cols = 7;
    const cw = (w - 0.8) / cols;
    for (let i = 0; i <= cols; i++) {
      const px = -(w - 0.8) * 0.5 + i * cw;
      box(g, [0.34, flH - 0.10, 0.34], [px, fy + flH * 0.5, d * 0.5 + 0.04], bank.ochreWall);
      if (i < cols) {
        const bx = px + cw * 0.5;
        addFullUvBox(g, [1.75, 1.38, 0.12], [bx, fy + 1.72, d * 0.5 - 0.84], i % 2 === 0 ? bank.glassCurtain : bank.glassCurtainB);
        // Authentic thin MS steel vertical safety grill bars across Etimkhana upper veranda openings
        for (const gx of [-0.95, -0.32, 0.32, 0.95]) {
          box(g, [0.026, 1.48, 0.026], [bx + gx, fy + 1.82, d * 0.5 + 0.06], bank.steelDark, { castShadow: false });
        }
      }
    }
  }
  // Crisp roof slab & stepped parapet wall with Bengali header
  box(g, [w + 0.42, 0.24, d + 0.72], [0, totalH, 0.20], bank.creamWall);
  box(g, [w + 0.16, 1.08, 0.26], [0, totalH + 0.54, d * 0.5 + 0.06], bank.ochreWall);
  box(g, [w + 0.28, 0.14, 0.34], [0, totalH + 1.12, d * 0.5 + 0.06], bank.creamWall);

  // Ground-floor roadside shops matching `seg_01_05` & `seg_01_07` (corrugated shutters, rusted tin eaves & weathered canvas awnings!)
  const shops = 6;
  const sw = (w - 0.6) / shops;
  const eaveTin = box(g, [w + 0.3, 0.08, 1.35], [0, FOOTPATH_H + 2.66, d * 0.5 + 0.58], bank.corrugatedTin);
  eaveTin.rotation.x = 0.20;
  for (let i = 0; i < shops; i++) {
    const sx = -(w - 0.6) * 0.5 + (i + 0.5) * sw;
    box(g, [0.22, gfH, 0.28], [sx - sw * 0.5, FOOTPATH_H + gfH * 0.5, d * 0.5], bank.creamWall);
    box(g, [sw - 0.22, 2.45, 0.12], [sx, FOOTPATH_H + 1.26, d * 0.5 + 0.04], i % 3 === 0 ? bank.shutterRust : (i % 3 === 1 ? bank.shutterGrey : bank.shutterGreen));
    if (i === 1 || i === 3) {
      const tarp = box(g, [sw - 0.12, 0.05, 1.48], [sx, FOOTPATH_H + 2.38, d * 0.5 + 0.88], i === 1 ? bank.blueTarp : bank.weatheredGreyCream, { castShadow: false });
      tarp.rotation.x = 0.28;
      if (highDetailG) {
        const hg = new THREE.Group();
        hg.position.set(cx, 0, cz);
        hg.rotation.y = rotY;
        highDetailG.add(hg);
        cylinder(hg, 0.028, 0.032, 2.25, [sx - sw * 0.42, FOOTPATH_H + 1.12, d * 0.5 + 1.52], bank.steelDark, 6);
        cylinder(hg, 0.028, 0.032, 2.25, [sx + sw * 0.42, FOOTPATH_H + 1.12, d * 0.5 + 1.52], bank.steelDark, 6);
      }
    }
  }

  // Authentic concrete parapet header: জান্নাতুন খাতুন এতিমখানা (`seg_01_05` & `seg_01_07`)
  addBannerBox(
    dg,
    bank,
    {
      title: 'জান্নাতুন খাতুন এতিমখানা',
      subtitle: '৮৮, খানজাহান আলী রোড · খুলনা',
      bg: '#d9c088',
      fg: '#5a2818',
      subFg: '#3f2e1e',
      border: '#8c6d3f',
      width: 900,
      height: 180,
    },
    [0, totalH + 0.54, d * 0.5 + 0.22],
    0,
    12.8,
    0.88,
  );
  addBannerBox(dg, bank, { title: 'স্মার্ট পাওয়ার · আল হেলাল ভ্যারাইটি', subtitle: '৮৮ খানজাহান আলী রোড', bg: '#e8e2d6', fg: '#991b1b', subFg: '#1e293b', border: '#64748b', width: 520, height: 145 }, [-5.4, FOOTPATH_H + 3.04, d * 0.5 + 0.22], 0, 4.4, 0.68);
  addBannerBox(dg, bank, { title: 'স্টীলটেক · এস.আর স্টীল এন্ড ফার্নিচার', subtitle: 'খুলনা আলিয়া মাদ্রাসা সংলগ্ন', bg: '#ece6da', fg: '#1e293b', subFg: '#7f1d1d', border: '#475569', width: 520, height: 145 }, [5.4, FOOTPATH_H + 3.04, d * 0.5 + 0.22], 0, 4.4, 0.68);
}

/**
 * 105 & 88 Khan Jahan Ali Road Corrugated Tin-Roof Roadside Shops (`seg_01_05` SE & `seg_01_07` NW):
 * SE right of Alia Gate carries the REAL yellow/red `Bright Academy` tin-shop banner seen in `seg_01_05`!
 */
function addAliaSeTinShops(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 22.0, d = 2.2, isAliaSe = true }) {
  const h = 3.05;
  phys.addOBB(cx, cz, w, d, rotY, h + 0.6);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  box(g, [w, h, d], [0, FOOTPATH_H + h * 0.5, 0], bank.weatheredGreyCream);
  const roof = box(g, [w + 0.6, 0.10, d + 1.45], [0, FOOTPATH_H + h + 0.36, 0.36], bank.corrugatedTin);
  roof.rotation.x = 0.14;
  const bays = Math.max(4, Math.round(w / 3.5));
  const bw = (w - 0.5) / bays;
  for (let i = 0; i < bays; i++) {
    const bx = -(w - 0.5) * 0.5 + (i + 0.5) * bw;
    box(g, [bw - 0.22, 2.38, 0.12], [bx, FOOTPATH_H + 1.22, d * 0.5 + 0.04], i % 3 === 0 ? bank.shutterRust : (i % 3 === 1 ? bank.shutterGrey : bank.shutterGreen));
  }
  if (isAliaSe) {
    // 1:1 Authentic `seg_01_05` right of Alia Gate: `Bright Academy` yellow/red signboard on the weathered corrugated tin shop!
    addBannerBox(dg, bank, { title: 'Bright Academy', subtitle: '৩য় থেকে আলিম একাডেমিক ব্যাচ · খুলনা', bg: '#e8c448', fg: '#991b1b', subFg: '#1f2937', border: '#7f1d1d', width: 580, height: 155 }, [-4.4, FOOTPATH_H + 2.66, d * 0.5 + 0.24], 0, 5.2, 0.78);
    addBannerBox(dg, bank, { title: 'আলিয়া গেট স্টেশনারি ও টি স্টল', subtitle: '১০৫ খানজাহান আলী রোড', bg: '#e6dfd2', fg: '#1e3a8a', subFg: '#475569', border: '#64748b', width: 560, height: 145 }, [4.8, FOOTPATH_H + 2.66, d * 0.5 + 0.24], 0, 4.8, 0.68);
  } else {
    // Authentic `seg_01_07` weathered roadside steel & hardware tin shops between ATM and Etimkhana!
    addBannerBox(dg, bank, { title: 'খুলনা স্টিল ও হার্ডওয়্যার', subtitle: '৮৮ খানজাহান আলী রোড', bg: '#e6e0d4', fg: '#1e293b', subFg: '#7f1d1d', border: '#64748b', width: 560, height: 145 }, [0, FOOTPATH_H + 2.66, d * 0.5 + 0.24], 0, 4.8, 0.68);
  }
}

/**
 * SW-Side Real Compound Brick Portal Gates (Video 86 & 87 Khan Jahan Ali Rd):
 *  - Mode 'square': Tall Red-Brick & Cream Square Portal Gate with twin cream double metal gates painted `লা ডিফেন্স কোচিং`,
 *    flanked by corrugated tin shops & tall coconut palms behind!
 *  - Mode 'arch': Ornate Terracotta-Brick & Cream Archway Gate with curved pediment & lush shade trees behind!
 */
function addCompoundBrickPortalGate(staticG, dynamicG, highDetailG, bank, phys, {
  cx, cz, rotY, w = 17.5, mode = 'square',
}) {
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Flanking boundary walls or small corrugated tin shops
  const sideW = (w - 5.2) * 0.5;
  if (mode === 'square') {
    for (const side of [-1, 1]) {
      const sx = side * (2.6 + sideW * 0.5);
      box(g, [sideW, 2.85, 2.8], [sx, FOOTPATH_H + 1.425, -0.6], bank.creamWall);
      const tin = box(g, [sideW + 0.3, 0.08, 3.8], [sx, FOOTPATH_H + 2.98, -0.15], bank.corrugatedTin);
      tin.rotation.x = 0.14;
      box(g, [sideW - 0.6, 2.28, 0.12], [sx, FOOTPATH_H + 1.18, 0.84], side < 0 ? bank.shutterBlue : bank.shutterGreen);
      phys.addOBB(cx + Math.cos(rotY) * sx, cz - Math.sin(rotY) * sx, sideW, 3.0, rotY, 3.4);
    }
    // Tall Square Maroon-Brick Portal Frame + Weathered Cream Overhead Lintel + YELLOW-PAINTED Double Metal Gates (`seg_02_01`!)
    for (const px of [-2.55, 2.55]) {
      box(g, [0.92, 5.1, 0.92], [px, 2.55, 0.4], bank.deepMaroonWall);
      box(g, [1.06, 0.24, 1.06], [px, 5.18, 0.4], bank.weatheredGreyCream);
    }
    box(g, [6.15, 1.08, 0.86], [0, 4.78, 0.4], bank.weatheredGreyCream);
    box(g, [6.35, 0.18, 0.98], [0, 5.38, 0.4], bank.deepMaroonWall);
    // Authentic `seg_02_01` yellow-painted lower metal gate leaves + upper iron grill bars!
    for (const gx of [-1.06, 1.06]) {
      box(g, [1.96, 1.38, 0.08], [gx, FOOTPATH_H + 0.72, 0.42], bank.yellowGateMat);
      box(g, [1.96, 0.07, 0.08], [gx, FOOTPATH_H + 2.45, 0.42], bank.steelDark);
      for (let k = -0.78; k <= 0.79; k += 0.32) {
        box(g, [0.035, 1.06, 0.035], [gx + k, FOOTPATH_H + 1.92, 0.42], bank.steelDark, { castShadow: false });
      }
    }
    addBannerBox(
      dg,
      bank,
      {
        title: 'লা ডিফেন্স কোচিং',
        subtitle: '৮৭ খানজাহান আলী রোড · খুলনা',
        bg: '#d9b54a',
        fg: '#1e293b',
        subFg: '#7f1d1d',
        border: '#785a18',
        width: 560,
        height: 160,
      },
      [0, FOOTPATH_H + 0.85, 0.52],
      0,
      3.55,
      0.92,
    );
    phys.addOBB(cx, cz, 5.4, 1.1, rotY, 5.5);
  } else {
    // 1:1 Street-View White Concrete-Pillared Iron-Grill Boundary Wall + Terracotta-and-Cream Archway Gate (`seg_02_03`!)
    for (const side of [-1, 1]) {
      const sx = side * (2.5 + sideW * 0.5);
      // Lower crisp white panelled concrete wall + deep-rust vertical iron fence grilles (`seg_02_03`!)
      box(g, [sideW, 1.25, 0.36], [sx, 0.625, 0.4], bank.whiteWall);
      box(g, [sideW + 0.08, 0.12, 0.44], [sx, 1.30, 0.4], bank.weatheredGreyCream);
      box(g, [sideW, 0.07, 0.06], [sx, 2.28, 0.4], bank.heritageBrickRed, { castShadow: false });
      for (let rx = -sideW * 0.44; rx <= sideW * 0.45; rx += 0.42) {
        box(g, [0.035, 0.94, 0.035], [sx + rx, 1.80, 0.4], bank.heritageBrickRed, { castShadow: false });
      }
      box(g, [0.42, 2.45, 0.46], [sx + side * (sideW * 0.48), 1.225, 0.4], bank.whiteWall);
      box(g, [0.42, 2.45, 0.46], [sx, 1.225, 0.4], bank.whiteWall);
      phys.addOBB(cx + Math.cos(rotY) * sx, cz - Math.sin(rotY) * sx, sideW, 0.6, rotY, 2.5);
    }
    for (const px of [-2.40, 2.40]) {
      box(g, [0.92, 4.70, 0.92], [px, 2.35, 0.4], bank.peachWall);
      box(g, [1.08, 0.24, 1.08], [px, 4.78, 0.4], bank.heritageBrickRed);
    }
    box(g, [5.85, 1.08, 0.82], [0, 4.58, 0.4], bank.peachWall);
    box(g, [6.05, 0.20, 0.92], [0, 5.20, 0.4], bank.heritageBrickRed);
    box(g, [3.85, 2.65, 0.12], [0, FOOTPATH_H + 1.35, 0.42], bank.steelDark);
    phys.addOBB(cx, cz, 5.2, 1.1, rotY, 5.2);
    // Authentic Double-Pole WZPDCL Twin-Transformer Substation Platform (`seg_02_03`!) tucked beside the white boundary wall
    if (highDetailG) {
      const hg = new THREE.Group();
      hg.position.set(cx, 0, cz);
      hg.rotation.y = rotY;
      highDetailG.add(hg);
      const tx0 = -4.8;
      for (const px of [tx0 - 1.15, tx0 + 1.15]) {
        cylinder(hg, 0.11, 0.15, 8.2, [px, 4.1, 1.05], bank.poleConcrete, 8);
        // Authentic red-and-white KCC safety collar bands at pedestrian eye height
        cylinder(hg, 0.142, 0.145, 0.28, [px, 1.72, 1.05], bank.poleSafetyRed, 8);
        cylinder(hg, 0.139, 0.142, 0.22, [px, 1.98, 1.05], bank.marbleWhite, 8);
        cylinder(hg, 0.136, 0.139, 0.24, [px, 2.21, 1.05], bank.poleSafetyRed, 8);
      }
      // Galvanized diagonal X-bracing between twin substation poles + HV ceramic insulators!
      rodBetween(hg, [tx0 - 1.10, 5.45, 1.05], [tx0 + 1.10, 7.55, 1.05], 0.026, bank.aluminum, 4);
      rodBetween(hg, [tx0 + 1.10, 5.45, 1.05], [tx0 - 1.10, 7.55, 1.05], 0.026, bank.aluminum, 4);
      box(hg, [2.85, 0.14, 1.15], [tx0, 3.65, 1.05], bank.steelDark);
      box(hg, [2.95, 0.12, 0.16], [tx0, 7.65, 1.05], bank.steelDark, { castShadow: false });
      for (const ix of [-1.05, 0.0, 1.05]) {
        cylinder(hg, 0.055, 0.068, 0.24, [tx0 + ix, 7.82, 1.05], bank.ceramicWhite, 6);
      }
      for (const ox of [-0.62, 0.62]) {
        box(hg, [0.92, 1.28, 0.86], [tx0 + ox, 4.38, 1.05], bank.transformerSteel);
        // Side radiator cooling fins + yellow/red high-voltage danger warning plate on front face
        for (const fx of [-0.48, 0.48]) {
          box(hg, [0.06, 0.96, 0.68], [tx0 + ox + fx, 4.34, 1.05], bank.steelDark, { castShadow: false });
        }
        box(hg, [0.24, 0.20, 0.03], [tx0 + ox, 4.46, 1.50], bank.catEyeYellow, { castShadow: false });
        box(hg, [0.16, 0.06, 0.035], [tx0 + ox, 4.50, 1.51], bank.poleSafetyRed, { castShadow: false });
        cylinder(hg, 0.045, 0.055, 0.36, [tx0 + ox - 0.18, 5.18, 1.05], bank.ceramicWhite, 6);
        cylinder(hg, 0.045, 0.055, 0.36, [tx0 + ox + 0.18, 5.18, 1.05], bank.ceramicWhite, 6);
        // Insulated black HV feeder drop cables looping down from overhead insulators into transformer bushings!
        rodBetween(hg, [tx0 + (ox < 0 ? -1.05 : 1.05), 7.82, 1.05], [tx0 + ox + (ox < 0 ? -0.18 : 0.18), 5.36, 1.05], 0.016, bank.wireMat, 4);
        rodBetween(hg, [tx0, 7.82, 1.05], [tx0 + ox + (ox < 0 ? 0.18 : -0.18), 5.36, 1.05], 0.016, bank.wireMat, 4);
      }
    }
    // Authentic peeling Bangladeshi coaching posters pasted 100% flush onto the white concrete boundary wall panel!
    addFullUvBox(g, [2.35, 0.96, 0.04], [2.5 + sideW * 0.28, 0.72, 0.60], bank.streetPosters);
  }

  // Paved concrete interior compound courtyard & low brick planter bed behind compound gates/fences (eliminates bare CG lawn in Shot 03!)
  box(g, [w + 6.5, 0.04, 15.0], [0, 0.02, -6.8], bank.concrete, { castShadow: false, uvScale: 2.2 });
  box(g, [w + 0.8, 0.24, 0.75], [0, 0.12, -0.35], bank.brick, { castShadow: false });
  if (highDetailG) {
    for (const lx of [-5.8, -3.2, 3.4, 5.9]) {
      const sx = cx + Math.cos(rotY) * lx - Math.sin(rotY) * 0.55;
      const sz = cz - Math.sin(rotY) * lx - Math.cos(rotY) * 0.55;
      bank.botanicalQueue.shrub.push([sx, sz, 0.96, rotY + lx * 0.4, 0.18]);
    }
  }

  // Exact Real Street-View Species behind Compound Gates (`seg_02_01` & `seg_02_03`!)
  const backX = cx - Math.sin(rotY) * 6.5;
  const backZ = cz - Math.cos(rotY) * 6.5;
  const rightX = Math.cos(rotY);
  const rightZ = -Math.sin(rotY);
  if (mode === 'square') {
    // `seg_02_01`: Tall curved Coconut Palms + MASSIVE wide-umbrella Raintree overhanging the right + Banana clump inside!
    addKhulnaTree(bank, 'coconut',  backX - rightX * 3.8, backZ - rightZ * 3.8, 12.2, 941);
    addKhulnaTree(bank, 'coconut',  backX + rightX * 3.2, backZ + rightZ * 3.2, 11.4, 953);
    addKhulnaTree(bank, 'raintree', backX + rightX * 1.2 - Math.sin(rotY) * 2.4, backZ + rightZ * 1.2 - Math.cos(rotY) * 2.4, 11.8, 967);
    addKhulnaTree(bank, 'banana',   backX - rightX * 5.2 + Math.sin(rotY) * 2.6, backZ - rightZ * 5.2 + Math.cos(rotY) * 2.6, 4.1, 969);
  } else {
    // `seg_02_03`: Tall Coconut Palm behind Peach Gate + lush Mango + tall Mahogany + Jackfruit inside compound!
    addKhulnaTree(bank, 'mango',     backX - rightX * 3.4, backZ - rightZ * 3.4, 10.4, 977);
    addKhulnaTree(bank, 'mahogany',  backX + rightX * 3.8, backZ + rightZ * 3.8, 12.8, 989);
    addKhulnaTree(bank, 'jackfruit', backX - Math.sin(rotY) * 3.6, backZ - Math.cos(rotY) * 3.6, 9.8, 991);
  }
}

/**
 * 88-89 Khan Jahan Ali Road (SW Side — `seg_01_08`!):
 * 1:1 Authentic 3-Storey Weathered Grey-Cream Concrete Commercial Building with DEEP RECESSED OPEN VERANDA CORRIDORS
 * on Floor 1 & Floor 2 (`দি স্টীল কিং · The Steel King` + multi-color furniture shop signboards + steel almirah display),
 * flanked immediately on the right by the separate 1-storey corrugated tin-roof `ABU TALHA'S` (bright yellow/red) shop & coconut palms!
 */
function addSteelKingAndAbuTalhaBuilding(staticG, dynamicG, highDetailG, bank, phys, { cx, cz, rotY, w = 22.0, d = 9.6 }) {
  const mainW = 14.6;
  const shopW = 6.6;
  const mainOffX = -3.4;
  const shopOffX = 7.5;
  const gfH = 3.60;
  const flH = 3.05;
  const totalH = FOOTPATH_H + gfH + flH * 2;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // 1) MAIN 3-STOREY WEATHERED OFF-WHITE CONCRETE BUILDING (`The Steel King`, `seg_01_08`!)
  box(g, [mainW + 0.3, FOOTPATH_H, d + 0.65], [mainOffX, FOOTPATH_H * 0.5, 0.22], bank.concrete, { castShadow: false });
  box(g, [mainW, gfH, d], [mainOffX, FOOTPATH_H + gfH * 0.5, 0], bank.weatheredGreyCream, { uvScale: 2.8 });
  // Upper rear wall recessed by 1.35m so Floor 1 & Floor 2 have REAL sunlit-and-shaded Bangladeshi veranda corridors (never flat black void!)
  box(g, [mainW, flH * 2, d - 1.35], [mainOffX, FOOTPATH_H + gfH + flH, -0.675], bank.sandWall, { uvScale: 2.8 });
  // Side end-walls enclosing the recessed verandas cleanly
  for (const ex of [mainOffX - mainW * 0.5 + 0.22, mainOffX + mainW * 0.5 - 0.22]) {
    box(g, [0.44, flH * 2, d], [ex, FOOTPATH_H + gfH + flH, 0], bank.weatheredGreyCream);
  }
  for (let f = 0; f < 2; f++) {
    const fy = FOOTPATH_H + gfH + f * flH;
    // Projecting concrete floor slab & continuous veranda parapet wall (`seg_01_08`!)
    box(g, [mainW + 0.40, 0.24, d + 0.45], [mainOffX, fy, 0.14], bank.weatheredGreyCream);
    box(g, [mainW + 0.08, 1.02, 0.22], [mainOffX, fy + 0.58, d * 0.5 + 0.08], bank.weatheredGreyCream);
    box(g, [mainW + 0.22, 0.38, 0.26], [mainOffX, fy + flH - 0.20, d * 0.5 + 0.10], bank.weatheredGreyCream);
    // Slender vertical rectangular veranda columns + recessed apartment windows & teak doors inside each shaded gallery bay!
    for (let i = 0; i <= 4; i++) {
      const px = mainOffX - (mainW - 0.8) * 0.5 + i * ((mainW - 0.8) / 4);
      box(g, [0.32, flH - 0.10, 0.32], [px, fy + flH * 0.5, d * 0.5 + 0.06], bank.weatheredGreyCream);
      if (i < 4) {
        const wx = px + (mainW - 0.8) / 8;
        if (i % 2 === 0) {
          addFullUvBox(g, [1.85, 1.38, 0.12], [wx, fy + 1.62, d * 0.5 - 1.24], (f + i) % 2 === 0 ? bank.glassCurtain : bank.glassCurtainB);
        } else {
          box(g, [1.05, 1.95, 0.12], [wx - 0.45, fy + 1.12, d * 0.5 - 1.24], bank.teakWood, { castShadow: false });
          addFullUvBox(g, [1.15, 1.22, 0.12], [wx + 0.68, fy + 1.66, d * 0.5 - 1.24], bank.glassCurtainB);
        }
        box(dg, [1.10, 0.04, 0.06], [wx, fy + flH - 0.36, d * 0.5 - 0.55], bank.lampGlow, { castShadow: false });
      }
    }
  }
  // Roof slab, weathered parapet, rooftop staircase mumty & black Gazi tank (`seg_01_08`!)
  box(g, [mainW + 0.44, 0.26, d + 0.48], [mainOffX, totalH, 0.14], bank.weatheredGreyCream);
  box(g, [mainW + 0.12, 0.85, 0.24], [mainOffX, totalH + 0.44, d * 0.5 + 0.08], bank.weatheredGreyCream);
  box(g, [3.2, 2.05, 3.2], [mainOffX + 1.8, totalH + 1.02, -0.4], bank.weatheredGreyCream);
  cylinder(g, 0.52, 0.56, 1.15, [mainOffX - 3.6, totalH + 0.65, -0.8], bank.waterTank, 10);

  // Ground-floor 4 weathered shutter & real open dark steel-furniture showroom bay (`seg_01_08` — NO white tea-cups!)
  const bw = (mainW - 0.8) / 4;
  for (let i = 0; i < 4; i++) {
    const bx = mainOffX - (mainW - 0.8) * 0.5 + (i + 0.5) * bw;
    box(g, [0.28, gfH, 0.34], [bx - bw * 0.5, FOOTPATH_H + gfH * 0.5, d * 0.5], bank.weatheredGreyCream);
    if (i === 3) {
      // Deep shaded open steel-almirah showroom interior (`seg_01_08`!) with recessed steel cabinets inside!
      box(g, [bw - 0.24, 2.52, 0.14], [bx, FOOTPATH_H + 1.30, d * 0.5 + 0.02], bank.verandaShadow, { castShadow: false });
      addFullUvBox(g, [0.84, 1.82, 0.16], [bx - 0.85, FOOTPATH_H + 0.94, d * 0.5 + 0.06], bank.almirahSilver);
      addFullUvBox(g, [0.84, 1.82, 0.16], [bx + 0.05, FOOTPATH_H + 0.94, d * 0.5 + 0.06], bank.almirahBlue);
      addFullUvBox(g, [0.84, 1.82, 0.16], [bx + 0.92, FOOTPATH_H + 0.94, d * 0.5 + 0.06], bank.almirahRed);
      box(g, [bw - 0.18, 0.18, 0.24], [bx, FOOTPATH_H + 2.66, d * 0.5 + 0.08], bank.steelDark);
    } else {
      box(g, [bw - 0.24, 2.55, 0.14], [bx, FOOTPATH_H + 1.32, d * 0.5 + 0.04], i === 0 ? bank.shutterRust : bank.shutterGrey);
      box(g, [bw - 0.18, 0.18, 0.24], [bx, FOOTPATH_H + 2.66, d * 0.5 + 0.08], bank.steelDark);
    }
  }
  // Authentic weathered ground-floor signboards matching `seg_01_08` (compact realistic heights — ZERO oversized billboards!)
  addBannerBox(dg, bank, { title: 'রয়েল স্টীল ফার্নিচার', subtitle: '৮৮ খানজাহান আলী রোড', bg: '#e5e0d4', fg: '#14532d', subFg: '#334155', border: '#475569', width: 460, height: 145 }, [mainOffX - 4.7, FOOTPATH_H + 3.16, d * 0.5 + 0.24], 0, 3.8, 0.74);
  addBannerBox(dg, bank, { title: 'খুলনা স্টীল হাউস', subtitle: 'স্টিল আলমারি ও ফার্নিচার', bg: '#ead874', fg: '#1e3a8a', subFg: '#7f1d1d', border: '#475569', width: 460, height: 145 }, [mainOffX - 0.1, FOOTPATH_H + 3.16, d * 0.5 + 0.24], 0, 3.8, 0.74);
  addBannerBox(
    dg, bank,
    {
      topTag: 'A QUALITY FURNITURE SHOP',
      title: 'দি স্টীল কিং · The Steel King',
      subtitle: 'স্টিল আলমারি ও কেবিনেট শোরুম',
      bg: '#ece8df', headerBg: '#233b6e', fg: '#991b1b', subFg: '#1e293b', border: '#475569', width: 560, height: 170,
    },
    [mainOffX + 4.7, FOOTPATH_H + 3.16, d * 0.5 + 0.26], 0, 4.1, 0.86,
  );

  // 2) SEPARATE ADJACENT 1-STOREY CORRUGATED TIN-ROOF SHOP: YELLOW & RED `ABU TALHA'S` (`seg_01_08` right!)
  box(g, [shopW, 3.25, 5.2], [shopOffX, FOOTPATH_H + 1.625, d * 0.5 - 2.6], bank.weatheredGreyCream);
  const tinRoof = box(g, [shopW + 0.6, 0.10, 6.4], [shopOffX, FOOTPATH_H + 3.40, d * 0.5 - 2.1], bank.corrugatedTin);
  tinRoof.rotation.x = 0.16;
  box(g, [2.6, 2.48, 0.14], [shopOffX - 1.55, FOOTPATH_H + 1.28, d * 0.5 + 0.04], bank.shutterGrey);
  box(g, [2.6, 2.48, 0.14], [shopOffX + 1.55, FOOTPATH_H + 1.28, d * 0.5 + 0.04], bank.shutterBlue);
  addBannerBox(
    dg, bank,
    {
      title: "ABU TALHA'S",
      subtitle: 'RAINBOW · ৮৮ খানজাহান আলী রোড',
      bg: '#e6c548', fg: '#991b1b', subFg: '#111827', border: '#7f1d1d', width: 560, height: 160,
    },
    [shopOffX, FOOTPATH_H + 3.02, d * 0.5 + 0.26], 0, 4.9, 0.80,
  );
  // 3 Tall Green Coconut Palms rising right behind `The Steel King` & `ABU TALHA'S` (`seg_01_08` exact skyline!)
  addCoconutPalm(staticG, bank, cx + Math.cos(rotY) * (shopOffX + 0.5) - Math.sin(rotY) * 6.5, cz - Math.sin(rotY) * (shopOffX + 0.5) - Math.cos(rotY) * 6.5, 11.8, 961);
  addCoconutPalm(staticG, bank, cx + Math.cos(rotY) * (mainOffX - 5.2) - Math.sin(rotY) * 7.4, cz - Math.sin(rotY) * (mainOffX - 5.2) - Math.cos(rotY) * 7.4, 12.2, 963);
  addCoconutPalm(staticG, bank, cx + Math.cos(rotY) * (mainOffX + 3.8) - Math.sin(rotY) * 7.2, cz - Math.sin(rotY) * (mainOffX + 3.8) - Math.cos(rotY) * 7.2, 11.0, 965);

  // Realistic 3 Freestanding Enamel Steel Almirahs (Maroon-Red, Green, Grey-Silver) outside `The Steel King` ONLY (`seg_01_08` — ZERO fake wood bed outside ABU TALHA'S!)
  if (highDetailG) {
    const hg = new THREE.Group();
    hg.position.set(cx, 0, cz);
    hg.rotation.y = rotY;
    highDetailG.add(hg);
    for (const [ax, mat] of [[mainOffX + 2.2, bank.almirahRed], [mainOffX + 3.15, bank.almirahGreen], [mainOffX + 4.10, bank.almirahSilver]]) {
      addFullUvBox(hg, [0.88, 1.84, 0.38], [ax, FOOTPATH_H + 0.92, d * 0.5 + 0.24], mat);
    }
  }
}

/**
 * 105 / 89 Khan Jahan Ali Road SW Side Directly Opposite Alia Madrasah Main Gate (`seg_01_06` 1:1 Real Street View!):
 *  - Right/SE (13.8m): 3-Storey Weathered Off-White Open-Veranda Concrete Building (continuous white veranda bands,
 *    deep dark shaded corridor galleries, 4 closed pale grey-cream shutters, rooftop stairhead & BRIGHT YELLOW `Bright Academy` banner!)
 *  - Left/NW (8.2m): Dark rust-maroon double steel compound gate + 2 rustic 1-storey tin tea/snack stalls (`মায়ের দোয়া স্টোর`) + tall coconut palm!
 */
function addBrightAcademyBuilding(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 22.0, d = 9.8 }) {
  const mainW = 13.6;
  const stallW = 5.2;
  const mainOffX = 4.1;   // SE/right half when viewed from KJA Rd looking SW (`seg_01_06` right!)
  const gateOffX = -3.85; // Rust-brown steel compound gate between main building and tea stalls (`seg_01_06` center!)
  const stallOffX = -8.3; // Left 1-storey rustic tin stalls (`seg_01_06` left!)
  const gfH = 3.45;
  const flH = 2.95;
  const totalH = FOOTPATH_H + gfH + flH * 2;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // 1) 3-STOREY WEATHERED OFF-WHITE OPEN-VERANDA BUILDING (`seg_01_06` right!)
  box(g, [mainW + 0.25, FOOTPATH_H, d + 0.55], [mainOffX, FOOTPATH_H * 0.5, 0.18], bank.concrete, { castShadow: false });
  box(g, [mainW, gfH, d], [mainOffX, FOOTPATH_H + gfH * 0.5, 0], bank.whiteWall, { uvScale: 2.8 });
  // Deep shaded recessed veranda corridor core (narrower by 0.24m than outer side walls -> ZERO coplanar side-wall z-fighting!)
  box(g, [mainW - 0.24, flH * 2, d - 1.30], [mainOffX, FOOTPATH_H + gfH + flH, -0.65], bank.sandWall, { uvScale: 2.8 });
  box(g, [mainW - 0.50, flH * 2 - 0.15, 0.10], [mainOffX, FOOTPATH_H + gfH + flH, d * 0.5 - 1.24], bank.verandaShadow, { castShadow: false });
  for (const ex of [mainOffX - mainW * 0.5 + 0.22, mainOffX + mainW * 0.5 - 0.22]) {
    box(g, [0.44, flH * 2, d], [ex, FOOTPATH_H + gfH + flH, 0], bank.whiteWall);
  }
  // Authentic side-wall windows on the NW end wall (`seg_01_06` left end of the 3-storey white building!)
  for (let f = 0; f < 2; f++) {
    const fy = FOOTPATH_H + gfH + f * flH;
    for (const sz of [-2.2, 1.4]) {
      addFullUvBox(g, [0.12, 1.32, 1.65], [mainOffX - mainW * 0.5 - 0.04, fy + 1.55, sz], (f + (sz > 0 ? 1 : 0)) % 2 === 0 ? bank.glassCurtain : bank.glassCurtainB);
      box(g, [0.28, 0.10, 1.88], [mainOffX - mainW * 0.5 - 0.12, fy + 2.26, sz], bank.whiteWall);
    }
  }
  for (let f = 0; f < 2; f++) {
    const fy = FOOTPATH_H + gfH + f * flH;
    box(g, [mainW + 0.30, 0.22, d + 0.36], [mainOffX, fy, 0.10], bank.whiteWall);
    // Crisp continuous horizontal off-white veranda parapet band (`seg_01_06` signature silhouette!)
    box(g, [mainW + 0.08, 1.06, 0.22], [mainOffX, fy + 0.60, d * 0.5 + 0.06], bank.whiteWall);
    box(g, [mainW + 0.18, 0.32, 0.24], [mainOffX, fy + flH - 0.16, d * 0.5 + 0.08], bank.whiteWall);
    for (let pi = 0; pi <= 5; pi++) {
      const px = mainOffX - (mainW - 0.8) * 0.5 + pi * ((mainW - 0.8) / 5);
      box(g, [0.24, flH - 0.10, 0.26], [px, fy + flH * 0.5, d * 0.5 + 0.04], bank.whiteWall);
      if (pi < 5) {
        const bx = px + (mainW - 0.8) / 10;
        addFullUvBox(g, [1.25, 1.30, 0.10], [bx, fy + 1.65, d * 0.5 - 1.18], (f + pi) % 2 === 0 ? bank.glassCurtain : bank.glassCurtainB);
      }
    }
  }
  // Roof parapet & iconic center-right stairhead room (`seg_01_06`!)
  box(g, [mainW + 0.34, 0.24, d + 0.40], [mainOffX, totalH, 0.10], bank.whiteWall);
  box(g, [mainW + 0.10, 0.86, 0.24], [mainOffX, totalH + 0.44, d * 0.5 + 0.06], bank.whiteWall);
  box(g, [3.0, 1.85, 3.0], [mainOffX + 1.4, totalH + 0.92, 0.2], bank.whiteWall);

  // Ground floor: Left recessed open entrance lobby + 4 closed pale grey-cream shutters (`seg_01_06`!)
  const bw = (mainW - 0.6) / 5;
  for (let i = 0; i < 5; i++) {
    const bx = mainOffX - (mainW - 0.6) * 0.5 + (i + 0.5) * bw;
    box(g, [0.24, gfH, 0.30], [bx - bw * 0.5, FOOTPATH_H + gfH * 0.5, d * 0.5], bank.whiteWall);
    if (i === 0) {
      addFullUvBox(dg, [bw - 0.24, 2.42, 0.12], [bx, FOOTPATH_H + 1.26, d * 0.5 + 0.03], bank.shopShowcaseGeneral);
      box(g, [bw - 0.18, 0.16, 0.22], [bx, FOOTPATH_H + 2.58, d * 0.5 + 0.08], bank.steelDark);
    } else {
      box(g, [bw - 0.20, 2.50, 0.12], [bx, FOOTPATH_H + 1.28, d * 0.5 + 0.04], bank.shutterWhite);
      box(g, [bw - 0.16, 0.16, 0.22], [bx, FOOTPATH_H + 2.60, d * 0.5 + 0.08], bank.steelDark);
    }
  }
  // ICONIC BRIGHT YELLOW `Bright Academy` BANNER over left entrance of the 3-storey building (`seg_01_06`!)
  addBannerBox(
    dg,
    bank,
    {
      title: 'Bright Academy',
      subtitle: '৩য় থেকে আলিম একাডেমী · ১০৫ খানজাহান আলী রোড',
      bg: '#facc15',
      fg: '#b91c1c',
      subFg: '#0f172a',
      border: '#a16207',
      width: 680,
      height: 195,
    },
    [mainOffX - mainW * 0.32, FOOTPATH_H + 3.25, d * 0.5 + 0.26],
    0,
    5.4,
    1.28,
  );

  // 2) DARK RUST-MAROON STEEL COMPOUND GATE (`seg_01_06` center!)
  box(g, [2.75, 2.35, 0.12], [gateOffX, FOOTPATH_H + 1.18, d * 0.5 - 0.2], bank.shutterRust);
  box(g, [0.34, 2.65, 0.34], [gateOffX - 1.52, FOOTPATH_H + 1.32, d * 0.5 - 0.2], bank.rawConcreteGrey);
  box(g, [0.34, 2.65, 0.34], [gateOffX + 1.52, FOOTPATH_H + 1.32, d * 0.5 - 0.2], bank.rawConcreteGrey);
  box(g, [8.8, 0.04, 10.5], [gateOffX - 1.8, 0.02, -4.6], bank.concrete, { castShadow: false });

  // 3) TWO RUSTIC 1-STOREY CORRUGATED TIN TEA & SNACK STALLS (`মায়ের দোয়া স্টোর`, `seg_01_06` left!)
  box(g, [stallW, 2.85, 4.4], [stallOffX, FOOTPATH_H + 1.425, d * 0.5 - 2.2], bank.rawConcreteGrey);
  const sRoof = box(g, [stallW + 0.5, 0.08, 5.4], [stallOffX, FOOTPATH_H + 2.96, d * 0.5 - 1.8], bank.corrugatedTin);
  sRoof.rotation.x = 0.16;
  // Pale-blue painted small tea/snack stall door + stocked interior + hanging snacks (`seg_01_06`!)
  box(g, [2.25, 2.32, 0.18], [stallOffX + 1.25, FOOTPATH_H + 1.20, d * 0.5 - 0.02], bank.paleIceBlueWall);
  addFullUvBox(dg, [1.55, 2.15, 0.14], [stallOffX + 1.25, FOOTPATH_H + 1.12, d * 0.5 + 0.03], bank.shopShowcaseGeneral);
  box(g, [2.30, 2.30, 0.12], [stallOffX - 1.30, FOOTPATH_H + 1.18, d * 0.5 + 0.02], bank.shutterGrey);
  addBannerBox(
    dg, bank,
    { title: 'মায়ের দোয়া স্টোর', subtitle: 'চা · বিস্কুট · স্টেশনারি', bg: '#b4482a', fg: '#fef08a', subFg: '#ffffff', border: '#7c2d12', width: 420, height: 145 },
    [stallOffX + 1.25, FOOTPATH_H + 2.82, d * 0.5 + 0.20], 0, 2.55, 0.72,
  );
  // Exact `seg_01_06` skyline behind rust-brown gate & tea stalls: Tall Coconut Palm + Airy Neem + Distant Supari Palm + Banana Clump!
  addKhulnaTree(bank, 'coconut', cx + Math.cos(rotY) * gateOffX - Math.sin(rotY) * 3.8, cz - Math.sin(rotY) * gateOffX - Math.cos(rotY) * 3.8, 12.8, 959);
  addKhulnaTree(bank, 'neem',    cx + Math.cos(rotY) * (gateOffX - 1.8) - Math.sin(rotY) * 5.8, cz - Math.sin(rotY) * (gateOffX - 1.8) - Math.cos(rotY) * 5.8, 10.2, 961);
  addKhulnaTree(bank, 'supari',  cx + Math.cos(rotY) * (stallOffX - 1.6) - Math.sin(rotY) * 6.4, cz - Math.sin(rotY) * (stallOffX - 1.6) - Math.cos(rotY) * 6.4, 13.0, 963);
  addKhulnaTree(bank, 'banana',  cx + Math.cos(rotY) * (stallOffX + 0.4) - Math.sin(rotY) * 5.0, cz - Math.sin(rotY) * (stallOffX + 0.4) - Math.cos(rotY) * 5.0, 4.0, 965);
}

/**
 * 33 Haji Mohsin Road West Side (`seg_00_09`): 1:1 Authentic `BERGER · বার্জার পেইন্টস` + `এম. ইলেকট্রিক` Building!
 * Features painterly rainbow paint-splash BERGER banner, deep forest-green flanking pillar walls, open blue-rack
 * stacked paint shop interior, adjacent silver corrugated shutter (`এম. ইলেকট্রিক`) & red-tiled concrete step-up curb!
 */
function addBergerPaintStore(staticG, dynamicG, highDetailG, bank, phys, { cx, cz, rotY, w = 13.5, d = 9.0 }) {
  const gfH = 3.70;
  const flH = 3.05;
  const floors = 3;
  const totalH = FOOTPATH_H + gfH + (floors - 1) * flH;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Red-brick / terracotta tiled step-up threshold apron along entire frontage (exact match to `seg_00_09`!)
  box(g, [w + 0.40, FOOTPATH_H + 0.06, d + 0.85], [0, (FOOTPATH_H + 0.06) * 0.5, 0.28], bank.terracottaWall, { castShadow: false });
  box(g, [w, totalH - FOOTPATH_H, d], [0, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, 0], bank.whiteWall, { uvScale: 2.8 });
  box(g, [w + 0.36, 0.22, d + 0.36], [0, FOOTPATH_H + gfH, 0], bank.marbleWhite);
  box(g, [w + 0.36, 0.20, d + 0.36], [0, FOOTPATH_H + gfH + flH, 0], bank.marbleWhite);
  box(g, [w + 0.42, 0.24, d + 0.42], [0, totalH, 0], bank.marbleWhite);

  // Left Bay (-4.4): Grey corrugated shutter + folding security gate
  box(g, [3.6, 2.65, 0.14], [-4.55, FOOTPATH_H + 1.38, d * 0.5 + 0.04], bank.shutterGrey);
  box(g, [3.7, 0.20, 0.26], [-4.55, FOOTPATH_H + 2.74, d * 0.5 + 0.08], bank.steelDark);

  // Center Bay (-0.3): 1:1 Authentic BERGER Open Paint Shop framed by deep green side pillar walls!
  box(g, [0.46, 3.05, 0.38], [-2.52, FOOTPATH_H + 1.54, d * 0.5 + 0.08], bank.mosqueGreen);
  box(g, [0.46, 3.05, 0.38], [2.12, FOOTPATH_H + 1.54, d * 0.5 + 0.08], bank.mosqueGreen);
  addFullUvBox(dg, [4.25, 2.75, 0.16], [-0.20, FOOTPATH_H + 1.44, d * 0.5 + 0.05], bank.shopShowcasePaint);
  box(dg, [3.2, 0.04, 0.06], [-0.20, FOOTPATH_H + 2.72, d * 0.5 + 0.22], bank.lampGlow, { castShadow: false });
  // Iconic Rainbow Paint-Splash BERGER Signboard (`seg_00_09`) positioned cleanly below the Floor-1 cornice/balcony!
  box(g, [5.45, 1.08, 0.18], [-0.20, FOOTPATH_H + 3.18, d * 0.5 + 0.14], bank.steelDark);
  addFullUvBox(dg, [5.32, 1.00, 0.06], [-0.20, FOOTPATH_H + 3.18, d * 0.5 + 0.25], bank.bergerRainbow);

  // Right Bay (+4.55): Wide Silver-White Corrugated Shutter + `এম. ইলেকট্রিক` Signboard (`seg_00_09`)!
  box(g, [3.8, 2.68, 0.14], [4.45, FOOTPATH_H + 1.38, d * 0.5 + 0.04], bank.shutterWhite);
  box(g, [3.9, 0.20, 0.26], [4.45, FOOTPATH_H + 2.74, d * 0.5 + 0.08], bank.steelDark);
  addBannerBox(
    dg,
    bank,
    {
      title: 'এম. ইলেকট্রিক',
      subtitle: 'ইলেকট্রিক্যাল, ক্যাবল ও ফ্যান · ৩৩ হাজী মহসিন রোড',
      bg: '#f8f5ef',
      fg: '#b91c1c',
      subFg: '#1e293b',
      border: '#991b1b',
      width: 512,
      height: 150,
    },
    [4.45, FOOTPATH_H + 3.32, d * 0.5 + 0.24],
    0,
    3.95,
    0.88,
  );

  // Slanted corrugated overhead eave & upper floors with realistic Thai windows, recessed chajjas & balconies
  const awning = box(g, [w + 0.3, 0.10, 1.15], [0, FOOTPATH_H + 2.86, d * 0.5 + 0.48], bank.corrugatedTin);
  awning.rotation.x = 0.16;
  for (let f = 1; f < floors; f++) {
    const fy = FOOTPATH_H + gfH + (f - 1) * flH;
    for (const wx of [-4.2, 0.0, 4.2]) {
      const lit = (f + (wx > 0 ? 1 : 0)) % 2 === 0;
      const winVar = (f + (wx < 0 ? 1 : 0)) % 2 === 0 ? bank.glassCurtain : bank.glassCurtainB;
      addFullUvBox(lit ? dg : g, [2.35, 1.56, 0.14], [wx, fy + 1.48, d * 0.5 + 0.05], lit ? bank.warmWindowLit : winVar);
      box(g, [2.65, 0.12, 0.36], [wx, fy + 2.32, d * 0.5 + 0.16], bank.marbleWhite);
      box(g, [2.45, 0.08, 0.22], [wx, fy + 0.66, d * 0.5 + 0.08], bank.marbleWhite);
      if (wx === 0.0) {
        // Central cantilevered balcony with full-height MS steel security grill bars (clears ground-floor BERGER signboard cleanly!)
        box(g, [3.2, 0.14, 0.82], [0, fy + 0.22, d * 0.5 + 0.41], bank.marbleWhite);
        box(g, [3.2, 0.62, 0.12], [0, fy + 0.56, d * 0.5 + 0.78], bank.paleBlueWall);
        box(g, [3.2, 0.06, 0.06], [0, fy + 1.06, d * 0.5 + 0.78], bank.steelDark);
        for (const rb of [-1.25, -0.62, 0.0, 0.62, 1.25]) {
          box(g, [0.026, 0.44, 0.026], [rb, fy + 0.90, d * 0.5 + 0.78], bank.steelDark, { castShadow: false });
        }
      }
    }
    box(g, [0.66, 0.44, 0.28], [2.4, fy + 0.50, d * 0.5 + 0.18], bank.acBox);
  }
  // Rooftop parapet, stair mumty & black Gazi water tank
  box(g, [w + 0.24, 0.90, 0.24], [0, totalH + 0.45, d * 0.5], bank.paleBlueWall);
  box(g, [w + 0.32, 0.12, 0.32], [0, totalH + 0.94, d * 0.5], bank.marbleWhite);
  box(g, [2.6, 1.95, 2.8], [-1.8, totalH + 0.98, -0.5], bank.creamWall);
  cylinder(g, 0.52, 0.56, 1.15, [2.4, totalH + 0.68, -0.8], bank.waterTank, 10);

  // Realistic stacked Berger paint buckets tucked right against shopfront step in High/4K mode
  if (highDetailG) {
    const hg = new THREE.Group();
    hg.position.set(cx, 0, cz);
    hg.rotation.y = rotY;
    highDetailG.add(hg);
    for (const [bx, mat] of [[-1.95, bank.whiteWall], [-1.52, bank.awningBlue], [1.45, bank.whiteWall], [1.85, bank.awningRed]]) {
      cylinder(hg, 0.17, 0.15, 0.38, [bx, FOOTPATH_H + 0.24, d * 0.5 + 0.36], mat, 8);
      cylinder(hg, 0.18, 0.18, 0.04, [bx, FOOTPATH_H + 0.44, d * 0.5 + 0.36], bank.marbleWhite, 8);
    }
  }
}

/**
 * 33 Haji Mohsin Road West Side (`seg_00_08` & `seg_03_03`): 1:1 Authentic Terracotta-Rose 3-Storey Building
 * featuring `নিউ হক ফার্মেসী` (deep blue doorframe, warm brick-rust awning, emerald green side grill gate,
 * ochre-yellow ornamental veranda jali security screens across Floor 1 & Floor 2, and projecting green `+` lightbox)!
 */
function addNewPlaquePharmacyBuilding(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 15.0, d = 9.2 }) {
  const gfH = 3.70;
  const flH = 3.15;
  const floors = 3;
  const totalH = FOOTPATH_H + gfH + (floors - 1) * flH;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Red-brick raised shopfront step & warm terracotta-rose main building body (`seg_03_03`!)
  box(g, [w + 0.36, FOOTPATH_H + 0.06, d + 0.78], [0, (FOOTPATH_H + 0.06) * 0.5, 0.24], bank.terracottaWall, { castShadow: false });
  box(g, [w, totalH - FOOTPATH_H, d], [0, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, 0], bank.coralPinkWall, { uvScale: 2.8 });
  // Crisp ochre-yellow horizontal cornice ledges between every storey (`seg_03_03`!)
  for (const cy of [FOOTPATH_H + gfH, FOOTPATH_H + gfH + flH, totalH]) {
    box(g, [w + 0.46, 0.24, d + 0.56], [0, cy, 0.12], bank.mustardYellowWall);
  }
  // Vertical terracotta corner & bay pilasters framing upper verandas
  for (const px of [-w * 0.5 + 0.28, -2.0, 2.8, w * 0.5 - 0.28]) {
    box(g, [0.46, totalH - FOOTPATH_H, 0.42], [px, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, d * 0.5 + 0.12], bank.coralPinkWall);
  }

  // GROUND FLOOR (1:1 Street View `seg_00_08` & `seg_03_03`):
  // 1) South/Left wide bay (`-4.5`): `নিউ হক ফার্মেসী` with deep blue wooden surround, stocked backlit shelves & stainless step!
  box(g, [5.2, 3.10, 0.24], [-4.5, FOOTPATH_H + 1.56, d * 0.5 + 0.04], bank.awningBlue);
  box(g, [4.6, 0.16, 0.46], [-4.5, FOOTPATH_H + 0.08, d * 0.5 + 0.34], bank.aluminum, { castShadow: false });
  addFullUvBox(dg, [4.45, 2.52, 0.16], [-4.5, FOOTPATH_H + 1.38, d * 0.5 + 0.18], bank.shopShowcasePharmacy);
  box(dg, [3.6, 0.04, 0.06], [-4.5, FOOTPATH_H + 2.66, d * 0.5 + 0.32], bank.lampGlow, { castShadow: false });
  // Warm brick-rust sloped upper pharmacy awning (`seg_00_08`!)
  const pharmAwn = box(g, [5.8, 0.10, 1.35], [-4.5, FOOTPATH_H + 3.05, d * 0.5 + 0.62], bank.rustAwning);
  pharmAwn.rotation.x = 0.22;
  // Exact Bengali fascia signboard: `নিউ হক ফার্মেসী`
  addBannerBox(
    dg,
    bank,
    {
      topTag: 'দেশি-বিদেশি ঔষধ পাওয়া যায় · ৩৩ হাজী মহসিন রোড',
      title: 'নিউ হক ফার্মেসী',
      subtitle: 'NEW HAQUE PHARMACY · ২৪ ঘন্টা মেডিকেল স্টোর · খুলনা',
      bg: '#172554',
      headerBg: '#7f1d1d',
      fg: '#ffffff',
      subFg: '#fde047',
      border: '#f8fafc',
      width: 720,
      height: 190,
    },
    [-4.5, FOOTPATH_H + 3.42, d * 0.5 + 0.34],
    0,
    5.65,
    0.96,
    { emissiveDay: 0.32, emissiveNight: 1.65 },
  );

  // 2) Center bay (`+0.35`): Signature Bright Emerald-Green Double Metal Entry Gate (`seg_03_03`!)
  box(g, [2.6, 2.68, 0.18], [0.35, FOOTPATH_H + 1.38, d * 0.5 + 0.06], bank.emeraldGate);
  box(g, [0.06, 2.68, 0.22], [0.35, FOOTPATH_H + 1.38, d * 0.5 + 0.08], bank.steelDark);
  for (const gx of [-0.8, -0.4, 0.4, 0.8]) {
    box(g, [0.04, 1.35, 0.22], [0.35 + gx, FOOTPATH_H + 2.02, d * 0.5 + 0.08], bank.steelDark, { castShadow: false });
  }

  // 3) North/Right bay (`+4.85`): Wide Silver-White Corrugated Commercial Shutters (`seg_03_03` right!)
  box(g, [4.2, 2.68, 0.14], [4.85, FOOTPATH_H + 1.38, d * 0.5 + 0.05], bank.shutterWhite);
  box(g, [4.3, 0.20, 0.26], [4.85, FOOTPATH_H + 2.74, d * 0.5 + 0.09], bank.steelDark);

  // UPPER FLOORS (Floor 1 & Floor 2 — Signature Continuous Ochre-Yellow Ornamental Balcony Jali Screens from `seg_03_03`!):
  for (let f = 1; f < floors; f++) {
    const fy = FOOTPATH_H + gfH + (f - 1) * flH;
    // Left bay (-4.6): Deep shaded veranda with bright Thai glass doors + rose parapet
    box(g, [4.6, 2.55, 0.35], [-4.6, fy + 1.38, d * 0.5 - 0.04], bank.verandaShadow);
    addFullUvBox(f === 1 ? dg : g, [3.8, 1.68, 0.14], [-4.6, fy + 1.56, d * 0.5 + 0.06], f === 1 ? bank.warmWindowLit : bank.glassCurtain);
    box(g, [4.8, 0.86, 0.16], [-4.6, fy + 0.48, d * 0.5 + 0.32], bank.coralPinkWall);
    box(g, [4.9, 0.12, 0.24], [-4.6, fy + 0.94, d * 0.5 + 0.32], bank.mustardYellowWall);

    // Center & Right bays (`+0.4` & `+5.0`): Iconic Ochre-Yellow Ornamental Jali Grille Veranda Panels (`seg_03_03`!)
    box(g, [4.4, 2.15, 0.42], [0.4, fy + 1.58, d * 0.5 + 0.18], bank.verandaShadow);
    addFullUvBox(g, [4.3, 1.65, 0.10], [0.4, fy + 1.82, d * 0.5 + 0.38], bank.ochreJali);
    box(g, [4.45, 0.88, 0.18], [0.4, fy + 0.48, d * 0.5 + 0.38], bank.coralPinkWall);

    box(g, [4.2, 2.15, 0.42], [5.1, fy + 1.58, d * 0.5 + 0.18], bank.verandaShadow);
    addFullUvBox(g, [4.1, 1.65, 0.10], [5.1, fy + 1.82, d * 0.5 + 0.38], bank.ochreJali);
    box(g, [4.25, 0.88, 0.18], [5.1, fy + 0.48, d * 0.5 + 0.38], bank.coralPinkWall);
  }
  // Rooftop stepped terracotta & ochre parapet + stairhead
  box(g, [w + 0.28, 0.92, 0.26], [0, totalH + 0.48, d * 0.5 + 0.12], bank.coralPinkWall);
  box(g, [w + 0.40, 0.14, 0.34], [0, totalH + 0.98, d * 0.5 + 0.12], bank.mustardYellowWall);
  box(g, [2.8, 2.0, 2.8], [0.4, totalH + 1.0, -0.6], bank.coralPinkWall);

  // Projecting Illuminated Green Pharmacy `+` Cross Lightbox jutting cleanly out above the sidewalk!
  box(g, [0.12, 0.12, 1.05], [-1.4, FOOTPATH_H + 3.55, d * 0.5 + 0.55], bank.steelDark);
  box(g, [0.16, 0.86, 0.86], [-1.4, FOOTPATH_H + 3.55, d * 0.5 + 1.12], bank.steelDark);
  box(dg, [0.20, 0.60, 0.20], [-1.4, FOOTPATH_H + 3.55, d * 0.5 + 1.12], bank.pharmacyCrossGlow, { castShadow: false });
  box(dg, [0.20, 0.20, 0.60], [-1.4, FOOTPATH_H + 3.55, d * 0.5 + 1.12], bank.pharmacyCrossGlow, { castShadow: false });
  // Soft emerald-green atmospheric night halo around projecting pharmacy `+` cross (hidden in Daylight!)
  if (bank.greenHalo) {
    const gh1 = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), bank.greenHalo);
    gh1.position.set(-1.4, FOOTPATH_H + 3.55, d * 0.5 + 1.12);
    const gh2 = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), bank.greenHalo);
    gh2.position.set(-1.4, FOOTPATH_H + 3.55, d * 0.5 + 1.12);
    gh2.rotation.y = Math.PI * 0.5;
    dg.add(gh1, gh2);
  }
}

/**
 * 33 Haji Mohsin Road East Side (`seg_03_03` Right): 1:1 Authentic 7-Storey Modern Blue-Glass & Silver-Grey
 * Apartment Tower (`মহসিন টাওয়ার`) with cool silver-grey plaster, BRIGHT SKY-BLUE protruding angled balconies
 * and vivid COBALT-BLUE reflective glass windows!
 */
function addMohsinBlueGlassTower(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 14.5, d = 9.8 }) {
  const gfH = 3.65;
  const flH = 3.0;
  const floors = 7;
  const totalH = FOOTPATH_H + gfH + (floors - 1) * flH;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.5);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Plinth + cool weathered silver-grey concrete body + bold sky-blue vertical corner fins (`seg_03_03` right!)
  box(g, [w + 0.3, FOOTPATH_H, d + 0.5], [0, FOOTPATH_H * 0.5, 0.16], bank.concrete, { castShadow: false });
  box(g, [w, totalH - FOOTPATH_H, d], [0, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, 0], bank.mohsinSilverGrey, { uvScale: 3.0 });
  for (const fx of [-w * 0.5 + 0.35, -2.4, 2.4, w * 0.5 - 0.35]) {
    box(g, [0.52, totalH - FOOTPATH_H, d + 0.18], [fx, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, 0.04], bank.mohsinSkyBlue);
  }

  // Ground-floor rolling shutters & recessed glass residential entrance (`seg_03_03`!)
  for (const [bx, isGlass] of [[-4.8, false], [-1.6, false], [1.6, true], [4.8, false]]) {
    if (isGlass) {
      box(g, [2.7, 2.50, 0.18], [bx, FOOTPATH_H + 1.30, d * 0.5 + 0.02], bank.verandaShadow, { castShadow: false });
      addFullUvBox(g, [2.4, 2.30, 0.12], [bx, FOOTPATH_H + 1.28, d * 0.5 + 0.06], bank.royalBlueGlass);
    } else {
      box(g, [2.75, 2.52, 0.14], [bx, FOOTPATH_H + 1.30, d * 0.5 + 0.05], bank.shutterGrey);
      box(g, [2.85, 0.18, 0.24], [bx, FOOTPATH_H + 2.64, d * 0.5 + 0.08], bank.steelDark);
    }
  }
  const awn = box(g, [w + 0.2, 0.10, 1.05], [0, FOOTPATH_H + 2.86, d * 0.5 + 0.45], bank.mohsinSkyBlue);
  awn.rotation.x = 0.12;

  // Upper 6 Residential Floors: Protruding BRIGHT SKY-BLUE balconies & vivid COBALT-BLUE Thai glass (`seg_03_03` right!)
  for (let f = 1; f < floors; f++) {
    const fy = FOOTPATH_H + gfH + (f - 1) * flH;
    box(g, [w + 0.32, 0.16, d + 0.32], [0, fy + flH, 0], bank.crispModernWhite);
    for (const [bx, isBalc] of [[-4.7, true], [0.0, false], [4.7, true]]) {
      const lit = (f * 3 + (bx > 0 ? 1 : 0)) % 5 === 0;
      const blueWin = (f + (bx > 0 ? 1 : 0)) % 2 === 0 ? bank.royalBlueGlass : bank.royalBlueGlassB;
      addFullUvBox(lit ? dg : g, [3.0, 1.66, 0.14], [bx, fy + 1.52, d * 0.5 + 0.06], lit ? bank.warmWindowLit : blueWin);
      if (isBalc) {
        box(g, [3.4, 0.16, 1.02], [bx, fy + 0.10, d * 0.5 + 0.50], bank.mohsinSkyBlue);
        box(g, [3.4, 0.44, 0.14], [bx, fy + 0.36, d * 0.5 + 0.96], bank.mohsinSkyBlue);
        box(g, [0.14, 0.44, 0.96], [bx - 1.63, fy + 0.36, d * 0.5 + 0.50], bank.mohsinSkyBlue);
        box(g, [0.14, 0.44, 0.96], [bx + 1.63, fy + 0.36, d * 0.5 + 0.50], bank.mohsinSkyBlue);
        box(g, [3.4, 0.05, 0.05], [bx, fy + 0.98, d * 0.5 + 0.96], bank.steelDark);
        for (const rb of [-1.2, -0.4, 0.4, 1.2]) {
          box(g, [0.024, 0.44, 0.024], [bx + rb, fy + 0.76, d * 0.5 + 0.96], bank.steelDark, { castShadow: false });
        }
      } else {
        box(g, [3.2, 0.12, 0.32], [bx, fy + 2.38, d * 0.5 + 0.15], bank.crispModernWhite);
        if (f % 2 === 1) box(g, [0.66, 0.44, 0.28], [bx + 1.15, fy + 0.46, d * 0.5 + 0.18], bank.acBox);
      }
    }
    // South & North side elevations (`seg_03_01` & `seg_03_03`!)
    for (const side of [-1, 1]) {
      for (const sz of [-2.4, 2.4]) {
        const sLit = (f + (sz > 0 ? 1 : 0)) % 4 === 0;
        addFullUvBox(sLit ? dg : g, [0.14, 1.56, 2.45], [side * (w * 0.5 + 0.06), fy + 1.50, sz], sLit ? bank.warmWindowLit : bank.royalBlueGlass);
        if (side > 0) {
          box(g, [0.85, 0.14, 2.75], [w * 0.5 + 0.42, fy + 0.10, sz], bank.mohsinSkyBlue);
          box(g, [0.14, 0.42, 2.75], [w * 0.5 + 0.78, fy + 0.35, sz], bank.mohsinSkyBlue);
          box(g, [0.05, 0.05, 2.75], [w * 0.5 + 0.78, fy + 0.96, sz], bank.steelDark);
        }
      }
    }
  }
  // Clean rooftop parapet, stairhead & water tank (authentic Khulna apartment skyline!)
  box(g, [w + 0.22, 0.92, 0.24], [0, totalH + 0.46, d * 0.5], bank.mohsinSkyBlue);
  box(g, [0.24, 0.92, d], [w * 0.5, totalH + 0.46, 0], bank.mohsinSkyBlue);
  box(g, [3.2, 2.4, 3.4], [0, totalH + 1.20, 0], bank.mohsinSilverGrey);
  cylinder(g, 0.56, 0.60, 1.25, [3.6, totalH + 0.68, -1.2], bank.waterTank, 10);
}

/**
 * 33 Haji Mohsin Road NW Entry Corner (`seg_03_01` Left — 1:1 Real Street View!):
 * Gritty 1-storey rustic corrugated-tin & raw concrete corner shops with TWO red `রবি` boards,
 * hanging faded blue plastic tarp awning, and weathered raw unfinished brick/concrete 2nd floor behind!
 */
function addCornerTinAwningShop(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 14.2, d = 9.2 }) {
  const gfH = 3.25;
  phys.addOBB(cx, cz, w, d, rotY, 6.8);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Gritty 1-storey raw concrete/weathered plaster ground shop volume wrapping BOTH 33 Haji Mohsin Rd (+Z) and Kaborkhana More (-X)!
  box(g, [w + 0.2, FOOTPATH_H, d + 0.4], [0, FOOTPATH_H * 0.5, 0.15], bank.concrete, { castShadow: false });
  box(g, [w, gfH, d], [0, FOOTPATH_H + gfH * 0.5, 0], bank.rawConcreteGrey, { uvScale: 2.5 });
  // Recessed unfinished raw dark-brick & concrete 2nd storey rising behind the tin eaves (`seg_03_01` left!)
  box(g, [w - 1.6, 3.05, d - 1.8], [0.4, FOOTPATH_H + gfH + 1.525, -0.7], bank.terracottaWall, { uvScale: 2.2 });
  box(g, [w - 1.3, 0.18, d - 1.5], [0.4, FOOTPATH_H + gfH + 3.10, -0.7], bank.rawConcreteGrey);
  // Recessed dark Thai windows & concrete lintels on the weathered red-brick 2nd floor (`seg_03_01` left!)
  for (const ux of [-3.6, 0.4, 4.2]) {
    addFullUvBox(g, [1.85, 1.48, 0.14], [ux, FOOTPATH_H + gfH + 1.48, d * 0.5 - 1.56], bank.glassCurtainB);
    box(g, [2.10, 0.10, 0.28], [ux, FOOTPATH_H + gfH + 2.28, d * 0.5 - 1.48], bank.rawConcreteGrey);
  }
  for (const uz of [-2.0, 1.4]) {
    addFullUvBox(g, [0.14, 1.48, 1.95], [-w * 0.5 + 1.15, FOOTPATH_H + gfH + 1.48, uz], bank.glassCurtainB);
    box(g, [0.28, 0.10, 2.20], [-w * 0.5 + 1.08, FOOTPATH_H + gfH + 2.28, uz], bank.rawConcreteGrey);
  }
  cylinder(g, 0.52, 0.56, 1.15, [-2.4, FOOTPATH_H + gfH + 3.72, -1.0], bank.waterTank, 10);

  // 33 Haji Mohsin Rd frontage (+Z local): weathered corrugated shutters + rusted slanted tin roof
  const frontTin = box(g, [w + 0.5, 0.08, 1.75], [0, FOOTPATH_H + 2.75, d * 0.5 + 0.78], bank.corrugatedTin);
  frontTin.rotation.x = 0.24;
  for (const [bx, sh] of [[-4.5, bank.shutterRust], [-1.5, bank.shutterGrey], [1.6, bank.shutterBlue], [4.6, bank.shutterGrey]]) {
    box(g, [2.75, 2.48, 0.14], [bx, FOOTPATH_H + 1.28, d * 0.5 + 0.04], sh);
    box(g, [2.85, 0.18, 0.22], [bx, FOOTPATH_H + 2.60, d * 0.5 + 0.08], bank.steelDark);
  }

  // Kaborkhana More South Corner Elevation (-X local, `seg_03_01` left!):
  // Shuttered shops, hanging FADED BLUE TARP AWNING, corrugated tin roof & TWO bright red `রবি` boards!
  const sx = -w * 0.5;
  box(g, [0.14, 2.48, 2.75], [sx - 0.04, FOOTPATH_H + 1.28, 2.15], bank.shutterRust);
  box(g, [0.14, 2.48, 2.75], [sx - 0.04, FOOTPATH_H + 1.28, -1.25], bank.shutterGrey);
  box(g, [0.14, 2.48, 2.25], [sx - 0.04, FOOTPATH_H + 1.28, -4.15], bank.verandaShadow, { castShadow: false });
  addFullUvBox(g, [0.04, 1.25, 1.55], [sx - 0.04, FOOTPATH_H + 1.25, 4.05], bank.streetPosters);
  // Signature faded blue plastic tarp awning hanging under rusty corrugated tin eave (`seg_03_01` left!)
  const blueShade = box(g, [1.55, 0.05, 4.4], [sx - 0.74, FOOTPATH_H + 2.38, 1.45], bank.blueTarp, { castShadow: false });
  blueShade.rotation.z = 0.28;
  const sideTin = box(g, [1.45, 0.08, d + 0.6], [sx - 0.64, FOOTPATH_H + 2.86, 0.0], bank.corrugatedTin);
  sideTin.rotation.z = 0.20;
  // Twin authentic red `রবি` (Robi) telecom fascia boards (`seg_03_01` left!)
  for (const rz of [-1.25, 2.15]) {
    addBannerBox(
      dg, bank,
      { title: 'রবি · টেলিকম', subtitle: 'রিচার্জ · সিম · বিকাশ', bg: '#b91c1c', fg: '#ffffff', subFg: '#fde68a', border: '#7f1d1d', width: 420, height: 145 },
      [sx - 0.26, FOOTPATH_H + 3.22, rz], -Math.PI * 0.5, 2.95, 0.80,
    );
  }
  addNightLightPool(dg, bank, sx - 2.2, 1.55, 3.8, 0.015);
}

/**
 * KABORKHANA MORE NE CORNER COMPLEX (`seg_03_01` Right & `seg_03_02` Right — 1:1 Real Street View!):
 *  1) 5-Storey weathered pale-grey/off-white commercial corner tower with CONTINUOUS DARK SMOKED HORIZONTAL RIBBON WINDOWS;
 *  2) Ground-level 1-storey rustic corrugated-tin corner shop (`রহমানিয়া রেস্টুরেন্ট`) wrapping the corner right to the verge;
 *  3) Iconic HUGE SKY-BLUE & WHITE `BCTI (বাংলাদেশ কম্পিউটার এন্ড টেকনিক্যাল ইনস্টিটিউট)` banner mounted prominently over the tin eave!
 *  4) Heavy weathered corner concrete utility pole carrying MASSIVE tangled black overhead power & ISP cable bundles!
 */
function addKaborkhanaBctiCornerComplex(staticG, dynamicG, highDetailG, bank, phys, { cx, cz, rotY }) {
  const w = 10.6; // along 33 Haji Mohsin Rd (X local)
  const d = 9.4;  // east depth (Z local faces West toward 33 Haji Mohsin Rd!)
  const gfH = 3.55;
  const flH = 2.95;
  const floors = 5;
  const totalH = FOOTPATH_H + gfH + (floors - 1) * flH;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.2);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // 1) 5-Storey Weathered Off-White/Grey Commercial Corner Building (`seg_03_01` right!)
  box(g, [w, totalH - FOOTPATH_H, d], [0, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, 0], bank.weatheredGreyCream, { uvScale: 2.8 });
  // Vertical corner concrete structural columns framing the continuous horizontal smoked-glass ribbon windows!
  for (const px of [-w * 0.5 + 0.25, 0.0, w * 0.5 - 0.25]) {
    box(g, [0.46, totalH - FOOTPATH_H, 0.36], [px, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, d * 0.5 + 0.04], bank.rawConcreteGrey);
  }
  for (const pz of [-d * 0.5 + 0.25, 0.0, d * 0.5 - 0.25]) {
    box(g, [0.36, totalH - FOOTPATH_H, 0.46], [w * 0.5 + 0.04, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, pz], bank.rawConcreteGrey);
  }
  // 4 Upper Storeys of continuous horizontal dark smoked-glass ribbon windows wrapping BOTH West (+Z) & South (+X) faces!
  for (let f = 1; f < floors; f++) {
    const fy = FOOTPATH_H + gfH + (f - 1) * flH;
    // Projecting pale weathered concrete floor spandrel bands (`seg_03_01` right!)
    box(g, [w + 0.32, 0.92, d + 0.32], [0, fy + 0.46, 0], bank.weatheredGreyCream);
    box(g, [w + 0.40, 0.14, d + 0.40], [0, fy + 0.94, 0], bank.rawConcreteGrey);
    // Dark smoked continuous strip windows on West face (+Z -> faces 33 Haji Mohsin Rd!) & South face (+X -> faces Kaborkhana More!)
    addFullUvBox(g, [w - 0.7, 1.56, 0.14], [0, fy + 1.82, d * 0.5 + 0.05], bank.smokedRibbonGlass);
    addFullUvBox(g, [0.14, 1.56, d - 0.7], [w * 0.5 + 0.05, fy + 1.82, 0], bank.smokedRibbonGlass);
    // Vertical dark aluminum mullions across the ribbon glazing
    for (const mx of [-3.4, -1.7, 1.7, 3.4]) {
      box(g, [0.06, 1.58, 0.18], [mx, fy + 1.82, d * 0.5 + 0.06], bank.steelDark, { castShadow: false });
    }
    for (const mz of [-2.6, 2.6]) {
      box(g, [0.18, 1.58, 0.06], [w * 0.5 + 0.06, fy + 1.82, mz], bank.steelDark, { castShadow: false });
    }
  }
  box(g, [w + 0.24, 0.88, 0.24], [0, totalH + 0.44, d * 0.5], bank.weatheredGreyCream);
  box(g, [0.24, 0.88, d + 0.24], [w * 0.5, totalH + 0.44, 0], bank.weatheredGreyCream);
  box(g, [2.8, 2.0, 2.8], [-1.0, totalH + 1.0, -0.5], bank.rawConcreteGrey);

  // 2) Attached 1-Storey Rustic Corrugated-Tin Corner Shop (`রহমানিয়া রেস্টুরেন্ট`, `seg_03_01` & `seg_03_02` right!)
  //    Extends forward (+Z local toward 33 Haji Mohsin Rd) and around corner (+X local toward Kaborkhana More!)
  box(g, [w + 1.6, 3.10, 2.45], [0.6, FOOTPATH_H + 1.55, d * 0.5 + 1.15], bank.rawConcreteGrey);
  const tinFront = box(g, [w + 2.4, 0.09, 3.55], [0.6, FOOTPATH_H + 3.22, d * 0.5 + 1.55], bank.corrugatedTin);
  tinFront.rotation.x = 0.16;
  // Ground open restaurant interior (half-open grey shutter + illuminated interior showcase — ZERO flat brown boxes!)
  addFullUvBox(dg, [4.2, 2.22, 0.14], [2.4, FOOTPATH_H + 1.16, d * 0.5 + 2.34], bank.shopShowcaseBakery);
  box(g, [4.4, 0.36, 0.20], [2.4, FOOTPATH_H + 2.42, d * 0.5 + 2.36], bank.shutterGrey);
  box(g, [3.2, 2.42, 0.14], [-2.2, FOOTPATH_H + 1.24, d * 0.5 + 2.34], bank.shutterGrey);
  box(g, [2.4, 2.42, 0.14], [-5.0, FOOTPATH_H + 1.24, d * 0.5 + 2.34], bank.shutterRust);
  // Corner South shopfront wrapping onto Kaborkhana More (+X)
  box(g, [2.4, 3.10, d + 1.4], [w * 0.5 + 1.15, FOOTPATH_H + 1.55, 0.6], bank.rawConcreteGrey);
  const tinSouth = box(g, [3.35, 0.09, d + 2.2], [w * 0.5 + 1.50, FOOTPATH_H + 3.22, 0.6], bank.corrugatedTin);
  tinSouth.rotation.z = -0.16;
  addFullUvBox(dg, [0.14, 2.22, 3.5], [w * 0.5 + 2.32, FOOTPATH_H + 1.16, 1.8], bank.shopShowcaseBakery);
  box(g, [0.20, 0.36, 3.7], [w * 0.5 + 2.34, FOOTPATH_H + 2.42, 1.8], bank.shutterGrey);
  box(g, [0.14, 2.42, 3.4], [w * 0.5 + 2.32, FOOTPATH_H + 1.24, -2.2], bank.shutterGrey);

  // 3) ICONIC HUGE SKY-BLUE & WHITE `BCTI` BANNER + `রহমানিয়া রেস্টুরেন্ট` FASCIA (`seg_03_01` & `seg_03_02` right!)
  //    Facing West into 33 Haji Mohsin Rd (+Z local)
  addBannerBox(
    dg, bank,
    {
      topTag: 'বাংলাদেশ কারিগরি শিক্ষাবোর্ড অনুমোদিত',
      title: 'BCTI · কম্পিউটার এন্ড টেকনিক্যাল',
      subtitle: 'খানজাহান আলী রোড · কবরখানা মোড়, খুলনা',
      bg: '#68b4e6',
      headerBg: '#1c5a8a',
      fg: '#ffffff',
      subFg: '#fef08a',
      border: '#e2e8f0',
      width: 780,
      height: 220,
    },
    [1.8, FOOTPATH_H + 4.35, d * 0.5 + 1.65], 0, 7.2, 1.90,
  );
  addBannerBox(
    dg, bank,
    {
      title: 'রহমানিয়া রেস্টুরেন্ট',
      subtitle: 'কবরখানা মোড় · ৩৩ হাজী মহসিন রোড',
      bg: '#dfe4ea',
      fg: '#1e293b',
      subFg: '#475569',
      border: '#64748b',
      width: 560,
      height: 140,
    },
    [2.0, FOOTPATH_H + 2.95, d * 0.5 + 2.48], 0, 5.4, 0.66,
  );
  //    Facing South into Kaborkhana More (+X local — clean margin, ZERO text clipping!)
  addBannerBox(
    dg, bank,
    {
      topTag: 'বাংলাদেশ কারিগরি শিক্ষাবোর্ড অনুমোদিত',
      title: 'BCTI · কম্পিউটার ইনস্টিটিউট',
      subtitle: 'কবরখানা মোড় · খুলনা',
      bg: '#68b4e6',
      headerBg: '#1c5a8a',
      fg: '#ffffff',
      subFg: '#fef08a',
      border: '#e2e8f0',
      width: 780,
      height: 220,
    },
    [w * 0.5 + 1.65, FOOTPATH_H + 4.35, 1.4], Math.PI * 0.5, 6.8, 1.90,
  );
  addNightLightPool(dg, bank, 1.5, d * 0.5 + 3.6, 4.6, 0.016);
}

/**
 * 33 Haji Mohsin Road East Side (`seg_03_02` Right — between `BCTI` corner and `মহসিন টাওয়ার`!):
 * Authentic 3-Storey RAW EXPOSED RED-BRICK & CONCRETE COMMERCIAL BUILDING with shuttered ground shops
 * and weathered concrete slab balcony ledges!
 */
function addExposedBrick33Building(staticG, dynamicG, bank, phys, { cx, cz, rotY, w = 10.4, d = 9.4 }) {
  const gfH = 3.55;
  const flH = 3.0;
  const totalH = FOOTPATH_H + gfH + flH * 2;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.0);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  // Ground floor raw grey plaster & weathered shutters
  box(g, [w + 0.2, FOOTPATH_H, d + 0.4], [0, FOOTPATH_H * 0.5, 0.14], bank.concrete, { castShadow: false });
  box(g, [w, gfH, d], [0, FOOTPATH_H + gfH * 0.5, 0], bank.rawConcreteGrey, { uvScale: 2.5 });
  for (const [bx, sh] of [[-3.2, bank.shutterGrey], [0.0, bank.shutterWhite], [3.2, bank.shutterRust]]) {
    box(g, [2.75, 2.52, 0.14], [bx, FOOTPATH_H + 1.30, d * 0.5 + 0.04], sh);
    box(g, [2.85, 0.18, 0.22], [bx, FOOTPATH_H + 2.64, d * 0.5 + 0.08], bank.steelDark);
  }
  const eave = box(g, [w + 0.3, 0.08, 1.15], [0, FOOTPATH_H + 2.86, d * 0.5 + 0.48], bank.corrugatedTin);
  eave.rotation.x = 0.16;

  // Upper 2 Storeys of RAW EXPOSED RED BRICK (`seg_03_02` right!) + projecting bare concrete floor slabs!
  box(g, [w, flH * 2, d], [0, FOOTPATH_H + gfH + flH, 0], bank.brick, { uvScale: 2.0 });
  for (let f = 0; f < 2; f++) {
    const fy = FOOTPATH_H + gfH + f * flH;
    box(g, [w + 0.42, 0.22, d + 0.72], [0, fy, 0.26], bank.rawConcreteGrey);
    box(g, [w + 0.16, 0.86, 0.18], [0, fy + 0.52, d * 0.5 + 0.52], bank.brick);
    for (const wx of [-3.0, 0.2, 3.2]) {
      addFullUvBox(g, [1.85, 1.48, 0.14], [wx, fy + 1.65, d * 0.5 + 0.04], bank.glassCurtainB);
      box(g, [2.15, 0.11, 0.32], [wx, fy + 2.45, d * 0.5 + 0.14], bank.rawConcreteGrey);
    }
  }
  box(g, [w + 0.35, 0.22, d + 0.50], [0, totalH, 0.16], bank.rawConcreteGrey);
  box(g, [w + 0.16, 0.85, 0.24], [0, totalH + 0.44, d * 0.5], bank.brick);
}

/**
 * 33 Haji Mohsin Road West Side (`seg_03_03` center-left — immediately North of `নিউ হক ফার্মেসী`!):
 * Authentic 3-Storey RAW GREY CONCRETE BUILDING UNDER CONSTRUCTION with exposed columns, bare floor slabs
 * and shaded recessed unplastered interior bays!
 */
function addUnderConstruction33Building(staticG, bank, phys, { cx, cz, rotY, w = 7.4, d = 9.0 }) {
  const flH = 3.25;
  const floors = 3;
  const totalH = FOOTPATH_H + floors * flH;
  phys.addOBB(cx, cz, w, d, rotY, totalH + 1.0);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  // Recessed dark shaded inner core + raw concrete structural frame columns & projecting bare concrete slabs (`seg_03_03`!)
  box(g, [w - 0.8, totalH - FOOTPATH_H, d - 1.6], [0, FOOTPATH_H + (totalH - FOOTPATH_H) * 0.5, -0.75], bank.verandaShadow, { castShadow: false });
  for (let f = 0; f <= floors; f++) {
    const fy = FOOTPATH_H + f * flH;
    box(g, [w + 0.28, 0.24, d + 0.38], [0, fy, 0.08], bank.rawConcreteGrey);
    if (f < floors) {
      for (const px of [-w * 0.5 + 0.24, 0, w * 0.5 - 0.24]) {
        box(g, [0.36, flH, 0.36], [px, fy + flH * 0.5, d * 0.5 + 0.06], bank.rawConcreteGrey);
        box(g, [0.36, flH, 0.36], [px, fy + flH * 0.5, -d * 0.5 + 0.24], bank.rawConcreteGrey);
      }
      // Partial unplastered grey brick half-walls & bamboo construction props inside bays
      box(g, [w - 0.9, 0.95, 0.18], [0, fy + 0.56, d * 0.5 - 0.12], bank.rawConcreteGrey);
      cylinder(g, 0.04, 0.045, flH - 0.2, [-1.5, fy + flH * 0.5, d * 0.5 + 0.14], bank.bambooMat, 6);
      cylinder(g, 0.04, 0.045, flH - 0.2, [1.5, fy + flH * 0.5, d * 0.5 + 0.14], bank.bambooMat, 6);
    }
  }
  // Projecting vertical roof column starters on top unfinished slab!
  for (const px of [-w * 0.5 + 0.24, 0, w * 0.5 - 0.24]) {
    box(g, [0.30, 1.35, 0.30], [px, totalH + 0.68, d * 0.5 + 0.06], bank.rawConcreteGrey, { castShadow: false });
  }
}

/* ============================================================================
 * SLICE 1: KABORKHANA MORE & KHAN JAHAN ALI ROAD (SEAMLESS ALL THE WAY PAST ALIA MADRASAH!)
 * ========================================================================== */

function buildKaborkhanaMoreAndKhanJahanAli(staticG, dynamicG, highDetailG, bank, phys) {
  const KX = -9.9;
  const KZ = 111.2;

  // 1) Seamless Fresh Dark-Pitch 3-Rasta T-Junction Apron at Kaborkhana More (y = 0.005, 100% open!)
  const jDiscGeo = new THREE.CircleGeometry(16.2, 44);
  jDiscGeo.rotateX(-Math.PI * 0.5);
  const jPos = jDiscGeo.attributes.position;
  const jUv = jDiscGeo.attributes.uv;
  for (let i = 0; i < jPos.count; i++) jUv.setXY(i, (KX + jPos.getX(i)) / 3.8, (KZ + jPos.getZ(i)) / 3.8);
  jUv.needsUpdate = true;
  const jDisc = new THREE.Mesh(jDiscGeo, bank.pitchJunction);
  jDisc.position.set(KX, 0.0072, KZ);
  jDisc.receiveShadow = true;
  staticG.add(jDisc);

  // 2) Full Continuous Divided Khan Jahan Ali Road from Kaborkhana More (-9.9, 111.2)
  //    right past Khulna Alia Kamil Madrasah Main Gate (184.0, 216.1) to (288.0, 272.2)!
  //    Brand-new wide (14.0m) smooth dark asphalt — ZERO broken/dug-up road rubble!
  const kjaToAliaPts = [
    [-9.9, 111.2],
    [12.0, 121.0],
    [50.0, 141.3],
    [82.0, 159.0],
    [112.0, 175.6],
    [140.0, 191.2],
    [166.0, 206.3],
    [184.0, 216.1],
    [225.0, 238.3],
    [262.0, 258.4],
    [288.0, 272.2],
  ];
  const kjaSidewalkPts = kjaToAliaPts.slice(1); // Starts cleanly at [12.0, 121.0] outside Kaborkhana More apron
  const kjaSampler = createPolylineSampler(kjaToAliaPts);
  const roadHalfW = 7.0;

  addPitchRoadAlongPolyline(staticG, kjaToAliaPts, roadHalfW, bank.pitchHighway, 0.0065);

  // Flared Pitch-Asphalt T-Junction Apron + Real 28m Paved Branch Road down `Taltola Hospital Cross Rd` (eliminates bare grass in Shot 04!)
  const talDiscGeo = new THREE.CircleGeometry(7.6, 24);
  talDiscGeo.rotateX(-Math.PI * 0.5);
  const tPos = talDiscGeo.attributes.position;
  const tUv = talDiscGeo.attributes.uv;
  for (let i = 0; i < tPos.count; i++) tUv.setXY(i, (64.0 + tPos.getX(i)) / 3.8, (153.5 + tPos.getZ(i)) / 3.8);
  tUv.needsUpdate = true;
  const talDisc = new THREE.Mesh(talDiscGeo, bank.pitchJunction);
  talDisc.position.set(64.0, 0.0060, 153.5);
  talDisc.receiveShadow = true;
  staticG.add(talDisc);
  // Herringbone Khulna paver corner apron cleanly behind Taltola Cross Rd SW curb (yTop=0.0048 < asphalt 0.0065 -> ZERO road overhang!)
  addRotBox(staticG, [24.0, 0.0048, 14.5], [48.5, 0.0024, 159.2], bank.khulnaPavers, 0.48, { castShadow: false, uvScale: 1.5 });
  // Concrete residential courtyard behind Taltola coaching wall + lush Ixora garden shrubs (replaces exposed green lawn in Shot 04!)
  addRotBox(staticG, [22.0, 0.04, 16.5], [38.2, 0.02, 166.2], bank.concrete, 0.48, { castShadow: false, uvScale: 2.2 });
  // Authentic weathered Khulna cracked-plaster & Bengali coaching boundary wall framing the SW Taltola residential yard (`Shot 04` left!)
  addRotBox(staticG, [10.6, 2.05, 0.34], [43.2, 1.025, 162.8], bank.roadwallCoaching, 0.48, { uvScale: 3.4 });
  addRotBox(staticG, [10.8, 0.14, 0.44], [43.2, 2.10, 162.8], bank.weatheredGreyCream, 0.48, { castShadow: false });
  if (highDetailG) {
    bank.botanicalQueue.shrub.push([47.8, 160.2, 1.02, 0.5, 0.0]);
    bank.botanicalQueue.shrub.push([45.2, 161.2, 0.92, 1.8, 0.0]);
    bank.botanicalQueue.shrub.push([40.0, 163.8, 0.98, 2.7, 0.0]);
  }
  phys.addOBB(43.2, 162.8, 10.6, 0.42, 0.48, 2.2);
  const taltolaBranchPts = [
    [64.0, 153.5],
    [55.5, 170.5],
    [46.5, 187.5],
  ];
  addPitchRoadAlongPolyline(staticG, taltolaBranchPts, 4.1, bank.pitchRoad, 0.0058);
  addSidewalkAlongPolyline(staticG, bank, phys, taltolaBranchPts.slice(0), 4.0, 1, {
    walkWidth: 1.55, curbMat: bank.plainConcreteCurb, clearanceDiscs: [[64.0, 153.5, 10.5]],
  });
  addSidewalkAlongPolyline(staticG, bank, phys, taltolaBranchPts.slice(0), 4.0, -1, {
    walkWidth: 1.55, curbMat: bank.plainConcreteCurb, clearanceDiscs: [[64.0, 153.5, 10.5]],
  });
  // Framing 4-storey Khulna apartment building & tropical shade tree cleanly on the open West side of Taltola Hospital Cross Rd (zero overlap!)
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: 39.0, cz: 175.0, rotY: 1.06, w: 16.0, d: 9.2, floors: 4,
    wallMat: bank.creamWall, trimMat: bank.marbleWhite, accentMat: bank.terracottaWall,
    awningMat: bank.awningGreen, shutterMat: bank.shutterGrey,
    signTitle: 'টলতলা হাসপাতাল রোড ফার্মেসি ও ডায়াগনস্টিক', signSub: 'টলতলা হাসপাতাল ক্রস রোড · খুলনা', signBg: '#065f46', seed: 557,
  });
  addRealisticLeafyTree(staticG, highDetailG, bank, 49.5, 162.5, 1.15, 973);

  // Continuous Paved Westbound Khan Jahan Ali Rd Extension toward PTI More / Royal More + Framing West Kaborkhana Skyline!
  // Eliminates empty horizon visible straight ahead through the Kaborkhana More gantry in Shot 05!
  const westKjaPts = [
    [-9.9, 111.2],
    [-34.0, 102.0],
    [-62.0, 91.5],
  ];
  addPitchRoadAlongPolyline(staticG, westKjaPts, 6.4, bank.pitchHighway, 0.0062);
  const westKjaSampler = createPolylineSampler(westKjaPts);
  addHighwayLaneMarkings(staticG, bank, westKjaSampler, { roadHalfW: 6.4, divided: false, skipDiscs: [[-9.9, 111.2, 16.5]] });
  addSidewalkAlongPolyline(staticG, bank, phys, westKjaPts, 6.3, 1, { walkWidth: 1.85, curbMat: bank.plainConcreteCurb, clearanceDiscs: [[-9.9, 111.2, 17.5]] });
  addSidewalkAlongPolyline(staticG, bank, phys, westKjaPts, 6.3, -1, { walkWidth: 1.85, curbMat: bank.plainConcreteCurb, clearanceDiscs: [[-9.9, 111.2, 17.5]] });
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: -43.5, cz: 86.2, rotY: 0.36, w: 17.5, d: 9.8, floors: 5,
    wallMat: bank.sandWall, trimMat: bank.marbleWhite, accentMat: bank.terracottaWall,
    awningMat: bank.awningBlue, shutterMat: bank.shutterBlue, windowMat: bank.royalBlueGlass,
    signTitle: 'কবরখানা মোড় পশ্চিম প্লাজা · ব্যাংক ও সুপার শপ', signSub: 'খানজাহান আলী রোড · পিটিআই মোড় অভিমুখী', signBg: '#1e3a8a', seed: 561,
  });
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: -45.5, cz: 121.0, rotY: 0.36 + Math.PI, w: 16.5, d: 9.2, floors: 4,
    wallMat: bank.peachWall, trimMat: bank.marbleWhite, accentMat: bank.slateTrim,
    awningMat: bank.awningGreen, shutterMat: bank.shutterGrey,
    signTitle: 'খুলনা মেডিকেল বুক হাউস ও ডেন্টাল কেয়ার', signSub: 'কবরখানা মোড় পশ্চিম · খুলনা', signBg: '#064e3b', seed: 563,
  });
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: -64.5, cz: 111.5, rotY: 0.36 + Math.PI, w: 16.5, d: 9.5, floors: 6,
    wallMat: bank.whiteWall, trimMat: bank.marbleWhite, accentMat: bank.powderBlueWall,
    awningMat: bank.awningRed, shutterMat: bank.shutterGrey, windowMat: bank.royalBlueGlass,
    signTitle: 'পিটিআই মোড় লিংক টাওয়ার · আবাসিক ও বাণিজ্যিক', signSub: 'খানজাহান আলী রোড · খুলনা', signBg: '#7f1d1d', seed: 565,
  });
  addRealisticLeafyTree(staticG, highDetailG, bank, -32.2, 123.5, 1.15, 975);

  // Authentic weathered concrete drain aprons flanking Alia Main Gate (`seg_01_05` — ZERO fake zebra crosswalk or brick flower planters!)
  box(staticG, [10.4, 0.0044, 7.6], [174.4, 0.0034, 205.4], bank.concrete, { castShadow: false, uvScale: 2.2 });
  box(staticG, [11.6, 0.0044, 7.6], [194.2, 0.0034, 205.8], bank.concrete, { castShadow: false, uvScale: 2.2 });
  {
    const seP = kjaSampler.sample(242.0);
    const seX = seP.x + seP.nex * (roadHalfW + 3.6);
    const seZ = seP.z + seP.nez * (roadHalfW + 3.6);
    addRotBox(staticG, [6.2, 0.0044, 24.0], [seX, 0.0032, seZ], bank.concrete, seP.yaw, { castShadow: false, uvScale: 2.2 });
  }
  if (highDetailG) {
    // Flush cast-iron KCC roadway sewer manhole covers along KJA Rd!
    for (const ms of [45.0, 95.0, 145.0, 195.0]) {
      const mp = kjaSampler.sample(ms);
      cylinder(highDetailG, 0.38, 0.38, 0.012, [mp.x + mp.nex * 2.8, 0.0096, mp.z + mp.nez * 2.8], bank.drainGrate, 12);
    }
  }

  // Chamfered Yellow-Black KCC Median Bullnose End-Caps at every junction / U-turn opening!
  for (const bs of [22.0, 71.5, 95.5, 208.5, 234.0]) {
    const bp = kjaSampler.sample(bs);
    addMedianBullnose(staticG, highDetailG, bank, bp.x, bp.z);
  }

  // Authentic Weathered Grey Concrete Drain-Slab Footpaths on BOTH Sides of KJA Rd (`seg_01_05`..`seg_02_08` — plain concrete curbs, NO yellow-black outer curbs!)
  const kjaSidewalkClear = [
    [-9.9, 111.2, 17.5],  // Kaborkhana More 3-way apron
    [64.0, 156.5, 6.6],   // Taltola Hospital Cross Rd SW T-junction throat
    [184.0, 207.8, 6.2],  // Khulna Alia Kamil Madrasah Main Gate entrance driveway throat
  ];
  addSidewalkAlongPolyline(staticG, bank, phys, kjaSidewalkPts, roadHalfW - 0.05, 1, {
    walkWidth: 2.05,
    curbMat: bank.plainConcreteCurb,
    clearanceDiscs: kjaSidewalkClear,
  });
  addSidewalkAlongPolyline(staticG, bank, phys, kjaSidewalkPts, roadHalfW - 0.05, -1, {
    walkWidth: 2.05,
    curbMat: bank.plainConcreteCurb,
    clearanceDiscs: kjaSidewalkClear,
  });

  // Subtle Worn Lane Markings + Raised Faded Yellow-Black Concrete Center Median Divider + Double-Arm Median Streetlamps!
  const medianBreaks = [
    [-9.9, 111.2, 20.0],  // Kaborkhana More
    [64.0, 149.1, 10.2],  // Taltola Hospital Cross Rd U-turn / turn opening
    [184.0, 216.1, 11.2], // Khulna Alia Kamil Madrasah Main Gate crossing & U-turn opening
  ];
  addHighwayLaneMarkings(staticG, bank, kjaSampler, { roadHalfW, divided: true, skipDiscs: medianBreaks });
  addKjaCenterMedianAndLamps(staticG, dynamicG, highDetailG, bank, phys, kjaSampler, medianBreaks);

  // 3) Clean Open Kaborkhana More 3-Way Junction (`seg_02_08` & `seg_03_01` — ZERO invented zebra stripes or highway gantry!)
  if (highDetailG) {
    // Neat KCC green-and-yellow municipal litter bins tucked on outer footpath edge every ~65m
    for (const bs of [46, 116, 186]) {
      const bp = kjaSampler.sample(bs);
      const bpx = bp.x + bp.nex * (roadHalfW + 1.92);
      const bpz = bp.z + bp.nez * (roadHalfW + 1.92);
      cylinder(highDetailG, 0.18, 0.15, 0.72, [bpx, FOOTPATH_H + 0.36, bpz], bank.mosqueGreen, 8);
      cylinder(highDetailG, 0.20, 0.20, 0.08, [bpx, FOOTPATH_H + 0.74, bpz], bank.mustardYellowWall, 8);
    }
  }

  // 4) HISTORIC KHULNA KABORKHANA CEMETERY WALL, SCALLOPED ISLAMIC ARCH GATE & LUSH LEAFY TREES!
  addKaborkhanaCemeteryWallAndGate(staticG, dynamicG, highDetailG, bank, phys, kjaSampler, roadHalfW);

  // Helper to place any building/landmark precisely at arc station `s`, side (`+1` NE / `-1` SW), and depth `d`!
  const placeAt = (s, side, d, extraOff = 0.0) => {
    const p = kjaSampler.sample(s);
    const off = roadHalfW + 2.30 + extraOff + d * 0.5;
    return {
      cx: p.x + p.nex * side * off,
      cz: p.z + p.nez * side * off,
      rotY: side > 0 ? Math.atan2(-p.nex, -p.nez) : Math.atan2(p.nex, p.nez),
    };
  };

  // 5) NE SIDE 1:1 REAL-WORLD BUILDINGS (Kaborkhana More -> 82 -> 85 -> 86 -> 87 -> 88 -> Alia Gate -> 105 KJA Rd!)
  //    a) 82 KJA West Neighbour (`seg_02_07` center-left): Gritty 2-Storey Exposed Dark-Brick `রবি` Shop bridging BCTI Corner -> 82 KJA Tower!
  add82KjaDarkBrickRobiShop(staticG, dynamicG, bank, phys, { ...placeAt(33.0, +1, 8.4), w: 11.8, d: 8.4 });
  //    b) 82 Khan Jahan Ali Rd (`seg_02_07` & `seg_02_08`): Iconic 7-Storey Peach/Grey & Stacked White-Balcony COBALT-BLUE-GLASS Tower!
  {
    const pos = placeAt(48.5, +1, 9.6);
    add82KjaCobaltBlueTower(staticG, dynamicG, bank, phys, { ...pos, w: 17.5, d: 9.6 });
    // Authentic Khulna red-and-white rooftop cellular telecom mast + solar array atop 7-storey 82 KJA tower (`highDetailG`!)
    addRooftopTelecomMast(highDetailG, dynamicG, bank, pos.cx + 1.5, FOOTPATH_H + 3.65 + 6 * 3.0 + 0.25, pos.cz - 1.0);
  }
  //    c) 84-85 Khan Jahan Ali Rd: 5-Storey Modern Cream-and-Blue Apartment/Commercial Tower
  {
    const pos = placeAt(68.0, +1, 9.8);
    addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
      ...pos, w: 18.5, d: 9.8, floors: 5,
      wallMat: bank.creamWall, trimMat: bank.marbleWhite, accentMat: bank.powderBlueWall,
      awningMat: bank.corrugatedTin, shutterMat: bank.shutterGrey,
      signTitle: null,
      seed: 519,
    });
  }
  //    d) 85 Khan Jahan Ali Rd (`seg_02_06` 1:1!): Roadside HSC Coaching Ad Wall + Green `Energypac` Board + Gritty `আল-আমিন` Concrete Shop!
  add85KjaShopRowWithEnergypac(staticG, dynamicG, highDetailG, bank, phys, { ...placeAt(89.0, +1, 7.6), w: 19.5, d: 7.6 });
  //    e) 86 Khan Jahan Ali Rd: Historic 2-Storey Deep Brick-Red Colonial Heritage Building with Arched Upper Windows!
  addRedHeritageBuilding(staticG, dynamicG, bank, phys, { ...placeAt(109.0, +1, 9.0), w: 16.0, d: 9.0 });
  //    f) 86 Khan Jahan Ali Rd (`seg_02_04` 1:1!): Iconic 3-Storey Pale Ice-Blue Chamfered Open-Veranda Corner Building!
  add86KjaPaleBlueCornerBuilding(staticG, dynamicG, bank, phys, { ...placeAt(128.0, +1, 9.2), w: 17.5, d: 9.2 });
  //    g) 87-88 Khan Jahan Ali Rd: 2-Storey Cream Block — Islami Bank ATM + Molla Steel & Furniture + Rainbow Shops!
  addIslamiBankAtmAndMollaSteel(staticG, dynamicG, highDetailG, bank, phys, { ...placeAt(148.0, +1, 8.2), w: 18.5, d: 8.2 });
  //    g2) 88 Khan Jahan Ali Rd (`seg_01_07` weathered roadside steel/hardware tin strip bridging ATM -> Etimkhana!):
  {
    const pos = placeAt(166.5, +1, 2.3, -0.15);
    addAliaSeTinShops(staticG, dynamicG, bank, phys, { ...pos, w: 15.2, d: 2.3, isAliaSe: false });
  }
  //    h) 88 Khan Jahan Ali Rd (Snug outside Alia SW wall!): 3-Storey Ochre `জান্নাতুন খাতুন এতিমখানা`!
  addJannatunKhatunEtimkhanaFront(staticG, dynamicG, highDetailG, bank, phys, { ...placeAt(188.5, +1, 2.4, -0.15), w: 24.5, d: 2.4 });
  //    i) [s = 221m]: OPEN KHULNA ALIA KAMIL MADRASAH MAIN GATE! (Zero obstruction!)
  //    j) 105 Khan Jahan Ali Rd (SE right beside Alia Main Gate — `seg_01_05`!): Corrugated Tin-Roof Shops with REAL `Bright Academy` banner!
  addAliaSeTinShops(staticG, dynamicG, bank, phys, { ...placeAt(246.0, +1, 2.2, -0.15), w: 22.0, d: 2.2, isAliaSe: true });

  // 6) SW SIDE 1:1 REAL-WORLD BUILDINGS (Past Kaborkhana Cemetery & Taltola Cross Rd -> 82 -> 86 -> 87 -> 89 -> 91 KJA Rd!)
  //    [s = 12..66m]: Kaborkhana Cemetery Wall & Gate (built above!)
  //    [s = 83m]: OPEN TALTOLA HOSPITAL CROSS RD T-JUNCTION (directional signpost on corner!)
  {
    const tp = kjaSampler.sample(73.5);
    const tsx = tp.x - tp.nex * (roadHalfW + 2.4);
    const tsz = tp.z - tp.nez * (roadHalfW + 2.4);
    cylinder(staticG, 0.06, 0.08, 3.8, [tsx, 1.9, tsz], bank.steelDark, 6);
    addSignBox(
      dynamicG, bank,
      { title: 'টলতলা হাসপাতাল ক্রস রোড', subtitle: '↓ টলতলা রোড ও আবাসিক এলাকা', bg: '#065f46', fg: '#ffffff', accent: '#fde047', width: 480, height: 140 },
      [tsx, 3.45, tsz], Math.atan2(tp.nex, tp.nez), 2.8, 0.78,
    );
  }
  //    a) 82-84 Khan Jahan Ali Rd SW: 2-Storey Mint-Teal & Deep-Maroon Balcony Commercial Row!
  {
    const pos = placeAt(102.0, -1, 9.2);
    addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
      ...pos, w: 19.0, d: 9.2, floors: 2,
      wallMat: bank.mintTealWall, trimMat: bank.creamWall, accentMat: bank.deepMaroonWall,
      awningMat: bank.awningRed, shutterMat: bank.shutterTeal,
      signTitle: 'মা-বাবার দোয়া হার্ডওয়্যার, টেইলার্স ও ইলেকট্রিক',
      signSub: '৮২ খানজাহান আলী রোড · টলতলা ক্রস রোড সংলগ্ন',
      signBg: '#6b1f29',
      seed: 531,
    });
  }
  //    b) 86 Khan Jahan Ali Rd SW: Ornate Terracotta-Brick & Cream Archway Compound Gate + Lush Trees!
  addCompoundBrickPortalGate(staticG, dynamicG, highDetailG, bank, phys, { ...placeAt(124.0, -1, 2.2), w: 17.5, mode: 'arch' });
  //    c) 87-88 Khan Jahan Ali Rd SW: Tall Red-Brick & Cream Square Portal Gate (`লা ডিফেন্স কোচিং`) + Tin Shops + Coconut Palms!
  addCompoundBrickPortalGate(staticG, dynamicG, highDetailG, bank, phys, { ...placeAt(148.0, -1, 2.4), w: 18.0, mode: 'square' });
  //    d) 89 Khan Jahan Ali Rd SW: 3-Storey Weathered Plaster Building — `দি স্টীল কিং · The Steel King` + `ABU TALHA'S`!
  addSteelKingAndAbuTalhaBuilding(staticG, dynamicG, highDetailG, bank, phys, { ...placeAt(176.0, -1, 9.8), w: 21.0, d: 9.8 });
  //    e) 89-90 Khan Jahan Ali Rd SW (DIRECTLY OPPOSITE ALIA MADRASAH MAIN GATE!): 3-Storey `Bright Academy` + `সমান হোমিও হল`!
  addBrightAcademyBuilding(staticG, dynamicG, bank, phys, { ...placeAt(212.0, -1, 9.8), w: 22.0, d: 9.8 });
  //    f) 91-93 Khan Jahan Ali Rd SE (Grounding SE Skyline past Alia Gate!)
  {
    const pos1 = placeAt(246.0, -1, 9.5);
    addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
      ...pos1, w: 20.0, d: 9.5, floors: 4,
      wallMat: bank.sandWall, trimMat: bank.marbleWhite, accentMat: bank.terracottaWall,
      awningMat: bank.awningGreen, shutterMat: bank.shutterGreen,
      signTitle: 'খানজাহান আলী ফার্মেসি ও ডিপার্টমেন্টাল স্টোর',
      signSub: '৯১, খানজাহান আলী রোড · আলিয়া মাদ্রাসা পূর্ব পাশ',
      signBg: '#065f46',
      seed: 541,
    });
    const pos2 = placeAt(274.0, -1, 9.5);
    addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
      ...pos2, w: 19.5, d: 9.5, floors: 4,
      wallMat: bank.creamWall, trimMat: bank.marbleWhite, accentMat: bank.slateTrim,
      awningMat: bank.awningBlue, shutterMat: bank.shutterBlue,
      signTitle: 'রূপসা মোটরস, পার্টস ও বেকারি হাউস · ৯৩ কেজেএ রোড',
      signSub: 'খানজাহান আলী রোড · রূপসা অভিমুখী',
      signBg: '#1e3a8a',
      seed: 547,
    });
  }

  // 7) Authentic Roadside Weathered-Concrete Utility Poles + KCC Red/White Safety Collars, Crossarm Struts,
  //    Ceramic Insulators, Tangled Fiber Coils, WZPDCL Meter Boxes & Multi-Strand Sagged Khulna Cables!
  const poleStations = [36, 68, 102, 138, 160, 200, 234, 268];
  let prevNePole = null;
  let prevSwPole = null;
  for (let i = 0; i < poleStations.length; i++) {
    const s = poleStations[i];
    const p = kjaSampler.sample(s);
    const neX = p.x + p.nex * (roadHalfW + 1.85);
    const neZ = p.z + p.nez * (roadHalfW + 1.85);
    cylinder(staticG, 0.10, 0.14, 8.6, [neX, 4.3, neZ], bank.poleConcrete, 8);
    cylinder(staticG, 0.16, 0.20, 0.34, [neX, 0.17, neZ], bank.darkConcrete, 8);
    addRotBox(staticG, [1.45, 0.10, 0.10], [neX, 8.22, neZ], bank.steelDark, p.yaw, { castShadow: false });
    phys.addCircle(neX, neZ, 0.18, 8.6);
    if (highDetailG) {
      // Authentic stacked Bengali/English coaching poster sleeve wrapped around concrete utility pole + KCC collar bands!
      cylinder(highDetailG, 0.146, 0.152, 1.32, [neX, 1.02, neZ], bank.polePosterWrap, 8);
      cylinder(highDetailG, 0.132, 0.136, 0.24, [neX, 1.82, neZ], bank.poleSafetyRed, 8);
      cylinder(highDetailG, 0.129, 0.132, 0.20, [neX, 2.04, neZ], bank.marbleWhite, 8);
      cylinder(highDetailG, 0.126, 0.129, 0.22, [neX, 2.25, neZ], bank.poleSafetyRed, 8);
      for (const side of [-0.52, 0.52]) {
        rodBetween(highDetailG, [neX, 7.62, neZ], [neX + p.nex * side, 8.20, neZ + p.nez * side], 0.018, bank.aluminum, 4);
      }
      addRotBox(highDetailG, [0.24, 0.36, 0.18], [neX - p.nex * 0.17, 2.75, neZ - p.nez * 0.17], bank.transformerSteel, p.yaw, { castShadow: false });
      for (const io of [-0.55, 0, 0.55]) {
        cylinder(highDetailG, 0.042, 0.052, 0.14, [neX + p.nex * io, 8.34, neZ + p.nez * io], bank.ceramicWhite, 6);
      }
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.036, 6, 12), bank.steelDark);
      coil.position.set(neX - p.nex * 0.18, 5.45, neZ - p.nez * 0.18);
      coil.rotation.y = p.yaw;
      highDetailG.add(coil);
      if (s === 102) {
        addRotBox(highDetailG, [0.95, 0.12, 0.82], [neX - p.nex * 0.35, 6.05, neZ - p.nez * 0.35], bank.steelDark, p.yaw);
        cylinder(highDetailG, 0.30, 0.30, 1.05, [neX - p.nex * 0.38, 6.64, neZ - p.nez * 0.38], bank.transformerSteel, 10);
      }
    }
    const neTop = [neX, 8.18, neZ];
    if (prevNePole && highDetailG) {
      for (const [dy, sag, lat] of [
        [0.0, 0.58, -0.45], [-0.12, 0.52, 0.45], [-0.28, 0.65, 0.0],
        [-1.25, 0.78, -0.14], [-1.55, 0.92, 0.14], [-2.10, 1.15, -0.08],
      ]) {
        const mid = [(prevNePole[0] + neTop[0]) * 0.5 + p.nex * lat, 8.18 + dy - sag, (prevNePole[2] + neTop[2]) * 0.5 + p.nez * lat];
        rodBetween(highDetailG, [prevNePole[0] + p.nex * lat, 8.18 + dy, prevNePole[2] + p.nez * lat], mid, 0.015, bank.wireMat, 4);
        rodBetween(highDetailG, mid, [neTop[0] + p.nex * lat, 8.18 + dy, neTop[2] + p.nez * lat], 0.015, bank.wireMat, 4);
      }
      // Authentic diagonal service-drop electric/fiber cable running from utility pole into adjacent NE building 2nd floor!
      if (s !== 200) {
        rodBetween(highDetailG, [neX, 6.45, neZ], [neX + p.nex * 3.8, 5.25, neZ + p.nez * 3.8], 0.012, bank.wireMat, 4);
      }
      // Authentic suspended black cylindrical ISP fiber-optic cable splice enclosure halfway along overhead span!
      const ispMid = [(prevNePole[0] + neTop[0]) * 0.5, 6.08, (prevNePole[2] + neTop[2]) * 0.5];
      addRotBox(highDetailG, [0.16, 0.16, 0.44], ispMid, bank.steelDark, p.yaw, { castShadow: false });
    }
    prevNePole = neTop;

    // Authentic weathered pole paper posters are already wrapped on concrete poles (`polePosterWrap`) — ZERO floating square boxes beside poles!
    if (s === 234) {
      addBannerBox(
        dynamicG, bank,
        { topTag: 'ভর্তি চলছে', title: 'ক্যাডেট MCSK', subtitle: 'কোচিং হাউজ', bg: '#1e3a8a', headerBg: '#dc2626', fg: '#fef08a', subFg: '#ffffff', border: '#facc15', width: 280, height: 340 },
        [neX - p.nex * 0.22, 3.5, neZ - p.nez * 0.22], Math.atan2(-p.nex, -p.nez), 0.78, 1.15,
      );
    }

    // Opposite SW poles with full steel crossarms, ceramic insulators, braces, fiber coils & 3-strand catenary cables (skip only Taltola throat s=68!)
    if (s !== 68) {
      const swX = p.x - p.nex * (roadHalfW + 1.85);
      const swZ = p.z - p.nez * (roadHalfW + 1.85);
      cylinder(staticG, 0.10, 0.14, 8.4, [swX, 4.2, swZ], bank.poleConcrete, 8);
      cylinder(staticG, 0.16, 0.20, 0.34, [swX, 0.17, swZ], bank.darkConcrete, 8);
      addRotBox(staticG, [1.38, 0.10, 0.10], [swX, 8.02, swZ], bank.steelDark, p.yaw, { castShadow: false });
      if (highDetailG) {
        cylinder(highDetailG, 0.146, 0.152, 1.32, [swX, 1.02, swZ], bank.polePosterWrap, 8);
        cylinder(highDetailG, 0.132, 0.136, 0.24, [swX, 1.82, swZ], bank.poleSafetyRed, 8);
        cylinder(highDetailG, 0.129, 0.132, 0.20, [swX, 2.04, swZ], bank.marbleWhite, 8);
        cylinder(highDetailG, 0.126, 0.129, 0.22, [swX, 2.25, swZ], bank.poleSafetyRed, 8);
        for (const side of [-0.50, 0.50]) {
          rodBetween(highDetailG, [swX, 7.45, swZ], [swX + p.nex * side, 8.00, swZ + p.nez * side], 0.018, bank.aluminum, 4);
        }
        addRotBox(highDetailG, [0.24, 0.36, 0.18], [swX + p.nex * 0.17, 2.75, swZ + p.nez * 0.17], bank.transformerSteel, p.yaw, { castShadow: false });
        for (const io of [-0.52, 0, 0.52]) {
          cylinder(highDetailG, 0.042, 0.052, 0.14, [swX + p.nex * io, 8.14, swZ + p.nez * io], bank.ceramicWhite, 6);
        }
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.034, 6, 12), bank.steelDark);
        coil.position.set(swX + p.nex * 0.18, 5.35, swZ + p.nez * 0.18);
        coil.rotation.y = p.yaw;
        highDetailG.add(coil);
      }
      phys.addCircle(swX, swZ, 0.18, 8.4);
      const swTop = [swX, 7.98, swZ];
      if (prevSwPole && highDetailG && Math.hypot(swTop[0] - prevSwPole[0], swTop[2] - prevSwPole[2]) < 78) {
        for (const [dy, sag, lat] of [[0.0, 0.60, -0.42], [-0.14, 0.54, 0.42], [-1.45, 0.85, 0.0]]) {
          const mid = [(prevSwPole[0] + swTop[0]) * 0.5 + p.nex * lat, 7.98 + dy - sag, (prevSwPole[2] + swTop[2]) * 0.5 + p.nez * lat];
          rodBetween(highDetailG, [prevSwPole[0] + p.nex * lat, 7.98 + dy, prevSwPole[2] + p.nez * lat], mid, 0.015, bank.wireMat, 4);
          rodBetween(highDetailG, mid, [swTop[0] + p.nex * lat, 7.98 + dy, swTop[2] + p.nez * lat], 0.015, bank.wireMat, 4);
        }
        // Service-drop cable into adjacent SW commercial facades (skip cemetery/gate spans)
        if (s >= 102 && s <= 234) {
          rodBetween(highDetailG, [swX, 6.35, swZ], [swX - p.nex * 3.8, 5.20, swZ - p.nez * 3.8], 0.012, bank.wireMat, 4);
        }
        const swIsp = [(prevSwPole[0] + swTop[0]) * 0.5, 5.72, (prevSwPole[2] + swTop[2]) * 0.5];
        addRotBox(highDetailG, [0.16, 0.16, 0.42], swIsp, bank.steelDark, p.yaw, { castShadow: false });
      }
      prevSwPole = swTop;
    }
  }
  // Subtle roadside curb-to-asphalt dust & rainwater gutter weathering strips along BOTH sides of KJA Rd (`highDetailG` -> 0 Low Smooth cost!)
  if (highDetailG) {
    for (let s = 22; s < 258; s += 12) {
      const gp = kjaSampler.sample(s + 6);
      if (Math.hypot(gp.x - 64.0, gp.z - 153.5) < 11.5 || Math.hypot(gp.x - 184.0, gp.z - 216.1) < 10.5) continue;
      for (const side of [-1, 1]) {
        const gx = gp.x + gp.nex * side * (roadHalfW - 0.42);
        const gz = gp.z + gp.nez * side * (roadHalfW - 0.42);
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 11.9), bank.gutterWeather);
        strip.rotation.x = -Math.PI * 0.5;
        strip.rotation.z = -gp.yaw + (side > 0 ? 0 : Math.PI);
        strip.position.set(gx, 0.0086, gz);
        strip.receiveShadow = true;
        highDetailG.add(strip);
      }
    }
  }

  // Iconic Tall Modern WHITE-AND-TERRACOTTA 8-Storey Kaborkhana More NW Corner High-Rise (`seg_02_08` center-left & `seg_03_01` upper-left!)
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: -28.0, cz: 93.8, rotY: 0.28, w: 15.2, d: 9.8, floors: 8,
    wallMat: bank.crispModernWhite, trimMat: bank.crispModernWhite, accentMat: bank.heritageBrickRed,
    awningMat: bank.corrugatedTin, shutterMat: bank.shutterGrey, windowMat: bank.royalBlueGlass,
    signTitle: null,
    seed: 553,
  });

  // 7c) WZPDCL Utility Feeder Pillar Boxes & Flush Footpath Manholes (`highDetailG` — 0 cost on Low Smooth!)
  for (const us of [40.0, 122.0, 198.0]) {
    const up = kjaSampler.sample(us);
    addRoadsideUtilityBoxAndManhole(
      highDetailG, bank,
      up.x + up.nex * (roadHalfW + 1.80),
      up.z + up.nez * (roadHalfW + 1.80),
      Math.atan2(-up.nex, -up.nez),
    );
  }
  // 1:1 EXACT SPECIES-PER-SPOT REAL STREET VIEW KHULNA TREES (`seg_01_05`..`seg_02_09`)!
  // Every single location uses its ACTUAL real-world species (ZERO copy-pasted identical trees!).
  addKhulnaTree(bank, 'kadam',  106.0, 140.5, 11.8, 991);
  addKhulnaTree(bank, 'supari',  94.0, 134.5, 12.8, 995);
  const kjaExactTrees = [
    // Alia Gate SE corner ONLY (`seg_01_05` top-right — ZERO trees on left/center behind Alia Gate!)
    [235.0, +1, 15.6, 'neem',     10.2, 701],
    [241.0, +1, 16.4, 'mango',     9.8, 705],
    // SW side opposite Alia Gate -> The Steel King -> ABU TALHA'S (`seg_01_06`, `seg_01_08`)
    [186.0, -1, 15.2, 'mahogany', 12.6, 713],
    [164.0, -1, 13.4, 'neem',     10.4, 719],
    // NE side cleanly behind shallow 2.3m tin strip (`s = 159..174`, `seg_02_02` right — 100% clear of 2-storey ATM block!)
    [162.5, +1, 14.2, 'coconut',  12.4, 721],
    [167.5, +1, 14.8, 'supari',   13.0, 723],
    // SW 87 KJA substation & Peach Portal Gate (`seg_02_03`!)
    [131.0, -1, 12.2, 'coconut',  12.4, 971],
    [136.0, -1, 12.8, 'mango',    10.4, 727],
    [141.5, -1, 12.6, 'coconut',  11.8, 973],
    [114.0, -1, 12.6, 'raintree', 11.6, 733], // Wide umbrella Raintree overhanging 86 KJA SW wall!
    // NE 85 KJA Coaching Wall & Green `Energypac` (`seg_02_06` — feathery airy Neem + tiered Kadam behind!)
    [93.5,  +1, 11.4, 'neem',     10.6, 743],
    [87.5,  +1, 12.2, 'neem',      9.8, 745],
    [98.0,  +1, 14.5, 'kadam',    11.6, 747],
    // NE 82 KJA Cobalt-Blue Glass Tower SE Garden Edge (`seg_02_07` right foreground — REAL Papaya + Banana + Neem!!)
    [58.5,  +1, 10.6, 'papaya',    5.2, 748],
    [60.2,  +1, 11.8, 'banana',    4.1, 749],
    [61.8,  +1, 13.4, 'neem',      9.6, 750],
    // SW Kaborkhana Cemetery wall palms (`seg_02_09`!)
    [30.5,  -1, 12.2, 'coconut',  12.2, 975],
    [45.0,  -1, 12.6, 'supari',   12.6, 977],
    // Far-left alley backdrop behind 87 KJA (`Shot 03`)
    [132.0, -1, 21.8, 'banyan',   12.2, 987],
  ];
  for (const [ts, side, off, sp, th, sd] of kjaExactTrees) {
    const p = kjaSampler.sample(ts);
    addKhulnaTree(bank, sp, p.x + p.nex * side * off, p.z + p.nez * side * off, th, sd);
  }
  // Clean KCC Street-Name Signpost along KJA Rd only (`seg_03_01` has NO blue signpost blocking NW corner!)
  {
    const ap = kjaSampler.sample(205.5);
    addKccStreetNamePost(staticG, dynamicG, bank, ap.x + ap.nex * (roadHalfW + 1.92), ap.z + ap.nez * (roadHalfW + 1.92), ap.yaw, 'খানজাহান আলী রোড', 'KHAN JAHAN ALI ROAD · KCC');
  }
  // Warm Night & Sunset ground light pools at Kaborkhana Cemetery Gate, 82 KJA Crockery Showroom, BCTI & Islami Bank ATM
  {
    const cemP = kjaSampler.sample(26.5);
    addNightLightPool(dynamicG, bank, cemP.x - cemP.nex * 7.8, cemP.z - cemP.nez * 7.8, 4.8, 0.015);
    const s82 = kjaSampler.sample(47.0);
    addNightLightPool(dynamicG, bank, s82.x + s82.nex * 7.4, s82.z + s82.nez * 7.4, 4.8, 0.015);
    addNightLightPool(dynamicG, bank, s82.x + s82.nex * 8.4, s82.z + s82.nez * 8.4, 2.8, FOOTPATH_H + 0.016);
    const sBcti = kjaSampler.sample(27.0);
    addNightLightPool(dynamicG, bank, sBcti.x + sBcti.nex * 7.4, sBcti.z + sBcti.nez * 7.4, 4.6, 0.015);
    const atmP = kjaSampler.sample(145.5);
    addNightLightPool(dynamicG, bank, atmP.x + atmP.nex * 7.6, atmP.z + atmP.nez * 7.6, 4.6, 0.015);
  }

  // 8) Dense Authentic Khulna Urban Skyline Infill (tucked cleanly 18–28m behind roadside hero blocks — eliminates empty grass behind buildings!)
  const infillSpecs = [
    { s: 52.0,  side: +1, extra: 15.5, w: 16.5, d: 10.0, floors: 5, wall: bank.sandWall,      acc: bank.terracottaWall, seed: 581 },
    { s: 82.0,  side: +1, extra: 15.5, w: 17.0, d: 10.0, floors: 4, wall: bank.peachWall,     acc: bank.slateTrim,      seed: 583 },
    { s: 112.0, side: +1, extra: 15.0, w: 16.0, d: 9.5,  floors: 5, wall: bank.creamWall,     acc: bank.powderBlueWall, seed: 585 },
    { s: 26.0,  side: -1, extra: 28.0, w: 18.0, d: 10.0, floors: 5, wall: bank.creamWall,     acc: bank.terracottaWall, seed: 578 },
    { s: 52.0,  side: -1, extra: 28.0, w: 17.5, d: 10.0, floors: 4, wall: bank.sandWall,      acc: bank.slateTrim,      seed: 579 },
    { s: 106.0, side: -1, extra: 27.5, w: 18.0, d: 10.0, floors: 5, wall: bank.sandWall,      acc: bank.terracottaWall, seed: 586 },
    { s: 120.0, side: -1, extra: 17.5, w: 17.0, d: 10.0, floors: 4, wall: bank.paleBlueWall,  acc: bank.slateTrim,      seed: 587 },
    { s: 132.0, side: -1, extra: 30.0, w: 18.0, d: 10.0, floors: 6, wall: bank.creamWall,     acc: bank.powderBlueWall, seed: 584 },
    { s: 136.0, side: -1, extra: 15.5, w: 16.5, d: 9.6,  floors: 3, wall: bank.creamWall,     acc: bank.terracottaWall, seed: 588 },
    { s: 156.0, side: -1, extra: 17.5, w: 18.0, d: 10.0, floors: 5, wall: bank.ochreWall,     acc: bank.deepMaroonWall, seed: 589 },
    { s: 194.0, side: -1, extra: 16.5, w: 18.0, d: 10.0, floors: 4, wall: bank.mintWall,      acc: bank.mosqueGreen,    seed: 591 },
    { s: 232.0, side: -1, extra: 16.5, w: 18.0, d: 10.0, floors: 5, wall: bank.peachWall,     acc: bank.terracottaWall, seed: 593 },
  ];
  for (const inf of infillSpecs) {
    const pos = placeAt(inf.s, inf.side, inf.d, inf.extra);
    addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
      ...pos, w: inf.w, d: inf.d, floors: inf.floors,
      wallMat: inf.wall, trimMat: bank.marbleWhite, accentMat: inf.acc,
      awningMat: bank.awningGreen, shutterMat: bank.shutterGrey,
      signTitle: null, seed: inf.seed,
    });
  }
}

/* ============================================================================
 * SLICE 2A: 33 HAJI MOHSIN ROAD SOUTH (z = 40..111.2 -> KABORKHANA MORE)
 * ========================================================================== */

function buildHajiMohsinSouth33(staticG, dynamicG, highDetailG, bank, phys) {
  // 1) South Extension of 33 Haji Mohsin Road (z = 40 -> Kaborkhana More -9.9, 111.2)
  //    1:1 Real Street View (`seg_03_01`, `seg_03_02`, `seg_03_03`, `seg_00_08`, `seg_00_09`):
  //    Warm dusty Khulna neighborhood asphalt, ZERO highway lane dashes, ZERO yellow-black curbs!
  //    West side (`BERGER` & `নিউ হক ফার্মেসী`): authentic continuous RED-OXIDE concrete footpath (`লাল ফুটপাথ`)!
  //    East side (`মহসিন টাওয়ার` & rustic bamboo yard): plain weathered grey concrete shoulder/verge!
  const hajiSouthPts = [
    [0.0, 40.0],
    [-2.5, 65.0],
    [-6.2, 88.0],
    [-9.9, 111.2],
  ];
  const hajiSouthSidewalkPts = [
    [0.0, 40.0],
    [-2.5, 65.0],
    [-6.2, 88.0],
    [-7.8, 97.5],
  ];
  addPitchRoadAlongPolyline(staticG, hajiSouthPts, 4.05, bank.hajiRoadAsphalt, 0.0068);
  const hajiSouthSampler = createPolylineSampler(hajiSouthPts);
  const hajiSouthClear = [[-9.9, 111.2, 14.5]];
  // sideSign = +1 is WEST (left looking North from Kaborkhana More!) -> RED-OXIDE footpath (`seg_00_08`, `seg_00_09`, `seg_03_03` left!)
  // Wait: let's verify perpX/perpZ in addSidewalkAlongPolyline!
  // Going North->South (dz > 0, dx < 0): perpX = dz/L > 0 (+X = East!), perpZ = -dx/L > 0!
  // So sideSign = +1 is EAST (+X = Mohsin Tower / Bamboo Yard), and sideSign = -1 is WEST (-X = BERGER / New Haque Pharmacy)!
  addSidewalkAlongPolyline(staticG, bank, phys, hajiSouthSidewalkPts, 3.95, 1, {
    walkWidth: 1.50, walkMat: bank.footpath, curbMat: bank.plainConcreteCurb, clearanceDiscs: hajiSouthClear,
  });
  addSidewalkAlongPolyline(staticG, bank, phys, hajiSouthSidewalkPts, 3.95, -1, {
    walkWidth: 1.55, walkMat: bank.redOxideFootpath, curbMat: bank.redOxideCurb, clearanceDiscs: hajiSouthClear,
  });
  // Subtle roadside dust & gutter weathering along BOTH edges of 33 Haji Mohsin Rd (`highDetailG`!)
  if (highDetailG) {
    for (let gs = 6.0; gs < 56.0; gs += 11.5) {
      const gp = hajiSouthSampler.sample(gs + 5.75);
      for (const side of [-1, 1]) {
        const gx = gp.x + gp.nex * side * 3.62;
        const gz = gp.z + gp.nez * side * 3.62;
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 11.4), bank.gutterWeather);
        strip.rotation.x = -Math.PI * 0.5;
        strip.rotation.z = -gp.yaw + (side > 0 ? 0 : Math.PI);
        strip.position.set(gx, 0.0086, gz);
        strip.receiveShadow = true;
        highDetailG.add(strip);
      }
    }
  }

  // 2) 1:1 REAL-WORLD `KABORKHANA MORE` + `33 HAJI MOHSIN ROAD` BUILDINGS (`seg_03_01`, `seg_03_02`, `seg_03_03`, `seg_00_08`, `seg_00_09`!)
  const southYaw = Math.atan2(-9.9 - 0.0, 111.2 - 40.0);

  //    EAST SIDE (Right side walking North from Kaborkhana More into 33 Haji Mohsin Rd):
  //    a) NE Corner of Kaborkhana More (`seg_03_01` right & `seg_03_02` right):
  //       5-Storey Smoked-Glass Corner Building + 1-Storey Rustic Tin `রহমানিয়া রেস্টুরেন্ট` + HUGE Sky-Blue `BCTI` Banner!
  addKaborkhanaBctiCornerComplex(staticG, dynamicG, highDetailG, bank, phys, {
    cx: 5.4, cz: 99.6, rotY: southYaw - Math.PI * 0.5,
  });
  //    b) Midground East (`seg_03_02` right, between `BCTI` Corner & `মহসিন টাওয়ার`):
  //       3-Storey RAW EXPOSED RED-BRICK & CONCRETE COMMERCIAL BUILDING!
  addExposedBrick33Building(staticG, dynamicG, bank, phys, {
    cx: 4.2, cz: 88.8, rotY: southYaw - Math.PI * 0.5, w: 10.4, d: 9.4,
  });
  //    c) Iconic 7-Storey Cool Silver-Grey & BRIGHT SKY-BLUE Balcony `মহসিন টাওয়ার` (`seg_03_01`, `seg_03_02`, `seg_03_03` right!)
  addMohsinBlueGlassTower(staticG, dynamicG, bank, phys, {
    cx: 6.2, cz: 76.0, rotY: southYaw - Math.PI * 0.5, w: 14.5, d: 9.8,
  });
  //    d) Authentic Rustic Bamboo-Stake Garden Fence & Overhanging Lush Green Tree Yard (`seg_03_03` bottom right, z = 58..68.5!)
  //       Ground turf kept strictly EAST of the bamboo fence (`x >= 3.2`) so ZERO slab ever pokes onto the road!
  box(staticG, [10.5, 0.03, 11.5], [9.2, 0.015, 63.5], bank.cemeteryTurf, { castShadow: false });
  // Vertical rustic bamboo fence stakes + 3 lashed horizontal bamboo rails along East concrete verge (`seg_03_03` bottom right!)
  for (let bz = 58.6; bz <= 68.4; bz += 0.62) {
    const bx = THREE.MathUtils.lerp(0.0, -9.9, (bz - 40.0) / 71.2) + 5.75;
    const bh = 1.28 + ((Math.round(bz * 10) % 3) * 0.14);
    cylinder(staticG, 0.032, 0.038, bh, [bx, bh * 0.5, bz], bank.bambooMat, 6);
  }
  for (const ry of [0.38, 0.82, 1.18]) {
    const bx0 = THREE.MathUtils.lerp(0.0, -9.9, (58.6 - 40.0) / 71.2) + 5.75;
    const bx1 = THREE.MathUtils.lerp(0.0, -9.9, (68.4 - 40.0) / 71.2) + 5.75;
    rodBetween(staticG, [bx0, ry, 58.6], [bx1, ry, 68.4], 0.028, bank.bambooMat, 5);
  }
  phys.addOBB(3.0, 63.5, 0.45, 10.2, southYaw, 1.5);
  // Exact `seg_03_03` bottom-right tree yard behind the bamboo fence: airy feathery Neem + Banana Clump + Papaya + tall Supari Palm!
  addKhulnaTree(bank, 'neem',    5.8, 64.5, 10.4, 761);
  addKhulnaTree(bank, 'banana',  5.2, 60.4,  4.0, 763);
  addKhulnaTree(bank, 'papaya',  6.2, 67.0,  4.9, 765);
  addKhulnaTree(bank, 'supari', 10.2, 62.5, 12.8, 992);
  addKhulnaTree(bank, 'mango',  12.4, 66.5, 10.2, 994);
  //    e) 3-Storey Cream & Brown Roadside Shops (z = 51.0, smoothly joining Milk Vita & Sk Arshan Alif Tower!)
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: 9.2, cz: 51.0, rotY: southYaw - Math.PI * 0.5, w: 13.5, d: 9.2, floors: 3,
    wallMat: bank.creamWall, trimMat: bank.marbleWhite, accentMat: bank.terracottaWall, awningMat: bank.corrugatedTin, shutterMat: bank.shutterGrey,
    signTitle: 'হাজী মহসিন রোড স্টেশনারি ও ভ্যারাইটি', signSub: '৩৩ হাজী মহসিন রোড · খুলনা', signBg: '#1e3a5f', seed: 601,
  });

  //    WEST SIDE (Left side walking North into 33 Haji Mohsin Rd):
  //    a) Kaborkhana More NW Corner (`seg_03_01` left!): Rustic 1-Storey Tin & Raw Concrete Shops (`TWO red রবি boards + faded blue tarp!`)
  addCornerTinAwningShop(staticG, dynamicG, bank, phys, { cx: -17.2, cz: 90.0, rotY: southYaw + Math.PI * 0.5, w: 14.2, d: 9.2 });
  //    b) `BERGER` Paint & Hardware Store + `এম. ইলেকট্রিক` (z = 74.5, exact `seg_00_09`!)
  addBergerPaintStore(staticG, dynamicG, highDetailG, bank, phys, { cx: -14.8, cz: 74.5, rotY: southYaw + Math.PI * 0.5, w: 13.2, d: 9.0 });
  //    c) 3-Storey Coral/Rose-Pink & Yellow-Jali `নিউ হক ফার্মেসী` (z = 60.2, exact `seg_00_08` & `seg_03_03` left!)
  addNewPlaquePharmacyBuilding(staticG, dynamicG, bank, phys, { cx: -12.9, cz: 60.2, rotY: southYaw + Math.PI * 0.5, w: 14.4, d: 9.2 });
  //    d) 3-Storey Raw Grey Concrete Building Under Construction (`z = 49.0`, exact `seg_03_03` center-left!)
  addUnderConstruction33Building(staticG, bank, phys, { cx: -11.3, cz: 49.0, rotY: southYaw + Math.PI * 0.5, w: 7.4, d: 9.0 });
  //    e) Bright Crisp MODERN WHITE 8-Storey Apartment Tower (`z = 41.2`, exact `seg_03_03` background tower!)
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: -10.5, cz: 41.2, rotY: southYaw + Math.PI * 0.5, w: 7.6, d: 9.6, floors: 8,
    wallMat: bank.crispModernWhite, trimMat: bank.crispModernWhite, accentMat: bank.mohsinSilverGrey,
    awningMat: bank.corrugatedTin, shutterMat: bank.shutterGrey, windowMat: bank.glassCurtain,
    signTitle: null, seed: 615,
  });

  // Warm Sunset & Night ground light pools spilling across 33 Haji Mohsin Rd asphalt & BERGER / New Haque Pharmacy shopfronts!
  addNightLightPool(dynamicG, bank, -5.6, 76.5, 5.2, 0.016);
  addNightLightPool(dynamicG, bank, -4.4, 71.5, 5.0, 0.016);
  addNightLightPool(dynamicG, bank, -3.2, 60.0, 5.0, 0.016);
  addNightLightPool(dynamicG, bank, -1.6, 49.5, 5.0, 0.016);
  addNightLightPool(dynamicG, bank, -9.2, 74.5, 2.8, FOOTPATH_H + 0.016);
  addNightLightPool(dynamicG, bank, -7.4, 61.5, 2.8, FOOTPATH_H + 0.016);

  // Clean weathered concrete corner aprons extending cleanly beneath the NE/NW corner poles & shopfronts (ZERO exposed green grass!)
  box(staticG, [24.0, 0.0052, 22.0], [8.8, 0.0026, 97.5], bank.concrete, { castShadow: false, uvScale: 2.2 });
  box(staticG, [20.5, 0.0052, 16.5], [-20.5, 0.0026, 96.5], bank.concrete, { castShadow: false, uvScale: 2.2 });
  addKhulnaTree(bank, 'mango',   20.5, 92.5, 10.2, 769);
  addKhulnaTree(bank, 'coconut', 17.5, 90.0, 12.0, 993);

  //    Background East-side urban skyline buildings tucked cleanly behind `মহসিন টাওয়ার` & `BCTI`
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: 22.5, cz: 84.0, rotY: -Math.PI * 0.5, w: 16.0, d: 10.0, floors: 5,
    wallMat: bank.sandWall, trimMat: bank.marbleWhite, accentMat: bank.terracottaWall, awningMat: bank.corrugatedTin, shutterMat: bank.shutterGrey,
    signTitle: null, seed: 617,
  });
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: 26.5, cz: 59.0, rotY: -Math.PI * 0.5, w: 15.0, d: 10.0, floors: 4,
    wallMat: bank.peachWall, trimMat: bank.creamWall, accentMat: bank.slateTrim, awningMat: bank.corrugatedTin, shutterMat: bank.shutterGreen,
    signTitle: null, seed: 618,
  });
  //    West-side layered urban background buildings & tropical palms framing BERGER / New Haque Pharmacy skyline!
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: -27.5, cz: 62.0, rotY: Math.PI * 0.5, w: 18.0, d: 10.0, floors: 5,
    wallMat: bank.creamWall, trimMat: bank.marbleWhite, accentMat: bank.terracottaWall, awningMat: bank.corrugatedTin, shutterMat: bank.shutterGrey,
    signTitle: null, seed: 620,
  });
  addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
    cx: -24.5, cz: 46.0, rotY: Math.PI * 0.5, w: 14.0, d: 9.5, floors: 6,
    wallMat: bank.crispModernWhite, trimMat: bank.crispModernWhite, accentMat: bank.mohsinSilverGrey, awningMat: bank.corrugatedTin, shutterMat: bank.shutterGrey,
    signTitle: null, seed: 622,
  });
  addKhulnaTree(bank, 'supari',    -20.5, 44.5, 12.8, 998);
  addKhulnaTree(bank, 'mango',     -21.5, 80.5, 10.4, 999);
  addKhulnaTree(bank, 'jackfruit', -23.5, 84.0,  9.8, 773);
  addKhulnaTree(bank, 'debdaru',   -21.8, 62.5, 11.4, 997);

  //    Heavy Weathered Concrete Utility Poles + MASSIVE Tangled Black Overhead Cable Bundles (`seg_03_01`, `seg_03_02`, `seg_03_03`!)
  let prevTop = null;
  const poleZs33 = [48.5, 65.5, 83.5, 98.2];
  for (let i = 0; i < poleZs33.length; i++) {
    const pz = poleZs33[i];
    const roadCx = THREE.MathUtils.lerp(0.0, -9.9, (pz - 40.0) / 71.2);
    const px = roadCx + 5.25;
    cylinder(staticG, 0.11, 0.15, 8.6, [px, 4.3, pz], bank.poleConcrete, 8);
    addRotBox(staticG, [1.35, 0.10, 0.10], [px, 8.20, pz], bank.steelDark, 0, { castShadow: false });
    addRotBox(staticG, [1.20, 0.08, 0.08], [px, 7.15, pz], bank.steelDark, 0, { castShadow: false });
    phys.addCircle(px, pz, 0.18, 8.6);
    if (i === 1 || i === 3) decorateCorridorPole(dynamicG, px, pz, -Math.PI * 0.5, 1620 + i);
    if (highDetailG) {
      cylinder(highDetailG, 0.152, 0.158, 1.38, [px, 1.05, pz], bank.polePosterWrap, 8);
      cylinder(highDetailG, 0.136, 0.140, 0.24, [px, 1.85, pz], bank.poleSafetyRed, 8);
      cylinder(highDetailG, 0.133, 0.136, 0.20, [px, 2.06, pz], bank.marbleWhite, 8);
      cylinder(highDetailG, 0.130, 0.133, 0.22, [px, 2.27, pz], bank.poleSafetyRed, 8);
      rodBetween(highDetailG, [px, 7.62, pz], [px - 0.52, 8.18, pz], 0.018, bank.aluminum, 4);
      rodBetween(highDetailG, [px, 7.62, pz], [px + 0.52, 8.18, pz], 0.018, bank.aluminum, 4);
      addRotBox(highDetailG, [0.24, 0.38, 0.18], [px - 0.17, 2.82, pz], bank.transformerSteel, 0, { castShadow: false });
      // Signature Khulna thick coiled ISP fiber loops strapped right on the corner utility pole (`seg_03_01` & `seg_03_03`!)
      for (const cy of [5.35, 5.85]) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.042, 6, 12), bank.steelDark);
        coil.position.set(px - 0.18, cy, pz);
        coil.rotation.y = Math.PI * 0.5;
        highDetailG.add(coil);
      }
      if (i === 1) {
        box(highDetailG, [0.72, 0.06, 0.08], [px - 0.34, 6.00, pz - 0.16], bank.steelDark, { castShadow: false });
        box(highDetailG, [0.72, 0.06, 0.08], [px - 0.34, 6.00, pz + 0.16], bank.steelDark, { castShadow: false });
        cylinder(highDetailG, 0.26, 0.26, 0.94, [px - 0.34, 6.50, pz], bank.transformerSteel, 10);
        for (const bz of [-0.14, 0, 0.14]) {
          cylinder(highDetailG, 0.032, 0.044, 0.22, [px - 0.34, 7.06, pz + bz], bank.ceramicWhite, 6);
          rodBetween(highDetailG, [px - 0.34, 7.15, pz + bz], [px, 8.16, pz + bz * 1.4], 0.011, bank.wireMat, 4);
        }
      }
    }
    const top = [px, 8.15, pz];
    if (prevTop && highDetailG) {
      // Dense 7-strand overhead Khulna power & fiber-optic bundle running down 33 Haji Mohsin Rd (`seg_03_02`, `seg_03_03`!)
      for (const [dy, sag, ox] of [
        [0.0, 0.42, -0.35], [-0.12, 0.48, 0.35], [-0.65, 0.62, -0.12],
        [-1.05, 0.72, 0.12], [-1.55, 0.85, 0.0], [-1.95, 0.98, -0.18], [-2.30, 1.12, 0.15],
      ]) {
        const mid = [(prevTop[0] + top[0]) * 0.5 + ox, 8.15 + dy - sag, (prevTop[2] + top[2]) * 0.5];
        rodBetween(highDetailG, [prevTop[0] + ox, 8.15 + dy, prevTop[2]], mid, 0.015, bank.wireMat, 4);
        rodBetween(highDetailG, mid, [top[0] + ox, 8.15 + dy, top[2]], 0.015, bank.wireMat, 4);
      }
      // Dramatic overhead cross-street black cable bundles sweeping across 33 Haji Mohsin Rd (`seg_03_01` & `seg_03_03`!)
      for (const [cdy, csag, dzOff] of [[0.0, 0.45, 0.0], [-0.45, 0.60, 0.8], [-1.10, 0.78, -0.6], [-1.65, 0.92, 1.4]]) {
        const pW = [px - 10.6, 6.45 + cdy, pz + dzOff];
        const mid = [px - 5.3, 6.65 + cdy - csag, pz + dzOff * 0.5];
        rodBetween(highDetailG, [px, 6.95 + cdy, pz], mid, 0.014, bank.wireMat, 4);
        rodBetween(highDetailG, mid, pW, 0.014, bank.wireMat, 4);
      }
    }
    prevTop = top;
    if (i === 0 || i === 2) addStreetLamp(staticG, dynamicG, bank, phys, roadCx - 5.25, pz, 0);
  }
}

/* ============================================================================
 * SLICE 2B: HAJI MOHSIN ROAD NORTH EXTENDED (z = -26..-337)
 *          WITH DETAILED BUILDINGS, SHOPS, MULTIPLE SIDE ALLEYS & MOSQUE #2!
 * ========================================================================== */

function buildHajiMohsinRoadExtended(staticG, dynamicG, bank, phys) {
  // North Extension of Haji Mohsin Road (z = -26 -> South Central Road Junction 0, -337)
  // Sidewalks terminate cleanly at z = -325.8 so ZERO curb cuts across the (0, -337) 4-way intersection!
  const hajiNorthPts = [
    [0.0, -26.0],
    [0.0, -100.0],
    [0.0, -180.0],
    [0.0, -260.0],
    [0.0, -337.0],
  ];
  const hajiNorthClear = [
    [0.0, -337.0, 13.2], [0.0, -324.8, 4.6],
    [6.2, -80.0, 3.2], [6.2, -136.0, 3.2], [6.2, -194.0, 3.2], [6.2, -252.0, 3.2],
    [-6.2, -60.0, 3.2], [-6.2, -116.0, 3.2], [-6.2, -212.0, 3.2], [-6.2, -270.0, 3.2],
  ];
  addPitchRoadAlongPolyline(staticG, hajiNorthPts, 4.1, bank.pitchRoad, 0.002);
  addSidewalkAlongPolyline(staticG, bank, phys, hajiNorthPts, 3.9, 1, { walkWidth: 1.75, curbMat: bank.curbYellowBlack, clearanceDiscs: hajiNorthClear });
  addSidewalkAlongPolyline(staticG, bank, phys, hajiNorthPts, 3.9, -1, { walkWidth: 1.75, curbMat: bank.curbYellowBlack, clearanceDiscs: hajiNorthClear });

  // 4) MOSQUE #2 ON HAJI MOHSIN ROAD: বায়তুল আমান জামে মসজিদ (West Side, x = -15.2, z = -168)
  addNeighborhoodMosque(staticG, dynamicG, bank, phys, {
    cx: -15.2,
    cz: -168.0,
    rotY: Math.PI * 0.5,
    w: 15.5,
    d: 13.5,
    title: 'বায়তুল আমান জামে মসজিদ · হাজী মহসিন রোড',
    subtitle: 'BAITUL AMAN JAME MASJID · হাজী মহসিন রোড, খুলনা',
  });

  // 5) North Segment High-Detail Buildings, Shops & Multiple Side Alleys (z = -38 .. -318)
  const northEastBuildings = [
    { z: -42, w: 16.0, floors: 5, wall: bank.whiteWall, acc: bank.terracottaWall, awn: bank.awningRed, sh: bank.shutterGrey, title: 'হাজী মহসিন ডায়াগনস্টিক ও কনসালটেশন সেন্টার', sub: 'PATHOLOGY · X-RAY · ECG · HAJI MOHSIN RD', bg: '#7f1d1d', seed: 621 },
    { z: -62, w: 16.0, floors: 4, wall: bank.creamWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'সততা গ্রোসারি, কনফেকশনারি ও বিকাশ কর্নার', sub: 'দৈনন্দিন বাজার ও ফ্রেশ ডেইরি · হাজী মহসিন রোড', bg: '#065f46', seed: 625 },
    // Alley at z = -80 East!
    { z: -98, w: 16.5, floors: 5, wall: bank.paleBlueWall, acc: bank.slateTrim, awn: bank.awningBlue, sh: bank.shutterBlue, title: 'খুলনা কম্পিউটার, ফটোকপি ও স্টেশনারি হাউস', sub: 'SSC · HSC COACHING NOTES & PRINT · HAJI MOHSIN RD', bg: '#1e3a8a', seed: 629 },
    { z: -118, w: 16.0, floors: 4, wall: bank.peachWall, acc: bank.terracottaWall, awn: bank.awningOrange, sh: bank.shutterGrey, title: 'নিউ মডার্ন টেইলার্স ও ফ্যাব্রিকস · আবাসিক ভবন', sub: 'পাঞ্জাবি, শার্ট, প্যান্ট ও ব্লেজার · হাজী মহসিন রোড', bg: '#7c2d12', seed: 633 },
    // Alley at z = -136 East!
    { z: -154, w: 16.5, floors: 5, wall: bank.mintWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'ইসলামিয়া লাইব্রেরি ও ফার্মেসি · মহসিন ম্যানশন', sub: 'বাইতুল আমান মসজিদ বিপরীত · হাজী মহসিন রোড', bg: '#064e3b', seed: 637 },
    { z: -174, w: 16.0, floors: 4, wall: bank.sandWall, acc: bank.terracottaWall, awn: bank.awningRed, sh: bank.shutterGrey, title: 'আহমেদ ইলেকট্রনিক্স ও মোবাইল সার্ভিসিং', sub: 'LED TV · FRIDGE · MOBILE REPAIR · HAJI MOHSIN RD', bg: '#991b1b', seed: 641 },
    // Alley at z = -194 East!
    { z: -212, w: 16.5, floors: 5, wall: bank.whiteWall, acc: bank.slateTrim, awn: bank.awningBlue, sh: bank.shutterBlue, title: 'ম্যাক্স কেয়ার ফার্মেসি ও ডেন্টাল ক্লিনিক', sub: 'ডেন্টাল সার্জারি ও ২৪ ঘন্টা ফার্মেসি · হাজী মহসিন রোড', bg: '#0c4a6e', seed: 645 },
    { z: -232, w: 16.0, floors: 4, wall: bank.ochreWall, acc: bank.terracottaWall, awn: bank.awningOrange, sh: bank.shutterGrey, title: 'খুলনা মিষ্টান্ন ভান্ডার ও নাস্তা ঘর', sub: 'রসগোল্লা, সন্দেশ, পরোটা ও চা · হাজী মহসিন রোড', bg: '#78350f', seed: 649 },
    // Alley at z = -252 East!
    { z: -270, w: 16.5, floors: 5, wall: bank.creamWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'হাজী মহসিন প্লাজা · কোচিং ও সুপার মার্কেট', sub: 'ব্যাংক এটিএম · কোচিং সেন্টার · রেসিডেনশিয়াল ফ্ল্যাট', bg: '#0f3d2e', seed: 653 },
    { z: -292, w: 16.5, floors: 5, wall: bank.paleBlueWall, acc: bank.slateTrim, awn: bank.awningBlue, sh: bank.shutterBlue, title: 'সাউথ সেন্ট্রাল কর্নার · ফ্যাশন ও সুজ হাউস', sub: 'হাজী মহসিন রোড উত্তর মাথা · সাউথ সেন্ট্রাল রোড সংযোগ', bg: '#1e3a8a', seed: 657 },
  ];

  for (const b of northEastBuildings) {
    addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
      cx: 11.2, cz: b.z, rotY: -Math.PI * 0.5, w: b.w, d: 9.6, floors: b.floors,
      wallMat: b.wall, trimMat: bank.marbleWhite, accentMat: b.acc, awningMat: b.awn, shutterMat: b.sh,
      signTitle: b.title, signSub: b.sub, signBg: b.bg, seed: b.seed,
    });
  }

  const northWestBuildings = [
    { z: -42, w: 16.0, floors: 4, wall: bank.sandWall, acc: bank.terracottaWall, awn: bank.awningOrange, sh: bank.shutterGrey, title: 'মহসিন রোড হার্ডওয়্যার ও প্লাম্বিং স্টোর', sub: 'পাইপ, ফিটিংস ও ইলেকট্রিক · হাজী মহসিন রোড', bg: '#7c2d12', seed: 671 },
    // Alley at z = -60 West!
    { z: -78, w: 16.5, floors: 5, wall: bank.mintWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'গ্রিন লাইফ হোমিও ও আয়ুর্বেদিক হল', sub: 'হাজী মহসিন রোড পশ্চিম পাশ · আবাসিক অ্যাপার্টমেন্ট', bg: '#065f46', seed: 675 },
    { z: -98, w: 16.0, floors: 4, wall: bank.creamWall, acc: bank.slateTrim, awn: bank.awningBlue, sh: bank.shutterBlue, title: 'সায়েন্স ও ইংলিশ প্রাইভেট একাডেমি · বুক স্টল', sub: 'SSC · HSC BATCH & STATIONERY · HAJI MOHSIN RD', bg: '#1e3a8a', seed: 679 },
    // Alley at z = -116 West!
    { z: -134, w: 16.5, floors: 5, wall: bank.whiteWall, acc: bank.terracottaWall, awn: bank.awningRed, sh: bank.shutterGrey, title: 'রয়েল সেলুন, লন্ড্রি ও ভ্যারাইটিজ স্টোর', sub: 'হাজী মহসিন রোড · খুলনা সিটি কর্পোরেশন', bg: '#991b1b', seed: 683 },
    // Mosque #2 is at z = -168 West!
    { z: -194, w: 16.0, floors: 4, wall: bank.ochreWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'মসজিদ মার্কেট · আতর, টুপি ও কনফেকশনারি', sub: 'বায়তুল আমান জামে মসজিদ সংলগ্ন · হাজী মহসিন রোড', bg: '#0f3d2e', seed: 687 },
    // Alley at z = -212 West!
    { z: -230, w: 16.5, floors: 5, wall: bank.paleBlueWall, acc: bank.slateTrim, awn: bank.awningBlue, sh: bank.shutterBlue, title: 'খুলনা অপটিক্যাল, ঘড়ি ও গিফট কর্নার', sub: 'চশমা, লেন্স ও গিফট শপ · হাজী মহসিন রোড', bg: '#0c4a6e', seed: 691 },
    { z: -252, w: 16.5, floors: 4, wall: bank.peachWall, acc: bank.terracottaWall, awn: bank.awningOrange, sh: bank.shutterGrey, title: 'আবাসিক ভিলা · মদিনা বেকারি ও চা ঘর', sub: 'হাজী মহসিন রোড উত্তর · খুলনা', bg: '#78350f', seed: 695 },
    // Alley at z = -270 West!
    { z: -288, w: 16.5, floors: 5, wall: bank.whiteWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'নর্থ মহসিন টাওয়ার · ফার্মেসি ও সুপার শপ', sub: 'সাউথ সেন্ট্রাল রোড সংযোগস্থল · খুলনা', bg: '#064e3b', seed: 699 },
  ];

  for (const b of northWestBuildings) {
    addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
      cx: -11.2, cz: b.z, rotY: Math.PI * 0.5, w: b.w, d: 9.6, floors: b.floors,
      wallMat: b.wall, trimMat: bank.marbleWhite, accentMat: b.acc, awningMat: b.awn, shutterMat: b.sh,
      signTitle: b.title, signSub: b.sub, signBg: b.bg, seed: b.seed,
    });
  }

  // 6) Multiple Authentic Side Alleys (গলি) branching off BOTH sides of Haji Mohsin Road!
  addSideAlley(staticG, dynamicG, bank, phys, { x0: 6.2, z0: -80.0, dirX: 1, dirZ: 0, len: 24.0, width: 3.6, nameBn: 'পূর্ব হাজী মহসিন লেন ১' });
  addSideAlley(staticG, dynamicG, bank, phys, { x0: 6.2, z0: -136.0, dirX: 1, dirZ: 0, len: 24.0, width: 3.6, nameBn: 'মসজিদ পূর্ব গলি' });
  addSideAlley(staticG, dynamicG, bank, phys, { x0: 6.2, z0: -194.0, dirX: 1, dirZ: 0, len: 24.0, width: 3.6, nameBn: 'পূর্ব মহসিন আবাসিক গলি ২' });
  addSideAlley(staticG, dynamicG, bank, phys, { x0: 6.2, z0: -252.0, dirX: 1, dirZ: 0, len: 24.0, width: 3.6, nameBn: 'সাউথ লিংক শর্টকাট গলি' });

  addSideAlley(staticG, dynamicG, bank, phys, { x0: -6.2, z0: -60.0, dirX: -1, dirZ: 0, len: 24.0, width: 3.6, nameBn: 'পশ্চিম মহসিন পাড়া গলি ১' });
  addSideAlley(staticG, dynamicG, bank, phys, { x0: -6.2, z0: -116.0, dirX: -1, dirZ: 0, len: 24.0, width: 3.6, nameBn: 'বায়তুল আমান মসজিদ লেন' });
  addSideAlley(staticG, dynamicG, bank, phys, { x0: -6.2, z0: -212.0, dirX: -1, dirZ: 0, len: 24.0, width: 3.6, nameBn: 'কোচিং পাড়া শাখা গলি' });
  addSideAlley(staticG, dynamicG, bank, phys, { x0: -6.2, z0: -270.0, dirX: -1, dirZ: 0, len: 24.0, width: 3.6, nameBn: 'পশ্চিম মহসিন লেন ২' });

  // 7) Utility Poles with Hanging Wires, Posters & Streetlamps along Haji Mohsin Road North
  const poleZs = [-46, -86, -126, -166, -206, -246, -286, -314];
  let prevTop = null;
  for (let i = 0; i < poleZs.length; i++) {
    const pz = poleZs[i];
    const px = pz > 40 ? THREE.MathUtils.lerp(4.6, -4.5, (pz - 40) / 71.2) : 4.8;
    cylinder(staticG, 0.10, 0.14, 8.4, [px, 4.2, pz], bank.concrete, 8);
    phys.addCircle(px, pz, 0.20, 8.4);
    decorateCorridorPole(dynamicG, px, pz, -Math.PI * 0.5, 1620 + i);
    const top = [px, 8.0, pz];
    if (prevTop && Math.abs(pz - prevTop[2]) < 55) {
      const mid = [(prevTop[0] + top[0]) * 0.5, 7.45, (prevTop[2] + top[2]) * 0.5];
      rodBetween(staticG, prevTop, mid, 0.015, bank.wireMat, 5);
      rodBetween(staticG, mid, top, 0.015, bank.wireMat, 5);
    }
    prevTop = top;
    if (i % 2 === 0) {
      addStreetLamp(staticG, dynamicG, bank, phys, pz > 40 ? px - 9.2 : -4.8, pz, 0);
    }
  }
}

/* ============================================================================
 * SLICE 3: SOUTH CENTRAL ROAD (0, -337 -> 157.4, -296.2) ↔ ALTAPOLE LANE LINK
 * ========================================================================== */

function buildSouthCentralToAltapole(staticG, dynamicG, bank, phys) {
  // 1) South Central Road East Pitch-Asphalt (0, -337 -> 58.7, -319.5 -> 157.4, -296.2 Altapole Lane -> 182, -290.5)
  //    NOTE: The 1:1 May 2024 Street View (0, -337) 4-way junction & all 4 corner landmarks + West road to Pioneer College
  //    are built in `commerce-college-district.js` with matching Royal/Satrasta dark charcoal-pitch asphalt (zero overlap!).
  const scPts = [
    [0.0, -337.0],
    [58.7, -319.5],
    [110.0, -307.4],
    [157.4, -296.2],
    [182.0, -290.5],
  ];
  addPitchRoadAlongPolyline(staticG, scPts, 4.4, bank.pitchRoad, 0.002);
  const scClear = [[0.0, -337.0, 13.2], [0.0, -324.8, 4.6], [157.4, -296.2, 9.2], [158.2, -305.0, 4.8]];
  addSidewalkAlongPolyline(staticG, bank, phys, scPts, 4.2, 1, { walkWidth: 1.75, curbMat: bank.curbYellowBlack, clearanceDiscs: scClear });
  addSidewalkAlongPolyline(staticG, bank, phys, scPts, 4.2, -1, { walkWidth: 1.75, curbMat: bank.curbYellowBlack, clearanceDiscs: scClear });

  // Clean Junction Apron where South Central Road meets Altapole Lane (157.4, -296.2, flush at y = 0.003)!
  const altDiscGeo = new THREE.CircleGeometry(8.6, 28);
  altDiscGeo.rotateX(-Math.PI * 0.5);
  const aPos = altDiscGeo.attributes.position;
  const aUv = altDiscGeo.attributes.uv;
  for (let i = 0; i < aPos.count; i++) aUv.setXY(i, (157.4 + aPos.getX(i)) / 5.5, (-296.2 + aPos.getZ(i)) / 5.5);
  aUv.needsUpdate = true;
  const altDisc = new THREE.Mesh(altDiscGeo, bank.pitchJunction);
  altDisc.position.set(157.4, 0.003, -296.2);
  altDisc.receiveShadow = true;
  staticG.add(altDisc);
  addZebraCrosswalk(staticG, bank, 158.2, -305.0, 0.12, 5.4);
  addSignBox(
    dynamicG,
    bank,
    {
      title: 'আলতাপোল লেন মোড় · সাউথ সেন্ট্রাল রোড',
      subtitle: '↑ আলতাপোল লেন (কামিয়াব টিচিং হোম · পরশমনি)  |  ← হাজী মহসিন রোড',
      bg: '#065f46',
      fg: '#ffffff',
      accent: '#fde047',
      border: '#fde047',
      width: 680,
    },
    [157.4, 5.2, -287.5],
    Math.PI,
    7.4,
    1.35,
  );

  // 3) High-Detail Shops & Multi-Story Buildings along BOTH Sides of South Central Road East (from x = 44 -> Altapole Lane)!
  const scYaw1 = Math.atan2(58.7 - 0.0, -319.5 - -337.0); // East-Southeast
  const scYaw2 = Math.atan2(157.4 - 58.7, -296.2 - -319.5);

  const scBuildings = [
    // North Side (facing South toward road; x < 34 reserved for 1:1 NE Under-Construction Tower at (0, -337)!)
    { cx: 44.0, cz: -335.2, rotY: scYaw1 - Math.PI * 0.5, w: 16.5, d: 9.5, floors: 4, wall: bank.paleBlueWall, acc: bank.slateTrim, awn: bank.awningBlue, sh: bank.shutterBlue, title: 'খুলনা বুক হাউস ও কোচিং একাডেমি', sub: 'HSC · UNIVERSITY ADMISSION CARE · SOUTH CENTRAL RD', bg: '#1e3a8a', seed: 715 },
    { cx: 74.0, cz: -327.0, rotY: scYaw2 - Math.PI * 0.5, w: 16.5, d: 9.5, floors: 5, wall: bank.whiteWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'সাউথ সেন্ট্রাল ফার্মেসি ও মেডিকেল কর্নার', sub: '24H HEALTHCARE · SOUTH CENTRAL RD', bg: '#065f46', seed: 719 },
    { cx: 100.0, cz: -320.8, rotY: scYaw2 - Math.PI * 0.5, w: 16.5, d: 9.5, floors: 4, wall: bank.sandWall, acc: bank.terracottaWall, awn: bank.awningOrange, sh: bank.shutterGrey, title: 'সেন্ট্রাল ক্যাফে, ফাস্ট ফুড ও কফি শপ', sub: 'BURGER · PASTA · COLD COFFEE · SOUTH CENTRAL RD', bg: '#7c2d12', seed: 723 },
    { cx: 128.0, cz: -314.2, rotY: scYaw2 - Math.PI * 0.5, w: 16.5, d: 9.5, floors: 5, wall: bank.mintWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'আলতাপোল মার্কেট · ফটোকপি, সুজ ও টেইলার্স', sub: 'আলতাপোল লেন দক্ষিণ প্রবেশমুখ · সাউথ সেন্ট্রাল রোড', bg: '#0f3d2e', seed: 727 },
    // South Side (facing North toward road; x < 38 reserved for 1:1 SE Radhamadhab Mandir & Coral Apartment Tower!)
    { cx: 50.0, cz: -311.2, rotY: scYaw1 + Math.PI * 0.5, w: 16.5, d: 9.5, floors: 5, wall: bank.whiteWall, acc: bank.slateTrim, awn: bank.awningBlue, sh: bank.shutterBlue, title: 'রয়েল মোবাইল জোন ও কম্পিউটার সার্ভিস', sub: 'SMARTPHONE · LAPTOP · ACCESSORIES · SOUTH CENTRAL RD', bg: '#0c4a6e', seed: 735 },
    { cx: 78.0, cz: -304.2, rotY: scYaw2 + Math.PI * 0.5, w: 16.5, d: 9.5, floors: 4, wall: bank.peachWall, acc: bank.terracottaWall, awn: bank.awningRed, sh: bank.shutterGrey, title: 'খুলনা হোটেল, বিরিয়ানি ও মিষ্টান্ন ঘর', sub: 'SOUTH CENTRAL ROAD · ALTAPOLE LINK', bg: '#991b1b', seed: 739 },
    { cx: 106.0, cz: -297.6, rotY: scYaw2 + Math.PI * 0.5, w: 16.5, d: 9.5, floors: 5, wall: bank.creamWall, acc: bank.mosqueGreen, awn: bank.awningGreen, sh: bank.shutterGreen, title: 'সেন্ট্রাল রেসিডেন্স · সুপার শপ ও ফার্মেসি', sub: 'আবাসিক অ্যাপার্টমেন্ট ও মার্কেট · সাউথ সেন্ট্রাল রোড', bg: '#064e3b', seed: 743 },
    { cx: 134.0, cz: -291.0, rotY: scYaw2 + Math.PI * 0.5, w: 16.5, d: 9.5, floors: 4, wall: bank.paleBlueWall, acc: bank.slateTrim, awn: bank.awningBlue, sh: bank.shutterBlue, title: 'আলতাপোল লেন কর্নার · লাইব্রেরি ও স্টেশনারি', sub: 'ALTAPOLE LANE JUNCTION · SOUTH CENTRAL RD', bg: '#1e3a8a', seed: 747 },
    // East of x = 165 opens directly onto 1:1 Khulna Mohila Alia Fazil Model Madrasah (20 South Central Rd), Masjid-e-Tayyeba & District Police Lines!
  ];

  for (const b of scBuildings) {
    addDetailedShopBuilding(staticG, dynamicG, bank, phys, {
      cx: b.cx, cz: b.cz, rotY: b.rotY, w: b.w, d: b.d, floors: b.floors,
      wallMat: b.wall, trimMat: bank.marbleWhite, accentMat: b.acc, awningMat: b.awn, shutterMat: b.sh,
      signTitle: b.title, signSub: b.sub, signBg: b.bg, seed: b.seed,
    });
  }

  // Streetlamps, Utility Poles with Wires & Parked Easybike along South Central Road
  const lampPts = [[28, -334], [64, -323], [100, -315], [136, -306], [166, -299]];
  let prevTop = null;
  for (let i = 0; i < lampPts.length; i++) {
    const [lx, lz] = lampPts[i];
    addStreetLamp(staticG, dynamicG, bank, phys, lx, lz, scYaw2);
    cylinder(staticG, 0.10, 0.14, 8.4, [lx, 4.2, lz + 9.2], bank.concrete, 8);
    phys.addCircle(lx, lz + 9.2, 0.20, 8.4);
    decorateCorridorPole(dynamicG, lx, lz + 9.2, scYaw2, 1720 + i);
    const top = [lx, 8.0, lz + 9.2];
    if (prevTop) {
      const mid = [(prevTop[0] + top[0]) * 0.5, 7.45, (prevTop[2] + top[2]) * 0.5];
      rodBetween(staticG, prevTop, mid, 0.015, bank.wireMat, 5);
      rodBetween(staticG, mid, top, 0.015, bank.wireMat, 5);
    }
    prevTop = top;
  }
}

/* ============================================================================
 * EXPORTED DISTRICT BUILDER (3 DISTANCE-CULLED, MERGED SLICES FOR 60+ FPS)
 * ========================================================================== */

export function buildHajiKaborkhanaCorridor(parent, m) {
  const root = new THREE.Group();
  root.name = 'KhulnaCorridor_HajiKaborkhanaSouthCentral';
  parent.add(root);

  const bank = createCorridorBank(m);
  const phys = createCorridorPhysics();
  const slices = [];

  function makeSlice(name, cx, cz, maxDist) {
    const sRoot = new THREE.Group();
    sRoot.name = name;
    const staticG = new THREE.Group();
    const dynamicG = new THREE.Group();
    const highDetailG = new THREE.Group();
    highDetailG.name = `${name}_HighDetail`;
    sRoot.add(staticG, dynamicG, highDetailG);
    root.add(sRoot);
    const s = { name, cx, cz, baseMaxDist: maxDist, maxDistSq: maxDist * maxDist, root: sRoot, staticG, dynamicG, highDetailG };
    slices.push(s);
    return s;
  }

  const kaborkhanaSlice = makeSlice('Slice_Kaborkhana_KhanJahanAli', 110, 178, 290);
  const hajiSouthSlice = makeSlice('Slice_HajiMohsin_South33', -5, 76, 235);
  const hajiExtSlice = makeSlice('Slice_HajiMohsin_Extended', 0, -180, 235);
  const southCentralSlice = makeSlice('Slice_SouthCentral_AltapoleLink', 80, -315, 245);

  buildKaborkhanaMoreAndKhanJahanAli(kaborkhanaSlice.staticG, kaborkhanaSlice.dynamicG, kaborkhanaSlice.highDetailG, bank, phys);
  buildHajiMohsinSouth33(hajiSouthSlice.staticG, hajiSouthSlice.dynamicG, hajiSouthSlice.highDetailG, bank, phys);
  buildHajiMohsinRoadExtended(hajiExtSlice.staticG, hajiExtSlice.dynamicG, bank, phys);
  buildSouthCentralToAltapole(southCentralSlice.staticG, southCentralSlice.dynamicG, bank, phys);

  const khSkipMats = new Set();
  if (bank.nightLightPool) khSkipMats.add(bank.nightLightPool);
  if (bank.lampHalo) khSkipMats.add(bank.lampHalo);
  if (bank.greenHalo) khSkipMats.add(bank.greenHalo);
  if (Array.isArray(bank.emissiveList)) {
    for (const e of bank.emissiveList) if (e?.mat) khSkipMats.add(e.mat);
  }
  if (Array.isArray(bank.emissiveMaterials)) {
    for (const e of bank.emissiveMaterials) if (e?.mat) khSkipMats.add(e.mat);
  }
  for (const s of slices) {
    try { dedupeStaticMaterials(s.staticG, khSkipMats); } catch {}
    try { dedupeStaticMaterials(s.dynamicG, khSkipMats); } catch {}
    try { dedupeStaticMaterials(s.highDetailG, khSkipMats); } catch {}
    mergeStaticMeshes(s.staticG);
    mergeStaticMeshes(s.dynamicG);
    mergeStaticMeshes(s.highDetailG);
  }

  // Record original shadow-caster meshes on Kaborkhana/Alia & 33 Haji Mohsin South slices so High/4K Extreme gets full crisp shadows!
  const kjaShadowCasters = [];
  for (const s of [kaborkhanaSlice, hajiSouthSlice]) {
    s.staticG.traverse((o) => {
      if (o.isMesh && o.castShadow) kjaShadowCasters.push(o);
    });
  }

  // GPU-Instanced Real 3D Photoreal Botanical GLB Loader (`ku_real_raintree`, `ku_real_bakul_shade`, `ku_real_coconut_palm`, `ku_real_ixora_shrub`)!
  const corridorInstancedPlants = [];
  const glbLoader = createConfiguredGLTFLoader();
  let pendingGlbLoads = 0;
  const setGlbPending = () => {
    if (typeof window !== 'undefined') window.__CORRIDOR_GLB_PENDING__ = pendingGlbLoads;
  };
  const loadInstancedCorridorPlant = (url, list, isShrub = false, isKrishnachura = false) => {
    if (!list || !list.length) return;
    pendingGlbLoads++;
    setGlbPending();
    glbLoader.load(
      url,
      (gltf) => {
        const proto = gltf.scene;
        proto.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(proto);
        const rawH = Math.max(0.25, bb.max.y - bb.min.y);
        const minY = bb.min.y;
        // Center trunk base so random rotation never swings trees into walls/curbs!
        let baseCx = 0;
        let baseCz = 0;
        if (!isShrub) {
          let bMinX = Infinity, bMaxX = -Infinity, bMinZ = Infinity, bMaxZ = -Infinity, bCnt = 0;
          const yCut = minY + Math.max(0.20, rawH * 0.07);
          const vTmp = new THREE.Vector3();
          proto.traverse((ch) => {
            if (!ch.isMesh || !ch.geometry?.attributes?.position) return;
            const pos = ch.geometry.attributes.position;
            for (let vi = 0; vi < pos.count; vi++) {
              vTmp.fromBufferAttribute(pos, vi).applyMatrix4(ch.matrixWorld);
              if (vTmp.y <= yCut) {
                if (vTmp.x < bMinX) bMinX = vTmp.x;
                if (vTmp.x > bMaxX) bMaxX = vTmp.x;
                if (vTmp.z < bMinZ) bMinZ = vTmp.z;
                if (vTmp.z > bMaxZ) bMaxZ = vTmp.z;
                bCnt++;
              }
            }
          });
          if (bCnt > 0) {
            baseCx = (bMinX + bMaxX) * 0.5;
            baseCz = (bMinZ + bMaxZ) * 0.5;
          }
        }
        const centerMat = new THREE.Matrix4().makeTranslation(-baseCx, 0, -baseCz);
        const meshMat = new THREE.Matrix4();
        const dummy = new THREE.Object3D();
        const finalMat = new THREE.Matrix4();
        const tintCol = new THREE.Color();

        proto.traverse((ch) => {
          if (!ch.isMesh || !ch.geometry) return;
          const mat = Array.isArray(ch.material) ? ch.material[0] : ch.material;
          if (!mat) return;
          const lbl = `${ch.name || ''} ${mat.name || ''}`.toLowerCase();
          const isFruit = /fruit|bud|mocha|shaft/.test(lbl);
          const isBark = (/bark|trunk|husk|stem/.test(lbl) && !/frond|leaf|leaves|foliage|canopy/.test(lbl)) || isFruit;
          if (mat.isMeshStandardMaterial) {
            mat.roughness = isFruit ? 0.50 : (isBark ? 0.90 : 0.78);
            mat.metalness = 0.0;
            mat.envMapIntensity = isBark ? 0.30 : 0.42;
            if (!isBark) {
              applyTropicalFoliageSSS(mat, isKrishnachura, bank.detailUniform, bank.dayVisUniform);
            }
          }
          const isAlphaLeaf = !isBark && (/canopy|foliage|frond|leaf|leaves|atlas/.test(lbl) || mat.transparent || mat.alphaTest > 0);
          if (isAlphaLeaf) {
            mat.side = THREE.DoubleSide;
            mat.transparent = false;
            mat.alphaTest = 0.35;
          }
          const im = new THREE.InstancedMesh(ch.geometry, mat, list.length);
          im.castShadow = !isShrub && !isLowQuality;
          im.receiveShadow = true;
          let minX = Infinity, maxX = -Infinity, minY2 = Infinity, maxY2 = -Infinity, minZ = Infinity, maxZ = -Infinity;
          meshMat.multiplyMatrices(centerMat, ch.matrixWorld);
          for (let i = 0; i < list.length; i++) {
            const [bx, bz, targetH, bRot, yBase] = list[i];
            const sc = targetH / rawH;
            const h1 = Math.abs(Math.sin(bx * 12.9898 + bz * 78.233) * 43758.5453) % 1;
            const xzJit = isShrub ? 1.0 : (0.94 + h1 * 0.14);
            dummy.position.set(bx, yBase - minY * sc, bz);
            dummy.rotation.set(0, bRot, 0);
            dummy.scale.set(sc * xzJit, sc, sc * xzJit);
            dummy.updateMatrix();
            finalMat.multiplyMatrices(dummy.matrix, meshMat);
            im.setMatrixAt(i, finalMat);
            const pad = isShrub ? 1.5 : targetH * 1.15;
            if (bx - pad < minX) minX = bx - pad;
            if (bx + pad > maxX) maxX = bx + pad;
            if (yBase < minY2) minY2 = yBase;
            if (yBase + targetH + 1.5 > maxY2) maxY2 = yBase + targetH + 1.5;
            if (bz - pad < minZ) minZ = bz - pad;
            if (bz + pad > maxZ) maxZ = bz + pad;
            // Subtle organic per-instance shading variation preserving each species' true botanical colors!
            if (isFruit) {
              tintCol.setRGB(1.0, 1.0, 1.0);
            } else if (isBark) {
              const bL = 0.94 + h1 * 0.12;
              tintCol.setRGB(bL * 1.01, bL * 0.99, bL * 0.95);
            } else {
              const fL = 0.93 + h1 * 0.14;
              tintCol.setRGB(fL, fL * 1.02, fL * 0.96);
            }
            im.setColorAt(i, tintCol);
          }
          im.instanceMatrix.needsUpdate = true;
          if (im.instanceColor) im.instanceColor.needsUpdate = true;
          if (Number.isFinite(minX)) {
            const cxB = (minX + maxX) * 0.5;
            const cyB = (minY2 + maxY2) * 0.5;
            const czB = (minZ + maxZ) * 0.5;
            im.boundingSphere = new THREE.Sphere(new THREE.Vector3(cxB, cyB, czB), Math.hypot(maxX - cxB, maxY2 - cyB, maxZ - czB) + 2.0);
            im.frustumCulled = true;
          } else {
            im.frustumCulled = false;
          }
          const targetParent = isShrub ? kaborkhanaSlice.highDetailG : kaborkhanaSlice.root;
          targetParent.add(im);
          corridorInstancedPlants.push({ im, fullCount: list.length, isShrub });
          if (!isShrub) kjaShadowCasters.push(im);
        });
        pendingGlbLoads = Math.max(0, pendingGlbLoads - 1);
        setGlbPending();
        applyQualityInternal(isLowQuality);
      },
      undefined,
      () => {
        pendingGlbLoads = Math.max(0, pendingGlbLoads - 1);
        setGlbPending();
      },
    );
  };
  // Load ALL active species from our bespoke 13-Species Khulna City Botanical GLB Library!
  for (const [spKey, spec] of Object.entries(KHULNA_TREE_SPECIES)) {
    const q = bank.botanicalQueue[spKey];
    if (q && q.length) {
      loadInstancedCorridorPlant(spec.url, q, false, spec.isKrishnachura);
    }
  }
  loadInstancedCorridorPlant('./assets/ku_real/ku_real_trimmed_hedge.glb', bank.botanicalQueue.shrub, true, false);

  let isLowQuality = false;
  let lastAppliedLow = null;
  let lastShadowRestore = null;

  function applyQualityInternal(lowFlag) {
    lastAppliedLow = lowFlag;
    isLowQuality = lowFlag;
    for (let i = 0; i < slices.length; i++) {
      const s = slices[i];
      const d = lowFlag ? Math.min(s.baseMaxDist, s === kaborkhanaSlice ? 215 : (s === hajiSouthSlice ? 185 : 130)) : s.baseMaxDist;
      s.maxDistSq = d * d;
      s.highDetailG.visible = !lowFlag;
    }
    for (let i = 0; i < corridorInstancedPlants.length; i++) {
      const p = corridorInstancedPlants[i];
      p.im.count = lowFlag ? (p.isShrub ? 0 : Math.max(1, Math.ceil(p.fullCount * 0.65))) : p.fullCount;
      p.im.castShadow = !lowFlag && !p.isShrub;
    }
    for (let i = 0; i < bank.pbrMaterials.length; i++) {
      const entry = bank.pbrMaterials[i];
      entry.mat.normalMap = lowFlag ? null : entry.normalMap;
      entry.mat.roughnessMap = lowFlag ? null : entry.roughnessMap;
      entry.mat.needsUpdate = true;
    }
    for (let i = 0; i < bank.physicalMaterials.length; i++) {
      const entry = bank.physicalMaterials[i];
      entry.mat.clearcoat = lowFlag ? 0.0 : entry.clearcoat;
      entry.mat.needsUpdate = true;
    }
    if (bank.detailUniform) bank.detailUniform.value = lowFlag ? 0.0 : 1.0;
    lastShadowRestore = null;
  }

  function detectLowFromSceneMaterials() {
    if (m?.road?.userData?.pbrNormalMap?.isTexture) {
      return m.road.normalMap === null;
    }
    if (typeof window !== 'undefined' && window.location?.search) {
      return window.location.search.includes('quality=low');
    }
    return isLowQuality;
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    // Keep Low Smooth fast & High/4K ultra-sharp even if parent landmarks doesn't forward setQualityMode directly
    const detectedLow = detectLowFromSceneMaterials();
    if (detectedLow !== lastAppliedLow) applyQualityInternal(detectedLow);

    for (let i = 0; i < slices.length; i++) {
      const s = slices[i];
      const dx = playerPos.x - s.cx;
      const dz = playerPos.z - s.cz;
      const want = dx * dx + dz * dz <= s.maxDistSq;
      if (s.root.visible !== want) s.root.visible = want;
    }

    // Restore crisp shadows along Kaborkhana More <-> Alia Madrasah <-> 33 Haji Mohsin Rd in High/4K Extreme mode (self-healing against outer AABB gates!)
    const inSouthCorridor = !isLowQuality && playerPos.x >= -65 && playerPos.x <= 300 && playerPos.z >= 15 && playerPos.z <= 285;
    const gateClobbered = inSouthCorridor && kjaShadowCasters.length > 0 && !kjaShadowCasters[0].castShadow;
    if (inSouthCorridor !== lastShadowRestore || gateClobbered) {
      lastShadowRestore = inSouthCorridor;
      for (let i = 0; i < kjaShadowCasters.length; i++) {
        kjaShadowCasters[i].castShadow = inSouthCorridor;
      }
    }
  }

  // Graceful soaring ambient Khulna bird flock circling high above Kaborkhana More & Alia Madrasah!
  const birdFlock = new THREE.Group();
  birdFlock.position.set(62, 27, 152);
  for (let b = 0; b < 5; b++) {
    const bg = new THREE.Group();
    const ang = (b / 5) * Math.PI * 2;
    bg.position.set(Math.cos(ang) * (8 + b * 2.4), (b % 3) * 1.4, Math.sin(ang) * (8 + b * 2.4));
    bg.rotation.y = -ang;
    const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.22), bank.birdDark);
    wL.position.set(-0.30, 0, 0);
    wL.rotation.set(Math.PI * 0.5, 0, 0.25);
    const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.22), bank.birdDark);
    wR.position.set(0.30, 0, 0);
    wR.rotation.set(Math.PI * 0.5, 0, -0.25);
    bg.add(wL, wR);
    birdFlock.add(bg);
  }
  kaborkhanaSlice.root.add(birdFlock);

  let currentNightFactor = 0;

  return {
    root,
    getGroundHeight: phys.getGroundHeight,
    applyCollisions: phys.applyCollisions,
    syncVisibility,
    setQualityMode(q = 'medium', softwareFast = false) {
      applyQualityInternal(q === 'low' || softwareFast);
    },
    setEnvironmentMap(envTex = null) {
      for (const val of Object.values(bank)) {
        if (val && val.isMaterial && (val.isMeshStandardMaterial || val.isMeshPhysicalMaterial) && val !== m?.road && ('envMap' in val)) {
          val.envMap = isLowQuality ? null : envTex;
          val.needsUpdate = true;
        }
      }
    },
    setNightFactor(nightFactor = 0) {
      const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
      currentNightFactor = nf;
      if (bank.dayVisUniform) {
        bank.dayVisUniform.value = THREE.MathUtils.clamp(1.0 - nf * 1.15, 0.0, 1.0);
      }
      for (let i = 0; i < bank.emissiveList.length; i++) {
        const item = bank.emissiveList[i];
        item.mat.emissiveIntensity = item.day + (item.night - item.day) * nf;
      }
      if (bank.nightLightPool) {
        const op = nf <= 0.08 ? 0.0 : THREE.MathUtils.clamp((nf - 0.08) * 0.62, 0.0, 0.54);
        bank.nightLightPool.opacity = op;
        bank.nightLightPool.visible = op > 0.005;
      }
      if (bank.lampHalo) {
        const hop = nf <= 0.12 ? 0.0 : THREE.MathUtils.clamp((nf - 0.12) * 0.78, 0.0, 0.68);
        bank.lampHalo.opacity = hop;
        bank.lampHalo.visible = hop > 0.005;
      }
      if (bank.greenHalo) {
        const gop = nf <= 0.12 ? 0.0 : THREE.MathUtils.clamp((nf - 0.12) * 0.72, 0.0, 0.62);
        bank.greenHalo.opacity = gop;
        bank.greenHalo.visible = gop > 0.005;
      }
    },
    update(time, playerPos = null) {
      if (playerPos) syncVisibility(playerPos);
      if (kaborkhanaSlice.root.visible) {
        birdFlock.rotation.y = time * 0.14;
        birdFlock.position.y = 26.5 + Math.sin(time * 0.45) * 1.6;
        const pulse = 0.90 + 0.14 * Math.sin(time * 2.6);
        if (bank.pharmacyCrossGlow) {
          bank.pharmacyCrossGlow.emissiveIntensity = (0.12 + 1.85 * currentNightFactor) * pulse;
        }
      }
    },
  };
}
