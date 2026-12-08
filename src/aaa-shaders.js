import * as THREE from 'three';

function clampByte(v) {
  return v < 0 ? 0 : (v > 255 ? 255 : v | 0);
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
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);

  return { normalMap, roughnessMap };
}

/**
 * Attaches Sobel normal + roughness maps derived from a diffuse Texture
 * (either synchronous CanvasTexture or async loaded HTMLImageElement).
 */
export function attachDerivedPBRMaps(material, diffuseTex, options = {}) {
  if (!material || !diffuseTex) return;
  const applyFromImage = (img) => {
    if (!img) return;
    const { normalMap, roughnessMap } = generateNormalAndRoughnessMaps(img, {
      ...options,
      repeatX: diffuseTex.repeat?.x || 1,
      repeatY: diffuseTex.repeat?.y || 1,
    });
    material.userData.pbrNormalMap = normalMap;
    material.userData.pbrRoughnessMap = roughnessMap;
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

      // Authentic rich dark Bangladeshi bitumen pitch road (~RGB 54, 56, 60) with fine stone aggregate
      let base = 0.215 + (nMacro - 0.5) * 0.032 + (nMid - 0.5) * 0.028 + (nFine - 0.5) * 0.036 + (grain - 0.5) * 0.042;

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

export const SHARED_WET_UNIFORMS = {
  uWetness: { value: 0.0 },
  uRainFactor: { value: 0.0 },
  uTime: { value: 0.0 },
};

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
    // Sculptural 47-degree late-morning tropical Khulna sun angle: rich blue sky behind Commerce College gate + crisp sunlit relief on both corridors!
    sunPos: [58, 92, -62],
    sunColor: 0xfff3dc,
    sunIntensity: 3.16,
    hemiSky: 0x9ed0ff,
    hemiGround: 0x86725c,
    hemiIntensity: 1.12,
    ambientIntensity: 0.26,
    skyTop: 0x0d4da3,
    skyHorizon: 0xb8dcf8,
    skySunGlow: 0xffe4bc,
    fogColor: 0xc2dced,
    exposure: 1.05,
    bloomStrength: 0.14,
    bloomThreshold: 1.06,
    isNight: false,
    nightFactor: 0.0,
    starAlpha: 0.0,
    cloudTint: [1.00, 0.99, 0.97],
    cloudDensity: 0.48,
  },
  golden: {
    id: 'golden',
    label: 'GOLDEN HOUR',
    shortLabel: 'GOLDEN',
    sunPos: [92, 54, -76],
    sunColor: 0xffd199,
    sunIntensity: 2.55,
    hemiSky: 0x9ec8f2,
    hemiGround: 0x5c4f3d,
    hemiIntensity: 1.04,
    ambientIntensity: 0.27,
    skyTop: 0x255a96,
    skyHorizon: 0xf4c898,
    skySunGlow: 0xffb368,
    fogColor: 0xdccbb6,
    exposure: 1.05,
    bloomStrength: 0.24,
    bloomThreshold: 0.94,
    isNight: false,
    nightFactor: 0.0,
    starAlpha: 0.0,
    cloudTint: [1.0, 0.93, 0.83],
    cloudDensity: 0.52,
  },
  sunset: {
    id: 'sunset',
    label: 'SUNSET DUSK',
    shortLabel: 'SUNSET',
    sunPos: [118, 22, -60],
    sunColor: 0xff8c5a,
    sunIntensity: 2.15,
    hemiSky: 0x7b6ea8,
    hemiGround: 0x3b2c32,
    hemiIntensity: 0.88,
    ambientIntensity: 0.25,
    skyTop: 0x1a2248,
    skyHorizon: 0xe67a5c,
    skySunGlow: 0xff6e38,
    fogColor: 0x946c70,
    exposure: 1.06,
    bloomStrength: 0.30,
    bloomThreshold: 0.88,
    isNight: true,
    nightFactor: 0.65,
    starAlpha: 0.20,
    cloudTint: [0.92, 0.60, 0.54],
    cloudDensity: 0.50,
  },
  night: {
    id: 'night',
    label: 'KHULNA NIGHT',
    shortLabel: 'NIGHT',
    sunPos: [-52, 74, 48],
    sunColor: 0xa8bdd8,
    sunIntensity: 0.76,
    hemiSky: 0x1c2942,
    hemiGround: 0x101318,
    hemiIntensity: 0.66,
    ambientIntensity: 0.23,
    skyTop: 0x04070e,
    skyHorizon: 0x111724,
    skySunGlow: 0x2a3b56,
    fogColor: 0x0b101a,
    exposure: 1.06,
    bloomStrength: 0.32,
    bloomThreshold: 0.85,
    isNight: true,
    nightFactor: 1.0,
    starAlpha: 0.88,
    cloudTint: [0.11, 0.15, 0.22],
    cloudDensity: 0.38,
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
export function createAtmosphericSkyAndPMREM(scene, renderer) {
  const sharedUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(76, 92, -64).normalize() },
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

  const skyGeo = new THREE.SphereGeometry(220, 40, 24);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: sharedUniforms,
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

      float hash2s(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      float noise2s(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2s(i), hash2s(i + vec2(1.0, 0.0)), u.x),
          mix(hash2s(i + vec2(0.0, 1.0)), hash2s(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbmClouds(vec2 p) {
        float v = 0.0;
        float a = 0.54;
        for (int i = 0; i < 4; i++) {
          v += a * noise2s(p);
          p = p * 2.08 + vec2(7.3, 13.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.05, 1.0);
        float nightW = smoothstep(0.45, 0.95, uNightFactor);
        float dayVis = 1.0 - nightW;
        float stormCover = clamp(max(uCloudDarkness * 0.85, uRainFactor), 0.0, 1.0);

        // Vivid tropical cerulean-azure zenith/horizon when clear/white-clouds, shifting smoothly to moody storm slate when dark/rainy
        vec3 clearBlueTop = vec3(0.035, 0.21, 0.66);
        vec3 clearBlueHorizon = vec3(0.50, 0.75, 0.96);
        vec3 activeTop = mix(uSkyTop, clearBlueTop, uSkyBlueBoost * dayVis * 0.74);
        vec3 activeHorizon = mix(uSkyHorizon, clearBlueHorizon, uSkyBlueBoost * dayVis * 0.56);

        vec3 stormTop = mix(vec3(0.11, 0.14, 0.20), vec3(0.025, 0.032, 0.050), nightW);
        vec3 stormHorizon = mix(vec3(0.28, 0.33, 0.39), vec3(0.06, 0.075, 0.11), nightW);
        activeTop = mix(activeTop, stormTop, stormCover * 0.86);
        activeHorizon = mix(activeHorizon, stormHorizon, stormCover * 0.82);

        vec3 col = mix(activeHorizon, activeTop, pow(max(h, 0.0), mix(0.48, 0.42, nightW)));

        if (nightW > 0.01) {
          float cityGlow = exp(-max(h, 0.0) * 14.0) * nightW * (1.0 - stormCover * 0.35);
          col += vec3(0.055, 0.052, 0.068) * cityGlow;
        }

        // Daytime Dual-Lobe Mie sun halo + warm horizon forward-scatter band
        vec3 sunNorm = normalize(uSunDir);
        float sunCos = max(dot(d, sunNorm), 0.0);
        float sunClearVis = 1.0 - stormCover * 0.86;
        float horizonSunWrap = exp(-max(h, 0.0) * 6.8) * pow(sunCos, 1.8) * 0.22 * dayVis * sunClearVis;
        col += uSunGlow * horizonSunWrap;
        float ultraGlow = 1.0 + uQualityUltra * 0.16;
        col += uSunGlow * pow(sunCos, 3.2) * (0.19 * dayVis + 0.04 * nightW) * sunClearVis * ultraGlow;
        col += uSunGlow * pow(sunCos, 9.2) * (0.28 * dayVis + 0.06 * nightW) * sunClearVis * ultraGlow;
        col += uSunColor * pow(sunCos, 50.0) * (0.46 * dayVis + 0.11 * nightW) * sunClearVis * (1.0 + uQualityUltra * 0.20);
        col += uSunColor * pow(sunCos, 195.0) * (0.74 * dayVis) * sunClearVis * (1.0 + uQualityUltra * 0.24);
        float dayDisc = smoothstep(0.9984, 0.99968, sunCos) * (2.35 + uQualityUltra * 0.65) * dayVis * (1.0 - stormCover * 0.92);
        float moonDisc = smoothstep(0.9990, 0.99945, sunCos) * (0.80 + uQualityUltra * 0.18) * nightW * (1.0 - stormCover * 0.88);
        col += uSunColor * dayDisc + vec3(0.86, 0.90, 0.97) * moonDisc;

        // Crepuscular sunbeam shafts when sunlit sky is clear or partly cloudy
        if (dayVis > 0.05 && sunClearVis > 0.20 && sunCos > 0.34 && d.y > -0.01) {
          vec3 rayRight = normalize(cross(vec3(0.0, 1.0, 0.0), sunNorm) + vec3(1e-4, 0.0, 0.0));
          vec3 rayUp = normalize(cross(sunNorm, rayRight));
          float rayAng = atan(dot(d, rayUp), dot(d, rayRight));
          float ray1 = sin(rayAng * 9.0 + uTime * 0.10);
          float ray2 = cos(rayAng * 17.0 - uTime * 0.08 + 1.2);
          float ray3 = sin(rayAng * 29.0 + uTime * 0.05);
          float shaftMask = clamp(0.42 + 0.34 * ray1 + 0.18 * ray2 + 0.12 * ray3, 0.0, 1.0);
          float shaftFade = pow(sunCos, 5.0) * (1.0 - pow(sunCos, 96.0));
          col += uSunGlow * shaftMask * shaftFade * (0.22 + uQualityUltra * 0.08) * dayVis * sunClearVis;
        }

        // Crisp natural multi-brightness starfield in clear dark night skies
        float starVis = uStarAlpha * (1.0 - clamp(uCloudDensity * 0.45 + stormCover * 0.85, 0.0, 0.98));
        if (starVis > 0.01 && d.y > 0.07) {
          vec2 sp = d.xz / (d.y + 0.30) * 165.0;
          vec2 starCell = floor(sp);
          vec2 starLocal = fract(sp) - 0.5;
          float starRnd = hash2s(starCell);
          if (starRnd > 0.985) {
            vec2 off = vec2(hash2s(starCell + 13.7), hash2s(starCell + 41.3)) - 0.5;
            float dist = length(starLocal - off * 0.52);
            float pin = smoothstep(0.085, 0.018, dist);
            float tw = 0.70 + 0.30 * sin(uTime * 2.1 + starRnd * 50.0);
            float mag = 0.38 + 0.55 * hash2s(starCell + 7.1);
            vec3 starCol = mix(vec3(0.84, 0.90, 1.0), vec3(1.0, 0.94, 0.86), hash2s(starCell + 29.3));
            col += starCol * pin * tw * mag * starVis * smoothstep(0.07, 0.30, d.y);
          }
        }

        // Very Slow Drifting Multi-Layer Realistic Clouds (White Cumulus & Dark Monsoon Storm Clouds)
        if (d.y > 0.015) {
          // Ultra-calm natural sky drift speed ("অনেক ধীরে ধীরে যাবে")
          vec2 slowDrift = vec2(uTime * 0.00135, uTime * 0.00052);
          vec2 cloudUv = d.xz / (d.y + 0.21) * 1.32 + slowDrift;

          // Subtle high-altitude wispy cirrus over blue sky
          vec2 cirrusUv = d.xz / (d.y + 0.34) * 1.95 + slowDrift * 0.65;
          float cCirrus = fbmClouds(cirrusUv * 0.85 + vec2(3.1, -5.4));
          float cirrusMask = smoothstep(0.56, 0.84, cCirrus) * smoothstep(0.05, 0.32, d.y) * (0.28 + uCloudDensity * 0.22) * (1.0 - stormCover * 0.6);
          vec3 cirrusCol = mix(vec3(0.95, 0.97, 1.0), vec3(0.14, 0.18, 0.26), nightW);
          col = mix(col, cirrusCol, cirrusMask * 0.38);

          // Main 3D volumetric-style cumulus / nimbus bank with ultra-slow internal morph
          float cMacro = fbmClouds(cloudUv * 0.72);
          float cDetail = noise2s(cloudUv * 2.45 + vec2(4.2 + uTime * 0.00032, -2.7 - uTime * 0.00020));
          float cDense = cMacro * 0.76 + cDetail * 0.24;

          vec2 sunStep = sunNorm.xz * 0.14;
          float cTowardSun = fbmClouds((cloudUv + sunStep) * 0.72);
          float crownLight = clamp((cDense - cTowardSun) * 2.55 + 0.54 + d.y * 0.15, 0.0, 1.0);

          float threshLow = mix(0.69, 0.34, uCloudDensity);
          float threshHigh = mix(0.89, 0.66, uCloudDensity);
          float cloudMask = smoothstep(threshLow, threshHigh, cDense) * smoothstep(0.015, 0.16, d.y);

          // Sculpted sunlit billowing white cumulus vs deep charcoal-indigo dark storm clouds
          vec3 whiteBelly = mix(vec3(0.54, 0.64, 0.78), uFogColor * 0.86, 0.22);
          vec3 whiteCrown = uCloudTint * (1.12 + pow(sunCos, 4.0) * 0.30);
          float silverRim = pow(sunCos, 8.0) * (1.0 - smoothstep(threshLow, threshHigh, cDense * 0.92)) * 0.46 * (1.0 - uCloudDarkness * 0.78);
          vec3 whiteCloud = mix(whiteBelly, whiteCrown, smoothstep(0.16, 0.84, crownLight)) + uSunColor * silverRim;

          vec3 darkBelly = vec3(0.065, 0.080, 0.110);
          vec3 darkCrown = vec3(0.24, 0.28, 0.35);
          vec3 darkCloud = mix(darkBelly, darkCrown, smoothstep(0.14, 0.88, crownLight));
          // Subtle internal sheet-lightning glow inside storm cloud cores
          darkCloud += vec3(0.74, 0.85, 1.0) * uLightningFlash * smoothstep(0.40, 0.82, cDense) * 1.45;

          vec3 dayCloud = mix(whiteCloud, darkCloud, uCloudDarkness);
          vec3 nightWhite = mix(vec3(0.032, 0.042, 0.068), uCloudTint * (0.76 + pow(sunCos, 6.0) * 0.32), 0.52);
          vec3 nightDark = mix(vec3(0.014, 0.018, 0.028), vec3(0.055, 0.068, 0.095), crownLight) + vec3(0.70, 0.82, 1.0) * uLightningFlash * smoothstep(0.42, 0.82, cDense) * 1.65;
          vec3 nightCloud = mix(nightWhite, nightDark, uCloudDarkness);

          vec3 cloudLit = mix(dayCloud, nightCloud, nightW);
          float cloudAlpha = cloudMask * mix(mix(0.90, 0.97, uCloudDarkness), mix(0.52, 0.84, uCloudDarkness), nightW);
          col = mix(col, cloudLit, cloudAlpha);
        }

        // Clean aerial-perspective horizon haze letting vivid cerulean sky & clouds read naturally right down to the roofline!
        float horBlend = 1.0 - smoothstep(-0.03, 0.085 + uRainFactor * 0.08, d.y);
        vec3 activeFog = mix(uFogColor, mix(vec3(0.24, 0.29, 0.35), vec3(0.05, 0.065, 0.095), nightW), stormCover * 0.82);
        col = mix(col, activeFog, horBlend * (0.72 + uRainFactor * 0.22));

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
        float core = exp(-r * r * 52.0) * 0.50;
        float innerHalo = exp(-r * 8.0) * 0.18;
        float outerMie = exp(-r * 3.6) * 0.05;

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
      uGround: { value: new THREE.Color(0x23262b) },
      uSunDir: { value: new THREE.Vector3(0.65, 0.38, -0.54).normalize() },
      uNight: { value: 0.0 },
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
      varying vec3 vEnvDir;
      void main() {
        vec3 d = normalize(vEnvDir);
        if (d.y < -0.02) {
          float gT = clamp((-d.y - 0.02) * 2.4, 0.0, 1.0);
          vec3 roadBounce = mix(uHorizon * 0.42, uGround, gT);
          gl_FragColor = vec4(roadBounce, 1.0);
          return;
        }
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon * 1.16, uTop * 1.18, pow(h, 0.46));
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float dayW = 1.0 - uNight * 0.82;
        col += uSunGlow * pow(sunCos, 5.0) * 0.52 * dayW;
        col += uSunColor * pow(sunCos, 42.0) * 1.85 * dayW;
        // High-contrast sunlit cloud ribbons so car clearcoat & building glass show crisp tropical azure & white-cloud reflections
        float cloudBand = sin(d.x * 7.0 + d.z * 5.0) * 0.5 + 0.5;
        float cloudBand2 = cos(d.z * 11.0 - d.x * 6.0) * 0.5 + 0.5;
        float cloudMask = smoothstep(0.52, 0.84, cloudBand * 0.62 + cloudBand2 * 0.38) * smoothstep(0.05, 0.24, h) * (1.0 - smoothstep(0.58, 0.92, h));
        vec3 cloudCol = mix(vec3(1.16, 1.10, 1.02), vec3(0.14, 0.18, 0.28), uNight);
        col = mix(col, cloudCol * (0.98 + sunCos * 0.48), cloudMask * 0.78);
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

  function rebakePMREM(preset) {
    envSkyMat.uniforms.uTop.value.setHex(preset.skyTop);
    envSkyMat.uniforms.uHorizon.value.setHex(preset.skyHorizon);
    envSkyMat.uniforms.uSunGlow.value.setHex(preset.skySunGlow);
    envSkyMat.uniforms.uSunColor.value.setHex(preset.sunColor);
    envSkyMat.uniforms.uGround.value.setHex(preset.hemiGround).multiplyScalar(0.55);
    envSkyMat.uniforms.uSunDir.value.set(...preset.sunPos).normalize();
    envSkyMat.uniforms.uNight.value = preset.nightFactor || 0;

    envGroundMat.color.setHex(preset.hemiGround).multiplyScalar(preset.isNight ? 0.35 : 0.62);
    const facadeDim = preset.isNight ? 0.22 : (preset.id === 'sunset' ? 0.68 : 0.92);
    for (let i = 0; i < skylineWallMats.length; i++) {
      skylineWallMats[i].color.setHex(baseSkylineColors[i]).multiplyScalar(facadeDim);
    }
    skylineWinMat.color.setHex(preset.isNight ? 0xffcf86 : 0xbad9f5).multiplyScalar(preset.isNight ? 1.35 : 0.85);

    envSunPanel.material.color.setHex(preset.sunColor).multiplyScalar(preset.isNight ? 0.70 : 2.85);
    const sx = preset.sunPos[0];
    const sy = preset.sunPos[1];
    const sz = preset.sunPos[2];
    const inv = 14.0 / Math.max(1, Math.hypot(sx, sy, sz));
    envSunPanel.position.set(sx * inv, sy * inv, sz * inv);
    envSunPanel.lookAt(0, 0, 0);

    const nextRT = pmremGen.fromScene(envScene, 0.025);
    if (currentEnvRT) currentEnvRT.dispose();
    currentEnvRT = nextRT;
  }

  rebakePMREM(TIME_OF_DAY_PRESETS.daylight);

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
    { h: 0.0, sunPos: [-52, 74, 48], sunColor: 0xa8bdd8, sunIntensity: 0.76, hemiSky: 0x1c2942, hemiGround: 0x101318, hemiIntensity: 0.66, ambientIntensity: 0.23, skyTop: 0x04070e, skyHorizon: 0x111724, skySunGlow: 0x2a3b56, fogColor: 0x0b101a, exposure: 1.06, bloomStrength: 0.32, bloomThreshold: 0.85, nightFactor: 1.0, starAlpha: 0.88, cloudTint: [0.11, 0.15, 0.22] },
    { h: 4.5, sunPos: [62, 24, 18], sunColor: 0x9ab0cf, sunIntensity: 0.84, hemiSky: 0x2a395c, hemiGround: 0x171b24, hemiIntensity: 0.70, ambientIntensity: 0.24, skyTop: 0x0b1328, skyHorizon: 0x3b3d5c, skySunGlow: 0x5c4f6e, fogColor: 0x1d2334, exposure: 1.06, bloomStrength: 0.28, bloomThreshold: 0.88, nightFactor: 0.82, starAlpha: 0.48, cloudTint: [0.24, 0.28, 0.38] },
    { h: 6.0, sunPos: [104, 16, -24], sunColor: 0xffab76, sunIntensity: 1.95, hemiSky: 0x7ea2d4, hemiGround: 0x4b3b34, hemiIntensity: 0.84, ambientIntensity: 0.22, skyTop: 0x1d4682, skyHorizon: 0xf0b28c, skySunGlow: 0xff935c, fogColor: 0xc29e8f, exposure: 1.05, bloomStrength: 0.24, bloomThreshold: 0.95, nightFactor: 0.18, starAlpha: 0.04, cloudTint: [0.98, 0.84, 0.76] },
    { h: 9.5, sunPos: [88, 60, -72], sunColor: 0xfff1d6, sunIntensity: 3.02, hemiSky: 0x99ccff, hemiGround: 0x766450, hemiIntensity: 1.02, ambientIntensity: 0.24, skyTop: 0x0d4da3, skyHorizon: 0xb8dcf8, skySunGlow: 0xffe4bc, fogColor: 0xc2dced, exposure: 1.05, bloomStrength: 0.14, bloomThreshold: 1.06, nightFactor: 0.0, starAlpha: 0.0, cloudTint: [1.00, 0.99, 0.97] },
    { h: 13.0, sunPos: [18, 114, -34], sunColor: 0xfff7e8, sunIntensity: 3.16, hemiSky: 0x99ccff, hemiGround: 0x7c6a56, hemiIntensity: 1.06, ambientIntensity: 0.25, skyTop: 0x0a499e, skyHorizon: 0xc2e2fa, skySunGlow: 0xfff0d6, fogColor: 0xc8e0f2, exposure: 1.05, bloomStrength: 0.14, bloomThreshold: 1.08, nightFactor: 0.0, starAlpha: 0.0, cloudTint: [1.00, 1.00, 1.00] },
    { h: 16.5, sunPos: [-78, 48, -56], sunColor: 0xffd199, sunIntensity: 2.55, hemiSky: 0x9ec8f2, hemiGround: 0x5c4f3d, hemiIntensity: 1.02, ambientIntensity: 0.26, skyTop: 0x255a96, skyHorizon: 0xf4c898, skySunGlow: 0xffb368, fogColor: 0xdccbb6, exposure: 1.05, bloomStrength: 0.24, bloomThreshold: 0.94, nightFactor: 0.0, starAlpha: 0.0, cloudTint: [1.00, 0.93, 0.83] },
    { h: 18.2, sunPos: [-106, 14, -34], sunColor: 0xff8c5a, sunIntensity: 2.10, hemiSky: 0x7b6ea8, hemiGround: 0x3b2c32, hemiIntensity: 0.88, ambientIntensity: 0.25, skyTop: 0x1a2248, skyHorizon: 0xe67a5c, skySunGlow: 0xff6e38, fogColor: 0x946c70, exposure: 1.06, bloomStrength: 0.30, bloomThreshold: 0.88, nightFactor: 0.65, starAlpha: 0.20, cloudTint: [0.92, 0.60, 0.54] },
    { h: 19.6, sunPos: [-74, 34, 18], sunColor: 0x9fb5d6, sunIntensity: 0.95, hemiSky: 0x223152, hemiGround: 0x151822, hemiIntensity: 0.70, ambientIntensity: 0.24, skyTop: 0x070d1e, skyHorizon: 0x1b233a, skySunGlow: 0x3b486e, fogColor: 0x141a2b, exposure: 1.06, bloomStrength: 0.32, bloomThreshold: 0.85, nightFactor: 0.95, starAlpha: 0.72, cloudTint: [0.16, 0.20, 0.28] },
    { h: 24.0, sunPos: [-52, 74, 48], sunColor: 0xa8bdd8, sunIntensity: 0.76, hemiSky: 0x1c2942, hemiGround: 0x101318, hemiIntensity: 0.66, ambientIntensity: 0.23, skyTop: 0x04070e, skyHorizon: 0x111724, skySunGlow: 0x2a3b56, fogColor: 0x0b101a, exposure: 1.06, bloomStrength: 0.32, bloomThreshold: 0.85, nightFactor: 1.0, starAlpha: 0.88, cloudTint: [0.11, 0.15, 0.22] },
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
    const isUltraQuality = quality === 'ultra';
    sharedUniforms.uQualityUltra.value = isUltraQuality ? 1.0 : 0.0;

    const lowFillMult = quality === 'low' ? 1.12 : (quality === 'medium' ? 1.06 : 1.0);
    baseSunIntensity = preset.sunIntensity * (isUltraQuality ? 1.18 : (quality === 'high' ? 1.06 : 1.0));
    baseHemiIntensity = preset.hemiIntensity * lowFillMult;
    baseAmbientIntensity = preset.ambientIntensity * (quality === 'low' ? 1.18 : 1.0);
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
      const isUltra = quality === 'ultra';
      const strength = dayVis * horizonFade * stormVis * (isUltra ? 0.24 : (quality === 'high' ? 0.14 : 0.08));
      if (strength <= 0.01) {
        solarCoronaMesh.visible = false;
        return;
      }
      solarCoronaMesh.visible = true;
      const sunDist = Math.min((camera.far || 500) * 0.88, 435);
      solarCoronaMesh.position.copy(camera.position).addScaledVector(sharedUniforms.uSunDir.value, sunDist);
      solarCoronaMesh.quaternion.copy(camera.quaternion);
      solarCoronaMesh.scale.setScalar(sunDist * (isUltra ? 0.30 : 0.24));
      solarCoronaMat.uniforms.uCoronaStrength.value = strength;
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
        vBldgWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vBldgWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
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

          // Warm vs cool daylight fluorescent Khulna office/apartment palette
          vec3 warmBulb = vec3(1.00, 0.80, 0.52);
          vec3 coolTube = vec3(0.82, 0.93, 1.00);
          vec3 lightTint = mix(warmBulb, coolTube, step(0.58, rndTone));

          bool hitCeiling = (tWallV <= tBack && tWallV <= tWallU && rV > 0.0);
          bool hitFloor = (tWallV <= tBack && tWallV <= tWallU && rV <= 0.0);

          vec3 roomCol = lightTint * (0.28 + 0.24 * (1.0 - hitLocal.z * 0.55));
          if (hitCeiling) {
            // Dual recessed ceiling LED panels in 3D perspective
            float p1 = step(abs(hitLocal.x - 0.32), 0.095) * step(abs(fract(hitLocal.z * 1.6) - 0.5), 0.30);
            float p2 = step(abs(hitLocal.x - 0.68), 0.095) * step(abs(fract(hitLocal.z * 1.6) - 0.5), 0.30);
            float panel = max(p1, p2);
            roomCol = mix(lightTint * 0.22, lightTint * 1.65, panel);
          } else if (hitFloor) {
            roomCol = lightTint * 0.14;
          } else {
            // Back/side interior walls with subtle desk/shelf band & window blinds
            float deskShadow = smoothstep(0.28, 0.36, hitLocal.y);
            float blinds = 0.88 + 0.12 * sin(roomFrac.y * 42.0);
            float curtain = step(0.35, rndTone) * smoothstep(0.45, 0.85, roomFrac.y) * 0.12;
            roomCol = lightTint * (0.18 + 0.36 * deskShadow + curtain) * blinds;
          }

          // Active room occupancy: subtle sunlit/interior depth by day, vibrant warm city windows at sunset/night!
          float litDay = step(0.44, rndRoom) * 0.48 + 0.14;
          float litNight = step(0.32, rndRoom) * 1.28 + 0.05;
          float roomActivity = mix(litDay, litNight, smoothstep(0.15, 0.85, uBldgNight));

          // Crisp architectural glass reflection boost + solar specular glint
          vec3 reflDir = reflect(viewRay, wN);
          vec3 skyRefl = mix(uBldgSkyHorizon, uBldgSkyTop, clamp(reflDir.y * 0.85 + 0.15, 0.0, 1.0));
          float sunGlint = pow(max(dot(reflDir, normalize(uBldgSunDir)), 1e-4), 48.0) * (1.0 - uBldgNight * 0.85);
          vec3 glassSheen = skyRefl * (0.16 + fresnel * 0.52) * (1.0 - uBldgNight * 0.65) + uBldgSunColor * sunGlint * (1.35 + uBldgUltra * 0.28);

          // Grazing angles turn glass into a sky mirror; straight-on view reveals 3D interior rooms
          vec3 interiorVisible = roomCol * roomActivity * (1.0 - fresnel * 0.76);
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

  // Flare streaks/starburst/ghosts disabled per request; only ultra-low-opacity occluded warm solar glow remains!
  const layerCore = makeFlareLayer(texGlow, 0xfff2cf, 0.048);
  const layerCorona = makeFlareLayer(texGlow, 0xffdf9e, 0.032);
  const layerStar = makeFlareLayer(texStarburst, 0xffdca8, 0.0);
  const layerStreak = makeFlareLayer(texAnamorphic, 0xffd79e, 0.0);
  const layerHalo = makeFlareLayer(texGlow, 0xffbd75, 0.038);
  const layerSpectralHalo = makeFlareLayer(texSpectralHalo, 0xffe4bc, 0.0);

  const ghosts = [
    { ...makeFlareLayer(texHexGhost, 0xffd9a0, 0.0), axisT: -0.34, size: 0.15 },
    { ...makeFlareLayer(texHexGhost, 0xffe5b8, 0.0), axisT: -0.54, size: 0.08 },
    { ...makeFlareLayer(texGlow, 0xffb86b, 0.0), axisT: -0.76, size: 0.09 },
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
    if (dtOcc < 180 || (dtOcc < 550 && camPos.distanceToSquared(lastOccluderCamPos) < 36)) {
      return;
    }
    const isFirstBuild = lastOccluderBuildAt < 0;
    lastOccluderBuildAt = nowPerf;
    lastOccluderCamPos.copy(camPos);
    const entries = [];
    const skipMeshNameRe = /road|asphalt|ground|terrain|water|river|grass|curb|marking|wire|sky|leaf|leaves|shadow|pad|lawn|paver|carpet|corona/i;
    const budgetState = { built: 0, maxBuild: isFirstBuild ? 32 : 10 };
    const maxEntries = 1800;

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
      const qualMult = quality === 'ultra' ? 0.96 : (quality === 'high' ? 0.68 : 0.42);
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
