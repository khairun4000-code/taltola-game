import * as THREE from 'three';

let _bdFlagTex = null;
export function getBangladeshFlagTexture() {
  if (_bdFlagTex) return _bdFlagTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 308;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#006a4e';
  ctx.fillRect(0, 0, c.width, c.height);
  const weave = ctx.createLinearGradient(0, 0, c.width, c.height);
  weave.addColorStop(0, 'rgba(255,255,255,0.06)');
  weave.addColorStop(0.5, 'rgba(0,0,0,0)');
  weave.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = weave;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#f42a41';
  ctx.beginPath();
  ctx.arc(230, 154, 96, 0, Math.PI * 2);
  ctx.fill();
  _bdFlagTex = new THREE.CanvasTexture(c);
  _bdFlagTex.colorSpace = THREE.SRGBColorSpace;
  _bdFlagTex.anisotropy = 8;
  return _bdFlagTex;
}

const _plateTexCache = new Map();
function createRedGovPlateTexture(line1, line2) {
  const key = `${line1}|${line2}`;
  if (_plateTexCache.has(key)) return _plateTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#991b1b');
  bg.addColorStop(1, '#5d0d0d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 464, 208);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px "Noto Sans Bengali", "Hind Siliguri", "Bangla MN", Arial, sans-serif';
  ctx.fillText(line1, 256, 92);
  ctx.font = 'bold 68px "Noto Sans Bengali", "Hind Siliguri", "Bangla MN", Arial, sans-serif';
  ctx.fillText(line2, 256, 174);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _plateTexCache.set(key, tex);
  return tex;
}

function drawStarPolygon(ctx, x, y, points, rOuter, rInner) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 === 0 ? rOuter : rInner;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

/**
 * Renders full connected Unicode strings (preserving Bengali conjuncts & matras natively via HarfBuzz/CoreText)
 * onto an offscreen strip and warps 2px columns seamlessly onto a circular arc.
 */
function drawCurvedTextWarped(ctx, text, font, fillStyle, strokeStyle, cx, cy, radius, totalSpanRad, midAngleRad, flipBottom = false) {
  const strip = document.createElement('canvas');
  strip.width = 1024;
  strip.height = 160;
  const sctx = strip.getContext('2d');
  sctx.font = font;
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  const metrics = sctx.measureText(text);
  const textW = Math.min(960, Math.max(40, metrics.width + 16));
  const sxStart = Math.max(0, Math.floor((strip.width - textW) * 0.5));
  if (strokeStyle) {
    sctx.lineWidth = 6;
    sctx.lineJoin = 'round';
    sctx.strokeStyle = strokeStyle;
    sctx.strokeText(text, strip.width * 0.5, strip.height * 0.52);
  }
  sctx.fillStyle = fillStyle;
  sctx.fillText(text, strip.width * 0.5, strip.height * 0.52);

  const actualSpan = Math.min(totalSpanRad, Math.max(0.35, textW / radius));
  const sliceW = 2;
  const steps = Math.max(1, Math.floor(textW / sliceW));
  const drawW = Math.max(sliceW * 1.15, ((radius * actualSpan) / steps) * 1.18);
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps - 0.5;
    const ang = flipBottom ? (midAngleRad - t * actualSpan) : (midAngleRad + t * actualSpan);
    const sx = sxStart + i * sliceW;
    ctx.save();
    ctx.translate(cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius);
    ctx.rotate(ang + (flipBottom ? -Math.PI * 0.5 : Math.PI * 0.5));
    ctx.drawImage(strip, sx, 16, sliceW, 128, -drawW * 0.5, -64, drawW, 128);
    ctx.restore();
  }
}

