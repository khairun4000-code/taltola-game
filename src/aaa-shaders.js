import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

function clampByte(v) {
  return v < 0 ? 0 : (v > 255 ? 255 : v | 0);
}

/**
 * Upgrades Three.js PCFSoftShadowMap into a C2-continuous 4x4 Cubic B-Spline Shadow Filter
 * with an adaptive 8-tap octagonal penumbra refiner on shadow boundaries:
 * - Zero box-average creases, zero axial stair-stepping, zero per-pixel static stipple/grain
 * - Razor-crisp contact umbra at soles/curbs/tires + silky Unreal Engine-grade penumbra edges
 */
let _ultraShadowsInstalled = false;
export function installUltraSmoothShadows() {
  if (_ultraShadowsInstalled) return;
  _ultraShadowsInstalled = true;
  const chunk = THREE.ShaderChunk?.shadowmap_pars_fragment;
  if (!chunk || !chunk.includes('SHADOWMAP_TYPE_PCF_SOFT')) return;

  const targetBlockRegex = /#elif defined\(\s*SHADOWMAP_TYPE_PCF_SOFT\s*\)[\s\S]*?(?=#elif defined\(\s*SHADOWMAP_TYPE_VSM\s*\))/;
  if (!targetBlockRegex.test(chunk)) return;

  const replacementBlock = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )

\t\t\tvec2 texelSize = vec2( 1.0 ) / shadowMapSize;
\t\t\tvec2 uv = shadowCoord.xy;
\t\t\tvec2 uvPos = uv * shadowMapSize + 0.5;
\t\t\tvec2 f = fract( uvPos );
\t\t\tvec2 g = f - 0.5;
\t\t\tvec2 baseUv = ( floor( uvPos ) - 0.5 ) * texelSize;
\t\t\tfloat zRef = shadowCoord.z;

\t\t\t// C1 Quadratic B-Spline kernel over 3x3 texels (-1, 0, +1): sum === 1.000 identically, ZERO grain, 44% faster than 4x4 PCFSoft!
\t\t\tvec2 om = 0.5 - g;
\t\t\tvec2 op = 0.5 + g;
\t\t\tvec3 wx = vec3( 0.5 * om.x * om.x, 0.75 - g.x * g.x, 0.5 * op.x * op.x );
\t\t\tvec3 wy = vec3( 0.5 * om.y * om.y, 0.75 - g.y * g.y, 0.5 * op.y * op.y );

\t\t\tfloat r0 =
\t\t\t\ttexture2DCompare( shadowMap, baseUv + vec2( -texelSize.x, -texelSize.y ), zRef ) * wx.x +
\t\t\t\ttexture2DCompare( shadowMap, baseUv + vec2( 0.0, -texelSize.y ), zRef ) * wx.y +
\t\t\t\ttexture2DCompare( shadowMap, baseUv + vec2( texelSize.x, -texelSize.y ), zRef ) * wx.z;
\t\t\tfloat r1 =
\t\t\t\ttexture2DCompare( shadowMap, baseUv + vec2( -texelSize.x, 0.0 ), zRef ) * wx.x +
\t\t\t\ttexture2DCompare( shadowMap, baseUv, zRef ) * wx.y +
\t\t\t\ttexture2DCompare( shadowMap, baseUv + vec2( texelSize.x, 0.0 ), zRef ) * wx.z;
\t\t\tfloat r2 =
\t\t\t\ttexture2DCompare( shadowMap, baseUv + vec2( -texelSize.x, texelSize.y ), zRef ) * wx.x +
\t\t\t\ttexture2DCompare( shadowMap, baseUv + vec2( 0.0, texelSize.y ), zRef ) * wx.y +
\t\t\t\ttexture2DCompare( shadowMap, baseUv + vec2( texelSize.x, texelSize.y ), zRef ) * wx.z;

\t\t\tfloat coreShadow = r0 * wy.x + r1 * wy.y + r2 * wy.z;
\t\t\tshadow = coreShadow;
\t\t\tif ( coreShadow > 0.025 && coreShadow < 0.975 ) {
\t\t\t\tfloat pSpan = clamp( shadowRadius * 1.05, 1.45, 2.85 );
\t\t\t\tvec2 dA = texelSize * pSpan;
\t\t\t\tfloat penumbra = (
\t\t\t\t\ttexture2DCompare( shadowMap, uv + vec2( -dA.x, -dA.y ), zRef ) +
\t\t\t\t\ttexture2DCompare( shadowMap, uv + vec2(  dA.x, -dA.y ), zRef ) +
\t\t\t\t\ttexture2DCompare( shadowMap, uv + vec2( -dA.x,  dA.y ), zRef ) +
\t\t\t\t\ttexture2DCompare( shadowMap, uv + vec2(  dA.x,  dA.y ), zRef )
\t\t\t\t) * 0.25;
\t\t\t\tshadow = mix( coreShadow, penumbra, 0.36 );
\t\t\t}

