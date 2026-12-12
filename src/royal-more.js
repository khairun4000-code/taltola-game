import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cylinder, rodBetween, mergeStaticMeshes, dedupeStaticMaterials, getSharedArchPointLights } from './scene-utils.js';
import {
  attachDerivedPBRMaps,
  applyAsphaltMicroDetailShader,
  applyRealisticTerrainShader,
  createPhotorealEarthTexture,
} from './aaa-shaders.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { buildHotelRoyalWorld } from './hotel-royal-world.js';
import { buildHotelCastleSalamWorld } from './hotel-castle-salam.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';
import { createHexPaverSidewalkTex } from './khulna-city-roads.js';

/**
 * ROYAL MORE / CHINGRI CHATTAR (খুলনা রয়্যালের মোড় · চিংড়ি চত্বর)
 * Photo-Accurate High-Detail Rebuild from Royal-Mor-Visual-Guide (22.810253 N, 89.562292 E)
 * World center: (-716.8, -291.8) | +X = East, -Z = North
 *
 * Authentic Real-World Landmarks & Streetscape:
 *   1. Chingri Chattar Dual-Boundary Island: Black-and-yellow raised outer curb, broad paved apron,
 *      tan masonry brick basin, steel tubular railing, greenish reflective water, individual white-tiled
 *      pedestals with wet waterline, 3 blue-green Golda Prawns, full central mast & 3-sided triangular
 *      billboard truss with illuminated Khulna billboards.
 *   2. KDA Avenue Tiger Median: Separate black-and-yellow striped fenced median west of the shrimp
 *      island featuring the sculpted Royal Bengal Tiger monument.
 *   3. Hotel Royal International (WNW Corner): Iconic 3-story semicircular curved podium with cream
 *      horizontal bands, curved dark glass ribbons, AC housings, rooftop terrace garden, pale boundary
 *      wall & black entrance gate, 9-story cream tower, and red HERLAN (A-33) corner showroom.
 *   4. Hotel Castle Salam (SSE Corner): Iconic dusty-pink structural frame, reflective blue glazing,
 *      recessed balconies, dark soffit canopy with white cursive "Hotel Castle Salam" script over
 *      green-tinted entrance glass, plus adjacent pink retail row (Samsung, Xiaomi & rooftop billboard).
 *   5. Real Dated Storefronts: Rajdhani Fabrics Khulna, Satkhira Adi Jadob Ghosh Dairy (54 Khan Jahan
 *      Ali Rd — yellow Bengali sign, corrugated awning, glass sweet case), JOBAIR'S & DMC red-balcony
 *      block, TVS Showroom, Rosh Mohol Sweetmeat, Jam Jam Misti Ghar, Raj Mithai, Fatima Hospital,
 *      and the 6-counter Royal More Bus Strip + 2 parked AC coaches.
 *   6. Performance & Physics: 100% Solid Collisions, Walkable Raised Footpaths (0.16m, zero sinking),
 *      static geometry merging (single draw call per material) & distance culling for locked 60+ FPS.
 */

export const ROYAL_MORE_CENTER = { x: -716.8, z: -291.8 };

const _royalImgCache = new Map();
function incRoyalPending() {
  if (typeof window !== 'undefined') {
    window.__ROYAL_MORE_PHOTOS_PENDING = (window.__ROYAL_MORE_PHOTOS_PENDING || 0) + 1;
  }
}
function decRoyalPending() {
  if (typeof window !== 'undefined') {
    window.__ROYAL_MORE_PHOTOS_PENDING = Math.max(0, (window.__ROYAL_MORE_PHOTOS_PENDING || 1) - 1);
  }
}
function loadRoyalOverlayImage(relPath, onReady) {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL.replace(/\/$/, '')
    : '';
  const url = `${base}/${relPath.replace(/^\//, '')}`;
  const cached = _royalImgCache.get(url);
  if (cached) {
    if (cached.complete && cached.naturalWidth > 0) onReady(cached);
    else cached.addEventListener('load', () => onReady(cached), { once: true });
    return;
  }
  incRoyalPending();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  _royalImgCache.set(url, img);
  img.addEventListener('load', () => {
    try { onReady(img); } finally { decRoyalPending(); }
  }, { once: true });
  img.addEventListener('error', () => {
    decRoyalPending();
  }, { once: true });
  img.src = url;
}

