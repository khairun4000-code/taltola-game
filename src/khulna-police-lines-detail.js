import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, cylinder, rodBetween, seededRandom } from './scene-utils.js';

/**
 * DISTRICT POLICE LINES KHULNA — TRUE 1:1 REAL-WORLD ARCHITECTURE & NATURAL FIELD KIT
 *
 * Grounded 100% faithfully in real Google Maps satellite, May 2024 Street View & 2020–Apr 2026 photos:
 *  1. Real Single-Story Hipped Tin-Roof Police Lines Jame Mosjid (`পুলিশ লাইনস্ জামে মসজিদ`):
 *     - Compact 1-story (`~15m x 13.6m`, NO 2nd floor, NO stairs, NO domes/minaret, NO chandeliers!)
 *     - 4-sided low hipped silvery galvanized corrugated-tin roof (`চৌচালা টিনের চাল`)
 *     - Dark-grey plinth, lower blue-and-white geometric checkerboard ceramic tile waist wall & pillars,
 *       wide dark-tinted black-framed glass windows, upper white blue-floral ceramic frieze
 *     - Projecting gabled corrugated-tin entrance canopy on slim posts w/ red-oxide truss,
 *       arched mahogany 6-pane double wooden door in pale-cream horizontal-slatted surround,
 *       twin light-grey marble side benches with single red-rose ceramic tile insets,
 *       low freestanding royal-blue signboard (`পুলিশ লাইনস্ জামে মসজিদ · খুলনা জেলা`)
 *     - Simple, humble everyday Bangladeshi prayer hall interior: plain flat light-cream ceiling,
 *       LED tube lights, GPU-instanced white ceiling fans, neat green Saf prayer mats, simple clean
 *       recessed Qibla Mihrab niche, simple 3-step wooden Mimbar, Imam mic, Jamaat board, wall clock,
 *       shoe rack & modest side Ozu Khana (STRICTLY ZERO sacred names, books, Rehals, or Duas!)
 *  2. Real Natural Bangladeshi Open Field (`বাস্তব বাংলাদেশি মাঠ`):
 *     - 1024px organic procedural texture blending real Khulna Durba grass with dusty worn sandy-khaki
 *       packed earth & gentle trampled walking paths (ZERO football lines, ZERO red stage, ZERO flags!)
 *  3. Authentic Weathered Khulna Dusty Gravel-Concrete Compound Lane Texture
 *  4. Grounded Contact AO, Dappled Tree-Canopy Shade, Fallen Leaves, Grass Tufts & High Sky Birds
 */

export function makeBlueWhiteMosqueTileTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(55109);
  ctx.fillStyle = '#dce4ec';
  ctx.fillRect(0, 0, S, S);
  const cells = 8;
  const cs = S / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      const x = col * cs;
      const y = r * cs;
      const isBlue = (r + col) % 2 === 0;
      const g = ctx.createLinearGradient(x, y, x + cs, y + cs);
      if (isBlue) {
        g.addColorStop(0, '#2a6bb8');
        g.addColorStop(0.55, '#1d549c');
        g.addColorStop(1, '#16427d');
      } else {
        g.addColorStop(0, '#f5f8fb');
        g.addColorStop(1, '#e1e8f0');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x + 2, y + 2, cs - 4, cs - 4);
      ctx.strokeStyle = isBlue ? 'rgba(186,220,255,0.28)' : 'rgba(42,107,184,0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + cs * 0.5, y + 9);
      ctx.lineTo(x + cs - 9, y + cs * 0.5);
      ctx.lineTo(x + cs * 0.5, y + cs - 9);
      ctx.lineTo(x + 9, y + cs * 0.5);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = `rgba(255,255,255,${0.05 + rnd() * 0.04})`;
      ctx.fillRect(x + 3, y + 3, cs - 6, 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeMosqueFloralFriezeTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2f5f8';
  ctx.fillRect(0, 0, S, S);
  const cols = 4;
  const rows = 4;
  const cw = S / cols;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = r * rh;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
      if ((r + col) % 2 === 0) {
        const cx = x + cw * 0.5;
        const cy = y + rh * 0.5;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.strokeStyle = 'rgba(30,90,170,0.42)';
        ctx.fillStyle = 'rgba(59,130,214,0.22)';
        ctx.lineWidth = 2.2;
        for (let p = 0; p < 8; p++) {
          ctx.rotate(Math.PI / 4);
          ctx.beginPath();
          ctx.ellipse(0, -18, 6, 13, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(29,78,160,0.52)';
        ctx.fill();
        ctx.restore();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function makeMosqueRoseSingleTileTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f8fa';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, S - 8, S - 8);
  // Single delicate crimson rose spray in small dark vase (exact match to step_94_shot_7!)
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.ellipse(128, 198, 28, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d6a4f';
  ctx.fillRect(124, 92, 8, 88);
  for (const [lx, ly, ang] of [[104, 146, -0.55], [152, 138, 0.55], [96, 114, -0.45], [158, 112, 0.45]]) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const [rx, ry, rr] of [[128, 80, 24], [102, 102, 16], [152, 96, 15]]) {
    ctx.fillStyle = '#c81e3a';
    ctx.beginPath();
    ctx.arc(rx, ry, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rx, ry, rr * 0.55, 0.3, Math.PI * 1.7);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePoliceNoEntrySignTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 32px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সংরক্ষিত', 128, 106);
  ctx.font = '800 24px "Segoe UI", sans-serif';
  ctx.fillText('NO ENTRY', 128, 152);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(56, 56);
  ctx.lineTo(200, 200);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makePoliceDrivewayMosqueSignTex() {
  const W = 768;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#143b8c');
  g.addColorStop(0.5, '#1949a8');
  g.addColorStop(1, '#102e70');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#f1f5f9';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 62px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('পুলিশ লাইনস্ জামে মসজিদ', W * 0.5, 118, W - 64);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '800 38px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('খুলনা জেলা', W * 0.5, 224, W - 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeMTOfficeCrimsonSignTex() {
  const W = 896;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#991b1b');
  g.addColorStop(0.5, '#b91c1c');
  g.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 9;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 70px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('এম টি অফিস · জেলা পুলিশ লাইনস্', W * 0.5, 102, W - 64);
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 28px "Manrope", "Segoe UI", sans-serif';
  ctx.fillText('MOTOR VEHICLE BRANCH · KHULNA DISTRICT POLICE', W * 0.5, 186, W - 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeAnalogWallClockTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f6f2';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#1e293b';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(164, 76);
  ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(206, 128);
  ctx.stroke();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Photorealistic 1024×1024 REAL Bangladeshi Open Field (`মাঠ`) texture — matching the exact
 * Apr 2026 Hospital & Satellite photos (step_104_shot_4.png & step_495_shot_1_compound_sat_18_5z.png):
 * Natural patchy Khulna Durba grass blended organically with sun-dried trampled sandy-khaki earth,
 * soft worn walking tracks & uneven grassy borders — ZERO painted football lines or game stripes!
 */
export function makeRealBangladeshiFieldTex(size = 2048) {
  const S = size;
  const k = S / 2048;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(42719);

  // Base organic Khulna sunlit Durba turf
  ctx.fillStyle = '#5e7c42';
  ctx.fillRect(0, 0, S, S);

  // Broad natural moisture/sunlight grass tone variations (lush deep green around margins, warmer olive-green mid)
  for (let i = 0; i < 220; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = (80 + rnd() * 260) * k;
    const g = ctx.createRadialGradient(x, y, 8 * k, x, y, r);
    const kind = rnd();
    if (kind < 0.36) {
      g.addColorStop(0, 'rgba(64, 96, 42, 0.34)');
      g.addColorStop(1, 'rgba(64, 96, 42, 0)');
    } else if (kind < 0.68) {
      g.addColorStop(0, 'rgba(116, 134, 70, 0.32)');
      g.addColorStop(1, 'rgba(116, 134, 70, 0)');
    } else {
      // Natural sun-baked dusty Bangladeshi packed earth patches (`মাঠের মাটি`)
      g.addColorStop(0, 'rgba(156, 137, 106, 0.42)');
      g.addColorStop(0.55, 'rgba(142, 126, 96, 0.22)');
      g.addColorStop(1, 'rgba(142, 126, 96, 0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Natural worn dusty earth zones near the West (Hospital/road side) & central play area (matches step_104_shot_4!)
  const dirtZones = [
    [S * 0.24, S * 0.42, 460 * k, 0.54],
    [S * 0.48, S * 0.52, 500 * k, 0.46],
    [S * 0.36, S * 0.68, 410 * k, 0.42],
    [S * 0.14, S * 0.22, 370 * k, 0.50],
    [S * 0.68, S * 0.34, 350 * k, 0.34],
    [S * 0.20, S * 0.80, 340 * k, 0.44],
  ];
  for (const [dx, dy, rad, alpha] of dirtZones) {
    const g = ctx.createRadialGradient(dx, dy, 20 * k, dx, dy, rad);
    g.addColorStop(0.0, `rgba(164, 144, 114, ${alpha})`);
    g.addColorStop(0.45, `rgba(148, 132, 102, ${alpha * 0.66})`);
    g.addColorStop(0.82, `rgba(122, 122, 82, ${alpha * 0.25})`);
    g.addColorStop(1.0, 'rgba(110, 120, 74, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(dx - rad, dy - rad, rad * 2, rad * 2);
  }

  // Soft organic footpaths worn naturally across the field (classic Bangladeshi maath detail!)
  ctx.save();
  ctx.strokeStyle = 'rgba(160, 141, 114, 0.26)';
  ctx.lineWidth = 76 * k;
  ctx.lineCap = 'round';
  ctx.filter = `blur(${Math.round(22 * k)}px)`;
  ctx.beginPath();
  ctx.moveTo(S * 0.05, S * 0.26);
  ctx.quadraticCurveTo(S * 0.38, S * 0.44, S * 0.92, S * 0.62);
  ctx.stroke();
  ctx.restore();

  // Ultra-fine crisp grass-blade & dusty soil micro-grain (ZERO blocky rectangles up close!)
  const grainCount = Math.round(95000 * k * k);
  for (let i = 0; i < grainCount; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const v = rnd();
    if (v < 0.42) ctx.fillStyle = 'rgba(42, 68, 26, 0.24)';
    else if (v < 0.72) ctx.fillStyle = 'rgba(128, 152, 76, 0.20)';
    else if (v < 0.90) ctx.fillStyle = 'rgba(170, 152, 122, 0.24)';
    else ctx.fillStyle = 'rgba(92, 78, 58, 0.20)';
    ctx.fillRect(x, y, 1.2 + rnd() * 1.4, 1.2 + rnd() * 1.8);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Authentic Khulna Dusty Gravel / Weathered Concrete Compound Road (`step_92.png`, `step_104_shot_8.png`):
 * Natural dusty khaki-grey aggregate & packed earth margins — NOT a sterile shiny white highway!
 */
export function makeDustyCompoundRoadTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(71829);

  ctx.fillStyle = '#aba69c';
  ctx.fillRect(0, 0, S, S);

  // Broad uneven weathered gravel / sandy dust blotches
  for (let i = 0; i < 90; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 24 + rnd() * 78;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const warm = rnd() > 0.45;
    g.addColorStop(0, warm ? 'rgba(154, 144, 126, 0.30)' : 'rgba(116, 114, 108, 0.28)');
    g.addColorStop(1, 'rgba(130, 126, 118, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Soft longitudinal tire tracks
  for (const tx of [S * 0.30, S * 0.70]) {
    const g = ctx.createLinearGradient(tx - 48, 0, tx + 48, 0);
    g.addColorStop(0, 'rgba(84, 80, 74, 0)');
    g.addColorStop(0.5, 'rgba(84, 80, 74, 0.14)');
    g.addColorStop(1, 'rgba(84, 80, 74, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 48, 0, 96, S);
  }
  // Fine crushed stone / gravel / dust speckle
  for (let i = 0; i < 14000; i++) {
    const v = rnd();
    ctx.fillStyle = v < 0.45
      ? 'rgba(72, 68, 62, 0.22)'
      : (v < 0.80 ? 'rgba(210, 204, 192, 0.20)' : 'rgba(148, 134, 112, 0.24)');
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 2.2, 1.5 + rnd() * 2.2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * TRUE 1:1 REAL SINGLE-STORY POLICE LINES JAME MOSJID (`পুলিশ লাইনস্ জামে মসজিদ`)
 * Matches real Google Maps photos (step_92.png, step_94_shot_6.png, step_94_shot_7.png) AND user feedback:
 *  - Compact single-story (`x = 248.0..263.2`, `z = -510.2..-496.6`, wall eaves `y = 3.35m`)
 *  - 4-sided low hipped silvery galvanized tin roof (`চৌচালা টিনের চাল`) — ZERO 2nd floor, ZERO giant dome, ZERO minaret!
 *  - Lower blue-white checkerboard ceramic tiles, dark-grey plinth, dark-tinted glass windows in black frames,
 *    upper white floral ceramic frieze, gabled tin entrance canopy, arched mahogany 6-pane wooden double door
 *    in cream slatted surround, twin grey-marble side benches with single red-rose ceramic tile insets,
 *    and low freestanding royal-blue driveway signboard!
 *  - Simple humble everyday Bangladeshi mosque interior (NO stairs, NO chandeliers, NO ornate royal fixtures,
 *    strictly ZERO sacred names/books/duas — just clean floor, green Saf prayer mats, modest Mihrab niche,
 *    simple 3-step wooden Mimbar, Imam mic, Jamaat LED board, wall clock, white LED tubes & ceiling fans!).
 */
export function buildRealSingleStoryPoliceMosque({
  exteriorStatic,
  dynamicG,
  root,
  interiorGroups,
  fanKit,
  spinFans,
  seats,
  addSolidBox,
  addDoubleHingedDoorZ,
  M,
  registerMat,
}) {
  const x0 = 248.2;
  const x1 = 262.0;
  const xVeranda = 260.4;
  const z0 = -510.2;
  const z1 = -496.6;
  const cx = (x0 + xVeranda) * 0.5; // 254.3
  const cz = (z0 + z1) * 0.5;       // -503.4
  const gfY = 0.24;
  const wallTopY = 3.40;
  const wFull = x1 - x0;            // 13.8m
  const dFull = z1 - z0;            // 13.6m

  const roseSingleTex = makeMosqueRoseSingleTileTex();
  const roseSingleMat = registerMat(new THREE.MeshStandardMaterial({
    map: roseSingleTex,
    roughness: 0.34,
    metalness: 0.04,
  }));
  const driveSignTex = makePoliceDrivewayMosqueSignTex();
  const driveSignMat = registerMat(new THREE.MeshStandardMaterial({
    map: driveSignTex,
    emissive: 0xffffff,
    emissiveMap: driveSignTex,
    emissiveIntensity: 0.12,
    roughness: 0.36,
    side: THREE.DoubleSide,
  }));
  const clockTex = makeAnalogWallClockTex();
  const clockMat = registerMat(new THREE.MeshStandardMaterial({
    map: clockTex,
    roughness: 0.34,
  }));
  const plainCeilMat = M.ceilingWhiteMat || registerMat(new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    emissive: 0x3b3830,
    emissiveIntensity: 0.26,
    roughness: 0.86,
    metalness: 0.0,
  }));
  const plainWallMat = M.creamPlasterMat || registerMat(new THREE.MeshStandardMaterial({
    color: 0xf2efe8,
    roughness: 0.82,
    metalness: 0.0,
  }));
  const creamSlatsMat = registerMat(new THREE.MeshStandardMaterial({
    color: 0xece6d2,
    roughness: 0.72,
    metalness: 0.02,
  }));
  const tintedWindowMat = registerMat(new THREE.MeshPhysicalMaterial({
    color: 0x261d18,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 0.72,
    transparent: true,
    opacity: 0.70,
    envMapIntensity: 0.90,
  }));
  const benchMarbleMat = registerMat(new THREE.MeshStandardMaterial({
    color: 0xcbd2d8,
    roughness: 0.36,
    metalness: 0.04,
  }));

  // 1) Low Dark-Grey Plinth + Clean Floor + Green Saf Prayer Carpet inside + Tiled Entry Apron
  box(exteriorStatic, [wFull + 0.36, gfY, dFull + 0.36], [(x0 + x1) * 0.5, gfY * 0.5, cz], M.darkPlinthMat);
  box(exteriorStatic, [wFull - 0.12, 0.05, dFull - 0.12], [(x0 + x1) * 0.5, gfY + 0.02, cz], M.terrazzoFloorMat, { uvScale: 2.2, castShadow: false });
  // Prayer Hall neat everyday green Saf prayer carpet rotated cleanly so every Saf arch points straight WEST (Qibla!)
  const carpMesh = box(exteriorStatic, [dFull - 0.80, 0.035, xVeranda - x0 - 0.50], [cx, gfY + 0.045, cz], M.prayerCarpetMat, { uvScale: 2.6, castShadow: false });
  carpMesh.rotation.y = Math.PI * 0.5;
  // Low concrete entry threshold apron flush in front of porch (cleanly west of Main Avenue x=264.6)
  box(exteriorStatic, [2.32, 0.14, 3.80], [x1 + 1.16, 0.07, cz], M.weatheredConcreteMat, { castShadow: false });
  box(exteriorStatic, [0.42, 0.12, 3.20], [x1 + 0.16, 0.18, cz], benchMarbleMat, { castShadow: false });

  // 2) Compact Single-Story Mosque Walls (West Qibla solid; North, South & East with authentic lower blue-white checkerboard waist walls + wide dark-tinted glass windows + white blue-floral upper frieze!)
  // West Qibla solid wall
  addSolidBox(exteriorStatic, x0, x0 + 0.30, z0, z1, 0, wallTopY, plainWallMat);
  box(exteriorStatic, [0.06, 1.05, dFull + 0.06], [x0 - 0.03, gfY + 0.52, cz], M.mosqueBlueCheckMat, { uvScale: 2.2, castShadow: false });
  box(exteriorStatic, [0.06, 2.08, dFull + 0.06], [x0 - 0.03, gfY + 2.10, cz], M.mosqueFloralFriezeMat, { uvScale: 2.0, castShadow: false });

  // Helper for authentic step_92 / step_94_shot_7 tiled waist-wall + wide dark-tinted glass + upper floral frieze wall runs!
  const buildRealMosqueGlassWall = (axis, fixedCoord, a0, a1, bays, skipMidDoor = false) => {
    const total = a1 - a0;
    const step = total / bays;
    // Continuous upper white floral ceramic frieze beam (`y = 2.74..3.40`)
    if (axis === 'X') {
      box(exteriorStatic, [total + 0.12, 0.66, 0.30], [(a0 + a1) * 0.5, wallTopY - 0.33, fixedCoord], M.mosqueFloralFriezeMat, { uvScale: 2.0 });
    } else {
      box(exteriorStatic, [0.30, 0.66, total + 0.12], [fixedCoord, wallTopY - 0.33, (a0 + a1) * 0.5], M.mosqueFloralFriezeMat, { uvScale: 2.0 });
    }
    for (let i = 0; i <= bays; i++) {
      const p = a0 + i * step;
      if (axis === 'X') {
        addSolidBox(exteriorStatic, p - 0.17, p + 0.17, fixedCoord - 0.17, fixedCoord + 0.17, 0, wallTopY, M.mosqueBlueCheckMat, { uvScale: 1.8 });
      } else {
        addSolidBox(exteriorStatic, fixedCoord - 0.17, fixedCoord + 0.17, p - 0.17, p + 0.17, 0, wallTopY, M.mosqueBlueCheckMat, { uvScale: 1.8 });
      }
      if (i < bays) {
        const mid = p + step * 0.5;
        const isCenterDoor = skipMidDoor && i === Math.floor(bays / 2);
        if (isCenterDoor) continue;
        const bayW = step - 0.32;
        // Lower blue-white checkerboard waist wall (`y = gfY .. gfY + 0.96`) + dark marble sill
        if (axis === 'X') {
          addSolidBox(exteriorStatic, p + 0.16, p + step - 0.16, fixedCoord - 0.14, fixedCoord + 0.14, 0, gfY + 0.96, M.mosqueBlueCheckMat, { uvScale: 2.0 });
          box(exteriorStatic, [bayW + 0.04, 0.06, 0.32], [mid, gfY + 0.99, fixedCoord], M.darkPlinthMat, { castShadow: false });
          // Wide dark-tinted glass window in slim black aluminum frame (`y = 1.24 .. 2.74`)
          box(exteriorStatic, [bayW, 1.50, 0.05], [mid, 1.99, fixedCoord], tintedWindowMat, { castShadow: false });
          box(exteriorStatic, [bayW, 0.05, 0.09], [mid, 2.73, fixedCoord], M.darkMetalMat, { castShadow: false });
          box(exteriorStatic, [0.045, 1.50, 0.08], [mid, 1.99, fixedCoord], M.darkMetalMat, { castShadow: false });
        } else {
          addSolidBox(exteriorStatic, fixedCoord - 0.14, fixedCoord + 0.14, p + 0.16, p + step - 0.16, 0, gfY + 0.96, M.mosqueBlueCheckMat, { uvScale: 2.0 });
          box(exteriorStatic, [0.32, 0.06, bayW + 0.04], [fixedCoord, gfY + 0.99, mid], M.darkPlinthMat, { castShadow: false });
          box(exteriorStatic, [0.05, 1.50, bayW], [fixedCoord, 1.99, mid], tintedWindowMat, { castShadow: false });
          box(exteriorStatic, [0.09, 0.05, bayW], [fixedCoord, 2.73, mid], M.darkMetalMat, { castShadow: false });
          box(exteriorStatic, [0.08, 1.50, 0.045], [fixedCoord, 1.99, mid], M.darkMetalMat, { castShadow: false });
        }
      }
    }
  };

  buildRealMosqueGlassWall('X', z0 + 0.15, x0 + 0.16, x1 - 0.16, 4, false);
  buildRealMosqueGlassWall('X', z1 - 0.15, x0 + 0.16, x1 - 0.16, 4, false);
  // East Front Facade: 5 bays — center bay (index 2) is the real Arched Mahogany Entrance Door in Cream Slatted Surround!
  buildRealMosqueGlassWall('Z', x1 - 0.15, z0 + 0.16, z1 - 0.16, 5, true);

  // Cream Horizontal-Slatted Entrance Door Surround + Openable Arched Mahogany 6-Pane Double Wooden Door (exact step_94_shot_7!)
  {
    const doorHalf = 1.15;
    for (const sz of [cz - 1.32, cz + 1.32]) {
      box(exteriorStatic, [0.22, 2.52, 0.34], [x1 - 0.15, gfY + 1.26, sz], creamSlatsMat);
      for (let sy = gfY + 0.20; sy <= gfY + 2.42; sy += 0.16) {
        box(exteriorStatic, [0.24, 0.025, 0.36], [x1 - 0.15, sy, sz], M.weatheredConcreteMat, { castShadow: false });
      }
    }
    // Arched dark-mahogany wooden door head framing top of opening
    box(exteriorStatic, [0.26, 0.24, 2.56], [x1 - 0.15, gfY + 2.50, cz], creamSlatsMat);
    box(exteriorStatic, [0.28, 0.12, doorHalf * 2 + 0.14], [x1 - 0.15, gfY + 2.38, cz], M.teakMimbarMat);
    addDoubleHingedDoorZ({
      x: x1 - 0.15,
      y: gfY + 0.02,
      zCenter: cz,
      totalWidth: doorHalf * 2,
      height: 2.34,
      mat: M.teakMimbarMat,
      label: 'Police Lines Mosque Main Door',
      startOpen: true,
      minY: gfY,
    });
  }

  // 3) 4-Sided Hipped Silvery Galvanized Corrugated-Tin Roof (`চৌচালা টিনের চাল`, exact step_92.png!)
  {
    const roofW = wFull + 1.35;
    const roofD = dFull + 1.35;
    const roofEaveY = wallTopY + 0.04;
    const roofPeakH = 2.30;
    const rCx = (x0 + x1) * 0.5;
    // Build true 4-sided pyramid/hipped roof geometry (`ConeGeometry(r, h, 4)` scaled cleanly to rectangular footprint!)
    const hipGeo = new THREE.ConeGeometry(Math.SQRT1_2, roofPeakH, 4, 1, false);
    hipGeo.rotateY(Math.PI * 0.25);
    hipGeo.scale(roofW, 1.0, roofD);
    const hipMesh = new THREE.Mesh(hipGeo, M.galvRoofMat);
    hipMesh.position.set(rCx, roofEaveY + roofPeakH * 0.5, cz);
    hipMesh.castShadow = true;
    hipMesh.receiveShadow = true;
    exteriorStatic.add(hipMesh);
    // Horizontal ridge flashing cap & slim perimeter fascia gutter trim
    box(exteriorStatic, [2.6, 0.10, 0.24], [rCx, roofEaveY + roofPeakH - 0.04, cz], M.whiteSteelMat);
    box(exteriorStatic, [roofW + 0.08, 0.10, 0.08], [rCx, roofEaveY, z0 - 0.66], M.whiteSteelMat, { castShadow: false });
    box(exteriorStatic, [roofW + 0.08, 0.10, 0.08], [rCx, roofEaveY, z1 + 0.66], M.whiteSteelMat, { castShadow: false });
    box(exteriorStatic, [0.08, 0.10, roofD + 0.08], [x0 - 0.66, roofEaveY, cz], M.whiteSteelMat, { castShadow: false });
    box(exteriorStatic, [0.08, 0.10, roofD + 0.08], [x1 + 0.66, roofEaveY, cz], M.whiteSteelMat, { castShadow: false });
    // Plain flat off-white interior ceiling slab (`y = wallTopY - 0.08`)
    box(exteriorStatic, [wFull - 0.36, 0.08, dFull - 0.36], [rCx, wallTopY - 0.08, cz], plainCeilMat, { castShadow: false });
  }

  // 4) Projecting Gabled Corrugated-Tin Entrance Porch Canopy + Twin Light-Grey Marble Rose-Tiled Benches (exact step_94_shot_7!)
  {
    const pX0 = x1 + 0.04;
    const pX1 = x1 + 2.25;
    const pCx = (pX0 + pX1) * 0.5;
    const pEaveY = 2.66;
    const pW = pX1 - pX0;
    const benchOffZ = 1.48;

    // 4 slender galvanized steel pipe posts anchored on bench outer corners + red-oxide steel truss beams
    for (const pz of [cz - benchOffZ, cz + benchOffZ]) {
      cylinder(exteriorStatic, 0.036, 0.040, pEaveY - 0.12, [pX1 - 0.16, (pEaveY - 0.12) * 0.5 + 0.12, pz], M.whiteSteelMat, 8);
      box(exteriorStatic, [pW, 0.055, 0.055], [pCx, pEaveY, pz], M.rustBracketMat);
    }
    // Red-oxide front gable A-frame truss
    box(exteriorStatic, [0.05, 0.055, benchOffZ * 2 + 0.12], [pX1 - 0.16, pEaveY, cz], M.rustBracketMat);
    cylinder(exteriorStatic, 0.025, 0.025, 0.56, [pX1 - 0.16, pEaveY + 0.28, cz], M.rustBracketMat, 6);
    rodBetween(exteriorStatic, [pX1 - 0.16, pEaveY, cz - benchOffZ - 0.32], [pX1 - 0.16, pEaveY + 0.56, cz], 0.028, M.rustBracketMat, 5);
    rodBetween(exteriorStatic, [pX1 - 0.16, pEaveY, cz + benchOffZ + 0.32], [pX1 - 0.16, pEaveY + 0.56, cz], 0.028, M.rustBracketMat, 5);
    // Twin gabled corrugated-tin canopy roof slopes
    const slopeHalfZ = 2.15;
    const pitch = 0.28;
    const sN = box(exteriorStatic, [pW + 0.42, 0.06, slopeHalfZ], [pCx + 0.06, pEaveY + 0.28, cz - 0.96], M.galvRoofMat, { uvScale: 1.6 });
    sN.rotation.x = -pitch;
    const sS = box(exteriorStatic, [pW + 0.42, 0.06, slopeHalfZ], [pCx + 0.06, pEaveY + 0.28, cz + 0.96], M.galvRoofMat, { uvScale: 1.6 });
    sS.rotation.x = pitch;
    box(exteriorStatic, [pW + 0.44, 0.08, 0.18], [pCx + 0.06, pEaveY + 0.58, cz], M.whiteSteelMat);

    // Twin Built-in Light-Grey Marble Porch Side Benches w/ Sloped Front Cheeks & Single Red-Rose Tile Inset (step_94_shot_7!)
    for (const [bz, dir] of [[cz - benchOffZ, -1], [cz + benchOffZ, 1]]) {
      // Bench seat body + outer low backrest cheek
      box(exteriorStatic, [1.76, 0.46, 0.52], [x1 + 0.98, 0.30, bz], benchMarbleMat);
      box(exteriorStatic, [1.80, 0.84, 0.16], [x1 + 0.98, 0.50, bz + dir * 0.24], benchMarbleMat);
      // Outer side clad in blue-white checkerboard tile (step_94_shot_6!)
      box(exteriorStatic, [1.74, 0.78, 0.04], [x1 + 0.98, 0.49, bz + dir * 0.34], M.mosqueBlueCheckMat, { uvScale: 1.6, castShadow: false });
      // Crisp single white ceramic tile with red-rose vase centered on East front cheek!
      const rosePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.36), roseSingleMat);
      rosePlane.position.set(x1 + 1.90, 0.50, bz + dir * 0.06);
      rosePlane.rotation.y = Math.PI * 0.5;
      exteriorStatic.add(rosePlane);
      seats.push({ x: x1 + 0.98, y: 0.56, z: bz - dir * 0.04, yaw: dir < 0 ? 0 : Math.PI, label: 'Mosque Front Bench' });
    }

    // Authentic Low Freestanding Royal-Blue Mosque Signboard (`পুলিশ লাইনস্ জামে মসজিদ · খুলনা জেলা`, step_94_shot_6!)
    const sx = x1 + 0.90;
    const sz = z1 - 0.65;
    cylinder(exteriorStatic, 0.032, 0.036, 1.38, [sx, 0.69, sz - 0.78], M.whiteSteelMat, 6);
    cylinder(exteriorStatic, 0.032, 0.036, 1.38, [sx, 0.69, sz + 0.78], M.whiteSteelMat, 6);
    box(exteriorStatic, [0.07, 0.76, 1.84], [sx, 1.02, sz], M.darkMetalMat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.70, 1.76), driveSignMat);
    board.position.set(sx, 1.02, sz);
    dynamicG.add(board);
  }

  // 5) Simple Modest Covered Ozu Khana tucked neatly along South Side (`z1 + 0.1..z1 + 2.0`, 4 taps, plain tin lean-to!)
  {
    const ox = cx - 0.8;
    const oz = z1 + 1.05;
    box(exteriorStatic, [5.4, 0.12, 1.95], [ox, 0.06, oz], M.weatheredConcreteMat, { castShadow: false });
    box(exteriorStatic, [5.2, 0.05, 0.28], [ox, 0.11, z1 + 0.68], M.drainDarkMat, { castShadow: false });
    box(exteriorStatic, [5.4, 0.78, 0.34], [ox, 0.44, z1 + 0.24], M.mosqueBlueCheckMat, { uvScale: 1.6 });
    const oRoof = box(exteriorStatic, [5.6, 0.07, 2.20], [ox, 2.66, oz + 0.08], M.galvRoofMat, { uvScale: 1.8 });
    oRoof.rotation.x = 0.14;
    for (const px of [ox - 2.5, ox, ox + 2.5]) {
      cylinder(exteriorStatic, 0.045, 0.050, 2.48, [px, 1.28, z1 + 1.96], M.whiteSteelMat, 8);
    }
    for (let tx = ox - 1.8; tx <= ox + 1.8; tx += 1.2) {
      cylinder(exteriorStatic, 0.018, 0.018, 0.48, [tx, 0.64, z1 + 0.44], M.chromeMat, 6);
      const sp = cylinder(exteriorStatic, 0.014, 0.014, 0.18, [tx, 0.76, z1 + 0.52], M.chromeMat, 6);
      sp.rotation.x = Math.PI * 0.5;
      box(exteriorStatic, [0.34, 0.34, 0.34], [tx, 0.26, z1 + 1.48], M.weatheredConcreteMat, { castShadow: false });
    }
  }

  // 6) HUMBLE, SIMPLE EVERYDAY BANGLADESHI MOSQUE INTERIOR (NO stairs, NO chandeliers, NO 2nd floor, ZERO sacred books/names!)
  {
    const mosqInt = new THREE.Group();
    mosqInt.name = 'PoliceLinesInt_SimpleMosjid1F';
    const ceilY = wallTopY - 0.12;

    // 2 Simple Slim Square Interior Concrete Support Columns
    for (const pz of [cz - 3.0, cz + 3.0]) {
      box(mosqInt, [0.32, wallTopY - gfY, 0.32], [254.2, (gfY + wallTopY) * 0.5, pz], plainWallMat);
      box(mosqInt, [0.36, 0.16, 0.36], [254.2, gfY + 0.08, pz], M.darkPlinthMat, { castShadow: false });
    }

    // Simple Clean Ceramic Tile Lower Dado along West Qibla interior wall (`1.12m` tall)
    box(mosqInt, [0.05, 1.12, dFull - 0.60], [x0 + 0.33, gfY + 0.56, cz], M.mosqueBlueCheckMat, { uvScale: 2.0, castShadow: false });

    // Modest Recessed Qibla Mihrab Niche (genuine shallow 3D alcove framed in clean everyday white-and-blue tile trim — NO gold, NO chandelier!)
    box(mosqInt, [0.34, 2.54, 0.34], [x0 + 0.48, gfY + 1.27, cz - 0.96], plainWallMat);
    box(mosqInt, [0.34, 2.54, 0.34], [x0 + 0.48, gfY + 1.27, cz + 0.96], plainWallMat);
    box(mosqInt, [0.36, 0.32, 2.28], [x0 + 0.48, gfY + 2.40, cz], plainWallMat);
    box(mosqInt, [0.06, 2.24, 1.62], [x0 + 0.35, gfY + 1.12, cz], M.mosqueFloralFriezeMat, { uvScale: 1.5, castShadow: false });
    box(mosqInt, [0.08, 0.10, 1.92], [x0 + 0.66, gfY + 2.26, cz], M.mosqueBlueCheckMat, { castShadow: false });
    box(mosqInt, [0.08, 2.24, 0.12], [x0 + 0.66, gfY + 1.12, cz - 0.84], M.mosqueBlueCheckMat, { castShadow: false });
    box(mosqInt, [0.08, 2.24, 0.12], [x0 + 0.66, gfY + 1.12, cz + 0.84], M.mosqueBlueCheckMat, { castShadow: false });

    // Simple Everyday 3-Step Wooden Mimbar + Imam Microphone Stand
    box(mosqInt, [1.08, 0.30, 0.86], [x0 + 0.96, gfY + 0.15, cz - 2.05], M.teakMimbarMat);
    box(mosqInt, [0.74, 0.60, 0.86], [x0 + 0.79, gfY + 0.30, cz - 2.05], M.teakMimbarMat);
    box(mosqInt, [0.42, 0.90, 0.86], [x0 + 0.63, gfY + 0.45, cz - 2.05], M.teakMimbarMat);
    cylinder(mosqInt, 0.012, 0.016, 1.28, [x0 + 1.05, gfY + 0.64, cz + 0.35], M.chromeMat, 6);

    // Everyday Digital Jamaat Time Board + Simple Round Wall Clock + 2 Simple PA Wall Speakers
    const jb = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.20), M.jamaatBoardMat);
    jb.position.set(x0 + 0.36, gfY + 1.85, cz + 2.45);
    jb.rotation.y = Math.PI * 0.5;
    mosqInt.add(jb);
    const clk = new THREE.Mesh(new THREE.CircleGeometry(0.22, 18), clockMat);
    clk.position.set(x0 + 0.36, gfY + 2.45, cz - 3.30);
    clk.rotation.y = Math.PI * 0.5;
    mosqInt.add(clk);
    for (const sz of [z0 + 0.65, z1 - 0.65]) {
      box(mosqInt, [0.22, 0.34, 0.18], [x0 + 0.45, gfY + 2.55, sz], M.whiteSteelMat, { castShadow: false });
    }

    // Simple Plain White LED Ceiling Tube Lights + GPU-Instanced Everyday White Bangladeshi Ceiling Fans (6 fans, ZERO chandeliers!)
    for (const [lx, lz] of [[251.2, cz - 2.8], [251.2, cz + 2.8], [257.2, cz - 2.8], [257.2, cz + 2.8]]) {
      box(mosqInt, [1.35, 0.045, 0.12], [lx, ceilY - 0.02, lz], M.indoorTubeMat, { castShadow: false });
    }
    for (const [fx, fz] of [
      [251.2, cz - 4.4], [251.2, cz], [251.2, cz + 4.4],
      [257.2, cz - 4.4], [257.2, cz], [257.2, cz + 4.4],
    ]) {
      fanKit.createFanAssembly(mosqInt, null, spinFans, fx, ceilY, fz, 0.42);
    }

    // Simple Everyday Wooden Shoe Rack right inside the East Door
    for (const sy of [0.16, 0.46, 0.76]) {
      box(mosqInt, [0.36, 0.04, 2.10], [x1 - 0.52, gfY + sy, z0 + 2.15], M.walnutWoodMat, { castShadow: false });
    }

    // Sittable Prayer Mats facing West Qibla
    seats.push(
      { x: 253.2, y: gfY + 0.16, z: cz, yaw: -Math.PI * 0.5, label: 'Mosque Prayer Mat (জায়নামাজ)' },
      { x: 256.8, y: gfY + 0.16, z: cz, yaw: -Math.PI * 0.5, label: 'Mosque Prayer Mat (জায়নামাজ)' },
    );

    root.add(mosqInt);
    interiorGroups.push({ group: mosqInt, cx, cz, maxDistSq: 56 * 56, lowDistSq: 26 * 26 });
    return mosqInt;
  }
}

/* ============================================================================
 * LIVING NATURE, BAKED CONTACT AO, DAPPLED SHADE, FALLEN LEAVES & SKY BIRDS
 * ========================================================================== */

function makeLinearAOStripTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0.0, 'rgba(10,12,14,0.32)');
  g.addColorStop(0.38, 'rgba(10,12,14,0.14)');
  g.addColorStop(1.0, 'rgba(10,12,14,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDappledCanopyShadeTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(81421);
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  g.addColorStop(0.0, 'rgba(10,16,12,0.32)');
  g.addColorStop(0.58, 'rgba(10,16,12,0.18)');
  g.addColorStop(1.0, 'rgba(10,16,12,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 36; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 14 + rnd() * 76;
    ctx.fillStyle = `rgba(0,0,0,${0.18 + rnd() * 0.34})`;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 6 + rnd() * 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoadPatinaTex() {
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(33901);
  ctx.clearRect(0, 0, W, H);
  for (const tx of [74, 182]) {
    const g = ctx.createLinearGradient(tx - 32, 0, tx + 32, 0);
    g.addColorStop(0.0, 'rgba(18,20,22,0)');
    g.addColorStop(0.5, 'rgba(18,20,22,0.12)');
    g.addColorStop(1.0, 'rgba(18,20,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(tx - 32, 0, 64, H);
  }
  const edgeL = ctx.createLinearGradient(0, 0, 34, 0);
  edgeL.addColorStop(0.0, 'rgba(116,106,88,0.18)');
  edgeL.addColorStop(1.0, 'rgba(116,106,88,0)');
  ctx.fillStyle = edgeL;
  ctx.fillRect(0, 0, 34, H);
  const edgeR = ctx.createLinearGradient(W, 0, W - 34, 0);
  edgeR.addColorStop(0.0, 'rgba(116,106,88,0.18)');
  edgeR.addColorStop(1.0, 'rgba(116,106,88,0)');
  ctx.fillStyle = edgeR;
  ctx.fillRect(W - 34, 0, 34, H);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(24,26,28,0.06)' : 'rgba(148,140,122,0.05)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 6 + rnd() * 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeGrassTuftTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  const blades = [
    [64, 128, 28, 42, 46, 84, 7],
    [64, 128, 44, 22, 54, 72, 7],
    [64, 128, 64, 14, 64, 70, 8],
    [64, 128, 86, 24, 74, 74, 7],
    [64, 128, 102, 44, 84, 86, 7],
    [52, 128, 16, 62, 34, 96, 6],
    [76, 128, 114, 64, 94, 96, 6],
  ];
  for (const [bx, by, tx, ty, cx, cy, w] of blades) {
    const g = ctx.createLinearGradient(bx, by, tx, ty);
    g.addColorStop(0.0, '#466a2e');
    g.addColorStop(0.55, '#68933e');
    g.addColorStop(1.0, '#8fb854');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, by);
    ctx.quadraticCurveTo(cx - w * 0.25, cy, tx, ty);
    ctx.quadraticCurveTo(cx + w * 0.25, cy, bx + w * 0.5, by);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCrossedTuftGeometry() {
  const mk = (ry) => {
    const g = new THREE.PlaneGeometry(0.32, 0.22);
    g.translate(0, 0.10, 0);
    g.rotateY(ry);
    return g.toNonIndexed();
  };
  const g1 = mk(0);
  const g2 = mk(Math.PI / 3);
  const g3 = mk((Math.PI * 2) / 3);
  const merged = mergeGeometries([g1, g2, g3], false);
  g1.dispose();
  g2.dispose();
  g3.dispose();
  return merged;
}

function buildSweptWingGeometry(side = 1) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.045);
  s.quadraticCurveTo(side * 0.13, 0.065, side * 0.29, 0.020);
  s.quadraticCurveTo(side * 0.34, -0.018, side * 0.26, -0.055);
  s.quadraticCurveTo(side * 0.12, -0.068, 0, -0.048);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s, 6);
  geo.rotateX(-Math.PI * 0.5);
  return geo;
}

function createGracefulSkyBird(bodyGeo, wingGeoL, wingGeoR, bodyMat, wingMat, beakMat, scale = 1.0) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.rotation.x = Math.PI * 0.5;
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), bodyMat);
  head.position.set(0, 0.020, 0.145);
  g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.013, 0.044, 5), beakMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.014, 0.194);
  g.add(beak);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 4), wingMat);
  tail.rotation.x = -Math.PI * 0.5;
  tail.scale.set(1.2, 1.0, 0.24);
  tail.position.set(0, 0.008, -0.17);
  g.add(tail);
  const wingL = new THREE.Mesh(wingGeoL, wingMat);
  wingL.position.set(-0.036, 0.022, 0.015);
  g.add(wingL);
  const wingR = new THREE.Mesh(wingGeoR, wingMat);
  wingR.position.set(0.036, 0.022, 0.015);
  g.add(wingR);
  g.scale.setScalar(scale);
  g.userData = { wingL, wingR };
  return g;
}

export function buildPoliceLinesCinemaAtmosphere(
  roadStatic,
  ultraDetailG,
  dynamicG,
  { shadeSpots = [], leafSpots = [] },
  registerMat,
) {
  const rnd = seededRandom(90631);

  // 1) Merged Baked Contact-AO Wall & Building Footing Skirts (1 draw call in ultraDetailG)
  const aoStripMat = registerMat(new THREE.MeshBasicMaterial({
    map: makeLinearAOStripTex(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  }));
  const aoGeos = [];
  const pushAOSkirt = (cx, cz, len, width, rotY, y = 0.048) => {
    const g = new THREE.PlaneGeometry(len, width);
    g.rotateX(-Math.PI * 0.5);
    g.rotateY(rotY);
    g.translate(cx, y, cz);
    aoGeos.push(g.toNonIndexed());
    g.dispose();
  };
  pushAOSkirt(255.1, -510.6, 14.2, 0.90, 0);
  pushAOSkirt(255.1, -496.2, 14.2, 0.90, Math.PI);
  pushAOSkirt(262.4, -503.4, 13.8, 0.90, -Math.PI * 0.5);
  pushAOSkirt(261.0, -462.0, 52.0, 1.15, -Math.PI * 0.5);
  pushAOSkirt(293.0, -488.5, 38.0, 0.95, Math.PI);
  pushAOSkirt(273.7, -508.5, 10.2, 0.90, Math.PI * 0.5);
  pushAOSkirt(262.4, -425.2, 11.5, 0.90, -Math.PI * 0.5);
  pushAOSkirt(279.5, -386.0, 52.0, 1.10, Math.PI * 0.5);
  pushAOSkirt(309.0, -412.5, 58.0, 1.10, 0);
  pushAOSkirt(256.0, -515.1, 17.0, 0.85, 0, 0.165);
  pushAOSkirt(311.5, -517.8, 74.0, 0.85, 0, 0.165);
  pushAOSkirt(349.6, -477.0, 82.0, 0.85, -Math.PI * 0.5, 0.045);
  pushAOSkirt(347.8, -387.0, 82.0, 0.85, -Math.PI * 0.5, 0.045);
  if (aoGeos.length > 0) {
    const mergedAO = mergeGeometries(aoGeos, false);
    for (const g of aoGeos) g.dispose();
    const aoMesh = new THREE.Mesh(mergedAO, aoStripMat);
    aoMesh.frustumCulled = false;
    ultraDetailG.add(aoMesh);
  }

  // 2) Merged Dappled Tree-Canopy Shade Discs (1 draw call)
  const shadeMat = registerMat(new THREE.MeshBasicMaterial({
    map: makeDappledCanopyShadeTex(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  }));
  const shadeGeos = [];
  for (const [sx, sz, rad] of shadeSpots) {
    const g = new THREE.PlaneGeometry(rad * 2, rad * 2);
    g.rotateX(-Math.PI * 0.5);
    g.translate(sx, 0.052, sz);
    shadeGeos.push(g.toNonIndexed());
    g.dispose();
  }
  if (shadeGeos.length > 0) {
    const mergedShade = mergeGeometries(shadeGeos, false);
    for (const g of shadeGeos) g.dispose();
    const shadeMesh = new THREE.Mesh(mergedShade, shadeMat);
    shadeMesh.frustumCulled = false;
    ultraDetailG.add(shadeMesh);
  }

  // 3) Subtle Police Line Road Tire-Track & Gutter Patina (1 draw call)
  const roadPatinaTex = makeRoadPatinaTex();
  roadPatinaTex.repeat.set(1, 14);
  const roadPatinaMat = registerMat(new THREE.MeshBasicMaterial({
    map: roadPatinaTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  }));
  const pRoad = new THREE.PlaneGeometry(5.1, 260.0);
  pRoad.rotateX(-Math.PI * 0.5);
  pRoad.rotateY(Math.atan2(349.5 - 353.9, 276.0));
  pRoad.translate(351.7, 0.036, -388.0);
  const patinaMesh = new THREE.Mesh(pRoad, roadPatinaMat);
  patinaMesh.frustumCulled = false;
  ultraDetailG.add(patinaMesh);

  // 4) GPU-Instanced Fallen Leaves & Krishnachura Petals beneath real compound trees (1 draw call)
  const leafGeo = new THREE.PlaneGeometry(0.16, 0.09);
  leafGeo.rotateX(-Math.PI * 0.5);
  const leafMat = registerMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }));
  const leafPts = [];
  for (const [lx, lz, spread, count, pal] of leafSpots) {
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 0.6 + Math.sqrt(rnd()) * spread;
      leafPts.push([
        lx + Math.cos(a) * d,
        0.055 + rnd() * 0.012,
        lz + Math.sin(a) * d,
        0.75 + rnd() * 0.65,
        pal[Math.floor(rnd() * pal.length)],
      ]);
    }
  }
  if (leafPts.length > 0) {
    const leafInst = new THREE.InstancedMesh(leafGeo, leafMat, leafPts.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < leafPts.length; i++) {
      const [x, y, z, sc, hex] = leafPts[i];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      dummy.scale.set(sc, 1, sc);
      dummy.updateMatrix();
      leafInst.setMatrixAt(i, dummy.matrix);
      col.setHex(hex);
      leafInst.setColorAt(i, col);
    }
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    leafInst.castShadow = false;
    leafInst.receiveShadow = false;
    leafInst.frustumCulled = false;
    ultraDetailG.add(leafInst);
  }

  // 5) Organic Scattered Natural Durba Grass Tufts along Field Edges, Pond Banks & Trees (1 draw call!)
  const grassTuftMat = registerMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeGrassTuftTex(),
    alphaTest: 0.36,
    roughness: 0.90,
    metalness: 0.0,
    side: THREE.DoubleSide,
  }));
  const tuftPts = [];
  // Irregular organic grass clusters along grassy margins & pond bank (NO straight rectangle outline!)
  for (let i = 0; i < 110; i++) {
    const gx = 272.5 + rnd() * 60.0;
    const gz = -486.0 + rnd() * 72.0;
    // Denser grass tufts along field periphery and sparser in trampled middle dirt!
    const distFromCenter = Math.hypot((gx - 296) * 0.9, gz + 452);
    if (distFromCenter < 14 && rnd() < 0.72) continue;
    tuftPts.push([gx, 0.045, gz, 0.72 + rnd() * 0.58]);
  }
  for (let gz = -410.0; gz <= -359.0; gz += 1.6) {
    tuftPts.push([237.2 + rnd() * 0.6, 0.05, gz, 0.92 + rnd() * 0.55]);
    tuftPts.push([263.5 + rnd() * 0.5, 0.05, gz, 0.80 + rnd() * 0.45]);
  }
  for (let i = 0; i < 42; i++) {
    tuftPts.push([291.5 + rnd() * 35.0, 0.05, -398.0 + rnd() * 34.0, 0.68 + rnd() * 0.44]);
  }
  if (tuftPts.length > 0) {
    const tuftInst = new THREE.InstancedMesh(buildCrossedTuftGeometry(), grassTuftMat, tuftPts.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const pal = [0x6e9444, 0x7da44e, 0x5c8038, 0x88ab56, 0x7c8e4a];
    for (let i = 0; i < tuftPts.length; i++) {
      const [x, y, z, sc] = tuftPts[i];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(i, dummy.matrix);
      col.setHex(pal[Math.floor(rnd() * pal.length)]);
      tuftInst.setColorAt(i, col);
    }
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.castShadow = false;
    tuftInst.receiveShadow = false;
    tuftInst.frustumCulled = false;
    ultraDetailG.add(tuftInst);
  }

  // 6) 8 Peaceful Swept-Wing Sky Birds Soaring High Above Field, Pond & Trees + 28 Drifting Leaves
  const atmosGroup = new THREE.Group();
  atmosGroup.name = 'PoliceLines_SkyBirdsAndDrift';
  const doveBodyMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.68, metalness: 0.0 }));
  const doveWingMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xbac6d4, roughness: 0.70, metalness: 0.0, side: THREE.DoubleSide }));
  const swallowBodyMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x39424c, roughness: 0.66, metalness: 0.0 }));
  const swallowWingMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x252c34, roughness: 0.68, metalness: 0.0, side: THREE.DoubleSide }));
  const beakMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, metalness: 0.0 }));

  const birdPts = [
    new THREE.Vector2(0.0, -0.14),
    new THREE.Vector2(0.024, -0.09),
    new THREE.Vector2(0.048, -0.02),
    new THREE.Vector2(0.052, 0.05),
    new THREE.Vector2(0.036, 0.11),
    new THREE.Vector2(0.0, 0.14),
  ];
  const birdBodyGeo = new THREE.LatheGeometry(birdPts, 8);
  const wingGeoL = buildSweptWingGeometry(-1);
  const wingGeoR = buildSweptWingGeometry(1);

  const birdSpecs = [
    { cx: 266, cz: -500, rx: 11.0, rz: 8.5, y: 14.5, speed: 0.30, phase: 0.4, scale: 1.02, isDark: false, flapRate: 9.0 },
    { cx: 268, cz: -498, rx: 12.5, rz: 9.5, y: 16.0, speed: -0.32, phase: 2.2, scale: 0.92, isDark: true, flapRate: 11.4 },
    { cx: 298, cz: -450, rx: 18.0, rz: 14.0, y: 15.2, speed: 0.27, phase: 0.9, scale: 1.06, isDark: false, flapRate: 8.8 },
    { cx: 300, cz: -448, rx: 20.0, rz: 15.0, y: 17.0, speed: -0.30, phase: 2.5, scale: 0.90, isDark: true, flapRate: 11.8 },
    { cx: 294, cz: -454, rx: 15.0, rz: 12.0, y: 13.8, speed: 0.31, phase: 4.1, scale: 1.00, isDark: false, flapRate: 9.2 },
    { cx: 302, cz: -444, rx: 21.0, rz: 14.0, y: 18.4, speed: -0.28, phase: 5.4, scale: 0.88, isDark: true, flapRate: 12.0 },
    { cx: 251, cz: -385, rx: 10.0, rz: 14.5, y: 11.6, speed: 0.34, phase: 1.2, scale: 0.92, isDark: true, flapRate: 11.6 },
    { cx: 252, cz: -383, rx: 11.5, rz: 16.0, y: 13.0, speed: -0.31, phase: 3.9, scale: 1.02, isDark: false, flapRate: 9.0 },
  ];
  const skyBirds = birdSpecs.map((spec) => {
    const mesh = createGracefulSkyBird(
      birdBodyGeo,
      wingGeoL,
      wingGeoR,
      spec.isDark ? swallowBodyMat : doveBodyMat,
      spec.isDark ? swallowWingMat : doveWingMat,
      beakMat,
      spec.scale,
    );
    atmosGroup.add(mesh);
    return { mesh, ...spec };
  });

  const driftOrigins = [
    [276.0, -414.5, 7.6, 4.2, [0xd9381e, 0xe84a27, 0xf26422]],
    [275.5, -356.0, 7.6, 4.2, [0xd9381e, 0xe84a27, 0xf26422]],
    [272.6, -482.5, 6.4, 3.6, [0x689f3f, 0xc4a842, 0x8fb040]],
    [263.6, -485.0, 6.2, 3.4, [0x789642, 0xb09844, 0x628c38]],
  ];
  const driftData = [];
  const driftInst = new THREE.InstancedMesh(leafGeo, leafMat, 28);
  const dCol = new THREE.Color();
  for (let i = 0; i < 28; i++) {
    const [ox, oz, topH, sp, pal] = driftOrigins[i % driftOrigins.length];
    driftData.push({
      ox: ox + (rnd() - 0.5) * sp * 1.8,
      oz: oz + (rnd() - 0.5) * sp * 1.8,
      topH: topH + (rnd() - 0.5) * 1.2,
      fallSpd: 0.34 + rnd() * 0.24,
      swayR: 0.42 + rnd() * 0.58,
      swaySpd: 1.0 + rnd() * 0.85,
      phase: rnd() * 14.0,
      sc: 0.88 + rnd() * 0.62,
    });
    dCol.setHex(pal[Math.floor(rnd() * pal.length)]);
    driftInst.setColorAt(i, dCol);
  }
  if (driftInst.instanceColor) driftInst.instanceColor.needsUpdate = true;
  driftInst.castShadow = false;
  driftInst.receiveShadow = false;
  driftInst.frustumCulled = false;
  atmosGroup.add(driftInst);
  dynamicG.add(atmosGroup);

  const dDummy = new THREE.Object3D();
  function updateAtmosphere(time, allowAtmos) {
    if (atmosGroup.visible !== allowAtmos) atmosGroup.visible = allowAtmos;
    if (!allowAtmos) return;
    for (let i = 0; i < skyBirds.length; i++) {
      const sb = skyBirds[i];
      const a = time * sb.speed + sb.phase;
      const px = sb.cx + Math.cos(a) * sb.rx;
      const pz = sb.cz + Math.sin(a) * sb.rz;
      const vx = -Math.sin(a) * sb.rx * sb.speed;
      const vz = Math.cos(a) * sb.rz * sb.speed;
      sb.mesh.position.set(px, sb.y + Math.sin(time * 0.9 + sb.phase * 2.0) * 0.45, pz);
      sb.mesh.rotation.y = Math.atan2(vx, vz);
      sb.mesh.rotation.z = sb.speed > 0 ? 0.22 : -0.22;
      const glide = 0.28 + 0.72 * Math.max(0, Math.sin(time * 0.85 + sb.phase));
      const flap = Math.sin(time * sb.flapRate + sb.phase * 3.0) * 0.56 * glide + 0.14 * (1 - glide);
      if (sb.mesh.userData.wingL) sb.mesh.userData.wingL.rotation.z = -flap;
      if (sb.mesh.userData.wingR) sb.mesh.userData.wingR.rotation.z = flap;
    }
    for (let i = 0; i < driftData.length; i++) {
      const dl = driftData[i];
      const span = dl.topH - 0.14;
      const prog = ((time * dl.fallSpd + dl.phase) % span) / span;
      const sw = time * dl.swaySpd + dl.phase;
      dDummy.position.set(
        dl.ox + Math.sin(sw) * dl.swayR - prog * 0.80,
        dl.topH - prog * span,
        dl.oz + Math.cos(sw * 0.82) * dl.swayR * 0.75,
      );
      dDummy.rotation.set(Math.sin(sw * 1.6) * 0.72, sw * 1.1, Math.cos(sw * 1.4) * 0.66);
      dDummy.scale.setScalar(dl.sc);
      dDummy.updateMatrix();
      driftInst.setMatrixAt(i, dDummy.matrix);
    }
    driftInst.instanceMatrix.needsUpdate = true;
  }
  updateAtmosphere(0.0, true);
  void roadStatic;
  return { atmosGroup, updateAtmosphere };
}
