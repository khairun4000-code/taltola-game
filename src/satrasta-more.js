import * as THREE from 'three';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
import { attachDerivedPBRMaps, applyFoliageWindShader } from './aaa-shaders.js';
import { decorateCorridorPole } from './khulna-street-props.js';
import { buildCNGAuto, buildEasybike, buildSedanCar } from './khulna-vehicles.js';

/**
 * SATRASTA MORE (খুলনা সাতরাস্তার মোড় · 7 Rasta More & KDA Avenue N7) — MAY-2024 PHOTOREALISTIC AAA EDITION
 * World Center: (-920.0, -292.0) | Seamlessly connected East along KDA Avenue to Royal More (-716.8, -291.8)
 *
 * Ground-Truth May-2024 Highlights (Zero Guessing — Verified against May-2024 Street View & Z21 Satellite):
 *  1. Real Tripo 3D Matte-Black Sculpted Leafless Banyan Monument (`./assets/satrasta_banyan_monument.glb`)
 *     on its authentic 3.58m weathered red-brick & concrete circular island + 10.8m utility pole & radial wires.
 *  2. 6 Weathered Yellow Truncated-Pyramid Concrete Police Divider Blocks ("পুলিশকে সহায়তা করুন · BUILD SAFE BE SAFE").
 *  3. Authentic East KDA Median Nose: Curved Steel U-Bumper + Stainless-Steel-Railed Black Granite Memorial Stele
 *     + White-and-Blue Ceramic-Tiled Square Seating Platform under a shady Bakul Tree + Orange Banglalink Median Boards.
 *  4. Smooth Catmull-Rom Subdivided Bitumen Asphalt Roads (y = 0.0211) with Tire-Polished Specular Wheel Tracks,
 *     Highway Chevron Gore Markings, Zebra Crosswalks & Red-Brick / Checkered Concrete Footpaths.
 *  5. Authentic May-2024 Storefronts & Enterable Viral Restaurants:
 *     - কাচ্চি ঘর (Kacchi Ghor) & পদ্মা ব্যাংক (4F red-brick & matte-black diagonal-slatted GF, Areca palms, 7 ACs, walk-in Mughlai hall)
 *     - নূর কাচ্চি হাউজ · ব্রাইট ডায়াগনস্টিক এন্ড কনসালটেশন সেন্টার · মা ফার্মেসী + মীম বিভাগীয় স্টোর + Parked Ambulance
 *     - বেঙ্গল এন্ড কোং (Bengal & Co. — Iconic 3F dusty terracotta-rose exposed-RCC-grid corner building)
 *     - স্টার কাবাব এন্ড রেস্টুরেন্ট (Star Kabab & Restaurant + Mojo rooftop sign + Green Line Paribahan — walk-in live grill)
 *     - হানিফ এন্টারপ্রাইজ · JEDDAH EXPRESS · সৌদিয়া পরিবহন (3F dark-glass & exposed-brick building with green shade tarp)
 *     - শামীম হোটেল · Trust Bank | ট্রাস্ট ব্যাংক লিমিটেড · ডিফেন্স ডেন্টাল কেয়ার (4F white corner building — walk-in hotel)
 *     - আল-মদিনা বেকারী · pepsi · সাতরাস্তার ভাইরাল মাল্টা চা ও বিল্লাল ভাইয়ের চায়ের দোকান (2F weathered mint-green corner building)
 *     - গরীব নেওয়াজ ক্লিনিক · মেসার্স শামীম ড্রাগ স্টোর (6F sandstone cantilevered-balcony tower)
 *     - শিমলা প্লাজা · কাচ্চি ভাই (Walkable 5F tower — 3rd & 4th Floor Panoramic Kacchi Bhai Dining Halls) & পূবালী ব্যাংক
 */

export const SATRASTA_MORE_CENTER = { x: -920.0, z: -292.0 };

function seeded(seedVal = 1701) {
  let s = seedVal >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function sampleSpline2D(ctrlPts, subdivisions = 24) {
  if (ctrlPts.length <= 2) return ctrlPts;
  const v3 = ctrlPts.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.35);
  const sampled = curve.getPoints(subdivisions);
  return sampled.map((p) => [p.x, p.z]);
}