function seeded(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeLightBoxTexture({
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
  const W = Math.round(width * S);
  const H = Math.round(height * S);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const isLightBg = /^#(f|e|d)/i.test(bg);

  // Realistic brushed ACP cassette seams OR tensioned PVC flex-banner creases + top awning drip shadow
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, isLightBg ? 'rgba(15,23,42,0.18)' : 'rgba(0,0,0,0.34)');
  grad.addColorStop(0.18, 'rgba(255,255,255,0.08)');
  grad.addColorStop(0.78, 'rgba(0,0,0,0.06)');
  grad.addColorStop(1, isLightBg ? 'rgba(15,23,42,0.22)' : 'rgba(0,0,0,0.40)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const rnd = seeded(title.length * 131 + W * 7 + (emblem ? emblem.length * 19 : 0));
  if (flex) {
    // Subtle diagonal vinyl flex-banner tension folds & perimeter steel mounting grommets
    for (let i = 0; i < 9; i++) {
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
    // Brushed metallic ACP micro-grain + vertical cassette joint seams every ~210px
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
    // Monsoon rain-drip streaks along top edge + fine Khulna street dust speckles
    for (let i = 0; i < 34; i++) {
      const dx = rnd() * W;
      const dh = 18 + rnd() * (H * 0.42);
      const dg = ctx.createLinearGradient(0, 0, 0, dh);
      dg.addColorStop(0, 'rgba(20,18,15,0.16)');
      dg.addColorStop(1, 'rgba(20,18,15,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(dx, 0, 2 + rnd() * 5, dh);
    }
    for (let i = 0; i < 480; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.024)' : 'rgba(15,12,10,0.042)';
      ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 7, 2 + rnd() * 4);
    }
  }

  if (border) {
    ctx.strokeStyle = isLightBg ? 'rgba(71,85,105,0.42)' : 'rgba(203,213,225,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }

  // Authentic Street View brand emblems & icons
  let padLeft = 0;
  let padRight = 0;
  if (emblem === 'ucb') {
    padLeft = H * 0.94;
    const cx = H * 0.50;
    const cy = H * 0.50;
    const r = H * 0.25;
    if (isLightBg) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.roundRect?.(cx - r * 1.45, cy - r * 1.25, r * 2.9, r * 2.5, 12); ctx.fill();
    }
    // Authentic UCB interlocking crimson & silver-grey crescent emblem
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(cx - r * 0.34, cy - r * 0.08, r * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath(); ctx.arc(cx + r * 0.38, cy + r * 0.12, r * 0.64, 0, Math.PI * 2); ctx.fill();
  } else if (emblem === 'xiaomi') {
    padRight = H * 0.95;
    const bx = W - H * 0.84;
    const by = H * 0.17;
    const bs = H * 0.66;
    ctx.fillStyle = '#ffffff';
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(bx, by, bs, bs, bs * 0.26); ctx.fill(); }
    else ctx.fillRect(bx, by, bs, bs);
    ctx.fillStyle = '#ea580c';
    ctx.font = `900 ${Math.round(bs * 0.52)}px "Manrope", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('mi', bx + bs * 0.5, by + bs * 0.53);
  } else if (emblem === 'citybank') {
    padLeft = H * 0.88;
    const bx = H * 0.18;
    const by = H * 0.18;
    const bs = H * 0.64;
    ctx.fillStyle = isLightBg ? '#dc2626' : '#ffffff';
    ctx.fillRect(bx, by, bs, bs);
    ctx.fillStyle = isLightBg ? '#ffffff' : '#dc2626';
    ctx.fillRect(bx + bs * 0.18, by + bs * 0.18, bs * 0.30, bs * 0.30);
    ctx.fillRect(bx + bs * 0.52, by + bs * 0.52, bs * 0.30, bs * 0.30);
  } else if (emblem === 'ebl') {
    padLeft = H * 0.88;
    const cx = H * 0.48;
    const cy = H * 0.50;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(cx, cy, H * 0.30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.arc(cx, cy, H * 0.18, Math.PI, 0); ctx.fill();
  } else if (emblem === 'abbank') {
    padLeft = H * 0.88;
    const cx = H * 0.48;
    const cy = H * 0.50;
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath();
    ctx.moveTo(cx, cy - H * 0.30);
    ctx.lineTo(cx + H * 0.30, cy + H * 0.26);
    ctx.lineTo(cx - H * 0.30, cy + H * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - H * 0.10, cy + H * 0.02, H * 0.20, H * 0.10);
  } else if (emblem === 'coach') {
    padRight = H * 1.56;
    const bx = W - H * 1.50;
    const by = H * 0.12;
    const bw = H * 1.38;
    const bh = H * 0.76;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);
  } else if (emblem === 'dairy') {
    padRight = H * 1.44;
    const bx = W - H * 1.38;
    const by = H * 0.12;
    const bw = H * 1.26;
    const bh = H * 0.76;
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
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
  const usableW = W - 64 - padLeft - padRight;
  const tx = align === 'center'
    ? (padLeft + (W - padLeft - padRight) * 0.5)
    : (46 + padLeft);
  const fontStyle = italic ? 'italic bold' : '800';
  const fontFamily = italic
    ? '"Brush Script MT", "Georgia", serif'
    : '"Noto Sans Bengali", "Manrope", "Segoe UI", sans-serif';
  ctx.font = `${fontStyle} ${Math.round((italic ? 46 : 35) * S)}px ${fontFamily}`;
  ctx.fillText(title, tx, subtitle ? H * 0.40 : H * 0.52, usableW);
  if (subtitle) {
    ctx.shadowBlur = 3;
    ctx.fillStyle = accent || '#cbd5e1';
    ctx.font = `700 ${Math.round(18.5 * S)}px "Manrope", "Noto Sans Bengali", sans-serif`;
    ctx.fillText(subtitle, tx, H * 0.75, usableW);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  if (emblem === 'coach') {
    loadRoyalOverlayImage('assets/royal_more/textures/coach_photo_blue.webp', (img) => {
      const bx = W - H * 1.50;
      const by = H * 0.12;
      const bw = H * 1.38;
      const bh = H * 0.76;
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx + 2, by + 2, bw - 4, bh - 4);
      ctx.clip();
      ctx.drawImage(img, bx + 2, by + 2, bw - 4, bh - 4);
      ctx.restore();
      tex.needsUpdate = true;
      tex.userData.onPhotoReady?.();
    });
  } else if (emblem === 'dairy') {
    loadRoyalOverlayImage('assets/royal_more/textures/sweets_platter.webp', (img) => {
      const bx = W - H * 1.38;
      const by = H * 0.12;
      const bw = H * 1.26;
      const bh = H * 0.76;
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx + 3, by + 3, bw - 6, bh - 6);
      ctx.clip();
      ctx.drawImage(img, bx + 3, by + 3, bw - 6, bh - 6);
      ctx.restore();
      tex.needsUpdate = true;
      tex.userData.onPhotoReady?.();
    });
  }

  return tex;
}

function makeBillboardArtTexture(variant = 0) {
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
    ctx.strokeStyle = 'rgba(15,23,42,0.55)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);
  };

  if (variant === 0) {
    // Grameenphone Bright Daytime Sky-Blue Commercial Billboard on Chingri Chattar (1:1 step_221_shot_1!)
    const renderGP = (bgImg = null) => {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#bae6fd');
      g.addColorStop(0.45, '#38bdf8');
      g.addColorStop(1, '#0284c7');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (bgImg) {
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(bgImg, 0, 0, W, H);
        ctx.restore();
      }
      // Soft luminous white radial glow on left/center like outdoor backlit vinyl in sunlight
      const sunG = ctx.createRadialGradient(340, 210, 30, 380, 240, 440);
      sunG.addColorStop(0, 'rgba(255,255,255,0.58)');
      sunG.addColorStop(0.6, 'rgba(224,242,254,0.22)');
      sunG.addColorStop(1, 'rgba(2,132,199,0)');
      ctx.fillStyle = sunG;
      ctx.fillRect(0, 0, W, H);

      // Iconic blue Telenor / Grameenphone 4-petal emblem on white badge
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath(); ctx.arc(918, 76, 46, 0, Math.PI * 2); ctx.fill();
      for (let p = 0; p < 4; p++) {
        const a = (p / 4) * Math.PI * 2 + 0.4;
        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.ellipse(918 + Math.cos(a) * 18, 76 + Math.sin(a) * 18, 16, 8, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0c4a6e';
      ctx.font = '800 36px "Noto Sans Bengali", sans-serif';
      ctx.fillText('গ্রামীণফোন · দেশের ১ নম্বর নেটওয়ার্ক', 512, 148);
      ctx.shadowColor = 'rgba(12,74,110,0.45)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 92px "Noto Sans Bengali", sans-serif';
      ctx.fillText('সবচেয়ে শক্তিশালী', 512, 258);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 48px "Noto Sans Bengali", sans-serif';
      ctx.fillText('ফোরজি নেটওয়ার্ক এখন খুলনায়', 512, 338);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(362, 386, 300, 52);
      ctx.fillStyle = '#fde047';
      ctx.font = '800 25px "Manrope", "Noto Sans Bengali", sans-serif';
      ctx.fillText('MyGP অ্যাপ-এ অ্যাক্টিভ করুন', 512, 419);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderGP(null);
    loadRoyalOverlayImage('assets/royal_more/textures/billboard_telecom_bg.webp', renderGP);
  } else if (variant === 1) {
    // bKash Digital Payment Commercial Ad
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#831843');
    g.addColorStop(0.55, '#be185d');
    g.addColorStop(1, '#4c0519');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath(); ctx.arc(820, 256, 220, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(706, 54, 226, 404, 26); ctx.fill(); }
    else ctx.fillRect(706, 54, 226, 404);
    ctx.fillStyle = '#fdf2f8';
    ctx.fillRect(720, 82, 198, 348);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(720, 82, 198, 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('বিকাশ পেমেন্ট', 819, 128);
    ctx.fillStyle = '#9d174d';
    ctx.font = '800 32px "Manrope", sans-serif';
    ctx.fillText('INSTANT', 819, 225);
    ctx.fillText('CASHBACK', 819, 268);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(92, 95); ctx.lineTo(158, 62); ctx.lineTo(136, 134); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath(); ctx.moveTo(136, 134); ctx.lineTo(194, 106); ctx.lineTo(154, 164); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 58px "Noto Sans Bengali", sans-serif';
    ctx.fillText('সব ধরনের বিল ও পেমেন্ট', 88, 242);
    ctx.fillStyle = '#fde047';
    ctx.font = '700 42px "Noto Sans Bengali", sans-serif';
    ctx.fillText('এখন বিকাশ অ্যাপেই মুহূর্তে!', 88, 320);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '600 26px "Manrope", "Noto Sans Bengali", sans-serif';
    ctx.fillText('*247# ডায়াল করুন অথবা বিকাশ অ্যাপ ব্যবহার করুন', 88, 410);
    drawFrame();
  } else if (variant === 2) {
    // Berger WeatherCoat Commercial Ad
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.55, '#0c4a6e');
    g.addColorStop(1, '#082f49');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(64, 84, 186, 46);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 24px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BERGER PAINTS', 157, 114);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 62px "Noto Sans Bengali", sans-serif';
    ctx.fillText('ধুলোবালি ও বৃষ্টিতেও', 64, 222);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('দেয়াল থাকুক নতুনের মতো', 64, 304);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 30px "Noto Sans Bengali", sans-serif';
    ctx.fillText('বার্জার ওয়েদারকোট অ্যান্টি-ডার্ট সুপ্রিম', 64, 392);
    drawFrame();
  } else if (variant === 3) {
    // SHAH CEMENT PADMA BRIDGE GIANT BILLBOARD — REAL GOLDEN-HOUR PADMA BRIDGE AERIAL PHOTOGRAPH!
    const renderShah = (bgImg = null) => {
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 56, W, H - 56);
      } else {
        const g = ctx.createLinearGradient(0, 68, 0, H);
        g.addColorStop(0, '#fcd34d');
        g.addColorStop(0.45, '#0e7490');
        g.addColorStop(1, '#0f172a');
        ctx.fillStyle = g;
        ctx.fillRect(0, 68, W, H - 68);
      }
      // Soft dark gradient behind right-side Shah Cement emblem for commercial legibility
      const rg = ctx.createLinearGradient(W * 0.60, 220, W, H);
      rg.addColorStop(0, 'rgba(15,23,42,0)');
      rg.addColorStop(1, 'rgba(15,23,42,0.72)');
      ctx.fillStyle = rg;
      ctx.fillRect(W * 0.56, 200, W * 0.44, H - 200);

      // Top crisp white headline banner ("পদ্মায় স্বপ্নের যোগাযোগ")
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.fillRect(0, 0, W, 74);
      ctx.fillStyle = '#b91c1c';
      ctx.textAlign = 'center';
      ctx.font = '800 44px "Noto Sans Bengali", sans-serif';
      ctx.fillText('পদ্মায় স্বপ্নের যোগাযোগ', W * 0.5, 50);

      // Bottom-right Shah Cement official red-and-white badge
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 28px "Noto Sans Bengali", sans-serif';
      ctx.fillText('পদ্মা সেতু নির্মাণে গর্বিত সহযোগী', 816, 310);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(722, 332, 198, 128);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeRect(728, 338, 186, 116);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(748, 354); ctx.lineTo(894, 354); ctx.lineTo(876, 426); ctx.lineTo(766, 426);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 34px "Noto Sans Bengali", sans-serif';
      ctx.fillText('শাহ্', 821, 388);
      ctx.font = '700 22px "Noto Sans Bengali", sans-serif';
      ctx.fillText('সিমেন্ট', 821, 414);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderShah(null);
    loadRoyalOverlayImage('assets/royal_more/textures/billboard_padma_bg.webp', renderShah);
  } else if (variant === 4) {
    // Authentic Bright Orange Banglalink "FASTEST 4G" Commercial Billboard (1:1 step_221_shot_1 & step_76_shot_1!)
    const renderBL = (bgImg = null) => {
      const og = ctx.createLinearGradient(0, 0, W, H);
      og.addColorStop(0, '#f97316');
      og.addColorStop(0.55, '#ea580c');
      og.addColorStop(1, '#9a3412');
      ctx.fillStyle = og;
      ctx.fillRect(0, 0, W, H);
      if (bgImg) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(bgImg, 0, 0, W, H);
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(804, 34, 174, 48);
      ctx.fillStyle = '#ea580c';
      ctx.textAlign = 'center';
      ctx.font = '900 25px "Manrope", sans-serif';
      ctx.fillText('banglalink', 891, 65);
      ctx.save();
      ctx.shadowColor = 'rgba(67,20,7,0.55)';
      ctx.shadowBlur = 10;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 44px "Manrope", "Segoe UI", sans-serif';
      ctx.fillText('FASTEST 4G NETWORK', 72, 162);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 78px "Noto Sans Bengali", sans-serif';
      ctx.fillText('সবচেয়ে দ্রুত ৪জি', 72, 268);
      ctx.fillStyle = '#ffedd5';
      ctx.font = '700 36px "Noto Sans Bengali", sans-serif';
      ctx.fillText('খুলনাজুড়ে সুপারস্পিড ইন্টারনেট', 74, 346);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderBL(null);
    loadRoyalOverlayImage('assets/royal_more/textures/billboard_telecom_bg.webp', renderBL);
  } else if (variant === 6) {
    // INFINITY Mega Mall Festive Lifestyle Billboard above City Queens Clinic (real boutique photography + crisp serif branding!)
    const renderInf = (bgImg = null) => {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#f8fafc');
      g.addColorStop(0.58, '#f1f5f9');
      g.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (bgImg) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(560, 14, W - 574, H - 28);
        ctx.clip();
        ctx.drawImage(bgImg, 560, 14, W - 574, H - 28);
        ctx.restore();
        const fade = ctx.createLinearGradient(555, 0, 680, 0);
        fade.addColorStop(0, '#f1f5f9');
        fade.addColorStop(1, 'rgba(241,245,249,0)');
        ctx.fillStyle = fade;
        ctx.fillRect(550, 0, 140, H);
      }
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 2;
      for (const [sx, sy, sr] of [[140, 92, 34], [440, 78, 26]]) {
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#991b1b';
      ctx.font = '800 84px "Georgia", serif';
      ctx.fillText('INFINITY', 56, 224);
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 44px "Georgia", serif';
      ctx.fillText('Mega Mall', 188, 286);
      ctx.fillStyle = '#475569';
      ctx.font = '700 24px "Manrope", "Noto Sans Bengali", sans-serif';
      ctx.fillText('FESTIVE COLLECTION · KHULNA FLAGSHIP', 60, 362);
      drawFrame();
      tex.needsUpdate = true;
    };
    renderInf(null);
    loadRoyalOverlayImage('assets/royal_more/textures/interior_herlan.webp', renderInf);
  } else {
    // RANCON MOTORBIKES Sportbike Studio Billboard above Satkhira Adi Jadob Ghosh Dairy (real 150cc sportbike photo!)
    const renderMoto = (bgImg = null) => {
      if (bgImg) {
        ctx.drawImage(bgImg, 0, 0, W, H);
        const lg = ctx.createLinearGradient(0, 0, W * 0.52, 0);
        lg.addColorStop(0, 'rgba(9,13,22,0.82)');
        lg.addColorStop(1, 'rgba(9,13,22,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, W * 0.55, H);
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, W, H);
      }
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(54, 152, 92, 6);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = '800 64px "Manrope", "Segoe UI", sans-serif';
      ctx.fillText('RANCON', 54, 224);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 28px "Manrope", sans-serif';
      ctx.fillText('M O T O R B I K E S', 56, 268);
      ctx.fillStyle = '#bef264';
      ctx.font = '700 26px "Noto Sans Bengali", sans-serif';
      ctx.fillText('পাওয়ার ও পারফরম্যান্সে অপ্রতিদ্বন্দ্বী', 56, 336);
      ctx.restore();
      drawFrame();
      tex.needsUpdate = true;
    };
    renderMoto(null);
    loadRoyalOverlayImage('assets/royal_more/textures/billboard_sportbike_bg.webp', renderMoto);
  }

  return tex;
}

function makeRealKhulnaPitchAsphaltTex() {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  // Non-linear 32-bit avalanche hash (zero square/plaid checkerboard artifacts!)
  const hash2D = (ix, iy, s = 6089) => {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // Strictly periodic tileable 2D value noise (100% seamless across UV wrap boundaries)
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

  // Authentic dry matte Bangladeshi hot-mix bitumen pitch road (fine crushed stone aggregate, matched 1:1 with Satrasta KDA!)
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
  return tex;
}

function makeRealApartmentWindowTex(litWarm = false, seedVal = 501) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const ec = document.createElement('canvas');
  ec.width = 256;
  ec.height = 256;
  const ectx = ec.getContext('2d');
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 256);

  const rnd = seeded(seedVal);
  // Outer recessed concrete reveal + dark anodized aluminum window frame
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(8, 8, 240, 240);

  // 3-pane sliding glass with realistic sky reflection + interior curtains
  const paneW = 74;
  for (let p = 0; p < 3; p++) {
    const px = 14 + p * 78;
    const g = ctx.createLinearGradient(px, 14, px + paneW, 242);
    g.addColorStop(0, '#2a4359');
    g.addColorStop(0.5, '#172838');
    g.addColorStop(1, '#0d1721');
    ctx.fillStyle = g;
    ctx.fillRect(px, 14, paneW, 228);

    // Interior curtain folds on sides
    ctx.fillStyle = 'rgba(226,218,202,0.28)';
    ctx.fillRect(px + 2, 16, 20, 224);

    if (litWarm && (p === 1 || rnd() > 0.35)) {
      ectx.fillStyle = 'rgba(255,212,138,0.82)';
      ectx.fillRect(px + 18, 20, paneW - 22, 216);
    }
  }
  // Subtle horizontal Bangladeshi iron safety grille bars
  ctx.fillStyle = 'rgba(15,23,42,0.55)';
  for (let gy = 56; gy <= 208; gy += 38) {
    ctx.fillRect(12, gy, 232, 3);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissiveMap = new THREE.CanvasTexture(ec);
  return { map, emissiveMap };
}

function makeVerticalTowerSignTexture(text = 'HOTEL ROYAL INTERNATIONAL', bg = '#1e3a5f', fg = '#fef08a') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 512);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 118, 502);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 22px "Manrope", sans-serif';
  const chars = text.replace(/\s+/g, ' ').split('');
  const step = 468 / Math.max(1, chars.length);
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], 64, 24 + (i + 0.5) * step);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  loadRoyalOverlayImage('assets/royal_more/textures/coach_photo_blue.webp', (img) => {
    ctx.drawImage(img, W - 188, 12, 174, 106);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W - 188, 12, 174, 106);
    tex.needsUpdate = true;
  });
  return tex;
}

function makePlasterTexture(baseHex, seedVal = 401, { subtleBrick = false, darkStreak = 0.14 } = {}) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.055)' : `rgba(30,24,18,${0.035 + rnd() * 0.06})`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 4, 2 + rnd() * 4);
  }
  for (let i = 0; i < 36; i++) {
    const x = rnd() * 256;
    const h = 26 + rnd() * 95;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(22,26,22,${darkStreak})`);
    g.addColorStop(1, 'rgba(22,26,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 3 + rnd() * 7, h);
  }
  if (subtleBrick) {
    ctx.strokeStyle = 'rgba(24,18,14,0.22)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeTiledPedestalTexture(seedVal = 812) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 256, 256);
  // Crisp white ceramic tiles (matches S09 & S11!)
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      const v = 222 + Math.floor(rnd() * 18);
      ctx.fillStyle = `rgb(${v},${v},${v - 2})`;
      ctx.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  ctx.strokeStyle = 'rgba(80,85,90,0.42)';
  ctx.lineWidth = 2;
  for (let p = 0; p < 256; p += 32) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke();
  }
  // Authentic greenish-brown wet waterline stain at bottom (matches S09!)
  const wg = ctx.createLinearGradient(0, 175, 0, 256);
  wg.addColorStop(0, 'rgba(65,78,34,0)');
  wg.addColorStop(0.5, 'rgba(58,72,26,0.45)');
  wg.addColorStop(1, 'rgba(42,54,18,0.78)');
  ctx.fillStyle = wg;
  ctx.fillRect(0, 175, 256, 81);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeTigerCoatTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#c2591a');
  g.addColorStop(0.65, '#e07a24');
  g.addColorStop(1, '#f3d5a5');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // Crisp Bengal tiger dark vertical stripes
  ctx.fillStyle = '#181412';
  for (let x = 10; x < 256; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 8, 0);
    ctx.lineTo(x + 4 + ((x * 7) % 9), 150 + ((x * 13) % 65));
    ctx.lineTo(x - 2, 130 + ((x * 11) % 55));
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeFootpathTileTexture(seedVal = 515) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  // Authentic weathered KCC terracotta & grey interlocking Uni-Block pavers (matches S04 & B07!)
  ctx.fillStyle = '#9c9286';
  ctx.fillRect(0, 0, 256, 256);
  for (let gy = 0; gy < 8; gy++) {
    const rowOff = (gy % 2) * 16;
    for (let gx = -1; gx < 9; gx++) {
      const isTerra = (gx + gy) % 3 === 0;
      const v = (rnd() - 0.5) * 18;
      ctx.fillStyle = isTerra
        ? `rgb(${Math.round(166 + v)}, ${Math.round(108 + v * 0.7)}, ${Math.round(92 + v * 0.6)})`
        : `rgb(${Math.round(162 + v)}, ${Math.round(156 + v)}, ${Math.round(146 + v)})`;
      const px = gx * 32 + rowOff;
      const py = gy * 32;
      ctx.fillRect(px + 2, py + 2, 28, 28);
      ctx.strokeStyle = 'rgba(48,44,38,0.40)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, 30, 30);
    }
  }
  for (let d = 0; d < 900; d++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,250,240,0.06)' : 'rgba(30,26,22,0.08)';
    ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 2 + rnd() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeUrbanGroundTexture(seedVal = 619) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#7e7c76';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 104 + Math.floor(rnd() * 44);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 5},0.30)`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(38, 36);
  tex.anisotropy = 4;
  return tex;
}

function makeShutterTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#52606d';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    ctx.fillStyle = '#3e4c59';
    ctx.fillRect(0, y, 128, 3);
    ctx.fillStyle = '#7b8794';
    ctx.fillRect(0, y + 3, 128, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeChitinBumpTexture(seedVal = 777) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    const g = ctx.createLinearGradient(0, y, 0, y + 8);
    g.addColorStop(0, '#a6a6a6');
    g.addColorStop(0.5, '#727272');
    g.addColorStop(1, '#525252');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, 256, 8);
  }
  for (let i = 0; i < 1100; i++) {
    const v = 88 + Math.floor(rnd() * 90);
    ctx.fillStyle = `rgba(${v},${v},${v},0.24)`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 3, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function makeCurbStripeTexture(c1 = '#26272b', c2 = '#d9a326') {
  // Oriented along BOTH axes cleanly without high-frequency repeat so BoxGeometry top (U=X, V=Z) & sides show real 0.85m blocks!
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

function makeShopfrontGlassTexture(kind = 'sweets') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (kind === 'herlan') {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#7f1d1d');
    g.addColorStop(0.5, '#b91c1c');
    g.addColorStop(1, '#450a0a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#fef2f2';
    ctx.fillRect(16, 68, 224, 148);
    for (let y = 84; y < 200; y += 34) {
      ctx.fillStyle = '#fca5a5';
      ctx.fillRect(24, y + 20, 208, 4);
      for (let x = 30; x < 220; x += 24) {
        ctx.fillStyle = ['#dc2626', '#ec4899', '#f59e0b', '#1e293b'][(x + y) % 4];
        ctx.fillRect(x, y + 4, 14, 16);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HERLAN STORE', 128, 44);
  } else if (kind === 'fabrics') {
    ctx.fillStyle = '#fef2f2';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, 256, 48);
    for (let x = 18; x < 238; x += 30) {
      ctx.fillStyle = ['#ef4444', '#f59e0b', '#10b981', '#2563eb', '#9333ea', '#ec4899'][(x / 30) | 0 % 6];
      ctx.fillRect(x, 62, 22, 168);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('RAJDHANI FABRICS', 128, 32);
  } else if (kind === 'electronics') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(0, 0, 256, 46);
    for (let x = 22; x < 230; x += 52) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(x, 66, 40, 146);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 6, 76, 28, 54);
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('SMARTPHONES & SHOWROOM', 128, 30);
  } else if (kind === 'atm') {
    const g = ctx.createRadialGradient(128, 120, 14, 128, 128, 120);
    g.addColorStop(0, '#10b981');
    g.addColorStop(0.6, '#065f46');
    g.addColorStop(1, '#022c22');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(72, 66, 112, 154);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillRect(88, 86, 80, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('24/7 ATM', 128, 44);
  } else if (kind === 'bus') {
    ctx.fillStyle = '#0b2942';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(14, 16, 228, 22);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(20, 56, 216, 134);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(32, 70, 88, 56);
    ctx.fillRect(136, 70, 88, 56);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('AC TICKET COUNTER', 128, 168);
  } else if (kind === 'hospital') {
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 0, 256, 56);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(114, 88, 28, 84);
    ctx.fillRect(86, 116, 84, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('EMERGENCY 24H', 128, 36);
  } else if (kind === 'pharmacy') {
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(16, 54, 224, 180);
    for (let y = 72; y < 220; y += 36) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(22, y + 22, 212, 5);
      for (let x = 28; x < 220; x += 22) {
        ctx.fillStyle = ['#10b981', '#0ea5e9', '#ef4444', '#f59e0b'][(x + y) % 4];
        ctx.fillRect(x, y + 4, 15, 18);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('PHARMACY 24H', 128, 34);
  } else if (kind === 'telecom') {
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#0284c7');
    g.addColorStop(0.55, '#0f172a');
    g.addColorStop(1, '#064e3b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(0, 0, 128, 46);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(128, 0, 128, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('vivo', 64, 30);
    ctx.fillText('oppo', 192, 30);
    // Lit smartphone display tables inside glass
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(20, 152, 216, 14);
    for (let x = 28; x < 224; x += 28) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x, 126, 16, 24);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(x + 2, 72, 18, 38);
    }
  } else {
    // Illuminated Bengali sweetshop / dairy display case (matches G01 Satkhira Adi Jadob Ghosh Dairy!)
    ctx.fillStyle = kind === 'kacchi' ? '#451a03' : '#5c2d0c';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(12, 14, 232, 20);
    // Hanging terracotta curd pots (দইয়ের হাঁড়ি) at top of dairy window
    if (kind !== 'kacchi') {
      for (let x = 34; x <= 222; x += 46) {
        ctx.fillStyle = '#b45309';
        ctx.beginPath();
        ctx.arc(x, 54, 13, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let y = 80; y < 228; y += 46) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(16, y + 32, 224, 6);
      for (let x = 22; x < 226; x += 26) {
        ctx.fillStyle = ['#fef08a', '#fbbf24', '#f59e0b', '#fde68a', '#fb923c'][(x + y) % 5];
        ctx.fillRect(x, y + 8, 20, 22);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoyalBank(m) {
  const mkPlaster = (hex, seedVal, rough = 0.80, opts = {}) => {
    const tex = makePlasterTexture(hex, seedVal, opts);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: 0.03, envMapIntensity: 0.72 });
    attachDerivedPBRMaps(mat, tex, { strength: opts.subtleBrick ? 2.6 : 1.9, roughBase: rough, normalScale: 0.72 });
    return mat;
  };

  // Authentic Dry Matte Charcoal Khulna Bitumen Pitch Road (matched 1:1 with Satrasta KDA Avenue, ZERO plastic shine!)
  const royalAsphaltTex = makeRealKhulnaPitchAsphaltTex();
  const royalAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: royalAsphaltTex,
    roughness: 0.93,
    metalness: 0.0,
    envMapIntensity: 0.14,
  });
  attachDerivedPBRMaps(royalAsphaltMat, royalAsphaltTex, {
    strength: 0.95,
    roughBase: 0.93,
    roughSpread: 0.06,
    normalScale: 0.22,
    size: 512,
  });
  applyAsphaltMicroDetailShader(royalAsphaltMat, { mode: 'asphalt', bumpAmp: 0.09, cacheTag: 'royal_asphalt' });

  // Authentic Weathered Concrete Curb Blocks (0.85m block scale, zero barcode pinstripes!)
  const blackYellowCurbTex = makeCurbStripeTexture('#232529', '#d49b24');
  const blackWhiteCurbTex = makeCurbStripeTexture('#232529', '#e2e6ec');

  const winUnlit = makeRealApartmentWindowTex(false, 501);
  const winWarm = makeRealApartmentWindowTex(true, 509);
  const windowRealUnlitMat = new THREE.MeshStandardMaterial({
    map: winUnlit.map,
    roughness: 0.24,
    metalness: 0.18,
    envMapIntensity: 1.1,
  });
  const windowRealLitMat = new THREE.MeshStandardMaterial({
    map: winWarm.map,
    emissive: 0xffffff,
    emissiveMap: winWarm.emissiveMap,
    emissiveIntensity: 0.08,
    roughness: 0.24,
    metalness: 0.18,
    envMapIntensity: 1.1,
  });

  // --- PHOTOREALISTIC 1K WEBP TEXTURE LOADER + SOBEL NORMAL/ROUGHNESS PBR DERIVATION ---
  const royalPhotoLoader = new THREE.TextureLoader();
  const baseAssetUrl = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL.replace(/\/$/, '')
    : '';

  const loadRoyalPhotoMat = (relPath, {
    fallbackColor = 0x8a929a,
    tintHex = 0xffffff,
    repeat = null,
    clamp = false,
    rough = 0.72,
    metal = 0.06,
    envInt = 0.95,
    strength = 2.4,
    normalScale = 0.72,
    alsoEmissive = false,
    uvScale = null,
  } = {}) => {
    const mat = new THREE.MeshStandardMaterial({
      color: fallbackColor,
      roughness: rough,
      metalness: metal,
      envMapIntensity: envInt,
    });
    if (uvScale) mat.userData.uvScale = uvScale;
    incRoyalPending();
    royalPhotoLoader.load(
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
          }
          mat.needsUpdate = true;
        } finally {
          decRoyalPending();
        }
      },
      undefined,
      () => { decRoyalPending(); },
    );
    return mat;
  };

  // Real photographic Khulna red-and-grey herringbone brick footpath pavers (realistic 20cm KCC brick scale!)
  const footpathMat = loadRoyalPhotoMat('assets/royal_more/textures/khulna_pavers.webp', {
    fallbackColor: 0x9b7a6c,
    tintHex: 0xe6dcd3,
    repeat: [1, 1],
    rough: 0.84,
    metal: 0.02,
    strength: 2.3,
    normalScale: 0.68,
    uvScale: 1.55,
  });
  applyAsphaltMicroDetailShader(footpathMat, { mode: 'paver', bumpAmp: 0.08, cacheTag: 'royal_paver' });

  // Authentic Khulna alluvial soil / berm earth ground pad (replaces flat monotone grey sheet!)
  const urbanGroundTex = createPhotorealEarthTexture('land_soil', 16);
  const urbanGroundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: urbanGroundTex,
    roughness: 0.92,
    metalness: 0.01,
    envMapIntensity: 0.18,
  });
  urbanGroundMat.userData.uvScale = 14.0;
  attachDerivedPBRMaps(urbanGroundMat, urbanGroundTex, { strength: 2.0, roughBase: 0.92, normalScale: 0.56 });
  applyRealisticTerrainShader(urbanGroundMat, {
    mode: 'land',
    bumpAmp: 0.24,
    macroStrength: 0.26,
    cacheTag: 'royal_earth_ground',
  });

  // Real photographic weathered Khulna concrete & monsoon-patinated stucco
  const photoConcreteMat = loadRoyalPhotoMat('assets/royal_more/textures/khulna_concrete.webp', {
    fallbackColor: 0xa8a69e,
    repeat: [1, 1],
    rough: 0.84,
    metal: 0.03,
    strength: 2.1,
    normalScale: 0.62,
    uvScale: 2.8,
  });

  // Real photographic weathered dusty Khulna corrugated tin awning sheet (no blinding white grazing glare!)
  const corrugatedTinMat = loadRoyalPhotoMat('assets/royal_more/textures/corrugated_rusted_tin.webp', {
    fallbackColor: 0x7c766e,
    tintHex: 0xa4998c,
    repeat: [1, 1],
    rough: 0.74,
    metal: 0.26,
    envInt: 0.62,
    strength: 3.2,
    normalScale: 0.92,
    uvScale: 1.4,
  });

  // 6 Real 1:1 Photographic Corrugated Rolling Shutters (with iron latches, rusted bottom bar & brass padlocks!)
  const shutterMat = loadRoyalPhotoMat('assets/royal_more/textures/shutter_galvanized.webp', {
    fallbackColor: 0x9aa3ad, clamp: true, rough: 0.46, metal: 0.64, envInt: 1.25, strength: 2.9, normalScale: 0.86,
  });
  const shutterNavyMat = loadRoyalPhotoMat('assets/royal_more/textures/shutter_navy.webp', {
    fallbackColor: 0x26416b, clamp: true, rough: 0.48, metal: 0.52, envInt: 1.15, strength: 2.9, normalScale: 0.86,
  });
  const shutterDarkMat = loadRoyalPhotoMat('assets/royal_more/textures/shutter_charcoal.webp', {
    fallbackColor: 0x353230, clamp: true, rough: 0.50, metal: 0.50, envInt: 1.12, strength: 2.8, normalScale: 0.84,
  });
  const shutterTealMat = loadRoyalPhotoMat('assets/royal_more/textures/shutter_teal.webp', {
    fallbackColor: 0x1e5b63, clamp: true, rough: 0.48, metal: 0.50, envInt: 1.14, strength: 2.8, normalScale: 0.84,
  });
  const shutterTerraMat = loadRoyalPhotoMat('assets/royal_more/textures/shutter_terracotta.webp', {
    fallbackColor: 0x7c3a2d, clamp: true, rough: 0.52, metal: 0.46, envInt: 1.08, strength: 2.8, normalScale: 0.84,
  });
  const shutterRedMat = loadRoyalPhotoMat('assets/royal_more/textures/shutter_crimson.webp', {
    fallbackColor: 0x8f2222, clamp: true, rough: 0.48, metal: 0.48, envInt: 1.12, strength: 2.8, normalScale: 0.84,
  });

  // Real 1:1 Photographic Recessed Interior Room Plates + Commercial Glazing + Red Brick
  const intAtmMat = loadRoyalPhotoMat('assets/royal_more/textures/interior_bank_atm.webp', {
    fallbackColor: 0xdbeafe, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true,
  });
  const intSweetsMat = loadRoyalPhotoMat('assets/royal_more/textures/interior_sweetshop.webp', {
    fallbackColor: 0xfef08a, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true,
  });
  const intXiaomiMat = loadRoyalPhotoMat('assets/royal_more/textures/interior_xiaomi.webp', {
    fallbackColor: 0xffedd5, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true,
  });
  const intBusMat = loadRoyalPhotoMat('assets/royal_more/textures/interior_bus_counter.webp', {
    fallbackColor: 0xfef3c7, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true,
  });
  const intPharmMat = loadRoyalPhotoMat('assets/royal_more/textures/interior_pharmacy.webp', {
    fallbackColor: 0xecfdf5, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true,
  });
  const intHerlanMat = loadRoyalPhotoMat('assets/royal_more/textures/interior_herlan.webp', {
    fallbackColor: 0xffe4e6, clamp: true, rough: 0.42, metal: 0.05, strength: 0, alsoEmissive: true,
  });
  const mezWindowMat = loadRoyalPhotoMat('assets/royal_more/textures/mezzanine_window.webp', {
    fallbackColor: 0x26292e, clamp: true, rough: 0.12, metal: 0.28, envInt: 1.25, strength: 1.3, normalScale: 0.30,
  });
  const mezWindowLitMat = loadRoyalPhotoMat('assets/royal_more/textures/mezzanine_window.webp', {
    fallbackColor: 0x3b352c, tintHex: 0xfff3db, clamp: true, rough: 0.16, metal: 0.18, envInt: 0.95, strength: 1.2, normalScale: 0.28, alsoEmissive: true,
  });
  const redBrickPillarMat = loadRoyalPhotoMat('assets/royal_more/textures/red_brick_pillar.webp', {
    fallbackColor: 0xa94436, repeat: [1, 1], rough: 0.80, metal: 0.02, strength: 2.5, normalScale: 0.75, uvScale: 1.15,
  });
  const atmFrontMat = loadRoyalPhotoMat('assets/royal_more/textures/atm_crm_front.webp', {
    fallbackColor: 0x334155, clamp: true, rough: 0.28, metal: 0.36, envInt: 1.15, strength: 1.8, normalScale: 0.44, alsoEmissive: true,
  });
  const sweetShowcaseFrontMat = loadRoyalPhotoMat('assets/royal_more/textures/sweet_showcase_front.webp', {
    fallbackColor: 0xfde68a, clamp: true, rough: 0.22, metal: 0.12, envInt: 1.2, strength: 1.4, normalScale: 0.34, alsoEmissive: true,
  });
  const rasMahalDiamondMat = loadRoyalPhotoMat('assets/royal_more/textures/ras_mahal_diamond.webp', {
    fallbackColor: 0xd97706, clamp: true, rough: 0.34, metal: 0.08, strength: 1.5, normalScale: 0.38,
  });
  const whitewashWallMat = loadRoyalPhotoMat('assets/royal_more/textures/weathered_whitewash.webp', {
    fallbackColor: 0xe5e3dc, repeat: [1, 1], rough: 0.78, metal: 0.02, strength: 2.0, normalScale: 0.54, uvScale: 2.4,
  });

  // Brushed Aluminum-Composite Panel (ACP) Cassette Cladding Helper (recessed joints + micro-sheen!)
  const makeAcpCladdingMat = (baseHex, jointHex, rough = 0.30, metal = 0.24) => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, 'rgba(255,255,255,0.09)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.02)');
    g.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = (y % 4 === 0) ? 'rgba(255,255,255,0.02)' : 'rgba(0,0,0,0.02)';
      ctx.fillRect(0, y, 256, 1);
    }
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
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: metal, envMapIntensity: 1.25 });
    mat.userData.uvScale = 1.6;
    attachDerivedPBRMaps(mat, t, { strength: 1.9, roughBase: rough, normalScale: 0.48 });
    return mat;
  };

  const acpRedMat = makeAcpCladdingMat('#b91c1c', '#450a0a', 0.28, 0.24);
  const acpOrangeMat = makeAcpCladdingMat('#ea580c', '#7c2d12', 0.28, 0.22);
  const acpBlackMat = makeAcpCladdingMat('#14181f', '#05070a', 0.22, 0.34);
  const acpYellowMat = makeAcpCladdingMat('#eab308', '#713f12', 0.30, 0.20);

  // Authentic Portrait-Proportioned UCB Mustard-Yellow Cheek Wall with 3 Framed Posters (zero horizontal stretch!)
  const ucbYellowWallMat = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 640;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c89612';
    ctx.fillRect(0, 0, 256, 640);
    const r = seeded(771);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(55,36,8,0.06)';
      ctx.fillRect(r() * 256, r() * 640, 2 + r() * 6, 3 + r() * 8);
    }
    const cards = [
      { x: 14, title: 'উপায়', sub: 'ক্যাশ আউট', head: '#0f172a' },
      { x: 92, title: 'UCB', sub: 'সিআরএম', head: '#b91c1c' },
      { x: 170, title: 'ATM', sub: '২৪ ঘণ্টা', head: '#1e3a8a' },
    ];
    for (const cd of cards) {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(cd.x, 128, 72, 146);
      ctx.fillStyle = '#fefce8';
      ctx.fillRect(cd.x + 3, 131, 66, 140);
      ctx.fillStyle = cd.head;
      ctx.fillRect(cd.x + 3, 131, 66, 44);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 18px "Noto Sans Bengali", "Manrope", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cd.title, cd.x + 36, 159);
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 12px "Noto Sans Bengali", sans-serif';
      ctx.fillText(cd.sub, cd.x + 36, 206);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(cd.x + 12, 232, 48, 22);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, metalness: 0.04 });
    attachDerivedPBRMaps(mat, t, { strength: 1.5, roughBase: 0.72, normalScale: 0.42 });
    return mat;
  })();

  // Veined White Marble & Speckled Flamed Black Granite Step Materials (for Ras Mahal & EBL 365 stairs!)
  const marbleStepMat = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f1efe9';
    ctx.fillRect(0, 0, 256, 256);
    const r = seeded(884);
    ctx.strokeStyle = 'rgba(148,163,184,0.34)';
    for (let v = 0; v < 14; v++) {
      ctx.lineWidth = 1 + r() * 2.2;
      ctx.beginPath();
      let x = r() * 256;
      let y = 0;
      ctx.moveTo(x, y);
      for (let s = 1; s <= 5; s++) {
        x += (r() - 0.5) * 56;
        y = (s / 5) * 256;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(100,116,139,0.28)';
    ctx.fillRect(0, 126, 256, 2);
    ctx.fillRect(126, 0, 2, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.22, metalness: 0.05, clearcoat: 0.72, envMapIntensity: 1.2 });
    mat.userData.uvScale = 1.2;
    attachDerivedPBRMaps(mat, t, { strength: 1.5, roughBase: 0.22, normalScale: 0.36 });
    return mat;
  })();

  const blackGraniteStepMat = (() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1c2026';
    ctx.fillRect(0, 0, 256, 256);
    const r = seeded(889);
    for (let i = 0; i < 1800; i++) {
      const v = r();
      ctx.fillStyle = v > 0.7 ? 'rgba(203,213,225,0.16)' : (v > 0.35 ? 'rgba(71,85,105,0.22)' : 'rgba(0,0,0,0.30)');
      ctx.fillRect(r() * 256, r() * 256, 2, 2);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(0, 126, 256, 2);
    ctx.fillRect(126, 0, 2, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const mat = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.20, metalness: 0.14, clearcoat: 0.82, envMapIntensity: 1.35 });
    mat.userData.uvScale = 1.2;
    attachDerivedPBRMaps(mat, t, { strength: 1.8, roughBase: 0.20, normalScale: 0.42 });
    return mat;
  })();

  // Detailed 512x340 GREE Outdoor Split-AC Condenser Grille Texture (circular fan shroud + side louvers!)
  const acFrontMat = (() => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 340;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, 512, 340);
    ctx.strokeStyle = '#9ca3af';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 332);
    // Circular dark fan cavity + 3 fan blades + wire mesh rings on left
    const fcx = 176, fcy = 172, fr = 126;
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(fcx, fcy, fr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#374151';
    for (let b = 0; b < 3; b++) {
      const a = (b / 3) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(fcx, fcy);
      ctx.arc(fcx, fcy, fr * 0.86, a, a + 0.82);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(fcx, fcy, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(209,213,219,0.52)';
    ctx.lineWidth = 2.2;
    for (let rr = 28; rr <= fr; rr += 18) {
      ctx.beginPath(); ctx.arc(fcx, fcy, rr, 0, Math.PI * 2); ctx.stroke();
    }
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(fcx, fcy); ctx.lineTo(fcx + Math.cos(a) * fr, fcy + Math.sin(a) * fr); ctx.stroke();
    }
    // Right-hand horizontal service louvers + GREE metallic badge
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
    // Subtle weathered bottom rust drip
    const rg = ctx.createLinearGradient(0, 295, 0, 340);
    rg.addColorStop(0, 'rgba(120,53,15,0)');
    rg.addColorStop(1, 'rgba(120,53,15,0.22)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 295, 512, 45);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.44, metalness: 0.22 });
    attachDerivedPBRMaps(mat, t, { strength: 2.2, roughBase: 0.44, normalScale: 0.58 });
    return mat;
  })();

  // Transparent Architectural Storefront Glass with Sky Reflection, Corner Patch Fittings & Red ATM Privacy Band!
  const makeStorefrontGlassMat = (withRedBand = false) => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 384;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 512, 384);
    g.addColorStop(0, 'rgba(186,222,250,0.20)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(15,23,42,0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 384);
    // Crisp diagonal sky reflection band
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(84, 0); ctx.lineTo(162, 0); ctx.lineTo(48, 384); ctx.lineTo(-30, 384);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(352, 0); ctx.lineTo(392, 0); ctx.lineTo(286, 384); ctx.lineTo(246, 384);
    ctx.closePath(); ctx.fill();
    // Brushed stainless steel top/bottom door corner patch fittings
    ctx.fillStyle = 'rgba(226,232,240,0.94)';
    for (const px of [170, 314]) {
      ctx.fillRect(px, 10, 28, 12);
      ctx.fillRect(px, 362, 28, 14);
    }
    if (withRedBand) {
      // Authentic bank ATM crimson waist band + frosted white hairline stripes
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
      // Subtle green/red PUSH/PULL door decal sticker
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
      envMapIntensity: 1.48,
    });
  };
  const shopClearGlassMat = makeStorefrontGlassMat(false);
  const shopRedBandGlassMat = makeStorefrontGlassMat(true);

  // Soft Gradient Contact Ambient-Occlusion Strip Materials (grounds overhangs, awnings & steps!)
  const makeSoftContactAOMat = (fromTop = true, alpha = 0.54) => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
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
  const aoOverhangMat = makeSoftContactAOMat(true, 0.56);
  const aoGroundMat = makeSoftContactAOMat(false, 0.46);

  const tiledPedTex = makeTiledPedestalTexture(812);
  const tiledPedMat = new THREE.MeshStandardMaterial({ map: tiledPedTex, roughness: 0.30, metalness: 0.08 });
  attachDerivedPBRMaps(tiledPedMat, tiledPedTex, { strength: 2.0, roughBase: 0.30, normalScale: 0.55 });

  const tigerTex = makeTigerCoatTexture();
  const tigerMat = new THREE.MeshStandardMaterial({ map: tigerTex, roughness: 0.62, metalness: 0.05 });

  const chitinBump = makeChitinBumpTexture(777);

  const dispHerlanTex = makeShopfrontGlassTexture('herlan');
  const dispFabricsTex = makeShopfrontGlassTexture('fabrics');
  const dispElecTex = makeShopfrontGlassTexture('electronics');
  const dispTelecomTex = makeShopfrontGlassTexture('telecom');
  const dispAtmTex = makeShopfrontGlassTexture('atm');
  const dispBusTex = makeShopfrontGlassTexture('bus');
  const dispHospTex = makeShopfrontGlassTexture('hospital');
  const dispKacchiTex = makeShopfrontGlassTexture('kacchi');
  const dispSweetsTex = makeShopfrontGlassTexture('sweets');
  const dispPharmTex = makeShopfrontGlassTexture('pharmacy');

  const bank = {
    asphalt: royalAsphaltMat,
    footpath: footpathMat,
    urbanGround: urbanGroundMat,
    shutter: shutterMat,
    shutterNavy: shutterNavyMat,
    shutterDark: shutterDarkMat,
    shutterTeal: shutterTealMat,
    shutterTerra: shutterTerraMat,
    shutterRed: shutterRedMat,
    intAtm: intAtmMat,
    intSweets: intSweetsMat,
    intXiaomi: intXiaomiMat,
    intBus: intBusMat,
    intPharm: intPharmMat,
    intHerlan: intHerlanMat,
    mezWindow: mezWindowMat,
    redBrickPillar: redBrickPillarMat,
    atmFront: atmFrontMat,
    sweetShowcaseFront: sweetShowcaseFrontMat,
    rasMahalDiamond: rasMahalDiamondMat,
    whitewashWall: whitewashWallMat,
    acpRed: acpRedMat,
    acpOrange: acpOrangeMat,
    acpBlack: acpBlackMat,
    acpYellow: acpYellowMat,
    ucbYellowWall: ucbYellowWallMat,
    acFront: acFrontMat,
    shopClearGlass: shopClearGlassMat,
    shopRedBandGlass: shopRedBandGlassMat,
    aoOverhang: aoOverhangMat,
    aoGround: aoGroundMat,
    doormatGreen: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.94 }),
    doormatRubber: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.92 }),
    warmWood: mkPlaster('#6b4423', 288, 0.58),
    tiledPed: tiledPedMat,
    tigerCoat: tigerMat,
    windowRealUnlit: mezWindowMat,
    windowRealLit: mezWindowLitMat,
    mezWindowLit: mezWindowLitMat,
    trussGreen: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.52, metalness: 0.35 }),
    brick: m.brick || mkPlaster('#9b4634', 101, 0.88, { subtleBrick: true }),
    concrete: photoConcreteMat,
    darkConcrete: m.darkConcrete || mkPlaster('#4b4f52', 103, 0.90),
    // Hotel Royal International authentic cream/sand palette (B02, B01, B07, S03)
    royalCream: mkPlaster('#e8dfc8', 201, 0.74),
    royalSand: mkPlaster('#d2c3a4', 202, 0.78),
    royalTerracotta: mkPlaster('#b24b3a', 203, 0.82, { subtleBrick: true }),
    herlanRed: acpRedMat,
    xiaomiOrange: acpOrangeMat,
    // Hotel Castle Salam authentic dusty-pink masonry frame & maroon canopy (B03, S13, B08, B05)
    castlePink: mkPlaster('#d99198', 211, 0.72),
    castlePinkDeep: mkPlaster('#b86d76', 212, 0.74),
    castleCanopyMaroon: new THREE.MeshStandardMaterial({ color: 0x5c2428, roughness: 0.48, metalness: 0.18 }),
    castleBlueGlass: new THREE.MeshPhysicalMaterial({
      color: 0x1e5c8c,
      roughness: 0.06,
      metalness: 0.28,
      clearcoat: 0.98,
      envMapIntensity: 1.85,
    }),
    castleGreenGlass: new THREE.MeshPhysicalMaterial({
      color: 0x1d7a64,
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 0.92,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 1.65,
    }),
    warmOchre: mkPlaster('#c9975b', 213, 0.80),
    paleBlueWall: mkPlaster('#b8cde0', 214, 0.76),
    modernWhite: mkPlaster('#eef2f6', 204, 0.68),
    modernSlate: mkPlaster('#334155', 205, 0.62),
    hospitalBlue: mkPlaster('#0284c7', 206, 0.62),
    emeraldWall: mkPlaster('#065f46', 207, 0.68),
    sageWall: mkPlaster('#9bb0a3', 208, 0.80),
    dairyYellow: mkPlaster('#eab308', 219, 0.76),
    corrugatedTin: corrugatedTinMat,
    awningBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62, metalness: 0.14 }),
    awningGreen: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.64, metalness: 0.12 }),
    awningRed: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.64, metalness: 0.12 }),
    marbleWhite: marbleStepMat,
    blackGranite: blackGraniteStepMat,
    curbBlackYellow: new THREE.MeshStandardMaterial({ map: blackYellowCurbTex, roughness: 0.74 }),
    curbBlackWhite: new THREE.MeshStandardMaterial({ map: blackWhiteCurbTex, roughness: 0.76 }),
    roadLineWhite: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82 }),
    roadLineYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.78 }),
    glassCurtain: new THREE.MeshPhysicalMaterial({
      color: 0x122c3e,
      roughness: 0.07,
      metalness: 0.25,
      clearcoat: 0.96,
      envMapIntensity: 1.75,
    }),
    glassLobby: new THREE.MeshPhysicalMaterial({
      color: 0x1e4c68,
      roughness: 0.08,
      metalness: 0.18,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.65,
      envMapIntensity: 1.6,
    }),
    warmWindowLit: new THREE.MeshStandardMaterial({
      color: 0xffebb8,
      emissive: 0xffcf70,
      emissiveIntensity: 0.35,
      roughness: 0.24,
    }),
    coolWindowLit: new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.30,
      roughness: 0.24,
    }),
    goldMetal: new THREE.MeshPhysicalMaterial({
      color: 0xf5b82e,
      roughness: 0.20,
      metalness: 0.88,
      clearcoat: 0.70,
      envMapIntensity: 1.65,
    }),
    stainlessChrome: new THREE.MeshPhysicalMaterial({
      color: 0xe8eef4,
      roughness: 0.14,
      metalness: 0.95,
      clearcoat: 0.90,
      envMapIntensity: 1.9,
    }),
    galvanizedPole: new THREE.MeshStandardMaterial({
      color: 0xaeb7c0,
      roughness: 0.34,
      metalness: 0.76,
      envMapIntensity: 1.3,
    }),
    prawnChitin: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.44,
      metalness: 0.14,
      clearcoat: 0.26,
      clearcoatRoughness: 0.36,
      bumpMap: chitinBump,
      bumpScale: 0.045,
      envMapIntensity: 0.50,
    }),
    prawnWhisker: new THREE.MeshPhysicalMaterial({
      color: 0x1e3a4c,
      roughness: 0.24,
      metalness: 0.25,
      clearcoat: 0.85,
    }),
    prawnEye: new THREE.MeshPhysicalMaterial({
      color: 0x0b0f14,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
    }),
    fountainBrickVC: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
      bumpMap: chitinBump,
      bumpScale: 0.03,
    }),
    fountainBasinVC: new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.06,
    }),
    fountainNozzleTeal: new THREE.MeshStandardMaterial({
      color: 0x0d7a7e,
      roughness: 0.32,
      metalness: 0.65,
    }),
    steelDark: new THREE.MeshStandardMaterial({ color: 0x1e252c, roughness: 0.44, metalness: 0.74 }),
    aluminum: new THREE.MeshStandardMaterial({ color: 0xd1dae2, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.3 }),
    // Authentic greenish-teal reflective basin water (matches S09 & S10!)
    fountainWater: new THREE.MeshPhysicalMaterial({
      color: 0x3b6e4c,
      emissive: 0x133824,
      emissiveIntensity: 0.20,
      roughness: 0.06,
      metalness: 0.16,
      transparent: true,
      opacity: 0.86,
      clearcoat: 1.0,
      envMapIntensity: 1.85,
    }),
    sprayJet: new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.14,
      roughness: 0.18,
    }),
    grassTurf: (() => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#5c4f3d'; // realistic Khulna sandy-loam median earth
      ctx.fillRect(0, 0, 256, 256);
      const r = seeded(3141);
      for (let i = 0; i < 2400; i++) {
        const x = r() * 256;
        const y = r() * 256;
        const g = r();
        ctx.fillStyle = g > 0.58 ? 'rgba(46,78,38,0.48)' : (g > 0.25 ? 'rgba(98,85,64,0.42)' : 'rgba(44,36,26,0.40)');
        ctx.fillRect(x, y, 2 + r() * 5, 2 + r() * 5);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 6);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.94 });
    })(),
    foliageDeep: new THREE.MeshStandardMaterial({ color: 0x1f5c2e, roughness: 0.90 }),
    medianShrubSpray: (() => {
      const S = 256;
      const c = document.createElement('canvas');
      c.width = S;
      c.height = S;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, S, S);
      const r = seeded(8842);
      // Wild grass blades at base + natural feathered Khulna road-divider foliage & red Ixora blossoms
      for (let i = 0; i < 42; i++) {
        const x0 = 28 + r() * (S - 56);
        const h = 48 + r() * 88;
        const bend = (r() - 0.5) * 44;
        ctx.strokeStyle = i % 3 === 0 ? '#2b5226' : (i % 3 === 1 ? '#39662d' : '#21421e');
        ctx.lineWidth = 3 + r() * 3;
        ctx.beginPath();
        ctx.moveTo(x0, S - 4);
        ctx.quadraticCurveTo(x0 + bend * 0.5, S - h * 0.55, x0 + bend, S - h);
        ctx.stroke();
      }
      const leafCols = ['#1e421e', '#295426', '#34632c', '#3e7031', '#244a22'];
      for (let i = 0; i < 65; i++) {
        const lx = 34 + r() * (S - 68);
        const ly = 36 + r() * (S - 86);
        const rw = 12 + r() * 14;
        const rh = 6 + r() * 5;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate((r() - 0.5) * Math.PI);
        ctx.fillStyle = leafCols[i % leafCols.length];
        ctx.beginPath();
        ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      for (let i = 0; i < 10; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#c83228' : '#d96b27';
        ctx.beginPath();
        ctx.arc(48 + r() * (S - 96), 54 + r() * (S - 120), 4 + r() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.86 });
    })(),
    flowerRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.82 }),
    flowerGold: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.82 }),
    redCarpet: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.86 }),
    policeBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.15 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffd98a, emissiveIntensity: 0.85 }),
    uplightCyan: new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.65 }),
    uplightGold: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.75 }),
    busGreen: new THREE.MeshPhysicalMaterial({ color: 0x047857, roughness: 0.20, metalness: 0.25, clearcoat: 0.95, envMapIntensity: 1.5 }),
    busYellow: new THREE.MeshPhysicalMaterial({ color: 0xeab308, roughness: 0.18, metalness: 0.24, clearcoat: 0.95, envMapIntensity: 1.5 }),
    busBlue: new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, roughness: 0.20, metalness: 0.28, clearcoat: 0.95, envMapIntensity: 1.5 }),
    busRed: new THREE.MeshPhysicalMaterial({ color: 0xb91c1c, roughness: 0.20, metalness: 0.25, clearcoat: 0.95, envMapIntensity: 1.5 }),
    carSilver: new THREE.MeshPhysicalMaterial({ color: 0xcbd5e1, roughness: 0.18, metalness: 0.72, clearcoat: 0.92 }),
    carNavy: new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.20, metalness: 0.55, clearcoat: 0.92 }),
    busAccent: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }),
    tireBlack: new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.88 }),
    acBox: mkPlaster('#dde2e6', 299, 0.50, { darkStreak: 0.03 }),
    waterTank: new THREE.MeshPhysicalMaterial({ color: 0x12181f, roughness: 0.40, clearcoat: 0.35 }),
    wireBlack: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82 }),
    dispHerlan: new THREE.MeshStandardMaterial({ map: dispHerlanTex, emissive: 0xef4444, emissiveMap: dispHerlanTex, emissiveIntensity: 0.65 }),
    dispFabrics: new THREE.MeshStandardMaterial({ map: dispFabricsTex, emissive: 0xfca5a5, emissiveMap: dispFabricsTex, emissiveIntensity: 0.55 }),
    dispElec: new THREE.MeshStandardMaterial({ map: dispElecTex, emissive: 0x38bdf8, emissiveMap: dispElecTex, emissiveIntensity: 0.65 }),
    dispTelecom: new THREE.MeshStandardMaterial({ map: dispTelecomTex, emissive: 0x38bdf8, emissiveMap: dispTelecomTex, emissiveIntensity: 0.68 }),
    dispAtm: new THREE.MeshStandardMaterial({ map: dispAtmTex, emissive: 0x10b981, emissiveMap: dispAtmTex, emissiveIntensity: 0.75 }),
    dispBus: new THREE.MeshStandardMaterial({ map: dispBusTex, emissive: 0x38bdf8, emissiveMap: dispBusTex, emissiveIntensity: 0.60 }),
    dispHosp: new THREE.MeshStandardMaterial({ map: dispHospTex, emissive: 0x93c5fd, emissiveMap: dispHospTex, emissiveIntensity: 0.60 }),
    dispKacchi: new THREE.MeshStandardMaterial({ map: dispKacchiTex, emissive: 0xfbbf24, emissiveMap: dispKacchiTex, emissiveIntensity: 0.70 }),
    dispSweets: new THREE.MeshStandardMaterial({ map: dispSweetsTex, emissive: 0xfde047, emissiveMap: dispSweetsTex, emissiveIntensity: 0.70 }),
    dispPharm: new THREE.MeshStandardMaterial({ map: dispPharmTex, emissive: 0x34d399, emissiveMap: dispPharmTex, emissiveIntensity: 0.65 }),
    emissiveList: [],
  };

  bank.emissiveList.push(
    { mat: bank.windowRealLit, day: 0.04, night: 1.48 },
    { mat: bank.warmWindowLit, day: 0.06, night: 1.65 },
    { mat: bank.coolWindowLit, day: 0.05, night: 1.45 },
    { mat: bank.lampGlow, day: 0.25, night: 3.40 },
    { mat: bank.uplightCyan, day: 0.16, night: 2.60 },
    { mat: bank.uplightGold, day: 0.20, night: 2.80 },
    { mat: bank.fountainWater, day: 0.10, night: 0.95 },
    { mat: bank.sprayJet, day: 0.18, night: 1.50 },
    { mat: bank.dispHerlan, day: 0.16, night: 1.55 },
    { mat: bank.dispFabrics, day: 0.14, night: 1.40 },
    { mat: bank.dispElec, day: 0.16, night: 1.55 },
    { mat: bank.dispTelecom, day: 0.18, night: 1.58 },
    { mat: bank.dispAtm, day: 0.22, night: 1.65 },
    { mat: bank.dispBus, day: 0.16, night: 1.45 },
    { mat: bank.dispHosp, day: 0.50, night: 1.55 },
    { mat: bank.dispKacchi, day: 0.60, night: 1.65 },
    { mat: bank.dispSweets, day: 0.60, night: 1.65 },
    { mat: bank.dispPharm, day: 0.55, night: 1.60 },
    { mat: bank.intAtm, day: 0.62, night: 1.54 },
    { mat: bank.intSweets, day: 0.64, night: 1.60 },
    { mat: bank.intXiaomi, day: 0.64, night: 1.58 },
    { mat: bank.intBus, day: 0.62, night: 1.55 },
    { mat: bank.intPharm, day: 0.64, night: 1.58 },
    { mat: bank.intHerlan, day: 0.60, night: 1.54 },
    { mat: bank.atmFront, day: 0.34, night: 1.18 },
    { mat: bank.sweetShowcaseFront, day: 0.52, night: 1.45 },
    { mat: bank.mezWindowLit, day: 0.14, night: 1.32 },
  );

  return bank;
}

/* ============================================================================
 * COLLISION & WALKABLE-FOOTPATH REGISTRY (SOLID OBSTACLES + STEP-UP FOOTPATHS)
 * ========================================================================== */
function createPhysicsRegistry() {
  const circles = [];
  const obbs = [];
  const walkableSlabs = [];

  function addCircle(x, z, r, maxH = 12.0) {
    circles.push({ x, z, r, maxH });
  }

  function addOBB(cx, cz, width, depth, rotY = 0, maxH = 24.0) {
    obbs.push({
      cx,
      cz,
      hx: width * 0.5,
      hz: depth * 0.5,
      cos: Math.cos(rotY),
      sin: Math.sin(rotY),
      maxH,
    });
  }

  function addWalkableSlab(cx, cz, width, depth, rotY = 0, topY = 0.16) {
    walkableSlabs.push({
      cx,
      cz,
      hx: width * 0.5,
      hz: depth * 0.5,
      cos: Math.cos(rotY),
      sin: Math.sin(rotY),
      topY,
    });
  }

  function getGroundHeight(pos) {
    const dxC = pos.x - ROYAL_MORE_CENTER.x;
    const dzC = pos.z - ROYAL_MORE_CENTER.z;
    if (dxC * dxC + dzC * dzC > 165 * 165) return 0.0;

    let bestY = 0.0;
    for (let i = 0; i < walkableSlabs.length; i++) {
      const s = walkableSlabs[i];
      const dx = pos.x - s.cx;
      const dz = pos.z - s.cz;
      const lx = dx * s.cos - dz * s.sin;
      const lz = dx * s.sin + dz * s.cos;
      if (Math.abs(lx) <= s.hx + 0.02 && Math.abs(lz) <= s.hz + 0.02) {
        if (s.topY > bestY) bestY = s.topY;
      }
    }
    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0) {
    const dxC = pos.x - ROYAL_MORE_CENTER.x;
    const dzC = pos.z - ROYAL_MORE_CENTER.z;
    if (dxC * dxC + dzC * dzC > 165 * 165) return;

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
          const push = minD - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        } else {
          pos.x += minD;
        }
      }
    }

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < obbs.length; i++) {
        const b = obbs[i];
        if (footY >= b.maxH) continue;
        const dx = pos.x - b.cx;
        const dz = pos.z - b.cz;
        const maxExtent = b.hx + b.hz + radius + 0.5;
        if (Math.abs(dx) > maxExtent || Math.abs(dz) > maxExtent) continue;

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
    }
  }

  return { addCircle, addOBB, addWalkableSlab, getGroundHeight, applyCollisions };
}