function drawWaterLilyShapla(ctx, cx, cy, scale, goldFill = '#fef08a', strokeCol = '#78350f') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = goldFill;
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = 3.5;

  // Outer lower wide petals
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 12, 22);
    ctx.quadraticCurveTo(s * 86, 4, s * 78, -28);
    ctx.quadraticCurveTo(s * 42, -14, s * 22, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Mid angled petals
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 8, 18);
    ctx.quadraticCurveTo(s * 62, -26, s * 46, -68);
    ctx.quadraticCurveTo(s * 16, -34, s * 10, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Center vertical crown petal
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.quadraticCurveTo(28, -34, 14, 22);
  ctx.lineTo(-14, 22);
  ctx.quadraticCurveTo(-28, -34, 0, -88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBangladeshMapSilhouette(ctx, cx, cy, scale) {
  const pts = [
    [-0.44, -0.82], [-0.18, -0.78], [0.02, -0.58], [0.34, -0.44],
    [0.64, -0.36],  [0.72, -0.14],  [0.44, -0.02], [0.36, 0.24],
    [0.54, 0.48],   [0.66, 0.88],   [0.46, 0.90],  [0.34, 0.56],
    [0.14, 0.44],   [0.02, 0.62],   [-0.18, 0.66], [-0.36, 0.54],
    [-0.48, 0.28],  [-0.36, -0.02], [-0.52, -0.26],[-0.48, -0.56],
  ];
  ctx.beginPath();
  pts.forEach(([px, py], idx) => {
    const x = cx + px * scale;
    const y = cy + py * scale;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

const _policeDoorCrestCache = new Map();
function getPoliceFrontDoorCrestTex(isWhiteBody = false) {
  if (_policeDoorCrestCache.has(isWhiteBody)) return _policeDoorCrestCache.get(isWhiteBody);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 1024);

  const cx = 512;
  const cy = 435;

  // 1. Crisp Heraldic Starburst / Laurel Backing (bright white-gold rim ensures readability on dark navy & white!)
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 22;
  ctx.fillStyle = isWhiteBody ? '#0b2256' : '#f8fafc';
  ctx.beginPath();
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const r = i % 2 === 0 ? 356 : 332;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Metallic Gold Outer Ring
  const goldGrad = ctx.createLinearGradient(cx - 320, cy - 320, cx + 320, cy + 320);
  goldGrad.addColorStop(0, '#fef08a');
  goldGrad.addColorStop(0.5, '#eab308');
  goldGrad.addColorStop(1, '#ca8a04');
  ctx.fillStyle = goldGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 326, 0, Math.PI * 2);
  ctx.fill();

  // Royal Sapphire Police Blue Outer Text Ring (#0f327a -> clear high-contrast police blue!)
  ctx.fillStyle = '#0f327a';
  ctx.beginPath();
  ctx.arc(cx, cy, 304, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();

  // Inner Red Ring & Central Royal Blue + Crimson Core
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(cx, cy, 206, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, cy, 194, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b2256';
  ctx.beginPath();
  ctx.arc(cx, cy, 166, 0, Math.PI * 2);
  ctx.fill();

  // Golden Wheat Wreath Leaves Left/Right inside Central Disc
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx, cy + 6, 134, s === -1 ? Math.PI * 0.62 : Math.PI * 0.08, s === -1 ? Math.PI * 0.92 : Math.PI * 0.38);
    ctx.stroke();
    for (let k = 0; k < 5; k++) {
      const a = s === -1 ? (Math.PI * (0.66 + k * 0.06)) : (Math.PI * (0.12 + k * 0.06));
      const lx = cx + Math.cos(a) * 134;
      const ly = cy + 6 + Math.sin(a) * 134;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - Math.cos(a) * 18, ly - Math.sin(a) * 14 - 8);
      ctx.stroke();
    }
  }

  // Radiant Golden Police Star at Center Top + Official Shapla Lily + River Boat Wave Crest
  ctx.fillStyle = '#ffffff';
  drawStarPolygon(ctx, cx, cy - 114, 5, 22, 9);
  drawWaterLilyShapla(ctx, cx, cy + 6, 1.05, '#fef08a', '#b45309');

  // Golden Stylized Boat & Two Bold Wave Bars
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(cx - 72, cy + 52);
  ctx.lineTo(cx + 72, cy + 52);
  ctx.quadraticCurveTo(cx + 46, cy + 78, cx, cy + 80);
  ctx.quadraticCurveTo(cx - 46, cy + 78, cx - 72, cy + 52);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 58, cy + 98);
  ctx.quadraticCurveTo(cx - 28, cy + 86, cx, cy + 98);
  ctx.quadraticCurveTo(cx + 28, cy + 110, cx + 58, cy + 98);
  ctx.stroke();

  // Separating Golden Stars at 9 & 3 O'clock inside the Blue Text Ring
  ctx.fillStyle = '#fde047';
  drawStarPolygon(ctx, cx - 254, cy, 5, 18, 8);
  drawStarPolygon(ctx, cx + 254, cy, 5, 18, 8);

  // Authentic Curved HarfBuzz Bengali Text on Upper Arc & Crisp BANGLADESH POLICE on Lower Arc!
  drawCurvedTextWarped(
    ctx,
    'বাংলাদেশ পুলিশ',
    'bold 62px "Noto Sans Bengali", "Hind Siliguri", "Bangla MN", Arial, sans-serif',
    '#fef08a',
    '#061332',
    cx,
    cy,
    254,
    Math.PI * 0.72,
    -Math.PI * 0.5,
    false,
  );
  drawCurvedTextWarped(
    ctx,
    'BANGLADESH POLICE',
    '900 44px "Segoe UI", Arial, sans-serif',
    '#ffffff',
    '#061332',
    cx,
    cy,
    256,
    Math.PI * 0.78,
    Math.PI * 0.5,
    true,
  );

  // Cohesive Unified Winged "VIP ESCORT" Ribbon Banner Overlapping Lower Laurel Rim
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(88, 724);
  ctx.lineTo(936, 724);
  ctx.lineTo(894, 888);
  ctx.lineTo(130, 888);
  ctx.closePath();
  ctx.fillStyle = '#0c2762';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#facc15';
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#dc2626';
  ctx.fillRect(108, 738, 808, 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(122, 862, 780, 10);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 96px "Segoe UI", "Arial Black", sans-serif';
  ctx.strokeStyle = '#071434';
  ctx.lineWidth = 8;
  ctx.strokeText('VIP ESCORT', 512, 812);
  ctx.fillText('VIP ESCORT', 512, 812);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _policeDoorCrestCache.set(isWhiteBody, tex);
  return tex;
}

const _rearDoorTexCache = new Map();
function getPoliceRearDoorTex(isWhiteBody) {
  if (_rearDoorTexCache.has(isWhiteBody)) return _rearDoorTexCache.get(isWhiteBody);
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 420;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // High-contrast chamfered Royal Police Blue & Crimson-Red Livery Sash (clearly distinct from dark midnight navy paint!)
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(58, 28);
  ctx.lineTo(1000, 28);
  ctx.lineTo(966, 392);
  ctx.lineTo(24, 392);
  ctx.closePath();
  const bandGrad = ctx.createLinearGradient(0, 28, 1000, 392);
  bandGrad.addColorStop(0, isWhiteBody ? '#0d2660' : '#18449c');
  bandGrad.addColorStop(1, isWhiteBody ? '#143884' : '#123378');
  ctx.fillStyle = bandGrad;
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.restore();

  // Sharp Crimson Upper Tactical Stripe + Gold Lower Trim
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(54, 42, 926, 28);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(36, 348, 922, 24);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 176px "Noto Sans Bengali", "Hind Siliguri", "Bangla MN", Arial, sans-serif';
  ctx.strokeStyle = '#071434';
  ctx.lineWidth = 10;
  ctx.strokeText('পুলিশ', 512, 184);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('পুলিশ', 512, 184);

  ctx.font = '900 44px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('BANGLADESH POLICE', 512, 304);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _rearDoorTexCache.set(isWhiteBody, tex);
  return tex;
}

let _govSealTex = null;
function getGovSealTex() {
  if (_govSealTex) return _govSealTex;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 1024);
  const cx = 512;
  const cy = 512;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, cy, 446, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Crisp Crimson-Red & Emerald-Green ceremonial rings
  ctx.lineWidth = 32;
  ctx.strokeStyle = '#c81e1e';
  ctx.beginPath();
  ctx.arc(cx, cy, 426, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 10;
  ctx.strokeStyle = '#047857';
  ctx.beginPath();
  ctx.arc(cx, cy, 388, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ca8a04';
  ctx.beginPath();
  ctx.arc(cx, cy, 252, 0, Math.PI * 2);
  ctx.stroke();

  // Vivid Crimson Sun Disc + Emerald Center Circle
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, cy, 236, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#006a4e';
  ctx.beginPath();
  ctx.arc(cx, cy, 174, 0, Math.PI * 2);
  ctx.fill();

  // Crisp Golden Map of Bangladesh centered inside emblem
  ctx.fillStyle = '#fde047';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 4;
  drawBangladeshMapSilhouette(ctx, cx, cy - 8, 124);

  // 4 Gold Stars + Golden Bottom Bar
  ctx.fillStyle = '#fef08a';
  drawStarPolygon(ctx, cx - 144, cy - 144, 5, 19, 8);
  drawStarPolygon(ctx, cx + 144, cy - 144, 5, 19, 8);
  drawStarPolygon(ctx, cx - 186, cy - 52, 5, 17, 7);
  drawStarPolygon(ctx, cx + 186, cy - 52, 5, 17, 7);
  ctx.fillRect(cx - 70, cy + 120, 140, 11);

  // Separator stars at 9 & 3 o'clock
  ctx.fillStyle = '#b91c1c';
  drawStarPolygon(ctx, cx - 320, cy, 5, 18, 8);
  drawStarPolygon(ctx, cx + 320, cy, 5, 18, 8);

  // HarfBuzz-shaped Intact Bengali Curved Text (ZERO dotted circles or split conjuncts!)
  drawCurvedTextWarped(
    ctx,
    'গণপ্রজাতন্ত্রী বাংলাদেশ',
    'bold 56px "Noto Sans Bengali", "Hind Siliguri", "Bangla MN", Arial, sans-serif',
    '#064e3b',
    null,
    cx,
    cy,
    318,
    Math.PI * 0.78,
    -Math.PI * 0.5,
    false,
  );
  drawCurvedTextWarped(
    ctx,
    'সরকার · BANGLADESH GOVT',
    'bold 46px "Noto Sans Bengali", "Segoe UI", Arial, sans-serif',
    '#991b1b',
    null,
    cx,
    cy,
    324,
    Math.PI * 0.78,
    Math.PI * 0.5,
    true,
  );

  _govSealTex = new THREE.CanvasTexture(c);
  _govSealTex.colorSpace = THREE.SRGBColorSpace;
  _govSealTex.anisotropy = 8;
  return _govSealTex;
}

const _hoodPoliceTexCache = new Map();
function getHoodPoliceTex(colorHex = '#ffffff') {
  if (_hoodPoliceTexCache.has(colorHex)) return _hoodPoliceTexCache.get(colorHex);
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 220;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const isDarkInk = /^#[0-5]/i.test(colorHex);
  ctx.font = '900 156px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = isDarkInk ? 'rgba(255, 255, 255, 0.9)' : 'rgba(6, 15, 36, 0.85)';
  ctx.strokeText('POLICE', 384, 114);
  ctx.fillStyle = colorHex;
  ctx.fillText('POLICE', 384, 114);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _hoodPoliceTexCache.set(colorHex, tex);
  return tex;
}

const _projectedDecalGeoCache = new Map();

/**
 * High-density surface wrap with smooth neighbor hole-filling,
 * flush micro-offset & automotive clearcoated Physical vinyl so police decals hug curved bodywork without crinkles.
 * Uses 1-pass orthonormal triangle-to-grid projection + world AABB/material culling + geometry caching
 * (bit-for-bit equivalent to grid raycasting, ~500x faster on high-poly GLB vehicles).
 */
function buildProjectedDecal({
  rayTargets,
  parentGroup,
  toLocalInv,
  centerOrigin,
  rayDir,
  uAxis,
  vAxis,
  width,
  height,
  segU = 22,
  segV = 12,
  offset = 0.0028,
  texture,
  flipU = false,
  renderOrder = 3,
  cacheKey = null,
}) {
  if (!rayTargets.length) return null;

  let geo = cacheKey ? _projectedDecalGeoCache.get(cacheKey) : null;
  if (!geo) {
    const cols = segU + 1;
    const rows = segV + 1;
    const totalPts = rows * cols;
    const maxDist = 1.8;
    const halfW = width * 0.5;
    const halfH = height * 0.5;
    const fallbackNormal = rayDir.clone().negate().normalize();

    // Pre-compute swept world AABB of the decal ray bundle to skip non-overlapping meshes immediately
    const frustumBox = new THREE.Box3();
    const cornerPt = new THREE.Vector3();
    for (const su of [-halfW, halfW]) {
      for (const sv of [-halfH, halfH]) {
        for (const sd of [0, maxDist]) {
          cornerPt.copy(centerOrigin)
            .addScaledVector(uAxis, su)
            .addScaledVector(vAxis, sv)
            .addScaledVector(rayDir, sd);
          frustumBox.expandByPoint(cornerPt);
        }
      }
    }
    frustumBox.expandByScalar(0.05);

    const bestDist = new Float32Array(totalPts);
    bestDist.fill(maxDist);
    const bestValid = new Uint8Array(totalPts);
    const bestNx = new Float32Array(totalPts);
    const bestNy = new Float32Array(totalPts);
    const bestNz = new Float32Array(totalPts);
    for (let i = 0; i < totalPts; i++) {
      bestNx[i] = fallbackNormal.x;
      bestNy[i] = fallbackNormal.y;
      bestNz[i] = fallbackNormal.z;
    }

    const meshWorldBox = new THREE.Box3();
    const vA = new THREE.Vector3();
    const vB = new THREE.Vector3();
    const vC = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const faceN = new THREE.Vector3();

    const ox = centerOrigin.x;
    const oy = centerOrigin.y;
    const oz = centerOrigin.z;
    const ux = uAxis.x; const uy = uAxis.y; const uz = uAxis.z;
    const vx = vAxis.x; const vy = vAxis.y; const vz = vAxis.z;
    const dx = rayDir.x; const dy = rayDir.y; const dz = rayDir.z;

    for (let ti = 0; ti < rayTargets.length; ti++) {
      const obj = rayTargets[ti];
      const geom = obj?.geometry;
      const posAttr = geom?.attributes?.position;
      if (!posAttr) continue;

      const m = Array.isArray(obj.material) ? obj.material[0] : obj.material;
      const mn = (m?.name || '').toLowerCase();
      const hn = (obj.name || '').toLowerCase();
      if (m && (m.transparent || /glass|window|headlight|taillight|shadow|mirror|handle/i.test(`${mn} ${hn}`))) continue;

      if (!geom.boundingBox) geom.computeBoundingBox();
      if (geom.boundingBox) {
        meshWorldBox.copy(geom.boundingBox).applyMatrix4(obj.matrixWorld);
        if (!meshWorldBox.intersectsBox(frustumBox)) continue;
      }

      const matSide = m?.side ?? THREE.FrontSide;
      const me = obj.matrixWorld.elements;
      // Compose local-to-decal (u, v, d) projection rows once per mesh: zero per-vertex allocations
      const u0 = me[0] * ux + me[1] * uy + me[2] * uz;
      const u1 = me[4] * ux + me[5] * uy + me[6] * uz;
      const u2 = me[8] * ux + me[9] * uy + me[10] * uz;
      const u3 = (me[12] - ox) * ux + (me[13] - oy) * uy + (me[14] - oz) * uz;

      const v0 = me[0] * vx + me[1] * vy + me[2] * vz;
      const v1 = me[4] * vx + me[5] * vy + me[6] * vz;
      const v2 = me[8] * vx + me[9] * vy + me[10] * vz;
      const v3 = (me[12] - ox) * vx + (me[13] - oy) * vy + (me[14] - oz) * vz;

      const d0 = me[0] * dx + me[1] * dy + me[2] * dz;
      const d1 = me[4] * dx + me[5] * dy + me[6] * dz;
      const d2 = me[8] * dx + me[9] * dy + me[10] * dz;
      const d3 = (me[12] - ox) * dx + (me[13] - oy) * dy + (me[14] - oz) * dz;

      const idxAttr = geom.index;
      const idxArr = idxAttr ? idxAttr.array : null;
      const triCount = idxArr ? Math.floor(idxArr.length / 3) : Math.floor(posAttr.count / 3);
      const invW = segU / width;
      const invH = segV / height;

      for (let t = 0; t < triCount; t++) {
        const i0 = idxArr ? idxArr[t * 3] : t * 3;
        const i1 = idxArr ? idxArr[t * 3 + 1] : t * 3 + 1;
        const i2 = idxArr ? idxArr[t * 3 + 2] : t * 3 + 2;

        const ax = posAttr.getX(i0); const ay = posAttr.getY(i0); const az = posAttr.getZ(i0);
        const bx = posAttr.getX(i1); const by = posAttr.getY(i1); const bz = posAttr.getZ(i1);
        const cx = posAttr.getX(i2); const cy = posAttr.getY(i2); const cz = posAttr.getZ(i2);

        const ua = u0 * ax + u1 * ay + u2 * az + u3;
        const ub = u0 * bx + u1 * by + u2 * bz + u3;
        const uc = u0 * cx + u1 * cy + u2 * cz + u3;
        const minU = ua < ub ? (ua < uc ? ua : uc) : (ub < uc ? ub : uc);
        if (minU > halfW) continue;
        const maxU = ua > ub ? (ua > uc ? ua : uc) : (ub > uc ? ub : uc);
        if (maxU < -halfW) continue;

        const va = v0 * ax + v1 * ay + v2 * az + v3;
        const vb = v0 * bx + v1 * by + v2 * bz + v3;
        const vc = v0 * cx + v1 * cy + v2 * cz + v3;
        const minV = va < vb ? (va < vc ? va : vc) : (vb < vc ? vb : vc);
        if (minV > halfH) continue;
        const maxV = va > vb ? (va > vc ? va : vc) : (vb > vc ? vb : vc);
        if (maxV < -halfH) continue;

        const da = d0 * ax + d1 * ay + d2 * az + d3;
        const db = d0 * bx + d1 * by + d2 * bz + d3;
        const dc = d0 * cx + d1 * cy + d2 * cz + d3;
        const minD = da < db ? (da < dc ? da : dc) : (db < dc ? db : dc);
        if (minD >= maxDist) continue;
        const maxD = da > db ? (da > dc ? da : dc) : (db > dc ? db : dc);
        if (maxD < 0) continue;

        const du1 = ub - ua; const dv1 = vb - va;
        const du2 = uc - ua; const dv2 = vc - va;
        const denom = du1 * dv2 - du2 * dv1;
        if (Math.abs(denom) < 1e-10) continue;

        const cMin = Math.max(0, Math.ceil((minU + halfW) * invW - 1e-5));
        const cMax = Math.min(segU, Math.floor((maxU + halfW) * invW + 1e-5));
        if (cMin > cMax) continue;
        const rMin = Math.max(0, Math.ceil((minV + halfH) * invH - 1e-5));
        const rMax = Math.min(segV, Math.floor((maxV + halfH) * invH + 1e-5));
        if (rMin > rMax) continue;

        // World face normal (computed only for the ~1% of triangles overlapping the decal patch)
        vA.set(ax, ay, az).applyMatrix4(obj.matrixWorld);
        vB.set(bx, by, bz).applyMatrix4(obj.matrixWorld);
        vC.set(cx, cy, cz).applyMatrix4(obj.matrixWorld);
        e1.subVectors(vB, vA);
        e2.subVectors(vC, vA);
        faceN.crossVectors(e1, e2);
        const nLen = faceN.length();
        if (nLen < 1e-10) continue;
        faceN.multiplyScalar(1 / nLen);

        const rayDotN = faceN.dot(rayDir);
        if (matSide === THREE.FrontSide && rayDotN >= 0) continue;
        if (matSide === THREE.BackSide && rayDotN <= 0) continue;
        if (faceN.dot(fallbackNormal) < 0) faceN.negate();

        const invDenom = 1 / denom;
        for (let r = rMin; r <= rMax; r++) {
          const vg = (r / segV - 0.5) * height;
          const pv = vg - va;
          const rowOff = r * cols;
          for (let c = cMin; c <= cMax; c++) {
            const ug = (c / segU - 0.5) * width;
            const pu = ug - ua;
            const w1 = (pu * dv2 - pv * du2) * invDenom;
            if (w1 < -1e-4 || w1 > 1.0001) continue;
            const w2 = (du1 * pv - dv1 * pu) * invDenom;
            if (w2 < -1e-4 || (w1 + w2) > 1.0001) continue;
            const w0 = 1 - w1 - w2;
            const dist = w0 * da + w1 * db + w2 * dc;
            const idx = rowOff + c;
            if (dist >= 0 && dist < bestDist[idx]) {
              bestDist[idx] = dist;
              bestValid[idx] = 1;
              bestNx[idx] = faceN.x;
              bestNy[idx] = faceN.y;
              bestNz[idx] = faceN.z;
            }
          }
        }
      }
    }

    const validDists = [];
    for (let i = 0; i < totalPts; i++) {
      if (bestValid[i]) validDists.push(bestDist[i]);
    }
    validDists.sort((a, b) => a - b);
    const medianDist = validDists.length > 0 ? validDists[Math.floor(validDists.length * 0.5)] : 0.72;

    // Seed valid points and dilate cleanly into any missed corners so convex edges stay smooth!
    const gridDist = new Float32Array(totalPts);
    const gridValid = new Uint8Array(totalPts);
    for (let i = 0; i < totalPts; i++) {
      if (bestValid[i] && Math.abs(bestDist[i] - medianDist) <= 0.12) {
        gridDist[i] = bestDist[i];
        gridValid[i] = 1;
      } else {
        gridDist[i] = medianDist;
        gridValid[i] = 0;
      }
    }
    const dilDist = new Float32Array(gridDist);
    const dilValid = new Uint8Array(gridValid);
    for (let pass = 0; pass < 4; pass++) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          if (gridValid[idx]) continue;
          let sum = 0;
          let cnt = 0;
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
              const ni = rr * cols + cc;
              if (gridValid[ni]) { sum += gridDist[ni]; cnt++; }
            }
          }
          if (cnt > 0) { dilDist[idx] = sum / cnt; dilValid[idx] = 1; }
        }
      }
      gridDist.set(dilDist);
      gridValid.set(dilValid);
    }
    const smoothDist = new Float32Array(gridDist);
    for (let pass = 0; pass < 2; pass++) {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c;
          let sum = gridDist[idx] * 2.0;
          let wSum = 2.0;
          for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const rr = r + dr;
            const cc = c + dc;
            if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) {
              sum += gridDist[rr * cols + cc];
              wSum += 1.0;
            }
          }
          smoothDist[idx] = sum / wSum;
        }
      }
      gridDist.set(smoothDist);
    }

    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const probeOrigin = new THREE.Vector3();
    const nW = new THREE.Vector3();

    for (let r = 0; r < rows; r++) {
      const vf = r / segV;
      const oyOff = (vf - 0.5) * height;
      for (let c = 0; c < cols; c++) {
        const uf = c / segU;
        const oxOff = (uf - 0.5) * width;
        const idx = r * cols + c;
        nW.set(bestNx[idx], bestNy[idx], bestNz[idx]);
        // Never pull convex door center bulges deeper inside the mesh than actual hit dist!
        const useDist = (bestValid[idx] && bestDist[idx] <= gridDist[idx] + 0.015) ? bestDist[idx] : gridDist[idx];
        probeOrigin.copy(centerOrigin)
          .addScaledVector(uAxis, oxOff)
          .addScaledVector(vAxis, oyOff)
          .addScaledVector(rayDir, useDist)
          .addScaledVector(nW, offset)
          .applyMatrix4(toLocalInv);
        positions.push(probeOrigin.x, probeOrigin.y, probeOrigin.z);

        nW.transformDirection(toLocalInv).normalize();
        normals.push(nW.x, nW.y, nW.z);
        uvs.push(flipU ? 1 - uf : uf, vf);
      }
    }

    const crossUv = new THREE.Vector3().crossVectors(uAxis, vAxis);
    const flipWinding = crossUv.dot(fallbackNormal) < 0;
    for (let r = 0; r < segV; r++) {
      for (let c = 0; c < segU; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = (r + 1) * cols + c;
        const e = d + 1;
        if (flipWinding) {
          indices.push(a, e, b, a, d, e);
        } else {
          indices.push(a, b, e, a, e, d);
        }
      }
    }

    geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    if (cacheKey) _projectedDecalGeoCache.set(cacheKey, geo);
  }

  const mat = new THREE.MeshPhysicalMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.015,
    roughness: 0.14,
    metalness: 0.06,
    clearcoat: 0.94,
    clearcoatRoughness: 0.045,
    envMapIntensity: 0.85,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: texture,
    emissiveIntensity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'BDPoliceSurfaceDecal';
  mesh.renderOrder = renderOrder;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parentGroup.add(mesh);
  return mesh;
}