function makeWeatheredPlasterTex(baseHex, seedVal = 701, { streakAlpha = 0.13, brickLines = false, slatLines = false } = {}) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < 6400; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const sz = 1.2 + rnd() * 3.4;
    ctx.fillStyle = rnd() > 0.52 ? 'rgba(255,255,255,0.042)' : `rgba(18,16,14,${0.035 + rnd() * 0.06})`;
    ctx.fillRect(x, y, sz, sz);
  }

  // Realistic monsoon dampness & cornice drip stains (eliminates flat cartoon look)
  for (let i = 0; i < 56; i++) {
    const x = rnd() * S;
    const y0 = rnd() * (S * 0.55);
    const h = 44 + rnd() * 180;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h);
    g.addColorStop(0, `rgba(22,24,20,${streakAlpha})`);
    g.addColorStop(1, 'rgba(22,24,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y0, 3 + rnd() * 11, h);
  }

  if (brickLines) {
    ctx.strokeStyle = 'rgba(28,18,14,0.32)';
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
 * Reference-Video Grade Bitumen Asphalt Diffuse + Tire-Wear Specular Roughness Maps.
 * Wheel tracks have lower roughness (~0.44) while shoulder aggregate stays matte (~0.86),
 * creating realistic directional sunlight & headlight sheen along lanes!
 */
function makeBitumenAsphaltMaps(isRoundabout = false) {
  const S = 1024;
  const diffC = document.createElement('canvas');
  diffC.width = S;
  diffC.height = S;
  const dCtx = diffC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = S;
  roughC.height = S;
  const rCtx = roughC.getContext('2d');

  // Authentic sun-baked Bangladeshi stone-matrix bitumen (#646870 sRGB -> realistic ~14% linear albedo, never pitch-black!)
  dCtx.fillStyle = '#646870';
  dCtx.fillRect(0, 0, S, S);
  rCtx.fillStyle = '#dcdcdc'; // ~0.86 matte base
  rCtx.fillRect(0, 0, S, S);

  const rnd = seeded(isRoundabout ? 9041 : 9013);

  // Fine crushed-basalt & sand aggregate grain
  for (let i = 0; i < 26000; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const v = 78 + Math.floor(rnd() * 52);
    const sz = 1.2 + rnd() * 2.2;
    dCtx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.46)`;
    dCtx.fillRect(x, y, sz, sz);
  }

  if (isRoundabout) {
    // Sweeping circular & diagonal tire-wear tracks matching 02_nw_kda_ave_wide.jpg!
    const cx = S * 0.5;
    const cy = S * 0.5;
    for (const [rad, lw, alpha] of [
      [S * 0.16, 26, 0.24],
      [S * 0.23, 34, 0.28],
      [S * 0.31, 30, 0.22],
      [S * 0.39, 24, 0.16],
    ]) {
      dCtx.strokeStyle = `rgba(42,45,50,${alpha})`;
      dCtx.lineWidth = lw;
      dCtx.beginPath();
      dCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      dCtx.stroke();

      rCtx.strokeStyle = '#747474'; // ~0.45 polished tire track
      rCtx.lineWidth = lw * 0.85;
      rCtx.beginPath();
      dCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
      rCtx.stroke();
    }
    // Sweeping KDA through-traffic tire arcs across the junction
    for (let k = -3; k <= 3; k++) {
      dCtx.strokeStyle = 'rgba(40,43,48,0.20)';
      dCtx.lineWidth = 14;
      dCtx.beginPath();
      dCtx.moveTo(0, cy + k * 28 - 40);
      dCtx.quadraticCurveTo(cx, cy + k * 22 + 34, S, cy + k * 26 - 18);
      dCtx.stroke();
    }
  } else {
    // Lane tire-wear bands + realistic warm urban curb dust gradient
    const g = dCtx.createLinearGradient(0, 0, S, 0);
    g.addColorStop(0.00, 'rgba(136,128,114,0.34)'); // authentic Khulna roadside dust edge
    g.addColorStop(0.14, 'rgba(82,86,92,0.10)');
    g.addColorStop(0.27, 'rgba(44,47,53,0.30)');    // left wheel track
    g.addColorStop(0.50, 'rgba(98,102,108,0.08)');
    g.addColorStop(0.73, 'rgba(44,47,53,0.30)');    // right wheel track
    g.addColorStop(0.86, 'rgba(82,86,92,0.10)');
    g.addColorStop(1.00, 'rgba(136,128,114,0.34)');
    dCtx.fillStyle = g;
    dCtx.fillRect(0, 0, S, S);

    const rg = rCtx.createLinearGradient(0, 0, S, 0);
    rg.addColorStop(0.00, '#e6e6e6');
    rg.addColorStop(0.20, '#bcbcbc');
    rg.addColorStop(0.27, '#707070'); // polished wheel path (~0.44)
    rg.addColorStop(0.35, '#b4b4b4');
    rg.addColorStop(0.50, '#d0d0d0');
    rg.addColorStop(0.65, '#b4b4b4');
    rg.addColorStop(0.73, '#707070'); // polished wheel path (~0.44)
    rg.addColorStop(0.80, '#bcbcbc');
    rg.addColorStop(1.00, '#e6e6e6');
    rCtx.fillStyle = rg;
    rCtx.fillRect(0, 0, S, S);

    // Subtle sealed tar micro-cracks & paver longitudinal joint
    dCtx.strokeStyle = 'rgba(14,16,19,0.40)';
    dCtx.lineWidth = 2.0;
    for (const sx of [S * 0.50, S * 0.26, S * 0.74]) {
      dCtx.beginPath();
      dCtx.moveTo(sx, 0);
      for (let y = 0; y <= S; y += 32) {
        dCtx.lineTo(sx + Math.sin(y * 0.025 + sx) * 2.4, y);
      }
      dCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

function makeCheckeredFootpathTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(3319);

  // Authentic KDA Avenue terracotta-rose & weathered cream concrete tile footpath (kda_122_north.jpg!)
  ctx.fillStyle = '#6d655e';
  ctx.fillRect(0, 0, S, S);
  const cells = 8;
  const step = S / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      const isTerracotta = (r + col) % 2 === 0;
      ctx.fillStyle = isTerracotta ? '#a87467' : '#c9c0b1';
      ctx.fillRect(col * step + 2, r * step + 2, step - 4, step - 4);
      ctx.fillStyle = `rgba(30,26,22,${0.04 + rnd() * 0.09})`;
      ctx.fillRect(col * step + 4, r * step + 4, step - 8, step - 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeCurbStripeTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  const rnd = seeded(812);
  for (let x = 0; x < 512; x += 128) {
    ctx.fillStyle = (x / 128) % 2 === 0 ? '#1c1d21' : '#d6a51c'; // realistic weathered highway yellow & charcoal
    ctx.fillRect(x, 0, 128, 128);
  }
  // Tire scuff & road dust along lower curb edge
  const g = ctx.createLinearGradient(0, 72, 0, 128);
  g.addColorStop(0, 'rgba(40,38,34,0)');
  g.addColorStop(1, 'rgba(48,45,40,0.52)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 72, 512, 56);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(30,28,24,${0.05 + rnd() * 0.12})`;
    ctx.fillRect(rnd() * 512, rnd() * 128, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function makeBlueWhiteBenchTileTex() {
  // Exact white-and-blue ceramic tile bench pattern around the KDA median Bakul tree (04_ne_meem_bright_diag.jpg!)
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
  // Subtle mossy urban weathering
  ctx.fillStyle = 'rgba(42,48,40,0.16)';
  ctx.fillRect(0, S - 42, S, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function makePolicePyramidBlockTex() {
  // Exact May-2024 yellow concrete pyramid block texture ("পুলিশকে সহায়তা করুন · BUILD SAFE BE SAFE")
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(5502);

  ctx.fillStyle = '#c8a32c'; // weathered mustard-yellow concrete
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 4200; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(60,50,25,0.14)' : 'rgba(245,228,160,0.09)';
    ctx.fillRect(x, y, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  // Vertical concrete wear streaks
  for (let i = 0; i < 28; i++) {
    ctx.fillStyle = 'rgba(48,42,28,0.16)';
    ctx.fillRect(rnd() * W, rnd() * H * 0.4, 4 + rnd() * 9, 90 + rnd() * 200);
  }

  // Black dashed base band along bottom rim
  ctx.fillStyle = '#1e1b18';
  for (let x = 12; x < W; x += 56) {
    ctx.fillRect(x, H - 52, 34, 24);
  }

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

  // Realistic slightly muted ACP / PVC flex board (zero cartoon neon!)
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.01)');
  g.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);

  // Subtle outdoor dust vignette on flex signboard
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
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W * 0.5, H);
  if (lit) {
    g.addColorStop(0, '#463a28');
    g.addColorStop(0.5, '#9c7d4c');
    g.addColorStop(1, '#32281b');
  } else {
    g.addColorStop(0, '#13202c');
    g.addColorStop(0.45, '#22384a');
    g.addColorStop(1, '#0e1821');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle interior curtain folds behind glass
  ctx.fillStyle = lit ? 'rgba(255,232,185,0.22)' : 'rgba(165,190,210,0.12)';
  for (let x = 14; x < 86; x += 14) ctx.fillRect(x, 12, 7, H - 24);
  for (let x = W - 86; x < W - 14; x += 14) ctx.fillRect(x, 12, 7, H - 24);

  // Diagonal sky reflection band
  ctx.fillStyle = 'rgba(210,235,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(24, H - 16);
  ctx.lineTo(128, 16);
  ctx.lineTo(168, 16);
  ctx.lineTo(64, H - 16);
  ctx.closePath();
  ctx.fill();

  // Anodized aluminum sliding window frame & grille bars
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(W * 0.5, 4);
  ctx.lineTo(W * 0.5, H - 4);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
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

function makeTileFloorTexture(c1 = '#ece8df', c2 = '#dfd8ca', grout = '#b8b0a0') {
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
      ctx.strokeStyle = 'rgba(255,255,255,0.20)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 12, y + 24);
      ctx.bezierCurveTo(x + 48, y + 54, x + 78, y + 36, x + 114, y + 98);
      ctx.stroke();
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
  const CX = SATRASTA_MORE_CENTER.x;
  const CZ = SATRASTA_MORE_CENTER.z;

  const root = new THREE.Group();
  root.name = 'KhulnaLandmark_SatrastaMore';
  const staticG = new THREE.Group();
  const dynamicG = new THREE.Group();
  root.add(staticG, dynamicG);
  parent.add(root);

  let currentQuality = 'high';
  let currentSoftwareFast = false;
  let currentEnvMap = null;
  const banyanState = { meshes: [], materials: [] };

  // ============================================================================
  // SHARED REALISTIC BANGLADESHI PBR MATERIALS (ZERO CARTOON BRIGHTNESS!)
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

  // Reference-video grade dark bitumen road + roundabout materials
  const laneMaps = makeBitumenAsphaltMaps(false);
  const asphaltLaneMat = new THREE.MeshStandardMaterial({
    map: laneMaps.map,
    roughnessMap: laneMaps.roughnessMap,
    roughness: 0.92,
    metalness: 0.05,
    envMapIntensity: 0.72,
  });
  asphaltLaneMat.userData._origRoughnessMap = laneMaps.roughnessMap;
  pbrMats.push(asphaltLaneMat);

  const plazaMaps = makeBitumenAsphaltMaps(true);
  const asphaltPlazaMat = new THREE.MeshStandardMaterial({
    map: plazaMaps.map,
    roughnessMap: plazaMaps.roughnessMap,
    roughness: 0.92,
    metalness: 0.05,
    envMapIntensity: 0.72,
  });
  asphaltPlazaMat.userData._origRoughnessMap = plazaMaps.roughnessMap;
  pbrMats.push(asphaltPlazaMat);

  const footpathTex = makeCheckeredFootpathTex();
  const footpathMat = new THREE.MeshStandardMaterial({
    map: footpathTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  attachDerivedPBRMaps(footpathMat, footpathTex, { strength: 1.9, roughBase: 0.84, normalScale: 0.58 });
  footpathMat.userData._origNormalMap = footpathMat.normalMap || null;
  footpathMat.userData._origRoughnessMap = footpathMat.roughnessMap || null;
  pbrMats.push(footpathMat);

  const redBrickCurbMat = mkPbrPlaster('#8c4336', 731, 0.88, { brickLines: true, streakAlpha: 0.18 });
  const brickWallMat = mkPbrPlaster('#944537', 733, 0.86, { brickLines: true, streakAlpha: 0.15 });
  const blackDiagSlatMat = mkPbrPlaster('#1b1d21', 735, 0.52, { slatLines: true, streakAlpha: 0.06, metalness: 0.25 });

  // Exact May-2024 Street View Facade Palette:
  const crispWhitePlaster = mkPbrPlaster('#eae7df', 701, 0.80, { streakAlpha: 0.14 }); // Trust Bank / Bright Diagnostic
  const creamWall = mkPbrPlaster('#e2dacb', 703, 0.82, { streakAlpha: 0.15 });
  const bengalRoseWall = mkPbrPlaster('#cf6876', 705, 0.80, { streakAlpha: 0.14 });   // Bengal & Co. authentic sun-washed dusty rose!
  const bengalDeepTrim = mkPbrPlaster('#ae4d5b', 706, 0.84, { streakAlpha: 0.14 });
  const alMadinaMintWall = mkPbrPlaster('#89a89b', 707, 0.85, { streakAlpha: 0.19 }); // Al-Madina / Pepsi weathered mint-green!
  const garibSandWall = mkPbrPlaster('#bcb097', 709, 0.84, { streakAlpha: 0.16 });    // Garib Newaz 6F sandstone apartment!
  const meemSkyBlueWall = mkPbrPlaster('#7fa8c9', 711, 0.76, { streakAlpha: 0.13 });  // Meem Store / Clinic sky-blue ACP!
  const darkConcreteMat = mkPbrPlaster('#595c60', 713, 0.88, { streakAlpha: 0.18 });
  const modernSlate = mkPbrPlaster('#27303a', 715, 0.58, { streakAlpha: 0.09 });
  const maroonWall = mkPbrPlaster('#641920', 717, 0.68, { streakAlpha: 0.10 });
  const emeraldWall = mkPbrPlaster('#13462e', 719, 0.68, { streakAlpha: 0.10 });
  const greenTarpMat = mkPbrPlaster('#1f5a38', 721, 0.78, { streakAlpha: 0.12 });     // Hanif construction green shade tarp!

  const urbanLotMat = mkPbrPlaster('#63605a', 725, 0.94, { streakAlpha: 0.12 });
  const curbBlackYellow = new THREE.MeshStandardMaterial({ map: makeCurbStripeTex(), roughness: 0.74 });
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

  const roadLineWhite = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.82 });
  const roadLineYellow = new THREE.MeshStandardMaterial({ color: 0xd8a620, roughness: 0.80 });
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
  const railMat = m.rail || chromeMat;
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
  const wallArtMat = m.wallArt || new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.52 });
  const darkWoodMat = m.darkWood || new THREE.MeshStandardMaterial({ color: 0x3f2617, roughness: 0.56 });
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.90 });

  // Natural non-cartoon Bangladeshi olive/forest foliage materials + crisp alpha-tested leaf-cluster spray texture!
  const makeLeafSprayTex = () => {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    const rnd = seeded(6109);
    // Woody twig stem in center
    ctx.strokeStyle = '#3b2b1d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(S * 0.5, S * 0.94);
    ctx.lineTo(S * 0.5, S * 0.18);
    ctx.stroke();
    const shades = ['#1d401e', '#264f25', '#2f5e2c', '#386b32', '#224722'];
    for (let i = 0; i < 68; i++) {
      const ang = rnd() * Math.PI * 2;
      const dist = 12 + rnd() * 88;
      const lx = S * 0.5 + Math.cos(ang) * dist * 0.92;
      const ly = S * 0.48 + Math.sin(ang) * dist * 0.88;
      const rot = ang + (rnd() - 0.5) * 0.8;
      const rw = 16 + rnd() * 14;
      const rh = 7 + rnd() * 5;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(rot);
      ctx.fillStyle = shades[i % shades.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,30,15,0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-rw * 0.8, 0);
      ctx.lineTo(rw * 0.8, 0);
      ctx.stroke();
      ctx.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const leafSprayMat = applyFoliageWindShader(new THREE.MeshStandardMaterial({
    map: makeLeafSprayTex(),
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.02,
  }), m.shaderUniforms);

  const foliageDeep = applyFoliageWindShader(new THREE.MeshStandardMaterial({
    color: 0x224624,
    roughness: 0.86,
    metalness: 0.02,
  }), m.shaderUniforms);
  const foliageMid = applyFoliageWindShader(new THREE.MeshStandardMaterial({
    color: 0x2d592b,
    roughness: 0.84,
    metalness: 0.02,
  }), m.shaderUniforms);
  const grassTurfMat = new THREE.MeshStandardMaterial({ color: 0x35582c, roughness: 0.94 });
  const panGreenMat = new THREE.MeshStandardMaterial({ color: 0x1e6b34, roughness: 0.68 });
  const flowerRed = new THREE.MeshStandardMaterial({ color: 0xc22b2b, roughness: 0.78 });
  const flowerGold = new THREE.MeshStandardMaterial({ color: 0xd98a16, roughness: 0.78 });
  const flowerPink = new THREE.MeshStandardMaterial({ color: 0xc84382, roughness: 0.78 });
  const warmOchre = mkPbrPlaster('#c99a62', 729, 0.82);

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
      emissiveIntensity: 0.08, // realistic daytime matte sign; glows warmly at night!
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

  // Smooth continuous ribbon mesh builder (u = [0..1] across road width so tire-wear tracks follow the curve!)
  function addSmoothRoadRibbon(pts, width, y = 0.0211, repeatLen = 14.0) {
    const pos = [];
    const norm = [];
    const uv = [];
    const idx = [];
    const halfW = width * 0.5;
    let runV = 0;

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
        runV += Math.hypot(px - pts[i - 1][0], pz - pts[i - 1][1]);
      }
      const len = Math.hypot(tx, tz) || 1;
      const nx = (-tz / len) * halfW;
      const nz = (tx / len) * halfW;
      const v = runV / repeatLen;

      pos.push(px - nx, y, pz - nz, px + nx, y, pz + nz);
      norm.push(0, 1, 0, 0, 1, 0);
      uv.push(0, v, 1, v);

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

  function addRoadMarkings(pts, width, { dashedWhite = false, doubleYellow = false, dashedYellow = false, whiteEdges = true, y = 0.0245 } = {}) {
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
        const edgeOff = halfW - 0.32;
        for (const sgn of [-1, 1]) {
          addRotBox(staticG, [0.13, 0.004, segLen + 0.14], [mx + nx * edgeOff * sgn, y, mz + nz * edgeOff * sgn], roadLineWhite, yaw, { castShadow: false });
        }
      }
      if (doubleYellow) {
        for (const sgn of [-0.13, 0.13]) {
          addRotBox(staticG, [0.11, 0.004, segLen + 0.08], [mx + nx * sgn, y, mz + nz * sgn], roadLineYellow, yaw, { castShadow: false });
        }
      }
      if (dashedWhite || dashedYellow) {
        const lineMat = dashedYellow ? roadLineYellow : roadLineWhite;
        const step = 6.2;
        let d = ((step - (dashAcc % step)) % step);
        while (d + 1.4 < segLen) {
          const t = (d + 1.1) / segLen;
          addRotBox(staticG, [0.14, 0.004, 2.3], [x0 + dx * t, y, z0 + dz * t], lineMat, yaw, { castShadow: false });
          d += step;
        }
        dashAcc += segLen;
      }
    }
  }

  function addChevronGore(cx, cz, yaw, count = 4, width = 1.55) {
    // Reference-video highway chevron gore nose markings (>>>) before median islands!
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const y = 0.0248;
    for (let i = 0; i < count; i++) {
      const dist = i * 1.15;
      const w = width * (0.55 + (i / count) * 0.55);
      const px = cx + fx * dist;
      const pz = cz + fz * dist;
      addRotBox(staticG, [0.13, 0.004, w], [px - rx * (w * 0.32), y, pz - rz * (w * 0.32)], roadLineWhite, yaw + 0.58, { castShadow: false });
      addRotBox(staticG, [0.13, 0.004, w], [px + rx * (w * 0.32), y, pz + rz * (w * 0.32)], roadLineWhite, yaw - 0.58, { castShadow: false });
    }
  }

  function addSidewalkAlongPolyline(pts, roadHalfW, sideSign, { walkWidth = 2.3, brickCurb = true, addGrates = true } = {}) {
    const curbMat = brickCurb ? redBrickCurbMat : curbBlackYellow;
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
      addRotBox(staticG, [0.24, 0.175, segLen + 0.28], [mx + nx * curbOff, 0.088, mz + nz * curbOff], curbMat, yaw, { castShadow: false, uvScale: 2.0 });
      const walkOff = roadHalfW + 0.24 + walkWidth * 0.5;
      const wx = mx + nx * walkOff;
      const wz = mz + nz * walkOff;
      addRotBox(staticG, [walkWidth, 0.16, segLen + 0.28], [wx, 0.08, wz], footpathMat, yaw, { castShadow: false, uvScale: 2.0 });
      addWalkableSlab(wx, wz, walkWidth + 0.28, segLen + 0.35, yaw, 0.16);

      if (addGrates && i % 3 === 1) {
        const grateOff = roadHalfW - 0.28;
        addRotBox(staticG, [0.44, 0.008, 0.82], [mx + nx * grateOff, 0.025, mz + nz * grateOff], drainGrateMat, yaw, { castShadow: false });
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
      addRotBox(staticG, [0.45, 0.004, 2.35], [cx + nx * off, 0.0248, cz + nz * off], roadLineWhite, yaw, { castShadow: false });
    }
    addRotBox(staticG, [roadWidth - 0.7, 0.004, 0.34], [cx + fx * 1.95, 0.0248, cz + fz * 1.95], roadLineWhite, yaw, { castShadow: false });
  }

  function addLeafSprayCanopy(parentG, cx, cy, cz, rx, ry, rz, cardCount = 26, seedOff = 1) {
    const rnd = seeded(9100 + Math.round(Math.abs(cx * 13 + cz * 7)) + seedOff);
    for (let i = 0; i < cardCount; i++) {
      const th = rnd() * Math.PI * 2;
      const ph = (rnd() - 0.35) * Math.PI * 0.75;
      const rad = 0.35 + rnd() * 0.65;
      const px = cx + Math.cos(th) * Math.cos(ph) * rx * rad;
      const py = cy + Math.sin(ph) * ry * rad + ry * 0.15;
      const pz = cz + Math.sin(th) * Math.cos(ph) * rz * rad;
      const sz = (0.95 + rnd() * 0.55) * Math.min(rx, rz);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), leafSprayMat);
      plane.position.set(px, py, pz);
      plane.rotation.set((rnd() - 0.5) * 0.9, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.6);
      plane.castShadow = true;
      parentG.add(plane);
    }
  }

  function addNaturalShadeTree(x, z, scale = 1.0, trunkBaseY = 0.24) {
    const h = 2.85 * scale;
    cylinder(staticG, 0.16 * scale, 0.27 * scale, h, [x, trunkBaseY + h * 0.5, z], treeTrunkMat, 8);
    // 4 forked structural woody boughs + dense alpha-tested Bakul leaf-spray canopy (04_ne_meem_bright_diag.jpg!)
    for (const [bx, bz] of [[-0.95, 0.55], [0.98, -0.50], [-0.48, -0.92], [0.62, 0.85]]) {
      rodBetween(
        staticG,
        [x, trunkBaseY + h * 0.78, z],
        [x + bx * scale, trunkBaseY + h + 0.95 * scale, z + bz * scale],
        0.075 * scale,
        treeTrunkMat,
        6,
      );
      addLeafSprayCanopy(staticG, x + bx * scale * 1.15, trunkBaseY + h + 1.15 * scale, z + bz * scale * 1.15, 1.35 * scale, 0.95 * scale, 1.35 * scale, 14, Math.round((bx + 2) * 17));
    }
    addLeafSprayCanopy(staticG, x, trunkBaseY + h + 1.55 * scale, z, 1.75 * scale, 1.15 * scale, 1.75 * scale, 22, 99);
  }

  function addWeepingAshokTree(x, z, baseY = 0.26) {
    cylinder(staticG, 0.06, 0.09, 1.35, [x, baseY + 0.68, z], treeTrunkMat, 7);
    addLeafSprayCanopy(staticG, x, baseY + 1.55, z, 0.88, 1.15, 0.88, 14, 7);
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
  // 1) REFERENCE-VIDEO GRADE SPLINE ROADS, ROUNDABOUT PLAZA & RED-BRICK FOOTPATHS
  //    Seamlessly welded to Royal More West exit at [-843.5, -292.9] & [-843.5, -285.4] (y = 0.0211)!
  // ============================================================================
  // Subtle urban lot pad safely below y=0 (-0.035 top) so it NEVER z-fights with terrain or roads
  box(staticG, [215, 0.02, 185], [-920, -0.045, -292], urbanLotMat, { castShadow: false, uvScale: 12.0 });

  // Central Satrasta More Asphalt Roundabout Plaza (disc r = 18.6m at y = 0.0220, cleanly above seam)
  const plazaGeo = new THREE.CircleGeometry(18.6, 64);
  plazaGeo.rotateX(-Math.PI / 2);
  const plazaMesh = new THREE.Mesh(plazaGeo, asphaltPlazaMat);
  plazaMesh.position.set(CX, 0.0220, CZ);
  plazaMesh.receiveShadow = true;
  staticG.add(plazaMesh);

  // 1a & 1b. EAST KDA AVENUE (N7) SMOOTH S-CURVE CARRIAGEWAYS -> ROYAL MORE
  const kdaEastNorthPts = sampleSpline2D([
    [CX + 5.0, CZ - 4.2],
    [-902.0, -296.4],
    [-878.0, -296.2],
    [-858.0, -294.7],
    [-842.5, -292.8],
  ], 26);

  const kdaEastSouthPts = sampleSpline2D([
    [CX + 5.0, CZ + 4.4],
    [-902.0, -287.2],
    [-878.0, -287.1],
    [-858.0, -286.4],
    [-842.5, -285.3],
  ], 26);

  addSmoothRoadRibbon(kdaEastNorthPts, 9.2, 0.0223, 14.0);
  addSmoothRoadRibbon(kdaEastSouthPts, 9.4, 0.0224, 14.0);
  addRoadMarkings(kdaEastNorthPts.slice(3), 9.2, { dashedWhite: true, whiteEdges: true, y: 0.0265 });
  addRoadMarkings(kdaEastSouthPts.slice(3), 9.4, { dashedWhite: true, whiteEdges: true, y: 0.0265 });
  addSidewalkAlongPolyline(kdaEastNorthPts.slice(2), 4.6, 1, { walkWidth: 2.45, brickCurb: true, addGrates: true });
  addSidewalkAlongPolyline(kdaEastSouthPts.slice(2), 4.7, -1, { walkWidth: 2.45, brickCurb: true, addGrates: true });

  // 2. WEST KDA AVENUE (N7 TOWARD MOYLAPOTA — Divided Dual-Carriageway Feel)
  const kdaWestPts = sampleSpline2D([
    [CX - 8.5, CZ],
    [-952.0, -292.0],
    [-988.0, -292.0],
    [-1022.0, -292.0],
  ], 18);
  addSmoothRoadRibbon(kdaWestPts, 15.2, 0.0222, 14.0);
  addRoadMarkings(kdaWestPts.slice(2), 15.2, { dashedWhite: true, whiteEdges: true, y: 0.0265 });
  addSidewalkAlongPolyline(kdaWestPts.slice(2), 7.6, -1, { walkWidth: 2.35, brickCurb: true, addGrates: true });
  addSidewalkAlongPolyline(kdaWestPts.slice(2), 7.6, 1, { walkWidth: 2.35, brickCurb: true, addGrates: true });

  // 3-7. FIVE RADIAL ROADS OF 7 RASTA MORE (Connected 1:1 to Khulna OSM City Network!)
  const radialRoads = [
    // 3. NW Majid Sarani (Shib Bari More Link)
    { pts: sampleSpline2D([[CX - 7.5, CZ - 9.0], [-952.0, -332.0], [-985.0, -372.0]], 16), w: 10.6, y: 0.0208 },
    // 4. NNE Tarer Pukur / Shantidham Rd
    { pts: sampleSpline2D([[CX + 5.5, CZ - 10.0], [-898.0, -332.0], [-878.0, -372.0]], 16), w: 9.6, y: 0.0208 },
    // 5. SW Iqbalnagar Main Rd / Banorgati Link
    { pts: sampleSpline2D([[CX - 7.5, CZ + 9.0], [-952.0, -252.0], [-985.0, -214.0]], 16), w: 10.2, y: 0.0207 },
    // 6. SE Dolkhola / South Central Link
    { pts: sampleSpline2D([[CX + 7.5, CZ + 9.5], [-890.0, -254.0], [-862.0, -218.0]], 16), w: 9.4, y: 0.0207 },
    // 7. South Islampur Rd / Satrasta Market Cross Rd
    { pts: sampleSpline2D([[CX - 0.2, CZ + 11.0], [-920.0, -252.0], [-920.0, -214.0]], 14), w: 7.8, y: 0.0206 },
  ];
  for (const r of radialRoads) {
    addSmoothRoadRibbon(r.pts, r.w, r.y, 13.0);
    addRoadMarkings(r.pts.slice(2), r.w, { dashedYellow: true, whiteEdges: true });
    addSidewalkAlongPolyline(r.pts.slice(2), r.w * 0.5, 1, { walkWidth: 1.75, brickCurb: false, addGrates: false });
    addSidewalkAlongPolyline(r.pts.slice(2), r.w * 0.5, -1, { walkWidth: 1.75, brickCurb: false, addGrates: false });
  }

  // Highway Chevron Gore Markings (>>>) & Crisp Zebra Crosswalks
  addChevronGore(-913.6, -291.8, Math.PI * 0.5, 3, 1.45);
  addChevronGore(-927.5, -292.0, -Math.PI * 0.5, 3, 1.40);
  addZebraCrosswalk(-913.5, -296.2, Math.PI * 0.5, 8.2);
  addZebraCrosswalk(-932.5, -295.6, -Math.PI * 0.5, 6.6);
  addZebraCrosswalk(-932.5, -288.4, -Math.PI * 0.5, 6.6);
  addZebraCrosswalk(-920.0, -277.0, 0.0, 7.0);

  // ============================================================================
  // 2) AUTHENTIC MAY-2024 SATRASTA MORE CENTERPIECE:
  //    - Tripo 3D Matte-Black Sculpted Leafless Banyan Monument (`satrasta_banyan_monument.glb`)
  //    - 6 Yellow Truncated-Pyramid Police Concrete Blocks ("পুলিশকে সহায়তা করুন · BUILD SAFE BE SAFE")
  //    - East KDA Median Nose: Curved Steel U-Bumper + Railed Black Granite Memorial Stele
  //      + White-and-Blue Tiled Square Seating Bench under Shady Bakul Tree!
  // ============================================================================
  {
    // Compact authentic 3.6m diameter center island physics (vehicles circulate freely around it!)
    addCircle(CX, CZ, 1.92, 9.5);

    // Subtle outer weathered red-brick & faded blue/white curb collar flush with asphalt
    const collarGeo = new THREE.CylinderGeometry(1.86, 1.90, 0.14, 32);
    const collarMesh = new THREE.Mesh(collarGeo, redBrickCurbMat);
    collarMesh.position.set(CX, 0.07, CZ);
    staticG.add(collarMesh);

    // Adjacent Tall 10.8m Weathered Concrete Utility Pole on NE rim of island + Radial Overhead Wires (02_nw_kda_ave_wide.jpg!)
    const centerPoleX = CX + 0.56;
    const centerPoleZ = CZ - 0.42;
    cylinder(staticG, 0.11, 0.18, 10.8, [centerPoleX, 5.4, centerPoleZ], darkConcreteMat, 10);
    for (const py of [7.8, 9.1, 10.2]) {
      box(staticG, [1.55, 0.08, 0.09], [centerPoleX, py, centerPoleZ], steelDark);
      for (const ix of [-0.65, -0.22, 0.22, 0.65]) {
        cylinder(staticG, 0.035, 0.04, 0.14, [centerPoleX + ix, py + 0.10, centerPoleZ], porcelainMat, 6);
      }
    }
    // Fiber-optic coil rings & black junction box on center pole
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 6, 18), steelDark);
    coil.position.set(centerPoleX + 0.18, 6.9, centerPoleZ + 0.12);
    staticG.add(coil);
    box(staticG, [0.28, 0.42, 0.18], [centerPoleX - 0.16, 5.8, centerPoleZ + 0.14], steelDark);

    // Live Holder Group for Tripo 3D Matte-Black Leafless Banyan Monument GLB
    const banyanHolder = new THREE.Group();
    banyanHolder.name = 'SatrastaMore_TripoBlackBanyan3D';
    banyanHolder.position.set(CX, 0, CZ);
    root.add(banyanHolder);

    // Lightweight instant stand-in removed automatically once the 164KB Draco+WebP Tripo GLB decodes
    const fallbackGroup = new THREE.Group();
    cylinder(fallbackGroup, 1.78, 1.82, 0.26, [0, 0.13, 0], darkConcreteMat, 24);
    cylinder(fallbackGroup, 0.36, 0.46, 4.4, [0, 2.35, 0], steelDark, 10);
    banyanHolder.add(fallbackGroup);

    const gltfLoader = createConfiguredGLTFLoader();
    gltfLoader.load(
      './assets/satrasta_banyan_monument.glb',
      (gltf) => {
        const model = gltf.scene;
        // Raw GLB bounds: X=[-0.3642, +0.3640], Y=[-0.4893, +0.4897], Z=[-0.3626, +0.3642]
        // S = 4.92 -> circular brick-and-concrete pad diameter = 3.58m, total monument height = 4.82m!
        const S = 4.92;
        model.scale.setScalar(S);
        model.position.set(0, 0.4893 * S - 0.004, 0);
        model.rotation.y = -0.45; // Aligns pruned white-ringed boughs with NW/East KDA sightlines!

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
      () => {
        // Keep fallback visible if offline fetch fails
      },
    );

    // 6 Weathered Yellow Truncated-Pyramid Concrete Police Divider Blocks (02_nw_kda_ave_wide.jpg!)
    const blockStart = [-918.2, -290.35];
    const blockEnd = [-912.1, -287.15];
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

      // Curved iron rebar lifting loop on top of each concrete block
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 6, 12, Math.PI), steelDark);
      loop.position.set(bx, 0.87, bz);
      loop.rotation.y = -0.46;
      staticG.add(loop);
      addCircle(bx, bz, 0.34, 0.95);
    }

    // ==========================================================================
    // EAST KDA MEDIAN NOSE (Exact 04_ne_meem_bright_diag.jpg & 05_east_toward_royal_more.jpg!)
    //   1. Rounded Black-and-Yellow Curb Nose + Low Curved Black Steel Bumper Pipe
    //   2. Stainless-Steel-Railed Polished Black Granite Memorial Stele
    //   3. White-and-Blue Ceramic-Tiled Planter & Square Seating Bench around Shady Bakul Tree
    // ==========================================================================
    const noseZ = -291.8;
    // Paved median nose apron (-911.4 to -902.0)
    box(staticG, [9.2, 0.22, 1.96], [-906.6, 0.11, noseZ], curbBlackYellow);
    box(staticG, [8.8, 0.24, 1.56], [-906.6, 0.12, noseZ], footpathMat, { uvScale: 1.6 });
    cylinder(staticG, 0.98, 0.98, 0.22, [-911.2, 0.11, noseZ], curbBlackYellow, 20);
    cylinder(staticG, 0.78, 0.78, 0.24, [-911.2, 0.12, noseZ], footpathMat, 20);
    addOBB(-906.8, noseZ, 10.6, 1.98, 0, 1.15);

    // Low curved black steel U-bumper pipe on the western nose tip!
    const bumperArc = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.032, 8, 20, Math.PI), steelDark);
    bumperArc.rotation.x = Math.PI / 2;
    bumperArc.rotation.z = Math.PI / 2;
    bumperArc.position.set(-911.15, 0.31, noseZ);
    staticG.add(bumperArc);
    for (const sz of [-0.84, 0, 0.84]) {
      cylinder(staticG, 0.025, 0.025, 0.16, [-911.15 + (sz === 0 ? -0.84 : 0), 0.23, noseZ + sz], steelDark, 6);
    }

    // Polished Black Granite Memorial Stele + Stepped White Marble Plinth + Brushed Stainless Railing (-908.9, -291.8)
    const steleX = -908.9;
    box(staticG, [1.22, 0.10, 0.96], [steleX, 0.29, noseZ], porcelainMat);
    box(staticG, [0.84, 0.16, 0.44], [steleX, 0.42, noseZ], blackGraniteSteleMat);
    // Vertical black granite slab + rounded circular-arch crown with central vertical slit (exact 04_ne_meem_bright_diag.jpg!)
    box(staticG, [0.16, 1.24, 0.72], [steleX, 1.12, noseZ], blackGraniteSteleMat);
    const archCrown = cylinder(staticG, 0.36, 0.36, 0.16, [steleX, 1.74, noseZ], blackGraniteSteleMat, 24);
    archCrown.rotation.z = Math.PI / 2;
    // Central architectural slit + circular hole detail
    box(staticG, [0.18, 0.56, 0.035], [steleX, 1.72, noseZ], acWhiteMat);
    const keyhole = cylinder(staticG, 0.055, 0.055, 0.18, [steleX, 1.62, noseZ], acWhiteMat, 12);
    keyhole.rotation.z = Math.PI / 2;

    // 2-Rail Stainless Steel Rectangular Enclosure around Memorial Stele (2.35m x 1.52m)
    const rHx = 1.18;
    const rHz = 0.76;
    for (const px of [-rHx, 0, rHx]) {
      for (const pz of [-rHz, rHz]) {
        cylinder(staticG, 0.022, 0.024, 0.58, [steleX + px, 0.53, noseZ + pz], chromeMat, 8);
      }
    }
    for (const ry of [0.54, 0.78]) {
      rodBetween(staticG, [steleX - rHx, ry, noseZ - rHz], [steleX + rHx, ry, noseZ - rHz], 0.018, chromeMat, 6);
      rodBetween(staticG, [steleX - rHx, ry, noseZ + rHz], [steXHelper(steleX, rHx), ry, noseZ + rHz], 0.018, chromeMat, 6);
      rodBetween(staticG, [steleX - rHx, ry, noseZ - rHz], [steleX - rHx, ry, noseZ + rHz], 0.018, chromeMat, 6);
      rodBetween(staticG, [steleX + rHx, ry, noseZ - rHz], [steleX + rHx, ry, noseZ + rHz], 0.018, chromeMat, 6);
    }

    // White-and-Blue Ceramic-Tiled Planter & Raised Square Seating Platform around Large Shady Bakul Tree (-904.4, -291.8)!
    box(staticG, [1.55, 0.36, 1.44], [-906.6, 0.40, noseZ], benchTileMat);
    box(staticG, [1.30, 0.38, 1.20], [-906.6, 0.41, noseZ], grassTurfMat);
    box(staticG, [2.35, 0.48, 2.08], [-904.2, 0.46, noseZ], benchTileMat);
    box(staticG, [2.42, 0.06, 2.14], [-904.2, 0.72, noseZ], porcelainMat);
    box(staticG, [0.76, 0.14, 0.76], [-904.2, 0.76, noseZ], darkConcreteMat);
    addNaturalShadeTree(-904.2, noseZ, 1.18, 0.75);
    addOBB(-904.2, noseZ, 2.42, 2.14, 0, 1.2);
    // Interactive [F] shady tree-bench seat!
    seats.push({ seatX: -904.2, seatZ: noseZ + 1.05, seatY: 0.75, yaw: 0, fy: 0.16, label: 'সাতরাস্তা বকুলতলার টাইলস বেদী' });
    seats.push({ seatX: -904.2, seatZ: noseZ - 1.05, seatY: 0.75, yaw: Math.PI, fy: 0.16, label: 'সাতরাস্তা বকুলতলার টাইলস বেদী' });

    // Continuous Curved KDA Avenue Planted Median East (-902.0 -> -836.0, meeting Royal More at [-836, -288.0]!)
    const kdaMedianSpline = sampleSpline2D([
      [-902.0, -291.8],
      [-882.0, -291.6],
      [-860.0, -290.5],
      [-836.0, -288.0],
    ], 14);
    for (let i = 0; i < kdaMedianSpline.length - 1; i++) {
      const [x0, z0] = kdaMedianSpline[i];
      const [x1, z1] = kdaMedianSpline[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;

      addRotBox(staticG, [1.52, 0.28, segLen + 0.16], [mx, 0.14, mz], curbBlackYellow, yaw);
      addRotBox(staticG, [1.06, 0.31, segLen + 0.08], [mx, 0.155, mz], grassTurfMat, yaw, { castShadow: false });
      addRotBox(staticG, [0.78, 0.52, Math.max(1.2, segLen - 0.6)], [mx, 0.48, mz], foliageDeep, yaw);
      addOBB(mx, mz, 1.52, segLen, yaw, 0.95);

      // Authentic iron-post wire plant guards along median curb (kda_153_south.jpg!)
      const nx = Math.cos(yaw) * 0.62;
      const nz = -Math.sin(yaw) * 0.62;
      for (const sgn of [-1, 1]) {
        cylinder(staticG, 0.018, 0.018, 0.48, [x0 + nx * sgn, 0.50, z0 + nz * sgn], terracottaMat, 5);
        rodBetween(staticG, [x0 + nx * sgn, 0.64, z0 + nz * sgn], [x1 + nx * sgn, 0.64, z1 + nz * sgn], 0.008, steelDark, 4);
      }

      if (i % 2 === 1) addWeepingAshokTree(mx, mz, 0.26);
      if (i % 4 === 2) addDoubleLamp(mx, mz, yaw);
    }

    // 2 Authentic Orange Banglalink Vertical Median Billboards along KDA Median (pedestal ends cleanly below sign!)
    for (const [bx, bz] of [[-890.0, -291.7], [-862.5, -290.6]]) {
      cylinder(staticG, 0.08, 0.095, 1.66, [bx, 0.83, bz], steelDark, 8);
      addSignBox(dynamicG, {
        title: 'টানা ৪ বছর OOKLA FASTEST',
        subtitle: 'banglalink 4G · KHULNA KDA AVENUE',
        bg: '#c2410c', fg: '#ffffff', accent: '#fde047', width: 512, height: 640, align: 'center',
      }, [bx, 2.75, bz], Math.PI * 0.5, 1.45, 2.15);
    }

    // West KDA Median Nose (-931.0 -> -1012.0, matching 02_nw_kda_ave_wide.jpg poster drum + orange median board!)
    cylinder(staticG, 0.85, 0.88, 1.05, [-931.2, 0.52, -292.0], maroonWall, 16);
    cylinder(staticG, 0.92, 0.94, 0.22, [-931.2, 0.11, -292.0], curbBlackYellow, 18);
    addCircle(-931.2, -292.0, 0.92, 2.8);
    cylinder(staticG, 0.075, 0.085, 1.70, [-934.0, 0.85, -292.0], steelDark, 8);
    addSignBox(dynamicG, {
      title: 'সাতরাস্তা মোড় · কেডিএ এভিনিউ',
      subtitle: '← ময়লাপোতা মোড়  |  রয়্যাল মোড় →',
      bg: '#b45309', fg: '#ffffff', accent: '#fef08a', width: 512, height: 512, align: 'center',
    }, [-934.0, 2.65, -292.0], -Math.PI * 0.5, 1.42, 1.85);

    const westMedianPts = [[-932.5, -292.0], [-972.0, -292.0], [-1014.0, -292.0]];
    for (let i = 0; i < westMedianPts.length - 1; i++) {
      const [x0, z0] = westMedianPts[i];
      const [x1, z1] = westMedianPts[i + 1];
      const len = Math.abs(x1 - x0);
      const mx = (x0 + x1) * 0.5;
      addRotBox(staticG, [1.38, 0.26, len - 0.5], [mx, 0.13, z0], curbBlackYellow, Math.PI * 0.5);
      addRotBox(staticG, [0.92, 0.29, len - 1.0], [mx, 0.145, z0], grassTurfMat, Math.PI * 0.5, { castShadow: false });
      addRotBox(staticG, [0.68, 0.46, len - 1.8], [mx, 0.44, z0], foliageDeep, Math.PI * 0.5);
      addOBB(mx, z0, 1.38, len - 0.5, Math.PI * 0.5, 0.9);
      addDoubleLamp(mx, z0, Math.PI * 0.5);
      addWeepingAshokTree(mx - 8.5, z0, 0.25);
      addWeepingAshokTree(mx + 8.5, z0, 0.25);
    }

    // Overhead Black Utility Cables Radiating from the Satrasta Center Pole to Corner Poles (02_nw_kda_ave_wide.jpg!)
    const cornerPoles = [
      [-904.5, -303.2, 0.1],
      [-874.0, -302.5, 0.0],
      [-848.0, -300.5, 0.0],
      [-902.5, -280.6, Math.PI],
      [-874.0, -280.4, Math.PI],
      [-938.5, -281.2, Math.PI],
      [-938.5, -302.4, 0.0],
      [-968.0, -301.8, 0.0],
    ];
    for (let i = 0; i < cornerPoles.length; i++) {
      const [px, pz, pyaw] = cornerPoles[i];
      cylinder(staticG, 0.10, 0.15, 9.2, [px, 4.6, pz], darkConcreteMat, 8);
      addCircle(px, pz, 0.22, 9.2);
      decorateCorridorPole(dynamicG, px, pz, pyaw, 1420 + i);
    }
    const radialTargets = [cornerPoles[0], cornerPoles[3], cornerPoles[5], cornerPoles[6]];
    for (const [tx, tz] of radialTargets) {
      for (const hOff of [8.2, 8.8]) {
        const a = [centerPoleX, hOff + 0.9, centerPoleZ];
        const b = [tx, hOff, tz];
        const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 - 0.42, (a[2] + b[2]) * 0.5];
        rodBetween(staticG, a, mid, 0.013, wireBlackMat, 4);
        rodBetween(staticG, mid, b, 0.013, wireBlackMat, 4);
      }
    }
    // Longitudinal KDA sidewalk cable spans
    for (const [iA, iB] of [[0, 1], [1, 2], [3, 4], [6, 7]]) {
      const [ax, az] = cornerPoles[iA];
      const [bx, bz] = cornerPoles[iB];
      const mid = [(ax + bx) * 0.5, 7.75, (az + bz) * 0.5];
      rodBetween(staticG, [ax, 8.2, az], mid, 0.013, wireBlackMat, 4);
      rodBetween(staticG, mid, [bx, 8.2, bz], 0.013, wireBlackMat, 4);
    }
  }

  function steXHelper(x, hx) {
    return x + hx;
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
    box(shopStatic, [w + 0.6, 0.15, 2.0], [0, 0.075, hd + 1.0], footpathMat, { castShadow: false, uvScale: 1.8 });
    addWalkableSlab(cx, cz, w + 0.8, d + 2.4, rotY, 0.18);
    box(shopStatic, [w + 0.30, 0.24, d + 0.30], [0, h, 0], darkConcreteMat);
    box(shopStatic, [w - 0.48, 0.05, d - 0.48], [0, h - 0.14, 0], ceilingBrightMat, { castShadow: false });

    // Ground-floor corner structural columns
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

    // Corrugated steel sun canopy + realistic ACP signboard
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
    interiorGroups.push({ group: intG, cx, cz, maxDistSq: 64 * 64 });
    shopZones.push({ cx, cz, hx: hw, hz: hd, cos: cosR, sin: sinR, minY: -1, maxY: h + 0.5, label: zoneLabel });
  }

  // ============================================================================
  // 3) BUILDING #1 (NORTH KDA EAST): কাচ্চি ঘর (KACCHI GHOR) & পদ্মা ব্যাংক (PADMA BANK)
  //    Exact May-2024 kda_122_north.jpg: 4-story red-brick corbel & white concrete,
  //    matte-black diagonal-slatted GF fascia, Areca palm cluster, 7 white split ACs!
  // ============================================================================
  createEnterableShop({
    name: 'কাচ্চি ঘর খুলনা (KACCHI GHOR)',
    zoneLabel: 'SATRASTA MORE · GRAND KACCHI GHOR RESTAURANT',
    cx: -855.5, cz: -310.8, rotY: -0.06, w: 21.4, d: 13.6, h: 4.35, upperFloors: 3,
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
      // Exposed red-brick corbelled side wings on 1st floor (exact kda_122_north.jpg!)
      box(sG, [3.8, 1.08, 0.62], [-hw + 1.95, h + 0.62, hd + 0.26], brickWallMat);
      box(sG, [3.8, 1.08, 0.62], [hw - 1.95, h + 0.62, hd + 0.26], brickWallMat);
      // Row of 7 white outdoor split-AC condensers lined across the 1st-floor gallery ledge!
      for (let i = 0; i < 7; i++) {
        addOutdoorACCondenser(sG, -5.4 + i * 1.8, h + 0.68, hd + 0.20);
      }
      // Lush cluster of multi-stem Areca palms with alpha-tested leaf sprays along storefront glass (kda_122_north.jpg!)
      for (const px of [-3.6, -2.0, -0.6, 2.8]) {
        cylinder(sG, 0.22, 0.16, 0.36, [px, 0.32, hd + 0.62], terracottaMat, 8);
        for (const ox of [-0.12, 0.0, 0.12]) {
          cylinder(sG, 0.025, 0.04, 2.15, [px + ox, 1.40, hd + 0.62], foliageMid, 6);
        }
        addLeafSprayCanopy(sG, px, 2.25, hd + 0.65, 0.85, 0.78, 0.68, 10, Math.round((px + 5) * 11));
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
          addDetailedDiningBooth(intG, tx, tz, emeraldWall, toWorld, Math.PI - 0.06, 'কাচ্চি ঘর ডাইনিং টেবিল', 0.18);
        }
      }
      for (const cxCh of [-6.8, -0.4, 6.0]) addChandelier(intG, cxCh, h - 0.15, 0.8);
      for (const fx of [-5.2, 4.6]) {
        for (const fz of [-1.8, 3.6]) addSpinningFan(fx, h - 0.18, fz, shopDyn);
      }
    },
  });

  // ============================================================================
  // 4) BUILDING #2 (NORTH KDA MID & NE CORNER — Exact 04_ne_meem_bright_diag.jpg!):
  //    - 3-Story Sky-Blue Facade: মীম বিভাগীয় স্টোর · বনফুল ফাস্ট ফুড · সালমাস বিউটি (-874.2, -310.5)
  //    - 4-Story White ACP & Sapphire Ribbon-Glass: নূর কাচ্চি হাউজ · ব্রাইট ডায়াগনস্টিক · মা ফার্মেসী (-891.5, -310.6)
  //    - Parked 3D White & Blue Khulna Hospital Ambulance outside Bright Diagnostic!
  // ============================================================================
  {
    // 2A) Sky-Blue 3-Story Meem Departmental Store & Bonoful Fast Food
    const mCx = -874.2;
    const mCz = -310.5;
    const mW = 12.6;
    const mD = 11.4;
    const mH = 10.4;
    addOBB(mCx, mCz, mW, mD, -0.04, mH + 1.5);
    const mg = new THREE.Group();
    mg.position.set(mCx, 0, mCz);
    mg.rotation.y = -0.04;
    staticG.add(mg);
    const mdg = new THREE.Group();
    mdg.position.set(mCx, 0, mCz);
    mdg.rotation.y = -0.04;
    dynamicG.add(mdg);

    box(mg, [mW, mH, mD], [0, mH * 0.5, 0], meemSkyBlueWall, { uvScale: 2.6 });
    box(mg, [mW + 0.25, 0.22, mD + 0.25], [0, 3.8, 0], darkConcreteMat);
    box(mg, [mW + 0.25, 0.22, mD + 0.25], [0, 7.1, 0], darkConcreteMat);
    box(mg, [mW + 0.30, 0.78, mD + 0.30], [0, mH + 0.39, 0], meemSkyBlueWall);
    for (let bx = -4.0; bx <= 4.1; bx += 4.0) {
      box(mg, [3.2, 2.5, 0.10], [bx, 1.45, mD * 0.5 - 0.14], bx === 0 ? glassMat : shutterMat, { castShadow: false });
      box(mg, [3.1, 1.55, 0.10], [bx, 5.45, mD * 0.5 + 0.03], winUnlitMat, { castShadow: false });
      box(mg, [3.1, 1.55, 0.10], [bx, 8.65, mD * 0.5 + 0.03], winUnlitMat, { castShadow: false });
    }
    addSignBox(mdg, {
      title: 'মীম বিভাগীয় স্টোর · বনফুল ফাস্ট ফুড',
      subtitle: 'MEEM DEPARTMENTAL STORE & BONOFUL · SATRASTA',
      bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047', width: 768,
    }, [0, 3.45, mD * 0.5 + 0.20], 0, 11.8, 0.98);

    // 2B) 4-Story White-ACP & Deep-Sapphire Ribbon-Window Building (Bright Diagnostic + Noor Kacchi + Maa Pharmacy!)
    const bCx = -891.5;
    const bCz = -310.6;
    const bW = 18.4;
    const bD = 11.8;
    const bH = 13.8;
    addOBB(bCx, bCz, bW, bD, -0.02, bH + 1.5);
    const bg = new THREE.Group();
    bg.position.set(bCx, 0, bCz);
    bg.rotation.y = -0.02;
    staticG.add(bg);
    const bdg = new THREE.Group();
    bdg.position.set(bCx, 0, bCz);
    bdg.rotation.y = -0.02;
    dynamicG.add(bdg);

    box(bg, [bW, bH, bD], [0, bH * 0.5, 0], crispWhitePlaster, { uvScale: 2.8 });
    // Continuous horizontal sapphire ribbon windows on 2F, 3F & 4F (exact 04_ne_meem_bright_diag.jpg!)
    for (const ry of [5.45, 8.75, 12.05]) {
      box(bg, [bW - 1.2, 1.48, 0.10], [0, ry, bD * 0.5 + 0.04], glassRibbonSapphire);
      box(bg, [bW + 0.22, 0.24, bD + 0.22], [0, ry - 0.95, 0], aluminumMat);
      for (let mx = -bW * 0.44; mx <= bW * 0.45; mx += 2.2) {
        box(bg, [0.07, 1.50, 0.14], [mx, ry, bD * 0.5 + 0.05], aluminumMat);
      }
    }
    // Ground-floor galvanized steel rolling shutters & diagnostic glass lobby
    for (let sx = -6.6; sx <= 6.7; sx += 3.3) {
      const isLobby = Math.abs(sx) < 1.0;
      box(bg, [2.85, 2.48, 0.10], [sx, 1.38, bD * 0.5 - 0.15], isLobby ? glassMat : shutterMat, { castShadow: false });
      const awn = box(bg, [3.15, 0.08, 1.15], [sx, 2.80, bD * 0.5 + 0.44], tinAwningMat);
      awn.rotation.x = 0.14;
    }
    // 3 Distinct Real Signboards across the front: Noor Kacchi (Left), Bright Diagnostic (Center), Maa Pharmacy (Right)!
    addSignBox(bdg, {
      title: 'নূর কাচ্চি হাউজ',
      subtitle: 'এন্ড চাইনিজ রেস্টুরেন্ট',
      bg: '#e0f2fe', fg: '#1e3a8a', accent: '#b91c1c', border: '#38bdf8', width: 512,
    }, [-6.1, 3.55, bD * 0.5 + 0.22], 0, 5.4, 1.05);

    addSignBox(bdg, {
      title: 'ব্রাইট ডায়াগনস্টিক এন্ড কনসালটেশন সেন্টার',
      subtitle: 'ডাঃ মোহাম্মদ হাসান · ৭ ইসলামপুর রোড, সাতরাস্তা খুলনা',
      bg: '#f8fafc', fg: '#0f172a', accent: '#0284c7', border: '#cbd5e1', width: 768,
    }, [0.4, 3.55, bD * 0.5 + 0.22], 0, 7.2, 1.05);

    addSignBox(bdg, {
      title: 'মা ফার্মেসী',
      subtitle: 'দেশী-বিদেশী ঔষধ · ২৪ ঘণ্টা',
      bg: '#b91c1c', fg: '#ffffff', accent: '#fde047', width: 512,
    }, [6.6, 3.55, bD * 0.5 + 0.22], 0, 4.6, 1.02);

    // Parked 3D White & Blue Toyota HiAce Khulna Ambulance outside Bright Diagnostic (exact 04_ne_meem_bright_diag.jpg!)
    const amb = new THREE.Group();
    amb.position.set(-889.2, 0.025, -300.1);
    amb.rotation.y = Math.PI * 0.5 - 0.04;
    const ambBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32, metalness: 0.25 });
    box(amb, [1.80, 0.82, 4.46], [0, 0.72, 0], porcelainMat);
    box(amb, [1.83, 0.26, 4.48], [0, 0.48, 0], ambBlue);
    box(amb, [1.74, 0.68, 3.65], [0, 1.44, -0.32], porcelainMat);
    // Sloped aerodynamic front windshield & cab nose
    const noseCab = box(amb, [1.72, 0.72, 0.85], [0, 1.38, 1.72], porcelainMat);
    noseCab.rotation.x = 0.42;
    const windSh = box(amb, [1.58, 0.58, 0.08], [0, 1.44, 2.02], glassDarkSmoke);
    windSh.rotation.x = -0.46;
    box(amb, [1.77, 0.48, 3.25], [0, 1.44, -0.35], glassDarkSmoke);
    box(amb, [1.86, 0.22, 0.24], [0, 0.36, 2.20], steelDark);
    box(amb, [1.86, 0.22, 0.22], [0, 0.36, -2.20], steelDark);
    for (const sx of [-0.62, 0.62]) {
      box(amb, [0.30, 0.14, 0.06], [sx, 0.72, 2.24], lampGlow);
      box(amb, [0.24, 0.26, 0.06], [sx, 0.82, -2.24], flowerRed);
    }
    box(amb, [0.82, 0.12, 0.28], [0, 1.84, 1.05], flowerRed);
    for (const [wx, wz] of [[-0.86, 1.38], [0.86, 1.38], [-0.86, -1.38], [0.86, -1.38]]) {
      const wh = cylinder(amb, 0.33, 0.33, 0.22, [wx, 0.33, wz], steelDark, 14);
      wh.rotation.z = Math.PI / 2;
      const hub = cylinder(amb, 0.19, 0.19, 0.24, [wx, 0.33, wz], aluminumMat, 10);
      hub.rotation.z = Math.PI / 2;
    }
    staticG.add(amb);
    addOBB(-889.2, -300.1, 4.5, 1.9, -0.04, 2.0);
  }

  // ============================================================================
  // 5) BUILDING #3 (ICONIC NORTH-NNE WEDGE BEHIND MONUMENT — Exact 02_nw_kda_ave_wide.jpg!):
  //    বেঙ্গল এন্ড কোং (BENGAL & CO.) — 3-Story Dusty Terracotta-Rose Exposed-RCC-Grid Building!
  // ============================================================================
  {
    const bx = -921.5;
    const bz = -318.8;
    const bw = 17.6;
    const bd = 11.4;
    const bh = 10.6; // Authentic 3-story Khulna commercial masonry grid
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

    // Main recessed wall core + proud exposed structural RCC columns & floor beams (gives real 3D architectural shadow grid!)
    box(bg, [bw - 0.5, bh, bd - 0.5], [0, bh * 0.5, 0], bengalDeepTrim, { uvScale: 2.8 });
    // Stepped corner parapet turret visible in 02_nw_kda_ave_wide.jpg!
    box(bg, [bw + 0.16, 0.85, bd + 0.16], [0, bh + 0.42, 0], bengalRoseWall);
    box(bg, [3.6, 1.45, 3.6], [bw * 0.5 - 1.8, bh + 0.72, bd * 0.5 - 1.8], bengalRoseWall);

    // Exposed structural columns around front & both visible flank walls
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

    // Recessed grille windows & ground-floor shutters inside the structural bays
    const bayW = bw / 5;
    for (let i = 0; i < 5; i++) {
      const lx = -bw * 0.5 + (i + 0.5) * bayW;
      box(bg, [bayW - 0.58, 2.55, 0.10], [lx, 1.42, bd * 0.5 - 0.26], shutterMat, { castShadow: false });
      box(bg, [bayW - 0.68, 1.58, 0.10], [lx, 5.42, bd * 0.5 - 0.22], winUnlitMat, { castShadow: false });
      box(bg, [bayW - 0.68, 1.58, 0.10], [lx, 8.85, bd * 0.5 - 0.22], winUnlitMat, { castShadow: false });
    }

    // Wraparound Maroon & Gold "বেঙ্গল এন্ড কোং" Signboards on Front & East Corner Bay!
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
  // 6) BUILDING #4 (SOUTH KDA EAST — Exact kda_153_south.jpg!):
  //    ENTERABLE স্টার কাবাব এন্ড রেস্টুরেন্ট (STAR KABAB & RESTAURANT) + MOJO Rooftop Sign
  //    + গ্রীন লাইন পরিবহন (GREEN LINE PARIBAHAN) + খুলনা গার্ডেন আবাসিক!
  // ============================================================================
  createEnterableShop({
    name: 'স্টার কাবাব এন্ড রেস্টুরেন্ট (STAR KABAB)',
    zoneLabel: 'SATRASTA MORE · STAR KABAB & RESTAURANT',
    cx: -855.5, cz: -273.5, rotY: Math.PI - 0.06, w: 18.2, d: 11.6, h: 3.95, upperFloors: 1,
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
      // Live Charcoal Kabab Grill Pit with Glowing Embers & Skewers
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
          addDetailedDiningBooth(intG, tx, tz, redClothMat, toWorld, -0.06, 'স্টার কাবাব ডাইনিং টেবিল', 0.18);
        }
      }
      addChandelier(intG, 0, h - 0.15, -0.5);
      addSpinningFan(-2.8, h - 0.18, -0.4, shopDyn);
      addSpinningFan(2.8, h - 0.18, -0.4, shopDyn);
    },
  });

  // ============================================================================
  // 7) BUILDING #5 (SOUTH KDA MID — Exact kda_122_south.jpg & 06_se_shamim_hanif_islampur.jpg!):
  //    3-Story Dark-Glass & Exposed-Brick Commercial Building + Green Shade Tarp
  //    + হানিফ এন্টারপ্রাইজ (HANIF ENTERPRISE) + JEDDAH EXPRESS + সৌদিয়া পরিবহন!
  // ============================================================================
  {
    const hx = -874.2;
    const hz = -273.6;
    const hwB = 16.2;
    const hdB = 11.4;
    const hhB = 10.6;
    const hRot = Math.PI - 0.02;
    addOBB(hx, hz, hwB, hdB, hRot, hhB + 1.5);

    const hg = new THREE.Group();
    hg.position.set(hx, 0, hz);
    hg.rotation.y = hRot;
    staticG.add(hg);
    const hdg = new THREE.Group();
    hdg.position.set(hx, 0, hz);
    hdg.rotation.y = hRot;
    dynamicG.add(hdg);

    // Left 2/3 modern dark-smoke glass & steel-frame commercial block + Right 1/3 exposed red-brick under-renovation bay!
    box(hg, [hwB * 0.68, hhB, hdB], [-hwB * 0.16, hhB * 0.5, 0], modernSlate);
    box(hg, [hwB * 0.32, hhB, hdB], [hwB * 0.34, hhB * 0.5, 0], brickWallMat);
    box(hg, [hwB * 0.64, 2.35, 0.10], [-hwB * 0.16, 5.45, hdB * 0.5 + 0.04], glassDarkSmoke);
    box(hg, [hwB * 0.64, 2.35, 0.10], [-hwB * 0.16, 8.65, hdB * 0.5 + 0.04], glassDarkSmoke);

    // Authentic cantilevered steel balcony & exterior iron stair flight + draped green shade tarp (06_se_shamim_hanif_islampur.jpg!)
    box(hg, [hwB + 0.2, 0.16, 1.15], [0, 3.85, hdB * 0.5 + 0.55], darkConcreteMat);
    rodBetween(hg, [-hwB * 0.48, 4.75, hdB * 0.5 + 1.08], [hwB * 0.48, 4.75, hdB * 0.5 + 1.08], 0.022, aluminumMat, 6);
    rodBetween(hg, [-0.8, 0.2, hdB * 0.5 + 0.95], [1.4, 3.85, hdB * 0.5 + 0.95], 0.09, maroonWall, 6);

    // Draped green construction shade tarp on the exposed-brick right bay!
    const tarp = box(hg, [4.9, 1.95, 0.08], [hwB * 0.33, 5.25, hdB * 0.5 + 0.98], greenTarpMat);
    tarp.rotation.x = -0.12;
    tarp.rotation.z = 0.04;

    // Ground-floor ticket counters (Jeddah Express + Soudia + Hanif Enterprise)
    for (const lx of [-5.2, 0.2, 5.2]) {
      box(hg, [4.2, 2.5, 0.10], [lx, 1.38, hdB * 0.5 - 0.16], glassMat, { castShadow: false });
    }
    addSignBox(hdg, {
      title: 'JEDDAH EXPRESS · সৌদিয়া পরিবহন',
      subtitle: 'ঢাকা · চট্টগ্রাম · কক্সবাজার এসি/নন-এসি সার্ভিস',
      bg: '#dc2626', fg: '#ffffff', accent: '#fde047', width: 640,
    }, [-3.8, 3.32, hdB * 0.5 + 0.24], 0, 7.8, 0.92);

    addSignBox(hdg, {
      title: 'হানিফ এন্টারপ্রাইজ · HANIF ENTERPRISE',
      subtitle: 'সাতরাস্তা কাউন্টার · খুলনা ⇄ ঢাকা (পদ্মা সেতু)',
      bg: '#b91c1c', fg: '#ffffff', accent: '#fef08a', width: 640,
    }, [4.1, 3.32, hdB * 0.5 + 0.24], 0, 7.6, 0.92);
  }

  // ============================================================================
  // 8) BUILDING #6 (SE CORNER — Exact 06_se_shamim_hanif_islampur.jpg!):
  //    ENTERABLE শামীম হোটেল (SHAMIM HOTEL) on GF + Trust Bank | ট্রাস্ট ব্যাংক লিমিটেড (2F)
  //    + ডিফেন্স ডেন্টাল কেয়ার (DEFENCE DENTAL CARE, 3F) on 4-Story Crisp White Building!
  // ============================================================================
  createEnterableShop({
    name: 'শামীম হোটেল (SHAMIM HOTEL)',
    zoneLabel: 'SATRASTA MORE · SHAMIM HOTEL & RESTAURANT',
    cx: -890.8, cz: -273.8, rotY: Math.PI, w: 14.2, d: 11.2, h: 3.9, upperFloors: 3,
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
      // 3rd Floor Dark-Green "ডিফেন্স ডেন্টাল কেয়ার / Defence Dental Care" Sign (exact 06_se_shamim_hanif_islampur.jpg!)
      addSignBox(dG, {
        title: 'ডিফেন্স ডেন্টাল কেয়ার · Defence Dental Care',
        subtitle: 'ডেন্টিস্ট: মোঃ রাসেল পারভেজ · ইসলামপুর রোড ও সাতরাস্তা মোড়, খুলনা',
        bg: '#14532d', fg: '#e2e8f0', accent: '#86efac', width: 768,
      }, [0, h + 4.35, hd + 0.22], 0, w - 0.8, 1.05);

      // Authentic Outdoor Props in front of Shamim Hotel: Blue Plastic Water Drum + 2 Red LPG Cylinders (06_se_shamim_hanif_islampur.jpg!)
      cylinder(sG, 0.28, 0.28, 0.88, [1.9, 0.60, hd + 0.55], blueDrumMat, 12);
      for (const lx of [2.75, 3.25]) {
        cylinder(sG, 0.19, 0.19, 0.72, [lx, 0.52, hd + 0.72], lpgRedMat, 10);
        cylinder(sG, 0.09, 0.09, 0.14, [lx, 0.92, hd + 0.72], lpgRedMat, 8);
      }
      // Vertical stairwell slit louver bands on right side of white facade
      box(sG, [0.22, 9.2, 0.12], [-hw + 1.1, h + 4.8, hd + 0.05], darkConcreteMat);
      box(sG, [0.22, 9.2, 0.12], [-hw + 1.6, h + 4.8, hd + 0.05], darkConcreteMat);
    },
    buildInterior(intG, shopDyn, toWorld, { hd, h }) {
      // Stainless-steel Bengali hotel curry showcase & steaming rice bain-marie right at the open front!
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
  // 9) BUILDING #7 (SW CORNER — Exact 08_west_yunus_shamim_drug.jpg!):
  //    ENTERABLE 2-Story Weathered Mint-Green Khulna Corner Building:
  //    আল-মদিনা বেকারী এন্ড চাইনিজ অভিজাত রেস্তোরাঁ · pepsi · সাতরাস্তার ভাইরাল মাল্টা চা ও বিল্লাল ভাইয়ের চা!
  // ============================================================================
  createEnterableShop({
    name: 'সাতরাস্তার ভাইরাল মাল্টা চা · বিল্লাল ভাই ও আল-মদিনা কর্নার',
    zoneLabel: 'SATRASTA MORE · BILLAL BHAI & VIRAL MALTA TEA HOUSE',
    cx: -952.5, cz: -274.2, rotY: Math.PI, w: 18.0, d: 12.2, h: 3.85, upperFloors: 1,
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
      // Authentic weathered iron balcony railing across 2nd floor of mint-green corner building (08_west_yunus_shamim_drug.jpg!)
      box(sG, [16.8, 0.14, 0.92], [0, h + 0.08, hd + 0.44], darkConcreteMat);
      rodBetween(sG, [-8.2, h + 0.92, hd + 0.86], [8.2, h + 0.92, hd + 0.86], 0.02, steelDark, 6);
      for (let rx = -8.0; rx <= 8.1; rx += 1.0) {
        rodBetween(sG, [rx, h + 0.14, hd + 0.86], [rx, h + 0.92, hd + 0.86], 0.014, steelDark, 4);
      }
      // Corner red Nagad / Tea fascia wrap facing East toward the black banyan roundabout!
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

      // Rolled-up open steel shutter housing + warm hanging Edison bulbs across wide entrance
      cylinder(intG, 0.20, 0.20, 6.5, [0, 2.72, hd - 0.22], steelDark, 10);
      for (let bx = -2.8; bx <= 2.9; bx += 1.12) {
        cylinder(intG, 0.008, 0.008, 0.30, [bx, 2.64, hd + 0.10], steelDark, 5);
        const eBulb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), uplightGold);
        eBulb.position.set(bx, 2.48, hd + 0.10);
        shopDyn.add(eBulb);
      }

      // A) Front Left (-X): Live Steaming Malai & Viral Malta Tea Bar (3 brass/copper kettles, cups, banana bunch, biscuit glass case!)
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
      // Hanging banana bunch + biscuit/bakery glass cabinet
      rodBetween(intG, [-hw + 3.3, 2.75, teaZ + 0.42], [-hw + 3.3, 2.15, teaZ + 0.42], 0.015, steelDark, 5);
      for (let bi = 0; bi < 7; bi++) {
        const ba = (bi / 7) * Math.PI * 2;
        const ban = cylinder(intG, 0.028, 0.022, 0.22, [-hw + 3.3 + Math.cos(ba) * 0.08, 2.04, teaZ + 0.42 + Math.sin(ba) * 0.08], bananaMat, 6);
        ban.rotation.z = Math.cos(ba) * 0.42;
        intG.add(ban);
      }
      box(intG, [0.76, 1.82, 2.45], [-hw + 0.65, 0.91, teaZ - 1.95], chromeMat);
      box(intG, [0.68, 0.96, 2.35], [-hw + 0.68, 1.40, teaZ - 1.95], glassMat, { castShadow: false });

      // B) Front Right (+X): শাহী মিষ্টি পান স্টল (Betel leaf stacks, spice jars & sit-able pan stool!)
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

      // C) Tea & Bakery Adda Booths + 55" Live Smart TV + Menu Board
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

  // ============================================================================
  // 10) BUILDING #8 (W / NW CORNER — Exact 02_nw_kda_ave_wide.jpg & 08_west_yunus_shamim_drug.jpg!):
  //     6-Story Sandstone/Beige Cantilevered-Balcony Apartment & Clinic Tower:
  //     গরীব নেওয়াজ ক্লিনিক ডায়াগনস্টিক লিঃ · মেসার্স শামীম ড্রাগ স্টোর!
  // ============================================================================
  {
    const gx = -951.5;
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

    // Ground-floor pharmacies & diagnostic clinic shutters
    for (let sx = -6.4; sx <= 6.5; sx += 3.2) {
      box(gg, [2.7, 2.5, 0.10], [sx, 1.38, gd * 0.5 - 0.16], Math.abs(sx) < 2.0 ? glassMat : shutterMat, { castShadow: false });
      const awn = box(gg, [3.0, 0.08, 1.15], [sx, 2.78, gd * 0.5 + 0.44], tinAwningMat);
      awn.rotation.x = 0.14;
    }

    // Signature projecting cantilevered sandstone box balconies on both Front (+Z) & East (+X) faces across all 5 upper floors!
    const rnd = seeded(8821);
    for (let f = 1; f < floors; f++) {
      const fy = gfH + (f - 1) * flH;
      box(gg, [gw + 0.18, 0.16, gd + 0.18], [0, fy + flH, 0], darkConcreteMat);
      for (const bx of [-6.0, -2.0, 2.0, 6.0]) {
        // Projecting box balcony with solid beige parapet wall (exact 02_nw_kda_ave_wide.jpg!)
        box(gg, [3.05, 0.18, 1.18], [bx, fy + 0.10, gd * 0.5 + 0.56], garibSandWall);
        box(gg, [3.05, 0.96, 0.18], [bx, fy + 0.62, gd * 0.5 + 1.06], garibSandWall);
        box(gg, [0.16, 0.96, 1.12], [bx - 1.44, fy + 0.62, gd * 0.5 + 0.56], garibSandWall);
        box(gg, [0.16, 0.96, 1.12], [bx + 1.44, fy + 0.62, gd * 0.5 + 0.56], garibSandWall);
        const lit = rnd() > 0.64;
        box(lit ? gdg : gg, [2.15, 1.56, 0.10], [bx, fy + 1.55, gd * 0.5 + 0.02], lit ? winLitMat : winUnlitMat, { castShadow: false });
      }
      // East-side projecting balconies facing Satrasta Roundabout!
      for (const bzOff of [-3.0, 2.8]) {
        box(gg, [1.15, 0.18, 3.1], [gw * 0.5 + 0.54, fy + 0.10, bzOff], garibSandWall);
        box(gg, [0.18, 0.96, 3.1], [gw * 0.5 + 1.04, fy + 0.62, bzOff], garibSandWall);
        box(gg, [0.10, 1.52, 2.05], [gw * 0.5 + 0.02, fy + 1.55, bzOff], winUnlitMat, { castShadow: false });
      }
    }
    // Rooftop telecom microwave dishes & lattice mast (visible in 02_nw_kda_ave_wide.jpg!)
    cylinder(gg, 0.12, 0.24, 4.6, [6.2, totalH + 2.3, 3.2], aluminumMat, 6);
    const dish = cylinder(gg, 0.62, 0.42, 0.22, [6.5, totalH + 3.1, 3.5], acWhiteMat, 12);
    dish.rotation.z = Math.PI * 0.45;

    addSignBox(gdg, {
      title: 'গরীব নেওয়াজ ক্লিনিক ডায়াগনস্টিক লিঃ · শামীম ড্রাগ স্টোর',
      subtitle: 'খুলনা কোলন-রেকটাম রিসার্চ সেন্টার · সাতরাস্তা মোড়, খুলনা',
      bg: '#1e3a8a', fg: '#ffffff', accent: '#bae6fd', width: 896,
    }, [0, 3.45, gd * 0.5 + 0.22], 0, 15.8, 1.04);
  }

  // ============================================================================
  // 11) BUILDING #9 (NW KDA AVENUE — 12 KDA AVENUE):
  //     WALKABLE 5-STORY শিমলা প্লাজা · কাচ্চি ভাই (KACCHI BHAI, 3rd & 4th Floor VIP Halls!)
  //     Walkable Marble Staircase climbs GF (0.18m) -> 2nd (3.68m) -> 3rd (7.18m) -> 4th (10.68m)!
  // ============================================================================
  {
    const KCX = -973.5;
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

  // ============================================================================
  // 12) WEST KDA AVENUE COMMERCIAL BLOCKS:
  //     - 4-Story Red-Brick & White পূবালী ব্যাংক লিমিটেড · আদ-দ্বীন শপ (Exact 02_nw_kda_ave_wide.jpg!)
  //     - South West KDA দুলাভাই হোটেল · মনিহার টিয়া স্টল · সোনালী ব্যাংক বুথ (Exact TRUE_satrasta_z21_hyb.jpg!)
  // ============================================================================
  const westBlocks = [
    {
      cx: -996.5, cz: -309.8, rotY: 0, w: 19.2, d: 11.6, h: 13.8,
      wall: crispWhitePlaster, band: brickWallMat,
      title: 'পূবালী ব্যাংক পিএলসি · PUBALI BANK PLC',
      sub: 'আদ-দ্বীন শপ · কেডিএ এভিনিউ শাখা, খুলনা',
      bg: '#14532d',
    },
    {
      cx: -978.5, cz: -274.2, rotY: Math.PI, w: 21.6, d: 11.4, h: 12.6,
      wall: creamWall, band: darkConcreteMat,
      title: 'দুলাভাই হোটেল এন্ড রেস্টুরেন্ট · মনিহার টিয়া স্টল',
      sub: 'সোনালী ব্যাংক বুথ · সাতরাস্তা পশ্চিম · খুলনা',
      bg: '#78350f',
    },
    // Radial Throat Skyline Enclosure Blocks (eliminates empty flat horizon behind the 7 converging roads!)
    {
      cx: -888.5, cz: -339.5, rotY: 0.56, w: 18.0, d: 11.2, h: 14.5,
      wall: creamWall, band: darkConcreteMat,
      title: 'শান্তিধাম মোড় সংযোগ মার্কেট · তারের পুকুর রোড',
      sub: 'ফার্মেসি · ডায়াগনস্টিক ও জেনারেল স্টোর · খুলনা',
      bg: '#1e3a8a',
    },
    {
      cx: -912.5, cz: -346.0, rotY: -1.02, w: 17.5, d: 11.0, h: 16.2,
      wall: garibSandWall, band: darkConcreteMat,
      title: 'সাতরাস্তা উত্তর আবাসিক টাওয়ার · তারের পুকুর লেন',
      sub: 'খুলনা সিটি কর্পোরেশন · ওয়ার্ড ২৪',
      bg: '#334155',
    },
    {
      cx: -942.0, cz: -344.5, rotY: 0.68, w: 18.5, d: 11.4, h: 16.8,
      wall: crispWhitePlaster, band: maroonWall,
      title: 'মজিদ সরণি কমার্শিয়াল প্লাজা · শিববাড়ী লিংক',
      sub: 'ব্যাংক বীমা ও কর্পোরেট অফিস · খুলনা',
      bg: '#0f172a',
    },
    {
      cx: -907.5, cz: -252.0, rotY: -Math.PI * 0.5, w: 16.5, d: 10.6, h: 13.5,
      wall: creamWall, band: brickWallMat,
      title: 'ইসলামপুর রোড ট্রেডিং এন্ড হার্ডওয়্যার',
      sub: 'সাতরাস্তা দক্ষিণ বাজার · খুলনা',
      bg: '#14532d',
    },
    {
      cx: -933.0, cz: -252.5, rotY: Math.PI * 0.5, w: 16.5, d: 10.6, h: 14.0,
      wall: garibSandWall, band: darkConcreteMat,
      title: 'ইকবালনগর কমার্শিয়াল ভবন · সাতরাস্তা মোড়',
      sub: 'মেডিসিন কর্নার ও ডিপার্টমেন্টাল স্টোর',
      bg: '#1e293b',
    },
  ];
  for (const b of westBlocks) {
    addOBB(b.cx, b.cz, b.w, b.d, b.rotY, b.h + 2);
    const bg = new THREE.Group();
    bg.position.set(b.cx, 0, b.cz);
    bg.rotation.y = b.rotY;
    staticG.add(bg);
    box(bg, [b.w, b.h, b.d], [0, b.h * 0.5, 0], b.wall, { uvScale: 2.8 });
    // Horizontal red-brick spandrel bands matching 02_nw_kda_ave_wide.jpg!
    for (let fy = 3.9; fy < b.h - 1.2; fy += 3.25) {
      box(bg, [b.w + 0.24, 0.72, b.d + 0.24], [0, fy, 0], b.band);
      for (let wx = -b.w * 0.38; wx <= b.w * 0.39; wx += 3.6) {
        box(bg, [2.25, 1.55, 0.09], [wx, fy + 1.52, b.d * 0.5 + 0.03], winUnlitMat, { castShadow: false });
      }
    }
    box(bg, [b.w + 0.28, 0.85, b.d + 0.28], [0, b.h + 0.42, 0], b.band);
    for (let sx = -b.w * 0.36; sx <= b.w * 0.37; sx += 3.8) {
      box(bg, [3.1, 2.45, 0.10], [sx, 1.38, b.d * 0.5 - 0.16], shutterMat, { castShadow: false });
    }
    const cosR = Math.cos(b.rotY);
    const sinR = Math.sin(b.rotY);
    const sx = b.cx + (b.d * 0.5 + 0.22) * sinR;
    const sz = b.cz + (b.d * 0.5 + 0.22) * cosR;
    addSignBox(dynamicG, { title: b.title, subtitle: b.sub, bg: b.bg, accent: '#fde047', width: 768 }, [sx, 3.55, sz], b.rotY, b.w - 1.2, 1.05);
  }

  // Authentic Curbside Parked Khulna White Corolla Sedan, Easybikes & CNG Auto-Rickshaws (02_nw_kda_ave_wide.jpg!)
  const vBank = {
    tire: steelDark, rim: chromeMat, darkTrim: steelDark, chrome: chromeMat,
    windshield: glassDarkSmoke, headlight: lampGlow, taillight: flowerRed, amber: flowerGold,
    cngGreen: emeraldWall, cngYellow: roadLineYellow, cngRexine: steelDark,
    easyTeal: glassMat, easyCrimson: redClothMat, easyRoof: creamWall, plate: roadLineYellow,
    aoShadow: new THREE.MeshBasicMaterial({ color: 0x11151c, transparent: true, opacity: 0.48, depthWrite: false }),
  };
  const whiteCorolla = buildSedanCar(vBank, porcelainMat);
  whiteCorolla.position.set(-913.8, 0.025, -301.2);
  whiteCorolla.rotation.y = 1.92;
  staticG.add(whiteCorolla);
  addOBB(-913.8, -301.2, 1.9, 4.4, 1.92, 1.6);

  const cng = buildCNGAuto(vBank);
  cng.position.set(-936.5, 0.025, -283.2);
  cng.rotation.y = 1.25;
  staticG.add(cng);
  addOBB(-936.5, -283.2, 1.5, 2.8, 1.25, 1.8);

  for (const [ex, ez, eyaw] of [
    [-894.5, -282.8, 1.62],
    [-879.0, -282.6, 1.55],
    [-939.0, -299.6, -1.52],
  ]) {
    const easy = buildEasybike(vBank, false);
    easy.position.set(ex, 0.025, ez);
    easy.rotation.y = eyaw;
    staticG.add(easy);
    addOBB(ex, ez, 1.4, 2.7, eyaw, 1.8);
  }

  // Batch all static geometry + static dynamicG signboards/windows into minimal draw calls (keeping fans & doors animated!)
  mergeStaticMeshes(staticG);
  const satrastaDynSkip = new Set([
    ...animatedFans,
    ...interactiveDoors.map((d) => d.pivot),
  ]);
  mergeStaticMeshes(dynamicG, { skipPredicate: (o) => satrastaDynSkip.has(o) });

  // ============================================================================
  // 13) RUNTIME API (QUALITY SCALING, STAIRS, COLLISIONS, DOORS, SEATS, 60 FPS)
  // ============================================================================
  let maxDistSq = 310 * 310;

  function inBounds(pos) {
    if (!pos) return false;
    const dx = pos.x - CX;
    const dz = pos.z - CZ;
    return dx * dx + dz * dz <= 175 * 175;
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
    const dxC = x - CX;
    const dzC = z - CZ;
    if (dxC * dxC + dzC * dzC > 138 * 138) return null;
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
    const dx = playerPos.x - CX;
    const dz = playerPos.z - CZ;
    const want = dx * dx + dz * dz <= maxDistSq;
    if (root.visible !== want) root.visible = want;
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    currentQuality = q;
    currentSoftwareFast = Boolean(softwareFast);
    const d = q === 'low' ? 230 : (q === 'medium' ? 285 : 340);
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
  }

  function setEnvironmentMap(envTex = null) {
    currentEnvMap = envTex;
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