function addSignBox(dynamicG, bank, opts, pos, rotY, w, h) {
  const tex = makeLightBoxTexture(opts);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xfff8e8,
    emissiveMap: tex,
    emissiveIntensity: 0.10,
    roughness: opts.flex ? 0.48 : 0.36,
    metalness: opts.flex ? 0.06 : 0.16,
    side: THREE.DoubleSide,
  });
  attachDerivedPBRMaps(mat, tex, { strength: 1.6, roughBase: opts.flex ? 0.48 : 0.36, normalScale: 0.42 });
  bank.emissiveList.push({ mat, day: 0.08, night: 0.96 });

  const grp = new THREE.Group();
  grp.position.set(pos[0], pos[1], pos[2]);
  grp.rotation.y = rotY;

  const depth = opts.depth || 0.14;
  // Dark steel backing cabinet + optional brushed aluminum bezel (or sleek frameless ACP box when opts.frameless!)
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

  // Optional curved gooseneck LED floodlight arms mounted along top of signboard
  if (opts.floodlights) {
    const count = typeof opts.floodlights === 'number' ? opts.floodlights : Math.max(2, Math.min(4, Math.round(w / 2.2)));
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

function addSplitAcUnit(parent, bank, [x, y, z], rotY = 0) {
  const acG = new THREE.Group();
  acG.position.set(x, y, z);
  acG.rotation.y = rotY;
  // Powder-coated outdoor condenser cabinet + 1:1 GREE fan grille face + L-brackets + insulated copper line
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

function addWallMeterBox(parent, bank, [x, y, z]) {
  box(parent, [0.26, 0.38, 0.12], [x, y, z], bank.modernSlate);
  box(parent, [0.16, 0.12, 0.02], [x, y + 0.06, z + 0.065], bank.glassLobby);
  cylinder(parent, 0.016, 0.016, 1.55, [x + 0.06, y + 0.88, z - 0.01], bank.galvanizedPole, 5);
}

/**
 * Builds an authentic 3D recessed storefront bay (1:1 non-worldUV photographic shutters OR
 * 1.35m-deep 3D shop interior + architectural glass doors, patch fittings, steps & Contact AO!).
 */
function addReal3DStorefrontBay(g, dg, bank, {
  cx = 0,
  frontZ = 0,
  w = 3.4,
  h = 2.58,
  baseY = 0.16,
  kind = 'shutter', // 'shutter' | 'glass'
  shutterMat = bank.shutter,
  interiorKind = 'atm', // 'atm' | 'sweets' | 'xiaomi' | 'bus' | 'pharm' | 'hosp' | 'fabrics'
  redBandGlass = false,
  partialTopShutter = 0,
  steps = 0,
  stepMat = bank.marbleWhite,
  runnerCarpet = false,
  mullionMat = bank.steelDark,
}) {
  const innerW = Math.max(1.2, w - 0.24);

  // Soft Contact AO shadow strip under fascia/awning & along threshold base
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
      box(g, [sw, stepH, sd], [cx, sy, sz], stepMat, { uvScale: 1.2 });
      if (runnerCarpet) {
        box(g, [Math.min(1.15, sw * 0.36), stepH + 0.012, sd + 0.01], [cx, sy + 0.004, sz], bank.redCarpet);
      }
    }
  }

  const floorY = baseY + steps * 0.12;
  const openH = h - steps * 0.12;

  if (kind === 'shutter') {
    // Recessed reveal jambs + steel U-channel side guide tracks + cylindrical overhead shutter hood drum
    box(g, [0.06, openH, 0.16], [cx - innerW * 0.5 - 0.03, floorY + openH * 0.5, frontZ - 0.04], bank.steelDark);
    box(g, [0.06, openH, 0.16], [cx + innerW * 0.5 + 0.03, floorY + openH * 0.5, frontZ - 0.04], bank.steelDark);
    const hoodGeo = new THREE.CylinderGeometry(0.14, 0.14, innerW + 0.12, 12);
    hoodGeo.rotateZ(Math.PI * 0.5);
    hoodGeo.translate(cx, floorY + openH - 0.08, frontZ + 0.02);
    g.add(new THREE.Mesh(hoodGeo, bank.galvanizedPole));
    box(g, [innerW + 0.14, 0.24, 0.24], [cx, floorY + openH - 0.08, frontZ + 0.01], bank.steelDark);

    // 1:1 UV non-worldUV BoxGeometry so the photographic shutter + bottom bar + brass padlocks map edge-to-edge!
    const shH = Math.max(1.2, openH - 0.20);
    const shMesh = new THREE.Mesh(new THREE.BoxGeometry(innerW, shH, 0.055), shutterMat);
    shMesh.position.set(cx, floorY + shH * 0.5 + 0.02, frontZ - 0.06);
    shMesh.castShadow = true;
    shMesh.receiveShadow = true;
    g.add(shMesh);

    // Concrete threshold sill
    box(g, [innerW + 0.16, 0.05, 0.22], [cx, floorY + 0.025, frontZ + 0.03], bank.darkConcrete);
    return;
  }

  // --- RECESSED 1.35m-DEEP 3D GLAZED SHOP / ATM SHOWROOM ---
  const roomD = 1.34;
  const zBack = frontZ - roomD;
  const zMid = frontZ - roomD * 0.5;

  // Interior floor, ceiling soffit, side walls & glowing LED ceiling strips
  box(g, [innerW + 0.08, 0.08, roomD + 0.12], [cx, floorY - 0.02, zMid], bank.marbleWhite, { uvScale: 1.5 });
  box(g, [innerW + 0.08, 0.08, roomD + 0.12], [cx, floorY + openH - 0.02, zMid], bank.modernWhite);
  const sideWallMat = (interiorKind === 'sweets' || interiorKind === 'xiaomi') ? bank.warmWood : bank.modernWhite;
  box(g, [0.08, openH, roomD], [cx - innerW * 0.5 - 0.03, floorY + openH * 0.5, zMid], sideWallMat);
  box(g, [0.08, openH, roomD], [cx + innerW * 0.5 + 0.03, floorY + openH * 0.5, zMid], sideWallMat);

  for (const lx of [-innerW * 0.26, innerW * 0.26]) {
    box(dg, [0.22, 0.03, roomD * 0.68], [cx + lx, floorY + openH - 0.07, zMid], bank.lampGlow, { castShadow: false });
  }

  // Photographic 1:1 perspective interior mural on the recessed back wall (ZERO low-res procedural murals!)
  let backMuralMat = bank.intAtm;
  if (interiorKind === 'sweets') backMuralMat = bank.intSweets;
  else if (interiorKind === 'xiaomi') backMuralMat = bank.intXiaomi;
  else if (interiorKind === 'bus') backMuralMat = bank.intBus;
  else if (interiorKind === 'pharm' || interiorKind === 'hosp') backMuralMat = bank.intPharm;
  else if (interiorKind === 'fabrics') backMuralMat = bank.intHerlan;

  box(g, [innerW + 0.12, openH + 0.08, 0.08], [cx, floorY + openH * 0.5, zBack - 0.05], bank.steelDark);
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(innerW, openH - 0.06), backMuralMat);
  mural.position.set(cx, floorY + openH * 0.5, zBack + 0.02);
  dg.add(mural);

  // Genuine Photo-Textured 3D Interior Furniture visible through the clear glass storefront!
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
    // Ceiling CCTV security dome camera + stainless waste bin
    const camDome = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), bank.steelDark);
    camDome.position.set(cx - innerW * 0.34, floorY + openH - 0.08, frontZ - 0.36);
    g.add(camDome);
    cylinder(g, 0.13, 0.11, 0.36, [cx + innerW * 0.36, floorY + 0.18, zMid + 0.22], bank.steelDark, 8);
  } else if (interiorKind === 'sweets') {
    const cw = Math.min(innerW - 0.36, 2.65);
    box(g, [cw, 0.44, 0.58], [cx, floorY + 0.22, frontZ - 0.54], bank.aluminum);
    box(g, [cw + 0.04, 0.045, 0.60], [cx, floorY + 1.12, frontZ - 0.54], bank.stainlessChrome);
    const trayFront = new THREE.Mesh(new THREE.PlaneGeometry(cw - 0.04, 0.66), bank.sweetShowcaseFront);
    trayFront.position.set(cx, floorY + 0.77, frontZ - 0.245);
    dg.add(trayFront);
  } else if (interiorKind === 'xiaomi') {
    const tw = Math.min(innerW - 0.55, 2.2);
    box(g, [tw, 0.07, 0.68], [cx, floorY + 0.82, frontZ - 0.62], bank.warmWood);
    box(g, [0.12, 0.80, 0.52], [cx - tw * 0.40, floorY + 0.40, frontZ - 0.62], bank.warmWood);
    box(g, [0.12, 0.80, 0.52], [cx + tw * 0.40, floorY + 0.40, frontZ - 0.62], bank.warmWood);
    for (let px = -tw * 0.32; px <= tw * 0.33; px += 0.38) {
      box(dg, [0.12, 0.18, 0.08], [cx + px, floorY + 0.94, frontZ - 0.62], bank.coolWindowLit, { castShadow: false });
    }
  } else if (interiorKind === 'bus') {
    box(g, [Math.min(innerW - 0.4, 2.1), 0.82, 0.52], [cx, floorY + 0.41, frontZ - 0.62], bank.warmWood);
    box(dg, [0.38, 0.26, 0.05], [cx - 0.25, floorY + 0.98, frontZ - 0.60], bank.coolWindowLit, { castShadow: false });
    box(g, [Math.min(innerW * 0.42, 1.25), 0.06, 0.36], [cx + innerW * 0.22, floorY + 0.44, frontZ - 0.28], bank.policeBlue);
  }

  // Architectural Aluminum/Dark-Anodized Storefront Frame, Double Glass Doors & Chrome Pull Handles!
  const glassZ = frontZ - 0.05;
  const glassMat = redBandGlass ? bank.shopRedBandGlass : bank.shopClearGlass;
  const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(innerW, openH - 0.08), glassMat);
  glassPane.position.set(cx, floorY + openH * 0.5, glassZ);
  glassPane.renderOrder = 2;
  dg.add(glassPane);

  const doorHalf = Math.min(0.48, innerW * 0.24);
  for (const mx of [-innerW * 0.5, -doorHalf, 0, doorHalf, innerW * 0.5]) {
    box(g, [0.055, openH, 0.10], [cx + mx, floorY + openH * 0.5, glassZ + 0.01], mullionMat);
  }
  box(g, [innerW + 0.08, 0.06, 0.11], [cx, floorY + openH - 0.03, glassZ + 0.01], mullionMat);
  box(g, [innerW + 0.08, 0.055, 0.10], [cx, floorY + openH - 0.46, glassZ + 0.01], mullionMat);
  box(g, [innerW + 0.08, 0.06, 0.11], [cx, floorY + 0.03, glassZ + 0.01], mullionMat);

  // Twin vertical stainless steel tubular push/pull handles
  cylinder(g, 0.015, 0.015, 0.52, [cx - 0.11, floorY + 1.12, glassZ + 0.06], bank.stainlessChrome, 6);
  cylinder(g, 0.015, 0.015, 0.52, [cx + 0.11, floorY + 1.12, glassZ + 0.06], bank.stainlessChrome, 6);

  // Optional partial rolled-down galvanized shutter at top of portal (exact UCB ATM look in Street View!)
  if (partialTopShutter > 0.05) {
    const psMesh = new THREE.Mesh(new THREE.BoxGeometry(innerW, partialTopShutter, 0.055), bank.shutter);
    psMesh.position.set(cx, floorY + openH - partialTopShutter * 0.5 - 0.04, glassZ + 0.04);
    g.add(psMesh);
  }

  // Ribbed green turf / dark rubber welcome doormat outside door
  const matZ = steps > 0 ? (frontZ + steps * 0.28 + 0.30) : (frontZ + 0.32);
  const matY = steps > 0 ? (baseY + 0.015) : (floorY + 0.015);
  box(g, [Math.min(1.35, innerW * 0.62), 0.024, 0.48], [cx, matY, matZ], redBandGlass ? bank.doormatRubber : bank.doormatGreen);
}

function addRotBox(parent, size, pos, mat, rotY = 0, opts = {}) {
  const mesh = box(parent, size, pos, mat, opts);
  if (rotY) mesh.rotation.y = rotY;
  return mesh;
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

function addFlatPitchApron(parent, [width, depth], [cx, y, cz], mat, rotY = 0, uvScale = 6.4) {
  const geo = new THREE.PlaneGeometry(width, depth);
  geo.rotateX(-Math.PI * 0.5);
  if (rotY) geo.rotateY(rotY);
  geo.translate(cx, y, cz);
  applyWorldPlanarUV(geo, uvScale);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addRoadRibbon(parent, pts, width, y, mat, uvScale = 6.4) {
  const halfW = width * 0.5;
  for (let i = 0; i < pts.length; i++) {
    const [px, pz] = pts[i];
    const capGeo = new THREE.CircleGeometry(halfW, 20);
    capGeo.rotateX(-Math.PI * 0.5);
    capGeo.translate(px, y - 0.0001, pz);
    applyWorldPlanarUV(capGeo, uvScale);
    const capMesh = new THREE.Mesh(capGeo, mat);
    capMesh.castShadow = false;
    capMesh.receiveShadow = true;
    parent.add(capMesh);

    if (i < pts.length - 1) {
      const [x1, z1] = pts[i + 1];
      const dx = x1 - px;
      const dz = z1 - pz;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      const yaw = Math.atan2(dx, dz);
      const segGeo = new THREE.PlaneGeometry(width, len);
      segGeo.rotateX(-Math.PI * 0.5);
      segGeo.rotateY(yaw);
      segGeo.translate((px + x1) * 0.5, y, (pz + z1) * 0.5);
      applyWorldPlanarUV(segGeo, uvScale);
      const segMesh = new THREE.Mesh(segGeo, mat);
      segMesh.castShadow = false;
      segMesh.receiveShadow = true;
      parent.add(segMesh);
    }
  }
}

function addSidewalkAlongPolyline(staticG, bank, phys, pts, roadHalfW, sideSign, {
  walkWidth = 1.75,
  curbMat = bank.curbBlackYellow,
  addRailing = false,
} = {}) {
  const walkH = 0.25;
  const offset = roadHalfW + walkWidth * 0.5 + 0.10;
  const curbOffset = roadHalfW + 0.12;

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
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const sx = mx + perpX * sideSign * offset;
    const sz = mz + perpZ * sideSign * offset;

    addRotBox(staticG, [walkWidth, walkH, segLen + 0.65], [sx, walkH * 0.5, sz], bank.footpath, yaw, {
      castShadow: false,
      uvScale: 1.5,
    });
    phys.addWalkableSlab(
      sx - perpX * sideSign * 0.05,
      sz - perpZ * sideSign * 0.05,
      walkWidth + 0.10,
      segLen + 0.24,
      yaw,
      walkH,
    );

    addRotBox(
      staticG,
      [0.24, walkH + 0.015, segLen + 0.70],
      [mx + perpX * sideSign * curbOffset, (walkH + 0.015) * 0.5, mz + perpZ * sideSign * curbOffset],
      curbMat,
      yaw,
      { castShadow: false, uvScale: 1.7 },
    );

    if (addRailing && segLen > 8) {
      const railOff = roadHalfW + 0.28;
      addRotBox(
        staticG,
        [0.055, 0.055, segLen - 1.4],
        [mx + perpX * sideSign * railOff, walkH + 0.78, mz + perpZ * sideSign * railOff],
        bank.steelDark,
        yaw,
      );
      const posts = Math.max(2, Math.floor(segLen / 4.4));
      for (let p = 0; p <= posts; p++) {
        const t = (p / posts - 0.5) * (segLen - 1.6);
        const px = mx + (dx / segLen) * t + perpX * sideSign * railOff;
        const pz = mz + (dz / segLen) * t + perpZ * sideSign * railOff;
        cylinder(staticG, 0.03, 0.036, 0.78, [px, walkH + 0.39, pz], bank.steelDark, 6);
      }
    }
  }
}

function addZebraCrosswalk(parent, bank, cx, cz, yaw, roadWidth = 9.2) {
  const grp = new THREE.Group();
  grp.position.set(cx, 0.044, cz);
  grp.rotation.y = yaw;
  const count = Math.floor(roadWidth / 0.92);
  const start = -((count - 1) * 0.92) * 0.5;
  for (let i = 0; i < count; i++) {
    box(grp, [0.46, 0.014, 2.35], [start + i * 0.92, 0, 0], bank.roadLineWhite, { castShadow: false });
  }
  parent.add(grp);
}

function addDoubleArmLamp(staticG, dynamicG, bank, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  cylinder(g, 0.10, 0.15, 7.6, [0, 3.8, 0], bank.aluminum, 8);
  cylinder(g, 0.22, 0.26, 0.35, [0, 0.175, 0], bank.darkConcrete, 8);
  for (const sx of [-1, 1]) {
    box(g, [1.55, 0.07, 0.08], [sx * 0.78, 7.45, 0], bank.aluminum);
    box(g, [0.48, 0.11, 0.22], [sx * 1.48, 7.52, 0], bank.steelDark);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.16), bank.lampGlow);
    bulb.position.set(
      x + Math.cos(rotY) * (sx * 1.48),
      7.45,
      z - Math.sin(rotY) * (sx * 1.48),
    );
    bulb.rotation.y = rotY;
    dynamicG.add(bulb);
  }
  staticG.add(g);
}

function addSidewalkBench(staticG, bank, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0.16, z);
  g.rotation.y = rotY;
  box(g, [1.75, 0.08, 0.45], [0, 0.42, 0], bank.royalTerracotta);
  box(g, [1.75, 0.32, 0.06], [0, 0.68, -0.20], bank.royalTerracotta);
  for (const sx of [-0.70, 0.70]) {
    box(g, [0.09, 0.42, 0.42], [sx, 0.21, 0], bank.steelDark);
  }
  staticG.add(g);
}

function addOrnamentalPalm(staticG, bank, phys, x, z, height = 6.6, seed = 11) {
  const rnd = seeded(seed);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f553b, roughness: 0.92 });
  const leafMat = bank.grassTurf;
  const leanX = (rnd() - 0.5) * 0.55;
  const leanZ = (rnd() - 0.5) * 0.55;
  let px = x;
  let py = 0;
  let pz = z;
  for (let i = 1; i <= 4; i++) {
    const t = i / 4;
    const nx = x + leanX * t * t;
    const ny = height * t;
    const nz = z + leanZ * t * t;
    rodBetween(staticG, [px, py, pz], [nx, ny, nz], THREE.MathUtils.lerp(0.18, 0.10, t), trunkMat, 7);
    px = nx; py = ny; pz = nz;
  }
  for (let f = 0; f < 7; f++) {
    const a = (f / 7) * Math.PI * 2 + rnd() * 0.25;
    const len = 2.1 + (f % 2) * 0.35;
    const mx = px + Math.cos(a) * len * 0.55;
    const my = py + 0.42;
    const mz = pz + Math.sin(a) * len * 0.55;
    const tx = px + Math.cos(a) * len;
    const ty = py - 0.42;
    const tz = pz + Math.sin(a) * len;
    rodBetween(staticG, [px, py, pz], [mx, my, mz], 0.06, leafMat, 5);
    rodBetween(staticG, [mx, my, mz], [tx, ty, tz], 0.045, leafMat, 5);
    addRotBox(staticG, [0.44, 0.06, len * 0.65], [mx, my - 0.08, mz], leafMat, Math.atan2(tx - px, tz - pz));
  }
  phys?.addCircle(x, z, 0.24, height);
}

/* ============================================================================
 * 1. URBAN PAVED GROUND + EXACT MAP-MATCHED ROADS + WALKABLE FOOTPATHS
 * ========================================================================== */
function buildRoyalMoreRoadsAndFootpaths(staticG, dynamicG, bank, phys, tripoFoliage = null) {
  const CX = ROYAL_MORE_CENTER.x;
  const CZ = ROYAL_MORE_CENTER.z;

  // Sub-roadbed authentic Khulna alluvial earth & soil shoulder pad (y = -0.024 so dark PBR asphalt & brick sidewalks sit cleanly above!)
  box(staticG, [242, 0.028, 224], [-736, -0.024, -296], bank.urbanGround, { castShadow: false, uvScale: 14.0 });

  // Seamless Continuous Dark Bitumen Pitch Roundabout & Throat Plaza Deck (world-planar UVs, zero box seams!)
  const PITCH_UV_SCALE = 6.4;
  const ringGeo = new THREE.RingGeometry(5.45, 25.8, 64);
  ringGeo.rotateX(-Math.PI / 2);
  ringGeo.translate(CX, 0.0220, CZ);
  applyWorldPlanarUV(ringGeo, PITCH_UV_SCALE);
  const ringMesh = new THREE.Mesh(ringGeo, bank.asphalt);
  ringMesh.castShadow = false;
  ringMesh.receiveShadow = true;
  staticG.add(ringMesh);

  // Subtle Feathered Tire-Wear Track Overlay around Roundabout Driving Lanes + Flush Cast-Iron KWASA Manholes (ZERO squares or clutter!)
  {
    const tc = document.createElement('canvas');
    tc.width = 256; tc.height = 256;
    const tctx = tc.getContext('2d');
    const rg = tctx.createRadialGradient(128, 128, 38, 128, 128, 126);
    rg.addColorStop(0.0, 'rgba(12,14,18,0)');
    rg.addColorStop(0.28, 'rgba(12,14,18,0.22)');
    rg.addColorStop(0.55, 'rgba(12,14,18,0.18)');
    rg.addColorStop(0.82, 'rgba(12,14,18,0.08)');
    rg.addColorStop(1.0, 'rgba(12,14,18,0)');
    tctx.fillStyle = rg;
    tctx.fillRect(0, 0, 256, 256);
    const wearTex = new THREE.CanvasTexture(tc);
    const wearMat = new THREE.MeshBasicMaterial({
      map: wearTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const wearDisc = new THREE.Mesh(new THREE.PlaneGeometry(32.0, 32.0), wearMat);
    wearDisc.rotation.x = -Math.PI * 0.5;
    wearDisc.position.set(CX, 0.0232, CZ);
    wearDisc.renderOrder = 1;
    dynamicG.add(wearDisc);

    // Flush Cast-Iron Circular KWASA Storm-Drain Manhole Covers near outer gutter
    const mc = document.createElement('canvas');
    mc.width = 128; mc.height = 128;
    const mctx = mc.getContext('2d');
    mctx.clearRect(0, 0, 128, 128);
    mctx.fillStyle = '#2b2e33';
    mctx.beginPath(); mctx.arc(64, 64, 58, 0, Math.PI * 2); mctx.fill();
    mctx.strokeStyle = '#474c54'; mctx.lineWidth = 4;
    mctx.beginPath(); mctx.arc(64, 64, 52, 0, Math.PI * 2); mctx.stroke();
    mctx.beginPath(); mctx.arc(64, 64, 34, 0, Math.PI * 2); mctx.stroke();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      mctx.beginPath(); mctx.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14);
      mctx.lineTo(64 + Math.cos(a) * 50, 64 + Math.sin(a) * 50); mctx.stroke();
    }
    const mhTex = new THREE.CanvasTexture(mc); mhTex.colorSpace = THREE.SRGBColorSpace;
    const mhMat = new THREE.MeshStandardMaterial({ map: mhTex, alphaTest: 0.45, roughness: 0.68, metalness: 0.55 });
    for (const [mx, mz] of [[-731.5, -281.4], [-710.8, -280.6], [-738.2, -293.8]]) {
      const mh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), mhMat);
      mh.rotation.x = -Math.PI * 0.5;
      mh.position.set(mx, 0.0248, mz);
      dynamicG.add(mh);
    }
  }

  // Seamless Western KDA Avenue Throat Pitch Apron bridging Roundabout -> Tiger Median -> Hotel Royal
  addFlatPitchApron(staticG, [45.0, 29.5], [-743.5, 0.0217, -287.2], bank.asphalt, -0.16, PITCH_UV_SCALE);

  // Seamless Castle Salam Forecourt -> Roundabout -> KDA South Pitch Apron (eliminates bare gap in front of Castle Salam & shop row!)
  addFlatPitchApron(staticG, [44.0, 26.0], [-704.5, 0.0216, -277.5], bank.asphalt, -0.18, PITCH_UV_SCALE);
  // SE Khan Jahan Ali Approach Throat Pitch Apron (Castle Salam East -> Zamzam -> Satkhira Dairy -> Roundabout)
  addFlatPitchApron(staticG, [34.0, 22.0], [-680.5, 0.0215, -269.0], bank.asphalt, -0.56, PITCH_UV_SCALE);
  // NE Roundabout / Hotel Royal East / KMP Traffic Box / TVS / JOBAIR'S Throat Pitch Apron (eliminates bare gray strip beside green building!)
  addFlatPitchApron(staticG, [36.0, 28.0], [-709.5, 0.0214, -303.5], bank.asphalt, -0.50, PITCH_UV_SCALE);
  addFlatPitchApron(staticG, [26.0, 22.0], [-725.5, 0.0213, -307.0], bank.asphalt, -0.42, PITCH_UV_SCALE);

  // Curbside Bus Counter Lay-By Pitch Apron along KDA South
  addFlatPitchApron(staticG, [47.5, 5.4], [-797.5, 0.0212, -270.2], bank.asphalt, -0.11, PITCH_UV_SCALE);

  // Outer Roundabout Walkable Raised Footpath Collar segments (black-and-yellow curb)
  const cornerArcs = [
    [-0.18, 0.44],   // East-SE corner
    [1.06, 2.02],    // South corner (Castle Salam side)
    [3.56, 4.38],    // North-NW corner (Hotel Royal side)
    [5.02, 5.75],    // NE corner (JOBAIR'S / Police Box side)
  ];
  for (const [aStart, aEnd] of cornerArcs) {
    const segs = 10;
    const step = (aEnd - aStart) / segs;
    for (let i = 0; i < segs; i++) {
      const a0 = aStart + i * step;
      const a1 = a0 + step;
      const am = (a0 + a1) * 0.5;
      const rMid = 15.25;
      const arcLen = Math.max(0.88, rMid * step + 0.35);
      const ax = CX + Math.cos(am) * rMid;
      const az = CZ + Math.sin(am) * rMid;
      addRotBox(staticG, [1.95, 0.16, arcLen], [ax, 0.08, az], bank.footpath, -am, {
        castShadow: false,
        uvScale: 1.5,
      });
      phys.addWalkableSlab(ax, az, 2.15, arcLen + 0.2, -am, 0.16);
      addRotBox(
        staticG,
        [0.24, 0.175, arcLen + 0.08],
        [CX + Math.cos(am) * 14.32, 0.0875, CZ + Math.sin(am) * 14.32],
        bank.curbBlackYellow,
        -am,
        { castShadow: false },
      );
    }
  }

  // Exact OSM Intersecting Pitch Road Polylines (pure flat world-UV pitch ribbons, zero clutter lines!)
  const seKhanJahan = [[-618, -232], [-626, -237], [-644, -248], [-670, -264], [-686, -276], [-711, -290]];
  const nwKhanJahan = [[-716, -296], [-727.9, -317.9], [-742.2, -337.3], [-756.6, -353.9], [-786.0, -396.0]];
  const kdaSouthLane = [[-715, -285.3], [-735.8, -277.2], [-766.8, -273.0], [-801.0, -274.8], [-844.0, -285.5]];
  const kdaNorthLane = [[-721, -296.5], [-742.8, -289.1], [-770.4, -283.7], [-802.5, -284.5], [-844.0, -293.0]];
  const slipSEtoKDA = [[-686.8, -275.6], [-735.8, -277.2]];
  const slipKDAtoNW = [[-742.8, -289.1], [-735.2, -299.2], [-727.9, -317.9]];
  const localStreetENE = [[-704.0, -299.0], [-678.0, -318.0], [-640.0, -325.0], [-614.0, -330.0]];

  addRoadRibbon(staticG, seKhanJahan, 14.6, 0.0214, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, nwKhanJahan, 12.6, 0.0213, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, kdaSouthLane, 9.6, 0.0212, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, kdaNorthLane, 9.4, 0.0211, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, slipSEtoKDA, 8.6, 0.0210, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, slipKDAtoNW, 8.2, 0.0209, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, localStreetENE, 8.2, 0.0208, bank.asphalt, PITCH_UV_SCALE);

  // Helper: authentic Khulna alternating painted concrete curb stones + organic soil-planted grass/shrubs (ZERO solid green boxes!)
  const addNaturalPlantedMedianSegment = (x0, z0, x1, z1, width = 1.50, addLamp = true) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.8) return;
    const yaw = Math.atan2(dx, dz);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const nx = Math.cos(yaw);
    const nz = -Math.sin(yaw);

    // 1) Crisp 1.1m alternating painted black & weathered highway-yellow concrete curb stones along both sides
    const blockLen = 1.15;
    const steps = Math.max(2, Math.round(len / blockLen));
    const stepL = len / steps;
    const blackCurbM = bank.steelDark;
    const yellowCurbM = bank.busAccent;
    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const sx = x0 + dx * t;
      const sz = z0 + dz * t;
      const cm = s % 2 === 0 ? blackCurbM : yellowCurbM;
      for (const sgn of [-1, 1]) {
        const off = (width * 0.5 - 0.11) * sgn;
        addRotBox(staticG, [0.22, 0.28, stepL - 0.02], [sx + nx * off, 0.14, sz + nz * off], cm, yaw, { castShadow: false });
      }
    }
    // 2) Recessed sandy-loam earth & patchy grass soil bed inside the curb (flush at y = 0.25m — NO green rectangular brick!)
    addRotBox(staticG, [width - 0.42, 0.24, len - 0.1], [mx, 0.13, mz], bank.grassTurf, yaw, { castShadow: false });

    // 3) Thin rusted iron guard posts + galvanized tension wire along curb rim (exact May-2024 KDA Avenue!)
    const postCount = Math.max(2, Math.floor(len / 3.4));
    for (const sgn of [-1, 1]) {
      const off = (width * 0.5 - 0.14) * sgn;
      rodBetween(staticG, [x0 + nx * off, 0.54, z0 + nz * off], [x1 + nx * off, 0.54, z1 + nz * off], 0.008, bank.steelDark, 4);
      rodBetween(staticG, [x0 + nx * off, 0.39, z0 + nz * off], [x1 + nx * off, 0.39, z1 + nz * off], 0.008, bank.steelDark, 4);
      for (let p = 0; p <= postCount; p++) {
        const t = p / postCount;
        cylinder(staticG, 0.016, 0.018, 0.42, [x0 + dx * t + nx * off, 0.44, z0 + dz * t + nz * off], bank.royalTerracotta, 5);
      }
    }

    // 4) Continuous lush interlocking Tripo 3D evergreen hedge base + untouched flowering Ixora nestled INSIDE (ZERO bare gaps!)
    const tuftCount = Math.max(2, Math.round(len / 0.96));
    const r = seeded(Math.abs(Math.round(mx * 17 + mz * 31)));
    for (let k = 0; k < tuftCount; k++) {
      const t = (k + 0.5) / tuftCount;
      const lat = (r() - 0.5) * Math.min(0.22, Math.max(0.06, width - 1.24));
      const px = x0 + dx * t + nx * lat;
      const pz = z0 + dz * t + nz * lat;
      if (tripoFoliage) {
        const hBase = 0.62 + r() * 0.18;
        tripoFoliage.add('./assets/kda_median_green_hedge.glb', px, 0.18, pz, hBase, r() * Math.PI * 2, {
          scaleXZ: 1.12, swayAmp: 0.016, castShadow: false, maxDist: 86,
        });
        if ((k % 3) === 1) {
          tripoFoliage.add('./assets/kda_median_ixora_bush.glb', px + (r() - 0.5) * 0.12, 0.24, pz + (r() - 0.5) * 0.12, 0.68 + r() * 0.16, r() * Math.PI * 2, {
            scaleXZ: 0.94, swayAmp: 0.020, castShadow: false, maxDist: 76,
          });
        }
      }
    }
    if (tripoFoliage) {
      const gSteps = Math.max(2, Math.round(len / 1.55));
      for (let g = 0; g < gSteps; g++) {
        const t = (g + 0.5) / gSteps;
        for (const sgn of [-1, 1]) {
          const gLat = sgn * Math.max(0.18, width * 0.5 - 0.52);
          tripoFoliage.add('./assets/durba_grass_3d.glb', x0 + dx * t + nx * gLat, 0.21, z0 + dz * t + nz * gLat, 0.22 + r() * 0.10, r() * Math.PI * 2, {
            scaleXZ: 0.85, swayAmp: 0.015, castShadow: false, maxDist: 56,
          });
        }
      }
    }
    if (tripoFoliage && len > 14) {
      const tTree = 0.28;
      tripoFoliage.add(
        './assets/kda_median_ashok_tree.glb',
        x0 + dx * tTree,
        0.22,
        z0 + dz * tTree,
        3.25 + r() * 0.55,
        r() * Math.PI * 2,
        { scaleXZ: 0.96, swayAmp: 0.028, castShadow: true, maxDist: 260 },
      );
    }
    phys.addOBB(mx, mz, width, len, yaw, 0.85);
    if (addLamp) addDoubleArmLamp(staticG, dynamicG, bank, mx, mz, yaw);
  };

  // Authentic Splitter Median Island between KDA North & NW Slip Lane in front of Hotel Royal (ZERO green boxes!)
  addNaturalPlantedMedianSegment(-734.1, -301.3, -737.5, -295.9, 1.48, false);

  // Walkable Raised Footpaths (0.16m..0.25m) with Black-and-Yellow Curbs seamlessly connecting approaches & storefronts
  const seWalkPts = [[-618, -232], [-628, -238], [-644, -248], [-670, -264], [-686, -276]];
  addSidewalkAlongPolyline(staticG, bank, phys, seWalkPts, 7.2, 1, { walkWidth: 2.15, curbMat: bank.curbBlackYellow });
  addSidewalkAlongPolyline(staticG, bank, phys, seWalkPts, 7.2, -1, { walkWidth: 2.15, curbMat: bank.curbBlackYellow });

  const eneWalkPts = [[-681, -315.5], [-678, -318], [-640, -325], [-614, -330]];
  addSidewalkAlongPolyline(staticG, bank, phys, eneWalkPts, 4.1, 1, { walkWidth: 1.85, curbMat: bank.curbBlackYellow });
  addSidewalkAlongPolyline(staticG, bank, phys, eneWalkPts, 4.1, -1, { walkWidth: 1.85, curbMat: bank.curbBlackYellow });

  const nwWalkPts = [[-726.5, -315.5], [-742.2, -337.3], [-756.6, -353.9], [-784.0, -393.0]];
  addSidewalkAlongPolyline(staticG, bank, phys, nwWalkPts, 6.2, 1, { walkWidth: 2.05, curbMat: bank.curbBlackYellow });
  addSidewalkAlongPolyline(staticG, bank, phys, nwWalkPts, 6.2, -1, { walkWidth: 2.05, curbMat: bank.curbBlackYellow });

  const kdaSouthWalkPts = [[-736.5, -276.8], [-766.8, -273.0], [-801.0, -274.8], [-842.0, -285.0]];
  addSidewalkAlongPolyline(staticG, bank, phys, kdaSouthWalkPts, 4.7, 1, { walkWidth: 2.35, curbMat: bank.curbBlackWhite });

  const kdaNorthWalkPts = [[-758.5, -285.8], [-774.0, -283.7], [-802.5, -284.5], [-842.0, -292.5]];
  addSidewalkAlongPolyline(staticG, bank, phys, kdaNorthWalkPts, 4.6, -1, { walkWidth: 2.35, curbMat: bank.curbBlackYellow });

  // Authentic sun-faded white dashed lane markings along main carriageways (1:1 step_127_shot_1 & step_221_shot_2!)
  const fadedDashMat = new THREE.MeshBasicMaterial({
    color: 0xd8dee6,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const addFadedLaneDashes = (pts, latOffset = 0) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const nx = Math.cos(yaw);
      const nz = -Math.sin(yaw);
      const count = Math.floor(segLen / 5.2);
      for (let k = 0; k < count; k++) {
        const t = (k + 0.5) / count;
        const px = x0 + dx * t + nx * latOffset;
        const pz = z0 + dz * t + nz * latOffset;
        const dGeo = new THREE.PlaneGeometry(0.14, 1.95);
        dGeo.rotateX(-Math.PI * 0.5);
        dGeo.rotateY(yaw);
        dGeo.translate(px, 0.0245, pz);
        dynamicG.add(new THREE.Mesh(dGeo, fadedDashMat));
      }
    }
  };
  addFadedLaneDashes([[-736.5, -292.2], [-770.4, -285.0], [-802.5, -285.2], [-838.0, -292.5]], 0);
  addFadedLaneDashes([[-734.5, -276.8], [-766.8, -273.0], [-801.0, -274.8], [-838.0, -284.5]], 0);
  addFadedLaneDashes([[-694.0, -282.5], [-670.0, -267.5], [-644.0, -251.5]], 3.2);
  addFadedLaneDashes([[-694.0, -282.5], [-670.0, -267.5], [-644.0, -251.5]], -3.2);

  for (const [bx, bz, byaw] of [
    [-762, -267.4, Math.PI],
    [-792, -267.2, Math.PI],
    [-788, -290.0, 0],
    [-806, -290.5, 0],
  ]) {
    addSidewalkBench(staticG, bank, bx, bz, byaw);
  }

  // KDA Avenue Central Planted Median with Real Soil Bed, Organic Shrubs & 1.1m Curbs (ZERO green boxes!)
  const kdaMedianPts = [[-759.5, -280.0], [-774, -278.4], [-802, -279.6], [-836, -288.0]];
  for (let i = 0; i < kdaMedianPts.length - 1; i++) {
    const [x0, z0] = kdaMedianPts[i];
    const [x1, z1] = kdaMedianPts[i + 1];
    addNaturalPlantedMedianSegment(x0, z0, x1, z1, 1.50, true);
  }

  // SE Khan Jahan Ali Road Raised Center Divider + Rounded Iron-Fenced Festoon Island Nose + Banglalink 4G Mast Billboard (1:1 step_221_shot_1 & step_76_shot_1!)
  const seDivStart = [-695.5, -280.2];
  const seDivEnd = [-642.0, -247.5];
  const seDx = seDivEnd[0] - seDivStart[0];
  const seDz = seDivEnd[1] - seDivStart[1];
  const seLen = Math.hypot(seDx, seDz);
  const seYaw = Math.atan2(seDx, seDz);
  const seMx = (seDivStart[0] + seDivEnd[0]) * 0.5;
  const seMz = (seDivStart[1] + seDivEnd[1]) * 0.5;
  addRotBox(staticG, [1.38, 0.30, seLen], [seMx, 0.15, seMz], bank.curbBlackYellow, seYaw);
  addRotBox(staticG, [0.92, 0.36, seLen - 0.8], [seMx, 0.18, seMz], bank.grassTurf, seYaw);
  phys.addOBB(seMx, seMz, 1.38, seLen, seYaw, 0.45);
  // Iconic Rounded Festooned Median Nose right behind Chingri Chattar (`step_221_shot_1` pink-and-white festival/civic boards + black iron fence + lush shrubs!)
  {
    const noseG = new THREE.Group();
    noseG.position.set(seDivStart[0], 0, seDivStart[1]);
    noseG.rotation.y = seYaw;
    staticG.add(noseG);
    const noseDyn = new THREE.Group();
    noseDyn.position.set(seDivStart[0], 0, seDivStart[1]);
    noseDyn.rotation.y = seYaw;
    dynamicG.add(noseDyn);

    cylinder(noseG, 0.72, 0.74, 0.30, [0, 0.15, -0.15], bank.curbBlackYellow, 14);
    for (const sx of [-0.58, 0.58]) {
      box(noseG, [0.035, 0.035, 4.6], [sx, 0.92, 2.2], bank.steelDark);
      for (let zf = 0.0; zf <= 4.4; zf += 0.38) {
        cylinder(noseG, 0.014, 0.016, 0.66, [sx, 0.62, zf], bank.steelDark, 5);
      }
    }
    for (let zb = 0.6; zb <= 5.2; zb += 1.15) {
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), bank.foliageDeep);
      bush.position.set(0, 0.54, zb);
      noseG.add(bush);
    }
    // Pink-and-white KCC / commercial civic festoon boards mounted at the front of the median nose (exact step_221_shot_1!)
    addSignBox(
      noseDyn,
      bank,
      { title: 'খুলনায় স্বাগতম · KCC', subtitle: 'পরিচ্ছন্ন ও সবুজ খুলনা মহানগরী', bg: '#fdf2f8', fg: '#be185d', accent: '#9d174d', border: '#ec4899', frameless: true, width: 320, height: 192, align: 'center' },
      [0, 0.88, -0.52],
      Math.PI,
      1.32,
      0.86,
    );
    // Tall Orange Banglalink "FASTEST 4G" Unipole Billboard rising on SE Median behind Chingri Chattar (exact step_221_shot_1 & step_76_shot_1!)
    const blX = seDivStart[0] + seDx * 0.20;
    const blZ = seDivStart[1] + seDz * 0.20;
    cylinder(staticG, 0.16, 0.20, 7.6, [blX, 3.8, blZ], bank.steelDark, 10);
    const blTex = makeBillboardArtTexture(4);
    const blMat = new THREE.MeshStandardMaterial({ map: blTex, emissive: 0xffffff, emissiveMap: blTex, emissiveIntensity: 0.09, roughness: 0.38 });
    bank.emissiveList.push({ mat: blMat, day: 0.08, night: 1.35 });
    const blGrp = new THREE.Group();
    blGrp.position.set(blX, 8.65, blZ);
    blGrp.rotation.y = seYaw + Math.PI;
    blGrp.add(new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.25, 0.18), bank.steelDark));
    const blFront = new THREE.Mesh(new THREE.PlaneGeometry(5.66, 3.12), blMat);
    blFront.position.z = 0.11;
    const blBack = new THREE.Mesh(new THREE.PlaneGeometry(5.66, 3.12), blMat);
    blBack.position.z = -0.11;
    blBack.rotation.y = Math.PI;
    blGrp.add(blFront, blBack);
    dynamicG.add(blGrp);
  }
  addDoubleArmLamp(staticG, dynamicG, bank, seDivStart[0] + seDx * 0.34, seDivStart[1] + seDz * 0.34, seYaw);
  addDoubleArmLamp(staticG, dynamicG, bank, seDivStart[0] + seDx * 0.72, seDivStart[1] + seDz * 0.72, seYaw);

  // Median illuminated vertical signs along SE Khan Jahan Ali Rd (matches Camera C)
  for (let ms = 0; ms < 2; ms++) {
    const f = 0.16 + ms * 0.30;
    const sx = seDivStart[0] + seDx * f;
    const sz = seDivStart[1] + seDz * f;
    cylinder(staticG, 0.07, 0.09, 2.6, [sx, 1.3, sz], bank.steelDark, 6);
    addSignBox(
      dynamicG,
      bank,
      {
        title: ms === 0 ? 'খুলনা সিটি কর্পোরেশন' : 'রয়্যাল মোড় · ধীরে চলুন',
        subtitle: ms === 0 ? 'পরিচ্ছন্ন খুলনা গড়ুন' : 'ROYAL MORE JUNCTION',
        bg: ms === 0 ? '#065f46' : '#1e3a8a',
        accent: '#fde047',
      },
      [sx, 2.55, sz],
      seYaw,
      1.75,
      0.88,
    );
  }

  // 3 Authentic White Solar-Panel Twin-Arm LED Median Streetlamps (exact drone photo p3_xref20.jpeg!)
  for (const [sx, sz, syaw] of [
    [-759.8, -280.1, -0.14], // West end of Tiger Median
    [-733.8, -297.2, -0.56], // Median nose directly in front of Hotel Royal
    [-718.6, -312.0, -0.42], // South approach median
  ]) {
    cylinder(staticG, 0.14, 0.19, 0.55, [sx, 0.28, sz], bank.darkConcrete, 8);
    cylinder(staticG, 0.08, 0.12, 9.6, [sx, 5.05, sz], bank.modernWhite, 10);
    for (const side of [-1, 1]) {
      const ax = sx + Math.cos(syaw) * side * 1.35;
      const az = sz - Math.sin(syaw) * side * 1.35;
      rodBetween(staticG, [sx, 8.85, sz], [ax, 9.55, az], 0.036, bank.modernWhite, 6);
      addRotBox(staticG, [0.58, 0.09, 0.26], [ax, 9.56, az], bank.modernWhite, syaw);
      addRotBox(dynamicG, [0.46, 0.05, 0.18], [ax, 9.50, az], bank.lampGlow, syaw, { castShadow: false });
    }
    // Tilted dark photovoltaic solar panel atop white pole (exact p3_xref20.jpeg!)
    const sp = addRotBox(staticG, [1.05, 0.06, 0.72], [sx, 10.02, sz], bank.steelDark, syaw);
    sp.rotation.x = 0.34;
    // Small vertical red/terracotta sponsor box mid-pole
    addRotBox(staticG, [0.46, 0.86, 0.08], [sx, 3.35, sz], bank.royalTerracotta, syaw);
  }

  // Iconic 12-Light High-Mast Floodlight Pole ("বারোপল" — 12-LED Crown Mast illuminating Royal More & Hotel Royal at night!)
  {
    const hmx = -737.6;
    const hmz = -300.2;
    cylinder(staticG, 0.34, 0.42, 0.78, [hmx, 0.39, hmz], bank.darkConcrete, 10);
    cylinder(staticG, 0.14, 0.26, 16.2, [hmx, 8.6, hmz], bank.galvanizedPole, 10);
    // Circular steel crown ring with 12 radial high-output LED floodlight housings
    const crownY = 16.65;
    const ringGeo = new THREE.TorusGeometry(1.38, 0.055, 8, 24);
    ringGeo.rotateX(Math.PI * 0.5);
    ringGeo.translate(hmx, crownY, hmz);
    const ringMesh = new THREE.Mesh(ringGeo, bank.steelDark);
    staticG.add(ringMesh);
    for (let k = 0; k < 4; k++) {
      const sa = (k / 4) * Math.PI * 2;
      rodBetween(staticG, [hmx, crownY - 0.35, hmz], [hmx + Math.cos(sa) * 1.38, crownY, hmz + Math.sin(sa) * 1.38], 0.04, bank.steelDark, 5);
    }
    for (let b = 0; b < 12; b++) {
      const ba = (b / 12) * Math.PI * 2;
      const bx = hmx + Math.cos(ba) * 1.54;
      const bz = hmz + Math.sin(ba) * 1.54;
      const hood = addRotBox(staticG, [0.44, 0.14, 0.34], [bx, crownY + 0.04, bz], bank.steelDark, -ba + Math.PI * 0.5);
      hood.rotation.x = 0.28;
      const lens = addRotBox(dynamicG, [0.36, 0.06, 0.26], [bx, crownY - 0.03, bz], bank.lampGlow, -ba + Math.PI * 0.5, { castShadow: false });
      lens.rotation.x = 0.28;
    }
  }
}

