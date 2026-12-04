import * as THREE from 'three';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';
import { decorateCorridorPole } from './khulna-street-props.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';
import { createHexPaverSidewalkTex } from './khulna-city-roads.js';

/**
 * SATRASTA MORE (খুলনা সাতরাস্তার মোড় · 7 Rasta More) & FULL 315m KDA AVENUE (N7) — AAA EDITION
 * World Center: (-1030.0, -292.0) | Connected East via 315m Dual-Carriageway KDA Avenue to Royal More (-716.8, -291.8)
 *
 * Upgraded Road, Median & Realism Engineering (Matched to BSN Reference Video + May-2024 Street View):
 *  1. Dry Matte Fine-Aggregate Bitumen Asphalt (World-Planar Seamless UVs, ZERO plastic shine, ZERO concentric rings!).
 *  2. Clean Weathered Matte Dashed Lane Dividers & Natural Concrete Sidewalk Curbs (ZERO harsh curb-edge stripes!).
 *  3. Authentic 1.15m Alternating Black/Highway-Yellow Concrete Median Curb Stones (ZERO barcode texture stretching!).
 *  4. Natural Sandy-Loam Soil & Patchy Wild-Grass Median Planter Beds populated with Layered Feathered Grass Tufts,
 *     Flowering Red/Orange Ixora Bushes, Cement Planter Rings, Weeping Ashok Saplings & Thin Wire Guards (ZERO green boxes!).
 *  5. Dusty Weathered Interlocking Concrete Slab Footpaths (ZERO chessboard tiles!).
 *  6. Tripo 3D Matte-Black Leafless Banyan Monument (`./assets/satrasta_banyan_monument.glb`), 6 Yellow Police Pyramid Blocks,
 *     Curved Steel U-Bumper, Railed Black Granite Memorial Stele & Tiled Bakul Tree Bench on clean seamless open tarmac.
 *  7. Full 315m KDA Avenue May-2024 Storefronts, Side Alleys & Walk-In Restaurants (Kacchi Ghor, Star Kabab, Shamim Hotel,
 *     Al-Madina/Billal Bhai Viral Malta Tea House & Walkable 5F Shimla Plaza Kacchi Bhai).
 */

export const SATRASTA_MORE_CENTER = { x: -1030.0, z: -292.0 };

function seeded(seedVal = 1701) {
  let s = seedVal >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sampleSpline2D(ctrlPts, subdivisions = 36) {
  if (ctrlPts.length <= 2) return ctrlPts;
  const v3 = ctrlPts.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.35);
  return curve.getPoints(subdivisions).map((p) => [p.x, p.z]);
}

