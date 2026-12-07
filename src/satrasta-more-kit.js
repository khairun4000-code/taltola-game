import * as THREE from 'three';
import { box, cylinder, rodBetween } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

/**
 * SATRASTA MORE PHOTOREALISTIC ARCHITECTURAL & STOREFRONT KIT (1:1 ROYAL-MORE PARITY+)
 * Provides 1K WebP PBR textures, Sobel-derived normal/roughness maps, brushed ACP cladding,
 * 11 real 1:1 perspective shop interiors, 3D storefront portals, extruded Bengali calligraphy,
 * A-frame sidewalk standees, doctor chamber boards, and X-braced steel-truss rooftop billboards.
 */

const _satrastaImgCache = new Map();

export function incSatrastaPending() {
  if (typeof window !== 'undefined') {
    window.__SATRASTA_PHOTOS_PENDING = (window.__SATRASTA_PHOTOS_PENDING || 0) + 1;
  }
}

export function decSatrastaPending() {
  if (typeof window !== 'undefined') {
    window.__SATRASTA_PHOTOS_PENDING = Math.max(0, (window.__SATRASTA_PHOTOS_PENDING || 1) - 1);
  }
}

export function loadSatrastaOverlayImage(relPath, onReady) {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL.replace(/\/$/, '')
    : '';
  const url = `${base}/${relPath.replace(/^\//, '')}`;
  const cached = _satrastaImgCache.get(url);
  if (cached) {
    if (cached.complete && cached.naturalWidth > 0) onReady(cached);
    else cached.addEventListener('load', () => onReady(cached), { once: true });
    return;
  }
  incSatrastaPending();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  _satrastaImgCache.set(url, img);
  img.addEventListener('load', () => {
    try { onReady(img); } finally { decSatrastaPending(); }
  }, { once: true });
  img.addEventListener('error', () => {
    decSatrastaPending();
  }, { once: true });
  img.src = url;
}