/* ============================================================================
 * 2. KDA AVENUE ROYAL BENGAL TIGER MEDIAN (Photo S07 & B06 — Tripo 3D GLB!)
 * ========================================================================== */
function buildKdaTigerMedian(root, staticG, dynamicG, bank, phys, onTigerLoaded = null) {
  const tx = -751.8;
  const tz = -281.4;
  const rotY = -0.18; // aligned with KDA Avenue W-E axis (+X faces East toward Chingri Chattar)

  phys.addOBB(tx, tz, 9.6, 2.55, rotY, 3.2);

  const g = new THREE.Group();
  g.position.set(tx, 0, tz);
  g.rotation.y = rotY;
  staticG.add(g);

  // Rounded-End Bold Black-and-Yellow Striped Curb Plinth (exact S07 alternating blocks!)
  const curbH = 0.44;
  for (let i = 0; i < 14; i++) {
    const cx = -3.35 + (i + 0.5) * (6.7 / 14);
    const cMat = i % 2 === 0 ? bank.roadLineYellow : bank.steelDark;
    box(g, [6.7 / 14 + 0.01, curbH, 0.24], [cx, curbH * 0.5, 1.12], cMat);
    box(g, [6.7 / 14 + 0.01, curbH, 0.24], [cx, curbH * 0.5, -1.12], cMat);
  }
  for (const sx of [-3.35, 3.35]) {
    const dir = sx > 0 ? 1 : -1;
    for (let i = 0; i < 10; i++) {
      const am = -Math.PI * 0.5 + ((i + 0.5) / 10) * Math.PI;
      const cMat = i % 2 === 0 ? bank.roadLineYellow : bank.steelDark;
      addRotBox(
        g,
        [0.24, curbH, 0.40],
        [sx + dir * Math.cos(am) * 1.12, curbH * 0.5, Math.sin(am) * 1.12],
        cMat,
        -dir * am,
      );
    }
    cylinder(g, 1.04, 1.04, curbH - 0.04, [sx, (curbH - 0.04) * 0.5, 0], bank.grassTurf, 16);
  }
  box(g, [6.7, curbH - 0.04, 2.04], [0, (curbH - 0.04) * 0.5, 0], bank.grassTurf);

  // 3) Black Spear-Tipped Wrought-Iron Perimeter Fence around the Oval Median (exact S07!)
  const fenceBase = curbH;
  const fenceH = 0.76;
  for (const sz of [-1.05, 1.05]) {
    box(g, [6.7, 0.04, 0.04], [0, fenceBase + fenceH - 0.06, sz], bank.steelDark);
    box(g, [6.7, 0.035, 0.035], [0, fenceBase + 0.16, sz], bank.steelDark);
    for (let x = -3.30; x <= 3.31; x += 0.26) {
      cylinder(g, 0.014, 0.016, fenceH, [x, fenceBase + fenceH * 0.5, sz], bank.steelDark, 5);
      cylinder(g, 0.002, 0.026, 0.09, [x, fenceBase + fenceH + 0.04, sz], bank.goldMetal, 4);
    }
  }
  for (const sx of [-3.35, 3.35]) {
    const dir = sx > 0 ? 1 : -1;
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI * 0.5 + (i / 10) * Math.PI;
      const px = sx + dir * Math.cos(a) * 1.05;
      const pz = Math.sin(a) * 1.05;
      cylinder(g, 0.014, 0.016, fenceH, [px, fenceBase + fenceH * 0.5, pz], bank.steelDark, 5);
      cylinder(g, 0.002, 0.026, 0.09, [px, fenceBase + fenceH + 0.04, pz], bank.goldMetal, 4);
    }
  }

  // 4) Compact Black Metal & Glass Display Kiosk tucked on North-Right Nose (leaves Tiger paws 100% unobstructed — S07!)
  box(g, [0.58, 0.56, 0.38], [3.15, fenceBase + 0.28, -0.62], bank.steelDark);
  box(g, [0.48, 0.44, 0.05], [3.15, fenceBase + 0.30, -0.42], bank.glassCurtain);

  // 5) Textured Sundarbans Natural Stone Plinth & Ornamental Shrubs
  box(g, [3.15, 0.26, 1.26], [0.45, fenceBase + 0.13, 0], bank.darkConcrete);
  box(g, [2.85, 0.20, 1.06], [0.45, fenceBase + 0.36, 0], bank.concrete);
  const plinthTopY = fenceBase + 0.46; // 0.90m

  for (const [bx, bz] of [[-1.55, 0.45], [-1.35, -0.45], [2.35, 0.42], [2.65, 0.30]]) {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), bx > 0 ? bank.grassTurf : bank.foliageDeep);
    bush.position.set(bx, fenceBase + 0.26, bz);
    g.add(bush);
  }

  // 6) PHOTOREALISTIC TRIPO 3D ROYAL BENGAL TIGER MODEL (`./assets/royal_more_tiger.glb`)
  // Placed in its own live group on `root` so staticG merging doesn't touch it while async loading!
  const tigerHolder = new THREE.Group();
  tigerHolder.name = 'RoyalMore_TripoTiger3D';
  tigerHolder.position.set(tx, 0, tz);
  tigerHolder.rotation.y = rotY;
  root.add(tigerHolder);

  // Lightweight instant stand-in removed automatically once the Draco+WebP Tripo GLB decodes
  const fallbackTiger = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 0.56), bank.tigerCoat);
  fallbackTiger.position.set(0.45, plinthTopY + 0.52, 0);
  tigerHolder.add(fallbackTiger);

  const gltfLoader = createConfiguredGLTFLoader();
  gltfLoader.load(
    './assets/royal_more_tiger.glb',
    (gltf) => {
      const model = gltf.scene;
      // Raw GLB bounds: X=[-0.4898, +0.4896] (+X is head & front paw), Y=[-0.2535, +0.2518], Z=[-0.1269, +0.1267]
      const S = 2.68; // 2.62m monumental striding Royal Bengal Tiger matching S07!
      model.scale.setScalar(S);
      model.position.set(0.48, plinthTopY + 0.2535 * S - 0.02, 0.02);
      model.rotation.y = 0; // Faces +X (East straight down KDA Avenue toward Chingri Chattar!)

      const tigerMats = [];
      const tigerMeshes = [];
      model.traverse((child) => {
        if (!child.isMesh) return;
        child.castShadow = true;
        child.receiveShadow = true;
        tigerMeshes.push(child);
        const ms = Array.isArray(child.material) ? child.material : [child.material];
        for (const mt of ms) {
          if (!mt) continue;
          mt.envMapIntensity = 0.95;
          mt.userData._origNormalMap = mt.normalMap || null;
          mt.userData._origRoughnessMap = mt.roughnessMap || null;
          mt.userData._origEnvInt = 0.95;
          tigerMats.push(mt);
        }
      });

      fallbackTiger.removeFromParent();
      fallbackTiger.geometry.dispose();
      tigerHolder.add(model);
      onTigerLoaded?.({ meshes: tigerMeshes, materials: tigerMats });
    },
    undefined,
    () => {
      // Keep fallback visible if offline asset fetch ever fails
    },
  );

  // 7) Iconic Orange "WELCOME TO THE LAND OF TIGERS" Sign + Tilted 3D Silver Wireframe Cubes (exact S07 & B02!)
  cylinder(g, 0.08, 0.10, 4.4, [-2.25, 2.2, 0], bank.aluminum, 8);
  addSignBox(
    dynamicG,
    bank,
    {
      title: 'WELCOME TO THE LAND OF TIGERS',
      subtitle: 'KHULNA · GATEWAY TO THE SUNDARBANS',
      bg: '#ea580c',
      fg: '#ffffff',
      accent: '#fef08a',
      border: '#ffffff',
      width: 512,
      height: 224,
      align: 'center',
    },
    [tx + Math.cos(rotY) * -2.25, 2.52, tz - Math.sin(rotY) * -2.25],
    Math.PI * 0.5 + rotY,
    1.92,
    1.18,
  );

  const cubeC = [-2.25, 4.35, 0];
  for (const [ox, oy, oz] of [[0, 0, 0], [0.46, 0.46, 0.34], [-0.46, 0.46, -0.34]]) {
    const s = 0.68;
    const cx = cubeC[0] + ox;
    const cy = cubeC[1] + oy;
    const cz = cubeC[2] + oz;
    for (const dx of [-s, s]) {
      for (const dy of [-s, s]) rodBetween(g, [cx + dx, cy + dy, cz - s], [cx + dx, cy + dy, cz + s], 0.026, bank.aluminum, 4);
      for (const dz of [-s, s]) rodBetween(g, [cx + dx, cy - s, cz + dz], [cx + dx, cy + s, cz + dz], 0.026, bank.aluminum, 4);
    }
    for (const dy of [-s, s]) {
      for (const dz of [-s, s]) rodBetween(g, [cx - s, cy + dy, cz + dz], [cx + s, cy + dy, cz + dz], 0.026, bank.aluminum, 4);
    }
  }

  // 8) Authentic Single-Mast Banglalink Billboard ("থাকুন সবসময় এগিয়ে") further West on KDA Planted Median (exact S07 & B06!)
  const bbWorldX = -775.5;
  const bbWorldZ = -278.6;
  cylinder(staticG, 0.14, 0.17, 6.4, [bbWorldX, 3.2, bbWorldZ], bank.modernWhite, 10);
  const kdaBBTex = makeBillboardArtTexture(4);
  const kdaBBMat = new THREE.MeshStandardMaterial({
    map: kdaBBTex,
    emissive: 0xffffff,
    emissiveMap: kdaBBTex,
    emissiveIntensity: 0.08,
    roughness: 0.40,
  });
  bank.emissiveList.push({ mat: kdaBBMat, day: 0.06, night: 1.35 });
  const kdaBBGrp = new THREE.Group();
  kdaBBGrp.position.set(bbWorldX, 6.65, bbWorldZ);
  kdaBBGrp.rotation.y = Math.PI * 0.5 + rotY;
  kdaBBGrp.add(new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.95, 0.18), bank.steelDark));
  const bbFront = new THREE.Mesh(new THREE.PlaneGeometry(5.45, 2.82), kdaBBMat);
  bbFront.position.z = 0.11;
  const bbBack = new THREE.Mesh(new THREE.PlaneGeometry(5.45, 2.82), kdaBBMat);
  bbBack.position.z = -0.11;
  bbBack.rotation.y = Math.PI;
  kdaBBGrp.add(bbFront, bbBack);
  dynamicG.add(kdaBBGrp);
}

/* ============================================================================
 * 3. AUTHENTIC CHINGRI CHATTAR (চিংড়ি চত্বর) — DUAL ISLAND + 3-SIDED BILLBOARD
 * Exact match to U01, S01, S02, S08, S09, S10, S11!
 * ========================================================================== */
function buildVertexColoredTube(points, radii, colors, segs = 12) {
  const n = points.length;
  const positions = [];
  const vc = [];
  const uvs = [];
  const indices = [];

  const upRef = new THREE.Vector3(0, 1, 0);
  const fallbackRef = new THREE.Vector3(1, 0, 0);

  for (let i = 0; i < n; i++) {
    const p = points[i];
    const t = new THREE.Vector3();
    if (i === 0) t.subVectors(points[1], points[0]);
    else if (i === n - 1) t.subVectors(points[n - 1], points[n - 2]);
    else t.subVectors(points[i + 1], points[i - 1]);
    if (t.lengthSq() < 1e-8) t.set(0, 1, 0);
    t.normalize();

    const ref = Math.abs(t.dot(upRef)) > 0.92 ? fallbackRef : upRef;
    const u = new THREE.Vector3().crossVectors(t, ref).normalize();
    const v = new THREE.Vector3().crossVectors(t, u).normalize();

    const rx = Array.isArray(radii[i]) ? radii[i][0] : radii[i];
    const ry = Array.isArray(radii[i]) ? radii[i][1] : radii[i];
    const c = colors[i];

    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      positions.push(
        p.x + u.x * (ca * rx) + v.x * (sa * ry),
        p.y + u.y * (ca * rx) + v.y * (sa * ry),
        p.z + u.z * (ca * rx) + v.z * (sa * ry),
      );
      const shade = 0.88 + 0.18 * (0.5 + 0.5 * sa);
      vc.push(
        Math.min(1, c[0] * shade),
        Math.min(1, c[1] * shade),
        Math.min(1, c[2] * shade),
      );
      uvs.push(j / segs, i / Math.max(1, n - 1));
    }
  }

  const stride = segs + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const nonIdx = geo.toNonIndexed();
  geo.dispose();
  nonIdx.computeVertexNormals();
  return nonIdx;
}

function colorizeGeometry(geo, rgb) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const count = g.attributes.position.count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = rgb[0];
    cols[i * 3 + 1] = rgb[1];
    cols[i * 3 + 2] = rgb[2];
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

function buildSingleGoldaPrawnGeometries(rotYAngle) {
  // Authentic Street View sculpted bronze-sage-verdigris Golda Prawn patina (1:1 step_221_shot_1_sv_road_and_island.png!)
  const C_TURQ = [0.30, 0.44, 0.37];
  const C_MINT = [0.39, 0.52, 0.42];
  const C_TEAL = [0.21, 0.34, 0.29];
  const C_BLUE = [0.15, 0.25, 0.23];
  const C_DEEPBLUE = [0.10, 0.17, 0.16];
  const C_YELLOW = [0.58, 0.51, 0.31];
  const C_ORANGE = [0.50, 0.36, 0.22];

  const v = (bx, by, bz) => new THREE.Vector3(bx, bz, -by);
  const prawnGeos = [];
  const whiskerGeos = [];
  const eyeGeos = [];
  const rotMat = new THREE.Matrix4().makeRotationY(rotYAngle);

  const pushPrawn = (g) => {
    g.applyMatrix4(rotMat);
    prawnGeos.push(g);
  };

  // 1) 6 Bulging Segmented Abdomen Rings (curving inward at base just like step_221_shot_1!)
  const abdPts = [
    v(0.92, 0, 1.06),
    v(1.24, 0, 1.34),
    v(1.56, 0, 1.66),
    v(1.80, 0, 1.98),
    v(1.94, 0, 2.30),
    v(2.00, 0, 2.64),
  ];
  const abdRad = [
    [0.16, 0.18],
    [0.26, 0.29],
    [0.33, 0.37],
    [0.38, 0.43],
    [0.40, 0.45],
    [0.41, 0.46],
  ];
  const abdCol = [C_TEAL, C_MINT, C_TURQ, C_TURQ, C_TEAL, C_TEAL];

  const segPts = [];
  const segRad = [];
  const segCol = [];
  for (let i = 0; i < abdPts.length - 1; i++) {
    const p0 = abdPts[i];
    const p1 = abdPts[i + 1];
    const r0 = abdRad[i];
    const r1 = abdRad[i + 1];
    const c0 = abdCol[i];
    const c1 = abdCol[i + 1];
    // Deep sculpted dark-olive inter-segment groove ring so every prawn shell segment pops in 3D!
    segPts.push(p0.clone());
    segRad.push([r0[0] * 0.80, r0[1] * 0.80]);
    segCol.push([0.08, 0.14, 0.11]);

    segPts.push(p0.clone().lerp(p1, 0.52));
    segRad.push([(r0[0] + r1[0]) * 0.58, (r0[1] + r1[1]) * 0.58]);
    segCol.push([(c0[0] + c1[0]) * 0.5, (c0[1] + c1[1]) * 0.5, (c0[2] + c1[2]) * 0.5]);
  }
  segPts.push(abdPts[abdPts.length - 1].clone());
  segRad.push(abdRad[abdRad.length - 1]);
  segCol.push(abdCol[abdCol.length - 1]);
  pushPrawn(buildVertexColoredTube(segPts, segRad, segCol, 14));

  // 2) Smooth Cephalothorax Carapace
  const carPts = [
    v(1.99, 0, 2.58),
    v(1.97, 0, 2.98),
    v(1.86, 0, 3.38),
    v(1.68, 0, 3.70),
    v(1.48, 0, 3.94),
  ];
  const carRad = [
    [0.41, 0.46],
    [0.44, 0.50],
    [0.40, 0.46],
    [0.31, 0.36],
    [0.19, 0.22],
  ];
  pushPrawn(buildVertexColoredTube(carPts, carRad, [C_TEAL, C_TURQ, C_MINT, C_YELLOW, C_YELLOW], 14));

  // 3) Serrated Curved Rostrum Horn sweeping up toward the mast!
  pushPrawn(buildVertexColoredTube(
    [v(1.48, 0, 3.86), v(1.34, 0, 4.26), v(1.18, 0, 4.68), v(0.98, 0, 5.06)],
    [0.13, 0.085, 0.048, 0.015],
    [C_YELLOW, C_ORANGE, C_ORANGE, C_ORANGE],
    10,
  ));

  // 4) Antennal Scales, Glossy Stalked Eyes & High-Arching Sweeping Whiskers (exact step_221_shot_1!)
  for (const sy of [-1, 1]) {
    pushPrawn(buildVertexColoredTube(
      [v(1.46, sy * 0.14, 3.84), v(1.32, sy * 0.26, 4.14), v(1.22, sy * 0.30, 4.40)],
      [[0.06, 0.03], [0.07, 0.025], [0.02, 0.01]],
      [C_TEAL, C_BLUE, C_ORANGE],
      8,
    ));

    const eyeSphere = new THREE.SphereGeometry(0.072, 10, 8);
    const ep = v(1.48, sy * 0.22, 3.94);
    eyeSphere.translate(ep.x, ep.y, ep.z);
    eyeSphere.applyMatrix4(rotMat);
    eyeGeos.push(eyeSphere.index ? eyeSphere.toNonIndexed() : eyeSphere);

    const wCurve = new THREE.CatmullRomCurve3([
      v(1.44, sy * 0.18, 3.92),
      v(1.16, sy * 0.56, 4.78),
      v(1.52, sy * 1.08, 5.16),
      v(2.08, sy * 1.34, 4.48),
    ]);
    const wGeo = new THREE.TubeGeometry(wCurve, 16, 0.018, 5, false);
    wGeo.applyMatrix4(rotMat);
    whiskerGeos.push(wGeo.index ? wGeo.toNonIndexed() : wGeo);
  }

  // 5) 5-Blade Inward-Curving Tail Fan
  for (let b = -2; b <= 2; b++) {
    const spread = b * 0.15;
    pushPrawn(buildVertexColoredTube(
      [v(0.94, spread * 0.3, 1.08), v(0.74, spread * 1.0, 0.94), v(0.56, spread * 1.50, 0.80)],
      [[0.07, 0.025], [0.10, 0.022], [0.04, 0.012]],
      [C_TEAL, C_BLUE, C_DEEPBLUE],
      8,
    ));
  }

  // 6) 4 Pairs of Swimmerets
  for (let s = 0; s < 4; s++) {
    const pBase = abdPts[s + 1];
    for (const sy of [-1, 1]) {
      pushPrawn(buildVertexColoredTube(
        [
          new THREE.Vector3(pBase.x - 0.14, pBase.y - 0.06, pBase.z + sy * 0.18),
          new THREE.Vector3(pBase.x - 0.34, pBase.y - 0.16, pBase.z + sy * 0.28),
          new THREE.Vector3(pBase.x - 0.46, pBase.y - 0.30, pBase.z + sy * 0.32),
        ],
        [0.042, 0.032, 0.014],
        [C_YELLOW, C_TEAL, C_BLUE],
        6,
      ));
    }
  }

  // 7) Sculpted Jointed Golda Prawn Long Pincer Chelipeds (elbow bend + split pincer claws!) & Curved Walking Legs
  for (const sy of [-1, 1]) {
    // Long jointed cheliped arm arching outward then curving in to embrace the central mast
    pushPrawn(buildVertexColoredTube(
      [v(1.66, sy * 0.28, 3.30), v(1.32, sy * 0.68, 3.12), v(0.76, sy * 0.54, 3.48), v(0.32, sy * 0.26, 3.86)],
      [0.068, 0.056, 0.064, 0.072],
      [C_TEAL, C_BLUE, C_BLUE, C_DEEPBLUE],
      8,
    ));
    // Two slender Golda Prawn pincer fingers (dactylus & propodus)
    pushPrawn(buildVertexColoredTube(
      [v(0.32, sy * 0.26, 3.86), v(0.14, sy * 0.14, 4.18), v(0.06, sy * 0.06, 4.38)],
      [0.044, 0.026, 0.010],
      [C_DEEPBLUE, C_BLUE, C_ORANGE],
      6,
    ));
    pushPrawn(buildVertexColoredTube(
      [v(0.32, sy * 0.26, 3.86), v(0.20, sy * 0.24, 4.16), v(0.12, sy * 0.16, 4.34)],
      [0.036, 0.022, 0.009],
      [C_DEEPBLUE, C_TEAL, C_ORANGE],
      6,
    ));
    for (let l = 0; l < 3; l++) {
      const zOff = 2.48 + l * 0.32;
      pushPrawn(buildVertexColoredTube(
        [v(1.74 - l * 0.08, sy * 0.30, zOff), v(1.36, sy * 0.52, zOff - 0.10), v(0.84, sy * 0.38, zOff - 0.38), v(0.42, sy * 0.22, zOff - 0.62)],
        [0.044, 0.034, 0.026, 0.014],
        [C_MINT, C_TEAL, C_BLUE, C_DEEPBLUE],
        6,
      ));
    }
  }

  return { prawnGeos, whiskerGeos, eyeGeos };
}

