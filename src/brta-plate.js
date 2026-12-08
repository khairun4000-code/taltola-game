import * as THREE from 'three';

const BN_DIGIT_MAP = {
  '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
  '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
};
const EN_DIGIT_MAP = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

export function toBanglaDigits(str = '') {
  return String(str).replace(/[0-9]/g, (d) => BN_DIGIT_MAP[d] || d);
}

export function toLatinDigits(str = '') {
  return String(str).replace(/[০-৯]/g, (d) => EN_DIGIT_MAP[d] || d);
}

export function convertPlateTextLang(text = '', targetLang = 'bn') {
  const out = String(text || '');
  if (!out) return '';
  return targetLang === 'bn' ? toBanglaDigits(out) : toLatinDigits(out);
}

export function createDefaultPlateSpec() {
  return {
    mode: 'blank', // Starts pure blank white retro-reflective until customized by player!
    lang: 'bn',
    theme: 'brta_white', // 'brta_white' | 'green_commercial' | 'vip_red' | 'black_sport'
    line1: '',
    line2: '',
    frontVisible: true,
    rearVisible: true,
    bikeMountMode: 'auto', // 'auto' | 'tail_tidy' | 'fender' | 'swingarm'
    bikeTiltDeg: null, // null = follow recommended mount angle (-18° fender, -31° tail-tidy)
    bikeOffsetY: 0,
    bikeOffsetZ: 0,
    bikePlateScale: 1.0,
    plateTextScale: 1.0,
  };
}

let _fontsBootstrapped = false;
const _fontReloadCallbacks = new Set();
export function onBrtaFontsReady(cb) {
  if (typeof cb === 'function') _fontReloadCallbacks.add(cb);
  if (!_fontsBootstrapped && typeof document !== 'undefined' && document.fonts) {
    _fontsBootstrapped = true;
    Promise.allSettled([
      document.fonts.load('800 54px "Anek Bangla"'),
      document.fonts.load('800 54px "Noto Sans Bengali"'),
      document.fonts.load('800 54px "Barlow Condensed"'),
    ]).then(() => {
      for (const fn of _fontReloadCallbacks) {
        try { fn(); } catch {}
      }
    });
  }
  return () => { _fontReloadCallbacks.delete(cb); };
}