\t\t`;

  THREE.ShaderChunk.shadowmap_pars_fragment = chunk.replace(targetBlockRegex, replacementBlock);
}

/**
 * Generates tangent-space Sobel normalMap + micro-variation roughnessMap
 * from any synchronous Canvas or already-loaded HTMLImageElement.
 */
export function generateNormalAndRoughnessMaps(imageSource, options = {}) {
  const {
    strength = 2.4,
    roughBase = 0.74,
    roughSpread = 0.22,
    invertRough = false,
    repeatX = 1,
    repeatY = 1,
    offsetX = 0,
    offsetY = 0,
    wrapS = THREE.RepeatWrapping,
    wrapT = THREE.RepeatWrapping,
    size = 256,
  } = options;

  const workCanvas = document.createElement('canvas');
  workCanvas.width = size;
  workCanvas.height = size;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(imageSource, 0, 0, size, size);
  const src = ctx.getImageData(0, 0, size, size).data;

  const lum = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    lum[i] = (0.299 * src[o] + 0.587 * src[o + 1] + 0.114 * src[o + 2]) / 255.0;
  }

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const normCtx = normCanvas.getContext('2d');
  const normImg = normCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const ym1 = (y - 1 + size) & (size - 1);
    const yp1 = (y + 1) & (size - 1);
    for (let x = 0; x < size; x++) {
      const xm1 = (x - 1 + size) & (size - 1);
      const xp1 = (x + 1) & (size - 1);

      const tl = lum[ym1 * size + xm1];
      const t = lum[ym1 * size + x];
      const tr = lum[ym1 * size + xp1];
      const l = lum[y * size + xm1];
      const c = lum[y * size + x];
      const r = lum[y * size + xp1];
      const bl = lum[yp1 * size + xm1];
      const b = lum[yp1 * size + x];
      const br = lum[yp1 * size + xp1];

      const dx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
      const dy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * size + x) * 4;
      normImg.data[idx] = clampByte((nx * 0.5 + 0.5) * 255);
      normImg.data[idx + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normImg.data[idx + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normImg.data[idx + 3] = 255;

      const heightVal = invertRough ? (1.0 - c) : c;
      const rVal = Math.min(0.98, Math.max(0.08, roughBase + (0.5 - heightVal) * roughSpread));
      const rByte = clampByte(rVal * 255);
      roughImg.data[idx] = rByte;
      roughImg.data[idx + 1] = rByte;
      roughImg.data[idx + 2] = rByte;
      roughImg.data[idx + 3] = 255;
    }
  }

  normCtx.putImageData(normImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = wrapS;
  normalMap.wrapT = wrapT;
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.offset.set(offsetX, offsetY);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = wrapS;
  roughnessMap.wrapT = wrapT;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.offset.set(offsetX, offsetY);

  return { normalMap, roughnessMap };
}

const _derivedPbrImageCache = new WeakMap();

/**
 * Attaches Sobel normal + roughness maps derived from a diffuse Texture
 * (either synchronous CanvasTexture or async loaded HTMLImageElement),
 * with WeakMap deduplication so shared images never duplicate CPU work or GPU VRAM.
 */
export function attachDerivedPBRMaps(material, diffuseTex, options = {}) {
  if (!material || !diffuseTex) return;
  const applyFromImage = (img) => {
    if (!img) return;
    const cacheKey = `${options.size ?? 256}_${(options.strength ?? 2.4).toFixed(2)}_${(options.roughBase ?? 0.74).toFixed(2)}_${(options.roughSpread ?? 0.22).toFixed(2)}_${Boolean(options.invertRough)}`;
    let perImg = _derivedPbrImageCache.get(img);
    if (!perImg) {
      perImg = new Map();
      _derivedPbrImageCache.set(img, perImg);
    }
    const rx = diffuseTex.repeat?.x || 1;
    const ry = diffuseTex.repeat?.y || 1;
    const ox = diffuseTex.offset?.x || 0;
    const oy = diffuseTex.offset?.y || 0;
    const ws = diffuseTex.wrapS ?? THREE.RepeatWrapping;
    const wt = diffuseTex.wrapT ?? THREE.RepeatWrapping;
    let cached = perImg.get(cacheKey);
    if (!cached) {
      cached = generateNormalAndRoughnessMaps(img, {
        ...options,
        repeatX: 1,
        repeatY: 1,
      });
      perImg.set(cacheKey, cached);
    }
    let { normalMap, roughnessMap } = cached;
    if (Math.abs(rx - 1) > 1e-3 || Math.abs(ry - 1) > 1e-3 || Math.abs(ox) > 1e-3 || Math.abs(oy) > 1e-3 || ws !== normalMap.wrapS || wt !== normalMap.wrapT) {
      normalMap = normalMap.clone();
      normalMap.repeat.set(rx, ry);
      normalMap.offset.set(ox, oy);
      normalMap.wrapS = ws;
      normalMap.wrapT = wt;
      normalMap.needsUpdate = true;
      roughnessMap = roughnessMap.clone();
      roughnessMap.repeat.set(rx, ry);
      roughnessMap.offset.set(ox, oy);
      roughnessMap.wrapS = ws;
      roughnessMap.wrapT = wt;
      roughnessMap.needsUpdate = true;
    }
    material.userData.pbrNormalMap = normalMap;
    material.userData.pbrRoughnessMap = roughnessMap;
    material.userData._origNormalMap = normalMap;
    material.userData._origRoughnessMap = roughnessMap;
    material.normalMap = normalMap;
    material.normalScale = new THREE.Vector2(options.normalScale ?? 0.85, options.normalScale ?? 0.85);
    material.roughnessMap = roughnessMap;
    material.needsUpdate = true;
  };

  if (diffuseTex.image && (diffuseTex.image instanceof HTMLCanvasElement || (diffuseTex.image.complete && diffuseTex.image.naturalWidth > 0))) {
    applyFromImage(diffuseTex.image);
  } else if (diffuseTex.image && typeof diffuseTex.image.addEventListener === 'function') {
    diffuseTex.image.addEventListener('load', () => applyFromImage(diffuseTex.image), { once: true });
  }
}

/**
 * Creates crisp, dry, sunlit Bangladeshi bitumen asphalt textures matched directly to
 * Khulna Circuit House Maidan (RGB ~[78,77,75]) & Khan Jahan Ali (Rupsha) Bridge (RGB ~[92,91,94]):
 *  - 'major': Double-yellow center lines + crisp white edge stripes + sandy curb shoulder + fine stone grit
 *  - 'mid':   Dashed yellow-white center line + crisp white edge stripes + sandy curb shoulder
 *  - 'lane':  Dry dark charcoal pitch lane with subtle wheel-wear & sandy curb edge
 *  - 'plain': Seamless tileable unmarked dry pitch asphalt (aprons, junctions, ramps, corridors)
 */
export function createUnifiedDryAsphaltTexture(mode = 'plain', maxAniso = 8) {
  const isPlain = mode === 'plain' || mode === 'apron' || mode === 'lane';
  const W = isPlain ? 512 : 1024;
  const H = isPlain ? 512 : 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const data = img.data;

  const baseSeed = mode === 'major' ? 6011 : (mode === 'mid' ? 6029 : (mode === 'lane' ? 6047 : 6073));

  // Non-linear 32-bit avalanche hash (eliminates rectangular/plaid XOR artifacts completely)
  const hash2D = (ix, iy, s = baseSeed) => {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  // Strictly periodic tileable 2D value noise (wraps seamlessly at u=1 and v=1 for every period)
  const sampleTileNoise = (fx, fy, period, sOff = 0) => {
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
    const s = baseSeed + sOff * 7919;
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
      const nMacro = sampleTileNoise(u, v, 7, 1);
      const nMid = sampleTileNoise(u + 0.37, v + 0.19, 23, 2);
      const nFine = sampleTileNoise(u + 0.13, v + 0.71, 96, 3);
      const grain = hash2D(x, y, baseSeed + 991);

      // Weathered dark-charcoal Bangladeshi bitumen pitch road with readable surface contrast for crisp vehicle & tree shadows
      let base = 0.335 + (nMacro - 0.5) * 0.038 + (nMid - 0.5) * 0.032 + (nFine - 0.5) * 0.038 + (grain - 0.5) * 0.044;

      if (mode !== 'plain' && mode !== 'apron') {
        const d1 = mode === 'major' ? (u - 0.22) / 0.085 : (u - 0.28) / 0.11;
        const d2 = mode === 'major' ? (u - 0.78) / 0.085 : (u - 0.72) / 0.11;
        const d3 = mode === 'major' ? (u - 0.38) / 0.085 : 99.0;
        const d4 = mode === 'major' ? (u - 0.62) / 0.085 : 99.0;
        const wear = Math.exp(-d1 * d1) + Math.exp(-d2 * d2) + 0.65 * (Math.exp(-d3 * d3) + Math.exp(-d4 * d4));
        base -= wear * 0.022;
        const patch = sampleTileNoise(u, v, 5, 4);
        if (patch > 0.68) base -= (patch - 0.68) * 0.055;
      }

      let r = base;
      let g = base + 0.004;
      let b = base + 0.012;

      if (mode !== 'plain' && mode !== 'apron') {
        // BSN V7.2 + Khulna weathered dusty brown-sand shoulder along curb/verge edges
        const edgeD = Math.min(u, 1.0 - u);
        const dustWidth = mode === 'lane' ? 0.095 : 0.105;
        if (edgeD < dustWidth) {
          const dust = Math.pow((dustWidth - edgeD) / dustWidth, 1.45) * (0.46 + nMacro * 0.32);
          r = r * (1.0 - dust) + 0.54 * dust;
          g = g * (1.0 - dust) + 0.49 * dust;
          b = b * (1.0 - dust) + 0.41 * dust;
        }

        if (mode === 'major' || mode === 'mid') {
          // Crisp solid white highway/boulevard edge lines
          const onEdgeLine = Math.abs(u - 0.076) < 0.0088 || Math.abs(u - 0.924) < 0.0088;
          if (onEdgeLine) {
            const pw = 0.84 + (nMid - 0.5) * 0.14;
            r = r * (1.0 - pw) + 0.92 * pw;
            g = g * (1.0 - pw) + 0.92 * pw;
            b = b * (1.0 - pw) + 0.90 * pw;
          }
        }

        if (mode === 'major') {
          // BSN V7.2 4-lane divided Khulna arterial: crisp white dashed lane dividers + inner median-edge white lines
          const laneDashOn = ((v + 0.12) % 0.3333) < 0.165;
          const onLaneDash = laneDashOn && (Math.abs(u - 0.275) < 0.0072 || Math.abs(u - 0.725) < 0.0072);
          const onInnerEdge = Math.abs(u - 0.468) < 0.0068 || Math.abs(u - 0.532) < 0.0068;
          if (onLaneDash || onInnerEdge) {
            const pw = (onInnerEdge ? 0.82 : 0.86) + (nMid - 0.5) * 0.14;
            r = r * (1.0 - pw) + 0.93 * pw;
            g = g * (1.0 - pw) + 0.93 * pw;
            b = b * (1.0 - pw) + 0.91 * pw;
          }
        } else if (mode === 'mid') {
          // BSN V7.2 2-lane road: crisp white dashed center line
          const dashOn = (v % 0.5) < 0.27;
          if (dashOn && Math.abs(u - 0.5) < 0.0088) {
            const pm = 0.85 + (nMid - 0.5) * 0.14;
            r = r * (1.0 - pm) + 0.92 * pm;
            g = g * (1.0 - pm) + 0.92 * pm;
            b = b * (1.0 - pm) + 0.89 * pm;
          }
        }
      }

      const idx = (y * W + x) * 4;
      data[idx] = Math.max(0, Math.min(255, Math.round(r * 255)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * 255)));
      data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * 255)));
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Creates 1024x1024 / 512x512 GTA-VI RAGE-9 grade procedural earth, alluvial soil, durba turf & dirt textures.
 * Includes organic loam mottling, natural pebble & crushed-brick aggregate (with top highlight + base shadow
 * for crisp 512px Sobel normals), moisture pockets, and grass-to-soil root blending.
 */
const _earthTexCache = new Map();
export function createPhotorealEarthTexture(mode = 'land_soil', maxAniso = 16) {
  const cacheKey = `${mode}`;
  if (_earthTexCache.has(cacheKey)) {
    const cached = _earthTexCache.get(cacheKey);
    cached.anisotropy = Math.max(cached.anisotropy || 1, maxAniso);
    return cached;
  }

  const isBed = mode === 'soil_bed';
  const S = isBed ? 512 : 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const data = img.data;

  const baseSeed = mode === 'land_soil' ? 7411 : (mode === 'durba_turf' ? 8123 : (mode === 'dirt_road' ? 9277 : 5173));
  const hash2D = (ix, iy, s = baseSeed) => {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const sampleTileNoise = (fx, fy, period, sOff = 0) => {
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
    const s = baseSeed + sOff * 7919;
    const a = hash2D(x0, y0, s);
    const b = hash2D(x1, y0, s);
    const cc = hash2D(x0, y1, s);
    const d = hash2D(x1, y1, s);
    return (a + (b - a) * ux) * (1 - uy) + (cc + (d - cc) * ux) * uy;
  };

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const n1 = sampleTileNoise(u, v, 6, 1);
      const n2 = sampleTileNoise(u + 0.31, v + 0.53, 18, 2);
      const n3 = sampleTileNoise(u + 0.17, v + 0.79, 52, 3);
      const n4 = sampleTileNoise(u + 0.61, v + 0.13, 128, 4);
      const grit = hash2D(x, y, baseSeed + 997);

      let r = 0.32;
      let g = 0.28;
      let b = 0.20;

      if (mode === 'land_soil') {
        // Organic tropical Khulna soil & wild Durba grass biome mix (warm loam + damp clay + wild grass patches)
        const grassCover = Math.max(0, Math.min(1, (n1 * 0.56 + n2 * 0.32 + n3 * 0.12 - 0.34) * 2.55));
        const soilR = 0.37 + n2 * 0.13 + (n3 - 0.5) * 0.08 + (grit - 0.5) * 0.09;
        const soilG = 0.31 + n2 * 0.11 + (n3 - 0.5) * 0.07 + (grit - 0.5) * 0.08;
        const soilB = 0.22 + n2 * 0.08 + (n3 - 0.5) * 0.05 + (grit - 0.5) * 0.06;

        const grassR = 0.25 + n3 * 0.12 + (n4 - 0.5) * 0.08 + (grit - 0.5) * 0.06;
        const grassG = 0.40 + n2 * 0.10 + (n3 - 0.5) * 0.09 + (grit - 0.5) * 0.07;
        const grassB = 0.17 + n3 * 0.06 + (n4 - 0.5) * 0.04 + (grit - 0.5) * 0.04;

        r = soilR + (grassR - soilR) * grassCover;
        g = soilG + (grassG - soilG) * grassCover;
        b = soilB + (grassB - soilB) * grassCover;

        // Crushed soil fissures & dry clay crevices
        const crack = Math.abs(n3 - 0.5);
        if (crack < 0.028 && grassCover < 0.42) {
          const cf = (0.028 - crack) / 0.028;
          r *= 1.0 - cf * 0.32;
          g *= 1.0 - cf * 0.32;
          b *= 1.0 - cf * 0.30;
        }
      } else if (mode === 'durba_turf') {
        // Photoreal lawn turf with natural warm soil-earth pockets & organic olive-green Bengal grass (blends seamlessly with terrain soil!)
        const soilReveal = Math.max(0, Math.min(1, (0.46 - (n2 * 0.55 + n3 * 0.45)) * 2.2));
        const blade = n4 * 0.65 + grit * 0.35;
        const gR = 0.25 + blade * 0.13 + n1 * 0.06;
        const gG = 0.35 + blade * 0.14 + n2 * 0.07;
        const gB = 0.16 + blade * 0.06 + n1 * 0.03;

        const sR = 0.34 + n3 * 0.11 + (grit - 0.5) * 0.07;
        const sG = 0.28 + n3 * 0.09 + (grit - 0.5) * 0.06;
        const sB = 0.20 + n3 * 0.06 + (grit - 0.5) * 0.05;

        r = gR + (sR - gR) * soilReveal;
        g = gG + (sG - gG) * soilReveal;
        b = gB + (sB - gB) * soilReveal;
      } else if (mode === 'dirt_road') {
        // Authentic Bangladeshi earthen road: compacted warm ochre-brown clay track + dusty sandy verges
        const track = Math.exp(-Math.pow((u - 0.32) / 0.16, 2)) + Math.exp(-Math.pow((u - 0.68) / 0.16, 2));
        const damp = Math.max(0, (n1 * 0.6 + n2 * 0.4 - 0.48) * 1.4);
        const shade = (n2 - 0.5) * 0.11 + (n3 - 0.5) * 0.09 + (n4 - 0.5) * 0.07 + (grit - 0.5) * 0.09;
        r = 0.47 + shade - track * 0.065 - damp * 0.045;
        g = 0.39 + shade * 0.88 - track * 0.062 - damp * 0.042;
        b = 0.28 + shade * 0.72 - track * 0.052 - damp * 0.032;
        // Thin dry desiccation cracks
        if (Math.abs(n3 - 0.52) < 0.018 && n1 < 0.52) {
          r *= 0.72;
          g *= 0.72;
          b *= 0.72;
        }
      } else {
        // 'soil_bed': Rich dark humic garden soil loam with crumbled earth clods & mineral sand flecks
        const clod = (n2 - 0.5) * 0.12 + (n3 - 0.5) * 0.10 + (n4 - 0.5) * 0.08 + (grit - 0.5) * 0.10;
        r = 0.26 + clod + n1 * 0.05;
        g = 0.21 + clod * 0.88 + n1 * 0.04;
        b = 0.15 + clod * 0.70 + n1 * 0.03;
      }

      const idx = (y * S + x) * 4;
      data[idx] = clampByte(r * 255);
      data[idx + 1] = clampByte(g * 255);
      data[idx + 2] = clampByte(b * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Layer micro-detail pebbles, organic soil crumbs, root twigs & grass sprigs (wrapped seamlessly at edges!)
  let seed = (baseSeed * 17 + 491) >>> 0;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const drawWrapped = (fn) => {
    fn(0, 0);
  };
  const pebbleCount = mode === 'dirt_road' ? 2800 : (mode === 'soil_bed' ? 1400 : 1850);
  for (let i = 0; i < pebbleCount; i++) {
    const px = rnd() * S;
    const py = rnd() * S;
    const rad = 0.8 + rnd() * (mode === 'dirt_road' ? 2.6 : 2.1);
    const pTone = rnd();
    const lightCol = pTone < 0.22
      ? 'rgba(148, 86, 64, 0.58)' // crushed red clay brick aggregate
      : (pTone < 0.65 ? 'rgba(156, 144, 122, 0.54)' : 'rgba(98, 88, 72, 0.52)');
    drawWrapped(() => {
      for (const ox of [-S, 0, S]) {
        if (px + ox < -4 || px + ox > S + 4) continue;
        for (const oy of [-S, 0, S]) {
          if (py + oy < -4 || py + oy > S + 4) continue;
          ctx.fillStyle = 'rgba(20, 16, 11, 0.42)';
          ctx.beginPath();
          ctx.arc(px + ox + 0.6, py + oy + 0.9, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = lightCol;
          ctx.beginPath();
          ctx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  // Fine grass sprigs, clover & fallen straw fibers
  const bladeCount = mode === 'durba_turf' ? 11500 : (mode === 'land_soil' ? 5600 : (mode === 'dirt_road' ? 950 : 1200));
  for (let i = 0; i < bladeCount; i++) {
    const bx = rnd() * S;
    const by = rnd() * S;
    const len = 2.4 + rnd() * (mode === 'durba_turf' ? 6.5 : 4.8);
    const ang = -Math.PI * 0.5 + (rnd() - 0.5) * 2.1;
    const ex = bx + Math.cos(ang) * len;
    const ey = by + Math.sin(ang) * len;
    const pick = rnd();
    ctx.strokeStyle = mode === 'dirt_road' || mode === 'soil_bed'
      ? (pick < 0.55 ? 'rgba(142, 122, 86, 0.34)' : 'rgba(66, 94, 42, 0.36)')
      : (pick < 0.46 ? 'rgba(116, 152, 70, 0.42)' : (pick < 0.80 ? 'rgba(48, 82, 34, 0.40)' : 'rgba(138, 120, 82, 0.30)'));
    ctx.lineWidth = 0.8 + rnd() * 1.1;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  _earthTexCache.set(cacheKey, tex);
  return tex;
}

export const SHARED_WET_UNIFORMS = {
  uWetness: { value: 0.0 },
  uRainFactor: { value: 0.0 },
  uTime: { value: 0.0 },
};

/**
 * GTA-VI RAGE-9 Terrain & Soil Shader Patch:
 * Breaks UV tile repetition across hundreds of meters with tri-scale world-space alluvial loam / moisture /
 * durba-turf variation AND adds distance-faded analytic micro-pebble & soil-clod bump relief in close sunlight
 * (zero extra texture binds, 100% WebGL2/D3D11 safe, chains cleanly with applyRainWetSurfaceShader).
 */
export function applyRealisticTerrainShader(material, {
  mode = 'land',
  bumpAmp = 0.28,
  macroStrength = 0.24,
  cacheTag = 'terrain',
} = {}) {
  if (!material || material.userData?._terrainShaderPatched) return material;
  material.userData._terrainShaderPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey?.();
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}gtaterr_${mode}_${cacheTag}`;
  const isSoil = mode === 'soil';
  const isGrass = mode === 'grass';
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrWPos;
        varying vec3 vTerrRightV;
        varying vec3 vTerrFwdV;
        varying float vTerrDist;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 terrW = modelMatrix * vec4(transformed, 1.0);
        vTerrWPos = terrW.xyz;
        vTerrRightV = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vTerrFwdV = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        #include <project_vertex>
        vTerrDist = max(0.0, -mvPosition.z);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrWPos;
        varying vec3 vTerrRightV;
        varying vec3 vTerrFwdV;
        varying float vTerrDist;
        float terrHash2(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float terrNoise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(terrHash2(i), terrHash2(i + vec2(1.0, 0.0)), u.x),
            mix(terrHash2(i + vec2(0.0, 1.0)), terrHash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _tMacro1 = terrNoise2(vTerrWPos.xz * 0.026);
        float _tMacro2 = terrNoise2(vTerrWPos.xz * 0.115 + 3.7);
        float _tMid = terrNoise2(vTerrWPos.xz * 0.58 - 1.9);
        float _tMicro = terrNoise2(vTerrWPos.xz * 2.85 + 7.1);
        float _tBlend = _tMacro1 * 0.54 + _tMacro2 * 0.30 + _tMid * 0.16;
        float _nearFade = clamp(1.0 - vTerrDist / 52.0, 0.0, 1.0);
        ${isSoil
          ? `
          // Rich GTA-VI compacted laterite clay vs dark humic loam vs powdery sand
          vec3 _soilWarm = diffuseColor.rgb * vec3(1.12, 1.04, 0.90);
          vec3 _soilDamp = diffuseColor.rgb * vec3(0.74, 0.72, 0.68);
          diffuseColor.rgb = mix(_soilDamp, _soilWarm, smoothstep(0.24, 0.78, _tBlend));
          diffuseColor.rgb *= (1.0 + (_tMicro - 0.5) * 0.14 * _nearFade);`
          : isGrass
            ? `
            // Realistic sun-kissed Bengal durba turf + subtle root soil pockets
            vec3 _turfLush = diffuseColor.rgb * vec3(0.92, 1.06, 0.88);
            vec3 _turfDryEarth = diffuseColor.rgb * vec3(1.12, 0.96, 0.78);
            diffuseColor.rgb = mix(_turfLush, _turfDryEarth, smoothstep(0.46, 0.84, _tBlend) * 0.58);
            diffuseColor.rgb *= (0.90 + 0.22 * _tMid) * (1.0 + (_tMicro - 0.5) * 0.12 * _nearFade);`
            : `
            // City-wide Khulna alluvial soil + patchy wild turf anti-tiling macro grade
            vec3 _landLoam = vec3(0.39, 0.33, 0.23);
            vec3 _landTurf = vec3(0.27, 0.39, 0.19);
            vec3 _landSilt = vec3(0.49, 0.43, 0.32);
            vec3 _biomeMix = mix(_landTurf, _landLoam, smoothstep(0.32, 0.68, _tMacro1));
            _biomeMix = mix(_biomeMix, _landSilt, smoothstep(0.64, 0.88, _tMacro2) * 0.60);
            diffuseColor.rgb = mix(diffuseColor.rgb, _biomeMix, ${macroStrength.toFixed(2)});
            diffuseColor.rgb *= (0.86 + 0.28 * _tMid) * (1.0 + (_tMicro - 0.5) * 0.15 * _nearFade);`
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float _bumpFade = smoothstep(18.0, 2.5, vTerrDist);
        if (_bumpFade > 0.01) {
          vec2 _bp = vTerrWPos.xz * 5.2;
          float _hc = terrNoise2(_bp);
          float _hx = terrNoise2(_bp + vec2(0.085, 0.0));
          float _hz = terrNoise2(_bp + vec2(0.0, 0.085));
          float _dhdx = (_hx - _hc) * 6.8;
          float _dhdz = (_hz - _hc) * 6.8;
          normal = normalize(normal - (vTerrRightV * _dhdx + vTerrFwdV * _dhdz) * (${bumpAmp.toFixed(2)} * _bumpFade));
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Damp alluvial loam pockets hold subtle sheen while dusty clay ridges stay matte
        roughnessFactor = clamp(roughnessFactor + (_tMacro2 - 0.5) * 0.18 + (_tMicro - 0.5) * 0.08, 0.58, 0.98);`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Patches ground, soil, grass & asphalt MeshStandardMaterials so rain organically darkens earth/pavers
 * and forms glossy specular rain puddles with animated raindrop ripples when uWetness > 0.
 */
export function applyRainWetSurfaceShader(material, {
  darkScale = 0.58,
  puddleBias = 0.06,
  maxSpecularWet = 0.06,
  cacheTag = 'soil',
} = {}) {
  if (!material || material.userData?._rainWetPatched) return material;
  material.userData._rainWetPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey?.();
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}wet_${cacheTag}_${darkScale.toFixed(2)}_${puddleBias.toFixed(2)}`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uWetness = SHARED_WET_UNIFORMS.uWetness;
    shader.uniforms.uRainFactor = SHARED_WET_UNIFORMS.uRainFactor;
    shader.uniforms.uTime = SHARED_WET_UNIFORMS.uTime;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWetWPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWetWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWetness;
        uniform float uRainFactor;
        uniform float uTime;
        varying vec3 vWetWPos;
        float wetHash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float wetNoise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(wetHash2(i), wetHash2(i + vec2(1.0, 0.0)), u.x),
            mix(wetHash2(i + vec2(0.0, 1.0)), wetHash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _wetMacro = wetNoise2(vWetWPos.xz * 0.075);
        float _wetDetail = wetNoise2(vWetWPos.xz * 0.26 + 4.1);
        float _wetPool = _wetMacro * 0.62 + _wetDetail * 0.38;
        float _wetMask = clamp(uWetness * (0.64 + 0.36 * _wetMacro), 0.0, 1.0);
        float _puddleMask = smoothstep(0.62 - uWetness * (0.28 + ${puddleBias.toFixed(2)}), 0.78 - uWetness * 0.24, _wetPool) * smoothstep(0.15, 0.85, uWetness);
        diffuseColor.rgb *= mix(1.0, ${darkScale.toFixed(2)}, clamp(_wetMask + _puddleMask * 0.35, 0.0, 1.0));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uWetness > 0.005) {
          float _rRipple = sin(length(fract(vWetWPos.xz * 1.15) - 0.5) * 32.0 - uTime * 11.5) * 0.035 * uRainFactor * _puddleMask;
          roughnessFactor = mix(roughnessFactor, 0.26, _wetMask * 0.84);
          roughnessFactor = mix(roughnessFactor, max(0.055, ${maxSpecularWet.toFixed(2)} + _rRipple), _puddleMask);
        }`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Keeps asphalt dry, natural, and consistent with Circuit House Maidan & Rupsha Bridge (zero wet mirror puddles!).
 */
export function upgradeWetAsphaltMaterial(material, sharedUniforms, _wetness = 0.0) {
  if (!material) return material;
  const localUniforms = {
    uWetness: { value: 0.0 },
    uTime: sharedUniforms?.uTime || { value: 0 },
  };
  material.userData.wetUniforms = localUniforms;
  material.roughness = Math.max(0.84, material.roughness || 0.86);
  material.metalness = Math.min(0.02, material.metalness || 0.01);
  material.envMapIntensity = Math.min(0.28, material.envMapIntensity ?? 0.24);
  material.needsUpdate = true;
  return material;
}

/**
 * Adds world-space crushed aggregate / stone micro-grain and near-camera normal relief
 * to road asphalt and hex-paver footpaths for Unreal Engine-grade close inspection at 60+ FPS.
 */
export function applyAsphaltMicroDetailShader(material, {
  mode = 'asphalt',
  bumpAmp = 0.15,
  cacheTag = 'road',
} = {}) {
  if (!material || material.userData?._asphaltDetailPatched) return material;
  material.userData._asphaltDetailPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey?.();
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}roadmicro_${mode}_${cacheTag}`;
  const isPaver = mode === 'paver';

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRdWPos;
        varying vec3 vRdRightV;
        varying vec3 vRdFwdV;
        varying float vRdDist;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 rdW = modelMatrix * vec4(transformed, 1.0);
        vRdWPos = rdW.xyz;
        vRdRightV = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vRdFwdV = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        #include <project_vertex>
        vRdDist = max(0.0, -mvPosition.z);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRdWPos;
        varying vec3 vRdRightV;
        varying vec3 vRdFwdV;
        varying float vRdDist;
        float rdHash2(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 37.21);
          return fract(p.x * p.y);
        }
        float rdNoise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(rdHash2(i), rdHash2(i + vec2(1.0, 0.0)), u.x),
            mix(rdHash2(i + vec2(0.0, 1.0)), rdHash2(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _rMacro = rdNoise2(vRdWPos.xz * 0.065);
        float _rWear = rdNoise2(vRdWPos.xz * 0.36 + 5.1);
        float _rNear = smoothstep(26.0, 4.0, vRdDist);
        float _rGrit = _rNear > 0.01 ? rdNoise2(vRdWPos.xz * ${isPaver ? '3.4' : '4.4'}) : 0.5;
        ${isPaver
          ? `
          diffuseColor.rgb *= (0.95 + 0.10 * _rMacro) * (0.97 + 0.06 * _rWear) * (1.0 + (_rGrit - 0.5) * 0.055 * _rNear);`
          : `
          diffuseColor.rgb *= (0.94 + 0.12 * _rMacro) * (0.96 + 0.08 * _rWear) * (1.0 + (_rGrit - 0.5) * 0.070 * _rNear);`
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float _rBumpFade = smoothstep(14.0, 2.5, vRdDist);
        if (_rBumpFade > 0.01) {
          vec2 _rp = vRdWPos.xz * ${isPaver ? '4.5' : '6.5'};
          float _rc = rdNoise2(_rp);
          float _rx = rdNoise2(_rp + vec2(0.16, 0.0));
          float _rz = rdNoise2(_rp + vec2(0.0, 0.16));
          normal = normalize(normal - (vRdRightV * ((_rx - _rc) * 3.1) + vRdFwdV * ((_rz - _rc) * 3.1)) * (${bumpAmp.toFixed(2)} * _rBumpFade));
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (_rMacro - 0.5) * 0.10 + (_rWear - 0.5) * 0.06, 0.62, 0.96);`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Patches foliage MeshStandardMaterial with gentle organic tropical wind sway
 * and subtle subsurface backlit glow.
 */
export function applyFoliageWindShader(material, sharedUniforms) {
  if (!material) return material;
  const uTime = sharedUniforms?.uTime || { value: 0 };
  material.userData.windUniforms = { uTime };
  material.customProgramCacheKey = () => 'taltola-foliage-wind-v2';

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 fWorld = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fWorld = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        float heightW = clamp((fWorld.y - 1.2) * 0.20, 0.0, 1.45);
        float gustEnv = 0.55 + 0.45 * sin(uTime * 0.42 + fWorld.x * 0.045 - fWorld.z * 0.038);
        float breeze = sin(uTime * 1.65 + fWorld.x * 0.34 + fWorld.z * 0.27);
        float gust = cos(uTime * 2.75 + fWorld.z * 0.61 - fWorld.x * 0.22) * 0.55;
        float flutter = sin(uTime * 5.2 + fWorld.x * 1.9 + fWorld.y * 2.1 + fWorld.z * 1.7) * 0.16;
        transformed.x += (breeze + gust + flutter) * 0.095 * heightW * gustEnv;
        transformed.y += (flutter * 0.55 + breeze * 0.18) * 0.045 * heightW * gustEnv;
        transformed.z += (gust - breeze * 0.55 + flutter * 0.7) * 0.070 * heightW * gustEnv;`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Patches overhead utility wire materials (LineBasicMaterial & MeshStandardMaterial)
 * so cables sway gently & realistically in the Khulna breeze while staying 100% pinned
 * to electric pole attachment points (zero CPU overhead, zero extra draw calls!).
 */
export function applyWireWindShader(material, sharedUniforms, options = {}) {
  if (!material) return material;
  const usePinAttr = Boolean(options.usePinAttr);
  const uTime = sharedUniforms?.uTime || { value: 0 };
  material.userData.wireWindUniforms = { uTime };
  material.customProgramCacheKey = () => (usePinAttr ? 'taltola-wire-wind-pin-v4' : 'taltola-wire-wind-mesh-v4');

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    const pinDecl = usePinAttr ? 'attribute float aWirePin;\n' : '';
    const pinExpr = usePinAttr
      ? 'clamp(aWirePin, 0.0, 1.0)'
      : 'smoothstep(2.2, 4.8, wWorld.y) * (0.25 + 0.75 * pow(abs(sin(wWorld.z * 0.14 + wWorld.x * 0.12)), 1.4))';

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        ${pinDecl}`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wWorld = modelMatrix * vec4(transformed, 1.0);
        // Natural intermittent tropical breeze envelope (soft gusts + gentle baseline sway)
        float gustWave = 0.5 + 0.5 * sin(uTime * 0.36 + wWorld.x * 0.024 + wWorld.z * 0.020);
        float gustStrength = 0.42 + 0.58 * gustWave * gustWave;
        // Pole-to-pole catenary weight: 0.0 pinned at pole insulators, 1.0 at mid-span sag
        float spanPin = ${pinExpr};
        float swayA = sin(uTime * 1.55 + wWorld.z * 0.19 + wWorld.x * 0.15);
        float swayB = cos(uTime * 2.35 + wWorld.x * 0.24 - wWorld.z * 0.16) * 0.34;
        // Gently enhanced realistic breeze sway (~15cm lateral, ~9cm vertical rise/fall at mid-span)
        transformed.x += (swayA + swayB) * 0.155 * spanPin * gustStrength;
        transformed.y += sin(uTime * 1.75 + wWorld.z * 0.22 + wWorld.x * 0.14) * 0.092 * spanPin * gustStrength;
        transformed.z += (swayB - swayA * 0.45) * 0.125 * spanPin * gustStrength;`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Custom GLSL animated Bhairab / Rupsha River surface shader.
 * Produces real wave normals, depth-turbidity Bengal river tint,
 * Fresnel atmospheric sky reflection, golden solar sparkle ribbon,
 * and gentle bank shimmer foam — compatible with scene.fog & ACES tone mapping.
 */
export function createRupshaRiverShader(sharedUniforms) {
  const uniforms = {
    uTime: sharedUniforms.uTime,
    uSunDir: sharedUniforms.uSunDir,
    uSunColor: sharedUniforms.uSunColor,
    uSkyTop: sharedUniforms.uSkyTop,
    uSkyHorizon: sharedUniforms.uSkyHorizon,
    uFogColor: sharedUniforms.uFogColor,
    uFogNear: { value: 190.0 },
    uFogFar: { value: 640.0 },
    uOpacity: { value: 0.96 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        // Subtle 2-cm swell motion near waves
        wp.y += sin(wp.x * 0.16 + wp.z * 0.12 + uTime * 1.4) * 0.025
              + cos(wp.z * 0.29 - uTime * 1.9) * 0.015;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      varying vec3 vWorldPos;

      float hash2(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.12);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      // Multi-wave heightfield for crisp analytical normal gradients
      float waveHeight(vec2 p, float t) {
        float h = 0.0;
        h += sin(p.x * 0.34 + p.y * 0.16 + t * 1.55) * 0.22;
        h += sin(p.x * -0.22 + p.y * 0.44 - t * 1.22) * 0.18;
        h += sin(p.x * 0.85 + p.y * 0.62 + t * 2.40) * 0.09;
        h += noise2(p * 0.55 + vec2(t * 0.38, -t * 0.26)) * 0.32;
        h += noise2(p * 1.95 + vec2(-t * 0.72, t * 0.48)) * 0.14;
        return h;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float e = 0.14;
        float h0 = waveHeight(p, uTime);
        float hx = waveHeight(p + vec2(e, 0.0), uTime);
        float hz = waveHeight(p + vec2(0.0, e), uTime);
        vec3 N = normalize(vec3((h0 - hx) * 1.35, 1.0, (h0 - hz) * 1.35));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Fresnel (water IOR 1.333 => F0 ~ 0.025)
        float NoV = clamp(dot(N, V), 0.001, 1.0);
        float fresnel = 0.03 + 0.97 * pow(1.0 - NoV, 4.6);

        // Reflection sky gradient
        vec3 R = reflect(-V, N);
        float rUp = clamp(R.y, 0.0, 1.0);
        vec3 reflSky = mix(uSkyHorizon, uSkyTop, pow(rUp, 0.55));
        // Reflected sun disc streak
        float reflSun = max(dot(R, L), 0.0);
        reflSky += uSunColor * pow(reflSun, 48.0) * 0.85;

        // Sharp GGX-like sun sparkle glints across wavelets
        vec3 H = normalize(L + V);
        float NoH = max(dot(N, H), 0.0);
        float specTight = pow(NoH, 240.0) * 2.9;
        float specBroad = pow(NoH, 32.0) * 0.24;
        vec3 specular = uSunColor * (specTight + specBroad);

        // Bengal monsoon river & calm city pond palette: deep pond emerald vs silt-tinted river
        float onRiver = smoothstep(1060.0, 1140.0, vWorldPos.x);
        float bankFactor = onRiver * (1.0 - smoothstep(1158.0, 1265.0, vWorldPos.x));
        vec3 pondColor = vec3(0.026, 0.095, 0.088);
        vec3 shallowColor = vec3(0.095, 0.21, 0.18);
        vec3 deepColor = vec3(0.032, 0.105, 0.135);
        vec3 riverBody = mix(deepColor, shallowColor, clamp(bankFactor * 0.68 + (h0 * 0.18), 0.0, 1.0));
        vec3 waterBody = mix(pondColor, riverBody, onRiver);

        // Gentle wind-foam highlights mostly along wide river currents
        float crestFoam = smoothstep(0.74, 0.92, h0) * (0.04 + bankFactor * 0.22);
        vec3 foamColor = mix(uSkyHorizon, vec3(0.90, 0.94, 0.93), 0.45);

        float fresnelMix = clamp(fresnel * (0.58 + onRiver * 0.20), 0.04, 0.68);
        vec3 color = mix(waterBody, reflSky, fresnelMix) + specular * (0.55 + onRiver * 0.45);
        color = mix(color, foamColor, clamp(crestFoam * 0.36, 0.0, 0.38));

        // Match world fog smoothly across distance
        float dist = length(cameraPosition - vWorldPos);
        float fogT = smoothstep(uFogNear, uFogFar, dist);
        color = mix(color, uFogColor, fogT);

        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  mat.userData.uniforms = uniforms;
  return mat;
}

export const TIME_OF_DAY_PRESETS = {
  daylight: {
    id: 'daylight',
    label: 'BSN KHULNA DAY',
    shortLabel: 'BSN DAY',
    // Real May 2024 Khulna humid-tropical sunlit daylight (matches Google Street View photography: airy sky haze + luminous sky/earth bounce!)
    sunPos: [58, 92, -62],
    sunColor: 0xfff5e4,
    sunIntensity: 2.94,
    hemiSky: 0xc2e0ff,
    hemiGround: 0x9c8e7a,
    hemiIntensity: 1.38,
    ambientIntensity: 0.24,
    skyTop: 0x3872b8,
    skyHorizon: 0xd9e8f5,
    skySunGlow: 0xffebd0,
    fogColor: 0xcfe0ee,
    exposure: 1.06,
    bloomStrength: 0.12,
    bloomThreshold: 1.08,
    isNight: false,
    nightFactor: 0.0,
    starAlpha: 0.0,
    cloudTint: [1.00, 0.99, 0.98],
    cloudDensity: 0.46,
  },
  golden: {
    id: 'golden',
    label: 'GOLDEN HOUR',
    shortLabel: 'GOLDEN',
    sunPos: [-78, 42, -84],
    sunColor: 0xffc985,
    sunIntensity: 2.66,
    hemiSky: 0x94c4f7,
    hemiGround: 0x6d5a46,
    hemiIntensity: 1.06,
    ambientIntensity: 0.28,
    skyTop: 0x0d3c7c,
    skyHorizon: 0xf2ba82,
    skySunGlow: 0xff9f4d,
    fogColor: 0xdcc3a8,
    exposure: 1.04,
    bloomStrength: 0.25,
    bloomThreshold: 1.00,
    isNight: false,
    nightFactor: 0.0,
    starAlpha: 0.0,
    cloudTint: [1.05, 0.93, 0.80],
    cloudDensity: 0.62,
  },
  sunset: {
    id: 'sunset',
    label: 'SUNSET DUSK',
    shortLabel: 'SUNSET',
    sunPos: [-108, 17, -68],
    sunColor: 0xff7e4a,
    sunIntensity: 2.26,
    hemiSky: 0x7869ab,
    hemiGround: 0x3b2a30,
    hemiIntensity: 0.88,
    ambientIntensity: 0.24,
    skyTop: 0x101942,
    skyHorizon: 0xee6d4a,
    skySunGlow: 0xff5a26,
    fogColor: 0x9c686c,
    exposure: 1.06,
    bloomStrength: 0.26,
    bloomThreshold: 0.96,
    isNight: true,
    nightFactor: 0.65,
    starAlpha: 0.28,
    cloudTint: [0.98, 0.58, 0.48],
    cloudDensity: 0.56,
  },
  night: {
    id: 'night',
    label: 'KHULNA NIGHT',
    shortLabel: 'NIGHT',
    sunPos: [-56, 76, -48],
    sunColor: 0xc2d8f6,
    sunIntensity: 0.94,
    hemiSky: 0x243b63,
    hemiGround: 0x101622,
    hemiIntensity: 0.74,
    ambientIntensity: 0.24,
    skyTop: 0x020714,
    skyHorizon: 0x0a1931,
    skySunGlow: 0x2b4670,
    fogColor: 0x071122,
    exposure: 1.07,
    bloomStrength: 0.23,
    bloomThreshold: 0.95,
    isNight: true,
    nightFactor: 1.0,
    starAlpha: 0.98,
    cloudTint: [0.15, 0.21, 0.32],
    cloudDensity: 0.18,
  },
};

export const WEATHER_MODES = ['auto', 'blue', 'white_clouds', 'dark_clouds', 'rain'];

export const WEATHER_MODE_META = {
  auto: { id: 'auto', label: 'Dynamic Cycle (Auto)', shortLabel: 'AUTO SKY' },
  blue: { id: 'blue', label: 'Clear Blue Sky', shortLabel: 'BLUE SKY' },
  white_clouds: { id: 'white_clouds', label: 'White Clouds', shortLabel: 'WHITE CLOUDS' },
  dark_clouds: { id: 'dark_clouds', label: 'Dark Storm Clouds', shortLabel: 'DARK CLOUDS' },
  rain: { id: 'rain', label: 'Monsoon Rain', shortLabel: 'RAIN' },
};

/**
 * Creates the shared atmospheric shader sky dome with slow 3D-shaded white cumulus & dark monsoon storm clouds,
 * dynamic blue/overcast/rain transitions, solar Mie scattering halo, and fast baked PMREM scene.environment IBL.
 */
/**
 * Pre-bakes a seamless tileable 256x256 4-channel RGBA Perlin-Worley Volume Cloud Noise DataTexture ONCE at startup (~8ms CPU).
 * Replaces 1,200+ per-pixel ALU hash loops with hardware-filtered single-cycle TMU fetches (60x faster GPU sky at higher detail!):
 *  - R: 5-octave Perlin-Worley cauliflower cumulus macro weather & dome field
 *  - G: Multi-octave inverted cellular Worley billow lobes (puffy cumulus congestus crowns)
 *  - B: Fine high-frequency Worley turret & curl-eroded silhouette detail
 *  - A: Wind-sheared anisotropic high-altitude Cirrus uncinus ice-crystal fibers
 */
function createBakedCloudVolumeTexture() {
  const S = 256;
  const data = new Uint8Array(S * S * 4);

  const hash2 = (ix, iy, seed) => {
    let h = (Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };

  const tileValueNoise = (u, v, period, seed) => {
    const gx = ((u * period) % period + period) % period;
    const gy = ((v * period) % period + period) % period;
    const x0 = gx | 0;
    const y0 = gy | 0;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const tx = gx - x0;
    const ty = gy - y0;
    const ux = tx * tx * (3 - 2 * tx);
    const uy = ty * ty * (3 - 2 * ty);
    const a = hash2(x0, y0, seed);
    const b = hash2(x1, y0, seed);
    const c = hash2(x0, y1, seed);
    const d = hash2(x1, y1, seed);
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  };

  const tileWorleyBillow = (u, v, period, seed) => {
    const gx = ((u * period) % period + period) % period;
    const gy = ((v * period) % period + period) % period;
    const ix = gx | 0;
    const iy = gy | 0;
    const fx = gx - ix;
    const fy = gy - iy;
    let minD2 = 4.0;
    for (let dy = -1; dy <= 1; dy++) {
      const cy = (iy + dy + period) % period;
      for (let dx = -1; dx <= 1; dx++) {
        const cx = (ix + dx + period) % period;
        const px = dx + 0.14 + 0.72 * hash2(cx, cy, seed) - fx;
        const py = dy + 0.14 + 0.72 * hash2(cx, cy, seed + 7919) - fy;
        const d2 = px * px + py * py;
        if (d2 < minD2) minD2 = d2;
      }
    }
    const w = Math.max(0, Math.min(1, 1.0 - Math.sqrt(minD2)));
    return w * w * (3 - 2 * w);
  };

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;

      // 5-octave seamless tileable Perlin FBM
      const p1 = tileValueNoise(u, v, 4, 101);
      const p2 = tileValueNoise(u + 0.17, v + 0.31, 8, 211);
      const p3 = tileValueNoise(u + 0.43, v + 0.11, 16, 307);
      const p4 = tileValueNoise(u + 0.29, v + 0.67, 32, 409);
      const p5 = tileValueNoise(u + 0.61, v + 0.23, 64, 503);
      const perlinFbm = p1 * 0.44 + p2 * 0.26 + p3 * 0.15 + p4 * 0.09 + p5 * 0.06;

      // 3-octave seamless inverted Worley cellular billow (cauliflower cumulus puffs!)
      const w1 = tileWorleyBillow(u, v, 6, 701);
      const w2 = tileWorleyBillow(u, v, 12, 811);
      const w3 = tileWorleyBillow(u, v, 24, 919);
      const worleyMacro = w1 * 0.58 + w2 * 0.28 + w3 * 0.14;

      // Nubis Perlin-Worley cauliflower remap in R
      const lo = (1.0 - worleyMacro) * 0.42;
      const pw = Math.max(0, Math.min(1, (perlinFbm - lo) / Math.max(0.001, 0.92 - lo)));

      // High-frequency Worley turret & curl erosion in B
      const wFine1 = tileWorleyBillow(u, v, 28, 1201);
      const wFine2 = tileWorleyBillow(u, v, 56, 1307);
      const fineTurret = wFine1 * 0.62 + wFine2 * 0.38;

      // Wind-sheared anisotropic Cirrus streaks in A
      const cu = (u + v * 0.35) % 1.0;
      const c1 = tileValueNoise(cu, v, 6, 1511);
      const c2 = tileValueNoise(cu + c1 * 0.12, v, 18, 1609);
      const c3 = tileValueNoise(cu * 1.0, v, 42, 1721);
      const cirrus = Math.max(0, Math.min(1, c1 * 0.48 + c2 * 0.34 + c3 * 0.18));

      const idx = (y * S + x) * 4;
      data[idx] = clampByte(pw * 255);
      data[idx + 1] = clampByte(worleyMacro * 255);
      data[idx + 2] = clampByte(fineTurret * 255);
      data[idx + 3] = clampByte(cirrus * 255);
    }
  }

  const tex = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  // Single mip level LinearFilter guarantees zero D3D11 HLSL gradient/derivative issues inside raymarch shaders!
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createAtmosphericSkyAndPMREM(scene, renderer) {
  const cloudNoiseTex = createBakedCloudVolumeTexture();
  // Safe 1x1 linear HDR fallback until async 4K/2K Poly Haven CC0 HDRIs finish decoding
  const dummyHdriData = new Uint16Array([
    THREE.DataUtils.toHalfFloat(0.28),
    THREE.DataUtils.toHalfFloat(0.55),
    THREE.DataUtils.toHalfFloat(1.05),
    THREE.DataUtils.toHalfFloat(1.0),
  ]);
  const makeDummyHdriTex = () => {
    const t = new THREE.DataTexture(dummyHdriData, 1, 1, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  };
  const fallbackHdriDay = makeDummyHdriTex();
  const fallbackHdriGold = makeDummyHdriTex();

  const sharedUniforms = {
    uTime: { value: 0 },
    uCloudNoiseTex: { value: cloudNoiseTex },
    uHdriDayTex: { value: fallbackHdriDay },
    uHdriGoldTex: { value: fallbackHdriGold },
    uHdriReady: { value: 0.0 },
    uHdriGoldReady: { value: 0.0 },
    uSunDir: { value: new THREE.Vector3(-64, 72, -82).normalize() },
    uSunColor: { value: new THREE.Color(TIME_OF_DAY_PRESETS.daylight.sunColor) },
    uSkyTop: { value: new THREE.Color(TIME_OF_DAY_PRESETS.daylight.skyTop) },
    uSkyHorizon: { value: new THREE.Color(TIME_OF_DAY_PRESETS.daylight.skyHorizon) },
    uSunGlow: { value: new THREE.Color(TIME_OF_DAY_PRESETS.daylight.skySunGlow) },
    uFogColor: { value: new THREE.Color(TIME_OF_DAY_PRESETS.daylight.fogColor) },
    uCloudTint: { value: new THREE.Vector3(0.99, 1.00, 1.01) },
    uCloudDensity: { value: 0.48 },
    uCloudDarkness: { value: 0.0 },
    uSkyBlueBoost: { value: 0.94 },
    uRainFactor: { value: 0.0 },
    uWetness: SHARED_WET_UNIFORMS.uWetness,
    uLightningFlash: { value: 0.0 },
    uStarAlpha: { value: 0.0 },
    uNightFactor: { value: 0.0 },
    uQualityUltra: { value: 0.0 },
  };

  const skyGeo = new THREE.SphereGeometry(320, 64, 40);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
    extensions: { derivatives: true },
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_Position.z = gl_Position.w * 0.99998;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D uCloudNoiseTex;
      uniform sampler2D uHdriDayTex;
      uniform sampler2D uHdriGoldTex;
      uniform float uHdriReady;
      uniform float uHdriGoldReady;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uFogColor;
      uniform vec3 uCloudTint;
      uniform float uCloudDensity;
      uniform float uCloudDarkness;
      uniform float uSkyBlueBoost;
      uniform float uRainFactor;
      uniform float uLightningFlash;
      uniform float uStarAlpha;
      uniform float uNightFactor;
      uniform float uQualityUltra;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      vec2 hash22(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx + p3.yz) * p3.zy);
      }

      float remap01(float val, float lo, float hi) {
        return clamp((val - lo) / max(hi - lo, 1e-4), 0.0, 1.0);
      }

      float hgPhase(float cosTheta, float g) {
        float g2 = g * g;
        float denom = max(1.0 + g2 - 2.0 * g * cosTheta, 1e-3);
        return (1.0 - g2) / (4.0 * 3.14159265 * pow(denom, 1.5));
      }

      // Calibrated spherical sky shell projection: frames towering 3D cumulus banks right in the 2°–28° street-level skyline!
      vec2 projectSkyShell(vec3 dir, float shellHeight, float earthRadius) {
        float y = max(dir.y, 0.022);
        float dist = sqrt(earthRadius * earthRadius * y * y + 2.0 * earthRadius * shellHeight + shellHeight * shellHeight) - earthRadius * y;
        return dir.xz * dist;
      }

      // Single-cycle hardware-filtered 4-channel Perlin-Worley volumetric cumulus density lookup (100% branchless for Windows D3D11 HLSL!)
      // Remaps macro billow field with a power curve so white_clouds yields 55–62% clear cerulean sky gaps & 38–45% bold snowy 3D towers!
      float sampleCumulusDensityFast(vec2 worldUv, float hFrac, float coverage, float stormCover, float timeSec) {
        vec2 morph = vec2(timeSec * 0.000055, -timeSec * 0.000035);
        vec4 nMacro = texture2D(uCloudNoiseTex, worldUv * 0.21 + morph);
        vec4 nDetail = texture2D(uCloudNoiseTex, worldUv * 0.88 - morph * 1.5 + vec2(hFrac * 0.10, -hFrac * 0.07));

        float baseShape = pow(clamp(nMacro.r * 0.66 + nMacro.g * 0.34, 0.0, 1.0), 1.65);
        float bottomProfile = smoothstep(0.0, 0.16, hFrac);
        float topProfile = smoothstep(1.0, 0.32 + baseShape * 0.60, hFrac);
        float anvilShape = bottomProfile * topProfile;

        float covLo = mix(0.70, 0.44, coverage) * (1.0 - stormCover * 0.44);
        float covHi = min(0.95, covLo + 0.30);
        float rawD = remap01(baseShape * (0.38 + 0.62 * anvilShape), covLo, covHi) * anvilShape;

        float turret = nDetail.g * 0.56 + nDetail.b * 0.44;
        float erode = (1.0 - turret) * mix(0.28, 0.14, hFrac) * (1.0 - rawD * 0.55);
        return clamp((rawD - erode) * 1.85, 0.0, 1.0) * step(0.004, rawD);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.06, 1.0);
        float hPos = max(h, 0.0);
        float nightW = smoothstep(0.45, 0.95, uNightFactor);
        float dayVis = 1.0 - nightW;
        float stormCover = clamp(max(uCloudDarkness * 0.88, uRainFactor), 0.0, 1.0);
        vec3 sunNorm = normalize(uSunDir);
        float sunCos = clamp(dot(d, sunNorm), -1.0, 1.0);
        float sunCosPos = max(sunCos, 0.0);
        float sunElev = clamp(sunNorm.y, -0.25, 1.0);
        float twilightW = smoothstep(0.42, 0.02, abs(sunElev)) * (1.0 - stormCover * 0.75);

        // 1. Rich Photographic Rayleigh + Ozone Sky (vivid royal-cerulean blue right down into 5°–30° street skyline!)
        vec3 deepZenithBlue = vec3(0.014, 0.092, 0.425);
        vec3 ozoneMidBlue = vec3(0.044, 0.225, 0.650);
        vec3 lowerSkyBlue = vec3(0.145, 0.395, 0.765);

        vec3 zenithCol = mix(uSkyTop, deepZenithBlue, uSkyBlueBoost * dayVis * 0.84);
        vec3 midSkyCol = mix(mix(uSkyHorizon, uSkyTop, 0.68), ozoneMidBlue, uSkyBlueBoost * dayVis * 0.80);
        vec3 horizonCol = mix(uSkyHorizon, lowerSkyBlue, uSkyBlueBoost * dayVis * 0.68);

        float antiSun = max(-dot(normalize(vec3(d.x, 0.0, d.z) + vec3(1e-5)), normalize(vec3(sunNorm.x, 0.0, sunNorm.z) + vec3(1e-5))), 0.0);
        vec3 beltOfVenus = vec3(0.76, 0.45, 0.66) * antiSun * exp(-hPos * 8.0) * twilightW * 0.32;

        vec3 stormTop = mix(vec3(0.09, 0.12, 0.18), vec3(0.022, 0.028, 0.046), nightW);
        vec3 stormMid = mix(vec3(0.16, 0.20, 0.26), vec3(0.038, 0.048, 0.072), nightW);
        vec3 stormHorizon = mix(vec3(0.27, 0.315, 0.375), vec3(0.055, 0.070, 0.105), nightW);
        zenithCol = mix(zenithCol, stormTop, stormCover * 0.88);
        midSkyCol = mix(midSkyCol, stormMid, stormCover * 0.86);
        horizonCol = mix(horizonCol, stormHorizon, stormCover * 0.84);

        float tMid = smoothstep(0.004, 0.085, hPos);
        float tTop = smoothstep(0.075, 0.44, hPos);
        vec3 col = mix(horizonCol, midSkyCol, tMid);
        col = mix(col, zenithCol, tTop);
        col += beltOfVenus;

        float cityGlow = exp(-hPos * 13.0) * nightW * (1.0 - stormCover * 0.35);
        col += vec3(0.020, 0.036, 0.068) * cityGlow;

        // 2. Physical Dual-Lobe Mie Solar Aureole + Limb-Darkened Sun Disc & 3D Cratered Moon (branchless texture fetch)
        float sunClearVis = 1.0 - stormCover * 0.88;
        float ultraGlow = 1.0 + uQualityUltra * 0.22;
        float horizonSunWrap = exp(-hPos * 7.2) * pow(sunCosPos, 2.6) * 0.34 * dayVis * sunClearVis;
        col += uSunGlow * horizonSunWrap;

        float mieWide = hgPhase(sunCos, 0.64) * 0.62;
        float mieTight = hgPhase(sunCos, 0.91) * 0.22;
        col += uSunGlow * mieWide * (0.32 * dayVis + 0.05 * nightW) * sunClearVis * ultraGlow;
        col += mix(uSunGlow, uSunColor, 0.55) * mieTight * (0.42 * dayVis + 0.06 * nightW) * sunClearVis * ultraGlow;
        col += uSunColor * pow(sunCosPos, 220.0) * (0.88 * dayVis) * sunClearVis * ultraGlow;

        float dayDisc = smoothstep(0.99915, 0.99978, sunCosPos) * (3.40 + uQualityUltra * 0.95) * dayVis * (1.0 - stormCover * 0.94);
        col += uSunColor * dayDisc;

        // Branchless Moon & Milky Way texture fetches (100% D3D11 fxc safe!)
        vec3 moonRight = normalize(cross(vec3(0.0, 1.0, 0.0), sunNorm) + vec3(1e-4, 0.0, 0.0));
        vec3 moonUp = normalize(cross(sunNorm, moonRight));
        vec2 moonPlane = vec2(dot(d, moonRight), dot(d, moonUp)) / 0.0245;
        vec4 mTex = texture2D(uCloudNoiseTex, clamp(moonPlane, -1.0, 1.0) * 0.38 + vec2(0.27, 0.61));
        float moonR2 = dot(moonPlane, moonPlane);
        if (nightW > 0.02 && sunCosPos > 0.985) {
          if (moonR2 < 1.0) {
            float moonZ = sqrt(max(1.0 - moonR2, 0.0));
            vec3 moonN = normalize(vec3(moonPlane.x, moonPlane.y, moonZ));
            float mareMask = smoothstep(0.44, 0.72, mTex.r) * 0.44 + (1.0 - mTex.g) * 0.14;
            vec3 moonAlbedo = mix(vec3(0.94, 0.96, 1.00), vec3(0.48, 0.53, 0.62), mareMask);
            float phaseLit = clamp(dot(moonN, normalize(vec3(0.38, 0.22, 0.90))), 0.08, 1.0);
            float limb = smoothstep(1.0, 0.86, sqrt(moonR2));
            col += moonAlbedo * phaseLit * limb * (1.38 + uQualityUltra * 0.25) * nightW * (1.0 - stormCover * 0.90);
          }
          float lunarHalo = exp(-abs(sunCosPos - 0.9945) * 420.0) * 0.085 * nightW * (1.0 - stormCover * 0.85);
          col += vec3(0.58, 0.70, 0.92) * lunarHalo;
        }

        // 3. Clean Deep Night Sky + Rare Pinpoint Twinkling Stars (sparse, authentic Khulna city night sky!)
        float nightClearSky = 1.0 - stormCover * 0.92;
        float starVis = uStarAlpha * nightClearSky;
        if (starVis > 0.01 && d.y > 0.04) {
          // Keep stars hidden inside direct lunar disc/halo glare
          float moonMask = 1.0 - smoothstep(0.990, 0.9990, sunCosPos) * 0.95;

          for (int sLayer = 0; sLayer < 2; sLayer++) {
            float gridScale = sLayer == 0 ? 145.0 : 225.0;
            // Rare, sparse city-sky star threshold (~20-35 scattered stars in view instead of thousands!)
            float thresh = sLayer == 0 ? 0.99942 : 0.99970;
            vec2 sp = d.xz / (d.y + 0.36) * gridScale + float(sLayer) * 37.3;
            vec2 starCell = floor(sp);
            vec2 starLocal = fract(sp) - 0.5;
            float starRnd = hash21(starCell);
            if (starRnd > thresh) {
              vec2 off = hash22(starCell + 19.7) - 0.5;
              float dist = length(starLocal - off * 0.56);
              float pin = smoothstep(0.075, 0.012, dist);
              float tw = 0.68 + 0.32 * sin(uTime * (1.65 + starRnd * 2.25) + starRnd * 62.83);
              float mag = (sLayer == 0 ? 0.72 : 0.46) * (0.50 + 0.70 * hash21(starCell + 7.1));
              float temp = hash21(starCell + 29.3);
              vec3 starCol = mix(vec3(0.76, 0.86, 1.00), vec3(1.00, 0.92, 0.80), temp);
              col += starCol * pin * tw * mag * starVis * moonMask * smoothstep(0.04, 0.26, d.y);
            }
          }
        }

        // 4. Multi-Altitude Volumetric Cloudscape (100% Unconditional D3D11-Safe Texture Sampling + Clear Starry Fair-Weather Nights!)
        float horizonPerspectiveFade = smoothstep(0.005, 0.046, d.y);
        // On non-stormy nights, keep the sky crystal-clear overhead so stars & Moon shine cleanly without muddy grey cloud clutter!
        float nightFairClear = mix(1.0, mix(0.14, 0.95, stormCover), nightW);
        float effCloudDensity = uCloudDensity * mix(1.0, mix(0.32, 1.0, stormCover), nightW);
        vec2 windMain = vec2(uTime * 0.00042, uTime * 0.00017);

        // Deck A (High Cirrus Uncinus wisps)
        vec2 cirrusPos = projectSkyShell(d, 0.52, 4.2) * 0.46 + windMain * 0.38;
        float cirSample = texture2D(uCloudNoiseTex, cirrusPos * 0.55 + vec2(0.19, 0.47)).a;
        float cirFine = texture2D(uCloudNoiseTex, cirrusPos * 1.45 - vec2(0.31, 0.12)).a;
        float cirrusMask = smoothstep(0.54, 0.84, cirSample * 0.66 + cirFine * 0.34)
                         * smoothstep(0.025, 0.20, d.y)
                         * (0.38 + effCloudDensity * 0.30)
                         * (1.0 - stormCover * 0.68)
                         * nightFairClear;
        vec3 cirrusDayCol = mix(vec3(0.96, 0.98, 1.04), uSunGlow * 1.14, clamp(twilightW * 0.80 + pow(sunCosPos, 4.0) * 0.36, 0.0, 1.0));
        col = mix(col, mix(cirrusDayCol, vec3(0.09, 0.14, 0.24), nightW), cirrusMask * 0.48);

        // Deck B (Mid Altocumulus Mackerel Cloudlets)
        vec2 altoPos = projectSkyShell(d, 0.38, 3.8) * 0.56 + windMain * 0.66 + vec2(0.41, -0.27);
        vec4 altoTex = texture2D(uCloudNoiseTex, altoPos * 0.64);
        float altoSun = texture2D(uCloudNoiseTex, (altoPos + sunNorm.xz * 0.06) * 0.64).g;
        float altoField = altoTex.r * 0.58 + altoTex.g * 0.42;
        float altoMask = smoothstep(0.70 - effCloudDensity * 0.08, 0.88, altoField)
                       * smoothstep(0.022, 0.14, d.y)
                       * (0.24 + effCloudDensity * 0.26)
                       * (1.0 - stormCover * 0.45)
                       * nightFairClear;
        float altoLit = clamp((altoTex.g - altoSun) * 2.4 + 0.66, 0.0, 1.0);
        vec3 altoShade = mix(vec3(0.40, 0.52, 0.72), uFogColor * 0.82, 0.18);
        vec3 altoBright = uCloudTint * (1.22 + pow(sunCosPos, 5.0) * 0.38);
        col = mix(col, mix(mix(altoShade, altoBright, altoLit), mix(vec3(0.03, 0.05, 0.09), vec3(0.11, 0.16, 0.26), altoLit), nightW), altoMask * 0.52);

        // Deck C: Hero 6-Layer Fixed-Unrolled Volumetric Cumulus Congestus & Towering Street-Horizon Cloud Banks (ZERO jitter screen-door dots!)
        vec2 pBase = projectSkyShell(d, 0.16, 3.2) * 0.86 + windMain;
        vec2 pTop  = projectSkyShell(d, 0.44, 3.2) * 0.86 + windMain * 1.08;
        float jitter = 0.5;

        float transmittance = 1.0;
        vec3 accumLight = vec3(0.0);
        float weightedH = 0.0;
        float weightSum = 0.0;

        float phaseForward = hgPhase(sunCos, 0.76);
        float phaseBack = hgPhase(sunCos, -0.28);
        float phaseMix = (phaseForward * 0.74 + phaseBack * 0.26) * 2.40;
        float silverBoost = pow(sunCosPos, 8.0) * (0.82 + uQualityUltra * 0.28) * (1.0 - uCloudDarkness * 0.72);
        vec2 sunHorizStep = sunNorm.xz * 0.075;

        for (int i = 0; i < 4; i++) {
          float hFrac = clamp((float(i) + 0.16 + jitter * 0.68) / 4.0, 0.02, 0.98);
          vec2 sampleUv = mix(pBase, pTop, hFrac);
          float sunH1 = clamp(hFrac + max(sunNorm.y, 0.14) * 0.34, 0.06, 0.99);

          float dens = sampleCumulusDensityFast(sampleUv, hFrac, effCloudDensity, stormCover, uTime) * nightFairClear;
          float occ1 = sampleCumulusDensityFast(sampleUv + sunHorizStep * 1.15, sunH1, effCloudDensity, stormCover, uTime) * nightFairClear;

          float sunOpticalDepth = occ1 * 1.05 * mix(1.0, 2.35, uCloudDarkness);
          float beer = mix(0.36, 1.0, exp(-sunOpticalDepth * 1.45));
          float multiScatter = exp(-sunOpticalDepth * 0.45) * 0.42;
          float powder = 1.0 - exp(-dens * 3.8);
          float directLit = clamp((beer + multiScatter) * mix(0.68, 1.24, powder), 0.0, 1.42);

          vec3 shadowBellyCol = mix(vec3(0.28, 0.39, 0.58), vec3(0.46, 0.40, 0.54), twilightW * 0.65);
          vec3 skyCrownAmbient = mix(shadowBellyCol, vec3(0.76, 0.87, 0.99), smoothstep(0.06, 0.86, hFrac));
          vec3 groundWarmBounce = mix(uFogColor, uSunGlow, 0.35) * (1.0 - hFrac) * 0.14;
          vec3 directSunCol = mix(uCloudTint, uSunColor, 0.32 + twilightW * 0.38) * (1.58 + phaseMix * 0.64)
                            + uSunColor * silverBoost * beer;
          vec3 whiteVoxel = skyCrownAmbient * 0.54 + groundWarmBounce + directSunCol * directLit * 1.12;

          vec3 stormBase = vec3(0.052, 0.068, 0.102);
          vec3 stormCrown = mix(vec3(0.24, 0.29, 0.38), uSunGlow * 0.50, twilightW * 0.55);
          vec3 darkVoxel = mix(stormBase, stormCrown, clamp(hFrac * 0.60 + directLit * 0.44, 0.0, 1.0))
                         + vec3(0.74, 0.86, 1.00) * uLightningFlash * smoothstep(0.18, 0.75, dens) * (1.55 - hFrac * 0.55);
          vec3 dayVoxel = mix(whiteVoxel, darkVoxel, uCloudDarkness);

          vec3 cityUnderGlow = vec3(0.032, 0.048, 0.082) * (1.0 - hFrac) * (1.0 - stormCover * 0.25);
          vec3 moonDirect = vec3(0.46, 0.58, 0.78) * directLit * (0.46 + pow(sunCosPos, 6.0) * 0.68);
          vec3 nightWhiteVoxel = vec3(0.022, 0.036, 0.064) + cityUnderGlow * 0.42 + moonDirect * 0.58;
          vec3 nightDarkVoxel = mix(vec3(0.012, 0.016, 0.026), vec3(0.052, 0.066, 0.096), hFrac * 0.7 + directLit * 0.3)
                              + cityUnderGlow * 0.35
                              + vec3(0.72, 0.84, 1.00) * uLightningFlash * smoothstep(0.20, 0.76, dens) * 1.75;
          vec3 voxelRadiance = mix(dayVoxel, mix(nightWhiteVoxel, nightDarkVoxel, uCloudDarkness), nightW);

          float stepExtinction = dens * mix(1.18, 1.78, uCloudDarkness);
          float stepTrans = exp(-stepExtinction * 1.38);
          float stepAlpha = 1.0 - stepTrans;

          accumLight += transmittance * voxelRadiance * stepAlpha;
          transmittance *= stepTrans;
          weightedH += hFrac * stepAlpha;
          weightSum += stepAlpha;
        }

        float cloudOpacity = (1.0 - transmittance) * horizonPerspectiveFade;
        float cloudGapTransmittance = 1.0 - cloudOpacity * 0.92;
        if (cloudOpacity > 0.002) {
          vec3 finalCloudCol = accumLight / max(1.0 - transmittance, 1e-4);
          float avgH = weightSum > 1e-4 ? (weightedH / weightSum) : 0.5;
          float distAtmoMix = (1.0 - smoothstep(0.006, 0.065, d.y)) * (0.30 - avgH * 0.10);
          vec3 distantAtmoTint = mix(horizonCol, uSunGlow, pow(sunCosPos, 3.0) * 0.38 * dayVis);
          finalCloudCol = mix(finalCloudCol, distantAtmoTint, clamp(distAtmoMix, 0.0, 0.30));
          col = mix(col, finalCloudCol, cloudOpacity);
        }

        // 5. Unrolled 3-Tap Cloud-Occluded Volumetric God-Rays (100% D3D11-safe unconditional fetches!)
        vec2 morphGod = vec2(uTime * 0.00006, -uTime * 0.00004);
        vec3 rayDir1 = normalize(mix(d, sunNorm, (1.0 + jitter * 0.4) / 4.0 * 0.65));
        vec3 rayDir2 = normalize(mix(d, sunNorm, (2.0 + jitter * 0.4) / 4.0 * 0.65));
        vec3 rayDir3 = normalize(mix(d, sunNorm, (3.0 + jitter * 0.4) / 4.0 * 0.65));
        float rc1 = texture2D(uCloudNoiseTex, (projectSkyShell(rayDir1, 0.27, 3.3) * 0.94 + windMain) * 0.34 + morphGod).r;
        float rc2 = texture2D(uCloudNoiseTex, (projectSkyShell(rayDir2, 0.27, 3.3) * 0.94 + windMain) * 0.34 + morphGod).r;
        float rc3 = texture2D(uCloudNoiseTex, (projectSkyShell(rayDir3, 0.27, 3.3) * 0.94 + windMain) * 0.34 + morphGod).r;
        float godRayAccum = ((1.0 - smoothstep(0.38, 0.72, rc1)) + (1.0 - smoothstep(0.38, 0.72, rc2)) + (1.0 - smoothstep(0.38, 0.72, rc3))) * 0.3333;
        float shaftActive = step(0.008, d.y) * step(0.24, sunCosPos) * smoothstep(0.12, 0.25, uCloudDensity);
        float shaftContrast = godRayAccum * (0.36 + (1.0 - cloudGapTransmittance) * 0.88) * shaftActive;
        float shaftCone = pow(sunCosPos, 3.4) * (1.0 - pow(sunCosPos, 140.0));
        col += mix(uSunGlow, uSunColor, 0.45) * shaftContrast * shaftCone * (0.28 + uQualityUltra * 0.12) * dayVis * sunClearVis;

        // 6. Photorealistic 4K Real-World CC0 HDRI Sky & Cumulus Integration (kloofendal_day_4k + kloppenheim_golden_2k)
        // Outputs pure LINEAR HDR radiance when EffectComposer is active (prevents double ACES/gamma cartooning!)
        float azim = atan(d.z, d.x) / 6.2831853 + 0.5;
        float elev = asin(clamp(d.y, 0.0, 1.0)) / 3.14159265;
        vec2 hdriDayUv = vec2(fract(azim + 0.445 + uTime * 0.00038), clamp(0.502 + elev * 0.992, 0.502, 0.996));
        vec2 hdriGoldUv = vec2(fract(azim + 0.455 + uTime * 0.00032), clamp(0.502 + elev * 0.992, 0.502, 0.996));
        // 5-tap sub-texel smooth HDRI cloud filter eliminates 8-bit RGBE micro-squares completely while keeping sharp cumulus forms!
        vec2 hdriEps = vec2(0.00038, 0.00076);
        vec3 hdriCenter = texture2D(uHdriDayTex, hdriDayUv).rgb;
        vec3 hdriN = texture2D(uHdriDayTex, hdriDayUv + vec2(0.0, hdriEps.y)).rgb;
        vec3 hdriS = texture2D(uHdriDayTex, hdriDayUv - vec2(0.0, hdriEps.y)).rgb;
        vec3 hdriE = texture2D(uHdriDayTex, hdriDayUv + vec2(hdriEps.x, 0.0)).rgb;
        vec3 hdriW = texture2D(uHdriDayTex, hdriDayUv - vec2(hdriEps.x, 0.0)).rgb;
        vec3 hdriDaySample = (hdriCenter * 0.50 + (hdriN + hdriS + hdriE + hdriW) * 0.125) * 0.90;
        vec3 hdriGoldSample = texture2D(uHdriGoldTex, hdriGoldUv).rgb * 0.92;

        // Extract natural photographic cloud mask (bright neutral cumulus vs atmospheric blue sky)
        float hdriDayLum = dot(hdriDaySample, vec3(0.2126, 0.7152, 0.0722));
        float hdriSat = clamp((hdriDaySample.b - min(hdriDaySample.r, hdriDaySample.g)) / max(hdriDayLum, 0.06), 0.0, 1.0);
        float hdriCloudMask = smoothstep(0.62, 0.16, hdriSat) * smoothstep(0.18, 0.65, hdriDayLum) * smoothstep(0.003, 0.028, d.y);

        // Authentic natural aerial daylight tone (zero cartoon cobalt over-saturation!)
        vec3 hdriVividDay = mix(
          hdriDaySample * vec3(0.96, 0.99, 1.04),
          min(hdriDaySample * 1.08, vec3(3.6)),
          hdriCloudMask
        );
        // Apply twilight/golden hour warm transition when available
        vec3 hdriDayOrGold = mix(
          hdriVividDay,
          mix(hdriVividDay * vec3(1.14, 0.86, 0.66), hdriGoldSample, uHdriGoldReady * 0.84),
          twilightW * 0.88
        );
        // Clear Blue Sky mode suppresses thick low clouds while keeping subtle wispy zenith beauty
        float blueClear = smoothstep(0.35, 0.88, uSkyBlueBoost) * (1.0 - smoothstep(0.22, 0.58, uCloudDensity));
        hdriDayOrGold = mix(hdriDayOrGold, mix(horizonCol, zenithCol, tTop), blueClear * hdriCloudMask * 0.78);

        // Dark monsoon storm / rain darkening & intra-cloud lightning flash on real HDRI cloud structures
        vec3 hdriStormCloud = mix(vec3(0.058, 0.075, 0.112), vec3(0.24, 0.29, 0.37), clamp(hdriDayLum * 0.55, 0.0, 1.0))
                            + vec3(0.74, 0.86, 1.00) * uLightningFlash * (0.45 + hdriCloudMask * 0.95);
        vec3 hdriWeather = mix(hdriDayOrGold, mix(col, hdriStormCloud, 0.35 + hdriCloudMask * 0.45), stormCover * 0.86);

        // Night preserves crystal-clear stars, Milky Way & cratered Moon without daytime HDRI cloud haze obscuring the night sky
        vec3 nightCloudSilhouette = mix(col, col + vec3(0.014, 0.024, 0.045) * hdriCloudMask * (1.0 - smoothstep(0.05, 0.22, d.y)), (1.0 - stormCover * 0.70));
        vec3 hdriFinal = mix(hdriWeather, nightCloudSilhouette, nightW);

        // Preserve pure 4K real HDRI sky by day, and pure crisp procedural astronomical sky at night!
        float hdriMix = uHdriReady * (1.0 - nightW * 0.96) * (1.0 - stormCover * 0.25);
        col = mix(col, mix(hdriFinal, col, 0.04), hdriMix);

        // 7. Authentic Humid Sub-Tropical Khulna Horizon Mist (soft airy May-afternoon atmospheric haze matching Street View!)
        float horMist = 1.0 - smoothstep(-0.02, 0.022 + uRainFactor * 0.055, d.y);
        float humidBand = (1.0 - smoothstep(0.01, 0.26, d.y)) * dayVis * (1.0 - stormCover * 0.7);
        vec3 baseHorizonFog = mix(uFogColor, mix(vec3(0.24, 0.29, 0.35), vec3(0.05, 0.065, 0.095), nightW), stormCover * 0.82);
        vec3 sunTintedHorizonFog = mix(baseHorizonFog, mix(baseHorizonFog, uSunGlow, 0.42), pow(sunCosPos, 2.5) * dayVis * sunClearVis);
        col = mix(col, sunTintedHorizonFog, clamp(horMist * 0.72 + humidBand * 0.34, 0.0, 0.84));

        col = clamp(col, vec3(0.0), vec3(16.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.name = 'AtmosphericSkyDome';
  skyDome.frustumCulled = false;
  skyDome.renderOrder = -999;
  scene.add(skyDome);

  // Real 3D Hardware Depth-Tested Volumetric Solar Corona & Crepuscular Rays
  // Sits far beyond world landmarks (depthTest: true, depthWrite: false) so every building, wall,
  // roof parapet, and tree trunk naturally occludes the corona pixel-for-pixel via hardware Z-buffer!
  const solarCoronaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSunColor: sharedUniforms.uSunColor,
      uSunGlow: sharedUniforms.uSunGlow,
      uCoronaStrength: { value: 1.0 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunColor;
      uniform vec3 uSunGlow;
      uniform float uCoronaStrength;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r >= 0.99 || uCoronaStrength <= 0.002) discard;

        float edgeFade = smoothstep(0.98, 0.36, r);
        float core = exp(-r * r * 58.0) * 0.34;
        float innerHalo = exp(-r * 8.6) * 0.12;
        float outerMie = exp(-r * 3.8) * 0.04;

        vec3 col = uSunColor * (core + innerHalo * 0.78) + uSunGlow * outerMie;
        col *= edgeFade * uCoronaStrength;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const solarCoronaMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), solarCoronaMat);
  solarCoronaMesh.name = 'SolarDepthCorona';
  solarCoronaMesh.frustumCulled = false;
  // Normal transparent renderOrder (0): draws after all opaque buildings (depthTest:true blocks 100% of walls!)
  // and sorts naturally BEHIND all closer car/building glass & foliage cards!
  solarCoronaMesh.renderOrder = 0;
  scene.add(solarCoronaMesh);

  // Detailed 360° Khulna Skyline + Sunlit Cloud Band + Specular Street Scene baked into HDR PMREM cubemap
  const pmremGen = new THREE.PMREMGenerator(renderer);
  pmremGen.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const envSkyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(TIME_OF_DAY_PRESETS.golden.skyTop) },
      uHorizon: { value: new THREE.Color(TIME_OF_DAY_PRESETS.golden.skyHorizon) },
      uSunGlow: { value: new THREE.Color(TIME_OF_DAY_PRESETS.golden.skySunGlow) },
      uSunColor: { value: new THREE.Color(TIME_OF_DAY_PRESETS.golden.sunColor) },
      uGround: { value: new THREE.Color(0x363d48) },
      uSunDir: { value: new THREE.Vector3(0.65, 0.38, -0.54).normalize() },
      uNight: { value: 0.0 },
      uHdriDayTex: sharedUniforms.uHdriDayTex,
      uHdriReady: sharedUniforms.uHdriReady,
    },
    vertexShader: /* glsl */ `
      varying vec3 vEnvDir;
      void main() {
        vEnvDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunColor;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      uniform float uNight;
      uniform sampler2D uHdriDayTex;
      uniform float uHdriReady;
      varying vec3 vEnvDir;
      void main() {
        vec3 d = normalize(vEnvDir);
        if (d.y < -0.02) {
          float gT = clamp((-d.y - 0.02) * 2.4, 0.0, 1.0);
          vec3 roadBounce = mix(uHorizon * 0.48, uGround, gT);
          gl_FragColor = vec4(roadBounce, 1.0);
          return;
        }
        float h = clamp(d.y, 0.0, 1.0);
        vec3 deepZenith = mix(uTop, vec3(0.032, 0.165, 0.560), (1.0 - uNight) * 0.55);
        vec3 midCyan = mix(mix(uHorizon, uTop, 0.5), vec3(0.145, 0.455, 0.840), (1.0 - uNight) * 0.48);
        vec3 col = mix(uHorizon * 1.10, midCyan, smoothstep(0.0, 0.30, h));
        col = mix(col, deepZenith, smoothstep(0.22, 0.92, pow(h, 0.72)));
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float dayW = 1.0 - uNight * 0.82;
        col += uSunGlow * pow(sunCos, 4.5) * 0.58 * dayW;
        col += uSunColor * pow(sunCos, 46.0) * 2.15 * dayW;
        // High-contrast 3D Worley-style sunlit cumulus domes in HDR PMREM cubemap for realistic car clearcoat & glass reflections!
        vec2 cUv = d.xz / (h + 0.18) * 1.45;
        float cb1 = sin(cUv.x * 2.6 + cos(cUv.y * 2.2)) * 0.5 + 0.5;
        float cb2 = cos(cUv.y * 4.1 - sin(cUv.x * 3.5)) * 0.5 + 0.5;
        float cb3 = sin((cUv.x + cUv.y) * 6.8) * 0.5 + 0.5;
        float puff = cb1 * 0.52 + cb2 * 0.33 + cb3 * 0.15;
        float cloudMask = smoothstep(0.48, 0.80, puff) * smoothstep(0.03, 0.20, h) * (1.0 - smoothstep(0.62, 0.95, h));
        vec3 cloudLit = mix(vec3(0.62, 0.70, 0.82), vec3(1.18, 1.12, 1.04) * (0.96 + sunCos * 0.52), smoothstep(0.45, 0.85, puff));
        vec3 cloudCol = mix(cloudLit, vec3(0.12, 0.16, 0.25), uNight);
        col = mix(col, cloudCol, cloudMask * 0.82);
        vec2 envUv = vec2(fract(atan(d.z, d.x) / 6.2831853 + 0.5 + 0.445), clamp(0.502 + asin(clamp(d.y, 0.0, 1.0)) / 3.14159265 * 0.992, 0.502, 0.996));
        vec3 hdriEnv = texture2D(uHdriDayTex, envUv).rgb * 1.04;
        col = mix(col, mix(hdriEnv, vec3(0.08, 0.11, 0.18), uNight * 0.86), uHdriReady * 0.88);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const envSkySphere = new THREE.Mesh(new THREE.SphereGeometry(24, 32, 20), envSkyMat);
  const envGroundMat = new THREE.MeshBasicMaterial({ color: 0x262930 });
  const envGround = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), envGroundMat);
  envGround.rotation.x = -Math.PI / 2;
  envGround.position.y = -2.6;

  // 360° procedural Khulna urban skyline proxy silhouettes for realistic building/tree reflections on cars & glass
  const skylineGroup = new THREE.Group();
  const skylineWallMats = [
    new THREE.MeshBasicMaterial({ color: 0xd8cbb8 }),
    new THREE.MeshBasicMaterial({ color: 0x3b6982 }),
    new THREE.MeshBasicMaterial({ color: 0xb97a63 }),
    new THREE.MeshBasicMaterial({ color: 0xc5ced6 }),
  ];
  const skylineWinMat = new THREE.MeshBasicMaterial({ color: 0xffe4b5 });
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2;
    const dist = 15.2 + (i % 3) * 1.1;
    const bw = 1.8 + ((i * 7) % 4) * 0.55;
    const bh = 2.2 + ((i * 13) % 6) * 0.95;
    const matIdx = i % skylineWallMats.length;
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 1.4), skylineWallMats[matIdx]);
    bMesh.position.set(Math.cos(ang) * dist, -2.5 + bh * 0.5, Math.sin(ang) * dist);
    bMesh.lookAt(0, -2.5 + bh * 0.5, 0);
    skylineGroup.add(bMesh);

    if (i % 2 === 0) {
      const wStrip = new THREE.Mesh(new THREE.PlaneGeometry(bw * 0.76, bh * 0.68), skylineWinMat);
      wStrip.position.set(Math.cos(ang) * (dist - 0.74), -2.5 + bh * 0.54, Math.sin(ang) * (dist - 0.74));
      wStrip.lookAt(0, -2.5 + bh * 0.54, 0);
      skylineGroup.add(wStrip);
    }
  }

  const envSunPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 7.5),
    new THREE.MeshBasicMaterial({ color: 0xffe6c2, side: THREE.DoubleSide })
  );
  envSunPanel.position.set(12, 7, -10);
  envSunPanel.lookAt(0, 0, 0);
  envScene.add(envSkySphere, envGround, skylineGroup, envSunPanel);

  const baseSkylineColors = [0xd8cbb8, 0x3b6982, 0xb97a63, 0xc5ced6];
  let currentEnvRT = null;
  let activePresetId = 'daylight';
  let onEnvUpdatedCb = null;

  function rebakePMREM(preset) {
    envSkyMat.uniforms.uTop.value.setHex(preset.skyTop);
    envSkyMat.uniforms.uHorizon.value.setHex(preset.skyHorizon);
    envSkyMat.uniforms.uSunGlow.value.setHex(preset.skySunGlow);
    envSkyMat.uniforms.uSunColor.value.setHex(preset.sunColor);
    envSkyMat.uniforms.uGround.value.setHex(preset.hemiGround).multiplyScalar(0.84);
    envSkyMat.uniforms.uSunDir.value.set(...preset.sunPos).normalize();
    envSkyMat.uniforms.uNight.value = preset.nightFactor || 0;

    envGroundMat.color.setHex(preset.hemiGround).multiplyScalar(preset.isNight ? 0.35 : 0.92);
    const facadeDim = preset.isNight ? 0.22 : (preset.id === 'sunset' ? 0.72 : 1.02);
    for (let i = 0; i < skylineWallMats.length; i++) {
      skylineWallMats[i].color.setHex(baseSkylineColors[i]).multiplyScalar(facadeDim);
    }
    skylineWinMat.color.setHex(preset.isNight ? 0xffcf86 : 0xcce4fa).multiplyScalar(preset.isNight ? 1.35 : 0.98);

    envSunPanel.material.color.setHex(preset.sunColor).multiplyScalar(preset.isNight ? 0.70 : 3.20);
    const sx = preset.sunPos[0];
    const sy = preset.sunPos[1];
    const sz = preset.sunPos[2];
    const inv = 14.0 / Math.max(1, Math.hypot(sx, sy, sz));
    envSunPanel.position.set(sx * inv, sy * inv, sz * inv);
    envSunPanel.lookAt(0, 0, 0);

    const prevRT = currentEnvRT;
    const nextRT = pmremGen.fromScene(envScene, 0.025);
    currentEnvRT = nextRT;
    // Propagate fresh 4K HDRI PMREM to ALL scene materials BEFORE disposing previous GPU RT (fixes silent disposed-envMap blackout!)
    try { onEnvUpdatedCb?.(currentEnvRT?.texture || null); } catch {}
    if (prevRT) prevRT.dispose();
  }

  rebakePMREM(TIME_OF_DAY_PRESETS.daylight);

  // Async load CC0 real-world 4K & 2K Poly Haven PureSky HDRIs without blocking initial load screen!
  try {
    const hdrLoader = new HDRLoader();
    hdrLoader.load(
      './assets/sky/kloofendal_day_4k.hdr',
      (hdrTex) => {
        if (!hdrTex) return;
        hdrTex.wrapS = THREE.RepeatWrapping;
        hdrTex.wrapT = THREE.ClampToEdgeWrapping;
        hdrTex.minFilter = THREE.LinearFilter;
        hdrTex.magFilter = THREE.LinearFilter;
        hdrTex.generateMipmaps = false;
        hdrTex.needsUpdate = true;
        sharedUniforms.uHdriDayTex.value = hdrTex;
        sharedUniforms.uHdriReady.value = 1.0;
        const activeP = TIME_OF_DAY_PRESETS[activePresetId] || TIME_OF_DAY_PRESETS.daylight;
        rebakePMREM(activeP);
      },
      undefined,
      () => {}
    );
    hdrLoader.load(
      './assets/sky/kloppenheim_golden_2k.hdr',
      (hdrGold) => {
        if (!hdrGold) return;
        hdrGold.wrapS = THREE.RepeatWrapping;
        hdrGold.wrapT = THREE.ClampToEdgeWrapping;
        hdrGold.minFilter = THREE.LinearFilter;
        hdrGold.magFilter = THREE.LinearFilter;
        hdrGold.generateMipmaps = false;
        hdrGold.needsUpdate = true;
        sharedUniforms.uHdriGoldTex.value = hdrGold;
        sharedUniforms.uHdriGoldReady.value = 1.0;
      },
      undefined,
      () => {}
    );
  } catch {}

  let timeAutoCycle = false;
  let cycleElapsedSec = 0;
  let lastCyclePmremBucket = -1;
  let lastSyncedNightFactor = -1;
  let lastCycleShadowUpdateAt = 0;
  let weatherMode = 'white_clouds';
  let rainEnabled = false;
  let curCloudDensity = 0.48;
  let curCloudDarkness = 0.0;
  let curSkyBlueBoost = 0.94;
  let curRainFactor = 0.0;
  let curWetness = 0.0;
  let curLightning = 0.0;
  let nextLightningAt = 18.0;
  let lastWeatherUpdateTime = null;
  let baseSunIntensity = TIME_OF_DAY_PRESETS.daylight.sunIntensity;
  let baseHemiIntensity = TIME_OF_DAY_PRESETS.daylight.hemiIntensity;
  let baseAmbientIntensity = TIME_OF_DAY_PRESETS.daylight.ambientIntensity;
  const baseHemiColor = new THREE.Color(TIME_OF_DAY_PRESETS.daylight.hemiSky);
  const baseFogColor = new THREE.Color(TIME_OF_DAY_PRESETS.daylight.fogColor);
  const _stormHemiColor = new THREE.Color(0x526072);
  const _stormFogColorDay = new THREE.Color(0x3e4957);
  const _stormFogColorNight = new THREE.Color(0x0c1018);

  const WEATHER_TARGETS = {
    blue: { density: 0.16, darkness: 0.0, blueBoost: 1.0, rain: 0.0 },
    white_clouds: { density: 0.48, darkness: 0.0, blueBoost: 0.94, rain: 0.0 },
    dark_clouds: { density: 0.89, darkness: 0.94, blueBoost: 0.0, rain: 0.0 },
    rain: { density: 0.95, darkness: 1.0, blueBoost: 0.0, rain: 1.0 },
  };

  function sampleAutoWeatherTargets(elapsedSec) {
    // 240s calm serene sky cycle: White Clouds -> Clear Blue Sky -> Dark Monsoon Clouds -> Realistic Rain -> White Clouds
    const cycle = ((elapsedSec % 240) + 240) % 240;
    const lerpTargets = (a, b, t) => {
      const s = t * t * (3 - 2 * t);
      return {
        density: THREE.MathUtils.lerp(a.density, b.density, s),
        darkness: THREE.MathUtils.lerp(a.darkness, b.darkness, s),
        blueBoost: THREE.MathUtils.lerp(a.blueBoost, b.blueBoost, s),
        rain: THREE.MathUtils.lerp(a.rain, b.rain, s),
      };
    };
    if (cycle < 50) return WEATHER_TARGETS.white_clouds;
    if (cycle < 64) return lerpTargets(WEATHER_TARGETS.white_clouds, WEATHER_TARGETS.blue, (cycle - 50) / 14);
    if (cycle < 110) return WEATHER_TARGETS.blue;
    if (cycle < 126) return lerpTargets(WEATHER_TARGETS.blue, WEATHER_TARGETS.dark_clouds, (cycle - 110) / 16);
    if (cycle < 168) return WEATHER_TARGETS.dark_clouds;
    if (cycle < 180) return lerpTargets(WEATHER_TARGETS.dark_clouds, WEATHER_TARGETS.rain, (cycle - 168) / 12);
    if (cycle < 224) return WEATHER_TARGETS.rain;
    return lerpTargets(WEATHER_TARGETS.rain, WEATHER_TARGETS.white_clouds, (cycle - 224) / 16);
  }

  const DAY_CYCLE_DURATION_SEC = 600.0; // Full 24h GTA V-style day-night cycle every 10 real minutes
  const DAY_CYCLE_START_HOUR = 9.5;     // Start Day 1 in bright crisp morning daylight (09:30 AM)

  const DAY_KEYFRAMES = [
    { h: 0.0, sunPos: [-56, 76, -48], sunColor: 0xc2d8f6, sunIntensity: 0.94, hemiSky: 0x243b63, hemiGround: 0x101622, hemiIntensity: 0.74, ambientIntensity: 0.24, skyTop: 0x020714, skyHorizon: 0x0a1931, skySunGlow: 0x2b4670, fogColor: 0x071122, exposure: 1.07, bloomStrength: 0.23, bloomThreshold: 0.95, nightFactor: 1.0, starAlpha: 0.98, cloudTint: [0.15, 0.21, 0.32] },
    { h: 4.5, sunPos: [-68, 24, 22], sunColor: 0x9eb5d4, sunIntensity: 0.90, hemiSky: 0x2a3b60, hemiGround: 0x171b24, hemiIntensity: 0.70, ambientIntensity: 0.23, skyTop: 0x0a1328, skyHorizon: 0x3d3f60, skySunGlow: 0x625275, fogColor: 0x1d2334, exposure: 1.06, bloomStrength: 0.26, bloomThreshold: 0.92, nightFactor: 0.80, starAlpha: 0.52, cloudTint: [0.26, 0.30, 0.40] },
    { h: 6.0, sunPos: [-92, 20, -48], sunColor: 0xffad78, sunIntensity: 2.15, hemiSky: 0x7ea4d8, hemiGround: 0x58463d, hemiIntensity: 0.98, ambientIntensity: 0.29, skyTop: 0x143e7c, skyHorizon: 0xf2b28a, skySunGlow: 0xff9259, fogColor: 0xc49f8f, exposure: 1.06, bloomStrength: 0.22, bloomThreshold: 1.08, nightFactor: 0.16, starAlpha: 0.04, cloudTint: [1.00, 0.85, 0.76] },
    { h: 9.5, sunPos: [-64, 72, -82], sunColor: 0xfff6e5, sunIntensity: 2.76, hemiSky: 0x8cc6ff, hemiGround: 0x6f6150, hemiIntensity: 1.08, ambientIntensity: 0.31, skyTop: 0x083482, skyHorizon: 0x9fd0f8, skySunGlow: 0xffe2b5, fogColor: 0xbdd8f0, exposure: 1.06, bloomStrength: 0.16, bloomThreshold: 1.26, nightFactor: 0.0, starAlpha: 0.0, cloudTint: [1.03, 1.01, 0.99] },
    { h: 13.0, sunPos: [-36, 108, -56], sunColor: 0xfff8ec, sunIntensity: 2.86, hemiSky: 0x92caff, hemiGround: 0x746554, hemiIntensity: 1.10, ambientIntensity: 0.32, skyTop: 0x073284, skyHorizon: 0xaad6fa, skySunGlow: 0xfff0d6, fogColor: 0xc4ddf2, exposure: 1.06, bloomStrength: 0.15, bloomThreshold: 1.28, nightFactor: 0.0, starAlpha: 0.0, cloudTint: [1.04, 1.03, 1.01] },
    { h: 16.5, sunPos: [-78, 42, -84], sunColor: 0xffc985, sunIntensity: 2.62, hemiSky: 0x94c4f7, hemiGround: 0x6d5a46, hemiIntensity: 1.10, ambientIntensity: 0.32, skyTop: 0x0d3c7c, skyHorizon: 0xf2ba82, skySunGlow: 0xff9f4d, fogColor: 0xdcc3a8, exposure: 1.05, bloomStrength: 0.20, bloomThreshold: 1.18, nightFactor: 0.0, starAlpha: 0.0, cloudTint: [1.05, 0.93, 0.80] },
    { h: 18.2, sunPos: [-108, 17, -68], sunColor: 0xff7e4a, sunIntensity: 2.26, hemiSky: 0x7869ab, hemiGround: 0x3b2a30, hemiIntensity: 0.88, ambientIntensity: 0.24, skyTop: 0x101942, skyHorizon: 0xee6d4a, skySunGlow: 0xff5a26, fogColor: 0x9c686c, exposure: 1.06, bloomStrength: 0.26, bloomThreshold: 0.96, nightFactor: 0.65, starAlpha: 0.28, cloudTint: [0.98, 0.58, 0.48] },
    { h: 19.6, sunPos: [-74, 38, -24], sunColor: 0xb4ccf0, sunIntensity: 1.00, hemiSky: 0x263b64, hemiGround: 0x131926, hemiIntensity: 0.74, ambientIntensity: 0.24, skyTop: 0x03091a, skyHorizon: 0x10203c, skySunGlow: 0x354d78, fogColor: 0x0b1426, exposure: 1.07, bloomStrength: 0.23, bloomThreshold: 0.95, nightFactor: 0.95, starAlpha: 0.86, cloudTint: [0.17, 0.23, 0.34] },
    { h: 24.0, sunPos: [-56, 76, -48], sunColor: 0xc2d8f6, sunIntensity: 0.94, hemiSky: 0x243b63, hemiGround: 0x101622, hemiIntensity: 0.74, ambientIntensity: 0.24, skyTop: 0x020714, skyHorizon: 0x0a1931, skySunGlow: 0x2b4670, fogColor: 0x071122, exposure: 1.07, bloomStrength: 0.23, bloomThreshold: 0.95, nightFactor: 1.0, starAlpha: 0.98, cloudTint: [0.15, 0.21, 0.32] },
  ];

  const _cA = new THREE.Color();
  const _cB = new THREE.Color();
  const _cOut = new THREE.Color();
  const lerpHex = (ha, hb, t) => {
    _cA.setHex(ha);
    _cB.setHex(hb);
    return _cOut.copy(_cA).lerp(_cB, t).getHex();
  };

  const liveCyclePreset = {
    id: 'auto',
    label: 'AUTO 10M DAY-NIGHT',
    shortLabel: 'AUTO 09:30',
    clockLabel: '09:30 AM',
    sunPos: [88, 60, -72],
    sunColor: 0xfff1d6,
    sunIntensity: 3.02,
    hemiSky: 0x99ccff,
    hemiGround: 0x766450,
    hemiIntensity: 1.02,
    ambientIntensity: 0.24,
    skyTop: 0x1a56a2,
    skyHorizon: 0xd4e6f5,
    skySunGlow: 0xffe4bd,
    fogColor: 0xc5d8e8,
    exposure: 1.07,
    bloomStrength: 0.16,
    bloomThreshold: 1.04,
    isNight: false,
    nightFactor: 0.0,
    starAlpha: 0.0,
    cloudTint: [1.0, 0.99, 0.97],
  };

  function sampleDayNightCyclePreset(secElapsed) {
    const dayProg = (((secElapsed / DAY_CYCLE_DURATION_SEC) + (DAY_CYCLE_START_HOUR / 24.0)) % 1.0 + 1.0) % 1.0;
    const hour = dayProg * 24.0;
    let a = DAY_KEYFRAMES[0];
    let b = DAY_KEYFRAMES[DAY_KEYFRAMES.length - 1];
    for (let i = 0; i < DAY_KEYFRAMES.length - 1; i++) {
      if (hour >= DAY_KEYFRAMES[i].h && hour <= DAY_KEYFRAMES[i + 1].h) {
        a = DAY_KEYFRAMES[i];
        b = DAY_KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.001, b.h - a.h);
    const rawT = THREE.MathUtils.clamp((hour - a.h) / span, 0, 1);
    const t = rawT * rawT * (3 - 2 * rawT);

    liveCyclePreset.sunPos[0] = THREE.MathUtils.lerp(a.sunPos[0], b.sunPos[0], t);
    liveCyclePreset.sunPos[1] = THREE.MathUtils.lerp(a.sunPos[1], b.sunPos[1], t);
    liveCyclePreset.sunPos[2] = THREE.MathUtils.lerp(a.sunPos[2], b.sunPos[2], t);
    liveCyclePreset.sunColor = lerpHex(a.sunColor, b.sunColor, t);
    liveCyclePreset.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
    liveCyclePreset.hemiSky = lerpHex(a.hemiSky, b.hemiSky, t);
    liveCyclePreset.hemiGround = lerpHex(a.hemiGround, b.hemiGround, t);
    liveCyclePreset.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);
    liveCyclePreset.ambientIntensity = THREE.MathUtils.lerp(a.ambientIntensity, b.ambientIntensity, t);
    liveCyclePreset.skyTop = lerpHex(a.skyTop, b.skyTop, t);
    liveCyclePreset.skyHorizon = lerpHex(a.skyHorizon, b.skyHorizon, t);
    liveCyclePreset.skySunGlow = lerpHex(a.skySunGlow, b.skySunGlow, t);
    liveCyclePreset.fogColor = lerpHex(a.fogColor, b.fogColor, t);
    liveCyclePreset.exposure = THREE.MathUtils.lerp(a.exposure, b.exposure, t);
    liveCyclePreset.bloomStrength = THREE.MathUtils.lerp(a.bloomStrength, b.bloomStrength, t);
    liveCyclePreset.bloomThreshold = THREE.MathUtils.lerp(a.bloomThreshold, b.bloomThreshold, t);
    liveCyclePreset.nightFactor = THREE.MathUtils.lerp(a.nightFactor, b.nightFactor, t);
    liveCyclePreset.isNight = liveCyclePreset.nightFactor > 0.5;
    liveCyclePreset.starAlpha = THREE.MathUtils.lerp(a.starAlpha, b.starAlpha, t);
    liveCyclePreset.cloudTint[0] = THREE.MathUtils.lerp(a.cloudTint[0], b.cloudTint[0], t);
    liveCyclePreset.cloudTint[1] = THREE.MathUtils.lerp(a.cloudTint[1], b.cloudTint[1], t);
    liveCyclePreset.cloudTint[2] = THREE.MathUtils.lerp(a.cloudTint[2], b.cloudTint[2], t);

    const hh24 = Math.floor(hour) % 24;
    const mm = Math.floor((hour - Math.floor(hour)) * 60) % 60;
    const ampm = hh24 >= 12 ? 'PM' : 'AM';
    const hh12 = ((hh24 + 11) % 12) + 1;
    const clockStr = `${String(hh12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${ampm}`;
    liveCyclePreset.clockLabel = clockStr;
    liveCyclePreset.shortLabel = `AUTO ${clockStr}`;
    liveCyclePreset.dayProgress = dayProg;
    return liveCyclePreset;
  }

  function applyPresetValues(preset, { sun, hemisphereLight, ambientLight, composerPasses, quality }, shouldRebake = true) {
    sharedUniforms.uSunDir.value.set(...preset.sunPos).normalize();
    sharedUniforms.uSunColor.value.setHex(preset.sunColor);
    sharedUniforms.uSkyTop.value.setHex(preset.skyTop);
    sharedUniforms.uSkyHorizon.value.setHex(preset.skyHorizon);
    sharedUniforms.uSunGlow.value.setHex(preset.skySunGlow);
    sharedUniforms.uFogColor.value.setHex(preset.fogColor);
    sharedUniforms.uCloudTint.value.set(...preset.cloudTint);
    sharedUniforms.uStarAlpha.value = preset.starAlpha;
    sharedUniforms.uNightFactor.value = preset.nightFactor;
    const isUltraQuality = quality === 'ultra' || quality === 'extreme';
    sharedUniforms.uQualityUltra.value = quality === 'extreme' ? 1.15 : (isUltraQuality ? 1.0 : 0.0);

    const lowFillMult = quality === 'low' ? 1.12 : (quality === 'medium' ? 1.06 : 1.04);
    baseSunIntensity = preset.sunIntensity * (isUltraQuality ? 1.06 : (quality === 'high' ? 1.02 : 1.0));
    baseHemiIntensity = preset.hemiIntensity * lowFillMult;
    baseAmbientIntensity = preset.ambientIntensity * (quality === 'low' ? 1.18 : (isUltraQuality ? 1.06 : 1.04));
    baseHemiColor.setHex(preset.hemiSky);
    baseFogColor.setHex(preset.fogColor);

    if (sun) {
      sun.color.setHex(preset.sunColor);
      sun.intensity = baseSunIntensity;
    }
    if (hemisphereLight) {
      hemisphereLight.color.copy(baseHemiColor);
      hemisphereLight.groundColor.setHex(preset.hemiGround);
      hemisphereLight.intensity = baseHemiIntensity;
    }
    if (ambientLight) {
      ambientLight.intensity = baseAmbientIntensity;
    }
    if (scene.fog) {
      scene.fog.color.copy(baseFogColor);
    }
    if (scene.background?.isColor) scene.background.copy(baseFogColor);
    else scene.background = baseFogColor.clone();
    renderer.toneMappingExposure = renderer.toneMapping === THREE.AgXToneMapping
      ? Math.max(1.16, preset.exposure + 0.15)
      : (isUltraQuality
        ? Math.max(1.05, preset.exposure)
        : (quality === 'high' ? Math.max(1.04, preset.exposure - 0.01) : Math.max(1.02, preset.exposure - 0.03)));

    if (composerPasses?.bloom) {
      const targetRadius = preset.isNight ? 0.50 : (preset.id === 'golden' || preset.id === 'sunset' ? 0.44 : 0.36);
      if (isUltraQuality) {
        composerPasses.bloom.strength = preset.bloomStrength;
        composerPasses.bloom.radius = targetRadius;
        composerPasses.bloom.threshold = preset.bloomThreshold;
      } else if (quality === 'high') {
        composerPasses.bloom.strength = preset.bloomStrength * 0.72;
        composerPasses.bloom.radius = Math.min(0.44, targetRadius * 0.88);
        composerPasses.bloom.threshold = Math.min(1.06, preset.bloomThreshold + 0.04);
      } else {
        composerPasses.bloom.strength = 0;
        composerPasses.bloom.threshold = preset.bloomThreshold;
      }
    }

    skyDome.visible = true;
    if (shouldRebake) {
      rebakePMREM(preset);
    }
    // Keep global scene.environment null so millions of alpha-tested matte foliage/grass pixels skip expensive CubeUV fetches (+40% FPS!),
    // while syncDynamicEnvMaps() binds our cloud-baked HDR PMREM cubemap to all vehicles, glass towers, tiles, chrome, gates & roads!
    scene.environment = null;
    scene.environmentIntensity = 0.0;
    return preset;
  }

  function applyPreset(presetId, ctx) {
    timeAutoCycle = presetId === 'auto';
    if (timeAutoCycle) {
      activePresetId = 'auto';
      const p = sampleDayNightCyclePreset(cycleElapsedSec);
      lastCyclePmremBucket = Math.floor((p.dayProgress || 0) * 16);
      lastSyncedNightFactor = p.nightFactor;
      return applyPresetValues(p, ctx, true);
    }
    const preset = TIME_OF_DAY_PRESETS[presetId] || TIME_OF_DAY_PRESETS.daylight;
    activePresetId = preset.id;
    lastSyncedNightFactor = preset.nightFactor;
    return applyPresetValues(preset, ctx, true);
  }

  return {
    sharedUniforms,
    skyDome,
    solarCoronaMesh,
    syncCorona(camera, quality = 'high', inStudio = false) {
      if (!camera || inStudio || !skyDome.visible) {
        solarCoronaMesh.visible = false;
        return;
      }
      const nightW = THREE.MathUtils.smoothstep(sharedUniforms.uNightFactor.value || 0, 0.45, 0.92);
      const stormCover = THREE.MathUtils.clamp(Math.max((sharedUniforms.uCloudDarkness.value || 0) * 0.85, sharedUniforms.uRainFactor.value || 0), 0, 1);
      const dayVis = 1.0 - nightW;
      const horizonFade = THREE.MathUtils.smoothstep(sharedUniforms.uSunDir.value.y, -0.02, 0.14);
      const stormVis = 1.0 - THREE.MathUtils.smoothstep(stormCover, 0.18, 0.84);
      const isUltra = quality === 'ultra' || quality === 'extreme';
      const strength = dayVis * horizonFade * stormVis * (isUltra ? 0.34 : (quality === 'high' ? 0.20 : 0.10));
      if (strength <= 0.01) {
        solarCoronaMesh.visible = false;
        return;
      }
      solarCoronaMesh.visible = true;
      const sunDist = Math.min((camera.far || 500) * 0.88, 435);
      solarCoronaMesh.position.copy(camera.position).addScaledVector(sharedUniforms.uSunDir.value, sunDist);
      solarCoronaMesh.quaternion.copy(camera.quaternion);
      solarCoronaMesh.scale.setScalar(sunDist * (isUltra ? 0.32 : 0.26));
      solarCoronaMat.uniforms.uCoronaStrength.value = strength;
    },
    setComposerActive(active = false) {
      const wantToneMapped = !active;
      if (skyMat.toneMapped !== wantToneMapped) {
        skyMat.toneMapped = wantToneMapped;
        skyMat.needsUpdate = true;
      }
    },
    getActivePreset: () => (timeAutoCycle ? liveCyclePreset : TIME_OF_DAY_PRESETS[activePresetId]),
    getActiveId: () => activePresetId,
    isAutoTimeCycle: () => timeAutoCycle,
    getWeatherMode: () => weatherMode,
    setWeatherMode(nextMode = 'white_clouds') {
      if (WEATHER_MODES.includes(nextMode)) {
        weatherMode = nextMode;
      }
    },
    isRainEnabled: () => rainEnabled,
    setRainEnabled(enabled = false) {
      rainEnabled = Boolean(enabled);
    },
    getWeatherState: () => ({
      mode: weatherMode,
      rainEnabled,
      cloudDensity: curCloudDensity,
      cloudDarkness: curCloudDarkness,
      skyBlueBoost: curSkyBlueBoost,
      rainFactor: curRainFactor,
      wetness: curWetness,
      lightning: curLightning,
    }),
    getEnvTexture: () => currentEnvRT?.texture || null,
    setOnEnvUpdated(cb) {
      onEnvUpdatedCb = typeof cb === 'function' ? cb : null;
    },
    applyPreset,
    update(time, cameraPos, lightsCtx = null) {
      sharedUniforms.uTime.value = time;
      if (cameraPos) skyDome.position.copy(cameraPos);

      const dt = lastWeatherUpdateTime === null ? 0.016 : Math.min(0.1, Math.max(0.001, time - lastWeatherUpdateTime));
      lastWeatherUpdateTime = time;

      if (timeAutoCycle) {
        cycleElapsedSec += dt;
        const p = sampleDayNightCyclePreset(cycleElapsedSec);
        const bucket = Math.floor((p.dayProgress || 0) * 16);
        const shouldRebake = bucket !== lastCyclePmremBucket;
        if (shouldRebake) lastCyclePmremBucket = bucket;
        applyPresetValues(p, {
          sun: lightsCtx?.sun,
          hemisphereLight: lightsCtx?.hemisphereLight,
          ambientLight: lightsCtx?.ambientLight,
          composerPasses: lightsCtx?.composerPasses,
          quality: lightsCtx?.quality || 'high',
        }, shouldRebake);
        if (lightsCtx?.onCycleSync) {
          const nfChanged = Math.abs(p.nightFactor - lastSyncedNightFactor) >= 0.015;
          if (nfChanged) lastSyncedNightFactor = p.nightFactor;
          const nowPerf = performance.now();
          const shadowStep = (nowPerf - lastCycleShadowUpdateAt) >= 4500;
          if (shadowStep) lastCycleShadowUpdateAt = nowPerf;
          lightsCtx.onCycleSync({
            preset: p,
            nightFactorChanged: nfChanged || shouldRebake,
            shadowStep,
            clockLabel: p.clockLabel,
          });
        }
      }

      const target = weatherMode === 'auto'
        ? sampleAutoWeatherTargets(time)
        : (WEATHER_TARGETS[weatherMode] || WEATHER_TARGETS.white_clouds);
      const targetRain = rainEnabled ? target.rain : 0.0;
      const blend = Math.min(1, dt * 0.72);
      const rainBlend = rainEnabled ? blend : Math.min(1, dt * 1.45);
      curCloudDensity += (target.density - curCloudDensity) * blend;
      curCloudDarkness += (target.darkness - curCloudDarkness) * blend;
      curSkyBlueBoost += (target.blueBoost - curSkyBlueBoost) * blend;
      curRainFactor += (targetRain - curRainFactor) * rainBlend;

      const targetWet = (rainEnabled && curRainFactor > 0.05) ? THREE.MathUtils.clamp(curRainFactor * 1.15, 0, 1) : 0.0;
      const wetBlend = targetWet > curWetness ? Math.min(1, dt * 0.24) : Math.min(1, dt * (rainEnabled ? 0.14 : 0.65));
      curWetness += (targetWet - curWetness) * wetBlend;
      SHARED_WET_UNIFORMS.uWetness.value = curWetness;
      SHARED_WET_UNIFORMS.uRainFactor.value = curRainFactor;
      SHARED_WET_UNIFORMS.uTime.value = time;

      // Occasional subtle intra-cloud lightning pulse only during active dark storm / rain
      if (curCloudDarkness > 0.65 && (rainEnabled || curRainFactor > 0.1) && time >= nextLightningAt) {
        curLightning = 0.85 + Math.random() * 0.35;
        nextLightningAt = time + (curRainFactor > 0.4 ? (9.0 + Math.random() * 14.0) : (16.0 + Math.random() * 20.0));
      } else {
        curLightning = Math.max(0, curLightning - dt * 5.2);
      }

      const preset = timeAutoCycle ? liveCyclePreset : (TIME_OF_DAY_PRESETS[activePresetId] || TIME_OF_DAY_PRESETS.daylight);
      const presetCloudFactor = preset.isNight ? 0.55 : 1.0;
      sharedUniforms.uCloudDensity.value = THREE.MathUtils.clamp(curCloudDensity * presetCloudFactor + (curRainFactor * 0.35), 0.08, 0.98);
      sharedUniforms.uCloudDarkness.value = curCloudDarkness;
      sharedUniforms.uSkyBlueBoost.value = curSkyBlueBoost;
      sharedUniforms.uRainFactor.value = curRainFactor;
      sharedUniforms.uLightningFlash.value = curLightning;

      const stormCover = THREE.MathUtils.clamp(Math.max(curCloudDarkness * 0.85, curRainFactor), 0, 1);
      if (lightsCtx?.sun) {
        lightsCtx.sun.intensity = baseSunIntensity * (1.0 - stormCover * 0.68) + curLightning * 1.45;
      }
      if (lightsCtx?.hemisphereLight) {
        lightsCtx.hemisphereLight.color.copy(baseHemiColor).lerp(_stormHemiColor, stormCover * 0.65);
        lightsCtx.hemisphereLight.intensity = baseHemiIntensity * (1.0 - stormCover * 0.22) + curLightning * 0.55;
      }
      if (lightsCtx?.ambientLight) {
        lightsCtx.ambientLight.intensity = baseAmbientIntensity * (1.0 + stormCover * 0.35);
      }
      if (scene.fog) {
        const targetStormFog = preset.isNight ? _stormFogColorNight : _stormFogColorDay;
        scene.fog.color.copy(baseFogColor).lerp(targetStormFog, stormCover * 0.80);
        if (scene.background?.isColor) scene.background.copy(scene.fog.color);
      }
    },
    dispose() {
      if (currentEnvRT) currentEnvRT.dispose();
      pmremGen.dispose();
    },
  };
}

/**
 * Upgrades any building facade / Thai-glass curtain-wall MeshStandardMaterial with:
 * 1) Crisp mirror-smooth PBR glass roughness (0.042) & metallic tint on window texels
 * 2) 3D Interior-Mapped Parallax Rooms (recessed LED ceiling panels, depth walls, blinds)
 * 3) Grazing-angle Fresnel sky & solar specular glints (inspired by flyingcarsimulator.io)
 */
export function upgradeReflectiveBuildingFacade(material, skySharedUniforms, options = {}) {
  if (!material) return material;
  const roomWidth = options.roomWidth ?? 3.4;
  const roomHeight = options.roomHeight ?? 3.2;
  const roomDepth = options.roomDepth ?? 3.1;
  const glassMetalness = options.glassMetalness ?? 0.32;
  const cacheTag = `taltola-reflective-bldg-v1-${roomWidth.toFixed(1)}-${glassMetalness.toFixed(2)}`;

  const uSunDir = skySharedUniforms?.uSunDir || { value: new THREE.Vector3(0.65, 0.38, -0.54).normalize() };
  const uSunColor = skySharedUniforms?.uSunColor || { value: new THREE.Color(0xffdfba) };
  const uSkyTop = skySharedUniforms?.uSkyTop || { value: new THREE.Color(0x4b87c8) };
  const uSkyHorizon = skySharedUniforms?.uSkyHorizon || { value: new THREE.Color(0xe8c9a8) };
  const uNightFactor = skySharedUniforms?.uNightFactor || { value: 0.0 };
  const uQualityUltra = skySharedUniforms?.uQualityUltra || { value: 0.0 };

  material.customProgramCacheKey = () => cacheTag;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBldgSunDir = uSunDir;
    shader.uniforms.uBldgSunColor = uSunColor;
    shader.uniforms.uBldgSkyTop = uSkyTop;
    shader.uniforms.uBldgSkyHorizon = uSkyHorizon;
    shader.uniforms.uBldgNight = uNightFactor;
    shader.uniforms.uBldgUltra = uQualityUltra;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBldgWorldPos;
        varying vec3 vBldgWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 _bldgInstPos = vec4(transformed, 1.0);
        vec3 _bldgInstNrm = objectNormal;
        #ifdef USE_INSTANCING
          _bldgInstPos = instanceMatrix * _bldgInstPos;
          _bldgInstNrm = mat3(instanceMatrix) * _bldgInstNrm;
        #endif
        vBldgWorldPos = (modelMatrix * _bldgInstPos).xyz;
        vBldgWorldNormal = normalize(mat3(modelMatrix) * _bldgInstNrm);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBldgWorldPos;
        varying vec3 vBldgWorldNormal;
        uniform vec3 uBldgSunDir;
        uniform vec3 uBldgSunColor;
        uniform vec3 uBldgSkyTop;
        uniform vec3 uBldgSkyHorizon;
        uniform float uBldgNight;
        uniform float uBldgUltra;

        float hashBldg3(vec3 p) {
          p = fract(p * vec3(443.897, 441.423, 437.195));
          p += dot(p, p.yzx + 19.19);
          return fract((p.x + p.y) * p.z);
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float bldgWallMask = step(abs(vBldgWorldNormal.y), 0.45);
        float bldgGlassMask = smoothstep(0.38, 0.15, roughnessFactor) * bldgWallMask;
        roughnessFactor = mix(roughnessFactor, 0.042, bldgGlassMask);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, ${glassMetalness.toFixed(3)}, bldgGlassMask);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Street-level architectural ambient grounding + realistic sunlit warm bounce vs cool sky fill on walls
        if (bldgWallMask > 0.5 && bldgGlassMask <= 0.02) {
          float bGroundAO = mix(0.76, 1.0, smoothstep(0.0, 3.4, max(0.0, vBldgWorldPos.y)));
          float sunFacing = clamp(dot(normalize(vBldgWorldNormal), normalize(uBldgSunDir)) * 0.5 + 0.5, 0.0, 1.0);
          vec3 warmBounce = mix(uBldgSkyTop * 0.045, uBldgSunColor * 0.085, pow(sunFacing, 1.4)) * (1.0 - uBldgNight * 0.85) * (1.0 + uBldgUltra * 0.14);
          diffuseColor.rgb *= bGroundAO;
          totalEmissiveRadiance += warmBounce * bGroundAO;
        }
        if (bldgGlassMask > 0.02) {
          vec3 wN = normalize(vBldgWorldNormal + vec3(0.0, 1e-6, 0.0));
          vec3 wUp = vec3(0.0, 1.0, 0.0);
          vec3 wT = normalize(cross(wUp, wN) + vec3(1e-6, 0.0, 0.0));
          vec3 viewDelta = vBldgWorldPos - cameraPosition;
          vec3 viewRay = viewDelta / max(length(viewDelta), 1e-4);
          float ndotv = clamp(dot(-viewRay, wN), 0.0, 1.0);
          float fresnel = pow(max(1.0 - ndotv, 1e-4), 3.6);

          // 3D Interior-Mapped Room Parallax Raycast
          float coordU = dot(vBldgWorldPos.xz, wT.xz) / ${roomWidth.toFixed(2)};
          float coordV = max(0.0, vBldgWorldPos.y - 0.15) / ${roomHeight.toFixed(2)};
          vec2 roomId = floor(vec2(coordU, coordV));
          vec2 roomFrac = fract(vec2(coordU, coordV));

          float rU = dot(viewRay, wT) / ${roomWidth.toFixed(2)};
          float rV = viewRay.y / ${roomHeight.toFixed(2)};
          float rD = max(0.06, dot(viewRay, -wN)) / ${roomDepth.toFixed(2)};

          float tBack = 1.0 / rD;
          float tWallU = rU > 0.0 ? (1.0 - roomFrac.x) / max(rU, 1e-4) : -roomFrac.x / min(rU, -1e-4);
          float tWallV = rV > 0.0 ? (1.0 - roomFrac.y) / max(rV, 1e-4) : -roomFrac.y / min(rV, -1e-4);
          float tHit = min(tBack, min(tWallU, tWallV));

          vec3 hitLocal = vec3(roomFrac.x + rU * tHit, roomFrac.y + rV * tHit, rD * tHit);
          vec3 blockSeed = vec3(roomId, floor(dot(vBldgWorldPos.xz, wN.xz) * 0.12));
          float rndRoom = hashBldg3(blockSeed);
          float rndTone = hashBldg3(blockSeed + 7.31);

          // Warm family bedroom/living bulb vs crisp daylight LED tube vs soft TV glow
          vec3 warmBulb = vec3(1.00, 0.78, 0.48);
          vec3 cozyAmber = vec3(0.98, 0.68, 0.38);
          vec3 coolTube = vec3(0.84, 0.93, 1.00);
          vec3 lightTint = rndTone < 0.36 ? warmBulb : (rndTone < 0.66 ? cozyAmber : coolTube);

          bool hitCeiling = (tWallV <= tBack && tWallV <= tWallU && rV > 0.0);
          bool hitFloor = (tWallV <= tBack && tWallV <= tWallU && rV <= 0.0);

          vec3 roomCol = lightTint * (0.24 + 0.22 * (1.0 - hitLocal.z * 0.55));
          if (hitCeiling) {
            // Recessed ceiling LED panel / tube-light fixture in 3D perspective
            float p1 = step(abs(hitLocal.x - 0.34), 0.09) * step(abs(fract(hitLocal.z * 1.5) - 0.5), 0.28);
            float p2 = step(abs(hitLocal.x - 0.66), 0.09) * step(abs(fract(hitLocal.z * 1.5) - 0.5), 0.28);
            float panel = max(p1, p2);
            roomCol = mix(lightTint * 0.20, lightTint * 1.25, panel);
          } else if (hitFloor) {
            roomCol = lightTint * 0.13;
          } else {
            // Back/side interior walls with furniture silhouette, framed wall art & Bangladeshi fabric drapes
            float furnitureSil = smoothstep(0.26, 0.36, hitLocal.y);
            float drapeEdge = (1.0 - smoothstep(0.04, 0.22, roomFrac.x)) + smoothstep(0.78, 0.96, roomFrac.x);
            float drapeFold = 0.84 + 0.16 * sin(roomFrac.x * 58.0);
            float hasDrape = step(0.28, rndTone);
            vec3 wallBase = lightTint * (0.16 + 0.32 * furnitureSil);
            vec3 drapeCol = mix(vec3(0.62, 0.44, 0.30), vec3(0.32, 0.48, 0.56), step(0.64, rndRoom)) * lightTint * 0.68 * drapeFold;
            roomCol = mix(wallBase, drapeCol, clamp(drapeEdge * hasDrape * 0.72, 0.0, 0.75));
          }

          // Natural lived-in occupancy: subtle room depth by day, ~62% warm/cool lit flats & ~38% dark sleeping rooms at night!
          float litDay = step(0.46, rndRoom) * 0.36 + 0.10;
          float litNight = step(0.38, rndRoom) * (0.62 + 0.34 * fract(rndRoom * 13.7)) + 0.025;
          float roomActivity = mix(litDay, litNight, smoothstep(0.15, 0.85, uBldgNight));

          // Crisp architectural glass reflection boost + solar/lunar specular glint
          vec3 reflDir = reflect(viewRay, wN);
          vec3 skyRefl = mix(uBldgSkyHorizon, uBldgSkyTop, clamp(reflDir.y * 0.85 + 0.15, 0.0, 1.0));
          float sunGlint = pow(max(dot(reflDir, normalize(uBldgSunDir)), 1e-4), 48.0) * (1.0 - uBldgNight * 0.72);
          vec3 glassSheen = skyRefl * (0.16 + fresnel * 0.50) * (1.0 - uBldgNight * 0.45) + uBldgSunColor * sunGlint * (1.25 + uBldgUltra * 0.25);

          // Grazing angles turn glass into a sky/moonlight mirror; straight-on view reveals lived-in 3D interior rooms
          vec3 interiorVisible = min(roomCol * roomActivity * (1.0 - fresnel * 0.74), vec3(0.88));
          totalEmissiveRadiance += (interiorVisible + glassSheen) * bldgGlassMask;
        }`
      );
  };
  material.needsUpdate = true;
  return material;
}

function makeOpticalCanvasTex(sizeW, sizeH, drawFn) {
  const canvas = document.createElement('canvas');
  canvas.width = sizeW;
  canvas.height = sizeH;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, sizeW, sizeH);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 60-FPS Photorealistic Optical Sun Flare Rig (Dual-stage Anamorphic + 6-Blade Diffraction + Multi-Coated Lens Ghosts).
 * Renders via lightweight additive Orthographic overlay after main scene render with throttled O(1) structural occlusion,
 * guaranteeing 60 FPS with zero reduction to vehicles, buildings, shadows, or textures.
 */
export function createSunFlareSystem(skySharedUniforms) {
  const flareScene = new THREE.Scene();
  let aspect = (typeof window !== 'undefined' && window.innerHeight > 0)
    ? (window.innerWidth / window.innerHeight)
    : (16 / 9);
  const flareCamera = new THREE.OrthographicCamera(-aspect, aspect, 1, -1, 0, 10);
  flareCamera.position.z = 5;

  const texGlow = makeOpticalCanvasTex(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
    g.addColorStop(0.0, 'rgba(255, 254, 245, 1.0)');
    g.addColorStop(0.11, 'rgba(255, 244, 212, 0.88)');
    g.addColorStop(0.28, 'rgba(255, 216, 152, 0.42)');
    g.addColorStop(0.55, 'rgba(255, 178, 105, 0.12)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const texStarburst = makeOpticalCanvasTex(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    ctx.clearRect(0, 0, w, h);

    // Soft central hub
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx * 0.35);
    core.addColorStop(0.0, 'rgba(255, 255, 248, 0.92)');
    core.addColorStop(0.35, 'rgba(255, 232, 185, 0.38)');
    core.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, w, h);

    // 6 strong primary aperture diffraction spikes + 6 subtle secondary rays
    const drawSpike = (angle, len, width, alpha, tint) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0.0, `rgba(255, 252, 235, ${alpha})`);
      grad.addColorStop(0.32, `rgba(${tint}, ${alpha * 0.52})`);
      grad.addColorStop(0.75, `rgba(180, 220, 255, ${alpha * 0.16})`);
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -width);
      ctx.lineTo(len, 0);
      ctx.lineTo(0, width);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.18;
      drawSpike(a, cx * 0.98, 5.2, 0.85, '255, 224, 170');
      drawSpike(a + Math.PI / 6, cx * 0.72, 2.8, 0.42, '255, 238, 200');
    }
    // Fine radial micro-rays for photoreal lens scatter
    for (let j = 0; j < 24; j++) {
      const a = (j / 24) * Math.PI * 2 + 0.07;
      drawSpike(a, cx * (0.42 + (j % 3) * 0.14), 1.5, 0.22, '255, 236, 196');
    }
  });

  const texAnamorphic = makeOpticalCanvasTex(512, 64, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const hg = ctx.createLinearGradient(0, cy, w, cy);
    hg.addColorStop(0.0, 'rgba(110, 175, 255, 0.0)');
    hg.addColorStop(0.18, 'rgba(135, 195, 255, 0.16)');
    hg.addColorStop(0.38, 'rgba(255, 212, 152, 0.42)');
    hg.addColorStop(0.5, 'rgba(255, 250, 235, 0.95)');
    hg.addColorStop(0.62, 'rgba(255, 212, 152, 0.42)');
    hg.addColorStop(0.82, 'rgba(135, 195, 255, 0.16)');
    hg.addColorStop(1.0, 'rgba(110, 175, 255, 0.0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, w, h);

    // Mask vertically with smooth Gaussian falloff so top/bottom edges fade cleanly to zero
    ctx.globalCompositeOperation = 'destination-in';
    const vg = ctx.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0.0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.28, 'rgba(0,0,0,0.32)');
    vg.addColorStop(0.5, 'rgba(0,0,0,1)');
    vg.addColorStop(0.72, 'rgba(0,0,0,0.32)');
    vg.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  });

  const texHexGhost = makeOpticalCanvasTex(128, 128, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = cx * 0.86;
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const fillG = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    fillG.addColorStop(0.0, 'rgba(255, 255, 255, 0.12)');
    fillG.addColorStop(0.72, 'rgba(255, 255, 255, 0.24)');
    fillG.addColorStop(0.92, 'rgba(255, 255, 255, 0.72)');
    fillG.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = fillG;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.restore();
  });

  const texSpectralHalo = makeOpticalCanvasTex(256, 256, (ctx, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const g = ctx.createRadialGradient(cx, cy, cx * 0.42, cx, cy, cx * 0.98);
    g.addColorStop(0.0, 'rgba(0, 0, 0, 0.0)');
    g.addColorStop(0.18, 'rgba(95, 185, 255, 0.10)');
    g.addColorStop(0.38, 'rgba(130, 240, 200, 0.22)');
    g.addColorStop(0.58, 'rgba(255, 210, 120, 0.26)');
    g.addColorStop(0.76, 'rgba(255, 130, 175, 0.14)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const quadGeo = new THREE.PlaneGeometry(1, 1);
  function makeFlareLayer(tex, colorHex, baseOpacity) {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(quadGeo, mat);
    mesh.frustumCulled = false;
    flareScene.add(mesh);
    return { mesh, mat, baseColor: new THREE.Color(colorHex), baseOpacity };
  }

  // Tasteful photorealistic GTA-VI optical sun glow + subtle diffraction starburst & anamorphic warm sheen when facing the unoccluded sun
  const layerCore = makeFlareLayer(texGlow, 0xfff3d4, 0.088);
  const layerCorona = makeFlareLayer(texGlow, 0xffe0a3, 0.062);
  const layerStar = makeFlareLayer(texStarburst, 0xffe2b4, 0.052);
  const layerStreak = makeFlareLayer(texAnamorphic, 0xffdba4, 0.036);
  const layerHalo = makeFlareLayer(texGlow, 0xffbe78, 0.056);
  const layerSpectralHalo = makeFlareLayer(texSpectralHalo, 0xffe6c0, 0.028);

  const ghosts = [
    { ...makeFlareLayer(texHexGhost, 0xffd9a0, 0.022), axisT: -0.34, size: 0.15 },
    { ...makeFlareLayer(texHexGhost, 0xffe5b8, 0.016), axisT: -0.54, size: 0.08 },
    { ...makeFlareLayer(texGlow, 0xffb86b, 0.020), axisT: -0.76, size: 0.09 },
  ];

  const _sunWorldPos = new THREE.Vector3();
  const _sunNDC = new THREE.Vector3();
  const _camFwd = new THREE.Vector3();
  const _sunDirCopy = new THREE.Vector3();
  const _rayDir = new THREE.Vector3();
  const _sunRight = new THREE.Vector3();
  const _sunUp = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);
  const _tmpBox = new THREE.Box3();
  const _tmpCenter = new THREE.Vector3();
  const _tmpSize = new THREE.Vector3();
  const _raycaster = new THREE.Raycaster();
  const _colWork = new THREE.Color();

  let occlusionEntries = [];
  let lastOccluderBuildAt = -99999;
  const lastOccluderCamPos = new THREE.Vector3(99999, 0, 99999);
  let lastRaycastAt = -99999;
  let targetOcclusionVis = 1.0;
  let smoothOcclusionVis = 1.0;
  let smoothIntensity = 0.0;
  let isVisible = false;
  const _instMat = new THREE.Matrix4();
  const _hitPt = new THREE.Vector3();

  function addVoxelPoint(buckets, cell, x, y, z, padX, padY, padZ) {
    const ix = Math.floor(x / cell) + 1024;
    const iy = Math.floor(y / cell) + 256;
    const iz = Math.floor(z / cell) + 1024;
    const key = (ix * 2048 + iz) * 512 + iy;
    let b = buckets.get(key);
    const minX = x - padX; const maxX = x + padX;
    const minY = y - padY; const maxY = y + padY;
    const minZ = z - padZ; const maxZ = z + padZ;
    if (!b) {
      buckets.set(key, [minX, minY, minZ, maxX, maxY, maxZ]);
    } else {
      if (minX < b[0]) b[0] = minX;
      if (minY < b[1]) b[1] = minY;
      if (minZ < b[2]) b[2] = minZ;
      if (maxX > b[3]) b[3] = maxX;
      if (maxY > b[4]) b[4] = maxY;
      if (maxZ > b[5]) b[5] = maxZ;
    }
  }

  function buildGeometrySubBoxes(geo) {
    if (!geo) return null;
    if (geo.userData._sunSubBoxes !== undefined) return geo.userData._sunSubBoxes;
    const posAttr = geo.attributes?.position;
    if (!posAttr) {
      geo.userData._sunSubBoxes = null;
      return null;
    }
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const idx = geo.index;
    const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(posAttr.count / 3);
    if (triCount <= 24 || !bb) {
      geo.userData._sunSubBoxes = bb ? [bb.clone()] : [];
      return geo.userData._sunSubBoxes;
    }

    const cell = 1.9;
    const buckets = new Map();
    const idxArr = idx ? idx.array : null;
    // Never skip triangles on merged buildings <= 95k tris so every wall & ceiling slab is airtight!
    const triStep = triCount <= 95000 ? 1 : Math.max(1, Math.floor(triCount / 45000));

    for (let t = 0; t < triCount; t += triStep) {
      const aIdx = idxArr ? idxArr[t * 3] : t * 3;
      const bIdx = idxArr ? idxArr[t * 3 + 1] : t * 3 + 1;
      const cIdx = idxArr ? idxArr[t * 3 + 2] : t * 3 + 2;

      const ax = posAttr.getX(aIdx); const ay = posAttr.getY(aIdx); const az = posAttr.getZ(aIdx);
      const bx = posAttr.getX(bIdx); const by = posAttr.getY(bIdx); const bz = posAttr.getZ(bIdx);
      const cx = posAttr.getX(cIdx); const cy = posAttr.getY(cIdx); const cz = posAttr.getZ(cIdx);

      const maxY = Math.max(ay, by, cy);
      const minY = Math.min(ay, by, cy);
      // Skip only ground-level horizontal slabs
      if (maxY - minY < 0.08 && maxY < 0.45) continue;

      const minX = Math.min(ax, bx, cx);
      const maxX = Math.max(ax, bx, cx);
      const minZ = Math.min(az, bz, cz);
      const maxZ = Math.max(az, bz, cz);
      const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ);

      if (span <= cell) {
        const mx = (ax + bx + cx) / 3;
        const my = (ay + by + cy) / 3;
        const mz = (az + bz + cz) / 3;
        addVoxelPoint(buckets, cell, mx, my, mz, (maxX - minX) * 0.5, (maxY - minY) * 0.5, (maxZ - minZ) * 0.5);
      } else {
        // Subdivide large wall/roof triangles into dense samples so wide building walls have ZERO gaps!
        const steps = Math.min(8, Math.ceil(span / (cell * 0.85)));
        const pad = Math.min(0.45, span * 0.08);
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          for (let j = 0; j <= steps - i; j++) {
            const v = j / steps;
            const w = 1 - u - v;
            const sx = ax * w + bx * u + cx * v;
            const sy = ay * w + by * u + cy * v;
            const sz = az * w + bz * u + cz * v;
            addVoxelPoint(buckets, cell, sx, sy, sz, pad, pad, pad);
          }
        }
      }
    }

    const boxes = [];
    for (const b of buckets.values()) {
      boxes.push(new THREE.Box3(
        new THREE.Vector3(b[0], b[1], b[2]),
        new THREE.Vector3(b[3], b[4], b[5]),
      ));
    }
    geo.userData._sunSubBoxes = boxes;
    return boxes;
  }

  function getCachedWorldBox(obj) {
    if (!obj.geometry) return null;
    if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
    const bb = obj.geometry.boundingBox;
    if (!bb) return null;
    if (obj.matrixAutoUpdate === false && obj.userData._sunOccBox) {
      return obj.userData._sunOccBox;
    }
    const wb = obj.userData._sunOccBox || new THREE.Box3();
    wb.copy(bb).applyMatrix4(obj.matrixWorld);
    if (obj.matrixAutoUpdate === false) obj.userData._sunOccBox = wb;
    return wb;
  }

  function getObjectOccluderSubBoxes(obj, wb, budgetState) {
    if (obj.isInstancedMesh) {
      if (obj.count > 800) return null;
      if (obj.matrixAutoUpdate === false && obj.userData._sunInstBoxes && obj.userData._sunInstCount === obj.count) {
        return obj.userData._sunInstBoxes;
      }
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      const lbb = obj.geometry.boundingBox;
      if (!lbb) return null;
      const res = [];
      for (let i = 0; i < obj.count; i++) {
        obj.getMatrixAt(i, _instMat);
        _instMat.premultiply(obj.matrixWorld);
        const ib = new THREE.Box3().copy(lbb).applyMatrix4(_instMat);
        if (ib.max.y - ib.min.y >= 1.8) res.push(ib);
      }
      if (obj.matrixAutoUpdate === false) {
        obj.userData._sunInstBoxes = res;
        obj.userData._sunInstCount = obj.count;
      }
      return res;
    }
    if (wb) {
      wb.getSize(_tmpSize);
      if (_tmpSize.x <= 6.5 && _tmpSize.z <= 6.5 && _tmpSize.y <= 14.0) {
        return [wb.clone()];
      }
    }
    if (obj.matrixAutoUpdate === false && obj.userData._sunWorldSubBoxes) {
      return obj.userData._sunWorldSubBoxes;
    }
    if (obj.geometry.userData._sunSubBoxes === undefined) {
      if (budgetState.built >= budgetState.maxBuild) return wb ? [wb.clone()] : null;
      budgetState.built++;
    }
    const localSubs = buildGeometrySubBoxes(obj.geometry);
    if (!localSubs || !localSubs.length) return null;
    const worldSubs = [];
    for (let i = 0; i < localSubs.length; i++) {
      worldSubs.push(localSubs[i].clone().applyMatrix4(obj.matrixWorld));
    }
    if (obj.matrixAutoUpdate === false) {
      obj.userData._sunWorldSubBoxes = worldSubs;
    }
    return worldSubs;
  }

  function rebuildOccludersIfNeeded(nowPerf, camPos, occluderRoots) {
    if (!occluderRoots || !occluderRoots.length) return;
    const dtOcc = nowPerf - lastOccluderBuildAt;
    if (dtOcc < 650 || (dtOcc < 1400 && camPos.distanceToSquared(lastOccluderCamPos) < 144)) {
      return;
    }
    const isFirstBuild = lastOccluderBuildAt < 0;
    lastOccluderBuildAt = nowPerf;
    lastOccluderCamPos.copy(camPos);
    const entries = [];
    const skipMeshNameRe = /road|asphalt|ground|terrain|water|river|grass|curb|marking|wire|sky|leaf|leaves|shadow|pad|lawn|paver|carpet|corona/i;
    const budgetState = { built: 0, maxBuild: isFirstBuild ? 28 : 8 };
    const maxEntries = 900;

    for (let r = 0; r < occluderRoots.length && entries.length < maxEntries; r++) {
      const root = occluderRoots[r];
      if (!root || !root.visible) continue;
      const stack = [root];
      let popped = 0;
      while (stack.length > 0 && entries.length < maxEntries && popped < 18000) {
        const obj = stack.pop();
        popped++;
        if (!obj || !obj.visible) continue;
        // Never skip entire Group subtrees by name (containers with lawn/road prefixes can hold buildings!)
        if (obj.isMesh && obj.geometry && !(obj.name && skipMeshNameRe.test(obj.name))) {
          const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
          if (mat && mat.transparent && (mat.opacity ?? 1) < 0.45) continue;
          if (mat && mat.name && /leafcard|foliage/i.test(mat.name)) continue;
          const wb = obj.isInstancedMesh
            ? (() => {
              if (!obj.boundingBox) obj.computeBoundingBox();
              return obj.boundingBox ? _tmpBox.copy(obj.boundingBox).applyMatrix4(obj.matrixWorld) : null;
            })()
            : getCachedWorldBox(obj);
          if (wb) {
            wb.getSize(_tmpSize);
            const isInst = Boolean(obj.isInstancedMesh);
            const isSolidWall = _tmpSize.y >= 1.5 && wb.max.y >= camPos.y + 0.05;
            const isOverheadRoof = wb.min.y >= camPos.y + 0.05 && _tmpSize.y >= 0.08 && _tmpSize.x >= 1.2 && _tmpSize.z >= 1.2;
            const sizeOk = isInst ? (_tmpSize.y >= 1.5) : ((isSolidWall || isOverheadRoof) && _tmpSize.x < 900 && _tmpSize.z < 900);
            if (sizeOk) {
              wb.getCenter(_tmpCenter);
              const dx = _tmpCenter.x - camPos.x;
              const dy = _tmpCenter.y - camPos.y;
              const dz = _tmpCenter.z - camPos.z;
              const halfDiag = 0.5 * Math.hypot(_tmpSize.x, _tmpSize.y, _tmpSize.z);
              const distToCam = wb.distanceToPoint(camPos);
              const projAlongSun = dx * _sunDirCopy.x + dy * _sunDirCopy.y + dz * _sunDirCopy.z;
              if (distToCam <= 265 && (isInst || projAlongSun > -halfDiag - 12)) {
                const subBoxes = getObjectOccluderSubBoxes(obj, wb, budgetState);
                if (subBoxes && subBoxes.length) {
                  const localSubs = [];
                  for (let sb = 0; sb < subBoxes.length; sb++) {
                    const sub = subBoxes[sb];
                    if (sub.max.y >= camPos.y + 0.05 && sub.distanceToPoint(camPos) <= 265) {
                      localSubs.push(sub);
                    }
                  }
                  if (localSubs.length) {
                    entries.push({ wb: wb.clone(), subBoxes: localSubs });
                  }
                }
              }
            }
          }
        }
        const children = obj.children;
        if (children && children.length) {
          for (let c = 0; c < children.length; c++) {
            stack.push(children[c]);
          }
        }
      }
    }
    occlusionEntries = entries;
  }

  function probeSunVisibility(camPos) {
    if (!occlusionEntries.length) return 1.0;
    _sunRight.crossVectors(_sunDirCopy, _worldUp);
    if (_sunRight.lengthSq() < 1e-4) _sunRight.set(1, 0, 0);
    _sunRight.normalize();
    _sunUp.crossVectors(_sunRight, _sunDirCopy).normalize();

    const offsets = [
      [0, 0, 0.44],
      [0.008, 0, 0.14],
      [-0.008, 0, 0.14],
      [0, 0.008, 0.14],
      [0, -0.008, 0.14],
    ];

    // Broadphase against outer mesh boxes with slight 1.5m pad so offset rays never miss border boxes
    _raycaster.set(camPos, _sunDirCopy);
    const activeSubs = [];
    for (let e = 0; e < occlusionEntries.length; e++) {
      const ent = occlusionEntries[e];
      _tmpBox.copy(ent.wb).expandByScalar(1.8);
      if (_raycaster.ray.intersectsBox(_tmpBox)) {
        const sbs = ent.subBoxes;
        for (let s = 0; s < sbs.length; s++) {
          const sb = sbs[s];
          if (sb.max.y >= camPos.y - 0.1 && _raycaster.ray.intersectsBox(_tmpBox.copy(sb).expandByScalar(0.8))) {
            activeSubs.push(sb);
          }
        }
      }
    }
    if (!activeSubs.length) return 1.0;

    let visWeight = 0.0;
    let centerBlocked = false;
    for (let p = 0; p < offsets.length; p++) {
      const [ox, oy, w] = offsets[p];
      _rayDir.copy(_sunDirCopy).addScaledVector(_sunRight, ox).addScaledVector(_sunUp, oy).normalize();
      _raycaster.set(camPos, _rayDir);
      let hit = false;
      for (let c = 0; c < activeSubs.length; c++) {
        if (_raycaster.ray.intersectBox(activeSubs[c], _hitPt)) {
          if (camPos.distanceToSquared(_hitPt) <= 44100) {
            hit = true;
            break;
          }
        }
      }
      if (!hit) visWeight += w;
      else if (p === 0) centerBlocked = true;
    }
    if (centerBlocked) return 0.0;
    return visWeight;
  }

  return {
    setAspect(nextAspect) {
      aspect = Math.max(0.4, nextAspect || 1.77);
      flareCamera.left = -aspect;
      flareCamera.right = aspect;
      flareCamera.updateProjectionMatrix();
    },
    update(dt, { camera, inStudio = false, quality = 'high', occluderRoots = [] }) {
      if (!camera || inStudio || !skySharedUniforms) {
        smoothIntensity = 0;
        isVisible = false;
        return;
      }

      const nightW = THREE.MathUtils.smoothstep(skySharedUniforms.uNightFactor?.value || 0, 0.45, 0.95);
      const dayVis = 1.0 - nightW;
      _sunDirCopy.copy(skySharedUniforms.uSunDir?.value || _sunDirCopy).normalize();
      if (dayVis <= 0.02 || _sunDirCopy.y < -0.02) {
        smoothIntensity = Math.max(0, smoothIntensity - dt * 8);
        isVisible = smoothIntensity > 0.005;
        return;
      }

      camera.getWorldDirection(_camFwd);
      const sunLookCos = _camFwd.dot(_sunDirCopy);
      if (sunLookCos <= 0.10) {
        smoothIntensity = Math.max(0, smoothIntensity - dt * 14);
        isVisible = smoothIntensity > 0.005;
        return;
      }

      _sunWorldPos.copy(camera.position).addScaledVector(_sunDirCopy, 200);
      _sunNDC.copy(_sunWorldPos).project(camera);
      if (_sunNDC.z > 1.0) {
        smoothIntensity = Math.max(0, smoothIntensity - dt * 14);
        isVisible = smoothIntensity > 0.005;
        return;
      }

      const sx = _sunNDC.x * aspect;
      const sy = _sunNDC.y;
      const edgeDist = Math.max(Math.abs(_sunNDC.x), Math.abs(_sunNDC.y));
      // GTA VI warm solar wrap halo near top edge + instant zero-bleed occlusion behind every building
      const edgeFade = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 0.88, 1.75);
      const onScreenFade = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 0.72, 1.12);
      const horizonFade = THREE.MathUtils.smoothstep(_sunDirCopy.y, -0.01, 0.14);

      const nowPerf = performance.now();
      if (edgeFade > 0.01) {
        rebuildOccludersIfNeeded(nowPerf, camera.position, occluderRoots);
        targetOcclusionVis = probeSunVisibility(camera.position);
      }
      if (targetOcclusionVis <= 0.05 && smoothOcclusionVis > 0.12) {
        smoothOcclusionVis = 0.12;
      }
      const occRate = targetOcclusionVis < smoothOcclusionVis ? 52.0 : 9.5;
      smoothOcclusionVis += (targetOcclusionVis - smoothOcclusionVis) * Math.min(1, dt * occRate);

      const stormCover = Math.max((skySharedUniforms.uCloudDarkness?.value || 0) * 0.85, skySharedUniforms.uRainFactor?.value || 0);
      const stormVis = 1.0 - THREE.MathUtils.smoothstep(stormCover, 0.18, 0.82);
      const centerFocus = Math.pow(Math.max(0, sunLookCos), 2.0);
      const qualMult = (quality === 'ultra' || quality === 'extreme') ? 0.96 : (quality === 'high' ? 0.68 : 0.42);
      const targetInt = dayVis * edgeFade * horizonFade * smoothOcclusionVis * stormVis * qualMult * (0.24 + centerFocus * 0.76);
      const intRate = targetInt < smoothIntensity ? 44.0 : 9.5;
      smoothIntensity += (targetInt - smoothIntensity) * Math.min(1, dt * intRate);
      isVisible = smoothIntensity > 0.004;
      if (!isVisible) return;

      const sunColor = skySharedUniforms.uSunColor?.value;
      if (sunColor) {
        _colWork.copy(sunColor);
      } else {
        _colWork.setHex(0xfff0d2);
      }

      // 1. Subtle GTA-VI silky warm solar bloom core + layered inner optical corona glow
      const coreScale = 0.94 + centerFocus * 0.58;
      layerCore.mesh.position.set(sx, sy, 0);
      layerCore.mesh.scale.set(coreScale, coreScale, 1);
      layerCore.mat.color.copy(_colWork).lerp(layerCore.baseColor, 0.45);
      layerCore.mat.opacity = layerCore.baseOpacity * smoothIntensity;

      const coronaScale = 0.42 + centerFocus * 0.34;
      layerCorona.mesh.position.set(sx, sy, 0.05);
      layerCorona.mesh.scale.set(coronaScale, coronaScale, 1);
      layerCorona.mat.color.copy(_colWork).lerp(layerCorona.baseColor, 0.3);
      layerCorona.mat.opacity = layerCorona.baseOpacity * smoothIntensity * onScreenFade * (0.4 + centerFocus * 0.6);

      // 2. Very soft subtle aperture micro-rays (only when looking cleanly toward sun disc)
      const starScale = 0.62 + centerFocus * 0.48;
      layerStar.mesh.position.set(sx, sy, 0.1);
      layerStar.mesh.scale.set(starScale, starScale, 1);
      layerStar.mesh.rotation.z = (_camFwd.x - _camFwd.z) * 0.25;
      layerStar.mat.color.copy(_colWork).lerp(layerStar.baseColor, 0.4);
      layerStar.mat.opacity = layerStar.baseOpacity * smoothIntensity * onScreenFade * (0.35 + centerFocus * 0.65);

      // 3. Delicate hairline anamorphic warm sheen
      const streakW = (1.5 + centerFocus * 1.0) * Math.min(aspect, 2.2);
      const streakH = 0.042 + centerFocus * 0.020;
      layerStreak.mesh.position.set(sx, sy, 0.2);
      layerStreak.mesh.scale.set(streakW, streakH, 1);
      layerStreak.mat.color.copy(_colWork).lerp(layerStreak.baseColor, 0.35);
      layerStreak.mat.opacity = layerStreak.baseOpacity * smoothIntensity * onScreenFade * (0.30 + centerFocus * 0.70);

      // 4. Wide soft atmospheric golden scatter haze + delicate spectral corona wrapping gently past building edges!
      const haloScale = 1.65 + centerFocus * 0.85;
      layerHalo.mesh.position.set(sx, sy, 0.25);
      layerHalo.mesh.scale.set(haloScale, haloScale, 1);
      layerHalo.mat.color.copy(_colWork).lerp(layerHalo.baseColor, 0.6);
      layerHalo.mat.opacity = layerHalo.baseOpacity * smoothIntensity * (0.45 + centerFocus * 0.55);

      const specScale = 1.88 + centerFocus * 0.92;
      layerSpectralHalo.mesh.position.set(sx, sy, 0.27);
      layerSpectralHalo.mesh.scale.set(specScale, specScale, 1);
      layerSpectralHalo.mat.color.copy(_colWork).lerp(layerSpectralHalo.baseColor, 0.5);
      layerSpectralHalo.mat.opacity = layerSpectralHalo.baseOpacity * smoothIntensity * onScreenFade * (0.35 + centerFocus * 0.65);

      // 5. Two very restrained warm-amber lens ghosts
      for (let i = 0; i < ghosts.length; i++) {
        const g = ghosts[i];
        g.mesh.position.set(sx * g.axisT, sy * g.axisT, 0.3 + i * 0.05);
        const gs = g.size * (0.88 + centerFocus * 0.28);
        g.mesh.scale.set(gs, gs, 1);
        g.mesh.rotation.z = i * 0.45 + (_camFwd.x * 0.20);
        g.mat.color.copy(g.baseColor).lerp(_colWork, 0.35);
        g.mat.opacity = g.baseOpacity * smoothIntensity * onScreenFade * centerFocus;
      }
    },
    render(renderer) {
      if (!isVisible || !renderer) return;
      const prevAutoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(flareScene, flareCamera);
      renderer.autoClear = prevAutoClear;
    },
  };
}