function buildChingriChattarMonument(staticG, dynamicG, bank, phys, waterHub = null) {
  const CX = ROYAL_MORE_CENTER.x;
  const CZ = ROYAL_MORE_CENTER.z;

  // Solid circular collider covering the ENTIRE outer black-and-yellow island boundary (r = 5.68m)
  phys.addCircle(CX, CZ, 5.68, 12.0);

  const mon = new THREE.Group();
  mon.position.set(CX, 0, CZ);
  dynamicG.add(mon);

  // 1) OUTER ISLAND BOUNDARY: Raised Black-and-Yellow Striped Curb + Broad Paved Apron (matches S02, S08, Camera J!)
  const outerApron = new THREE.Mesh(new THREE.CylinderGeometry(5.52, 5.60, 0.22, 48), bank.footpath);
  outerApron.position.y = 0.11;
  outerApron.receiveShadow = true;
  mon.add(outerApron);

  // Soft ground Contact AO ring around outer island curb so roundabout sits naturally in pitch road!
  const islandAO = new THREE.Mesh(new THREE.RingGeometry(5.55, 6.45, 48), bank.aoGround);
  islandAO.rotation.x = -Math.PI * 0.5;
  islandAO.position.y = 0.025;
  islandAO.renderOrder = 3;
  mon.add(islandAO);

  // Outer raised black-and-yellow striped curb ring (36 smooth curved segments!)
  const curbSegs = 36;
  const curbBlackMat = bank.steelDark;
  const curbYellowMat = bank.roadLineYellow;
  for (let i = 0; i < curbSegs; i++) {
    const a = (i / curbSegs) * Math.PI * 2;
    const segLen = (2 * Math.PI * 5.60) / curbSegs + 0.04;
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, segLen),
      i % 2 === 0 ? curbYellowMat : curbBlackMat,
    );
    seg.position.set(Math.cos(a) * 5.56, 0.14, Math.sin(a) * 5.56);
    seg.rotation.y = -a;
    seg.castShadow = true;
    seg.receiveShadow = true;
    mon.add(seg);
  }

  const brickGeos = [];
  const basinGeos = [];
  const nozzleGeos = [];
  const chromeGeos = [];
  const allPrawnGeos = [];
  const allWhiskerGeos = [];
  const allEyeGeos = [];

  // Inner basin floor & wall
  const floor = new THREE.CylinderGeometry(3.52, 3.52, 0.14, 36);
  floor.translate(0, 0.26, 0);
  basinGeos.push(colorizeGeometry(floor, [0.14, 0.34, 0.26]));

  const innerWall = new THREE.CylinderGeometry(3.52, 3.52, 0.84, 36, 1, true);
  innerWall.translate(0, 0.62, 0);
  basinGeos.push(colorizeGeometry(innerWall, [0.18, 0.42, 0.32]));

  // Tan / Sandy Masonry Brick Outer Basin Wall (matches S10, U01, S09!)
  const rnd = seeded(909);
  const courses = 7;
  const bricksPerCourse = 42;
  const courseH = 0.84 / courses;
  for (let c = 0; c < courses; c++) {
    const yMid = 0.20 + (c + 0.5) * courseH;
    const angleOffset = (c % 2) * (Math.PI / bricksPerCourse);
    for (let b = 0; b < bricksPerCourse; b++) {
      const a = (b / bricksPerCourse) * Math.PI * 2 + angleOffset;
      const br = new THREE.BoxGeometry(0.50, courseH - 0.012, 0.54);
      br.rotateY(-a);
      br.translate(Math.cos(a) * 3.76, yMid, Math.sin(a) * 3.76);
      const v = (rnd() - 0.5) * 0.08;
      brickGeos.push(colorizeGeometry(br, [0.68 + v, 0.50 + v * 0.8, 0.28 + v * 0.5]));
    }
  }

  // Pale Sandstone Coping Cap around top of basin
  for (let b = 0; b < 36; b++) {
    const a = (b / 36) * Math.PI * 2;
    const cap = new THREE.BoxGeometry(0.64, 0.08, 0.70);
    cap.rotateY(-a);
    cap.translate(Math.cos(a) * 3.76, 1.08, Math.sin(a) * 3.76);
    brickGeos.push(colorizeGeometry(cap, [0.88, 0.80, 0.65]));
  }

  // Teal Spray Ring Pipe & 48 Nozzles
  const sprayPipe = new THREE.TorusGeometry(3.38, 0.034, 8, 48);
  sprayPipe.rotateX(Math.PI / 2);
  sprayPipe.translate(0, 0.64, 0);
  nozzleGeos.push(sprayPipe.index ? sprayPipe.toNonIndexed() : sprayPipe);

  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const nz = new THREE.CylinderGeometry(0.016, 0.028, 0.14, 6);
    nz.translate(Math.cos(a) * 3.38, 0.70, Math.sin(a) * 3.38);
    nozzleGeos.push(nz.index ? nz.toNonIndexed() : nz);
  }

  // Outer galvanized steel tubular perimeter guard ring around raised apron (visible in Street View!)
  const outerGuardTorus = new THREE.TorusGeometry(5.16, 0.036, 8, 48);
  outerGuardTorus.rotateX(Math.PI / 2);
  outerGuardTorus.translate(0, 0.74, 0);
  chromeGeos.push(outerGuardTorus.index ? outerGuardTorus.toNonIndexed() : outerGuardTorus);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const gPost = new THREE.CylinderGeometry(0.026, 0.030, 0.54, 7);
    gPost.translate(Math.cos(a) * 5.16, 0.47, Math.sin(a) * 5.16);
    chromeGeos.push(gPost.index ? gPost.toNonIndexed() : gPost);
  }
    // Stainless Steel Tubular Perimeter Railing (matches U01, S10, S11!)
  const railTorus = new THREE.TorusGeometry(3.76, 0.048, 10, 48);
  railTorus.rotateX(Math.PI / 2);
  railTorus.translate(0, 1.44, 0);
  chromeGeos.push(railTorus.index ? railTorus.toNonIndexed() : railTorus);

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const px = Math.cos(a) * 3.76;
    const pz = Math.sin(a) * 3.76;
    const post = new THREE.CylinderGeometry(0.034, 0.038, 0.36, 8);
    post.translate(px, 1.26, pz);
    chromeGeos.push(post.index ? post.toNonIndexed() : post);

    const flange = new THREE.CylinderGeometry(0.072, 0.08, 0.04, 8);
    flange.translate(px, 1.12, pz);
    chromeGeos.push(flange.index ? flange.toNonIndexed() : flange);
  }

  // Sculpted Cylindrical Center Plinth + Tapered Stone Wave Pedestals inside Fountain Basin (no boxy cubes sticking above rim!)
  const centerPed = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.62, 0.78, 16), bank.concrete);
  centerPed.position.y = 0.64;
  centerPed.castShadow = true;
  centerPed.receiveShadow = true;
  mon.add(centerPed);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 0.72, 10), bank.concrete);
    ped.position.set(Math.cos(a) * 1.18, 0.62, Math.sin(a) * 1.18);
    ped.castShadow = true;
    ped.receiveShadow = true;
    mon.add(ped);

    const { prawnGeos, whiskerGeos, eyeGeos } = buildSingleGoldaPrawnGeometries(-a);
    allPrawnGeos.push(...prawnGeos);
    allWhiskerGeos.push(...whiskerGeos);
    allEyeGeos.push(...eyeGeos);
  }

  // FULL CENTRAL DARK-CHARCOAL STEEL BILLBOARD MAST + FLARED OCTAGONAL CAPITAL (1:1 step_221_shot_1!)
  const mastH = 10.6;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, mastH, 16), bank.steelDark);
  pole.position.y = 0.95 + mastH * 0.5;
  pole.castShadow = true;
  mon.add(pole);
  const flaredCap = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.34, 0.72, 8), bank.steelDark);
  flaredCap.position.y = 6.38;
  mon.add(flaredCap);
  // Welded steel climbing rungs up the central mast
  for (let ry = 2.0; ry <= 5.8; ry += 0.55) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.14), bank.steelDark);
    rung.position.set(-0.30, ry, 0);
    mon.add(rung);
  }

  // Small vertical ad panel mid-way up the mast (visible in S10 & S11!)
  addSignBox(
    mon,
    bank,
    { title: 'খুলনা', subtitle: 'KCC', bg: '#f8fafc', fg: '#b91c1c', accent: '#1e3a8a', width: 256, height: 256, align: 'center' },
    [0.29, 5.15, 0],
    Math.PI * 0.5,
    0.58,
    0.95,
  );

  // Triangular Steel Truss & Bracing Frame at top of mast (y = 6.6m to 10.4m, matches S02!)
  const trussYBottom = 6.8;
  const trussYTop = 10.3;
  const boardR = 2.05;
  const boardW = 3.65;
  const boardH = 2.95;

  // Lower collar & diagonal steel struts holding the 3-sided billboard prism
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.35, 12), bank.steelDark);
  collar.position.y = 6.25;
  mon.add(collar);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.42;
    const nextAng = ((i + 1) / 3) * Math.PI * 2 + 0.42;
    const cx = Math.cos(ang) * boardR;
    const cz = Math.sin(ang) * boardR;
    const nx = Math.cos(nextAng) * boardR;
    const nz = Math.sin(nextAng) * boardR;

    // Corner vertical truss post & green-painted triangular interior backing visible from above (exact S02 / p3_xref24!)
    rodBetween(mon, [0, 6.25, 0], [cx, trussYBottom, cz], 0.065, bank.trussGreen, 6);
    rodBetween(mon, [0, trussYTop + 0.3, 0], [cx, trussYTop, cz], 0.055, bank.trussGreen, 6);
    rodBetween(mon, [cx, trussYBottom, cz], [cx, trussYTop, cz], 0.065, bank.trussGreen, 6);
    rodBetween(mon, [cx, trussYBottom, cz], [nx, trussYBottom, nz], 0.055, bank.trussGreen, 6);
    rodBetween(mon, [cx, trussYTop, cz], [nx, trussYTop, nz], 0.055, bank.trussGreen, 6);
    rodBetween(mon, [0, trussYTop, 0], [(cx + nx) * 0.5, trussYTop, (cz + nz) * 0.5], 0.045, bank.trussGreen, 6);

    // Real Commercial Ad Billboard Face on each of the 3 sides (0 = Grameenphone Limitless facing S02/B03, 1 = bKash, 2 = Berger)!
    const faceMidX = (cx + nx) * 0.5;
    const faceMidZ = (cz + nz) * 0.5;
    const faceYaw = Math.atan2(faceMidX, faceMidZ);
    const bbTex = makeBillboardArtTexture([1, 0, 2][i]);
    const bbMat = new THREE.MeshStandardMaterial({
      map: bbTex,
      emissive: 0xffffff,
      emissiveMap: bbTex,
      emissiveIntensity: 0.08,
      roughness: 0.38,
      metalness: 0.06,
    });
    bank.emissiveList.push({ mat: bbMat, day: 0.06, night: 1.35 });

    const bbGroup = new THREE.Group();
    bbGroup.position.set(faceMidX, (trussYBottom + trussYTop) * 0.5, faceMidZ);
    bbGroup.rotation.y = faceYaw;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(boardW + 0.12, boardH + 0.12, 0.14), bank.trussGreen);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(boardW, boardH), bbMat);
    panel.position.z = 0.08;
    // White curved billboard floodlight arms on top (exact S02!)
    for (const lx of [-1.05, 1.05]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.78), bank.modernWhite);
      arm.position.set(lx, boardH * 0.5 + 0.12, 0.40);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.14), bank.lampGlow);
      lamp.position.set(lx, boardH * 0.5 + 0.08, 0.74);
      bbGroup.add(arm, lamp);
    }
    bbGroup.add(frame, panel);
    mon.add(bbGroup);
  }

  const addMerged = (geos, mat, cast = true, receive = true) => {
    if (!geos.length) return;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mon.add(mesh);
  };

  addMerged(brickGeos, bank.fountainBrickVC, true, true);
  addMerged(basinGeos, bank.fountainBasinVC, true, true);
  addMerged(nozzleGeos, bank.fountainNozzleTeal, false, true);
  addMerged(chromeGeos, bank.galvanizedPole, true, true);
  addMerged(allPrawnGeos, bank.prawnChitin, true, true);
  addMerged(allWhiskerGeos, bank.prawnWhisker, false, false);
  addMerged(allEyeGeos, bank.prawnEye, false, false);

  const fountainSurfMat = waterHub
    ? waterHub.createWaterMaterial('fountain', { polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
    : bank.fountainWater;
  const waterDiscGeo = new THREE.CircleGeometry(3.48, 42);
  waterDiscGeo.rotateX(-Math.PI * 0.5);
  const waterDisc = new THREE.Mesh(waterDiscGeo, fountainSurfMat);
  waterDisc.position.y = 0.70;
  mon.add(waterDisc);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const bulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.18, 0.16, 10),
      i % 2 === 0 ? bank.uplightGold : bank.uplightCyan,
    );
    bulb.position.set(Math.cos(a) * 2.55, 0.72, Math.sin(a) * 2.55);
    mon.add(bulb);
  }

  const fountainJets = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const jetCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 3.34, 0.76, Math.sin(a) * 3.34),
      new THREE.Vector3(Math.cos(a) * 2.15, 2.30 + (i % 2) * 0.32, Math.sin(a) * 2.15),
      new THREE.Vector3(Math.cos(a) * 1.18, 0.80, Math.sin(a) * 1.18),
    ]);
    const jet = new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 12, 0.010, 5, false), bank.sprayJet);
    mon.add(jet);
    fountainJets.push({ mesh: jet, phase: i * 0.55 });
  }

  return fountainJets;
}

/* ============================================================================
 * 4. KDA NORTH 1-STORY SHOP STRIP WEST OF HOTEL ROYAL HERLAN (1:1 Street View Match!)
 * Exact 1:1 Match to step_166_shot_1_sv_red_shops_zoom.png & step_127_shot_2_sv_red_shops_left_neighbors.png!
 * East-to-West (+X to -X): UCB সিআরএম/এটিএম (matte black fascia + crimson/slate piers + yellow poster cheek + 4 ACs) ->
 * Khuln@Link (black sign with colorful 2x5 brand grid + 2 navy shutters + orange plank) ->
 * দি সিটি ব্যাংক (crimson sign + wide glossy black piers + cube sign) -> SAMSUNG (black fascia & vertical column)!
 * ========================================================================== */
function makeKhulnaLinkSignTexture() {
  const W = 1024;
  const H = 300;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Jet-black signboard chassis (exact step_127_shot_2!)
  ctx.fillStyle = '#0b0e14';
  ctx.fillRect(0, 0, W, H);

  // Exact colorful 2x5 brand tiles from May 2024 Google Street View!
  const brands = [
    [
      { label: 'xiaomi', bg: '#1e242d', fg: '#ffffff', miBadge: true },
      { label: 'vivo', bg: '#1d4ed8', fg: '#ffffff', italic: true },
      { label: 'realme', bg: '#eab308', fg: '#0f172a' },
      { label: 'TECNO', bg: '#0284c7', fg: '#ffffff' },
      { label: 'Infinix', bg: '#4d9c36', fg: '#ffffff' },
    ],
    [
      { label: 'SAMSUNG', bg: '#172554', fg: '#ffffff' },
      { label: 'DELL', bg: '#1e40af', fg: '#ffffff' },
      { label: 'ASUS', bg: '#1d4ed8', fg: '#ffffff' },
      { label: 'hp', bg: '#0369a1', fg: '#ffffff', circleLogo: true },
      { label: 'Apple', bg: '#27272a', fg: '#f8fafc', apple: true },
    ],
  ];

  const gx0 = 12, gy0 = 12, gw = (W - 24) / 5, gh = 112;
  for (let r = 0; r < 2; r++) {
    for (let col = 0; col < 5; col++) {
      const b = brands[r][col];
      const bx = gx0 + col * gw + 4;
      const by = gy0 + r * gh + 4;
      const bw = gw - 8;
      const bh = gh - 8;
      ctx.fillStyle = b.bg;
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = b.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (b.miBadge) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(bx + 16, by + 26, 44, 44);
        ctx.fillStyle = '#1e242d';
        ctx.font = '900 22px "Manrope", sans-serif';
        ctx.fillText('mi', bx + 38, by + 49);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 27px "Manrope", sans-serif';
        ctx.fillText('xiaomi', bx + 122, by + 50);
      } else if (b.apple) {
        ctx.beginPath();
        ctx.arc(bx + bw * 0.29, by + bh * 0.52, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 30px "Manrope", "Segoe UI", sans-serif';
        ctx.fillText('Apple', bx + bw * 0.62, by + bh * 0.53);
      } else if (b.circleLogo) {
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(bx + bw * 0.5, by + bh * 0.5, 32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0369a1';
        ctx.font = 'italic 900 32px "Georgia", serif';
        ctx.fillText('hp', bx + bw * 0.5, by + bh * 0.52);
      } else {
        ctx.font = `${b.italic ? 'italic ' : ''}800 31px "Manrope", "Segoe UI", sans-serif`;
        ctx.fillText(b.label, bx + bw * 0.5, by + bh * 0.53);
      }
    }
  }

  // Bottom black footer bar: "Khuln@Link  /  A-33 KDA AVENUE, ROYAL MORE, KHULNA. CONTACT: 01611248292"
  ctx.fillStyle = '#090b10';
  ctx.fillRect(0, 238, W, 62);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 34px "Manrope", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Khuln@Link', 20, 270);
  // White & orange diagonal accent slash (exact step_127_shot_2!)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(252, 286); ctx.lineTo(268, 250); ctx.lineTo(282, 250); ctx.lineTo(266, 286); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ea580c';
  ctx.beginPath(); ctx.moveTo(272, 286); ctx.lineTo(288, 250); ctx.lineTo(298, 250); ctx.lineTo(282, 286); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 18px "Manrope", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('A-33 KDA AVENUE, ROYAL MORE, KHULNA. CONTACT: 01611248292', W - 18, 271);

  // Subtle street grime & top rain-drip shading
  const sh = ctx.createLinearGradient(0, 0, 0, H);
  sh.addColorStop(0, 'rgba(0,0,0,0.22)');
  sh.addColorStop(0.25, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,0.20)');
  ctx.fillStyle = sh;
  ctx.fillRect(0, 0, W, H);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeUcbFasciaTexture() {
  const W = 1024;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Authentic matte charcoal-black ACP fascia from step_166_shot_1_sv_red_shops_zoom.png!
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, W, H);
  for (const sx of [256, 512, 768]) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(sx, 0, 3, H);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(sx + 3, 0, 1.5, H);
  }
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Bold white "UCB" + interlocking red & silver dual-crescent emblem in center-left!
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 76px "Manrope", "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('UCB', 156, 108);

  // Red + silver-grey dual crescent emblem
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(356, 48);
  ctx.quadraticCurveTo(414, 78, 378, 134);
  ctx.quadraticCurveTo(334, 98, 356, 48);
  ctx.fill();
  ctx.fillStyle = '#9ca3af';
  ctx.beginPath();
  ctx.moveTo(382, 166);
  ctx.quadraticCurveTo(336, 136, 368, 92);
  ctx.quadraticCurveTo(412, 126, 382, 166);
  ctx.fill();

  // Right side Bengali: "সিআরএম / এটিএম" + "এখানে টাকা জমা ও উত্তোলন করা যায়"
  ctx.fillStyle = '#f1f5f9';
  ctx.font = '800 44px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সিআরএম / এটিএম', 448, 96);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 26px "Noto Sans Bengali", sans-serif';
  ctx.fillText('এখানে টাকা জমা ও উত্তোলন করা যায়', 448, 154);

  // Bottom-left bank legal line: "ইউনাইটেড কমার্শিয়াল ব্যাংক পিএলসি"
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 21px "Noto Sans Bengali", sans-serif';
  ctx.fillText('ইউনাইটেড কমার্শিয়াল ব্যাংক পিএলসি', 28, 218);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildKdaNorthRoyalCornerStrip(staticG, dynamicG, bank, phys) {
  const cx = -771.2;
  const cz = -293.6;
  const rotY = 0.16;
  const W = 17.6;
  const D = 6.2;
  const H = 3.92;
  const frontZ = D * 0.5;

  phys.addOBB(cx, cz, W, D, rotY, H + 2.4);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Broad herringbone brick footpath apron + red-brick curb face (matches step_127_shot_2 & step_166_shot_1!)
  box(g, [W + 2.2, 0.16, D + 2.4], [0.3, 0.08, 0.75], bank.footpath, { castShadow: false, uvScale: 2.4 });
  phys.addWalkableSlab(cx, cz, W + 2.2, D + 2.4, rotY, 0.16);

  // 1-Story structural masonry shell recessed behind zBack (NO fake 2-story grey box — Hotel Royal's curved podium rises behind it!)
  box(g, [W, H, D - 1.55], [0, H * 0.5, -0.775], bank.concrete, { uvScale: 2.6 });
  box(g, [W, 1.18, 1.55], [0, H - 0.59, frontZ - 0.775], bank.concrete, { uvScale: 2.2 });
  box(g, [W + 0.24, 0.18, D + 0.26], [0, H + 0.09, 0], bank.darkConcrete);

  // Authentic low-profile corrugated-tin terrace canopy + dark steel rafter frame + white PVC drainpipe w/ elbows (1:1 step_127_shot_2!)
  const leanW = 10.6;
  const leanCx = -2.1;
  const leanY = H + 1.04;
  const leanRoof = box(g, [leanW, 0.055, 2.55], [leanCx, leanY, frontZ - 0.82], bank.corrugatedTin, { uvScale: 1.4 });
  leanRoof.rotation.x = 0.09;
  box(g, [leanW + 0.06, 0.08, 0.08], [leanCx, leanY - 0.10, frontZ + 0.42], bank.steelDark);
  for (const px of [-7.1, -3.7, -0.3, 3.05]) {
    cylinder(g, 0.032, 0.035, 1.02, [px, H + 0.51, frontZ + 0.36], bank.steelDark, 6);
    rodBetween(g, [px, leanY - 0.08, frontZ + 0.40], [px, leanY + 0.12, frontZ - 1.95], 0.024, bank.steelDark, 4);
  }
  const horizPvc = new THREE.CylinderGeometry(0.042, 0.042, 7.6, 8);
  horizPvc.rotateZ(Math.PI * 0.5);
  horizPvc.translate(-0.46, leanY - 0.12, frontZ + 0.48);
  g.add(new THREE.Mesh(horizPvc, bank.modernWhite));
  cylinder(g, 0.042, 0.042, leanY - 0.10, [3.32, (leanY - 0.10) * 0.5, frontZ + 0.08], bank.modernWhite, 7);
  rodBetween(g, [3.32, leanY - 0.12, frontZ + 0.48], [3.32, leanY - 0.12, frontZ + 0.08], 0.044, bank.modernWhite, 6);

  // Seamless bridge infill panel + vertical cosmetics poster column on East end (+8.70 .. +9.45) meeting HERLAN NEW YORK (1:1 step_166_shot_1!)
  box(g, [0.85, 2.86, 1.45], [9.02, 1.51, frontZ - 0.36], bank.modernSlate);
  box(g, [0.85, 1.18, 1.45], [9.02, 3.44, frontZ - 0.36], bank.acpRed);
  {
    const colPost = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 2.48), bank.intHerlan);
    colPost.position.set(8.78, 1.44, frontZ + 0.38);
    dg.add(colPost);
  }

  // --- BAY 1 (East, x = +6.05, w = 5.3, right beside HERLAN!): UCB সিআরএম / এটিএম (1:1 step_166_shot_1!) ---
  const ucbCx = 6.05;
  const ucbW = 5.3;
  // Two-tone portal piers: crimson ACP top half + dark slate bottom half (exact step_166_shot_1!)
  for (const [px, pw] of [[ucbCx - ucbW * 0.5 + 0.28, 0.56], [ucbCx + ucbW * 0.5 - 0.19, 0.38]]) {
    box(g, [pw, 1.38, 0.52], [px, 0.85, frontZ + 0.12], bank.modernSlate);
    box(g, [pw, 1.40, 0.52], [px, 2.24, frontZ + 0.12], bank.acpRed);
  }
  // Mustard-yellow promotional banking poster cheek wall INSIDE right vestibule reveal (exact step_166_shot_1!)
  const yellowCheek = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.52), bank.ucbYellowWall);
  yellowCheek.position.set(ucbCx + ucbW * 0.5 - 0.40, 1.44, frontZ - 0.14);
  yellowCheek.rotation.y = -Math.PI * 0.5;
  g.add(yellowCheek);

  addReal3DStorefrontBay(g, dg, bank, {
    cx: ucbCx - 0.08,
    frontZ: frontZ - 0.24,
    w: ucbW - 1.16,
    h: 2.66,
    kind: 'glass',
    interiorKind: 'atm',
    redBandGlass: true,
    partialTopShutter: 0.48,
    steps: 1,
    stepMat: bank.darkConcrete,
    mullionMat: bank.acpBlack,
  });

  // 4 Authentic AC Outdoor Units on UCB roof parapet + welded angle-iron 2-tier stack frame & black refrigerant hoses (1:1 step_166_shot_1!)
  box(g, [0.46, 0.78, 0.32], [3.95, H + 0.56, frontZ - 0.14], bank.modernSlate);
  addSplitAcUnit(g, bank, [5.05, H + 0.46, frontZ - 0.12]);
  addSplitAcUnit(g, bank, [6.25, H + 0.46, frontZ - 0.12]);
  addSplitAcUnit(g, bank, [6.25, H + 1.08, frontZ - 0.12]);
  for (const fx of [5.80, 6.70]) {
    for (const fz of [frontZ - 0.28, frontZ + 0.04]) {
      box(g, [0.035, 1.25, 0.035], [fx, H + 0.76, fz], bank.royalTerracotta);
    }
  }
  box(g, [0.94, 0.035, 0.36], [6.25, H + 0.79, frontZ - 0.12], bank.royalTerracotta);
  addSplitAcUnit(g, bank, [7.48, H + 0.46, frontZ - 0.12]);

  // Matte Charcoal-Black Frameless UCB ACP Signboard (1:1 step_166_shot_1!)
  {
    const ucbTex = makeUcbFasciaTexture();
    const ucbMat = new THREE.MeshStandardMaterial({
      map: ucbTex,
      emissive: 0xffffff,
      emissiveMap: ucbTex,
      emissiveIntensity: 0.08,
      roughness: 0.34,
      metalness: 0.18,
    });
    attachDerivedPBRMaps(ucbMat, ucbTex, { strength: 1.4, roughBase: 0.34, normalScale: 0.35 });
    bank.emissiveList.push({ mat: ucbMat, day: 0.06, night: 1.28 });
    const ucbSign = new THREE.Mesh(new THREE.BoxGeometry(ucbW + 0.08, 1.12, 0.36), ucbMat);
    ucbSign.position.set(ucbCx, 3.44, frontZ + 0.26);
    dg.add(ucbSign);
  }

  // --- BAY 2 (x = +0.75, w = 5.1): Khuln@Link 2x5 Colorful Brand Grid + 2 Navy Shutters + Leaning Red-Orange Plank ---
  const klCx = 0.75;
  const klW = 5.1;
  // Exposed weathered red-brick outer piers & thin navy center shutter divider (1:1 step_127_shot_2!)
  box(g, [0.26, 2.78, 0.36], [klCx - klW * 0.5 + 0.13, 1.47, frontZ + 0.04], bank.redBrickPillar, { uvScale: 0.9 });
  box(g, [0.26, 2.78, 0.36], [klCx + klW * 0.5 - 0.13, 1.47, frontZ + 0.04], bank.concrete);
  box(g, [0.14, 2.62, 0.22], [klCx, 1.44, frontZ + 0.02], bank.policeBlue);

  addReal3DStorefrontBay(g, dg, bank, {
    cx: klCx - 1.24,
    frontZ,
    w: 2.28,
    h: 2.58,
    kind: 'shutter',
    shutterMat: bank.shutterNavy,
  });
  addReal3DStorefrontBay(g, dg, bank, {
    cx: klCx + 1.24,
    frontZ,
    w: 2.28,
    h: 2.58,
    kind: 'shutter',
    shutterMat: bank.shutterNavy,
  });

  // Iconic bright red-orange wooden plank leaning diagonally against left brick pier (exact step_127_shot_2!)
  const plank = box(g, [0.16, 1.92, 0.06], [klCx - klW * 0.5 + 0.22, 1.10, frontZ + 0.22], bank.acpOrange);
  plank.rotation.z = 0.11;
  plank.rotation.x = -0.08;

  // Custom 1024x300 Khuln@Link 2x5 Colorful Brand Grid Signboard (frameless dark cabinet!)
  {
    const klTex = makeKhulnaLinkSignTexture();
    const klMat = new THREE.MeshStandardMaterial({
      map: klTex,
      emissive: 0xfff8e8,
      emissiveMap: klTex,
      emissiveIntensity: 0.09,
      roughness: 0.38,
      metalness: 0.12,
    });
    attachDerivedPBRMaps(klMat, klTex, { strength: 1.5, roughBase: 0.38, normalScale: 0.38 });
    bank.emissiveList.push({ mat: klMat, day: 0.08, night: 1.35 });
    const klSignG = new THREE.Group();
    klSignG.position.set(klCx, 3.40, frontZ + 0.22);
    klSignG.add(new THREE.Mesh(new THREE.BoxGeometry(klW - 0.02, 1.18, 0.16), bank.steelDark));
    klSignG.add(new THREE.Mesh(new THREE.BoxGeometry(klW - 0.06, 1.14, 0.18), klMat));
    dg.add(klSignG);
  }

  // --- BAY 3 (x = -4.05, w = 4.3): দি সিটি ব্যাংক (Crimson Sign + Wide Glossy Jet-Black ACP Piers + Rounded Cube Sign!) ---
  const cbCx = -4.05;
  const cbW = 4.3;
  // Wide glossy jet-black ACP left & right piers (1.02m each!) framing narrow single-door ATM vestibule (1:1 step_127_shot_2!)
  box(g, [1.02, 2.84, 0.44], [cbCx - cbW * 0.5 + 0.51, 1.50, frontZ + 0.10], bank.acpBlack);
  box(g, [1.02, 2.84, 0.44], [cbCx + cbW * 0.5 - 0.51, 1.50, frontZ + 0.10], bank.acpBlack);
  addReal3DStorefrontBay(g, dg, bank, {
    cx: cbCx,
    frontZ: frontZ - 0.12,
    w: cbW - 2.04,
    h: 2.62,
    kind: 'glass',
    interiorKind: 'atm',
    redBandGlass: true,
    steps: 1,
    stepMat: bank.blackGranite,
    mullionMat: bank.acpBlack,
  });
  addSignBox(
    dg,
    bank,
    {
      title: 'দি সিটি ব্যাংক   |   City Bank',
      subtitle: '২৪/৭ এটিএম বুথ · রয়্যাল মোড়, খুলনা',
      bg: '#dc2626',
      fg: '#ffffff',
      accent: '#fee2e2',
      border: null,
      frameless: true,
      emblem: 'citybank',
      width: 448,
      height: 124,
      align: 'center',
    },
    [cbCx, 3.38, frontZ + 0.24],
    0,
    cbW - 0.08,
    0.96,
  );
  // Projecting white City Bank cube lightbox on right black pier (exact step_127_shot_2!)
  addSignBox(
    dg,
    bank,
    { title: 'সিটি ব্যাংক', subtitle: 'ATM 24/7', bg: '#f8fafc', fg: '#dc2626', accent: '#0f172a', frameless: true, width: 256, height: 180, align: 'center' },
    [cbCx + cbW * 0.5 - 0.36, 3.04, frontZ + 0.52],
    Math.PI * 0.5,
    0.62,
    0.54,
  );

  // --- BAY 4 (West end, x = -7.50, w = 2.6): SAMSUNG Jet-Black Fascia + Black Vertical SAMSUNG Column + Charcoal Shutter ---
  const samCx = -7.50;
  const samW = 2.6;
  box(g, [0.42, 2.84, 0.42], [samCx + samW * 0.5 - 0.21, 1.50, frontZ + 0.10], bank.acpBlack);
  addReal3DStorefrontBay(g, dg, bank, {
    cx: samCx - 0.16,
    frontZ,
    w: samW - 0.50,
    h: 2.58,
    kind: 'shutter',
    shutterMat: bank.shutterDark,
  });
  addSignBox(
    dg,
    bank,
    { title: 'SAMSUNG', subtitle: '', bg: '#0b0e14', fg: '#ffffff', border: null, frameless: true, width: 320, height: 112, align: 'center' },
    [samCx, 3.38, frontZ + 0.24],
    0,
    samW - 0.04,
    0.94,
  );
  // Authentic jet-black vertical SAMSUNG pillar sign between SAMSUNG & City Bank (exact step_127_shot_2!)
  {
    const vc = document.createElement('canvas');
    vc.width = 128; vc.height = 512;
    const vctx = vc.getContext('2d');
    vctx.fillStyle = '#0b0e14';
    vctx.fillRect(0, 0, 128, 512);
    vctx.fillStyle = '#ffffff';
    vctx.font = '800 34px "Manrope", "Segoe UI", sans-serif';
    vctx.textAlign = 'center';
    vctx.textBaseline = 'middle';
    for (const py of [135, 365]) {
      vctx.save();
      vctx.translate(64, py);
      vctx.rotate(Math.PI * 0.5);
      vctx.fillText('SAMSUNG', 0, 0);
      vctx.restore();
    }
    const vTex = new THREE.CanvasTexture(vc);
    vTex.colorSpace = THREE.SRGBColorSpace;
    const vMat = new THREE.MeshStandardMaterial({ map: vTex, emissive: 0xffffff, emissiveMap: vTex, emissiveIntensity: 0.08, roughness: 0.30 });
    bank.emissiveList.push({ mat: vMat, day: 0.06, night: 1.25 });
    const vMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.75, 0.10), vMat);
    vMesh.position.set(samCx + samW * 0.5 - 0.21, 1.54, frontZ + 0.34);
    dg.add(vMesh);
  }
}

function buildBelalTeaAndPanStall(staticG, dynamicG, bank, phys, x = -705.2, z = -304.4, rotY = -2.35) {
  phys.addOBB(x, z, 2.4, 1.8, rotY, 2.5);
  const g = new THREE.Group();
  g.position.set(x, 0.16, z);
  g.rotation.y = rotY;
  staticG.add(g);

  box(g, [2.2, 0.92, 1.45], [0, 0.46, 0], bank.darkConcrete);
  box(g, [2.3, 0.06, 1.62], [0, 0.94, 0.06], bank.aluminum);
  for (const [px, pz] of [[-1.02, -0.62], [1.02, -0.62], [-1.02, 0.62], [1.02, 0.62]]) {
    cylinder(g, 0.035, 0.035, 2.05, [px, 1.02, pz], bank.steelDark, 6);
  }
  const roof = box(g, [2.65, 0.07, 2.0], [0, 2.08, 0.10], bank.corrugatedTin);
  roof.rotation.x = 0.12;
  cylinder(g, 0.16, 0.20, 0.32, [-0.50, 1.12, 0.22], bank.aluminum, 10);
  for (let j = 0; j < 3; j++) {
    box(g, [0.20, 0.26, 0.18], [0.12 + j * 0.28, 1.10, 0.28], bank.glassLobby);
  }
}