function getFontStack(lang = 'bn') {
  if (lang === 'en') {
    return '"Barlow Condensed", "DIN Condensed", "Oswald", "Arial Narrow", "Impact", sans-serif';
  }
  return '"Anek Bangla", "Noto Sans Bengali", "Hind Siliguri", "Kohinoor Bangla", "Bangla Sangam MN", sans-serif';
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitFontText(ctx, text, maxW, startSize, minSize, lang, textScale = 1.0) {
  let baseSize = startSize;
  const family = getFontStack(lang);
  while (baseSize > minSize) {
    ctx.font = `800 ${baseSize}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    baseSize -= 2;
  }
  const scale = THREE.MathUtils.clamp(Number(textScale) || 1.0, 0.55, 1.45);
  const maxPxCap = startSize <= 120 ? 172 : 226;
  const size = THREE.MathUtils.clamp(Math.round(baseSize * scale), 26, maxPxCap);
  ctx.font = `800 ${size}px ${family}`;
  const safeMaxW = scale > 1.0 ? Math.max(maxW, 956) : maxW;
  const measured = ctx.measureText(text).width;
  const scaleX = measured > safeMaxW ? Math.max(0.58, safeMaxW / measured) : 1.0;
  return { fontSpec: `800 ${size}px ${family}`, scaleX };
}

function generateNormalMapFromHeightCanvas(heightCanvas, strength = 2.6) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d', { willReadFrequently: true });
  const src = ctx.getImageData(0, 0, w, h).data;
  const normData = new Uint8Array(w * h * 4);
  const sample = (x, y) => {
    const cx = x < 0 ? 0 : (x >= w ? w - 1 : x);
    const cy = y < 0 ? 0 : (y >= h ? h - 1 : y);
    return src[(cy * w + cx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hL = sample(x - 1, y);
      const hR = sample(x + 1, y);
      const hD = sample(x, y + 1);
      const hU = sample(x, y - 1);
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * w + x) * 4;
      normData[idx] = Math.round((dx * inv * 0.5 + 0.5) * 255);
      normData[idx + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      normData[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      normData[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(normData, w, h, THREE.RGBAFormat);
  tex.flipY = true;
  tex.needsUpdate = true;
  tex.anisotropy = 4;
  return tex;
}

export function createEmbossedBrtaTextures(plateSpec = {}, { singleLine = false } = {}) {
  const spec = { ...createDefaultPlateSpec(), ...plateSpec };
  const isBlank = spec.mode === 'blank';
  const w = 1024;
  const h = singleLine ? 256 : 512;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const ctx = colCanvas.getContext('2d');

  const hCanvas = document.createElement('canvas');
  hCanvas.width = w;
  hCanvas.height = h;
  const hctx = hCanvas.getContext('2d');

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rctx = rCanvas.getContext('2d');

  // 1. Plate sheet palette
  let bgTop = '#f6f8fb';
  let bgBot = '#e9eef4';
  let inkColor = '#0b0f16';
  let borderInk = '#0e131b';
  let inkRough = '#767676';
  let sheetRough = '#3c3c3c';

  if (!isBlank) {
    if (spec.theme === 'green_commercial') {
      bgTop = '#1c8c48';
      bgBot = '#126b34';
      inkColor = '#090d12';
      borderInk = '#090d12';
      sheetRough = '#4e4e4e';
      inkRough = '#7e7e7e';
    } else if (spec.theme === 'vip_red') {
      bgTop = '#991b1b';
      bgBot = '#691010';
      inkColor = '#ffffff';
      borderInk = '#f8fafc';
      sheetRough = '#424242';
      inkRough = '#606060';
    } else if (spec.theme === 'black_sport') {
      bgTop = '#161b24';
      bgBot = '#0b0e14';
      inkColor = '#f8fafc';
      borderInk = '#d4a024';
      sheetRough = '#505050';
      inkRough = '#343434';
    }
  }

  // Base retro-reflective gradient + micro glass-bead grain
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, bgTop);
  bgGrad.addColorStop(1, bgBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Micro retro-reflective shimmer
  ctx.fillStyle = isBlank ? 'rgba(20,30,45,0.018)' : 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 950; i++) {
    const gx = (i * 197) % w;
    const gy = (i * 313) % h;
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Height & roughness base
  hctx.fillStyle = '#484848';
  hctx.fillRect(0, 0, w, h);
  rctx.fillStyle = sheetRough;
  rctx.fillRect(0, 0, w, h);

  // Embossed outer stamped rim (even on blank aluminum plates!)
  const pad = singleLine ? 14 : 20;
  const rad = singleLine ? 18 : 28;
  hctx.save();
  hctx.filter = 'blur(2.2px)';
  hctx.strokeStyle = '#e0e0e0';
  hctx.lineWidth = singleLine ? 16 : 22;
  drawRoundedRectPath(hctx, pad, pad, w - pad * 2, h - pad * 2, rad);
  hctx.stroke();
  hctx.restore();

  if (isBlank) {
    // Clean pure white stamped blank with subtle shadow inside stamped bevel edge
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
    ctx.lineWidth = singleLine ? 6 : 8;
    drawRoundedRectPath(ctx, pad + 6, pad + 6, w - (pad + 6) * 2, h - (pad + 6) * 2, rad - 4);
    ctx.stroke();
  } else {
    // Outer border bead
    ctx.strokeStyle = borderInk;
    ctx.lineWidth = singleLine ? 14 : 22;
    drawRoundedRectPath(ctx, pad, pad, w - pad * 2, h - pad * 2, rad);
    ctx.stroke();

    // Prepare strictly player-typed display lines (never inject government/city presets!)
    const rawL1 = String(spec.line1 || '').trim();
    const rawL2 = String(spec.line2 || '').trim();
    const l1 = spec.lang === 'en' ? rawL1.toUpperCase() : rawL1;
    const l2 = spec.lang === 'en' ? rawL2.toUpperCase() : rawL2;
    const combinedSingle = [l1, l2].filter(Boolean).join(' ').trim();
    const textScale = THREE.MathUtils.clamp(Number(spec.plateTextScale) || 1.0, 0.55, 1.45);
    const strokeScale = THREE.MathUtils.clamp(textScale, 0.72, 1.25);

    const paintEmbossedLine = (text, cx, cy, maxW, startPx, minPx, boldWidth) => {
      if (!text) return;
      const { fontSpec, scaleX } = fitFontText(ctx, text, maxW, startPx, minPx, spec.lang, textScale);
      const scaledBold = Number((boldWidth * strokeScale).toFixed(2));

      // Draw blurred height bump first for 3D normal map bevel!
      hctx.save();
      hctx.filter = 'blur(2.0px)';
      hctx.translate(cx, cy);
      if (scaleX < 0.999) hctx.scale(scaleX, 1);
      hctx.font = fontSpec;
      hctx.textAlign = 'center';
      hctx.textBaseline = 'middle';
      hctx.lineJoin = 'round';
      hctx.lineWidth = scaledBold + 2;
      hctx.strokeStyle = '#f2f2f2';
      hctx.strokeText(text, 0, 0);
      hctx.fillStyle = '#ffffff';
      hctx.fillText(text, 0, 0);
      hctx.restore();

      // Roughness mask for raised matte-satin ink
      rctx.save();
      rctx.translate(cx, cy);
      if (scaleX < 0.999) rctx.scale(scaleX, 1);
      rctx.font = fontSpec;
      rctx.textAlign = 'center';
      rctx.textBaseline = 'middle';
      rctx.lineJoin = 'round';
      rctx.lineWidth = scaledBold;
      rctx.strokeStyle = inkRough;
      rctx.strokeText(text, 0, 0);
      rctx.fillStyle = inkRough;
      rctx.fillText(text, 0, 0);
      rctx.restore();

      // Crisp heavy pressed ink stroke + fill on color canvas + subtle micro highlight shadow
      ctx.save();
      ctx.translate(cx, cy);
      if (scaleX < 0.999) ctx.scale(scaleX, 1);
      ctx.font = fontSpec;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2.5;
      ctx.lineWidth = scaledBold;
      ctx.strokeStyle = inkColor;
      ctx.strokeText(text, 0, 0);
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = inkColor;
      ctx.fillText(text, 0, 0);
      ctx.restore();
    };

    if (singleLine) {
      if (combinedSingle) {
        paintEmbossedLine(combinedSingle, w * 0.5, h * 0.53, w - 96, 110, 52, spec.lang === 'bn' ? 4.2 : 3.2);
      }
    } else if (l1 && l2) {
      const y1Ratio = textScale > 1.05 ? 0.315 : 0.34;
      const y2Ratio = textScale > 1.05 ? 0.72 : 0.71;
      paintEmbossedLine(l1, w * 0.5, h * y1Ratio, w - 108, spec.lang === 'bn' ? 116 : 114, 52, spec.lang === 'bn' ? 4.4 : 3.2);
      paintEmbossedLine(l2, w * 0.5, h * y2Ratio, w - 108, spec.lang === 'bn' ? 156 : 162, 68, spec.lang === 'bn' ? 5.2 : 3.8);
    } else if (l1 || l2) {
      const onlyText = l1 || l2;
      paintEmbossedLine(onlyText, w * 0.5, h * 0.52, w - 108, 150, 62, spec.lang === 'bn' ? 5.0 : 3.6);
    }
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = generateNormalMapFromHeightCanvas(hCanvas, isBlank ? 1.4 : 2.8);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 4;

  return { map, normalMap, roughnessMap };
}

// Cache rounded beveled extrude geometries by dimension key to keep GPU memory tight across all fleet vehicles
const _geoCache = new Map();
function getSharedPlateGeos(w, h) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}`;
  if (_geoCache.has(key)) return _geoCache.get(key);

  const r = Math.min(w, h) * 0.095;
  const buildRoundedShape = (sw, sh, sr) => {
    const hw = sw * 0.5;
    const hh = sh * 0.5;
    const s = new THREE.Shape();
    s.moveTo(-hw + sr, -hh);
    s.lineTo(hw - sr, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + sr);
    s.lineTo(hw, hh - sr);
    s.quadraticCurveTo(hw, hh, hw - sr, hh);
    s.lineTo(-hw + sr, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - sr);
    s.lineTo(-hw, -hh + sr);
    s.quadraticCurveTo(-hw, -hh, -hw + sr, -hh);
    return s;
  };

  // 1. Aluminum beveled base slab
  const slabShape = buildRoundedShape(w, h, r);
  const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
    depth: 0.0045,
    bevelEnabled: true,
    bevelThickness: 0.0014,
    bevelSize: 0.0014,
    bevelSegments: 2,
    curveSegments: 6,
  });

  // 2. Dark anodized backing cradle / holder bracket slightly larger behind slab
  const holderShape = buildRoundedShape(w + 0.014, h + 0.014, r + 0.005);
  const holderGeo = new THREE.ExtrudeGeometry(holderShape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.001,
    bevelSize: 0.001,
    bevelSegments: 1,
    curveSegments: 5,
  });
  holderGeo.translate(0, 0, -0.004);

  // 3. Raised 3D outer stamped perimeter bead proud of plate face
  const outerRim = buildRoundedShape(w + 0.002, h + 0.002, r);
  const innerCut = buildRoundedShape(w - 0.014, h - 0.014, Math.max(0.003, r - 0.006));
  outerRim.holes.push(innerCut);
  const rimGeo = new THREE.ExtrudeGeometry(outerRim, {
    depth: 0.0024,
    bevelEnabled: true,
    bevelThickness: 0.0008,
    bevelSize: 0.0008,
    bevelSegments: 1,
    curveSegments: 5,
  });
  rimGeo.translate(0, 0, 0.0048);

  // 4. Printed face plane flush on slab front
  const faceGeo = new THREE.PlaneGeometry(w - 0.004, h - 0.004);
  faceGeo.translate(0, 0, 0.0062);

  // 5. Hex steel mounting bolt
  const boltGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.0038, 6);
  boltGeo.rotateX(Math.PI * 0.5);

  const entry = { slabGeo, holderGeo, rimGeo, faceGeo, boltGeo };
  _geoCache.set(key, entry);
  return entry;
}

