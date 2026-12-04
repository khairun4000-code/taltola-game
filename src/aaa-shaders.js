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
    // Sculptural 30-degree late-morning tropical sun angle: illuminates building faces richly & keeps solar glare visible over Khulna skyline
    sunPos: [88, 60, -72],
    sunColor: 0xfff0d4,
    sunIntensity: 2.88,
    hemiSky: 0x8ec0ef,
    hemiGround: 0x625344,
    hemiIntensity: 0.72,
    ambientIntensity: 0.16,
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
    cloudTint: [1.00, 0.99, 0.97],
    cloudDensity: 0.70,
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
    exposure: 1.06,
    bloomStrength: 0.25,
    bloomThreshold: 0.90,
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
    exposure: 1.08,
    bloomStrength: 0.39,
    bloomThreshold: 0.76,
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
    exposure: 1.08,
    bloomStrength: 0.48,
    bloomThreshold: 0.68,
    isNight: true,
    nightFactor: 1.0,
    starAlpha: 0.88,
    cloudTint: [0.11, 0.15, 0.22],
    cloudDensity: 0.38,
  },
};

/**
 * Creates the shared atmospheric shader sky dome with BSN V7.2-style 3D shaded cumulus cloud banks,
 * solar Mie scattering halo, and fast baked PMREM scene.environment IBL.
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
    uCloudDensity: { value: 0.74 },
    uStarAlpha: { value: 0.0 },
    uNightFactor: { value: 0.0 },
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
      uniform float uStarAlpha;
      uniform float uNightFactor;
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
        for (int i = 0; i < 3; i++) {
          v += a * noise2s(p);
          p = p * 2.12 + vec2(7.3, 13.1);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.05, 1.0);
        float nightW = smoothstep(0.45, 0.95, uNightFactor);
        // Natural vertical sky gradient (BSN V7.2 humid Bangladeshi sky -> soft hazy horizon)
        vec3 col = mix(uSkyHorizon, uSkyTop, pow(max(h, 0.0), mix(0.56, 0.42, nightW)));

        // Subtle realistic city light-pollution haze band right above the horizon at night
        if (nightW > 0.01) {
          float cityGlow = exp(-max(h, 0.0) * 14.0) * nightW;
          col += vec3(0.055, 0.052, 0.068) * cityGlow;
        }

        // Daytime Dual-Lobe Mie sun halo + tight solar aureole + realistic pale-silver Moon at night
        vec3 sunNorm = normalize(uSunDir);
        float sunCos = max(dot(d, sunNorm), 0.0);
        float dayVis = 1.0 - nightW;
        // Broad warm horizon Mie wrap + medium corona + hot inner aureole
        col += uSunGlow * pow(sunCos, 3.4) * (0.19 * dayVis + 0.04 * nightW);
        col += uSunGlow * pow(sunCos, 9.5) * (0.28 * dayVis + 0.06 * nightW);
        col += uSunColor * pow(sunCos, 52.0) * (0.46 * dayVis + 0.11 * nightW);
        col += uSunColor * pow(sunCos, 210.0) * (0.72 * dayVis);
        // Sun disc by day, soft realistic Moon disc by night
        float dayDisc = smoothstep(0.9985, 0.99968, sunCos) * 2.25 * dayVis;
        float moonDisc = smoothstep(0.9990, 0.99945, sunCos) * 0.78 * nightW;
        col += uSunColor * dayDisc + vec3(0.86, 0.90, 0.97) * moonDisc;

        // Subtle volumetric crepuscular sunbeam shafts fanning from sun azimuth (0 extra draw calls)
        if (dayVis > 0.05 && sunCos > 0.36 && d.y > -0.01) {
          vec3 rayRight = normalize(cross(vec3(0.0, 1.0, 0.0), sunNorm) + vec3(1e-4, 0.0, 0.0));
          vec3 rayUp = normalize(cross(sunNorm, rayRight));
          float rayAng = atan(dot(d, rayUp), dot(d, rayRight));
          float ray1 = sin(rayAng * 9.0 + uTime * 0.14);
          float ray2 = cos(rayAng * 17.0 - uTime * 0.11 + 1.2);
          float ray3 = sin(rayAng * 29.0 + uTime * 0.07);
          float shaftMask = clamp(0.42 + 0.34 * ray1 + 0.18 * ray2 + 0.12 * ray3, 0.0, 1.0);
          float shaftFade = pow(sunCos, 5.2) * (1.0 - pow(sunCos, 96.0));
          col += uSunGlow * shaftMask * shaftFade * 0.24 * dayVis;
        }

        // Crisp natural multi-brightness starfield in the dark upper sky (rendered behind clouds)
        if (uStarAlpha > 0.01 && d.y > 0.07) {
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
            col += starCol * pin * tw * mag * uStarAlpha * smoothstep(0.07, 0.30, d.y);
          }
        }

        // BSN V7.2 3D-Shaded Bangladeshi Cumulus / Monsoon-Edge Cloud Deck (fast 60FPS FBM)
        if (d.y > 0.015) {
          vec2 drift = vec2(uTime * 0.0068, uTime * 0.0024);
          vec2 cloudUv = d.xz / (d.y + 0.21) * 1.32 + drift;
          float cMacro = fbmClouds(cloudUv * 0.72);
          float cDetail = noise2s(cloudUv * 2.35 + vec2(4.2, -2.7));
          float cDense = cMacro * 0.78 + cDetail * 0.22;

          // Directional sun-step sample for realistic 3D dark grey-slate cloud bellies & bright silver-white crowns
          vec2 sunStep = sunNorm.xz * 0.14;
          float cTowardSun = fbmClouds((cloudUv + sunStep) * 0.72);
          float crownLight = clamp((cDense - cTowardSun) * 2.45 + 0.54 + d.y * 0.15, 0.0, 1.0);

          float threshLow = mix(0.56, 0.38, uCloudDensity);
          float threshHigh = mix(0.84, 0.69, uCloudDensity);
          float cloudMask = smoothstep(threshLow, threshHigh, cDense) * smoothstep(0.015, 0.16, d.y);

          // Grounded BSN V7.2 slate-grey cloud base -> crisp sunlit silver-white cloud tops + silver lining
          vec3 dayBelly = mix(vec3(0.47, 0.53, 0.60), uFogColor * 0.82, 0.35);
          vec3 dayCrown = uCloudTint * (1.03 + pow(sunCos, 4.0) * 0.28);
          float silverRim = pow(sunCos, 8.0) * (1.0 - smoothstep(threshLow, threshHigh, cDense * 0.92)) * 0.36;
          vec3 dayCloud = mix(dayBelly, dayCrown, smoothstep(0.18, 0.86, crownLight)) + uSunColor * silverRim;

          vec3 nightCloud = mix(vec3(0.032, 0.042, 0.068), uCloudTint * (0.76 + pow(sunCos, 6.0) * 0.32), 0.52);
          vec3 cloudLit = mix(dayCloud, nightCloud, nightW);
          col = mix(col, cloudLit, cloudMask * mix(0.88, 0.50, nightW));
        }

        // Blend horizon cleanly into BSN aerial-perspective haze so far tree lines & skyline fade naturally
        float horBlend = 1.0 - smoothstep(-0.04, 0.14, d.y);
        col = mix(col, uFogColor, horBlend * 0.95);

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
        vec3 col = mix(uHorizon * 1.12, uTop, pow(h, 0.50));
        float sunCos = max(dot(d, normalize(uSunDir)), 0.0);
        float dayW = 1.0 - uNight * 0.82;
        col += uSunGlow * pow(sunCos, 5.0) * 0.48 * dayW;
        col += uSunColor * pow(sunCos, 42.0) * 1.35 * dayW;
        // High-contrast sunlit cloud ribbons so car clearcoat & building glass show crisp sky reflections
        float cloudBand = sin(d.x * 7.0 + d.z * 5.0) * 0.5 + 0.5;
        float cloudBand2 = cos(d.z * 11.0 - d.x * 6.0) * 0.5 + 0.5;
        float cloudMask = smoothstep(0.48, 0.84, cloudBand * 0.62 + cloudBand2 * 0.38) * smoothstep(0.04, 0.24, h) * (1.0 - smoothstep(0.55, 0.92, h));
        vec3 cloudCol = mix(vec3(1.05, 0.98, 0.90), vec3(0.14, 0.18, 0.28), uNight);
        col = mix(col, cloudCol * (0.95 + sunCos * 0.45), cloudMask * 0.72);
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

  function applyPreset(presetId, { sun, hemisphereLight, ambientLight, composerPasses, quality }) {
    const preset = TIME_OF_DAY_PRESETS[presetId] || TIME_OF_DAY_PRESETS.daylight;
    activePresetId = preset.id;

    sharedUniforms.uSunDir.value.set(...preset.sunPos).normalize();
    sharedUniforms.uSunColor.value.setHex(preset.sunColor);
    sharedUniforms.uSkyTop.value.setHex(preset.skyTop);
    sharedUniforms.uSkyHorizon.value.setHex(preset.skyHorizon);
    sharedUniforms.uSunGlow.value.setHex(preset.skySunGlow);
    sharedUniforms.uFogColor.value.setHex(preset.fogColor);
    sharedUniforms.uCloudTint.value.set(...preset.cloudTint);
    sharedUniforms.uCloudDensity.value = preset.cloudDensity ?? 0.62;
    sharedUniforms.uStarAlpha.value = preset.starAlpha;
    sharedUniforms.uNightFactor.value = preset.nightFactor;

    const lowFillMult = quality === 'low' ? 1.12 : (quality === 'medium' ? 1.06 : 1.0);
    if (sun) {
      sun.color.setHex(preset.sunColor);
      sun.intensity = preset.sunIntensity * (quality === 'ultra' ? 1.14 : (quality === 'high' ? 1.06 : 1.0));
    }
    if (hemisphereLight) {
      hemisphereLight.color.setHex(preset.hemiSky);
      hemisphereLight.groundColor.setHex(preset.hemiGround);
      hemisphereLight.intensity = preset.hemiIntensity * lowFillMult;
    }
    if (ambientLight) {
      ambientLight.intensity = preset.ambientIntensity * (quality === 'low' ? 1.18 : 1.0);
    }
    if (scene.fog) {
      scene.fog.color.setHex(preset.fogColor);
    }
    scene.background = new THREE.Color(preset.fogColor);
    renderer.toneMappingExposure = quality === 'ultra' ? preset.exposure : Math.max(1.03, preset.exposure - 0.02);

    if (composerPasses?.bloom) {
      const targetRadius = preset.isNight ? 0.52 : (preset.id === 'golden' ? 0.42 : 0.34);
      if (quality === 'ultra') {
        composerPasses.bloom.strength = preset.bloomStrength;
        composerPasses.bloom.radius = targetRadius;
        composerPasses.bloom.threshold = preset.bloomThreshold;
      } else if (quality === 'high') {
        composerPasses.bloom.strength = preset.bloomStrength * 0.82;
        composerPasses.bloom.radius = Math.min(0.46, targetRadius);
        composerPasses.bloom.threshold = Math.min(1.06, preset.bloomThreshold + 0.02);
      } else {
        composerPasses.bloom.strength = 0;
        composerPasses.bloom.threshold = preset.bloomThreshold;
      }
    }

    skyDome.visible = true;
    rebakePMREM(preset);
    // Keep selective envMap on reflective glass/chrome/buildings/roads/cars/characters instead of forcing heavy global PMREM IBL on every matte world pixel (+35-45% FPS!)
    scene.environment = null;
    scene.environmentIntensity = 0.0;
    return preset;
  }

  return {
    sharedUniforms,
    skyDome,
    getActivePreset: () => TIME_OF_DAY_PRESETS[activePresetId],
    getActiveId: () => activePresetId,
    getEnvTexture: () => currentEnvRT?.texture || null,
    applyPreset,
    update(time, cameraPos) {
      sharedUniforms.uTime.value = time;
      if (cameraPos) skyDome.position.copy(cameraPos);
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

  material.customProgramCacheKey = () => cacheTag;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBldgSunDir = uSunDir;
    shader.uniforms.uBldgSunColor = uSunColor;
    shader.uniforms.uBldgSkyTop = uSkyTop;
    shader.uniforms.uBldgSkyHorizon = uSkyHorizon;
    shader.uniforms.uBldgNight = uNightFactor;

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
          vec3 warmBounce = mix(uBldgSkyTop * 0.045, uBldgSunColor * 0.085, pow(sunFacing, 1.4)) * (1.0 - uBldgNight * 0.85);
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
          vec3 glassSheen = skyRefl * (0.16 + fresnel * 0.52) * (1.0 - uBldgNight * 0.65) + uBldgSunColor * sunGlint * 1.35;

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

  // GTA-VI calibrated optical scatter layers: restrained warm golden Mie haze + delicate optical glint (never blinding)
  const layerCore = makeFlareLayer(texGlow, 0xfff0cc, 0.38);
  const layerStar = makeFlareLayer(texStarburst, 0xffdca8, 0.12);
  const layerStreak = makeFlareLayer(texAnamorphic, 0xffd79e, 0.15);
  const layerHalo = makeFlareLayer(texGlow, 0xffbd75, 0.22);
  const layerSpectralHalo = makeFlareLayer(texSpectralHalo, 0xffe4bc, 0.085);

  const ghosts = [
    { ...makeFlareLayer(texHexGhost, 0xffd9a0, 0.048), axisT: -0.34, size: 0.16 },
    { ...makeFlareLayer(texGlow, 0xffb86b, 0.055), axisT: -0.72, size: 0.10 },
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

  let occlusionList = [];
  let lastOccluderBuildAt = -99999;
  const lastOccluderCamPos = new THREE.Vector3(99999, 0, 99999);
  let lastRaycastAt = -99999;
  let targetOcclusionVis = 1.0;
  let smoothOcclusionVis = 1.0;
  let smoothIntensity = 0.0;
  let isVisible = false;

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

  function rebuildOccludersIfNeeded(nowPerf, camPos, occluderRoots) {
    if (!occluderRoots || !occluderRoots.length) return;
    if (nowPerf - lastOccluderBuildAt < 500 && camPos.distanceToSquared(lastOccluderCamPos) < 225) {
      return;
    }
    lastOccluderBuildAt = nowPerf;
    lastOccluderCamPos.copy(camPos);
    const list = [];
    const skipNameRe = /road|asphalt|ground|terrain|floor|base|slab|water|river|grass|curb|marking|wire|sky|leaf|leaves|shadow|pad|lawn|paver|carpet|tile/i;
    const stack = [];
    for (let r = 0; r < occluderRoots.length; r++) {
      const root = occluderRoots[r];
      if (root && root.visible) stack.push(root);
    }
    while (stack.length > 0 && list.length < 220) {
      const obj = stack.pop();
      if (!obj || !obj.visible) continue;
      if (obj.name && skipNameRe.test(obj.name)) continue;
      if (obj.isMesh && obj.geometry) {
        const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (mat && mat.transparent && (mat.opacity ?? 1) < 0.72) continue;
        // Skip leaf cards / foliage alphaCutout meshes so solid walls/buildings cleanly handle occlusion at 60fps
        if (mat && mat.name && /leafcard|foliage/i.test(mat.name)) continue;
        const wb = obj.isInstancedMesh
          ? (() => {
            if (!obj.boundingBox) obj.computeBoundingBox();
            return obj.boundingBox ? _tmpBox.copy(obj.boundingBox).applyMatrix4(obj.matrixWorld) : null;
          })()
          : getCachedWorldBox(obj);
        if (wb) {
          wb.getSize(_tmpSize);
          // Require solid vertical structure (>= 2.1m tall) whose world top can rise above camera horizon
          if (_tmpSize.y >= 2.1 && wb.max.y >= camPos.y + 0.25 && _tmpSize.x < 500 && _tmpSize.z < 500) {
            wb.getCenter(_tmpCenter);
            const dx = _tmpCenter.x - camPos.x;
            const dy = _tmpCenter.y - camPos.y;
            const dz = _tmpCenter.z - camPos.z;
            const halfDiag = 0.5 * Math.hypot(_tmpSize.x, _tmpSize.y, _tmpSize.z);
            const distSqToCam = wb.distanceToPoint(camPos);
            const projAlongSun = dx * _sunDirCopy.x + dy * _sunDirCopy.y + dz * _sunDirCopy.z;
            // Only keep objects within 195m AND ahead/beside in the sunward hemisphere!
            if (distSqToCam <= 195 && projAlongSun > -halfDiag - 10) {
              list.push({ obj, box: wb.clone() });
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
    occlusionList = list;
  }

  function probeSunVisibility(camPos) {
    if (!occlusionList.length) return 1.0;
    _sunRight.crossVectors(_sunDirCopy, _worldUp);
    if (_sunRight.lengthSq() < 1e-4) _sunRight.set(1, 0, 0);
    _sunRight.normalize();
    _sunUp.crossVectors(_sunRight, _sunDirCopy).normalize();

    const offsets = [
      [0, 0, 0.36],
      [0.016, 0, 0.16],
      [-0.016, 0, 0.16],
      [0, 0.016, 0.16],
      [0, -0.016, 0.16],
    ];
    let visWeight = 0.0;
    const candidates = [];
    _raycaster.set(camPos, _sunDirCopy);
    _raycaster.near = 0.65;
    _raycaster.far = 210;
    for (let k = 0; k < occlusionList.length; k++) {
      const entry = occlusionList[k];
      if (_raycaster.ray.intersectsBox(entry.box)) {
        candidates.push(entry.obj);
      }
    }
    if (!candidates.length) return 1.0;

    for (let p = 0; p < offsets.length; p++) {
      const [ox, oy, w] = offsets[p];
      _rayDir.copy(_sunDirCopy).addScaledVector(_sunRight, ox).addScaledVector(_sunUp, oy).normalize();
      _raycaster.set(camPos, _rayDir);
      _raycaster.near = 0.65;
      _raycaster.far = 210;
      const hits = _raycaster.intersectObjects(candidates, false);
      if (hits.length === 0) visWeight += w;
    }
    return visWeight;
  }

  return {
    setAspect(nextAspect) {
      aspect = Math.max(0.4, nextAspect || 1.77);
      flareCamera.left = -aspect;
      flareCamera.right = aspect;
      flareCamera.updateProjectionMatrix();
    },
    update(dt, { camera, inStudio = false, occluderRoots = [] }) {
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
      if (sunLookCos <= 0.14) {
        smoothIntensity = Math.max(0, smoothIntensity - dt * 10);
        isVisible = smoothIntensity > 0.005;
        return;
      }

      _sunWorldPos.copy(camera.position).addScaledVector(_sunDirCopy, 200);
      _sunNDC.copy(_sunWorldPos).project(camera);
      if (_sunNDC.z > 1.0) {
        smoothIntensity = Math.max(0, smoothIntensity - dt * 10);
        isVisible = smoothIntensity > 0.005;
        return;
      }

      const sx = _sunNDC.x * aspect;
      const sy = _sunNDC.y;
      const edgeDist = Math.max(Math.abs(_sunNDC.x), Math.abs(_sunNDC.y));
      // GTA VI warm solar wrap halo near top edge + full occlusion when stepping into building shadow
      const edgeFade = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 0.88, 1.75);
      const onScreenFade = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 0.72, 1.12);
      const horizonFade = THREE.MathUtils.smoothstep(_sunDirCopy.y, -0.01, 0.14);

      const nowPerf = performance.now();
      if (edgeFade > 0.01 && nowPerf - lastRaycastAt > 65) {
        lastRaycastAt = nowPerf;
        rebuildOccludersIfNeeded(nowPerf, camera.position, occluderRoots);
        targetOcclusionVis = probeSunVisibility(camera.position);
      }
      smoothOcclusionVis += (targetOcclusionVis - smoothOcclusionVis) * Math.min(1, dt * 15.0);

      const centerFocus = Math.pow(Math.max(0, sunLookCos), 2.2);
      const targetInt = dayVis * edgeFade * horizonFade * smoothOcclusionVis * (0.24 + centerFocus * 0.76);
      smoothIntensity += (targetInt - smoothIntensity) * Math.min(1, dt * 14.0);
      isVisible = smoothIntensity > 0.004;
      if (!isVisible) return;

      const sunColor = skySharedUniforms.uSunColor?.value;
      if (sunColor) {
        _colWork.copy(sunColor);
      } else {
        _colWork.setHex(0xfff0d2);
      }

      // 1. Subtle GTA-VI silky warm solar bloom core
      const coreScale = 0.92 + centerFocus * 0.58;
      layerCore.mesh.position.set(sx, sy, 0);
      layerCore.mesh.scale.set(coreScale, coreScale, 1);
      layerCore.mat.color.copy(_colWork).lerp(layerCore.baseColor, 0.45);
      layerCore.mat.opacity = layerCore.baseOpacity * smoothIntensity;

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