/* ============================================================================
 * 6. 1-STORY SHOWROOM ROW BESIDE CASTLE SALAM + MASSIVE SHAH CEMENT BILLBOARD
 * Exact 1:1 Zoomed Street View Match (step_184_shot_3 & step_189_shot_3):
 * নিউ বলেশ্বর -> রস মহল (yellow ACP wings w/ diamond sweet plaques + center 3D silver louvers + 3D red রস মহল + A-frame standees) ->
 * EBL 365 (frameless yellow ACP + silver hood + 3 black granite steps) ->
 * ইমাদ পরিবহন (white/sky-blue coach photo flex banner + galvanized shutter) ->
 * শাওমি [mi] (orange ACP + 2 rooftop ACs + showroom) -> AB Bank (white/red ACP)!
 * ========================================================================== */
function makeRasMahalStandeeMaterial() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const renderStandee = (sweetImg = null) => {
    const g = ctx.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, '#fde047');
    g.addColorStop(1, '#eab308');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 372);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '800 20px "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('বর্ষা বরণে বিশুদ্ধ মিষ্টান্ন', 128, 40);
    ctx.fillStyle = '#7c2d12';
    ctx.font = '700 15px "Noto Sans Bengali", sans-serif';
    ctx.fillText('সন্দেশ · দই · রসমালাই · চমচম', 128, 66);
    for (const [px, py, sx0, sy0] of [[16, 86, 0.02, 0.30], [176, 86, 0.55, 0.25], [16, 234, 0.28, 0.26], [176, 234, 0.56, 0.60]]) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px, py, 64, 64);
      if (sweetImg) {
        const iw = sweetImg.naturalWidth || 640;
        const ih = sweetImg.naturalHeight || 480;
        ctx.drawImage(sweetImg, iw * sx0, ih * sy0, iw * 0.38, ih * 0.38, px + 3, py + 3, 58, 58);
      }
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, 64, 64);
    }
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 46px "Noto Sans Bengali", serif';
    ctx.fillText('রস', 128, 168);
    ctx.fillText('মহল', 128, 222);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(18, 318, 220, 42);
    ctx.fillStyle = '#fef08a';
    ctx.font = '700 17px "Noto Sans Bengali", sans-serif';
    ctx.fillText('খুলনার ঐতিহ্যবাহী স্বাদ ➔', 128, 344);
    tex.needsUpdate = true;
  };
  renderStandee(null);
  loadRoyalOverlayImage('assets/royal_more/textures/sweets_platter.webp', renderStandee);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.44 });
}

function makeRasMahalCutoutLettersMats() {
  // Alpha-cutout 3D extruded crimson Bengali calligraphy "রস মহল" (pure crimson RGB in alpha=0 pixels so zero black halo!)
  const makeLayer = (fillCol, strokeCol, emHex, emInt) => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 220;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 220);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 128px "Noto Sans Bengali", serif';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = strokeCol;
    ctx.strokeText('রস মহল', 256, 118);
    ctx.fillStyle = fillCol;
    ctx.fillText('রস মহল', 256, 118);
    const imgData = ctx.getImageData(0, 0, 512, 220);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 24) {
        d[i] = 205; d[i + 1] = 24; d[i + 2] = 30; d[i + 3] = 0;
      }
    }
    ctx.putImageData(imgData, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return new THREE.MeshStandardMaterial({
      map: t,
      emissive: emHex,
      emissiveMap: t,
      emissiveIntensity: emInt,
      alphaTest: 0.46,
      roughness: 0.24,
      metalness: 0.14,
      side: THREE.DoubleSide,
    });
  };
  return {
    front: makeLayer('#dc2626', '#b91c1c', 0xef4444, 0.16),
    extrude: makeLayer('#991b1b', '#7f1d1d', 0x7f1d1d, 0.06),
  };
}

function makeImadFlexBannerTexture() {
  // Authentic May-2024 Street View white & sky-blue PVC flex banner with blue AC coach on left & red ইমাদ পরিবহন on right!
  const W = 640;
  const H = 220;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const renderImad = (coachImg = null) => {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#bae6fd');
    bg.addColorStop(0.45, '#f0f9ff');
    bg.addColorStop(1, '#e0f2fe');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (coachImg) {
      ctx.drawImage(coachImg, 8, 16, 268, 188);
    } else {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(16, 36, 244, 148);
    }

    // Subtle weathered vinyl creases & top rain stains
    const wg = ctx.createLinearGradient(0, 0, 0, 54);
    wg.addColorStop(0, 'rgba(30,41,59,0.22)');
    wg.addColorStop(1, 'rgba(30,41,59,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(0, 0, W, 54);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 66px "Noto Sans Bengali", sans-serif';
    ctx.fillText('ইমাদ', 456, 86);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '800 38px "Noto Sans Bengali", sans-serif';
    ctx.fillText('পরিবহন (প্রাঃ) লিঃ', 456, 142);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 20px "Noto Sans Bengali", sans-serif';
    ctx.fillText('খুলনা ⇄ ঢাকা (পদ্মা সেতু) ⇄ চট্টগ্রাম', 456, 186);

    ctx.strokeStyle = 'rgba(71,85,105,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(3, 3, W - 6, H - 6);
    tex.needsUpdate = true;
  };
  renderImad(null);
  loadRoyalOverlayImage('assets/royal_more/textures/coach_photo_blue.webp', renderImad);
  return tex;
}

function addPottedLeafyPalm(parent, bank, x, y, z) {
  cylinder(parent, 0.20, 0.14, 0.34, [x, y + 0.17, z], bank.royalTerracotta, 10);
  cylinder(parent, 0.22, 0.20, 0.05, [x, y + 0.34, z], bank.royalTerracotta, 10);
  for (let f = 0; f < 9; f++) {
    const a = (f / 9) * Math.PI * 2 + 0.3;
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

function buildCastleAdjacentShopRow(staticG, dynamicG, bank, phys) {
  const cx = -727.8;
  const cz = -259.5;
  const rotY = Math.PI - 0.16;
  const W = 21.6;
  const D = 9.8;
  const H = 4.15;
  const frontZ = D * 0.5;

  phys.addOBB(cx, cz, W, D, rotY, H + 12);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  // Broad continuous herringbone brick footpath plaza meeting the KDA South roadside curb seamlessly
  box(g, [W + 2.2, 0.162, D + 6.4], [0, 0.081, 2.75], bank.footpath, { castShadow: false, uvScale: 2.6 });
  phys.addWalkableSlab(cx, cz, W + 2.2, D + 6.4, rotY, 0.162);

  // Ground-floor structural shell recessed behind zBack (frontZ - 1.55) so 1.35m shop interiors are 100% unobstructed!
  box(g, [W, H, D - 1.60], [0, H * 0.5, -0.80], bank.concrete, { uvScale: 2.8 });
  box(g, [W, 1.30, 1.60], [0, H - 0.65, frontZ - 0.80], bank.concrete, { uvScale: 2.4 });
  box(g, [W + 0.34, 0.24, D + 0.34], [0, H + 0.12, 0], bank.darkConcrete);

  // 1) BAY 1 (East end beside Castle Salam, x = -9.10, w = 3.4): নিউ বলেশ্বর পরিবহন (Open Ticket Counter w/ Real Photo Interior!)
  const b1Cx = -9.10;
  const b1W = 3.4;
  box(g, [0.32, 2.95, 0.34], [b1Cx - b1W * 0.5 + 0.16, 1.55, frontZ + 0.04], bank.concrete);
  addWallMeterBox(g, bank, [b1Cx - b1W * 0.5 + 0.18, 1.58, frontZ + 0.23]);
  addReal3DStorefrontBay(g, dg, bank, {
    cx: b1Cx + 0.10,
    frontZ,
    w: b1W - 0.36,
    h: 2.65,
    kind: 'glass',
    interiorKind: 'bus',
    steps: 1,
    stepMat: bank.marbleWhite,
    mullionMat: bank.acpBlack,
  });
  addSignBox(
    dg,
    bank,
    { title: 'নিউ বলেশ্বর পরিবহন', subtitle: 'খুলনা ⇄ ঢাকা · পিরোজপুর · বরিশাল', bg: '#991b1b', fg: '#ffffff', accent: '#fef08a', flex: true, emblem: 'coach', frameless: true, width: 384, height: 128, align: 'left' },
    [b1Cx, 3.46, frontZ + 0.22],
    0,
    b1W - 0.06,
    0.98,
  );
  // Vertical crimson pillar sign on East edge (exact step_184_shot_3!)
  addSignBox(
    dg,
    bank,
    { title: 'নিউ বলেশ্বর', subtitle: 'পরিবহন (প্রাঃ) লিঃ', bg: '#dc2626', fg: '#ffffff', accent: '#fde047', frameless: true, width: 224, height: 360, align: 'center' },
    [b1Cx - b1W * 0.5 + 0.20, 1.78, frontZ + 0.28],
    0,
    0.42,
    1.85,
  );

  // 2) BAY 2 (x = -5.40, w = 4.0): রস মহল (1:1 step_184_shot_3: Yellow ACP Left/Right Wings + Diamond Badges + Center 3D Silver Louvers + 3D Red রস মহল!)
  const rmCx = -5.40;
  const rmW = 4.0;
  box(g, [0.30, 2.96, 0.40], [rmCx - rmW * 0.5 + 0.15, 1.56, frontZ + 0.08], bank.concrete);
  box(g, [0.30, 2.96, 0.40], [rmCx + rmW * 0.5 - 0.15, 1.56, frontZ + 0.08], bank.concrete);

  // Left & Right Golden-Yellow ACP Fascia Wings + Real 4-Photo Tilted Diamond Sweet Collage Plaques (`ras_mahal_diamond.webp`!)
  for (const sgn of [-1, 1]) {
    const wingCx = rmCx + sgn * 1.41;
    box(g, [1.18, 1.12, 0.42], [wingCx, 3.48, frontZ + 0.18], bank.acpYellow);
    const dBadge = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.05), bank.rasMahalDiamond);
    dBadge.position.set(wingCx, 3.48, frontZ + 0.41);
    dBadge.rotation.z = Math.PI * 0.25;
    g.add(dBadge);
  }
  // Center Recessed Panel of 10 Closely-Spaced Champagne-Silver 3D Louver Slats (hairline grooves, zero thick black stripes!) + 3D Crimson "রস মহল"!
  const louverBackingMat = new THREE.MeshStandardMaterial({ color: 0x6b6862, roughness: 0.65 });
  const louverSlatMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, emissive: 0xd6d0c4, emissiveIntensity: 0.06, roughness: 0.36, metalness: 0.24 });
  box(g, [1.66, 1.12, 0.28], [rmCx, 3.48, frontZ + 0.12], louverBackingMat);
  for (let ly = 2.97; ly <= 4.00; ly += 0.102) {
    box(g, [1.63, 0.084, 0.12], [rmCx, ly, frontZ + 0.26], louverSlatMat);
  }
  for (const [dx, dy] of [[0, 0.11], [-0.09, 0.02], [0.09, 0.02], [0, -0.07]]) {
    const dm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.06), bank.acpRed);
    dm.position.set(rmCx + dx, 3.84 + dy, frontZ + 0.34);
    dm.rotation.z = Math.PI * 0.25;
    g.add(dm);
  }
  {
    const rmLetters = makeRasMahalCutoutLettersMats();
    for (const zOff of [0.335, 0.355, 0.372]) {
      const backSlice = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.68), rmLetters.extrude);
      backSlice.position.set(rmCx, 3.33, frontZ + zOff);
      g.add(backSlice);
    }
    const frontLetters = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.68), rmLetters.front);
    frontLetters.position.set(rmCx, 3.34, frontZ + 0.390);
    dg.add(frontLetters);
  }

  addReal3DStorefrontBay(g, dg, bank, {
    cx: rmCx,
    frontZ,
    w: rmW - 0.60,
    h: 2.72,
    kind: 'glass',
    interiorKind: 'sweets',
    steps: 3,
    stepMat: bank.marbleWhite,
    runnerCarpet: true,
    mullionMat: bank.acpBlack,
  });

  // 2 Printed Yellow-and-Red "রস মহল" A-Frame Menu Standees on Tubular Iron Legs + Visible Terracotta Potted Palms (1:1 step_184_shot_3!)
  const standeeMat = makeRasMahalStandeeMaterial();
  for (const sx of [-1.26, 1.38]) {
    const stX = rmCx + sx;
    const stZ = frontZ + 1.02;
    const stYaw = sx < 0 ? 0.14 : -0.16;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.78, 0.04), standeeMat);
    board.position.set(stX, 0.62, stZ);
    board.rotation.y = stYaw;
    board.rotation.x = -0.10;
    board.castShadow = true;
    g.add(board);
    for (const lx of [-0.36, 0.36]) {
      rodBetween(g, [stX + lx, 0.16, stZ + 0.20], [stX + lx, 1.02, stZ - 0.04], 0.015, bank.royalTerracotta, 4);
      rodBetween(g, [stX + lx, 0.16, stZ - 0.24], [stX + lx, 1.02, stZ - 0.04], 0.015, bank.royalTerracotta, 4);
    }
  }
  addPottedLeafyPalm(g, bank, rmCx - 1.92, 0.16, frontZ + 0.88);
  addPottedLeafyPalm(g, bank, rmCx - 1.74, 0.16, frontZ + 0.48);

  // 3) BAY 3 (x = -1.75, w = 3.3): EBL 365 | ইবিএল ৩৬৫ (Frameless Lemon-Yellow ACP + Angled Silver Hood + 3 Black Granite Steps!)
  const eblCx = -1.75;
  const eblW = 3.3;
  box(g, [0.28, 2.92, 0.38], [eblCx - eblW * 0.5 + 0.14, 1.54, frontZ + 0.08], bank.concrete);
  box(g, [0.28, 2.92, 0.38], [eblCx + eblW * 0.5 - 0.14, 1.54, frontZ + 0.08], bank.concrete);
  // Sloped brushed-silver ACP soffit hood underneath yellow EBL 365 fascia (exact step_184_shot_3!)
  const eblHood = box(g, [eblW - 0.04, 0.10, 0.72], [eblCx, 2.88, frontZ + 0.26], bank.aluminum);
  eblHood.rotation.x = 0.22;
  addReal3DStorefrontBay(g, dg, bank, {
    cx: eblCx,
    frontZ,
    w: eblW - 0.56,
    h: 2.66,
    kind: 'glass',
    interiorKind: 'atm',
    redBandGlass: false,
    steps: 3,
    stepMat: bank.blackGranite,
    mullionMat: bank.acpBlack,
  });
  addSignBox(
    dg,
    bank,
    {
      title: 'EBL 365  |  ইবিএল ৩৬৫',
      subtitle: 'EASTERN BANK PLC · 24/7 SMART BANKING',
      bg: '#eab308',
      fg: '#0f172a',
      accent: '#1e3a8a',
      border: null,
      frameless: true,
      width: 384,
      height: 120,
      align: 'center',
    },
    [eblCx, 3.48, frontZ + 0.30],
    0,
    eblW - 0.04,
    0.94,
  );

  // 4) BAY 4 (x = +1.60, w = 3.4): ইমাদ পরিবহন (1:1 White/Sky-Blue Real AC Coach Photo Banner + Galvanized Rolling Shutter!)
  const imadCx = 1.60;
  const imadW = 3.4;
  box(g, [0.24, 2.86, 0.32], [imadCx + imadW * 0.5 - 0.12, 1.51, frontZ + 0.04], bank.concrete);
  addReal3DStorefrontBay(g, dg, bank, {
    cx: imadCx,
    frontZ,
    w: imadW - 0.30,
    h: 2.62,
    kind: 'shutter',
    shutterMat: bank.shutter,
  });
  {
    const imTex = makeImadFlexBannerTexture();
    const imMat = new THREE.MeshStandardMaterial({
      map: imTex,
      emissive: 0xffffff,
      emissiveMap: imTex,
      emissiveIntensity: 0.08,
      roughness: 0.46,
    });
    bank.emissiveList.push({ mat: imMat, day: 0.06, night: 1.32 });
    const imSign = new THREE.Mesh(new THREE.BoxGeometry(imadW - 0.06, 0.98, 0.14), imMat);
    imSign.position.set(imadCx, 3.46, frontZ + 0.22);
    dg.add(imSign);
  }

  // 5) BAY 5 (x = +5.15, w = 3.7): শাওমি [mi] (Frameless Brushed Orange ACP + 2 Rooftop GREE Split ACs + Showroom!)
  const miCx = 5.15;
  const miW = 3.7;
  box(g, [0.32, 2.92, 0.38], [miCx - miW * 0.5 + 0.16, 1.54, frontZ + 0.08], bank.acpOrange);
  box(g, [0.32, 2.92, 0.38], [miCx + miW * 0.5 - 0.16, 1.54, frontZ + 0.08], bank.acpOrange);
  addReal3DStorefrontBay(g, dg, bank, {
    cx: miCx,
    frontZ,
    w: miW - 0.64,
    h: 2.66,
    kind: 'glass',
    interiorKind: 'xiaomi',
    steps: 1,
    stepMat: bank.blackGranite,
    mullionMat: bank.acpBlack,
  });
  // 2 Outdoor Split-AC Condensers mounted on the steel scaffolding right ABOVE the orange Xiaomi sign (1:1 step_189_shot_3!)
  addSplitAcUnit(g, bank, [miCx - 0.65, H + 0.44, frontZ - 0.16]);
  addSplitAcUnit(g, bank, [miCx + 0.65, H + 0.44, frontZ - 0.16]);
  addSignBox(
    dg,
    bank,
    {
      title: 'শাওমি',
      subtitle: 'AUTHORIZED MI STORE · KHULNA',
      bg: '#ea580c',
      fg: '#ffffff',
      accent: '#ffedd5',
      border: null,
      frameless: true,
      emblem: 'xiaomi',
      width: 384,
      height: 124,
      align: 'left',
    },
    [miCx, 3.48, frontZ + 0.26],
    0,
    miW - 0.04,
    0.96,
  );

  // 6) BAY 6 (West end, x = +8.90, w = 3.8): AB Bank · এবি ব্যাংক (White/Red Signboard + Crimson ACP Cladding & Crimson Shutter/ATM!)
  const abCx = 8.90;
  const abW = 3.8;
  box(g, [0.36, 2.92, 0.38], [abCx - abW * 0.5 + 0.18, 1.54, frontZ + 0.08], bank.acpRed);
  box(g, [0.36, 2.92, 0.38], [abCx + abW * 0.5 - 0.18, 1.54, frontZ + 0.08], bank.acpRed);
  addReal3DStorefrontBay(g, dg, bank, {
    cx: abCx,
    frontZ,
    w: abW - 0.72,
    h: 2.66,
    kind: 'glass',
    interiorKind: 'atm',
    redBandGlass: true,
    steps: 1,
    stepMat: bank.marbleWhite,
    mullionMat: bank.acpBlack,
  });
  addSignBox(
    dg,
    bank,
    {
      title: 'AB Bank · এবি ব্যাংক',
      subtitle: '24/7 ATM & BOOTH',
      bg: '#f1f5f9',
      fg: '#991b1b',
      accent: '#334155',
      border: '#cbd5e1',
      frameless: true,
      emblem: 'abbank',
      width: 384,
      height: 120,
      align: 'center',
    },
    [abCx, 3.48, frontZ + 0.24],
    0,
    abW - 0.04,
    0.94,
  );

  // MASSIVE 4-STORY EXPOSED X-BRACED STEEL LATTICE SCAFFOLDING + REAL PADMA BRIDGE PHOTO BILLBOARD (1:1 step_184_shot_3 & S08!)
  const bbW = 18.6;
  const bbH = 9.2;
  const bbCenterY = H + 1.55 + bbH * 0.5;
  const bbZ = frontZ - 0.55;
  const trussCols = [-8.2, -4.1, 0.0, 4.1, 8.2];
  for (let ci = 0; ci < trussCols.length; ci++) {
    const px = trussCols[ci];
    cylinder(g, 0.09, 0.11, bbH + 1.7, [px, H + (bbH + 1.7) * 0.5, bbZ], bank.steelDark, 6);
    rodBetween(g, [px, H + 0.1, bbZ - 4.0], [px, H + bbH + 0.8, bbZ], 0.065, bank.steelDark, 5);
    rodBetween(g, [px, H + 0.1, bbZ - 4.0], [px, H + 1.55, bbZ], 0.05, bank.steelDark, 5);
    if (ci < trussCols.length - 1) {
      const nx = trussCols[ci + 1];
      // Diagonal X-bracing visible in the open gap between shop roof & billboard bottom (exact step_184_shot_3!)
      rodBetween(g, [px, H + 0.12, bbZ - 0.08], [nx, H + 1.55, bbZ - 0.08], 0.036, bank.steelDark, 4);
      rodBetween(g, [nx, H + 0.12, bbZ - 0.08], [px, H + 1.55, bbZ - 0.08], 0.036, bank.steelDark, 4);
    }
  }
  for (const hy of [H + 0.16, H + 1.55, H + 5.8, H + bbH + 1.45]) {
    rodBetween(g, [-bbW * 0.5, hy, bbZ - 0.08], [bbW * 0.5, hy, bbZ - 0.08], 0.058, bank.steelDark, 5);
  }

  const shahTex = makeBillboardArtTexture(3);
  const shahMat = new THREE.MeshStandardMaterial({
    map: shahTex,
    emissive: 0xffffff,
    emissiveMap: shahTex,
    emissiveIntensity: 0.08,
    roughness: 0.42,
  });
  bank.emissiveList.push({ mat: shahMat, day: 0.06, night: 1.35 });
  const bbBacking = new THREE.Mesh(new THREE.BoxGeometry(bbW + 0.2, bbH + 0.2, 0.18), bank.steelDark);
  bbBacking.position.set(0, bbCenterY, bbZ);
  g.add(bbBacking);
  const bbFace = new THREE.Mesh(new THREE.PlaneGeometry(bbW, bbH), shahMat);
  bbFace.position.set(0, bbCenterY, bbZ + 0.11);
  dg.add(bbFace);
  for (let lx = -6.8; lx <= 6.9; lx += 3.4) {
    box(g, [0.05, 0.05, 0.85], [lx, bbCenterY + bbH * 0.5 + 0.14, bbZ + 0.42], bank.steelDark);
    box(dg, [0.28, 0.08, 0.16], [lx, bbCenterY + bbH * 0.5 + 0.10, bbZ + 0.82], bank.lampGlow);
  }
}

/* ============================================================================
 * 7. SATKHIRA ADI JADOB GHOSH DAIRY (Photo G01 — 54 Khan Jahan Ali Rd, Pin S3)
 * Weathered aged-yellow Bengali sign, rusted corrugated tin awning, glass sweet
 * case, flanking "মাহা পরিবহন" & "গোল্ডেন লাইফ", and RANCON MOTORBIKES billboard!
 * ========================================================================== */
function buildSatkhiraJadobGhoshDairy(staticG, dynamicG, bank, phys) {
  const cx = -675.0;
  const cz = -284.5;
  const seAngle = Math.atan2(-67, -42);
  const rotY = seAngle + Math.PI * 0.5;
  const W = 16.8;
  const D = 10.2;
  const H = 9.4;

  phys.addOBB(cx, cz, W, D, rotY, H + 4);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  const frontZ = D * 0.5;
  box(g, [W + 3.4, 0.16, D + 4.8], [0, 0.08, 1.45], bank.footpath, { castShadow: false, uvScale: 2.4 });
  phys.addWalkableSlab(cx, cz, W + 3.4, D + 4.8, rotY, 0.16);

  // Weathered older 2-story Khulna masonry building with ground-floor shell recessed behind zBack!
  box(g, [W, 3.85, D - 1.60], [0, 1.925, -0.80], bank.concrete, { uvScale: 2.8 });
  box(g, [W, H - 3.85, D], [0, 3.85 + (H - 3.85) * 0.5, 0], bank.concrete, { uvScale: 2.8 });
  box(g, [W, 1.05, 1.60], [0, 3.32, frontZ - 0.80], bank.concrete, { uvScale: 2.4 });
  for (const px of [-8.2, -2.9, 2.9, 8.2]) {
    box(g, [0.36, 3.85, 0.42], [px, 1.925, frontZ - 0.16], bank.darkConcrete);
  }
  addWallMeterBox(g, bank, [-2.9, 1.62, frontZ + 0.08]);
  addSplitAcUnit(g, bank, [-6.4, 5.15, frontZ + 0.16]);

  // Center open dairy showroom (interior_sweetshop.webp + 3D aluminum-framed glass sweet case on right!)
  addReal3DStorefrontBay(g, dg, bank, {
    cx: 0,
    frontZ,
    w: 5.4,
    h: 2.62,
    kind: 'glass',
    interiorKind: 'sweets',
    steps: 1,
    stepMat: bank.marbleWhite,
    mullionMat: bank.aluminum,
  });
  // Stocked 3D Exterior Stainless-Steel & Glass Sweet Showcase (`sweet_showcase_front.webp` on front & sides + Branded Kickplate!)
  box(g, [2.28, 0.50, 0.68], [1.38, 0.41, frontZ + 0.48], bank.stainlessChrome);
  addSignBox(
    dg,
    bank,
    { title: 'সাতক্ষীরা ঘোষ ডেইরী', subtitle: 'খাঁটি গাওয়া ঘি · দধি · মিষ্টান্ন', bg: '#991b1b', fg: '#fde047', accent: '#ffffff', frameless: true, width: 384, height: 96, align: 'center' },
    [1.38, 0.42, frontZ + 0.76],
    0,
    2.14,
    0.40,
  );
  box(g, [2.18, 0.68, 0.54], [1.38, 1.02, frontZ + 0.46], bank.warmWindowLit);
  const extSweetTrays = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 0.68), bank.sweetShowcaseFront);
  extSweetTrays.position.set(1.38, 1.02, frontZ + 0.796);
  dg.add(extSweetTrays);
  for (const sgn of [-1, 1]) {
    const sideTray = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.68), bank.sweetShowcaseFront);
    sideTray.position.set(1.38 + sgn * 1.115, 1.02, frontZ + 0.48);
    sideTray.rotation.y = sgn * Math.PI * 0.5;
    dg.add(sideTray);
    box(g, [0.035, 0.72, 0.035], [1.38 + sgn * 1.12, 1.02, frontZ + 0.79], bank.stainlessChrome);
  }
  box(g, [2.34, 0.05, 0.72], [1.38, 1.40, frontZ + 0.48], bank.stainlessChrome);
  for (const hx of [0.68, 1.14, 1.60, 2.06]) {
    cylinder(g, 0.08, 0.065, 0.12, [hx, 1.48, frontZ + 0.48], bank.royalTerracotta, 8);
  }
  // Commercial Polar/Igloo ice-cream chest freezer beside right pier (exact step_221_shot_2!)
  box(g, [0.94, 0.80, 0.58], [3.38, 0.56, frontZ + 0.46], bank.modernWhite);
  box(g, [0.96, 0.05, 0.60], [3.38, 0.98, frontZ + 0.46], bank.aluminum);
  addSignBox(
    dg,
    bank,
    { title: 'IGLOO · আইসক্রিম', subtitle: 'দই ও মালাই কুলফি', bg: '#0284c7', fg: '#ffffff', accent: '#fde047', frameless: true, width: 256, height: 128, align: 'center' },
    [3.38, 0.54, frontZ + 0.70],
    0,
    0.86,
    0.46,
  );

  // Flanking photographic corrugated rolling shutters (left: teal shutter, right: bare galvanized shutter!)
  addReal3DStorefrontBay(g, dg, bank, {
    cx: -5.55,
    frontZ,
    w: 4.9,
    h: 2.58,
    kind: 'shutter',
    shutterMat: bank.shutterTeal,
  });
  addReal3DStorefrontBay(g, dg, bank, {
    cx: 5.55,
    frontZ,
    w: 4.9,
    h: 2.58,
    kind: 'shutter',
    shutterMat: bank.shutter,
  });

  // Rusted slanted corrugated tin awning across frontage + rusty iron drip-lip + angled pipe support struts (exact G01 & step_221_shot_2!)
  const awning = addRotBox(g, [W - 0.1, 0.055, 1.95], [0, 2.86, frontZ + 0.88], bank.corrugatedTin, 0, { uvScale: 1.4 });
  awning.rotation.x = 0.22;
  addRotBox(g, [W - 0.08, 0.075, 0.06], [0, 2.64, frontZ + 1.82], bank.steelDark, 0);
  for (const sx of [-7.6, -2.9, 2.9, 7.6]) {
    rodBetween(g, [sx, 2.18, frontZ + 0.04], [sx, 2.68, frontZ + 1.65], 0.024, bank.steelDark, 5);
  }

  // Authentic Festive Crimson-and-Saffron Bengali Signboard: সাতক্ষীরা আদি যাদব ঘোষ ডেইরী (1:1 step_221_shot_2!)
  addSignBox(
    dg,
    bank,
    {
      title: 'সাতক্ষীরা আদি যাদব ঘোষ ডেইরী',
      subtitle: 'ঘি · দধি · মাওয়া · টক দই · ৫৪ খান জাহান আলী রোড, খুলনা',
      bg: '#b91c1c',
      fg: '#fde047',
      accent: '#ffffff',
      border: '#f59e0b',
      emblem: 'dairy',
      floodlights: 3,
      width: 576,
      height: 176,
      align: 'left',
    },
    [0, 3.96, frontZ + 0.26],
    0,
    6.4,
    1.52,
  );
  // Flanking signs from step_221_shot_2 & G01: red "মাহা পরিবহন" (with real AC coach photo) & maroon bKash / "গোল্ডেন লাইফ"
  addSignBox(
    dg,
    bank,
    { title: 'মাহা পরিবহন', subtitle: 'খুলনা ⇄ ঢাকা · এসি / নন-এসি', bg: '#7f1d1d', fg: '#ffffff', accent: '#fde047', flex: true, emblem: 'coach', frameless: true, width: 384, height: 148, align: 'left' },
    [-5.6, 3.82, frontZ + 0.24],
    0,
    4.5,
    1.18,
  );
  addSignBox(
    dg,
    bank,
    { title: 'সব ধরনের বিল বিকাশ করুন', subtitle: 'গোল্ডেন লাইফ এজেন্ট · রয়্যাল মোড়, খুলনা', bg: '#9d174d', fg: '#ffffff', accent: '#fde047', flex: true, frameless: true, width: 384, height: 148, align: 'center' },
    [5.6, 3.90, frontZ + 0.24],
    0,
    4.5,
    1.35,
  );

  // Wide RANCON MOTORBIKES Sportbike Alloy-Wheel Studio Billboard spanning upper facade (exact G01!)
  const ranconTex = makeBillboardArtTexture(5);
  const ranconMat = new THREE.MeshStandardMaterial({
    map: ranconTex,
    emissive: 0xffffff,
    emissiveMap: ranconTex,
    emissiveIntensity: 0.08,
    roughness: 0.38,
  });
  bank.emissiveList.push({ mat: ranconMat, day: 0.06, night: 1.30 });
  const ranconBack = new THREE.Mesh(new THREE.BoxGeometry(14.8, 4.4, 0.18), bank.steelDark);
  ranconBack.position.set(0.6, 7.25, D * 0.5 + 0.22);
  g.add(ranconBack);
  const ranconFace = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 4.25), ranconMat);
  ranconFace.position.set(0.6, 7.25, D * 0.5 + 0.33);
  dg.add(ranconFace);
}

/* ============================================================================
 * 8. AUTHENTIC LOW-RISE ROYAL MORE INTER-DISTRICT BUS COUNTER ARCADE
 * Realistic 2-story weathered concrete arcade with corrugated sun canopy,
 * shutter/glass ticket booths & rooftop commercial ad (ZERO boxy fake buses!)
 * ========================================================================== */