function makeWeatheredPlasterTex(baseHex, seedVal = 701, { streakAlpha = 0.16, brickLines = false, slatLines = false, curbGrime = false } = {}) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  // Subtle architectural plaster blotches (breaks flat CG uniformity like UE5 Quixel scans!)
  for (let i = 0; i < 42; i++) {
    const px = rnd() * S;
    const py = rnd() * S;
    const rad = 24 + rnd() * 68;
    const gr = ctx.createRadialGradient(px, py, 2, px, py, rad);
    gr.addColorStop(0, rnd() > 0.45 ? 'rgba(22,20,18,0.085)' : 'rgba(255,250,242,0.055)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  for (let i = 0; i < 7200; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const sz = 1.0 + rnd() * 2.8;
    ctx.fillStyle = rnd() > 0.52 ? 'rgba(255,255,255,0.045)' : `rgba(18,16,14,${0.038 + rnd() * 0.062})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Monsoon vertical rainwater drip weathering streaks
  for (let i = 0; i < 64; i++) {
    const x = rnd() * S;
    const y0 = rnd() * (S * 0.50);
    const h = 48 + rnd() * 190;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, `rgba(20,23,19,${streakAlpha})`);
    g.addColorStop(1, 'rgba(20,23,19,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, 2.5 + rnd() * 10, h);
  }

  // Subtle weathered concrete road-curb chip wear at top & tire-splash grime AO at bottom!
  if (curbGrime) {
    const topWear = ctx.createLinearGradient(0, 0, 0, S * 0.14);
    topWear.addColorStop(0, 'rgba(154,148,138,0.44)');
    topWear.addColorStop(1, 'rgba(154,148,138,0)');
    ctx.fillStyle = topWear;
    ctx.fillRect(0, 0, S, S * 0.14);

    const botSplash = ctx.createLinearGradient(0, S * 0.62, 0, S);
    botSplash.addColorStop(0, 'rgba(26,24,20,0)');
    botSplash.addColorStop(0.55, 'rgba(34,31,26,0.34)');
    botSplash.addColorStop(1, 'rgba(18,17,15,0.58)');
    ctx.fillStyle = botSplash;
    ctx.fillRect(0, S * 0.62, S, S * 0.38);

    // Occasional concrete edge chips exposing pale stone beneath paint
    for (let i = 0; i < 38; i++) {
      ctx.fillStyle = `rgba(148,143,134,${0.25 + rnd() * 0.35})`;
      ctx.fillRect(rnd() * S, rnd() * S * 0.18, 4 + rnd() * 14, 3 + rnd() * 8);
    }
  }

  if (brickLines) {
    ctx.strokeStyle = 'rgba(28,18,14,0.34)';
    ctx.lineWidth = 2;
    for (let row = 0; row < S / 20; row++) {
      const y = row * 20;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y);
      ctx.stroke();
      const off = (row % 2) * 22;
      for (let x = off; x < S; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 20);
        ctx.stroke();
      }
    }
  }

  if (slatLines) {
    ctx.strokeStyle = 'rgba(68,72,78,0.55)';
    ctx.lineWidth = 3;
    for (let d = -S; d < S * 2; d += 18) {
      ctx.beginPath();
      ctx.moveTo(d, 0);
      ctx.lineTo(d - S, S);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Photorealistic Dry Matte Crushed-Stone Bitumen Asphalt Texture (512x512 strictly periodic tileable!).
 * Designed for World-Planar UV mapping across KDA Avenue & Satrasta More:
 *  - ZERO plastic gloss / wet mirror specular reflections
 *  - ZERO longitudinal tar grooves / dark strips
 *  - ZERO concentric roundabout bullseye circles around the banyan monument
 *  - 100% seamless dry fine-aggregate Bangladeshi tarmac matching BSN reference video + Royal More!
 */
function makeDryBitumenAsphaltTex() {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  // Non-linear 32-bit avalanche hash (zero plaid/grid artifacts)
  const hash2D = (ix, iy, s = 6089) => {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // Strictly periodic tileable 2D smooth value noise
  const samplePeriodicNoise = (fx, fy, period, sOff = 0) => {
    const gx = ((fx * period) % period + period) % period;
    const gy = ((fy * period) % period + period) % period;
    const x0 = gx | 0;
    const y0 = gy | 0;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const tx = gx - x0;
    const ty = gy - y0;
    const ux = tx * tx * (3 - 2 * tx);
    const uy = ty * ty * (3 - 2 * ty);
    const s = 6089 + sOff * 7919;
    const a = hash2D(x0, y0, s);
    const b = hash2D(x1, y0, s);
    const cc = hash2D(x0, y1, s);
    const d = hash2D(x1, y1, s);
    return (a + (b - a) * ux) * (1 - uy) + (cc + (d - cc) * ux) * uy;
  };

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const nMacro = samplePeriodicNoise(u, v, 4, 1);
      const nMid = samplePeriodicNoise(u + 0.31, v + 0.17, 16, 2);
      const nFine = samplePeriodicNoise(u + 0.63, v + 0.41, 64, 3);
      const stoneA = hash2D(x, y, 15991);
      const stoneB = hash2D(x >> 1, y >> 1, 22447);

      // Sun-baked dry charcoal-slate Bangladeshi tarmac (sRGB ~68..74: rich matte dark grey in sun & shadow, never plastic!)
      let base = 0.275
        + (nMacro - 0.5) * 0.026
        + (nMid - 0.5) * 0.022
        + (nFine - 0.5) * 0.028
        + (stoneB - 0.5) * 0.024
        + (stoneA - 0.5) * 0.046;

      // Occasional tiny pale crushed-stone mineral flecks (real hot-mix bitumen look)
      if (stoneA > 0.965) base += 0.055;
      else if (stoneA < 0.035) base -= 0.032;

      const idx = (y * W + x) * 4;
      data[idx] = Math.max(38, Math.min(126, Math.round((base - 0.002) * 255)));
      data[idx + 1] = Math.max(39, Math.min(128, Math.round((base + 0.001) * 255)));
      data[idx + 2] = Math.max(42, Math.min(134, Math.round((base + 0.008) * 255)));
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Weathered matte thermoplastic road-paint texture (slightly worn off-white/yellow with fine bitumen pores,
 * so painted lane dashes & crosswalks look baked into the tarmac instead of glowing CG plastic bars!).
 */
function makeWeatheredRoadPaintTex(baseHex = '#dcdad2', seedVal = 4111) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const a = 0.06 + rnd() * 0.16;
    ctx.fillStyle = rnd() > 0.25 ? `rgba(68,72,78,${a})` : `rgba(248,246,240,${a * 0.7})`;
    ctx.fillRect(x, y, 1.2 + rnd() * 2.4, 1.2 + rnd() * 2.4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function applyWorldPlanarUV(geo, uvScale = 6.4) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / uvScale, pos.getZ(i) / uvScale);
  }
  uv.needsUpdate = true;
  return geo;
}

function makeWeatheredConcreteFootpathTex() {
  // Subtle, authentic Khulna dusty interlocking concrete pavers (ZERO loud red-white chessboard!)
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(3329);

  ctx.fillStyle = '#5a5650'; // dark dusty grout lines
  ctx.fillRect(0, 0, S, S);

  const rows = 8;
  const cols = 4;
  const rw = S / cols;
  const rh = S / rows;
  const tones = ['#9d978c', '#948e83', '#a3998d', '#8e887e', '#999086'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = tones[(r * 3 + col + 8) % tones.length];
      ctx.fillRect(col * rw + off + 2.5, r * rh + 2.5, rw - 5, rh - 5);
    }
  }
  // Fine dust grain & subtle pedestrian wear stains
  for (let i = 0; i < 5500; i++) {
    const v = 90 + Math.floor(rnd() * 68);
    ctx.fillStyle = `rgba(${v},${v - 3},${v - 8},0.22)`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 3, 1.5 + rnd() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeMedianSoilBedTex() {
  // Quixel Megascans-grade dark moist tropical Khulna humic earth, mulch, moss patches, pebbles & leaf litter!
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(5173);

  ctx.fillStyle = '#3f3528'; // rich dark tropical humic loam (grounds 3D bushes naturally!)
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 85; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const rad = 16 + rnd() * 52;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    const pick = rnd();
    const col = pick > 0.60 ? 'rgba(38,62,28,0.52)' : (pick > 0.28 ? 'rgba(84,70,52,0.44)' : 'rgba(24,19,14,0.54)');
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 11000; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = rnd();
    ctx.fillStyle = r > 0.70 ? 'rgba(44,68,32,0.46)' : (r > 0.36 ? 'rgba(104,88,66,0.38)' : 'rgba(22,18,13,0.52)');
    ctx.fillRect(x, y, 1.4 + rnd() * 3.0, 1.4 + rnd() * 3.0);
  }
  // Tiny fallen dry twigs & crushed gravel specks
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(138,128,112,0.42)' : 'rgba(112,92,58,0.45)';
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 1.5 + rnd() * 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeBlueWhiteBenchTileTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, S, S);
  const step = 64;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 8, y + 8, step - 16, step - 16);
      ctx.fillStyle = '#2563eb';
      ctx.beginPath();
      ctx.arc(x + step * 0.5, y + step * 0.5, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(42,48,40,0.16)';
  ctx.fillRect(0, S - 42, S, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function makePolicePyramidBlockTex() {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(5502);

  ctx.fillStyle = '#c8a32c';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(60,50,25,0.14)' : 'rgba(245,228,160,0.09)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = 'rgba(48,42,28,0.16)';
    ctx.fillRect(rnd() * W, rnd() * H * 0.4, 4 + rnd() * 9, 90 + rnd() * 200);
  }
  ctx.fillStyle = '#1e1b18';
  for (let x = 12; x < W; x += 56) ctx.fillRect(x, H - 52, 34, 24);

  ctx.fillStyle = '#1c1917';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText('পুলিশকে', W * 0.25, H * 0.34);
  ctx.fillText('সহায়তা', W * 0.25, H * 0.48);
  ctx.fillText('করুন', W * 0.25, H * 0.62);

  ctx.font = '800 38px "Segoe UI", sans-serif';
  ctx.fillText('BUILD', W * 0.75, H * 0.32);
  ctx.fillText('SAFE', W * 0.75, H * 0.45);
  ctx.fillText('BE', W * 0.75, H * 0.58);
  ctx.fillText('SAFE', W * 0.75, H * 0.71);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeSignTexture({
  title,
  subtitle = '',
  bg = '#163a2c',
  fg = '#f8fafc',
  accent = '#eab308',
  border = '#cbd5e1',
  width = 1024,
  height = 280,
  align = 'left',
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.01)');
  g.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  const vg = ctx.createRadialGradient(width * 0.5, height * 0.5, height * 0.2, width * 0.5, height * 0.5, width * 0.65);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(15,15,15,0.22)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, width, height);

  const bw = Math.max(6, Math.round(height * 0.028));
  ctx.strokeStyle = border;
  ctx.lineWidth = bw;
  ctx.strokeRect(bw, bw, width - bw * 2, height - bw * 2);

  if (align === 'left') {
    ctx.fillStyle = accent;
    ctx.fillRect(bw * 2.4, bw * 2.4, Math.max(10, Math.round(width * 0.012)), height - bw * 4.8);
  }

  const titlePx = Math.round(height * 0.225);
  const subPx = Math.round(height * 0.125);
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  ctx.shadowColor = 'rgba(0,0,0,0.52)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = fg;
  ctx.font = `700 ${titlePx}px "Noto Sans Bengali", "Segoe UI", sans-serif`;
  const tx = align === 'center' ? width * 0.5 : bw * 5.2;
  ctx.fillText(title, tx, subtitle ? height * 0.39 : height * 0.52, width - bw * 8);

  if (subtitle) {
    ctx.shadowBlur = 3;
    ctx.fillStyle = accent;
    ctx.font = `600 ${subPx}px "Manrope", "Noto Sans Bengali", sans-serif`;
    ctx.fillText(subtitle, tx, height * 0.74, width - bw * 8);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeWindowCurtainTex(lit = false) {
  // Unreal Engine 5 / GTA VI multi-pane reflective Bangladeshi architectural sliding window with interior depth & grille
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Deep recessed concrete outer reveal shadow
  ctx.fillStyle = '#333a42';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1e262e';
  ctx.fillRect(8, 8, W - 16, H - 16);

  // 2-pane reflective sliding glass with soft sky bounce & interior room curtains
  for (const px of [14, 132]) {
    const pw = 110;
    const g = ctx.createLinearGradient(px, 14, px + pw, H - 14);
    if (lit) {
      g.addColorStop(0, '#786240');
      g.addColorStop(0.45, '#b89458');
      g.addColorStop(1, '#3d3020');
    } else {
      g.addColorStop(0, '#5a748a');
      g.addColorStop(0.32, '#344c61');
      g.addColorStop(0.68, '#1e3142');
      g.addColorStop(1, '#15222e');
    }
    ctx.fillStyle = g;
    ctx.fillRect(px, 14, pw, H - 28);

    // Subtle interior venetian/curtain folds behind glass
    ctx.fillStyle = lit ? 'rgba(255,238,195,0.28)' : 'rgba(205,220,235,0.16)';
    for (let cx = px + 6; cx < px + 36; cx += 9) ctx.fillRect(cx, 16, 4, H - 32);

    // Diagonal sky reflection band
    ctx.fillStyle = 'rgba(225,240,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(px + 8, H - 18);
    ctx.lineTo(px + pw - 22, 16);
    ctx.lineTo(px + pw - 4, 16);
    ctx.lineTo(px + 28, H - 18);
    ctx.closePath();
    ctx.fill();
  }

  // Authentic subtle horizontal Bangladeshi iron safety grille lines
  ctx.fillStyle = 'rgba(18,24,30,0.42)';
  for (let gy = 56; gy <= 204; gy += 48) ctx.fillRect(14, gy, W - 28, 3);

  // Anodized silver-grey aluminum outer frame & center mullion
  ctx.strokeStyle = '#7c8896';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.fillStyle = '#7c8896';
  ctx.fillRect(W * 0.5 - 3, 8, 6, H - 16);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeGalvanizedShutterTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5c6670';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 12) {
    ctx.fillStyle = y % 24 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(15,20,26,0.28)';
    ctx.fillRect(0, y, S, 5);
  }
  const g = ctx.createLinearGradient(0, S * 0.65, 0, S);
  g.addColorStop(0, 'rgba(42,36,28,0)');
  g.addColorStop(1, 'rgba(42,36,28,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, S * 0.65, S, S * 0.35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeTileFloorTexture(c1 = '#ece8df', c2 = '#ded8ca', grout = '#b5ad9d') {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, S, S);
  const step = 128;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      ctx.fillStyle = ((x / step + y / step) % 2 === 0) ? c1 : c2;
      ctx.fillRect(x + 3, y + 3, step - 6, step - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = 8;
  return tex;
}

function makeMenuBoardTexture(title, lines, bg = '#3b0f0f', accent = '#fde047') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 996, 484);
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.font = 'bold 50px "Noto Sans Bengali", sans-serif';
  ctx.fillText(title, 512, 92);
  ctx.fillRect(140, 118, 744, 4);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.font = '600 37px "Noto Sans Bengali", sans-serif';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 66, 186 + idx * 76, 892);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function addRotBox(parent, size, pos, mat, rotY = 0, opts = {}) {
  const mesh = box(parent, size, pos, mat, opts);
  if (rotY) mesh.rotation.y = rotY;
  return mesh;
}

export function buildSatrastaMoreDistrict(parent, m, botanicalFoliage = null) {
  const CX = SATRASTA_MORE_CENTER.x; // -1030.0 (315m West of Royal More!)
  const CZ = SATRASTA_MORE_CENTER.z; // -292.0

  const root = new THREE.Group();
  root.name = 'KhulnaLandmark_SatrastaMore';
  const staticG = new THREE.Group();
  const dynamicG = new THREE.Group();
  root.add(staticG, dynamicG);
  parent.add(root);

  // Unreal Engine 5 / GTA VI GPU-Instanced Tripo 3D Photorealistic Botanical Foliage Batcher
  const tripoFoliage = createTripoFoliageBatcher(root, m.shaderUniforms);
  const TRIPO_IXORA_URL = './assets/kda_median_ixora_bush.glb';
  const TRIPO_HEDGE_URL = './assets/kda_median_green_hedge.glb';
  const TRIPO_ASHOK_URL = './assets/kda_median_ashok_tree.glb';
  const TRIPO_BAKUL_URL = './assets/satrasta_bakul_tree.glb';

  let currentQuality = 'high';
  let currentSoftwareFast = false;
  let currentEnvMap = null;
  const banyanState = { meshes: [], materials: [] };

  // ============================================================================
  // SHARED REALISTIC BANGLADESHI PBR MATERIALS (BSN-VIDEO + MAY-2024 GRADE)
  // ============================================================================
  const pbrMats = [];
  const mkPbrPlaster = (hex, seedVal, rough = 0.82, opts = {}) => {
    const tex = makeWeatheredPlasterTex(hex, seedVal, opts);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: rough,
      metalness: opts.metalness ?? 0.03,
      envMapIntensity: 0.55,
    });
    attachDerivedPBRMaps(mat, tex, {
      strength: opts.brickLines ? 2.4 : (opts.slatLines ? 2.6 : 1.7),
      roughBase: rough,
      normalScale: 0.62,
    });
    mat.userData._origNormalMap = mat.normalMap || null;
    mat.userData._origRoughnessMap = mat.roughnessMap || null;
    pbrMats.push(mat);
    return mat;
  };

  // Unified Dry Matte Crushed-Stone Bitumen Asphalt (World-Planar Seamless UVs, ZERO plastic glare, ZERO rings!)
  const asphaltTex = makeDryBitumenAsphaltTex();
  const asphaltLaneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltTex,
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  attachDerivedPBRMaps(asphaltLaneMat, asphaltTex, {
    strength: 0.95,
    roughBase: 0.93,
    roughSpread: 0.06,
    normalScale: 0.22,
    size: 512,
  });
  asphaltLaneMat.userData._origNormalMap = asphaltLaneMat.normalMap || null;
  asphaltLaneMat.userData._origRoughnessMap = asphaltLaneMat.roughnessMap || null;
  pbrMats.push(asphaltLaneMat);
  const asphaltPlazaMat = asphaltLaneMat;

  // Unified Circuit House interlocking hex-paver footpath texture
  const footpathTex = createHexPaverSidewalkTex(8);
  footpathTex.repeat.set(2.0, 2.0);
  const footpathMat = new THREE.MeshStandardMaterial({
    map: footpathTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  attachDerivedPBRMaps(footpathMat, footpathTex, { strength: 2.0, roughBase: 0.86, normalScale: 0.62 });
  footpathMat.userData._origNormalMap = footpathMat.normalMap || null;
  footpathMat.userData._origRoughnessMap = footpathMat.roughnessMap || null;
  pbrMats.push(footpathMat);

  // Natural sandy-loam earth & patchy wild-grass soil bed inside medians!
  const soilBedTex = makeMedianSoilBedTex();
  const soilBedMat = new THREE.MeshStandardMaterial({
    map: soilBedTex,
    roughness: 0.94,
    metalness: 0.01,
  });
  attachDerivedPBRMaps(soilBedMat, soilBedTex, { strength: 2.2, roughBase: 0.94, normalScale: 0.66 });
  soilBedMat.userData._origNormalMap = soilBedMat.normalMap || null;
  soilBedMat.userData._origRoughnessMap = soilBedMat.roughnessMap || null;
  pbrMats.push(soilBedMat);

  // Authentic weathered painted concrete curb stones (road-splash grime AO + chipped top wear — ZERO toy Lego cubes!)
  const curbStoneBlackMat = mkPbrPlaster('#2b2e33', 741, 0.88, { streakAlpha: 0.16, curbGrime: true });
  const curbStoneYellowMat = mkPbrPlaster('#c4982c', 743, 0.86, { streakAlpha: 0.18, curbGrime: true });
  const redBrickCurbMat = mkPbrPlaster('#8c4538', 731, 0.88, { brickLines: true, streakAlpha: 0.18 });
  const brickWallMat = mkPbrPlaster('#8d473a', 733, 0.88, { brickLines: true, streakAlpha: 0.17 });
  const blackDiagSlatMat = mkPbrPlaster('#212429', 735, 0.56, { slatLines: true, streakAlpha: 0.08, metalness: 0.22 });

  // Desaturated Photorealistic Sun-Baked Khulna Street View Facade Palette (Unreal Engine 5 / GTA VI Realism):
  const crispWhitePlaster = mkPbrPlaster('#dfd9ce', 701, 0.84, { streakAlpha: 0.17 });
  const creamWall = mkPbrPlaster('#d5ccb9', 703, 0.86, { streakAlpha: 0.18 });
  const bengalRoseWall = mkPbrPlaster('#b8616b', 705, 0.84, { streakAlpha: 0.16 });
  const bengalDeepTrim = mkPbrPlaster('#994854', 706, 0.86, { streakAlpha: 0.16 });
  const alMadinaMintWall = mkPbrPlaster('#7d968a', 707, 0.87, { streakAlpha: 0.21 });
  const garibSandWall = mkPbrPlaster('#b4a890', 709, 0.86, { streakAlpha: 0.18 });
  const meemSkyBlueWall = mkPbrPlaster('#6c8294', 711, 0.84, { streakAlpha: 0.18 });
  const darkConcreteMat = mkPbrPlaster('#595c60', 713, 0.88, { streakAlpha: 0.18 });
  const concreteRingMat = mkPbrPlaster('#8d8b85', 714, 0.88, { streakAlpha: 0.14 });
  const modernSlate = mkPbrPlaster('#2e3640', 715, 0.64, { streakAlpha: 0.11 });
  const maroonWall = mkPbrPlaster('#6a302f', 717, 0.78, { streakAlpha: 0.14 });
  const emeraldWall = mkPbrPlaster('#1e4934', 719, 0.76, { streakAlpha: 0.13 });
  const greenTarpMat = mkPbrPlaster('#27593c', 721, 0.82, { streakAlpha: 0.14 });
  const urbanLotMat = mkPbrPlaster('#63605a', 725, 0.94, { streakAlpha: 0.12 });

  const benchTileMat = new THREE.MeshStandardMaterial({ map: makeBlueWhiteBenchTileTex(), roughness: 0.34, metalness: 0.06 });
  const policeBlockMat = new THREE.MeshStandardMaterial({ map: makePolicePyramidBlockTex(), roughness: 0.86, metalness: 0.02 });
  const shutterMat = new THREE.MeshStandardMaterial({ map: makeGalvanizedShutterTex(), roughness: 0.54, metalness: 0.56 });

  const winUnlitMat = new THREE.MeshStandardMaterial({
    map: makeWindowCurtainTex(false),
    roughness: 0.14,
    metalness: 0.28,
    envMapIntensity: 0.95,
  });
  const winLitMat = new THREE.MeshStandardMaterial({
    map: makeWindowCurtainTex(true),
    emissive: 0xffd591,
    emissiveIntensity: 0.10,
    roughness: 0.18,
    metalness: 0.18,
  });

  const roadLineWhite = new THREE.MeshStandardMaterial({
    map: makeWeatheredRoadPaintTex('#d6d4cc', 4111),
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const roadLineYellow = new THREE.MeshStandardMaterial({
    map: makeWeatheredRoadPaintTex('#cca028', 4127),
    roughness: 0.91,
    metalness: 0.0,
    envMapIntensity: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const sidewalkCurbMat = mkPbrPlaster('#85827a', 737, 0.88, { streakAlpha: 0.15 });
  const drainGrateMat = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.48, metalness: 0.76 });
  const blackGraniteSteleMat = new THREE.MeshPhysicalMaterial({
    color: 0x15181c,
    roughness: 0.14,
    metalness: 0.18,
    clearcoat: 0.90,
    clearcoatRoughness: 0.12,
  });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.36, metalness: 0.20 });
  const steelDark = m.darkMetal || new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.42, metalness: 0.74 });
  const wireBlackMat = new THREE.MeshBasicMaterial({ color: 0x141619 });
  const chromeMat = m.chrome || new THREE.MeshStandardMaterial({ color: 0xdce3ea, roughness: 0.18, metalness: 0.90 });
  const aluminumMat = m.aluminum || new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.26, metalness: 0.82 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.26, metalness: 0.84 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0xb8622e, roughness: 0.26, metalness: 0.80 });
  const redClothMat = new THREE.MeshStandardMaterial({ color: 0xa81c1c, roughness: 0.84 });
  const blueDrumMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.46, metalness: 0.08 });
  const lpgRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.38 });
  const acWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.38, metalness: 0.14 });
  const tinGreenAwning = new THREE.MeshStandardMaterial({ color: 0x1e5638, roughness: 0.48, metalness: 0.46 });
  const tinAwningMat = new THREE.MeshStandardMaterial({ color: 0x52606d, roughness: 0.46, metalness: 0.62 });
  const porcelainMat = m.porcelain || new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.16, clearcoat: 0.82 });
  const mirrorSurfaceMat = m.mirrorMat || chromeMat;
  const ceilingBrightMat = m.ceilingMat || new THREE.MeshStandardMaterial({ color: 0xfaf8f2, emissive: 0x58554e, emissiveIntensity: 0.62, roughness: 0.86 });
  const pvcPipeMat = m.pvcPipe || new THREE.MeshStandardMaterial({ color: 0xb4bcb8, roughness: 0.44 });
  const terracottaMat = m.terracotta || new THREE.MeshStandardMaterial({ color: 0x8f442b, roughness: 0.84 });
  const darkWoodMat = m.darkWood || new THREE.MeshStandardMaterial({ color: 0x3f2617, roughness: 0.56 });
  const panGreenMat = new THREE.MeshStandardMaterial({ color: 0x1e6b34, roughness: 0.68 });
  const flowerRed = new THREE.MeshStandardMaterial({ color: 0xc22b2b, roughness: 0.78 });
  const flowerGold = new THREE.MeshStandardMaterial({ color: 0xd98a16, roughness: 0.78 });

  const tileTex1 = makeTileFloorTexture('#ece8df', '#ded8ca', '#b5ad9d');
  const tileFloorMat = new THREE.MeshStandardMaterial({ map: tileTex1, roughness: 0.34, metalness: 0.05 });
  const marbleTex = makeTileFloorTexture('#f5f1e8', '#e5dbc6', '#c4a25e');
  const luxuryMarbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.24, metalness: 0.08 });
  const kgFloorTex = makeTileFloorTexture('#f0ebe0', '#d5dfd4', '#a4b0a2');
  const kacchiGhorFloorMat = new THREE.MeshStandardMaterial({ map: kgFloorTex, roughness: 0.28, metalness: 0.06 });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x183f57,
    transparent: true,
    opacity: 0.48,
    roughness: 0.06,
    metalness: 0.24,
    clearcoat: 1.0,
    side: THREE.DoubleSide,
  });
  const glassRibbonSapphire = new THREE.MeshPhysicalMaterial({
    color: 0x0d2d4a,
    roughness: 0.07,
    metalness: 0.36,
    clearcoat: 1.0,
    envMapIntensity: 1.15,
  });
  const glassDarkSmoke = new THREE.MeshPhysicalMaterial({
    color: 0x141c24,
    roughness: 0.08,
    metalness: 0.38,
    clearcoat: 1.0,
    envMapIntensity: 1.10,
  });

  const tvScreenMat = m.tvScreen || new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x22c55e, emissiveIntensity: 0.75, roughness: 0.22 });
  const emberGlowMat = new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff3b00, emissiveIntensity: 1.8, roughness: 0.42 });
  const meatSkewMat = new THREE.MeshStandardMaterial({ color: 0x742a12, roughness: 0.66 });
  const lampGlow = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffd98a, emissiveIntensity: 0.22 });
  const uplightGold = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.20 });

  const emissiveList = [
    { mat: lampGlow, day: 0.14, night: 3.10 },
    { mat: uplightGold, day: 0.12, night: 2.80 },
    { mat: emberGlowMat, day: 1.45, night: 3.20 },
    { mat: winLitMat, day: 0.06, night: 1.25 },
  ];

  // Physics, Walkable Slabs, Ramps/Stairs, Doors, Seats & Interior Culling Registries
  const circles = [];
  const obbs = [];
  const walkableSlabs = [];
  const stairRamps = [];
  const interactiveDoors = [];
  const animatedFans = [];
  const seats = [];
  const interiorGroups = [];
  const shopZones = [];

  const addCircle = (x, z, r, maxH = 12, minH = -1) => circles.push({ x, z, r, minH, maxH });
  const addOBB = (cx, cz, width, depth, rotY = 0, maxH = 18, minH = -1) => obbs.push({
    cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), minH, maxH,
  });
  const addWalkableSlab = (cx, cz, width, depth, rotY = 0, topY = 0.16) => walkableSlabs.push({
    cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), topY,
  });

  function addSignBox(targetG, opts, pos, rotY, w, h) {
    const tex = makeSignTexture(opts);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.08,
      roughness: 0.36,
      side: THREE.DoubleSide,
    });
    emissiveList.push({ mat, day: 0.08, night: 1.48 });
    const grp = new THREE.Group();
    grp.position.set(pos[0], pos[1], pos[2]);
    grp.rotation.y = rotY;
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.10), steelDark));
    grp.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.125), mat));
    targetG.add(grp);
    return grp;
  }

  function addSpinningFan(lx, ly, lz, parentG) {
    const fg = new THREE.Group();
    fg.position.set(lx, ly, lz);
    parentG.add(fg);
    cylinder(fg, 0.02, 0.02, 0.30, [0, -0.15, 0], chromeMat, 6);
    const rotor = new THREE.Group();
    rotor.position.set(0, -0.30, 0);
    fg.add(rotor);
    cylinder(rotor, 0.13, 0.13, 0.06, [0, 0, 0], acWhiteMat, 8);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.014, 0.11), acWhiteMat);
      blade.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
      blade.rotation.y = -a;
      rotor.add(blade);
    }
    animatedFans.push(rotor);
  }

  function addChandelier(parentG, x, y, z) {
    cylinder(parentG, 0.02, 0.02, 0.45, [x, y - 0.22, z], brassMat, 6);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.028, 8, 20), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, y - 0.48, z);
    parentG.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), lampGlow);
      bulb.position.set(x + Math.cos(a) * 0.46, y - 0.42, z + Math.sin(a) * 0.46);
      parentG.add(bulb);
    }
  }

  function addSplitAC(parentG, x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    box(g, [1.05, 0.30, 0.24], [0, 0, 0], acWhiteMat);
    box(g, [0.95, 0.05, 0.26], [0, -0.09, 0.02], steelDark);
    parentG.add(g);
  }

  function addOutdoorACCondenser(parentG, x, y, z) {
    box(parentG, [0.84, 0.58, 0.32], [x, y, z], acWhiteMat);
    const grille = cylinder(parentG, 0.21, 0.21, 0.34, [x - 0.13, y, z], steelDark, 12);
    grille.rotation.x = Math.PI / 2;
    box(parentG, [0.05, 0.30, 0.34], [x - 0.30, y - 0.28, z - 0.02], steelDark);
    box(parentG, [0.05, 0.30, 0.34], [x + 0.30, y - 0.28, z - 0.02], steelDark);
  }

  function addNaturalShadeTree(x, z, scale = 1.0, trunkBaseY = 0.24) {
    // True Tripo v3.1 3D Photorealistic Bakul Shade Tree (ZERO procedural stick-and-card trees!)
    tripoFoliage.add(TRIPO_BAKUL_URL, x, trunkBaseY - 0.04, z, 5.6 * scale, 0.55, {
      scaleXZ: 1.02,
      swayAmp: 0.024,
      castShadow: true,
    });
  }

  function addWeepingAshokSapling(x, z, baseY = 0.25, seedVal = 1) {
    // True Tripo v3.1 3D Slender Bangladeshi Debdaru / Ashoka Boulevard Median Tree!
    const rnd = seeded(Math.abs(Math.round(x * 13 + z * 17 + seedVal * 29)));
    const h = 3.05 + rnd() * 0.75;
    tripoFoliage.add(TRIPO_ASHOK_URL, x, baseY - 0.03, z, h, rnd() * Math.PI * 2, {
      scaleXZ: 0.96,
      swayAmp: 0.028,
      castShadow: true,
    });
  }

  /**
   * Builds an Unreal Engine 5 / GTA VI grade planted KDA Avenue road median:
   * - Weathered individual 1.15m black & ochre-yellow concrete curb stones with road-dust splash AO
   * - Recessed moist dark humic soil planter trough with curb-edge AO
   * - Dense GPU-instanced Tripo 3D photorealistic volumetric tropical shrubs (Golden Duranta + Red-Orange Ixora)
   * - Authentic cement planter rings, Tripo 3D slender Ashoka saplings & thin iron guard wires!
   */
  function addNaturalPlantedMedianStrip(pts, width = 1.58, { withLamps = true, withSaplings = true } = {}) {
    let runDist = 0;
    let nextLamp = 14.0;
    let nextSapling = 7.0;
    let nextRing = 11.0;
    let curbIndex = 0;
    let shrubSerial = 0;

    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.45) continue;
      const yaw = Math.atan2(dx, dz);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const nx = Math.cos(yaw);
      const nz = -Math.sin(yaw);

      // 1) Crisp weathered 1.15m alternating black & ochre-yellow concrete curb blocks on both edges
      const steps = Math.max(1, Math.round(segLen / 1.15));
      const blockL = segLen / steps;
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const sx = x0 + dx * t;
        const sz = z0 + dz * t;
        const cm = (curbIndex++ % 2 === 0) ? curbStoneBlackMat : curbStoneYellowMat;
        for (const sgn of [-1, 1]) {
          const off = (width * 0.5 - 0.11) * sgn;
          addRotBox(staticG, [0.22, 0.28, blockL - 0.025], [sx + nx * off, 0.14, sz + nz * off], cm, yaw, { castShadow: false });
        }
      }

      // 2) Recessed moist tropical humic soil bed flush inside the curb
      addRotBox(staticG, [width - 0.42, 0.23, segLen + 0.08], [mx, 0.125, mz], soilBedMat, yaw, { castShadow: false, uvScale: 2.2 });

      // 3) Thin rusted iron plant-guard posts + twin galvanized wire strands along curb rim
      for (const sgn of [-1, 1]) {
        const off = (width * 0.5 - 0.13) * sgn;
        rodBetween(staticG, [x0 + nx * off, 0.50, z0 + nz * off], [x1 + nx * off, 0.50, z1 + nz * off], 0.008, steelDark, 4);
        rodBetween(staticG, [x0 + nx * off, 0.36, z0 + nz * off], [x1 + nx * off, 0.36, z1 + nz * off], 0.008, steelDark, 4);
        if (i % 2 === 0) {
          cylinder(staticG, 0.015, 0.017, 0.40, [x0 + nx * off, 0.42, z0 + nz * off], terracottaMat, 5);
        }
      }

      // 4) Continuous, lush, interlocking Tripo 3D evergreen hedge base + untouched flowering Ixora nestled INSIDE (ZERO bare gaps!)
      const rnd = seeded(Math.abs(Math.round(mx * 19 + mz * 29 + i * 7)));
      const tufts = Math.max(2, Math.round(segLen / 0.96));
      for (let k = 0; k < tufts; k++) {
        const t = (k + 0.5) / tufts;
        const lat = (rnd() - 0.5) * Math.min(0.22, Math.max(0.06, width - 1.28));
        const px = x0 + dx * t + nx * lat;
        const pz = z0 + dz * t + nz * lat;
        const hBase = 0.62 + rnd() * 0.18;
        // Dense full emerald hedge core at EVERY step (zero empty starving dirt gaps!)
        tripoFoliage.add(TRIPO_HEDGE_URL, px, 0.18, pz, hBase, rnd() * Math.PI * 2, {
          scaleXZ: 1.10 + rnd() * 0.14,
          swayAmp: 0.016,
          castShadow: false,
          maxDist: 145,
        });
        // Every 3rd lush hedge clump bursts with untouched Tripo 3D coral-red Ixora flowers emerging naturally from the dense greenery!
        if ((shrubSerial++ % 3) === 1) {
          tripoFoliage.add(TRIPO_IXORA_URL, px + (rnd() - 0.5) * 0.12, 0.24, pz + (rnd() - 0.5) * 0.12, 0.68 + rnd() * 0.16, rnd() * Math.PI * 2, {
            scaleXZ: 0.94 + rnd() * 0.10,
            swayAmp: 0.020,
            castShadow: false,
            maxDist: 120,
          });
        }
      }
      // Lush 3D Durba grass tufts carpeting inside the curb rims (cleanly inside concrete walls, zero curb poking!)
      const grassSteps = Math.max(2, Math.round(segLen / 1.45));
      for (let g = 0; g < grassSteps; g++) {
        const t = (g + 0.5) / grassSteps;
        for (const sgn of [-1, 1]) {
          const gLat = sgn * Math.max(0.18, width * 0.5 - 0.52);
          tripoFoliage.add('./assets/durba_grass_3d.glb', x0 + dx * t + nx * gLat, 0.21, z0 + dz * t + nz * gLat, 0.22 + rnd() * 0.10, rnd() * Math.PI * 2, {
            scaleXZ: 0.85,
            swayAmp: 0.015,
            castShadow: false,
            maxDist: 85,
          });
        }
      }

      // 5) Periodic concrete planter rings, Tripo 3D Ashoka saplings & highway double-arm streetlamps
      const segEndDist = runDist + segLen;
      while (nextRing < segEndDist) {
        const t = (nextRing - runDist) / segLen;
        const rx = x0 + dx * t;
        const rz = z0 + dz * t;
        cylinder(staticG, 0.36, 0.38, 0.38, [rx, 0.40, rz], concreteRingMat, 12);
        tripoFoliage.add(TRIPO_IXORA_URL, rx, 0.46, rz, 0.66, (nextRing * 0.7) % (Math.PI * 2), {
          scaleXZ: 0.90,
          swayAmp: 0.018,
          castShadow: false,
          maxDist: 150,
        });
        nextRing += 16.5;
      }
      if (withSaplings) {
        while (nextSapling < segEndDist) {
          const t = (nextSapling - runDist) / segLen;
          addWeepingAshokSapling(x0 + dx * t, z0 + dz * t, 0.23, Math.round(nextSapling));
          nextSapling += 14.0;
        }
      }
      if (withLamps) {
        while (nextLamp < segEndDist) {
          const t = (nextLamp - runDist) / segLen;
          addDoubleLamp(x0 + dx * t, z0 + dz * t, yaw);
          nextLamp += 28.0;
        }
      }

      addOBB(mx, mz, width, segLen, yaw, 0.90);
      runDist = segEndDist;
    }
  }

  function addDoubleLamp(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    cylinder(g, 0.085, 0.135, 8.2, [0, 4.1, 0], aluminumMat, 8);
    for (const sx of [-1, 1]) {
      box(g, [1.55, 0.055, 0.065], [sx * 0.77, 8.05, 0], aluminumMat);
      box(g, [0.46, 0.09, 0.20], [sx * 1.46, 8.10, 0], steelDark);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.14), lampGlow);
      bulb.position.set(x + Math.cos(rotY) * (sx * 1.46), 8.04, z - Math.sin(rotY) * (sx * 1.46));
      bulb.rotation.y = rotY;
      dynamicG.add(bulb);
    }
    staticG.add(g);
  }

  const PITCH_UV_SCALE = 6.4;

  function addSmoothRoadRibbon(pts, width, y = 0.0221) {
    const pos = [];
    const norm = [];
    const uv = [];
    const idx = [];
    const halfW = width * 0.5;

    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i];
      let tx = 0;
      let tz = 0;
      if (i < pts.length - 1) {
        tx += pts[i + 1][0] - px;
        tz += pts[i + 1][1] - pz;
      }
      if (i > 0) {
        tx += px - pts[i - 1][0];
        tz += pz - pts[i - 1][1];
      }
      const len = Math.hypot(tx, tz) || 1;
      const nx = (-tz / len) * halfW;
      const nz = (tx / len) * halfW;

      const lx = px - nx;
      const lz = pz - nz;
      const rx = px + nx;
      const rz = pz + nz;

      // World-planar UV projection (matches Satrasta Plaza & Royal More 1:1 with ZERO stretching or seams!)
      pos.push(lx, y, lz, rx, y, rz);
      norm.push(0, 1, 0, 0, 1, 0);
      uv.push(lx / PITCH_UV_SCALE, lz / PITCH_UV_SCALE, rx / PITCH_UV_SCALE, rz / PITCH_UV_SCALE);

      if (i < pts.length - 1) {
        const b = i * 2;
        idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, asphaltLaneMat);
    mesh.receiveShadow = true;
    staticG.add(mesh);
    return mesh;
  }

  function addFlatRoadStripe(w, l, cx, y, cz, mat, yaw) {
    const geo = new THREE.PlaneGeometry(w, l);
    geo.rotateX(-Math.PI * 0.5);
    geo.rotateY(yaw);
    geo.translate(cx, y, cz);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    staticG.add(mesh);
    return mesh;
  }

  function addRoadMarkings(pts, width, { dashedWhite = false, doubleYellow = false, dashedYellow = false, whiteEdges = false, y = 0.0242 } = {}) {
    const halfW = width * 0.5;
    let dashAcc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.35) continue;
      const yaw = Math.atan2(dx, dz);
      const nx = dz / segLen;
      const nz = -dx / segLen;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      if (whiteEdges) {
        const edgeOff = halfW - 0.55;
        for (const sgn of [-1, 1]) {
          addFlatRoadStripe(0.11, segLen + 0.10, mx + nx * edgeOff * sgn, y, mz + nz * edgeOff * sgn, roadLineWhite, yaw);
        }
      }
      if (doubleYellow) {
        for (const sgn of [-0.13, 0.13]) {
          addFlatRoadStripe(0.10, segLen + 0.08, mx + nx * sgn, y, mz + nz * sgn, roadLineYellow, yaw);
        }
      }
      if (dashedWhite || dashedYellow) {
        const lineMat = dashedYellow ? roadLineYellow : roadLineWhite;
        const step = 8.2; // Authentic BSN highway dash rhythm: 3.0m painted dash + 5.2m clean gap
        let d = ((step - (dashAcc % step)) % step);
        while (d + 1.8 < segLen) {
          const t = (d + 1.5) / segLen;
          addFlatRoadStripe(0.12, 3.0, x0 + dx * t, y, z0 + dz * t, lineMat, yaw);
          d += step;
        }
        dashAcc += segLen;
      }
    }
  }

  function addSidewalkAlongPolyline(pts, roadHalfW, sideSign, { walkWidth = 2.4, concreteCurb = true, addGrates = true } = {}) {
    let curbIdx = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.4) continue;
      const yaw = Math.atan2(dx, dz);
      const nx = (dz / segLen) * sideSign;
      const nz = (-dx / segLen) * sideSign;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      const curbOff = roadHalfW + 0.12;
      if (concreteCurb) {
        addRotBox(staticG, [0.24, 0.27, segLen + 0.22], [mx + nx * curbOff, 0.135, mz + nz * curbOff], sidewalkCurbMat, yaw, { castShadow: false, uvScale: 2.0 });
      } else {
        const steps = Math.max(1, Math.round(segLen / 1.2));
        const sl = segLen / steps;
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          const cm = (curbIdx++ % 2 === 0) ? curbStoneBlackMat : curbStoneYellowMat;
          addRotBox(staticG, [0.24, 0.27, sl - 0.02], [x0 + dx * t + nx * curbOff, 0.135, z0 + dz * t + nz * curbOff], cm, yaw, { castShadow: false });
        }
      }

      const walkOff = roadHalfW + 0.24 + walkWidth * 0.5;
      const wx = mx + nx * walkOff;
      const wz = mz + nz * walkOff;
      addRotBox(staticG, [walkWidth, 0.25, segLen + 0.28], [wx, 0.125, wz], footpathMat, yaw, { castShadow: false, uvScale: 2.2 });
      addWalkableSlab(wx, wz, walkWidth + 0.28, segLen + 0.35, yaw, 0.25);

      if (addGrates && i % 3 === 1) {
        const grateOff = roadHalfW - 0.28;
        addRotBox(staticG, [0.44, 0.008, 0.82], [mx + nx * grateOff, 0.024, mz + nz * grateOff], drainGrateMat, yaw, { castShadow: false });
      }
    }
  }

  function addZebraCrosswalk(cx, cz, yaw, roadWidth = 8.0) {
    const nx = Math.cos(yaw);
    const nz = -Math.sin(yaw);
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const stripes = Math.max(4, Math.floor(roadWidth / 0.98));
    const start = -((stripes - 1) * 0.92) * 0.5;
    for (let i = 0; i < stripes; i++) {
      const off = start + i * 0.92;
      addFlatRoadStripe(0.42, 2.25, cx + nx * off, 0.0246, cz + nz * off, roadLineWhite, yaw);
    }
    addFlatRoadStripe(roadWidth - 0.8, 0.30, cx + fx * 1.95, 0.0246, cz + fz * 1.95, roadLineWhite, yaw);
  }

  function addDetailedDiningBooth(intG, tx, tz, cushionMat, toWorld, seatYaw, seatLabel, fy = 0.18) {
    box(intG, [1.90, 0.07, 1.06], [tx, 0.76, tz], darkWoodMat);
    box(intG, [1.92, 0.02, 0.34], [tx, 0.80, tz], cushionMat);
    box(intG, [0.14, 0.74, 0.54], [tx, 0.37, tz], steelDark);
    box(intG, [0.68, 0.05, 0.68], [tx, 0.03, tz], steelDark);
    for (const px of [-0.50, 0.50]) {
      cylinder(intG, 0.14, 0.11, 0.03, [tx + px, 0.815, tz - 0.26], porcelainMat, 10);
      cylinder(intG, 0.14, 0.11, 0.03, [tx + px, 0.815, tz + 0.26], porcelainMat, 10);
      cylinder(intG, 0.04, 0.032, 0.11, [tx + px + 0.19, 0.855, tz - 0.26], acWhiteMat, 8);
      cylinder(intG, 0.04, 0.032, 0.11, [tx + px + 0.19, 0.855, tz + 0.26], acWhiteMat, 8);
    }
    box(intG, [0.22, 0.08, 0.12], [tx, 0.84, tz], brassMat);
    for (const szOff of [-0.84, 0.84]) {
      box(intG, [1.84, 0.44, 0.48], [tx, 0.22, tz + szOff], cushionMat);
      box(intG, [1.84, 0.54, 0.12], [tx, 0.68, tz + szOff + Math.sign(szOff) * 0.20], cushionMat);
    }
    const sw = toWorld(tx, tz + 0.82);
    seats.push({ seatX: sw.x, seatZ: sw.z, seatY: 0.46, yaw: seatYaw, fy, label: seatLabel });
  }

  // ============================================================================
  // 1) FULL 315m KDA AVENUE SPLINE ROADS, ROUNDABOUT PLAZA & WEATHERED FOOTPATHS
  //    Seamlessly welded to Royal More West exit at [-842.5, -292.8] & [-842.5, -285.3]
  //    all the way to Satrasta More (-1030.0, -292.0) and West KDA (-1148.0, -292.0)!
  // ============================================================================
  box(staticG, [340, 0.02, 200], [-992, -0.048, -292], urbanLotMat, { castShadow: false, uvScale: 16.0 });

  // Central Satrasta More Open Tarmac Intersection (r = 18.8m, world-planar seamless UVs — ZERO concentric rings!)
  const plazaGeo = new THREE.CircleGeometry(18.8, 64);
  plazaGeo.rotateX(-Math.PI / 2);
  plazaGeo.translate(CX, 0.0224, CZ);
  applyWorldPlanarUV(plazaGeo, PITCH_UV_SCALE);
  const plazaMesh = new THREE.Mesh(plazaGeo, asphaltPlazaMat);
  plazaMesh.receiveShadow = true;
  staticG.add(plazaMesh);

  // 1a & 1b. GRAND 185m EAST KDA AVENUE DUAL-CARRIAGEWAY (Royal More Seam -842.5 -> Satrasta -1025.0)
  const kdaEastNorthPts = sampleSpline2D([
    [CX + 5.0, CZ - 4.2],
    [-990.0, -296.4],
    [-940.0, -296.4],
    [-892.0, -295.6],
    [-860.0, -294.2],
    [-842.5, -292.8],
  ], 42);

  const kdaEastSouthPts = sampleSpline2D([
    [CX + 5.0, CZ + 4.4],
    [-990.0, -287.2],
    [-940.0, -287.1],
    [-892.0, -286.8],
    [-860.0, -286.1],
    [-842.5, -285.3],
  ], 42);

  addSmoothRoadRibbon(kdaEastNorthPts, 9.2, 0.0221);
  addSmoothRoadRibbon(kdaEastSouthPts, 9.4, 0.0221);
  addRoadMarkings(kdaEastNorthPts.slice(3), 9.2, { dashedWhite: true, whiteEdges: false, y: 0.0242 });
  addRoadMarkings(kdaEastSouthPts.slice(3), 9.4, { dashedWhite: true, whiteEdges: false, y: 0.0242 });
  addSidewalkAlongPolyline(kdaEastNorthPts.slice(2), 4.6, 1, { walkWidth: 2.45, concreteCurb: true, addGrates: true });
  addSidewalkAlongPolyline(kdaEastSouthPts.slice(2), 4.7, -1, { walkWidth: 2.45, concreteCurb: true, addGrates: true });

  // 2. WEST KDA AVENUE (N7 TOWARD MOYLAPOTA: -1038.5 -> -1148.0)
  const kdaWestPts = sampleSpline2D([
    [CX - 8.5, CZ],
    [CX - 40.0, CZ],
    [CX - 80.0, CZ],
    [CX - 118.0, CZ],
  ], 24);
  addSmoothRoadRibbon(kdaWestPts, 15.4, 0.0221);
  // Proper dual-carriageway dashed lane dividers on North & South halves of West KDA (clear of center median!)
  addRoadMarkings([[CX - 18.5, CZ - 4.15], [CX - 118.0, CZ - 4.15]], 6.9, { dashedWhite: true, whiteEdges: false, y: 0.0242 });
  addRoadMarkings([[CX - 18.5, CZ + 4.15], [CX - 118.0, CZ + 4.15]], 6.9, { dashedWhite: true, whiteEdges: false, y: 0.0242 });
  addSidewalkAlongPolyline(kdaWestPts.slice(2), 7.7, -1, { walkWidth: 2.35, concreteCurb: true, addGrates: true });
  addSidewalkAlongPolyline(kdaWestPts.slice(2), 7.7, 1, { walkWidth: 2.35, concreteCurb: true, addGrates: true });

  // 3-7. FIVE RADIAL ROADS OF 7 RASTA MORE (Connected 1:1 to Khulna OSM City Network!)
  const radialRoads = [
    { pts: sampleSpline2D([[CX - 7.5, CZ - 9.0], [CX - 32.0, -332.0], [CX - 65.0, -372.0]], 16), w: 10.6, y: 0.0218 }, // NW Majid Sarani
    { pts: sampleSpline2D([[CX + 5.5, CZ - 10.0], [CX + 22.0, -332.0], [CX + 42.0, -372.0]], 16), w: 9.6, y: 0.0218 }, // NNE Tarer Pukur Rd
    { pts: sampleSpline2D([[CX - 7.5, CZ + 9.0], [CX - 32.0, -252.0], [CX - 65.0, -214.0]], 16), w: 10.2, y: 0.0218 }, // SW Iqbalnagar Rd
    { pts: sampleSpline2D([[CX + 7.5, CZ + 9.5], [CX + 30.0, -254.0], [CX + 58.0, -218.0]], 16), w: 9.4, y: 0.0218 }, // SE Dolkhola Link
    { pts: sampleSpline2D([[CX - 0.2, CZ + 11.0], [CX, -252.0], [CX, -214.0]], 14), w: 7.8, y: 0.0218 },               // South Islampur Rd
  ];
  for (const r of radialRoads) {
    addSmoothRoadRibbon(r.pts, r.w, r.y);
    addRoadMarkings(r.pts.slice(2), r.w, { dashedYellow: true, whiteEdges: false, y: 0.0242 });
    addSidewalkAlongPolyline(r.pts.slice(2), r.w * 0.5, 1, { walkWidth: 1.75, concreteCurb: true, addGrates: false });
    addSidewalkAlongPolyline(r.pts.slice(2), r.w * 0.5, -1, { walkWidth: 1.75, concreteCurb: true, addGrates: false });
  }

  // Clean Zebra Pedestrian Crosswalks set neatly back at the intersection approaches (open tarmac around banyan monument!)
  addZebraCrosswalk(CX + 12.6, CZ - 5.35, Math.PI * 0.5, 6.4);
  addZebraCrosswalk(CX - 15.8, CZ - 4.15, -Math.PI * 0.5, 5.8);
  addZebraCrosswalk(CX - 15.8, CZ + 4.15, -Math.PI * 0.5, 5.8);
  addZebraCrosswalk(CX, CZ + 16.4, 0.0, 6.4);

  // ============================================================================
  // 2) AUTHENTIC MAY-2024 SATRASTA MORE CENTERPIECE (-1030.0, -292.0):
  //    - Tripo 3D Matte-Black Sculpted Leafless Banyan Monument (`satrasta_banyan_monument.glb`)
  //    - 6 Yellow Concrete Pyramid Police Blocks ("পুলিশকে সহায়তা করুন · BUILD SAFE BE SAFE")
  //    - East KDA Median Nose: Curved Steel U-Bumper + Stainless-Railed Black Granite Stele
  //      + White-and-Blue Ceramic-Tiled Square Seating Bench under Shady Bakul Tree!
  //    - Full 175m Natural Planted Soil & Flowering Shrub Median East to Royal More (-836.0)!
  // ============================================================================
  {
    addCircle(CX, CZ, 1.92, 9.5);

    // Subtle weathered grey concrete base collar neatly matching the real 7 Rasta More stone island
    const collarGeo = new THREE.CylinderGeometry(1.74, 1.78, 0.12, 32);
    const collarMesh = new THREE.Mesh(collarGeo, darkConcreteMat);
    collarMesh.position.set(CX, 0.06, CZ);
    staticG.add(collarMesh);

    const centerPoleX = CX + 0.56;
    const centerPoleZ = CZ - 0.42;
    cylinder(staticG, 0.11, 0.18, 10.8, [centerPoleX, 5.4, centerPoleZ], darkConcreteMat, 10);
    for (const py of [7.8, 9.1, 10.2]) {
      box(staticG, [1.55, 0.08, 0.09], [centerPoleX, py, centerPoleZ], steelDark);
      for (const ix of [-0.65, -0.22, 0.22, 0.65]) {
        cylinder(staticG, 0.035, 0.04, 0.14, [centerPoleX + ix, py + 0.10, centerPoleZ], porcelainMat, 6);
      }
    }
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 18), steelDark);
    coil.position.set(centerPoleX + 0.18, 6.9, centerPoleZ + 0.12);
    staticG.add(coil);
    box(staticG, [0.28, 0.42, 0.18], [centerPoleX - 0.16, 5.8, centerPoleZ + 0.14], steelDark);

    // Live Holder Group for Tripo 3D Matte-Black Leafless Banyan Monument GLB
    const banyanHolder = new THREE.Group();
    banyanHolder.name = 'SatrastaMore_TripoBlackBanyan3D';
    banyanHolder.position.set(CX, 0, CZ);
    root.add(banyanHolder);

    const fallbackGroup = new THREE.Group();
    cylinder(fallbackGroup, 1.78, 1.82, 0.26, [0, 0.13, 0], darkConcreteMat, 24);
    cylinder(fallbackGroup, 0.36, 0.46, 4.4, [0, 2.35, 0], steelDark, 10);
    banyanHolder.add(fallbackGroup);

    const gltfLoader = createConfiguredGLTFLoader();
    gltfLoader.load(
      './assets/satrasta_banyan_monument.glb',
      (gltf) => {
        const model = gltf.scene;
        const S = 4.92;
        model.scale.setScalar(S);
        model.position.set(0, 0.4893 * S - 0.004, 0);
        model.rotation.y = -0.45;

        const meshes = [];
        const mats = [];
        model.traverse((child) => {
          if (!child.isMesh) return;
          child.castShadow = currentQuality !== 'low' && !currentSoftwareFast;
          child.receiveShadow = !currentSoftwareFast;
          meshes.push(child);
          const ms = Array.isArray(child.material) ? child.material : [child.material];
          for (const mt of ms) {
            if (!mt) continue;
            mt.userData._origNormalMap = mt.normalMap || null;
            mt.userData._origRoughnessMap = mt.roughnessMap || null;
            if (currentQuality === 'low' || currentSoftwareFast) {
              mt.normalMap = null;
              mt.roughnessMap = null;
              mt.envMap = null;
              mt.envMapIntensity = 0;
            } else {
              mt.envMap = currentEnvMap;
              mt.envMapIntensity = 0.72;
            }
            mt.needsUpdate = true;
            mats.push(mt);
          }
        });

        fallbackGroup.removeFromParent();
        banyanHolder.add(model);
        banyanState.meshes = meshes;
        banyanState.materials = mats;
      },
      undefined,
      () => {},
    );

    // 6 Weathered Yellow Truncated-Pyramid Concrete Police Divider Blocks (02_nw_kda_ave_wide.jpg!)
    const blockStart = [CX + 1.8, CZ + 1.65];
    const blockEnd = [CX + 7.9, CZ + 4.85];
    for (let i = 0; i < 6; i++) {
      const t = i / 5;
      const bx = blockStart[0] + (blockEnd[0] - blockStart[0]) * t;
      const bz = blockStart[1] + (blockEnd[1] - blockStart[1]) * t;
      const pyrGeo = new THREE.CylinderGeometry(0.22, 0.38, 0.86, 4);
      pyrGeo.rotateY(Math.PI * 0.25);
      const pyr = new THREE.Mesh(pyrGeo, policeBlockMat);
      pyr.position.set(bx, 0.44, bz);
      pyr.rotation.y = -0.46 + (i % 2) * 0.05;
      pyr.castShadow = true;
      pyr.receiveShadow = true;
      staticG.add(pyr);

      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 12, Math.PI), steelDark);
      loop.position.set(bx, 0.87, bz);
      loop.rotation.y = -0.46;
      staticG.add(loop);
      addCircle(bx, bz, 0.34, 0.95);
    }

    // EAST KDA MEDIAN NOSE (CX + 8.8 .. CX + 18.2 -> -1021.2 .. -1011.8)
    const noseZ = -291.8;
    const noseTipX = CX + 8.8;
    const noseMidX = CX + 13.4;
    // Individual alternating black/yellow curb blocks around the nose apron (ZERO barcode!)
    for (let k = 0; k < 8; k++) {
      const kx = noseTipX + 0.55 + k * 1.15;
      const cm = k % 2 === 0 ? curbStoneBlackMat : curbStoneYellowMat;
      box(staticG, [1.12, 0.24, 0.20], [kx, 0.12, noseZ - 0.88], cm);
      box(staticG, [1.12, 0.24, 0.20], [kx, 0.12, noseZ + 0.88], cm);
    }
    box(staticG, [9.2, 0.228, 1.56], [noseMidX, 0.114, noseZ], footpathMat, { uvScale: 1.8 });
    cylinder(staticG, 0.98, 0.98, 0.212, [noseTipX, 0.106, noseZ], curbStoneYellowMat, 20);
    cylinder(staticG, 0.78, 0.78, 0.230, [noseTipX, 0.115, noseZ], footpathMat, 20);
    addOBB(noseMidX, noseZ, 10.6, 1.98, 0, 1.15);

    // Low curved black steel U-bumper pipe on western nose tip
    const bumperArc = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.032, 8, 20, Math.PI), steelDark);
    bumperArc.rotation.x = Math.PI / 2;
    bumperArc.rotation.z = Math.PI / 2;
    bumperArc.position.set(noseTipX + 0.05, 0.31, noseZ);
    staticG.add(bumperArc);
    for (const sz of [-0.84, 0, 0.84]) {
      cylinder(staticG, 0.025, 0.025, 0.16, [noseTipX + 0.05 + (sz === 0 ? -0.84 : 0), 0.23, noseZ + sz], steelDark, 6);
    }

    // Polished Black Granite Memorial Stele + Stepped Marble Plinth + Stainless Steel 2-Rail Fence
    const steleX = CX + 11.1;
    box(staticG, [1.22, 0.10, 0.96], [steleX, 0.29, noseZ], porcelainMat);
    box(staticG, [0.84, 0.16, 0.44], [steleX, 0.42, noseZ], blackGraniteSteleMat);
    box(staticG, [0.16, 1.24, 0.72], [steleX, 1.12, noseZ], blackGraniteSteleMat);
    const archCrown = cylinder(staticG, 0.36, 0.36, 0.16, [steleX, 1.74, noseZ], blackGraniteSteleMat, 24);
    archCrown.rotation.z = Math.PI / 2;
    box(staticG, [0.18, 0.56, 0.035], [steleX, 1.72, noseZ], acWhiteMat);
    const keyhole = cylinder(staticG, 0.055, 0.055, 0.18, [steleX, 1.62, noseZ], acWhiteMat, 12);
    keyhole.rotation.z = Math.PI / 2;

    const rHx = 1.18;
    const rHz = 0.76;
    for (const px of [-rHx, 0, rHx]) {
      for (const pz of [-rHz, rHz]) {
        cylinder(staticG, 0.022, 0.024, 0.58, [steleX + px, 0.53, noseZ + pz], chromeMat, 8);
      }
    }
    for (const ry of [0.54, 0.78]) {
      rodBetween(staticG, [steleX - rHx, ry, noseZ - rHz], [steleX + rHx, ry, noseZ - rHz], 0.018, chromeMat, 6);
      rodBetween(staticG, [steleX - rHx, ry, noseZ + rHz], [steleX + rHx, ry, noseZ + rHz], 0.018, chromeMat, 6);
      rodBetween(staticG, [steleX - rHx, ry, noseZ - rHz], [steleX - rHx, ry, noseZ + rHz], 0.018, chromeMat, 6);
      rodBetween(staticG, [steleX + rHx, ry, noseZ - rHz], [steleX + rHx, ry, noseZ + rHz], 0.018, chromeMat, 6);
    }

    // White-and-Blue Ceramic-Tiled Planter & Square Seating Bench around Large Shady Bakul Tree!
    const bakulX = CX + 15.8;
    box(staticG, [1.55, 0.36, 1.44], [CX + 13.4, 0.40, noseZ], benchTileMat);
    box(staticG, [1.30, 0.37, 1.20], [CX + 13.4, 0.405, noseZ], soilBedMat);
    tripoFoliage.add(TRIPO_IXORA_URL, CX + 13.4, 0.56, noseZ, 0.82, 0.65, { scaleXZ: 1.05, swayAmp: 0.020, castShadow: true });
    box(staticG, [2.35, 0.48, 2.08], [bakulX, 0.46, noseZ], benchTileMat);
    box(staticG, [2.42, 0.06, 2.14], [bakulX, 0.72, noseZ], porcelainMat);
    box(staticG, [0.76, 0.14, 0.76], [bakulX, 0.76, noseZ], darkConcreteMat);
    addNaturalShadeTree(bakulX, noseZ, 1.15, 0.78);
    addOBB(bakulX, noseZ, 2.42, 2.14, 0, 1.2);
    seats.push({ seatX: bakulX, seatZ: noseZ + 1.05, seatY: 0.75, yaw: 0, fy: 0.16, label: 'সাতরাস্তা বকুলতলার টাইলস বেদী' });
    seats.push({ seatX: bakulX, seatZ: noseZ - 1.05, seatY: 0.75, yaw: Math.PI, fy: 0.16, label: 'সাতরাস্তা বকুলতলার টাইলস বেদী' });

    // FULL 176m NATURAL PLANTED EAST KDA MEDIAN (CX + 18.0 = -1012.0 -> Royal More -836.0 — ZERO GREEN BOXES!)
    const kdaMedianSpline = sampleSpline2D([
      [CX + 18.0, -291.8],
      [-980.0, -291.8],
      [-935.0, -291.7],
      [-892.0, -291.2],
      [-860.0, -290.1],
      [-836.0, -288.0],
    ], 34);
    addNaturalPlantedMedianStrip(kdaMedianSpline, 1.56, { withLamps: true, withSaplings: true });

    // 3 Authentic Orange Banglalink Vertical Median Pedestal Billboards (cleanly spaced clear of streetlamps!)
    for (const [bx, bz] of [[-990.5, -291.8], [-932.5, -291.7], [-877.5, -290.8]]) {
      cylinder(staticG, 0.075, 0.09, 1.66, [bx, 0.83, bz], steelDark, 8);
      addSignBox(dynamicG, {
        title: 'টানা ৪ বছর OOKLA FASTEST',
        subtitle: 'banglalink 4G · KHULNA KDA AVENUE',
        bg: '#c2410c', fg: '#ffffff', accent: '#fde047', width: 512, height: 640, align: 'center',
      }, [bx, 2.75, bz], Math.PI * 0.5, 1.45, 2.15);
    }

    // West KDA Median Nose + Natural Planted Median West (CX - 11.2 = -1041.2 -> -1140.0 — ZERO GREEN BOXES!)
    cylinder(staticG, 0.85, 0.88, 1.05, [CX - 11.2, 0.52, CZ], maroonWall, 16);
    cylinder(staticG, 0.92, 0.94, 0.22, [CX - 11.2, 0.11, CZ], curbStoneYellowMat, 18);
    addCircle(CX - 11.2, CZ, 0.92, 2.8);
    cylinder(staticG, 0.075, 0.085, 1.70, [CX - 14.0, 0.85, CZ], steelDark, 8);
    addSignBox(dynamicG, {
      title: 'সাতরাস্তা মোড় · কেডিএ এভিনিউ',
      subtitle: '← ময়লাপোতা মোড়  |  রয়্যাল মোড় →',
      bg: '#b45309', fg: '#ffffff', accent: '#fef08a', width: 512, height: 512, align: 'center',
    }, [CX - 14.0, 2.65, CZ], -Math.PI * 0.5, 1.42, 1.85);

    const westMedianSpline = sampleSpline2D([
      [CX - 12.6, CZ],
      [CX - 52.0, CZ],
      [CX - 110.0, CZ],
    ], 18);
    addNaturalPlantedMedianStrip(westMedianSpline, 1.42, { withLamps: true, withSaplings: true });

    // Overhead Black Utility Cables Radiating from the Satrasta Center Pole to Sidewalk Poles along all 315m!
    const cornerPoles = [
      [CX + 15.5, -303.2, 0.1],
      [-980.0, -303.0, 0.0],
      [-938.0, -302.8, 0.0],
      [-895.0, -302.2, 0.0],
      [-854.0, -300.8, 0.0],
      [CX + 17.5, -280.6, Math.PI],
      [-975.0, -280.4, Math.PI],
      [-930.0, -280.3, Math.PI],
      [-886.0, -280.0, Math.PI],
      [CX - 18.5, -281.2, Math.PI],
      [CX - 18.5, -302.4, 0.0],
      [CX - 54.0, -301.8, 0.0],
    ];
    for (let i = 0; i < cornerPoles.length; i++) {
      const [px, pz, pyaw] = cornerPoles[i];
      cylinder(staticG, 0.10, 0.15, 9.2, [px, 4.6, pz], darkConcreteMat, 8);
      addCircle(px, pz, 0.22, 9.2);
      decorateCorridorPole(dynamicG, px, pz, pyaw, 1420 + i);
    }
    const radialTargets = [cornerPoles[0], cornerPoles[5], cornerPoles[9], cornerPoles[10]];
    for (const [tx, tz] of radialTargets) {
      for (const hOff of [8.2, 8.8]) {
        const a = [centerPoleX, hOff + 0.9, centerPoleZ];
        const b = [tx, hOff, tz];
        const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 - 0.42, (a[2] + b[2]) * 0.5];
        rodBetween(staticG, a, mid, 0.013, wireBlackMat, 4);
        rodBetween(staticG, mid, b, 0.013, wireBlackMat, 4);
      }
    }
    for (const [iA, iB] of [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [10, 11]]) {
      const [ax, az] = cornerPoles[iA];
      const [bx, bz] = cornerPoles[iB];
      const mid = [(ax + bx) * 0.5, 7.72, (az + bz) * 0.5];
      rodBetween(staticG, [ax, 8.2, az], mid, 0.013, wireBlackMat, 4);
      rodBetween(staticG, mid, [bx, 8.2, bz], 0.013, wireBlackMat, 4);
    }
  }

  // ============================================================================
  // HELPER: ENTERABLE HIGH-QUALITY GROUND-FLOOR SHOP / RESTAURANT BUILDER
  // ============================================================================
  function createEnterableShop({
    name, zoneLabel, cx, cz, rotY = 0, w, d, h = 4.0, upperFloors = 0,
    wallMat = crispWhitePlaster, accentMat = darkConcreteMat, awningMat = tinGreenAwning, floorMat = tileFloorMat,
    gfFasciaMat = null, doorWidth = 3.2, hasGlassDoor = false,
    signTitle, signSub, signBg = '#143829', signFg = '#f8fafc', signAccent = '#eab308',
    upperSign = null, rooftopSign = null, customExterior = null,
    buildInterior,
  }) {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const toWorld = (lx, lz) => ({
      x: cx + lx * cosR + lz * sinR,
      z: cz - lx * sinR + lz * cosR,
    });

    const shopStatic = new THREE.Group();
    shopStatic.position.set(cx, 0, cz);
    shopStatic.rotation.y = rotY;
    staticG.add(shopStatic);

    const shopDyn = new THREE.Group();
    shopDyn.position.set(cx, 0, cz);
    shopDyn.rotation.y = rotY;
    dynamicG.add(shopDyn);

    box(shopStatic, [w, 0.18, d], [0, 0.09, 0], floorMat, { uvScale: 1.8 });
    box(shopStatic, [w + 0.6, 0.15, 2.0], [0, 0.075, hd + 1.0], footpathMat, { castShadow: false, uvScale: 2.0 });
    addWalkableSlab(cx, cz, w + 0.8, d + 2.4, rotY, 0.18);
    box(shopStatic, [w + 0.30, 0.24, d + 0.30], [0, h, 0], darkConcreteMat);
    box(shopStatic, [w - 0.48, 0.05, d - 0.48], [0, h - 0.14, 0], ceilingBrightMat, { castShadow: false });

    for (const px of [-hw + 0.18, hw - 0.18]) {
      box(shopStatic, [0.42, h, 0.42], [px, h * 0.5, hd - 0.08], accentMat);
      box(shopStatic, [0.48, 0.44, 0.48], [px, 0.22, hd - 0.08], graniteMat);
    }

    const addLocalWall = (lx, lz, sw, sd, sy = h) => {
      box(shopStatic, [sw, sy, sd], [lx, sy * 0.5, lz], wallMat, { uvScale: 2.6 });
      const wp = toWorld(lx, lz);
      addOBB(wp.x, wp.z, sw, sd, rotY, sy);
    };
    addLocalWall(-hw + 0.14, 0, 0.28, d);
    addLocalWall(hw - 0.14, 0, 0.28, d);
    addLocalWall(0, -hd + 0.14, w, 0.28);

    const sideW = (w - doorWidth) * 0.5;
    if (sideW > 0.35) {
      addLocalWall(-hw + sideW * 0.5, hd - 0.14, sideW, 0.28, 0.92);
      addLocalWall(hw - sideW * 0.5, hd - 0.14, sideW, 0.28, 0.92);
      for (const sgn of [-1, 1]) {
        const wx = sgn * (hw - sideW * 0.5);
        const winH = h - 1.32;
        const winY = 0.92 + winH * 0.5;
        box(shopStatic, [sideW - 0.14, winH, 0.06], [wx, winY, hd - 0.12], glassMat, { castShadow: false });
        box(shopStatic, [sideW, 0.07, 0.15], [wx, 0.95, hd - 0.10], aluminumMat);
        box(shopStatic, [sideW, 0.07, 0.15], [wx, h - 0.38, hd - 0.10], aluminumMat);
        box(shopStatic, [0.06, winH, 0.14], [wx, winY, hd - 0.10], aluminumMat);
      }
    }

    const headerMat = gfFasciaMat || accentMat;
    box(shopStatic, [w + 0.08, h - 2.72, 0.30], [0, 2.72 + (h - 2.72) * 0.5, hd - 0.04], headerMat, { uvScale: 2.2 });

    const awn = box(shopStatic, [w + 0.4, 0.09, 1.65], [0, 2.98, hd + 0.76], awningMat);
    awn.rotation.x = 0.14;
    for (let lx = -hw + 1.6; lx <= hw - 1.6; lx += 3.0) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), lampGlow);
      b.position.set(lx, 2.84, hd + 0.78);
      shopDyn.add(b);
    }

    if (signTitle) {
      addSignBox(shopDyn, {
        title: signTitle, subtitle: signSub, bg: signBg, fg: signFg, accent: signAccent, width: 1024, height: 280,
      }, [0, h - 0.18, hd + 0.22], 0, Math.min(w - 0.3, 14.2), 1.16);
    }

    if (hasGlassDoor) {
      const piv = new THREE.Group();
      piv.position.set(-doorWidth * 0.5 + 0.06, 0.18, hd - 0.12);
      const dg = new THREE.Group();
      const dw = doorWidth * 0.48;
      box(dg, [dw, 2.46, 0.05], [dw * 0.5, 1.23, 0], glassMat, { castShadow: false });
      box(dg, [dw, 0.07, 0.08], [dw * 0.5, 2.44, 0], aluminumMat);
      box(dg, [dw, 0.07, 0.08], [dw * 0.5, 0.04, 0], aluminumMat);
      box(dg, [0.04, 0.54, 0.12], [dw - 0.14, 1.20, 0], chromeMat);
      piv.add(dg);
      piv.rotation.y = Math.PI * 0.52;
      shopDyn.add(piv);
      const dwPos = toWorld(0, hd);
      interactiveDoors.push({
        label: name, pivot: piv, x: dwPos.x, z: dwPos.z, open: true, angle: Math.PI * 0.52, openAngle: Math.PI * 0.52,
      });
    }

    if (upperFloors > 0) {
      const flH = 3.18;
      const upH = upperFloors * flH;
      const rnd = seeded(Math.abs(Math.round(cx * 13 + cz * 7)));
      box(shopStatic, [w, upH, d], [0, h + upH * 0.5, 0], wallMat, { uvScale: 3.0 });

      for (const sgn of [-1, 1]) {
        cylinder(shopStatic, 0.045, 0.045, h + upH, [sgn * (hw + 0.06), (h + upH) * 0.5, hd - 0.72], pvcPipeMat, 7);
      }

      for (let f = 0; f < upperFloors; f++) {
        const fy = h + f * flH;
        box(shopStatic, [w + 0.34, 0.20, d + 0.34], [0, fy + flH, 0], darkConcreteMat);
        for (let wx = -hw + 2.1; wx <= hw - 2.1; wx += 3.5) {
          const wy = fy + 1.56;
          const lit = rnd() > 0.65;
          box(lit ? shopDyn : shopStatic, [2.15, 1.52, 0.10], [wx, wy, hd + 0.02], lit ? winLitMat : winUnlitMat, { castShadow: false });
          box(shopStatic, [2.46, 0.10, 0.42], [wx, wy + 0.86, hd + 0.18], darkConcreteMat);
          box(shopStatic, [2.30, 0.10, 0.22], [wx, wy - 0.82, hd + 0.10], accentMat);
          if (rnd() > 0.48 && Math.abs(wx) < hw - 3.2) {
            addOutdoorACCondenser(shopStatic, wx + 1.42, fy + 0.96, hd + 0.18);
          }
        }
      }

      const topY = h + upH;
      box(shopStatic, [w + 0.24, 0.88, 0.22], [0, topY + 0.44, hd], accentMat);
      box(shopStatic, [w + 0.24, 0.88, 0.22], [0, topY + 0.44, -hd], darkConcreteMat);
      cylinder(shopStatic, 0.60, 0.60, 1.38, [-hw + 2.4, topY + 0.70, -hd + 2.2], blueDrumMat, 12);

      if (upperSign) {
        addSignBox(shopDyn, upperSign, [0, h + 1.35, hd + 0.24], 0, Math.min(w - 0.6, 14.6), 1.32);
      }
      if (rooftopSign) {
        for (const px of [-w * 0.32, 0, w * 0.32]) {
          cylinder(shopStatic, 0.07, 0.08, 2.2, [px, topY + 1.1, hd - 0.35], steelDark, 6);
        }
        addSignBox(shopDyn, rooftopSign, [0, topY + 1.75, hd - 0.22], 0, Math.min(w - 0.4, 15.8), 1.52);
      }
    }

    customExterior?.(shopStatic, shopDyn, { w, d, h, hw, hd, toWorld });

    const intG = new THREE.Group();
    intG.position.set(cx, 0.18, cz);
    intG.rotation.y = rotY;
    buildInterior(intG, shopDyn, toWorld, { w, d, h, hw, hd });
    mergeStaticMeshes(intG);
    root.add(intG);
    interiorGroups.push({ group: intG, cx, cz, maxDistSq: 66 * 66 });
    shopZones.push({ cx, cz, hx: hw, hz: hd, cos: cosR, sin: sinR, minY: -1, maxY: h + 0.5, label: zoneLabel });
  }

  // Reusable weathered Bangladeshi commercial facade builder (with corner pilasters, base plinth AO & side windows — ZERO blank boxes!)
  function addCorridorCommercialBlock(b) {
    addOBB(b.cx, b.cz, b.w, b.d, b.rotY, b.h + 2);
    const bg = new THREE.Group();
    bg.position.set(b.cx, 0, b.cz);
    bg.rotation.y = b.rotY;
    staticG.add(bg);
    box(bg, [b.w, b.h, b.d], [0, b.h * 0.5, 0], b.wall, { uvScale: 2.8 });
    // Grounded concrete base plinth skirt + 4 vertical architectural corner pilasters
    box(bg, [b.w + 0.18, 0.55, b.d + 0.18], [0, 0.275, 0], darkConcreteMat);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        box(bg, [0.46, b.h, 0.46], [sx * (b.w * 0.5 - 0.10), b.h * 0.5, sz * (b.d * 0.5 - 0.10)], b.band);
      }
    }
    for (let fy = 3.9; fy < b.h - 1.2; fy += 3.25) {
      box(bg, [b.w + 0.28, b.bandH || 0.40, b.d + 0.28], [0, fy, 0], b.band);
      for (let wx = -b.w * 0.38; wx <= b.w * 0.39; wx += 3.5) {
        box(bg, [2.20, 1.54, 0.09], [wx, fy + 1.52, b.d * 0.5 + 0.03], winUnlitMat, { castShadow: false });
        box(bg, [2.44, 0.10, 0.38], [wx, fy + 2.34, b.d * 0.5 + 0.16], darkConcreteMat);
        box(bg, [2.32, 0.08, 0.20], [wx, fy + 0.72, b.d * 0.5 + 0.08], b.band);
      }
      // Architectural side windows & concrete sunshades on East/West walls (eliminates flat blank box sides!)
      for (const sideSgn of [-1, 1]) {
        for (let wz = -b.d * 0.28; wz <= b.d * 0.29; wz += 3.6) {
          box(bg, [0.09, 1.48, 2.05], [sideSgn * (b.w * 0.5 + 0.03), fy + 1.52, wz], winUnlitMat, { castShadow: false });
          box(bg, [0.32, 0.10, 2.26], [sideSgn * (b.w * 0.5 + 0.14), fy + 2.32, wz], darkConcreteMat);
        }
      }
    }
    box(bg, [b.w + 0.30, 0.85, b.d + 0.30], [0, b.h + 0.42, 0], b.band);
    for (let sx = -b.w * 0.36; sx <= b.w * 0.37; sx += 3.6) {
      box(bg, [2.95, 2.48, 0.10], [sx, 1.38, b.d * 0.5 - 0.16], shutterMat, { castShadow: false });
      const awn = box(bg, [3.2, 0.08, 1.10], [sx, 2.80, b.d * 0.5 + 0.44], tinAwningMat);
      awn.rotation.x = 0.14;
    }
    const cosR = Math.cos(b.rotY);
    const sinR = Math.sin(b.rotY);
    const sx = b.cx + (b.d * 0.5 + 0.22) * sinR;
    const sz = b.cz + (b.d * 0.5 + 0.22) * cosR;
    addSignBox(dynamicG, { title: b.title, subtitle: b.sub, bg: b.bg, fg: b.fg || '#ffffff', accent: b.accent || '#fde047', width: 768 }, [sx, 3.55, sz], b.rotY, b.w - 1.2, 1.05);
  }

  // ============================================================================
  // 3) NORTH KDA AVENUE CORRIDOR (EAST -> WEST FROM ROYAL MORE TO SATRASTA -1030!)
  // ============================================================================
  // 3A) Khulna Medical Diagnostic & Dr. Sayedur Rahman Chambers (-860.0, -310.4)
  addCorridorCommercialBlock({
    cx: -860.0, cz: -310.4, rotY: -0.05, w: 19.5, d: 11.8, h: 16.5,
    wall: creamWall, band: darkConcreteMat,
    title: 'খুলনা মেডিকেল ডায়াগনস্টিক · ডাঃ এম.ডি. সায়েদুর রহমান',
    sub: 'বিশেষজ্ঞ চিকিৎসক চেম্বার ও ২৪/৭ ফার্মেসী · কেডিএ এভিনিউ',
    bg: '#0c4a6e',
  });

  // 3B) ENTERABLE কাচ্চি ঘর খুলনা (KACCHI GHOR) & পদ্মা ব্যাংক (PADMA BANK) (-889.0, -311.0)
  createEnterableShop({
    name: 'কাচ্চি ঘর খুলনা (KACCHI GHOR)',
    zoneLabel: 'SATRASTA MORE · GRAND KACCHI GHOR RESTAURANT',
    cx: -889.0, cz: -311.0, rotY: -0.03, w: 21.8, d: 13.6, h: 4.35, upperFloors: 3,
    wallMat: crispWhitePlaster, accentMat: brickWallMat, awningMat: tinGreenAwning, floorMat: kacchiGhorFloorMat,
    gfFasciaMat: blackDiagSlatMat, doorWidth: 4.0, hasGlassDoor: true,
    signTitle: 'কাচ্চি ঘর · KACCHI GHOR KHULNA',
    signSub: 'খাসির স্পেশাল বাসমতি কাচ্চি · চুইঝাল বিফ · বোরহানি · ফ্যামিলি ডাইনিং',
    signBg: '#18181b', signFg: '#ef4444', signAccent: '#facc15',
    upperSign: {
      title: 'PADMA BANK | পদ্মা ব্যাংক লিমিটেড',
      subtitle: 'TOGETHER IN EVERY STEP · KHULNA BRANCH',
      bg: '#f1f5f9', fg: '#334155', accent: '#7c3aed', border: '#94a3b8', width: 1024, height: 260,
    },
    customExterior(sG, _dG, { h, hw, hd, toWorld }) {
      box(sG, [3.8, 1.08, 0.62], [-hw + 1.95, h + 0.62, hd + 0.26], brickWallMat);
      box(sG, [3.8, 1.08, 0.62], [hw - 1.95, h + 0.62, hd + 0.26], brickWallMat);
      for (let i = 0; i < 7; i++) {
        addOutdoorACCondenser(sG, -5.4 + i * 1.8, h + 0.68, hd + 0.20);
      }
      for (const px of [-3.6, -2.0, -0.6, 2.8]) {
        cylinder(sG, 0.22, 0.16, 0.36, [px, 0.32, hd + 0.62], terracottaMat, 8);
        const wp = toWorld(px, hd + 0.62);
        tripoFoliage.add(TRIPO_HEDGE_URL, wp.x, 0.46, wp.z, 0.82, px * 1.7, {
          scaleXZ: 0.85,
          swayAmp: 0.018,
          castShadow: true,
        });
      }
    },
    buildInterior(intG, shopDyn, toWorld, { hw, hd, h }) {
      const steamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.30, roughness: 1.0 });
      box(intG, [10.4, 1.06, 1.02], [-1.2, 0.53, -hd + 1.75], emeraldWall);
      box(intG, [10.5, 0.08, 1.10], [-1.2, 1.08, -hd + 1.75], brassMat);
      for (const dx of [-4.6, -2.6, -0.6, 1.4]) {
        cylinder(intG, 0.46, 0.38, 0.56, [dx, 1.38, -hd + 1.75], redClothMat, 14);
        cylinder(intG, 0.48, 0.48, 0.08, [dx, 1.68, -hd + 1.75], copperMat, 14);
        cylinder(intG, 0.14, 0.14, 0.06, [dx, 1.75, -hd + 1.75], brassMat, 10);
        const st = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), steamMat);
        st.position.set(dx, 1.98, -hd + 1.75);
        intG.add(st);
      }
      box(intG, [2.1, 1.06, 0.88], [-7.8, 0.53, -hd + 1.75], darkWoodMat);
      box(intG, [2.4, 1.62, 0.85], [5.8, 0.81, -hd + 1.75], acWhiteMat);
      box(intG, [2.2, 1.02, 0.88], [5.8, 1.08, -hd + 1.75], glassMat, { castShadow: false });
      const kgMenu = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.95), new THREE.MeshStandardMaterial({
        map: makeMenuBoardTexture('কাচ্চি ঘর খুলনা · স্পেশাল মেনু', [
          'খাসির শাহী কাচ্চি বিরিয়ানি .......... ৪২০ টাকা',
          'খুলনার স্পেশাল চুইঝাল গরুর মাংস ...... ৩২০ টাকা',
          'বিফ তেহারি ও মোরগ পোলাও ............. ২৬০ টাকা',
          'স্পেশাল বোরহানি ও জর্দা ............. ৮০ টাকা',
        ], '#064e3b', '#fde047'),
      }));
      kgMenu.position.set(-1.2, 2.76, -hd + 0.34);
      intG.add(kgMenu);
      box(intG, [0.64, 0.88, 2.10], [hw - 0.62, 0.44, 0.2], porcelainMat);
      box(intG, [0.06, 0.98, 1.80], [hw - 0.34, 1.66, 0.2], mirrorSurfaceMat);
      for (const tx of [-7.0, -0.4, 6.2]) {
        for (const tz of [-2.4, 0.8, 4.0]) {
          addDetailedDiningBooth(intG, tx, tz, emeraldWall, toWorld, Math.PI - 0.03, 'কাচ্চি ঘর ডাইনিং টেবিল', 0.18);
        }
      }
      for (const cxCh of [-6.8, -0.4, 6.0]) addChandelier(intG, cxCh, h - 0.15, 0.8);
      for (const fx of [-5.2, 4.6]) {
        for (const fz of [-1.8, 3.6]) addSpinningFan(fx, h - 0.18, fz, shopDyn);
      }
    },
  });

  // 3C) Kacchi Ghor Party Center & Pharmacy Plaza (-919.5, -310.8)
  addCorridorCommercialBlock({
    cx: -919.5, cz: -310.8, rotY: -0.02, w: 19.0, d: 11.8, h: 13.8,
    wall: garibSandWall, band: brickWallMat,
    title: 'কাচ্চি ঘর পার্টি সেন্টার · আধুনিক চশমা ও ফার্মেসী',
    sub: 'KACCHI GHOR PARTY HALL & OPTICS · KDA AVENUE',
    bg: '#451a03',
  });

  // 3D) Sky-Blue 3-Story Salmas Beauty / Meem Departmental Store & Bonoful Fast Food (-948.5, -310.8)
  {
    const mCx = -948.5;
    const mCz = -310.8;
    const mW = 16.4;
    const mD = 11.6;
    const mH = 10.6;
    addOBB(mCx, mCz, mW, mD, -0.02, mH + 1.5);
    const mg = new THREE.Group();
    mg.position.set(mCx, 0, mCz);
    mg.rotation.y = -0.02;
    staticG.add(mg);
    const mdg = new THREE.Group();
    mdg.position.set(mCx, 0, mCz);
    mdg.rotation.y = -0.02;
    dynamicG.add(mdg);
    box(mg, [mW, mH, mD], [0, mH * 0.5, 0], meemSkyBlueWall, { uvScale: 2.6 });
    box(mg, [mW + 0.20, 0.52, mD + 0.20], [0, 0.26, 0], darkConcreteMat);
    for (const csx of [-1, 1]) {
      for (const csz of [-1, 1]) {
        box(mg, [0.44, mH, 0.44], [csx * (mW * 0.5 - 0.10), mH * 0.5, csz * (mD * 0.5 - 0.10)], darkConcreteMat);
      }
    }
    box(mg, [mW + 0.28, 0.26, mD + 0.28], [0, 3.8, 0], darkConcreteMat);
    box(mg, [mW + 0.28, 0.26, mD + 0.28], [0, 7.1, 0], darkConcreteMat);
    box(mg, [mW + 0.30, 0.78, mD + 0.30], [0, mH + 0.39, 0], darkConcreteMat);
    for (let bx = -5.4; bx <= 5.5; bx += 3.6) {
      box(mg, [3.0, 2.5, 0.10], [bx, 1.45, mD * 0.5 - 0.14], Math.abs(bx) < 2.0 ? glassMat : shutterMat, { castShadow: false });
      box(mg, [2.9, 1.55, 0.10], [bx, 5.45, mD * 0.5 + 0.03], winUnlitMat, { castShadow: false });
      box(mg, [3.1, 0.10, 0.36], [bx, 6.28, mD * 0.5 + 0.15], darkConcreteMat);
      box(mg, [2.9, 1.55, 0.10], [bx, 8.65, mD * 0.5 + 0.03], winUnlitMat, { castShadow: false });
      box(mg, [3.1, 0.10, 0.36], [bx, 9.48, mD * 0.5 + 0.15], darkConcreteMat);
    }
    // Side facade architectural windows & concrete chajja sunshades (zero blank box side!)
    for (const sgn of [-1, 1]) {
      for (let bz = -3.0; bz <= 3.1; bz += 3.0) {
        box(mg, [0.10, 1.50, 2.15], [sgn * (mW * 0.5 + 0.03), 5.45, bz], winUnlitMat, { castShadow: false });
        box(mg, [0.32, 0.10, 2.38], [sgn * (mW * 0.5 + 0.14), 6.26, bz], darkConcreteMat);
        box(mg, [0.10, 1.50, 2.15], [sgn * (mW * 0.5 + 0.03), 8.65, bz], winUnlitMat, { castShadow: false });
        box(mg, [0.32, 0.10, 2.38], [sgn * (mW * 0.5 + 0.14), 9.46, bz], darkConcreteMat);
      }
    }
    addSignBox(mdg, {
      title: 'মীম বিভাগীয় স্টোর · বনফুল ফাস্ট ফুড · সালমাস বিউটি',
      subtitle: 'MEEM DEPARTMENTAL STORE & BONOFUL · SATRASTA',
      bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047', width: 768,
    }, [0, 3.45, mD * 0.5 + 0.20], 0, 15.2, 0.98);
  }

  // 3E) 4-Story White-ACP & Sapphire Ribbon-Glass: Noor Kacchi + Bright Diagnostic + Maa Pharmacy (-985.5, -310.9) + Parked Ambulance!
  {
    const bCx = -985.5;
    const bCz = -310.9;
    const bW = 24.0;
    const bD = 12.0;
    const bH = 14.0;
    addOBB(bCx, bCz, bW, bD, -0.01, bH + 1.5);
    const bg = new THREE.Group();
    bg.position.set(bCx, 0, bCz);
    bg.rotation.y = -0.01;
    staticG.add(bg);
    const bdg = new THREE.Group();
    bdg.position.set(bCx, 0, bCz);
    bdg.rotation.y = -0.01;
    dynamicG.add(bdg);

    box(bg, [bW, bH, bD], [0, bH * 0.5, 0], crispWhitePlaster, { uvScale: 2.8 });
    for (const ry of [5.45, 8.75, 12.05]) {
      box(bg, [bW - 1.2, 1.48, 0.10], [0, ry, bD * 0.5 + 0.04], glassRibbonSapphire);
      box(bg, [bW + 0.22, 0.24, bD + 0.22], [0, ry - 0.95, 0], aluminumMat);
      for (let mx = -bW * 0.45; mx <= bW * 0.46; mx += 2.2) {
        box(bg, [0.07, 1.50, 0.14], [mx, ry, bD * 0.5 + 0.05], aluminumMat);
      }
    }
    for (let sx = -9.6; sx <= 9.7; sx += 3.2) {
      const isLobby = Math.abs(sx) < 1.8;
      box(bg, [2.78, 2.48, 0.10], [sx, 1.38, bD * 0.5 - 0.15], isLobby ? glassMat : shutterMat, { castShadow: false });
      const awn = box(bg, [3.05, 0.08, 1.15], [sx, 2.80, bD * 0.5 + 0.44], tinAwningMat);
      awn.rotation.x = 0.14;
    }
    addSignBox(bdg, {
      title: 'নূর কাচ্চি হাউজ',
      subtitle: 'এন্ড চাইনিজ রেস্টুরেন্ট · সাতরাস্তা',
      bg: '#e0f2fe', fg: '#1e3a8a', accent: '#b91c1c', border: '#38bdf8', width: 512,
    }, [-7.6, 3.55, bD * 0.5 + 0.22], 0, 7.2, 1.05);
    addSignBox(bdg, {
      title: 'ব্রাইট ডায়াগনস্টিক এন্ড কনসালটেশন সেন্টার',
      subtitle: 'ডাঃ মোহাম্মদ হাসান · ৭ ইসলামপুর রোড, সাতরাস্তা খুলনা',
      bg: '#f8fafc', fg: '#0f172a', accent: '#0284c7', border: '#cbd5e1', width: 768,
    }, [0.4, 3.55, bD * 0.5 + 0.22], 0, 8.6, 1.05);
    addSignBox(bdg, {
      title: 'মা ফার্মেসী',
      subtitle: 'দেশী-বিদেশী ঔষধ · ২৪ ঘণ্টা',
      bg: '#b91c1c', fg: '#ffffff', accent: '#fde047', width: 512,
    }, [8.4, 3.55, bD * 0.5 + 0.22], 0, 6.2, 1.02);
  }

  // 3F) ICONIC NORTH-NNE WEDGE BEHIND MONUMENT: বেঙ্গল এন্ড কোং (BENGAL & CO.) (CX - 1.5, -318.8)
  {
    const bx = CX - 1.5;
    const bz = -318.8;
    const bw = 17.8;
    const bd = 11.4;
    const bh = 10.6;
    const brot = 0.08;
    addOBB(bx, bz, bw, bd, brot, bh + 1.5);
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    bg.rotation.y = brot;
    staticG.add(bg);
    const bdg = new THREE.Group();
    bdg.position.set(bx, 0, bz);
    bdg.rotation.y = brot;
    dynamicG.add(bdg);

    box(bg, [bw - 0.5, bh, bd - 0.5], [0, bh * 0.5, 0], bengalDeepTrim, { uvScale: 2.8 });
    box(bg, [bw + 0.16, 0.85, bd + 0.16], [0, bh + 0.42, 0], bengalRoseWall);
    box(bg, [3.6, 1.45, 3.6], [bw * 0.5 - 1.8, bh + 0.72, bd * 0.5 - 1.8], bengalRoseWall);
    for (let cxP = -bw * 0.5; cxP <= bw * 0.5 + 0.05; cxP += bw / 5) {
      box(bg, [0.44, bh + 0.8, 0.48], [cxP, (bh + 0.8) * 0.5, bd * 0.5 - 0.12], bengalRoseWall);
    }
    for (let czP = -bd * 0.5; czP <= bd * 0.5 + 0.05; czP += bd / 3) {
      box(bg, [0.48, bh + 0.8, 0.44], [bw * 0.5 - 0.12, (bh + 0.8) * 0.5, czP], bengalRoseWall);
      box(bg, [0.48, bh + 0.8, 0.44], [-bw * 0.5 + 0.12, (bh + 0.8) * 0.5, czP], bengalRoseWall);
    }
    for (const fy of [3.65, 7.10, bh]) {
      box(bg, [bw + 0.24, 0.36, bd + 0.24], [0, fy, 0], bengalRoseWall);
    }
    const bayW = bw / 5;
    for (let i = 0; i < 5; i++) {
      const lx = -bw * 0.5 + (i + 0.5) * bayW;
      box(bg, [bayW - 0.58, 2.55, 0.10], [lx, 1.42, bd * 0.5 - 0.26], shutterMat, { castShadow: false });
      box(bg, [bayW - 0.68, 1.58, 0.10], [lx, 5.42, bd * 0.5 - 0.22], winUnlitMat, { castShadow: false });
      box(bg, [bayW - 0.68, 1.58, 0.10], [lx, 8.85, bd * 0.5 - 0.22], winUnlitMat, { castShadow: false });
    }
    addSignBox(bdg, {
      title: 'বেঙ্গল এন্ড কোং · BENGAL & CO.',
      subtitle: 'সাতরাস্তা মোড় · খুলনা (স্থাপিত ঐতিহ্যবাহী প্রতিষ্ঠান)',
      bg: '#691b26', fg: '#fde047', accent: '#ffffff', border: '#d97706', width: 768,
    }, [1.6, 3.35, bd * 0.5 + 0.16], 0, 11.4, 0.96);
    addSignBox(bdg, {
      title: 'বেঙ্গল এন্ড কোং',
      subtitle: 'BENGAL & CO. · KHULNA',
      bg: '#691b26', fg: '#fde047', accent: '#ffffff', border: '#d97706', width: 512,
    }, [bw * 0.5 + 0.16, 3.35, 1.8], Math.PI * 0.5, 5.8, 0.94);
  }

  // ============================================================================
  // 4) SOUTH KDA AVENUE CORRIDOR (EAST -> WEST FROM ROYAL MORE TO SATRASTA -1030!)
  // ============================================================================
  // 4A) ENTERABLE স্টার কাবাব এন্ড রেস্টুরেন্ট (STAR KABAB & RESTAURANT) + MOJO + গ্রীন লাইন (-864.5, -273.3)
  createEnterableShop({
    name: 'স্টার কাবাব এন্ড রেস্টুরেন্ট (STAR KABAB)',
    zoneLabel: 'SATRASTA MORE · STAR KABAB & RESTAURANT',
    cx: -864.5, cz: -273.3, rotY: Math.PI - 0.05, w: 19.2, d: 11.6, h: 3.95, upperFloors: 1,
    wallMat: crispWhitePlaster, accentMat: modernSlate, awningMat: tinAwningMat, floorMat: tileFloorMat,
    doorWidth: 4.2, hasGlassDoor: false,
    signTitle: 'স্টার কাবাব এন্ড রেস্টুরেন্ট · গ্রীন লাইন পরিবহন',
    signSub: 'STAR KABAB & RESTAURANT · GREEN LINE PARIBAHAN · ENA · ROBI EXPRESS',
    signBg: '#f8fafc', signFg: '#991b1b', signAccent: '#065f46',
    upperSign: {
      title: 'খুলনা গার্ডেন আবাসিক · স্টার কাবাব ফ্যামিলি ডাইনিং',
      subtitle: '২য় তলা এসি ডাইনিং হল · কেডিএ এভিনিউ খুলনা',
      bg: '#1c1917', fg: '#f59e0b', accent: '#ef4444', width: 768,
    },
    rooftopSign: {
      title: 'MOJO  ★  STAR KABAB & RESTAURANT  ★  MOJO',
      subtitle: 'শিক কাবাব · গ্রিল চিকেন · নান রুটি · ফালুদা · কাচ্চি বিরিয়ানি',
      bg: '#f1f5f9', fg: '#0f172a', accent: '#dc2626', border: '#dc2626', width: 1024, height: 260, align: 'center',
    },
    buildInterior(intG, shopDyn, toWorld, { hd, h }) {
      box(intG, [3.8, 0.96, 0.96], [-2.8, 0.48, hd - 1.55], steelDark);
      box(intG, [3.5, 0.08, 0.70], [-2.8, 0.98, hd - 1.55], emberGlowMat, { castShadow: false });
      for (let kx = -4.2; kx <= -1.4; kx += 0.36) {
        rodBetween(intG, [kx, 1.08, hd - 1.98], [kx, 1.08, hd - 1.12], 0.014, chromeMat, 5);
        cylinder(intG, 0.048, 0.048, 0.46, [kx, 1.08, hd - 1.55], meatSkewMat, 6);
      }
      box(intG, [4.0, 0.52, 1.10], [-2.8, 2.42, hd - 1.55], chromeMat);
      cylinder(intG, 0.22, 0.14, 0.78, [0.8, 1.48, hd - 1.55], meatSkewMat, 10);
      cylinder(intG, 0.58, 0.64, 0.98, [3.4, 0.49, -hd + 1.40], copperMat, 12);
      cylinder(intG, 0.34, 0.34, 0.06, [3.4, 1.00, -hd + 1.40], emberGlowMat, 10);
      for (const tx of [-4.2, 3.2]) {
        for (const tz of [-1.8, 1.0]) {
          addDetailedDiningBooth(intG, tx, tz, redClothMat, toWorld, -0.05, 'স্টার কাবাব ডাইনিং টেবিল', 0.18);
        }
      }
      addChandelier(intG, 0, h - 0.15, -0.5);
      addSpinningFan(-2.8, h - 0.18, -0.4, shopDyn);
      addSpinningFan(2.8, h - 0.18, -0.4, shopDyn);
    },
  });

  // 4B) Tata Motors (Nitol Motors) & Game Zone (-894.0, -273.5)
  addCorridorCommercialBlock({
    cx: -894.0, cz: -273.5, rotY: Math.PI - 0.02, w: 18.5, d: 11.4, h: 13.4,
    wall: creamWall, band: modernSlate,
    title: 'টাটা মোটরস (নিটল মোটরস লিঃ) · লাঞ্চপট · গেম জোন',
    sub: 'TATA MOTORS COMMERCIAL VEHICLES · KDA AVENUE',
    bg: '#1e3a8a',
  });

  // 4C) Soudia Paribahan & Skin Rejuvenation (-923.0, -273.6)
  addCorridorCommercialBlock({
    cx: -923.0, cz: -273.6, rotY: Math.PI - 0.01, w: 19.0, d: 11.4, h: 11.5,
    wall: crispWhitePlaster, band: darkConcreteMat,
    title: 'সৌদিয়া পরিবহন · SKIN REJUVENATION (ডাঃ আরিফা বেগম)',
    sub: 'SOUDIA COACH SERVICE · খুলনা ⇄ চট্টগ্রাম · কক্সবাজার · ঢাকা',
    bg: '#dc2626',
  });

  // 4D) 3-Story Dark-Glass & Exposed-Brick + Draped Green Shade Tarp: হানিফ এন্টারপ্রাইজ & JEDDAH EXPRESS (-954.0, -273.7)
  {
    const hx = -954.0;
    const hz = -273.7;
    const hwB = 20.5;
    const hdB = 11.4;
    const hhB = 10.6;
    const hRot = Math.PI - 0.01;
    addOBB(hx, hz, hwB, hdB, hRot, hhB + 1.5);
    const hg = new THREE.Group();
    hg.position.set(hx, 0, hz);
    hg.rotation.y = hRot;
    staticG.add(hg);
    const hdg = new THREE.Group();
    hdg.position.set(hx, 0, hz);
    hdg.rotation.y = hRot;
    dynamicG.add(hdg);

    box(hg, [hwB * 0.68, hhB, hdB], [-hwB * 0.16, hhB * 0.5, 0], modernSlate, { uvScale: 2.6 });
    box(hg, [hwB * 0.32, hhB, hdB], [hwB * 0.34, hhB * 0.5, 0], brickWallMat, { uvScale: 2.4 });
    box(hg, [hwB + 0.24, 0.52, hdB + 0.24], [0, 0.26, 0], darkConcreteMat);
    box(hg, [hwB + 0.28, 0.26, hdB + 0.28], [0, 7.1, 0], darkConcreteMat);
    box(hg, [hwB + 0.30, 0.72, hdB + 0.30], [0, hhB + 0.36, 0], darkConcreteMat);
    box(hg, [hwB * 0.64, 2.35, 0.10], [-hwB * 0.16, 5.45, hdB * 0.5 + 0.04], glassDarkSmoke);
    box(hg, [hwB * 0.64, 2.35, 0.10], [-hwB * 0.16, 8.65, hdB * 0.5 + 0.04], glassDarkSmoke);
    for (let mx = -hwB * 0.45; mx <= hwB * 0.14; mx += 2.1) {
      box(hg, [0.08, 6.2, 0.14], [mx, 7.05, hdB * 0.5 + 0.06], aluminumMat);
    }
    // Side facade architectural windows & concrete sunshades on East/West brick & slate ends
    for (const sideSgn of [-1, 1]) {
      for (const fy of [5.45, 8.65]) {
        for (let bz = -3.0; bz <= 3.1; bz += 3.0) {
          box(hg, [0.10, 1.50, 2.05], [sideSgn * (hwB * 0.5 + 0.03), fy, bz], winUnlitMat, { castShadow: false });
          box(hg, [0.32, 0.10, 2.28], [sideSgn * (hwB * 0.5 + 0.14), fy + 0.80, bz], darkConcreteMat);
        }
      }
    }
    box(hg, [hwB + 0.2, 0.16, 1.15], [0, 3.85, hdB * 0.5 + 0.55], darkConcreteMat);
    rodBetween(hg, [-hwB * 0.48, 4.75, hdB * 0.5 + 1.08], [hwB * 0.48, 4.75, hdB * 0.5 + 1.08], 0.022, aluminumMat, 6);
    rodBetween(hg, [-0.8, 0.2, hdB * 0.5 + 0.95], [1.4, 3.85, hdB * 0.5 + 0.95], 0.09, maroonWall, 6);
    const tarp = box(hg, [5.6, 1.95, 0.08], [hwB * 0.33, 5.25, hdB * 0.5 + 0.98], greenTarpMat);
    tarp.rotation.x = -0.12;
    tarp.rotation.z = 0.04;
    for (const lx of [-6.4, 0.2, 6.4]) {
      box(hg, [4.8, 2.5, 0.10], [lx, 1.38, hdB * 0.5 - 0.16], glassMat, { castShadow: false });
    }
    addSignBox(hdg, {
      title: 'JEDDAH EXPRESS · জেদ্দা এক্সপ্রেস',
      subtitle: 'খুলনা ⇄ ঢাকা · বেনাপোল এসি/নন-এসি কাউন্টার',
      bg: '#dc2626', fg: '#ffffff', accent: '#fde047', width: 640,
    }, [-4.6, 3.32, hdB * 0.5 + 0.24], 0, 9.2, 0.92);
    addSignBox(hdg, {
      title: 'হানিফ এন্টারপ্রাইজ · HANIF ENTERPRISE',
      subtitle: 'সাতরাস্তা কাউন্টার · খুলনা ⇄ ঢাকা (পদ্মা সেতু)',
      bg: '#b91c1c', fg: '#ffffff', accent: '#fef08a', width: 640,
    }, [5.0, 3.32, hdB * 0.5 + 0.24], 0, 9.2, 0.92);
  }

  // 4E) Food Corner & Travels (-979.0, -273.8)
  addCorridorCommercialBlock({
    cx: -979.0, cz: -273.8, rotY: Math.PI, w: 16.5, d: 11.2, h: 13.8,
    wall: garibSandWall, band: darkConcreteMat,
    title: 'ফুড ভিলেজ · সাতরাস্তা ট্রাভেলস এন্ড ট্যুরস',
    sub: 'এয়ার টিকেট · ভিসা প্রসেসিং · কফি ও ফাস্ট ফুড · খুলনা',
    bg: '#0f172a',
  });

  // 4F) ENTERABLE SE CORNER: শামীম হোটেল · Trust Bank | ট্রাস্ট ব্যাংক লিমিটেড · ডিফেন্স ডেন্টাল কেয়ার (-1000.6, -273.8)
  createEnterableShop({
    name: 'শামীম হোটেল (SHAMIM HOTEL)',
    zoneLabel: 'SATRASTA MORE · SHAMIM HOTEL & RESTAURANT',
    cx: -1000.6, cz: -273.8, rotY: Math.PI, w: 14.6, d: 11.2, h: 3.9, upperFloors: 3,
    wallMat: crispWhitePlaster, accentMat: darkConcreteMat, awningMat: tinGreenAwning, floorMat: tileFloorMat,
    doorWidth: 5.8, hasGlassDoor: false,
    signTitle: 'শামীম হোটেল · SHAMIM HOTEL',
    signSub: 'গরম ভাত · দেশী মাছ-মাংস · ভর্তা · পরোটা ও ডাল · সাতরাস্তা মোড়',
    signBg: '#991b1b', signFg: '#fde047', signAccent: '#ffffff',
    upperSign: {
      title: 'Trust Bank | ট্রাস্ট ব্যাংক লিমিটেড',
      subtitle: 'A Bank for Financial Inclusion · Khulna Branch',
      bg: '#3f8f29', fg: '#ffffff', accent: '#dcfce7', border: '#86efac', width: 1024, height: 280,
    },
    customExterior(sG, dG, { w, h, hw, hd }) {
      addSignBox(dG, {
        title: 'ডিফেন্স ডেন্টাল কেয়ার · Defence Dental Care',
        subtitle: 'ডেন্টিস্ট: মোঃ রাসেল পারভেজ · ইসলামপুর রোড ও সাতরাস্তা মোড়, খুলনা',
        bg: '#14532d', fg: '#e2e8f0', accent: '#86efac', width: 768,
      }, [0, h + 4.35, hd + 0.22], 0, w - 0.8, 1.05);
      cylinder(sG, 0.28, 0.28, 0.88, [1.9, 0.60, hd + 0.55], blueDrumMat, 12);
      for (const lx of [2.75, 3.25]) {
        cylinder(sG, 0.19, 0.19, 0.72, [lx, 0.52, hd + 0.72], lpgRedMat, 10);
        cylinder(sG, 0.09, 0.09, 0.14, [lx, 0.92, hd + 0.72], lpgRedMat, 8);
      }
      box(sG, [0.22, 9.2, 0.12], [-hw + 1.1, h + 4.8, hd + 0.05], darkConcreteMat);
      box(sG, [0.22, 9.2, 0.12], [-hw + 1.6, h + 4.8, hd + 0.05], darkConcreteMat);
    },
    buildInterior(intG, shopDyn, toWorld, { hd, h }) {
      box(intG, [4.2, 0.98, 0.92], [-2.2, 0.49, hd - 1.35], chromeMat);
      box(intG, [4.0, 0.62, 0.84], [-2.2, 1.28, hd - 1.35], glassMat, { castShadow: false });
      for (let i = 0; i < 5; i++) {
        cylinder(intG, 0.22, 0.18, 0.20, [-3.6 + i * 0.72, 1.06, hd - 1.35], chromeMat, 10);
      }
      for (const tx of [-3.4, 2.8]) {
        for (const tz of [-2.0, 0.8]) {
          addDetailedDiningBooth(intG, tx, tz, emeraldWall, toWorld, 0, 'শামীম হোটেল ডাইনিং টেবিল', 0.18);
        }
      }
      addSpinningFan(-2.2, h - 0.18, -0.5, shopDyn);
      addSpinningFan(2.2, h - 0.18, -0.5, shopDyn);
    },
  });

  // ============================================================================
  // 5) WEST / SW / NW SATRASTA MORE (-1030 -> -1145):
  //    - SW Corner: ENTERABLE আল-মদিনা বেকারী · pepsi · ভাইরাল মাল্টা চা ও বিল্লাল ভাইয়ের চা
  //    - NW Corner: 6F গরীব নেওয়াজ ক্লিনিক · মেসার্স শামীম ড্রাগ স্টোর
  //    - NW Mid: WALKABLE 5F শিমলা প্লাজা · কাচ্চি ভাই (3rd & 4th Floor VIP Halls)
  //    - West Blocks: পূবালী ব্যাংক, দুলাভাই হোটেল & Radial Throat Skyline Enclosure!
  // ============================================================================
  createEnterableShop({
    name: 'সাতরাস্তার ভাইরাল মাল্টা চা · বিল্লাল ভাই ও আল-মদিনা কর্নার',
    zoneLabel: 'SATRASTA MORE · BILLAL BHAI & VIRAL MALTA TEA HOUSE',
    cx: CX - 32.5, cz: -274.2, rotY: Math.PI, w: 18.0, d: 12.2, h: 3.85, upperFloors: 1,
    wallMat: alMadinaMintWall, accentMat: darkConcreteMat, awningMat: tinAwningMat, floorMat: luxuryMarbleMat,
    doorWidth: 6.6, hasGlassDoor: false,
    signTitle: 'আল-মদিনা বেকারী এন্ড চাইনিজ রেস্তোরাঁ  ·  pepsi',
    signSub: 'ইউনুস টি স্টল · বিল্লাল ভাইয়ের স্পেশাল মালাই ও ভাইরাল মাল্টা চা · ২৪ ঘণ্টা খোলা',
    signBg: '#1d4ed8', signFg: '#ffffff', signAccent: '#fde047',
    upperSign: {
      title: 'Knowledge Point  ·  PTE COMPUTER',
      subtitle: 'সাতরাস্তা মোড় · ইকবালনগর মেইন রোড কর্নার, খুলনা',
      bg: '#3f3f46', fg: '#e4e4e7', accent: '#facc15', width: 768,
    },
    customExterior(sG, dG, { hw, hd, h }) {
      box(sG, [16.8, 0.14, 0.92], [0, h + 0.08, hd + 0.44], darkConcreteMat);
      rodBetween(sG, [-8.2, h + 0.92, hd + 0.86], [8.2, h + 0.92, hd + 0.86], 0.02, steelDark, 6);
      for (let rx = -8.0; rx <= 8.1; rx += 1.0) {
        rodBetween(sG, [rx, h + 0.14, hd + 0.86], [rx, h + 0.92, hd + 0.86], 0.014, steelDark, 4);
      }
      addSignBox(dG, {
        title: 'ভাইরাল মাল্টা চা · বিল্লাল ভাই ও ইউনুস টি স্টল',
        subtitle: 'নগদ উদ্যোক্তা পয়েন্ট · মালাই চা · শাহী মিষ্টি পান',
        bg: '#b91c1c', fg: '#ffffff', accent: '#fde047', width: 640,
      }, [-hw - 0.16, 3.18, 2.2], -Math.PI * 0.5, 6.8, 0.96);
    },
    buildInterior(intG, shopDyn, toWorld, { hw, hd, h }) {
      const shopRotY = Math.PI;
      const steamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, roughness: 1.0 });
      const bananaMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.58 });
      const woodPanelMat = new THREE.MeshStandardMaterial({ color: 0x6b3f20, roughness: 0.58 });

      cylinder(intG, 0.20, 0.20, 6.5, [0, 2.72, hd - 0.22], steelDark, 10);
      for (let bx = -2.8; bx <= 2.9; bx += 1.12) {
        cylinder(intG, 0.008, 0.008, 0.30, [bx, 2.64, hd + 0.10], steelDark, 5);
        const eBulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), uplightGold);
        eBulb.position.set(bx, 2.48, hd + 0.10);
        shopDyn.add(eBulb);
      }

      const teaZ = hd - 1.85;
      box(intG, [3.2, 1.02, 1.10], [-hw + 2.2, 0.51, teaZ], emeraldWall);
      box(intG, [3.28, 0.08, 1.16], [-hw + 2.2, 1.04, teaZ], chromeMat);
      box(intG, [1.72, 0.14, 0.62], [-hw + 1.72, 1.14, teaZ], steelDark);
      for (let ki = 0; ki < 3; ki++) {
        const kx = -hw + 1.15 + ki * 0.58;
        const kMat = ki === 1 ? brassMat : copperMat;
        cylinder(intG, 0.14, 0.16, 0.04, [kx, 1.23, teaZ], emberGlowMat, 10);
        cylinder(intG, 0.15, 0.21, 0.34, [kx, 1.42, teaZ], kMat, 12);
        cylinder(intG, 0.09, 0.11, 0.06, [kx, 1.61, teaZ], chromeMat, 10);
        const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), steamMat);
        s1.position.set(kx, 1.84, teaZ);
        intG.add(s1);
      }
      rodBetween(intG, [-hw + 3.3, 2.75, teaZ + 0.42], [-hw + 3.3, 2.15, teaZ + 0.42], 0.015, steelDark, 5);
      for (let bi = 0; bi < 7; bi++) {
        const ba = (bi / 7) * Math.PI * 2;
        const ban = cylinder(intG, 0.028, 0.022, 0.22, [-hw + 3.3 + Math.cos(ba) * 0.08, 2.04, teaZ + 0.42 + Math.sin(ba) * 0.08], bananaMat, 6);
        ban.rotation.z = Math.cos(ba) * 0.42;
        intG.add(ban);
      }
      box(intG, [0.76, 1.82, 2.45], [-hw + 0.65, 0.91, teaZ - 1.95], chromeMat);
      box(intG, [0.68, 0.96, 2.35], [-hw + 0.68, 1.40, teaZ - 1.95], glassMat, { castShadow: false });

      const panX = hw - 1.45;
      const panZ = hd - 1.25;
      box(intG, [1.72, 0.98, 1.32], [panX, 0.49, panZ], woodPanelMat);
      box(intG, [1.78, 0.07, 1.38], [panX, 1.01, panZ], chromeMat);
      box(intG, [1.62, 0.76, 0.96], [panX, 1.42, panZ + 0.12], glassMat, { castShadow: false });
      for (let bx = -0.50; bx <= 0.52; bx += 0.34) {
        cylinder(intG, 0.115, 0.135, 0.22, [panX + bx, 1.14, panZ + 0.24], panGreenMat, 8);
      }
      box(intG, [0.58, 0.48, 0.58], [panX, 0.24, panZ - 1.05], darkWoodMat);
      const swPan = toWorld(panX, panZ - 1.05);
      seats.push({ seatX: swPan.x, seatZ: swPan.z, seatY: 0.52, yaw: shopRotY, fy: 0.18, label: 'শাহী মিষ্টি পান স্টলের আসন' });

      for (const tz of [1.4, -1.4, -4.0]) {
        for (const sgn of [-1, 1]) {
          addDetailedDiningBooth(intG, sgn * 3.8, tz, emeraldWall, toWorld, shopRotY + Math.PI, 'বিল্লাল ভাই ও মাল্টা চায়ের আড্ডা বুথ', 0.18);
        }
      }
      box(intG, [2.10, 1.22, 0.09], [0, 2.72, -hd + 0.34], steelDark);
      const tvPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.08), tvScreenMat);
      tvPlane.position.set(0, 2.72, -hd + 0.40);
      intG.add(tvPlane);
      const menu = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.48), new THREE.MeshStandardMaterial({
        map: makeMenuBoardTexture('সাতরাস্তার ভাইরাল মাল্টা ও মালাই চা', [
          '১. স্পেশাল ভাইরাল মাল্টা চা ..... ২০ টাকা',
          '২. বিল্লাল ভাইয়ের মালাই চা ....... ২৫ টাকা',
          '৩. আল-মদিনা বেকারি বাটার বান .... ৪০ টাকা',
          '৪. শাহী মিষ্টি পান ............... ৩০ টাকা',
        ], '#064e3b', '#fde047'),
      }));
      menu.position.set(0, 1.28, -hd + 0.34);
      intG.add(menu);
      for (const lz of [2.8, -0.8, -4.0]) addSpinningFan(0, h - 0.18, lz, shopDyn);
    },
  });

  // 6-Story Sandstone Cantilevered-Balcony Garib Newaz Clinic & Shamim Drug Store (CX - 31.5, -310.0)
  {
    const gx = CX - 31.5;
    const gz = -310.0;
    const gw = 18.4;
    const gd = 11.8;
    const gfH = 3.9;
    const flH = 3.05;
    const floors = 6;
    const totalH = gfH + (floors - 1) * flH;
    addOBB(gx, gz, gw, gd, 0, totalH + 2.0);
    const gg = new THREE.Group();
    gg.position.set(gx, 0, gz);
    staticG.add(gg);
    const gdg = new THREE.Group();
    gdg.position.set(gx, 0, gz);
    dynamicG.add(gdg);

    box(gg, [gw, totalH, gd], [0, totalH * 0.5, 0], garibSandWall, { uvScale: 3.2 });
    box(gg, [gw + 0.24, 0.24, gd + 0.24], [0, gfH, 0], darkConcreteMat);
    box(gg, [gw + 0.28, 0.85, gd + 0.28], [0, totalH + 0.42, 0], garibSandWall);
    for (let sx = -6.4; sx <= 6.5; sx += 3.2) {
      box(gg, [2.7, 2.5, 0.10], [sx, 1.38, gd * 0.5 - 0.16], Math.abs(sx) < 2.0 ? glassMat : shutterMat, { castShadow: false });
      const awn = box(gg, [3.0, 0.08, 1.15], [sx, 2.78, gd * 0.5 + 0.44], tinAwningMat);
      awn.rotation.x = 0.14;
    }
    const rnd = seeded(8821);
    for (let f = 1; f < floors; f++) {
      const fy = gfH + (f - 1) * flH;
      box(gg, [gw + 0.18, 0.16, gd + 0.18], [0, fy + flH, 0], darkConcreteMat);
      for (const bx of [-6.0, -2.0, 2.0, 6.0]) {
        box(gg, [3.05, 0.18, 1.18], [bx, fy + 0.10, gd * 0.5 + 0.56], garibSandWall);
        box(gg, [3.05, 0.96, 0.18], [bx, fy + 0.62, gd * 0.5 + 1.06], garibSandWall);
        box(gg, [0.16, 0.96, 1.12], [bx - 1.44, fy + 0.62, gd * 0.5 + 0.56], garibSandWall);
        box(gg, [0.16, 0.96, 1.12], [bx + 1.44, fy + 0.62, gd * 0.5 + 0.56], garibSandWall);
        const lit = rnd() > 0.64;
        box(lit ? gdg : gg, [2.15, 1.56, 0.10], [bx, fy + 1.55, gd * 0.5 + 0.02], lit ? winLitMat : winUnlitMat, { castShadow: false });
      }
      for (const bzOff of [-3.0, 2.8]) {
        box(gg, [1.15, 0.18, 3.1], [gw * 0.5 + 0.54, fy + 0.10, bzOff], garibSandWall);
        box(gg, [0.18, 0.96, 3.1], [gw * 0.5 + 1.04, fy + 0.62, bzOff], garibSandWall);
        box(gg, [0.10, 1.52, 2.05], [gw * 0.5 + 0.02, fy + 1.55, bzOff], winUnlitMat, { castShadow: false });
      }
    }
    cylinder(gg, 0.12, 0.24, 4.6, [6.2, totalH + 2.3, 3.2], aluminumMat, 6);
    const dish = cylinder(gg, 0.62, 0.42, 0.22, [6.5, totalH + 3.1, 3.5], acWhiteMat, 12);
    dish.rotation.z = Math.PI * 0.45;
    addSignBox(gdg, {
      title: 'গরীব নেওয়াজ ক্লিনিক ডায়াগনস্টিক লিঃ · শামীম ড্রাগ স্টোর',
      subtitle: 'খুলনা কোলন-রেকটাম রিসার্চ সেন্টার · সাতরাস্তা মোড়, খুলনা',
      bg: '#1e3a8a', fg: '#ffffff', accent: '#bae6fd', width: 896,
    }, [0, 3.45, gd * 0.5 + 0.22], 0, 15.8, 1.04);
  }

  // WALKABLE 5-STORY SHIMLA PLAZA · KACCHI BHAI (CX - 53.5, -310.2)
  {
    const KCX = CX - 53.5;
    const KCZ = -310.2;
    const KW = 17.6;
    const KD = 13.0;
    const hw = KW * 0.5;
    const hd = KD * 0.5;
    const FL_H = 3.50;
    const Y0 = 0.18;
    const floorYs = [Y0, Y0 + FL_H, Y0 + FL_H * 2, Y0 + FL_H * 3, Y0 + FL_H * 4];
    const toWorld = (lx, lz) => ({ x: KCX + lx, z: KCZ + lz });

    const plazaStatic = new THREE.Group();
    plazaStatic.position.set(KCX, 0, KCZ);
    staticG.add(plazaStatic);
    const plazaDyn = new THREE.Group();
    plazaDyn.position.set(KCX, 0, KCZ);
    dynamicG.add(plazaDyn);

    box(plazaStatic, [KW + 1.2, 0.16, 2.2], [0, 0.08, hd + 1.1], graniteMat, { castShadow: false });
    addWalkableSlab(KCX, KCZ + hd + 1.1, KW + 1.2, 2.4, 0, 0.16);

    const STAIR_X0 = 5.45;
    for (let fl = 0; fl < 4; fl++) {
      const fy = floorYs[fl];
      const fTop = fy + FL_H;
      const isKacchiFloor = (fl === 2 || fl === 3);

      const mainW = STAIR_X0 - (-hw);
      const mainCx = (-hw + STAIR_X0) * 0.5;
      box(plazaStatic, [mainW, 0.24, KD], [mainCx, fy - 0.12, 0], isKacchiFloor ? luxuryMarbleMat : tileFloorMat);
      addWalkableSlab(KCX + mainCx, KCZ, mainW, KD, 0, fy);

      const stW = hw - STAIR_X0;
      const stCx = (STAIR_X0 + hw) * 0.5;
      box(plazaStatic, [stW, 0.24, 4.4], [stCx, fy - 0.12, hd - 2.2], tileFloorMat);
      addWalkableSlab(KCX + stCx, KCZ + hd - 2.2, stW, 4.4, 0, fy);
      box(plazaStatic, [stW, 0.24, 2.8], [stCx, fy - 0.12, -hd + 1.4], tileFloorMat);
      addWalkableSlab(KCX + stCx, KCZ - hd + 1.4, stW, 2.8, 0, fy);
      if (fl === 0) {
        box(plazaStatic, [stW, 0.24, KD], [stCx, fy - 0.12, 0], tileFloorMat);
        addWalkableSlab(KCX + stCx, KCZ, stW, KD, 0, fy);
      }

      const wallM = isKacchiFloor ? crispWhitePlaster : modernSlate;
      box(plazaStatic, [0.30, FL_H, KD], [-hw + 0.15, fy + FL_H * 0.5, 0], wallM);
      addOBB(KCX - hw + 0.15, KCZ, 0.30, KD, 0, fTop, fy - 0.2);
      box(plazaStatic, [0.30, FL_H, KD], [hw - 0.15, fy + FL_H * 0.5, 0], wallM);
      addOBB(KCX + hw - 0.15, KCZ, 0.30, KD, 0, fTop, fy - 0.2);
      box(plazaStatic, [KW, FL_H, 0.30], [0, fy + FL_H * 0.5, -hd + 0.15], wallM);
      addOBB(KCX, KCZ - hd + 0.15, KW, 0.30, 0, fTop, fy - 0.2);

      if (fl === 0) {
        box(plazaStatic, [12.8, 0.95, 0.28], [-2.4, fy + 0.475, hd - 0.14], modernSlate);
        addOBB(KCX - 2.4, KCZ + hd - 0.14, 12.8, 0.28, 0, fTop, fy - 0.2);
        box(plazaStatic, [12.6, FL_H - 1.15, 0.10], [-2.4, fy + 0.95 + (FL_H - 1.15) * 0.5, hd - 0.12], glassMat, { castShadow: false });
        box(plazaStatic, [4.6, 0.75, 0.30], [6.5, fy + FL_H - 0.375, hd - 0.14], maroonWall);
        addSignBox(plazaDyn, {
          title: '↑ কাচ্চি ভাই · ৩য় ও ৪র্থ তলা',
          subtitle: 'সিঁড়ি দিয়ে উপরে উঠুন · SHIMLA PLAZA',
          bg: '#691b20', accent: '#fde047', width: 512,
        }, [6.4, fy + 3.05, hd + 0.22], 0, 4.4, 0.85);
      } else {
        box(plazaStatic, [KW, 0.72, 0.24], [0, fy + 0.36, hd - 0.12], isKacchiFloor ? maroonWall : modernSlate);
        box(plazaStatic, [KW - 0.4, FL_H - 0.92, 0.10], [0, fy + 0.72 + (FL_H - 0.92) * 0.5, hd - 0.12], isKacchiFloor ? glassMat : glassDarkSmoke, { castShadow: false });
        for (let mx = -hw + 2.2; mx <= hw - 2.0; mx += 2.6) {
          box(plazaStatic, [0.10, FL_H, 0.15], [mx, fy + FL_H * 0.5, hd - 0.10], isKacchiFloor ? brassMat : aluminumMat);
        }
        addOBB(KCX, KCZ + hd - 0.12, KW, 0.28, 0, fTop, fy - 0.2);
      }

      if (fl < 3) {
        const zStart = 2.0;
        const zEnd = -3.7;
        const steps = 14;
        const stepDepth = Math.abs(zStart - zEnd) / steps;
        const stepRise = FL_H / steps;
        for (let s = 0; s < steps; s++) {
          const sy = fy + (s + 0.5) * stepRise;
          const sz = zStart - (s + 0.5) * stepDepth;
          box(plazaStatic, [2.75, stepRise + 0.06, stepDepth + 0.04], [STAIR_X0 + 1.48, sy, sz], luxuryMarbleMat);
        }
        rodBetween(plazaStatic, [STAIR_X0 + 0.10, fy + 0.95, zStart], [STAIR_X0 + 0.10, fTop + 0.95, zEnd], 0.04, brassMat, 6);
        stairRamps.push({
          xMin: KCX + STAIR_X0 - 0.1,
          xMax: KCX + hw - 0.15,
          zStart: KCZ + zStart,
          zEnd: KCZ + zEnd,
          yStart: fy,
          yEnd: fTop,
        });
      }

      if (isKacchiFloor) {
        box(plazaStatic, [0.22, FL_H, 8.4], [STAIR_X0, fy + FL_H * 0.5, -2.0], maroonWall);
        addOBB(KCX + STAIR_X0, KCZ - 2.0, 0.22, 8.4, 0, fTop, fy - 0.2);
      }

      shopZones.push({
        cx: KCX, cz: KCZ, hx: hw, hz: hd, cos: 1, sin: 0,
        minY: fy - 0.3, maxY: fTop - 0.1,
        label: fl === 3 ? 'KACCHI BHAI · ৪র্থ তলা VIP ডাইনিং (SHIMLA PLAZA)'
          : fl === 2 ? 'KACCHI BHAI · ৩য় তলা মেইন ডাইনিং (SHIMLA PLAZA)'
            : fl === 1 ? 'SHIMLA PLAZA · ২য় তলা সিঁড়ি (↑ কাচ্চি ভাই)'
              : 'SHIMLA PLAZA · গ্রাউন্ড লবি (↑ ৩য়-৪র্থ তলায় কাচ্চি ভাই)',
      });
    }

    const roofY = floorYs[4];
    box(plazaStatic, [KW + 0.5, 0.32, KD + 0.5], [0, roofY, 0], crispWhitePlaster);
    box(plazaStatic, [KW + 0.5, 1.05, 0.28], [0, roofY + 0.60, hd + 0.14], maroonWall);
    addSignBox(plazaDyn, {
      title: 'কাচ্চি ভাই · KACCHI BHAI (৩য় ও ৪র্থ তলা)',
      subtitle: 'শিমলা প্লাজা · বাসমতি মাটন কাচ্চি · বোরহানি · ফিরনি · ১২ কেডিএ এভিনিউ',
      bg: '#691b20', fg: '#ffffff', accent: '#fde047', border: '#d97706', width: 896,
    }, [0, floorYs[3] + 0.12, hd + 0.26], 0, 14.8, 1.48);
    addSignBox(plazaDyn, {
      title: 'SHIMLA PLAZA · শিমলা প্লাজা (১২ কেডিএ এভিনিউ)',
      subtitle: 'শাওয়ার্মা হাউস এক্সপ্রেস · আদ-দ্বীন শপ · ব্যাংক বুথ',
      bg: '#1e293b', fg: '#ffffff', accent: '#38bdf8', width: 768,
    }, [-2.2, floorYs[1] - 0.15, hd + 0.24], 0, 11.4, 0.98);

    const kbIntG = new THREE.Group();
    kbIntG.position.set(KCX, 0, KCZ);
    for (const fl of [2, 3]) {
      const fy = floorYs[fl];
      const fGroup = new THREE.Group();
      fGroup.position.set(0, fy, 0);
      kbIntG.add(fGroup);
      box(fGroup, [7.6, 1.04, 0.98], [-2.2, 0.52, -hd + 1.65], maroonWall);
      box(fGroup, [7.7, 0.08, 1.06], [-2.2, 1.06, -hd + 1.65], brassMat);
      for (const dx of [-4.6, -3.0, -1.4, 0.2]) {
        cylinder(fGroup, 0.44, 0.36, 0.54, [dx, 1.35, -hd + 1.65], redClothMat, 12);
        cylinder(fGroup, 0.46, 0.46, 0.08, [dx, 1.64, -hd + 1.65], copperMat, 12);
      }
      box(fGroup, [2.0, 1.06, 0.80], [3.2, 0.53, -hd + 1.65], darkWoodMat);
      const kbMenu = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.68), new THREE.MeshStandardMaterial({
        map: makeMenuBoardTexture(fl === 2 ? 'কাচ্চি ভাই · ৩য় তলা স্পেশাল মেনু' : 'কাচ্চি ভাই · ৪র্থ তলা VIP লাউঞ্জ', [
          'বাসমতি মাটন কাচ্চি (১:১) .......... ৪৬০ টাকা',
          'কাচ্চি + চিকেন রোস্ট + বোরহানি ... ৫৯০ টাকা',
          'জালি কাবাব / বিফ চুইঝাল ........... ২৪০ টাকা',
          'বাদাম শরবত / শাহী ফিরনি ........... ৯০ টাকা',
        ], '#450a0a', '#fde047'),
      }));
      kbMenu.position.set(-1.6, 2.38, -hd + 0.34);
      fGroup.add(kbMenu);
      for (const tx of [-5.8, -0.6]) {
        for (const tz of [-1.4, 1.4, 4.1]) {
          addDetailedDiningBooth(fGroup, tx, tz, maroonWall, toWorld, Math.PI, `কাচ্চি ভাই (${fl + 1}য়/৪র্থ তলা) টেবিল`, fy);
        }
      }
      addChandelier(fGroup, -5.6, FL_H - 0.15, 1.2);
      addChandelier(fGroup, -0.6, FL_H - 0.15, 1.2);
      addSplitAC(fGroup, -hw + 0.30, FL_H - 0.65, 0.5, Math.PI * 0.5);
      addSplitAC(fGroup, -hw + 0.30, FL_H - 0.65, 3.8, Math.PI * 0.5);
      addSpinningFan(-5.6, fy + FL_H - 0.16, 3.8, plazaDyn);
      addSpinningFan(-0.6, fy + FL_H - 0.16, 3.8, plazaDyn);
    }
    mergeStaticMeshes(kbIntG);
    root.add(kbIntG);
    interiorGroups.push({ group: kbIntG, cx: KCX, cz: KCZ, maxDistSq: 68 * 68 });
  }

  // West KDA Commercial Blocks + Radial Throat Skyline Enclosure Blocks
  const outerBlocks = [
    {
      cx: CX - 76.5, cz: -309.8, rotY: 0, w: 19.2, d: 11.6, h: 13.8,
      wall: crispWhitePlaster, band: brickWallMat, bandH: 0.72,
      title: 'পূবালী ব্যাংক পিএলসি · PUBALI BANK PLC',
      sub: 'আদ-দ্বীন শপ · কেডিএ এভিনিউ শাখা, খুলনা',
      bg: '#14532d',
    },
    {
      cx: CX - 58.5, cz: -274.2, rotY: Math.PI, w: 21.6, d: 11.4, h: 12.6,
      wall: creamWall, band: darkConcreteMat,
      title: 'দুলাভাই হোটেল এন্ড রেস্টুরেন্ট · মনিহার টিয়া স্টল',
      sub: 'সোনালী ব্যাংক বুথ · সাতরাস্তা পশ্চিম · খুলনা',
      bg: '#78350f',
    },
    {
      cx: CX - 84.5, cz: -274.2, rotY: Math.PI, w: 21.0, d: 11.4, h: 14.5,
      wall: garibSandWall, band: darkConcreteMat,
      title: 'সাতরাস্তা পশ্চিম শপিং কমপ্লেক্স · ময়লাপোতা লিংক',
      sub: 'ব্যাংক · ইলেকট্রনিক্স ও ফার্মেসী · কেডিএ এভিনিউ',
      bg: '#1e293b',
    },
    {
      cx: CX + 31.5, cz: -339.5, rotY: 0.56, w: 18.0, d: 11.2, h: 14.5,
      wall: creamWall, band: darkConcreteMat,
      title: 'শান্তিধাম মোড় সংযোগ মার্কেট · তারের পুকুর রোড',
      sub: 'ফার্মেসি · ডায়াগনস্টিক ও জেনারেল স্টোর · খুলনা',
      bg: '#1e3a8a',
    },
    {
      cx: CX + 7.5, cz: -346.0, rotY: -1.02, w: 17.5, d: 11.0, h: 16.2,
      wall: garibSandWall, band: darkConcreteMat,
      title: 'সাতরাস্তা উত্তর আবাসিক টাওয়ার · তারের পুকুর লেন',
      sub: 'খুলনা সিটি কর্পোরেশন · ওয়ার্ড ২৪',
      bg: '#334155',
    },
    {
      cx: CX - 22.0, cz: -344.5, rotY: 0.68, w: 18.5, d: 11.4, h: 16.8,
      wall: crispWhitePlaster, band: maroonWall,
      title: 'মজিদ সরণি কমার্শিয়াল প্লাজা · শিববাড়ী লিংক',
      sub: 'ব্যাংক বীমা ও কর্পোরেট অফিস · খুলনা',
      bg: '#0f172a',
    },
    {
      cx: CX + 12.5, cz: -252.0, rotY: -Math.PI * 0.5, w: 16.5, d: 10.6, h: 13.5,
      wall: creamWall, band: brickWallMat,
      title: 'ইসলামপুর রোড ট্রেডিং এন্ড হার্ডওয়্যার',
      sub: 'সাতরাস্তা দক্ষিণ বাজার · খুলনা',
      bg: '#14532d',
    },
    {
      cx: CX - 13.0, cz: -252.5, rotY: Math.PI * 0.5, w: 16.5, d: 10.6, h: 14.0,
      wall: garibSandWall, band: darkConcreteMat,
      title: 'ইকবালনগর কমার্শিয়াল ভবন · সাতরাস্তা মোড়',
      sub: 'মেডিসিন কর্নার ও ডিপার্টমেন্টাল স্টোর',
      bg: '#1e293b',
    },
  ];
  for (const b of outerBlocks) addCorridorCommercialBlock(b);

  // Batch all static geometry + static dynamicG signboards/windows into minimal draw calls (keeping fans & doors animated!)
  mergeStaticMeshes(staticG);
  const satrastaDynSkip = new Set([
    ...animatedFans,
    ...interactiveDoors.map((d) => d.pivot),
  ]);
  mergeStaticMeshes(dynamicG, { skipPredicate: (o) => satrastaDynSkip.has(o) });
  tripoFoliage.build();

  // ============================================================================
  // 6) RUNTIME API (WIDE 360m VISIBILITY, QUALITY SCALING, STAIRS, DOORS, SEATS)
  // ============================================================================
  let maxDistSq = 380 * 380;

  function inBounds(pos) {
    if (!pos) return false;
    return pos.x >= -1180 && pos.x <= -820 && pos.z >= -410 && pos.z <= -190;
  }

  function getGroundHeight(pos) {
    if (!inBounds(pos)) return 0.0;
    const footY = (pos.y ?? 1.68) - 1.68;
    const maxStepUp = 0.68;
    let bestY = 0.0;

    for (let i = 0; i < walkableSlabs.length; i++) {
      const s = walkableSlabs[i];
      if (s.topY > footY + maxStepUp) continue;
      const dx = pos.x - s.cx;
      const dz = pos.z - s.cz;
      const lx = dx * s.cos - dz * s.sin;
      const lz = dx * s.sin + dz * s.cos;
      if (Math.abs(lx) <= s.hx + 0.14 && Math.abs(lz) <= s.hz + 0.14) {
        if (s.topY > bestY) bestY = s.topY;
      }
    }

    for (let i = 0; i < stairRamps.length; i++) {
      const r = stairRamps[i];
      if (pos.x >= r.xMin && pos.x <= r.xMax) {
        const zLo = Math.min(r.zStart, r.zEnd) - 0.15;
        const zHi = Math.max(r.zStart, r.zEnd) + 0.15;
        if (pos.z >= zLo && pos.z <= zHi) {
          const t = THREE.MathUtils.clamp((pos.z - r.zStart) / (r.zEnd - r.zStart), 0, 1);
          const rampY = r.yStart + t * (r.yEnd - r.yStart);
          if (rampY <= footY + maxStepUp && rampY > bestY) {
            bestY = rampY;
          }
        }
      }
    }
    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0) {
    if (!inBounds(pos)) return;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      if (footY < c.minH || footY >= c.maxH) continue;
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const minD = c.r + radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(Math.max(dSq, 1e-8));
        pos.x += (dx / d) * (minD - d);
        pos.z += (dz / d) * (minD - d);
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obbs.length; i++) {
        const b = obbs[i];
        if (footY < b.minH || footY >= b.maxH) continue;
        const dx = pos.x - b.cx;
        const dz = pos.z - b.cz;
        const maxE = b.hx + b.hz + radius + 0.5;
        if (Math.abs(dx) > maxE || Math.abs(dz) > maxE) continue;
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
            lx += (rx / d) * (radius - d);
            lz += (rz / d) * (radius - d);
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
    }
  }

  function findNearestDoor(pos) {
    if (!inBounds(pos)) return null;
    if ((pos.y - 1.68) > 2.2) return null;
    let best = null;
    let bestD = 3.2;
    for (const d of interactiveDoors) {
      const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  function findNearestSeat(pos) {
    if (!inBounds(pos)) return null;
    const footY = pos.y - 1.68;
    let best = null;
    let bestD = 1.65;
    for (const s of seats) {
      if (Math.abs(footY - s.fy) > 1.35) continue;
      const d = Math.hypot(pos.x - s.seatX, pos.z - s.seatZ);
      if (d < bestD) { bestD = d; best = { ...s, dist: d }; }
    }
    return best;
  }

  function getZoneName(x, z, footY = 0) {
    if (x < -1165 || x > -835 || z < -395 || z > -200) return null;
    for (const sz of shopZones) {
      if (footY < sz.minY || footY > sz.maxY) continue;
      const dx = x - sz.cx;
      const dz = z - sz.cz;
      const lx = dx * sz.cos - dz * sz.sin;
      const lz = dx * sz.sin + dz * sz.cos;
      if (Math.abs(lx) <= sz.hx && Math.abs(lz) <= sz.hz) return sz.label;
    }
    return 'SATRASTA MORE · KDA AVENUE (KHULNA)';
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    // Measure distance to the corridor midpoint (-960, -292) so BOTH Royal More approach AND West KDA stay smoothly visible!
    const dx = playerPos.x - (-960.0);
    const dz = playerPos.z - CZ;
    const want = dx * dx + dz * dz <= maxDistSq;
    if (root.visible !== want) root.visible = want;
    if (want) tripoFoliage.syncVisibility(playerPos);
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    currentQuality = q;
    currentSoftwareFast = Boolean(softwareFast);
    const d = q === 'low' ? 310 : (q === 'medium' ? 360 : 420);
    maxDistSq = d * d;
    const lowFast = q === 'low' || currentSoftwareFast;

    for (const mt of pbrMats) {
      const wantN = lowFast ? null : (mt.userData._origNormalMap || null);
      const wantR = lowFast ? null : (mt.userData._origRoughnessMap || null);
      if (mt.normalMap !== wantN || mt.roughnessMap !== wantR) {
        mt.normalMap = wantN;
        mt.roughnessMap = wantR;
        mt.needsUpdate = true;
      }
    }
    for (const msh of banyanState.meshes) {
      msh.castShadow = !lowFast;
      msh.receiveShadow = !currentSoftwareFast;
    }
    for (const mt of banyanState.materials) {
      const wantN = lowFast ? null : (mt.userData._origNormalMap || null);
      const wantR = lowFast ? null : (mt.userData._origRoughnessMap || null);
      const wantE = q === 'low' ? null : currentEnvMap;
      const wantEI = lowFast ? 0 : 0.72;
      const dirty = mt.normalMap !== wantN || mt.roughnessMap !== wantR || mt.envMap !== wantE;
      mt.normalMap = wantN;
      mt.roughnessMap = wantR;
      mt.envMap = wantE;
      mt.envMapIntensity = wantEI;
      if (dirty) mt.needsUpdate = true;
    }
    tripoFoliage.setQualityMode(q, currentSoftwareFast);
  }

  function setEnvironmentMap(envTex = null) {
    currentEnvMap = envTex;
    tripoFoliage.setEnvironmentMap(envTex);
    if (currentQuality === 'low' || currentSoftwareFast) return;
    for (const mt of banyanState.materials) {
      if (mt.envMap !== envTex || mt.envMapIntensity !== 0.72) {
        mt.envMap = envTex;
        mt.envMapIntensity = 0.72;
        mt.needsUpdate = true;
      }
    }
  }

  return {
    root,
    getGroundHeight,
    applyCollisions,
    setQualityMode,
    setEnvironmentMap,
    getPrompt(pos) {
      const d = findNearestDoor(pos);
      if (!d) return null;
      return d.open ? `[E] ${d.label} দরজা বন্ধ করুন` : `[E] ${d.label} দরজা খুলুন`;
    },
    interact(pos) {
      const d = findNearestDoor(pos);
      if (!d) return false;
      d.open = !d.open;
      return true;
    },
    findNearestSeat,
    getZoneName,
    setNightFactor(nf = 0) {
      const n = THREE.MathUtils.clamp(nf, 0, 1);
      for (const item of emissiveList) {
        item.mat.emissiveIntensity = item.day + (item.night - item.day) * n;
      }
    },
    syncVisibility,
    update(time, playerPos = null, delta = 0.016) {
      if (playerPos) syncVisibility(playerPos);
      if (!root.visible) return;
      const step = Math.min(1, delta * 6.5);
      for (const d of interactiveDoors) {
        const tgt = d.open ? d.openAngle : 0;
        if (Math.abs(tgt - d.angle) > 0.001) {
          d.angle += (tgt - d.angle) * step;
          d.pivot.rotation.y = d.angle;
        }
      }
      if (playerPos) {
        for (const ig of interiorGroups) {
          const dSq = (playerPos.x - ig.cx) ** 2 + (playerPos.z - ig.cz) ** 2;
          const want = dSq <= ig.maxDistSq;
          if (ig.group.visible !== want) ig.group.visible = want;
        }
      }
      const rotD = delta * 5.8;
      for (const fan of animatedFans) fan.rotation.y += rotD;
    },
  };
}