function raycastSurfacePoint(rayTargets, origin, dir, fallbackPt) {
  const rc = new THREE.Raycaster(origin, dir, 0, 1.9);
  const filtered = [];
  for (let i = 0; i < rayTargets.length; i++) {
    const o = rayTargets[i];
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    const mn = (m?.name || '').toLowerCase();
    if (m && (m.transparent || /glass|window|headlight|taillight|shadow/i.test(mn))) continue;
    filtered.push(o);
  }
  const hits = rc.intersectObjects(filtered, false);
  if (hits.length && hits[0].distance < 1.9) return hits[0].point.clone();
  return fallbackPt.clone();
}

function addSmoothTube(points, radius, material, parent, tubularSegs = 28, radialSegs = 10, shadowExtras = null) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', 0.28);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false), material);
  parent.add(mesh);
  if (shadowExtras) shadowExtras.push(mesh);
  return mesh;
}

function buildPlateAssembly(line1, line2, width = 0.34, height = 0.165) {
  const grp = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.72, roughness: 0.28 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.022, height + 0.022, 0.014), frameMat);
  const faceMat = new THREE.MeshStandardMaterial({
    map: createRedGovPlateTexture(line1, line2),
    roughness: 0.32,
    metalness: 0.08,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: createRedGovPlateTexture(line1, line2),
    emissiveIntensity: 0.12,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  face.position.z = 0.008;
  grp.add(frame, face);
  return grp;
}

function buildPASirenSpeakerHorn(pos, mat, parent) {
  const hornGrp = new THREE.Group();
  hornGrp.name = 'PolicePASirenSpeaker';
  hornGrp.position.set(...pos);
  const driver = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.064, 12), mat);
  driver.rotation.x = Math.PI * 0.5;
  const bell = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.082, 0.072), mat);
  bell.position.z = 0.042;
  const throat = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.060, 0.018), new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.9 }));
  throat.position.z = 0.072;
  hornGrp.add(driver, bell, throat);
  parent.add(hornGrp);
  return hornGrp;
}