function makeBusCounterBannerTexture(cInfo) {
  const W = 640;
  const H = 176;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = cInfo.bg;
  ctx.fillRect(0, 0, W, H);
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(0,0,0,0.26)');
  shade.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  shade.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(203,213,225,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  ctx.fillStyle = cInfo.logoBg || '#ffffff';
  ctx.beginPath();
  ctx.arc(64, 72, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cInfo.logoFg || cInfo.bg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 26px "Manrope", sans-serif';
  ctx.fillText(cInfo.mono, 64, 72);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 36px "Noto Sans Bengali", sans-serif';
  ctx.fillText(cInfo.name, 118, 52, W - 136);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 18px "Manrope", sans-serif';
  ctx.fillText(cInfo.enBrand, 118, 92, W - 136);

  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(8, 124, W - 16, 44);
  ctx.fillStyle = cInfo.accent || '#fde047';
  ctx.font = '600 17px "Noto Sans Bengali", "Manrope", sans-serif';
  ctx.fillText(`${cInfo.route}  ·  ${cInfo.hotline}`, 20, 147, W - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  loadRoyalOverlayImage('assets/royal_more/textures/coach_photo_blue.webp', (img) => {
    ctx.drawImage(img, W - 188, 12, 174, 106);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(W - 188, 12, 174, 106);
    tex.needsUpdate = true;
  });
  return tex;
}

function buildBusCounterStrip(staticG, dynamicG, bank, phys) {
  const bx = -797.5;
  const bz = -259.6;
  const rotY = Math.PI - 0.11;
  const counters = [
    {
      name: 'সোহাগ পরিবহন (প্রাঃ) লিঃ',
      enBrand: 'SHOHAGH PARIBAHAN · SCANIA BUSINESS AC',
      mono: 'SP',
      route: 'খুলনা ⇄ ঢাকা · যশোর · বেনাপোল',
      hotline: '০৯৬০৬-৪৪৪৭৭৭',
      bg: '#881317', accent: '#fde047', logoBg: '#fef08a', logoFg: '#881317',
    },
    {
      name: 'গ্রীন লাইন পরিবহন',
      enBrand: 'GREEN LINE PARIBAHAN · VOLVO B11R AC',
      mono: 'GL',
      route: 'খুলনা ⇄ ঢাকা (পদ্মা সেতু) · চট্টগ্রাম',
      hotline: 'হটলাইন: ১৬৫৫৭',
      bg: '#064e3b', accent: '#a7f3d0', logoBg: '#ffffff', logoFg: '#064e3b',
    },
    {
      name: 'হানিফ এন্টারপ্রাইজ',
      enBrand: 'HANIF ENTERPRISE · AC / NON-AC',
      mono: 'HE',
      route: 'খুলনা ⇄ ঢাকা (গাবতলী · সায়েদাবাদ)',
      hotline: 'কাউন্টার নং-৩',
      bg: '#1e3a8a', accent: '#bae6fd', logoBg: '#ffffff', logoFg: '#1e3a8a',
    },
    {
      name: 'এনা ট্রান্সপোর্ট (প্রাঃ) লিঃ',
      enBrand: 'ENA TRANSPORT · HYUNDAI UNIVERSE',
      mono: 'ENA',
      route: 'খুলনা ⇄ ঢাকা (মহাখালী · উত্তরা)',
      hotline: '২৪ ঘণ্টা টিকেট',
      bg: '#7c2d12', accent: '#fed7aa', logoBg: '#fde047', logoFg: '#7c2d12',
    },
    {
      name: 'ঈগল পরিবহন',
      enBrand: 'EAGLE PARIBAHAN · ROYAL COACH',
      mono: 'EG',
      route: 'খুলনা ⇄ ঢাকা · কুষ্টিয়া · রাজশাহী',
      hotline: 'কাউন্টার নং-৫',
      bg: '#134e4a', accent: '#99f6e4', logoBg: '#ffffff', logoFg: '#134e4a',
    },
    {
      name: 'টুঙ্গিপাড়া এক্সপ্রেস',
      enBrand: 'TUNGIPARA EXPRESS · PADMA BRIDGE',
      mono: 'TE',
      route: 'খুলনা ⇄ গোপালগঞ্জ ⇄ ঢাকা',
      hotline: 'প্রতি ৩০ মিনিটে সার্ভিস',
      bg: '#3b0764', accent: '#e9d5ff', logoBg: '#ffffff', logoFg: '#3b0764',
    },
  ];

  const bayW = 7.2;
  const W = counters.length * bayW;
  const D = 10.4;
  const gfH = 3.85;
  const totalH = 7.35; // Authentic 2-story Khulna bus counter building (matches B06!)

  phys.addOBB(bx, bz, W, D, rotY, totalH + 5);

  const g = new THREE.Group();
  g.position.set(bx, 0, bz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(bx, 0, bz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  const frontZ = D * 0.5;
  box(g, [W + 1.2, 0.16, D + 2.8], [0, 0.08, 1.0], bank.footpath, { castShadow: false, uvScale: 2.4 });
  phys.addWalkableSlab(bx, bz, W + 1.2, D + 2.8, rotY, 0.16);
  // Ground-floor structural shell recessed behind zBack so 1.35m bus counter interiors are 100% unobstructed!
  box(g, [W, gfH, D - 1.60], [0, gfH * 0.5, -0.80], bank.concrete, { uvScale: 2.8 });
  box(g, [W, totalH - gfH, D], [0, gfH + (totalH - gfH) * 0.5, 0], bank.concrete, { uvScale: 2.8 });
  box(g, [W, 1.15, 1.60], [0, gfH - 0.575, frontZ - 0.80], bank.concrete, { uvScale: 2.4 });
  box(g, [W + 0.35, 0.22, D + 0.35], [0, gfH, 0], bank.darkConcrete);
  box(g, [W + 0.35, 0.55, D + 0.35], [0, totalH + 0.27, 0], bank.darkConcrete);

  // Rusted corrugated steel passenger sun-canopy along the ticket bays + steel pipe posts
  const canMesh = box(g, [W + 0.4, 0.08, 2.05], [0, 2.96, frontZ + 0.92], bank.corrugatedTin, { uvScale: 1.4 });
  canMesh.rotation.x = 0.14;

  const rnd = seeded(955);
  for (let i = 0; i < counters.length; i++) {
    const cx = -W * 0.5 + (i + 0.5) * bayW;
    const cInfo = counters[i];

    box(g, [0.38, gfH, 0.45], [cx - bayW * 0.5, gfH * 0.5, frontZ - 0.15], bank.darkConcrete);
    cylinder(g, 0.055, 0.065, 2.85, [cx - bayW * 0.5 + 0.2, 1.42, frontZ + 1.72], bank.steelDark, 6);
    rodBetween(g, [cx - bayW * 0.5 + 0.2, 2.25, frontZ + 0.05], [cx - bayW * 0.5 + 0.2, 2.82, frontZ + 1.68], 0.024, bank.steelDark, 5);

    // Alternating 3D open glazed ticket booth & photographic corrugated shutter bay!
    if (i === 2 || i === 4) {
      addReal3DStorefrontBay(g, dg, bank, {
        cx,
        frontZ: frontZ - 0.12,
        w: bayW - 0.58,
        h: 2.58,
        kind: 'shutter',
        shutterMat: i === 2 ? bank.shutterNavy : bank.shutter,
      });
    } else {
      addReal3DStorefrontBay(g, dg, bank, {
        cx,
        frontZ: frontZ - 0.12,
        w: bayW - 0.58,
        h: 2.60,
        kind: 'glass',
        interiorKind: 'bus',
        partialTopShutter: i === 1 ? 0.38 : 0,
      });
      box(g, [2.2, 0.07, 0.38], [cx, 0.48, frontZ + 0.85], bank.steelDark);
    }

    const bTex = makeBusCounterBannerTexture(cInfo);
    const bMat = new THREE.MeshStandardMaterial({
      map: bTex,
      emissive: 0xfff8e8,
      emissiveMap: bTex,
      emissiveIntensity: 0.10,
      roughness: 0.38,
      side: THREE.DoubleSide,
    });
    attachDerivedPBRMaps(bMat, bTex, { strength: 1.5, roughBase: 0.38, normalScale: 0.38 });
    bank.emissiveList.push({ mat: bMat, day: 0.08, night: 1.42 });
    const bannerGrp = new THREE.Group();
    bannerGrp.position.set(cx, 3.56, frontZ + 0.28);
    bannerGrp.add(new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.16, 1.18, 0.11), bank.steelDark));
    const bRim = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.10, 0.035, 0.18), bank.aluminum);
    bRim.position.set(0, 0.61, 0.02);
    bannerGrp.add(bRim, new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.22, 1.12, 0.13), bMat));
    dg.add(bannerGrp);

    // 2nd floor recessed bronze-mullioned reflective windows (`mezzanine_window.webp` 1:1!) & detailed GREE split AC units
    const lit = rnd() > 0.72;
    const wMesh = new THREE.Mesh(new THREE.BoxGeometry(2.85, 1.48, 0.10), lit ? bank.mezWindowLit : bank.mezWindow);
    wMesh.position.set(cx, gfH + 1.62, frontZ + 0.02);
    (lit ? dg : g).add(wMesh);
    box(g, [3.15, 0.10, 0.38], [cx, gfH + 2.44, frontZ + 0.18], bank.darkConcrete);
    if (i % 2 === 0) {
      addSplitAcUnit(g, bank, [cx + 1.95, gfH + 1.85, frontZ + 0.16]);
    }
  }

  // Rooftop consumer billboard above West end of Bus Counter Arcade (matches cyan/blue billboard in Drone B06!)
  const roofBBTex = makeBillboardArtTexture(2);
  const roofBBMat = new THREE.MeshStandardMaterial({ map: roofBBTex, emissive: 0xffffff, emissiveMap: roofBBTex, emissiveIntensity: 0.08, roughness: 0.40 });
  bank.emissiveList.push({ mat: roofBBMat, day: 0.06, night: 1.32 });
  for (const px of [6.5, 13.5]) {
    cylinder(g, 0.09, 0.11, 4.4, [px, totalH + 2.2, D * 0.5 - 1.2], bank.steelDark, 6);
  }
  const rBack = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.2, 0.16), bank.steelDark);
  rBack.position.set(10.0, totalH + 2.6, D * 0.5 - 1.1);
  g.add(rBack);
  const rFace = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 4.05), roofBBMat);
  rFace.position.set(10.0, totalH + 2.6, D * 0.5 - 1.0);
  dg.add(rFace);
}

/* ============================================================================
 * 9. PHOTOREALISTIC WEATHERED BANGLADESHI COMMERCIAL BUILDINGS (ZERO CARTOON!)
 * Uses recessed aluminum-mullioned curtained windows, concrete chajja sunshades,
 * galvanized rolling shutters, split AC housings & weathered concrete parapets!
 * ========================================================================== */
function buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, cfg) {
  const {
    cx, cz, rotY = 0, w = 18, d = 12, floors = 5,
    wallMat = bank.royalSand,
    trimMat = bank.concrete,
    accentMat = bank.darkConcrete,
    shopMat = bank.dispSweets,
    signTitle,
    signSub,
    signBg = '#1e293b',
    signFg = '#f8fafc',
    signAccent = '#eab308',
    secondSign = null,
    seed = 301,
  } = cfg;

  const gfH = 3.9;
  const flH = 3.05;
  const totalH = gfH + (floors - 1) * flH;

  phys.addOBB(cx, cz, w, d, rotY, totalH + 2);

  const rnd = seeded(seed);
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  const frontZ = d * 0.5;
  box(g, [w + 3.2, 0.16, d + 4.4], [0, 0.08, 1.4], bank.footpath, { castShadow: false, uvScale: 2.4 });
  phys.addWalkableSlab(cx, cz, w + 3.2, d + 4.4, rotY, 0.16);
  box(g, [w + 0.14, 0.22, d - 1.45], [0, 0.11, -0.725], bank.darkConcrete);

  // Ground-floor structural shell recessed behind zBack (frontZ - 1.55) so 1.35m shop interiors are 100% unobstructed!
  box(g, [w, gfH, d - 1.60], [0, gfH * 0.5, -0.80], wallMat, { uvScale: 2.8 });
  box(g, [w, 1.15, 1.60], [0, gfH - 0.575, frontZ - 0.80], wallMat, { uvScale: 2.4 });

  const shutterPool = [bank.shutter, bank.shutterNavy, bank.shutterTeal, bank.shutterDark, bank.shutterTerra, bank.shutterRed];
  let deducedInterior = 'sweets';
  if (shopMat === bank.dispAtm) deducedInterior = 'atm';
  else if (shopMat === bank.dispElec || shopMat === bank.dispTelecom) deducedInterior = 'xiaomi';
  else if (shopMat === bank.dispBus) deducedInterior = 'bus';
  else if (shopMat === bank.dispPharm) deducedInterior = 'pharm';
  else if (shopMat === bank.dispHosp) deducedInterior = 'hosp';
  else if (shopMat === bank.dispFabrics) deducedInterior = 'fabrics';

  const bays = Math.max(3, Math.floor(w / 4.2));
  const bayW = w / bays;
  for (let i = 0; i <= bays; i++) {
    const bx = -w * 0.5 + i * bayW;
    box(g, [0.34, gfH, 0.42], [bx, gfH * 0.5, frontZ - 0.18], bank.darkConcrete);
  }
  addWallMeterBox(g, bank, [-w * 0.5 + 0.20, 1.58, frontZ + 0.06]);

  for (let b = 0; b < bays; b++) {
    const bx = -w * 0.5 + (b + 0.5) * bayW;
    const isShutter = (b === 0 || b === bays - 1) && rnd() > 0.28;
    const shMat = shutterPool[(seed + b * 3) % shutterPool.length];
    addReal3DStorefrontBay(g, dg, bank, {
      cx: bx,
      frontZ: frontZ - 0.14,
      w: bayW - 0.36,
      h: 2.60,
      kind: isShutter ? 'shutter' : 'glass',
      shutterMat: shMat,
      interiorKind: deducedInterior,
      redBandGlass: deducedInterior === 'atm',
      steps: isShutter ? 0 : 1,
      stepMat: (seed + b) % 2 === 0 ? bank.marbleWhite : bank.blackGranite,
    });
    const awn = box(g, [bayW - 0.18, 0.07, 1.05], [bx, 2.84, frontZ + 0.32], bank.corrugatedTin, { uvScale: 1.4 });
    awn.rotation.x = 0.16;
    rodBetween(g, [bx - bayW * 0.38, 2.34, frontZ + 0.02], [bx - bayW * 0.38, 2.74, frontZ + 0.78], 0.018, bank.steelDark, 4);
    rodBetween(g, [bx + bayW * 0.38, 2.34, frontZ + 0.02], [bx + bayW * 0.38, 2.74, frontZ + 0.78], 0.018, bank.steelDark, 4);
  }

  // Upper residential/office floors with realistic curtained aluminum windows, chajja lintels & recessed balconies
  box(g, [w, totalH - gfH, d], [0, gfH + (totalH - gfH) * 0.5, 0], wallMat, { uvScale: 3.2 });
  box(g, [w + 0.28, 0.20, d + 0.28], [0, gfH, 0], trimMat);

  for (let f = 1; f < floors; f++) {
    const fy = gfH + (f - 1) * flH;
    box(g, [w + 0.22, 0.16, d + 0.22], [0, fy + flH, 0], trimMat);
    for (let b = 0; b < bays; b++) {
      const bx = -w * 0.5 + (b + 0.5) * bayW;
      const lit = rnd() > 0.74;
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.58, 1.48, 0.10), lit ? bank.mezWindowLit : bank.mezWindow);
      wMesh.position.set(bx, fy + 1.48, frontZ + 0.02);
      (lit ? dg : g).add(wMesh);

      if (b === 1 || (bays >= 4 && b === bays - 2)) {
        // Projecting balcony slab + dark iron grille railing (authentic Khulna apartment look!)
        box(g, [bayW * 0.76, 0.14, 0.78], [bx, fy + 0.10, frontZ + 0.38], trimMat);
        box(g, [bayW * 0.76, 0.32, 0.10], [bx, fy + 0.32, frontZ + 0.74], accentMat);
        rodBetween(g, [bx - bayW * 0.36, fy + 0.88, frontZ + 0.74], [bx + bayW * 0.36, fy + 0.88, frontZ + 0.74], 0.02, bank.steelDark, 4);
      } else {
        // Concrete chajja window sunshade + detailed GREE split AC unit
        box(g, [bayW * 0.68, 0.10, 0.42], [bx, fy + 2.30, frontZ + 0.18], bank.darkConcrete);
        if (rnd() > 0.48) {
          addSplitAcUnit(g, bank, [bx + bayW * 0.22, fy + 0.54, frontZ + 0.16]);
        }
      }
      const backWin = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.52, 1.42, 0.10), bank.mezWindow);
      backWin.position.set(bx, fy + 1.48, -d * 0.5 - 0.02);
      g.add(backWin);
    }
    // Realistic side-wall windows (`-X` and `+X`) so side elevations facing the roundabout look 100% photographic!
    for (const sgn of [-1, 1]) {
      for (const sz of [-d * 0.22, d * 0.22]) {
        const sWin = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.38, 1.85), bank.mezWindow);
        sWin.position.set(sgn * (w * 0.5 + 0.02), fy + 1.48, sz);
        g.add(sWin);
        box(g, [0.34, 0.09, 2.10], [sgn * (w * 0.5 + 0.14), fy + 2.25, sz], bank.darkConcrete);
      }
    }
  }

  // Realistic weathered concrete parapet, stairhead room & black rooftop Gazi water tank
  box(g, [w + 0.22, 0.88, 0.20], [0, totalH + 0.44, d * 0.5], trimMat);
  box(g, [w + 0.22, 0.88, 0.20], [0, totalH + 0.44, -d * 0.5], trimMat);
  box(g, [0.20, 0.88, d], [-w * 0.5, totalH + 0.44, 0], trimMat);
  box(g, [0.20, 0.88, d], [w * 0.5, totalH + 0.44, 0], trimMat);
  box(g, [3.1, 2.35, 3.2], [-w * 0.18, totalH + 1.15, -0.5], wallMat);
  cylinder(g, 0.62, 0.66, 1.38, [w * 0.22, totalH + 1.12, -1.2], bank.waterTank, 10);
  // Concrete rooftop reinforcement rebar stubs on unfinished-style buildings (matches S04!)
  if (seed % 3 === 0) {
    for (let rx = -w * 0.42; rx <= w * 0.42; rx += 3.8) {
      cylinder(g, 0.03, 0.03, 0.85, [rx, totalH + 1.25, d * 0.46], bank.steelDark, 4);
    }
  }

  if (signTitle) {
    addSignBox(
      dg,
      bank,
      { title: signTitle, subtitle: signSub, bg: signBg, fg: signFg, accent: signAccent, floodlights: 3, width: 576 },
      [0, 3.44, d * 0.5 + 0.22],
      0,
      w - 0.6,
      0.98,
    );
  }
  if (secondSign) {
    addSignBox(
      dg,
      bank,
      secondSign,
      [0, totalH + 1.48, d * 0.5 + 0.20],
      0,
      Math.min(w - 2.0, 9.2),
      1.22,
    );
  }
}

/* ============================================================================
 * 9B. ICONIC 9-STORY CANTILEVERED GREY & COBALT-BLUE FRONTIER / FATIMA TOWER
 *     + 1:1 OPPOSITE-ROYAL STREET VIEW CLINIC ("সিটি কুইন্স ক্লিনিক", BERGER SHUTTER,
 *       COLLAPSIBLE SCISSOR GATE & "রাজধানী ফেব্রিক্স খুলনা")
 *     Exact match to step_76_shot_1, step_78_shot_3, step_196_shot_2 & step_196_shot_3!
 * ========================================================================== */
function makeBergerPaintedShutterMaterial() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // Diagonal green & crimson painted commercial rolling shutter with weathered horizontal corrugation ribs!
  ctx.fillStyle = '#15603c';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = '#a82222';
  ctx.beginPath();
  ctx.moveTo(290, 0); ctx.lineTo(512, 0); ctx.lineTo(512, 512); ctx.lineTo(40, 512);
  ctx.closePath(); ctx.fill();
  // White round BERGER Trusted Worldwide emblem in center (exact step_196_shot_2!)
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath(); ctx.arc(256, 232, 136, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath(); ctx.moveTo(206, 170); ctx.lineTo(256, 134); ctx.lineTo(272, 166); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  ctx.textAlign = 'center';
  ctx.font = '900 44px "Manrope", sans-serif';
  ctx.fillText('BERGER', 256, 250);
  ctx.fillStyle = '#334155';
  ctx.font = '700 20px "Manrope", sans-serif';
  ctx.fillText('Trusted Worldwide', 256, 282);
  // Bottom crimson Berger banner bar
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(42, 418, 428, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText('বার্জার পেইন্টস বাংলাদেশ লিমিটেড', 256, 446);
  // Realistic corrugated horizontal shutter slat ridges, rust & bottom lock bar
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
  attachDerivedPBRMaps(mat, t, { strength: 2.6, roughBase: 0.54, normalScale: 0.75 });
  return mat;
}

function makeDoctorScheduleBoardMaterial(seedVal = 133) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 308);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(14, 14, 484, 52);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = '800 24px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সিটি কুইন্স ক্লিনিক এন্ড ডায়াগনস্টিক সেন্টার', 256, 48);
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
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx + 10, by + 25, 110, 5);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 });
}

function buildFrontierCantileverTower(staticG, dynamicG, bank, phys) {
  const cx = -755.5;
  const cz = -343.2;
  const rotY = Math.PI * 0.66;
  const w = 15.2;
  const d = 11.2;
  const gfH = 3.9;
  const flH = 2.95;
  const floors = 9;
  const totalH = gfH + (floors - 1) * flH;

  phys.addOBB(cx, cz, w, d, rotY, totalH + 3);
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  const frontZ = d * 0.5;
  box(g, [w + 0.8, 0.16, d + 1.8], [0, 0.08, 0.5], bank.footpath, { castShadow: false, uvScale: 1.6 });
  phys.addWalkableSlab(cx, cz, w + 0.8, d + 1.8, rotY, 0.16);

  // Cool architectural grey-sage tower shaft + ground-floor diagnostic center bays
  const shaftGreyMat = bank.sageWall;
  box(g, [w, gfH, d - 1.55], [0, gfH * 0.5, -0.775], shaftGreyMat, { uvScale: 2.6 });
  box(g, [w, totalH - gfH, d], [0, gfH + (totalH - gfH) * 0.5, 0], shaftGreyMat, { uvScale: 2.8 });
  for (let b = 0; b < 3; b++) {
    const bx = -w * 0.5 + (b + 0.5) * (w / 3);
    addReal3DStorefrontBay(g, dg, bank, {
      cx: bx,
      frontZ: frontZ - 0.14,
      w: (w / 3) - 0.42,
      h: 2.60,
      kind: b === 2 ? 'shutter' : 'glass',
      shutterMat: bank.shutterNavy,
      interiorKind: 'hosp',
      steps: 1,
      stepMat: bank.marbleWhite,
    });
  }
  // Vertical columns of crisp white-framed square windows down all 4 sides (exact step_76_shot_1 & step_78_shot_3!)
  for (let f = 1; f < floors; f++) {
    const fy = gfH + (f - 1) * flH;
    box(g, [w + 0.18, 0.14, d + 0.18], [0, fy, 0], bank.modernWhite);
    for (const wx of [-4.8, -1.6, 1.6, 4.8]) {
      box(g, [1.56, 1.48, 0.14], [wx, fy + 1.48, frontZ + 0.03], bank.modernWhite);
      const wm = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.28, 0.16), f % 3 === 0 ? bank.mezWindowLit : bank.mezWindow);
      wm.position.set(wx, fy + 1.48, frontZ + 0.05);
      (f % 3 === 0 ? dg : g).add(wm);
      const bwm = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.28, 0.14), bank.mezWindow);
      bwm.position.set(wx, fy + 1.48, -frontZ - 0.03);
      g.add(bwm);
    }
    for (const sgn of [-1, 1]) {
      for (const wz of [-2.8, 0.0, 2.8]) {
        box(g, [0.14, 1.48, 1.46], [sgn * (w * 0.5 + 0.03), fy + 1.48, wz], bank.modernWhite);
        const swm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.28, 1.26), bank.mezWindow);
        swm.position.set(sgn * (w * 0.5 + 0.05), fy + 1.48, wz);
        g.add(swm);
      }
    }
  }
  // Dramatic 3-Story Cantilevered Cobalt-Blue Glass Box jutting out on Floors 7–9 (exact step_76_shot_1 & step_78_shot_3!)
  const cantY0 = gfH + 5 * flH;
  const cantH = 3 * flH + 0.4;
  const cantCY = cantY0 + cantH * 0.5;
  box(g, [7.8, cantH + 0.36, 2.85], [3.4, cantCY, frontZ + 1.25], bank.modernWhite);
  box(g, [7.45, cantH - 0.10, 2.75], [3.4, cantCY, frontZ + 1.38], bank.castleBlueGlass);
  // Also repeat blue glass accent strip down right corner shaft (`step_78_shot_3`!)
  box(g, [1.65, totalH - gfH - cantH, 1.85], [w * 0.5 - 0.65, gfH + (totalH - gfH - cantH) * 0.5, frontZ + 0.28], bank.castleBlueGlass);
  box(g, [w + 0.30, 0.85, d + 0.30], [0, totalH + 0.42, 0], bank.modernWhite);

  // Authentic Podium Signs ("ফাতেমা" red sign & "হোস্টেল" blue/red sign visible in step_78_shot_3!)
  addSignBox(
    dg,
    bank,
    { title: 'ফ্রন্টিয়ার টাওয়ার · ফাতেমা ডায়াগনস্টিক', subtitle: 'FRONTIER · KHAN JAHAN ALI ROAD', bg: '#1e293b', fg: '#ffffff', accent: '#fde047', frameless: true, width: 512 },
    [0, 3.42, frontZ + 0.22],
    0,
    w - 0.8,
    0.94,
  );
  addSignBox(
    dg,
    bank,
    { title: 'ফাতেমা', subtitle: 'ডায়াগনস্টিক', bg: '#dc2626', fg: '#ffffff', accent: '#fef08a', frameless: true, width: 256, height: 140, align: 'center' },
    [w * 0.5 - 1.6, 6.4, frontZ + 0.32],
    0,
    2.8,
    1.15,
  );
  addSignBox(
    dg,
    bank,
    { title: 'হোস্টেল', subtitle: 'ছাত্রী নিবাস', bg: '#eff6ff', fg: '#b91c1c', accent: '#1d4ed8', frameless: true, width: 256, height: 140, align: 'center' },
    [w * 0.5 - 1.6, 9.2, frontZ + 0.32],
    0,
    2.8,
    1.15,
  );
}

function buildOppositeRoyalClinicAndFabricsRow(staticG, dynamicG, bank, phys) {
  // PART A: 133/51 Khan Jahan Ali Road — "সিটি কুইন্স ক্লিনিক এন্ড ডায়াগনস্টিক সেন্টার" + "পর্দা এন্ড সোফা কর্ণার" Berger Shutter + Collapsible Gate + INFINITY Billboard (1:1 step_196_shot_2!)
  {
    const cx = -715.8;
    const cz = -319.6;
    const rotY = -0.96;
    const W = 16.8;
    const D = 10.2;
    const H = 4.15;
    const frontZ = D * 0.5;
    phys.addOBB(cx, cz, W, D, rotY, H + 7.0);

    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    staticG.add(g);
    const dg = new THREE.Group();
    dg.position.set(cx, 0, cz);
    dg.rotation.y = rotY;
    dynamicG.add(dg);

    // Wide continuous herringbone brick sidewalk apron bridging right up to the NW Khan Jahan Ali Road curb (ZERO urbanGround gap!)
    box(g, [W + 3.6, 0.162, D + 5.2], [0, 0.081, 1.9], bank.footpath, { castShadow: false, uvScale: 1.55 });
    phys.addWalkableSlab(cx, cz, W + 3.6, D + 5.2, rotY, 0.162);
    // Sloped concrete wheelchair/patient ramp over black-and-yellow curb directly in front of clinic gate (exact step_196_shot_2!)
    const cRamp = box(g, [1.85, 0.14, 0.85], [0.4, 0.07, frontZ + 1.48], bank.concrete, { castShadow: false });
    cRamp.rotation.x = 0.12;

    // Cream-beige tiled 1-story clinic masonry block
    box(g, [W, H, D - 1.45], [0, H * 0.5, -0.725], bank.royalCream, { uvScale: 2.2 });
    box(g, [W, 1.18, 1.45], [0, H - 0.59, frontZ - 0.725], bank.royalCream, { uvScale: 2.0 });
    box(g, [W + 0.26, 0.20, D + 0.26], [0, H + 0.10, 0], bank.darkConcrete);

    // Left Bay (`x = -5.45, w = 4.5`): "পর্দা এন্ড সোফা কর্ণার" + Painted Green/Red BERGER Rolling Shutter (1:1 step_196_shot_2!)
    const bergerShutterMat = makeBergerPaintedShutterMaterial();
    addReal3DStorefrontBay(g, dg, bank, {
      cx: -5.45,
      frontZ: frontZ - 0.08,
      w: 4.3,
      h: 2.56,
      kind: 'shutter',
      shutterMat: bergerShutterMat,
    });
    addSignBox(
      dg,
      bank,
      {
        title: 'পর্দা এন্ড সোফা কর্ণার',
        subtitle: '১৩৩, খানজাহান আলী রোড, রয়েল মোড়, খুলনা · ০১৯১১-০৩৩২৮৮',
        bg: '#fef08a',
        fg: '#b91c1c',
        accent: '#1d4ed8',
        border: '#dc2626',
        frameless: true,
        width: 448,
        height: 148,
        align: 'center',
      },
      [-5.45, 3.16, frontZ + 0.20],
      0,
      4.45,
      0.98,
    );

    // Center Clinic Frontage (`x = +0.55, w = 7.4`): Framed Doctor Schedule Boards + 3D Collapsible Scissor Gate + Red-Grilled Window!
    const docBoardMat = makeDoctorScheduleBoardMaterial(133);
    for (const [bx, bw, bh] of [[-2.05, 1.85, 1.24], [3.15, 1.72, 1.18]]) {
      const db = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.05), docBoardMat);
      db.position.set(bx, 1.38, frontZ + 0.02);
      g.add(db);
    }
    // Recessed Clinic Entrance with 3D Collapsible Iron Scissor Lattice Gate (`কলাপসিবল গেট` — exact step_196_shot_2!)
    addReal3DStorefrontBay(g, dg, bank, {
      cx: 0.45,
      frontZ: frontZ - 0.16,
      w: 2.35,
      h: 2.42,
      kind: 'glass',
      interiorKind: 'hosp',
      steps: 1,
      stepMat: bank.marbleWhite,
    });
    for (let gx = -0.58; gx <= 1.48; gx += 0.23) {
      cylinder(g, 0.012, 0.012, 2.26, [gx, 1.32, frontZ + 0.02], bank.galvanizedPole, 4);
      if (gx < 1.35) {
        rodBetween(g, [gx, 0.35, frontZ + 0.03], [gx + 0.23, 1.25, frontZ + 0.03], 0.009, bank.galvanizedPole, 4);
        rodBetween(g, [gx + 0.23, 0.35, frontZ + 0.03], [gx, 1.25, frontZ + 0.03], 0.009, bank.galvanizedPole, 4);
        rodBetween(g, [gx, 1.30, frontZ + 0.03], [gx + 0.23, 2.20, frontZ + 0.03], 0.009, bank.galvanizedPole, 4);
        rodBetween(g, [gx + 0.23, 1.30, frontZ + 0.03], [gx, 2.20, frontZ + 0.03], 0.009, bank.galvanizedPole, 4);
      }
    }
    // Red-grilled reception window right of collapsible gate
    const recWin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 1.22, 0.08), bank.mezWindow);
    recWin.position.set(2.42, 1.44, frontZ - 0.04);
    g.add(recWin);
    for (let ry = 0.92; ry <= 1.96; ry += 0.20) {
      rodBetween(g, [1.72, ry, frontZ + 0.02], [3.12, ry, frontZ + 0.02], 0.010, bank.acpRed, 4);
    }

    // Wide Dark-Olive Clinic Signboard + Flanking White Doctor Chamber Nameplates + Projecting Red Blade Sign!
    addSignBox(
      dg,
      bank,
      {
        title: 'সিটি কুইন্স ক্লিনিক এন্ড ডায়াগনস্টিক সেন্টার',
        subtitle: 'City Queens Clinic & Diagnostic Center · ১৩৩, খানজাহান আলী রোড (রয়্যাল মোড়), খুলনা',
        bg: '#2c3329',
        fg: '#fef9c3',
        accent: '#e2e8f0',
        border: '#facc15',
        frameless: true,
        width: 576,
        height: 148,
        align: 'center',
      },
      [0.45, 3.55, frontZ + 0.22],
      0,
      7.4,
      0.98,
    );
    addSignBox(
      dg,
      bank,
      { title: 'সিটি কুইন্স ক্লিনিক', subtitle: 'ডায়াগনস্টিক সেন্টার', bg: '#dc2626', fg: '#ffffff', accent: '#fef08a', frameless: true, width: 256, height: 280, align: 'center' },
      [4.55, 3.10, frontZ + 0.58],
      Math.PI * 0.5,
      0.86,
      1.32,
    );

    // Right Bay (`x = +6.25, w = 3.5`): "ফাল্গুনী পরিবহন" Counter + Green Corrugated Awning!
    addReal3DStorefrontBay(g, dg, bank, {
      cx: 6.25,
      frontZ: frontZ - 0.08,
      w: 3.3,
      h: 2.52,
      kind: 'glass',
      interiorKind: 'bus',
      steps: 1,
      stepMat: bank.darkConcrete,
    });
    const grnAwn = box(g, [3.4, 0.06, 1.35], [6.25, 2.74, frontZ + 0.58], bank.awningGreen);
    grnAwn.rotation.x = 0.20;
    addSignBox(
      dg,
      bank,
      { title: 'ফাল্গুনী পরিবহন', subtitle: 'খুলনা ⇄ ঢাকা · এসি / নন-এসি', bg: '#f8fafc', fg: '#dc2626', accent: '#0284c7', frameless: true, width: 384, height: 128, align: 'center' },
      [6.25, 3.48, frontZ + 0.20],
      0,
      3.4,
      0.92,
    );

    // Rooftop "INFINITY Mega Mall" Billboard above City Queens Clinic (1:1 step_196_shot_2!)
    const infTex = makeBillboardArtTexture(6);
    const infMat = new THREE.MeshStandardMaterial({ map: infTex, emissive: 0xffffff, emissiveMap: infTex, emissiveIntensity: 0.08, roughness: 0.42 });
    bank.emissiveList.push({ mat: infMat, day: 0.06, night: 1.30 });
    for (const px of [-5.8, -1.2, 3.4]) {
      cylinder(g, 0.08, 0.10, 4.8, [px, H + 2.4, frontZ - 0.55], bank.steelDark, 6);
    }
    const infBack = new THREE.Mesh(new THREE.BoxGeometry(12.6, 4.5, 0.18), bank.steelDark);
    infBack.position.set(-1.2, H + 2.55, frontZ - 0.45);
    g.add(infBack);
    const infFace = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 4.36), infMat);
    infFace.position.set(-1.2, H + 2.55, frontZ - 0.34);
    dg.add(infFace);
  }

  // PART B: 302/51 Khan Jahan Ali Road — "রাজধানী ফেব্রিক্স | Rajdhani Fabrics" + Terracotta & Crimson Shutters + Brown Slatted Apartment Gate (1:1 step_196_shot_3!)
  {
    const cx = -726.2;
    const cz = -334.6;
    const rotY = -0.96;
    const w = 18.8;
    const d = 11.4;
    const gfH = 3.92;
    const flH = 3.0;
    const floors = 5;
    const totalH = gfH + (floors - 1) * flH;
    const frontZ = d * 0.5;
    phys.addOBB(cx, cz, w, d, rotY, totalH + 2);

    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    staticG.add(g);
    const dg = new THREE.Group();
    dg.position.set(cx, 0, cz);
    dg.rotation.y = rotY;
    dynamicG.add(dg);

    box(g, [w + 2.8, 0.162, d + 4.8], [0, 0.081, 1.7], bank.footpath, { castShadow: false, uvScale: 1.55 });
    phys.addWalkableSlab(cx, cz, w + 2.8, d + 4.8, rotY, 0.162);
    const gRamp = box(g, [4.2, 0.14, 1.35], [0.4, 0.07, frontZ + 0.95], bank.concrete, { castShadow: false });
    gRamp.rotation.x = 0.08;

    box(g, [w, gfH, d - 1.55], [0, gfH * 0.5, -0.775], bank.modernWhite, { uvScale: 2.6 });
    box(g, [w, totalH - gfH, d], [0, gfH + (totalH - gfH) * 0.5, 0], bank.castlePink, { uvScale: 2.8 });

    // Left 2 Terracotta Shutters ("নিউ ঢাকা ফেব্রিক্স") + Center Brown Slatted Apartment Gate + Right Crimson Shutter ("রাজধানী ফেব্রিক্স")!
    addReal3DStorefrontBay(g, dg, bank, { cx: -6.9, frontZ: frontZ - 0.10, w: 2.35, h: 2.52, kind: 'shutter', shutterMat: bank.shutterTerra });
    addReal3DStorefrontBay(g, dg, bank, { cx: -4.2, frontZ: frontZ - 0.10, w: 2.35, h: 2.52, kind: 'shutter', shutterMat: bank.shutterTerra });

    // Center dark-granite framed residential entry with vertical-slatted brown iron gate (exact step_196_shot_3!)
    box(g, [4.2, 2.86, 0.34], [0.4, 1.51, frontZ - 0.08], bank.blackGranite);
    const gateBrown = new THREE.MeshStandardMaterial({ color: 0x7c3424, roughness: 0.46, metalness: 0.52 });
    box(g, [2.45, 2.32, 0.06], [1.05, 1.32, frontZ - 0.04], gateBrown);
    const openDoor = addRotBox(g, [1.05, 2.30, 0.06], [-0.68, 1.32, frontZ - 0.38], gateBrown, 0.62);
    openDoor.castShadow = true;

    addReal3DStorefrontBay(g, dg, bank, { cx: 5.8, frontZ: frontZ - 0.10, w: 5.8, h: 2.52, kind: 'shutter', shutterMat: bank.shutterRed });

    // Wide White-and-Red Bilingual "রাজধানী ফেব্রিক্স / Rajdhani Fabrics" Signboard!
    addSignBox(
      dg,
      bank,
      {
        title: 'রাজধানী ফেব্রিক্স   |   Rajdhani Fabrics',
        subtitle: '৫১, খানজাহান আলী রোড, রয়েল মোড়, খুলনা · মোবাঃ ০১৯১২-৬৬৭৭৮৮',
        bg: '#f8fafc',
        fg: '#b91c1c',
        accent: '#dc2626',
        border: '#991b1b',
        frameless: true,
        width: 640,
        height: 164,
        align: 'center',
      },
      [2.8, 3.44, frontZ + 0.24],
      0,
      12.4,
      1.08,
    );
    addSignBox(
      dg,
      bank,
      { title: 'নিউ ঢাকা ফেব্রিক্স খুলনা', subtitle: 'পর্দা ও সোফার কাপড়', bg: '#991b1b', fg: '#ffffff', accent: '#fde047', frameless: true, width: 384, height: 136, align: 'center' },
      [-5.6, 3.42, frontZ + 0.22],
      0,
      5.4,
      0.96,
    );

    // Upper 4 Floors with Terracotta Balconies, Glass Railings & `mezzanine_window.webp` (exact step_196_shot_3!)
    for (let f = 1; f < floors; f++) {
      const fy = gfH + (f - 1) * flH;
      box(g, [w + 0.24, 0.18, d + 0.24], [0, fy, 0], bank.royalTerracotta);
      for (const bx of [-6.2, 0.0, 6.2]) {
        const wm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.52, 0.10), (f + Math.round(bx)) % 3 === 0 ? bank.mezWindowLit : bank.mezWindow);
        wm.position.set(bx, fy + 1.48, frontZ + 0.02);
        ((f + Math.round(bx)) % 3 === 0 ? dg : g).add(wm);
        box(g, [4.4, 0.14, 0.86], [bx, fy + 0.10, frontZ + 0.42], bank.royalTerracotta);
        box(g, [4.4, 0.28, 0.08], [bx, fy + 0.30, frontZ + 0.82], bank.royalTerracotta);
        rodBetween(g, [bx - 2.1, fy + 0.88, frontZ + 0.82], [bx + 2.1, fy + 0.88, frontZ + 0.82], 0.02, bank.stainlessChrome, 5);
      }
      for (const sgn of [-1, 1]) {
        for (const sz of [-2.6, 2.4]) {
          const swm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.42, 1.85), bank.mezWindow);
          swm.position.set(sgn * (w * 0.5 + 0.02), fy + 1.48, sz);
          g.add(swm);
          box(g, [0.32, 0.09, 2.08], [sgn * (w * 0.5 + 0.14), fy + 2.24, sz], bank.royalTerracotta);
        }
      }
      addSplitAcUnit(g, bank, [3.2, fy + 1.85, frontZ + 0.18]);
    }
    box(g, [w + 0.24, 0.82, d + 0.24], [0, totalH + 0.41, 0], bank.royalTerracotta);
  }
}