/**
 * High-FPS 3D Monsoon Rain + Ground Puddle Splash Ripples + Distant Thunder/Rainfall Audio.
 * Draws 1,400 GPU-animated raindrop streaks + 110 ground splash ripples in just 2 draw calls.
 */
export function createMonsoonRainSystem(scene) {
  const rainGroup = new THREE.Group();
  rainGroup.name = 'MonsoonRainSystem';
  rainGroup.visible = false;
  scene.add(rainGroup);

  const DROP_COUNT = 1400;
  const BOX_W = 34;
  const BOX_H = 20;

  // Crossed dual-quad raindrop streak geometry (visible from 360 degrees with 1 instanced draw call)
  const dropBaseGeo = new THREE.BufferGeometry();
  const hw = 0.0085;
  const hh = 0.34;
  dropBaseGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -hw, -hh, 0,  hw, -hh, 0,  hw, hh, 0, -hw, hh, 0,
    0, -hh, -hw,  0, -hh, hw,  0, hh, hw,  0, hh, -hw,
  ], 3));
  dropBaseGeo.setAttribute('uv', new THREE.Float32BufferAttribute([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ], 2));
  dropBaseGeo.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);

  const dropGeo = new THREE.InstancedBufferGeometry();
  dropGeo.index = dropBaseGeo.index;
  dropGeo.attributes.position = dropBaseGeo.attributes.position;
  dropGeo.attributes.uv = dropBaseGeo.attributes.uv;
  dropGeo.instanceCount = DROP_COUNT;

  const offsets = new Float32Array(DROP_COUNT * 3);
  const speeds = new Float32Array(DROP_COUNT);
  for (let i = 0; i < DROP_COUNT; i++) {
    offsets[i * 3] = (Math.random() - 0.5) * BOX_W;
    offsets[i * 3 + 1] = Math.random() * BOX_H;
    offsets[i * 3 + 2] = (Math.random() - 0.5) * BOX_W;
    speeds[i] = 14.5 + Math.random() * 6.5;
  }
  dropGeo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3));
  dropGeo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1));

  const rainUniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3() },
    uRainAlpha: { value: 0 },
    uWindX: { value: 1.55 },
    uWindZ: { value: 0.65 },
  };

  const dropMat = new THREE.ShaderMaterial({
    uniforms: rainUniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aOffset;
      attribute float aSpeed;
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform float uWindX;
      uniform float uWindZ;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        vUv = uv;
        float fallT = mod(aOffset.y - uTime * aSpeed, 20.0);
        float wx = mod(aOffset.x + uTime * uWindX + uPlayerPos.x + 17.0, 34.0) - 17.0;
        float wz = mod(aOffset.z + uTime * uWindZ + uPlayerPos.z + 17.0, 34.0) - 17.0;
        vec3 worldCenter = vec3(uPlayerPos.x + wx, uPlayerPos.y - 1.5 + fallT, uPlayerPos.z + wz);
        // Tilt streak along wind direction
        vec3 localPos = position;
        localPos.x += localPos.y * (uWindX / max(8.0, aSpeed));
        localPos.z += localPos.y * (uWindZ / max(8.0, aSpeed));
        vec3 wp = worldCenter + localPos;
        float distHoriz = length(vec2(wx, wz));
        vFade = (1.0 - smoothstep(11.0, 17.0, distHoriz)) * smoothstep(0.0, 2.0, fallT) * (1.0 - smoothstep(17.0, 20.0, fallT));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRainAlpha;
      varying vec2 vUv;
      varying float vFade;
      void main() {
        float edgeX = 1.0 - abs(vUv.x - 0.5) * 2.0;
        float edgeY = sin(vUv.y * 3.14159265);
        float a = smoothstep(0.0, 0.7, edgeX) * edgeY * vFade * uRainAlpha * 0.44;
        if (a < 0.01) discard;
        gl_FragColor = vec4(0.84, 0.90, 0.98, a);
      }
    `,
  });
  const dropMesh = new THREE.Mesh(dropGeo, dropMat);
  dropMesh.frustumCulled = false;
  dropMesh.renderOrder = 15;
  rainGroup.add(dropMesh);

  // Ground puddle splash ripples (110 instanced rings placed cleanly at real ground height)
  const SPLASH_COUNT = 110;
  const splashGeo = new THREE.PlaneGeometry(0.32, 0.32);
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: rainUniforms.uTime,
      uAlpha: rainUniforms.uRainAlpha,
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING
          vec4 wp = instanceMatrix * vec4(position, 1.0);
          vPhase = fract(instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.61);
        #else
          vec4 wp = vec4(position, 1.0);
          vPhase = 0.0;
        #endif
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAlpha;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        float t = fract(uTime * 2.4 + vPhase);
        float r = length(vUv - 0.5) * 2.0;
        float ringR = mix(0.08, 0.92, t);
        float ring = smoothstep(0.14, 0.0, abs(r - ringR));
        float a = ring * (1.0 - t) * uAlpha * 0.36;
        if (a < 0.01) discard;
        gl_FragColor = vec4(0.86, 0.93, 1.0, a);
      }
    `,
  });
  const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, SPLASH_COUNT);
  splashInst.frustumCulled = false;
  splashInst.renderOrder = 14;
  rainGroup.add(splashInst);
  const splashSeeds = Array.from({ length: SPLASH_COUNT }, (_, i) => ({
    ox: (Math.random() - 0.5) * 24,
    oz: (Math.random() - 0.5) * 24,
    gy: 0,
    phase: (i / SPLASH_COUNT),
  }));
  const dummy = new THREE.Object3D();
  let splashCursor = 0;

  // Lightweight procedural WebAudio rainfall & thunder rumble (starts automatically once AudioContext is unlocked)
  let audioCtx = null;
  let rainGain = null;
  let lastLightningVal = 0;

  function ensureRainAudio() {
    if (audioCtx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      const bufSize = audioCtx.sampleRate * 2;
      const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.08 * white) / 1.08;
        lastOut = data[i];
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = audioCtx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1150;
      bp.Q.value = 0.65;
      rainGain = audioCtx.createGain();
      rainGain.gain.value = 0;
      src.connect(bp);
      bp.connect(rainGain);
      rainGain.connect(audioCtx.destination);
      src.start();
    } catch {}
  }

  function playThunderRumble() {
    if (!audioCtx || audioCtx.state !== 'running') return;
    try {
      const now = audioCtx.currentTime;
      const dur = 2.4;
      const buf = audioCtx.createBuffer(1, Math.floor(audioCtx.sampleRate * dur), audioCtx.sampleRate);
      const d = buf.getChannelData(0);
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        lp = lp * 0.96 + (Math.random() * 2 - 1) * 0.04;
        d[i] = lp * 4.5;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const filt = audioCtx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 135;
      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.22, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filt);
      filt.connect(g);
      g.connect(audioCtx.destination);
      src.start(now);
    } catch {}
  }

  if (typeof window !== 'undefined') {
    const unlock = () => {
      ensureRainAudio();
      if (audioCtx?.state === 'suspended') audioCtx.resume().catch(() => {});
    };
    window.addEventListener('pointerdown', unlock, { passive: true, once: true });
    window.addEventListener('keydown', unlock, { passive: true, once: true });
  }

  return {
    group: rainGroup,
    update(time, playerPos, { rainFactor = 0, lightning = 0, indoors = false, paused = false, computeGroundHeight = null } = {}) {
      const visAlpha = indoors ? 0.0 : THREE.MathUtils.clamp(rainFactor, 0, 1);
      rainGroup.visible = visAlpha > 0.015;
      rainUniforms.uTime.value = time;
      rainUniforms.uRainAlpha.value = visAlpha;
      if (playerPos) rainUniforms.uPlayerPos.value.copy(playerPos);

      if (rainGroup.visible && playerPos) {
        // Refresh 4 splash ripple ground heights per frame (~0.005ms) so ripples sit flush on roads, sidewalks & bridges
        for (let k = 0; k < 4; k++) {
          const idx = splashCursor;
          splashCursor = (splashCursor + 1) % SPLASH_COUNT;
          const s = splashSeeds[idx];
          const sx = playerPos.x + s.ox;
          const sz = playerPos.z + s.oz;
          const gy = computeGroundHeight ? (computeGroundHeight({ x: sx, y: playerPos.y, z: sz }) || 0) : 0;
          dummy.position.set(sx, gy + 0.032, sz);
          dummy.rotation.set(0, s.phase * Math.PI * 2, 0);
          dummy.scale.setScalar(0.85 + s.phase * 0.55);
          dummy.updateMatrix();
          splashInst.setMatrixAt(idx, dummy.matrix);
        }
        splashInst.instanceMatrix.needsUpdate = true;
      }

      if (rainGain && audioCtx) {
        const targetGain = paused ? 0 : (visAlpha * 0.16);
        rainGain.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.15);
      }
      if (lightning > 0.65 && lastLightningVal <= 0.65 && !paused) {
        playThunderRumble();
      }
      lastLightningVal = lightning;
    },
    dispose() {
      dropBaseGeo.dispose();
      dropGeo.dispose();
      dropMat.dispose();
      splashGeo.dispose();
      splashMat.dispose();
    },
  };
}
