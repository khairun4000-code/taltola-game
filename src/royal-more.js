import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { decorateCorridorPole } from './khulna-street-props.js';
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
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle realistic brushed ACP / outdoor vinyl weathering & top awning shadow (zero cartoon flat blocks!)
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, 'rgba(0,0,0,0.28)');
  grad.addColorStop(0.22, 'rgba(255,255,255,0.06)');
  grad.addColorStop(0.82, 'rgba(0,0,0,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (weathered) {
    const rnd = seeded(title.length * 97 + width);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(15,12,10,0.04)';
      ctx.fillRect(rnd() * width, rnd() * height, 2 + rnd() * 6, 2 + rnd() * 4);
    }
  }

  if (border) {
    ctx.strokeStyle = 'rgba(148,163,184,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(3, 3, width - 6, height - 6);
  }
  if (accent && align === 'left') {
    ctx.fillStyle = accent;
    ctx.fillRect(14, 18, 6, height - 36);
  }

  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  const tx = align === 'center' ? width * 0.5 : 34;
  const fontStyle = italic ? 'italic bold' : '700';
  const fontFamily = italic
    ? '"Brush Script MT", "Georgia", serif'
    : '"Noto Sans Bengali", "Manrope", "Segoe UI", sans-serif';
  ctx.font = `${fontStyle} ${italic ? 46 : 33}px ${fontFamily}`;
  ctx.fillText(title, tx, subtitle ? height * 0.40 : height * 0.52, width - 48);
  if (subtitle) {
    ctx.fillStyle = accent || '#cbd5e1';
    ctx.font = '600 18px "Manrope", "Noto Sans Bengali", sans-serif';
    ctx.fillText(subtitle, tx, height * 0.74, width - 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBillboardArtTexture(variant = 0) {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  if (variant === 0) {
    // REAL PHOTO S02 (Feb 2025): Grameenphone "বাংলাদেশের প্রথম লিমিটলেস ইন্টারনেট — MyGP অ্যাপ"
    const g = ctx.createRadialGradient(340, 220, 40, 512, 256, 620);
    g.addColorStop(0, '#2563eb');
    g.addColorStop(0.45, '#1e1b4b');
    g.addColorStop(1, '#090d1a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Glowing cyan/magenta speed light trails on left
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(56,189,248,0.34)' : 'rgba(217,70,239,0.28)';
      ctx.lineWidth = 4 + (i % 3) * 3;
      ctx.beginPath();
      ctx.arc(245, 255, 70 + i * 14, -0.8, 2.1);
      ctx.stroke();
    }
    // Stylized dynamic VR/tech person silhouette on left
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(250, 175, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(216, 160, 68, 22);
    ctx.fillStyle = '#7c3aed';
    ctx.beginPath(); ctx.moveTo(165, 390); ctx.lineTo(215, 222); ctx.lineTo(310, 232); ctx.lineTo(345, 390); ctx.closePath(); ctx.fill();
    // Grameenphone blue petal logo top-right
    for (let p = 0; p < 4; p++) {
      const a = (p / 4) * Math.PI * 2 + 0.4;
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.ellipse(935 + Math.cos(a) * 18, 56 + Math.sin(a) * 18, 16, 8, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 34px "Noto Sans Bengali", sans-serif';
    ctx.fillText('বাংলাদেশের প্রথম', 665, 195);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 92px "Noto Sans Bengali", sans-serif';
    ctx.fillText('লিমিটলেস', 665, 288);
    ctx.fillStyle = '#fde047';
    ctx.font = '700 40px "Noto Sans Bengali", sans-serif';
    ctx.fillText('ইন্টারনেট', 665, 355);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(545, 392, 240, 44);
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 24px "Manrope", "Noto Sans Bengali", sans-serif';
    ctx.fillText('MyGP অ্যাপ-এ নিন', 665, 422);
  } else if (variant === 1) {
    // REAL COMMERCIAL AD: bKash (বিকাশ) Digital Payment Ad
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#9d174d');
    g.addColorStop(0.55, '#be185d');
    g.addColorStop(1, '#500724');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Smartphone mockup card on right
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(700, 56, 230, 400);
    ctx.fillStyle = '#fdf2f8';
    ctx.fillRect(714, 82, 202, 348);
    ctx.fillStyle = '#db2777';
    ctx.fillRect(714, 82, 202, 74);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('বিকাশ পেমেন্ট', 815, 128);
    ctx.fillStyle = '#fce7f3';
    ctx.fillRect(734, 182, 162, 90);
    ctx.fillStyle = '#9d174d';
    ctx.font = 'bold 34px "Manrope", sans-serif';
    ctx.fillText('CASHBACK', 815, 238);
    // bKash origami bird emblem & headline on left
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(92, 95); ctx.lineTo(156, 62); ctx.lineTo(136, 132); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath(); ctx.moveTo(136, 132); ctx.lineTo(192, 106); ctx.lineTo(154, 162); ctx.closePath(); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 58px "Noto Sans Bengali", sans-serif';
    ctx.fillText('কেনাকাটায় বিকাশ পেমেন্ট', 88, 245);
    ctx.fillStyle = '#fde047';
    ctx.font = '700 42px "Noto Sans Bengali", sans-serif';
    ctx.fillText('সারা দেশে ক্যাশব্যাক ও ডিসকাউন্ট!', 88, 322);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 26px "Manrope", "Noto Sans Bengali", sans-serif';
    ctx.fillText('*247# ডায়াল করুন অথবা বিকাশ অ্যাপ ব্যবহার করুন', 88, 412);
  } else if (variant === 2) {
    // REAL COMMERCIAL AD: Berger WeatherCoat Anti-Dirt Architectural Paint Ad
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#0c4a6e');
    g.addColorStop(0.6, '#075985');
    g.addColorStop(1, '#082f49');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Modern duplex house illustration on left
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(68, 150, 320, 270);
    ctx.fillStyle = '#334155';
    ctx.fillRect(54, 134, 348, 24);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(98, 188, 110, 88);
    ctx.fillRect(242, 188, 110, 88);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(108, 312, 92, 96);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(40, 418, 380, 46);
    // Paint bucket product render on right
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(800, 175, 155, 225);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(792, 162, 171, 24);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(814, 220, 127, 110);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.font = '800 32px "Manrope", sans-serif';
    ctx.fillText('BERGER WEATHERCOAT', 428, 135);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px "Noto Sans Bengali", sans-serif';
    ctx.fillText('ধুলোবালি ও বৃষ্টিতেও', 428, 225);
    ctx.fillText('দেয়াল থাকুক নতুনের মতো', 428, 295);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 28px "Noto Sans Bengali", sans-serif';
    ctx.fillText('বার্জার ওয়েদারকোট অ্যান্টি-ডার্ট সুপ্রিম', 428, 378);
  } else if (variant === 3) {
    // EXACT PHOTO S08 (p5_xref44.jpeg): SHAH CEMENT (শাহ্ সিমেন্ট) PADMA BRIDGE GIANT BILLBOARD!
    const sky = ctx.createLinearGradient(0, 74, 0, 245);
    sky.addColorStop(0, '#dbeafe');
    sky.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 74, W, 175);
    const river = ctx.createLinearGradient(0, 235, 0, H);
    river.addColorStop(0, '#0e7490');
    river.addColorStop(0.55, '#0f5257');
    river.addColorStop(1, '#082f36');
    ctx.fillStyle = river;
    ctx.fillRect(0, 235, W, H - 235);
    // Top crisp white headline banner ("পদ্মায় স্বপ্নের যোগাযোগ")
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, W, 82);
    ctx.fillStyle = '#b91c1c';
    ctx.textAlign = 'center';
    ctx.font = '800 46px "Noto Sans Bengali", sans-serif';
    ctx.fillText('পদ্মায় স্বপ্নের যোগাযোগ', W * 0.5, 54);
    // Sweeping perspective Padma Multipurpose Bridge from bottom-left into horizon (exact S08!)
    ctx.fillStyle = '#cbd5e1';
    for (let p = 0; p < 7; p++) {
      const t = p / 6;
      const bx = 95 + t * 505;
      const by = 465 - t * 235;
      const pw = (1 - t * 0.65) * 26;
      const ph = (1 - t * 0.6) * 78;
      ctx.fillRect(bx - pw * 0.5, by, pw, ph);
    }
    // Asphalt bridge deck + white lane dashes + steel truss side rails
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 512);
    ctx.lineTo(590, 218);
    ctx.lineTo(632, 222);
    ctx.lineTo(225, 512);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(10, 505); ctx.lineTo(592, 218); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(215, 508); ctx.lineTo(630, 222); ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.setLineDash([18, 16]);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(112, 510); ctx.lineTo(611, 220); ctx.stroke();
    ctx.setLineDash([]);
    // Right side text & iconic red-and-white Shah Cement logo box (exact S08!)
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '700 30px "Noto Sans Bengali", sans-serif';
    ctx.fillText('পদ্মা সেতু', 825, 268);
    ctx.font = '600 26px "Noto Sans Bengali", sans-serif';
    ctx.fillText('নির্মাণে গর্বিত সহযোগী', 825, 306);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(722, 330, 206, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(728, 336, 194, 116);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(748, 352);
    ctx.lineTo(902, 352);
    ctx.lineTo(882, 422);
    ctx.lineTo(768, 422);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 34px "Noto Sans Bengali", sans-serif';
    ctx.fillText('শাহ্', 825, 386);
    ctx.font = '700 22px "Noto Sans Bengali", sans-serif';
    ctx.fillText('সিমেন্ট', 825, 412);
  } else if (variant === 4) {
    // EXACT PHOTO S07: Banglalink "থাকুন সবসময় এগিয়ে" Dark Espresso-Charcoal Billboard!
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#3b3330');
    g.addColorStop(0.55, '#26201e');
    g.addColorStop(1, '#171312');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Warm studio portrait glow in center + sweeping orange ribbons along bottom
    const glow = ctx.createRadialGradient(445, 225, 25, 445, 225, 210);
    glow.addColorStop(0, 'rgba(251,191,36,0.42)');
    glow.addColorStop(1, 'rgba(38,32,30,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(200, 20, 500, 420);
    ctx.fillStyle = '#d97706';
    ctx.beginPath(); ctx.arc(445, 165, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(388, 224, 114, 175);
    // Sweeping Banglalink orange ribbon stripes at bottom
    for (let r = 0; r < 3; r++) {
      ctx.strokeStyle = r === 0 ? '#ea580c' : (r === 1 ? '#f97316' : '#fbbf24');
      ctx.lineWidth = 10 - r * 2;
      ctx.beginPath();
      ctx.moveTo(0, 415 + r * 18);
      ctx.bezierCurveTo(340, 475 + r * 12, 680, 380 + r * 15, W, 430 + r * 14);
      ctx.stroke();
    }
    // Top-right Banglalink badge + white Bengali headline
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(835, 36, 145, 42);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px "Manrope", sans-serif';
    ctx.fillText('banglalink', 907, 64);
    ctx.textAlign = 'left';
    ctx.font = '800 52px "Noto Sans Bengali", sans-serif';
    ctx.fillText('থাকুন', 640, 215);
    ctx.fillText('সবসময়', 675, 275);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '900 64px "Noto Sans Bengali", sans-serif';
    ctx.fillText('এগিয়ে', 640, 348);
  } else {
    // EXACT PHOTO G01 (p7_xref55.jpeg): RANCON MOTORBIKES Sportbike Alloy Wheel Studio Billboard!
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#94a3b8');
    g.addColorStop(0.45, '#cbd5e1');
    g.addColorStop(0.85, '#64748b');
    g.addColorStop(1, '#475569');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Horizontal brushed speed motion lines
    ctx.strokeStyle = 'rgba(30,41,59,0.22)';
    for (let y = 24; y < H; y += 18) {
      ctx.lineWidth = (y % 36 === 0) ? 3 : 1;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // Detailed Sportbike Front Tire, Neon-Green Rim Stripe & Ventilated Disc Rotor on right (exact G01!)
    const wx = 785;
    const wy = 195;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 54;
    ctx.beginPath(); ctx.arc(wx, wy, 195, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#84cc16';
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(wx, wy, 162, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(wx, wy, 108, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(wx, wy, 42, 0, Math.PI * 2); ctx.fill();
    // Crisp white RANCON MOTORBIKES typography on bottom-left (exact G01!)
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = '600 62px "Manrope", "Segoe UI", sans-serif';
    ctx.fillText('R A N C O N', 56, 375);
    ctx.font = '500 26px "Manrope", sans-serif';
    ctx.fillText('M  O  T  O  R  B  I  K  E  S', 60, 422);
  }

  // Subtle realistic outer aluminum frame shadow (no cartoon white box border!)
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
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
  tex.anisotropy = 4;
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

  const footpathTex = createHexPaverSidewalkTex(8);
  footpathTex.repeat.set(2.0, 2.0);
  const footpathMat = new THREE.MeshStandardMaterial({ map: footpathTex, roughness: 0.80, metalness: 0.03 });
  attachDerivedPBRMaps(footpathMat, footpathTex, { strength: 2.4, roughBase: 0.80, normalScale: 0.68 });

  const urbanGroundTex = makeUrbanGroundTexture(619);
  const urbanGroundMat = new THREE.MeshStandardMaterial({ map: urbanGroundTex, roughness: 0.90, metalness: 0.02 });
  attachDerivedPBRMaps(urbanGroundMat, urbanGroundTex, { strength: 1.8, roughBase: 0.90, normalScale: 0.50 });

  const shutterTex = makeShutterTexture();
  const shutterMat = new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.48, metalness: 0.62 });
  attachDerivedPBRMaps(shutterMat, shutterTex, { strength: 2.6, roughBase: 0.48, normalScale: 0.75 });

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
    tiledPed: tiledPedMat,
    tigerCoat: tigerMat,
    windowRealUnlit: windowRealUnlitMat,
    windowRealLit: windowRealLitMat,
    trussGreen: new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.52, metalness: 0.35 }),
    brick: m.brick || mkPlaster('#9b4634', 101, 0.88, { subtleBrick: true }),
    concrete: m.concrete || mkPlaster('#a8a69e', 102, 0.88),
    darkConcrete: m.darkConcrete || mkPlaster('#4b4f52', 103, 0.90),
    // Hotel Royal International authentic cream/sand palette (B02, B01, B07, S03)
    royalCream: mkPlaster('#e8dfc8', 201, 0.74),
    royalSand: mkPlaster('#d2c3a4', 202, 0.78),
    royalTerracotta: mkPlaster('#b24b3a', 203, 0.82, { subtleBrick: true }),
    herlanRed: new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.36, metalness: 0.14 }),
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
    corrugatedTin: new THREE.MeshStandardMaterial({ color: 0x7c8691, roughness: 0.50, metalness: 0.68 }),
    awningBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62, metalness: 0.14 }),
    awningGreen: new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.64, metalness: 0.12 }),
    awningRed: new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.64, metalness: 0.12 }),
    marbleWhite: new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.24, metalness: 0.05, clearcoat: 0.72, envMapIntensity: 1.15 }),
    blackGranite: new THREE.MeshPhysicalMaterial({ color: 0x1b1f24, roughness: 0.18, metalness: 0.12, clearcoat: 0.85, envMapIntensity: 1.35 }),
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
      roughness: 0.20,
      metalness: 0.16,
      clearcoat: 0.96,
      clearcoatRoughness: 0.10,
      bumpMap: chitinBump,
      bumpScale: 0.04,
      envMapIntensity: 1.65,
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
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.72,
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
      if (Math.abs(lx) <= s.hx + 0.12 && Math.abs(lz) <= s.hz + 0.12) {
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
    roughness: 0.42,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  bank.emissiveList.push({ mat, day: 0.08, night: 1.38 });
  const grp = new THREE.Group();
  grp.position.set(pos[0], pos[1], pos[2]);
  grp.rotation.y = rotY;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.09), bank.steelDark);
  const face = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.11), mat);
  grp.add(bezel, face);
  dynamicG.add(grp);
  return grp;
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
  const walkH = 0.16;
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
    phys.addWalkableSlab(sx, sz, walkWidth + 0.35, segLen + 0.7, yaw, walkH);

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

  // Sub-roadbed urban lot concrete pad (placed cleanly at y = -0.022 so dark PBR asphalt sits proudly above it!)
  box(staticG, [236, 0.024, 216], [-736, -0.022, -296], bank.urbanGround, { castShadow: false });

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

  // Seamless Western KDA Avenue Throat Pitch Apron bridging Roundabout -> Tiger Median -> Hotel Royal
  addFlatPitchApron(staticG, [42.0, 22.8], [-742.0, 0.0217, -284.0], bank.asphalt, -0.16, PITCH_UV_SCALE);

  // Curbside Bus Counter Lay-By Pitch Apron along KDA South
  addFlatPitchApron(staticG, [47.5, 5.4], [-797.5, 0.0216, -270.2], bank.asphalt, -0.11, PITCH_UV_SCALE);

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
  const seKhanJahan = [[-626, -237], [-644, -248], [-670, -264], [-686, -276], [-711, -290]];
  const nwKhanJahan = [[-716, -296], [-727.9, -317.9], [-742.2, -337.3], [-756.6, -353.9], [-786.0, -396.0]];
  const kdaSouthLane = [[-715, -285.3], [-735.8, -277.2], [-766.8, -273.0], [-801.0, -274.8], [-844.0, -285.5]];
  const kdaNorthLane = [[-721, -296.5], [-742.8, -289.1], [-770.4, -283.7], [-802.5, -284.5], [-844.0, -293.0]];
  const slipSEtoKDA = [[-686.8, -275.6], [-735.8, -277.2]];
  const slipKDAtoNW = [[-742.8, -289.1], [-735.2, -299.2], [-727.9, -317.9]];
  const localStreetENE = [[-704.0, -299.0], [-678.0, -318.0], [-640.0, -325.0]];

  addRoadRibbon(staticG, seKhanJahan, 14.2, 0.0214, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, nwKhanJahan, 12.4, 0.0213, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, kdaSouthLane, 9.4, 0.0212, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, kdaNorthLane, 9.2, 0.0211, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, slipSEtoKDA, 8.2, 0.0210, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, slipKDAtoNW, 7.8, 0.0209, bank.asphalt, PITCH_UV_SCALE);
  addRoadRibbon(staticG, localStreetENE, 6.8, 0.0208, bank.asphalt, PITCH_UV_SCALE);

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
          scaleXZ: 1.12, swayAmp: 0.016, castShadow: false, maxDist: 145,
        });
        if ((k % 3) === 1) {
          tripoFoliage.add('./assets/kda_median_ixora_bush.glb', px + (r() - 0.5) * 0.12, 0.24, pz + (r() - 0.5) * 0.12, 0.68 + r() * 0.16, r() * Math.PI * 2, {
            scaleXZ: 0.94, swayAmp: 0.020, castShadow: false, maxDist: 120,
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
            scaleXZ: 0.85, swayAmp: 0.015, castShadow: false, maxDist: 85,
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

  // Walkable Raised Footpaths (0.16m) with Black-and-Yellow Curbs along all approaches
  const seWalkPts = [[-628, -238], [-644, -248], [-670, -264], [-686, -276], [-699, -283.5]];
  addSidewalkAlongPolyline(staticG, bank, phys, seWalkPts, 7.0, 1, { walkWidth: 1.95, curbMat: bank.curbBlackYellow });
  addSidewalkAlongPolyline(staticG, bank, phys, seWalkPts, 7.0, -1, { walkWidth: 1.95, curbMat: bank.curbBlackYellow });

  const nwWalkPts = [[-726.5, -315.5], [-742.2, -337.3], [-756.6, -353.9], [-784.0, -393.0]];
  addSidewalkAlongPolyline(staticG, bank, phys, nwWalkPts, 6.1, 1, { walkWidth: 1.85, curbMat: bank.curbBlackYellow });
  addSidewalkAlongPolyline(staticG, bank, phys, nwWalkPts, 6.1, -1, { walkWidth: 1.85, curbMat: bank.curbBlackYellow });

  const kdaSouthWalkPts = [[-726.0, -275.5], [-735.8, -277.2], [-766.8, -273.0], [-801.0, -274.8], [-842.0, -285.0]];
  addSidewalkAlongPolyline(staticG, bank, phys, kdaSouthWalkPts, 4.6, 1, { walkWidth: 2.35, curbMat: bank.curbBlackWhite });

  const kdaNorthWalkPts = [[-742.8, -289.1], [-770.4, -283.7], [-802.5, -284.5], [-842.0, -292.5]];
  addSidewalkAlongPolyline(staticG, bank, phys, kdaNorthWalkPts, 4.5, -1, { walkWidth: 2.35, curbMat: bank.curbBlackYellow });

  for (const [bx, bz, byaw] of [
    [-762, -267.4, Math.PI],
    [-792, -267.2, Math.PI],
    [-772, -289.6, 0],
    [-802, -290.2, 0],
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

  // SE Khan Jahan Ali Road Raised Center Divider + Median Signs (matches Camera C!)
  const seDivStart = [-695.5, -280.2];
  const seDivEnd = [-642.0, -247.5];
  const seDx = seDivEnd[0] - seDivStart[0];
  const seDz = seDivEnd[1] - seDivStart[1];
  const seLen = Math.hypot(seDx, seDz);
  const seYaw = Math.atan2(seDx, seDz);
  const seMx = (seDivStart[0] + seDivEnd[0]) * 0.5;
  const seMz = (seDivStart[1] + seDivEnd[1]) * 0.5;
  addRotBox(staticG, [1.22, 0.28, seLen], [seMx, 0.14, seMz], bank.curbBlackYellow, seYaw);
  addRotBox(staticG, [0.76, 0.34, seLen - 0.8], [seMx, 0.17, seMz], bank.grassTurf, seYaw);
  phys.addOBB(seMx, seMz, 1.22, seLen, seYaw, 0.45);
  addDoubleArmLamp(staticG, dynamicG, bank, seDivStart[0] + seDx * 0.28, seDivStart[1] + seDz * 0.28, seYaw);
  addDoubleArmLamp(staticG, dynamicG, bank, seDivStart[0] + seDx * 0.70, seDivStart[1] + seDz * 0.70, seYaw);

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
  // Authentic photo-matched blue-green/turquoise shell with golden-yellow & orange accents (U01, S10, S11!)
  const C_TURQ = [0.22, 0.72, 0.68];
  const C_MINT = [0.36, 0.80, 0.66];
  const C_TEAL = [0.12, 0.56, 0.64];
  const C_BLUE = [0.12, 0.34, 0.66];
  const C_DEEPBLUE = [0.07, 0.18, 0.42];
  const C_YELLOW = [0.92, 0.86, 0.24];
  const C_ORANGE = [0.94, 0.44, 0.14];

  const v = (bx, by, bz) => new THREE.Vector3(bx, bz, -by);
  const prawnGeos = [];
  const whiskerGeos = [];
  const eyeGeos = [];
  const rotMat = new THREE.Matrix4().makeRotationY(rotYAngle);

  const pushPrawn = (g) => {
    g.applyMatrix4(rotMat);
    prawnGeos.push(g);
  };

  // 1) 6 Bulging Segmented Abdomen Rings (curving inward at base just like S11!)
  const abdPts = [
    v(0.95, 0, 1.24),
    v(1.26, 0, 1.42),
    v(1.56, 0, 1.68),
    v(1.80, 0, 1.98),
    v(1.94, 0, 2.30),
    v(2.00, 0, 2.64),
  ];
  const abdRad = [
    [0.15, 0.17],
    [0.25, 0.28],
    [0.32, 0.36],
    [0.37, 0.42],
    [0.39, 0.44],
    [0.40, 0.45],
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
    segPts.push(p0.clone());
    segRad.push([r0[0] * 0.88, r0[1] * 0.88]);
    segCol.push(c0);

    segPts.push(p0.clone().lerp(p1, 0.52));
    segRad.push([(r0[0] + r1[0]) * 0.56, (r0[1] + r1[1]) * 0.56]);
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

  // 3) Golden-Orange Rostrum Horn
  pushPrawn(buildVertexColoredTube(
    [v(1.48, 0, 3.86), v(1.36, 0, 4.22), v(1.22, 0, 4.58), v(1.06, 0, 4.92)],
    [0.13, 0.085, 0.048, 0.016],
    [C_YELLOW, C_ORANGE, C_ORANGE, C_ORANGE],
    10,
  ));

  // 4) Antennal Scales, Glossy Stalked Eyes & Sweeping Whiskers
  for (const sy of [-1, 1]) {
    pushPrawn(buildVertexColoredTube(
      [v(1.46, sy * 0.14, 3.84), v(1.32, sy * 0.26, 4.14), v(1.22, sy * 0.30, 4.40)],
      [[0.06, 0.03], [0.07, 0.025], [0.02, 0.01]],
      [C_TEAL, C_BLUE, C_ORANGE],
      8,
    ));

    const eyeSphere = new THREE.SphereGeometry(0.070, 10, 8);
    const ep = v(1.48, sy * 0.22, 3.94);
    eyeSphere.translate(ep.x, ep.y, ep.z);
    eyeSphere.applyMatrix4(rotMat);
    eyeGeos.push(eyeSphere.index ? eyeSphere.toNonIndexed() : eyeSphere);

    const wCurve = new THREE.CatmullRomCurve3([
      v(1.44, sy * 0.18, 3.90),
      v(1.24, sy * 0.62, 4.44),
      v(1.42, sy * 1.12, 4.60),
      v(1.86, sy * 1.38, 4.18),
    ]);
    const wGeo = new THREE.TubeGeometry(wCurve, 14, 0.015, 5, false);
    wGeo.applyMatrix4(rotMat);
    whiskerGeos.push(wGeo.index ? wGeo.toNonIndexed() : wGeo);
  }

  // 5) 5-Blade Inward-Curving Tail Fan
  for (let b = -2; b <= 2; b++) {
    const spread = b * 0.15;
    pushPrawn(buildVertexColoredTube(
      [v(0.96, spread * 0.3, 1.26), v(0.76, spread * 1.0, 1.12), v(0.56, spread * 1.55, 0.96)],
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
          new THREE.Vector3(pBase.x - 0.36, pBase.y - 0.14, pBase.z + sy * 0.30),
          new THREE.Vector3(pBase.x - 0.50, pBase.y - 0.26, pBase.z + sy * 0.34),
        ],
        [0.045, 0.036, 0.014],
        [C_YELLOW, C_TEAL, C_BLUE],
        6,
      ));
    }
  }

  // 7) Deep-Blue Cheliped Arms & Walking Legs gripping the central billboard mast
  for (const sy of [-1, 1]) {
    pushPrawn(buildVertexColoredTube(
      [v(1.66, sy * 0.28, 3.22), v(1.18, sy * 0.52, 3.58), v(0.68, sy * 0.42, 3.94), v(0.30, sy * 0.22, 4.20)],
      [0.078, 0.070, 0.084, 0.046],
      [C_TEAL, C_BLUE, C_DEEPBLUE, C_DEEPBLUE],
      8,
    ));
    pushPrawn(buildVertexColoredTube(
      [v(0.48, sy * 0.30, 4.08), v(0.24, sy * 0.14, 4.32)],
      [0.038, 0.016],
      [C_DEEPBLUE, C_ORANGE],
      6,
    ));
    for (let l = 0; l < 3; l++) {
      const zOff = 2.66 + l * 0.32;
      pushPrawn(buildVertexColoredTube(
        [v(1.76 - l * 0.08, sy * 0.32, zOff), v(1.12, sy * 0.56, zOff + 0.12), v(0.56, sy * 0.34, zOff - 0.16), v(0.26, sy * 0.18, zOff - 0.32)],
        [0.048, 0.038, 0.030, 0.016],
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

  // Outer raised black-and-yellow striped curb ring (24 alternating segments for ultra-crisp stripes!)
  const curbSegs = 28;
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
      brickGeos.push(colorizeGeometry(br, [0.80 + v, 0.64 + v * 0.8, 0.42 + v * 0.5]));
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

  // White-Tiled Center Cylindrical Pedestal + 3 Individual Square/Octagonal White-Tiled Plinths (S09, S11!)
  const centerPed = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.60, 0.94, 16), bank.tiledPed);
  centerPed.position.y = 0.72;
  centerPed.castShadow = true;
  centerPed.receiveShadow = true;
  mon.add(centerPed);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.04, 0.84), bank.tiledPed);
    ped.position.set(Math.cos(a) * 1.44, 0.78, Math.sin(a) * 1.44);
    ped.rotation.y = -a;
    ped.castShadow = true;
    ped.receiveShadow = true;
    mon.add(ped);

    const { prawnGeos, whiskerGeos, eyeGeos } = buildSingleGoldaPrawnGeometries(-a);
    allPrawnGeos.push(...prawnGeos);
    allWhiskerGeos.push(...whiskerGeos);
    allEyeGeos.push(...eyeGeos);
  }

  // FULL CENTRAL BILLBOARD MAST + STEEL CLIMBING RUNGS (U01!) + TRIANGULAR 3-SIDED BILLBOARD BRACING
  const mastH = 10.6;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, mastH, 16), bank.galvanizedPole);
  pole.position.y = 0.95 + mastH * 0.5;
  pole.castShadow = true;
  mon.add(pole);
  // Welded steel climbing rungs up the central mast (visible clearly in U01!)
  for (let ry = 2.0; ry <= 6.0; ry += 0.55) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.14), bank.steelDark);
    rung.position.set(-0.28, ry, 0);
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
  addMerged(chromeGeos, bank.stainlessChrome, true, true);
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
    const jet = new THREE.Mesh(new THREE.TubeGeometry(jetCurve, 12, 0.036, 5, false), bank.sprayJet);
    mon.add(jet);
    fountainJets.push({ mesh: jet, phase: i * 0.55 });
  }

  return fountainJets;
}