function buildKmpTrafficBox(staticG, dynamicG, bank, phys, x, z) {
  phys.addCircle(x, z, 1.68, 3.5);

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  staticG.add(g);

  cylinder(g, 1.55, 1.65, 0.28, [0, 0.14, 0], bank.concrete, 8);
  cylinder(g, 1.28, 1.32, 1.05, [0, 0.80, 0], bank.modernWhite, 8);
  cylinder(g, 1.34, 1.34, 0.22, [0, 1.24, 0], bank.policeBlue, 8);
  cylinder(g, 1.15, 1.15, 1.15, [0, 1.92, 0], bank.glassLobby, 8);
  cylinder(g, 1.85, 1.92, 0.18, [0, 2.60, 0], bank.policeBlue, 8);
  cylinder(g, 0.85, 1.55, 0.48, [0, 2.92, 0], bank.modernWhite, 8);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.24, 10), bank.uplightCyan);
  beacon.position.set(x, 3.28, z);
  dynamicG.add(beacon);

  addSignBox(
    dynamicG,
    bank,
    { title: 'KMP ট্রাফিক পুলিশ বক্স', subtitle: 'ROYAL MORE · খুলনা মেট্রোপলিটন পুলিশ', bg: '#1e3a8a', accent: '#fde047' },
    [x - 0.85, 2.66, z + 0.95],
    -Math.PI * 0.24,
    2.2,
    0.52,
  );
}

/**
 * Builds the complete Photo-Accurate, Ultra-Detailed, 60+ FPS Royal More District.
 */
let royalBotanicalFoliage = null;
export function buildRoyalMoreDistrict(parent, m, botanicalFoliage = null, waterHub = null, renderer = null) {
  royalBotanicalFoliage = botanicalFoliage;
  const root = new THREE.Group();
  root.name = 'KhulnaLandmark_RoyalMore';
  const staticG = new THREE.Group();
  const dynamicG = new THREE.Group();
  root.add(staticG, dynamicG);
  parent.add(root);

  const bank = createRoyalBank(m);
  const phys = createPhysicsRegistry();
  const tripoFoliage = createTripoFoliageBatcher(root, m.shaderUniforms);

  const tigerState = { meshes: [], materials: [] };
  let currentQuality = 'high';
  let currentSoftwareFast = false;
  let currentEnvMap = null;

  // 1) Urban Paved Ground + Exact OSM Roads + Walkable Raised Footpaths
  buildRoyalMoreRoadsAndFootpaths(staticG, dynamicG, bank, phys, tripoFoliage);

  // 2) Authentic Chingri Chattar Dual-Boundary Island + 3 Prawns + Full 3-Sided Billboard Mast
  const fountainJets = buildChingriChattarMonument(staticG, dynamicG, bank, phys, waterHub);

  // 3) KDA Avenue Royal Bengal Tiger Median (Photo S07 + Real Tripo 3D GLB!)
  buildKdaTigerMedian(root, staticG, dynamicG, bank, phys, (loaded) => {
    tigerState.meshes = loaded.meshes || [];
    tigerState.materials = loaded.materials || [];
    const castShad = currentQuality !== 'low' && !currentSoftwareFast;
    for (const tm of tigerState.meshes) {
      tm.castShadow = castShad;
      tm.receiveShadow = !currentSoftwareFast;
    }
    for (const mt of tigerState.materials) {
      const wantNorm = (currentQuality === 'low' || currentSoftwareFast) ? null : (mt.userData._origNormalMap || null);
      const wantRough = (currentQuality === 'low' || currentSoftwareFast) ? null : (mt.userData._origRoughnessMap || null);
      mt.normalMap = wantNorm;
      mt.roughnessMap = wantRough;
      mt.envMap = currentQuality === 'low' ? null : currentEnvMap;
      mt.envMapIntensity = (currentQuality === 'low' || currentSoftwareFast) ? 0 : 1.05;
      mt.needsUpdate = true;
    }
  });

  // 4) Authentic 2026 Walkable 10-Story Hotel Royal International (Standalone 3D Podium + Rear Tower + Lift + Stairs)
  const hotelRoyal = buildHotelRoyalWorld(root, renderer);

  // 5) Photorealistic Walkable Hotel Castle Salam — G-8 KDA Avenue (Lobby, Avenue Restaurant, Lift & Rooftop Infinity Pool!)
  const castleSalam = buildHotelCastleSalamWorld(root, waterHub, renderer);

  // 5B) KDA North Shop Strip right beside Hotel Royal Gate (Banglalink/bKash, UCB ATM + ACs, Vivo/Oppo & Samsung — Photo S07!)
  buildKdaNorthRoyalCornerStrip(staticG, dynamicG, bank, phys);

  // 6) Adjacent Pink Retail Row beside Castle Salam (Samsung, Xiaomi, Rosh Mohol S1 + Giant Billboard Frame — B05, S08, J)
  buildCastleAdjacentShopRow(staticG, dynamicG, bank, phys);

  // 7) Satkhira Adi Jadob Ghosh Dairy — 54 Khan Jahan Ali Rd (Photo G01, Pin S3)
  buildSatkhiraJadobGhoshDairy(staticG, dynamicG, bank, phys);

  // 8) Complete 6-Counter Royal More Bus Counter Arcade (ZERO fake placeholder buses!)
  buildBusCounterStrip(staticG, dynamicG, bank, phys);

  // 8B) Authentic Roadside Malai Tea & Pan Stall on NE Corner Apron
  buildBelalTeaAndPanStall(staticG, dynamicG, bank, phys, -705.2, -304.4, -2.35);

  // 8C) Iconic 9-Story Cantilevered Sage-Grey & Cobalt-Blue Frontier / Fatima Modern Tower NW of Hotel Royal (1:1 step_76_shot_1 & step_78_shot_3!)
  buildFrontierCantileverTower(staticG, dynamicG, bank, phys);

  // 9) REAL DATED STOREFRONTS & WEATHERED KHULNA URBAN BLOCKS

  // --- KDA AVENUE SOUTH FILLERS (low-rise weathered commercial row between Shah Cement Billboard & Bus Counters — matches B06!) ---
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -754.5,
    cz: -259.2,
    rotY: Math.PI - 0.12,
    w: 21.0,
    d: 11.2,
    floors: 3,
    wallMat: bank.concrete,
    trimMat: bank.darkConcrete,
    accentMat: bank.royalTerracotta,
    shopMat: bank.dispPharm,
    signTitle: 'রয়েল মডেল ফার্মেসি · ট্রাভেল এজেন্সি',
    signSub: 'KDA AVENUE · ROYAL MORE',
    signBg: '#1f2937',
    seed: 401,
  });

  // --- KDA AVENUE SOUTH: MAY-2024 COACHING WALL ("ইঞ্জিঃ নাজমুল · ডাঃ সিয়াম") + SETBACK 12-STORY KHULNA CITY MEDICAL COLLEGE HOSPITAL + MR PARIBAHAN ---
  {
    const wallX = -818.5;
    const wallZ = -269.6;
    const wallRot = Math.PI - 0.22;
    const wallG = new THREE.Group();
    wallG.position.set(wallX, 0, wallZ);
    wallG.rotation.y = wallRot;
    staticG.add(wallG);
    const wallDyn = new THREE.Group();
    wallDyn.position.set(wallX, 0, wallZ);
    wallDyn.rotation.y = wallRot;
    dynamicG.add(wallDyn);
    box(wallG, [19.6, 2.25, 0.34], [0, 1.125, 0], bank.darkConcrete);
    box(wallG, [19.8, 0.14, 0.44], [0, 2.30, 0], bank.concrete);
    phys.addOBB(wallX, wallZ, 19.6, 0.5, wallRot, 2.5);
    const posters = [
      { lx: -6.2, w: 6.2, title: 'ইঞ্জিঃ নাজমুল · ইঞ্জিনিয়ারিং ও ভার্সিটি', subtitle: 'বড় মির্জাপুর রোড · খুলনা · 01720-494977', bg: '#eab308', fg: '#991b1b', accent: '#1e3a8a' },
      { lx: 0.0, w: 5.8, title: 'ডাঃ সিয়াম · DMC SCHOLAR', subtitle: 'মেডিকেল ভর্তি কোচিং · রয়েল মোড় খুলনা', bg: '#facc15', fg: '#1e3a8a', accent: '#b91c1c' },
      { lx: 6.2, w: 6.2, title: "NAZMUL'S ADMISSION BATCH", subtitle: 'বিশ্ববিদ্যালয়ে ভর্তির জন্য খুলনার সেরা ব্যাচ', bg: '#1e293b', fg: '#fde047', accent: '#38bdf8' },
    ];
    for (const p of posters) {
      addSignBox(wallDyn, bank, { title: p.title, subtitle: p.subtitle, bg: p.bg, fg: p.fg, accent: p.accent, width: 512 }, [p.lx, 1.18, 0.24], 0, p.w, 1.68);
    }
  }

  // Setback 12-Story Khulna City Medical College Hospital (KCMCH) Skyline Tower rising behind the South trees!
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -819.5,
    cz: -245.5,
    rotY: Math.PI - 0.18,
    w: 26.0,
    d: 14.5,
    floors: 12,
    wallMat: bank.modernWhite,
    trimMat: bank.marbleWhite,
    accentMat: bank.hospitalBlue,
    awningMat: bank.awningBlue,
    shopMat: bank.dispHosp,
    signTitle: 'খুলনা সিটি মেডিকেল কলেজ ও হাসপাতাল',
    signSub: 'KHULNA CITY MEDICAL COLLEGE HOSPITAL · KDA AVENUE',
    signBg: '#0f172a',
    signAccent: '#38bdf8',
    secondSign: { title: 'CITY MEDICAL COLLEGE HOSPITAL', subtitle: '২৪ ঘণ্টা জরুরি বিভাগ · কেডিএ এভিনিউ খুলনা', bg: '#0369a1', fg: '#ffffff', accent: '#fde047' },
    seed: 409,
  });

  // MR Paribahan + Sheba Green Line + Hotel New Karnaphuli Abashik (kda_153_south.jpg!)
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -838.0,
    cz: -272.2,
    rotY: Math.PI - 0.16,
    w: 16.5,
    d: 11.4,
    floors: 4,
    wallMat: bank.concrete,
    trimMat: bank.darkConcrete,
    accentMat: bank.awningRed,
    awningMat: bank.awningRed,
    shopMat: bank.dispBus,
    signTitle: 'এম আর পরিবহন (MR PARIBAHAN) · সেবা গ্রীন লাইন',
    signSub: 'খুলনা ⇄ ঢাকা · কক্সবাজার · বেনাপোল · বরিশাল · কুয়াকাটা',
    signBg: '#eab308',
    signFg: '#b91c1c',
    signAccent: '#14532d',
    secondSign: { title: 'হোটেল নিউ কর্ণফুলী আবাসিক', subtitle: 'HOTEL NEW KARNAPHULI · KDA AVENUE', bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047' },
    seed: 413,
  });

  // --- KDA AVENUE NORTH: PRIME BANK 24/7 ATM + ELITE FORCE + PRINCE HOSPITAL (kda_153_north.jpg!) ---
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -792.5,
    cz: -299.4,
    rotY: 0.05,
    w: 23.0,
    d: 12.2,
    floors: 4,
    wallMat: bank.concrete,
    trimMat: bank.darkConcrete,
    accentMat: bank.modernSlate,
    awningMat: bank.awningBlue,
    shopMat: bank.dispAtm,
    signTitle: "প্রাইম ব্যাংক ২৪/৭ এটিএম · ELITE FORCE · মাহিন কেমিস্ট্রি",
    signSub: "PRIME BANK ATM · SCHOLARS' ADMISSION · KDA AVENUE",
    signBg: '#065f46',
    secondSign: { title: 'PRIME BANK · 24/7 ATM BOOTH', subtitle: 'ROYAL MORE · KDA AVENUE KHULNA', bg: '#0f172a', accent: '#6ee7b7' },
    seed: 711,
  });

  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -820.5,
    cz: -303.2,
    rotY: 0.14,
    w: 22.0,
    d: 12.0,
    floors: 5,
    wallMat: bank.modernWhite,
    trimMat: bank.marbleWhite,
    accentMat: bank.hospitalBlue,
    awningMat: bank.awningBlue,
    shopMat: bank.dispHosp,
    signTitle: 'প্রিন্স হাসপাতাল · খুলনা গ্যাস্ট্রোলিভার সেন্টার',
    signSub: 'PRINCE HOSPITAL & DIAGNOSTIC · KDA AVENUE',
    signBg: '#1e3a8a',
    secondSign: { title: 'PRINCE HOSPITAL KHULNA', subtitle: '২৪ ঘণ্টা বিশেষজ্ঞ চিকিৎসা সেবা', bg: '#0c4a6e', accent: '#fde047' },
    seed: 722,
  });

  // --- NE CORNER BESIDE FOUNTAIN: JOBAIR'S & DMC RED-BALCONY SHOP ROW (Photo S04!) ---
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -694.5,
    cz: -309.5,
    rotY: -0.68,
    w: 21.5,
    d: 12.0,
    floors: 5,
    wallMat: bank.modernWhite,
    trimMat: bank.royalCream,
    accentMat: bank.royalTerracotta, // distinctive red balconies from S04!
    awningMat: bank.awningRed,
    shopMat: bank.dispElec,
    signTitle: "JOBAIR'S · DMC · রয়েল কমার্শিয়াল আর্কেড",
    signSub: 'ROYAL MORE EAST CORNER · KHAN JAHAN ALI RD',
    signBg: '#991b1b',
    secondSign: { title: "JOBAIR'S & DMC", subtitle: 'KHULNA ROYAL MOR', bg: '#1e293b', accent: '#fde047' },
    seed: 519,
  });

  // --- SE KHAN JAHAN ALI ROAD (NE side: TVS behind island, Satkhira Adi Jadob Ghosh Dairy S3, Raj Mithai) ---
  const seAngle = Math.atan2(-67, -42);

  // TVS Showroom row behind the island (matches Camera J!)
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -691.5,
    cz: -294.5,
    rotY: seAngle + Math.PI * 0.5,
    w: 17.5,
    d: 11.0,
    floors: 5,
    wallMat: bank.royalCream,
    trimMat: bank.marbleWhite,
    accentMat: bank.hospitalBlue,
    awningMat: bank.awningBlue,
    shopMat: bank.dispElec,
    signTitle: 'TVS · টিভিএস মোটরসাইকেল শোরুম',
    signSub: 'KHAN JAHAN ALI ROAD · BEHIND SHRIMP ISLAND',
    signBg: '#1e3a8a',
    signAccent: '#ffffff',
    seed: 425,
  });

  // Raj Mithai - Royal Mor (along SE Khan Jahan Ali Rd beyond Satkhira Adi Jadob Ghosh Dairy)
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -657.0,
    cz: -272.5,
    rotY: seAngle + Math.PI * 0.5,
    w: 18.0,
    d: 11.2,
    floors: 5,
    wallMat: bank.paleBlueWall,
    trimMat: bank.marbleWhite,
    accentMat: bank.royalTerracotta,
    awningMat: bank.awningRed,
    shopMat: bank.dispSweets,
    signTitle: 'রাজ মিঠাই · রয়্যাল মোড় (RAJ MITHAI)',
    signSub: 'KHAN JAHAN ALI ROAD · KHULNA',
    signBg: '#7f1d1d',
    seed: 441,
  });

  // --- SE KHAN JAHAN ALI ROAD (SW side: Authentic 3-Story Pale-Pink Masonry Shop House beside Castle Salam from Photo B05!) ---
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -679.2,
    cz: -248.2,
    rotY: seAngle - Math.PI * 0.5,
    w: 13.6,
    d: 10.2,
    floors: 3,
    wallMat: bank.castlePink,
    trimMat: bank.concrete,
    accentMat: bank.darkConcrete,
    shopMat: bank.dispSweets,
    signTitle: 'জমজম মিষ্টি ঘর · রসমহল সুইটমিট',
    signSub: 'ROYAL MORE · BESIDE HOTEL CASTLE SALAM',
    signBg: '#451a03',
    seed: 456,
  });

  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -663.5,
    cz: -239.0,
    rotY: seAngle - Math.PI * 0.5,
    w: 18.5,
    d: 11.2,
    floors: 6,
    wallMat: bank.royalCream,
    trimMat: bank.concrete,
    accentMat: bank.darkConcrete,
    awningMat: bank.awningBlue,
    shopMat: bank.dispAtm,
    signTitle: 'ইসলামী ব্যাংক এজেন্ট · প্রিন্টিং প্রেস · স্টেশনারি',
    signSub: 'KHAN JAHAN ALI ROAD EAST · KHULNA',
    signBg: '#0f172a',
    seed: 467,
  });

  // --- NW KHAN JAHAN ALI ROAD (East side opposite Hotel Royal: 1:1 City Queens Clinic, Berger Shutter, Rajdhani Fabrics + Fatima Hospital + Shantidham Plaza) ---
  buildOppositeRoyalClinicAndFabricsRow(staticG, dynamicG, bank, phys);

  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -737.0,
    cz: -355.0,
    rotY: -Math.PI * 0.34,
    w: 21.0,
    d: 12.0,
    floors: 6,
    wallMat: bank.modernWhite,
    trimMat: bank.marbleWhite,
    accentMat: bank.hospitalBlue,
    awningMat: bank.awningBlue,
    shopMat: bank.dispHosp,
    signTitle: 'ফাতেমা হাসপাতাল এন্ড ডায়াগনস্টিক সেন্টার',
    signSub: 'FATIMA HOSPITAL · 24/7 EMERGENCY & DIAGNOSTIC',
    signBg: '#0c4a6e',
    secondSign: { title: 'FATIMA HOSPITAL · 24H', subtitle: 'KHAN JAHAN ALI ROAD, KHULNA', bg: '#991b1b', accent: '#ffffff' },
    seed: 621,
  });

  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -753.0,
    cz: -376.5,
    rotY: -Math.PI * 0.33,
    w: 21.0,
    d: 12.0,
    floors: 6,
    wallMat: bank.warmOchre,
    trimMat: bank.royalCream,
    accentMat: bank.royalTerracotta,
    awningMat: bank.awningRed,
    shopMat: bank.dispSweets,
    signTitle: 'শান্তিধাম প্লাজা · বুক হাউস ও গার্মেন্টস',
    signSub: 'KHAN JAHAN ALI ROAD NORTH · KHULNA',
    signBg: '#7c2d12',
    seed: 635,
  });

  // --- NW KHAN JAHAN ALI ROAD (West side north of Frontier/Fatima Twin Tower: City Medical & Shantidham) ---
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -770.5,
    cz: -357.0,
    rotY: Math.PI * 0.66,
    w: 16.5,
    d: 11.5,
    floors: 5,
    wallMat: bank.paleBlueWall,
    trimMat: bank.marbleWhite,
    accentMat: bank.hospitalBlue,
    awningMat: bank.awningGreen,
    shopMat: bank.dispPharm,
    signTitle: 'সিটি মেডিকেল হল · ডায়াগনস্টিক · কুরিয়ার',
    signSub: 'KHAN JAHAN ALI ROAD · KHULNA',
    signBg: '#0f766e',
    seed: 662,
  });

  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -782.0,
    cz: -374.0,
    rotY: Math.PI * 0.66,
    w: 20.0,
    d: 11.5,
    floors: 6,
    wallMat: bank.royalCream,
    trimMat: bank.marbleWhite,
    accentMat: bank.royalTerracotta,
    awningMat: bank.awningRed,
    shopMat: bank.dispKacchi,
    signTitle: 'খুলনা কমার্শিয়াল কমপ্লেক্স · রেস্টুরেন্ট',
    signSub: 'KHAN JAHAN ALI ROAD · SHANTIDHAM',
    signBg: '#78350f',
    seed: 678,
  });

  // 10) KMP Traffic Police Control Box on NE Roundabout Apron
  buildKmpTrafficBox(staticG, dynamicG, bank, phys, -701.2, -301.8);

  // Zero cluttered overhead tangled wires & zero fake placeholder vehicles in Royal More!

  // Deduplicate identical static materials FIRST before batching staticG & dynamicG (cuts hundreds of redundant draw calls!)
  const royalSkipMats = new Set();
  for (const item of bank.emissiveList) if (item?.mat) royalSkipMats.add(item.mat);
  try { dedupeStaticMaterials(staticG, royalSkipMats); } catch {}
  try { dedupeStaticMaterials(dynamicG, royalSkipMats); } catch {}

  // Batch all static meshes by material for locked 60+ FPS even in Ultra mode!
  staticG.updateWorldMatrix(true, true);
  const invRoot = staticG.matrixWorld.clone().invert();
  const buckets = new Map();
  staticG.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || Array.isArray(obj.material) || !obj.material) return;
    const key = `${obj.material.uuid}-${obj.castShadow}-${obj.receiveShadow}`;
    if (!buckets.has(key)) {
      buckets.set(key, { material: obj.material, cast: obj.castShadow, receive: obj.receiveShadow, meshes: [], geometries: [] });
    }
    const b = buckets.get(key);
    const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
    g.applyMatrix4(invRoot.clone().multiply(obj.matrixWorld));
    g.clearGroups();
    for (const attr of Object.keys(g.attributes)) {
      if (attr !== 'position' && attr !== 'normal' && attr !== 'uv') g.deleteAttribute(attr);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    b.meshes.push(obj);
    b.geometries.push(g);
  });
  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    const merged = mergeGeometries(b.geometries, false);
    for (const g of b.geometries) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, b.material);
    mesh.castShadow = b.cast;
    mesh.receiveShadow = b.receive;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    for (const orig of b.meshes) orig.removeFromParent();
    staticG.add(mesh);
  }

  // Keep animated fountain spray jets separate and batch all static emissive shop/sign/lamp meshes in dynamicG!
  const jetsG = new THREE.Group();
  root.add(jetsG);
  dynamicG.updateWorldMatrix(true, true);
  for (let i = 0; i < fountainJets.length; i++) {
    jetsG.attach(fountainJets[i].mesh);
  }
  tripoFoliage.setGroundResolver((x, z) => phys.getGroundHeight({ x, y: 1.68, z }));
  tripoFoliage.build();
  try {
    mergeStaticMeshes(dynamicG);
  } catch {}
  dynamicG.traverse((obj) => {
    if (obj.isMesh) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });

  let maxDistSq = 285 * 285;
  const royalReflectiveMats = [
    bank.marbleWhite,
    bank.blackGranite,
    bank.shopClearGlass,
    bank.shopRedBandGlass,
    bank.mezWindow,
    bank.acpRed,
    bank.acpOrange,
    bank.acpBlack,
    bank.acpYellow,
    bank.shutter,
    bank.shutterNavy,
    bank.shutterDark,
    bank.shutterTeal,
    bank.shutterTerra,
    bank.shutterRed,
    bank.corrugatedTin,
    bank.glassCurtain,
    bank.glassLobby,
    bank.goldMetal,
    bank.stainlessChrome,
    bank.galvanizedPole,
    bank.prawnChitin,
    bank.aluminum,
    bank.fountainWater,
    bank.busGreen,
    bank.busYellow,
    bank.busBlue,
    bank.busRed,
    bank.carSilver,
    bank.carNavy,
  ].filter(Boolean);

  const royalPbrMats = Object.values(bank).filter((v) => v && v.isMaterial);
  const royalStaticMeshes = [];
  staticG.traverse((obj) => {
    if (obj.isMesh) {
      obj.userData._canCastShadow = obj.castShadow;
      obj.userData._canReceiveShadow = obj.receiveShadow;
      royalStaticMeshes.push(obj);
    }
  });

  // Shared Scene-Root Night Floodlights (12-LED High Mast + Chingri Chattar — ZERO child-group PointLight shader recompiles!)
  let currentNightFactor = 0;
  const archLightPool = getSharedArchPointLights(parent);
  let lastRoyalPlayerDistSq = Infinity;

  function syncRoyalNightLights() {
    const active = currentNightFactor > 0.06
      && currentQuality !== 'low'
      && !currentSoftwareFast
      && root.visible
      && lastRoyalPlayerDistSq <= 115 * 115
      && !archLightPool?.hasOwner?.('castle_salam');
    if (active) {
      archLightPool?.claim('royal_more_night', [
        { x: -737.6, y: 15.6, z: -300.2, color: 0xfff1d6, intensity: currentNightFactor * 2.4, distance: 58, decay: 1.35 },
        { x: -720.0, y: 4.6, z: -289.0, color: 0xdff8ff, intensity: currentNightFactor * 1.8, distance: 34, decay: 1.45 },
      ]);
    } else {
      archLightPool?.release('royal_more_night');
    }
  }

  return {
    root,
    hotelRoyal,
    castleSalam,
    liftController: hotelRoyal.liftController,
    getActiveLiftController(pos) {
      if (castleSalam.liftController.isInTowerFootprint(pos, 3.0)) return castleSalam.liftController;
      if (hotelRoyal.liftController.isInTowerFootprint(pos, 3.0)) return hotelRoyal.liftController;
      return null;
    },
    isInsideHotelRoyal(pos) {
      return hotelRoyal.isInsideBuilding(pos) || castleSalam.isInsideBuilding(pos);
    },
    getHotelRoyalCeiling(pos, groundY = 0) {
      return hotelRoyal.getCeilingHeight(pos, groundY) ?? castleSalam.getCeilingHeight(pos, groundY);
    },
    getPrompt(pos) {
      return hotelRoyal.getPrompt(pos) || castleSalam.getPrompt(pos);
    },
    interact(pos) {
      return hotelRoyal.interact(pos) || castleSalam.interact(pos);
    },
    getGroundHeight(pos, isGrounded = true, velY = 0) {
      return Math.max(
        phys.getGroundHeight(pos),
        hotelRoyal.getGroundHeight(pos, isGrounded, velY),
        castleSalam.getGroundHeight(pos, isGrounded, velY),
      );
    },
    applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
      phys.applyCollisions(pos, radius, footY);
      hotelRoyal.applyCollisions(pos, radius, footY, isVehicle);
      castleSalam.applyCollisions(pos, radius, footY, isVehicle);
    },
    setQualityMode(q = 'high', softwareFast = false) {
      currentQuality = q;
      currentSoftwareFast = Boolean(softwareFast);
      const isLow = q === 'low';
      const isMed = q === 'medium';
      const isUltra = q === 'ultra' || q === 'extreme';
      const dist = isLow ? 260 : (isMed ? 320 : (isUltra ? 460 : 365));
      maxDistSq = dist * dist;
      const castShad = !isLow && !softwareFast;
      const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
      const targetAniso = softwareFast
        ? 1
        : (isLow ? Math.min(2, maxAniso) : (isMed ? Math.min(4, maxAniso) : (isUltra ? maxAniso : Math.min(8, maxAniso))));

      for (let i = 0; i < royalStaticMeshes.length; i++) {
        const m = royalStaticMeshes[i];
        m.castShadow = castShad && Boolean(m.userData._canCastShadow);
        m.receiveShadow = !softwareFast && Boolean(m.userData._canReceiveShadow);
      }
      for (const tm of tigerState.meshes) {
        tm.castShadow = castShad;
        tm.receiveShadow = !softwareFast;
      }
      for (const mt of tigerState.materials) {
        const wantNorm = (isLow || softwareFast) ? null : (mt.userData._origNormalMap || null);
        const wantRough = (isLow || softwareFast) ? null : (mt.userData._origRoughnessMap || null);
        mt.normalMap = wantNorm;
        mt.roughnessMap = wantRough;
        mt.envMapIntensity = (isLow || softwareFast) ? 0 : (isUltra ? 1.2 : 0.95);
        for (const t of [mt.map, mt.normalMap, mt.roughnessMap]) {
          if (t && t.anisotropy !== targetAniso) { t.anisotropy = targetAniso; t.needsUpdate = true; }
        }
        mt.needsUpdate = true;
      }
      for (let i = 0; i < royalPbrMats.length; i++) {
        const mat = royalPbrMats[i];
        if (mat.userData.pbrNormalMap !== undefined) {
          const wantN = (isLow || softwareFast) ? null : mat.userData.pbrNormalMap;
          const wantR = (isLow || isMed || softwareFast) ? null : mat.userData.pbrRoughnessMap;
          if (mat.normalMap !== wantN || mat.roughnessMap !== wantR) {
            mat.normalMap = wantN;
            mat.roughnessMap = wantR;
            mat.needsUpdate = true;
          }
        }
        for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) {
          if (t && t.anisotropy !== targetAniso) { t.anisotropy = targetAniso; t.needsUpdate = true; }
        }
      }
      for (let i = 0; i < royalReflectiveMats.length; i++) {
        const mat = royalReflectiveMats[i];
        if (mat.isMeshPhysicalMaterial) {
          if (mat.userData._origCC === undefined) mat.userData._origCC = mat.clearcoat || 0;
          const wantCC = isUltra ? mat.userData._origCC : 0;
          if (mat.clearcoat !== wantCC) {
            mat.clearcoat = wantCC;
            mat.needsUpdate = true;
          }
        }
      }
      hotelRoyal.setQualityMode(q, softwareFast);
      castleSalam.setQualityMode(q, softwareFast);
      tripoFoliage.setQualityMode(q, softwareFast);
      syncRoyalNightLights();
    },
    setEnvironmentMap(envTex = null) {
      currentEnvMap = envTex;
      const useEnv = currentQuality === 'low' ? null : envTex;
      for (let i = 0; i < royalReflectiveMats.length; i++) {
        const mat = royalReflectiveMats[i];
        if (mat.envMap !== useEnv) {
          mat.envMap = useEnv;
          mat.needsUpdate = true;
        }
      }
      for (const mt of tigerState.materials) {
        if (mt.envMap !== useEnv) {
          mt.envMap = useEnv;
          mt.needsUpdate = true;
        }
      }
      hotelRoyal.setEnvironmentMap(envTex);
      castleSalam.setEnvironmentMap(envTex);
      tripoFoliage.setEnvironmentMap(envTex);
    },
    setNightFactor(nightFactor = 0) {
      const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
      currentNightFactor = nf;
      for (let i = 0; i < bank.emissiveList.length; i++) {
        const item = bank.emissiveList[i];
        item.mat.emissiveIntensity = item.day + (item.night - item.day) * nf;
      }
      syncRoyalNightLights();
      hotelRoyal.setNightFactor(nf);
      castleSalam.setNightFactor(nf);
    },
    syncVisibility(playerPos) {
      if (!playerPos) return;
      const dx = playerPos.x - ROYAL_MORE_CENTER.x;
      const dz = playerPos.z - ROYAL_MORE_CENTER.z;
      const dSq = dx * dx + dz * dz;
      lastRoyalPlayerDistSq = dSq;
      // Progressive micro-sliced GPU texture warm-up BEFORE Royal More enters camera range (ZERO driving hitch!)
      if (dSq <= 580 * 580) {
        hotelRoyal.warmTextures?.();
        castleSalam.warmTextures?.();
      }
      const want = dSq <= maxDistSq;
      if (root.visible !== want) {
        root.visible = want;
        if (!want) {
          castleSalam.releaseLights?.();
          archLightPool?.release('royal_more_night');
        }
      }
      if (want) {
        hotelRoyal.syncInteriorVisibility(playerPos);
        castleSalam.syncInteriorVisibility(playerPos);
        tripoFoliage.syncVisibility(playerPos);
        syncRoyalNightLights();
      }
    },
    update(time, playerPos = null) {
      if (playerPos) this.syncVisibility(playerPos);
      if (!root.visible) return;
      hotelRoyal.update(time, playerPos);
      castleSalam.update(time, playerPos);
      for (let i = 0; i < fountainJets.length; i++) {
        const j = fountainJets[i];
        const s = 0.94 + Math.sin(time * 5.4 + j.phase) * 0.09;
        j.mesh.scale.set(1, s, 1);
      }
    },
  };
}