// Shared blank aluminum textures reused across all stock fleet plates (zero startup normal-map CPU spikes!)
const _blankTextureCache = new Map();
function getOrCreateBlankBrtaTextures(singleLine = false) {
  const key = singleLine ? '1L' : '2L';
  if (_blankTextureCache.has(key)) return _blankTextureCache.get(key);
  const built = createEmbossedBrtaTextures({ ...createDefaultPlateSpec(), mode: 'blank' }, { singleLine });
  built.isSharedBlank = true;
  _blankTextureCache.set(key, built);
  return built;
}

export function createBrta3DPlateAssembly({ width = 0.31, height = 0.155, singleLine = false, initialSpec = null } = {}) {
  const group = new THREE.Group();
  group.name = 'BRTA3DPlateAssembly';

  const geos = getSharedPlateGeos(width, height);
  const holderMat = new THREE.MeshStandardMaterial({ color: 0x151922, metalness: 0.65, roughness: 0.34 });
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xedf2f7, metalness: 0.42, roughness: 0.28 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.26 });
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xd1d9e4, metalness: 0.88, roughness: 0.18 });
  const faceMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.14,
    roughness: 0.92, // Multiplied by roughnessMap (sheet 0.24..0.32, ink 0.46)
    normalScale: new THREE.Vector2(1.75, 1.75),
    envMapIntensity: 0.85,
  });

  const holderMesh = new THREE.Mesh(geos.holderGeo, holderMat);
  const slabMesh = new THREE.Mesh(geos.slabGeo, slabMat);
  const rimMesh = new THREE.Mesh(geos.rimGeo, rimMat);
  const faceMesh = new THREE.Mesh(geos.faceGeo, faceMat);
  group.add(holderMesh, slabMesh, rimMesh, faceMesh);

  const bx = width * 0.37;
  const by = height * (singleLine ? 0.0 : 0.38);
  for (const sx of [-1, 1]) {
    const bolt = new THREE.Mesh(geos.boltGeo, boltMat);
    bolt.position.set(sx * bx, by, 0.0066);
    group.add(bolt);
  }

  let currentTextures = null;
  let lastKey = '';
  let currentSpec = { ...createDefaultPlateSpec(), ...(initialSpec || {}) };

  function applySpec(spec = {}, force = false) {
    currentSpec = { ...createDefaultPlateSpec(), ...spec };
    const textScaleKey = THREE.MathUtils.clamp(Number(currentSpec.plateTextScale) || 1.0, 0.55, 1.45).toFixed(2);
    const key = `${currentSpec.mode}|${currentSpec.lang}|${currentSpec.theme}|${currentSpec.line1}|${currentSpec.line2}|${textScaleKey}|${singleLine ? 1 : 0}`;
    if (!force && key === lastKey) return;
    lastKey = key;

    const nextTex = currentSpec.mode === 'blank'
      ? getOrCreateBlankBrtaTextures(singleLine)
      : createEmbossedBrtaTextures(currentSpec, { singleLine });
    const prev = currentTextures;
    currentTextures = nextTex;

    faceMat.map = nextTex.map;
    faceMat.normalMap = nextTex.normalMap;
    faceMat.roughnessMap = nextTex.roughnessMap;
    faceMat.needsUpdate = true;

    if (currentSpec.mode === 'blank') {
      rimMat.color.set(0xe7edf5);
      rimMat.roughness = 0.24;
      rimMat.metalness = 0.32;
    } else if (currentSpec.theme === 'green_commercial') {
      rimMat.color.set(0x0b0f16);
      rimMat.roughness = 0.36;
      rimMat.metalness = 0.22;
    } else if (currentSpec.theme === 'vip_red') {
      rimMat.color.set(0xf8fafc);
      rimMat.roughness = 0.28;
      rimMat.metalness = 0.30;
    } else if (currentSpec.theme === 'black_sport') {
      rimMat.color.set(0xd4a024);
      rimMat.roughness = 0.26;
      rimMat.metalness = 0.65;
    } else {
      rimMat.color.set(0x0f141d);
      rimMat.roughness = 0.34;
      rimMat.metalness = 0.24;
    }
    rimMat.needsUpdate = true;

    if (prev && !prev.isSharedBlank) {
      prev.map?.dispose?.();
      prev.normalMap?.dispose?.();
      prev.roughnessMap?.dispose?.();
    }
  }

  applySpec(currentSpec, true);

  const unbindFonts = onBrtaFontsReady(() => {
    if (currentSpec.mode !== 'blank') applySpec(currentSpec, true);
  });

  return {
    group,
    faceMat,
    applySpec,
    dispose() {
      unbindFonts?.();
      if (currentTextures && !currentTextures.isSharedBlank) {
        currentTextures.map?.dispose?.();
        currentTextures.normalMap?.dispose?.();
        currentTextures.roughnessMap?.dispose?.();
      }
      currentTextures = null;
    },
  };
}