/* ============================================================================
 * 4. KDA NORTH 1-STORY SHOP STRIP WEST OF HOTEL ROYAL HERLAN (Exact Photo S03 & B07!)
 * Sloped Dark-Green Corrugated Tin Roof over UCB 24/7 ATM (with 2 stacked split ACs!) ->
 * Khadija Link Multi-Brand Mobile Shop (vivo | oppo | realme | TECNO | SAMSUNG | Apple)
 * ========================================================================== */
function buildKdaNorthRoyalCornerStrip(staticG, dynamicG, bank, phys) {
  const cx = -773.2;
  const cz = -293.8;
  const rotY = 0.14;
  const W = 12.6;
  const D = 5.8;
  const H = 3.85;

  phys.addOBB(cx, cz, W, D, rotY, H + 1.5);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  box(g, [W + 1.4, 0.16, D + 1.4], [0, 0.08, 0.4], bank.footpath, { castShadow: false, uvScale: 1.8 });
  box(g, [W, H, D], [0, H * 0.5, 0], bank.darkConcrete, { uvScale: 2.2 });
  // Characteristic sloped green corrugated sheet metal roof seen in Drone B06, B07 & S03!
  const greenRoof = box(g, [W + 0.6, 0.10, D + 1.6], [0, H + 0.22, 0.45], bank.trussGreen);
  greenRoof.rotation.x = 0.14;

  // East Bay (x = +3.3, right beside HERLAN!): UCB 24/7 ATM Booth in dark navy/charcoal ACP + 2 stacked white split ACs (exact S03!)
  box(g, [4.8, 3.65, 0.30], [3.4, 1.825, D * 0.5 + 0.04], bank.blackGranite);
  box(dg, [2.6, 2.35, 0.12], [3.1, 1.32, D * 0.5 + 0.20], bank.dispAtm, { castShadow: false });
  box(g, [0.74, 0.48, 0.30], [4.4, 3.92, D * 0.5 - 0.10], bank.acBox);
  box(g, [0.74, 0.48, 0.30], [4.4, 4.46, D * 0.5 - 0.10], bank.acBox);
  addSignBox(
    dg,
    bank,
    { title: 'UCB   বিকাশ / এটিএম', subtitle: 'UNITED COMMERCIAL BANK · 24/7 ATM', bg: '#111827', fg: '#f8fafc', accent: '#dc2626', border: '#334155', width: 448, height: 120, align: 'center' },
    [3.4, 3.12, D * 0.5 + 0.24],
    0,
    4.65,
    0.76,
  );

  // West Bay (x = -2.5): Khadija Link Smartphone Shop (vivo | oppo | realme | SAMSUNG) with galvanized shutters (exact S03!)
  box(g, [3.3, 2.45, 0.12], [-0.8, 1.32, D * 0.5 + 0.05], bank.shutter);
  box(dg, [3.5, 2.45, 0.12], [-4.35, 1.32, D * 0.5 + 0.05], bank.dispTelecom, { castShadow: false });
  addSignBox(
    dg,
    bank,
    { title: 'vivo  |  oppo  |  realme  |  SAMSUNG', subtitle: 'KHADIJA LINK · AUTHORIZED SMARTPHONE ZONE', bg: '#0f172a', fg: '#38bdf8', accent: '#22c55e', border: '#334155', width: 576, height: 128, align: 'center' },
    [-2.55, 3.12, D * 0.5 + 0.22],
    0,
    7.1,
    0.82,
  );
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
 * Exact 1:1 Match to Photo S08 (p5_xref44.jpeg) & B03 (p5_xref38.jpeg)!
 * Ground-level: SAMSUNG (matte black ACP) -> EBL 365 -> DBBL ATM -> Xiaomi Mi
 * Above on exposed steel lattice scaffolding: 4-story Shah Cement Padma Bridge Ad!
 * ========================================================================== */
function buildCastleAdjacentShopRow(staticG, dynamicG, bank, phys) {
  const cx = -726.8;
  const cz = -259.2;
  const rotY = Math.PI - 0.16;
  const W = 18.4;
  const D = 9.6;
  const H = 4.05; // Authentic 1-story showroom row (exact S08 & B03!)

  phys.addOBB(cx, cz, W, D, rotY, H + 12);

  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  staticG.add(g);

  const dg = new THREE.Group();
  dg.position.set(cx, 0, cz);
  dg.rotation.y = rotY;
  dynamicG.add(dg);

  box(g, [W + 1.0, 0.16, D + 1.8], [0, 0.08, 0.5], bank.footpath, { castShadow: false, uvScale: 2.0 });
  box(g, [W, H, D], [0, H * 0.5, 0], bank.concrete, { uvScale: 2.4 });
  box(g, [W + 0.3, 0.22, D + 0.3], [0, H + 0.11, 0], bank.darkConcrete);

  // 4 Exact Ground-Floor Bays from Photo S08 (left-to-right facing building = East-to-West = local -X to +X):
  // 1) SAMSUNG (wide sleek matte-black ACP fascia + white glowing letters + clear glass showroom!)
  box(g, [6.8, 1.15, 0.28], [-5.6, 3.42, D * 0.5 + 0.08], bank.blackGranite);
  box(dg, [6.4, 2.65, 0.12], [-5.6, 1.42, D * 0.5 + 0.04], bank.dispElec, { castShadow: false });
  addSignBox(
    dg,
    bank,
    { title: 'SAMSUNG', subtitle: 'স্যামসাং স্মার্টফোন গ্যালারি', bg: '#0f1319', fg: '#ffffff', accent: '#94a3b8', border: '#1e293b', width: 512, height: 112, align: 'center' },
    [-5.6, 3.42, D * 0.5 + 0.24],
    0,
    6.6,
    0.92,
  );
  // 2) EBL 365 (olive/lime-green ATM booth — exact S08!)
  box(dg, [3.2, 2.55, 0.12], [-0.3, 1.38, D * 0.5 + 0.04], bank.dispAtm, { castShadow: false });
  addSignBox(
    dg,
    bank,
    { title: 'EBL 365', subtitle: 'EASTERN BANK ATM', bg: '#65a30d', fg: '#0f172a', accent: '#fef08a', border: '#4d7c0f', width: 320, height: 112, align: 'center' },
    [-0.3, 3.40, D * 0.5 + 0.20],
    0,
    3.3,
    0.88,
  );
  // 3) DBBL ATM (blue ATM booth — exact S08!)
  box(dg, [3.4, 2.55, 0.12], [3.3, 1.38, D * 0.5 + 0.04], bank.dispAtm, { castShadow: false });
  addSignBox(
    dg,
    bank,
    { title: 'এটিএম  ATM', subtitle: 'DUTCH-BANGLA BANK', bg: '#1d4ed8', fg: '#ffffff', accent: '#93c5fd', border: '#1e3a8a', width: 320, height: 112, align: 'center' },
    [3.3, 3.40, D * 0.5 + 0.20],
    0,
    3.4,
    0.88,
  );
  // 4) Xiaomi Mi Store (orange fascia on far right — exact S08!)
  box(dg, [3.8, 2.55, 0.12], [7.15, 1.38, D * 0.5 + 0.04], bank.dispTelecom, { castShadow: false });
  addSignBox(
    dg,
    bank,
    { title: 'শাওমি  |  Mi', subtitle: 'AUTHORIZED STORE', bg: '#ea580c', fg: '#ffffff', accent: '#fed7aa', border: '#9a3412', width: 320, height: 112, align: 'center' },
    [7.15, 3.40, D * 0.5 + 0.20],
    0,
    3.85,
    0.88,
  );

  // MASSIVE 4-STORY EXPOSED STEEL-SCAFFOLDING COMMERCIAL BILLBOARD ("শাহ্ সিমেন্ট — পদ্মায় স্বপ্নের যোগাযোগ", Exact S08!)
  const bbW = 16.4;
  const bbH = 9.2;
  const bbCenterY = H + 1.45 + bbH * 0.5; // Visible 1.45m open steel lattice gap between shop roof & billboard bottom (exact S08!)
  const bbZ = D * 0.5 - 0.55;
  for (const px of [-6.8, -2.2, 2.2, 6.8]) {
    cylinder(g, 0.11, 0.13, bbH + 1.6, [px, H + (bbH + 1.6) * 0.5, bbZ], bank.steelDark, 6);
    rodBetween(g, [px, H + 0.1, bbZ - 4.2], [px, H + bbH + 0.8, bbZ], 0.075, bank.steelDark, 5);
    rodBetween(g, [px, H + 0.1, bbZ - 4.2], [px, H + bbH * 0.5, bbZ], 0.06, bank.steelDark, 5);
  }
  for (const hy of [H + 1.45, H + 5.8, H + bbH + 1.35]) {
    rodBetween(g, [-bbW * 0.5, hy, bbZ - 0.1], [bbW * 0.5, hy, bbZ - 0.1], 0.065, bank.steelDark, 5);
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
  // Top billboard floodlight arms
  for (let lx = -6.0; lx <= 6.1; lx += 3.0) {
    box(g, [0.06, 0.06, 0.85], [lx, bbCenterY + bbH * 0.5 + 0.14, bbZ + 0.42], bank.steelDark);
    box(dg, [0.28, 0.09, 0.16], [lx, bbCenterY + bbH * 0.5 + 0.10, bbZ + 0.82], bank.lampGlow);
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

  box(g, [W + 0.6, 0.16, D + 1.4], [0, 0.08, 0.45], bank.footpath, { castShadow: false, uvScale: 2.0 });
  // Weathered older 2-story Khulna masonry building matching G01!
  box(g, [W, H, D], [0, H * 0.5, 0], bank.concrete, { uvScale: 3.0 });

  // Open dairy entrance + aluminum-framed glass sweet case on right (exact G01!)
  box(dg, [5.4, 2.35, 0.14], [0, 1.25, D * 0.5 + 0.08], bank.dispSweets, { castShadow: false });
  box(g, [2.4, 1.35, 0.78], [1.4, 0.72, D * 0.5 + 0.46], bank.glassLobby);
  box(g, [2.48, 0.06, 0.84], [1.4, 1.42, D * 0.5 + 0.46], bank.aluminum);

  // Rusted slanted corrugated tin awning across frontage (exact G01!)
  const awning = addRotBox(g, [W - 0.2, 0.08, 1.95], [0, 2.78, D * 0.5 + 0.86], bank.corrugatedTin, 0);
  awning.rotation.x = 0.22;

  box(g, [4.6, 2.45, 0.12], [-5.6, 1.32, D * 0.5 + 0.05], bank.shutter);
  box(g, [4.6, 2.45, 0.12], [5.6, 1.32, D * 0.5 + 0.05], bank.shutter);

  // Weathered aged-ochre/yellow Bengali Signboard: আদি যাদব ঘোষ ডেইরী (exact G01!)
  addSignBox(
    dg,
    bank,
    {
      title: 'আদি যাদব ঘোষ ডেইরী',
      subtitle: 'ঘি · দধি · মাওয়া · টক দই · ৫৪ খান জাহান আলী রোড, খুলনা',
      bg: '#dfb15b',
      fg: '#334155',
      accent: '#7c2d12',
      border: '#78350f',
      width: 576,
      height: 176,
      align: 'center',
    },
    [0, 3.92, D * 0.5 + 0.24],
    0,
    6.4,
    1.52,
  );
  // Flanking signs from G01: red "মাহা পরিবহন" (left) & yellow/white "গোল্ডেন লাইফ" (right)
  addSignBox(
    dg,
    bank,
    { title: 'মাহা পরিবহন', subtitle: 'খুলনা — ঢাকা · এসি/নন-এসি', bg: '#991b1b', fg: '#ffffff', accent: '#fde047', width: 384, height: 148, align: 'center' },
    [-5.6, 3.78, D * 0.5 + 0.22],
    0,
    4.4,
    1.18,
  );
  addSignBox(
    dg,
    bank,
    { title: 'গোল্ডেন লাইফ', subtitle: 'খুলনা-ঢাকা-সায়েদাবাদ-গুলিস্তান', bg: '#eab308', fg: '#1e293b', accent: '#0f172a', width: 384, height: 148, align: 'center' },
    [5.6, 3.88, D * 0.5 + 0.22],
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
  tex.anisotropy = 4;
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

  box(g, [W + 1.2, 0.16, D + 2.8], [0, 0.08, 1.0], bank.footpath, { castShadow: false, uvScale: 2.0 });
  box(g, [W, totalH, D], [0, totalH * 0.5, 0], bank.concrete, { uvScale: 3.2 });
  box(g, [W + 0.35, 0.22, D + 0.35], [0, gfH, 0], bank.darkConcrete);
  box(g, [W + 0.35, 0.55, D + 0.35], [0, totalH + 0.27, 0], bank.darkConcrete);

  // Corrugated steel passenger sun-canopy along the ticket bays
  const canMesh = box(g, [W + 0.4, 0.09, 2.05], [0, 2.96, D * 0.5 + 0.92], bank.corrugatedTin);
  canMesh.rotation.x = 0.14;

  const rnd = seeded(955);
  for (let i = 0; i < counters.length; i++) {
    const cx = -W * 0.5 + (i + 0.5) * bayW;
    const cInfo = counters[i];

    box(g, [0.38, gfH, 0.45], [cx - bayW * 0.5, gfH * 0.5, D * 0.5 - 0.15], bank.darkConcrete);
    cylinder(g, 0.06, 0.07, 2.85, [cx - bayW * 0.5 + 0.2, 1.42, D * 0.5 + 1.72], bank.steelDark, 6);

    // Alternating open glazed ticket counter & half-rolled galvanized shutter
    box(dg, [bayW - 0.95, 2.42, 0.12], [cx, 1.35, D * 0.5 - 0.25], bank.dispBus, { castShadow: false });
    box(g, [2.2, 0.07, 0.38], [cx, 0.45, D * 0.5 + 0.85], bank.steelDark);

    const bTex = makeBusCounterBannerTexture(cInfo);
    const bMat = new THREE.MeshStandardMaterial({
      map: bTex,
      emissive: 0xfff8e8,
      emissiveMap: bTex,
      emissiveIntensity: 0.10,
      roughness: 0.38,
      side: THREE.DoubleSide,
    });
    bank.emissiveList.push({ mat: bMat, day: 0.08, night: 1.42 });
    const bannerGrp = new THREE.Group();
    bannerGrp.position.set(cx, 3.56, D * 0.5 + 0.28);
    bannerGrp.add(new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.16, 1.18, 0.10), bank.steelDark));
    bannerGrp.add(new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.22, 1.12, 0.12), bMat));
    dg.add(bannerGrp);

    // 2nd floor recessed aluminum sliding windows with curtains & AC units (zero flat beige boxes!)
    const lit = rnd() > 0.55;
    box(lit ? dg : g, [2.85, 1.48, 0.12], [cx, gfH + 1.62, D * 0.5 + 0.02], lit ? bank.windowRealLit : bank.windowRealUnlit, { castShadow: false });
    box(g, [3.15, 0.10, 0.38], [cx, gfH + 2.44, D * 0.5 + 0.18], bank.darkConcrete);
    if (i % 2 === 0) {
      box(g, [0.68, 0.46, 0.28], [cx + 1.95, gfH + 1.85, D * 0.5 + 0.16], bank.acBox);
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

  box(g, [w + 0.6, 0.16, d + 1.4], [0, 0.08, 0.45], bank.footpath, { castShadow: false, uvScale: 2.0 });
  box(g, [w + 0.14, 0.36, d + 0.14], [0, 0.18, 0], bank.darkConcrete);

  // Ground-floor recessed commercial bays with galvanized shutters & corrugated tin sun-awnings
  box(g, [w, gfH, d - 0.4], [0, gfH * 0.5, -0.2], wallMat, { uvScale: 2.8 });
  const bays = Math.max(3, Math.floor(w / 4.0));
  const bayW = w / bays;
  for (let i = 0; i <= bays; i++) {
    const bx = -w * 0.5 + i * bayW;
    box(g, [0.36, gfH, 0.42], [bx, gfH * 0.5, d * 0.5 - 0.2], bank.darkConcrete);
  }
  for (let b = 0; b < bays; b++) {
    const bx = -w * 0.5 + (b + 0.5) * bayW;
    const isShutter = (b === 0 || b === bays - 1) && rnd() > 0.38;
    box(isShutter ? g : dg, [bayW - 0.52, 2.48, 0.10], [bx, 1.38, d * 0.5 - 0.32], isShutter ? bank.shutter : shopMat, { castShadow: false });
    const awn = box(g, [bayW - 0.24, 0.08, 0.95], [bx, 2.78, d * 0.5 + 0.24], bank.corrugatedTin);
    awn.rotation.x = 0.15;
  }

  // Upper residential/office floors with realistic curtained aluminum windows, chajja lintels & recessed balconies
  box(g, [w, totalH - gfH, d], [0, gfH + (totalH - gfH) * 0.5, 0], wallMat, { uvScale: 3.2 });
  box(g, [w + 0.28, 0.20, d + 0.28], [0, gfH, 0], trimMat);

  for (let f = 1; f < floors; f++) {
    const fy = gfH + (f - 1) * flH;
    box(g, [w + 0.22, 0.16, d + 0.22], [0, fy + flH, 0], trimMat);
    for (let b = 0; b < bays; b++) {
      const bx = -w * 0.5 + (b + 0.5) * bayW;
      const lit = rnd() > 0.62;
      const winM = lit ? bank.windowRealLit : bank.windowRealUnlit;
      box(lit ? dg : g, [bayW * 0.58, 1.48, 0.12], [bx, fy + 1.48, d * 0.5 + 0.02], winM, { castShadow: false });

      if (b === 1 || (bays >= 4 && b === bays - 2)) {
        // Projecting balcony slab + dark iron grille railing (authentic Khulna apartment look!)
        box(g, [bayW * 0.76, 0.14, 0.78], [bx, fy + 0.10, d * 0.5 + 0.38], trimMat);
        box(g, [bayW * 0.76, 0.32, 0.10], [bx, fy + 0.32, d * 0.5 + 0.74], accentMat);
        rodBetween(g, [bx - bayW * 0.36, fy + 0.88, d * 0.5 + 0.74], [bx + bayW * 0.36, fy + 0.88, d * 0.5 + 0.74], 0.02, bank.steelDark, 4);
      } else {
        // Concrete chajja window sunshade + optional split AC unit
        box(g, [bayW * 0.68, 0.10, 0.42], [bx, fy + 2.30, d * 0.5 + 0.18], bank.darkConcrete);
        if (rnd() > 0.48) {
          box(g, [0.68, 0.46, 0.28], [bx + bayW * 0.22, fy + 0.52, d * 0.5 + 0.16], bank.acBox);
        }
      }
      box(g, [bayW * 0.52, 1.42, 0.10], [bx, fy + 1.48, -d * 0.5 - 0.02], bank.windowRealUnlit, { castShadow: false });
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
      { title: signTitle, subtitle: signSub, bg: signBg, fg: signFg, accent: signAccent, width: 576 },
      [0, 3.36, d * 0.5 + 0.18],
      0,
      Math.min(w - 1.2, 10.6),
      0.96,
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

  // 8C) Modern 8-Story Cream & Sage-Green Frontier / Diagnostic High-Rise NW of Hotel Royal (Matches Drone B06 & B07!)
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -755.5,
    cz: -343.2,
    rotY: Math.PI * 0.66,
    w: 14.8,
    d: 10.6,
    floors: 8,
    wallMat: bank.royalCream,
    trimMat: bank.concrete,
    accentMat: bank.sageWall,
    shopMat: bank.dispHosp,
    signTitle: 'ফ্রন্টিয়ার টাওয়ার · ফাতেমা ডায়াগনস্টিক সেন্টার',
    signSub: 'FRONTIER · KHAN JAHAN ALI ROAD',
    signBg: '#1e293b',
    seed: 649,
  });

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
    cx: -685.5,
    cz: -251.5,
    rotY: seAngle - Math.PI * 0.5,
    w: 16.5,
    d: 10.8,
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
    wallMat: bank.modernWhite,
    trimMat: bank.marbleWhite,
    accentMat: bank.hospitalBlue,
    awningMat: bank.awningBlue,
    shopMat: bank.dispAtm,
    signTitle: 'ইসলামী ব্যাংক এজেন্ট · প্রিন্টিং প্রেস · স্টেশনারি',
    signSub: 'KHAN JAHAN ALI ROAD EAST · KHULNA',
    signBg: '#0f172a',
    seed: 467,
  });

  // --- NW KHAN JAHAN ALI ROAD (East side: Rajdhani Fabrics Khulna from Camera B + Fatima Hospital + Shantidham Plaza) ---
  // Rajdhani Fabrics Khulna (on left when approaching from Camera B, opposite Royal's side wall — white/red bilingual fascia!)
  buildRoyalCornerBuilding(staticG, dynamicG, bank, phys, {
    cx: -721.0,
    cz: -333.5,
    rotY: -Math.PI * 0.36,
    w: 21.0,
    d: 11.8,
    floors: 5,
    wallMat: bank.modernWhite,
    trimMat: bank.marbleWhite,
    accentMat: bank.awningRed,
    awningMat: bank.awningRed,
    shopMat: bank.dispFabrics,
    signTitle: 'রাজধানী ফেব্রিক্স খুলনা · RAJDHANI FABRICS',
    signSub: 'KHAN JAHAN ALI ROAD · OPPOSITE HOTEL ROYAL',
    signBg: '#ffffff',
    signFg: '#b91c1c',
    signAccent: '#1e293b',
    secondSign: { title: 'RAJDHANI FABRICS KHULNA', subtitle: 'রাজধানী ফেব্রিক্স · রয়্যাল মোড়', bg: '#b91c1c', fg: '#ffffff', accent: '#fef08a' },
    seed: 607,
  });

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

  // 11) Roadside Utility Poles + Overhead Wires (matches S06 backdrop!) + Bengali Posters
  const poleSpots = [
    [-703.5, -274.5, 0.5],
    [-684.0, -288.0, 2.5],
    [-732.0, -308.0, -0.8],
    [-752.0, -290.5, 1.5],
    [-754.0, -267.5, -1.5],
    [-796.0, -268.2, -1.5],
  ];
  for (let i = 0; i < poleSpots.length; i++) {
    const [px, pz, pyaw] = poleSpots[i];
    cylinder(staticG, 0.10, 0.15, 8.8, [px, 4.4, pz], bank.concrete, 8);
    phys.addCircle(px, pz, 0.22, 8.8);
    decorateCorridorPole(dynamicG, px, pz, pyaw, 910 + i);
  }
  // Overhead hanging Bangladeshi power/cable wires spanning perimeter poles (S06)
  const wirePairs = [[0, 1], [2, 3], [4, 5]];
  for (const [ia, ib] of wirePairs) {
    const [ax, az] = poleSpots[ia];
    const [bx, bz] = poleSpots[ib];
    for (const wy of [7.6, 8.15]) {
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      rodBetween(staticG, [ax, wy, az], [mx, wy - 0.55, mz], 0.016, bank.wireBlack, 4);
      rodBetween(staticG, [mx, wy - 0.55, mz], [bx, wy, bz], 0.016, bank.wireBlack, 4);
    }
  }

  // Zero fake placeholder vehicles — player spawns authentic GLB vehicles anywhere via [P] phone menu!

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

  // Selective Night-Only Street Floodlights (12-LED High Mast + Chingri Chattar — zero GPU cost in daytime or Low Smooth!)
  let currentNightFactor = 0;
  const highMastNightLight = new THREE.PointLight(0xfff1d6, 0, 58, 1.35);
  highMastNightLight.position.set(-737.6, 15.6, -300.2);
  highMastNightLight.visible = false;
  root.add(highMastNightLight);

  const chingriNightLight = new THREE.PointLight(0xdff8ff, 0, 34, 1.45);
  chingriNightLight.position.set(-720.0, 4.6, -289.0);
  chingriNightLight.visible = false;
  root.add(chingriNightLight);

  function syncRoyalNightLights() {
    const active = currentNightFactor > 0.06 && currentQuality !== 'low' && !currentSoftwareFast;
    highMastNightLight.visible = active;
    chingriNightLight.visible = active;
    if (active) {
      highMastNightLight.intensity = currentNightFactor * 3.2;
      chingriNightLight.intensity = currentNightFactor * 2.1;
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
      const isUltra = q === 'ultra';
      const dist = isLow ? 235 : (isMed ? 275 : (isUltra ? 335 : 295));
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
      const want = dx * dx + dz * dz <= maxDistSq;
      if (root.visible !== want) root.visible = want;
      if (want) {
        hotelRoyal.syncInteriorVisibility(playerPos);
        castleSalam.syncInteriorVisibility(playerPos);
        tripoFoliage.syncVisibility(playerPos);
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