export function createBangladeshPoliceKit({
  config,
  bodyTiltGroup,
  orientedWrapper,
  carDoors,
  glossyMaterials = [],
  carShadowMeshes = [],
  policeStrobeUnits = null,
  overrideKitSpec = null,
  getAudioCtx,
  getMasterOut,
}) {
  const kitSpec = overrideKitSpec || config?.policeKit;
  if (!kitSpec) return null;

  bodyTiltGroup.updateMatrixWorld(true);
  orientedWrapper.updateMatrixWorld(true);
  const invBody = new THREE.Matrix4().copy(bodyTiltGroup.matrixWorld).invert();

  const allBodyTargets = [];
  orientedWrapper.traverse((ch) => {
    if (!ch.isMesh || !ch.visible) return;
    if (/CarShadowProxy/i.test(ch.name || '')) return;
    allBodyTargets.push(ch);
  });
  const getDoorMeshes = (key) => {
    const arr = [];
    const d = carDoors?.[key];
    if (d?.pivot) {
      d.pivot.updateMatrixWorld(true);
      d.pivot.traverse((ch) => {
        if (ch.isMesh && ch.visible) arr.push(ch);
      });
    }
    return arr.length ? arr : allBodyTargets;
  };

  const toWorldPt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(bodyTiltGroup.matrixWorld);
  const toWorldDir = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(bodyTiltGroup.matrixWorld).normalize();
  const shadowExtras = [];
  const strobeTargets = [];
  const animatedFlags = [];

  const isSedan = kitSpec.variant === 'vip_sedan';
  const isLC300 = kitSpec.variant === 'vip_prado';
  const isWhitePolice = kitSpec.variant === 'white_police';
  const isNavyPolice = kitSpec.variant === 'navy_police';

  // 1. High-Contrast Retroreflective Official Emblems & Beltline Police Door Livery
  const frontDoorZ = isLC300 ? 0.36 : (isSedan ? 0.34 : (isWhitePolice ? 0.36 : 0.34));
  const frontDoorY = isSedan ? 0.65 : (isWhitePolice ? 0.80 : (isLC300 ? 0.84 : 0.81));
  const frontBadgeTex = (isNavyPolice || isWhitePolice) ? getPoliceFrontDoorCrestTex(isWhitePolice) : getGovSealTex();
  const frontBadgeSz = isSedan ? 0.31 : (isWhitePolice ? 0.36 : (isLC300 ? 0.32 : 0.38));

  for (const [key, side] of [['FL', 1], ['FR', -1]]) {
    const parentDoor = carDoors?.[key]?.pivot || orientedWrapper;
    parentDoor.updateMatrixWorld(true);
    const invDoor = new THREE.Matrix4().copy(parentDoor.matrixWorld).invert();
    const targets = carDoors?.[key]?.pivot ? getDoorMeshes(key) : allBodyTargets;
    buildProjectedDecal({
      rayTargets: targets,
      parentGroup: parentDoor,
      toLocalInv: invDoor,
      centerOrigin: toWorldPt(side * 1.65, frontDoorY, frontDoorZ),
      rayDir: toWorldDir(-side, 0, 0),
      uAxis: toWorldDir(0, 0, -side),
      vAxis: toWorldDir(0, 1, 0),
      width: frontBadgeSz,
      height: frontBadgeSz,
      segU: 18,
      segV: 12,
      offset: 0.0072,
      texture: frontBadgeTex,
      flipU: false,
      cacheKey: `${config?.modelUrl || kitSpec.variant}_front_${key}_${Boolean(carDoors?.[key]?.pivot)}_${parentDoor.position.x.toFixed(3)}_${parentDoor.position.y.toFixed(3)}_${parentDoor.position.z.toFixed(3)}`,
    });
  }

  if (isNavyPolice || isWhitePolice) {
    const rearTex = getPoliceRearDoorTex(isWhitePolice);
    const rearDoorY = isWhitePolice ? 0.82 : 0.84;
    const rearDoorZ = isWhitePolice ? -0.54 : -0.58;
    const rearW = isWhitePolice ? 0.58 : 0.60;
    const rearH = isWhitePolice ? 0.24 : 0.25;
    for (const [key, side] of [['RL', 1], ['RR', -1]]) {
      const parentDoor = carDoors?.[key]?.pivot || orientedWrapper;
      parentDoor.updateMatrixWorld(true);
      const invDoor = new THREE.Matrix4().copy(parentDoor.matrixWorld).invert();
      const targets = carDoors?.[key]?.pivot ? getDoorMeshes(key) : allBodyTargets;
      buildProjectedDecal({
        rayTargets: targets,
        parentGroup: parentDoor,
        toLocalInv: invDoor,
        centerOrigin: toWorldPt(side * 1.65, rearDoorY, rearDoorZ),
        rayDir: toWorldDir(-side, 0, 0),
        uAxis: toWorldDir(0, 0, -side),
        vAxis: toWorldDir(0, 1, 0),
        width: rearW,
        height: rearH,
        segU: 20,
        segV: 10,
        offset: 0.0072,
        texture: rearTex,
        flipU: false,
        cacheKey: `${config?.modelUrl || kitSpec.variant}_rear_${key}_${Boolean(carDoors?.[key]?.pivot)}_${parentDoor.position.x.toFixed(3)}_${parentDoor.position.y.toFixed(3)}_${parentDoor.position.z.toFixed(3)}`,
      });
    }
  }

  // 2. Bold Forward-Readable "POLICE" Leading Hood Stencil
  if (kitSpec.hoodText) {
    buildProjectedDecal({
      rayTargets: allBodyTargets,
      parentGroup: bodyTiltGroup,
      toLocalInv: invBody,
      centerOrigin: toWorldPt(0, isWhitePolice ? 1.55 : 1.85, isWhitePolice ? 1.76 : 1.82),
      rayDir: toWorldDir(0, -1, 0),
      uAxis: toWorldDir(1, 0, 0),
      vAxis: toWorldDir(0, 0, -1),
      width: isWhitePolice ? 0.94 : 1.00,
      height: isWhitePolice ? 0.26 : 0.28,
      segU: 22,
      segV: 10,
      offset: 0.0062,
      texture: getHoodPoliceTex(kitSpec.hoodTextColor || (isWhitePolice ? '#0c2046' : '#ffffff')),
      flipU: false,
      cacheKey: `${config?.modelUrl || kitSpec.variant}_hood_${kitSpec.variant}`,
    });
  }

  // 3. Number plates are handled universally by the Workshop BRTA 3D Plate System (starts blank white).
  if (false && Array.isArray(kitSpec.plate)) {
    const fBaseZ = isLC300 ? 2.48 : (isSedan ? 2.26 : 2.34);
    if (!kitSpec.skipFrontPlate) {
      const frontPlateY = isSedan ? 0.39 : (isWhitePolice ? 0.45 : (kitSpec.bullbar ? 0.48 : 0.56));
      const fHitW = raycastSurfacePoint(
        allBodyTargets,
        toWorldPt(0, frontPlateY, fBaseZ + 0.55),
        toWorldDir(0, 0, -1),
        toWorldPt(0, frontPlateY, fBaseZ),
      ).applyMatrix4(invBody);
      const frontPlate = buildPlateAssembly(kitSpec.plate[0], kitSpec.plate[1], 0.34, 0.165);
      if (kitSpec.bullbar) frontPlate.scale.setScalar(0.84);
      frontPlate.position.set(0, fHitW.y, fHitW.z + 0.016);
      bodyTiltGroup.add(frontPlate);
    }

    if (!kitSpec.skipRearPlate) {
      const rProbeY = isSedan ? 0.785 : (isWhitePolice ? 0.72 : 0.76);
      const rHitW = raycastSurfacePoint(
        allBodyTargets,
        toWorldPt(0, rProbeY, -(fBaseZ + 0.55)),
        toWorldDir(0, 0, 1),
        toWorldPt(0, rProbeY, -fBaseZ),
      ).applyMatrix4(invBody);
      const rearPlate = buildPlateAssembly(kitSpec.plate[0], kitSpec.plate[1], 0.34, 0.165);
      rearPlate.rotation.y = Math.PI;
      rearPlate.position.set(0, rHitW.y, rHitW.z - 0.016);
      bodyTiltGroup.add(rearPlate);
    }
  }

  const wirePoliceStrobeFlasher = (targetMesh, colorHex, phase, w = 0.36, h = 0.056, d = 0.21) => {
    if (!Array.isArray(policeStrobeUnits)) return;
    const fMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const flashMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat);
    flashMesh.position.copy(targetMesh.position);
    flashMesh.renderOrder = 5;
    flashMesh.visible = false;
    targetMesh.parent?.add(flashMesh);
    policeStrobeUnits.push({ mat: fMat, mesh: flashMesh, phase });
  };

  const kitGrp = new THREE.Group();
  kitGrp.name = 'BDPoliceHardwareKit';
  bodyTiltGroup.add(kitGrp);

  let flashGlowMat = null;
  let flashGlowMesh = null;

  // 4. Full-Color Wrap-Around Aero Roof Lightbar (Ruby Red + Sapphire Blue visible from 360°!)
  if (kitSpec.lightbar) {
    const barZ = isWhitePolice ? -0.08 : -0.05;
    const hitL = raycastSurfacePoint(allBodyTargets, toWorldPt(0.45, 2.3, barZ), toWorldDir(0, -1, 0), toWorldPt(0.45, 1.77, barZ)).applyMatrix4(invBody);
    const hitR = raycastSurfacePoint(allBodyTargets, toWorldPt(-0.45, 2.3, barZ), toWorldDir(0, -1, 0), toWorldPt(-0.45, 1.77, barZ)).applyMatrix4(invBody);
    const hitC = raycastSurfacePoint(allBodyTargets, toWorldPt(0, 2.3, barZ), toWorldDir(0, -1, 0), toWorldPt(0, 1.79, barZ)).applyMatrix4(invBody);
    const barBaseY = Math.max(hitL.y, hitR.y, hitC.y) + 0.018;

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x161c24, metalness: 0.72, roughness: 0.30 });
    const bridgeMat = new THREE.MeshStandardMaterial({ color: 0x262f3d, metalness: 0.78, roughness: 0.24 });
    bridgeMat.userData.envMapScale = 0.55;
    const redDomeMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      emissive: 0xff111c,
      emissiveIntensity: 0.34,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.80,
    });
    const blueDomeMat = new THREE.MeshPhysicalMaterial({
      color: 0x2563eb,
      emissive: 0x1d88ff,
      emissiveIntensity: 0.34,
      roughness: 0.08,
      metalness: 0.06,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.80,
    });
    const redLedMat = new THREE.MeshBasicMaterial({ color: 0xff4242 });
    const blueLedMat = new THREE.MeshBasicMaterial({ color: 0x42a6ff });
    glossyMaterials.push(frameMat, bridgeMat, redDomeMat, blueDomeMat);

    // Flush anodized roof rail mounting brackets
    for (const [hx, hy] of [[hitL.x, hitL.y], [hitR.x, hitR.y]]) {
      const footH = Math.max(0.020, (barBaseY - hy) + 0.012);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, footH, 0.18), frameMat);
      foot.position.set(hx, hy + footH * 0.5 - 0.008, barZ);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.21), frameMat);
      pad.position.set(hx, hy + 0.002, barZ);
      kitGrp.add(foot, pad);
      shadowExtras.push(foot);
    }

    // Sleek dark chassis strip + slim center siren bridge (lower profile than domes so color dominates!)
    const baseChassis = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.015, 0.22), frameMat);
    baseChassis.position.set(0, barBaseY + 0.007, barZ);
    const centerBridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.052, 0.21), bridgeMat);
    centerBridge.position.set(0, barBaseY + 0.036, barZ);
    for (const vy of [-0.012, 0, 0.012]) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.005, 0.216), frameMat);
      slot.position.set(0, barBaseY + 0.036 + vy, barZ);
      kitGrp.add(slot);
    }

    // Continuous capsule-ended translucent Red & Blue Aero Wings (zero black side caps blocking red/blue view!)
    const wingGeo = new THREE.CapsuleGeometry(0.072, 0.36, 8, 16);
    wingGeo.rotateZ(Math.PI * 0.5);
    wingGeo.scale(1, 0.44, 1.38);

    const leftRedDome = new THREE.Mesh(wingGeo, redDomeMat);
    leftRedDome.position.set(0.32, barBaseY + 0.038, barZ);
    const rightBlueDome = new THREE.Mesh(wingGeo.clone(), blueDomeMat);
    rightBlueDome.position.set(-0.32, barBaseY + 0.038, barZ);

    const redCore = new THREE.Group();
    const blueCore = new THREE.Group();
    for (const dx of [-0.14, 0, 0.14]) {
      const rc = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.034, 0.15), redLedMat);
      rc.position.set(0.32 + dx, barBaseY + 0.038, barZ);
      redCore.add(rc);
      const bc = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.034, 0.15), blueLedMat);
      bc.position.set(-0.32 + dx, barBaseY + 0.038, barZ);
      blueCore.add(bc);
    }
    const rAlley = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.032, 0.085), redLedMat);
    rAlley.position.set(0.51, barBaseY + 0.038, barZ);
    redCore.add(rAlley);
    const bAlley = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.032, 0.085), blueLedMat);
    bAlley.position.set(-0.51, barBaseY + 0.038, barZ);
    blueCore.add(bAlley);

    kitGrp.add(baseChassis, centerBridge, leftRedDome, rightBlueDome, redCore, blueCore);
    shadowExtras.push(baseChassis, centerBridge, leftRedDome, rightBlueDome);
    wirePoliceStrobeFlasher(leftRedDome, '#ff1e34', 0, 0.42, 0.052, 0.19);
    wirePoliceStrobeFlasher(rightBlueDome, '#1d88ff', 1, 0.42, 0.052, 0.19);
    strobeTargets.push(
      { dome: redDomeMat, core: redCore, phase: 0, colorHex: 0xff1e2d },
      { dome: blueDomeMat, core: blueCore, phase: 1, colorHex: 0x2288ff },
    );

    const hc = document.createElement('canvas');
    hc.width = 128;
    hc.height = 128;
    const hctx = hc.getContext('2d');
    const rg = hctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    rg.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    rg.addColorStop(0.42, 'rgba(255, 255, 255, 0.25)');
    rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    hctx.fillStyle = rg;
    hctx.fillRect(0, 0, 128, 128);
    const haloTex = new THREE.CanvasTexture(hc);
    haloTex.colorSpace = THREE.SRGBColorSpace;
    flashGlowMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xff2233,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    flashGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), flashGlowMat);
    flashGlowMesh.rotation.x = -Math.PI * 0.5;
    flashGlowMesh.position.set(0, 0.035, barZ);
    flashGlowMesh.visible = false;
    flashGlowMesh.renderOrder = 2;
    kitGrp.add(flashGlowMesh);
  }

  // 5. Contour-Hugging Tubular Front Push Bullbars + Integrated PA Siren Speaker
  if (kitSpec.bullbar) {
    const isChrome = kitSpec.bullbar === 'chrome';
    const barMat = new THREE.MeshPhysicalMaterial({
      color: isChrome ? 0xdce6f2 : 0x161b24,
      metalness: isChrome ? 0.95 : 0.48,
      roughness: isChrome ? 0.10 : 0.30,
      clearcoat: isChrome ? 0.88 : 0.38,
      clearcoatRoughness: 0.06,
      envMapIntensity: isChrome ? 1.75 : 1.05,
    });
    barMat.userData.envMapScale = isChrome ? 0.88 : 0.56;
    const darkBracketMat = new THREE.MeshStandardMaterial({ color: 0x11151d, metalness: 0.5, roughness: 0.55 });
    glossyMaterials.push(barMat);

    const probeY = isWhitePolice ? 0.56 : 0.70;
    const noseHit = raycastSurfacePoint(allBodyTargets, toWorldPt(0, probeY, 2.9), toWorldDir(0, 0, -1), toWorldPt(0, probeY, 2.34)).applyMatrix4(invBody);
    const cornerHit = raycastSurfacePoint(allBodyTargets, toWorldPt(0.68, probeY + 0.06, 2.9), toWorldDir(0, 0, -1), toWorldPt(0.68, probeY + 0.06, 2.22)).applyMatrix4(invBody);
    const bz = noseHit.z + 0.036;
    const cz = cornerHit.z + 0.034;

    if (isChrome) {
      // Contour-hugging stainless A-bar + slender headlight brush-guard rails matching reference Fortuner!
      const halfW = 0.35;
      addSmoothTube([
        [ halfW, 0.35, bz - 0.15],
        [ halfW, 0.42, bz + 0.02],
        [ halfW, 0.68, bz + 0.03],
        [ halfW * 0.88, 0.90, bz - 0.04],
        [ 0, 0.93, bz - 0.03],
        [-halfW * 0.88, 0.90, bz - 0.04],
        [-halfW, 0.68, bz + 0.03],
        [-halfW, 0.42, bz + 0.02],
        [-halfW, 0.35, bz - 0.15],
      ], 0.017, barMat, kitGrp, 36, 12, shadowExtras);

      for (const cy of [0.50, 0.72]) {
        addSmoothTube([
          [halfW, cy, bz + 0.026],
          [0, cy, bz + 0.040],
          [-halfW, cy, bz + 0.026],
        ], 0.015, barMat, kitGrp, 18, 10, shadowExtras);
      }

      // Snug headlight brush guards hugging swept-back bumper corners (NO huge empty midair loop!)
      for (const sx of [1, -1]) {
        addSmoothTube([
          [sx * halfW, 0.86, bz - 0.01],
          [sx * 0.58, 0.86, (bz + cz) * 0.5],
          [sx * 0.74, 0.77, cz],
          [sx * 0.74, 0.61, cz - 0.01],
          [sx * 0.56, 0.52, (bz + cz) * 0.5 + 0.01],
          [sx * halfW, 0.51, bz + 0.024],
        ], 0.013, barMat, kitGrp, 26, 10, shadowExtras);
      }

      // Crisp twin chrome-bezel Red & Blue Police Grille Strobes
      const strobeRMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0xff1828, emissiveIntensity: 0.32, roughness: 0.12, clearcoat: 1.0 });
      const strobeBMat = new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, emissive: 0x1d82ff, emissiveIntensity: 0.32, roughness: 0.12, clearcoat: 1.0 });
      for (const [px, mat, coreCol, phase] of [
        [0.17, strobeRMat, 0xff4545, 0],
        [-0.17, strobeBMat, 0x45a6ff, 1],
      ]) {
        const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.054, 0.042, 18), barMat);
        housing.rotation.x = Math.PI * 0.5;
        housing.position.set(px, 0.62, bz + 0.028);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.014, 18), mat);
        lens.rotation.x = Math.PI * 0.5;
        lens.position.set(px, 0.62, bz + 0.046);
        const core = new THREE.Mesh(new THREE.CircleGeometry(0.034, 16), new THREE.MeshBasicMaterial({ color: coreCol }));
        core.position.set(px, 0.62, bz + 0.055);
        kitGrp.add(housing, lens, core);
        wirePoliceStrobeFlasher(lens, phase === 0 ? '#ff1828' : '#1d82ff', phase, 0.09, 0.08, 0.04);
        strobeTargets.push({ dome: mat, core, phase, colorHex: phase === 0 ? 0xff1e2d : 0x2288ff });
      }
      buildPASirenSpeakerHorn([0, 0.62, bz - 0.06], darkBracketMat, kitGrp);
    } else {
      // Smooth continuous dark-steel A-frame nudge bar for White CR-V SUV
      const halfW = 0.34;
      addSmoothTube([
        [ halfW, 0.34, bz - 0.15],
        [ halfW, 0.40, bz + 0.02],
        [ halfW * 0.94, 0.64, bz + 0.03],
        [ halfW * 0.80, 0.80, bz - 0.03],
        [ 0, 0.82, bz - 0.02],
        [-halfW * 0.80, 0.80, bz - 0.03],
        [-halfW * 0.94, 0.64, bz + 0.03],
        [-halfW, 0.40, bz + 0.02],
        [-halfW, 0.34, bz - 0.15],
      ], 0.024, barMat, kitGrp, 34, 12, shadowExtras);

      addSmoothTube([
        [halfW * 0.96, 0.50, bz + 0.028],
        [0, 0.50, bz + 0.042],
        [-halfW * 0.96, 0.50, bz + 0.028],
      ], 0.019, barMat, kitGrp, 18, 10, shadowExtras);

      const lampLensMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfff5d6, emissiveIntensity: 0.45, roughness: 0.10, metalness: 0.35 });
      for (const sx of [-0.14, 0.14]) {
        const lampBody = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.066, 0.048), darkBracketMat);
        lampBody.position.set(sx, 0.54, bz + 0.030);
        const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.048), lampLensMat);
        lens.position.set(sx, 0.54, bz + 0.056);
        kitGrp.add(lampBody, lens);
      }

      const stRMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0xff1828, emissiveIntensity: 0.30, roughness: 0.15, clearcoat: 1.0 });
      const stBMat = new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, emissive: 0x1d82ff, emissiveIntensity: 0.30, roughness: 0.15, clearcoat: 1.0 });
      for (const [px, mat, coreCol, phase] of [[0.18, stRMat, 0xff4040, 0], [-0.18, stBMat, 0x45a3ff, 1]]) {
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.090, 0.036, 0.040), darkBracketMat);
        bezel.position.set(px, 0.67, bz + 0.026);
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.022, 0.012), mat);
        lens.position.set(px, 0.67, bz + 0.048);
        const core = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.017), new THREE.MeshBasicMaterial({ color: coreCol }));
        core.position.set(px, 0.67, bz + 0.055);
        kitGrp.add(bezel, lens, core);
        wirePoliceStrobeFlasher(lens, phase === 0 ? '#ff1828' : '#1d82ff', phase, 0.09, 0.036, 0.03);
        strobeTargets.push({ dome: mat, core, phase, colorHex: phase === 0 ? 0xff1e2d : 0x2288ff });
      }
      buildPASirenSpeakerHorn([0, 0.64, bz - 0.06], darkBracketMat, kitGrp);
    }
  }

  // 6. Recessed Grille Crimson Strobe Housing (LC300 Prado) & Elevated Dashboard Dome Beacon (Camry/Corolla VIP)
  if (kitSpec.grilleBeacon) {
    const gProbeY = isSedan ? 0.52 : 0.82;
    const gBaseZ = isSedan ? 2.22 : 2.46;
    const gHit = raycastSurfacePoint(allBodyTargets, toWorldPt(0.18, gProbeY, 2.95), toWorldDir(0, 0, -1), toWorldPt(0.18, gProbeY, gBaseZ)).applyMatrix4(invBody);
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.72, roughness: 0.25 });
    const gMat = new THREE.MeshPhysicalMaterial({ color: 0x991b1b, emissive: 0xff1e28, emissiveIntensity: 0.35, roughness: 0.10, clearcoat: 1.0, transparent: true, opacity: 0.88 });
    const gBezel = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.060, 0.034), bezelMat);
    gBezel.position.set(0.20, gHit.y, gHit.z + 0.014);
    const gPod = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.042, 0.018), gMat);
    gPod.position.set(0.20, gHit.y, gHit.z + 0.030);
    const gCore = new THREE.Mesh(new THREE.PlaneGeometry(0.070, 0.030), new THREE.MeshBasicMaterial({ color: 0xff4444 }));
    gCore.position.set(0.20, gHit.y, gHit.z + 0.040);
    kitGrp.add(gBezel, gPod, gCore);
    wirePoliceStrobeFlasher(gPod, '#ff1828', 0, 0.09, 0.052, 0.03);
    strobeTargets.push({ dome: gMat, core: gCore, phase: 0, colorHex: 0xff1e2d });
  }
  if (kitSpec.dashBeacon) {
    const beaconZ = isSedan ? 0.76 : 0.70;
    const dashHit = raycastSurfacePoint(allBodyTargets, toWorldPt(0, 1.32, beaconZ), toWorldDir(0, -1, 0), toWorldPt(0, 1.01, beaconZ)).applyMatrix4(invBody);
    const beaconY = THREE.MathUtils.clamp(dashHit.y, 0.94, 1.06);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x11151d, metalness: 0.5, roughness: 0.45 });
    const dMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0xff1e28, emissiveIntensity: 0.45, roughness: 0.08, clearcoat: 1.0, transparent: true, opacity: 0.88 });
    const dBase = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.018, 18), baseMat);
    dBase.position.set(0.0, beaconY + 0.009, beaconZ);
    const dPod = new THREE.Mesh(new THREE.SphereGeometry(0.038, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.65), dMat);
    dPod.position.set(0.0, beaconY + 0.018, beaconZ);
    const dCore = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff4242 }));
    dCore.position.set(0.0, beaconY + 0.030, beaconZ);
    kitGrp.add(dBase, dPod, dCore);
    wirePoliceStrobeFlasher(dPod, '#ff1828', 0, 0.07, 0.055, 0.07);
    strobeTargets.push({ dome: dMat, core: dCore, phase: 0, colorHex: 0xff1e2d });
  }

  // 7. Chrome Fender Masts + Waving 3D Bangladesh Flags (LC300 Dual Flags / Sedan Left Flag)
  const flagSides = kitSpec.dualFlags ? [1, -1] : (kitSpec.leftFlag ? [1] : []);
  if (flagSides.length) {
    const mastMat = new THREE.MeshStandardMaterial({ color: 0xe8eef5, metalness: 0.94, roughness: 0.14 });
    const finialMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.22 });
    const flagMat = new THREE.MeshStandardMaterial({ map: getBangladeshFlagTexture(), roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide });
    glossyMaterials.push(mastMat, finialMat);

    const fXProbe = isLC300 ? 0.84 : 0.78;
    const fZProbe = isLC300 ? 1.68 : 1.54;
    for (const sx of flagSides) {
      const fHit = raycastSurfacePoint(
        allBodyTargets,
        toWorldPt(sx * fXProbe, 1.85, fZProbe),
        toWorldDir(0, -1, 0),
        toWorldPt(sx * fXProbe, isLC300 ? 1.15 : 0.88, fZProbe),
      ).applyMatrix4(invBody);

      const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.021, 0.026, 12), mastMat);
      baseCollar.position.set(fHit.x, fHit.y + 0.008, fHit.z);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.010, 0.36, 10), mastMat);
      mast.position.set(fHit.x, fHit.y + 0.18, fHit.z);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), finialMat);
      finial.position.set(fHit.x, fHit.y + 0.37, fHit.z);

      const bannerGeo = new THREE.PlaneGeometry(0.28, 0.17, 7, 2);
      const bPos = bannerGeo.attributes.position;
      const basePts = new Float32Array(bPos.array.length);
      for (let i = 0; i < bPos.count; i++) {
        const bx = bPos.getX(i) + 0.14;
        const by = bPos.getY(i);
        const bz = Math.sin((bx / 0.28) * Math.PI * 1.4) * 0.016;
        bPos.setXYZ(i, bx, by, bz);
        basePts[i * 3] = bx;
        basePts[i * 3 + 1] = by;
        basePts[i * 3 + 2] = bz;
      }
      bannerGeo.computeVertexNormals();
      const banner = new THREE.Mesh(bannerGeo, flagMat);
      banner.rotation.y = Math.PI * 0.5;
      banner.position.set(fHit.x, fHit.y + 0.265, fHit.z);
      kitGrp.add(baseCollar, mast, finial, banner);
      animatedFlags.push({ mesh: banner, basePts, side: sx });
    }
  }

  // 8. Dual-Mode Police PA Siren Audio Synthesizer: Wail ([G]) + Priority Yelp Horn ([Y])
  let sirenNodes = null;
  let sirenMode = 'lights'; // 'off' | 'lights' | 'wail'
  let wailActive = false;
  let yelpHeld = false;
  let yelpBurstUntil = 0;

  function ensureAudioNodes() {
    const ctx = getAudioCtx?.();
    const out = getMasterOut?.();
    if (!ctx || !out) return null;
    if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); }
    if (!sirenNodes) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const paHornBp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 2100;
      paHornBp.type = 'peaking';
      paHornBp.frequency.value = 1150;
      paHornBp.Q.value = 1.6;
      paHornBp.gain.value = 5.5;
      gain.gain.value = 0;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(paHornBp);
      paHornBp.connect(gain);
      gain.connect(out);
      osc1.start();
      osc2.start();
      sirenNodes = { ctx, osc1, osc2, gain };
    }
    return sirenNodes;
  }

  function syncAudioGain() {
    const nowYelp = yelpHeld || performance.now() < yelpBurstUntil;
    const wantSound = wailActive || nowYelp;
    if (!wantSound) {
      if (sirenNodes) {
        try { sirenNodes.gain.gain.setTargetAtTime(0, sirenNodes.ctx.currentTime, 0.035); } catch {}
      }
      return;
    }
    const n = ensureAudioNodes();
    if (!n) return;
    const targetGain = nowYelp ? 0.115 : 0.082;
    try { n.gain.gain.setTargetAtTime(targetGain, n.ctx.currentTime, 0.025); } catch {}
  }

  function toggleSirenMode() {
    if (sirenMode === 'off') sirenMode = 'lights';
    else if (sirenMode === 'lights') sirenMode = 'wail';
    else sirenMode = 'off';
    wailActive = sirenMode === 'wail';
    syncAudioGain();
    return sirenMode;
  }

  function setYelpHeld(on) {
    yelpHeld = Boolean(on);
    syncAudioGain();
    return yelpHeld;
  }

  function pulseYelpBurst(durationMs = 950) {
    yelpBurstUntil = performance.now() + durationMs;
    syncAudioGain();
  }

  function stopAllSirens() {
    wailActive = false;
    yelpHeld = false;
    yelpBurstUntil = 0;
    syncAudioGain();
  }

  function update(dt, speed, isDriving, isAIDriving, headlightsMode) {
    const nowMs = performance.now();
    const nowYelp = isDriving && (yelpHeld || nowMs < yelpBurstUntil);
    const active = nowYelp || (sirenMode !== 'off' && (isDriving || isAIDriving || headlightsMode > 0));
    const tSec = nowMs * 0.001;

    if (strobeTargets.length) {
      let activeColor = 0xff1e2d;
      let anyLit = false;
      const rate = nowYelp ? 32 : (sirenMode === 'wail' ? 24 : 18);
      for (const st of strobeTargets) {
        const pulse = active
          ? (Math.sin(tSec * rate + st.phase * Math.PI) > 0.05 ? 1.0 : 0.06)
          : 0.05;
        st.dome.emissiveIntensity = active ? (pulse > 0.5 ? 6.2 : 0.28) : 0.16;
        st.core.visible = active && pulse > 0.5;
        if (active && pulse > 0.5) {
          activeColor = st.colorHex;
          anyLit = true;
        }
      }
      if (flashGlowMesh && flashGlowMat) {
        flashGlowMesh.visible = anyLit;
        if (anyLit) {
          flashGlowMat.color.setHex(activeColor);
          flashGlowMat.opacity = nowYelp ? 0.34 : 0.26;
        }
      }
    }

    if ((wailActive || yelpHeld || nowMs < yelpBurstUntil + 120) && sirenNodes) {
      if (!isDriving) {
        stopAllSirens();
      } else if (nowYelp) {
        const yelpSweep = 0.5 + 0.5 * Math.sin(tSec * 22.0);
        const fy = 680 + yelpSweep * 780;
        try {
          sirenNodes.osc1.frequency.setTargetAtTime(fy, sirenNodes.ctx.currentTime, 0.014);
          sirenNodes.osc2.frequency.setTargetAtTime(fy * 1.505, sirenNodes.ctx.currentTime, 0.014);
          sirenNodes.gain.gain.setTargetAtTime(0.115, sirenNodes.ctx.currentTime, 0.02);
        } catch {}
      } else if (wailActive) {
        const sweep = 0.5 + 0.5 * Math.sin(tSec * 4.0);
        const f1 = 580 + sweep * 610;
        try {
          sirenNodes.osc1.frequency.setTargetAtTime(f1, sirenNodes.ctx.currentTime, 0.025);
          sirenNodes.osc2.frequency.setTargetAtTime(f1 * 1.007, sirenNodes.ctx.currentTime, 0.025);
          sirenNodes.gain.gain.setTargetAtTime(0.082, sirenNodes.ctx.currentTime, 0.03);
        } catch {}
      } else {
        try { sirenNodes.gain.gain.setTargetAtTime(0, sirenNodes.ctx.currentTime, 0.03); } catch {}
      }
    }

    if (animatedFlags.length) {
      const spd = Math.min(28, Math.abs(speed || 0));
      const waveFreq = 5.5 + spd * 0.75;
      const waveAmp = 0.014 + spd * 0.0014;
      for (const fl of animatedFlags) {
        const pos = fl.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const bx = fl.basePts[i * 3];
          const frac = Math.min(1, Math.max(0, bx / 0.28));
          const wz = Math.sin(tSec * waveFreq - frac * 5.2 + fl.side) * waveAmp * frac;
          pos.setZ(i, fl.basePts[i * 3 + 2] + wz);
        }
        pos.needsUpdate = true;
      }
    }
  }

  return {
    shadowExtras,
    update,
    toggleSirenMode,
    setYelpHeld,
    pulseYelpBurst,
    isYelpActive: () => yelpHeld || performance.now() < yelpBurstUntil,
    stopSiren: stopAllSirens,
    getSirenMode: () => sirenMode,
  };
}