export function seeded(seedVal = 1701) {
  let s = seedVal >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function addRotBox(parent, size, pos, mat, rotY = 0, opts = {}) {
  const mesh = box(parent, size, pos, mat, opts);
  if (rotY) mesh.rotation.y = rotY;
  return mesh;
}

export function applyWorldPlanarUV(geo, uvScale = 6.4) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / uvScale, pos.getZ(i) / uvScale);
  }
  uv.needsUpdate = true;
  return geo;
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

  for (let i = 0; i < 6500; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const sz = 1.0 + rnd() * 2.8;
    ctx.fillStyle = rnd() > 0.52 ? 'rgba(255,255,255,0.045)' : `rgba(18,16,14,${0.038 + rnd() * 0.062})`;
    ctx.fillRect(x, y, sz, sz);
  }

  for (let i = 0; i < 60; i++) {
    const x = rnd() * S;
    const y0 = rnd() * (S * 0.46);
    const h = 48 + rnd() * 190;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, `rgba(20,23,19,${streakAlpha})`);
    g.addColorStop(1, 'rgba(20,23,19,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, 2.5 + rnd() * 9, h);
  }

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

    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = `rgba(148,143,134,${0.25 + rnd() * 0.35})`;
      ctx.fillRect(rnd() * S, rnd() * S * 0.18, 4 + rnd() * 14, 3 + rnd() * 8);
    }
  }

  if (brickLines) {
    ctx.strokeStyle = 'rgba(28,18,14,0.34)';
    ctx.lineWidth = 2;
    for (let row = 0; row < S / 20; row++) {
      const y = row * 20;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
      const off = (row % 2) * 22;
      for (let x = off; x < S; x += 44) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 20); ctx.stroke();
      }
    }
  }

  if (slatLines) {
    ctx.strokeStyle = 'rgba(68,72,78,0.55)';
    ctx.lineWidth = 3;
    for (let d = -S; d < S * 2; d += 18) {
      ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d - S, S); ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeDryBitumenAsphaltTex() {
  // Exact 1:1 periodic noise & RGB formula matched to royal-more.js makeRealKhulnaPitchAsphaltTex()!
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  const hash2D = (ix, iy, s = 6089) => {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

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
      let base = 0.275
        + (nMacro - 0.5) * 0.026
        + (nMid - 0.5) * 0.022
        + (nFine - 0.5) * 0.028
        + (stoneB - 0.5) * 0.024
        + (stoneA - 0.5) * 0.046;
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

function makeMedianSoilBedTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(5173);

  ctx.fillStyle = '#3f3528';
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
  for (let i = 0; i < 9500; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = rnd();
    ctx.fillStyle = r > 0.70 ? 'rgba(44,68,32,0.46)' : (r > 0.36 ? 'rgba(104,88,66,0.38)' : 'rgba(22,18,13,0.52)');
    ctx.fillRect(x, y, 1.4 + rnd() * 3.0, 1.4 + rnd() * 3.0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeCurbStripeTexture(c1 = '#232529', c2 = '#d49b24') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(733);
  for (let y = 0; y < 256; y += 128) {
    ctx.fillStyle = (y / 128) % 2 === 0 ? c1 : c2;
    ctx.fillRect(0, y, 256, 128);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y, 256, 4);
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(20,18,15,0.09)';
    ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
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

export function makeTileFloorTexture(c1 = '#ece8df', c2 = '#ded8ca', grout = '#b5ad9d') {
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

export function makeMenuBoardTexture(title, lines, bg = '#3b0f0f', accent = '#fde047') {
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

export function makeLightBoxTexture({
  title,
  subtitle = '',
  bg = '#1c2430',
  fg = '#f8fafc',
  accent = '#eab308',
  border = '#475569',
  width = 512,
  height = 160,
  italic = false,
  align = 'left',
  weathered = true,
  flex = false,
  emblem = null,
}) {
  const S = 1.5;
  const W = Math.min(2048, Math.max(384, Math.round(width * S)));
  const H = Math.max(144, Math.round(height * S));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const isLightBg = /^#(f|e|d)/i.test(bg);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, isLightBg ? 'rgba(15,23,42,0.16)' : 'rgba(0,0,0,0.34)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.78, 'rgba(0,0,0,0.06)');
  grad.addColorStop(1, isLightBg ? 'rgba(15,23,42,0.20)' : 'rgba(0,0,0,0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const rnd = seeded(title.length * 131 + W * 7 + (emblem ? emblem.length * 19 : 0));
  if (flex) {
    for (let i = 0; i < 8; i++) {
      const fx = rnd() * W;
      const fw = 28 + rnd() * 52;
      const fgGrad = ctx.createLinearGradient(fx, 0, fx + fw, H * 0.6);
      fgGrad.addColorStop(0, 'rgba(255,255,255,0)');
      fgGrad.addColorStop(0.5, isLightBg ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.055)');
      fgGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fgGrad;
      ctx.fillRect(fx - 20, 0, fw + 40, H);
    }
    ctx.fillStyle = 'rgba(148,163,184,0.65)';
    for (let gx = 28; gx < W - 20; gx += 76) {
      ctx.beginPath(); ctx.arc(gx, 9, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gx, H - 9, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    for (let y = 0; y < H; y += 3) {
      ctx.fillStyle = (y % 6 === 0) ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.018)';
      ctx.fillRect(0, y, W, 1.5);
    }
    const panelStep = Math.max(160, Math.round(W / Math.max(2, Math.round(W / 220))));
    for (let sx = panelStep; sx < W - 40; sx += panelStep) {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(sx, 0, 2.5, H);
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(sx + 2.5, 0, 1.5, H);
    }
  }

  if (weathered) {
    for (let i = 0; i < 30; i++) {
      const dx = rnd() * W;
      const dh = 18 + rnd() * (H * 0.40);
      const dg = ctx.createLinearGradient(0, 0, 0, dh);
      dg.addColorStop(0, 'rgba(20,18,15,0.16)');
      dg.addColorStop(1, 'rgba(20,18,15,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(dx, 0, 2 + rnd() * 5, dh);
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.024)' : 'rgba(15,12,10,0.042)';
      ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 7, 2 + rnd() * 4);
    }
  }

  if (border) {
    ctx.strokeStyle = isLightBg ? 'rgba(71,85,105,0.42)' : border;
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }

  let padLeft = 0;
  let padRight = 0;
  if (emblem === 'padmabank') {
    padLeft = H * 0.90;
    const cx = H * 0.48, cy = H * 0.50, r = H * 0.28;
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ec4899';
    ctx.beginPath(); ctx.moveTo(cx, cy - r * 0.72); ctx.lineTo(cx + r * 0.62, cy + r * 0.35); ctx.lineTo(cx - r * 0.62, cy + r * 0.35); ctx.closePath(); ctx.fill();
  } else if (emblem === 'trustbank') {
    padLeft = H * 0.90;
    const cx = H * 0.48, cy = H * 0.50, r = H * 0.28;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#15803d';
    ctx.fillRect(cx - r * 0.55, cy - r * 0.55, r * 1.1, r * 1.1);
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.32, 0, Math.PI * 2); ctx.fill();
  } else if (emblem === 'pubalibank') {
    padLeft = H * 0.90;
    const cx = H * 0.48, cy = H * 0.50, r = H * 0.28;
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14532d';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2); ctx.fill();
  } else if (emblem === 'dbbl') {
    padLeft = H * 0.92;
    const bx = H * 0.16, by = H * 0.18, bs = H * 0.64;
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(bx, by, bs, bs);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(bx + bs * 0.5, by + bs * 0.5, bs * 0.34, 0, Math.PI * 2); ctx.fill();
  } else if (emblem === 'tata') {
    padLeft = H * 0.94;
    const cx = H * 0.48, cy = H * 0.50;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(cx, cy, H * 0.32, H * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - H * 0.20, cy - H * 0.11, H * 0.40, H * 0.06);
    ctx.fillRect(cx - H * 0.04, cy - H * 0.11, H * 0.08, H * 0.26);
  } else if (emblem === 'pepsi') {
    padRight = H * 0.92;
    const cx = W - H * 0.50, cy = H * 0.50, r = H * 0.29;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#1d4ed8';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI); ctx.fill();
  } else if (emblem === 'medcross') {
    padLeft = H * 0.88;
    const cx = H * 0.46, cy = H * 0.50, r = H * 0.28;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(cx - r * 0.22, cy - r * 0.62, r * 0.44, r * 1.24);
    ctx.fillRect(cx - r * 0.62, cy - r * 0.22, r * 1.24, r * 0.44);
  } else if (emblem === 'coach' || emblem === 'kacchi' || emblem === 'sweets') {
    padRight = H * 1.54;
    const bx = W - H * 1.48;
    const by = H * 0.12;
    const bw = H * 1.36;
    const bh = H * 0.76;
    ctx.fillStyle = emblem === 'coach' ? '#e0f2fe' : '#450a0a';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = emblem === 'coach' ? 'rgba(255,255,255,0.7)' : '#facc15';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(bx, by, bw, bh);
  }

  if (accent && align === 'left' && !padLeft) {
    ctx.fillStyle = accent;
    ctx.fillRect(20, 26, 9, H - 52);
  }

  ctx.save();
  ctx.shadowColor = isLightBg ? 'rgba(0,0,0,0.16)' : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  const sideMargin = 44;
  const usableW = Math.max(120, W - sideMargin * 2 - padLeft - padRight);
  const tx = align === 'center'
    ? (padLeft + (W - padLeft - padRight) * 0.5)
    : (sideMargin + padLeft);
  const fontStyle = italic ? 'italic bold' : '800';
  const fontFamily = italic
    ? '"Brush Script MT", "Georgia", serif'
    : '"Noto Sans Bengali", "Manrope", "Segoe UI", sans-serif';
  let titlePx = Math.round((italic ? 42 : 34) * S);
  ctx.font = `${fontStyle} ${titlePx}px ${fontFamily}`;
  const measuredTitle = ctx.measureText(title).width;
  if (measuredTitle > usableW * 0.89) {
    titlePx = Math.max(18, Math.floor(titlePx * ((usableW * 0.89) / measuredTitle)));
    ctx.font = `${fontStyle} ${titlePx}px ${fontFamily}`;
  }
  ctx.fillText(title, tx, subtitle ? H * 0.40 : H * 0.52, usableW);
  if (subtitle) {
    ctx.shadowBlur = 3;
    ctx.fillStyle = accent || '#cbd5e1';
    let subPx = Math.round(18 * S);
    ctx.font = `700 ${subPx}px "Manrope", "Noto Sans Bengali", sans-serif`;
    const measuredSub = ctx.measureText(subtitle).width;
    if (measuredSub > usableW * 0.91) {
      subPx = Math.max(13, Math.floor(subPx * ((usableW * 0.91) / measuredSub)));
      ctx.font = `700 ${subPx}px "Manrope", "Noto Sans Bengali", sans-serif`;
    }
    ctx.fillText(subtitle, tx, H * 0.75, usableW);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const overlayPath = emblem === 'coach'
    ? 'assets/royal_more/textures/coach_photo_blue.webp'
    : emblem === 'kacchi'
      ? 'assets/satrasta_more/textures/kacchi_platter_hero.webp'
      : emblem === 'sweets'
        ? 'assets/royal_more/textures/sweets_platter.webp'
        : null;

  if (overlayPath) {
    loadSatrastaOverlayImage(overlayPath, (img) => {
      const bx = W - H * 1.48;
      const by = H * 0.12;
      const bw = H * 1.36;
      const bh = H * 0.76;
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx + 2, by + 2, bw - 4, bh - 4);
      ctx.clip();
      ctx.drawImage(img, bx + 2, by + 2, bw - 4, bh - 4);
      ctx.restore();
      tex.needsUpdate = true;
    });
  }

  return tex;
}

export function makeSatrastaBillboardTexture(variant = 0) {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const drawFrame = () => {
    ctx.strokeStyle = 'rgba(15,23,42,0.58)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);
  };

  if (variant === 0) {
    // 0: KACCHI ROYAL FEAST BILLBOARD (with real kacchi_platter_hero.webp!)
    const renderKacchi = (bgImg = null) => {
      ctx.fillStyle = '#3b0712';
      ctx.fillRect(0, 0, W, H);
      if (bgImg) {
        ctx.drawImage(bgImg, W * 0.34, 0, W * 0.66, H);
        const fade = ctx.createLinearGradient(W * 0.30, 0, W * 0.58, 0);
        fade.addColorStop(0, '#3b0712');
        fade.addColorStop(0.65, 'rgba(59,7,18,0.88)');
        fade.addColorStop(1, 'rgba(59,7,18,0)');
        ctx.fillStyle = fade;
        ctx.fillRect(0, 0, W * 0.62, H);
      }
      ctx.fillStyle = '#fde047';
      ctx.fillRect(48, 54, 238, 44);
      ctx.fillStyle = '#450a0a';
      ctx.textAlign = 'center';
      ctx.font = '900 24px "Noto Sans Bengali", sans-serif';
      ctx.fillText('খুলনার ঐতিহ্যবাহী স্বাদ', 167, 84);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 66px "Noto Sans Bengali", sans-serif';
      ctx.fillText('শাহী বাসমতি', 48, 192);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 74px "Noto Sans Bengali", sans-serif';
      ctx.fillText('মাটন কাচ্চি', 48, 280);
      ctx.fillStyle = '#fecdd3';
      ctx.font = '700 29px "Noto Sans Bengali", sans-serif';
      ctx.fillText('চুইঝাল বিফ · বোরহানি · শাহী ফিরনি', 50, 348);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(48, 388, 360, 56);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.strokeRect(48, 388, 360, 56);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '800 26px "Noto Sans Bengali", sans-serif';
      ctx.fillText('কাচ্চি ঘর ও কাচ্চি ভাই · কেডিএ এভিনিউ', 228, 424);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderKacchi(null);
    loadSatrastaOverlayImage('assets/satrasta_more/textures/kacchi_platter_hero.webp', renderKacchi);
  } else if (variant === 1) {
    // 1: WALTON SMART HOME ELECTRONICS BILLBOARD (with real billboard_electronics_bg.webp!)
    const renderWalton = (bgImg = null) => {
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, W, H);
      }
      const lg = ctx.createLinearGradient(0, 0, W * 0.56, 0);
      lg.addColorStop(0, 'rgba(12,24,48,0.92)');
      lg.addColorStop(0.68, 'rgba(12,24,48,0.72)');
      lg.addColorStop(1, 'rgba(12,24,48,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W * 0.58, H);

      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(48, 48, 214, 54);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.strokeRect(48, 48, 214, 54);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '900 32px "Manrope", sans-serif';
      ctx.fillText('WALTON', 155, 85);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#38bdf8';
      ctx.font = '800 30px "Noto Sans Bengali", sans-serif';
      ctx.fillText('আমাদের পণ্য · বিশ্বজুড়ে সমাদৃত', 48, 162);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 58px "Noto Sans Bengali", sans-serif';
      ctx.fillText('স্মার্ট ফ্রিজ, এসি', 48, 240);
      ctx.fillText('ও ৪কে টিভি', 48, 314);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 26px "Noto Sans Bengali", sans-serif';
      ctx.fillText('সাতরাস্তা মোড় ও কেডিএ এভিনিউ প্লাজা, খুলনা', 48, 386);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderWalton(null);
    loadSatrastaOverlayImage('assets/satrasta_more/textures/billboard_electronics_bg.webp', renderWalton);
  } else if (variant === 2) {
    // 2: ROBI 4.5G SUPERNET BILLBOARD (with real billboard_robi_bg.webp!)
    const renderRobi = (bgImg = null) => {
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      } else {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, '#450a0a');
        g.addColorStop(0.5, '#991b1b');
        g.addColorStop(1, '#0f172a');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      // Robi geometric red-orange facet prism emblem
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(56, 52); ctx.lineTo(106, 44); ctx.lineTo(94, 102); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.moveTo(106, 44); ctx.lineTo(136, 84); ctx.lineTo(94, 102); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = '900 38px "Noto Sans Bengali", "Manrope", sans-serif';
      ctx.fillText('রবি ৪.৫জি সুপারনেট', 152, 86);

      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.82)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 68px "Noto Sans Bengali", sans-serif';
      ctx.fillText('গতিতে অদম্য', 54, 214);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 72px "Noto Sans Bengali", sans-serif';
      ctx.fillText('আমাদের খুলনা!', 54, 304);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 28px "Noto Sans Bengali", sans-serif';
      ctx.fillText('সাতরাস্তা থেকে রূপসা — ১ নম্বর সুপারফাস্ট ফোরজি', 56, 376);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(56, 408, 290, 48);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '800 23px "Noto Sans Bengali", sans-serif';
      ctx.fillText('পারবে তুমিও · MyRobi অ্যাপ', 201, 439);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderRobi(null);
    loadSatrastaOverlayImage('assets/satrasta_more/textures/billboard_robi_bg.webp', renderRobi);
  } else if (variant === 3) {
    // 3: BASHUNDHARA CEMENT PADMA BRIDGE BILLBOARD (with real billboard_padma_bg.webp!)
    const renderBash = (bgImg = null) => {
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 54, W, H - 54);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, W, H);
      }
      const rg = ctx.createLinearGradient(0, 210, 0, H);
      rg.addColorStop(0, 'rgba(15,23,42,0)');
      rg.addColorStop(1, 'rgba(15,23,42,0.78)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 210, W, H - 210);

      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(0, 0, W, 68);
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.font = '900 38px "Noto Sans Bengali", sans-serif';
      ctx.fillText('স্থাপত্যে অটুট বিশ্বাস · আগামীর বাংলাদেশ', W * 0.5, 46);

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(46, 344, 246, 118);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(54, 352, 230, 56);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 30px "Noto Sans Bengali", sans-serif';
      ctx.fillText('বসুন্ধরা সিমেন্ট', 169, 389);
      ctx.fillStyle = '#0f172a';
      ctx.font = '800 22px "Manrope", sans-serif';
      ctx.fillText('BASHUNDHARA CEMENT', 169, 438);

      ctx.save();
      ctx.textAlign = 'right';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 36px "Noto Sans Bengali", sans-serif';
      ctx.fillText('মেগা প্রজেক্ট থেকে আপনার স্বপ্নের বাড়ি', W - 40, 402, 650);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 24px "Noto Sans Bengali", sans-serif';
      ctx.fillText('খুলনা বিভাগীয় ডিলার: বেঙ্গল এন্ড কোং, সাতরাস্তা মোড়', W - 40, 446, 650);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderBash(null);
    loadSatrastaOverlayImage('assets/royal_more/textures/billboard_padma_bg.webp', renderBash);
  } else if (variant === 4) {
    // 4: NITOL-TATA & TVS MOTORBIKES STUDIO BILLBOARD (with real billboard_sportbike_bg.webp!)
    const renderAuto = (bgImg = null) => {
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, W, H);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, W, H);
      }
      const lg = ctx.createLinearGradient(0, 0, W * 0.56, 0);
      lg.addColorStop(0, 'rgba(8,15,32,0.90)');
      lg.addColorStop(1, 'rgba(8,15,32,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W * 0.58, H);

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(50, 56, 210, 46);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '900 25px "Manrope", sans-serif';
      ctx.fillText('NITOL · TVS', 155, 87);

      ctx.save();
      ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 58px "Noto Sans Bengali", sans-serif';
      ctx.fillText('রাজপথে দুর্বার', 50, 198);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 56px "Noto Sans Bengali", sans-serif';
      ctx.fillText('পারফরম্যান্স!', 50, 274);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 26px "Noto Sans Bengali", sans-serif';
      ctx.fillText('কেডিএ এভিনিউ শোরুম · সাতরাস্তা, খুলনা', 50, 348);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderAuto(null);
    loadSatrastaOverlayImage('assets/royal_more/textures/billboard_sportbike_bg.webp', renderAuto);
  } else {
    // 5: MOJO ★ STAR KABAB & BKASH FESTIVE BILLBOARD
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#7f1d1d');
    g.addColorStop(0.52, '#b91c1c');
    g.addColorStop(1, '#831843');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(845, 256, 178, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(845, 256, 158, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 68px "Manrope", sans-serif';
    ctx.fillText('MOJO', 845, 252);
    ctx.fillStyle = '#fde047';
    ctx.font = '800 26px "Noto Sans Bengali", sans-serif';
    ctx.fillText('আড্ডায় প্রাণবন্ত!', 845, 308);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.font = '800 34px "Noto Sans Bengali", sans-serif';
    ctx.fillText('স্টার কাবাব ও ফ্যামিলি ডাইনিং', 58, 128);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 66px "Noto Sans Bengali", sans-serif';
    ctx.fillText('শিক কাবাব, তন্দুরি', 58, 224);
    ctx.fillText('ও গরম নান রুটি!', 58, 308);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(58, 366, 456, 62);
    ctx.fillStyle = '#f472b6';
    ctx.font = '800 27px "Noto Sans Bengali", sans-serif';
    ctx.fillText('বিকাশ পেমেন্টে ইনস্ট্যান্ট ক্যাশব্যাক!', 82, 406);
    drawFrame();
  }

  return tex;
}

function makeBergerPaintedShutterMaterial(pbrMats) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#15603c';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#a82222';
  ctx.beginPath();
  ctx.moveTo(290, 0); ctx.lineTo(512, 0); ctx.lineTo(512, 512); ctx.lineTo(40, 512);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath(); ctx.arc(256, 232, 132, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  ctx.textAlign = 'center';
  ctx.font = '900 44px "Manrope", sans-serif';
  ctx.fillText('BERGER', 256, 246);
  ctx.fillStyle = '#334155';
  ctx.font = '700 20px "Manrope", sans-serif';
  ctx.fillText('Trusted Worldwide', 256, 280);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(42, 418, 428, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText('বার্জার পেইন্টস বাংলাদেশ লিমিটেড', 256, 446);
  for (let y = 0; y < 512; y += 12) {
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fillRect(0, y, 512, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, y + 3, 512, 2);
  }
  ctx.fillStyle = '#27272a';
  ctx.fillRect(0, 492, 512, 20);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.54, metalness: 0.36 });
  attachDerivedPBRMaps(mat, t, { strength: 2.5, roughBase: 0.54, normalScale: 0.72 });
  mat.userData._origNormalMap = mat.normalMap || null;
  mat.userData._origRoughnessMap = mat.roughnessMap || null;
  pbrMats.push(mat);
  return mat;
}

export function makeDoctorScheduleBoardMaterial(clinicTitle = 'বিশেষজ্ঞ চিকিৎসক চেম্বার তালিকা', seedVal = 207) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 308);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(14, 14, 484, 52);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 23px "Noto Sans Bengali", sans-serif';
  ctx.fillText(clinicTitle, 256, 47, 468);
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      const bx = 22 + col * 158;
      const by = 78 + r * 56;
      ctx.fillStyle = (r + col) % 2 === 0 ? '#eff6ff' : '#f0fdf4';
      ctx.fillRect(bx, by, 146, 46);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, 146, 46);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx + 10, by + 10, 92 + rnd() * 26, 7);
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(bx + 10, by + 25, 110, 5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.52 });
}

export function createSatrastaKit(m) {
  const pbrMats = [];
  const emissiveList = [];

  const mkPbrPlaster = (hex, seedVal, rough = 0.82, opts = {}) => {
    const tex = makeWeatheredPlasterTex(hex, seedVal, opts);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: rough,
      metalness: opts.metalness ?? 0.03,
      envMapIntensity: 0.65,
    });
    attachDerivedPBRMaps(mat, tex, {
      strength: opts.brickLines ? 2.4 : (opts.slatLines ? 2.6 : 1.7),
      roughBase: rough,
      normalScale: 0.64,
    });
    mat.userData._origNormalMap = mat.normalMap || null;
    mat.userData._origRoughnessMap = mat.roughnessMap || null;
    pbrMats.push(mat);
    return mat;
  };

  const photoLoader = new THREE.TextureLoader();
  const baseAssetUrl = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL.replace(/\/$/, '')
    : '';

  const loadPhotoMat = (relPath, {
    fallbackColor = 0x8a929a,
    tintHex = 0xffffff,
    repeat = null,
    clamp = false,
    rough = 0.72,
    metal = 0.06,
    envInt = 0.95,
    strength = 2.4,
    normalScale = 0.70,
    alsoEmissive = false,
    emissiveDay = 0.58,
    emissiveNight = 1.56,
    uvScale = null,
  } = {}) => {
    const mat = new THREE.MeshStandardMaterial({
      color: fallbackColor,
      roughness: rough,
      metalness: metal,
      envMapIntensity: envInt,
    });
    if (uvScale) mat.userData.uvScale = uvScale;
    if (alsoEmissive) {
      mat.emissive = new THREE.Color(fallbackColor);
      mat.emissiveIntensity = emissiveDay;
      emissiveList.push({ mat, day: emissiveDay, night: emissiveNight });
    }
    incSatrastaPending();
    photoLoader.load(
      `${baseAssetUrl}/${relPath.replace(/^\//, '')}`,
      (loaded) => {
        try {
          loaded.colorSpace = THREE.SRGBColorSpace;
          if (clamp) {
            loaded.wrapS = loaded.wrapT = THREE.ClampToEdgeWrapping;
          } else {
            loaded.wrapS = loaded.wrapT = THREE.RepeatWrapping;
            if (repeat) loaded.repeat.set(repeat[0], repeat[1]);
          }
          loaded.anisotropy = 8;
          loaded.needsUpdate = true;

          mat.color.setHex(tintHex);
          mat.map = loaded;
          if (alsoEmissive) {
            mat.emissive = new THREE.Color(0xffffff);
            mat.emissiveMap = loaded;
          }
          if (strength > 0) {
            attachDerivedPBRMaps(mat, loaded, {
              strength,
              roughBase: rough,
              normalScale,
              size: 512,
            });
            if (clamp) {
              if (mat.normalMap) {
                mat.normalMap.wrapS = mat.normalMap.wrapT = THREE.ClampToEdgeWrapping;
                mat.normalMap.needsUpdate = true;
              }
              if (mat.roughnessMap) {
                mat.roughnessMap.wrapS = mat.roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
                mat.roughnessMap.needsUpdate = true;
              }
            }
            mat.userData._origNormalMap = mat.normalMap || null;
            mat.userData._origRoughnessMap = mat.roughnessMap || null;
            pbrMats.push(mat);
          }
          mat.needsUpdate = true;
        } finally {
          decSatrastaPending();
        }
      },
      undefined,
      () => { decSatrastaPending(); },
    );
    return mat;
  };

  // 1) Seamless World-Planar Bitumen Asphalt (1:1 identical to Royal More!)
  const asphaltTex = makeDryBitumenAsphaltTex();
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltTex,
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  attachDerivedPBRMaps(asphaltMat, asphaltTex, {
    strength: 0.95,
    roughBase: 0.93,
    roughSpread: 0.06,
    normalScale: 0.22,
    size: 512,
  });
  asphaltMat.userData._origNormalMap = asphaltMat.normalMap || null;
  asphaltMat.userData._origRoughnessMap = asphaltMat.roughnessMap || null;
  pbrMats.push(asphaltMat);

  // 2) Real Photographic KCC Herringbone Brick Footpath Pavers (1:1 seamless with Royal More!)
  const footpathMat = loadPhotoMat('assets/royal_more/textures/khulna_pavers.webp', {
    fallbackColor: 0x9b7a6c,
    tintHex: 0xe6dcd3,
    repeat: [1, 1],
    rough: 0.84,
    metal: 0.02,
    strength: 2.3,
    normalScale: 0.68,
    uvScale: 1.55,
  });

  // 3) Soil Bed & Painted Curbs
  const soilBedTex = makeMedianSoilBedTex();
  const soilBedMat = new THREE.MeshStandardMaterial({ map: soilBedTex, roughness: 0.94, metalness: 0.01 });
  attachDerivedPBRMaps(soilBedMat, soilBedTex, { strength: 2.2, roughBase: 0.94, normalScale: 0.66 });
  soilBedMat.userData._origNormalMap = soilBedMat.normalMap || null;
  soilBedMat.userData._origRoughnessMap = soilBedMat.roughnessMap || null;
  pbrMats.push(soilBedMat);

  const curbByTex = makeCurbStripeTexture('#232529', '#d49b24');
  const curbBwTex = makeCurbStripeTexture('#232529', '#e2e6ec');
  const curbBlackYellowMat = new THREE.MeshStandardMaterial({ map: curbByTex, roughness: 0.84, metalness: 0.02 });
  const curbBlackWhiteMat = new THREE.MeshStandardMaterial({ map: curbBwTex, roughness: 0.84, metalness: 0.02 });

  // 4) Photographic Facade Masonry, Shutters & Commercial Windows
  const photoConcreteMat = loadPhotoMat('assets/royal_more/textures/khulna_concrete.webp', {
    fallbackColor: 0xa8a69e, repeat: [1, 1], rough: 0.84, metal: 0.03, strength: 2.1, normalScale: 0.62, uvScale: 2.8,
  });
  const whitewashWallMat = loadPhotoMat('assets/royal_more/textures/weathered_whitewash.webp', {
    fallbackColor: 0xe5e3dc, repeat: [1, 1], rough: 0.78, metal: 0.02, strength: 2.0, normalScale: 0.54, uvScale: 2.4,
  });
  const redBrickPillarMat = loadPhotoMat('assets/royal_more/textures/red_brick_pillar.webp', {
    fallbackColor: 0xa94436, repeat: [1, 1], rough: 0.80, metal: 0.02, strength: 2.5, normalScale: 0.75, uvScale: 1.15,
  });
  const travertineMat = loadPhotoMat('assets/royal_more/textures/stone_travertine.webp', {
    fallbackColor: 0xc2b29b, repeat: [1, 1], rough: 0.76, metal: 0.03, strength: 2.4, normalScale: 0.70, uvScale: 1.4,
  });
  const corrugatedTinMat = loadPhotoMat('assets/royal_more/textures/corrugated_rusted_tin.webp', {
    fallbackColor: 0x7c766e, tintHex: 0xa4998c, repeat: [1, 1], rough: 0.74, metal: 0.26, envInt: 0.62, strength: 3.2, normalScale: 0.92, uvScale: 1.4,
  });

  const shutterMat = loadPhotoMat('assets/royal_more/textures/shutter_galvanized.webp', {
    fallbackColor: 0x9aa3ad, clamp: true, rough: 0.46, metal: 0.64, envInt: 1.25, strength: 2.9, normalScale: 0.86,
  });
  const shutterNavyMat = loadPhotoMat('assets/royal_more/textures/shutter_navy.webp', {
    fallbackColor: 0x26416b, clamp: true, rough: 0.48, metal: 0.52, envInt: 1.15, strength: 2.9, normalScale: 0.86,
  });
  const shutterDarkMat = loadPhotoMat('assets/royal_more/textures/shutter_charcoal.webp', {
    fallbackColor: 0x353230, clamp: true, rough: 0.50, metal: 0.50, envInt: 1.12, strength: 2.8, normalScale: 0.84,
  });
  const shutterTealMat = loadPhotoMat('assets/royal_more/textures/shutter_teal.webp', {
    fallbackColor: 0x1e5b63, clamp: true, rough: 0.48, metal: 0.50, envInt: 1.14, strength: 2.8, normalScale: 0.84,
  });
  const shutterTerraMat = loadPhotoMat('assets/royal_more/textures/shutter_terracotta.webp', {
    fallbackColor: 0x7c3a2d, clamp: true, rough: 0.52, metal: 0.46, envInt: 1.08, strength: 2.8, normalScale: 0.84,
  });
  const shutterRedMat = loadPhotoMat('assets/royal_more/textures/shutter_crimson.webp', {
    fallbackColor: 0x8f2222, clamp: true, rough: 0.48, metal: 0.48, envInt: 1.12, strength: 2.8, normalScale: 0.84,
  });

  const mezWindowMat = loadPhotoMat('assets/royal_more/textures/mezzanine_window.webp', {
    fallbackColor: 0x26292e, clamp: true, rough: 0.12, metal: 0.28, envInt: 1.25, strength: 1.3, normalScale: 0.30,
  });
  const mezWindowLitMat = loadPhotoMat('assets/royal_more/textures/mezzanine_window.webp', {
    fallbackColor: 0x3b352c, tintHex: 0xfff3db, clamp: true, rough: 0.16, metal: 0.18, envInt: 0.95, strength: 1.2, normalScale: 0.28, alsoEmissive: true, emissiveDay: 0.12, emissiveNight: 1.35,
  });

  // 5) 11 Real 1:1 Perspective Photographic Storefront Interiors + Showcase Fronts
  const intKacchiMat = loadPhotoMat('assets/satrasta_more/textures/interior_kacchi_biryani.webp', {
    fallbackColor: 0xfef3c7, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.65, emissiveNight: 1.62,
  });
  const intKababMat = loadPhotoMat('assets/satrasta_more/textures/interior_star_kabab.webp', {
    fallbackColor: 0xffedd5, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.64, emissiveNight: 1.60,
  });
  const intMaltaTeaMat = loadPhotoMat('assets/satrasta_more/textures/interior_malta_tea_bakery.webp', {
    fallbackColor: 0xfef08a, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.65, emissiveNight: 1.62,
  });
  const intDiagnosticMat = loadPhotoMat('assets/satrasta_more/textures/interior_diagnostic_clinic.webp', {
    fallbackColor: 0xe0f2fe, clamp: true, rough: 0.40, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.64, emissiveNight: 1.56,
  });
  const intDeptStoreMat = loadPhotoMat('assets/satrasta_more/textures/interior_dept_store.webp', {
    fallbackColor: 0xfef9c3, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.64, emissiveNight: 1.58,
  });
  const intRiceHotelMat = loadPhotoMat('assets/satrasta_more/textures/interior_rice_hotel.webp', {
    fallbackColor: 0xfef3c7, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.62, emissiveNight: 1.56,
  });
  const intAtmMat = loadPhotoMat('assets/royal_more/textures/interior_bank_atm.webp', {
    fallbackColor: 0xdbeafe, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.62, emissiveNight: 1.55,
  });
  const intSweetsMat = loadPhotoMat('assets/royal_more/textures/interior_sweetshop.webp', {
    fallbackColor: 0xfef08a, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.64, emissiveNight: 1.60,
  });
  const intBusMat = loadPhotoMat('assets/royal_more/textures/interior_bus_counter.webp', {
    fallbackColor: 0xfef3c7, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.62, emissiveNight: 1.55,
  });
  const intPharmMat = loadPhotoMat('assets/royal_more/textures/interior_pharmacy.webp', {
    fallbackColor: 0xecfdf5, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.64, emissiveNight: 1.58,
  });
  const intElecMat = loadPhotoMat('assets/royal_more/textures/interior_xiaomi.webp', {
    fallbackColor: 0xffedd5, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true, emissiveDay: 0.64, emissiveNight: 1.58,
  });
  const atmFrontMat = loadPhotoMat('assets/royal_more/textures/atm_crm_front.webp', {
    fallbackColor: 0x334155, clamp: true, rough: 0.28, metal: 0.36, envInt: 1.15, strength: 1.8, normalScale: 0.44, alsoEmissive: true, emissiveDay: 0.34, emissiveNight: 1.18,
  });
  const sweetShowcaseFrontMat = loadPhotoMat('assets/royal_more/textures/sweet_showcase_front.webp', {
    fallbackColor: 0xfde68a, clamp: true, rough: 0.22, metal: 0.12, envInt: 1.20, strength: 1.4, normalScale: 0.34, alsoEmissive: true, emissiveDay: 0.52, emissiveNight: 1.45,
  });
  const billalAlcoveMat = loadPhotoMat('assets/satrasta_more/textures/billal_tea_alcove.webp', {
    fallbackColor: 0xfef3c7, clamp: true, rough: 0.38, metal: 0.06, envInt: 0.90, strength: 1.4, normalScale: 0.36, alsoEmissive: true, emissiveDay: 0.52, emissiveNight: 1.48,
  });
  const billalShelfWallMat = loadPhotoMat('assets/satrasta_more/textures/billal_tea_wall_shelves.webp', {
    fallbackColor: 0xfef9c3, clamp: true, rough: 0.36, metal: 0.06, envInt: 0.92, strength: 1.4, normalScale: 0.34, alsoEmissive: true, emissiveDay: 0.48, emissiveNight: 1.42,
  });
  const shamimPharmShelvesMat = loadPhotoMat('assets/satrasta_more/textures/shamim_pharmacy_shelves.webp', {
    fallbackColor: 0xf1f5f9, clamp: true, rough: 0.36, metal: 0.05, envInt: 0.90, strength: 1.3, normalScale: 0.32, alsoEmissive: true, emissiveDay: 0.54, emissiveNight: 1.46,
  });
  const shamimGrillCounterMat = loadPhotoMat('assets/satrasta_more/textures/shamim_grill_counter.webp', {
    fallbackColor: 0xffedd5, clamp: true, rough: 0.30, metal: 0.16, envInt: 1.10, strength: 1.5, normalScale: 0.36, alsoEmissive: true, emissiveDay: 0.58, emissiveNight: 1.56,
  });

  // Custom Pepsi Visicooler Fridge, bKash/Nagad QR Plaque & Cream Ceramic Subway Tile
  const pepsiFridgeFrontMat = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 512);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(14, 78, 228, 376);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(10, 10, 236, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 28px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('pepsi · ICE COLD', 128, 48);
    const bottleColors = ['#0284c7', '#f97316', '#16a34a', '#dc2626', '#eab308'];
    for (let row = 0; row < 5; row++) {
      const sy = 136 + row * 68;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(20, sy, 216, 5);
      for (let b = 0; b < 7; b++) {
        const bx = 28 + b * 29;
        ctx.fillStyle = bottleColors[(row + b) % bottleColors.length];
        ctx.fillRect(bx, sy - 50, 20, 48);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx + 2, sy - 32, 16, 12);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx + 5, sy - 56, 10, 6);
      }
    }
    ctx.strokeStyle = 'rgba(186,230,253,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(16, 80, 224, 372);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const mt = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.36, roughness: 0.20, metalness: 0.18 });
    emissiveList.push({ mat: mt, day: 0.36, night: 1.25 });
    return mt;
  })();

  const bkashNagadPlaqueMat = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#be185d';
    ctx.fillRect(0, 0, 128, 320);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(128, 0, 128, 320);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 22px "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('বিকাশ', 64, 42);
    ctx.fillText('নগদ', 192, 42);
    for (const qx of [22, 150]) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(qx, 68, 84, 84);
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 6; j++) {
          if ((i + j * 3) % 2 === 0) ctx.fillRect(qx + 8 + i * 11, 76 + j * 11, 8, 8);
        }
      }
    }
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 18px "Noto Sans Bengali", sans-serif';
    ctx.fillText('পেমেন্ট ও ক্যাশ আউট', 128, 205);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px "Noto Sans Bengali", sans-serif';
    ctx.fillText('এখানে গ্রহণ করা হয়', 128, 240);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.32 });
  })();

  const creamSubwayTileMat = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#d6cfc2';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      const y = row * 32;
      const off = (row % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const x = col * 64 + off;
        ctx.fillStyle = (row + col) % 3 === 0 ? '#f7f2e4' : '#efe7d4';
        ctx.fillRect(x + 2, y + 2, 60, 28);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + 3, y + 3, 58, 4);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const mt = new THREE.MeshStandardMaterial({ map: t, roughness: 0.24, metalness: 0.04, envMapIntensity: 1.05 });
    mt.userData.uvScale = 1.4;
    attachDerivedPBRMaps(mt, t, { strength: 1.5, roughBase: 0.24, normalScale: 0.35 });
    mt.userData._origNormalMap = mt.normalMap || null;
    mt.userData._origRoughnessMap = mt.roughnessMap || null;
    pbrMats.push(mt);
    return mt;
  })();

  const makeLungiCheckMat = (c1, c2) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = c2;
    for (let i = 0; i < 128; i += 32) {
      ctx.fillRect(i, 0, 14, 128);
      ctx.fillRect(0, i, 128, 14);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 16; i < 128; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78 });
  };

  // 6) Brushed ACP Cladding Materials
  const makeAcpCladdingMat = (baseHex, jointHex, rough = 0.30, metal = 0.24) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.09)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.02)');
    g.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = jointHex;
    ctx.fillRect(0, 0, 4, 256);
    ctx.fillRect(0, 0, 256, 4);
    ctx.fillRect(126, 0, 3, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(4, 4, 2, 250);
    ctx.fillRect(129, 4, 2, 250);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: metal, envMapIntensity: 1.22 });
    mat.userData.uvScale = 1.6;
    attachDerivedPBRMaps(mat, t, { strength: 1.9, roughBase: rough, normalScale: 0.48 });
    mat.userData._origNormalMap = mat.normalMap || null;
    mat.userData._origRoughnessMap = mat.roughnessMap || null;
    pbrMats.push(mat);
    return mat;
  };

  // 7) Veined White Marble & Speckled Black Granite Steps
  const marbleWhiteMat = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f1efe9';
    ctx.fillRect(0, 0, 256, 256);
    const r = seeded(884);
    ctx.strokeStyle = 'rgba(148,163,184,0.34)';
    for (let v = 0; v < 14; v++) {
      ctx.lineWidth = 1 + r() * 2.2;
      ctx.beginPath();
      let x = r() * 256;
      ctx.moveTo(x, 0);
      for (let s = 1; s <= 5; s++) {
        x += (r() - 0.5) * 56;
        ctx.lineTo(x, (s / 5) * 256);
      }
      ctx.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.22, metalness: 0.05, clearcoat: 0.72, envMapIntensity: 1.15 });
    mat.userData.uvScale = 1.2;
    return mat;
  })();

  const blackGraniteMat = (() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1c2026';
    ctx.fillRect(0, 0, 256, 256);
    const r = seeded(889);
    for (let i = 0; i < 1800; i++) {
      const v = r();
      ctx.fillStyle = v > 0.7 ? 'rgba(203,213,225,0.16)' : (v > 0.35 ? 'rgba(71,85,105,0.22)' : 'rgba(0,0,0,0.30)');
      ctx.fillRect(r() * 256, r() * 256, 2, 2);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.20, metalness: 0.14, clearcoat: 0.82, envMapIntensity: 1.30 });
    mat.userData.uvScale = 1.2;
    return mat;
  })();

  // 8) Detailed GREE Outdoor Split-AC Condenser Face
  const acFrontMat = (() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 340;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, 512, 340);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 332);
    const fcx = 176, fcy = 172, fr = 126;
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(fcx, fcy, fr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#374151';
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + 0.4;
      ctx.beginPath(); ctx.moveTo(fcx, fcy); ctx.arc(fcx, fcy, fr * 0.86, a, a + 0.82); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(209,213,219,0.52)';
    ctx.lineWidth = 2.2;
    for (let rr = 28; rr <= fr; rr += 18) {
      ctx.beginPath(); ctx.arc(fcx, fcy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    for (let y = 78; y <= 292; y += 14) {
      ctx.fillStyle = '#6b7280';
      ctx.fillRect(334, y, 146, 5);
    }
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(364, 32, 88, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 17px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GREE', 408, 51);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.44, metalness: 0.22 });
  })();

  // 9) Architectural Storefront Glass & Contact AO
  const makeStorefrontGlassMat = (withRedBand = false) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 384;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 512, 384);
    g.addColorStop(0, 'rgba(186,222,250,0.20)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(15,23,42,0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.moveTo(84, 0); ctx.lineTo(162, 0); ctx.lineTo(48, 384); ctx.lineTo(-30, 384); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(352, 0); ctx.lineTo(392, 0); ctx.lineTo(286, 384); ctx.lineTo(246, 384); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(226,232,240,0.94)';
    for (const px of [170, 314]) {
      ctx.fillRect(px, 10, 28, 12);
      ctx.fillRect(px, 362, 28, 14);
    }
    if (withRedBand) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.fillRect(0, 206, 512, 6);
      ctx.fillStyle = 'rgba(185,28,28,0.92)';
      ctx.fillRect(0, 214, 512, 46);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.font = '800 18px "Manrope", "Noto Sans Bengali", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('24/7 ATM  ·  সিআরএম / এটিএম', 256, 243);
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.fillRect(0, 262, 512, 6);
    } else {
      ctx.fillStyle = 'rgba(22,163,74,0.90)';
      ctx.fillRect(232, 184, 18, 34);
      ctx.fillStyle = 'rgba(220,38,38,0.90)';
      ctx.fillRect(262, 184, 18, 34);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: t,
      roughness: 0.05,
      metalness: 0.12,
      clearcoat: 1.0,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
      envMapIntensity: 1.45,
    });
  };

  const makeSoftContactAOMat = (fromTop = true, alpha = 0.54) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, fromTop ? 0 : 128, 0, fromTop ? 128 : 0);
    g.addColorStop(0.0, `rgba(8, 10, 14, ${alpha})`);
    g.addColorStop(0.45, `rgba(8, 10, 14, ${(alpha * 0.36).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(8, 10, 14, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 128);
    const t = new THREE.CanvasTexture(c);
    return new THREE.MeshBasicMaterial({
      map: t,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
  };

  const lampGlow = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffd98a, emissiveIntensity: 0.25 });
  const uplightGold = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.22 });
  const uplightCyan = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.22 });
  const emberGlowMat = new THREE.MeshStandardMaterial({ color: 0xff5500, emissive: 0xff3b00, emissiveIntensity: 1.65, roughness: 0.42 });
  const coolWindowLit = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.32, roughness: 0.22 });

  emissiveList.push(
    { mat: lampGlow, day: 0.22, night: 3.30 },
    { mat: uplightGold, day: 0.18, night: 2.85 },
    { mat: uplightCyan, day: 0.18, night: 2.65 },
    { mat: emberGlowMat, day: 1.45, night: 3.20 },
    { mat: coolWindowLit, day: 0.28, night: 1.45 },
  );

  const bank = {
    pbrMats,
    emissiveList,
    asphalt: asphaltMat,
    footpath: footpathMat,
    soilBed: soilBedMat,
    curbBlackYellow: curbBlackYellowMat,
    curbBlackWhite: curbBlackWhiteMat,
    curbStoneBlack: mkPbrPlaster('#272a2f', 741, 0.86, { streakAlpha: 0.16, curbGrime: true }),
    curbStoneYellow: mkPbrPlaster('#d09d28', 743, 0.84, { streakAlpha: 0.18, curbGrime: true }),
    concrete: photoConcreteMat,
    whitewash: whitewashWallMat,
    redBrickPillar: redBrickPillarMat,
    travertine: travertineMat,
    corrugatedTin: corrugatedTinMat,
    mezWindow: mezWindowMat,
    mezWindowLit: mezWindowLitMat,
    shutter: shutterMat,
    shutterNavy: shutterNavyMat,
    shutterDark: shutterDarkMat,
    shutterTeal: shutterTealMat,
    shutterTerra: shutterTerraMat,
    shutterRed: shutterRedMat,
    bergerShutter: makeBergerPaintedShutterMaterial(pbrMats),

    intKacchi: intKacchiMat,
    intKabab: intKababMat,
    intMaltaTea: intMaltaTeaMat,
    intDiagnostic: intDiagnosticMat,
    intDeptStore: intDeptStoreMat,
    intRiceHotel: intRiceHotelMat,
    intAtm: intAtmMat,
    intSweets: intSweetsMat,
    intBus: intBusMat,
    intPharm: intPharmMat,
    intElec: intElecMat,
    atmFront: atmFrontMat,
    sweetShowcaseFront: sweetShowcaseFrontMat,
    billalAlcove: billalAlcoveMat,
    billalShelfWall: billalShelfWallMat,
    shamimPharmShelves: shamimPharmShelvesMat,
    shamimGrillCounter: shamimGrillCounterMat,
    pepsiFridgeFront: pepsiFridgeFrontMat,
    bkashNagadPlaque: bkashNagadPlaqueMat,
    creamSubwayTile: creamSubwayTileMat,
    lungiBlue: makeLungiCheckMat('#1e3a8a', '#0f766e'),
    lungiMaroon: makeLungiCheckMat('#7f1d1d', '#b45309'),
    skinWarm: new THREE.MeshStandardMaterial({ color: 0xc58c63, roughness: 0.62 }),
    hairDark: new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 }),
    maltaOrange: new THREE.MeshStandardMaterial({ color: 0xff7a18, emissive: 0x9a3412, emissiveIntensity: 0.22, roughness: 0.34 }),
    lemonGreen: new THREE.MeshStandardMaterial({ color: 0x84cc16, emissive: 0x365314, emissiveIntensity: 0.16, roughness: 0.38 }),
    maltaTeaAmber: new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.52, roughness: 0.10, transparent: true, opacity: 0.88, clearcoat: 1.0 }),
    malaiCream: new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde68a, emissiveIntensity: 0.24, roughness: 0.32 }),
    clayCupMat: new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x78350f, emissiveIntensity: 0.20, roughness: 0.74 }),
    goldenRoast: new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x7c2d12, emissiveIntensity: 0.28, roughness: 0.38 }),
    parathaGold: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.20, roughness: 0.52 }),

    acpRed: makeAcpCladdingMat('#b91c1c', '#450a0a', 0.28, 0.24),
    acpOrange: makeAcpCladdingMat('#ea580c', '#7c2d12', 0.28, 0.22),
    acpBlack: makeAcpCladdingMat('#14181f', '#05070a', 0.22, 0.34),
    acpYellow: makeAcpCladdingMat('#eab308', '#713f12', 0.30, 0.20),
    acpBlue: makeAcpCladdingMat('#1e3a8a', '#0f172a', 0.28, 0.24),
    acpEmerald: makeAcpCladdingMat('#15803d', '#052e16', 0.28, 0.22),
    acpMaroon: makeAcpCladdingMat('#691b26', '#3b0712', 0.28, 0.22),
    blackDiagSlat: mkPbrPlaster('#1c1f24', 735, 0.52, { slatLines: true, streakAlpha: 0.08, metalness: 0.24 }),

    crispWhite: mkPbrPlaster('#e4dfd5', 701, 0.82, { streakAlpha: 0.16 }),
    modernWhite: mkPbrPlaster('#f1efe9', 702, 0.76, { streakAlpha: 0.10 }),
    creamWall: mkPbrPlaster('#dcd2be', 703, 0.84, { streakAlpha: 0.17 }),
    bengalRoseWall: mkPbrPlaster('#be5f69', 705, 0.80, { streakAlpha: 0.15 }),
    bengalDeepTrim: mkPbrPlaster('#993f4b', 706, 0.84, { streakAlpha: 0.15 }),
    alMadinaMintWall: mkPbrPlaster('#85a093', 707, 0.84, { streakAlpha: 0.18 }),
    garibSandWall: mkPbrPlaster('#c2b59b', 709, 0.84, { streakAlpha: 0.17 }),
    meemSkyBlueWall: mkPbrPlaster('#7894aa', 711, 0.82, { streakAlpha: 0.16 }),
    darkConcrete: mkPbrPlaster('#52555a', 713, 0.88, { streakAlpha: 0.16 }),
    concreteRing: mkPbrPlaster('#8d8b85', 714, 0.88, { streakAlpha: 0.14 }),
    modernSlate: mkPbrPlaster('#2c343e', 715, 0.60, { streakAlpha: 0.10 }),
    maroonWall: mkPbrPlaster('#6a2828', 717, 0.76, { streakAlpha: 0.13 }),
    emeraldWall: mkPbrPlaster('#165238', 719, 0.74, { streakAlpha: 0.12 }),
    greenTarp: mkPbrPlaster('#1e603d', 721, 0.80, { streakAlpha: 0.13 }),
    urbanLot: mkPbrPlaster('#6a665f', 725, 0.92, { streakAlpha: 0.12 }),
    warmWood: mkPbrPlaster('#6b4423', 288, 0.56, { streakAlpha: 0.08 }),

    marbleWhite: marbleWhiteMat,
    blackGranite: blackGraniteMat,
    acFront: acFrontMat,
    acBox: mkPbrPlaster('#e2e6ea', 299, 0.48, { streakAlpha: 0.04 }),
    shopClearGlass: makeStorefrontGlassMat(false),
    shopRedBandGlass: makeStorefrontGlassMat(true),
    aoOverhang: makeSoftContactAOMat(true, 0.56),
    aoGround: makeSoftContactAOMat(false, 0.46),
    benchTile: new THREE.MeshStandardMaterial({ map: makeBlueWhiteBenchTileTex(), roughness: 0.34, metalness: 0.06 }),
    policeBlock: new THREE.MeshStandardMaterial({ map: makePolicePyramidBlockTex(), roughness: 0.84, metalness: 0.02 }),

    roadLineWhite: new THREE.MeshStandardMaterial({
      map: makeWeatheredRoadPaintTex('#dcdad2', 4111),
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    roadLineYellow: new THREE.MeshStandardMaterial({
      map: makeWeatheredRoadPaintTex('#d4a528', 4127),
      roughness: 0.90,
      metalness: 0.0,
      envMapIntensity: 0.12,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),

    steelDark: m.darkMetal || new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.42, metalness: 0.74 }),
    galvanizedPole: new THREE.MeshStandardMaterial({ color: 0x8c96a0, roughness: 0.38, metalness: 0.72 }),
    stainlessChrome: m.chrome || new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 }),
    aluminum: m.aluminum || new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.26, metalness: 0.82 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x78350f, emissiveIntensity: 0.24, roughness: 0.28, metalness: 0.42 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xea580c, emissive: 0x7c2d12, emissiveIntensity: 0.22, roughness: 0.30, metalness: 0.38 }),
    porcelain: m.porcelain || new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.16, clearcoat: 0.82 }),
    blackGraniteStele: new THREE.MeshPhysicalMaterial({ color: 0x15181c, roughness: 0.14, metalness: 0.18, clearcoat: 0.90 }),
    glassClearTint: new THREE.MeshPhysicalMaterial({ color: 0x183f57, transparent: true, opacity: 0.46, roughness: 0.06, metalness: 0.24, clearcoat: 1.0, side: THREE.DoubleSide }),
    glassRibbonSapphire: new THREE.MeshPhysicalMaterial({ color: 0x0f3b63, roughness: 0.07, metalness: 0.34, clearcoat: 1.0, envMapIntensity: 1.35 }),
    glassDarkSmoke: new THREE.MeshPhysicalMaterial({ color: 0x18222c, roughness: 0.08, metalness: 0.36, clearcoat: 1.0, envMapIntensity: 1.25 }),
    doormatGreen: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.94 }),
    doormatRubber: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.92 }),
    redCarpet: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.86 }),
    policeBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.44, metalness: 0.16 }),
    hospitalBlue: new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38, metalness: 0.18 }),
    waterTank: new THREE.MeshPhysicalMaterial({ color: 0x12181f, roughness: 0.40, clearcoat: 0.35 }),
    blueDrum: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.46, metalness: 0.08 }),
    lpgRed: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.38 }),
    terracotta: m.terracotta || new THREE.MeshStandardMaterial({ color: 0x9c4632, roughness: 0.82 }),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x1f5427, roughness: 0.80 }),
    drainGrate: new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.48, metalness: 0.76 }),
    pvcPipe: m.pvcPipe || new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42 }),
    ceilingBright: m.ceilingMat || new THREE.MeshStandardMaterial({ color: 0xfaf8f2, emissive: 0x58554e, emissiveIntensity: 0.62, roughness: 0.86 }),
    mirrorSurface: m.mirrorMat || new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.08, metalness: 0.95 }),
    tvScreen: m.tvScreen || new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x22c55e, emissiveIntensity: 0.75, roughness: 0.22 }),
    meatSkew: new THREE.MeshStandardMaterial({ color: 0x742a12, roughness: 0.66 }),
    darkWood: m.darkWood || new THREE.MeshStandardMaterial({ color: 0x3f2617, roughness: 0.56 }),
    panGreen: new THREE.MeshStandardMaterial({ color: 0x1e6b34, roughness: 0.68 }),
    redCloth: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.84 }),

    lampGlow,
    uplightGold,
    uplightCyan,
    emberGlow: emberGlowMat,
    coolWindowLit,
  };

  return bank;
}

export function addSignBox(dynamicG, bank, opts, pos, rotY, w, h) {
  const aspectH = opts.height || 160;
  const aspectW = Math.min(1360, Math.max(384, Math.round((w / Math.max(0.35, h)) * aspectH)));
  const tex = makeLightBoxTexture({ ...opts, width: aspectW, height: aspectH });
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xfff8e8,
    emissiveMap: tex,
    emissiveIntensity: 0.10,
    roughness: opts.flex ? 0.48 : 0.34,
    metalness: opts.flex ? 0.06 : 0.16,
    side: THREE.DoubleSide,
  });
  attachDerivedPBRMaps(mat, tex, { strength: 1.5, roughBase: opts.flex ? 0.48 : 0.34, normalScale: 0.38 });
  mat.userData._origNormalMap = mat.normalMap || null;
  mat.userData._origRoughnessMap = mat.roughnessMap || null;
  bank.pbrMats.push(mat);
  bank.emissiveList.push({ mat, day: 0.08, night: 1.42 });

  const grp = new THREE.Group();
  grp.position.set(pos[0], pos[1], pos[2]);
  grp.rotation.y = rotY;

  const depth = opts.depth || 0.14;
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, depth), bank.steelDark);
  const face = new THREE.Mesh(new THREE.BoxGeometry(w, h, depth + 0.025), mat);
  grp.add(cabinet, face);

  if (!opts.frameless) {
    const rimTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.09, 0.032, depth + 0.07), bank.aluminum);
    rimTop.position.set(0, h * 0.5 + 0.024, 0.02);
    const rimBot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.024, depth + 0.03), bank.aluminum);
    rimBot.position.set(0, -h * 0.5 - 0.015, 0.01);
    grp.add(rimTop, rimBot);
  }

  if (opts.floodlights) {
    const count = typeof opts.floodlights === 'number' ? opts.floodlights : Math.max(2, Math.min(4, Math.round(w / 2.6)));
    for (let i = 0; i < count; i++) {
      const lx = count === 1 ? 0 : (-w * 0.36 + (i / (count - 1)) * (w * 0.72));
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.46), bank.steelDark);
      arm.position.set(lx, h * 0.5 + 0.10, 0.22);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.12), bank.steelDark);
      hood.position.set(lx, h * 0.5 + 0.07, 0.44);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.09), bank.lampGlow);
      lamp.position.set(lx, h * 0.5 + 0.045, 0.44);
      grp.add(arm, hood, lamp);
    }
  }

  dynamicG.add(grp);
  return grp;
}

export function addSplitAcUnit(parent, bank, [x, y, z], rotY = 0) {
  const acG = new THREE.Group();
  acG.position.set(x, y, z);
  acG.rotation.y = rotY;
  box(acG, [0.80, 0.54, 0.29], [0, 0, 0], bank.acBox);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.52), bank.acFront);
  face.position.set(0, 0, 0.152);
  acG.add(face);
  for (const bx of [-0.28, 0.28]) {
    box(acG, [0.04, 0.04, 0.34], [bx, -0.29, -0.02], bank.steelDark);
    box(acG, [0.04, 0.32, 0.04], [bx, -0.42, -0.16], bank.steelDark);
  }
  cylinder(acG, 0.022, 0.022, 0.42, [0.44, -0.04, -0.06], bank.darkConcrete, 6);
  parent.add(acG);
  return acG;
}

export function addWallMeterBox(parent, bank, [x, y, z]) {
  box(parent, [0.26, 0.38, 0.12], [x, y, z], bank.modernSlate);
  box(parent, [0.16, 0.12, 0.02], [x, y + 0.06, z + 0.065], bank.glassClearTint);
  cylinder(parent, 0.016, 0.016, 1.55, [x + 0.06, y + 0.88, z - 0.01], bank.galvanizedPole, 5);
}

export function addPottedLeafyPalm(parent, bank, x, y, z) {
  cylinder(parent, 0.20, 0.14, 0.34, [x, y + 0.17, z], bank.terracotta, 10);
  cylinder(parent, 0.22, 0.20, 0.05, [x, y + 0.34, z], bank.terracotta, 10);
  for (let f = 0; f < 8; f++) {
    const a = (f / 8) * Math.PI * 2 + 0.3;
    const tilt = 0.35 + (f % 3) * 0.16;
    const len = 0.56 + (f % 2) * 0.14;
    const tx = x + Math.cos(a) * Math.sin(tilt) * len;
    const ty = y + 0.36 + Math.cos(tilt) * len;
    const tz = z + Math.sin(a) * Math.sin(tilt) * len;
    rodBetween(parent, [x, y + 0.34, z], [tx, ty, tz], 0.014, bank.foliageDeep, 4);
    const blade = addRotBox(parent, [0.16, 0.02, len * 0.72], [(x + tx) * 0.5, (y + 0.36 + ty) * 0.5, (z + tz) * 0.5], bank.foliageDeep, a + Math.PI * 0.5, { castShadow: false });
    blade.rotation.x = tilt * 0.65;
  }
}

export function addSidewalkBench(parent, bank, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0.16, z);
  g.rotation.y = rotY;
  box(g, [1.68, 0.06, 0.44], [0, 0.42, 0], bank.terracotta);
  box(g, [1.68, 0.32, 0.05], [0, 0.64, -0.19], bank.terracotta);
  for (const lx of [-0.66, 0.66]) {
    box(g, [0.10, 0.42, 0.40], [lx, 0.21, 0], bank.steelDark);
  }
  parent.add(g);
}

export function addCollapsibleScissorGate(g, bank, cx, baseY, frontZ, w = 2.2, h = 2.3) {
  const step = 0.24;
  for (let gx = cx - w * 0.5 + 0.08; gx <= cx + w * 0.5 - 0.06; gx += step) {
    cylinder(g, 0.012, 0.012, h, [gx, baseY + h * 0.5, frontZ], bank.galvanizedPole, 4);
    if (gx + step <= cx + w * 0.5) {
      rodBetween(g, [gx, baseY + 0.22, frontZ + 0.01], [gx + step, baseY + h * 0.5, frontZ + 0.01], 0.009, bank.galvanizedPole, 4);
      rodBetween(g, [gx + step, baseY + 0.22, frontZ + 0.01], [gx, baseY + h * 0.5, frontZ + 0.01], 0.009, bank.galvanizedPole, 4);
      rodBetween(g, [gx, baseY + h * 0.52, frontZ + 0.01], [gx + step, baseY + h - 0.14, frontZ + 0.01], 0.009, bank.galvanizedPole, 4);
      rodBetween(g, [gx + step, baseY + h * 0.52, frontZ + 0.01], [gx, baseY + h - 0.14, frontZ + 0.01], 0.009, bank.galvanizedPole, 4);
    }
  }
}

export function addCutout3DCalligraphy(g, dg, bank, text, [x, y, z], w = 2.2, h = 0.72, {
  fillHex = '#dc2626',
  strokeHex = '#991b1b',
  extrudeHex = '#7f1d1d',
  emHex = 0xef4444,
} = {}) {
  const makeLayer = (fillCol, strokeCol, emColor, emInt) => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 220;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 640, 220);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 112px "Noto Sans Bengali", serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = strokeCol;
    ctx.strokeText(text, 320, 118, 608);
    ctx.fillStyle = fillCol;
    ctx.fillText(text, 320, 118, 608);
    const imgData = ctx.getImageData(0, 0, 640, 220);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 24) {
        d[i] = 185; d[i + 1] = 28; d[i + 2] = 28; d[i + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({
      map: t,
      emissive: emColor,
      emissiveMap: t,
      emissiveIntensity: emInt,
      alphaTest: 0.45,
      roughness: 0.24,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
    if (emInt > 0.1) bank.emissiveList.push({ mat, day: emInt, night: 1.45 });
    return mat;
  };
  const frontMat = makeLayer(fillHex, strokeHex, emHex, 0.16);
  const backMat = makeLayer(extrudeHex, '#450a0a', 0x450a0a, 0.04);
  for (const zOff of [-0.045, -0.025, -0.008]) {
    const slice = new THREE.Mesh(new THREE.PlaneGeometry(w, h), backMat);
    slice.position.set(x, y, z + zOff);
    g.add(slice);
  }
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), frontMat);
  front.position.set(x, y, z + 0.01);
  dg.add(front);
}

export function addSidewalkStandee(g, dg, bank, {
  x = 0,
  z = 0,
  baseY = 0.16,
  yaw = 0.12,
  title = 'স্পেশাল কাচ্চি',
  sub = 'বাসমতি মাটন · বোরহানি',
  bgTop = '#fde047',
  bgBot = '#eab308',
  fg = '#991b1b',
  photoRel = 'assets/satrasta_more/textures/kacchi_platter_hero.webp',
} = {}) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const render = (img = null) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 384);
    grad.addColorStop(0, bgTop);
    grad.addColorStop(1, bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 372);
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.font = '900 32px "Noto Sans Bengali", sans-serif';
    ctx.fillText(title, 128, 52, 224);
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 18px "Noto Sans Bengali", sans-serif';
    ctx.fillText(sub, 128, 86, 224);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(24, 108, 208, 184);
    if (img) {
      ctx.drawImage(img, 28, 112, 200, 176);
    }
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 108, 208, 184);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(18, 314, 220, 44);
    ctx.fillStyle = '#fef08a';
    ctx.font = '800 19px "Noto Sans Bengali", sans-serif';
    ctx.fillText('আজই স্বাদ নিন ➔', 128, 342);
    tex.needsUpdate = true;
  };
  render(null);
  if (photoRel) loadSatrastaOverlayImage(photoRel, render);

  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.44 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.78, 0.04), mat);
  board.position.set(x, baseY + 0.46, z);
  board.rotation.y = yaw;
  board.rotation.x = -0.10;
  board.castShadow = true;
  dg.add(board);
  for (const lx of [-0.34, 0.34]) {
    rodBetween(g, [x + lx, baseY, z + 0.20], [x + lx, baseY + 0.86, z - 0.04], 0.015, bank.terracotta, 4);
    rodBetween(g, [x + lx, baseY, z - 0.24], [x + lx, baseY + 0.86, z - 0.04], 0.015, bank.terracotta, 4);
  }
}

export function addReal3DStorefrontBay(g, dg, bank, {
  cx = 0,
  frontZ = 0,
  w = 3.4,
  h = 2.58,
  baseY = 0.16,
  kind = 'shutter', // 'shutter' | 'glass'
  shutterMat = null,
  interiorKind = 'atm', // 'kacchi' | 'kabab' | 'malta_tea' | 'diagnostic' | 'dept_store' | 'rice_hotel' | 'atm' | 'sweets' | 'bus' | 'pharm' | 'elec'
  redBandGlass = false,
  partialTopShutter = 0,
  steps = 0,
  stepMat = null,
  runnerCarpet = false,
  mullionMat = null,
}) {
  const innerW = Math.max(1.15, w - 0.24);
  const useStepMat = stepMat || bank.marbleWhite;
  const useMullion = mullionMat || bank.acpBlack;
  const useShutter = shutterMat || bank.shutter;

  const topAO = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.04, 0.42), bank.aoOverhang);
  topAO.position.set(cx, baseY + h - 0.18, frontZ + 0.06);
  topAO.renderOrder = 3;
  dg.add(topAO);

  const botAO = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.08, 0.24), bank.aoGround);
  botAO.position.set(cx, baseY + 0.12, frontZ + 0.05);
  botAO.renderOrder = 3;
  dg.add(botAO);

  if (steps > 0) {
    const stepH = 0.12;
    const stepD = 0.28;
    for (let s = 0; s < steps; s++) {
      const sw = w + 0.06 + (steps - 1 - s) * 0.10;
      const sd = (steps - s) * stepD;
      const sy = baseY + (s + 0.5) * stepH;
      const sz = frontZ + sd * 0.5 + 0.04;
      box(g, [sw, stepH, sd], [cx, sy, sz], useStepMat, { uvScale: 1.2 });
      if (runnerCarpet) {
        box(g, [Math.min(1.15, sw * 0.36), stepH + 0.012, sd + 0.01], [cx, sy + 0.004, sz], bank.redCarpet);
      }
    }
  }

  const floorY = baseY + steps * 0.12;
  const openH = h - steps * 0.12;

  if (kind === 'shutter') {
    box(g, [0.06, openH, 0.16], [cx - innerW * 0.5 - 0.03, floorY + openH * 0.5, frontZ - 0.04], bank.steelDark);
    box(g, [0.06, openH, 0.16], [cx + innerW * 0.5 + 0.03, floorY + openH * 0.5, frontZ - 0.04], bank.steelDark);
    const hoodGeo = new THREE.CylinderGeometry(0.14, 0.14, innerW + 0.12, 12);
    hoodGeo.rotateZ(Math.PI * 0.5);
    hoodGeo.translate(cx, floorY + openH - 0.08, frontZ + 0.02);
    g.add(new THREE.Mesh(hoodGeo, bank.galvanizedPole));
    box(g, [innerW + 0.14, 0.24, 0.24], [cx, floorY + openH - 0.08, frontZ + 0.01], bank.steelDark);

    const shH = Math.max(1.2, openH - 0.20);
    const shMesh = new THREE.Mesh(new THREE.BoxGeometry(innerW, shH, 0.055), useShutter);
    shMesh.position.set(cx, floorY + shH * 0.5 + 0.02, frontZ - 0.06);
    shMesh.castShadow = true;
    shMesh.receiveShadow = true;
    g.add(shMesh);

    box(g, [innerW + 0.16, 0.05, 0.22], [cx, floorY + 0.025, frontZ + 0.03], bank.darkConcrete);
    return;
  }

  const roomD = 1.34;
  const zBack = frontZ - roomD;
  const zMid = frontZ - roomD * 0.5;

  box(g, [innerW + 0.08, 0.08, roomD + 0.12], [cx, floorY - 0.02, zMid], bank.marbleWhite, { uvScale: 1.5 });
  box(g, [innerW + 0.08, 0.08, roomD + 0.12], [cx, floorY + openH - 0.02, zMid], bank.modernWhite);
  const warmSide = ['kacchi', 'kabab', 'malta_tea', 'sweets', 'elec'].includes(interiorKind);
  const sideWallMat = warmSide ? bank.warmWood : bank.modernWhite;
  box(g, [0.08, openH, roomD], [cx - innerW * 0.5 - 0.03, floorY + openH * 0.5, zMid], sideWallMat);
  box(g, [0.08, openH, roomD], [cx + innerW * 0.5 + 0.03, floorY + openH * 0.5, zMid], sideWallMat);

  for (const lx of [-innerW * 0.26, innerW * 0.26]) {
    box(dg, [0.22, 0.03, roomD * 0.68], [cx + lx, floorY + openH - 0.07, zMid], bank.lampGlow, { castShadow: false });
  }

  const muralMap = {
    kacchi: bank.intKacchi,
    kabab: bank.intKabab,
    malta_tea: bank.intMaltaTea,
    diagnostic: bank.intDiagnostic,
    dept_store: bank.intDeptStore,
    rice_hotel: bank.intRiceHotel,
    atm: bank.intAtm,
    sweets: bank.intSweets,
    bus: bank.intBus,
    pharm: bank.intPharm,
    elec: bank.intElec,
  };
  const backMuralMat = muralMap[interiorKind] || bank.intAtm;

  box(g, [innerW + 0.12, openH + 0.08, 0.08], [cx, floorY + openH * 0.5, zBack - 0.05], bank.steelDark);
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(innerW, openH - 0.06), backMuralMat);
  mural.position.set(cx, floorY + openH * 0.5, zBack + 0.02);
  dg.add(mural);

  if (interiorKind === 'atm') {
    const atmCount = innerW >= 2.8 ? 2 : 1;
    for (let a = 0; a < atmCount; a++) {
      const ax = atmCount === 1 ? cx : (cx + (a === 0 ? -0.56 : 0.56));
      box(g, [0.66, 1.52, 0.50], [ax, floorY + 0.76, zBack + 0.34], bank.modernSlate);
      box(g, [0.62, 1.46, 0.52], [ax, floorY + 0.75, zBack + 0.36], bank.aluminum);
      const crmPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.04), bank.atmFront);
      crmPanel.position.set(ax, floorY + 0.94, zBack + 0.625);
      dg.add(crmPanel);
    }
    cylinder(g, 0.13, 0.11, 0.36, [cx + innerW * 0.36, floorY + 0.18, zMid + 0.22], bank.steelDark, 8);
  } else if (interiorKind === 'sweets' || interiorKind === 'malta_tea' || interiorKind === 'dept_store') {
    const cw = Math.min(innerW - 0.36, 2.55);
    box(g, [cw, 0.44, 0.58], [cx, floorY + 0.22, frontZ - 0.54], bank.aluminum);
    box(g, [cw + 0.04, 0.045, 0.60], [cx, floorY + 1.12, frontZ - 0.54], bank.stainlessChrome);
    const trayFront = new THREE.Mesh(new THREE.PlaneGeometry(cw - 0.04, 0.66), bank.sweetShowcaseFront);
    trayFront.position.set(cx, floorY + 0.77, frontZ - 0.245);
    dg.add(trayFront);
  } else if (interiorKind === 'kacchi') {
    const cw = Math.min(innerW - 0.45, 2.4);
    box(g, [cw, 0.86, 0.56], [cx, floorY + 0.43, frontZ - 0.58], bank.marbleWhite);
    for (const dx of [-cw * 0.28, cw * 0.28]) {
      cylinder(g, 0.26, 0.21, 0.34, [cx + dx, floorY + 1.04, frontZ - 0.58], bank.redCloth, 12);
      cylinder(g, 0.27, 0.27, 0.05, [cx + dx, floorY + 1.23, frontZ - 0.58], bank.copper, 12);
    }
  } else if (interiorKind === 'kabab' || interiorKind === 'rice_hotel') {
    const cw = Math.min(innerW - 0.40, 2.35);
    box(g, [cw, 0.84, 0.54], [cx, floorY + 0.42, frontZ - 0.56], bank.stainlessChrome);
    if (interiorKind === 'kabab') {
      box(dg, [cw * 0.55, 0.05, 0.32], [cx - cw * 0.16, floorY + 0.86, frontZ - 0.56], bank.emberGlow, { castShadow: false });
    }
  } else if (interiorKind === 'diagnostic' || interiorKind === 'pharm') {
    const cw = Math.min(innerW - 0.45, 2.1);
    box(g, [cw, 0.88, 0.50], [cx - innerW * 0.10, floorY + 0.44, frontZ - 0.62], bank.marbleWhite);
    box(dg, [0.34, 0.24, 0.04], [cx - innerW * 0.14, floorY + 1.02, frontZ - 0.58], bank.coolWindowLit, { castShadow: false });
  } else if (interiorKind === 'bus') {
    box(g, [Math.min(innerW - 0.4, 2.1), 0.82, 0.52], [cx, floorY + 0.41, frontZ - 0.62], bank.warmWood);
    box(dg, [0.38, 0.26, 0.05], [cx - 0.25, floorY + 0.98, frontZ - 0.60], bank.coolWindowLit, { castShadow: false });
    box(g, [Math.min(innerW * 0.42, 1.25), 0.06, 0.36], [cx + innerW * 0.22, floorY + 0.44, frontZ - 0.28], bank.policeBlue);
  } else if (interiorKind === 'elec') {
    const tw = Math.min(innerW - 0.55, 2.2);
    box(g, [tw, 0.07, 0.68], [cx, floorY + 0.82, frontZ - 0.62], bank.warmWood);
    for (let px = -tw * 0.32; px <= tw * 0.33; px += 0.38) {
      box(dg, [0.12, 0.18, 0.08], [cx + px, floorY + 0.94, frontZ - 0.62], bank.coolWindowLit, { castShadow: false });
    }
  }

  const glassZ = frontZ - 0.05;
  const glassMat = redBandGlass ? bank.shopRedBandGlass : bank.shopClearGlass;
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(innerW, openH - 0.08), glassMat);
  glassPane.position.set(cx, floorY + openH * 0.5, glassZ);
  glassPane.renderOrder = 2;
  dg.add(glassPane);

  const doorHalf = Math.min(0.48, innerW * 0.24);
  for (const mx of [-innerW * 0.5, -doorHalf, 0, doorHalf, innerW * 0.5]) {
    box(g, [0.055, openH, 0.10], [cx + mx, floorY + openH * 0.5, glassZ + 0.01], useMullion);
  }
  box(g, [innerW + 0.08, 0.06, 0.11], [cx, floorY + openH - 0.03, glassZ + 0.01], useMullion);
  box(g, [innerW + 0.08, 0.055, 0.10], [cx, floorY + openH - 0.46, glassZ + 0.01], useMullion);
  box(g, [innerW + 0.08, 0.06, 0.11], [cx, floorY + 0.03, glassZ + 0.01], useMullion);

  cylinder(g, 0.015, 0.015, 0.52, [cx - 0.11, floorY + 1.12, glassZ + 0.06], bank.stainlessChrome, 6);
  cylinder(g, 0.015, 0.015, 0.52, [cx + 0.11, floorY + 1.12, glassZ + 0.06], bank.stainlessChrome, 6);

  if (partialTopShutter > 0.05) {
    const psMesh = new THREE.Mesh(new THREE.BoxGeometry(innerW, partialTopShutter, 0.055), bank.shutter);
    psMesh.position.set(cx, floorY + openH - partialTopShutter * 0.5 - 0.04, glassZ + 0.04);
    g.add(psMesh);
  }

  const matZ = steps > 0 ? (frontZ + steps * 0.28 + 0.30) : (frontZ + 0.32);
  const matY = steps > 0 ? (baseY + 0.015) : (floorY + 0.015);
  box(g, [Math.min(1.35, innerW * 0.62), 0.024, 0.48], [cx, matY, matZ], redBandGlass ? bank.doormatRubber : bank.doormatGreen);
}

export function addSteelTrussRooftopBillboard(g, dg, bank, {
  x = 0,
  baseY = 4.2,
  z = 0,
  rotY = 0,
  w = 15.6,
  h = 7.4,
  legH = 1.45,
  variant = 0,
  twoSided = false,
} = {}) {
  const bGrp = new THREE.Group();
  bGrp.position.set(x, baseY, z);
  bGrp.rotation.y = rotY;
  g.add(bGrp);

  const bDyn = new THREE.Group();
  bDyn.position.set(x, baseY, z);
  bDyn.rotation.y = rotY;
  dg.add(bDyn);

  const cols = Math.max(3, Math.round(w / 4.0) + 1);
  const xs = [];
  for (let i = 0; i < cols; i++) {
    xs.push(-w * 0.45 + (i / (cols - 1)) * (w * 0.90));
  }
  for (let i = 0; i < xs.length; i++) {
    const px = xs[i];
    cylinder(bGrp, 0.085, 0.105, legH + h, [px, (legH + h) * 0.5, 0], bank.steelDark, 6);
    rodBetween(bGrp, [px, 0.08, -3.4], [px, legH + h * 0.85, 0], 0.06, bank.steelDark, 5);
    rodBetween(bGrp, [px, 0.08, -3.4], [px, legH, 0], 0.048, bank.steelDark, 5);
    if (i < xs.length - 1) {
      const nx = xs[i + 1];
      rodBetween(bGrp, [px, 0.12, -0.06], [nx, legH, -0.06], 0.036, bank.steelDark, 4);
      rodBetween(bGrp, [nx, 0.12, -0.06], [px, legH, -0.06], 0.036, bank.steelDark, 4);
    }
  }
  for (const hy of [0.14, legH, legH + h * 0.5, legH + h - 0.12]) {
    rodBetween(bGrp, [-w * 0.48, hy, -0.06], [w * 0.48, hy, -0.06], 0.055, bank.steelDark, 5);
  }

  const bbTex = makeSatrastaBillboardTexture(variant);
  const bbMat = new THREE.MeshStandardMaterial({
    map: bbTex,
    emissive: 0xffffff,
    emissiveMap: bbTex,
    emissiveIntensity: 0.08,
    roughness: 0.40,
  });
  bank.emissiveList.push({ mat: bbMat, day: 0.06, night: 1.38 });

  const centerY = legH + h * 0.5;
  const backing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.20, h + 0.20, 0.18), bank.steelDark);
  backing.position.set(0, centerY, 0);
  bGrp.add(backing);

  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bbMat);
  frontFace.position.set(0, centerY, 0.11);
  bDyn.add(frontFace);

  if (twoSided) {
    const backFace = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bbMat);
    backFace.position.set(0, centerY, -0.11);
    backFace.rotation.y = Math.PI;
    bDyn.add(backFace);
  }

  const lightCount = Math.max(3, Math.round(w / 3.4));
  for (let i = 0; i < lightCount; i++) {
    const lx = -w * 0.38 + (i / (lightCount - 1)) * (w * 0.76);
    box(bGrp, [0.05, 0.05, 0.82], [lx, centerY + h * 0.5 + 0.14, 0.40], bank.steelDark);
    box(bDyn, [0.28, 0.08, 0.16], [lx, centerY + h * 0.5 + 0.10, 0.78], bank.lampGlow);
  }
}

export function buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, cfg) {
  const {
    cx, cz, rotY = 0, w = 18.5, d = 11.6, floors = 4,
    wallMat = bank.concrete,
    trimMat = bank.darkConcrete,
    accentMat = bank.bengalRoseWall,
    apronExtraZ = 2.6,
    bays = [],
    upperSign = null,
    rooftopBillboard = null,
    seed = 401,
    customBuild = null,
  } = cfg;

  const gfH = 3.92;
  const flH = 3.08;
  const totalH = gfH + Math.max(0, floors - 1) * flH;
  const frontZ = d * 0.5;
  const rnd = seeded(seed);

  addOBB(cx, cz, w, d, rotY, totalH + 2.5);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Broad continuous herringbone brick footpath apron bridging right up to the roadside curb (ZERO dirt gap!)
  box(g, [w + 1.4, 0.162, d + apronExtraZ], [0, 0.081, apronExtraZ * 0.42], bank.footpath, { castShadow: false, uvScale: 1.55 });
  addWalkableSlab(cx, cz, w + 1.4, d + apronExtraZ, rotY, 0.162);

  // Recessed ground-floor shell behind zBack so 1.35m 3D shop interiors are 100% unobstructed!
  box(g, [w, gfH, d - 1.58], [0, gfH * 0.5, -0.79], wallMat, { uvScale: 2.8 });
  box(g, [w, 1.18, 1.58], [0, gfH - 0.59, frontZ - 0.79], wallMat, { uvScale: 2.4 });
  box(g, [w + 0.28, 0.22, d + 0.28], [0, gfH, 0], trimMat);

  const shutterPool = [bank.shutter, bank.shutterNavy, bank.shutterTeal, bank.shutterDark, bank.shutterTerra, bank.shutterRed];
  const nBays = Math.max(1, bays.length);
  const bayW = w / nBays;

  for (let i = 0; i <= nBays; i++) {
    const px = -w * 0.5 + i * bayW;
    const pMat = (bays[Math.min(i, nBays - 1)]?.pierMat) || trimMat;
    box(g, [0.34, gfH, 0.42], [px, gfH * 0.5, frontZ - 0.12], pMat, { uvScale: 1.2 });
  }
  addWallMeterBox(g, bank, [-w * 0.5 + 0.20, 1.58, frontZ + 0.10]);

  for (let b = 0; b < nBays; b++) {
    const spec = bays[b];
    const bx = -w * 0.5 + (b + 0.5) * bayW;
    const isShutter = spec.kind === 'shutter';
    addReal3DStorefrontBay(g, dg, bank, {
      cx: bx,
      frontZ: frontZ - 0.12,
      w: bayW - 0.36,
      h: 2.62,
      kind: isShutter ? 'shutter' : 'glass',
      shutterMat: spec.shutterMat || shutterPool[(seed + b * 3) % shutterPool.length],
      interiorKind: spec.interiorKind || 'sweets',
      redBandGlass: Boolean(spec.redBandGlass),
      partialTopShutter: spec.partialTopShutter || 0,
      steps: spec.steps ?? (isShutter ? 0 : 1),
      stepMat: (seed + b) % 2 === 0 ? bank.marbleWhite : bank.blackGranite,
      runnerCarpet: Boolean(spec.runnerCarpet),
      mullionMat: spec.mullionMat || bank.acpBlack,
    });

    if (spec.awning !== false) {
      const awn = box(g, [bayW - 0.14, 0.065, 1.18], [bx, 2.86, frontZ + 0.42], bank.corrugatedTin, { uvScale: 1.4 });
      awn.rotation.x = 0.16;
      rodBetween(g, [bx - bayW * 0.38, 2.34, frontZ + 0.02], [bx - bayW * 0.38, 2.76, frontZ + 0.92], 0.018, bank.steelDark, 4);
      rodBetween(g, [bx + bayW * 0.38, 2.34, frontZ + 0.02], [bx + bayW * 0.38, 2.76, frontZ + 0.92], 0.018, bank.steelDark, 4);
    }

    if (spec.title) {
      addSignBox(
        dg,
        bank,
        {
          title: spec.title,
          subtitle: spec.sub || '',
          bg: spec.bg || '#1e293b',
          fg: spec.fg || '#ffffff',
          accent: spec.accent || '#fde047',
          border: spec.border ?? null,
          frameless: spec.frameless !== false,
          flex: Boolean(spec.flex),
          emblem: spec.emblem || null,
          floodlights: spec.floodlights || 0,
          width: Math.max(384, Math.round(bayW * 96)),
          height: 136,
          align: spec.align || (spec.emblem ? 'left' : 'center'),
        },
        [bx, 3.44, frontZ + 0.24],
        0,
        bayW - 0.08,
        0.98,
      );
    }
  }

  if (floors > 1) {
    box(g, [w, totalH - gfH, d], [0, gfH + (totalH - gfH) * 0.5, 0], wallMat, { uvScale: 3.0 });
    for (const sgn of [-1, 1]) {
      cylinder(g, 0.042, 0.042, totalH, [sgn * (w * 0.5 + 0.05), totalH * 0.5, frontZ - 0.85], bank.pvcPipe, 7);
    }

    const winCols = Math.max(3, Math.round(w / 4.2));
    const winStep = w / winCols;
    for (let f = 1; f < floors; f++) {
      const fy = gfH + (f - 1) * flH;
      box(g, [w + 0.24, 0.16, d + 0.24], [0, fy + flH, 0], trimMat);

      for (let c = 0; c < winCols; c++) {
        const wx = -w * 0.5 + (c + 0.5) * winStep;
        const lit = rnd() > 0.72;
        const wMesh = new THREE.Mesh(new THREE.BoxGeometry(winStep * 0.60, 1.50, 0.10), lit ? bank.mezWindowLit : bank.mezWindow);
        wMesh.position.set(wx, fy + 1.50, frontZ + 0.02);
        (lit ? dg : g).add(wMesh);

        if (!(f === 1 && upperSign) && (c === 1 || (winCols >= 4 && c === winCols - 2))) {
          box(g, [winStep * 0.76, 0.14, 0.82], [wx, fy + 0.10, frontZ + 0.40], trimMat);
          box(g, [winStep * 0.76, 0.32, 0.09], [wx, fy + 0.32, frontZ + 0.76], accentMat);
          rodBetween(g, [wx - winStep * 0.36, fy + 0.88, frontZ + 0.76], [wx + winStep * 0.36, fy + 0.88, frontZ + 0.76], 0.02, bank.stainlessChrome, 4);
        } else {
          box(g, [winStep * 0.68, 0.10, 0.42], [wx, fy + 2.32, frontZ + 0.18], bank.darkConcrete);
          if (!(f === 1 && upperSign) && rnd() > 0.46) {
            addSplitAcUnit(g, bank, [wx + winStep * 0.22, fy + 0.56, frontZ + 0.16]);
          }
        }

        const backWin = new THREE.Mesh(new THREE.BoxGeometry(winStep * 0.52, 1.42, 0.10), bank.mezWindow);
        backWin.position.set(wx, fy + 1.48, -d * 0.5 - 0.02);
        g.add(backWin);
      }

      for (const sgn of [-1, 1]) {
        for (const sz of [-d * 0.23, d * 0.23]) {
          const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.42, 1.88), bank.mezWindow);
          sWin.position.set(sgn * (w * 0.5 + 0.02), fy + 1.50, sz);
          g.add(sWin);
          box(g, [0.34, 0.09, 2.12], [sgn * (w * 0.5 + 0.14), fy + 2.28, sz], bank.darkConcrete);
        }
      }
    }
  }

  // Parapet, stairhead room & black Gazi rooftop water tank
  box(g, [w + 0.24, 0.86, 0.20], [0, totalH + 0.43, frontZ], accentMat);
  box(g, [w + 0.24, 0.86, 0.20], [0, totalH + 0.43, -frontZ], trimMat);
  box(g, [0.20, 0.86, d], [-w * 0.5, totalH + 0.43, 0], trimMat);
  box(g, [0.20, 0.86, d], [w * 0.5, totalH + 0.43, 0], trimMat);
  box(g, [3.0, 2.25, 3.1], [-w * 0.20, totalH + 1.12, -1.2], wallMat);
  cylinder(g, 0.62, 0.66, 1.38, [w * 0.24, totalH + 1.10, -1.5], bank.waterTank, 10);

  if (upperSign) {
    addSignBox(
      dg,
      bank,
      {
        title: upperSign.title,
        subtitle: upperSign.sub || '',
        bg: upperSign.bg || '#0f172a',
        fg: upperSign.fg || '#ffffff',
        accent: upperSign.accent || '#fde047',
        emblem: upperSign.emblem || null,
        width: 768,
        height: 180,
        align: upperSign.align || 'center',
      },
      [0, gfH + 1.48, frontZ + 0.44],
      0,
      Math.min(w - 1.2, 13.5),
      1.12,
    );
  }

  if (rooftopBillboard) {
    addSteelTrussRooftopBillboard(g, dg, bank, {
      x: rooftopBillboard.x || 0,
      baseY: totalH + 0.05,
      z: frontZ - 0.65,
      rotY: rooftopBillboard.rotY || 0,
      w: rooftopBillboard.w || Math.min(w - 1.0, 15.6),
      h: rooftopBillboard.h || 6.8,
      legH: rooftopBillboard.legH || 1.35,
      variant: rooftopBillboard.variant ?? 0,
      twoSided: Boolean(rooftopBillboard.twoSided),
    });
  }

  customBuild?.(g, dg, { w, d, gfH, totalH, frontZ });
  return { g, dg, totalH };
}

export function buildSatrastaKmpBox(staticG, dynamicG, bank, addCircle, x, z, rotY = 0) {
  addCircle(x, z, 1.65, 3.5);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  staticG.add(g);

  cylinder(g, 1.52, 1.62, 0.26, [0, 0.13, 0], bank.concrete, 8);
  cylinder(g, 1.25, 1.30, 1.04, [0, 0.78, 0], bank.modernWhite, 8);
  cylinder(g, 1.32, 1.32, 0.22, [0, 1.22, 0], bank.policeBlue, 8);
  cylinder(g, 1.14, 1.14, 1.14, [0, 1.90, 0], bank.glassClearTint, 8);
  cylinder(g, 1.82, 1.90, 0.18, [0, 2.58, 0], bank.policeBlue, 8);
  cylinder(g, 0.84, 1.52, 0.46, [0, 2.90, 0], bank.modernWhite, 8);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10), bank.uplightCyan);
  beacon.position.set(x, 3.26, z);
  dynamicG.add(beacon);

  addSignBox(
    dynamicG,
    bank,
    { title: 'KMP ট্রাফিক পুলিশ বক্স', subtitle: 'সাতরাস্তা মোড় · খুলনা মেট্রোপলিটন পুলিশ', bg: '#1e3a8a', accent: '#fde047', frameless: true, width: 384, height: 116, align: 'center' },
    [x + Math.sin(rotY) * 1.18, 2.64, z + Math.cos(rotY) * 1.18],
    rotY,
    2.15,
    0.50,
  );
}

export function addSolarMedianStreetlamp(staticG, dynamicG, bank, sx, sz, syaw = 0) {
  cylinder(staticG, 0.14, 0.19, 0.55, [sx, 0.28, sz], bank.darkConcrete, 8);
  cylinder(staticG, 0.08, 0.12, 9.4, [sx, 4.95, sz], bank.modernWhite, 10);
  for (const side of [-1, 1]) {
    const ax = sx + Math.cos(syaw) * side * 1.38;
    const az = sz - Math.sin(syaw) * side * 1.38;
    rodBetween(staticG, [sx, 8.75, sz], [ax, 9.45, az], 0.036, bank.modernWhite, 6);
    addRotBox(staticG, [0.58, 0.09, 0.26], [ax, 9.46, az], bank.modernWhite, syaw);
    addRotBox(dynamicG, [0.46, 0.05, 0.18], [ax, 9.40, az], bank.lampGlow, syaw, { castShadow: false });
  }
  const sp = addRotBox(staticG, [1.05, 0.06, 0.72], [sx, 9.92, sz], bank.steelDark, syaw);
  sp.rotation.x = 0.34;
  addRotBox(staticG, [0.44, 0.82, 0.08], [sx, 3.30, sz], bank.acpRed, syaw);
}

export function addHighMast12Floodlight(staticG, dynamicG, bank, addCircle, hmx, hmz) {
  addCircle(hmx, hmz, 0.48, 17.0);
  cylinder(staticG, 0.34, 0.42, 0.78, [hmx, 0.39, hmz], bank.darkConcrete, 10);
  cylinder(staticG, 0.14, 0.26, 16.0, [hmx, 8.5, hmz], bank.galvanizedPole, 10);
  const crownY = 16.45;
  const ringGeo = new THREE.TorusGeometry(1.36, 0.055, 8, 24);
  ringGeo.rotateX(Math.PI * 0.5);
  ringGeo.translate(hmx, crownY, hmz);
  staticG.add(new THREE.Mesh(ringGeo, bank.steelDark));
  for (let k = 0; k < 4; k++) {
    const sa = (k / 4) * Math.PI * 2;
    rodBetween(staticG, [hmx, crownY - 0.35, hmz], [hmx + Math.cos(sa) * 1.36, crownY, hmz + Math.sin(sa) * 1.36], 0.04, bank.steelDark, 5);
  }
  for (let b = 0; b < 12; b++) {
    const ba = (b / 12) * Math.PI * 2;
    const bx = hmx + Math.cos(ba) * 1.52;
    const bz = hmz + Math.sin(ba) * 1.52;
    const hood = addRotBox(staticG, [0.44, 0.14, 0.34], [bx, crownY + 0.04, bz], bank.steelDark, -ba + Math.PI * 0.5);
    hood.rotation.x = 0.28;
    const lens = addRotBox(dynamicG, [0.36, 0.06, 0.26], [bx, crownY - 0.03, bz], bank.lampGlow, -ba + Math.PI * 0.5, { castShadow: false });
    lens.rotation.x = 0.28;
  }
}

export function addTeaTableProps(targetG, bank, x, y, z, variant = 'malta') {
  // Saucer / tray
  cylinder(targetG, 0.11, 0.09, 0.014, [x, y + 0.007, z], bank.stainlessChrome, 10);
  if (variant === 'malta') {
    cylinder(targetG, 0.042, 0.034, 0.095, [x - 0.03, y + 0.058, z], bank.glassClearTint, 10);
    cylinder(targetG, 0.038, 0.031, 0.076, [x - 0.03, y + 0.050, z], bank.maltaTeaAmber, 10);
    cylinder(targetG, 0.026, 0.026, 0.008, [x - 0.02, y + 0.090, z], bank.maltaOrange, 8);
    // Second cup or butter bun on side
    box(targetG, [0.09, 0.042, 0.065], [x + 0.045, y + 0.032, z + 0.01], bank.parathaGold);
  } else if (variant === 'malai') {
    cylinder(targetG, 0.048, 0.035, 0.088, [x, y + 0.052, z], bank.clayCupMat, 10);
    cylinder(targetG, 0.044, 0.044, 0.016, [x, y + 0.092, z], bank.malaiCream, 10);
  } else {
    // Grill chicken / biryani plate!
    cylinder(targetG, 0.16, 0.13, 0.020, [x, y + 0.012, z], bank.porcelain, 12);
    cylinder(targetG, 0.09, 0.11, 0.045, [x - 0.03, y + 0.035, z], bank.parathaGold, 10);
    box(targetG, [0.09, 0.052, 0.068], [x + 0.04, y + 0.038, z], bank.goldenRoast);
  }
}

export function buildSatrastaShopkeeperNPC(bank, {
  x = 0,
  y = 0.18,
  z = 0,
  rotY = 0,
  role = 'tea_master',
  shirtColor = 0x991b1b,
  apronColor = 0xf8fafc,
  wearLungi = true,
  wearCap = false,
} = {}) {
  const npcG = new THREE.Group();
  npcG.position.set(x, y, z);
  npcG.rotation.y = rotY;

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.68 });
  const apronMat = new THREE.MeshStandardMaterial({ color: apronColor, roughness: 0.62 });
  const lowerMat = wearLungi ? (role === 'tea_master' ? bank.lungiMaroon : bank.lungiBlue) : bank.modernSlate;

  // Lower body (lungi or trousers) + sandals
  if (wearLungi) {
    cylinder(npcG, 0.19, 0.22, 0.78, [0, 0.42, 0], lowerMat, 12);
  } else {
    cylinder(npcG, 0.085, 0.075, 0.78, [-0.095, 0.42, 0], lowerMat, 8);
    cylinder(npcG, 0.085, 0.075, 0.78, [0.095, 0.42, 0], lowerMat, 8);
  }
  box(npcG, [0.09, 0.04, 0.21], [-0.095, 0.02, 0.04], bank.darkWood);
  box(npcG, [0.09, 0.04, 0.21], [0.095, 0.02, 0.04], bank.darkWood);

  // Torso + collar + optional apron/coat
  box(npcG, [0.40, 0.56, 0.24], [0, 1.08, 0], shirtMat);
  if (apronColor !== null) {
    box(npcG, [0.34, 0.52, 0.03], [0, 0.98, 0.13], apronMat);
  }

  // Head, hair, mustache/smile & optional cap/topi
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.48, 0);
  npcG.add(headPivot);
  cylinder(headPivot, 0.065, 0.072, 0.10, [0, -0.07, 0], bank.skinWarm, 8);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), bank.skinWarm);
  headMesh.position.set(0, 0.05, 0);
  headPivot.add(headMesh);
  const hairMesh = new THREE.Mesh(new THREE.SphereGeometry(0.129, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), bank.hairDark);
  hairMesh.position.set(0, 0.065, -0.01);
  headPivot.add(hairMesh);
  for (const ex of [-0.042, 0.042]) {
    box(headPivot, [0.020, 0.018, 0.015], [ex, 0.06, 0.118], bank.hairDark);
  }
  box(headPivot, [0.064, 0.014, 0.016], [0, 0.008, 0.120], bank.hairDark);
  if (wearCap) {
    cylinder(headPivot, 0.135, 0.130, 0.09, [0, 0.155, 0], apronMat, 12);
  }

  // Left & Right articulated arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.24, 1.30, 0);
  npcG.add(leftArm);
  cylinder(leftArm, 0.055, 0.048, 0.48, [0, -0.22, 0.10], shirtMat, 8).rotation.x = -0.55;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), bank.skinWarm);
  lHand.position.set(0, -0.40, 0.22);
  leftArm.add(lHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.24, 1.30, 0);
  npcG.add(rightArm);
  cylinder(rightArm, 0.055, 0.048, 0.48, [0, -0.22, 0.12], shirtMat, 8).rotation.x = -0.68;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 6), bank.skinWarm);
  rHand.position.set(0, -0.40, 0.25);
  rightArm.add(rHand);

  let pourStream = null;
  if (role === 'tea_master') {
    // Billal Bhai's iconic 2 brass mugs + live golden pouring stream ("চা টানা হচ্ছে!")!
    cylinder(leftArm, 0.052, 0.045, 0.11, [0, -0.41, 0.28], bank.brass, 10);
    cylinder(rightArm, 0.052, 0.045, 0.11, [0, -0.41, 0.31], bank.brass, 10);
    pourStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.016, 0.34, 8),
      bank.maltaTeaAmber,
    );
    pourStream.position.set(0.02, 1.02, 0.30);
    pourStream.rotation.z = 0.45;
    npcG.add(pourStream);
  } else if (role === 'grill_chef' || role === 'khichuri_cook' || role === 'shawarma_chef') {
    // Long stainless tongs / ladle / knife in right hand
    box(rightArm, [0.022, 0.022, 0.32], [0, -0.40, 0.38], bank.stainlessChrome);
  } else if (role === 'pharmacist') {
    // Stethoscope around neck + medicine box in hand
    box(rightArm, [0.10, 0.06, 0.07], [0, -0.40, 0.30], bank.hospitalBlue);
  }

  return { group: npcG, leftArm, rightArm, headPivot, pourStream, role, phase: (x * 0.37 + z * 0.19) % 6.28 };
}

export function buildSatrastaHandheldConsumable(bank) {
  const holder = new THREE.Group();
  holder.name = 'Satrasta_HandheldConsumable';
  holder.visible = false;

  const variants = {};

  // 1) Steaming Glass Cup of Viral Malta Cha + Fresh Orange Slice!
  const maltaG = new THREE.Group();
  cylinder(maltaG, 0.045, 0.035, 0.110, [0, 0.056, 0], bank.glassClearTint, 14);
  cylinder(maltaG, 0.041, 0.032, 0.092, [0, 0.049, 0], bank.maltaTeaAmber, 14);
  const orangeSlice = cylinder(maltaG, 0.028, 0.028, 0.008, [0.012, 0.096, 0.008], bank.maltaOrange, 12);
  orangeSlice.rotation.x = 0.35;
  cylinder(maltaG, 0.021, 0.021, 0.009, [0.012, 0.097, 0.008], bank.malaiCream, 10).rotation.x = 0.35;
  cylinder(maltaG, 0.064, 0.050, 0.009, [0, 0.004, 0], bank.porcelain, 14);
  variants.malta_tea = maltaG;
  holder.add(maltaG);

  // 2) Terracotta Clay Cup (`মাটির ভাড়`) of Thick Creamy Malai Cha!
  const malaiG = new THREE.Group();
  cylinder(malaiG, 0.050, 0.035, 0.100, [0, 0.050, 0], bank.clayCupMat, 14);
  const clayRim = new THREE.Mesh(new THREE.TorusGeometry(0.049, 0.005, 8, 16), bank.clayCupMat);
  clayRim.rotation.x = Math.PI * 0.5;
  clayRim.position.set(0, 0.098, 0);
  malaiG.add(clayRim);
  cylinder(malaiG, 0.046, 0.044, 0.016, [0, 0.096, 0], bank.malaiCream, 14);
  box(malaiG, [0.018, 0.006, 0.012], [0.005, 0.106, 0], bank.lemonGreen);
  variants.malai_tea = malaiG;
  holder.add(malaiG);

  // 3) Al-Madina Hot Butter Bun + Milk Tea!
  const bunG = new THREE.Group();
  cylinder(bunG, 0.105, 0.088, 0.012, [0, 0.006, 0], bank.porcelain, 14);
  const bunTop = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8), bank.goldenRoast);
  bunTop.scale.set(1.25, 0.65, 0.92);
  bunTop.position.set(-0.025, 0.036, 0);
  bunG.add(bunTop);
  cylinder(bunG, 0.035, 0.028, 0.078, [0.048, 0.046, 0.01], bank.clayCupMat, 12);
  cylinder(bunG, 0.032, 0.032, 0.012, [0.048, 0.082, 0.01], bank.malaiCream, 12);
  variants.butter_bun = bunG;
  holder.add(bunG);

  // 4) Shahi Misti Paan on Brass Plate!
  const paanG = new THREE.Group();
  cylinder(paanG, 0.078, 0.064, 0.010, [0, 0.005, 0], bank.brass, 12);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.086, 8), new THREE.MeshStandardMaterial({ color: 0x16a34a, emissive: 0x14532d, emissiveIntensity: 0.18, roughness: 0.38 }));
  cone.rotation.z = 0.55;
  cone.position.set(0, 0.042, 0);
  paanG.add(cone);
  const cherry = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), bank.acpRed);
  cherry.position.set(-0.01, 0.066, 0.01);
  paanG.add(cherry);
  variants.shahi_paan = paanG;
  holder.add(paanG);

  // 5) Shamim Hotel Roasted Grill Chicken & Mughlai Paratha Platter!
  const grillG = new THREE.Group();
  cylinder(grillG, 0.125, 0.104, 0.014, [0, 0.007, 0], bank.porcelain, 16);
  cylinder(grillG, 0.065, 0.070, 0.018, [-0.032, 0.020, 0.01], bank.parathaGold, 12);
  cylinder(grillG, 0.062, 0.066, 0.016, [-0.024, 0.034, -0.005], bank.parathaGold, 12);
  const chick = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 8), bank.goldenRoast);
  chick.scale.set(1.32, 0.72, 0.86);
  chick.position.set(0.036, 0.038, -0.01);
  grillG.add(chick);
  cylinder(grillG, 0.022, 0.022, 0.008, [0.02, 0.020, 0.052], bank.lemonGreen, 10);
  variants.grill_paratha = grillG;
  holder.add(grillG);

  // 6) Steaming Beef Tehari / Duck Bhuna Khichuri / Kacchi Platter!
  const riceG = new THREE.Group();
  cylinder(riceG, 0.128, 0.106, 0.014, [0, 0.007, 0], bank.porcelain, 16);
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.082, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), bank.parathaGold);
  mound.scale.set(1.0, 0.42, 1.0);
  mound.position.set(0, 0.013, 0);
  riceG.add(mound);
  for (const [mx, mz] of [[-0.028, 0.018], [0.032, -0.016], [0.008, 0.032]]) {
    const chunk = new THREE.Mesh(new THREE.SphereGeometry(0.020, 8, 6), bank.goldenRoast);
    chunk.scale.set(1.2, 0.75, 0.95);
    chunk.position.set(mx, 0.040, mz);
    riceG.add(chunk);
  }
  cylinder(riceG, 0.006, 0.004, 0.055, [-0.01, 0.048, -0.02], bank.lemonGreen, 6).rotation.z = 1.15;
  variants.khichuri_tehari = riceG;
  holder.add(riceG);

  // 7) Chicken Shawarma / Bogura Sweet Doi!
  const shawarmaG = new THREE.Group();
  const wrap = cylinder(shawarmaG, 0.032, 0.026, 0.155, [0, 0.075, 0], bank.parathaGold, 12);
  wrap.rotation.z = 0.22;
  cylinder(shawarmaG, 0.034, 0.028, 0.088, [0.008, 0.044, 0], bank.porcelain, 12).rotation.z = 0.22;
  variants.shawarma_sweet = shawarmaG;
  holder.add(shawarmaG);

  // 8) Shamim Drug Store ORS Energy Drink!
  const orsG = new THREE.Group();
  cylinder(orsG, 0.042, 0.034, 0.112, [0, 0.056, 0], bank.glassClearTint, 14);
  cylinder(orsG, 0.038, 0.031, 0.092, [0, 0.048, 0], bank.maltaTeaAmber, 14);
  variants.medicine_ors = orsG;
  holder.add(orsG);

  // 9) Commerce College Canteen Crispy Singara + Milk Tea!
  const singaraG = new THREE.Group();
  cylinder(singaraG, 0.115, 0.096, 0.012, [0, 0.006, 0], bank.porcelain, 14);
  for (const [sx, sz, srot] of [[-0.032, 0.014, 0.3], [-0.012, -0.028, -0.8]]) {
    const tri = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.054, 4), bank.goldenRoast);
    tri.position.set(sx, 0.036, sz);
    tri.rotation.y = srot;
    singaraG.add(tri);
  }
  cylinder(singaraG, 0.036, 0.028, 0.082, [0.046, 0.048, 0.008], bank.clayCupMat, 12);
  cylinder(singaraG, 0.033, 0.033, 0.012, [0.046, 0.086, 0.008], bank.malaiCream, 12);
  variants.singara_tea = singaraG;
  holder.add(singaraG);

  // 3 Delicate Rising Steam Wisps!
  const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.20, depthWrite: false });
  const steamWisps = [];
  for (let i = 0; i < 3; i++) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(0.012 + i * 0.004, 8, 6), steamMat);
    sp.position.set((i - 1) * 0.014, 0.12 + i * 0.03, 0);
    holder.add(sp);
    steamWisps.push(sp);
  }

  function setVariant(key) {
    for (const [k, grp] of Object.entries(variants)) {
      grp.visible = (k === key);
    }
    const showSteam = key !== 'shahi_paan' && key !== 'medicine_ors';
    for (const sp of steamWisps) sp.visible = showSteam;
  }

  return { holder, variants, steamWisps, setVariant };
}