/**
 * Detailed Rod-Free CNC Fender-Eliminator / Short Tail-Tidy Assembly (in rear plate local space).
 * Zero protruding rods: features a laser-cut CNC backing cradle, compact folded top lip + flush under-tail
 * base pad, short matte-black mini splash lip, hooded warm-white SMD LED plate illuminator, compact left/right
 * micro-LED amber turn-signal pods, and a slim bottom ruby-red street reflector.
 */
export function createBikeTailTidyBracket() {
  const grp = new THREE.Group();
  grp.name = 'BikeTailTidyCNCBracket';

  const cncMat = new THREE.MeshStandardMaterial({ color: 0x141821, metalness: 0.78, roughness: 0.30 });
  const satinTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, metalness: 0.52, roughness: 0.44 });
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, metalness: 0.92, roughness: 0.16 });
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color('#fff7e6'),
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  const amberLedMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: new THREE.Color('#ff8c00'),
    emissiveIntensity: 0.55,
    roughness: 0.20,
  });
  const rubyReflMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc1424,
    emissive: new THREE.Color('#5a060e'),
    emissiveIntensity: 0.24,
    metalness: 0.25,
    roughness: 0.16,
    clearcoat: 0.9,
  });

  // 1. Laser-cut CNC rear backing frame & reinforced center spine tucked directly behind the plate
  const cradleBack = new THREE.Mesh(new THREE.BoxGeometry(0.194, 0.132, 0.004), cncMat);
  cradleBack.position.set(0, 0, -0.0055);
  const centerSpine = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.114, 0.0045), satinTrimMat);
  centerSpine.position.set(0, 0.008, -0.0082);
  grp.add(cradleBack, centerSpine);

  const rearBoltGeo = new THREE.CylinderGeometry(0.0042, 0.0042, 0.004, 6);
  rearBoltGeo.rotateX(Math.PI * 0.5);
  for (const sx of [-0.082, 0.082]) {
    for (const sy of [-0.052, 0.052]) {
      const b = new THREE.Mesh(rearBoltGeo, boltMat);
      b.position.set(sx, sy, -0.0078);
      grp.add(b);
    }
  }

  // 2. Compact folded sheet-metal neck + flush under-tail base flange + short splash lip (NO vertical rods!)
  const foldedNeck = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.022, 0.006), cncMat);
  foldedNeck.position.set(0, 0.082, -0.009);
  foldedNeck.rotation.x = 0.34;
  grp.add(foldedNeck);

  const underTailFlange = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.007, 0.048), cncMat);
  underTailFlange.position.set(0, 0.091, -0.026);
  underTailFlange.rotation.x = 0.52;
  grp.add(underTailFlange);

  const miniSplashLip = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.005, 0.034), satinTrimMat);
  miniSplashLip.position.set(0, 0.087, -0.012);
  miniSplashLip.rotation.x = 0.42;
  grp.add(miniSplashLip);

  const topBoltGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 0.005, 6);
  for (const sx of [-0.044, 0.044]) {
    for (const sz of [-0.018, -0.035]) {
      const tb = new THREE.Mesh(topBoltGeo, boltMat);
      tb.position.set(sx, 0.088, sz);
      tb.rotation.x = 0.52;
      grp.add(tb);
    }
  }

  // 3. Hooded Micro-SMD LED License Plate Illuminator flush along top rim
  const ledHood = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.012, 0.018), cncMat);
  ledHood.position.set(0, 0.0825, 0.0055);
  const ledStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.048, 0.007), ledMat);
  ledStrip.rotation.x = Math.PI * 0.5;
  ledStrip.position.set(0, 0.0762, 0.0075);
  grp.add(ledHood, ledStrip);

  // 4. Compact Sequential Aero Micro-LED Turn Signal Pods on left & right of cradle
  for (const dir of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.010, 0.011), satinTrimMat);
    stalk.position.set(dir * 0.118, 0.046, -0.0035);
    const podHousing = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.013, 0.014), cncMat);
    podHousing.position.set(dir * 0.140, 0.046, -0.0035);
    podHousing.rotation.y = dir * -0.10;
    const amberLens = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.0065, 0.003), amberLedMat);
    amberLens.position.set(dir * 0.141, 0.046, 0.0038);
    amberLens.rotation.y = dir * -0.10;
    grp.add(stalk, podHousing, amberLens);
  }

  // 5. Slim Street-Legal Ruby-Red Cat-Eye Reflector tucked along bottom lip
  const reflTab = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.015, 0.003), cncMat);
  reflTab.position.set(0, -0.086, -0.002);
  const rubyLens = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.010, 0.003), rubyReflMat);
  rubyLens.position.set(0, -0.086, 0.001);
  grp.add(reflTab, rubyLens);

  return grp;
}