function makeMdtScreenTexture(unitLabel) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#06111e';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#0c2340';
  ctx.fillRect(0, 0, c.width, 42);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 19px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DMP DISPATCH · ${unitLabel}`, 16, 22);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(422, 12, 74, 18);
  ctx.fillStyle = '#052e16';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIVE 999', 459, 21);

  ctx.textAlign = 'left';
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 56, 238, 246);
  ctx.fillStyle = '#091b2e';
  ctx.fillRect(16, 56, 238, 246);

  ctx.strokeStyle = '#134e4a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, 290); ctx.lineTo(135, 178); ctx.lineTo(230, 82);
  ctx.moveTo(28, 126); ctx.lineTo(240, 220);
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(135, 178, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('SECTOR: KHULNA TALTOLA', 24, 78);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(268, 56, 228, 246);
  ctx.strokeStyle = '#1d4ed8';
  ctx.strokeRect(268, 56, 228, 246);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('ACTIVE ESCORT ROUTE', 280, 80);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '14px monospace';
  ctx.fillText('WAIL [G] · YELP [Y]', 280, 114);
  ctx.fillText('GPS  : 22.815N 89.567E', 280, 142);
  ctx.fillStyle = '#f87171';
  ctx.fillText('CODE-3: ARMED [L]', 280, 174);
  ctx.fillStyle = '#34d399';
  ctx.fillText('RADIO : CH-04 ENCRYPT', 280, 202);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('DOORS : [O] OPEN/LOCK', 280, 230);
  ctx.fillStyle = '#fde047';
  ctx.fillText('STATUS: VIP ESCORT', 280, 258);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildMdtAndSirenUnit(pos, unitLabel, yaw = 0) {
  const grp = new THREE.Group();
  grp.name = 'PoliceMDTConsoleUnit';
  grp.position.set(pos[0], pos[1], pos[2]);
  grp.rotation.y = yaw;

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x151921, roughness: 0.40, metalness: 0.72 });
  const brushedAlloy = new THREE.MeshStandardMaterial({ color: 0xb8c2cf, roughness: 0.24, metalness: 0.86 });
  const mdtTex = makeMdtScreenTexture(unitLabel);

  // Compact passenger-side tactical console pedestal tucked cleanly below screen (never pokes through screen!)
  const baseFlange = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.030, 0.014, 12), darkMetal);
  baseFlange.position.set(0, -0.096, 0.012);
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.076, 10), brushedAlloy);
  stalk.position.set(0, -0.056, 0.015);
  stalk.rotation.x = 0.14;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.158, 0.104, 0.014), darkMetal);
  frame.position.set(0, 0, 0);
  frame.rotation.x = 0.18;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.144, 0.090),
    new THREE.MeshBasicMaterial({ map: mdtTex }),
  );
  screen.position.set(0, 0, -0.0082);
  screen.rotation.y = Math.PI;
  frame.add(screen);

  // Low-profile siren/lightbar controller bar tucked cleanly under screen bezel
  const sirenBox = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.026, 0.056), darkMetal);
  sirenBox.position.set(0, -0.068, -0.008);
  const keyMatRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0x991b1b, emissiveIntensity: 0.45, roughness: 0.35 });
  const keyMatAmber = new THREE.MeshStandardMaterial({ color: 0xb45309, emissive: 0x92400e, emissiveIntensity: 0.40, roughness: 0.35 });
  const keyMatBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x1e40af, emissiveIntensity: 0.45, roughness: 0.35 });
  for (const [bx, mat] of [[-0.032, keyMatBlue], [0, keyMatAmber], [0.032, keyMatRed]]) {
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.009, 0.006), mat);
    key.position.set(bx, -0.067, -0.038);
    grp.add(key);
  }
  const micKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.010, 8), brushedAlloy);
  micKnob.rotation.x = Math.PI * 0.5;
  micKnob.position.set(-0.050, -0.067, -0.039);

  grp.add(baseFlange, stalk, frame, sirenBox, micKnob);
  return grp;
}

export function attachBangladeshPoliceHardware(baseCfgId, {
  orientedWrapper,
  bodyTiltGroup,
  carDoors,
  paintMaterials,
  glossyMaterials = [],
  carShadowMeshes = [],
  policeStrobeUnits,
  config,
  getAudioCtx,
  getMasterOut,
}) {
  const specMap = {
    bd_police_escort_suv: {
      variant: 'navy_police',
      lightbar: true,
      bullbar: 'chrome',
      hoodText: true,
      hoodTextColor: '#ffffff',
      plate: ['ঢাকা মেট্রো-গ', 'পুলিশ-০১'],
    },
    bd_police_white_suv: {
      variant: 'white_police',
      lightbar: true,
      bullbar: 'matte',
      hoodText: true,
      hoodTextColor: '#0c2046',
      skipRearPlate: true,
      plate: ['ঢাকা মেট্রো-ঘ', 'পুলিশ-০২'],
    },
    bd_police_prado_vip: {
      variant: 'vip_prado',
      dualFlags: true,
      grilleBeacon: true,
      plate: ['ঢাকা মেট্রো-ঘ', 'ভিআইপি-০১'],
    },
    bd_police_camry_vip: {
      variant: 'vip_sedan',
      leftFlag: true,
      dashBeacon: true,
      skipRearPlate: true,
      plate: ['ঢাকা মেট্রো-গ', 'ভিআইপি-০২'],
    },
  };
  const overrideKitSpec = specMap[baseCfgId] || config?.policeKit || null;
  let policeKitApi = null;
  if (overrideKitSpec) {
    policeKitApi = createBangladeshPoliceKit({
      config,
      bodyTiltGroup,
      orientedWrapper,
      carDoors,
      glossyMaterials,
      carShadowMeshes,
      policeStrobeUnits,
      overrideKitSpec,
      getAudioCtx,
      getMasterOut,
    });
    if (policeKitApi?.shadowExtras?.length && Array.isArray(carShadowMeshes)) {
      carShadowMeshes.push(...policeKitApi.shadowExtras);
    }
  }

  const policeExtras = new THREE.Group();
  policeExtras.name = `PoliceInteriorAndMdtPack_${baseCfgId}`;
  bodyTiltGroup.add(policeExtras);

  const addWhip = (x, y, z) => {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 0.032, 10),
      new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.7, roughness: 0.3 }),
    );
    base.position.set(x, y - 0.42, z + 0.08);
    const whip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.006, 0.85, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.65, roughness: 0.35 }),
    );
    whip.position.set(x, y, z);
    whip.rotation.x = -0.18;
    policeExtras.add(base, whip);
  };

  if (baseCfgId === 'bd_police_escort_suv') {
    policeExtras.add(buildMdtAndSirenUnit([0.21, 0.99, 0.45], 'UNIT-01 ESCORT', -0.32));
    addWhip(0.76, 1.88, -1.94);
  } else if (baseCfgId === 'bd_police_white_suv') {
    bodyTiltGroup.updateMatrixWorld(true);
    orientedWrapper.updateMatrixWorld(true);
    const invMdtB = new THREE.Matrix4().copy(bodyTiltGroup.matrixWorld).invert();
    const mdtTargets = [];
    orientedWrapper.traverse((ch) => {
      if (!ch.isMesh || !ch.visible) return;
      const m = Array.isArray(ch.material) ? ch.material[0] : ch.material;
      if (m && (m.transparent || /glass|window|mirror/i.test(m.name || ''))) return;
      mdtTargets.push(ch);
    });
    let mdtZ = 0.36;
    if (mdtTargets.length) {
      const rc = new THREE.Raycaster(
        new THREE.Vector3(0.22, 0.96, 0.08).applyMatrix4(bodyTiltGroup.matrixWorld),
        new THREE.Vector3(0, 0, 1).transformDirection(bodyTiltGroup.matrixWorld).normalize(),
        0.05,
        0.85,
      );
      const hits = rc.intersectObjects(mdtTargets, false);
      if (hits.length) {
        const hl = hits[0].point.clone().applyMatrix4(invMdtB);
        mdtZ = THREE.MathUtils.clamp(hl.z - 0.075, 0.24, 0.42);
      }
    }
    policeExtras.add(buildMdtAndSirenUnit([0.22, 0.90, mdtZ], 'UNIT-02 WHITE', -0.32));
    addWhip(-0.72, 1.82, -1.84);
  } else if (baseCfgId === 'bd_police_prado_vip') {
    policeExtras.add(buildMdtAndSirenUnit([-0.22, 1.06, 0.42], 'VIP-01 PRADO', 0.30));
  } else if (baseCfgId === 'bd_police_camry_vip') {
    policeExtras.add(buildMdtAndSirenUnit([-0.21, 0.87, 0.40], 'VIP-02 SEDAN', 0.30));
  }

  return { policeExtras, policeKitApi };
}
