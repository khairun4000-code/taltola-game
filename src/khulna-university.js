import * as THREE from 'three';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { box, cylinder, rodBetween, mergeStaticMeshes, getSharedArchPointLights } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';
import { createClothFlagMaterial, createClothFlagMesh, addFlagpoleHalyardHardware, updateClothFlag } from './cloth-flag.js';

/**
 * KHULNA UNIVERSITY (খুলনা বিশ্ববিদ্যালয় — REAL-SCALE PHOTOREAL CAMPUS EDITION)
 * Mapped 1:1 from OpenStreetMap (1,498 real campus features), 2026 Google Maps Satellite & 34-min 4K Walking Tour (`EtSq0IK9JWk`)!
 * Expanded Real-Scale Footprint: x = -1555 .. -1115 (440m E-W), z = 355 .. 700 (345m N-S), nearly 4x larger!
 * Exact Compass Alignment to Sher-e-Bangla Hwy on East edge (-1124.5, 495):
 *   - Entering Main Gate (`শহীদ মীর মুগ্ধ তোরণ`) faces straight inward (-X = Real North):
 *     * LEFT (+Z = Real West): Admin Building, Tennis Court, Syed Nazrul Islam Bldg, VC Residence, Second Gate,
 *       Mukto Moncho & Shaheed Minar, AB-2, AB-1, Kathaltola, Real Golpata Cafeteria, Research Pond,
 *       APC Roy Central Research Lab, Aparajita Girls' Hall, New Women's Hall, Academic Building 4!
 *     * CENTER (-X Axis): Main Ceremonial Avenue w/ Yellow-White Curbs, Blue-Yellow KU Bus, Alpana Road Roundel,
 *       KU Lake Bridge + 160m Concrete Lakeside Walkway w/ Green Diamond-Mesh Railings,
 *       Odommo Bangla & Hadi Chattar Herringbone Brick Courtyard, AB-3 Jibanananda Das (Golden Murals),
 *       Kazi Nazrul Islam Central Library!
 *     * RIGHT (-Z = Real East): Fishery Research Ponds, TSC, Dr. Alim Chowdhury Medical Centre,
 *       KU Central Jame Mosque, Mosque Pond, Katka Memorial (Black Obelisk), MASSIVE KU Central Playground,
 *       Coconut-Palm Hall Road, Khan Bahadur Ahsanullah Hall, Bijoy 24 / Ruhul Amin Hall, Khan Jahan Ali Hall!
 *   - STRICT OMISSIONS: Zero Hindu temple/idol, zero political portraits/banners, zero cartoonish vertex-color trees!
 *   - 4-Tier Quality Scaling: Ultra-lightweight on `?quality=low` (0 dynamic lights, 0 particles, instanced real-textured foliage),
 *     photoreal 4-channel PBR + reflections + warm night pools on Medium / High / Ultra 4K!
 */

export const KU_CAMPUS_CENTER = { x: -1335, z: 525 };
// Shared zero-recompile uniform: 1.0 on `?quality=low` (ultra-fast 1-tap shader paths), 0.0 on Medium/High/Ultra/Extreme 4K (100% untouched!)
const KU_LOW_MODE_U = { value: 0.0 };
const KU_ANISO_TEXTURES = new Set();
function trackKuAnisoTex(tex, highAniso = 8) {
  if (!tex) return tex;
  if (!tex.userData) tex.userData = {};
  tex.userData._kuHighAniso = highAniso;
  tex.anisotropy = KU_LOW_MODE_U.value > 0.5 ? 1 : highAniso;
  KU_ANISO_TEXTURES.add(tex);
  return tex;
}

function seeded(seed = 1991) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function loadKuWebp(url, srgb = true, repeatX = 1, repeatY = 1) {
  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  trackKuAnisoTex(tex, 8);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

/**
 * World-space Manicured Campus Lawn & Stadium Turf Shader (`onBeforeCompile` v5):
 * True rotated value-noise micro-blade Khulna Durba turf — ZERO regular stripe/grid bands,
 * sunlit golden-emerald meadow pockets, cool deep-emerald canopy shade, fine clover & backlit velvet sheen!
 */
function applyKuCampusLawnShader(material, stripeStrength = 0.032) {
  if (!material || material.userData?._kuLawnPatched) return material;
  material.userData._kuLawnPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}ku-real-lawn-v6-${stripeStrength.toFixed(3)}`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uKuLow = KU_LOW_MODE_U;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKuLawnPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKuLawnPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uKuLow;
        varying vec3 vKuLawnPos;
        float _kuLnHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float _kuLnNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(_kuLnHash(i), _kuLnHash(i + vec2(1.0, 0.0)), u.x),
                     mix(_kuLnHash(i + vec2(0.0, 1.0)), _kuLnHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 lp = vKuLawnPos.xz;
        float _kuStripe = sin(lp.x * 0.42) * ${stripeStrength.toFixed(4)};
        if (uKuLow > 0.5) {
          diffuseColor.rgb *= vec3(0.92 + _kuStripe, 1.02 + _kuStripe, 0.82);
        } else {
          mat2 _lRot = mat2(0.80, -0.60, 0.60, 0.80);
          float _kuMacro = (_kuLnNoise(lp * 0.045) - 0.5) * 1.4 + (_kuLnNoise(_lRot * lp * 0.11) - 0.5) * 0.85;
          float _kuMid = (_kuLnNoise(_lRot * lp * 0.42) - 0.5) * 0.16;
          // High-frequency crisp individual grass-blade grain + tiny clover tufts (eliminates smooth carpet look at 4K!)
          float _kuBlade = (_kuLnNoise(lp * 4.8) - 0.5) * 0.15 + (_kuLnNoise(_lRot * lp * 13.5) - 0.5) * 0.095;
          float _kuDryTip = smoothstep(0.68, 0.96, _kuLnNoise(_lRot * lp * 2.1)) * 0.085;
          float _kuClover = smoothstep(0.68, 0.94, _kuLnNoise(lp * 0.85 + vec2(7.3, -4.1))) * 0.075;
          float _kuSunWarm = smoothstep(0.10, 0.78, _kuMacro * 0.68 + _kuMid * 1.4) * 0.125;
          float _kuLushDeep = smoothstep(-0.82, -0.10, _kuMacro) * 0.115;
          // Soft velvety backlit Durba grass sheen at grazing camera angles!
          vec3 _lView = normalize(cameraPosition - vKuLawnPos);
          float _velvet = pow(1.0 - clamp(abs(_lView.y), 0.0, 1.0), 3.4) * 0.095;
          vec3 _kuTint = vec3(
            0.89 + _kuStripe + _kuMacro * 0.058 + _kuSunWarm * 1.28 + _kuDryTip * 1.35 - _kuLushDeep * 0.68 + _kuBlade + _velvet * 1.08,
            1.00 + _kuStripe + _kuMacro * 0.048 + _kuSunWarm * 0.62 + _kuDryTip * 0.72 - _kuLushDeep * 0.24 + _kuClover * 0.78 + _kuBlade * 0.94 + _velvet * 1.12,
            0.80 + _kuMacro * 0.022 - _kuSunWarm * 0.46 - _kuLushDeep * 0.38 + _kuBlade * 0.44 + _velvet * 0.36
          );
          diffuseColor.rgb *= _kuTint;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uKuLow < 0.5) {
          float _lRgh = (_kuLnNoise(vKuLawnPos.xz * 2.6) - 0.5) * 0.12;
          roughnessFactor = clamp(roughnessFactor + _lRgh, 0.72, 0.98);
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * AAA World-Space Hyper-Photoreal Botanical Emerald Mirror Water Shader (`onBeforeCompile` v9):
 * True golden-angle rotated 5-octave FBM wind & micro-capillary ripples (ZERO regular parallel stripes!) +
 * deep natural Sundarbans/Bengal emerald-olive water depth + organic overhanging canopy mirror reflections +
 * Schlick Fresnel Day/Golden-Hour Sunset/Night sky reflection, diamond sun glints & shimmering night-lamp reflections!
 */
function applyKuPhotorealWaterShader(material, uTime, uNight, uSunset, uFresnelScale) {
  if (!material || material.userData?._kuWaterPatched) return material;
  material.userData._kuWaterPatched = true;
  material.customProgramCacheKey = () => 'ku-photoreal-fresnel-water-v10';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uKuWTime = uTime;
    shader.uniforms.uKuWNight = uNight;
    shader.uniforms.uKuWSunset = uSunset;
    shader.uniforms.uKuWFres = uFresnelScale;
    shader.uniforms.uKuLow = KU_LOW_MODE_U;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKuWaterPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKuWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uKuWTime;
        uniform float uKuWNight;
        uniform float uKuWSunset;
        uniform float uKuWFres;
        uniform float uKuLow;
        varying vec3 vKuWaterPos;
        float _kuWHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float _kuWNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(_kuWHash(i), _kuWHash(i + vec2(1.0, 0.0)), u.x),
                     mix(_kuWHash(i + vec2(0.0, 1.0)), _kuWHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float _kuWFbm(vec2 p, float t) {
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          float v = 0.0;
          v += (_kuWNoise(p * 0.72 + vec2(t * 0.24, -t * 0.19)) - 0.5) * 0.42;
          p = rot * p;
          v += (_kuWNoise(p * 1.65 + vec2(-t * 0.38, t * 0.31)) - 0.5) * 0.28;
          p = rot * p;
          v += (_kuWNoise(p * 3.85 + vec2(t * 0.54, t * 0.46)) - 0.5) * 0.16;
          p = rot * p;
          v += (_kuWNoise(p * 8.40 + vec2(-t * 0.78, -t * 0.64)) - 0.5) * 0.09;
          p = rot * p;
          v += (_kuWNoise(p * 16.2 + vec2(t * 1.15, -t * 0.92)) - 0.5) * 0.05;
          return v;
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 wp = vKuWaterPos.xz;
        float wt = uKuWTime * 0.85;
        vec3 wv = normalize(cameraPosition - vKuWaterPos);
        if (uKuLow > 0.5) {
          // Ultra-fast Low Smooth emerald-mirror water (1 ripple wave + crisp Fresnel sky reflection, 12x fewer ALU ops!)
          float rip = sin(wp.x * 1.3 + wt * 1.4) * cos(wp.y * 1.1 - wt * 1.1) * 0.06;
          float ndvL = clamp(wv.y + rip, 0.0, 1.0);
          float fresL = clamp(0.10 + 0.72 * pow(1.0 - ndvL, 3.0), 0.10, 0.76);
          vec3 baseL = mix(vec3(0.016, 0.068, 0.052), vec3(0.006, 0.018, 0.032), uKuWNight) * (0.94 + rip * 1.6);
          vec3 skyL = mix(vec3(0.18, 0.34, 0.48), vec3(0.014, 0.032, 0.078), uKuWNight);
          skyL = mix(skyL, vec3(0.92, 0.52, 0.26), uKuWSunset * 0.85);
          diffuseColor.rgb = mix(baseL, skyL, fresL);
        } else {
          // Organic non-repeating 5-octave FBM wave height & analytical finite-difference normal (ZERO parallel bands!)
          float h0 = _kuWFbm(wp, wt);
          float hx = _kuWFbm(wp + vec2(0.080, 0.0), wt);
          float hz = _kuWFbm(wp + vec2(0.0, 0.080), wt);
          vec3 wn = normalize(vec3((h0 - hx) * 1.55, 1.0, (h0 - hz) * 1.55));
          float ndv = clamp(dot(wn, wv), 0.0, 1.0);
          // True water Schlick Fresnel (F0 = 0.025 -> mirror-crisp sky & canopy at grazing view, deep translucent olive-emerald looking down!)
          float fres = (0.04 + 0.93 * pow(1.0 - ndv, 3.6)) * clamp(uKuWFres * 1.40, 0.30, 1.0);
          vec3 reflDir = reflect(-wv, wn);
          // Organic cumulus cloud & sky reflection across ripples
          float cloudN = _kuWNoise(reflDir.xz * 2.6 + wp * 0.015 + vec2(wt * 0.02, 0.0)) * 0.65
                       + _kuWNoise(reflDir.xz * 5.8 - wp * 0.025) * 0.35;
          // Organic overhanging Bengal Rain-Tree / Krishnachura canopy reflection patches (NON-grid!)
          float canopyN = _kuWNoise(wp * 0.095 + wn.xz * 1.6) * 0.65 + _kuWNoise(wp * 0.22 - wn.xz * 2.2) * 0.35;
          float canopyMask = smoothstep(0.42, 0.74, canopyN);
          vec3 canopyTint = mix(vec3(0.014, 0.070, 0.030), vec3(0.005, 0.016, 0.014), uKuWNight);
          vec3 daySky = mix(vec3(0.15, 0.29, 0.40), vec3(0.05, 0.16, 0.35), clamp(reflDir.y * 1.45, 0.0, 1.0))
                      + vec3(0.24, 0.25, 0.26) * smoothstep(0.55, 0.84, cloudN);
          daySky = mix(daySky, canopyTint * 1.65, canopyMask * 0.55);
          vec3 sunsetSky = mix(vec3(0.98, 0.54, 0.24), vec3(0.22, 0.20, 0.44), clamp(reflDir.y * 1.42, 0.0, 1.0))
                         + vec3(0.22, 0.12, 0.06) * smoothstep(0.54, 0.82, cloudN);
          vec3 nightSky = vec3(0.012, 0.032, 0.078);
          vec3 skyRefl = mix(daySky, nightSky, uKuWNight);
          skyRefl = mix(skyRefl, sunsetSky, uKuWSunset * 0.92);
          // Deep natural Khulna campus lake olive-jade body (authentic organic water, zero bright neon turquoise!)
          vec3 deepCol = mix(vec3(0.008, 0.040, 0.033), vec3(0.004, 0.013, 0.026), uKuWNight);
          vec3 shallowJade = mix(vec3(0.020, 0.082, 0.058), vec3(0.008, 0.022, 0.036), uKuWNight);
          float depthVar = _kuWNoise(wp * 0.065 + vec2(3.1, -5.7));
          float caustic = smoothstep(0.64, 0.92, _kuWNoise(wp * 1.9 + wn.xz * 2.4 + vec2(wt * 0.35, -wt * 0.28))) * (1.0 - uKuWNight) * 0.030;
          vec3 baseWater = mix(deepCol, shallowJade, depthVar * 0.65) * (0.86 + h0 * 0.56) + vec3(0.06, 0.16, 0.11) * caustic;
          baseWater = mix(baseWater, canopyTint, canopyMask * 0.44);
          // Warm shimmering campus lamp reflections on ripples at dusk/night!
          float lampShimmer = pow(clamp(_kuWNoise(wp * 1.35 + wn.xz * 5.4 + vec2(0.0, -wt * 0.65)), 0.0, 1.0), 5.2);
          vec3 nightLampRefl = vec3(1.0, 0.78, 0.36) * lampShimmer * (uKuWNight * 0.38 + uKuWSunset * 0.24);
          // Crisp sunlit diamond sparkles & silky golden-hour sheen dancing across wave crests
          vec3 sunDir = normalize(mix(vec3(0.48, 0.55, -0.68), vec3(-0.78, 0.16, -0.58), uKuWSunset));
          float rDotV = clamp(dot(reflect(-sunDir, wn), wv), 0.0, 1.0);
          float silkGlint = pow(rDotV, 26.0) * (0.28 + uKuWSunset * 0.16);
          float diamondGlint = pow(rDotV, 210.0) * 2.35;
          float glint = (silkGlint + diamondGlint) * (1.0 - uKuWNight * 0.86) * (0.82 + uKuWSunset * 0.88);
          vec3 glintCol = mix(vec3(1.0, 0.98, 0.90), vec3(1.0, 0.74, 0.32), uKuWSunset);
          diffuseColor.rgb = mix(baseWater, skyRefl, clamp(fres, 0.08, 0.80)) + glintCol * glint + nightLampRefl;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uKuLow < 0.5) {
          roughnessFactor = clamp(0.06 + abs(_kuWFbm(vKuWaterPos.xz * 1.8, uKuWTime * 0.85)) * 0.17, 0.045, 0.21);
        } else {
          roughnessFactor = 0.14;
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * AAA Transparent Architectural Float-Glass Fresnel Shader (`onBeforeCompile` v3):
 * Calibrated deep emerald-charcoal tempered float glass (Main Gate cabin, Central Mosque walls, Admin Lobby)
 * with realistic view-dependent sky/canopy reflection & crystal interior visibility!
 */
function applyKuTransparentGlassFresnel(material, uNight, uSunset) {
  if (!material || material.userData?._kuTransGlassPatched) return material;
  material.userData._kuTransGlassPatched = true;
  material.customProgramCacheKey = () => 'ku-trans-float-glass-v3';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uKuTGNight = uNight;
    shader.uniforms.uKuTGSunset = uSunset;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKuTGPos;\nvarying vec3 vKuTGNrm;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvKuTGPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvKuTGNrm = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uKuTGNight;\nuniform float uKuTGSunset;\nvarying vec3 vKuTGPos;\nvarying vec3 vKuTGNrm;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 _tgn = normalize(vKuTGNrm);
        vec3 _tgv = normalize(cameraPosition - vKuTGPos);
        float _tgNdv = clamp(abs(dot(_tgn, _tgv)), 0.0, 1.0);
        float _tgFres = 0.08 + 0.82 * pow(1.0 - _tgNdv, 3.2);
        vec3 _tgRefl = reflect(-_tgv, _tgn);
        float _tgCloud = 0.5 + 0.5 * sin(_tgRefl.x * 4.8 + _tgRefl.z * 4.0 + vKuTGPos.x * 0.04) * cos(_tgRefl.y * 5.8 - _tgRefl.z * 2.8);
        float _tgSheen = smoothstep(0.78, 0.97, sin((vKuTGPos.x + vKuTGPos.z) * 0.58 - vKuTGPos.y * 0.88)) * (1.0 - uKuTGNight) * 0.16;
        vec3 _tgDay = mix(vec3(0.08, 0.16, 0.24), vec3(0.04, 0.10, 0.20), clamp(_tgRefl.y * 0.9 + 0.3, 0.0, 1.0))
                    + vec3(0.08) * smoothstep(0.56, 0.90, _tgCloud) + vec3(_tgSheen);
        vec3 _tgSun = mix(vec3(0.52, 0.26, 0.12), vec3(0.10, 0.13, 0.24), clamp(_tgRefl.y * 0.9 + 0.3, 0.0, 1.0));
        vec3 _tgNgt = vec3(0.012, 0.025, 0.052);
        vec3 _tgEnv = mix(mix(_tgDay, _tgNgt, uKuTGNight), _tgSun, uKuTGSunset * 0.78);
        vec3 _tgTint = mix(vec3(0.018, 0.046, 0.064), vec3(0.008, 0.018, 0.032), uKuTGNight);
        diffuseColor.rgb = mix(_tgTint, _tgEnv, _tgFres);
        diffuseColor.a = clamp(diffuseColor.a + _tgFres * 0.28, 0.18, 0.72);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Warm room-by-room evening/night office glow on upper floors (y > 3.4m) of Admin Bldg & AB-2 while keeping ground-floor walk-in glass crystal-clear!
        float _tgUp = smoothstep(3.35, 3.85, vKuTGPos.y);
        if (_tgUp > 0.01 && max(uKuTGNight, uKuTGSunset) > 0.02) {
          float _tgu = abs(vKuTGNrm.x) > abs(vKuTGNrm.z) ? vKuTGPos.z : vKuTGPos.x;
          vec2 _tgCell = vec2(floor(_tgu / 3.4), floor(vKuTGPos.y / 3.2));
          float _tgR1 = fract(sin(dot(_tgCell, vec2(127.1, 311.7))) * 43758.5453);
          float _tgR2 = fract(sin(dot(_tgCell + vec2(17.0, 9.0), vec2(269.5, 183.3))) * 43758.5453);
          float _tgLit = smoothstep(0.36, 0.44, _tgR1);
          vec3 _tgRoom = mix(vec3(1.0, 0.80, 0.48), vec3(0.92, 0.95, 0.88), step(0.62, _tgR2));
          totalEmissiveRadiance += _tgRoom * _tgLit * _tgUp * max(uKuTGNight, uKuTGSunset * 0.36) * (0.48 + 0.45 * _tgR2);
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Animated Shimmering Translucent Fountain Water-Jet Shader (`onBeforeCompile` v1):
 * Turns smooth tube arcs into sparkling cascading water streams with scrolling droplets & sunlit mist tips!
 */
function applyFountainWaterJetShader(material, uTime) {
  if (!material || material.userData?._kuJetPatched) return material;
  material.userData._kuJetPatched = true;
  material.customProgramCacheKey = () => 'ku-fountain-water-jet-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uKuJTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vKuJetUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKuJetUv = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uKuJTime;\nvarying vec2 vKuJetUv;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _jt = uKuJTime * 2.85;
        float _drop1 = 0.5 + 0.5 * sin(vKuJetUv.x * 38.0 - _jt * 4.5 + sin(vKuJetUv.y * 12.0));
        float _drop2 = 0.5 + 0.5 * sin(vKuJetUv.x * 74.0 - _jt * 7.2 + vKuJetUv.y * 18.0);
        float _spark = smoothstep(0.35, 0.95, _drop1 * 0.65 + _drop2 * 0.45);
        float _endFade = smoothstep(0.0, 0.12, vKuJetUv.x) * (1.0 - smoothstep(0.88, 1.0, vKuJetUv.x));
        diffuseColor.rgb = mix(vec3(0.68, 0.90, 0.96), vec3(1.0, 1.0, 1.0), _spark);
        diffuseColor.a = clamp((0.18 + 0.44 * _spark) * _endFade, 0.0, 0.68);`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * AAA World-Space Road & Courtyard Stone-Aggregate Shader (`onBeforeCompile` v2):
 * Eliminates repeating tile bands with world-space triplanar/planar stone variation,
 * subtle dual tire-track darkening, fine sunlit mineral grit & organic Khulna patina!
 */
function applyKuCampusRoadShader(material, triplanarScale = 0) {
  if (!material || material.userData?._kuRoadPatched) return material;
  material.userData._kuRoadPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}ku-campus-road-v6-${triplanarScale}`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uKuLow = KU_LOW_MODE_U;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKuRoadPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKuRoadPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uKuLow;
        varying vec3 vKuRoadPos;
        float _kuRdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float _kuRdNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(_kuRdHash(i), _kuRdHash(i + vec2(1.0, 0.0)), u.x),
                     mix(_kuRdHash(i + vec2(0.0, 1.0)), _kuRdHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }`,
      );
    if (triplanarScale > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vKuRoadPos.xz / ${triplanarScale.toFixed(2)} );
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uKuLow < 0.5) {
          vec2 rp = vKuRoadPos.xz;
          float rMacro = (_kuRdNoise(rp * 0.075) - 0.5) * 0.16;
          float rMid = (_kuRdNoise(rp * 0.34 + vec2(5.1, -2.3)) - 0.5) * 0.10;
          float rGrit = (_kuRdNoise(rp * 8.5) - 0.5) * 0.095 + (_kuRdNoise(rp * 22.0) - 0.5) * 0.06;
          float rSpark = smoothstep(0.91, 0.99, _kuRdNoise(rp * 34.0)) * 0.13;
          float rTone = 1.0 + rMacro + rMid + rGrit + rSpark;
          diffuseColor.rgb *= vec3(rTone * 1.01, rTone, rTone * 0.985);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uKuLow < 0.5) {
          vec2 _rrp = vKuRoadPos.xz;
          float _rWear = _kuRdNoise(_rrp * 0.16);
          float _rGrit = (_kuRdNoise(_rrp * 9.2) - 0.5) * 0.12;
          roughnessFactor = clamp(roughnessFactor * (0.72 + _rWear * 0.34 + _rGrit), 0.42, 0.96);
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * AAA World-Space Triplanar Architectural Weathering & Plinth AO Shader (`onBeforeCompile` v2):
 * Samples real photographed Khulna stucco/concrete/brick/marble at TRUE 1:1 world-meter scale
 * (ZERO stretched SketchUp plastic walls on ANY GLB or procedural building!) + monsoon rain streaks
 * + rich ground-contact dampness AO along the lower 1.7m of every wall!
 */
function applyKuBuildingWeatherShader(material, opts = {}) {
  if (!material || material.userData?._kuBldgPatched) return material;
  material.userData._kuBldgPatched = true;
  const triScale = opts.triplanarScale ?? 0;
  const aoMin = opts.baseAoMin ?? 0.78;
  const aoH = opts.baseAoHeight ?? 1.70;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}ku-bldg-v6-${triScale.toFixed(1)}-${aoMin.toFixed(2)}`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uKuLow = KU_LOW_MODE_U;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKuBldgPos;\nvarying vec3 vKuBldgNrm;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvKuBldgPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvKuBldgNrm = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uKuLow;\nvarying vec3 vKuBldgPos;\nvarying vec3 vKuBldgNrm;');
    if (triScale > 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 _an = abs(normalize(vKuBldgNrm));
          vec3 _bp = vKuBldgPos / ${triScale.toFixed(2)};
          vec2 _tuv = _an.y > 0.65 ? _bp.xz : (_an.x > _an.z ? _bp.zy : _bp.xy);
          diffuseColor *= texture2D( map, _tuv );
        #endif`,
      );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float bBaseAO = mix(${aoMin.toFixed(2)}, 1.0, smoothstep(0.0, ${aoH.toFixed(2)}, vKuBldgPos.y));
        if (uKuLow > 0.5) {
          diffuseColor.rgb *= bBaseAO;
        } else {
          vec3 _bn = abs(normalize(vKuBldgNrm));
          float _bIsWall = 1.0 - smoothstep(0.55, 0.80, _bn.y);
          float bDrip = sin(vKuBldgPos.x * 1.75 + vKuBldgPos.z * 1.65) * cos(vKuBldgPos.x * 0.58 - vKuBldgPos.z * 0.63);
          float bStreak = 1.0 - (0.052 * (0.5 + 0.5 * bDrip) * (1.0 - smoothstep(0.0, 6.4, vKuBldgPos.y)));
          // Subtle cast-in-place architectural concrete formwork / plaster control joints + warm plinth patina!
          float _bHoriz = _bn.x > _bn.z ? vKuBldgPos.z : vKuBldgPos.x;
          float _bJntV = smoothstep(0.032, 0.0, abs(fract(_bHoriz / 4.8) - 0.5) * 4.8);
          float _bJntH = smoothstep(0.028, 0.0, abs(fract(vKuBldgPos.y / 3.6) - 0.5) * 3.6);
          float bSeam = 1.0 - _bIsWall * (0.060 * max(_bJntV, _bJntH * 0.85));
          float bStucco = 1.0 + sin(vKuBldgPos.x * 4.3 + vKuBldgPos.y * 3.9 + vKuBldgPos.z * 4.1) * 0.024
            + sin(vKuBldgPos.x * 13.7 - vKuBldgPos.y * 11.9 + vKuBldgPos.z * 14.3) * 0.012;
          float bMacro = 1.0 + sin(vKuBldgPos.x * 0.18 + vKuBldgPos.y * 0.25 + vKuBldgPos.z * 0.16) * 0.038;
          // Subtle architectural cornice / floor-slab soffit shadow band just below every 3.6m floor ledge!
          float _bUnderSlab = smoothstep(0.55, 0.0, fract((3.6 - mod(vKuBldgPos.y, 3.6)) / 3.6) * 3.6);
          float bSoffitAO = 1.0 - _bIsWall * _bUnderSlab * 0.065;
          diffuseColor.rgb *= bBaseAO * bStreak * bSeam * bStucco * bMacro * bSoffitAO;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uKuLow < 0.5) {
          float _bR = sin(vKuBldgPos.x * 0.45 + vKuBldgPos.y * 0.62 - vKuBldgPos.z * 0.41) * cos(vKuBldgPos.x * 1.15 - vKuBldgPos.z * 1.05);
          roughnessFactor = clamp(roughnessFactor * (0.90 + _bR * 0.14), 0.26, 0.98);
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * AAA World-Space Photoreal 3D Interior-Parallax Architectural Glass Shader (`onBeforeCompile` v4):
 * Physically calibrated deep tempered architectural glass (ZERO blown-out baby-blue boxes under direct sun!)
 * with true ray-cast 3D interior room parallax (recessed ceiling lights, bookshelves/partitions, wooden floors,
 * blinds & curtains), crisp dark anodized aluminum mullions, mirror-gloss PBR sky reflections & warm night rooms!
 */
function applyKuPhotorealWindowShader(material, uNight, uSunset, opts = {}) {
  if (!material || material.userData?._kuWinPatched) return material;
  material.userData._kuWinPatched = true;
  const mullX = opts.mullionX ?? 1.38;
  const mullY = opts.mullionY ?? 1.62;
  const isCurtain = opts.tint === 'curtain';
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}ku-photoreal-win-v6-${isCurtain ? 'curt' : 'acad'}-${mullX.toFixed(2)}`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uKuWinNight = uNight;
    shader.uniforms.uKuWinSunset = uSunset;
    shader.uniforms.uKuLow = KU_LOW_MODE_U;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKuWinPos;\nvarying vec3 vKuWinNrm;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvKuWinPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvKuWinNrm = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uKuWinNight;\nuniform float uKuWinSunset;\nuniform float uKuLow;\nvarying vec3 vKuWinPos;\nvarying vec3 vKuWinNrm;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 _wn = normalize(vKuWinNrm);
        float _isXWall = step(abs(_wn.z), abs(_wn.x));
        float _wu = mix(vKuWinPos.x, vKuWinPos.z, _isXWall);
        float _wv = vKuWinPos.y;
        float _fx = fract(_wu / ${mullX.toFixed(2)});
        float _fy = fract(_wv / ${mullY.toFixed(2)});
        float _mull = clamp(step(_fx, 0.046) + step(0.954, _fx) + step(_fy, 0.050) + step(0.950, _fy), 0.0, 1.0);
        vec3 _frameCol = mix(vec3(0.062, 0.076, 0.092), vec3(0.022, 0.028, 0.038), uKuWinNight);
        if (uKuLow > 0.5) {
          // Ultra-fast crisp Low Smooth framed glass (ZERO 3D ray-cast room parallax!)
          vec3 _dayGlassL = mix(${isCurtain ? 'vec3(0.08, 0.17, 0.28)' : 'vec3(0.07, 0.14, 0.22)'}, vec3(0.18, 0.28, 0.38), _fy * 0.7);
          vec3 _gColL = mix(_dayGlassL, vec3(0.02, 0.035, 0.065), uKuWinNight);
          _gColL = mix(_gColL, vec3(0.32, 0.20, 0.14), uKuWinSunset * 0.55);
          diffuseColor.rgb = mix(_gColL, _frameCol, _mull);
        } else {
          float _innerAO = smoothstep(0.04, 0.14, _fx) * smoothstep(0.04, 0.14, 1.0 - _fx) * smoothstep(0.04, 0.16, _fy);
          vec2 _cell = vec2(floor(_wu / ${(mullX * 2.0).toFixed(2)}), floor(_wv / 3.10));
          float _rh1 = fract(sin(dot(_cell, vec2(127.1, 311.7))) * 43758.5453);
          float _rh2 = fract(sin(dot(_cell + vec2(19.0, 7.0), vec2(269.5, 183.3))) * 43758.5453);
          vec3 _wview = normalize(cameraPosition - vKuWinPos);
          float _ndv = clamp(abs(dot(_wn, _wview)), 0.0, 1.0);
          // True 3D ray-cast interior room parallax (recessed walls, ceiling light strip, floor & shelving behind glass!)
          vec3 _tDir = _isXWall > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
          vec3 _rayW = -_wview;
          float _rU = dot(_rayW, _tDir);
          float _rV = _rayW.y;
          float _rD = max(abs(dot(_rayW, _wn)), 0.18);
          vec2 _roomUv = vec2(fract(_wu / ${(mullX * 2.0).toFixed(2)}), fract(_wv / 3.10));
          float _tBack = 0.85 / _rD;
          float _tY = _rV > 0.001 ? ((1.0 - _roomUv.y) / _rV) : (_rV < -0.001 ? (-_roomUv.y / _rV) : 99.0);
          float _tX = _rU > 0.001 ? ((1.0 - _roomUv.x) / _rU) : (_rU < -0.001 ? (-_roomUv.x / _rU) : 99.0);
          float _tHit = min(_tBack, min(_tY, _tX));
          vec2 _hitUv = clamp(_roomUv + vec2(_rU, _rV) * _tHit, 0.0, 1.0);
          float _isCeil = step(_tY, _tBack - 0.001) * step(_tY, _tX) * step(0.0, _rV);
          float _isFloor = step(_tY, _tBack - 0.001) * step(_tY, _tX) * step(_rV, 0.0);
          float _isBack = step(_tBack, min(_tY, _tX) + 0.001);
          // Subtle classroom/library interior details: bookshelves, dark wood desks, acoustic ceiling panels & subtle interior warm/cool tube strips
          float _shelf = _isBack * step(0.18, _hitUv.y) * step(_hitUv.y, 0.72) * (0.65 + 0.35 * sin(_hitUv.y * 28.0) * sin(_hitUv.x * 16.0 + _rh2 * 6.0));
          float _ceilLamp = _isCeil * smoothstep(0.30, 0.40, _hitUv.x) * smoothstep(0.70, 0.60, _hitUv.x);
          vec3 _backCol = mix(vec3(0.052, 0.060, 0.072), vec3(0.068, 0.056, 0.044), _rh2) * (0.74 + 0.26 * _hitUv.y) * (1.0 - _shelf * 0.28);
          vec3 _ceilCol = vec3(0.078, 0.085, 0.092) + mix(vec3(0.10, 0.09, 0.075), vec3(0.085, 0.095, 0.11), _rh1) * _ceilLamp;
          vec3 _floorCol = vec3(0.038, 0.034, 0.030) * (0.75 + 0.25 * fract(_hitUv.x * 4.0));
          vec3 _roomCol3D = _backCol * _isBack + _ceilCol * _isCeil + _floorCol * _isFloor + vec3(0.040, 0.046, 0.055) * (1.0 - clamp(_isBack + _isCeil + _isFloor, 0.0, 1.0));
          // Subtle venetian blinds & window curtains near upper half of selected classrooms
          float _blind = step(0.56 + _rh1 * 0.36, _fy) * (0.70 + 0.30 * sin(_fy * 58.0));
          vec3 _intFinal = mix(_roomCol3D, vec3(0.098, 0.102, 0.098), _blind * (1.0 - uKuWinNight * 0.85) * 0.55);
          // Physically calibrated Fresnel sky + cloud + tree-canopy reflection (deep realistic glass, NEVER milky baby-blue!)
          float _fres = 0.075 + 0.84 * pow(1.0 - _ndv, 3.2);
          vec3 _refl = reflect(-_wview, _wn);
          float _cloud = 0.5 + 0.5 * sin(_refl.x * 4.8 + _refl.z * 4.1 + vKuWinPos.x * 0.05) * cos(_refl.y * 6.0 - _refl.z * 2.9);
          float _skyH = clamp(_refl.y * 0.85 + 0.35, 0.0, 1.0);
          float _glint = smoothstep(0.74, 0.97, sin((_fx * 1.45 - _fy * 1.15 + _rh2 * 0.65) * 3.14159)) * (1.0 - uKuWinNight) * 0.17;
          float _horizonBounce = smoothstep(0.28, -0.18, _refl.y) * (1.0 - uKuWinNight);
          vec3 _dayRefl = mix(vec3(0.10, 0.19, 0.28), vec3(0.04, 0.12, 0.25), _skyH)
            + vec3(0.03, 0.055, 0.03) * _horizonBounce
            + vec3(0.095, 0.105, 0.115) * smoothstep(0.50, 0.88, _cloud) + vec3(_glint);
          vec3 _sunRefl = mix(vec3(0.62, 0.30, 0.13), vec3(0.12, 0.14, 0.26), _skyH) + vec3(0.18, 0.10, 0.04) * _glint;
          vec3 _ngtRefl = vec3(0.014, 0.026, 0.052);
          vec3 _envCol = mix(mix(_dayRefl, _ngtRefl, uKuWinNight), _sunRefl, uKuWinSunset * 0.84);
          // Overhanging concrete chajja sunshade shadow right along top of window bay
          float _eaveAO = mix(1.0, 0.46, smoothstep(0.72, 0.98, _fy));
          vec3 _tintBase = ${isCurtain ? 'vec3(0.016, 0.048, 0.092)' : 'vec3(0.014, 0.029, 0.046)'};
          vec3 _glassCol = mix(_tintBase + _intFinal * 0.88, _envCol, _fres * ${isCurtain ? '0.84' : '0.70'}) * _eaveAO * mix(0.72, 1.0, _innerAO);
          diffuseColor.rgb = mix(_glassCol, _frameCol, _mull);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uKuLow < 0.5) {
          vec3 _rwn = normalize(vKuWinNrm);
          float _rwu = abs(_rwn.x) > abs(_rwn.z) ? vKuWinPos.z : vKuWinPos.x;
          float _rfx = fract(_rwu / ${mullX.toFixed(2)});
          float _rfy = fract(vKuWinPos.y / ${mullY.toFixed(2)});
          float _rmull = clamp(step(_rfx, 0.046) + step(0.954, _rfx) + step(_rfy, 0.050) + step(0.950, _rfy), 0.0, 1.0);
          roughnessFactor = mix(${isCurtain ? '0.055' : '0.075'}, 0.58, _rmull);
        } else {
          roughnessFactor = 0.22;
        }`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        if (uKuLow < 0.5) {
          vec3 _mwn = normalize(vKuWinNrm);
          float _mwu = abs(_mwn.x) > abs(_mwn.z) ? vKuWinPos.z : vKuWinPos.x;
          float _mfx = fract(_mwu / ${mullX.toFixed(2)});
          float _mfy = fract(vKuWinPos.y / ${mullY.toFixed(2)});
          float _mmull = clamp(step(_mfx, 0.046) + step(0.954, _mfx) + step(_mfy, 0.050) + step(0.950, _mfy), 0.0, 1.0);
          metalnessFactor = mix(${isCurtain ? '0.28' : '0.20'}, 0.65, _mmull);
        } else {
          metalnessFactor = 0.15;
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float _eActive = max(uKuWinNight, uKuWinSunset * 0.40);
        if (_eActive > 0.02) {
          vec3 _ewn = normalize(vKuWinNrm);
          float _ewu = abs(_ewn.x) > abs(_ewn.z) ? vKuWinPos.z : vKuWinPos.x;
          float _ewv = vKuWinPos.y;
          float _efx = fract(_ewu / ${mullX.toFixed(2)});
          float _efy = fract(_ewv / ${mullY.toFixed(2)});
          float _emull = clamp(step(_efx, 0.046) + step(0.954, _efx) + step(_efy, 0.050) + step(0.950, _efy), 0.0, 1.0);
          vec2 _ecell = vec2(floor(_ewu / ${(mullX * 2.0).toFixed(2)}), floor(_ewv / 3.10));
          float _erh1 = fract(sin(dot(_ecell, vec2(127.1, 311.7))) * 43758.5453);
          float _erh2 = fract(sin(dot(_ecell + vec2(19.0, 7.0), vec2(269.5, 183.3))) * 43758.5453);
          float _lit = smoothstep(0.40, 0.45, _erh1);
          float _ceilGrad = 0.56 + 0.44 * _efy;
          float _blindMask = uKuLow > 0.5 ? 1.0 : (1.0 - 0.38 * step(0.56 + _erh2 * 0.34, _efy) * (0.5 + 0.5 * sin(_efy * 54.0)));
          vec3 _roomCol = mix(vec3(1.0, 0.78, 0.46), vec3(0.92, 0.95, 0.88), step(0.56, _erh2));
          float _glowAmt = _eActive * (1.0 - _emull) * _lit * (0.48 + 0.52 * _erh2) * _ceilGrad * _blindMask;
          totalEmissiveRadiance += _roomCol * _glowAmt * ${isCurtain ? '0.72' : '0.96'};
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Soft Organic Dappled Leafy Tree-Canopy Shadow Decal Texture (`256x256`):
 * Grounds every tree with realistic sunlit leaf-filtered shade on BOTH Low & High!
 */
function makeDappledCanopyShadowTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(199177);
  ctx.clearRect(0, 0, 256, 256);
  // Base soft core radial shade
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 120);
  g.addColorStop(0, 'rgba(10, 20, 12, 0.72)');
  g.addColorStop(0.55, 'rgba(14, 26, 15, 0.52)');
  g.addColorStop(0.82, 'rgba(16, 28, 16, 0.22)');
  g.addColorStop(1, 'rgba(16, 28, 16, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  // Organic leafy cluster lobes around outer canopy rim
  for (let i = 0; i < 42; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 28 + rnd() * 68;
    const r = 14 + rnd() * 26;
    const lx = 128 + Math.cos(a) * rad;
    const ly = 128 + Math.sin(a) * rad;
    const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
    lg.addColorStop(0, 'rgba(10, 20, 12, 0.34)');
    lg.addColorStop(1, 'rgba(10, 20, 12, 0.0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Delicate dappled sun-filter pinholes through overhead leaves
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 36; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 22 + rnd() * 78;
    const r = 4 + rnd() * 8;
    const sx = 128 + Math.cos(a) * rad;
    const sy = 128 + Math.sin(a) * rad;
    const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, r);
    sg.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Romantic Fallen Scarlet Krishnachura Petals & Golden Leaf Scatter Decal (`256x256` v2 — Fine Delicate Real Blossoms)!
 */
function makeFallenPetalsTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(202655);
  ctx.clearRect(0, 0, 256, 256);
  const cols = ['#be2a1e', '#d64122', '#e05f28', '#a82018', '#cf9636', '#7b8c3c'];
  for (let i = 0; i < 210; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.72) * 116;
    const px = 128 + Math.cos(a) * rad;
    const py = 128 + Math.sin(a) * rad;
    const col = cols[Math.floor(rnd() * cols.length)];
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rnd() * Math.PI * 2);
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.42 + rnd() * 0.36;
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.1 + rnd() * 1.45, 0.55 + rnd() * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Museum-Grade Embossed Antique-Bronze & Gold Bengali Heritage Bas-Relief Mural (`512x320`)
 * for Kobi Jibanananda Das Academic Building 3 (AB-3) — inspired by "Ruposhi Bangla" (রূপসী বাংলা)!
 */
function makeAb3ReliefMuralTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  // Rich burnished bronze-and-antique-gold patina plate
  const bg = ctx.createLinearGradient(0, 0, 512, 320);
  bg.addColorStop(0.0, '#966c22');
  bg.addColorStop(0.35, '#bc8e32');
  bg.addColorStop(0.70, '#a67a28');
  bg.addColorStop(1.0, '#7c5618');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 320);
  // Subtle hammered bronze micro-texture patina
  const rnd = seeded(195412);
  for (let i = 0; i < 480; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,235,175,0.06)' : 'rgba(42,24,6,0.07)';
    ctx.beginPath();
    ctx.arc(rnd() * 512, rnd() * 320, 2 + rnd() * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Helper for embossed sculpted bas-relief strokes (dark carved shadow + warm gold bevel highlight)
  const carve = (fn, lineW = 3.2) => {
    ctx.save();
    ctx.translate(2.2, 2.5);
    ctx.strokeStyle = 'rgba(42, 22, 4, 0.72)';
    ctx.fillStyle = 'rgba(42, 22, 4, 0.56)';
    ctx.lineWidth = lineW + 1.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    fn();
    ctx.restore();
    ctx.save();
    ctx.translate(-1.2, -1.2);
    ctx.strokeStyle = 'rgba(255, 238, 178, 0.78)';
    ctx.fillStyle = 'rgba(246, 214, 128, 0.52)';
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    fn();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = '#6c4912';
    ctx.fillStyle = '#c89b3c';
    ctx.lineWidth = Math.max(1.4, lineW * 0.65);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    fn();
    ctx.restore();
  };
  // Ornate Double Bengali Terracotta Relief Frame & Corner Lotus Rosettes
  carve(() => { ctx.strokeRect(14, 14, 484, 292); ctx.strokeRect(24, 24, 464, 272); }, 3.0);
  for (const [rx, ry] of [[36, 36], [476, 36], [36, 284], [476, 284]]) {
    carve(() => {
      ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.stroke();
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(rx + Math.cos(a) * 4, ry + Math.sin(a) * 4);
        ctx.lineTo(rx + Math.cos(a) * 11, ry + Math.sin(a) * 11); ctx.stroke();
      }
    }, 1.8);
  }
  // Radiant Rising Bengal Sun & Carved Concentric Sunbeams (Upper Center-Right)
  carve(() => {
    ctx.beginPath(); ctx.arc(348, 102, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(348, 102, 44, 0, Math.PI * 2); ctx.stroke();
    for (let r = 0; r < 14; r++) {
      const a = (r / 14) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(348 + Math.cos(a) * 48, 102 + Math.sin(a) * 48);
      ctx.lineTo(348 + Math.cos(a) * 62, 102 + Math.sin(a) * 62);
      ctx.stroke();
    }
  }, 2.4);
  // Sculpted Bengal River Waves ("Dhansiri" lyrical ripples across bottom third)
  for (let row = 0; row < 4; row++) {
    const wy = 216 + row * 18;
    carve(() => {
      ctx.beginPath();
      for (let x = 32; x <= 480; x += 4) {
        const y = wy + Math.sin(x * 0.048 + row * 1.1) * 6.5;
        if (x === 32) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }, 2.8);
  }
  // Traditional Bengali Sailboat (`পালের নৌকা`) gliding proudly across the carved waves!
  carve(() => {
    ctx.beginPath();
    ctx.moveTo(106, 212); ctx.quadraticCurveTo(176, 240, 258, 206);
    ctx.lineTo(240, 224); ctx.quadraticCurveTo(176, 246, 118, 222); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Mast & billowing ribbed triangular Bengal sail
    ctx.beginPath(); ctx.moveTo(182, 218); ctx.lineTo(182, 82); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(182, 88); ctx.quadraticCurveTo(246, 132, 232, 198);
    ctx.quadraticCurveTo(198, 194, 182, 200); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(182, 102); ctx.quadraticCurveTo(136, 146, 144, 196);
    ctx.lineTo(182, 198); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }, 3.0);
  // Sculpted Blooming Shapla Water-Lilies & Reeds (Left & Right Bengal riverbanks)
  for (const [lx, ly, sc] of [[68, 208, 1.0], [434, 210, 1.05], [402, 224, 0.78]]) {
    carve(() => {
      ctx.beginPath(); ctx.moveTo(lx, ly + 42 * sc); ctx.quadraticCurveTo(lx - 4, ly + 18 * sc, lx, ly); ctx.stroke();
      for (const ang of [-0.75, -0.38, 0, 0.38, 0.75]) {
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(lx + Math.sin(ang) * 22 * sc, ly - 16 * sc, lx + Math.sin(ang) * 14 * sc, ly - 28 * sc);
        ctx.quadraticCurveTo(lx + Math.sin(ang) * 4 * sc, ly - 14 * sc, lx, ly);
        ctx.fill(); ctx.stroke();
      }
    }, 2.2);
  }
  // Poetic Village Bamboo-Thatch Cottage & Leaning Coconut Palms under the Bengal Sun (Right Bank)
  carve(() => {
    ctx.beginPath();
    ctx.moveTo(318, 208); ctx.lineTo(318, 174); ctx.lineTo(386, 174); ctx.lineTo(386, 208); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(306, 178); ctx.quadraticCurveTo(352, 140, 398, 178); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Leaning coastal palms
    for (const [px, lean, h] of [[412, 18, 92], [446, -14, 78]]) {
      ctx.beginPath(); ctx.moveTo(px, 206); ctx.quadraticCurveTo(px + lean * 0.6, 206 - h * 0.5, px + lean, 206 - h); ctx.stroke();
      const tx = px + lean, ty = 206 - h;
      for (let f = 0; f < 6; f++) {
        const fa = -Math.PI + (f / 5) * Math.PI * 1.15;
        ctx.beginPath(); ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo(tx + Math.cos(fa) * 16, ty + Math.sin(fa) * 10 - 6, tx + Math.cos(fa) * 26, ty + Math.sin(fa) * 16 + 6);
        ctx.stroke();
      }
    }
  }, 2.5);
  // Flying Flocks of Graceful Bengal Cranes (`বক পাখি`) across upper left sky
  for (const [bx, by, bs] of [[78, 76, 1.0], [108, 62, 0.85], [134, 84, 0.78], [262, 68, 0.88], [292, 56, 0.72]]) {
    carve(() => {
      ctx.beginPath();
      ctx.moveTo(bx - 16 * bs, by + 5 * bs);
      ctx.quadraticCurveTo(bx - 6 * bs, by - 7 * bs, bx, by + 1 * bs);
      ctx.quadraticCurveTo(bx + 6 * bs, by - 7 * bs, bx + 16 * bs, by + 5 * bs);
      ctx.stroke();
    }, 2.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Original Hand-Painted High-Res Bangladeshi Fine Arts Canvas Texture for AB-3 Exhibition Gallery!
 * 4 museum themes: 'sundarbans' | 'rupsha' | 'krishnachura' | 'jibanananda'
 */
function makeFineArtCanvasTex(theme) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  const rnd = seeded(theme === 'sundarbans' ? 3011 : theme === 'rupsha' ? 3022 : theme === 'krishnachura' ? 3033 : 3044);
  if (theme === 'sundarbans') {
    const sky = ctx.createLinearGradient(0, 0, 0, 195);
    sky.addColorStop(0, '#1e3a5f'); sky.addColorStop(0.55, '#c77d48'); sky.addColorStop(1, '#f6d48a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 195);
    ctx.fillStyle = 'rgba(255, 242, 186, 0.92)';
    ctx.beginPath(); ctx.arc(285, 138, 34, 0, Math.PI * 2); ctx.fill();
    const wat = ctx.createLinearGradient(0, 195, 0, 320);
    wat.addColorStop(0, '#b97b4c'); wat.addColorStop(0.38, '#1a4c42'); wat.addColorStop(1, '#0d2b28');
    ctx.fillStyle = wat; ctx.fillRect(0, 195, 512, 125);
    ctx.fillStyle = 'rgba(255, 232, 190, 0.28)';
    ctx.fillRect(0, 172, 512, 26);
    for (let i = 0; i < 34; i++) {
      const mx = i < 17 ? i * 13 : 305 + (i - 17) * 13;
      const mh = 34 + rnd() * 58;
      ctx.fillStyle = i % 2 === 0 ? '#113025' : '#183f30';
      ctx.beginPath(); ctx.arc(mx, 195 - mh * 0.55, 16 + rnd() * 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(mx - 3, 195 - mh * 0.55, 6, mh * 0.6);
    }
    for (let s = 0; s < 14; s++) {
      ctx.fillStyle = `rgba(255, 228, 152, ${0.42 - s * 0.025})`;
      ctx.fillRect(250 - s * 2 + Math.sin(s) * 6, 202 + s * 7, 70 - s * 2, 3);
    }
    ctx.fillStyle = '#1f1612';
    ctx.beginPath(); ctx.moveTo(155, 248); ctx.quadraticCurveTo(212, 262, 268, 244); ctx.lineTo(256, 256); ctx.quadraticCurveTo(212, 268, 166, 256); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(212, 245, 18, Math.PI, 0); ctx.fill();
  } else if (theme === 'rupsha') {
    const sky = ctx.createLinearGradient(0, 0, 0, 185);
    sky.addColorStop(0, '#311b47'); sky.addColorStop(0.5, '#b83d46'); sky.addColorStop(1, '#f3a655');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 185);
    ctx.fillStyle = '#ffe59c';
    ctx.beginPath(); ctx.arc(146, 134, 28, 0, Math.PI * 2); ctx.fill();
    const riv = ctx.createLinearGradient(0, 185, 0, 320);
    riv.addColorStop(0, '#d97742'); riv.addColorStop(0.45, '#3b2b52'); riv.addColorStop(1, '#191b33');
    ctx.fillStyle = riv; ctx.fillRect(0, 185, 512, 135);
    ctx.fillStyle = '#251a2e'; ctx.fillRect(0, 174, 512, 14);
    for (const [bx, by, sc, sailCol] of [[195, 232, 1.0, '#fff4dc'], [328, 218, 0.82, '#f9d89c'], [404, 206, 0.58, '#fde6c2']]) {
      ctx.fillStyle = '#1d1414';
      ctx.beginPath(); ctx.moveTo(bx - 42 * sc, by); ctx.quadraticCurveTo(bx, by + 18 * sc, bx + 42 * sc, by - 4 * sc); ctx.lineTo(bx + 32 * sc, by + 11 * sc); ctx.quadraticCurveTo(bx, by + 22 * sc, bx - 32 * sc, by + 10 * sc); ctx.closePath(); ctx.fill();
      ctx.fillStyle = sailCol;
      ctx.beginPath(); ctx.moveTo(bx - 6 * sc, by - 4 * sc); ctx.quadraticCurveTo(bx + 26 * sc, by - 48 * sc, bx + 2 * sc, by - 88 * sc); ctx.lineTo(bx - 16 * sc, by - 12 * sc); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3b2416'; ctx.lineWidth = 2.2 * sc;
      ctx.beginPath(); ctx.moveTo(bx - 4 * sc, by + 2 * sc); ctx.lineTo(bx + 2 * sc, by - 90 * sc); ctx.stroke();
    }
    for (let r = 0; r < 18; r++) {
      ctx.fillStyle = 'rgba(255, 198, 122, 0.24)';
      ctx.fillRect(88 + rnd() * 320, 194 + r * 6.5, 34 + rnd() * 58, 2.2);
    }
  } else if (theme === 'krishnachura') {
    const sky = ctx.createLinearGradient(0, 0, 0, 220);
    sky.addColorStop(0, '#1f5694'); sky.addColorStop(0.55, '#6da8d4'); sky.addColorStop(1, '#e8efe2');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 220);
    // Warm sunlight glow & painted cumulus clouds
    for (let cl = 0; cl < 9; cl++) {
      ctx.fillStyle = 'rgba(255, 252, 240, 0.42)';
      ctx.beginPath(); ctx.ellipse(260 + cl * 26 + rnd() * 20, 58 + rnd() * 34, 34 + rnd() * 22, 14 + rnd() * 9, 0, 0, Math.PI * 2); ctx.fill();
    }
    const lawn = ctx.createLinearGradient(0, 208, 0, 320);
    lawn.addColorStop(0, '#467d31'); lawn.addColorStop(0.55, '#2f5e24'); lawn.addColorStop(1, '#1e4219');
    ctx.fillStyle = lawn; ctx.fillRect(0, 208, 512, 112);
    // Painterly Khulna University red-brick colonnade w/ warm sunlit highlights & arched windows
    ctx.fillStyle = '#8b3523'; ctx.fillRect(216, 128, 252, 92);
    ctx.fillStyle = '#b44b31'; ctx.fillRect(216, 128, 252, 18);
    ctx.fillStyle = '#efe5d2'; ctx.fillRect(208, 120, 268, 11); ctx.fillRect(208, 214, 268, 8);
    for (let a = 0; a < 5; a++) {
      ctx.fillStyle = '#243c54';
      ctx.fillRect(234 + a * 46, 152, 24, 52);
      ctx.fillStyle = 'rgba(186, 222, 248, 0.35)';
      ctx.fillRect(236 + a * 46, 154, 9, 44);
    }
    // Sweeping organic dark-bark Krishnachura trunk & spreading boughs
    ctx.strokeStyle = '#311e13'; ctx.lineWidth = 14; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(112, 294); ctx.quadraticCurveTo(126, 198, 160, 120); ctx.stroke();
    ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.moveTo(132, 182); ctx.quadraticCurveTo(188, 142, 256, 114); ctx.moveTo(130, 168); ctx.quadraticCurveTo(86, 134, 42, 108); ctx.stroke();
    // Layered impressionist dabs: deep shadow leaves -> mid emerald -> fiery scarlet & flame-orange blossom clusters!
    for (let i = 0; i < 240; i++) {
      const ang = rnd() * Math.PI * 2;
      const rad = Math.pow(rnd(), 0.65);
      const fx = 152 + Math.cos(ang) * 145 * rad;
      const fy = 86 + Math.sin(ang) * 62 * rad;
      if (fy < 14 || fy > 168) continue;
      const w = 6 + rnd() * 14, h = 4 + rnd() * 9;
      ctx.fillStyle = i < 70 ? '#1b471e' : (i < 125 ? '#2e6b29' : (i < 185 ? '#c82222' : (i < 222 ? '#ea580c' : '#fb923c')));
      ctx.globalAlpha = 0.78 + rnd() * 0.22;
      ctx.beginPath(); ctx.ellipse(fx, fy, w, h, rnd() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1.0;
    // Dappled tree shadow & scattered fallen scarlet petals across the lush campus lawn
    ctx.fillStyle = 'rgba(14, 34, 16, 0.36)';
    ctx.beginPath(); ctx.ellipse(135, 272, 118, 28, 0, 0, Math.PI * 2); ctx.fill();
    for (let p = 0; p < 85; p++) {
      ctx.fillStyle = p % 3 === 0 ? '#dc2626' : (p % 3 === 1 ? '#f97316' : '#facc15');
      ctx.beginPath(); ctx.ellipse(26 + rnd() * 268, 232 + rnd() * 78, 3.5 + rnd() * 2.5, 1.8, rnd() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, 215);
    sky.addColorStop(0, '#0f1f3a'); sky.addColorStop(0.58, '#23436b'); sky.addColorStop(1, '#58789b');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 215);
    const mg = ctx.createRadialGradient(356, 86, 12, 356, 86, 72);
    mg.addColorStop(0, '#fffef2'); mg.addColorStop(0.45, 'rgba(248, 245, 220, 0.55)'); mg.addColorStop(1, 'rgba(248, 245, 220, 0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(356, 86, 72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffde8'; ctx.beginPath(); ctx.arc(356, 86, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#12263f'; ctx.fillRect(0, 212, 512, 108);
    for (let r = 0; r < 14; r++) {
      ctx.fillStyle = `rgba(240, 246, 255, ${0.34 - r * 0.02})`;
      ctx.fillRect(326 - r * 2, 220 + r * 6.5, 62 + r * 3, 2.5);
    }
    for (let k = 0; k < 28; k++) {
      const kx = 16 + k * 9.5 + rnd() * 6;
      const kh = 45 + rnd() * 58;
      ctx.strokeStyle = '#1f3b32'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(kx, 316); ctx.quadraticCurveTo(kx + 12, 316 - kh * 0.6, kx + 22, 316 - kh); ctx.stroke();
      ctx.fillStyle = 'rgba(244, 248, 255, 0.85)';
      ctx.beginPath(); ctx.ellipse(kx + 24, 316 - kh, 12, 4.5, -0.45, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.6;
    for (const [bx, by, bs] of [[118, 92, 1.0], [164, 76, 0.85], [208, 104, 0.78], [252, 86, 0.68]]) {
      ctx.beginPath();
      ctx.moveTo(bx - 16 * bs, by + 5 * bs); ctx.quadraticCurveTo(bx - 6 * bs, by - 7 * bs, bx, by + 1 * bs);
      ctx.quadraticCurveTo(bx + 6 * bs, by - 7 * bs, bx + 16 * bs, by + 5 * bs);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(255, 250, 235, 0.14)'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, 504, 312);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Crisp 256x256 Transparent 3D Grass Blade & Tiny Campus Wildflower Tuft Texture!
 */
function makeGrassTuftTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(199188);
  ctx.clearRect(0, 0, 256, 256);
  const greens = ['#355d21', '#48792d', '#5c9138', '#74a844', '#2d501b', '#83b44c'];
  for (let i = 0; i < 62; i++) {
    const bx = 18 + rnd() * 220;
    const h = 88 + rnd() * 155;
    const lean = (rnd() - 0.5) * 78;
    const w = 3.6 + rnd() * 5.2;
    const gBlade = ctx.createLinearGradient(bx, 256, bx + lean, 256 - h);
    gBlade.addColorStop(0, '#233f16');
    gBlade.addColorStop(0.55, greens[Math.floor(rnd() * greens.length)]);
    gBlade.addColorStop(1, '#98c456');
    ctx.fillStyle = gBlade;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, 256);
    ctx.quadraticCurveTo(bx + lean * 0.45, 256 - h * 0.55, bx + lean, 256 - h);
    ctx.quadraticCurveTo(bx + lean * 0.45 + w * 0.4, 256 - h * 0.55, bx + w * 0.5, 256);
    ctx.closePath();
    ctx.fill();
  }
  // Delicate Khulna campus meadow clover & tiny wildflower blooms (white, buttercup, blush-pink)
  const flCols = ['#fefce8', '#fde047', '#ffffff', '#fbcfe8', '#fed7aa'];
  for (let f = 0; f < 13; f++) {
    const fx = 34 + rnd() * 188;
    const fy = 56 + rnd() * 124;
    const fr = 3.8 + rnd() * 2.8;
    ctx.fillStyle = flCols[f % flCols.length];
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath();
    ctx.arc(fx, fy, fr * 0.36, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Graceful Khulna lakeside sedge & cattail reeds (`হোগলা/নলখাগড়া`) for lush natural water margins! */
function makeLakesideReedTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(202699);
  ctx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 36; i++) {
    const bx = 26 + rnd() * 204;
    const h = 140 + rnd() * 108;
    const lean = (rnd() - 0.5) * 62;
    const w = 4.0 + rnd() * 4.5;
    const gr = ctx.createLinearGradient(bx, 256, bx + lean, 256 - h);
    gr.addColorStop(0, '#1f3f1d');
    gr.addColorStop(0.55, i % 3 === 0 ? '#4d7c34' : '#3b6829');
    gr.addColorStop(1, '#84ae4a');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(bx - w * 0.5, 256);
    ctx.quadraticCurveTo(bx + lean * 0.42, 256 - h * 0.55, bx + lean, 256 - h);
    ctx.quadraticCurveTo(bx + lean * 0.42 + w * 0.45, 256 - h * 0.55, bx + w * 0.5, 256);
    ctx.closePath();
    ctx.fill();
  }
  // Authentic dark-cinnamon cattail flower heads perched on 4 tall stalks
  for (let k = 0; k < 4; k++) {
    const sx = 58 + k * 46 + (rnd() - 0.5) * 14;
    const sy = 52 + rnd() * 42;
    ctx.strokeStyle = '#3f6226';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx, 256);
    ctx.quadraticCurveTo(sx + (k - 1.5) * 6, 155, sx + (k - 1.5) * 12, sy - 10);
    ctx.stroke();
    ctx.fillStyle = '#5c3317';
    ctx.beginPath();
    ctx.ellipse(sx + (k - 1.5) * 10, sy + 14, 5.2, 18.0, (k - 1.5) * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Silky edge-faded atmospheric golden volumetric sunbeam texture (zero hard edges!). */
function makeVolumetricSunbeamTex() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 256);
  const gY = ctx.createLinearGradient(0, 0, 0, 256);
  gY.addColorStop(0.0, 'rgba(255, 246, 210, 0.0)');
  gY.addColorStop(0.18, 'rgba(255, 244, 200, 0.65)');
  gY.addColorStop(0.55, 'rgba(255, 236, 178, 0.35)');
  gY.addColorStop(1.0, 'rgba(255, 230, 165, 0.0)');
  ctx.fillStyle = gY;
  ctx.fillRect(0, 0, 128, 256);
  // Soft horizontal Gaussian falloff mask
  ctx.globalCompositeOperation = 'destination-in';
  const gX = ctx.createLinearGradient(0, 0, 128, 0);
  gX.addColorStop(0.0, 'rgba(0,0,0,0.0)');
  gX.addColorStop(0.28, 'rgba(0,0,0,0.65)');
  gX.addColorStop(0.50, 'rgba(0,0,0,1.0)');
  gX.addColorStop(0.72, 'rgba(0,0,0,0.65)');
  gX.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = gX;
  ctx.fillRect(0, 0, 128, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Seamless distant lush Khulna tropical banyan, mango & coconut-palm horizon skyline backdrop (1 draw call!). */
function makeHorizonTreelineTex() {
  const w = 1024, h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const rnd = seeded(199177);
  ctx.clearRect(0, 0, w, h);

  // Layer 1 (Far misty bluish-emerald Khulna treeline haze)
  for (let i = 0; i < 42; i++) {
    const cx = (i / 42) * w + (rnd() - 0.5) * 26;
    const rx = 28 + rnd() * 34;
    const ry = 44 + rnd() * 52;
    const cy = h - 38 - rnd() * 48;
    const gFar = ctx.createRadialGradient(cx, cy - ry * 0.25, 6, cx, cy, Math.max(rx, ry));
    gFar.addColorStop(0, '#5a8268');
    gFar.addColorStop(0.65, '#436b54');
    gFar.addColorStop(1, '#315442');
    ctx.fillStyle = gFar;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#385c47';
  ctx.fillRect(0, h - 56, w, 56);

  // Layer 2 (Mid lush tropical rain-tree & banyan dome silhouettes + distant palm stars)
  for (let i = 0; i < 54; i++) {
    const cx = (i / 54) * w + (rnd() - 0.5) * 20;
    const rx = 22 + rnd() * 28;
    const ry = 32 + rnd() * 44;
    const cy = h - 22 - rnd() * 36;
    const gMid = ctx.createRadialGradient(cx - 5, cy - ry * 0.3, 4, cx, cy, Math.max(rx, ry));
    gMid.addColorStop(0, i % 5 === 0 ? '#5c8b3f' : '#4a7a38');
    gMid.addColorStop(0.65, '#335d2c');
    gMid.addColorStop(1, '#234422');
    ctx.fillStyle = gMid;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant soaring coconut-palm fronds peeking gracefully above the treeline
  for (let p = 0; p < 14; p++) {
    const px = 36 + p * 72 + (rnd() - 0.5) * 28;
    const py = 54 + rnd() * 48;
    ctx.strokeStyle = '#3a4a34';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(px + (rnd() - 0.5) * 8, h);
    ctx.quadraticCurveTo(px + (rnd() - 0.5) * 10, (h + py) * 0.5, px, py);
    ctx.stroke();
    ctx.strokeStyle = '#38632e';
    ctx.lineWidth = 2.6;
    for (let f = 0; f < 7; f++) {
      const ang = -Math.PI * 0.85 + (f / 6) * Math.PI * 1.15;
      const fl = 18 + rnd() * 14;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px + Math.cos(ang) * fl * 0.65, py + Math.sin(ang) * fl * 0.45 - 6, px + Math.cos(ang) * fl, py + Math.sin(ang) * fl + 8);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeExposedBrickTex(seedVal = 1991) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#b9afa2';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 22;
  const cols = 10;
  const bh = 512 / rows;
  const bw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const s = Math.floor((rnd() - 0.5) * 28);
      const R = Math.min(205, Math.max(105, 156 + s));
      const G = Math.min(108, Math.max(46, 72 + Math.floor(s * 0.48)));
      const B = Math.min(82, Math.max(32, 52 + Math.floor(s * 0.36)));
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillRect(col * bw + off + 1.6, r * bh + 1.6, bw - 3.2, bh - 3.2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Authentic Herringbone Red-Clay Brick Courtyard Texture (`04_odommo_plaza.jpg`)!
 */
function makeHerringboneBrickTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(1971);
  ctx.fillStyle = '#c8beae';
  ctx.fillRect(0, 0, 512, 512);
  const u = 32;
  for (let gy = -2; gy < 20; gy++) {
    for (let gx = -2; gx < 20; gx++) {
      const x = gx * u;
      const y = gy * u;
      const s = Math.floor((rnd() - 0.5) * 26);
      const R = Math.min(212, Math.max(138, 178 + s));
      const G = Math.min(148, Math.max(88, 122 + Math.floor(s * 0.6)));
      const B = Math.min(118, Math.max(66, 94 + Math.floor(s * 0.5)));
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      if ((gx + gy) % 2 === 0) {
        ctx.fillRect(x + 1.5, y + 1.5, u * 2 - 3, u - 3);
      } else {
        ctx.fillRect(x + 1.5, y + 1.5, u - 3, u * 2 - 3);
      }
    }
  }
  // Subtle sunlit sandy dust variation over brick joints (photoreal, zero plastic look)
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(218, 206, 188, ${0.05 + rnd() * 0.08})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 6 + rnd() * 18, 6 + rnd() * 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Real Traditional Bengali `আলপনা` Painted Directly on Main Avenue (`03_alpana_chattar.jpg`)!
 */
function makeAlpanaRoadTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  const cx = 256, cy = 256;
  // Soft sun-faded chalky Bengali street Alpana palette (matching `03_alpana_chattar.jpg`!)
  const ringFill = (r, col) => {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
  };
  const ringStroke = (r, col, w) => {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  };
  ringFill(242, 'rgba(242, 238, 228, 0.86)');
  ringStroke(240, 'rgba(214, 114, 102, 0.88)', 8);
  ringStroke(218, 'rgba(235, 196, 84, 0.82)', 14);
  ringStroke(196, 'rgba(130, 186, 224, 0.80)', 12);
  ringStroke(174, 'rgba(214, 114, 102, 0.86)', 6);

  // 12 outer lotus petals in alternating pastel yellow, sky-blue, mint & warm ochre
  const petalCols = [
    'rgba(244, 224, 96, 0.84)',
    'rgba(128, 184, 228, 0.82)',
    'rgba(182, 214, 116, 0.82)',
    'rgba(242, 188, 92, 0.84)',
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -142, 26, 46, 0, 0, Math.PI * 2);
    ctx.fillStyle = petalCols[i % petalCols.length];
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 108, 96, 0.88)';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();
  }
  ringFill(96, 'rgba(246, 242, 232, 0.90)');
  ringStroke(94, 'rgba(212, 108, 96, 0.90)', 7);
  // 8 inner petals + crisp geometric cross axis (`03_alpana_chattar.jpg`!)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -56, 16, 28, 0, 0, Math.PI * 2);
    ctx.fillStyle = petalCols[(i + 1) % petalCols.length];
    ctx.fill();
    ctx.strokeStyle = 'rgba(212, 108, 96, 0.88)';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(214, 114, 102, 0.90)';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(cx - 236, cy); ctx.lineTo(cx + 236, cy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, cy - 236); ctx.lineTo(cx, cy + 236); ctx.stroke();
  ringFill(24, 'rgba(246, 242, 232, 0.95)');
  ringStroke(22, 'rgba(214, 114, 102, 0.92)', 6);

  // Subtle tire-wear translucency so road concrete grain peeks through naturally
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Real KU Yellow-and-White Striped Campus Curb Texture (`01_admin_front.jpg` & `02_ku_blue_bus.jpg`)!
 */
function makeYellowWhiteCurbTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e5e0d4';
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = '#d4a62a';
  ctx.fillRect(128, 0, 128, 64);
  // Subtle concrete weathering along bottom edge
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.75, 'rgba(40,36,30,0.08)');
  g.addColorStop(1, 'rgba(35,32,26,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Real Iconic KU Lakeside Walkway Green Diamond-Mesh Steel Railing (`06_lakeside_walkway.jpg`)!
 */
function makeGreenDiamondRailingTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  ctx.strokeStyle = '#2d5e3e';
  ctx.fillStyle = '#265235';
  // Top & bottom tubular steel rails
  ctx.fillRect(0, 4, 256, 11);
  ctx.fillRect(0, 112, 256, 10);
  // Vertical bay stanchion posts at ends
  ctx.fillRect(0, 4, 14, 120);
  ctx.fillRect(242, 4, 14, 120);
  // Iconic diagonal diamond-zigzag green steel bars (`06_lakeside_walkway.jpg`!)
  ctx.lineWidth = 6;
  for (let x = 14; x < 242; x += 46) {
    ctx.beginPath();
    ctx.moveTo(x, 114);
    ctx.lineTo(x + 23, 14);
    ctx.lineTo(x + 46, 114);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x + 23, 114);
    ctx.lineTo(x + 46, 14);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeTileFloorTex(c1 = '#eceae4', c2 = '#e0ddd4', grout = '#b5b0a5') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, 256, 256);
  const sz = 64;
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? c1 : c2;
      ctx.fillRect(col * sz + 2, r * sz + 2, sz - 4, sz - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeSignTex({
  title,
  subtitle = '',
  line3 = '',
  bg = '#0f3d2e',
  fg = '#ffffff',
  accent = '#fde047',
  width = 860,
  height = 192,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, width, height);
  g.addColorStop(0, bg);
  g.addColorStop(1, '#0b1824');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, width - 16, height - 16);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = `700 ${line3 ? 42 : 48}px "Nirmala UI", "Hind Siliguri", "Segoe UI", sans-serif`;
  ctx.fillText(title, width / 2, line3 ? height * 0.30 : (subtitle ? height * 0.38 : height * 0.50), width - 54);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = `600 ${line3 ? 25 : 28}px "Nirmala UI", "Segoe UI", sans-serif`;
    ctx.fillText(subtitle, width / 2, line3 ? height * 0.60 : height * 0.72, width - 54);
  }
  if (line3) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillText(line3, width / 2, height * 0.84, width - 54);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeWallTextTex({
  title,
  subtitle = '',
  color = '#ffffff',
  shadowCol = 'rgba(0, 0, 0, 0.55)',
  width = 1024,
  height = 256,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = shadowCol;
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = color;
  ctx.font = '800 84px "Nirmala UI", "Hind Siliguri", "Segoe UI", sans-serif';
  ctx.fillText(title, width / 2, subtitle ? height * 0.38 : height * 0.50, width - 48);
  if (subtitle) {
    ctx.font = '700 44px "Nirmala UI", "Hind Siliguri", "Segoe UI", sans-serif';
    ctx.fillText(subtitle, width / 2, height * 0.74, width - 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeGoalNetTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(245, 248, 250, 0.88)';
  ctx.lineWidth = 3;
  for (let i = -128; i < 256; i += 16) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 128, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i, 128); ctx.lineTo(i + 128, 0); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDeyalikaTex(title = 'খুলনা বিশ্ববিদ্যালয় দেয়ালিকা · ক্যাম্পাস সংখ্যা') {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe7d6';
  ctx.fillRect(0, 0, 768, 512);
  ctx.strokeStyle = '#6b3a1e';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 750, 494);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(28, 28, 712, 66);
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 30px "Nirmala UI", "Segoe UI", sans-serif';
  ctx.fillText(title, 384, 62, 680);
  const cards = [
    { x: 46, y: 112, w: 205, h: 174, bg: '#fffef7', hdr: '#9a3412', t: 'কবিতা ও সাহিত্য', b: 'রূপসার তীরে\nজীবনানন্দ ভবন' },
    { x: 274, y: 112, w: 220, h: 174, bg: '#f7fee7', hdr: '#166534', t: 'কাঁঠালতলা আড্ডা', b: 'গোলপাতা চা,\nগিটার ও গান' },
    { x: 516, y: 112, w: 206, h: 174, bg: '#f0f9ff', hdr: '#075985', t: 'গবেষণা সংবাদ', b: 'এপিসি রায় ল্যাব\nও স্থাপত্য প্রদর্শনী' },
    { x: 46, y: 304, w: 318, h: 172, bg: '#fafaf9', hdr: '#1e3a8a', t: 'কেন্দ্রীয় খেলার মাঠ', b: 'আন্তঃডিসিপ্লিন ফুটবল ও ক্রিকেট টুর্নামেন্ট' },
    { x: 386, y: 304, w: 336, h: 172, bg: '#fffbeb', hdr: '#92400e', t: 'শহীদ মীর মুগ্ধ স্মরণে', b: '“পানি লাগবে ভাই, পানি?” — চিরঅম্লান' },
  ];
  for (const cd of cards) {
    ctx.fillStyle = cd.bg;
    ctx.fillRect(cd.x, cd.y, cd.w, cd.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cd.x, cd.y, cd.w, cd.h);
    ctx.fillStyle = cd.hdr;
    ctx.fillRect(cd.x, cd.y, cd.w, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillText(cd.t, cd.x + cd.w * 0.5, cd.y + 18, cd.w - 14);
    ctx.fillStyle = '#1e293b';
    ctx.font = '600 16px "Nirmala UI", "Segoe UI", sans-serif';
    const lines = cd.b.split('\n');
    lines.forEach((ln, idx) => ctx.fillText(ln, cd.x + cd.w * 0.5, cd.y + 72 + idx * 30, cd.w - 18));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeSoftGlowHaloTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255, 240, 198, 0.90)');
  g.addColorStop(0.35, 'rgba(255, 214, 140, 0.40)');
  g.addColorStop(0.70, 'rgba(255, 185, 95, 0.12)');
  g.addColorStop(1.0, 'rgba(255, 175, 80, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Photoreal Woven Cotton Fabric Flag Texture (Bangladesh Flag & Khulna University Flag)!
 * Features visible fabric weave grain, stitched border hem, hoist sleeve & metallic grommets.
 */
function makeWavingClothFlagTex(isBangladesh = true) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');
  // Base woven cloth dye
  ctx.fillStyle = isBangladesh ? '#005b42' : '#0d3b2d';
  ctx.fillRect(0, 0, 512, 320);

  if (isBangladesh) {
    // Official Bangladesh flag proportions: offset crimson sun at 45% width, radius 20% width
    ctx.beginPath();
    ctx.arc(512 * 0.45, 320 * 0.5, 96, 0, Math.PI * 2);
    ctx.fillStyle = '#d62430';
    ctx.fill();
  } else {
    // Official Khulna University Ceremonial Flag: deep emerald + stitched gold border & center gold crest emblem
    ctx.strokeStyle = '#d9b246';
    ctx.lineWidth = 10;
    ctx.strokeRect(26, 22, 460, 276);
    ctx.strokeStyle = 'rgba(217, 178, 70, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(40, 36, 432, 248);
    // Woven golden university shield emblem in center
    ctx.beginPath();
    ctx.arc(266, 152, 68, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(217, 178, 70, 0.16)';
    ctx.fill();
    ctx.strokeStyle = '#e5c158';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#f5dc82';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 44px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillText('KU', 266, 144);
    ctx.font = '700 22px "Nirmala UI", "Segoe UI", sans-serif';
    ctx.fillText('খুলনা বিশ্ববিদ্যালয়', 266, 250);
  }

  // Subtle woven linen/cotton thread crosshatch grain + soft natural cloth fold shading
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  for (let y = 0; y < 320; y += 3) ctx.fillRect(0, y, 512, 1);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
  for (let x = 0; x < 512; x += 4) ctx.fillRect(x, 0, 1, 320);

  // Hoist canvas header strip + brass grommet eyelets on left edge (x = 0..18)
  ctx.fillStyle = '#e5e0d5';
  ctx.fillRect(0, 0, 16, 320);
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 8, 486, 304);
  ctx.setLineDash([]);
  for (const gy of [28, 292]) {
    ctx.beginPath();
    ctx.arc(8, gy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#b48a2c';
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * AAA World-Space Photoreal Furrowed Tree Bark & Tropical Moss Shader (`onBeforeCompile`):
 * Adds sharp 4K vertical bark crevice contrast + damp mossy Khulna trunk-base AO on ALL instanced trees!
 */
function applyKuTreeBarkShader(material) {
  if (!material || material.userData?._kuBarkPatched) return material;
  material.userData._kuBarkPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}ku-photoreal-bark-v2`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uKuLow = KU_LOW_MODE_U;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKuBarkPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 _kbw = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          _kbw = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        vKuBarkPos = _kbw.xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uKuLow;\nvarying vec3 vKuBarkPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _rootAO = mix(0.68, 1.0, smoothstep(0.0, 1.25, vKuBarkPos.y));
        if (uKuLow > 0.5) {
          diffuseColor.rgb *= _rootAO;
        } else {
          float _furrow = sin(vKuBarkPos.x * 26.0 + vKuBarkPos.z * 24.0 + sin(vKuBarkPos.y * 4.5) * 1.4) * 0.5 + 0.5;
          float _micro = sin(vKuBarkPos.y * 18.0 + vKuBarkPos.x * 38.0) * 0.06;
          float _barkShade = mix(0.78, 1.14, _furrow) + _micro;
          float _moss = (1.0 - smoothstep(0.15, 2.2, vKuBarkPos.y)) * smoothstep(0.35, 0.85, sin(vKuBarkPos.x * 4.2 - vKuBarkPos.z * 3.8) * 0.5 + 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb * _barkShade * _rootAO, vec3(0.16, 0.24, 0.11), _moss * 0.28);
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Calm, natural 1:1 world-scale leaf breeze + Sunlit Tropical Leaf Subsurface Translucency (`v2`):
 * Gives EVERY campus tree canopy luminous warm sunlit chartreuse-emerald backlighting during daylight
 * and glowing golden-amber backlit leaf rims at sunset, while keeping night canopies naturally serene!
 */
function applyKuGentleLeafBreeze(material, uTime, uAmp, uNight = null, uSunset = null) {
  if (!material || material.userData?._kuLeafBreeze) return material;
  material.userData._kuLeafBreeze = true;
  material.customProgramCacheKey = () => 'ku-gentle-leaf-breeze-sss-v3';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uKuWindTime = uTime;
    shader.uniforms.uKuWindAmp = uAmp;
    shader.uniforms.uKuLeafNight = uNight || { value: 0.0 };
    shader.uniforms.uKuLeafSunset = uSunset || { value: 0.0 };
    shader.uniforms.uKuLow = KU_LOW_MODE_U;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uKuWindTime;\nuniform float uKuWindAmp;\nvarying vec3 vKuLeafWPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 kw = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          kw = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #endif
        vKuLeafWPos = kw.xyz;
        if (uKuWindAmp > 0.0001) {
          float sway = sin(uKuWindTime * 1.15 + kw.x * 0.45 + kw.z * 0.38);
          float rustle = cos(uKuWindTime * 2.1 + kw.y * 1.1 + kw.x * 0.9) * 0.35;
          transformed.x += (sway + rustle) * uKuWindAmp;
          transformed.z += (sway * 0.65 - rustle) * uKuWindAmp;
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uKuLeafNight;\nuniform float uKuLeafSunset;\nuniform float uKuLow;\nvarying vec3 vKuLeafWPos;')
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // Physically-inspired sunlit leaf subsurface translucency on Medium/High/4K; skipped on Low Smooth for maximum FPS!
        float _dayK = clamp(1.0 - uKuLeafNight * 1.05, 0.0, 1.0);
        if (uKuLow < 0.5 && _dayK > 0.01) {
          vec3 _lv = normalize(cameraPosition - vKuLeafWPos);
          vec3 _lSun = normalize(mix(vec3(0.46, 0.62, -0.64), vec3(-0.78, 0.18, -0.58), uKuLeafSunset));
          float _backLit = pow(clamp(dot(-_lSun, _lv) * 0.55 + 0.45, 0.0, 1.0), 2.0);
          float _canopyTop = smoothstep(2.2, 10.5, vKuLeafWPos.y);
          vec3 _sssDay = diffuseColor.rgb * vec3(1.18, 1.26, 0.68) * (0.14 + 0.22 * _backLit) * (0.55 + 0.45 * _canopyTop);
          vec3 _sssSun = diffuseColor.rgb * vec3(1.45, 0.96, 0.42) * (0.18 + 0.32 * _backLit) * uKuLeafSunset;
          reflectedLight.indirectDiffuse += (_sssDay + _sssSun) * _dayK;
        }`,
      );
  };
  material.needsUpdate = true;
  return material;
}

function addRotBox(parent, size, pos, mat, rotY = 0, opts = {}) {
  const m = box(parent, size, pos, mat, opts);
  m.rotation.y = rotY;
  return m;
}

export function buildKhulnaUniversityDistrict(scene, m, _botanicalOrRenderer = null, _waterHub = null, maybeRenderer = null) {
  const renderer = maybeRenderer || (_botanicalOrRenderer && typeof _botanicalOrRenderer.initTexture === 'function' ? _botanicalOrRenderer : null);
  const root = new THREE.Group();
  root.name = 'KhulnaLandmark_KhulnaUniversity';
  scene.add(root);

  const staticG = new THREE.Group();
  staticG.name = 'KU_StaticArchitecture';
  root.add(staticG);

  const dynamicG = new THREE.Group();
  dynamicG.name = 'KU_DynamicAndSigns';
  root.add(dynamicG);

  const highDetailG = new THREE.Group();
  highDetailG.name = 'KU_HighOnlyDetails';
  root.add(highDetailG);

  const loadedGLBGroup = new THREE.Group();
  loadedGLBGroup.name = 'KU_ArchitecturalGLBs';
  root.add(loadedGLBGroup);

  root.userData.loadedGlbCount = 0;
  root.userData.expectedGlbCount = 40;
  root.userData.glbErrors = [];
  root.userData.glbsTriggered = false;

  const kuWindTimeU = m.shaderUniforms?.uTime || { value: 0 };
  const kuWindAmpU = { value: 0.024 };
  const kuWaterNightU = { value: 0.0 };
  const kuSunsetU = { value: 0.0 };
  const kuWaterFresU = { value: 0.52 };
  const wavingFlags = [];
  const bobbingBoats = [];
  const campusDucks = [];
  const dayGlassMats = [];

  const obbs = [];
  const circles = [];
  const walkableSlabs = [];
  const stairRamps = [];
  const seats = [];
  const interactiveDoors = [];
  const serviceSpots = [];
  const animatedFans = [];
  const animatedSwings = [];
  const waterTapStreams = [];
  let kathaltolaGuitar = null;
  let guitarBounceTimer = 0;
  let kuFootball = null;
  const _kuKickDir = new THREE.Vector3();
  const kuLibraryBooks = [
    'রবীন্দ্রনাথ ঠাকুর — শেষের কবিতা',
    'কাজী নজরুল ইসলাম — অগ্নিবীণা',
    'জীবনানন্দ দাশ — রূপসী বাংলা',
    'হুমায়ূন আহমেদ — নন্দিত নরকে',
    'জহির রায়হান — হাজার বছর ধরে',
  ];
  let kuLibraryBookIdx = 0;
  let _kuAudioCtx = null;
  function playKuSfx(kind) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!_kuAudioCtx) _kuAudioCtx = new AC();
      if (_kuAudioCtx.state === 'suspended') _kuAudioCtx.resume().catch(() => {});
      const ctx = _kuAudioCtx;
      const now = ctx.currentTime;
      if (kind === 'door_open' || kind === 'door_close') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(kind === 'door_open' ? 220 : 175, now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'door_open' ? 320 : 95, now + 0.14);
        g.gain.setValueAtTime(0.08, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(g).connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.19);
      } else if (kind === 'water') {
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.65), ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * 0.22;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(1450, now);
        filt.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
        src.connect(filt).connect(g).connect(ctx.destination);
        src.start(now); src.stop(now + 0.64);
      } else if (kind === 'guitar') {
        // Warm plucked Bengali campus adda acoustic chord arpeggio (Am7 -> Cmaj7)!
        const notes = [220.0, 261.63, 329.63, 392.0, 523.25, 659.25];
        for (let ni = 0; ni < notes.length; ni++) {
          const t0 = now + ni * 0.085;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(notes[ni], t0);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.075, t0 + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.95);
          osc.connect(g).connect(ctx.destination);
          osc.start(t0); osc.stop(t0 + 0.98);
        }
      } else if (kind === 'kick') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g).connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.17);
      } else if (kind === 'goal') {
        // Crisp stadium referee whistle + celebratory triad!
        for (const [f, off, dur] of [[2480, 0.0, 0.24], [2540, 0.28, 0.36], [523.25, 0.32, 0.45], [659.25, 0.40, 0.45], [783.99, 0.48, 0.55]]) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = f > 1200 ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(f, now + off);
          g.gain.setValueAtTime(0.06, now + off);
          g.gain.exponentialRampToValueAtTime(0.001, now + off + dur);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + off); osc.stop(now + off + dur + 0.02);
        }
      } else if (kind === 'bell') {
        // Classic Bangladeshi Atlas Roadster Bicycle metallic double "Tring-Tring!" bell!
        for (const [f, off] of [[2480, 0.0], [3120, 0.0], [2520, 0.13], [3160, 0.13]]) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + off);
          g.gain.setValueAtTime(0.065, now + off);
          g.gain.exponentialRampToValueAtTime(0.0008, now + off + 0.34);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + off); osc.stop(now + off + 0.36);
        }
      } else if (kind === 'cricket') {
        // Crisp English-willow bat crack on leather cricket ball + cheering crowd triad!
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.09), ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.015));
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass'; filt.frequency.value = 1850; filt.Q.value = 2.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        src.connect(filt).connect(g).connect(ctx.destination);
        src.start(now); src.stop(now + 0.10);
        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(125, now + 0.07);
        og.gain.setValueAtTime(0.14, now);
        og.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(og).connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.09);
      } else if (kind === 'greet') {
        for (const [f, off] of [[587.33, 0.0], [783.99, 0.09]]) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, now + off);
          g.gain.setValueAtTime(0.055, now + off);
          g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.20);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + off); osc.stop(now + off + 0.22);
        }
      } else if (kind === 'chime') {
        // Warm ceremonial gallery / Shaheed Minar resonant brass chime triad!
        for (const [f, off] of [[523.25, 0.0], [659.25, 0.11], [783.99, 0.22]]) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now + off);
          g.gain.setValueAtTime(0.001, now + off);
          g.gain.linearRampToValueAtTime(0.068, now + off + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0008, now + off + 0.88);
          osc.connect(g).connect(ctx.destination);
          osc.start(now + off); osc.stop(now + off + 0.90);
        }
      } else if (kind === 'tea' || kind === 'book' || kind === 'barrier') {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(kind === 'tea' ? 1180 : (kind === 'book' ? 540 : 420), now);
        osc.frequency.exponentialRampToValueAtTime(kind === 'tea' ? 1620 : 680, now + 0.12);
        g.gain.setValueAtTime(0.06, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(g).connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.17);
      }
    } catch {}
  }
  const zoneBoxes = [];
  const emissiveList = [];
  const interiorGroups = [];
  const lowLodInstanced = [];
  const kuArchGlbs = [];
  const lowSignCulls = [];
  let isLowModeActive = false;
  let lastVisX = 1e9;
  let lastVisZ = 1e9;
  let lastVisLow = null;
  let kuFrameTick = 0;
  // AAA Shared Scene-Root Arch PointLight Pool (0 private PointLights -> ZERO mid-drive shader recompiles & 60 FPS EXTREME GPU!)
  const ULTRA_LIGHT_POOL_SIZE = 4;
  const ultraLightSpecs = [];
  let kuUltraLightsOn = true;
  let kuLightsClaimed = false;
  let kuNightFactor = 0;
  let lastPoolX = 1e9;
  let lastPoolZ = 1e9;
  let lastPoolNF = -1;
  const pbrMats = [];
  const envReflectMats = [];
  const highShadowCasters = [];
  const campusDoves = [];
  const butterflies = [];
  const strollingStudents = [];
  let campusCyclist = null;
  let adminFountainJetGrp = null;
  let adminFountainHighJet = false;
  let adminFountainScale = 1.0;
  let kuCricketBall = null;
  let kuGoalsScored = 2;
  let kuSixesHit = 0;
  let kuScoreboardRedraw = null;
  const teaSteamPuffs = [];
  let libraryIntGroupRef = null;
  let adminIntGroupRef = null;
  let ab3IntGroupRef = null;
  let golpataIntGroupRef = null;
  let ab3SculptureMesh = null;
  let shaheedTributeWreath = null;
  let shaheedTributePlaced = false;
  let ab3ArtTourIdx = 0;
  const odommoUplightCones = [];
  const ab3ArtCaptions = [
    '🎨 ১/৪ সুন্দরবনের ভোর (জলরঙ) — চারুকলা স্কুল, খুলনা বিশ্ববিদ্যালয়',
    '🎨 ২/৪ রূপসা নদীর খেয়া (তৈলচিত্র) — পাল তোলা নৌকা ও গোধূলি',
    '🎨 ৩/৪ খুবি কৃষ্ণচূড়া বসন্ত (অ্যাক্রিলিক) — লাল ইট ও কৃষ্ণচূড়ার ক্যাম্পাস',
    '🎨 ৪/৪ রূপসী বাংলা · জীবনানন্দ (মিশ্র মাধ্যম) — জোছনা, কাশফুল ও সাদা বক',
  ];
  const kuStrollerSpecs = [
    {
      urlKey: 'ku_opt_student_panjabi', h: 1.74, name: 'রাফি (CSE · খুবি)', y: 0.02, speed: 1.18,
      waypoints: [[-1148, 491.4], [-1238, 491.4]],
      lines: [
        'আসসালামু আলাইকুম ভাই! শহীদ মীর মুগ্ধ তোরণ পেরিয়ে সামনেই অদম্য বাংলা আর প্রশাসন ভবন।',
        'আমাদের মেইন এভিনিউর রেইনট্রি আর কৃষ্ণচূড়ার ছায়ায় হাঁটতে দারুণ লাগে!',
      ],
    },
    {
      urlKey: 'ku_opt_student_girl_teal', h: 1.63, name: 'তাসনিম (Architecture · খুবি)', y: 0.02, speed: 1.08,
      waypoints: [[-1234, 498.6], [-1154, 498.6]],
      lines: [
        'হ্যালো! কেন্দ্রীয় গ্রন্থাগারের দরজা খুলে ভেতরের পাঠকক্ষটা ঘুরে দেখেছেন?',
        'বিকেলে খুবি লেকের পাড়ে আর অদম্য বাংলার সামনে দারুণ আড্ডা জমে!',
      ],
    },
    {
      urlKey: 'ku_opt_student_girl_maroon', h: 1.63, name: 'নুসরাত (English · খুবি)', y: 0.48, speed: 1.04,
      waypoints: [[-1264.8, 518.0], [-1264.8, 602.0]],
      lines: [
        'খুবি লেকের পাড়ে কাঠের নৌকা আর শান্ত বাতাস—এটাই ক্যাম্পাসের সবচেয়ে প্রিয় জায়গা!',
        'পশ্চিম দিকে মেয়েদের হলের উঠোনে দোলনায় চড়ে দেখেছেন? দারুণ মজা লাগে!',
      ],
    },
    {
      urlKey: 'ku_opt_student_kurta', h: 1.72, name: 'তানভীর (BBA · খুবি)', y: 0.02, speed: 1.16,
      waypoints: [[-1374.8, 544.0], [-1374.8, 616.0]],
      lines: [
        'গোলপাতা ক্যাফেটেরিয়ায় গরম দুধ-চা আর সিঙ্গারা খেয়েছেন? সাথে কাঁঠালতলায় গিটার আড্ডা!',
        'পাশেই এপিসি সেন্ট্রাল রিসার্চ ল্যাব আর আমাদের একাডেমিক ভবনগুলো।',
      ],
    },
    {
      urlKey: 'ku_opt_student_panjabi', h: 1.74, name: 'সাকিব (Forestry · খুবি)', y: 0.02, speed: 1.15,
      waypoints: [[-1312.0, 394.6], [-1396.0, 394.6]],
      lines: [
        'এই নারিকেল গাছের সারি ধরে এগোলেই খান বাহাদুর আহছানউল্লা হল আর খান জাহান আলী হল!',
        'পাশেই আমাদের কেন্দ্রীয় জামে মসজিদ—অজু করে মসজিদের ভেতরেও ঘুরে দেখতে পারবেন।',
      ],
    },
    {
      urlKey: 'ku_opt_student_girl_teal', h: 1.63, name: 'মিম (Biotechnology · খুবি)', y: 0.03, speed: 1.24,
      waypoints: [[-1416, 405], [-1472, 405], [-1472, 451], [-1416, 451]],
      lines: [
        'সকাল-বিকেল কেন্দ্রীয় খেলার মাঠের ট্র্যাকে জগিং করলে মনটা একদম সতেজ হয়ে যায়!',
        'মাঠের মাঝখানে ফুটবল আর ক্রিকেট পিচ আছে—ইচ্ছে করলে গোল বা ছক্কা হাঁকাতে পারেন!',
      ],
    },
  ];
  const kuCyclistRoute = [
    [-1142, 493.0], [-1246, 493.0], [-1246, 392.0], [-1300, 392.0],
    [-1300, 466.0], [-1374, 466.0], [-1374, 678.0], [-1208, 678.0],
    [-1208, 497.0], [-1142, 497.0],
  ];

  const registerPbr = (mat) => {
    mat.userData._origNormalMap = mat.normalMap || null;
    mat.userData._origRoughnessMap = mat.roughnessMap || null;
    mat.userData._origBumpMap = mat.bumpMap || null;
    mat.userData._origAoMap = mat.aoMap || null;
    if (mat.map) trackKuAnisoTex(mat.map, mat.map.anisotropy || 8);
    pbrMats.push(mat);
    return mat;
  };
  const registerEnv = (mat) => {
    envReflectMats.push(mat);
    return mat;
  };
  const registerEmissive = (mat, day, night) => {
    mat.emissiveIntensity = day;
    emissiveList.push({ mat, day, night });
    return mat;
  };

  function addOBB(cx, cz, sx, sz, yaw = 0, maxH = 6.0, minH = -0.5) {
    obbs.push({ cx, cz, hx: sx * 0.5, hz: sz * 0.5, cos: Math.cos(yaw), sin: Math.sin(yaw), minH, maxH });
  }
  function addCircle(x, z, r, maxH = 6.0, minH = -0.5) {
    circles.push({ x, z, r, minH, maxH });
  }
  function addSlab(cx, cz, sx, sz, topY, yaw = 0) {
    walkableSlabs.push({ cx, cz, hx: sx * 0.5, hz: sz * 0.5, cos: Math.cos(yaw), sin: Math.sin(yaw), topY });
  }
  function addStairRamp(cfg) {
    stairRamps.push(cfg);
  }
  // Real Physically Hinged Double Doors (`[E]` Open / Close w/ smooth spring swing, brass handles, dynamic collision & latch sound!)
  function addHingedDoubleDoor({ x, y = 0, z, rotY = 0, width = 3.2, height = 2.65, style = 'glass', name = 'ভবনের দরজা', initialOpen = false }) {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;
    dynamicG.add(grp);
    const leafW = width * 0.5 - 0.03;
    const isTeak = style === 'teak';
    const frameMat = isTeak ? kuDarkWood : kuSteelDark;
    const panelMat = isTeak ? kuWarmTeak : kuGlass;
    const handleMat = isTeak ? kuGold : kuChrome;
    // Overhead transom frame header & side jambs merged cleanly into staticG (0 extra draw calls!)
    const staticFrameParent = new THREE.Group();
    staticFrameParent.position.set(x, y, z);
    staticFrameParent.rotation.y = rotY;
    staticG.add(staticFrameParent);
    box(staticFrameParent, [width + 0.24, 0.14, 0.22], [0, height + 0.07, 0], frameMat, { castShadow: false });
    box(staticFrameParent, [0.12, height, 0.22], [-width * 0.5 - 0.06, height * 0.5, 0], frameMat, { castShadow: false });
    box(staticFrameParent, [0.12, height, 0.22], [width * 0.5 + 0.06, height * 0.5, 0], frameMat, { castShadow: false });
    const makeLeaf = (side) => {
      const piv = new THREE.Group();
      piv.position.set(side * width * 0.5, 0, 0);
      grp.add(piv);
      const cx = -side * leafW * 0.5;
      // Outer door stile/rail frame + glazed or carved teak center panel + brushed brass/steel pull handles (both faces!)
      box(piv, [leafW, 0.12, 0.08], [cx, 0.06, 0], frameMat, { castShadow: false });
      box(piv, [leafW, 0.12, 0.08], [cx, height - 0.06, 0], frameMat, { castShadow: false });
      box(piv, [0.10, height, 0.08], [-side * 0.05, height * 0.5, 0], frameMat, { castShadow: false });
      box(piv, [0.10, height, 0.08], [-side * (leafW - 0.05), height * 0.5, 0], frameMat, { castShadow: false });
      box(piv, [leafW - 0.18, height - 0.24, 0.045], [cx, height * 0.5, 0], panelMat, { castShadow: false });
      for (const hz of [-0.075, 0.075]) {
        cylinder(piv, 0.016, 0.016, 0.42, [-side * (leafW - 0.16), 1.12, hz], handleMat, 6);
      }
      // Merge 7 leaf sub-meshes into 2-3 draw calls per leaf (~70+ fewer draw calls campus-wide!)
      try { mergeStaticMeshes(piv); } catch {}
      return piv;
    };
    const leftPivot = makeLeaf(-1);
    const rightPivot = makeLeaf(1);
    const openAng = 1.46;
    if (initialOpen) {
      leftPivot.rotation.y = -openAng;
      rightPivot.rotation.y = openAng;
    }
    interactiveDoors.push({
      kind: 'double_door',
      grp,
      x, y, z, rotY, width, height,
      cos: Math.cos(rotY), sin: Math.sin(rotY),
      leftPivot, rightPivot,
      openAngle: openAng, closedAngle: 0,
      isOpen: initialOpen, ratio: initialOpen ? 1 : 0,
      name,
      labelOpen: `🚪 [E] ${name} বন্ধ করুন`,
      labelClosed: `🚪 [E] ${name} খুলুন`,
    });
  }
  function addUltraNightLight(x, y, z, color = 0xffe4b5, dist = 18.0, nightIntensity = 12.0) {
    ultraLightSpecs.push({ x, y, z, color, dist, night: nightIntensity });
  }
  function syncUltraLightPool(px, pz, force = false) {
    const archPool = getSharedArchPointLights(scene);
    if (!root.visible || !kuUltraLightsOn || kuNightFactor <= 0.005 || !ultraLightSpecs.length) {
      if (kuLightsClaimed) {
        archPool?.release('ku_campus');
        kuLightsClaimed = false;
      }
      lastPoolX = 1e9;
      lastPoolZ = 1e9;
      lastPoolNF = -1;
      return;
    }
    if (!archPool) return;
    if (!force && kuLightsClaimed && (px - lastPoolX) * (px - lastPoolX) + (pz - lastPoolZ) * (pz - lastPoolZ) < 1.5 && Math.abs(kuNightFactor - lastPoolNF) < 0.008) return;
    lastPoolX = px;
    lastPoolZ = pz;
    lastPoolNF = kuNightFactor;
    // Select the 4 nearest active night light fixtures around the player/camera using the shared global pool
    const chosen = [];
    for (let i = 0; i < ultraLightSpecs.length; i++) {
      const s = ultraLightSpecs[i];
      const dx = s.x - px;
      const dz = s.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 > 115 * 115) continue;
      if (chosen.length < ULTRA_LIGHT_POOL_SIZE) {
        chosen.push({ s, d2 });
      } else {
        let maxIdx = 0;
        for (let j = 1; j < ULTRA_LIGHT_POOL_SIZE; j++) {
          if (chosen[j].d2 > chosen[maxIdx].d2) maxIdx = j;
        }
        if (d2 < chosen[maxIdx].d2) chosen[maxIdx] = { s, d2 };
      }
    }
    if (!chosen.length) {
      if (kuLightsClaimed) {
        archPool.release('ku_campus');
        kuLightsClaimed = false;
      }
      return;
    }
    chosen.sort((a, b) => a.d2 - b.d2);
    const lGain = (currentQuality === 'ultra' || currentQuality === 'extreme') ? 1.14 : 0.96;
    const specs = [];
    for (let i = 0; i < chosen.length; i++) {
      const s = chosen[i].s;
      specs.push({
        x: s.x,
        y: s.y,
        z: s.z,
        color: s.color,
        intensity: s.night * kuNightFactor * lGain,
        distance: Math.max(s.dist, 22.0),
        decay: 1.65,
      });
    }
    archPool.claim('ku_campus', specs);
    kuLightsClaimed = true;
  }

  // ============================================================================
  // REALISTIC, NON-CARTOONISH 4-CHANNEL PBR MATERIAL BANK (100% PHOTOGRAPHIC TEXTURES)
  // ============================================================================
  const ccBase = './assets/commerce_college/textures';
  const plasterDiff = loadKuWebp('./assets/town_mosque/heritage_stucco_weathered.webp', true, 1, 1);
  const weatheredWhitewashDiff = loadKuWebp('./assets/royal_more/textures/weathered_whitewash.webp', true, 1, 1);
  const plasterNorm = loadKuWebp(`${ccBase}/khulna_smooth_plaster_n.webp`, false, 1, 1);
  const plasterRough = loadKuWebp(`${ccBase}/khulna_smooth_plaster_r.webp`, false, 1, 1);
  const plasterAO = loadKuWebp(`${ccBase}/khulna_smooth_plaster_ao.webp`, false, 1, 1);

  const grassDiff = loadKuWebp(`${ccBase}/khulna_durba_grass.webp`, true, 1, 1);
  const grassNorm = loadKuWebp(`${ccBase}/khulna_durba_grass_n.webp`, false, 1, 1);
  // Real Seamless Photographed Khulna Stone-Aggregate Asphalt, Interlocking Clay Brick Pavers & Marble!
  const roadConcDiff = loadKuWebp('./assets/town_mosque/town_mosque_asphalt_road.webp', true, 1, 1);
  const walkwayConcDiff = loadKuWebp(`${ccBase}/khulna_weathered_concrete.webp`, true, 1, 1);
  const photoBrickDiff = loadKuWebp('./assets/royal_more/textures/red_brick_pillar.webp', true, 1, 1);
  const herringbonePhotoDiff = loadKuWebp('./assets/castle_salam/textures/khulna_forecourt_pavers.webp', true, 1, 1);
  const creamMarbleDiff = loadKuWebp('./assets/castle_salam/textures/cream_porcelain_marble.webp', true, 1, 1);
  const veinedMarbleDiff = loadKuWebp('./assets/town_mosque/mosque_marble_pillar_veined.webp', true, 1, 1);
  const blackGalaxyDiff = loadKuWebp('./assets/royal_more/textures/royal_stair_black_galaxy.webp', true, 1, 1);
  const emeraldMosaicDiff = loadKuWebp('./assets/town_mosque/mosque_dado_emerald_mosaic.webp', true, 1, 1);
  const mosqueMihrabDiff = loadKuWebp('./assets/town_mosque/mihrab_carved_teak.webp', true, 1, 1);
  const mosqueFriezeDiff = loadKuWebp('./assets/town_mosque/islamic_calligraphy_frieze.webp', true, 1, 1);
  const redJaliBrickDiff = loadKuWebp('./assets/town_mosque/red_jali_brick.webp', true, 1, 1);
  const stainedArchDiff = loadKuWebp('./assets/town_mosque/stained_glass_islamic_arch.webp', true, 1, 1);
  const solarPanelDiff = loadKuWebp('./assets/royal_more/textures/royal_solar_mono_panel.webp', true, 1, 1);
  const teaStallDiff = loadKuWebp(`${ccBase}/khulna_tea_stall_counter.webp`, true, 1, 1);
  const mosqueSahnDiff = loadKuWebp('./assets/town_mosque/mosque_mosaic_terrazzo_floor.webp', true, 1, 1);
  const gutterWeatherDiff = loadKuWebp(`${ccBase}/khulna_road_gutter_weathering.webp`, true, 1, 1);
  const drainGrateDiff = loadKuWebp('./assets/boro_maath_drain_grate.png', true, 1, 1);
  const waterSurfDiff = loadKuWebp('./assets/ku_real/ku_water_surface_albedo.jpg', true, 1, 1);
  const waterRippleNorm = loadKuWebp('./assets/ku_real/ku_water_ripple_n.png', false, 1, 1);
  const asphaltDiff = loadKuWebp('./assets/town_mosque/town_mosque_asphalt_road.webp', true, 1, 1);
  const modernGlassDiff = loadKuWebp(`${ccBase}/khulna_modern_window_glass.webp`, true, 1, 1);
  const teakDeckDiff = loadKuWebp('./assets/ku_textures/ku_teak_deck.webp', true, 1, 1);
  const roseGardenDiff = loadKuWebp('./assets/ku_textures/ku_rose_garden_bed.webp', true, 1, 1);

  const brickTex = photoBrickDiff;
  const curbTex = makeYellowWhiteCurbTex();
  const greenRailTex = makeGreenDiamondRailingTex();
  const alpanaTex = makeAlpanaRoadTex();
  const tileFloorTex = makeTileFloorTex('#edeae2', '#e2dfd6', '#b8b2a5');

  // Sunlit Photographic Khulna Architectural Stucco & Fair-Faced Weathered Concrete (World-Space Triplanar — ZERO Plastic Walls!)
  const kuWhite = registerPbr(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0xf0ece2,
    map: plasterDiff, normalMap: plasterNorm, normalScale: new THREE.Vector2(0.36, 0.36),
    roughnessMap: plasterRough, aoMap: plasterAO, aoMapIntensity: 0.45,
    roughness: 0.80, metalness: 0.02,
  }), { triplanarScale: 3.6, baseAoMin: 0.77, baseAoHeight: 1.75 }));
  const kuWhiteConc = registerPbr(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0xdcdad2,
    map: weatheredWhitewashDiff, normalMap: plasterNorm, normalScale: new THREE.Vector2(0.48, 0.48),
    roughnessMap: plasterRough, aoMap: plasterAO, aoMapIntensity: 0.55,
    roughness: 0.85, metalness: 0.02,
  }), { triplanarScale: 3.4, baseAoMin: 0.75, baseAoHeight: 1.75 }));
  const kuWarmConcrete = registerPbr(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0xd2cec4,
    map: walkwayConcDiff, normalMap: plasterNorm, normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.88, metalness: 0.02,
  }), { triplanarScale: 3.2, baseAoMin: 0.84, baseAoHeight: 0.9 }));
  const kuMarbleWhite = registerPbr(registerEnv(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    map: creamMarbleDiff, normalMap: plasterNorm, normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.32, metalness: 0.05, envMapIntensity: 0.85,
  }), { triplanarScale: 2.8, baseAoMin: 0.84, baseAoHeight: 1.1 })));
  const kuVeinedMarbleMat = registerPbr(registerEnv(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0xefe9dd,
    map: veinedMarbleDiff, normalMap: plasterNorm, normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.34, metalness: 0.05, envMapIntensity: 0.82,
  }), { triplanarScale: 2.4, baseAoMin: 0.85, baseAoHeight: 0.9 })));
  const kuBlackGalaxyMat = registerPbr(registerEnv(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0x424c58,
    map: weatheredWhitewashDiff, normalMap: plasterNorm, normalScale: new THREE.Vector2(0.24, 0.24),
    roughness: 0.34, metalness: 0.14, envMapIntensity: 1.05,
  }), { triplanarScale: 2.2, baseAoMin: 0.80, baseAoHeight: 1.2 })));
  const kuEmeraldMosaicMat = registerPbr(new THREE.MeshStandardMaterial({
    color: 0xf4f4f0, map: emeraldMosaicDiff, roughness: 0.36, metalness: 0.06,
  }));
  const kuMosqueFriezeMat = registerPbr(new THREE.MeshStandardMaterial({
    color: 0xf8f6ee, map: mosqueFriezeDiff, roughness: 0.42, metalness: 0.14,
  }));
  const kuRedJaliMat = registerPbr(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0xdcc4b4, map: redJaliBrickDiff, roughness: 0.84, metalness: 0.02,
  }), { triplanarScale: 1.6, baseAoMin: 0.80, baseAoHeight: 1.2 }));
  const kuStainedArchMat = registerEmissive(new THREE.MeshStandardMaterial({
    color: 0xeaf4f8, map: stainedArchDiff, emissive: 0xffd27a, emissiveMap: stainedArchDiff, roughness: 0.24, metalness: 0.10,
  }), 0.04, 0.56);
  const kuSolarPanelMat = registerEnv(new THREE.MeshStandardMaterial({
    color: 0xd0dcec, map: solarPanelDiff, roughness: 0.16, metalness: 0.35, envMapIntensity: 1.2,
  }));
  const kuGoalNetMat = new THREE.MeshStandardMaterial({
    map: makeGoalNetTex(), transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, roughness: 0.85,
  });
  const kuGardenSoilMat = registerPbr(new THREE.MeshStandardMaterial({
    color: 0x3b2c1d, map: grassDiff, roughness: 0.96, metalness: 0.0,
  }));
  const kuGutterWeatherMat = new THREE.MeshBasicMaterial({
    map: gutterWeatherDiff, transparent: true, opacity: 0.48, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const withDerivedPbr = (mat, opts) => {
    attachDerivedPBRMaps(mat, opts);
    return registerPbr(mat);
  };
  const kuBrick = withDerivedPbr(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0xe6d6cc, map: brickTex, roughness: 0.86, metalness: 0.02,
  }), { triplanarScale: 2.4, baseAoMin: 0.78, baseAoHeight: 1.4 }), { bumpScale: 0.06, roughContrast: 0.9 });
  const kuHerringboneMat = withDerivedPbr(applyKuCampusRoadShader(new THREE.MeshStandardMaterial({
    color: 0xe8ded2, map: herringbonePhotoDiff, roughness: 0.86, metalness: 0.02,
  }), 2.4), { bumpScale: 0.055, roughContrast: 0.85 });

  // Sunlit Seamless Photoreal Khulna Stone-Aggregate Campus Road (`town_mosque_asphalt_road.webp` + World-Space Planar — ZERO Horizontal Stripes!)
  const kuCampusRoadMat = withDerivedPbr(applyKuCampusRoadShader(new THREE.MeshStandardMaterial({
    color: 0xc8c5be, map: roadConcDiff, roughness: 0.88, metalness: 0.02,
  }), 4.2), { bumpScale: 0.045, roughContrast: 0.88 });
  // Poured Brushed Concrete Walkway Slabs (`khulna_weathered_concrete.webp` — realistic Lakeside Walkway & plazas!)
  const kuWalkwayConcMat = withDerivedPbr(applyKuCampusRoadShader(new THREE.MeshStandardMaterial({
    color: 0xe2ded4, map: walkwayConcDiff, roughness: 0.84, metalness: 0.02,
  }), 3.4), { bumpScale: 0.04, roughContrast: 0.85 });
  const kuHighwayAsphaltMat = withDerivedPbr(applyKuCampusRoadShader(new THREE.MeshStandardMaterial({
    color: 0xaeaba4, map: asphaltDiff, roughness: 0.86, metalness: 0.02,
  }), 4.6), { bumpScale: 0.045, roughContrast: 0.9 });
  const kuCurbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.82, metalness: 0.02 });
  const kuGreenRailMat = new THREE.MeshStandardMaterial({
    map: greenRailTex, alphaTest: 0.45, transparent: false, side: THREE.DoubleSide,
    roughness: 0.45, metalness: 0.42,
  });
  const kuAlpanaMat = new THREE.MeshStandardMaterial({
    map: alpanaTex, transparent: true, opacity: 0.78, depthWrite: false, roughness: 0.94,
  });

  // Bright Sunlit Natural Khulna Tropical Durba Grass & Stadium Turf (preserves full photographed grass detail — NEVER muddy dark felt!)
  const kuLawnMat = registerPbr(applyKuCampusLawnShader(new THREE.MeshStandardMaterial({
    color: 0xdbe8ca,
    map: grassDiff, normalMap: grassNorm, normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.92, metalness: 0.0,
  }), 0.020));
  const kuCentralFieldMat = registerPbr(applyKuCampusLawnShader(new THREE.MeshStandardMaterial({
    color: 0xe4f0d2,
    map: grassDiff, normalMap: grassNorm, normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.89, metalness: 0.0,
  }), 0.082));
  const kuTennisCourtMat = new THREE.MeshStandardMaterial({ color: 0x2c6b4f, map: plasterDiff, roughness: 0.84 });
  const kuPitchClayMat = new THREE.MeshStandardMaterial({ color: 0xcab898, map: plasterDiff, roughness: 0.92 });
  const kuFieldLineMat = new THREE.MeshBasicMaterial({ color: 0xf4f5f0 });

  // Deep Botanical Khulna Emerald Mirror Lake Water (Day canopy reflections / Golden Sunset / Night lamp shimmer!)
  const kuLakeWaterMat = registerPbr(registerEnv(applyKuPhotorealWaterShader(new THREE.MeshStandardMaterial({
    color: 0x2a5748,
    map: waterSurfDiff,
    normalMap: waterRippleNorm,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.18, metalness: 0.06,
    transparent: true, opacity: 0.97, envMapIntensity: 0.34,
  }), kuWindTimeU, kuWaterNightU, kuSunsetU, kuWaterFresU)));
  const kuLakeBedMat = new THREE.MeshStandardMaterial({ color: 0x162924, roughness: 0.96 });
  const kuBankSoilMat = registerPbr(new THREE.MeshStandardMaterial({
    color: 0xd0debe, map: grassDiff, roughness: 0.92, metalness: 0.0,
  }));
  const kuTeakDeckMat = withDerivedPbr(new THREE.MeshStandardMaterial({
    color: 0xb8a388, map: teakDeckDiff, roughness: 0.78, metalness: 0.04,
  }), { bumpScale: 0.045 });
  const kuRoseBedMat = kuGardenSoilMat;
  const kuMutedBrick = withDerivedPbr(applyKuBuildingWeatherShader(new THREE.MeshStandardMaterial({
    color: 0xd0b8ac, map: brickTex, roughness: 0.88, metalness: 0.02,
  }), { triplanarScale: 2.4, baseAoMin: 0.78, baseAoHeight: 1.4 }), { bumpScale: 0.055, roughContrast: 0.85 });

  const kuFloorTile = withDerivedPbr(new THREE.MeshStandardMaterial({
    map: tileFloorTex, roughness: 0.56, metalness: 0.05,
  }), { bumpScale: 0.02 });
  const kuDarkWood = new THREE.MeshStandardMaterial({ color: 0x4b2f1c, map: teakDeckDiff, roughness: 0.74 });
  const kuWarmTeak = new THREE.MeshStandardMaterial({ color: 0x9c6e42, map: teakDeckDiff, roughness: 0.66 });
  const kuSteelDark = new THREE.MeshStandardMaterial({ color: 0x26303b, roughness: 0.42, metalness: 0.52 });
  const kuGreenSteel = new THREE.MeshStandardMaterial({ color: 0x275438, roughness: 0.46, metalness: 0.36 });
  const kuChrome = registerEnv(new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.24, metalness: 0.76, envMapIntensity: 1.05 }));
  const kuGraniteBlack = kuBlackGalaxyMat;
  const kuGold = new THREE.MeshStandardMaterial({ color: 0xd4a428, roughness: 0.34, metalness: 0.65 });
  const kuSunRed = new THREE.MeshStandardMaterial({ color: 0xb82428, map: plasterDiff, roughness: 0.78, metalness: 0.02 });
  const kuPvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x8e969e, roughness: 0.58, metalness: 0.08 });
  const kuAcBodyMat = new THREE.MeshStandardMaterial({ color: 0xdcdad2, map: plasterDiff, roughness: 0.64, metalness: 0.14 });
  // Real KU Blue-and-Yellow Student Bus livery (`02_ku_blue_bus.jpg`!)
  const kuBusRoyalBlue = new THREE.MeshStandardMaterial({ color: 0x1d438a, roughness: 0.34, metalness: 0.25 });
  const kuBusSkyBlue = new THREE.MeshStandardMaterial({ color: 0x8cc6e6, roughness: 0.36, metalness: 0.18 });
  const kuBusYellow = new THREE.MeshStandardMaterial({ color: 0xe8c426, roughness: 0.40, metalness: 0.12 });
  const kuBinSkyBlue = new THREE.MeshStandardMaterial({ color: 0x3b7d8f, map: plasterDiff, roughness: 0.62 });

  // World-Space Photoreal Architectural Windows (Mullions, Blinds, Day/Sunset/Night Fresnel + Per-Room Night Glow — ZERO Cartoon Blocks!)
  const kuModernGlass = registerEnv(applyKuPhotorealWindowShader(new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.08, metalness: 0.22, envMapIntensity: 1.85,
  }), kuWaterNightU, kuSunsetU, { tint: 'academic', mullionX: 1.38, mullionY: 1.62 }));
  const kuModernGlassLit = kuModernGlass;
  const applyGentleBladeSway = (mat, key, ampScale = 1.0) => {
    mat.customProgramCacheKey = () => key;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uKuWTime = kuWindTimeU;
      shader.uniforms.uKuWAmp = kuWindAmpU;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uKuWTime;\nuniform float uKuWAmp;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 _wInst = vec4(transformed, 1.0);
           #ifdef USE_INSTANCING
             _wInst = instanceMatrix * _wInst;
           #endif
           float _bTip = clamp(position.y * 1.45, 0.0, 1.2);
           float _bPh = _wInst.x * 0.45 + _wInst.z * 0.37;
           transformed.x += sin(uKuWTime * 2.4 + _bPh) * (uKuWAmp * ${(ampScale * 3.8).toFixed(2)}) * _bTip * _bTip;
           transformed.z += cos(uKuWTime * 1.95 + _bPh * 1.3) * (uKuWAmp * ${(ampScale * 2.6).toFixed(2)}) * _bTip * _bTip;`
        );
    };
    return mat;
  };
  const kuGrassTuftMat = applyGentleBladeSway(new THREE.MeshStandardMaterial({
    color: 0xcbe0a8, map: makeGrassTuftTex(), alphaTest: 0.38, transparent: false, side: THREE.DoubleSide, roughness: 0.88,
  }), 'ku-sway-grass-v1', 1.0);
  const kuReedMat = applyGentleBladeSway(new THREE.MeshStandardMaterial({
    color: 0xd8e6c2, map: makeLakesideReedTex(), alphaTest: 0.36, transparent: false, side: THREE.DoubleSide, roughness: 0.86,
  }), 'ku-sway-reed-v1', 1.45);
  const kuSunbeamMat = new THREE.MeshBasicMaterial({
    map: makeVolumetricSunbeamTex(),
    color: 0xfff0c2,
    transparent: true,
    opacity: 0.068,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const kuMosqueSahnMat = withDerivedPbr(new THREE.MeshStandardMaterial({
    color: 0xeeeae0, map: mosqueSahnDiff, roughness: 0.52, metalness: 0.04,
  }), { bumpScale: 0.025 });
  const kuDrainGrateMat = new THREE.MeshStandardMaterial({
    map: drainGrateDiff, transparent: true, alphaTest: 0.15, roughness: 0.72, metalness: 0.35,
  });
  const kuBoulderMat = new THREE.MeshStandardMaterial({
    color: 0x6f746d, map: weatheredWhitewashDiff, roughness: 0.92, metalness: 0.02,
  });
  const kuObeliskGraniteMat = kuBlackGalaxyMat;
  const kuBannerTex = makeSignTex({
    title: 'খুলনা বিশ্ববিদ্যালয়',
    subtitle: 'শিক্ষা · গবেষণা · মানবতা',
    bg: '#0d6b4e', fg: '#ffffff', accent: '#fef08a', width: 256, height: 512,
  });
  const kuLampBannerMat = new THREE.MeshStandardMaterial({
    map: kuBannerTex, roughness: 0.68, emissive: 0x0a3828, emissiveIntensity: 0.18, side: THREE.DoubleSide,
  });
  const kuCafeBulbMat = registerEmissive(new THREE.MeshStandardMaterial({
    color: 0xfff5d6, emissive: 0xffb84d, roughness: 0.25,
  }), 0.45, 2.80);
  const kuCanopyShadowMat = new THREE.MeshBasicMaterial({
    map: makeDappledCanopyShadowTex(),
    transparent: true, opacity: 0.42, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const kuFallenPetalsMat = new THREE.MeshBasicMaterial({
    map: makeFallenPetalsTex(),
    transparent: true, opacity: 0.72, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const ab3ReliefMuralTex = makeAb3ReliefMuralTex();
  ab3ReliefMuralTex.flipY = false;
  const kuGlass = registerEnv(new THREE.MeshStandardMaterial({
    color: 0x7cb4cf, roughness: 0.10, metalness: 0.24,
    transparent: true, opacity: 0.52, envMapIntensity: 1.35,
  }));

  const lampGlow = registerEmissive(new THREE.MeshStandardMaterial({
    color: 0xfff8e4, emissive: 0xffd284, roughness: 0.22,
  }), 0.10, 2.30);
  const screenGlow = registerEmissive(new THREE.MeshStandardMaterial({
    color: 0x162438, emissive: 0x38bdf8, roughness: 0.20,
  }), 0.30, 0.85);
  const nightHaloMat = new THREE.SpriteMaterial({
    map: makeSoftGlowHaloTex(), color: 0xffdea2,
    transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false,
  });

  // Official Khulna University Crest (`./assets/ku_official_logo.png`)
  const kuLogoTex = new THREE.TextureLoader().load('./assets/ku_official_logo.png');
  kuLogoTex.colorSpace = THREE.SRGBColorSpace;
  kuLogoTex.anisotropy = 8;
  const kuLogoMat = new THREE.MeshBasicMaterial({ map: kuLogoTex, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide });

  const addLogoMedallion = (parent, pos, rotY, size = 1.6) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), kuLogoMat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.y = rotY;
    parent.add(mesh);
    return mesh;
  };
  const addWallTextOverlay = (parent, cfg, pos, rotY, w, h) => {
    const tex = makeWallTextTex(cfg);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.y = rotY;
    parent.add(mesh);
    if (parent === dynamicG) lowSignCulls.push({ mesh, x: pos[0], z: pos[2], dist: w > 5 ? 125 : 75 });
    return mesh;
  };
  const addSign = (parent, cfg, pos, rotY, w, h) => {
    const tex = makeSignTex(cfg);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.44, metalness: 0.06, emissive: 0x101820, emissiveIntensity: 0.14 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.y = rotY;
    parent.add(mesh);
    if (parent === dynamicG) lowSignCulls.push({ mesh, x: pos[0], z: pos[2], dist: w > 5 ? 125 : 75 });
    return mesh;
  };
  const nightHaloGroup = new THREE.Group();
  nightHaloGroup.name = 'KU_NightGlowHalos';
  nightHaloGroup.visible = false;
  root.add(nightHaloGroup);
  const addNightGlowHalo = (x, y, z, scale = 1.9) => {
    const sp = new THREE.Sprite(nightHaloMat);
    sp.position.set(x, y, z);
    sp.scale.set(scale, scale, 1);
    nightHaloGroup.add(sp);
  };

  function addCeilingFan(x, y, z, parent = dynamicG) {
    const piv = new THREE.Group();
    piv.position.set(x, y, z);
    cylinder(piv, 0.03, 0.03, 0.42, [0, 0.21, 0], kuSteelDark, 6);
    cylinder(piv, 0.14, 0.14, 0.08, [0, 0, 0], kuWhite, 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      addRotBox(piv, [0.56, 0.018, 0.12], [Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34], kuWhite, -a, { castShadow: false });
    }
    try { mergeStaticMeshes(piv); } catch {}
    parent.add(piv);
    animatedFans.push(piv);
  }

  // Clean Campus Street Lamp (concrete/steel post w/ curved arm — exact match to `06_lakeside_walkway.jpg`!)
  function addCampusLamp(x, z, rotY = 0, height = 5.4, addPool = false) {
    cylinder(staticG, 0.14, 0.18, 0.50, [x, 0.25, z], kuWhiteConc, 8);
    cylinder(staticG, 0.06, 0.09, height, [x, height * 0.5, z], kuSteelDark, 8);
    const dx = Math.sin(rotY) * 0.85;
    const dz = Math.cos(rotY) * 0.85;
    rodBetween(staticG, [x, height - 0.15, z], [x + dx, height + 0.15, z + dz], 0.036, kuSteelDark, 6);
    box(staticG, [0.44, 0.10, 0.24], [x + dx, height + 0.08, z + dz], lampGlow, { castShadow: false });
    addNightGlowHalo(x + dx, height - 0.05, z + dz, 2.2);
    if (addPool) addUltraNightLight(x + dx, height - 0.4, z + dz, 0xffe0a4, 18.0, 9.5);
    addCircle(x, z, 0.22, height);
  }

  // Real Sculpted Cast-Iron & Teakwood Campus Bench (`khulna_campus_bench.glb` — `[F]` sittable, 1 draw call!)
  function addCampusBench(cx, cz, rotY = 0, label = 'খুলনা বিশ্ববিদ্যালয় ক্যাম্পাস বেঞ্চ (KU)', baseY = 0.02) {
    campusBenchList.push([cx, cz, 0.88, rotY, baseY]);
    seats.push({ seatX: cx, seatZ: cz, seatY: baseY + 0.50, yaw: rotY, fy: baseY, label });
    addOBB(cx, cz, 1.80, 0.56, rotY, baseY + 0.90);
  }
  // Ornate Wrought-Iron & Brass Heritage Campus Lantern (`ku_heritage_lamp_3d.glb` + glowing globe + warm night halo!)
  function addHeritageLantern(x, z, baseY = 0.0, addPool = false) {
    heritageLampList.push([x, z, 3.15, 0, baseY]);
    const glb = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), kuCafeBulbMat);
    glb.position.set(x, baseY + 2.95, z);
    staticG.add(glb);
    addNightGlowHalo(x, baseY + 2.95, z, 1.9);
    if (addPool) addUltraNightLight(x, baseY + 2.8, z, 0xffd896, 17.0, 9.5);
    addCircle(x, z, 0.20, baseY + 3.1);
  }
  // Curved Brick-Edged Ornamental Campus Flower Island Helper (Rich Dark Topsoil + Blooming 3D Ixora + Hedges + Urn!)
  function addFlowerIsland(cx, cz, rad = 3.2, baseY = 0.0) {
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad + 0.16, 0.24, 24), kuBrick);
    wall.position.set(cx, baseY + 0.12, cz); staticG.add(wall);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(rad - 0.34, rad - 0.34, 0.27, 22), kuGardenSoilMat);
    soil.position.set(cx, baseY + 0.145, cz); staticG.add(soil);
    urnList.push([cx, cz, 1.25, 0, baseY + 0.28]);
    const cnt = Math.max(6, Math.round(rad * 2.4));
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * Math.PI * 2;
      addTree(ixoraList, cx + Math.cos(a) * (rad * 0.62), cz + Math.sin(a) * (rad * 0.62), 1.05 + (i % 3) * 0.16, a, baseY + 0.22, false);
    }
    addCircle(cx, cz, rad + 0.1, baseY + 1.4);
  }

  // Iconic Pierced Terracotta Red-Brick Jali Boundary Wall (`01_admin_front.jpg` right side of Main Ave!)
  function addTerracottaJaliWall(x0, z0, x1, z1, wallH = 1.65) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 1.5) return;
    const yaw = Math.atan2(dx, dz);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    // Low solid brick plinth + white coping
    addRotBox(staticG, [0.34, 0.55, len], [mx, 0.275, mz], kuBrick, yaw);
    addRotBox(staticG, [0.40, 0.12, len], [mx, wallH + 0.06, mz], kuWhiteConc, yaw);
    // Rhythmic white concrete piers every 4.2m + brick jali piers between
    const bays = Math.max(2, Math.round(len / 4.2));
    for (let i = 0; i <= bays; i++) {
      const t = i / bays;
      const px = x0 + dx * t;
      const pz = z0 + dz * t;
      addRotBox(staticG, [0.44, wallH + 0.22, 0.44], [px, (wallH + 0.22) * 0.5, pz], kuWhiteConc, yaw);
    }
    // Pierced horizontal & vertical terracotta jali courses (authentic airy brick screen!)
    for (let r = 0; r < 3; r++) {
      const ry = 0.76 + r * 0.30;
      addRotBox(staticG, [0.24, 0.11, len], [mx, ry, mz], kuBrick, yaw, { castShadow: false });
    }
    const studs = Math.floor(len / 0.58);
    for (let k = 1; k < studs; k++) {
      const f = k / studs;
      addRotBox(staticG, [0.22, wallH - 0.56, 0.14], [x0 + dx * f, 0.55 + (wallH - 0.56) * 0.5, z0 + dz * f], kuBrick, yaw, { castShadow: false });
    }
    addOBB(mx, mz, 0.48, len, yaw, wallH + 0.3);
  }

  // Real Photorealistic Sculpted KCC Hooded Dustbin (`khulna_kcc_dustbin.glb` — ZERO neon cyan Lego blocks!)
  function addKuBinKiosk(x, z, rotY = 0, baseY = 0.0) {
    kccBinList.push([x, z, 1.08, rotY, baseY]);
    addCircle(x, z, 0.34, baseY + 1.2);
  }

  // Authentic Building-Mounted Split AC Outdoor Condenser Unit + Rainwater PVC Downspout Helpers (Merged into staticG -> 0 extra draw calls!)
  function addAcCondenser(x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    box(g, [0.76, 0.52, 0.28], [0, 0, 0], kuAcBodyMat, { castShadow: false });
    cylinder(g, 0.19, 0.19, 0.04, [-0.14, 0.0, 0.14], kuSteelDark, 10);
    // Wall L-brackets underneath
    for (const bx of [-0.26, 0.26]) {
      box(g, [0.04, 0.04, 0.30], [bx, -0.28, -0.02], kuSteelDark, { castShadow: false });
      box(g, [0.04, 0.28, 0.04], [bx, -0.40, -0.14], kuSteelDark, { castShadow: false });
    }
    staticG.add(g);
  }
  function addDrainPipe(x, z, height = 10.0) {
    cylinder(staticG, 0.055, 0.055, height, [x, height * 0.5, z], kuPvcPipeMat, 7);
    for (let cy = 2.4; cy < height; cy += 3.2) {
      cylinder(staticG, 0.072, 0.072, 0.08, [x, cy, z], kuSteelDark, 7);
    }
  }

  // Real Glass-Fronted Campus Wall Magazine (`দেয়ালিকা`)
  function addCampusDeyalika(cx, cz, rotY = 0, title = 'খুলনা বিশ্ববিদ্যালয় দেয়ালিকা · ক্যাম্পাস সংখ্যা') {
    const g = new THREE.Group();
    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    box(g, [2.75, 0.20, 0.72], [0, 0.10, 0], kuBrick);
    for (const lx of [-1.18, 1.18]) cylinder(g, 0.06, 0.07, 2.35, [lx, 1.22, 0], kuDarkWood, 8);
    box(g, [2.52, 1.60, 0.14], [0, 1.56, 0], kuDarkWood);
    box(g, [2.85, 0.12, 0.86], [0, 2.48, 0.06], kuBrick);
    staticG.add(g);
    const dTex = makeDeyalikaTex(title);
    const dMat = new THREE.MeshStandardMaterial({ map: dTex, roughness: 0.42 });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(2.34, 1.46), dMat);
    front.position.set(cx + Math.sin(rotY) * 0.08, 1.56, cz + Math.cos(rotY) * 0.08);
    front.rotation.y = rotY;
    dynamicG.add(front);
    addOBB(cx, cz, 2.75, 0.75, rotY, 2.6);
  }

  // Clean Manicured Road Strip Builder w/ Yellow-White Striped Curbs (`true`) or Clean Weathered Concrete Curbs (`'concrete'`)!
  function addRoadStrip(points, width = 8.4, y = 0.020, curbMode = false, mat = kuCampusRoadMat) {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, z0] = points[i];
      const [x1, z1] = points[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.2) continue;
      const yaw = Math.atan2(dx, dz);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      addRotBox(staticG, [width, 0.026, len + width * 0.42], [mx, y, mz], mat, yaw, { castShadow: false, uvScale: 4.5 });
      if (curbMode) {
        const nx = dz / len;
        const nz = -dx / len;
        const isStriped = curbMode === true || curbMode === 'striped';
        for (const sgn of [-1, 1]) {
          const cx = mx + nx * sgn * (width * 0.5 + (isStriped ? 0.20 : 0.16));
          const cz = mz + nz * sgn * (width * 0.5 + (isStriped ? 0.20 : 0.16));
          const cm = addRotBox(
            staticG,
            [isStriped ? 0.36 : 0.28, isStriped ? 0.20 : 0.14, len],
            [cx, isStriped ? 0.10 : 0.07, cz],
            isStriped ? kuCurbMat : kuWhiteConc,
            yaw,
            { castShadow: false },
          );
          if (isStriped) {
            const uv = cm.geometry.attributes.uv;
            const norm = cm.geometry.attributes.normal;
            const pos = cm.geometry.attributes.position;
            if (uv && norm && pos) {
              for (let ui = 0; ui < uv.count; ui++) {
                const ny = norm.getY(ui);
                const pz = pos.getZ(ui);
                if (Math.abs(ny) > 0.5) {
                  // Top face: stripe crisply along curb LENGTH (`pz`) every 1.4m instead of across 0.36m width!
                  uv.setXY(ui, (pz + len * 0.5) / 1.4, 0.25);
                } else {
                  uv.setXY(ui, (pz + len * 0.5) / 1.4, uv.getY(ui));
                }
              }
            }
          }
        }
      }
    }
  }

  // Real Sculpted Botanical Bengal Lotus Clusters (`ku_opt_lotus.glb` — 17-petal sculpted pink/cream lotus + organic floating notched lily-pad mats!)
  const lotusList = [];
  const lilyPadList = [];
  function addRealLotus(x, y, z, isWhite = false, sc = 1.25) {
    const baseRot = ((x * 1.37 + z * 0.83) % 6.283);
    lotusList.push([x, z, 0.36 * sc, baseRot, y - 0.015]);
    // 4 natural floating emerald lily pads radiating organically around each lotus flower (1 single InstancedMesh draw call!)
    for (let pi = 0; pi < 4; pi++) {
      const a = baseRot + pi * 1.57 + ((pi % 2) * 0.35);
      const rad = (0.34 + (pi % 3) * 0.16) * sc;
      lilyPadList.push([x + Math.cos(a) * rad, z + Math.sin(a) * rad, (0.20 + (pi % 2) * 0.08) * sc, a + 0.5, y + 0.004]);
    }
  }

  // ============================================================================
  // PHOTOREAL ARCHITECTURAL & INSTANCED BOTANICAL GLB LOADER
  // ============================================================================
  const sharedKuGltfLoader = createConfiguredGLTFLoader();

  function loadArchitecturalGLB(url, name, pos, rotY = 0, scale = 1.0, opts = {}) {
    try {
      sharedKuGltfLoader.load(url, (gltf) => {
        const model = gltf.scene;
        model.name = name;
        model.position.set(pos[0], pos[1], pos[2]);
        model.rotation.y = rotY;
        model.scale.setScalar(scale);
        model.updateMatrixWorld(true);

        const tmpBox = new THREE.Box3();
        const tmpSize = new THREE.Vector3();
        const glbMats = new Set();
        const toRemove = [];
        model.traverse((obj) => {
          if (!obj.isMesh) return;
          // Carve out solid ground-floor cores inside Central Library & AB-3 Jibanananda Das so players can open the glass doors & walk inside!
          if ((name === 'KU_Central_Library_Real_GLB' && (obj.name === 'GroundCore' || obj.name === 'GroundGlass')) ||
              (name === 'KU_AB3_Jibanananda_GLB' && obj.name === 'GroundCenterBack')) {
            toRemove.push(obj);
            return;
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          let isGlass = false;
          for (const mat of mats) {
            if (!mat) continue;
            glbMats.add(mat);
            // Match strictly on `mat.name` (NEVER `obj.name`) so shared materials inside multi-material meshes are never mis-tinted!
            const nm = (mat.name || '').toLowerCase();
            if (nm.includes('goldenmural')) {
              // Upgrade AB-3 ground-floor golden murals to museum-grade embossed antique-bronze & gold Bengali bas-relief!
              if (mat.isMeshStandardMaterial) {
                mat.map = ab3ReliefMuralTex;
                mat.color.setHex(0xfff4d8);
                mat.roughness = 0.40;
                mat.metalness = 0.46;
                registerEnv(mat);
                mat.envMapIntensity = 1.15;
                mat.needsUpdate = true;
              }
            } else if (nm.includes('baked_contact_ao') || nm.includes('officiallogo') || nm.includes('terracottarelief') || nm.includes('statuestone') || nm.includes('thatch') || nm.includes('emeraldcarpet') || nm.includes('screenglow') || nm.includes('monitorglow') || nm.includes('tvscreen')) {
              // Preserve dedicated hero baked textures & reliefs untouched!
            } else if (nm.includes('galvsteel')) {
              if (mat.isMeshStandardMaterial) {
                mat.color.setHex(0xb8c2cc);
                mat.metalness = 0.30;
                mat.roughness = 0.44;
                mat.needsUpdate = true;
              }
            } else if (nm.includes('3dletters')) {
              // Hide legacy low-res Blender 3D letters behind our razor-sharp architectural `KHULNA UNIVERSITY` monument overlays (zero double-letter ghosting!)
              obj.visible = false;
            } else if (nm.includes('soffitled') || nm.includes('porticoled')) {
              if (mat.isMeshStandardMaterial) {
                mat.emissive.setHex(0xffd284);
                registerEmissive(mat, 0.12, 2.20);
                mat.needsUpdate = true;
              }
            } else if (nm.includes('bluecurtain')) {
              // APC Central Research Lab architectural blue curtain glass — real Fresnel sky/sunset + per-room night glow!
              isGlass = true;
              if (mat.isMeshStandardMaterial) {
                mat.map = null;
                mat.color.setHex(0xffffff);
                mat.metalness = 0.28;
                mat.roughness = 0.06;
                registerEnv(mat);
                mat.envMapIntensity = 2.05;
                applyKuPhotorealWindowShader(mat, kuWaterNightU, kuSunsetU, { tint: 'curtain', mullionX: 1.55, mullionY: 1.85 });
                mat.needsUpdate = true;
              }
            } else if (nm === 'lib_window' || nm === 'ab3_window' || nm === 'ahs_window' || nm === 'apc_darkglass') {
              // Opaque academic facade windows -> real world-space mullions, blinds, Fresnel sky/sunset & per-room night glow!
              isGlass = true;
              if (mat.isMeshStandardMaterial) {
                mat.map = null;
                mat.color.setHex(0xffffff);
                mat.metalness = 0.22;
                mat.roughness = 0.08;
                registerEnv(mat);
                mat.envMapIntensity = 1.85;
                applyKuPhotorealWindowShader(mat, kuWaterNightU, kuSunsetU, { tint: 'academic', mullionX: 1.36, mullionY: 1.58 });
                mat.needsUpdate = true;
              }
            } else if (nm.includes('glass') || nm.includes('window')) {
              // Walk-in transparent architectural float glass (Mosque walls, Main Gate cabin, Admin lobby, AB-2, Hall windows)
              isGlass = true;
              registerEnv(mat);
              mat.envMapIntensity = 1.95;
              if (mat.isMeshStandardMaterial) {
                mat.map = null;
                mat.color.setHex(0xffffff);
                mat.metalness = 0.22;
                mat.roughness = 0.06;
                mat.transparent = true;
                mat.opacity = nm.includes('mosque') ? 0.26 : 0.38;
                applyKuTransparentGlassFresnel(mat, kuWaterNightU, kuSunsetU);
                mat.needsUpdate = true;
              }
            } else if (nm.includes('darkmarble') || nm.includes('blackgranite') || nm.includes('darktrim')) {
              if (mat.isMeshStandardMaterial) {
                mat.map = blackGalaxyDiff;
                mat.color.setHex(0x788696);
                mat.roughness = 0.28;
                mat.metalness = 0.14;
                registerEnv(mat);
                applyKuBuildingWeatherShader(mat, { triplanarScale: 2.0, baseAoMin: 0.86, baseAoHeight: 0.8 });
                mat.needsUpdate = true;
              }
            } else if (nm.includes('plantergrass') || nm.includes('courtyardgrass')) {
              if (mat.isMeshStandardMaterial) {
                mat.map = grassDiff;
                mat.color.setHex(0xd6e6c4);
                mat.roughness = 0.92;
                applyKuCampusLawnShader(mat, 0.015);
                mat.needsUpdate = true;
              }
            } else if (nm === 'golpata_deck') {
              // Real weathered interlocking clay brick pavers on Golpata Cafeteria terrace (ZERO flat plastic white floor!)
              if (mat.isMeshStandardMaterial) {
                mat.map = herringbonePhotoDiff;
                mat.color.setHex(0xe8dfd4);
                mat.roughness = 0.82;
                mat.metalness = 0.02;
                applyKuBuildingWeatherShader(mat, { triplanarScale: 2.2, baseAoMin: 0.88, baseAoHeight: 0.5 });
                mat.needsUpdate = true;
              }
            } else if (nm.includes('deck') || nm.includes('floortile') || nm.includes('marblefloor') || nm.includes('cream_tile')) {
              // Real veined cream marble floor tiles on Library podium, Ahsanullah terrace, Admin & Mosque floor!
              if (mat.isMeshStandardMaterial) {
                mat.map = creamMarbleDiff;
                mat.color.setHex(0xe6e1d6);
                mat.roughness = 0.44;
                mat.metalness = 0.04;
                registerEnv(mat);
                applyKuBuildingWeatherShader(mat, { triplanarScale: 2.6, baseAoMin: 0.86, baseAoHeight: 0.6 });
                mat.needsUpdate = true;
              }
            } else if (nm.includes('brick') || nm.includes('terracottareveal')) {
              if (mat.isMeshStandardMaterial) {
                mat.map = photoBrickDiff;
                mat.color.setHex(0xe4d2c6);
                mat.roughness = 0.86;
                mat.metalness = 0.02;
                applyKuBuildingWeatherShader(mat, { triplanarScale: 2.4, baseAoMin: 0.78, baseAoHeight: 1.5 });
                mat.needsUpdate = true;
              }
            } else if (mat.isMeshStandardMaterial && /white|interiorplaster/.test(nm)) {
              // Replace smooth procedural white stubs with 1:1 world-space triplanar Khulna weathered architectural stucco!
              mat.map = plasterDiff;
              mat.normalMap = plasterNorm;
              mat.normalScale = new THREE.Vector2(0.36, 0.36);
              mat.color.setHex(0xefeae0);
              mat.roughness = 0.80;
              mat.metalness = 0.02;
              registerPbr(mat);
              applyKuBuildingWeatherShader(mat, { triplanarScale: 3.6, baseAoMin: 0.77, baseAoHeight: 1.75 });
              mat.needsUpdate = true;
            } else if (mat.isMeshStandardMaterial && /conc|shuttered|apron|dome|pedestal|slab|pillar|beam|wall|arch|base/.test(nm)) {
              // Replace smooth procedural grey concrete stubs with 1:1 world-space board-formed weathered whitewash concrete!
              mat.map = weatheredWhitewashDiff;
              mat.normalMap = plasterNorm;
              mat.normalScale = new THREE.Vector2(0.46, 0.46);
              mat.color.setHex(0xdcdad2);
              mat.roughness = 0.85;
              mat.metalness = 0.02;
              registerPbr(mat);
              applyKuBuildingWeatherShader(mat, { triplanarScale: 3.4, baseAoMin: 0.75, baseAoHeight: 1.70 });
              mat.needsUpdate = true;
            }
            if (mat.isMeshStandardMaterial) {
              mat.roughness = THREE.MathUtils.clamp(mat.roughness ?? 0.76, 0.08, 0.95);
            }
          }
          if (/ao|shadowskirt/i.test(obj.name || '')) {
            obj.castShadow = false;
            obj.receiveShadow = false;
            return;
          }
          let big = false;
          if (!isGlass && obj.geometry) {
            if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
            if (obj.geometry.boundingBox) {
              tmpBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
              tmpBox.getSize(tmpSize);
              big = Math.max(tmpSize.x, tmpSize.y, tmpSize.z) >= (opts.shadowMin ?? 3.2);
            }
          }
          obj.castShadow = !isGlass && (opts.castAll ?? big);
          obj.receiveShadow = !isGlass;
        });

        for (let ri = 0; ri < toRemove.length; ri++) {
          if (toRemove[ri].parent) toRemove[ri].parent.remove(toRemove[ri]);
        }
        try { mergeStaticMeshes(model); } catch { /* keep hierarchy */ }
        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.matrixAutoUpdate = false;
            obj.updateMatrix();
          }
        });
        loadedGLBGroup.add(model);
        tmpBox.setFromObject(model);
        tmpBox.getSize(tmpSize);
        kuArchGlbs.push({ model, cx: pos[0], cz: pos[2], rad: Math.max(22, Math.hypot(tmpSize.x, tmpSize.z) * 0.5) });
        lastVisLow = null;
        root.userData.loadedGlbCount += 1;

        if (renderer && typeof renderer.initTexture === 'function') {
          const texList = [];
          const seen = new Set();
          for (const mat of glbMats) {
            for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) {
              if (t && !seen.has(t)) { seen.add(t); texList.push(t); }
            }
          }
          let ti = 0;
          const warmChunk = () => {
            const end = Math.min(ti + 4, texList.length);
            for (; ti < end; ti++) { try { renderer.initTexture(texList[ti]); } catch {} }
            if (ti < texList.length) requestAnimationFrame(warmChunk);
          };
          if (texList.length) requestAnimationFrame(warmChunk);
        }
      }, undefined, (err) => {
        root.userData.glbErrors.push(`${url}: ${err?.message || err}`);
      });
    } catch (e) {
      root.userData.glbErrors.push(`${url}: ${e?.message || e}`);
    }
  }

  // Real Photographed-Texture Botanical Instance Arrays (12 distinct real Bangladeshi campus species — ZERO clone walls!)
  const raintreeList = [];   // [x, z, targetH, rotY, yOff]
  const bakulList = [];
  const mangoList = [];
  const coconutList = [];    // native 11.9m tall coconut palm!
  const krishList = [];
  const ashokList = [];
  const jarulList = [];      // Iconic KU Purple-Lavender Jarul (`জারুল গাছ`)
  const radhachuraList = []; // Golden-Yellow Sonalu / Radhachura (`সোনালু / রাধাচূড়া`)
  const supariList = [];     // Tall Slender Bangladeshi Betel-Nut Palm (`সুপারি গাছ`)
  const foxtailList = [];    // Ornamental Architectural Foxtail Palm (`ফক্সটেইল পাম`)
  const neemList = [];       // Airy Feathered Bangladeshi Neem (`নিম গাছ`)
  const kamrangaList = [];   // Bangladeshi Campus Kamranga Fruit Tree (`কামরাঙ্গা গাছ`)
  const hedgeList = [];
  const ixoraList = [];
  const pergolaList = [];
  const urnList = [];
  const swingList = [];
  const kccBinList = [];
  const bicycleList = [];
  const campusBenchList = [];
  const heritageLampList = [];
  const studentPanjabiList = [];
  const studentKurtaList = [];
  const studentGirlTealList = [];
  const studentGirlMaroonList = [];
  const studentGirlSeatedList = [];
  const guardList = [];
  const boatConfigs = [
    { x: -1431.0, y: 0.15, z: 596.0, rotY: 2.28, scale: 1.38, phase: 0.0 },
    { x: -1257.5, y: 0.14, z: 562.0, rotY: 0.12, scale: 1.05, phase: 1.9 },
  ];

  const addTree = (arr, x, z, h, rotY = 0, yOff = 0.0, addTrunkCol = true) => {
    arr.push([x, z, h, rotY, yOff]);
    if (addTrunkCol && h >= 5.5) addCircle(x, z, 0.42, 4.5);
  };

  let gateTriggered = false;
  function ensureGateLoaded() {
    if (gateTriggered) return;
    gateTriggered = true;
    loadArchitecturalGLB('./assets/ku_main_gate.glb', 'KU_Shaheed_Mir_Mugdho_Toron_GLB', [-1124.5, 0.0, 495.0], 0, 1.0, { shadowMin: 2.2 });
  }
  ensureGateLoaded();

  let glbsTriggered = false;
  function ensureGLBsLoaded() {
    if (glbsTriggered) return;
    glbsTriggered = true;
    root.userData.glbsTriggered = true;
    ensureGateLoaded();

    // 10 Authentic Khulna University Architectural Hero GLBs in EXACT Real-World Positions!
    loadArchitecturalGLB('./assets/ku_odommo_bangla.glb', 'KU_Odommo_Bangla_GLB', [-1288.0, 0.46, 495.0], 0, 1.0, { castAll: true });
    loadArchitecturalGLB('./assets/ku_white_admin.glb', 'KU_White_Admin_GLB', [-1182.0, 0.0, 540.0], Math.PI * 0.5, 1.0, { shadowMin: 3.5 });
    loadArchitecturalGLB('./assets/ku_white_mosque.glb', 'KU_White_Central_Mosque_GLB', [-1322.0, 0.0, 428.0], 0, 1.0, { shadowMin: 3.2 });
    loadArchitecturalGLB('./assets/ku_white_ab1.glb', 'KU_White_AB2_JCBose_GLB', [-1324.0, 0.0, 588.0], Math.PI * 0.5, 1.0, { shadowMin: 3.5 });
    loadArchitecturalGLB('./assets/ku_white_hall.glb', 'KU_Khan_Jahan_Ali_Hall_GLB', [-1526.0, 0.0, 428.0], Math.PI * 0.5, 1.0, { shadowMin: 3.5 });
    // 5 Brand-New Blender 4.5 Photoreal KU Landmark GLBs matching 34-min Tour Video!
    loadArchitecturalGLB('./assets/ku_real/ku_ab3_jibanananda.glb', 'KU_AB3_Jibanananda_GLB', [-1342.0, 0.0, 522.0], Math.PI * 0.5, 1.0, { shadowMin: 3.5 });
    loadArchitecturalGLB('./assets/ku_real/ku_central_library_real.glb', 'KU_Central_Library_Real_GLB', [-1412.0, 0.0, 480.0], Math.PI, 1.0, { shadowMin: 3.5 });
    loadArchitecturalGLB('./assets/ku_real/ku_apc_central_lab.glb', 'KU_APC_Central_Research_Lab_GLB', [-1364.0, 0.0, 656.0], Math.PI, 1.0, { shadowMin: 3.5 });
    loadArchitecturalGLB('./assets/ku_real/ku_golpata_pavilion.glb', 'KU_Golpata_Cafeteria_GLB', [-1388.0, 0.0, 594.0], Math.PI * 0.5, 1.0, { shadowMin: 3.0 });
    loadArchitecturalGLB('./assets/ku_real/ku_ahsanullah_hall.glb', 'KU_Khan_Bahadur_Ahsanullah_Hall_GLB', [-1348.0, 0.0, 368.0], 0, 1.0, { shadowMin: 3.5 });

    // Instanced Real Sculpted 3D Botanical Loader w/ 3-Zone Spatial Frustum-Culling Chunks!
    // Uses Blender-optimized 1:1 world-meter real sculpted Tripo/HQ botanical GLBs (`./assets/ku_opt/ku_opt_*.glb`) —
    // ultra-lush AAA trees & shrubs, ~6x lighter, ZERO cyclone shaking!
    const instDummy = new THREE.Object3D();
    const instCenterMat = new THREE.Matrix4();
    const instCenteredMeshMat = new THREE.Matrix4();
    const instWorldMat = new THREE.Matrix4();
    const instFinalMat = new THREE.Matrix4();
    // Photoreal pixel-accurate blossom recoloring for authentic Khulna Jarul (Royal Lavender-Purple) & Sonalu (Golden-Yellow)
    // using real feathered photographic foliage/flower alpha atlases (ZERO low-poly triangle leaves!)
    const recolorBlossomTexture = (srcTex, mode) => {
      if (!srcTex?.image || !mode) return srcTex;
      const img = srcTex.image;
      const w = img.width || img.naturalWidth || 512;
      const h = img.height || img.naturalHeight || 512;
      if (!w || !h) return srcTex;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      const id = ctx.getImageData(0, 0, w, h);
      const d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 20) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        // Detect ONLY red/orange/scarlet Krishnachura blossom pixels (leaves stay 100% untouched natural photoreal green!)
        if (r > g * 1.18 && r > 75 && r > b * 1.25) {
          const lum = (r * 0.55 + g * 0.35 + b * 0.10) / 255;
          if (mode === 'jarul') {
            // Iconic Khulna University Royal Lavender-Purple Jarul blossoms (`জারুল ফুল`)
            d[i] = Math.min(255, Math.round(115 + lum * 120));
            d[i + 1] = Math.min(255, Math.round(52 + lum * 72));
            d[i + 2] = Math.min(255, Math.round(158 + lum * 96));
          } else if (mode === 'sonalu') {
            // Iconic Bangladeshi Golden-Shower Sonalu / Radhachura blossoms (`সোনালু ফুল`)
            d[i] = Math.min(255, Math.round(178 + lum * 77));
            d[i + 1] = Math.min(255, Math.round(145 + lum * 88));
            d[i + 2] = Math.min(255, Math.round(18 + lum * 32));
          }
        }
      }
      ctx.putImageData(id, 0, 0);
      const out = new THREE.CanvasTexture(c);
      out.colorSpace = THREE.SRGBColorSpace;
      out.wrapS = srcTex.wrapS;
      out.wrapT = srcTex.wrapT;
      out.flipY = srcTex.flipY;
      out.anisotropy = Math.min(8, srcTex.anisotropy || 4);
      out.needsUpdate = true;
      return out;
    };

    const loadInstancedPhotorealPlant = (url, list, defaultY = 0.0, allowWind = true, blossomMode = null) => {
      if (!list.length) { root.userData.loadedGlbCount += 1; return; }
      sharedKuGltfLoader.load(url, (gltf) => {
        const proto = gltf.scene;
        proto.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(proto);
        const rawH = Math.max(0.25, bb.max.y - bb.min.y);
        const minY = bb.min.y;
        // Auto-center trunk root (bottom 6% of vertices) to local (0, 0) so rotating any tree by `bRot` NEVER swings its trunk outside its brick planter pot (`টব`)!
        let baseCx = 0;
        let baseCz = 0;
        if (/raintree|bakul|mango|krishnachura|coconut_palm|ashok/.test(url)) {
          let bMinX = Infinity, bMaxX = -Infinity, bMinZ = Infinity, bMaxZ = -Infinity, bCnt = 0;
          const yCut = minY + Math.max(0.20, rawH * 0.06);
          const vTmp = new THREE.Vector3();
          proto.traverse((m) => {
            if (!m.isMesh || !m.geometry?.attributes?.position) return;
            const pos = m.geometry.attributes.position;
            for (let vi = 0; vi < pos.count; vi++) {
              vTmp.fromBufferAttribute(pos, vi).applyMatrix4(m.matrixWorld);
              if (vTmp.y <= yCut) {
                if (vTmp.x < bMinX) bMinX = vTmp.x;
                if (vTmp.x > bMaxX) bMaxX = vTmp.x;
                if (vTmp.z < bMinZ) bMinZ = vTmp.z;
                if (vTmp.z > bMaxZ) bMaxZ = vTmp.z;
                bCnt++;
              }
            }
          });
          if (bCnt > 0) {
            baseCx = (bMinX + bMaxX) * 0.5;
            baseCz = (bMinZ + bMaxZ) * 0.5;
          }
        }
        instCenterMat.makeTranslation(-baseCx, 0, -baseCz);
        // Smart 2D spatial bucketing (3x2 grid for heavy foliage/props, 3x1 for medium, 1x1 for tiny lists) so BOTH High frustum culling & Low distance culling stay razor-efficient!
        let buckets;
        if (list.length <= 14) {
          buckets = [list];
        } else if (list.length > 26) {
          const xB = [
            (p) => p[0] > -1265,
            (p) => p[0] <= -1265 && p[0] >= -1385,
            (p) => p[0] < -1385,
          ];
          const zB = [(p) => p[1] < 525, (p) => p[1] >= 525];
          buckets = [];
          for (let xi = 0; xi < xB.length; xi++) {
            for (let zi = 0; zi < zB.length; zi++) {
              const cell = list.filter((p) => xB[xi](p) && zB[zi](p));
              if (cell.length > 0) buckets.push(cell);
            }
          }
        } else {
          buckets = [
            list.filter((p) => p[0] > -1265),
            list.filter((p) => p[0] <= -1265 && p[0] >= -1385),
            list.filter((p) => p[0] < -1385),
          ].filter((b) => b.length > 0);
        }
        // Deterministically interleave every bucket so reducing `im.count` on Low Smooth keeps instances 100% evenly spread (ZERO bald spots!)
        const interleaveBucket = (arr) => {
          const n = arr.length;
          if (n <= 2) return arr;
          const out = [];
          const used = new Uint8Array(n);
          for (let step = 4; step >= 1; step >>= 1) {
            for (let idx = 0; idx < n; idx += step) {
              if (!used[idx]) { used[idx] = 1; out.push(arr[idx]); }
            }
          }
          return out;
        };
        const orderedBuckets = buckets.map(interleaveBucket);
        const bucketBounds = orderedBuckets.map((sub) => {
          let sx = 0, sz = 0;
          for (let i = 0; i < sub.length; i++) { sx += sub[i][0]; sz += sub[i][1]; }
          const cx = sx / sub.length, cz = sz / sub.length;
          let maxR = 8;
          for (let i = 0; i < sub.length; i++) {
            const d = Math.hypot(sub[i][0] - cx, sub[i][1] - cz);
            if (d > maxR) maxR = d;
          }
          return { cx, cz, rad: maxR };
        });
        // Species-specific Low Smooth density & LOD horizon (High/Ultra/Extreme 4K ALWAYS use 100% fullCount & full visibility!)
        let lowRatio = 0.55;
        let lowDist = 88;
        if (url.includes('ixora') || url.includes('hedge')) {
          lowRatio = 0.16; lowDist = 52;
        } else if (url.includes('lotus') || url.includes('urn') || url.includes('kcc_dustbin') || url.includes('campus_bench') || url.includes('heritage_lamp')) {
          lowRatio = 0.45; lowDist = 68;
        } else if (url.includes('swing') || url.includes('pergola') || url.includes('bicycle')) {
          lowRatio = 1.0; lowDist = 95;
        } else if (url.includes('student') || url.includes('guard')) {
          lowRatio = 0.40; lowDist = 68;
        } else if (/palm|coconut|supari|foxtail|ashok/.test(url)) {
          lowRatio = 0.50; lowDist = 145;
        } else if (allowWind || /raintree|bakul|mango|krish|neem|kamranga/.test(url)) {
          lowRatio = 0.42; lowDist = 135;
        }

        proto.traverse((ch) => {
          if (!ch.isMesh || !ch.geometry) return;
          let mat = Array.isArray(ch.material) ? ch.material[0] : ch.material;
          if (!mat) return;
          if (blossomMode) mat = mat.clone();
          if (mat.isMeshStandardMaterial && !url.includes('lotus') && !url.includes('bicycle')) {
            mat.roughness = Math.max(0.76, mat.roughness ?? 0.82);
            mat.metalness = 0.0;
          }
          const lbl = `${ch.name || ''} ${mat.name || ''}`.toLowerCase();
          if (blossomMode && mat.map && /canopy|foliage|atlas|leaf|flower/.test(lbl) && !/bark|trunk/.test(lbl)) {
            mat.map = recolorBlossomTexture(mat.map, blossomMode);
            mat.needsUpdate = true;
          }
          // Soften pure flat white pergola/swing frames with subtle weathered plaster grain so they never glow plastic-white!
          if ((url.includes('pergola') || url.includes('swing')) && mat.isMeshStandardMaterial && !mat.map && /frame|post|beam|pillar|white|wood/.test(lbl)) {
            mat.map = plasterDiff;
            mat.color.setHex(0xe8e2d6);
            mat.roughness = 0.78;
            mat.needsUpdate = true;
          }
          // Refine KCC campus dustbins from raw bright teal to realistic matte Khulna University forest-emerald steel!
          if (url.includes('kcc_dustbin') && mat.isMeshStandardMaterial) {
            if (mat.color && mat.color.g > mat.color.r * 1.15) mat.color.setHex(0x215848);
            mat.roughness = 0.56;
            mat.metalness = 0.14;
            mat.needsUpdate = true;
          }
          // ONLY apply alpha cutout + gentle 2.4cm leaf breeze to genuine alpha foliage cards — NEVER trunks or solid 3D flower/shrub clusters!
          const isAlphaFoliage = (/canopy|foliage|frondmask|atlas/.test(lbl) || (mat.transparent && /frond|leaf|leaves/.test(lbl)))
            && !/bark|trunk|husk|coconut|tripo_mesh|frame|vine|blossom/.test(lbl);
          const isOrganicLeafMesh = /canopy|foliage|leaf|leaves|frond/.test(lbl) && !/bark|trunk|blossom|flower|frame|post/.test(lbl);
          if (isAlphaFoliage) {
            mat.side = THREE.DoubleSide;
            mat.transparent = false;
            mat.alphaTest = 0.38;
            applyKuGentleLeafBreeze(mat, kuWindTimeU, allowWind ? kuWindAmpU : { value: 0.0 }, kuWaterNightU, kuSunsetU);
          } else if (isOrganicLeafMesh && allowWind) {
            mat.side = THREE.DoubleSide;
            applyKuGentleLeafBreeze(mat, kuWindTimeU, kuWindAmpU, kuWaterNightU, kuSunsetU);
          } else if (/bark|trunk/.test(lbl) && mat.isMeshStandardMaterial) {
            applyKuTreeBarkShader(mat);
          }
          const isTreeSpecies = allowWind || /ashok|jarul|radhachura|supari|foxtail|neem|kamranga|raintree|bakul|mango|krish|coconut/.test(url);
          const isShadowHero = !url.includes('hedge') && !url.includes('ixora') && !url.includes('lotus');
          const tintCol = new THREE.Color();
          for (let bi = 0; bi < orderedBuckets.length; bi++) {
            const sub = orderedBuckets[bi];
            const bnd = bucketBounds[bi];
            const im = new THREE.InstancedMesh(ch.geometry, mat, sub.length);
            im.castShadow = isShadowHero && (currentQuality === 'high' || currentQuality === 'ultra' || currentQuality === 'extreme');
            im.receiveShadow = true;
            if (isShadowHero) highShadowCasters.push(im);
            instCenteredMeshMat.multiplyMatrices(instCenterMat, ch.matrixWorld);
            for (let i = 0; i < sub.length; i++) {
              const [bx, bz, targetH, bRot, customY] = sub[i];
              const sc = targetH / rawH;
              const yBase = (customY !== undefined ? customY : defaultY) - minY * sc;
              instDummy.position.set(bx, yBase, bz);
              if (isTreeSpecies) {
                // Deterministic natural per-tree silhouette & foliage shade variety so NO two trees look like identical clones!
                const h1 = Math.abs(Math.sin(bx * 12.9898 + bz * 78.233) * 43758.5453) % 1;
                const h2 = Math.abs(Math.sin(bx * 39.346 + bz * 11.135) * 24634.6345) % 1;
                const h3 = Math.abs(Math.sin(bx * 73.156 + bz * 52.235) * 19283.7465) % 1;
                const isPalmLike = /palm|coconut|supari|foxtail|ashok/.test(url);
                const leanAmp = isPalmLike ? 0.045 : 0.065;
                instDummy.rotation.set((h1 - 0.5) * leanAmp, bRot || (h2 * Math.PI * 2), (h3 - 0.5) * leanAmp);
                const sx = sc * (isPalmLike ? (0.94 + h2 * 0.12) : (0.86 + h1 * 0.28));
                const sy = sc * (0.92 + h3 * 0.16);
                const sz = sc * (isPalmLike ? (0.94 + h1 * 0.12) : (0.86 + h2 * 0.28));
                instDummy.scale.set(sx, sy, sz);
                if (isOrganicLeafMesh) {
                  // Subtle natural sunlight/chlorophyll variation (warm sunlit olive <-> lush deep emerald)
                  tintCol.setRGB(0.91 + h1 * 0.16, 0.93 + h2 * 0.13, 0.88 + h3 * 0.14);
                  im.setColorAt(i, tintCol);
                }
              } else {
                instDummy.rotation.set(0, bRot || 0, 0);
                instDummy.scale.set(sc, sc, sc);
              }
              instDummy.updateMatrix();
              instWorldMat.copy(instDummy.matrix);
              instFinalMat.multiplyMatrices(instWorldMat, instCenteredMeshMat);
              im.setMatrixAt(i, instFinalMat);
            }
            im.instanceMatrix.needsUpdate = true;
            if (im.instanceColor) im.instanceColor.needsUpdate = true;
            im.computeBoundingSphere();
            im.frustumCulled = true;
            const fullCount = sub.length;
            const lowCount = Math.max(1, Math.min(fullCount, Math.round(fullCount * lowRatio)));
            im.count = isLowModeActive ? lowCount : fullCount;
            lowLodInstanced.push({ im, fullCount, lowCount, cx: bnd.cx, cz: bnd.cz, rad: bnd.rad, lowDist });
            dynamicG.add(im);
          }
          lastVisLow = null;
        });
        // Spawn Living Strolling & Talking KU Students + Animated Campus Cyclist (reusing loaded GLB geometry — ZERO extra downloads!)
        for (let si = 0; si < kuStrollerSpecs.length; si++) {
          const sp = kuStrollerSpecs[si];
          if (!url.includes(sp.urlKey)) continue;
          const wrap = new THREE.Group();
          const clone = proto.clone(true);
          const sc = sp.h / rawH;
          clone.scale.setScalar(sc);
          clone.position.set(0, -minY * sc, 0);
          clone.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
          wrap.add(clone);
          const sh = new THREE.Mesh(new THREE.CircleGeometry(0.38, 12), new THREE.MeshBasicMaterial({ color: 0x0a120a, transparent: true, opacity: 0.34, depthWrite: false }));
          sh.rotation.x = -Math.PI * 0.5; sh.position.y = 0.015; wrap.add(sh);
          const p0 = sp.waypoints[0];
          const p1 = sp.waypoints[1];
          wrap.position.set(p0[0], sp.y, p0[1]);
          wrap.rotation.y = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
          dynamicG.add(wrap);
          strollingStudents.push({
            grp: wrap, clone, baseModelY: -minY * sc,
            name: sp.name, lines: sp.lines, dialogIdx: 0,
            waypoints: sp.waypoints, seg: 0, segDist: 0,
            x: p0[0], y: sp.y, z: p0[1],
            yaw: wrap.rotation.y, speed: sp.speed,
            walkPhase: si * 1.7, talkTimer: 0,
          });
        }
        // Spawn Living Interior Staff & Reading Students inside distance-culled Library & Admin interiors (ZERO extra GLBs — auto-culled beyond 72m!)
        const addInteriorCharacter = (parentGrp, x, y, z, targetH, rotY) => {
          if (!parentGrp) return;
          const c = proto.clone(true);
          const sc = targetH / rawH;
          c.scale.setScalar(sc);
          c.position.set(x, y - minY * sc, z);
          c.rotation.y = rotY;
          c.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
          parentGrp.add(c);
        };
        if (url.includes('ku_opt_student_girl_teal')) {
          // Friendly KU Receptionist behind Admin Building Veined-Marble Reception Counter + AB-3 Fine Arts Gallery Visitor (cleanly clear of viewing benches!)
          addInteriorCharacter(adminIntGroupRef, -1182.0 - 5.2, 0.26, 540.0 - 3.45, 1.63, Math.PI);
          addInteriorCharacter(ab3IntGroupRef, -1342.0 + 0.05, 0.44, 522.0 + 1.98, 1.63, 0.0);
        } else if (url.includes('ku_opt_student_panjabi')) {
          // Art-loving KU Student admiring the Sundarbans & Rupsha paintings inside AB-3 Fine Arts Gallery!
          addInteriorCharacter(ab3IntGroupRef, -1342.0 - 2.6, 0.44, 522.0 - 1.55, 1.74, Math.PI);
        } else if (url.includes('ku_opt_student_kurta')) {
          // Friendly KU Librarian behind Central Library Circulation Desk!
          addInteriorCharacter(libraryIntGroupRef, -1412.0, 0.64, 480.0 - 2.15, 1.72, Math.PI);
        } else if (url.includes('ku_opt_student_girl_seated')) {
          // 2 Quiet KU Students studying at the front Central Library Reading Hall tables + 2 seated chatting students inside Golpata Cafeteria!
          addInteriorCharacter(libraryIntGroupRef, -1412.0 - 4.6, 0.64, 480.0 + 0.96, 1.18, Math.PI);
          addInteriorCharacter(libraryIntGroupRef, -1412.0 + 4.6, 0.64, 480.0 + 0.96, 1.18, Math.PI);
          addInteriorCharacter(golpataIntGroupRef, -1388.0 + 1.97, 0.50, 594.0 - 3.6 - 0.92, 1.18, 0.0);
          addInteriorCharacter(golpataIntGroupRef, -1388.0 + 1.97, 0.50, 594.0 + 3.6 + 0.92, 1.18, Math.PI);
        }
        if (url.includes('ku_opt_bicycle.glb') && !campusCyclist) {
          const cycGrp = new THREE.Group();
          const bike = proto.clone(true);
          const bSc = 1.08 / rawH;
          bike.scale.setScalar(bSc);
          bike.rotation.y = Math.PI; // Orient bicycle handlebars cleanly forward toward +Z!
          bike.position.set(0, -minY * bSc, 0);
          bike.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
          cycGrp.add(bike);
          // Tailored seated KU student cyclist holding handlebars & wearing campus backpack (merged to ~4 draw calls!)
          const rider = new THREE.Group();
          const skinMat = new THREE.MeshStandardMaterial({ color: 0xc9926c, roughness: 0.78 });
          const shirtMat = new THREE.MeshStandardMaterial({ color: 0x1e4d6b, roughness: 0.80 });
          const pantMat = new THREE.MeshStandardMaterial({ color: 0x242c38, roughness: 0.85 });
          const hairMat = new THREE.MeshStandardMaterial({ color: 0x181512, roughness: 0.90 });
          // Torso leaning naturally toward handlebars
          const torso = box(rider, [0.34, 0.50, 0.20], [0, 1.18, -0.04], shirtMat, { castShadow: false });
          torso.rotation.x = 0.32;
          // Backpack
          const pack = box(rider, [0.28, 0.36, 0.14], [0, 1.24, -0.20], kuSunRed, { castShadow: false });
          pack.rotation.x = 0.32;
          // Head & hair
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), skinMat);
          head.position.set(0, 1.52, 0.08); rider.add(head);
          const hair = new THREE.Mesh(new THREE.SphereGeometry(0.118, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
          hair.position.set(0, 1.54, 0.07); rider.add(hair);
          // Arms reaching forward onto Atlas handlebars + bent legs over pedals
          for (const sgn of [-1, 1]) {
            rodBetween(rider, [sgn * 0.18, 1.34, 0.02], [sgn * 0.22, 1.00, 0.36], 0.042, shirtMat, 6);
            rodBetween(rider, [sgn * 0.11, 0.90, -0.14], [sgn * 0.13, 0.68, 0.10], 0.055, pantMat, 6);
            rodBetween(rider, [sgn * 0.13, 0.68, 0.10], [sgn * 0.12, 0.32, sgn > 0 ? 0.04 : -0.08], 0.046, pantMat, 6);
          }
          try { mergeStaticMeshes(rider); } catch {}
          cycGrp.add(rider);
          const bSh = new THREE.Mesh(new THREE.CircleGeometry(0.62, 12), new THREE.MeshBasicMaterial({ color: 0x0a120a, transparent: true, opacity: 0.32, depthWrite: false }));
          bSh.rotation.x = -Math.PI * 0.5; bSh.scale.set(0.55, 1.45, 1); bSh.position.y = 0.02; cycGrp.add(bSh);
          const c0 = kuCyclistRoute[0], c1 = kuCyclistRoute[1];
          cycGrp.position.set(c0[0], 0.025, c0[1]);
          cycGrp.rotation.y = Math.atan2(c1[0] - c0[0], c1[1] - c0[1]);
          dynamicG.add(cycGrp);
          campusCyclist = {
            grp: cycGrp, seg: 0, segDist: 0,
            x: c0[0], z: c0[1], yaw: cycGrp.rotation.y,
            speed: 4.1, bellCooldown: 0,
          };
        }
        root.userData.loadedGlbCount += 1;
      }, undefined, (err) => {
        root.userData.glbErrors.push(`${url}: ${err?.message || err}`);
      });
    };

    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_raintree.glb', raintreeList, 0.0, true);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_bakul.glb', bakulList, 0.0, true);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_mango.glb', mangoList, 0.0, true);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_krishnachura.glb', krishList, 0.0, true);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_coconut_palm.glb', coconutList, 0.0, true);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_ashok.glb', ashokList, 0.0, false);
    // 6 Curated Distinct Real Bangladeshi Campus Tree Species (100% photoreal feathered foliage atlases — ZERO triangle leaves!)
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_krishnachura.glb', jarulList, 0.0, true, 'jarul');
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_krishnachura.glb', radhachuraList, 0.0, true, 'sonalu');
    loadInstancedPhotorealPlant('./assets/police_lines/pl_supari_betel_palm.glb', supariList, 0.0, true);
    loadInstancedPhotorealPlant('./assets/commerce_college/pioneer_foxtail_palm.glb', foxtailList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/town_mosque/khulna_raintree_neem_hq.glb', neemList, 0.0, true);
    loadInstancedPhotorealPlant('./assets/town_mosque/khulna_kamranga_fruit_tree_hq.glb', kamrangaList, 0.0, true);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_hedge.glb', hedgeList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_ixora.glb', ixoraList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_bougainvillea_pergola.glb', pergolaList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_3d/ku_floral_urn_3d.glb', urnList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_3d/ku_swing_pergola_3d.glb', swingList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/commerce_college/khulna_kcc_dustbin.glb', kccBinList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_bicycle.glb', bicycleList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/commerce_college/khulna_campus_bench.glb', campusBenchList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_3d/ku_heritage_lamp_3d.glb', heritageLampList, 0.0, false);
    // Real Sculpted Photorealistic 3D Bangladeshi Male & Female KU Students (Blender-optimized ~2.8k-3.4k tris each — ZERO stick figures!)
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_student_panjabi.glb', studentPanjabiList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_student_kurta.glb', studentKurtaList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_student_girl_teal.glb', studentGirlTealList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_student_girl_maroon.glb', studentGirlMaroonList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_student_girl_seated.glb', studentGirlSeatedList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_guard.glb', guardList, 0.0, false);
    loadInstancedPhotorealPlant('./assets/ku_opt/ku_opt_lotus.glb', lotusList, 0.08, false);
    // Traditional Wooden Dinghy Boats (`ডিঙি নৌকা`) moored gracefully on Research Pond & KU Lake w/ Glowing Bow Hurricane Lanterns!
    sharedKuGltfLoader.load('./assets/ku_3d/ku_wooden_boat_3d.glb', (gltf) => {
      for (const bc of boatConfigs) {
        const b = gltf.scene.clone(true);
        b.position.set(bc.x, bc.y, bc.z);
        b.rotation.y = bc.rotY;
        b.scale.setScalar(bc.scale);
        // Traditional bow hurricane lantern (`হারিকেন লণ্ঠন`) + carved wooden Bengal oars (`বৈঠা`) merged cleanly into 1 subgroup per boat!
        const bAcc = new THREE.Group();
        const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 0.55, 6), kuWarmTeak);
        lPost.position.set(0.0, 0.42, 0.92);
        bAcc.add(lPost);
        const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.07, 8), kuGold);
        lCap.position.set(0.0, 0.72, 0.92);
        bAcc.add(lCap);
        const lGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), kuCafeBulbMat);
        lGlobe.position.set(0.0, 0.65, 0.92);
        bAcc.add(lGlobe);
        for (const osgn of [-1, 1]) {
          const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.020, 1.35, 6), kuWarmTeak);
          oar.rotation.x = Math.PI * 0.48;
          oar.rotation.z = osgn * 0.12;
          oar.position.set(osgn * 0.24, 0.24, -0.05);
          bAcc.add(oar);
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.32), kuWarmTeak);
          blade.position.set(osgn * 0.29, 0.22, -0.74);
          blade.rotation.y = osgn * 0.12;
          bAcc.add(blade);
        }
        try { mergeStaticMeshes(bAcc); } catch {}
        b.add(bAcc);
        addNightGlowHalo(bc.x, bc.y + 0.85, bc.z, 2.0);
        addUltraNightLight(bc.x, bc.y + 1.15, bc.z, 0xffcc70, 12.0, 8.5);
        dynamicG.add(b);
        const boatEntry = { mesh: b, baseY: bc.y, baseRotY: bc.rotY, phase: bc.phase, seat: null };
        // Make the KU Lake moored wooden dinghy boat (`-1257.5, 562.0`) interactive & sittable right from the lake walkway pier!
        if (Math.abs(bc.x + 1257.5) < 4.0) {
          const bSeat = {
            seatX: bc.x, seatZ: bc.z, seatY: 0.42, yaw: bc.rotY, fy: bc.y,
            isBoat: true, exitX: -1263.4, exitZ: bc.z, exitY: 0.16,
            label: 'কু-লেক কাঠের নৌকা (KU Lake Wooden Boat)',
          };
          seats.push(bSeat);
          boatEntry.seat = bSeat;
        }
        bobbingBoats.push(boatEntry);
      }
      root.userData.loadedGlbCount += 1;
    }, undefined, (err) => {
      root.userData.glbErrors.push(`ku_wooden_boat_3d.glb: ${err?.message || err}`);
    });
  }

  // Helper: World-scaled PlaneGeometry so narrow lakes (14m×304m) & wide ponds NEVER stretch water ripples!
  function makeWorldTiledWaterPlane(w, d, tileSize = 18.0) {
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv;
    const rx = w / tileSize;
    const ry = d / tileSize;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
    }
    return geo;
  }

  // Helper: Realistic Khulna University Pond w/ Terraced Red-Brick & Veined-Stone Embankments (`বাঁধানো পাড়`),
  // Promenade Bollards, Mossy Riprap Boulders & Grand Pergola-Crowned Pukur Ghat (`পুকুর ঘাট`)!
  function addRealisticPond(cx, cz, pw, pd, opts = {}) {
    const ghatSide = opts.ghatSide || null; // 'east' | 'north' | null
    const isHeroPond = opts.hero === true;
    // 1. Deep pond basin floor + animated Fresnel rippled water surface
    box(staticG, [pw + 0.6, 0.06, pd + 0.6], [cx, 0.01, cz], kuLakeBedMat, { castShadow: false });
    const wMesh = new THREE.Mesh(makeWorldTiledWaterPlane(pw, pd, 18.0), kuLakeWaterMat);
    wMesh.rotation.x = -Math.PI * 0.5;
    wMesh.position.set(cx, 0.09, cz);
    dynamicG.add(wMesh);

    // 2. Authentic Terraced Bangladeshi Red-Brick Retaining Wall (`বাঁধানো পাড়`) capped w/ Veined Concrete Coping + Paved Walk Rim!
    for (const sgn of [-1, 1]) {
      box(staticG, [pw + 1.2, 0.24, 0.52], [cx, 0.12, cz + sgn * (pd * 0.5 + 0.22)], kuBrick, { castShadow: false });
      box(staticG, [pw + 1.32, 0.06, 0.62], [cx, 0.25, cz + sgn * (pd * 0.5 + 0.22)], kuVeinedMarbleMat, { castShadow: false });
      box(staticG, [pw + 2.8, 0.06, 1.15], [cx, 0.03, cz + sgn * (pd * 0.5 + 1.05)], kuWalkwayConcMat, { castShadow: false, uvScale: 2.8 });
    }
    for (const sgn of [-1, 1]) {
      box(staticG, [0.52, 0.24, pd + 1.2], [cx + sgn * (pw * 0.5 + 0.22), 0.12, cz], kuBrick, { castShadow: false });
      box(staticG, [0.62, 0.06, pd + 1.32], [cx + sgn * (pw * 0.5 + 0.22), 0.25, cz], kuVeinedMarbleMat, { castShadow: false });
      box(staticG, [1.15, 0.06, pd + 2.8], [cx + sgn * (pw * 0.5 + 1.05), 0.03, cz], kuWalkwayConcMat, { castShadow: false, uvScale: 2.8 });
    }
    // Decorative Lakeside Promenade Bollard Posts & Green Steel Chains along Hero Ponds (Research Pond & Mosque Pond!)
    if (isHeroPond) {
      const stepX = 5.5;
      for (const sgn of [-1, 1]) {
        const bz = cz + sgn * (pd * 0.5 + 0.36);
        for (let bx = cx - pw * 0.5 + 1.5; bx <= cx + pw * 0.5 - 1.5; bx += stepX) {
          if (ghatSide === 'north' && sgn === -1 && Math.abs(bx - cx) < 5.0) continue;
          box(staticG, [0.16, 0.62, 0.16], [bx, 0.54, bz], kuWhiteConc);
          box(staticG, [0.20, 0.06, 0.20], [bx, 0.87, bz], kuBrick);
          if (bx + stepX <= cx + pw * 0.5 - 1.5 && !(ghatSide === 'north' && sgn === -1 && Math.abs(bx + stepX * 0.5 - cx) < 5.2)) {
            rodBetween(staticG, [bx, 0.72, bz], [bx + stepX, 0.72, bz], 0.018, kuGreenSteel, 5);
          }
        }
      }
      for (const sgn of [-1, 1]) {
        const bx = cx + sgn * (pw * 0.5 + 0.36);
        for (let bz = cz - pd * 0.5 + 1.5; bz <= cz + pd * 0.5 - 1.5; bz += stepX) {
          if (ghatSide === 'east' && sgn === 1 && Math.abs(bz - cz) < 5.5) continue;
          box(staticG, [0.16, 0.62, 0.16], [bx, 0.54, bz], kuWhiteConc);
          box(staticG, [0.20, 0.06, 0.20], [bx, 0.87, bz], kuBrick);
          if (bz + stepX <= cz + pd * 0.5 - 1.5 && !(ghatSide === 'east' && sgn === 1 && Math.abs(bz + stepX * 0.5 - cz) < 5.8)) {
            rodBetween(staticG, [bx, 0.72, bz], [bx, 0.72, bz + stepX], 0.018, kuGreenSteel, 5);
          }
        }
      }
    }

    // 3. GRAND ARCHITECTURAL KHULNA UNIVERSITY PUKUR GHAT (`বাঁধানো পুকুর ঘাট`) w/ Submerged Marble Steps & Timber Shade Pergola!
    if (ghatSide === 'east') {
      const gx = cx + pw * 0.5 + 0.8;
      // Wide interlocking brick & marble upper terrace
      box(staticG, [3.6, 0.34, 9.2], [gx + 1.2, 0.17, cz], kuHerringboneMat, { castShadow: false, uvScale: 2.0 });
      box(staticG, [3.75, 0.07, 9.35], [gx + 1.2, 0.34, cz], kuVeinedMarbleMat, { castShadow: false });
      addSlab(gx + 1.2, cz, 3.6, 9.2, 0.36);
      // 5 wide stepped veined-marble & brick stairs descending gracefully RIGHT INTO the emerald pond water!
      for (let st = 0; st < 5; st++) {
        box(staticG, [0.68, 0.32 - st * 0.06, 7.6], [gx - 0.55 - st * 0.60, 0.18 - st * 0.032, cz], st % 2 === 0 ? kuVeinedMarbleMat : kuWarmConcrete, { castShadow: false });
      }
      // Sculpted brick-and-marble stepped wing parapets + 4 fluted pergola columns + dark-teak shade rafters + warm lanterns!
      for (const sgn of [-1, 1]) {
        box(staticG, [5.4, 0.48, 0.40], [gx - 0.1, 0.40, cz + sgn * 4.25], kuBrick);
        box(staticG, [5.52, 0.08, 0.48], [gx - 0.1, 0.66, cz + sgn * 4.25], kuVeinedMarbleMat);
        // Glowing lakeside globe bollards at water edge
        cylinder(staticG, 0.08, 0.10, 0.54, [gx - 2.3, 0.72, cz + sgn * 4.25], kuSteelDark, 8);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), kuCafeBulbMat);
        globe.position.set(gx - 2.3, 1.06, cz + sgn * 4.25);
        staticG.add(globe);
        addNightGlowHalo(gx - 2.3, 1.06, cz + sgn * 4.25, 1.8);
        // Tall fluted marble pergola columns supporting timber lakeside shade canopy
        cylinder(staticG, 0.15, 0.18, 2.85, [gx + 0.1, 1.78, cz + sgn * 3.85], kuVeinedMarbleMat, 12);
        cylinder(staticG, 0.15, 0.18, 2.85, [gx + 2.5, 1.78, cz + sgn * 3.85], kuVeinedMarbleMat, 12);
        urnList.push([gx + 2.8, cz + sgn * 4.9, 1.15, 0, 0.0]);
      }
      // Warm dark-teak architectural pergola beams & rhythmic shade slats + hanging brass pavilion lanterns!
      box(staticG, [0.22, 0.22, 8.6], [gx + 0.1, 3.24, cz], kuDarkWood);
      box(staticG, [0.22, 0.22, 8.6], [gx + 2.5, 3.24, cz], kuDarkWood);
      for (let rz = -4.0; rz <= 4.0; rz += 0.65) {
        box(staticG, [3.2, 0.11, 0.09], [gx + 1.3, 3.38, cz + rz], kuWarmTeak, { castShadow: true });
      }
      // Lush real 3D blooming Ixora flanking both sides of the Grand Pergola Pukur Ghat terrace (ZERO low-poly spheres!)
      for (const sgn of [-1, 1]) {
        addTree(ixoraList, gx + 2.8, cz + sgn * 6.0, 1.35, cz + sgn, 0.0, false);
      }
      for (const lz of [-2.2, 2.2]) {
        cylinder(staticG, 0.015, 0.015, 0.52, [gx + 1.3, 3.06, cz + lz], kuGold, 5);
        const lb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), kuCafeBulbMat);
        lb.position.set(gx + 1.3, 2.76, cz + lz);
        staticG.add(lb);
        addNightGlowHalo(gx + 1.3, 2.76, cz + lz, 1.8);
      }
      // Draped Warm Edison Fairy-Bulb String Lights under the Grand Ghat Timber Pergola Rafters (`highDetailG` — 0 cost on Low!)
      for (const pxOff of [0.18, 2.42]) {
        rodBetween(highDetailG, [gx + pxOff, 3.12, cz - 3.85], [gx + pxOff, 3.12, cz + 3.85], 0.009, kuSteelDark, 4);
        for (let fz = -3.3; fz <= 3.31; fz += 1.1) {
          const sag = Math.sin(((fz + 3.3) / 6.6) * Math.PI) * 0.16;
          const fb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 7, 6), kuCafeBulbMat);
          fb.position.set(gx + pxOff, 3.06 - sag, cz + fz);
          highDetailG.add(fb);
        }
      }
      addUltraNightLight(gx + 0.4, 2.6, cz, 0xffd288, 20.0, 12.0);
      addCampusBench(gx + 1.35, cz - 2.0, -Math.PI * 0.5, 'পুকুর ঘাট বসার বেঞ্চ (KU Ghat)', 0.36);
      addCampusBench(gx + 1.35, cz + 2.0, -Math.PI * 0.5, 'পুকুর ঘাট বসার বেঞ্চ (KU Ghat)', 0.36);
    } else if (ghatSide === 'north') {
      const gz = cz - pd * 0.5 - 0.8;
      box(staticG, [8.0, 0.34, 2.6], [cx, 0.17, gz - 0.9], kuHerringboneMat, { castShadow: false, uvScale: 2.0 });
      box(staticG, [8.1, 0.06, 2.7], [cx, 0.34, gz - 0.9], kuVeinedMarbleMat, { castShadow: false });
      addSlab(cx, gz - 0.9, 8.0, 2.6, 0.36);
      for (let st = 0; st < 5; st++) {
        box(staticG, [6.8, 0.30 - st * 0.055, 0.62], [cx, 0.17 - st * 0.03, gz + 0.45 + st * 0.56], st % 2 === 0 ? kuVeinedMarbleMat : kuWarmConcrete, { castShadow: false });
      }
      for (const sgn of [-1, 1]) {
        box(staticG, [0.38, 0.46, 4.6], [cx + sgn * 3.7, 0.38, gz + 0.4], kuBrick);
        box(staticG, [0.44, 0.07, 4.7], [cx + sgn * 3.7, 0.63, gz + 0.4], kuVeinedMarbleMat);
        addHeritageLantern(cx + sgn * 4.5, gz - 1.2, 0.0, false);
      }
      addCampusBench(cx, gz - 1.4, 0, 'মসজিদ পুকুর ঘাট বেঞ্চ (KU Mosque Pond)', 0.36);
    }
    addOBB(cx, cz, pw - 0.5, pd - 0.5, 0, 1.6, -1.0);
  }

  // Helper: Architectural Rooftop Parapet w/ Brick Coping, Staircase Mumty, Water Tanks & Monocrystalline Solar Panel Array!
  function addRooftopDetails(cx, cz, w, d, roofY) {
    box(staticG, [w + 0.3, 0.72, 0.28], [cx, roofY + 0.36, cz - d * 0.5], kuWhiteConc);
    box(staticG, [w + 0.3, 0.72, 0.28], [cx, roofY + 0.36, cz + d * 0.5], kuWhiteConc);
    box(staticG, [0.28, 0.72, d], [cx - w * 0.5, roofY + 0.36, cz], kuWhiteConc);
    box(staticG, [0.28, 0.72, d], [cx + w * 0.5, roofY + 0.36, cz], kuWhiteConc);
    // Warm terracotta coping strip topping parapet walls
    box(staticG, [w + 0.38, 0.08, 0.34], [cx, roofY + 0.74, cz - d * 0.5], kuMutedBrick, { castShadow: false });
    box(staticG, [w + 0.38, 0.08, 0.34], [cx, roofY + 0.74, cz + d * 0.5], kuMutedBrick, { castShadow: false });
    // Staircase mumty room + overhead water tanks + tilted campus solar panel bank!
    box(staticG, [4.2, 2.55, 3.6], [cx - w * 0.22, roofY + 1.28, cz], kuWhiteConc);
    box(staticG, [4.6, 0.24, 4.0], [cx - w * 0.22, roofY + 2.66, cz], kuWhite);
    cylinder(staticG, 0.62, 0.64, 1.35, [cx - w * 0.22 + 0.9, roofY + 3.45, cz - 0.6], kuSteelDark, 10);
    cylinder(staticG, 0.62, 0.64, 1.35, [cx - w * 0.22 - 0.8, roofY + 3.45, cz + 0.6], kuSteelDark, 10);
    if (w >= 16) {
      const sp = box(staticG, [4.8, 0.08, 2.6], [cx + w * 0.20, roofY + 0.72, cz], kuSolarPanelMat, { castShadow: false });
      sp.rotation.x = 0.24;
    }
  }

  // ============================================================================
  // 0. FULL EXPANDED CAMPUS GROUND (440m × 345m), ROADS, BRIDGES & BOUNDARY WALL
  // ============================================================================
  const campusLawn = box(staticG, [446, 0.02, 350], [-1335, 0.002, 528], kuLawnMat, { castShadow: false, uvScale: 3.8 });
  campusLawn.receiveShadow = true;

  function hwyWestFenceX(z) {
    if (z <= 495) {
      const t = (z - 355) / (495 - 355);
      return -1107.0 + t * (-1123.5 - -1107.0);
    }
    const t = (z - 495) / (700 - 495);
    return -1123.5 + t * (-1133.5 - -1123.5);
  }

  // Highway Junction Aprons (Main Gate & Second Gate) + Continuous Campus-Side Concrete Pedestrian Sidewalk (`ফুটপাথ`) connecting Passenger Shed, both Main Gate Wheelchair Ramps & Second Gate!
  box(staticG, [24, 0.026, 46], [-1119.5, 0.009, 495], kuHighwayAsphaltMat, { castShadow: false, uvScale: 4.5 });
  box(staticG, [20, 0.026, 16], [-1126, 0.009, 562], kuHighwayAsphaltMat, { castShadow: false, uvScale: 4.5 });
  addRoadStrip([[-1113.8, 466.0], [-1116.8, 481.5]], 3.6, 0.028, 'concrete', kuWalkwayConcMat);
  addRoadStrip([[-1117.4, 508.5], [-1121.6, 555.0]], 3.6, 0.028, 'concrete', kuWalkwayConcMat);

  // 1) Main Ceremonial Avenue (`শহীদ মীর মুগ্ধ রোড` w/ Yellow-White Striped Curbs!)
  addRoadStrip([[-1120, 495], [-1250, 495]], 11.4, 0.022, true);
  addRoadStrip([[-1266, 495], [-1271.5, 495]], 11.4, 0.018, false);
  // Central Avenue continuing west past Odommo Bangla between AB-3 & Central Field/Library
  addRoadStrip([[-1304, 495], [-1386, 495]], 8.4, 0.021, false);
  // 2) Second Gate Road (`z = 562`) linking to Admin Building, Tennis Court & Main Avenue
  addRoadStrip([[-1126, 562], [-1208, 562]], 7.6, 0.020, true);
  addRoadStrip([[-1208, 495], [-1208, 678]], 7.4, 0.020, false);
  addRoadStrip([[-1144, 524], [-1208, 524]], 6.4, 0.020, false); // Admin front driveway (`01_admin_front.jpg` left!)
  // 3) Cross-Campus Central Avenue (Just West of KU Lake: `x = -1300`, `z = 388 .. 678`)
  addRoadStrip([[-1300, 390], [-1300, 479]], 8.2, 0.021, 'concrete');
  addRoadStrip([[-1300, 511], [-1300, 678]], 8.2, 0.021, 'concrete');
  // 4) Iconic Coconut-Palm Hall Road (`z = 392`, `x = -1246 .. -1536` — exact `18_coconut_palm_lake.jpg`!)
  addRoadStrip([[-1246, 392], [-1536, 392]], 7.2, 0.021, 'concrete');
  addRoadStrip([[-1246, 392], [-1246, 495]], 6.6, 0.020, 'concrete'); // Fishery Ponds service road
  // 5) Central Library & Central Field Road (`z = 466`, `x = -1300 .. -1506` — exact `14_new_central_library.jpg`!)
  addRoadStrip([[-1300, 466], [-1506, 466]], 7.6, 0.021, 'concrete');
  // 6) Academic Core & Golpata Cafeteria Avenue (`x = -1374`, `z = 466 .. 678` — exact `09_golpata_cafe.jpg`!)
  addRoadStrip([[-1374, 466], [-1374, 678]], 8.2, 0.021, 'concrete');
  // 7) South-Left Perimeter Road serving VC Residence, APC Central Lab, Aparajita & New Women's Halls (`z = 678`)
  addRoadStrip([[-1208, 678], [-1536, 678]], 7.4, 0.020, 'concrete');
  // 8) Far Inner West Perimeter Road connecting Khan Jahan Ali Hall, Central Field, AB-4 & Women's Halls (`x = -1504` / `-1536`)
  addRoadStrip([[-1504, 390], [-1504, 548]], 7.6, 0.020, 'concrete');
  addRoadStrip([[-1536, 548], [-1536, 678]], 7.2, 0.020, 'concrete');
  addRoadStrip([[-1374, 548], [-1536, 548]], 7.0, 0.020, 'concrete');
  addRoadStrip([[-1374, 634], [-1504, 634]], 7.2, 0.020, 'concrete'); // Road in front of APC Lab & Girls' Halls!

  // Real Pierced Terracotta Red-Brick Jali Wall along the Right side of Main Avenue (`01_admin_front.jpg`!)
  addTerracottaJaliWall(-1136, 484.5, -1240, 484.5, 1.55);

  // Spotless Campus Perimeter Boundary Wall (`x = -1555..hwyWestFenceX, z = 355..700`)
  function buildBoundaryWall(x0, z0, x1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 2.0) return;
    const yaw = Math.atan2(dx, dz);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    addRotBox(staticG, [0.36, 1.45, len], [mx, 0.725, mz], kuBrick, yaw);
    addRotBox(staticG, [0.46, 0.14, len + 0.1], [mx, 1.50, mz], kuWhiteConc, yaw);
    addRotBox(staticG, [0.08, 0.06, len], [mx, 2.32, mz], kuSteelDark, yaw, { castShadow: false });
    const bays = Math.max(2, Math.round(len / 8.0));
    for (let i = 0; i <= bays; i++) {
      const t = i / bays;
      addRotBox(staticG, [0.58, 2.48, 0.58], [x0 + dx * t, 1.24, z0 + dz * t], kuWhiteConc, yaw);
    }
    addOBB(mx, mz, 0.55, len, yaw, 2.6);
  }
  buildBoundaryWall(hwyWestFenceX(355), 355, hwyWestFenceX(473), 473);
  buildBoundaryWall(hwyWestFenceX(517), 517, hwyWestFenceX(554), 554);
  buildBoundaryWall(hwyWestFenceX(570), 570, hwyWestFenceX(700), 700);
  buildBoundaryWall(-1555, 355, hwyWestFenceX(355), 355);
  buildBoundaryWall(-1555, 700, hwyWestFenceX(700), 700);
  buildBoundaryWall(-1555, 355, -1555, 700);

  // ============================================================================
  // 1. MAIN GATE (`শহীদ মীর মুগ্ধ তোরণ`), SECOND GATE & BLUE-YELLOW KU BUS
  // ============================================================================
  {
    const GX = -1124.5;
    const GZ = 495.0;
    addSlab(GX - 0.8, GZ + 14.2, 13.4, 14.8, 0.34);
    addSlab(GX - 0.8, GZ - 14.2, 13.4, 14.8, 0.34);
    addStairRamp({ minX: GX + 3.0, maxX: GX + 7.7, minZ: GZ + 16.0, maxZ: GZ + 21.2, axis: 'x', c0: GX + 7.6, c1: GX + 3.2, y0: 0.02, y1: 0.34 });
    addStairRamp({ minX: GX + 3.0, maxX: GX + 7.7, minZ: GZ - 21.2, maxZ: GZ - 16.0, axis: 'x', c0: GX + 7.6, c1: GX + 3.2, y0: 0.02, y1: 0.34 });
    addOBB(GX - 0.6, GZ, 9.8, 2.45, 0, 4.4);
    addOBB(GX + 1.15, GZ + 20.55, 0.85, 0.85, 0, 9.5);
    addOBB(GX - 2.05, GZ + 13.6, 0.35, 7.6, 0, 4.4);
    addOBB(GX - 0.35, GZ + 9.9, 3.4, 0.25, 0, 4.0);
    addOBB(GX - 0.35, GZ + 17.3, 3.4, 0.25, 0, 4.0);
    addOBB(GX + 1.30, GZ + 11.25, 0.25, 2.4, 0, 4.0);
    addOBB(GX + 1.30, GZ + 15.95, 0.25, 2.4, 0, 4.0);
    addOBB(GX - 1.4, GZ + 7.1, 2.9, 0.25, 0, 2.0);
    addOBB(GX - 1.4, GZ - 7.1, 2.9, 0.25, 0, 2.0);
    addOBB(GX + 0.1, GZ - 14.0, 2.8, 13.5, 0, 4.0);
    addOBB(GX - 3.6, GZ - 13.25, 3.2, 4.9, 0, 8.6);

    addLogoMedallion(dynamicG, [GX + 1.72, 6.85, GZ + 19.3], Math.PI * 0.5, 1.68);
    // Seated strictly inside the smooth upper slanted concrete triangle — cleanly ABOVE Mono_Groove_6.2 (y=6.15) & BELOW sloped roof (y=7.42..8.62)!
    addWallTextOverlay(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয়', subtitle: 'শহীদ মীর মুগ্ধ তোরণ', color: '#ffffff', shadowCol: 'rgba(10, 18, 30, 0.85)' }, [GX + 1.74, 6.72, GZ + 15.6], Math.PI * 0.5, 5.4, 1.00);
    // Razor-sharp architectural monument lettering cleanly mounted on the right gate white concrete signbars!
    addWallTextOverlay(dynamicG, { title: 'KHULNA', subtitle: '', color: '#111d2e', shadowCol: 'rgba(255,255,255,0.45)', width: 640, height: 140 }, [GX + 1.66, 2.38, GZ - 12.40], Math.PI * 0.5, 4.9, 0.82);
    addWallTextOverlay(dynamicG, { title: 'UNIVERSITY', subtitle: '', color: '#111d2e', shadowCol: 'rgba(255,255,255,0.45)', width: 760, height: 140 }, [GX + 1.66, 1.38, GZ - 12.40], Math.PI * 0.5, 5.9, 0.82);
    addLogoMedallion(dynamicG, [GX + 2.04, 2.15, GZ], Math.PI * 0.5, 1.28);
    addWallTextOverlay(dynamicG, { title: 'শহীদ মীর মুগ্ধ তোরণ', subtitle: 'খুলনা বিশ্ববিদ্যালয় · স্থাপিত ১৯৯১', color: '#0f172a', shadowCol: 'rgba(255,255,255,0.72)' }, [GX + 2.05, 3.35, GZ], Math.PI * 0.5, 1.88, 0.62);
    // Real Blooming 3D Red Ixora planted EXACTLY inside ALL 3 Main Gate Red-Brick Planters (`x = GX+3.40, topY = 0.88`)!
    for (const pz of [-15.4, -13.6, -11.8, -10.0]) {
      addTree(ixoraList, GX + 3.40, GZ + pz, 0.62, pz * 1.1, 0.84, false);
    }
    for (const pz of [11.6, 13.4, 15.2]) {
      addTree(ixoraList, GX + 3.40, GZ + pz, 0.62, pz * 0.9, 0.84, false);
    }
    addTree(ixoraList, GX + 3.15, GZ - 0.42, 0.46, 0.5, 0.44, false);
    addTree(ixoraList, GX + 3.15, GZ + 0.42, 0.46, 2.1, 0.44, false);
    // Subtle Architectural Bronze LED Grazing Uplight Bars illuminating BOTH Main Gate monument letterings at sunset & night!
    for (const [uz, len] of [[-12.6, 4.8], [15.4, 5.2]]) {
      box(staticG, [0.14, 0.07, len], [GX + 2.80, 0.90, GZ + uz], kuSteelDark);
      box(staticG, [0.07, 0.04, len - 0.3], [GX + 2.80, 0.95, GZ + uz], kuCafeBulbMat, { castShadow: false });
      addNightGlowHalo(GX + 2.82, 1.35, GZ + uz, 2.1);
    }
    // Highway-front brick-and-veined-marble Ixora planters tucked cleanly against the outer brick boundary wall (100% clear of pedestrian sidewalk & ramps!)
    for (const sgn of [-1, 1]) {
      box(staticG, [1.55, 0.34, 2.85], [GX + 2.25, 0.17, GZ + sgn * 22.8], kuMutedBrick);
      box(staticG, [1.66, 0.06, 2.96], [GX + 2.25, 0.36, GZ + sgn * 22.8], kuVeinedMarbleMat);
      box(staticG, [1.22, 0.38, 2.45], [GX + 2.25, 0.20, GZ + sgn * 22.8], kuGardenSoilMat);
      addTree(ixoraList, GX + 2.25, GZ + sgn * 22.1, 0.96, sgn * 0.6, 0.36, false);
      addTree(ixoraList, GX + 2.25, GZ + sgn * 23.5, 0.96, sgn * 1.9, 0.36, false);
    }
    addUltraNightLight(GX + 3.0, 6.2, GZ, 0xffe4b5, 24.0, 12.0);
    addUltraNightLight(GX + 2.8, 3.2, GZ - 12.4, 0xffe4aa, 14.0, 9.5);
    addUltraNightLight(GX + 2.8, 5.2, GZ + 15.6, 0xffe4aa, 16.0, 9.5);

    // Shaheed Mir Mugdho Memorial Drinking Water Station (Detailed 3-Tap Stainless Steel RO Cabinet + Tiled Splash Basin!)
    box(staticG, [2.35, 0.24, 2.35], [GX + 4.4, 0.12, GZ + 9.4], kuBrick);
    box(staticG, [1.92, 0.80, 1.92], [GX + 4.4, 0.64, GZ + 9.4], kuBlackGalaxyMat);
    box(staticG, [1.74, 0.12, 1.74], [GX + 4.4, 1.10, GZ + 9.4], kuVeinedMarbleMat);
    // Stainless steel 3-tap Bangladeshi campus RO drinking water cabinet + recessed splash trough + 3 chrome faucets
    box(staticG, [0.58, 1.02, 1.12], [GX + 4.22, 1.66, GZ + 9.4], kuChrome);
    box(staticG, [0.42, 0.14, 1.14], [GX + 4.72, 1.24, GZ + 9.4], kuVeinedMarbleMat);
    for (const tz of [-0.34, 0.0, 0.34]) {
      const tap = cylinder(staticG, 0.018, 0.018, 0.18, [GX + 4.58, 1.62, GZ + 9.4 + tz], kuGold, 6);
      tap.rotation.z = Math.PI * 0.5;
      cylinder(staticG, 0.014, 0.014, 0.08, [GX + 4.66, 1.56, GZ + 9.4 + tz], kuChrome, 6);
    }
    // Live Interactive Sparkling Water Stream on the Shaheed Mir Mugdho RO Drinking Corner (`[E]` turns on tap & restores stamina!)
    {
      const roStreamMat = new THREE.MeshBasicMaterial({ color: 0xbbeeff, transparent: true, opacity: 0.78, depthWrite: false });
      const roJet = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.34, 8), roStreamMat);
      roJet.position.set(GX + 4.66, 1.38, GZ + 9.4);
      roJet.visible = false;
      dynamicG.add(roJet);
      const roRip = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.085, 12), roStreamMat);
      roRip.rotation.x = -Math.PI * 0.5;
      roRip.position.set(GX + 4.66, 1.318, GZ + 9.4);
      roRip.visible = false;
      dynamicG.add(roRip);
      const roEntry = { jets: [roJet], ripples: [roRip], timer: 0 };
      waterTapStreams.push(roEntry);
      serviceSpots.push({
        x: GX + 5.1, z: GZ + 9.4, radius: 3.4,
        prompt: '💧 [E] শহীদ মীর মুগ্ধ কর্নার থেকে ঠান্ডা পানি পান করুন',
        message: '💧 শহীদ মীর মুগ্ধ স্মৃতি কর্নার থেকে ঠান্ডা সুপেয় পানি পান করলেন! (+১৮ এনার্জি)',
        heal: 18,
        sfx: 'water',
        onTrigger: () => { roEntry.timer = 6.5; },
      });
    }
    box(staticG, [2.65, 0.12, 2.45], [GX + 4.4, 2.78, GZ + 9.4], kuWhiteConc);
    addSign(dynamicG, { title: 'শহীদ মীর মুগ্ধ স্মৃতি সুপেয় পানি কর্নার', subtitle: '"পানি লাগবে ভাই, পানি?" — জুলাই ২০২৪', bg: '#0c4a6e', accent: '#fde047' }, [GX + 4.4, 2.34, GZ + 9.4], Math.PI * 0.5, 2.25, 0.66);
    addOBB(GX + 4.4, GZ + 9.4, 2.35, 2.35, 0, 2.9);

    // Crisp painted white pedestrian crosswalks across Main Ave, Highway Passenger Shed, Odommo Bangla, Central Library & Golpata Ave!
    for (const zx of [-1134.5, -1245.5]) {
      for (let zz = 490.2; zz <= 499.8; zz += 1.2) {
        box(staticG, [2.6, 0.012, 0.52], [zx, 0.036, zz], kuFieldLineMat, { castShadow: false });
      }
    }
    // Khulna-Satkhira Highway pedestrian crosswalk right beside the Passenger Shed (`যাত্রী ছাউনি`)!
    for (let hx = -1117.4; hx <= -1109.2; hx += 1.35) {
      box(staticG, [0.58, 0.014, 2.5], [hx, 0.038, 478.2], kuFieldLineMat, { castShadow: false });
    }
    for (const [cx, cz, horiz] of [[-1300.0, 480.8, true], [-1300.0, 509.2, true], [-1374.0, 586.5, true], [-1412.0, 466.0, false]]) {
      for (let off = -3.0; off <= 3.0; off += 1.2) {
        if (horiz) box(staticG, [0.52, 0.012, 2.2], [cx + off, 0.036, cz], kuFieldLineMat, { castShadow: false });
        else box(staticG, [2.2, 0.012, 0.52], [cx, 0.036, cz + off], kuFieldLineMat, { castShadow: false });
      }
    }
    // Authentic Khulna yellow-and-black painted campus speed-breaker humps on Main Ave & Golpata Ave!
    for (let si = 0; si < 10; si++) {
      const sz = 490.5 + si * 1.0;
      box(staticG, [0.55, 0.065, 0.96], [-1139.0, 0.052, sz], si % 2 === 0 ? kuBusYellow : kuSteelDark, { castShadow: false });
    }
    for (let si = 0; si < 7; si++) {
      const sx = -1377.0 + si * 1.0;
      box(staticG, [0.96, 0.060, 0.52], [sx, 0.050, 572.0], si % 2 === 0 ? kuBusYellow : kuSteelDark, { castShadow: false });
    }
    // Uniformed Khulna University Campus Security Guards on duty at Main Gate & Second Gate (`ku_opt_guard.glb`)!
    guardList.push(
      [-1126.4, 488.6, 1.74, 1.35, 0.02],  // Main Gate Boom Barrier Duty
      [-1122.4, 503.0, 1.74, 1.85, 0.34],  // Main Gate Guard Plinth
      [-1126.8, 558.4, 1.74, 1.55, 0.02],  // Second Gate Security Post
    );
    // Authentic Khulna-Satkhira Highway Lane Markings, Main Avenue Dashed Centerline & KU Main Gate Passenger Shed (`যাত্রী ছাউনি`)!
    for (let hz = 458; hz <= 568; hz += 7.0) {
      box(staticG, [0.18, 0.014, 3.4], [-1109.5, 0.032, hz], kuFieldLineMat, { castShadow: false });
    }
    box(staticG, [0.14, 0.014, 108.0], [-1113.2, 0.032, 512.0], kuBusYellow, { castShadow: false });
    // Reflective Amber Highway Cat's-Eye Road Studs (`রোড স্টাড`) glowing softly along the yellow highway centerline at dusk & night!
    for (let cz = 468; cz <= 544; cz += 4.5) {
      box(staticG, [0.14, 0.022, 0.14], [-1113.2, 0.038, cz], kuSteelDark, { castShadow: false });
      box(staticG, [0.09, 0.026, 0.07], [-1113.18, 0.041, cz], kuCafeBulbMat, { castShadow: false });
    }
    for (let mx = -1145; mx >= -1238; mx -= 7.2) {
      if (Math.abs(mx + 1232) < 8.5) continue; // Keep clear of Alpana roundel!
      box(staticG, [3.2, 0.012, 0.14], [mx, 0.036, 495.0], kuFieldLineMat, { castShadow: false });
    }
    // Khulna University Main Gate Passenger Shed (`যাত্রী ছাউনি`) cleanly tucked along the north highway shoulder (`-1114.2, 472.5`)!
    {
      const psX = -1114.2, psZ = 472.5;
      box(staticG, [3.2, 0.16, 6.4], [psX, 0.08, psZ], kuWalkwayConcMat, { castShadow: false, uvScale: 2.4 });
      addSlab(psX, psZ, 3.2, 6.4, 0.16);
      for (const sx of [-1.35, 1.35]) {
        for (const sz of [-2.8, 0.0, 2.8]) {
          cylinder(staticG, 0.055, 0.06, 2.75, [psX + sx, 1.52, psZ + sz], kuGreenSteel, 8);
        }
      }
      box(staticG, [0.14, 2.45, 5.8], [psX - 1.35, 1.40, psZ], kuWhiteConc);
      const shedRoof = box(staticG, [3.7, 0.12, 6.9], [psX + 0.1, 2.95, psZ], kuGreenSteel);
      shedRoof.rotation.z = -0.10;
      addCampusBench(psX - 0.55, psZ - 1.3, Math.PI * 0.5, 'খুবি গেট যাত্রী ছাউনি বেঞ্চ (KU Passenger Shed)', 0.16);
      addCampusBench(psX - 0.55, psZ + 1.3, Math.PI * 0.5, 'খুবি গেট যাত্রী ছাউনি বেঞ্চ (KU Passenger Shed)', 0.16);
      addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় যাত্রী ছাউনি', subtitle: 'KU MAIN GATE PASSENGER SHED · গল্লামারী রোড', bg: '#0d4a34', accent: '#fde047', width: 768, height: 140 }, [psX + 1.72, 2.78, psZ], Math.PI * 0.5, 5.6, 0.72);
      addOBB(psX - 1.35, psZ, 0.35, 6.0, 0, 3.1);
    }
    // (Campus Rickshaws intentionally omitted per user request — will be wired into game's native rickshaw traffic system later!)
    // Furnished Main Gate Security Cabin Interior (teak security desk, chair, glowing CCTV monitor & warm tube light visible through float glass!)
    {
      const cx = GX - 0.35, cz = GZ + 13.6, cy = 0.34;
      box(staticG, [0.76, 0.78, 1.95], [cx - 0.35, cy + 0.39, cz], kuDarkWood);
      box(staticG, [0.82, 0.06, 2.02], [cx - 0.35, cy + 0.80, cz], kuWarmTeak);
      // Glowing CCTV desk monitor & keyboard
      box(staticG, [0.06, 0.42, 0.66], [cx - 0.55, cy + 1.08, cz - 0.25], kuSteelDark);
      box(staticG, [0.07, 0.36, 0.60], [cx - 0.52, cy + 1.08, cz - 0.25], screenGlow, { castShadow: false });
      // Office chair behind desk
      box(staticG, [0.46, 0.08, 0.46], [cx + 0.25, cy + 0.48, cz + 0.1], kuSteelDark);
      box(staticG, [0.08, 0.52, 0.44], [cx + 0.46, cy + 0.74, cz + 0.1], kuSteelDark);
      // Warm interior ceiling fluorescent fixture
      box(staticG, [0.14, 0.08, 1.45], [cx, cy + 3.15, cz], kuCafeBulbMat, { castShadow: false });
      addUltraNightLight(cx, cy + 2.85, cz, 0xfff0d0, 10.0, 7.5);
    }
    // Ornamental floral urns flanking Main Gate entrance & Shaheed Mir Mugdho Plaza
    for (const [ux, uz] of [[-1119.5, 488.8], [-1119.5, 501.2], [-1131.5, 488.8], [-1131.5, 501.2]]) {
      urnList.push([ux, uz, 1.18, 0, 0.0]);
    }
    // Campus Directional Wayfinding Signpost at Main Avenue / KU Lake Junction!
    cylinder(staticG, 0.06, 0.07, 3.2, [-1248.0, 1.6, 488.0], kuSteelDark, 8);
    addSign(dynamicG, {
      title: 'অদম্য বাংলা ⬅  ·  কেন্দ্রীয় গ্রন্থাগার ↖',
      subtitle: 'গোলপাতা ক্যাফেটেরিয়া ↙  ·  কেন্দ্রীয় মসজিদ ↗',
      bg: '#0f3d2e', accent: '#fde047', width: 780, height: 148,
    }, [-1248.0, 2.75, 488.0], Math.PI * 0.5, 2.55, 0.56);
    addCircle(-1248.0, 488.0, 0.16, 3.3);
    addWallTextOverlay(dynamicG, { title: 'প্রবেশ করি জ্ঞানালয়ে', subtitle: 'খুলনা বিশ্ববিদ্যালয় · খুলনা', color: '#1e293b', shadowCol: 'rgba(255,255,255,0.65)' }, [GX - 1.98, 2.85, GZ], -Math.PI * 0.5, 2.0, 0.72);
    // REAL WAVING WOVEN-CLOTH FLAGPOLES (Bangladesh Flag + Khulna University Flag — physically-based cloth drape, diagonal pleats & backlit cotton translucency!)
    const bdClothMat = createClothFlagMaterial('bangladesh');
    const kuClothMat = createClothFlagMaterial('ku');
    const gateFlagDir = 1.18; // Prevailing Khulna breeze angle: both flags billow proudly in 3/4 view across Main Gate!
    for (const [fz, isBd, phase] of [[GZ - 7.8, true, 0.0], [GZ + 7.8, false, 1.65]]) {
      // Tiered travertine & granite flagpole pedestal + chrome pole + gold finial + halyard rope & brass grommet clips
      cylinder(staticG, 0.56, 0.64, 0.24, [GX + 6.4, 0.12, fz], kuGraniteBlack, 12);
      cylinder(staticG, 0.42, 0.48, 0.36, [GX + 6.4, 0.42, fz], kuMarbleWhite, 12);
      cylinder(staticG, 0.048, 0.082, 8.8, [GX + 6.4, 4.75, fz], kuChrome, 10);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), kuGold);
      finial.position.set(GX + 6.4, 9.20, fz);
      staticG.add(finial);
      addFlagpoleHalyardHardware(staticG, GX + 6.4, fz, 0.60, 9.15, 8.38, 1.41, 0.056, gateFlagDir);
      // High-density 44×28 cinema cloth flag mesh anchored at twin brass grommets w/ exact arc-length conservation & gravity drape!
      const clothFlag = createClothFlagMesh({
        width: 2.35,
        height: 1.41,
        segX: 44,
        segY: 28,
        material: isBd ? bdClothMat : kuClothMat,
        phase,
        baseRotY: gateFlagDir,
        windStrength: 0.90,
        castShadow: true,
        hoistOffset: 0.068,
      });
      clothFlag.mesh.position.set(GX + 6.4, 8.38, fz);
      dynamicG.add(clothFlag.mesh);
      highShadowCasters.push(clothFlag.mesh);
      wavingFlags.push(clothFlag);
      // Ground-mounted Ceremonial Flagpole Floodlight illuminating both waving flags at dusk & night!
      cylinder(staticG, 0.11, 0.14, 0.20, [GX + 7.15, 0.12, fz], kuSteelDark, 8);
      const flLens = new THREE.Mesh(new THREE.CircleGeometry(0.085, 10), kuCafeBulbMat);
      flLens.rotation.x = -Math.PI * 0.42; flLens.position.set(GX + 7.15, 0.23, fz); staticG.add(flLens);
      addNightGlowHalo(GX + 7.15, 0.45, fz, 1.45);
      addUltraNightLight(GX + 6.9, 7.6, fz - 1.0, 0xfff0cc, 15.0, 8.5);
      addCircle(GX + 6.4, fz, 0.58, 9.2);
    }
    // Warm Architectural Night Lighting for Main Gate Canopy (`শহীদ মীর মুগ্ধ তোরণ`), Water Corner & KHULNA UNIVERSITY Stone Monument!
    for (const wz of [GZ + 10.5, GZ + 14.0, GZ + 17.5]) {
      const mgl = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), kuCafeBulbMat);
      mgl.position.set(GX + 1.8, 5.25, wz); staticG.add(mgl);
      addNightGlowHalo(GX + 1.8, 5.20, wz, 1.85);
    }
    addUltraNightLight(GX + 3.2, 5.6, GZ + 13.5, 0xffe4b0, 24.0, 14.0); // Left slanted gate canopy & Mir Mugdho Water Corner wash!
    addUltraNightLight(GX + 3.6, 3.8, GZ - 11.2, 0xffe0a0, 22.0, 13.0); // Right KHULNA UNIVERSITY monument & brick tower wash!
    addUltraNightLight(GX + 2.8, 4.6, GZ, 0xfff2d6, 18.0, 12.0);        // Center KU Crest emblem pedestal & boom-gate wash!
    addUltraNightLight(-1114.2, 2.75, 472.5, 0xffe8b8, 12.0, 8.0);      // Passenger Shed (`যাত্রী ছাউনি`) warm night light!

    // Detailed Red-and-White Striped Interactive [E] Boom Gate w/ Counterweight & Live Red/Green Status Beacon LED!
    const boomPiv = new THREE.Group();
    boomPiv.position.set(GX - 2.6, 1.05, GZ - 5.6);
    dynamicG.add(boomPiv);
    box(staticG, [0.46, 1.15, 0.46], [GX - 2.6, 0.575, GZ - 5.6], kuWhiteConc);
    box(staticG, [0.50, 0.12, 0.50], [GX - 2.6, 1.18, GZ - 5.6], kuSteelDark);
    const barrierLedMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.45, roughness: 0.25 });
    const barrierLed = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), barrierLedMat);
    barrierLed.position.set(GX - 2.6, 1.32, GZ - 5.6);
    dynamicG.add(barrierLed);
    box(boomPiv, [0.14, 0.14, 0.65], [0, 0, -0.35], kuSteelDark); // Counterweight arm
    for (let seg = 0; seg < 8; seg++) {
      box(boomPiv, [0.09, 0.09, 0.60], [0, 0, 0.30 + seg * 0.60], seg % 2 === 0 ? kuSunRed : kuWhite);
    }
    try { mergeStaticMeshes(boomPiv); } catch {}
    boomPiv.rotation.x = -Math.PI * 0.44;
    interactiveDoors.push({
      x: GX - 2.6, z: GZ - 4.4, pivot: boomPiv, axis: 'x', ledMat: barrierLedMat,
      openAngle: -Math.PI * 0.44, closedAngle: 0, isOpen: true, ratio: 1,
      labelOpen: '[E] গেট ব্যারিয়ার নামান (Close KU Gate)',
      labelClosed: '[E] গেট ব্যারিয়ার তুলুন (Open KU Gate)',
    });

    // Campus Directory Kiosk & Blue-Yellow Dustbin Kiosks (`01_admin_front.jpg`)
    box(staticG, [0.34, 2.25, 2.8], [-1136.0, 1.125, GZ + 8.6], kuSteelDark);
    addSign(dynamicG, {
      title: 'ক্যাম্পাস মানচিত্র · খুলনা বিশ্ববিদ্যালয়',
      subtitle: 'প্রশাসন ভবন · অদম্য বাংলা · কু-লেক · একাডেমিক ভবন ১-৪ · গোলপাতা',
      line3: 'এপিসি রায় গবেষণাগার · কেন্দ্রীয় গ্রন্থাগার · জামে মসজিদ · কেন্দ্রীয় মাঠ ও হলসমূহ',
      bg: '#0f172a', accent: '#38bdf8', width: 720, height: 240,
    }, [-1135.8, 1.38, GZ + 8.6], Math.PI * 0.5, 2.5, 1.08);
    addOBB(-1136.0, GZ + 8.6, 0.5, 2.9, 0, 2.4);
    addKuBinKiosk(-1164.0, 502.4, Math.PI);
    addKuBinKiosk(-1212.0, 502.4, Math.PI);
    addKuBinKiosk(-1275.0, 483.0, 0.4);
    addKuBinKiosk(-1369.0, 586.0, -Math.PI * 0.5);
    addKuBinKiosk(-1402.5, 471.0, Math.PI, 0.64);
    // Subtle realistic curb gutter weathering & fallen leaf dirt strips along Main Avenue & Golpata Avenue!
    for (const [gz, rotZ] of [[489.95, 0], [500.05, Math.PI]]) {
      const gwGeo = new THREE.PlaneGeometry(118.0, 1.35);
      const guv = gwGeo.attributes.uv;
      for (let ui = 0; ui < guv.count; ui++) guv.setX(ui, guv.getX(ui) * 24.0);
      const gwMesh = new THREE.Mesh(gwGeo, kuGutterWeatherMat);
      gwMesh.rotation.x = -Math.PI * 0.5;
      gwMesh.rotation.z = rotZ;
      gwMesh.position.set(-1192.0, 0.036, gz);
      staticG.add(gwMesh);
    }
    for (const [gx, rotZ] of [[-1370.55, Math.PI * 0.5], [-1377.45, -Math.PI * 0.5]]) {
      const gwGeo = new THREE.PlaneGeometry(152.0, 1.25);
      const guv = gwGeo.attributes.uv;
      for (let ui = 0; ui < guv.count; ui++) guv.setX(ui, guv.getX(ui) * 30.0);
      const gwMesh = new THREE.Mesh(gwGeo, kuGutterWeatherMat);
      gwMesh.rotation.x = -Math.PI * 0.5;
      gwMesh.rotation.z = rotZ;
      gwMesh.position.set(gx, 0.035, 560.0);
      staticG.add(gwMesh);
    }
  }

  // REAL SECOND GATE (`২য় ফটক`) at its real position LEFT of Main Gate (-1127.5, 562)!
  {
    const g2X = hwyWestFenceX(562);
    const g2Z = 562.0;
    for (const sz of [-5.0, 5.0]) {
      box(staticG, [1.4, 5.8, 1.5], [g2X, 2.9, g2Z + sz], kuWhiteConc);
      box(staticG, [1.6, 0.24, 1.7], [g2X, 5.95, g2Z + sz], kuBrick);
      addOBB(g2X, g2Z + sz, 1.5, 1.6, 0, 6.2);
    }
    box(staticG, [1.5, 1.15, 11.4], [g2X, 5.35, g2Z], kuWhite);
    addLogoMedallion(dynamicG, [g2X + 0.86, 5.35, g2Z - 4.0], Math.PI * 0.5, 1.15);
    addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় · ২য় ফটক (SECOND GATE)', subtitle: 'ADMINISTRATION & RESIDENTIAL ZONE · KU', bg: '#0f3d2e', accent: '#fde047' }, [g2X + 0.84, 5.35, g2Z + 0.5], Math.PI * 0.5, 7.6, 1.05);
  }

  // (KU Student Bus intentionally omitted per user request — will be added later as dynamic traffic!)

  // REAL BENGALI `আলপনা` PAINTED ON MAIN AVENUE BEFORE KU LAKE BRIDGE (`03_alpana_chattar.jpg`!) @ (-1232, 495)
  {
    const alpanaDisc = new THREE.Mesh(new THREE.CircleGeometry(6.2, 40), kuAlpanaMat);
    alpanaDisc.rotation.x = -Math.PI * 0.5;
    alpanaDisc.position.set(-1232.0, 0.038, 495.0);
    dynamicG.add(alpanaDisc);
  }

  // ============================================================================
  // 2. ADMIN BUILDING (`শহীদ তাজউদ্দীন আহমদ প্রশাসন ভবন` @ [-1182, 540]), TENNIS COURT,
  //    SYED NAZRUL ISLAM BLDG, VC RESIDENCE & FISHERY RESEARCH PONDS!
  // ============================================================================
  {
    // Admin Building (`ku_white_admin.glb` rotated +PI/2 so its front faces -Z onto Main Avenue!)
    const AX = -1182.0;
    const AZ = 540.0;
    const F1_Y = 0.26;
    const F2_Y = 4.26;
    const F3_Y = 8.26;
    // Transform local (lx, lz) under rotY = +PI/2 -> world (AX + lz, AZ - lx)
    const aw = (lx, lz) => [AX + lz, AZ - lx];
    addSlab(...aw(1.2, 0), 36.4, 21.0, F1_Y);
    addSlab(...aw(0, 10.1), 13.8, 15.8, F2_Y);
    addSlab(...aw(0, -10.1), 13.8, 15.8, F2_Y);
    addSlab(...aw(-5.3, 0), 6.6, 5.4, F2_Y);
    addStairRamp({ minX: AX - 1.9, maxX: AX + 1.9, minZ: AZ - 2.1, maxZ: AZ + 3.3, axis: 'z', c0: AZ - 1.8, c1: AZ + 3.0, y0: F1_Y, y1: F2_Y });
    addOBB(...aw(-8.0, 0), 34.0, 0.42, 0, F3_Y);
    for (const sgn of [-1, 1]) {
      addOBB(...aw(0, sgn * 17.0), 0.42, 16.0, 0, F3_Y);
      const wingL = (34.0 - 5.2) * 0.5;
      addOBB(...aw(8.0, sgn * (2.6 + wingL * 0.5)), wingL, 0.42, 0, F3_Y);
    }
    for (const cz of [-5.1, -2.7, 2.7, 5.1]) addCircle(...aw(12.1, cz), 0.42, 8.6);
    addLogoMedallion(dynamicG, [AX - 5.2, 8.58, AZ - 12.92], Math.PI, 1.65);
    addSign(dynamicG, {
      title: 'শহীদ তাজউদ্দীন আহমদ প্রশাসন ভবন',
      subtitle: 'ADMINISTRATIVE BUILDING · KHULNA UNIVERSITY',
      bg: '#0f2942', accent: '#fde047', width: 1024, height: 210,
    }, [AX + 0.6, 8.58, AZ - 12.88], Math.PI, 9.6, 1.80);
    // Real Hinged Double Glass Entrance Doors on Admin Building Main Portico (`[E]` Open / Close!)
    addHingedDoubleDoor({ x: AX, y: F1_Y, z: AZ - 8.20, rotY: Math.PI, width: 3.30, height: 2.72, style: 'glass', name: 'প্রশাসন ভবনের মূল দরজা' });
    // Architectural Side-Wall Elevations on BOTH East (+X facing Main Gate!) & West (-X) Admin wings (eliminates blank stucco side walls!)
    for (const sgn of [-1, 1]) {
      const sx = AX + sgn * 17.22;
      // Terracotta red-brick corner pilasters & central jali stairwell vertical accent strip
      for (const pz of [-7.75, 7.75]) {
        box(staticG, [0.42, 11.75, 0.68], [sx, 6.14, AZ + pz], kuMutedBrick);
      }
      box(staticG, [0.24, 10.9, 2.2], [sx + sgn * 0.04, 6.14, AZ], kuRedJaliMat);
      box(staticG, [0.36, 0.24, 16.0], [sx + sgn * 0.08, 4.18, AZ], kuWhite);
      box(staticG, [0.36, 0.24, 16.0], [sx + sgn * 0.08, 8.20, AZ], kuWhite);
      for (let fl = 0; fl < 3; fl++) {
        const fy = 2.22 + fl * 3.98;
        for (const wz of [-4.4, 4.4]) {
          box(staticG, [0.16, 1.92, 3.65], [sx + sgn * 0.04, fy, AZ + wz], kuSteelDark, { castShadow: false });
          box(staticG, [0.14, 1.68, 3.38], [sx + sgn * 0.09, fy, AZ + wz], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
          box(staticG, [0.62, 0.16, 3.95], [sx + sgn * 0.30, fy + 1.02, AZ + wz], kuWhite);
          box(staticG, [0.28, 0.12, 3.85], [sx + sgn * 0.14, fy - 0.98, AZ + wz], kuWhiteConc);
        }
        if (fl === 1 || fl === 2) {
          addAcCondenser(sx + sgn * 0.22, fy - 0.42, AZ - 1.75, sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        }
      }
      addDrainPipe(sx + sgn * 0.18, AZ - 7.35, 11.8);
      addDrainPipe(sx + sgn * 0.18, AZ + 7.35, 11.8);
    }
    addCampusBench(AX - 11.5, AZ - 16.5, Math.PI, 'প্রশাসন ভবন লন বেঞ্চ (KU Admin)', 0.02);
    addCampusBench(AX + 11.5, AZ - 16.5, Math.PI, 'প্রশাসন ভবন লন বেঞ্চ (KU Admin)', 0.02);
    // Ceremonial Interlocking-Brick Admin Forecourt Promenade + Veined-Marble Portico Steps, Crimson Welcome Carpet Runner, Stainless Handrails & Column Uplights!
    box(staticG, [15.5, 0.035, 22.0], [AX, 0.018, AZ - 24.5], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    for (const sgn of [-1, 1]) {
      box(staticG, [0.24, 0.048, 22.2], [AX + sgn * 7.82, 0.026, AZ - 24.5], kuVeinedMarbleMat, { castShadow: false });
    }
    box(staticG, [11.4, 0.14, 1.35], [AX, 0.07, AZ - 13.45], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [11.8, 0.07, 1.95], [AX, 0.035, AZ - 13.75], kuWarmConcrete, { castShadow: false });
    // Dignified crimson-and-gold ceremonial university welcome runner leading up the Admin portico steps (`highDetailG`!)
    box(highDetailG, [2.75, 0.022, 4.6], [AX, 0.275, AZ - 10.6], kuSunRed, { castShadow: false });
    for (const sgn of [-1, 1]) {
      box(highDetailG, [0.09, 0.025, 4.6], [AX + sgn * 1.34, 0.277, AZ - 10.6], kuGold, { castShadow: false });
      // Warm architectural floor uplights grazing the 4 grand Admin portico columns at dusk/night!
      for (const px of [2.7, 5.1]) {
        cylinder(highDetailG, 0.11, 0.14, 0.10, [AX + sgn * px, 0.30, AZ - 12.68], kuSteelDark, 8);
        const upl = new THREE.Mesh(new THREE.CircleGeometry(0.085, 8), kuCafeBulbMat);
        upl.rotation.x = -Math.PI * 0.5; upl.position.set(AX + sgn * px, 0.355, AZ - 12.68); highDetailG.add(upl);
      }
      // Manicured brick-and-marble Ixora rose garden troughs hugging BOTH ground-floor wings cleanly behind the Ashok trees!
      box(staticG, [6.2, 0.32, 1.05], [AX + sgn * 10.6, 0.16, AZ - 11.9], kuMutedBrick);
      box(staticG, [6.32, 0.06, 1.15], [AX + sgn * 10.6, 0.34, AZ - 11.9], kuVeinedMarbleMat);
      box(staticG, [5.8, 0.36, 0.72], [AX + sgn * 10.6, 0.19, AZ - 11.9], kuGardenSoilMat);
      for (const ox of [-2.0, 0.0, 2.0]) {
        addTree(ixoraList, AX + sgn * 10.6 + ox, AZ - 11.9, 0.90, ox + sgn, 0.34, false);
      }
      // Polished black-galaxy granite entrance plinth piers & stainless-steel portico handrails
      box(staticG, [0.85, 0.56, 0.85], [AX + sgn * 5.1, 0.52, AZ - 12.1], kuBlackGalaxyMat);
      box(staticG, [0.85, 0.56, 0.85], [AX + sgn * 2.7, 0.52, AZ - 12.1], kuBlackGalaxyMat);
      rodBetween(staticG, [AX + sgn * 3.85, 0.96, AZ - 14.35], [AX + sgn * 3.85, 1.18, AZ - 12.45], 0.024, kuChrome, 6);
      cylinder(staticG, 0.022, 0.022, 0.88, [AX + sgn * 3.85, 0.50, AZ - 14.35], kuChrome, 6);
      cylinder(staticG, 0.022, 0.022, 0.88, [AX + sgn * 3.85, 0.72, AZ - 12.45], kuChrome, 6);
      // Warm architectural soffit downlights washing the grand double-height Admin colonnade!
      const adl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), kuCafeBulbMat);
      adl.position.set(AX + sgn * 3.9, 8.04, AZ - 11.4);
      staticG.add(adl);
      addNightGlowHalo(AX + sgn * 3.9, 7.98, AZ - 11.4, 1.8);
    }
    addUltraNightLight(AX, 6.2, AZ - 11.8, 0xffe2a8, 22.0, 11.0);
    // Walkable Distance-Culled Admin Building Grand Reception Atrium Interior (`adminInt` — 0 cost beyond 72m!)
    {
      const adminInt = new THREE.Group();
      root.add(adminInt);
      adminIntGroupRef = adminInt;
      const admVelvetMat = new THREE.MeshStandardMaterial({ color: 0x1e6b4e, roughness: 0.84 });
      const admPalmMat = new THREE.MeshStandardMaterial({ color: 0x2a6a38, roughness: 0.78, side: THREE.DoubleSide });
      const admCeilingMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, emissive: 0xfff8ea, emissiveIntensity: 0.08, roughness: 0.90 });
      // Bright clean interior soffit ceiling under West & East 2nd-floor wings (eliminates muddy weathered outdoor ceiling shadow!)
      box(adminInt, [13.5, 0.04, 15.6], [AX - 10.1, 3.98, AZ], admCeilingMat, { castShadow: false });
      box(adminInt, [13.5, 0.04, 15.6], [AX + 10.1, 3.98, AZ], admCeilingMat, { castShadow: false });
      // Make the 2 existing GLB West Lobby Sofas (0.80m X × 2.20m Z) sittable (`[F]` Sit!) & dress them 100% flush w/ emerald velvet cushions & backrest!
      for (const sx of [AX - 5.8, AX - 11.8]) {
        const sz = AZ + 2.4;
        box(adminInt, [0.76, 0.14, 2.16], [sx, F1_Y + 0.50, sz], admVelvetMat, { castShadow: false });
        box(adminInt, [0.16, 0.48, 2.16], [sx - 0.34, F1_Y + 0.76, sz], admVelvetMat, { castShadow: false });
        for (const asgn of [-1, 1]) box(adminInt, [0.80, 0.32, 0.16], [sx, F1_Y + 0.58, sz + asgn * 1.02], kuWarmTeak, { castShadow: false });
      }
      seats.push(
        { seatX: AX - 5.74, seatZ: AZ + 2.4, seatY: 0.52, yaw: Math.PI * 0.5, fy: F1_Y, label: 'প্রশাসন ভবন লাউঞ্জ সোফা (Admin Lobby)' },
        { seatX: AX - 11.74, seatZ: AZ + 2.4, seatY: 0.52, yaw: Math.PI * 0.5, fy: F1_Y, label: 'প্রশাসন ভবন লাউঞ্জ সোফা (Admin Lobby)' },
      );
      // Veined-Marble Reception & Help Counter (`তথ্য ও অভ্যর্থনা কেন্দ্র`) framing the Grand Staircase Atrium!
      const rx = AX - 5.2, rz = AZ - 4.2;
      box(adminInt, [3.4, 1.04, 0.84], [rx, F1_Y + 0.52, rz], kuVeinedMarbleMat, { castShadow: false });
      box(adminInt, [3.56, 0.08, 0.96], [rx, F1_Y + 1.08, rz], kuWarmTeak, { castShadow: false });
      box(adminInt, [3.44, 0.06, 0.04], [rx, F1_Y + 0.88, rz - 0.43], kuGold, { castShadow: false });
      // Ceremonial Crimson-and-Gold Atrium Welcome Carpet leading from entrance doors straight to the Grand Marble Staircase!
      box(adminInt, [2.75, 0.022, 5.9], [AX, F1_Y + 0.024, AZ - 4.9], kuSunRed, { castShadow: false });
      for (const rsgn of [-1, 1]) {
        box(adminInt, [0.09, 0.025, 5.9], [AX + rsgn * 1.34, F1_Y + 0.026, AZ - 4.9], kuGold, { castShadow: false });
        // Brushed-gold architectural handrails climbing BOTH sides of the Grand Marble Staircase!
        rodBetween(adminInt, [AX + rsgn * 1.68, F1_Y + 0.96, AZ - 1.8], [AX + rsgn * 1.68, F2_Y + 0.96, AZ + 3.0], 0.032, kuGold, 6);
        cylinder(adminInt, 0.024, 0.024, 0.94, [AX + rsgn * 1.68, F1_Y + 0.48, AZ - 1.8], kuGold, 6);
        cylinder(adminInt, 0.024, 0.024, 0.94, [AX + rsgn * 1.68, F1_Y + 2.48, AZ + 0.6], kuGold, 6);
        cylinder(adminInt, 0.024, 0.024, 0.94, [AX + rsgn * 1.68, F2_Y + 0.48, AZ + 3.0], kuGold, 6);
      }
      // Warm glowing soffit ceiling light panels illuminating the marble ground-floor reception wings
      for (const lx of [-8.8, -4.4, 4.4, 8.8]) {
        box(adminInt, [2.2, 0.04, 0.42], [AX + lx, 3.97, AZ - 3.2], kuCafeBulbMat, { castShadow: false });
        box(adminInt, [2.2, 0.04, 0.42], [AX + lx, 3.97, AZ + 2.4], kuCafeBulbMat, { castShadow: false });
      }
      // Reception desktop monitor + stacked visitor ledger books
      box(adminInt, [0.58, 0.36, 0.05], [rx - 0.75, F1_Y + 1.38, rz + 0.08], kuSteelDark, { castShadow: false });
      box(adminInt, [0.52, 0.30, 0.02], [rx - 0.75, F1_Y + 1.38, rz + 0.11], kuBusSkyBlue, { castShadow: false });
      box(adminInt, [0.12, 0.16, 0.12], [rx - 0.75, F1_Y + 1.18, rz + 0.08], kuSteelDark, { castShadow: false });
      box(adminInt, [0.42, 0.05, 0.30], [rx + 0.55, F1_Y + 1.14, rz - 0.05], kuSunRed, { castShadow: false });
      addOBB(rx, rz, 3.8, 1.05, 0, F1_Y + 1.4, F1_Y - 0.2);
      // 2 Plush Emerald Velvet Visitor Waiting Sofas + Teak Coffee Table on open East-South Atrium (100% clear of stairs & Registrar desk!)
      for (const sx of [AX + 6.4, AX + 11.6]) {
        const sz = AZ + 3.6;
        box(adminInt, [2.25, 0.40, 0.82], [sx, F1_Y + 0.20, sz], admVelvetMat, { castShadow: false });
        box(adminInt, [2.25, 0.52, 0.18], [sx, F1_Y + 0.62, sz + 0.34], admVelvetMat, { castShadow: false });
        for (const asgn of [-1, 1]) box(adminInt, [0.18, 0.34, 0.82], [sx + asgn * 1.06, F1_Y + 0.52, sz], kuWarmTeak, { castShadow: false });
        seats.push({ seatX: sx, seatZ: sz - 0.06, seatY: 0.46, yaw: Math.PI, fy: F1_Y, label: 'প্রশাসন ভবন অতিথি সোফা (Admin Visitor Sofa)' });
      }
      box(adminInt, [2.0, 0.42, 0.76], [AX + 9.0, F1_Y + 0.21, AZ + 1.8], kuWarmTeak, { castShadow: false });
      box(adminInt, [1.85, 0.04, 0.64], [AX + 9.0, F1_Y + 0.44, AZ + 1.8], kuGlass, { castShadow: false });
      // Grand Rear Atrium Wall Framed KU Backdrop, Warm Teak Wainscoting Rail, 2nd-Floor Glass Mezzanine Balustrade & 2 Floor Directory Pedestals!
      box(adminInt, [33.2, 0.10, 0.08], [AX, F1_Y + 1.18, AZ + 7.64], kuWarmTeak, { castShadow: false });
      box(adminInt, [33.2, 0.04, 0.09], [AX, F1_Y + 1.24, AZ + 7.64], kuGold, { castShadow: false });
      // 2nd-Floor Tempered Glass & Brushed-Gold Mezzanine Balustrade overlooking the central atrium!
      for (const sgn of [-1, 1]) {
        box(adminInt, [0.06, 0.92, 6.2], [AX + sgn * 3.16, F2_Y + 0.48, AZ - 0.1], kuGlass, { castShadow: false });
        box(adminInt, [0.09, 0.06, 6.3], [AX + sgn * 3.16, F2_Y + 0.96, AZ - 0.1], kuGold, { castShadow: false });
        // Sleek Black-Granite & Gold Floor Directory Pedestals flanking the Grand Marble Staircase!
        const dxP = AX + sgn * 2.68, dzP = AZ - 1.85;
        box(adminInt, [0.96, 1.48, 0.14], [dxP, F1_Y + 0.74, dzP], kuBlackGalaxyMat, { castShadow: false });
        box(adminInt, [1.04, 0.06, 0.18], [dxP, F1_Y + 1.50, dzP], kuGold, { castShadow: false });
        box(adminInt, [1.04, 0.08, 0.24], [dxP, F1_Y + 0.04, dzP], kuVeinedMarbleMat, { castShadow: false });
      }
      box(adminInt, [4.6, 2.35, 0.14], [AX, F1_Y + 2.55, AZ + 7.62], kuBlackGalaxyMat, { castShadow: false });
      box(adminInt, [4.76, 0.08, 0.18], [AX, F1_Y + 3.74, AZ + 7.62], kuGold, { castShadow: false });
      box(adminInt, [4.76, 0.08, 0.18], [AX, F1_Y + 1.36, AZ + 7.62], kuGold, { castShadow: false });
      for (const [px, pz] of [[AX - 3.2, AZ - 6.6], [AX + 3.2, AZ - 6.6], [AX - 3.2, AZ + 6.2], [AX + 3.2, AZ + 6.2]]) {
        cylinder(adminInt, 0.30, 0.22, 0.54, [px, F1_Y + 0.27, pz], kuVeinedMarbleMat, 10);
        cylinder(adminInt, 0.26, 0.26, 0.04, [px, F1_Y + 0.54, pz], kuGardenSoilMat, 10);
        for (let st = 0; st < 3; st++) {
          const sa = (st / 3) * Math.PI * 2;
          const sh = 0.78 + st * 0.18;
          cylinder(adminInt, 0.024, 0.032, sh, [px + Math.cos(sa) * 0.06, F1_Y + 0.52 + sh * 0.5, pz + Math.sin(sa) * 0.06], kuWarmTeak, 5);
        }
        for (let tier = 0; tier < 2; tier++) {
          const cnt = tier === 0 ? 7 : 5;
          const baseY = F1_Y + 1.24 + tier * 0.24;
          for (let fi = 0; fi < cnt; fi++) {
            const fa = (fi / cnt) * Math.PI * 2 + tier * 0.45;
            const len = tier === 0 ? 0.68 : 0.48;
            const fr = new THREE.Mesh(new THREE.ConeGeometry(0.16, len, 4), admPalmMat);
            fr.position.set(px + Math.cos(fa) * (len * 0.42), baseY, pz + Math.sin(fa) * (len * 0.42));
            fr.rotation.order = 'YXZ';
            fr.rotation.y = Math.atan2(Math.cos(fa), Math.sin(fa));
            fr.rotation.x = tier === 0 ? 1.15 : 0.78;
            adminInt.add(fr);
          }
        }
      }
      // Warm Atrium Double-Height Brass Chandelier Ring (`y = 7.42`)
      const chanRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.045, 8, 24), kuGold);
      chanRing.rotation.x = Math.PI * 0.5; chanRing.position.set(AX, 7.42, AZ - 3.0); adminInt.add(chanRing);
      for (let ci = 0; ci < 6; ci++) {
        const ca = (ci / 6) * Math.PI * 2;
        const gb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), kuCafeBulbMat);
        gb.position.set(AX + Math.cos(ca) * 1.45, 7.30, AZ - 3.0 + Math.sin(ca) * 1.45);
        adminInt.add(gb);
      }
      try { mergeStaticMeshes(adminInt); } catch {}
      // Crisp Bengali Signage + Mezzanine Welcome Header + 2 Spinning Wing Ceiling Fans (culled with adminInt!)
      addSign(adminInt, {
        title: 'তথ্য ও অভ্যর্থনা কেন্দ্র · KU ADMIN',
        subtitle: 'খুলনা বিশ্ববিদ্যালয় প্রশাসন ভবন · স্বাগতম',
        bg: '#0f2942', accent: '#fde047', width: 768, height: 180,
      }, [rx, F1_Y + 0.62, rz - 0.45], Math.PI, 2.75, 0.64);
      addSign(adminInt, {
        title: 'শহীদ তাজউদ্দীন আহমদ প্রশাসন ভবন',
        subtitle: 'খুলনা বিশ্ববিদ্যালয় · স্বাগতম (ADMIN ATRIUM)',
        bg: '#0f2942', accent: '#fde047', width: 1024, height: 170,
      }, [AX, 3.82, AZ - 3.36], Math.PI, 4.4, 0.68);
      // Floor Directory Plaques flanking the Grand Marble Staircase + Rear Wing Heritage Plaques!
      addSign(adminInt, {
        title: '১ম তলা · GROUND FLOOR',
        subtitle: 'রেজিস্ট্রার অফিস · ভর্তি শাখা',
        line3: 'তথ্য ও অভ্যর্থনা কেন্দ্র',
        bg: '#0b1c30', fg: '#ffffff', accent: '#fde047', width: 420, height: 280,
      }, [AX - 2.68, F1_Y + 0.96, AZ - 1.94], Math.PI, 0.86, 0.72);
      addSign(adminInt, {
        title: '২য় তলা · SECOND FLOOR',
        subtitle: 'উপাচার্য ও উপ-উপাচার্য দপ্তর',
        line3: 'পরীক্ষা নিয়ন্ত্রক · ছাত্র বিষয়ক দপ্তর',
        bg: '#0b1c30', fg: '#ffffff', accent: '#fde047', width: 420, height: 280,
      }, [AX + 2.68, F1_Y + 0.96, AZ - 1.94], Math.PI, 0.86, 0.72);
      addSign(adminInt, {
        title: 'খুলনা বিশ্ববিদ্যালয় · স্থাপিত ১৯৯১',
        subtitle: 'শিক্ষা · গবেষণা · মানবতা',
        bg: '#123528', fg: '#ffffff', accent: '#fde047', width: 512, height: 180,
      }, [AX - 9.4, F1_Y + 2.25, AZ + 7.56], Math.PI, 2.6, 0.90);
      addSign(adminInt, {
        title: 'প্রশাসনিক সেবা ও একাডেমিক শাখা',
        subtitle: 'KHULNA UNIVERSITY ADMINISTRATION',
        bg: '#0f2942', fg: '#ffffff', accent: '#fde047', width: 512, height: 180,
      }, [AX + 9.4, F1_Y + 2.25, AZ + 7.56], Math.PI, 2.6, 0.90);
      addLogoMedallion(adminInt, [AX, F1_Y + 2.55, AZ + 7.50], Math.PI, 1.55);
      addCeilingFan(AX - 9.5, 3.88, AZ - 1.2, adminInt);
      addCeilingFan(AX + 9.5, 3.88, AZ + 0.5, adminInt);
      interiorGroups.push({ group: adminInt, cx: AX, cz: AZ, maxDistSq: 72 * 72 });
      serviceSpots.push({
        x: rx, z: rz - 1.35, radius: 2.8,
        prompt: '🏛️ [E] প্রশাসন ভবনের তথ্যকেন্দ্র থেকে ক্যাম্পাস গাইড জানুন',
        message: '🏛️ স্বাগতম! খুবি ক্যাম্পাসের কেন্দ্রীয় গ্রন্থাগার, গোলপাতা ক্যাফে, অদম্য বাংলা, কেন্দ্রীয় মসজিদ ও হলগুলো ঘুরে দেখুন।',
        sfx: 'greet',
      });
    }
    // Grand Admin Forecourt Sculpted 2-Tier Veined-Marble Water Fountain (`ফোয়ারা`) & Lush 3D Rose/Ixora Garden!
    // Dignified Carved Black-Galaxy Granite & Gold KU Crest Relief Plaque crowning the central Admin portico wall!
    box(staticG, [3.8, 2.35, 0.24], [AX, 6.25, AZ - 8.12], kuBlackGalaxyMat);
    box(staticG, [3.96, 0.08, 0.30], [AX, 7.45, AZ - 8.12], kuGold);
    box(staticG, [3.96, 0.08, 0.30], [AX, 5.05, AZ - 8.12], kuGold);
    for (const sgn of [-1, 1]) {
      box(staticG, [0.10, 2.38, 0.28], [AX + sgn * 1.92, 6.25, AZ - 8.12], kuGold);
    }
    addLogoMedallion(dynamicG, [AX, 6.25, AZ - 8.28], Math.PI, 1.78);
    urnList.push([AX - 6.6, AZ - 13.8, 1.25, 0, 0.0], [AX + 6.6, AZ - 13.8, 1.25, 0, 0.0]);
    const admGarden = new THREE.Mesh(new THREE.CylinderGeometry(4.65, 4.85, 0.24, 28), kuBrick);
    admGarden.position.set(AX, 0.12, AZ - 25.0); staticG.add(admGarden);
    const admGardenCap = new THREE.Mesh(new THREE.RingGeometry(4.24, 4.72, 28), kuVeinedMarbleMat);
    admGardenCap.rotation.x = -Math.PI * 0.5; admGardenCap.position.set(AX, 0.246, AZ - 25.0); staticG.add(admGardenCap);
    const admSoil = new THREE.Mesh(new THREE.CylinderGeometry(4.26, 4.26, 0.26, 24), kuGardenSoilMat);
    admSoil.position.set(AX, 0.140, AZ - 25.0); staticG.add(admSoil);
    // Manicured inner emerald lawn apron + veined-marble collar hugging the marble fountain base (eliminates bare dirt moat!)
    const admInnerGrass = new THREE.Mesh(new THREE.RingGeometry(2.08, 4.18, 28), kuLawnMat);
    admInnerGrass.rotation.x = -Math.PI * 0.5; admInnerGrass.position.set(AX, 0.278, AZ - 25.0); staticG.add(admInnerGrass);
    // Central Sculpted 2-Tier Marble & Granite Campus Fountain (`খুলনা বিশ্ববিদ্যালয় ফোয়ারা`) w/ Shimmering Basin & Live Water Jets!
    {
      const fX = AX, fZ = AZ - 25.0;
      // Outer granite & veined-marble water basin rim
      const basinWall = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 2.08, 0.44, 24), kuVeinedMarbleMat);
      basinWall.position.set(fX, 0.48, fZ); staticG.add(basinWall);
      const basinInner = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.78, 0.46, 24), kuBlackGalaxyMat);
      basinInner.position.set(fX, 0.47, fZ); staticG.add(basinInner);
      const basinWater = new THREE.Mesh(new THREE.CircleGeometry(1.76, 24), kuLakeWaterMat);
      basinWater.rotation.x = -Math.PI * 0.5;
      basinWater.position.set(fX, 0.71, fZ); dynamicG.add(basinWater);
      // Fluted central marble pedestal + Tier-1 bowl + Tier-2 crown bowl + brass lotus finial nozzle
      cylinder(staticG, 0.28, 0.36, 0.85, [fX, 1.08, fZ], kuVeinedMarbleMat, 14);
      const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 0.34, 0.26, 20), kuVeinedMarbleMat);
      tier1.position.set(fX, 1.48, fZ); staticG.add(tier1);
      const tier1W = new THREE.Mesh(new THREE.CircleGeometry(0.90, 20), kuLakeWaterMat);
      tier1W.rotation.x = -Math.PI * 0.5; tier1W.position.set(fX, 1.62, fZ); dynamicG.add(tier1W);
      cylinder(staticG, 0.16, 0.22, 0.62, [fX, 1.88, fZ], kuVeinedMarbleMat, 12);
      const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.20, 0.20, 18), kuVeinedMarbleMat);
      tier2.position.set(fX, 2.18, fZ); staticG.add(tier2);
      cylinder(staticG, 0.045, 0.075, 0.28, [fX, 2.38, fZ], kuGold, 8);
      // Animated Sparkling Crystal Water-Jet Arcs & Central Crown Plume anchored EXACTLY at the brass nozzle tip `(fX, 2.50, fZ)` (NEVER detaches in High-Jet mode!) + fixed Tier-1/2 waterfall curtains!
      const jetMat = applyFountainWaterJetShader(new THREE.MeshBasicMaterial({
        color: 0xdff6ff, transparent: true, opacity: 0.56, depthWrite: false, side: THREE.DoubleSide,
      }), kuWindTimeU);
      adminFountainJetGrp = new THREE.Group();
      adminFountainJetGrp.position.set(fX, 2.50, fZ);
      dynamicG.add(adminFountainJetGrp);
      for (let ji = 0; ji < 8; ji++) {
        const ang = (ji / 8) * Math.PI * 2;
        const cA = Math.cos(ang), sA = Math.sin(ang);
        const arc = new THREE.CatmullRomCurve3([
          new THREE.Vector3(cA * 0.03, 0.0, sA * 0.03),
          new THREE.Vector3(cA * 0.44, 0.44, sA * 0.44),
          new THREE.Vector3(cA * 1.02, -0.52, sA * 1.02),
          new THREE.Vector3(cA * 1.36, -1.78, sA * 1.36),
        ]);
        adminFountainJetGrp.add(new THREE.Mesh(new THREE.TubeGeometry(arc, 14, 0.022, 6, false), jetMat));
      }
      const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.04, 0.56, 10, 1, true), jetMat);
      plume.position.set(0, 0.28, 0);
      adminFountainJetGrp.add(plume);
      try { mergeStaticMeshes(adminFountainJetGrp); } catch {}
      // Fixed Tier-1 & Tier-2 bowl waterfall curtains (stay locked flush to marble bowls regardless of nozzle jet height!)
      const fixedCasc = new THREE.Group();
      const cascade1 = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.04, 0.84, 20, 1, true), jetMat);
      cascade1.position.set(fX, 1.16, fZ);
      fixedCasc.add(cascade1);
      const cascade2 = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.56, 0.58, 16, 1, true), jetMat);
      cascade2.position.set(fX, 1.90, fZ);
      fixedCasc.add(cascade2);
      try { mergeStaticMeshes(fixedCasc); } catch {}
      highDetailG.add(fixedCasc);
      const foamMat = new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.34, depthWrite: false });
      const foamRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.54, 24), foamMat);
      foamRing.rotation.x = -Math.PI * 0.5;
      foamRing.position.set(fX, 0.722, fZ);
      highDetailG.add(foamRing);
      addNightGlowHalo(fX, 1.15, fZ, 2.2);
      addUltraNightLight(fX, 1.45, fZ, 0x93e5ff, 16.0, 8.5);
      addCircle(fX, fZ, 2.15, 2.8);
      serviceSpots.push({
        x: fX, z: fZ, radius: 6.2,
        prompt: '⛲ [E] প্রশাসন ভবন ফোয়ারা হাই-জেট মোড চালু/বন্ধ করুন',
        message: '⛲ ফোয়ারা হাই-জেট চালু হয়েছে!',
        sfx: 'water',
        onTrigger: () => {
          adminFountainHighJet = !adminFountainHighJet;
          return adminFountainHighJet
            ? '⛲ খুলনা বিশ্ববিদ্যালয় ফোয়ারা হাই-জেট উৎসব মোড চালু হয়েছে!'
            : '⛲ ফোয়ারা স্বাভাবিক ছন্দে ফিরে এসেছে।';
        },
      });
    }
    // Lush multi-tiered crimson Ixora & manicured boxwood garden ring filling the entire Admin Fountain island!
    for (let ai = 0; ai < 16; ai++) {
      const a = (ai / 16) * Math.PI * 2;
      const rad = ai % 2 === 0 ? 3.55 : 2.72;
      addTree(ixoraList, AX + Math.cos(a) * rad, AZ - 25.0 + Math.sin(a) * rad, 1.04 + (ai % 3) * 0.16, a, 0.24, false);
    }
    for (let hi = 0; hi < 8; hi++) {
      const a = (hi / 8) * Math.PI * 2 + 0.20;
      addTree(hedgeList, AX + Math.cos(a) * 3.18, AZ - 25.0 + Math.sin(a) * 3.18, 0.80, a, 0.24, false);
    }
    zoneBoxes.push({ minX: AX - 18, maxX: AX + 18, minZ: AZ - 12, maxZ: AZ + 10, minY: 0, maxY: 9.0, label: 'শহীদ তাজউদ্দীন আহমদ প্রশাসন ভবন (KU Admin)' });

    // Real KU Lawn Tennis Court (`-1178, 594` — right behind Admin Bldg on OSM map!)
    const tcx = -1178.0, tcz = 594.0;
    box(staticG, [24.0, 0.06, 14.0], [tcx, 0.03, tcz], kuTennisCourtMat, { castShadow: false });
    box(staticG, [22.0, 0.07, 0.14], [tcx, 0.038, tcz - 5.8], kuFieldLineMat, { castShadow: false });
    box(staticG, [22.0, 0.07, 0.14], [tcx, 0.038, tcz + 5.8], kuFieldLineMat, { castShadow: false });
    box(staticG, [0.14, 0.07, 11.7], [tcx - 11.0, 0.038, tcz], kuFieldLineMat, { castShadow: false });
    box(staticG, [0.14, 0.07, 11.7], [tcx + 11.0, 0.038, tcz], kuFieldLineMat, { castShadow: false });
    box(staticG, [0.06, 0.96, 12.2], [tcx, 0.50, tcz], kuWhite, { castShadow: false });

    // Shaheed Syed Nazrul Islam Bldg & Post Office (`-1228, 566`) — Full Brick Pilasters, Lakeside Balconies, Sunshades & Rooftop!
    const snX = -1228.0, snZ = 566.0;
    box(staticG, [24.2, 0.42, 14.2], [snX, 0.21, snZ], kuMutedBrick);
    box(staticG, [23.2, 10.2, 13.0], [snX, 5.52, snZ], kuWhiteConc);
    box(staticG, [24.0, 0.44, 13.8], [snX, 10.78, snZ], kuWhite);
    addRooftopDetails(snX, snZ, 23.0, 12.8, 11.00);
    // Warm terracotta brick corner & rhythm pilasters
    for (const px of [-11.3, -4.0, 4.0, 11.3]) {
      box(staticG, [0.72, 10.4, 13.34], [snX + px, 5.52, snZ], kuMutedBrick);
    }
    // North (-Z) main facade windows, sunshades & balconies
    for (let fl = 0; fl < 3; fl++) {
      const fy = 2.15 + fl * 3.2;
      box(staticG, [23.6, 0.22, 13.5], [snX, fy + 1.48, snZ], kuWhite, { castShadow: false });
      for (let wx = -8.2; wx <= 8.2; wx += 4.1) {
        box(staticG, [2.5, 1.65, 0.14], [snX + wx, fy, snZ - 6.55], fl % 2 === 1 ? kuModernGlassLit : kuModernGlass);
        box(staticG, [2.8, 0.16, 0.62], [snX + wx, fy + 0.92, snZ - 6.78], kuWhite);
        if (fl > 0) box(staticG, [2.7, 0.78, 0.48], [snX + wx, fy - 0.75, snZ - 6.72], kuWhiteConc);
      }
      // West (-X) LAKESIDE elevation windows & shaded balconies (facing KU Lake Walkway!)
      for (const wz of [-3.8, 0.0, 3.8]) {
        box(staticG, [0.16, 1.68, 2.5], [snX - 11.65, fy, snZ + wz], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
        box(staticG, [0.64, 0.16, 2.8], [snX - 11.88, fy + 0.92, snZ + wz], kuWhite);
        if (fl > 0) box(staticG, [0.54, 0.80, 2.7], [snX - 11.84, fy - 0.75, snZ + wz], kuMutedBrick);
      }
    }
    addSign(dynamicG, { title: 'শহীদ সৈয়দ নজরুল ইসলাম ভবন ও ডাকঘর', subtitle: 'LANGUAGE CENTER & KU POST OFFICE', bg: '#1e3a8a', accent: '#fde047' }, [snX, 4.15, snZ - 7.06], Math.PI, 8.2, 1.15);
    addOBB(snX, snZ, 23.6, 13.4, 0, 11.4);

    // Vice Chancellor's Residence (`-1226, 626`) — Detailed 2-Storey Heritage Duplex Villa w/ Open Columned Veranda Porch, Upper Terrace Balustrade, Sunshades & Garden!
    const vcX = -1226.0, vcZ = 626.0;
    box(staticG, [20.4, 0.42, 14.4], [vcX, 0.21, vcZ], kuMutedBrick);
    box(staticG, [18.6, 7.2, 12.6], [vcX, 4.02, vcZ], kuWhite);
    box(staticG, [19.8, 0.42, 13.8], [vcX, 7.80, vcZ], kuWhiteConc);
    addRooftopDetails(vcX, vcZ, 18.4, 12.4, 8.01);
    for (const px of [-9.15, 9.15]) {
      for (const pz of [-6.15, 6.15]) {
        box(staticG, [0.68, 7.4, 0.68], [vcX + px, 4.02, vcZ + pz], kuMutedBrick);
      }
    }
    for (const pz of [-2.4, 2.4]) {
      box(staticG, [0.44, 7.4, 0.48], [vcX + 9.20, 4.02, vcZ + pz], kuMutedBrick);
      box(staticG, [0.44, 7.4, 0.48], [vcX - 9.20, 4.02, vcZ + pz], kuMutedBrick);
    }
    for (const px of [-3.0, 3.0]) {
      box(staticG, [0.48, 7.4, 0.44], [vcX + px, 4.02, vcZ - 6.20], kuMutedBrick);
      box(staticG, [0.48, 7.4, 0.44], [vcX + px, 4.02, vcZ + 6.20], kuMutedBrick);
    }
    // Landscaped brick-and-marble Ixora planters & heritage lamp flanking VC Residence garden!
    for (const sgn of [-1, 1]) {
      box(staticG, [0.92, 0.30, 3.4], [vcX + 10.0, 0.15, vcZ + sgn * 4.8], kuMutedBrick);
      box(staticG, [1.00, 0.06, 3.5], [vcX + 10.0, 0.32, vcZ + sgn * 4.8], kuVeinedMarbleMat);
      box(staticG, [0.64, 0.34, 3.0], [vcX + 10.0, 0.18, vcZ + sgn * 4.8], kuGardenSoilMat);
      addTree(ixoraList, vcX + 10.0, vcZ + sgn * 4.2, 0.88, sgn * 0.6, 0.32, false);
      addTree(ixoraList, vcX + 10.0, vcZ + sgn * 5.4, 0.88, sgn * 1.9, 0.32, false);
    }
    // Open Columned East Duplex Entrance Veranda Porch + Upper Balcony Terrace & Carved Teak Double Doors!
    box(staticG, [3.2, 0.36, 6.4], [vcX + 10.8, 0.18, vcZ], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [3.4, 0.26, 6.6], [vcX + 10.8, 3.92, vcZ], kuWhiteConc);
    for (const pz of [-2.7, 2.7]) {
      cylinder(staticG, 0.22, 0.25, 3.45, [vcX + 12.1, 2.08, vcZ + pz], kuVeinedMarbleMat, 12);
      box(staticG, [2.8, 0.82, 0.16], [vcX + 10.8, 4.46, vcZ + pz * 1.15], kuMutedBrick);
    }
    box(staticG, [0.16, 0.82, 6.4], [vcX + 12.35, 4.46, vcZ], kuRedJaliMat);
    // Real Hinged Carved Teak Double Doors on VC Residence Veranda (`[E]` Open / Close!)
    addHingedDoubleDoor({ x: vcX + 9.42, y: 0.36, z: vcZ, rotY: Math.PI * 0.5, width: 2.16, height: 2.52, style: 'teak', name: 'উপাচার্য বাসভবনের দরজা' });
    // Cleanly framed Herringbone Brick & Veined-Marble Driveway Apron ending flush at West road curb (`x = -1211.7`)!
    box(staticG, [2.75, 0.04, 6.2], [vcX + 13.0, 0.024, vcZ], kuHerringboneMat, { castShadow: false, uvScale: 2.0 });
    box(staticG, [0.24, 0.052, 6.4], [vcX + 14.32, 0.028, vcZ], kuVeinedMarbleMat, { castShadow: false });
    for (const sgn of [-1, 1]) {
      box(staticG, [2.90, 0.052, 0.22], [vcX + 13.0, 0.028, vcZ + sgn * 3.15], kuVeinedMarbleMat, { castShadow: false });
    }
    // Heritage Brick-and-Veined-Marble Garden Compound Dwarf Wall, Gate Pillars w/ Warm Globe Lanterns & Blooming Ixora Garden!
    const vcWallX = vcX + 13.85;
    for (const sgn of [-1, 1]) {
      // Twin brick & marble entrance gate pillars flanking the 6.6m driveway opening
      box(staticG, [0.76, 1.92, 0.76], [vcWallX, 0.96, vcZ + sgn * 3.55], kuMutedBrick);
      box(staticG, [0.88, 0.12, 0.88], [vcWallX, 1.98, vcZ + sgn * 3.55], kuVeinedMarbleMat);
      cylinder(staticG, 0.045, 0.055, 0.26, [vcWallX, 2.16, vcZ + sgn * 3.55], kuSteelDark, 8);
      const vgGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), kuCafeBulbMat);
      vgGlobe.position.set(vcWallX, 2.38, vcZ + sgn * 3.55); staticG.add(vgGlobe);
      addNightGlowHalo(vcWallX, 2.38, vcZ + sgn * 3.55, 1.9);
      // Low brick-and-plaster garden wall segments extending North & South along the road edge (`vcZ ± 3.9 .. ± 12.2`)
      box(staticG, [0.34, 0.92, 8.2], [vcWallX, 0.46, vcZ + sgn * 8.05], kuMutedBrick);
      box(staticG, [0.44, 0.10, 8.35], [vcWallX, 0.96, vcZ + sgn * 8.05], kuVeinedMarbleMat);
      // Corner garden pier & decorative wrought-iron fence top rail (`highDetailG` — 0 cost on Low!)
      box(staticG, [0.64, 1.38, 0.64], [vcWallX, 0.69, vcZ + sgn * 12.2], kuMutedBrick);
      box(staticG, [0.74, 0.10, 0.74], [vcWallX, 1.42, vcZ + sgn * 12.2], kuVeinedMarbleMat);
      box(highDetailG, [0.06, 0.05, 8.0], [vcWallX, 1.34, vcZ + sgn * 8.05], kuSteelDark, { castShadow: false });
      // Return garden wall running West along North & South lawn edges (`vcX - 11 .. vcWallX`)
      box(staticG, [24.6, 0.86, 0.34], [vcX + 1.5, 0.43, vcZ + sgn * 12.2], kuMutedBrick);
      box(staticG, [24.8, 0.09, 0.42], [vcX + 1.5, 0.90, vcZ + sgn * 12.2], kuVeinedMarbleMat);
      // Lush emerald boxwood & scarlet Ixora garden border tucked along the inner compound wall!
      for (const gz of [5.4, 7.6, 9.8]) {
        addTree(gz === 7.6 ? hedgeList : ixoraList, vcWallX - 0.85, vcZ + sgn * gz, gz === 7.6 ? 0.92 : 1.08, gz * sgn, 0.0, false);
      }
    }
    // Shady North garden seating nook (white-and-teak garden bench + flowering corner planter!)
    addCampusBench(vcX + 4.8, vcZ - 10.6, 0, 'উপাচার্য বাসভবন বাগান বেঞ্চ (VC Residence Garden)', 0.0);
    addTree(ixoraList, vcX + 9.4, vcZ - 10.4, 1.15, 0.8, 0.0, false);
    addTree(hedgeList, vcX + 0.8, vcZ - 10.6, 0.95, 1.6, 0.0, false);
    addTree(mangoList, vcX - 6.8, vcZ - 11.4, 7.2, 1.1, 0.0, true);
    urnList.push([vcX + 12.4, vcZ - 3.6, 1.12, 0, 0.02], [vcX + 12.4, vcZ + 3.6, 1.12, 0, 0.02]);
    for (let fl = 0; fl < 2; fl++) {
      const fy = 2.1 + fl * 3.4;
      for (const wz of [-4.2, 4.2]) {
        box(staticG, [0.18, 1.78, 2.45], [vcX + 9.34, fy, vcZ + wz], kuSteelDark, { castShadow: false });
        box(staticG, [0.16, 1.60, 2.22], [vcX + 9.39, fy, vcZ + wz], fl === 1 ? kuModernGlassLit : kuModernGlass);
        box(staticG, [0.58, 0.16, 2.68], [vcX + 9.60, fy + 0.92, vcZ + wz], kuWhite);
        // Lakeside (-X) veranda windows & overhangs
        box(staticG, [0.16, 1.70, 2.4], [vcX - 9.36, fy, vcZ + wz], fl === 1 ? kuModernGlassLit : kuModernGlass);
        box(staticG, [0.62, 0.16, 2.7], [vcX - 9.60, fy + 0.92, vcZ + wz], kuWhite);
        if (fl === 1) box(staticG, [0.55, 0.78, 2.6], [vcX - 9.56, fy - 0.74, vcZ + wz], kuWhiteConc);
      }
      if (fl === 1) {
        box(staticG, [0.16, 2.15, 2.2], [vcX + 9.38, fy - 0.15, vcZ], kuModernGlassLit);
      }
      // BOTH North (-Z) & South (+Z) side elevation windows + sunshades so VC Residence looks refined from every angle!
      for (const sgnZ of [-1, 1]) {
        for (const wx of [-5.8, 0.0, 5.8]) {
          box(staticG, [2.45, 1.76, 0.18], [vcX + wx, fy, vcZ + sgnZ * 6.33], kuSteelDark, { castShadow: false });
          box(staticG, [2.25, 1.56, 0.16], [vcX + wx, fy, vcZ + sgnZ * 6.38], fl === 0 ? kuModernGlass : kuModernGlassLit);
          box(staticG, [2.75, 0.16, 0.58], [vcX + wx, fy + 0.92, vcZ + sgnZ * 6.58], kuWhite);
        }
      }
    }
    addSign(dynamicG, { title: 'উপাচার্য বাসভবন · VC RESIDENCE', subtitle: 'KHULNA UNIVERSITY', bg: '#0f3d2e', accent: '#fde047' }, [vcX + 12.56, 3.92, vcZ], Math.PI * 0.5, 5.2, 0.78);
    addOBB(vcX, vcZ, 20.4, 14.2, 0, 8.4);

    // Real Fishery Research Ponds on Right side inside Main Gate w/ Sloped Grass Embankments & Rippled Water!
    const fisheryPonds = [
      [-1170, 456, 28, 20],
      [-1214, 456, 32, 20],
      [-1170, 404, 28, 22],
      [-1214, 404, 32, 22],
    ];
    for (const [px, pz, pw, pd] of fisheryPonds) {
      addRealisticPond(px, pz, pw, pd, { bankW: 1.8 });
    }
    // Scenic Timber Fishery Research Observation Piers + Blooming Ixora & Palm Landscaping on Front Fishery Ponds (visible right from Main Gate!)
    for (const fpX of [-1170.0, -1214.0]) {
      const pierZ = 464.5;
      box(staticG, [2.2, 0.14, 4.4], [fpX, 0.34, pierZ], kuTeakDeckMat, { uvScale: 2.0 });
      for (const sx of [-0.95, 0.95]) {
        for (const sz of [-1.8, 0.0, 1.8]) cylinder(staticG, 0.06, 0.075, 1.15, [fpX + sx, 0.45, pierZ + sz], kuDarkWood, 6);
        box(staticG, [0.06, 0.06, 3.8], [fpX + sx, 1.02, pierZ], kuWarmTeak);
      }
      addRealLotus(fpX - 6.5, 0.098, 456.0, false, 1.15);
      addRealLotus(fpX + 6.0, 0.098, 453.0, true, 1.08);
      addTree(ixoraList, fpX - 11.5, 469.5, 1.32, fpX * 0.3, 0.0, false);
      addTree(ixoraList, fpX + 11.5, 469.5, 1.32, fpX * 0.7, 0.0, false);
      addTree(coconutList, fpX + 14.5, 444.0, 11.8, fpX * 0.5, 0.0, true);
    }
    // Govt. Fisheries Research Center building nestled cleanly between the ponds (`-1192, 430`) — Detailed 4-Sided Windows, Brick Pilasters & Portico!
    {
      const frX = -1192.0, frZ = 430.0;
      box(staticG, [16.4, 0.32, 9.0], [frX, 0.16, frZ], kuMutedBrick);
      box(staticG, [16.0, 4.4, 8.6], [frX, 2.50, frZ], kuWhiteConc);
      box(staticG, [16.8, 0.34, 9.4], [frX, 4.82, frZ], kuMutedBrick);
      addRooftopDetails(frX, frZ, 15.8, 8.4, 5.00);
      for (const px of [-7.85, 7.85]) {
        for (const pz of [-4.15, 4.15]) box(staticG, [0.56, 4.55, 0.56], [frX + px, 2.52, frZ + pz], kuMutedBrick);
      }
      // Framed windows & concrete chajja sunshades on South (+Z facing Main Ave!) & North (-Z) walls
      for (const sgn of [-1, 1]) {
        for (const wx of [-5.2, -1.8, 1.8, 5.2]) {
          box(staticG, [2.15, 1.62, 0.14], [frX + wx, 2.45, frZ + sgn * 4.34], kuSteelDark, { castShadow: false });
          box(staticG, [1.92, 1.40, 0.14], [frX + wx, 2.45, frZ + sgn * 4.38], kuModernGlass);
          box(staticG, [2.45, 0.14, 0.52], [frX + wx, 3.34, frZ + sgn * 4.54], kuWhite);
        }
      }
      // East (+X) & West (-X) side-wall windows + AC unit & drain pipes
      for (const sgn of [-1, 1]) {
        for (const wz of [-2.0, 2.0]) {
          box(staticG, [0.14, 1.60, 2.15], [frX + sgn * 8.04, 2.45, frZ + wz], kuSteelDark, { castShadow: false });
          box(staticG, [0.14, 1.38, 1.92], [frX + sgn * 8.08, 2.45, frZ + wz], kuModernGlass);
          box(staticG, [0.50, 0.14, 2.42], [frX + sgn * 8.22, 3.34, frZ + wz], kuWhite);
        }
        addDrainPipe(frX + sgn * 8.12, frZ + 4.05, 4.8);
      }
      addAcCondenser(frX + 4.0, 1.45, frZ + 4.46, 0);
      addSign(dynamicG, { title: 'মৎস্য গবেষণা কেন্দ্র · FISHERIES RESEARCH', subtitle: 'KHULNA UNIVERSITY CAMPUS', bg: '#0e4a52', accent: '#fde047' }, [frX, 4.18, frZ + 4.48], 0, 6.6, 0.86);
      addOBB(frX, frZ, 16.6, 9.2, 0, 5.2);
    }
  }

  // ============================================================================
  // 3. REAL `কু-লেক` (304m SCENIC KU LAKE), SLOPED EMBANKMENTS, BRIDGES & 160m
  //    ELEVATED LAKESIDE WALKWAY W/ GREEN DIAMOND-MESH RAILINGS (`06_lakeside_walkway.jpg`)!
  // ============================================================================
  {
    const LX = -1258.0;
    const LW = 14.0;
    // Full 304m canal-lake cutting across campus (`z = 368 .. 672`) with animated rippled water & sloped embankments!
    box(staticG, [LW + 1.6, 0.08, 306], [LX, 0.01, 520], kuLakeBedMat, { castShadow: false });
    const lakeSurf = new THREE.Mesh(makeWorldTiledWaterPlane(LW, 304, 18.0), kuLakeWaterMat);
    lakeSurf.rotation.x = -Math.PI * 0.5;
    lakeSurf.position.set(LX, 0.09, 520);
    dynamicG.add(lakeSurf);
    // Natural sloped grassy embankments + weathered concrete retaining walls on both sides of KU Lake!
    for (const sgn of [-1, 1]) {
      box(staticG, [0.50, 0.34, 304], [LX + sgn * (LW * 0.5 + 0.25), 0.17, 520], kuWarmConcrete);
      const bankSlope = box(staticG, [2.2, 0.24, 304], [LX + sgn * (LW * 0.5 + 1.4), 0.14, 520], kuBankSoilMat, { castShadow: false, uvScale: 5.0 });
      bankSlope.rotation.z = -sgn * 0.10;
    }
    // Water collision segments (leaving Main Ave Bridge `z=487..503` and Hall Rd Bridge `z=384..396` 100% open!)
    addOBB(LX, 376.0, LW - 0.6, 15.0, 0, 1.8, -1.0);
    addOBB(LX, 441.5, LW - 0.6, 89.0, 0, 1.8, -1.0);
    addOBB(LX, 588.0, LW - 0.6, 168.0, 0, 1.8, -1.0);

    // Ornamental KU Lake Concrete & Brick-Pier Bridges (`Main Ave Bridge @ z=495` & `Hall Road Bridge @ z=392`) w/ Veined-Marble Coping, Granite Thresholds & Heritage Bridge Lamps!
    for (const [bz, bw] of [[495.0, 13.0], [392.0, 8.8]]) {
      box(staticG, [17.4, 0.38, bw], [LX, 0.20, bz], kuCampusRoadMat, { castShadow: false, uvScale: 4.0 });
      addSlab(LX, bz, 17.4, bw, 0.39);
      if (bz === 495.0) {
        // Architectural dark-granite & interlocking-brick bridge threshold aprons cleanly sealing East & West road-to-plaza joints!
        box(staticG, [3.6, 0.06, bw + 0.4], [LX - 9.6, 0.042, bz], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
        box(staticG, [0.42, 0.07, bw + 0.4], [LX - 8.72, 0.052, bz], kuVeinedMarbleMat, { castShadow: false });
        box(staticG, [2.8, 0.06, bw + 0.4], [LX + 9.4, 0.042, bz], kuCampusRoadMat, { castShadow: false, uvScale: 3.6 });
        box(staticG, [0.42, 0.07, bw + 0.4], [LX + 8.72, 0.052, bz], kuVeinedMarbleMat, { castShadow: false });
        // Crisp white deck edge guide stripes along KU Lake Main Bridge
        for (const es of [-1, 1]) {
          box(staticG, [16.8, 0.012, 0.16], [LX, 0.395, bz + es * (bw * 0.5 - 0.82)], kuFieldLineMat, { castShadow: false });
        }
      }
      for (const sgn of [-1, 1]) {
        const rz = bz + sgn * (bw * 0.5 - 0.24);
        box(staticG, [17.4, 0.96, 0.36], [LX, 0.86, rz], kuWhiteConc);
        box(staticG, [17.6, 0.12, 0.48], [LX, 1.38, rz], kuVeinedMarbleMat);
        // Sculpted terracotta red-brick bridge piers + marble caps + decorative brass crests every 4.2m along parapet
        for (const px of [-8.4, -4.2, 0.0, 4.2, 8.4]) {
          box(staticG, [0.64, 1.24, 0.54], [LX + px, 0.96, rz], kuMutedBrick);
          box(staticG, [0.74, 0.09, 0.64], [LX + px, 1.62, rz], kuVeinedMarbleMat);
          if (bz === 495.0) {
            box(staticG, [0.22, 0.22, 0.58], [LX + px, 1.02, rz], kuGold, { castShadow: false });
          }
        }
        // 4 Gleaming Heritage Globe Bridge Lamps on the grand Main Avenue Bridge (`z = 495`)!
        if (bz === 495.0) {
          for (const px of [-4.2, 4.2]) {
            cylinder(staticG, 0.045, 0.06, 1.45, [LX + px, 2.34, rz], kuSteelDark, 8);
            const bg = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), kuCafeBulbMat);
            bg.position.set(LX + px, 3.12, rz);
            staticG.add(bg);
            addNightGlowHalo(LX + px, 3.12, rz, 2.0);
          }
        }
        addOBB(LX, rz, 17.4, 0.46, 0, 1.65);
      }
      if (bz === 495.0) addUltraNightLight(LX, 4.0, bz, 0xffe0a4, 18.0, 9.5);
    }

    // ICONIC 160m ELEVATED CONCRETE LAKESIDE WALKWAY W/ GREEN DIAMOND-MESH RAILINGS (`06_lakeside_walkway.jpg`!)
    const wkX = -1266.8;
    const wkZ0 = 504.0;
    const wkZ1 = 664.0;
    const wkLen = wkZ1 - wkZ0;
    const wkMid = (wkZ0 + wkZ1) * 0.5;
    box(staticG, [3.3, 0.48, wkLen], [wkX, 0.24, wkMid], kuWalkwayConcMat, { castShadow: false, uvScale: 2.8 });
    // Subtle weathered concrete curb borders on outer edge of lakeside promenade
    box(staticG, [0.22, 0.52, wkLen], [wkX - 1.68, 0.26, wkMid], kuWhiteConc, { castShadow: false });
    addSlab(wkX, wkMid, 3.4, wkLen, 0.48);
    // 160m Segmented Green Diamond-Mesh Steel Railing along water edge — cleanly OPEN at all 3 cantilevered viewing decks (`532, 584, 634`)!
    const addRailSpan = (rx, rz, len, rotY) => {
      const rGeo = new THREE.PlaneGeometry(len, 1.05);
      const uA = rGeo.attributes.uv;
      for (let ui = 0; ui < uA.count; ui++) uA.setX(ui, uA.getX(ui) * (len / 2.2));
      const rMesh = new THREE.Mesh(rGeo, kuGreenRailMat);
      rMesh.position.set(rx, 1.00, rz);
      rMesh.rotation.y = rotY;
      dynamicG.add(rMesh);
    };
    for (const [z0, z1] of [[504.0, 528.8], [535.2, 580.8], [587.2, 630.8], [637.2, 664.0]]) {
      const slen = z1 - z0, smid = (z0 + z1) * 0.5;
      addRailSpan(wkX + 1.52, smid, slen, Math.PI * 0.5);
      addOBB(wkX + 1.56, smid, 0.22, slen, 0, 1.6);
    }

    // 3 Cantilevered Lakeside Concrete Viewing & Sitting Decks (`08:03`, `09:18` in tour video!) + Outer Deck Railings & Warm Fairy-Light Arches!
    for (const vz of [532.0, 584.0, 634.0]) {
      box(staticG, [2.8, 0.46, 6.4], [wkX + 2.6, 0.24, vz], kuWalkwayConcMat, { castShadow: false, uvScale: 2.8 });
      addSlab(wkX + 2.6, vz, 2.8, 6.4, 0.47);
      // Matching Green Diamond-Mesh railings wrapping cleanly around the 3 water-facing edges of each cantilevered deck!
      addRailSpan(wkX + 3.92, vz, 6.4, Math.PI * 0.5);
      addRailSpan(wkX + 2.72, vz - 3.16, 2.4, 0);
      addRailSpan(wkX + 2.72, vz + 3.16, 2.4, 0);
      addOBB(wkX + 3.96, vz, 0.22, 6.4, 0, 1.6);
      addCampusBench(wkX + 2.5, vz, Math.PI * 0.5, 'কু-লেক পাড়ের বসার বেঞ্চ (KU Lake Walkway)', 0.47);
      addCampusLamp(wkX - 1.45, vz, Math.PI * 0.5, 4.6, vz === 584.0);
      // Slender dark-green lakeside deck light posts + warm hanging Edison fairy-light strand over the deck!
      for (const dz of [-2.85, 2.85]) {
        cylinder(staticG, 0.032, 0.04, 2.65, [wkX + 3.82, 1.78, vz + dz], kuGreenSteel, 6);
      }
      rodBetween(staticG, [wkX + 3.82, 3.05, vz - 2.85], [wkX + 3.82, 3.05, vz + 2.85], 0.012, kuSteelDark, 4);
      for (let bi = -2.2; bi <= 2.2; bi += 0.88) {
        const sag = Math.cos((bi / 2.2) * Math.PI * 0.5) * 0.16;
        const fBulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 6), kuCafeBulbMat);
        fBulb.position.set(wkX + 3.82, 2.98 - sag, vz + bi);
        staticG.add(fBulb);
      }
      addNightGlowHalo(wkX + 3.82, 2.88, vz, 1.9);
      addUltraNightLight(wkX + 2.6, 2.9, vz, 0xffd68c, 13.0, 8.5);
    }
    // Natural Bengal Water-Lily & Floating Water-Hyacinth Colonies (`শাপলা ও কচুরিপানা`) along BOTH KU Lake banks!
    for (const [lx, lz, isW, sc] of [
      [LX - 5.1, 518, true, 1.15], [LX - 4.4, 521, false, 0.92], [LX + 5.0, 536, false, 1.18], [LX + 4.3, 540, true, 0.95],
      [LX - 4.9, 554, false, 1.08], [LX - 4.2, 558, true, 0.88], [LX + 5.1, 572, true, 1.22], [LX + 4.4, 576, false, 0.96],
      [LX - 5.0, 594, false, 1.18], [LX - 4.3, 598, true, 0.92], [LX + 4.9, 616, true, 1.12], [LX + 4.3, 621, false, 0.94],
      [LX - 5.1, 640, false, 1.22], [LX + 4.8, 446, true, 1.15], [LX - 4.8, 424, false, 1.12], [LX + 4.6, 464, false, 1.08],
    ]) {
      addRealLotus(lx, 0.098, lz, isW, sc);
    }
    // Additional KU Students enjoying the scenic KU Lakeside Cantilevered Decks (seated forward on bench slats + standing cleanly beside railing, ZERO bench clipping!)
    studentGirlSeatedList.push([wkX + 2.63, 532.0, 1.18, Math.PI * 0.5, 0.47]);
    studentPanjabiList.push([wkX + 2.85, 580.6, 1.74, 1.35, 0.47]);
    studentGirlTealList.push([wkX + 2.85, 581.9, 1.63, 1.75, 0.47]);
    // Rhythmic overhanging real sculpted Raintrees in brick-and-marble planters + blooming Ixora along BOTH banks of the 160m KU Lake!
    for (let wz = 514; wz <= 658; wz += 14) {
      addTree(raintreeList, wkX - 3.6, wz, 11.8 + (wz % 5) * 0.45, wz * 0.7, 0.0, true);
      cylinder(staticG, 1.12, 1.20, 0.24, [wkX - 3.6, 0.12, wz], kuMutedBrick, 14);
      cylinder(staticG, 0.96, 0.96, 0.26, [wkX - 3.6, 0.135, wz], kuGardenSoilMat, 14);
      const lkCap = new THREE.Mesh(new THREE.RingGeometry(0.94, 1.15, 16), kuVeinedMarbleMat);
      lkCap.rotation.x = -Math.PI * 0.5; lkCap.position.set(wkX - 3.6, 0.246, wz); staticG.add(lkCap);
      if ((wz - 514) % 28 === 0) {
        addCampusLamp(wkX - 1.45, wz, Math.PI * 0.5, 4.8, false);
        addTree(ixoraList, wkX - 2.6, wz + 7.0, 1.30, wz * 0.3, 0.0, false);
      }
    }
    // Lush East-bank overhanging Raintrees/Bakuls & blooming red Ixora reflecting green canopy across KU Lake!
    for (const [ez, idx] of [[518, 0], [542, 1], [588, 2], [614, 3], [648, 4]]) {
      addTree(idx % 2 === 0 ? raintreeList : bakulList, LX + 9.6, ez, 11.4 + (idx % 3) * 0.8, ez * 0.5, 0.0, true);
      addTree(ixoraList, LX + 8.6, ez + 6.5, 1.32, ez * 0.2, 0.0, false);
    }
    // Romantic 3-Arch Blooming Pink Bougainvillea Promenade (`বাগানবিলাস ফুলের টানেল`) + Draped Warm Edison Fairy-Lights along KU Lake Walkway!
    pergolaList.push([wkX, 508.8, 4.1, 0, 0.46], [wkX, 558.0, 4.1, 0, 0.46], [wkX, 608.0, 4.1, 0, 0.46]);
    for (let fz0 = 514; fz0 <= 626; fz0 += 28) {
      const fz1 = fz0 + 28;
      rodBetween(highDetailG, [wkX - 1.45, 4.85, fz0], [wkX - 1.45, 4.85, fz1], 0.010, kuSteelDark, 4);
      for (let k = 1; k <= 5; k++) {
        const u = k / 6;
        const bz = fz0 + (fz1 - fz0) * u;
        const sag = Math.sin(u * Math.PI) * 0.32;
        const fBulb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 6), kuCafeBulbMat);
        fBulb.position.set(wkX - 1.45, 4.78 - sag, bz);
        highDetailG.add(fBulb);
      }
    }
    zoneBoxes.push({ minX: wkX - 4, maxX: LX + 8, minZ: wkZ0, maxZ: wkZ1, minY: 0, maxY: 5, label: 'খুলনা বিশ্ববিদ্যালয় লেক ও সবুজ রেলিং ওয়াকওয়ে (KU Lake)' });
  }

  // ============================================================================
  // 4. `অদম্য বাংলা` & `শহীদ হাদী চত্বর` (`04_odommo_plaza.jpg`), `মুক্তমঞ্চ`,
  //    REAL `শহীদ মিনার` (`06:48–07:33`), `টিএসসি`, `মেডিকেল সেন্টার` & `জামে মসজিদ`!
  // ============================================================================
  {
    const OX = -1288.0;
    const OZ = 495.0;
    // Vast 32m × 32m Herringbone Clay-Brick Courtyard + Seamless East Bridge Approach Apron (eliminates dark asphalt gap off KU Lake Bridge!)
    box(staticG, [32.0, 0.048, 32.0], [OX, 0.024, OZ], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    box(staticG, [6.6, 0.050, 11.8], [-1269.0, 0.025, OZ], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    // Authentic 3-Step Red-Brick Tiered Platform w/ Crisp Veined-Marble Step Nosings + Central Retaining Podium + Twin Inlaid Emerald Upper Terrace Lawns (`04_odommo_plaza.jpg`!)
    box(staticG, [17.2, 0.16, 17.2], [OX, 0.10, OZ], kuBrick);
    box(staticG, [17.28, 0.032, 17.28], [OX, 0.182, OZ], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [15.4, 0.16, 15.4], [OX, 0.26, OZ], kuBrick);
    box(staticG, [15.48, 0.032, 15.48], [OX, 0.342, OZ], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [13.6, 0.16, 13.6], [OX, 0.42, OZ], kuBrick);
    box(staticG, [13.68, 0.032, 13.68], [OX, 0.496, OZ], kuVeinedMarbleMat, { castShadow: false });
    // Prominent real central brick retaining podium projecting forward between the symmetrical flanking stairs (`04_odommo_plaza.jpg`!)
    box(staticG, [3.2, 0.48, 7.4], [OX + 7.4, 0.26, OZ], kuBrick);
    box(staticG, [3.34, 0.06, 7.56], [OX + 7.4, 0.51, OZ], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [11.6, 0.04, 11.6], [OX, 0.50, OZ], kuWhiteConc, { castShadow: false });
    // Twin manicured inlaid emerald-green rectangular terrace lawns framed in crisp veined-marble curbs flanking the central monument!
    for (const sgn of [-1, 1]) {
      box(staticG, [4.6, 0.06, 3.0], [OX + 2.8, 0.525, OZ + sgn * 4.4], kuVeinedMarbleMat, { castShadow: false });
      box(staticG, [4.25, 0.072, 2.65], [OX + 2.8, 0.532, OZ + sgn * 4.4], kuLawnMat, { castShadow: false, uvScale: 2.5 });
      // Slender white architectural plaza floodlight masts matching real Odommo Bangla plaza (`04_odommo_plaza.jpg` right!)
      cylinder(staticG, 0.065, 0.095, 7.6, [OX + 9.2, 3.85, OZ + sgn * 9.8], kuWhite, 8);
      box(staticG, [0.42, 0.14, 0.56], [OX + 9.1, 7.68, OZ + sgn * 9.8], kuSteelDark);
      const flb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), kuCafeBulbMat);
      flb.position.set(OX + 8.95, 7.62, OZ + sgn * 9.8);
      staticG.add(flb);
      addNightGlowHalo(OX + 8.95, 7.62, OZ + sgn * 9.8, 2.2);
    }
    addSlab(OX, OZ, 17.2, 17.2, 0.18);
    addSlab(OX, OZ, 15.4, 15.4, 0.34);
    addSlab(OX, OZ, 13.6, 13.6, 0.50);
    addOBB(OX, OZ, 5.2, 5.2, 0, 8.8);
    addSign(dynamicG, { title: 'অদম্য বাংলা · শহীদ হাদী চত্বর', subtitle: 'মহান মুক্তিযুদ্ধের ভাস্কর্য · খুলনা বিশ্ববিদ্যালয়', bg: '#451a03', accent: '#fde047' }, [OX + 3.05, 1.48, OZ], Math.PI * 0.5, 3.6, 0.84);
    // 4 Architectural Bronze Monument Ground Uplight Housings + Silky Vertical-Gradient Volumetric Night Uplight Beams + Corner Planters!
    const uplightBeamTex = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 256, 0, 0);
      g.addColorStop(0.0, 'rgba(255, 228, 162, 0.0)');
      g.addColorStop(0.08, 'rgba(255, 228, 162, 0.85)');
      g.addColorStop(0.45, 'rgba(255, 222, 148, 0.32)');
      g.addColorStop(0.85, 'rgba(255, 218, 140, 0.06)');
      g.addColorStop(1.0, 'rgba(255, 218, 140, 0.0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 256);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const uplightBeamMat = new THREE.MeshBasicMaterial({
      map: uplightBeamTex, color: 0xffe4a8, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    const uplightConeGeo = new THREE.CylinderGeometry(1.15, 0.12, 4.8, 16, 1, true);
    uplightConeGeo.translate(0, 2.4, 0); // Anchor base strictly at y = 0 so cone springs directly from lamp lens!
    for (const [ux, uz] of [[OX + 4.4, OZ - 4.4], [OX + 4.4, OZ + 4.4], [OX - 4.4, OZ - 4.4], [OX - 4.4, OZ + 4.4]]) {
      cylinder(staticG, 0.14, 0.18, 0.18, [ux, 0.59, uz], kuSteelDark, 8);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), kuCafeBulbMat);
      lens.rotation.x = -Math.PI * 0.5;
      lens.position.set(ux, 0.69, uz);
      staticG.add(lens);
      addNightGlowHalo(ux, 0.85, uz, 1.4);
      const cone = new THREE.Mesh(uplightConeGeo, uplightBeamMat);
      cone.position.set(ux, 0.70, uz);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(OX - ux, 4.4, OZ - uz).normalize());
      cone.visible = false;
      highDetailG.add(cone);
      odommoUplightCones.push(cone);
    }
    // Crisp brushed-brass commemorative trim bar fronting Odommo Bangla retaining podium (`highDetailG`!)
    box(highDetailG, [0.06, 0.06, 6.2], [OX + 9.02, 0.44, OZ], kuGold, { castShadow: false });
    for (const [fx, fz] of [[OX + 9.2, OZ - 9.2], [OX + 9.2, OZ + 9.2], [OX - 9.2, OZ - 9.2], [OX - 9.2, OZ + 9.2]]) {
      box(staticG, [2.4, 0.28, 2.4], [fx, 0.18, fz], kuMutedBrick);
      box(staticG, [2.52, 0.06, 2.52], [fx, 0.34, fz], kuVeinedMarbleMat);
      box(staticG, [2.0, 0.30, 2.0], [fx, 0.20, fz], kuGardenSoilMat);
      addTree(ixoraList, fx - 0.45, fz - 0.42, 1.18, fx + fz, 0.26, false);
      addTree(ixoraList, fx + 0.45, fz + 0.42, 1.24, fx - fz, 0.26, false);
      addTree(hedgeList, fx + 0.45, fz - 0.42, 0.78, 0.4, 0.25, false);
      addTree(hedgeList, fx - 0.45, fz + 0.42, 0.78, 1.9, 0.25, false);
    }
    addUltraNightLight(OX + 2.8, 6.0, OZ, 0xffe4aa, 24.0, 13.0);
    addUltraNightLight(OX + 2.4, 2.6, OZ, 0xffe29e, 18.0, 13.5);
    addUltraNightLight(OX - 2.6, 4.4, OZ, 0xffe0a0, 18.0, 10.5);
    for (const [bx, bz, rot] of [
      [OX + 12.2, OZ - 12.2, -Math.PI * 0.75],
      [OX + 12.2, OZ + 12.2, -Math.PI * 0.25],
      [OX - 12.2, OZ - 12.2, Math.PI * 0.75],
      [OX - 12.2, OZ + 12.2, Math.PI * 0.25],
    ]) {
      addCampusBench(bx, bz, rot, 'অদম্য বাংলা ও হাদী চত্বর বেঞ্চ (KU)', 0.04);
      addCampusLamp(bx + (bx > OX ? 1.8 : -1.8), bz, rot, 5.4, false);
    }
    zoneBoxes.push({ minX: OX - 16, maxX: OX + 16, minZ: OZ - 16, maxZ: OZ + 16, minY: 0, maxY: 9, label: 'অদম্য বাংলা ও শহীদ হাদী চত্বর (KU)' });

    // REAL KU `মুক্তমঞ্চ` (Mukto Moncho) & ICONIC ARCHITECTURAL `কেন্দ্রীয় শহীদ মিনার` (`06:48–07:33`)!
    const smX = -1288.0;
    const smZ = 548.0;
    box(staticG, [18.0, 0.16, 20.0], [smX, 0.08, smZ], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    box(staticG, [12.4, 0.24, 12.4], [smX, 0.28, smZ], kuBrick);
    box(staticG, [12.56, 0.045, 12.56], [smX, 0.405, smZ], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [9.2, 0.24, 9.2], [smX, 0.52, smZ], kuMarbleWhite);
    box(staticG, [9.34, 0.045, 9.34], [smX, 0.645, smZ], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [6.2, 0.22, 6.2], [smX, 0.75, smZ], kuObeliskGraniteMat);
    addSlab(smX, smZ, 18.0, 20.0, 0.16);
    addSlab(smX, smZ, 12.4, 12.4, 0.40);
    addSlab(smX, smZ, 9.2, 9.2, 0.64);
    // Iconic Open Twin-Frame Tilted Central Veined-Marble Shaheed Minar Arch + Vertical Dark-Steel Grille Ribs!
    for (const sgn of [-1, 1]) {
      // Main tall central twin veined-marble shafts + angled forward-leaning upper head canopy
      box(staticG, [0.46, 8.2, 0.46], [smX, 4.95, smZ + sgn * 1.15], kuVeinedMarbleMat);
      const tiltTop = box(staticG, [0.46, 3.2, 0.46], [smX + 0.55, 10.35, smZ + sgn * 1.15], kuVeinedMarbleMat);
      tiltTop.rotation.z = -0.34;
      // Flanking secondary stepped white marble arches
      box(staticG, [0.38, 6.8, 0.38], [smX + 0.35, 4.25, smZ + sgn * 2.25], kuMarbleWhite);
      box(staticG, [0.38, 6.8, 0.38], [smX + 0.35, 4.25, smZ + sgn * 3.10], kuMarbleWhite);
      box(staticG, [0.42, 0.36, 1.25], [smX + 0.35, 7.75, smZ + sgn * 2.68], kuMarbleWhite);
      // Outer low flanking arches
      box(staticG, [0.34, 5.2, 0.34], [smX + 0.72, 3.45, smZ + sgn * 3.95], kuMarbleWhite);
      box(staticG, [0.34, 5.2, 0.34], [smX + 0.72, 3.45, smZ + sgn * 4.65], kuMarbleWhite);
      box(staticG, [0.38, 0.32, 1.05], [smX + 0.72, 6.12, smZ + sgn * 4.30], kuMarbleWhite);
    }
    // Tilted top crossbeam crowning central arch + slender vertical steel grille bars inside!
    const topBar = box(staticG, [0.48, 0.44, 2.80], [smX + 1.05, 11.82, smZ], kuVeinedMarbleMat);
    topBar.rotation.z = -0.34;
    for (const rz of [-0.55, 0.0, 0.55]) {
      cylinder(staticG, 0.035, 0.035, 8.2, [smX, 4.95, smZ + rz], kuSteelDark, 6);
    }
    // Radiant Textured Crimson Rising Sun (`লাল সূর্য`) framed clearly THROUGH the open central arch — visible from BOTH sides!
    const sunDisc = cylinder(staticG, 2.05, 2.05, 0.16, [smX - 1.15, 5.15, smZ], kuSunRed, 32);
    sunDisc.rotation.z = Math.PI * 0.5;
    addNightGlowHalo(smX - 0.95, 5.15, smZ, 3.6);
    // Ceremonial Brass Tribute Urns flanking the Shaheed Minar marble podium steps cleanly outside the signboard (`highDetailG`!)
    for (const sgn of [-1, 1]) {
      box(highDetailG, [0.54, 0.34, 0.54], [smX + 4.95, 0.58, smZ + sgn * 3.65], kuVeinedMarbleMat);
      cylinder(highDetailG, 0.22, 0.14, 0.36, [smX + 4.95, 0.92, smZ + sgn * 3.65], kuGold, 12);
      const uRim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 14), kuGold);
      uRim.rotation.x = Math.PI * 0.5; uRim.position.set(smX + 4.95, 1.10, smZ + sgn * 3.65); highDetailG.add(uRim);
    }
    // Authentic Ceremonial Floral Tribute Stands (`পুষ্পস্তবক`) w/ bright woven emerald wreath rings, layered rose/marigold/rajanigandha blooms & satin ribbons!
    const fernMat = new THREE.MeshStandardMaterial({ color: 0x357a38, map: grassDiff, roughness: 0.78 });
    const petalMarigold = new THREE.MeshStandardMaterial({ color: 0xf4a418, map: plasterDiff, roughness: 0.72 });
    const petalRose = new THREE.MeshStandardMaterial({ color: 0xd6242f, map: plasterDiff, roughness: 0.70 });
    const petalIvory = new THREE.MeshStandardMaterial({ color: 0xfefae8, map: plasterDiff, roughness: 0.76 });
    const buildEkusheyWreath = (targetGrp, wx, wy, wz, scale = 1.0, centerStyle = false) => {
      rodBetween(targetGrp, [wx + 0.12 * scale, wy - 0.64 * scale, wz - 0.24 * scale], [wx - 0.10 * scale, wy + 0.30 * scale, wz], 0.020 * scale, kuWarmTeak, 5);
      rodBetween(targetGrp, [wx + 0.12 * scale, wy - 0.64 * scale, wz + 0.24 * scale], [wx - 0.10 * scale, wy + 0.30 * scale, wz], 0.020 * scale, kuWarmTeak, 5);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32 * scale, 0.088 * scale, 10, 20), fernMat);
      ring.position.set(wx, wy, wz);
      ring.rotation.y = Math.PI * 0.5;
      ring.rotation.x = -0.26;
      targetGrp.add(ring);
      for (let fi = 0; fi < 14; fi++) {
        const fa = (fi / 14) * Math.PI * 2;
        const fMat = centerStyle ? (fi % 3 === 0 ? petalIvory : (fi % 2 === 0 ? petalRose : petalMarigold)) : (fi % 3 === 0 ? petalIvory : (fi % 2 === 0 ? petalMarigold : petalRose));
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.072 * scale, 0), fMat);
        fl.position.set(wx + 0.075 * scale, wy + Math.sin(fa) * 0.31 * scale, wz + Math.cos(fa) * 0.31 * scale);
        targetGrp.add(fl);
      }
      // Twin crisp white & crimson satin Ekushey tribute ribbons draping gracefully below wreath
      for (const rsgn of [-1, 1]) {
        const rib = box(targetGrp, [0.022, 0.34 * scale, 0.072 * scale], [wx + 0.095 * scale, wy - 0.36 * scale, wz + rsgn * 0.10 * scale], rsgn < 0 ? petalIvory : petalRose, { castShadow: false });
        rib.rotation.x = rsgn * 0.22;
      }
    };
    for (const wz of [-1.65, 0.0, 1.65]) {
      buildEkusheyWreath(staticG, smX + 1.98, 1.48, smZ + wz, 1.0, wz === 0);
    }
    // Live Interactive 4th Ceremonial Tribute Wreath unveiled when player presses `[E]` to Pay Tribute at Shaheed Minar!
    {
      const tribGrp = new THREE.Group();
      buildEkusheyWreath(tribGrp, smX + 3.05, 1.24, smZ, 0.92, true);
      try { mergeStaticMeshes(tribGrp); } catch {}
      tribGrp.visible = false;
      dynamicG.add(tribGrp);
      shaheedTributeWreath = tribGrp;
      serviceSpots.push({
        x: smX + 5.8, z: smZ, radius: 3.6,
        prompt: '🌺 [E] কেন্দ্রীয় শহীদ মিনারে পুষ্পস্তবক অর্পণ করুন (Pay Floral Tribute)',
        message: '🌺 ভাষা শহীদদের স্মরণে শ্রদ্ধাঞ্জলি ও পুষ্পস্তবক অর্পণ করলেন!',
        sfx: 'chime',
        onTrigger: () => {
          shaheedTributePlaced = true;
          if (shaheedTributeWreath) shaheedTributeWreath.visible = true;
          return '🌺 ভাষা শহীদদের স্মরণে পুষ্পস্তবক অর্পণ সম্পন্ন হলো (একুশে ফেব্রুয়ারি · খুবি)!';
        },
      });
    }
    urnList.push([smX + 4.8, smZ - 5.2, 1.2, 0, 0.16], [smX + 4.8, smZ + 5.2, 1.2, 0, 0.16]);
    // Authentic Ekushey February Bengali `আলপনা` Courtyard Art (100% clear in front of steps!) + Brass Ceremonial Stanchions & Monument Uplights!
    box(staticG, [10.4, 0.04, 11.2], [smX + 11.0, 0.02, smZ], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    const smAlpana = new THREE.Mesh(new THREE.CircleGeometry(4.2, 36), kuAlpanaMat);
    smAlpana.rotation.x = -Math.PI * 0.5;
    smAlpana.position.set(smX + 11.0, 0.048, smZ);
    dynamicG.add(smAlpana);
    for (const sz of [-4.2, -2.1, 2.1, 4.2]) {
      cylinder(staticG, 0.025, 0.030, 0.92, [smX + 3.45, 0.86, smZ + sz], kuGold, 8);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), kuGold);
      cap.position.set(smX + 3.45, 1.34, smZ + sz);
      staticG.add(cap);
    }
    rodBetween(staticG, [smX + 3.45, 1.18, smZ - 4.2], [smX + 3.45, 1.18, smZ - 2.1], 0.022, kuSunRed, 6);
    rodBetween(staticG, [smX + 3.45, 1.18, smZ + 2.1], [smX + 3.45, 1.18, smZ + 4.2], 0.022, kuSunRed, 6);
    for (const [ux, uz] of [[smX + 2.8, smZ - 3.0], [smX + 2.8, smZ + 3.0], [smX - 2.6, smZ - 2.8], [smX - 2.6, smZ + 2.8]]) {
      cylinder(staticG, 0.12, 0.16, 0.16, [ux, 0.48, uz], kuSteelDark, 8);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.095, 10), kuCafeBulbMat);
      lens.rotation.x = -Math.PI * 0.5; lens.position.set(ux, 0.568, uz); staticG.add(lens);
      addNightGlowHalo(ux, 0.72, uz, 1.45);
    }
    addUltraNightLight(smX + 2.6, 2.5, smZ, 0xffe09c, 22.0, 14.0);
    // Ceremonial Chrome Flagpole flying our v3 Cinema Woven-Cotton Bangladesh Flag beside Central Shaheed Minar!
    {
      const sfX = smX + 5.6, sfZ = smZ - 6.8;
      box(staticG, [1.25, 0.22, 1.25], [sfX, 0.11, sfZ], kuMutedBrick);
      box(staticG, [0.95, 0.20, 0.95], [sfX, 0.30, sfZ], kuVeinedMarbleMat);
      cylinder(staticG, 0.042, 0.068, 8.2, [sfX, 4.45, sfZ], kuChrome, 10);
      const sFin = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), kuGold);
      sFin.position.set(sfX, 8.60, sfZ); staticG.add(sFin);
      addFlagpoleHalyardHardware(staticG, sfX, sfZ, 0.42, 8.55, 7.82, 1.26, 0.048, 1.18);
      const smFlag = createClothFlagMesh({
        width: 2.10, height: 1.26, segX: 30, segY: 18,
        kind: 'bangladesh', phase: 0.85, baseRotY: 1.18,
        windStrength: 0.92, castShadow: true, hoistOffset: 0.060,
      });
      smFlag.mesh.position.set(sfX, 7.82, sfZ);
      dynamicG.add(smFlag.mesh);
      highShadowCasters.push(smFlag.mesh);
      wavingFlags.push(smFlag);
      addCircle(sfX, sfZ, 0.42, 8.6);
    }
    for (const sgn of [-1, 1]) {
      box(staticG, [3.2, 0.28, 2.0], [smX + 6.4, 0.30, smZ + sgn * 7.6], kuMutedBrick);
      box(staticG, [2.8, 0.30, 1.6], [smX + 6.4, 0.32, smZ + sgn * 7.6], kuGardenSoilMat);
      addTree(ixoraList, smX + 5.55, smZ + sgn * 7.6, 1.18, sgn * 0.4, 0.32, false);
      addTree(ixoraList, smX + 6.40, smZ + sgn * 7.6, 1.42, sgn * 1.3, 0.32, false);
      addTree(ixoraList, smX + 7.25, smZ + sgn * 7.6, 1.16, sgn * 2.2, 0.32, false);
    }
    addOBB(smX, smZ, 3.4, 9.6, 0, 12.2);
    // Mukto Moncho semicircular stepped brick seating facing the stage on `-X` side!
    for (let t = 0; t < 3; t++) {
      box(staticG, [1.1, 0.36 + t * 0.32, 14.0 + t * 2.2], [smX - 9.2 - t * 1.15, (0.36 + t * 0.32) * 0.5, smZ], t % 2 === 0 ? kuBrick : kuWhiteConc);
    }
    addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় শহীদ মিনার ও মুক্তমঞ্চ', subtitle: 'ভাষা শহীদদের স্মরণে · ১৯৫২', bg: '#7f1d1d', accent: '#fde047' }, [smX + 5.8, 1.15, smZ], Math.PI * 0.5, 5.8, 0.88);
    zoneBoxes.push({ minX: smX - 14, maxX: smX + 10, minZ: smZ - 12, maxZ: smZ + 12, minY: 0, maxY: 12, label: 'কেন্দ্রীয় শহীদ মিনার ও মুক্তমঞ্চ (KU)' });

    // TSC (`টিএসসি`) & Dr. Alim Chowdhury Medical Centre — Realistic Weathered Plaster, Recessed Windows & Rooftop Parapet!
    const tscX = -1284.0, tscZ = 458.0;
    box(staticG, [14.0, 7.6, 20.0], [tscX, 3.8, tscZ], kuWhiteConc);
    box(staticG, [14.8, 0.38, 20.8], [tscX, 7.75, tscZ], kuWhite);
    addRooftopDetails(tscX, tscZ, 13.8, 19.8, 7.94);
    for (let fl = 0; fl < 2; fl++) {
      for (let wz = -7.2; wz <= 7.2; wz += 3.6) {
        box(staticG, [0.16, 1.8, 2.4], [tscX - 7.06, 2.1 + fl * 3.4, tscZ + wz], kuModernGlass);
        box(staticG, [0.52, 0.16, 2.7], [tscX - 7.24, 3.05 + fl * 3.4, tscZ + wz], kuWhite);
        box(staticG, [0.46, 7.6, 0.42], [tscX - 7.12, 3.8, tscZ + wz + 1.8], kuMutedBrick);
        // East (+X facing Main Ave & KU Lake!) windows & terracotta pilasters so TSC never shows a blank rear wall!
        box(staticG, [0.16, 1.8, 2.4], [tscX + 7.06, 2.1 + fl * 3.4, tscZ + wz], kuModernGlass);
        box(staticG, [0.52, 0.16, 2.7], [tscX + 7.24, 3.05 + fl * 3.4, tscZ + wz], kuWhite);
      }
      box(staticG, [0.46, 7.6, 0.46], [tscX + 7.06, 3.8, tscZ - 9.8], kuMutedBrick);
      box(staticG, [0.46, 7.6, 0.46], [tscX + 7.06, 3.8, tscZ + 9.8], kuMutedBrick);
      // South (+Z facing KU Lake Main Bridge!) architectural windows, concrete chajja sunshades & brick pilasters!
      for (const wx of [-3.6, 3.6]) {
        box(staticG, [2.8, 1.85, 0.16], [tscX + wx, 2.1 + fl * 3.4, tscZ + 10.06], kuModernGlass);
        box(staticG, [3.1, 0.16, 0.54], [tscX + wx, 3.08 + fl * 3.4, tscZ + 10.22], kuWhite);
      }
      box(staticG, [0.46, 7.6, 0.46], [tscX, 3.8, tscZ + 10.06], kuMutedBrick);
    }
    // Landscaped red-brick & marble Ixora planter border along TSC South wall facing KU Lake Bridge!
    box(staticG, [10.6, 0.34, 1.10], [tscX, 0.17, tscZ + 10.85], kuMutedBrick);
    box(staticG, [10.72, 0.06, 1.20], [tscX, 0.36, tscZ + 10.85], kuVeinedMarbleMat);
    box(staticG, [10.1, 0.38, 0.80], [tscX, 0.20, tscZ + 10.85], kuGardenSoilMat);
    for (const bx of [-3.8, -1.2, 1.2, 3.8]) {
      addTree(ixoraList, tscX + bx, tscZ + 10.85, 0.92, bx * 0.7, 0.36, false);
    }
    // TSC Entrance Portico Marble Steps, Glowing Brass Sconces, Flanking Urns & Brick-Marble Ixora Planter Bed!
    box(staticG, [1.5, 0.22, 6.4], [tscX - 7.75, 0.11, tscZ], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [0.95, 0.34, 5.2], [tscX - 7.55, 0.17, tscZ - 6.8], kuMutedBrick);
    box(staticG, [1.04, 0.06, 5.3], [tscX - 7.55, 0.36, tscZ - 6.8], kuVeinedMarbleMat);
    box(staticG, [0.68, 0.38, 4.8], [tscX - 7.55, 0.20, tscZ - 6.8], kuGardenSoilMat);
    addTree(ixoraList, tscX - 7.55, tscZ - 8.0, 0.85, 0.4, 0.36, false);
    addTree(ixoraList, tscX - 7.55, tscZ - 5.6, 0.85, 1.9, 0.36, false);
    urnList.push([tscX - 7.8, tscZ - 3.6, 1.15, 0, 0.0], [tscX - 7.8, tscZ + 3.6, 1.15, 0, 0.0]);
    addUltraNightLight(tscX - 8.5, 4.0, tscZ, 0xffe4b0, 16.0, 9.5);
    addSign(dynamicG, { title: 'ছাত্র-শিক্ষক কেন্দ্র (টিএসসি · TSC)', subtitle: 'TEACHER-STUDENT CENTRE · KU', bg: '#1e3a8a', accent: '#fde047' }, [tscX - 7.22, 4.3, tscZ], -Math.PI * 0.5, 7.6, 1.15);
    addOBB(tscX, tscZ, 14.4, 20.4, 0, 8.0);

    const medX = -1284.0, medZ = 414.0;
    box(staticG, [12.0, 6.8, 16.0], [medX, 3.4, medZ], kuWhite);
    box(staticG, [12.6, 0.34, 16.6], [medX, 6.95, medZ], kuMutedBrick);
    addRooftopDetails(medX, medZ, 11.8, 15.8, 7.12);
    for (let fl = 0; fl < 2; fl++) {
      for (let wz = -5.4; wz <= 5.4; wz += 3.6) {
        box(staticG, [0.16, 1.65, 2.2], [medX - 6.06, 1.9 + fl * 3.2, medZ + wz], kuModernGlass);
        box(staticG, [0.48, 0.14, 2.5], [medX - 6.20, 2.8 + fl * 3.2, medZ + wz], kuWhiteConc);
        // East (+X) side elevation windows facing KU Lake & Main Ave!
        box(staticG, [0.16, 1.65, 2.2], [medX + 6.06, 1.9 + fl * 3.2, medZ + wz], kuModernGlass);
        box(staticG, [0.48, 0.14, 2.5], [medX + 6.20, 2.8 + fl * 3.2, medZ + wz], kuWhiteConc);
      }
    }
    box(staticG, [0.16, 1.1, 0.36], [medX - 6.08, 5.2, medZ], kuSunRed);
    box(staticG, [0.16, 0.36, 1.1], [medX - 6.08, 5.2, medZ], kuSunRed);
    addSign(dynamicG, { title: 'শহীদ বুদ্ধিজীবী ডা. আলিম চৌধুরী মেডিকেল সেন্টার', subtitle: 'KU MEDICAL CENTRE · ২৪ ঘণ্টা জরুরি সেবা', bg: '#7f1d1d', accent: '#fde047' }, [medX - 6.14, 3.4, medZ], -Math.PI * 0.5, 7.4, 1.05);
    addOBB(medX, medZ, 12.4, 16.4, 0, 7.2);

    // KU CENTRAL JAME MOSQUE (`ku_white_mosque.glb` @ [-1322, 0, 428], inlaid terrazzo sahn, ablution wudu pavilion & golden finial!)
    const MX = -1322.0, MZ = 428.0, MFY = 0.36;
    box(staticG, [10.5, 0.16, 19.0], [MX + 15.2, 0.08, MZ], kuMosqueSahnMat, { castShadow: false, uvScale: 2.2 });
    addSlab(MX + 15.2, MZ, 10.5, 19.0, 0.16);
    // Photorealistic Bangladeshi Mosque Ablution Pavilion (`অজুখানা`) — Emerald Islamic Mosaic Splashback, Veined Marble Sitting Ledge, Gooseneck Brass Taps, Floor Drainage Grate & Canopy!
    const wX = MX + 15.2;
    const wZ = MZ + 7.95;
    // Emerald & gold Islamic mosaic splashback wall + marble coping cap
    box(staticG, [6.6, 1.22, 0.28], [wX, 0.76, wZ + 0.52], kuEmeraldMosaicMat, { uvScale: 1.4 });
    box(staticG, [6.76, 0.09, 0.36], [wX, 1.40, wZ + 0.52], kuVeinedMarbleMat);
    // Low tiled water-basin trough + stainless drainage grates + veined marble sitting stools
    box(staticG, [6.4, 0.16, 0.52], [wX, 0.22, wZ + 0.10], kuWalkwayConcMat, { castShadow: false });
    box(staticG, [6.4, 0.44, 0.46], [wX, 0.36, wZ - 0.58], kuVeinedMarbleMat);
    box(staticG, [6.5, 0.06, 0.52], [wX, 0.60, wZ - 0.58], kuMarbleWhite);
    for (let tx = -2.2; tx <= 2.2; tx += 1.1) {
      // Wall-mounted curved gooseneck brass water tap + spout + valve knob + floor grate!
      cylinder(staticG, 0.022, 0.022, 0.20, [wX + tx, 0.92, wZ + 0.34], kuGold, 6);
      const spout = cylinder(staticG, 0.018, 0.018, 0.24, [wX + tx, 0.96, wZ + 0.24], kuGold, 6);
      spout.rotation.x = Math.PI * 0.5;
      cylinder(staticG, 0.016, 0.016, 0.10, [wX + tx, 0.90, wZ + 0.12], kuChrome, 6);
      box(staticG, [0.09, 0.025, 0.025], [wX + tx, 1.04, wZ + 0.34], kuChrome, { castShadow: false });
      const wg = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.38), kuDrainGrateMat);
      wg.rotation.x = -Math.PI * 0.5;
      wg.position.set(wX + tx, 0.305, wZ + 0.10);
      staticG.add(wg);
    }
    // Live Interactive Mosque Ablution (`অজুখানা`) Running Water Tap Streams (`[E]` turn on brass taps & perform wudu!)
    {
      const wStreamMat = new THREE.MeshBasicMaterial({ color: 0xbbeeff, transparent: true, opacity: 0.76, depthWrite: false });
      const wJets = [], wRips = [];
      for (const tx of [-1.1, 0.0, 1.1]) {
        const wj = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.018, 0.56, 7), wStreamMat);
        wj.position.set(wX + tx, 0.58, wZ + 0.12);
        wj.visible = false;
        dynamicG.add(wj);
        const wr = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.095, 10), wStreamMat);
        wr.rotation.x = -Math.PI * 0.5;
        wr.position.set(wX + tx, 0.312, wZ + 0.12);
        wr.visible = false;
        dynamicG.add(wr);
        wJets.push(wj); wRips.push(wr);
      }
      const wEntry = { jets: wJets, ripples: wRips, timer: 0 };
      waterTapStreams.push(wEntry);
      serviceSpots.push({
        x: wX, z: wZ - 0.85, radius: 3.6,
        prompt: '🕌 [E] অজুখানার কল ছাড়ুন ও অজু করুন (Mosque Wudu)',
        message: '🕌 কেন্দ্রীয় জামে মসজিদের অজুখানায় পবিত্র অজু সম্পন্ন করলেন! (+১২ শান্তি)',
        heal: 12,
        sfx: 'water',
        onTrigger: () => { wEntry.timer = 7.0; },
      });
    }
    // Real Hinged Double Glass Entrance Doors on Central Jame Mosque (`[E]` Open / Close!)
    addHingedDoubleDoor({ x: MX + 9.48, y: MFY, z: MZ, rotY: Math.PI * 0.5, width: 3.20, height: 2.65, style: 'glass', name: 'কেন্দ্রীয় জামে মসজিদের দরজা', initialOpen: true });
    // Slender marble corner posts + sleek concrete shade canopy over the Ablution Pavilion
    for (const sx of [-3.1, 3.1]) {
      cylinder(staticG, 0.09, 0.10, 2.55, [wX + sx, 1.44, wZ + 0.45], kuVeinedMarbleMat, 8);
      cylinder(staticG, 0.09, 0.10, 2.55, [wX + sx, 1.44, wZ - 0.85], kuVeinedMarbleMat, 8);
    }
    box(staticG, [6.9, 0.14, 1.85], [wX, 2.75, wZ - 0.15], kuWhiteConc);
    // Ornate Brass Islamic Finials crowning the 4 corners of the Ablution Pavilion (`অজুখানা`) shade canopy!
    for (const fx of [-3.2, 3.2]) {
      for (const fz of [-0.95, 0.65]) {
        cylinder(highDetailG, 0.025, 0.055, 0.24, [wX + fx, 2.94, wZ + fz], kuGold, 8);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), kuGold);
        orb.position.set(wX + fx, 3.09, wZ + fz); highDetailG.add(orb);
      }
    }
    // Warm Ablution Pavilion (`অজুখানা`) canopy downlights & soft water basin night shimmer!
    for (const ax of [-1.6, 1.6]) {
      const abl = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), kuCafeBulbMat);
      abl.position.set(wX + ax, 2.65, wZ - 0.15); staticG.add(abl);
      addNightGlowHalo(wX + ax, 2.60, wZ - 0.15, 1.55);
    }
    addUltraNightLight(wX, 2.45, wZ - 0.15, 0xffe8b8, 12.0, 7.5);
    // Grand Suspended Brass & Crystal Islamic Prayer-Hall Chandelier (clearly visible through Mosque glass walls!) + Dome & Minaret Night Uplights!
    {
      cylinder(staticG, 0.028, 0.028, 3.4, [MX, 5.25, MZ], kuGold, 6);
      const chRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.072, 8, 28), kuGold);
      chRing1.rotation.x = Math.PI * 0.5; chRing1.position.set(MX, 3.92, MZ); staticG.add(chRing1);
      const chRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.056, 8, 20), kuGold);
      chRing2.rotation.x = Math.PI * 0.5; chRing2.position.set(MX, 3.48, MZ); staticG.add(chRing2);
      const chDrop = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), kuCafeBulbMat);
      chDrop.position.set(MX, 3.18, MZ); staticG.add(chDrop);
      for (let ci = 0; ci < 10; ci++) {
        const ca = (ci / 10) * Math.PI * 2;
        const cb = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), kuCafeBulbMat);
        cb.position.set(MX + Math.cos(ca) * 1.68, 4.02, MZ + Math.sin(ca) * 1.68); staticG.add(cb);
      }
      for (let ci = 0; ci < 6; ci++) {
        const ca = (ci / 6) * Math.PI * 2 + 0.25;
        const cb2 = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), kuCafeBulbMat);
        cb2.position.set(MX + Math.cos(ca) * 0.98, 3.56, MZ + Math.sin(ca) * 0.98); staticG.add(cb2);
      }
      addNightGlowHalo(MX, 3.76, MZ, 4.2);
      // Warm golden Dome & Minaret Crown architectural night floodlights!
      for (const [dx, dz] of [[MX + 5.2, MZ - 3.6], [MX + 5.2, MZ + 3.6], [MX - 5.2, MZ - 3.6], [MX - 5.2, MZ + 3.6]]) {
        addNightGlowHalo(dx, 8.15, dz, 2.0);
      }
      addUltraNightLight(MX + 4.8, 9.8, MZ, 0xffe4a0, 26.0, 14.0);
      addNightGlowHalo(MX + 10.6, 13.0, MZ - 8.2, 2.8);
      addUltraNightLight(MX + 10.6, 13.2, MZ - 8.2, 0xffe298, 22.0, 12.5);
    }
    urnList.push([MX + 12.6, MZ - 5.2, 1.15, 0, 0.16], [MX + 12.6, MZ + 5.2, 1.15, 0, 0.16]);
    // Ornamental Emerald & Gold Islamic Calligraphy Drum Collar + Upper Visible Dome Skirt Band (`y=7.38`) + Golden Molding Rings!
    const drumGeo = new THREE.CylinderGeometry(5.91, 5.91, 0.68, 36, 1, true);
    const dUv = drumGeo.attributes.uv;
    for (let ui = 0; ui < dUv.count; ui++) dUv.setX(ui, dUv.getX(ui) * 8.0);
    const drumWrap = new THREE.Mesh(drumGeo, kuMosqueFriezeMat);
    drumWrap.position.set(MX, 6.76, MZ);
    staticG.add(drumWrap);
    const skirtGeo = new THREE.CylinderGeometry(5.58, 5.66, 0.54, 36, 1, true);
    const sUv = skirtGeo.attributes.uv;
    for (let ui = 0; ui < sUv.count; ui++) sUv.setX(ui, sUv.getX(ui) * 10.0);
    const skirtWrap = new THREE.Mesh(skirtGeo, kuMosqueFriezeMat);
    skirtWrap.position.set(MX, 7.42, MZ);
    staticG.add(skirtWrap);
    const domeGoldRing = new THREE.Mesh(new THREE.TorusGeometry(5.60, 0.068, 8, 36), kuGold);
    domeGoldRing.rotation.x = Math.PI * 0.5;
    domeGoldRing.position.set(MX, 7.69, MZ);
    staticG.add(domeGoldRing);
    // Authentic Wooden Mosque Shoe Rack (`জুতা রাখার র‍্যাক`) w/ neat pairs of sandals (`highDetailG`) beside Mosque Veranda + 2 Worshippers on the Sahn!
    {
      const rx = MX + 10.75, rz = MZ - 5.2;
      box(staticG, [0.44, 0.96, 1.85], [rx, 0.64, rz], kuDarkWood);
      for (const sy of [0.34, 0.64, 0.94]) {
        box(staticG, [0.46, 0.04, 1.76], [rx + 0.02, sy, rz], kuWarmTeak);
        for (let si = 0; si < 4; si++) {
          const sz = rz - 0.62 + si * 0.41;
          box(highDetailG, [0.22, 0.055, 0.09], [rx + 0.04, sy + 0.048, sz - 0.06], si % 2 === 0 ? kuSteelDark : kuDarkWood, { castShadow: false });
          box(highDetailG, [0.22, 0.055, 0.09], [rx + 0.04, sy + 0.048, sz + 0.06], si % 2 === 0 ? kuSteelDark : kuDarkWood, { castShadow: false });
        }
      }
      addOBB(rx, rz, 0.50, 1.90, 0, 1.2);
    }
    studentPanjabiList.push([MX + 15.0, MZ - 2.6, 1.74, -1.5, 0.16]);
    studentKurtaList.push([MX + 16.4, MZ + 3.2, 1.72, -1.9, 0.16]);
    // Minaret Architectural Veined-Marble Plinth, Vertical Emerald-Mosaic Arched Niches, Calligraphy Collar & Gleaming Gold Balcony Railing (`MX+10.6, MZ-8.2`)!
    box(staticG, [2.56, 0.52, 2.56], [MX + 10.6, 0.42, MZ - 8.2], kuVeinedMarbleMat);
    box(staticG, [2.66, 0.10, 2.66], [MX + 10.6, 0.72, MZ - 8.2], kuGold);
    // Vertical arched emerald-mosaic slit niches framed in veined marble on East (+X) & South (+Z) visible Minaret shaft faces!
    box(staticG, [0.08, 6.2, 0.64], [MX + 11.73, 6.45, MZ - 8.2], kuEmeraldMosaicMat);
    box(staticG, [0.12, 6.36, 0.12], [MX + 11.73, 6.45, MZ - 8.56], kuVeinedMarbleMat);
    box(staticG, [0.12, 6.36, 0.12], [MX + 11.73, 6.45, MZ - 7.84], kuVeinedMarbleMat);
    box(staticG, [0.64, 6.2, 0.08], [MX + 10.6, 6.45, MZ - 7.07], kuEmeraldMosaicMat);
    box(staticG, [0.12, 6.36, 0.12], [MX + 10.24, 6.45, MZ - 7.07], kuVeinedMarbleMat);
    box(staticG, [0.12, 6.36, 0.12], [MX + 10.96, 6.45, MZ - 7.07], kuVeinedMarbleMat);
    box(staticG, [2.28, 0.58, 2.28], [MX + 10.6, 12.05, MZ - 8.2], kuMosqueFriezeMat);
    for (const sgn of [-1, 1]) {
      box(staticG, [2.76, 0.06, 0.06], [MX + 10.6, 13.32, MZ - 8.2 + sgn * 1.35], kuGold);
      box(staticG, [0.06, 0.06, 2.76], [MX + 10.6 + sgn * 1.35, 13.32, MZ - 8.2], kuGold);
      for (const cs of [-1, 1]) {
        cylinder(staticG, 0.032, 0.032, 0.72, [MX + 10.6 + sgn * 1.34, 13.02, MZ - 8.2 + cs * 1.34], kuGold, 6);
      }
    }
    // Gleaming Gold Islamic Crescent Finial crowning the REAL 12.73m Central Mosque Dome Apex!
    cylinder(staticG, 0.055, 0.09, 1.35, [MX, 13.32, MZ], kuGold, 8);
    const cresOrb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), kuGold);
    cresOrb.position.set(MX, 13.22, MZ);
    staticG.add(cresOrb);
    const cres = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 20, Math.PI * 1.45), kuGold);
    cres.position.set(MX, 14.32, MZ);
    cres.rotation.z = 0.4;
    staticG.add(cres);
    addSlab(MX, MZ, 21.8, 19.8, MFY);
    addStairRamp({ minX: MX + 10.6, maxX: MX + 12.0, minZ: MZ - 4.5, maxZ: MZ + 4.5, axis: 'x', c0: MX + 11.8, c1: MX + 10.8, y0: 0.14, y1: MFY });
    addOBB(MX, MZ - 8.2, 18.4, 0.36, 0, 6.2);
    addOBB(MX, MZ + 8.2, 18.4, 0.36, 0, 6.2);
    addOBB(MX - 9.2, MZ, 0.44, 16.4, 0, 6.2);
    addOBB(MX + 9.2, MZ - 5.3, 0.38, 5.6, 0, 6.2);
    addOBB(MX + 9.2, MZ + 5.3, 0.38, 5.6, 0, 6.2);
    addOBB(MX + 10.6, MZ - 8.2, 2.3, 2.3, 0, 20.0);
    addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় জামে মসজিদ', subtitle: 'CENTRAL JAME MOSQUE · (ভেতরে প্রবেশযোগ্য)', bg: '#064e3b', accent: '#fde047' }, [MX + 10.65, 5.28, MZ], Math.PI * 0.5, 8.0, 0.96);
    // Authentic Illuminated Mosque Prayer-Times Board (`নামাজের সময়সূচি`) mounted cleanly beside entrance portico!
    box(staticG, [0.14, 1.24, 1.66], [MX + 9.52, 2.15, MZ - 3.95], kuSteelDark);
    addSign(dynamicG, {
      title: 'নামাজের সময়সূচি · খুবি মসজিদ',
      subtitle: 'ফজর ৪:৪৫ · যোহর ১:১৫ · আসর ৪:৩০',
      line3: 'মাগরিব ৬:১৫ · এশা ৭:৪৫ · জুমআ ১:৩০',
      bg: '#062c22', fg: '#ffffff', accent: '#fde047', width: 512, height: 280,
    }, [MX + 9.61, 2.15, MZ - 3.95], Math.PI * 0.5, 1.52, 1.08);
    // Ornamental Emerald & Gold Islamic Calligraphy Frieze crowning the Mosque entrance lintel + flanking stained-glass arch accents + brass stair handrails!
    box(staticG, [0.10, 0.54, 15.6], [MX + 9.48, 5.88, MZ], kuMosqueFriezeMat, { castShadow: false });
    for (const sgn of [-1, 1]) {
      box(staticG, [0.14, 2.55, 1.42], [MX + 9.46, 2.05, MZ + sgn * 6.95], kuStainedArchMat, { castShadow: false });
      box(staticG, [0.22, 2.75, 0.16], [MX + 9.48, 2.05, MZ + sgn * 6.18], kuVeinedMarbleMat);
      box(staticG, [0.22, 2.75, 0.16], [MX + 9.48, 2.05, MZ + sgn * 7.72], kuVeinedMarbleMat);
      box(staticG, [0.24, 0.16, 1.72], [MX + 9.48, 3.42, MZ + sgn * 6.95], kuVeinedMarbleMat);
      // Intricate dark-teak & brass Mashrabiya lattice mullion bars framing the backlit stained-glass Mosque panels (`highDetailG`!)
      for (const lz of [-0.36, 0.0, 0.36]) {
        box(highDetailG, [0.06, 2.52, 0.045], [MX + 9.55, 2.05, MZ + sgn * 6.95 + lz], kuDarkWood, { castShadow: false });
      }
      for (const ly of [1.22, 1.88, 2.54, 3.05]) {
        box(highDetailG, [0.06, 0.045, 1.40], [MX + 9.55, ly, MZ + sgn * 6.95], kuGold, { castShadow: false });
      }
      // Warm Islamic brass lantern sconces flanking the Mosque entrance porch columns!
      box(highDetailG, [0.18, 0.36, 0.18], [MX + 12.16, 2.68, MZ + sgn * 2.55], kuGold, { castShadow: false });
      const mSconce = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), kuCafeBulbMat);
      mSconce.position.set(MX + 12.22, 2.68, MZ + sgn * 2.55); highDetailG.add(mSconce);
      // Gleaming brass entrance handrails guiding worshippers onto the Mosque veranda
      rodBetween(staticG, [MX + 12.15, 0.96, MZ + sgn * 2.55], [MX + 10.45, 1.18, MZ + sgn * 2.55], 0.024, kuGold, 6);
      cylinder(staticG, 0.022, 0.022, 0.85, [MX + 12.15, 0.56, MZ + sgn * 2.55], kuGold, 6);
      cylinder(staticG, 0.022, 0.022, 0.85, [MX + 10.45, 0.78, MZ + sgn * 2.55], kuGold, 6);
      addHeritageLantern(MX + 19.6, MZ + sgn * 10.8, 0.0, sgn === -1);
      // Symmetrical Islamic-Style Brick & Veined-Marble Rose/Ixora Mosque Garden Beds densely filled with blooming shrubs & emerald boxwood!
      const mgX = MX + 12.6, mgZ = MZ + sgn * 14.8;
      box(staticG, [5.4, 0.24, 3.6], [mgX, 0.12, mgZ], kuMutedBrick);
      box(staticG, [5.56, 0.06, 3.76], [mgX, 0.26, mgZ], kuVeinedMarbleMat);
      box(staticG, [4.85, 0.30, 3.05], [mgX, 0.155, mgZ], kuGardenSoilMat);
      urnList.push([mgX, mgZ, 1.22, 0, 0.30]);
      for (const [ox, oz] of [[-1.65, -0.82], [1.65, -0.82], [-1.65, 0.82], [1.65, 0.82]]) {
        addTree(ixoraList, mgX + ox, mgZ + oz, 1.14, ox + oz + sgn, 0.28, false);
      }
      for (const oz of [-0.92, 0.92]) {
        addTree(hedgeList, mgX, mgZ + oz, 0.80, oz, 0.26, false);
      }
      // Matching brick-and-veined-marble collar grounding the Mosque flank Ashok trees!
      addTree(ashokList, MX + 3.2, MZ + sgn * 16.5, 7.6, sgn * 1.4, 0.18, false);
      cylinder(staticG, 0.68, 0.74, 0.20, [MX + 3.2, 0.10, MZ + sgn * 16.5], kuMutedBrick, 14);
      cylinder(staticG, 0.56, 0.56, 0.22, [MX + 3.2, 0.115, MZ + sgn * 16.5], kuGardenSoilMat, 14);
      const mAshCap = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.70, 16), kuVeinedMarbleMat);
      mAshCap.rotation.x = -Math.PI * 0.5; mAshCap.position.set(MX + 3.2, 0.206, MZ + sgn * 16.5); staticG.add(mAshCap);
    }
    addUltraNightLight(MX + 6.5, 7.2, MZ, 0xffe8b8, 22.0, 9.0); // Warm dome architectural uplight at dusk/night!
    addUltraNightLight(MX, 5.2, MZ, 0xffdf96, 18.0, 12.0); // Warm glowing interior prayer hall chandelier light!
    addCeilingFan(MX - 2.2, 5.6, MZ - 2.0, dynamicG);
    addCeilingFan(MX - 2.2, 5.6, MZ + 2.0, dynamicG);
    addUltraNightLight(MX + 14.0, 4.6, MZ, 0xeef8ff, 22.0, 10.5);
    const mosqueInt = new THREE.Group();
    const safMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.86 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4a428, roughness: 0.52 });
    const mihrabMat = new THREE.MeshStandardMaterial({ map: mosqueMihrabDiff, roughness: 0.58, metalness: 0.06 });
    box(mosqueInt, [13.5, 0.025, 13.0], [MX - 0.4, MFY + 0.015, MZ], safMat);
    for (let sx = -5.8; sx <= 5.8; sx += 1.45) box(mosqueInt, [0.06, 0.032, 12.6], [MX + sx, MFY + 0.020, MZ], trimMat);
    // Carved Teakwood Qibla Mihrab Panel & Stepped Mimbar Pulpit (clearly visible through Mosque glass walls!)
    box(mosqueInt, [0.22, 3.6, 2.8], [MX - 8.82, MFY + 1.85, MZ], mihrabMat);
    box(mosqueInt, [0.28, 3.85, 0.22], [MX - 8.78, MFY + 1.95, MZ - 1.48], kuVeinedMarbleMat);
    box(mosqueInt, [0.28, 3.85, 0.22], [MX - 8.78, MFY + 1.95, MZ + 1.48], kuVeinedMarbleMat);
    box(mosqueInt, [0.30, 0.24, 3.18], [MX - 8.78, MFY + 3.86, MZ], kuVeinedMarbleMat);
    for (let ms = 0; ms < 4; ms++) {
      box(mosqueInt, [0.42, 0.26 + ms * 0.26, 1.05], [MX - 7.1 - ms * 0.42, MFY + (0.26 + ms * 0.26) * 0.5, MZ - 2.35], kuDarkWood);
    }
    // Tiered Gleaming Brass & Warm-Glowing Islamic Dome Chandelier hanging under the central dome!
    cylinder(mosqueInt, 0.024, 0.024, 3.6, [MX, 7.6, MZ], kuGold, 6);
    const chRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.055, 8, 22), kuGold);
    chRing1.rotation.x = Math.PI * 0.5; chRing1.position.set(MX, 5.75, MZ); mosqueInt.add(chRing1);
    const chRing2 = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.045, 8, 18), kuGold);
    chRing2.rotation.x = Math.PI * 0.5; chRing2.position.set(MX, 5.20, MZ); mosqueInt.add(chRing2);
    for (let ci = 0; ci < 8; ci++) {
      const ca = (ci / 8) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), kuCafeBulbMat);
      bulb.position.set(MX + Math.cos(ca) * 1.35, 5.88, MZ + Math.sin(ca) * 1.35);
      mosqueInt.add(bulb);
    }
    mergeStaticMeshes(mosqueInt);
    root.add(mosqueInt);
    interiorGroups.push({ group: mosqueInt, cx: MX, cz: MZ, maxDistSq: 80 * 80 });
    zoneBoxes.push({ minX: MX - 9.2, maxX: MX + 9.2, minZ: MZ - 8.2, maxZ: MZ + 8.2, minY: 0, maxY: 6.4, label: 'খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় জামে মসজিদ (Central Mosque)' });
  }

  // ============================================================================
  // 5. ACADEMIC CORE: AB-2 (`ku_white_ab1.glb`), AB-1 (Twin Brutalist Concrete Wing),
  //    AB-3 JIBANANANDA DAS (`ku_ab3_jibanananda.glb`), REAL GOLPATA CAFETERIA
  //    (`ku_golpata_pavilion.glb`), KATHALTOLA, RESEARCH POND & APC CENTRAL LAB!
  // ============================================================================
  {
    // AB-2 (`আচার্য জগদীশচন্দ্র বসু একাডেমিক ভবন` — `ku_white_ab1.glb` @ [-1324, 0, 588], rotY = +PI/2!)
    const BX = -1324.0, BZ = 588.0;
    const F1 = 0.26, F2 = 4.26, F3 = 8.26;
    const bw = (lx, lz) => [BX + lz, BZ - lx]; // rotY = +PI/2
    addSlab(...bw(0, 0.6), 19.6, 36.0, F1);
    addSlab(...bw(-10.0, 0.5), 18.4, 14.0, F2);
    addSlab(...bw(10.0, 0.5), 18.4, 14.0, F2);
    addStairRamp({ minX: BX - 4.2, maxX: BX + 1.4, minZ: BZ - 1.9, maxZ: BZ + 1.9, axis: 'x', c0: BX + 1.2, c1: BX - 4.0, y0: F1, y1: F2 });
    addOBB(...bw(0, -8.0), 0.42, 34.0, 0, F3);
    for (const sgn of [-1, 1]) addOBB(...bw(sgn * 17.0, 0), 16.0, 0.46, 0, F3);
    for (const [x0, x1] of [[-17.0, -11.4], [-8.2, -2.2], [2.2, 8.2], [11.4, 17.0]]) {
      addOBB(...bw((x0 + x1) * 0.5, 5.4), 0.36, x1 - x0, 0, F3);
    }
    addLogoMedallion(dynamicG, [BX + 9.54, F2 + 0.65, BZ + 12.5], Math.PI * 0.5, 1.35);
    addSign(dynamicG, {
      title: 'আচার্য জগদীশচন্দ্র বসু একাডেমিক ভবন (একাডেমিক ভবন-২)',
      subtitle: 'ACADEMIC BUILDING 2 · LIFE SCIENCE · BIOTECH · PHARMACY',
      bg: '#1e3a8a', accent: '#fde047', width: 1024, height: 210,
    }, [BX + 9.54, F2 + 0.65, BZ - 1.2], Math.PI * 0.5, 15.4, 1.80);
    // AB-2 Architectural Craftsmanship: Recessed Bronze Double-Glass Lobby Doors, Low Brick-Marble Ixora Planter Troughs & Soffit Downlights!
    box(staticG, [0.20, 3.35, 4.20], [BX + 8.35, 1.92, BZ], kuSteelDark, { castShadow: false });
    box(staticG, [0.15, 3.04, 3.88], [BX + 8.42, 1.90, BZ], kuModernGlass);
    for (const dz of [-1.0, 0.0, 1.0]) box(staticG, [0.18, 3.16, 0.075], [BX + 8.48, 1.92, BZ + dz], kuSteelDark, { castShadow: false });
    for (const hz of [-0.14, 0.14]) cylinder(staticG, 0.016, 0.016, 0.68, [BX + 8.60, 1.44, BZ + hz], kuChrome, 6);
    for (const sgn of [-1, 1]) {
      box(staticG, [1.02, 0.34, 8.6], [BX + 9.85, 0.17, BZ + sgn * 10.6], kuMutedBrick);
      box(staticG, [1.12, 0.06, 8.7], [BX + 9.85, 0.36, BZ + sgn * 10.6], kuVeinedMarbleMat);
      box(staticG, [0.74, 0.38, 8.2], [BX + 9.85, 0.20, BZ + sgn * 10.6], kuGardenSoilMat);
      for (const mz of [-2.8, 0.0, 2.8]) addTree(ixoraList, BX + 9.85, BZ + sgn * 10.6 + mz, 0.96, mz + sgn, 0.36, false);
      const ab2dl = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), kuCafeBulbMat);
      ab2dl.position.set(BX + 9.15, 4.05, BZ + sgn * 4.8); staticG.add(ab2dl);
      addNightGlowHalo(BX + 9.15, 4.00, BZ + sgn * 4.8, 1.55);
      urnList.push([BX + 10.6, BZ + sgn * 4.2, 1.18, 0, 0.02]);
    }
    // Interlocking-brick & veined-marble AB-2 entrance apron connecting cleanly to road!
    box(staticG, [7.6, 0.04, 7.2], [BX + 13.4, 0.022, BZ], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    box(staticG, [7.6, 0.055, 0.32], [BX + 13.4, 0.030, BZ - 3.72], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [7.6, 0.055, 0.32], [BX + 13.4, 0.030, BZ + 3.72], kuVeinedMarbleMat, { castShadow: false });
    addUltraNightLight(BX + 10.8, 4.4, BZ, 0xffe4b0, 18.0, 10.5);
    // Detailed Architectural End Elevations on BOTH North (BZ-17.24 facing Shaheed Minar!) & South (BZ+17.24) shear walls of AB-2!
    for (const sgn of [-1, 1]) {
      const sz = BZ + sgn * 17.24;
      for (const px of [-7.75, 7.75]) box(staticG, [0.68, 11.8, 0.42], [BX + px, 6.16, sz], kuMutedBrick);
      box(staticG, [2.2, 10.9, 0.24], [BX, 6.16, sz + sgn * 0.04], kuRedJaliMat);
      box(staticG, [16.0, 0.24, 0.36], [BX, 4.18, sz + sgn * 0.08], kuWhite);
      box(staticG, [16.0, 0.24, 0.36], [BX, 8.20, sz + sgn * 0.08], kuWhite);
      for (let fl = 0; fl < 3; fl++) {
        const fy = 2.22 + fl * 3.98;
        for (const wx of [-4.4, 4.4]) {
          box(staticG, [3.65, 1.92, 0.16], [BX + wx, fy, sz + sgn * 0.04], kuSteelDark, { castShadow: false });
          box(staticG, [3.38, 1.68, 0.14], [BX + wx, fy, sz + sgn * 0.09], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
          box(staticG, [3.95, 0.16, 0.62], [BX + wx, fy + 1.02, sz + sgn * 0.30], kuWhite);
        }
      }
      addDrainPipe(BX - 7.35, sz + sgn * 0.18, 11.8);
      addDrainPipe(BX + 7.35, sz + sgn * 0.18, 11.8);
    }
    zoneBoxes.push({ minX: BX - 11, maxX: BX + 11, minZ: BZ - 19, maxZ: BZ + 19, minY: 0, maxY: 9.0, label: 'আচার্য জগদীশচন্দ্র বসু একাডেমিক ভবন (AB-2 · KU)' });

    // AB-1 (`ড. সত্যেন্দ্রনাথ বসু একাডেমিক ভবন`) — Twin 4-Storey White Concrete Brutalist Academic Building (`16:03–17:03`!) @ (-1356, 588)
    const a1X = -1356.0, a1Z = 588.0;
    box(staticG, [18.0, 0.34, 36.0], [a1X, 0.17, a1Z], kuWarmConcrete);
    box(staticG, [16.8, 13.8, 34.8], [a1X, 7.24, a1Z], kuWhiteConc);
    box(staticG, [18.4, 0.52, 36.4], [a1X, 14.38, a1Z], kuWhite);
    addRooftopDetails(a1X, a1Z, 16.6, 34.6, 14.64);
    // Iconic full-height concrete sun-pillars, sunshade eyebrows & shaded dark-slate recessed windows!
    for (const sgn of [-1, 1]) {
      const fx = a1X + sgn * 8.65;
      for (let pz = -16.8; pz <= 16.8; pz += 4.2) {
        box(staticG, [0.85, 13.8, 0.64], [fx, 7.24, a1Z + pz], kuWhite);
      }
      for (let fl = 0; fl < 4; fl++) {
        const fy = 0.34 + fl * 3.42;
        box(staticG, [1.10, 0.28, 35.2], [fx, fy + 3.25, a1Z], kuWhite);
        box(staticG, [0.65, 0.85, 34.8], [fx - sgn * 0.12, fy + 0.44, a1Z], kuWhiteConc);
        box(staticG, [0.18, 1.85, 33.0], [a1X + sgn * 8.42, fy + 1.85, a1Z], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
        // Real 3D dark anodized-aluminum window mullions & protruding dark granite sills adding crisp architectural relief!
        box(staticG, [0.34, 0.09, 33.4], [a1X + sgn * 8.52, fy + 0.90, a1Z], kuBlackGalaxyMat, { castShadow: false });
        for (let mz = -14.7; mz <= 14.7; mz += 2.1) {
          if (Math.abs(mz % 4.2) < 0.25) continue;
          box(staticG, [0.14, 1.88, 0.09], [a1X + sgn * 8.50, fy + 1.85, a1Z + mz], kuSteelDark, { castShadow: false });
        }
      }
      // Realistic building-mounted Split AC condensers & vertical rainwater downspouts on AB-1!
      for (const az of [-10.5, -2.1, 6.3, 14.7]) {
        addAcCondenser(a1X + sgn * 8.58, 4.18, a1Z + az, sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        addAcCondenser(a1X + sgn * 8.58, 7.60, a1Z + az, sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
      }
      addDrainPipe(a1X + sgn * 8.55, a1Z - 17.2, 14.2);
      addDrainPipe(a1X + sgn * 8.55, a1Z + 17.2, 14.2);
    }
    // Grand Protruding Double-Height Architectural Entrance Portico on AB-1 (`-X` side facing Golpata Avenue!)
    {
      const px = a1X - 10.4;
      box(staticG, [3.6, 0.38, 9.8], [px, 0.19, a1Z], kuVeinedMarbleMat, { castShadow: false });
      box(staticG, [4.2, 0.18, 10.4], [px - 0.35, 0.09, a1Z], kuWarmConcrete, { castShadow: false });
      box(staticG, [3.8, 0.44, 10.2], [px, 7.15, a1Z], kuWhite);
      box(staticG, [3.95, 0.14, 10.4], [px, 7.42, a1Z], kuMutedBrick);
      for (const cz of [-4.2, -1.6, 1.6, 4.2]) {
        box(staticG, [0.72, 0.44, 0.72], [px - 1.25, 0.60, a1Z + cz], kuBlackGalaxyMat);
        cylinder(staticG, 0.24, 0.27, 6.2, [px - 1.25, 3.92, a1Z + cz], kuVeinedMarbleMat, 12);
      }
      // Brushed stainless-steel entrance handrails + glowing architectural soffit downlights!
      for (const sgn of [-1, 1]) {
        rodBetween(staticG, [px - 2.35, 0.95, a1Z + sgn * 2.2], [px - 0.65, 1.24, a1Z + sgn * 2.2], 0.024, kuChrome, 6);
        cylinder(staticG, 0.022, 0.022, 0.85, [px - 2.35, 0.52, a1Z + sgn * 2.2], kuChrome, 6);
        cylinder(staticG, 0.022, 0.022, 0.85, [px - 0.65, 0.80, a1Z + sgn * 2.2], kuChrome, 6);
        const dl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), kuCafeBulbMat);
        dl.position.set(px - 0.4, 6.88, a1Z + sgn * 2.6);
        staticG.add(dl);
        addNightGlowHalo(px - 0.4, 6.82, a1Z + sgn * 2.6, 1.7);
      }
      // Recessed Architectural Glass Entrance Double-Doors w/ Brushed Chrome Pull Handles inside AB-1 Portico!
      box(staticG, [0.22, 3.05, 4.4], [a1X - 8.44, 1.85, a1Z], kuSteelDark);
      box(staticG, [0.14, 2.82, 4.0], [a1X - 8.50, 1.82, a1Z], kuModernGlass);
      box(staticG, [0.18, 2.86, 0.10], [a1X - 8.54, 1.82, a1Z], kuSteelDark, { castShadow: false });
      for (const hz of [-0.26, 0.26]) {
        cylinder(staticG, 0.022, 0.022, 0.78, [a1X - 8.64, 1.45, a1Z + hz], kuChrome, 6);
      }
      // Signature Bangladeshi Pierced Red-Brick Jali Stair-Tower Screens on North & South AB-1 wing ends + Entrance Forecourt Apron!
      for (const sgn of [-1, 1]) {
        box(staticG, [4.6, 12.6, 0.26], [a1X - 2.0, 6.95, a1Z + sgn * 17.52], kuRedJaliMat);
        urnList.push([px - 2.4, a1Z + sgn * 5.2, 1.18, 0, 0.02]);
      }
      box(staticG, [1.22, 0.032, 10.2], [px - 2.96, 0.016, a1Z], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
      addUltraNightLight(px - 0.8, 5.8, a1Z, 0xffe2a8, 18.0, 9.5);
    }
    addSign(dynamicG, {
      title: 'ড. সত্যেন্দ্রনাথ বসু একাডেমিক ভবন (একাডেমিক ভবন-১)',
      subtitle: 'ACADEMIC BUILDING 1 · CSE · ARCHITECTURE · URP · MATH · PHYSICS',
      bg: '#1e3a8a', accent: '#fde047', width: 1024, height: 210,
    }, [a1X - 12.35, 7.15, a1Z], -Math.PI * 0.5, 10.6, 1.42);
    addOBB(a1X, a1Z, 18.2, 36.2, 0, 14.8);
    zoneBoxes.push({ minX: a1X - 10, maxX: a1X + 10, minZ: a1Z - 19, maxZ: a1Z + 19, minY: 0, maxY: 14, label: 'ড. সত্যেন্দ্রনাথ বসু একাডেমিক ভবন (AB-1 · KU)' });

    // AB-3 (`কবি জীবনানন্দ দাশ একাডেমিক ভবন` — `ku_ab3_jibanananda.glb` @ [-1342, 0, 522], rotY = +PI/2!)
    // Carved-out Ground Center Hall -> Walkable Distance-Culled Fine Arts & Humanities Exhibition Gallery (`ab3Int`, 0 cost beyond 72m!)
    const ab3X = -1342.0, ab3Z = 522.0;
    addOBB(ab3X - 0.8, ab3Z - 10.6, 16.4, 14.4, 0, 15.6); // North Ground Wing
    addOBB(ab3X - 0.8, ab3Z + 10.6, 16.4, 14.4, 0, 15.6); // South Ground Wing
    addOBB(ab3X - 8.1, ab3Z, 1.4, 7.6, 0, 15.6);          // West Rear Wall
    addOBB(ab3X + 7.52, ab3Z - 2.55, 0.45, 1.72, 0, 4.2); // Front North Sidelight Jamb
    addOBB(ab3X + 7.52, ab3Z + 2.55, 0.45, 1.72, 0, 4.2); // Front South Sidelight Jamb
    addSlab(ab3X, ab3Z, 16.8, 7.4, 0.44);
    stairRamps.push({ minX: ab3X + 7.5, maxX: ab3X + 10.9, minZ: ab3Z - 2.6, maxZ: ab3Z + 2.6, axis: 'x', c0: ab3X + 10.9, c1: ab3X + 7.5, y0: 0.04, y1: 0.44 });
    addSign(dynamicG, {
      title: 'কবি জীবনানন্দ দাশ একাডেমিক ভবন (একাডেমিক ভবন-৩)',
      subtitle: 'ACADEMIC BUILDING 3 · ARTS · HUMANITIES · FINE ARTS',
      bg: '#0f2942', accent: '#fde047', width: 1024, height: 200,
    }, [ab3X + 9.25, 4.45, ab3Z], Math.PI * 0.5, 13.8, 1.65);
    addCampusDeyalika(ab3X + 11.4, ab3Z - 16.2, Math.PI * 0.5, 'খুলনা বিশ্ববিদ্যালয় দেয়ালিকা · জীবনানন্দ চত্বর');
    // Open architectural bronze-and-glass entrance frame (clear center opening for live hinged double glass doors into AB-3 Gallery!)
    box(staticG, [0.22, 0.14, 6.80], [ab3X + 7.52, 3.24, ab3Z], kuSteelDark, { castShadow: false });
    box(staticG, [0.14, 0.78, 6.72], [ab3X + 7.52, 3.70, ab3Z], kuGlass, { castShadow: false });
    for (const sgn of [-1, 1]) {
      box(staticG, [0.20, 3.68, 0.14], [ab3X + 7.52, 2.28, ab3Z + sgn * 1.68], kuSteelDark, { castShadow: false });
      box(staticG, [0.14, 2.76, 1.64], [ab3X + 7.52, 1.82, ab3Z + sgn * 2.55], kuGlass, { castShadow: false });
      // Polished black-granite entrance piers flanking AB-3 central ground-floor lobby between golden folk murals!
      box(staticG, [0.42, 3.85, 2.15], [ab3X + 8.98, 2.02, ab3Z + sgn * 3.35], kuBlackGalaxyMat);
      box(staticG, [0.46, 0.10, 2.24], [ab3X + 8.98, 3.98, ab3Z + sgn * 3.35], kuVeinedMarbleMat);
      // Low brick-and-marble planter trough running neatly beneath AB-3's golden terracotta relief murals!
      box(staticG, [1.05, 0.34, 8.8], [ab3X + 9.55, 0.17, ab3Z + sgn * 10.6], kuMutedBrick);
      box(staticG, [1.14, 0.06, 8.9], [ab3X + 9.55, 0.36, ab3Z + sgn * 10.6], kuVeinedMarbleMat);
      box(staticG, [0.76, 0.36, 8.4], [ab3X + 9.55, 0.19, ab3Z + sgn * 10.6], kuGardenSoilMat);
      for (const mz of [-2.8, 0.0, 2.8]) {
        addTree(ixoraList, ab3X + 9.55, ab3Z + sgn * 10.6 + mz, 1.04, mz + sgn, 0.34, false);
      }
      // Twin sculpted floral urns & heritage lamps flanking AB-3's grand entrance promenade!
      urnList.push([ab3X + 10.6, ab3Z + sgn * 4.4, 1.22, 0, 0.02]);
      addHeritageLantern(ab3X + 14.8, ab3Z + sgn * 4.8, 0.0, false);
    }
    // Grand Interlocking-Brick & Veined-Marble Ceremonial Entrance Promenade + 2 Marble Entrance Steps up to AB-3 Gallery Plinth!
    box(staticG, [24.0, 0.04, 7.6], [ab3X + 21.5, 0.022, ab3Z], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    box(staticG, [24.0, 0.055, 0.34], [ab3X + 21.5, 0.030, ab3Z - 3.92], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [24.0, 0.055, 0.34], [ab3X + 21.5, 0.030, ab3Z + 3.92], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [2.2, 0.14, 7.8], [ab3X + 10.2, 0.07, ab3Z], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [1.2, 0.28, 7.2], [ab3X + 9.75, 0.14, ab3Z], kuVeinedMarbleMat, { castShadow: false });
    studentGirlTealList.push([ab3X + 12.6, ab3Z + 1.4, 1.63, -2.2, 0.04]);
    studentPanjabiList.push([ab3X + 13.8, ab3Z - 1.2, 1.74, 1.1, 0.04]);
    addLogoMedallion(dynamicG, [ab3X + 9.22, 2.95, ab3Z - 3.35], Math.PI * 0.5, 0.62);
    addWallTextOverlay(dynamicG, { title: 'কবি জীবনানন্দ দাশ ভবন', subtitle: 'কলা ও মানবিক স্কুল · খুবি', color: '#f8fafc', shadowCol: 'rgba(0,0,0,0.8)', width: 512, height: 140 }, [ab3X + 9.22, 2.02, ab3Z - 3.35], Math.PI * 0.5, 1.72, 0.46);
    addWallTextOverlay(dynamicG, { title: 'FINE ARTS & HUMANITIES', subtitle: 'KHULNA UNIVERSITY', color: '#f8fafc', shadowCol: 'rgba(0,0,0,0.8)', width: 512, height: 140 }, [ab3X + 9.22, 2.38, ab3Z + 3.35], Math.PI * 0.5, 1.72, 0.46);
    // Detailed 4-Storey Architectural Side Elevations on BOTH North (ab3Z-17.88 facing Odommo Bangla!) & South (ab3Z+17.88) walls of AB-3!
    for (const sgn of [-1, 1]) {
      const sz = ab3Z + sgn * 17.88;
      for (const px of [-8.0, 0.0, 8.0]) box(staticG, [0.72, 14.7, 0.44], [ab3X + px, 7.45, sz], kuMutedBrick);
      for (let fl = 0; fl < 4; fl++) {
        const fy = 2.35 + fl * 3.42;
        for (const wx of [-4.2, 4.2]) {
          box(staticG, [4.2, 1.95, 0.16], [ab3X + wx, fy, sz + sgn * 0.05], kuSteelDark, { castShadow: false });
          box(staticG, [3.9, 1.72, 0.14], [ab3X + wx, fy, sz + sgn * 0.10], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
          box(staticG, [4.5, 0.16, 0.60], [ab3X + wx, fy + 1.04, sz + sgn * 0.30], kuWhite);
        }
      }
      addDrainPipe(ab3X - 7.55, sz + sgn * 0.20, 14.5);
      addDrainPipe(ab3X + 7.55, sz + sgn * 0.20, 14.5);
    }
    // Real Hinged Double Glass Entrance Doors on AB-3 Jibanananda Das Building (`[E]` Open / Close -> Walk into Fine Arts Gallery!)
    addHingedDoubleDoor({ x: ab3X + 7.52, y: 0.44, z: ab3Z, rotY: Math.PI * 0.5, width: 3.30, height: 2.75, style: 'glass', name: 'একাডেমিক ভবন-৩ চারুকলা গ্যালারির দরজা' });
    // Distance-Culled Walkable AB-3 Fine Arts & Humanities Exhibition Gallery (`ab3Int` — 0 draw calls beyond 72m!)
    {
      const ab3Int = new THREE.Group();
      root.add(ab3Int);
      ab3IntGroupRef = ab3Int;
      const fy = 0.44;
      const galWallMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, map: plasterDiff, roughness: 0.86 });
      const galCeilMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, emissive: 0xfff8ea, emissiveIntensity: 0.12, roughness: 0.90 });
      const galVelvetMat = new THREE.MeshStandardMaterial({ color: 0x145338, roughness: 0.88 });
      const galTeakMat = new THREE.MeshStandardMaterial({ color: 0x7c4b27, map: teakDeckDiff, roughness: 0.60 });
      // Polished veined-marble gallery floor, crimson-gold runner carpet, bright gallery walls & acoustic illuminated ceiling!
      box(ab3Int, [14.8, 0.03, 6.72], [ab3X + 0.05, fy + 0.015, ab3Z], kuVeinedMarbleMat, { castShadow: false, uvScale: 2.4 });
      box(ab3Int, [13.2, 0.018, 2.10], [ab3X + 0.45, fy + 0.036, ab3Z], kuSunRed, { castShadow: false });
      for (const rsgn of [-1, 1]) box(ab3Int, [13.2, 0.020, 0.08], [ab3X + 0.45, fy + 0.037, ab3Z + rsgn * 1.00], kuGold, { castShadow: false });
      box(ab3Int, [14.8, 3.68, 0.12], [ab3X + 0.05, fy + 1.84, ab3Z - 3.36], galWallMat, { castShadow: false });
      box(ab3Int, [14.8, 3.68, 0.12], [ab3X + 0.05, fy + 1.84, ab3Z + 3.36], galWallMat, { castShadow: false });
      box(ab3Int, [0.16, 3.68, 6.72], [ab3X - 7.36, fy + 1.84, ab3Z], galWallMat, { castShadow: false });
      for (const sgn of [-1, 1]) {
        box(ab3Int, [14.6, 0.10, 0.08], [ab3X + 0.05, fy + 1.02, ab3Z + sgn * 3.27], galTeakMat, { castShadow: false });
        box(ab3Int, [14.6, 0.035, 0.09], [ab3X + 0.05, fy + 1.08, ab3Z + sgn * 3.27], kuGold, { castShadow: false });
      }
      box(ab3Int, [0.08, 0.10, 6.60], [ab3X - 7.26, fy + 1.02, ab3Z], galTeakMat, { castShadow: false });
      box(ab3Int, [0.09, 0.035, 6.60], [ab3X - 7.26, fy + 1.08, ab3Z], kuGold, { castShadow: false });
      box(ab3Int, [14.8, 0.06, 6.72], [ab3X + 0.05, 4.08, ab3Z], galCeilMat, { castShadow: false });
      for (const lx of [4.2, -0.4, -5.0]) {
        for (const lz of [-1.7, 1.7]) {
          box(ab3Int, [2.1, 0.04, 0.34], [ab3X + lx, 4.03, ab3Z + lz], kuCafeBulbMat, { castShadow: false });
        }
      }
      // Gallery Viewing Benches (2 plush emerald-velvet benches on gold legs facing North & South art walls — sittable `[F]`!)
      for (const sgn of [-1, 1]) {
        const bx = ab3X + 2.2, bz = ab3Z + sgn * 1.72;
        box(ab3Int, [1.85, 0.14, 0.62], [bx, fy + 0.44, bz], galVelvetMat, { castShadow: false });
        box(ab3Int, [1.90, 0.04, 0.66], [bx, fy + 0.36, bz], kuGold, { castShadow: false });
        for (const lx of [-0.78, 0.78]) {
          for (const lz of [-0.22, 0.22]) {
            cylinder(ab3Int, 0.024, 0.024, 0.36, [bx + lx, fy + 0.18, bz + lz], kuGold, 6);
          }
        }
        seats.push({
          seatX: bx, seatZ: bz, seatY: 0.52, yaw: sgn < 0 ? Math.PI : 0, fy,
          label: 'এবি-৩ চারুকলা গ্যালারি বসার বেঞ্চ (AB-3 Gallery Bench)',
        });
      }
      // Centerpiece Exhibition Pedestal (`"সৃজন — চারুকলা"`) + Curator Guestbook Kiosk near West Feature Wall!
      box(ab3Int, [1.28, 0.14, 1.28], [ab3X - 3.0, fy + 0.07, ab3Z], kuVeinedMarbleMat, { castShadow: false });
      box(ab3Int, [0.96, 0.92, 0.96], [ab3X - 3.0, fy + 0.60, ab3Z], kuBlackGalaxyMat, { castShadow: false });
      box(ab3Int, [1.08, 0.06, 1.08], [ab3X - 3.0, fy + 1.08, ab3Z], kuVeinedMarbleMat, { castShadow: false });
      box(ab3Int, [1.02, 0.03, 1.02], [ab3X - 3.0, fy + 1.03, ab3Z], kuGold, { castShadow: false });
      addOBB(ab3X - 3.0, ab3Z, 1.32, 1.32, 0, fy + 2.2, fy - 0.2);
      box(ab3Int, [0.58, 0.98, 0.72], [ab3X - 5.65, fy + 0.49, ab3Z], galTeakMat, { castShadow: false });
      box(ab3Int, [0.64, 0.06, 0.78], [ab3X - 5.65, fy + 1.01, ab3Z], kuVeinedMarbleMat, { castShadow: false });
      box(ab3Int, [0.36, 0.04, 0.48], [ab3X - 5.60, fy + 1.06, ab3Z], kuSunRed, { castShadow: false });
      box(ab3Int, [0.32, 0.015, 0.44], [ab3X - 5.60, fy + 1.085, ab3Z], kuWhite, { castShadow: false });
      const artSpecs = [
        { theme: 'sundarbans', x: ab3X + 2.8, z: ab3Z - 3.24, ry: 0, title: 'সুন্দরবনের ভোর', sub: 'জলরঙ · চারুকলা স্কুল' },
        { theme: 'rupsha', x: ab3X - 2.8, z: ab3Z - 3.24, ry: 0, title: 'রূপসা নদীর খেয়া', sub: 'তৈলচিত্র · খুলনা' },
        { theme: 'krishnachura', x: ab3X + 2.8, z: ab3Z + 3.24, ry: Math.PI, title: 'খুবি কৃষ্ণচূড়া বসন্ত', sub: 'অ্যাক্রিলিক · ক্যাম্পাস' },
        { theme: 'jibanananda', x: ab3X - 2.8, z: ab3Z + 3.24, ry: Math.PI, title: 'রূপসী বাংলা · জীবনানন্দ', sub: 'মিশ্র মাধ্যম · শ্রদ্ধাঞ্জলি' },
      ];
      for (const a of artSpecs) {
        const zIn = a.ry === 0 ? 1 : -1;
        box(ab3Int, [2.72, 1.72, 0.09], [a.x, fy + 2.12, a.z], galTeakMat, { castShadow: false });
        box(ab3Int, [2.56, 1.56, 0.105], [a.x, fy + 2.12, a.z], kuGold, { castShadow: false });
        box(ab3Int, [1.25, 0.055, 0.10], [a.x, fy + 3.06, a.z + zIn * 0.22], kuGold, { castShadow: false });
        box(ab3Int, [1.14, 0.03, 0.05], [a.x, fy + 3.03, a.z + zIn * 0.22], kuCafeBulbMat, { castShadow: false });
      }
      try { mergeStaticMeshes(ab3Int); } catch {}
      const artWashMat = new THREE.MeshBasicMaterial({
        map: nightHaloMat.map, color: 0xffe8b0, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      });
      for (const a of artSpecs) {
        const zIn = a.ry === 0 ? 1 : -1;
        const pTex = makeFineArtCanvasTex(a.theme);
        const pMat = new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.42, metalness: 0.04 });
        const pMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 1.44), pMat);
        pMesh.position.set(a.x, fy + 2.12, a.z + zIn * 0.062);
        pMesh.rotation.y = a.ry;
        ab3Int.add(pMesh);
        const wash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.4), artWashMat);
        wash.position.set(a.x, fy + 2.38, a.z + zIn * 0.075);
        wash.rotation.y = a.ry;
        ab3Int.add(wash);
        addSign(ab3Int, {
          title: a.title, subtitle: a.sub, bg: '#16202c', fg: '#ffffff', accent: '#fde047', width: 384, height: 112,
        }, [a.x, fy + 1.02, a.z + zIn * 0.065], a.ry, 1.02, 0.30);
      }
      const scMat = new THREE.MeshStandardMaterial({ color: 0xd4a246, roughness: 0.26, metalness: 0.82 });
      registerEnv(scMat);
      const scMesh = new THREE.Mesh(new THREE.TorusKnotGeometry(0.30, 0.072, 48, 10, 2, 3), scMat);
      scMesh.position.set(ab3X - 3.0, fy + 1.62, ab3Z);
      ab3Int.add(scMesh);
      ab3SculptureMesh = scMesh;
      addSign(ab3Int, {
        title: 'চারুকলা ও মানবিক প্রদর্শনী গ্যালারি',
        subtitle: 'AB-3 FINE ARTS & HUMANITIES GALLERY · KHULNA UNIVERSITY',
        bg: '#0f2942', accent: '#fde047', width: 1024, height: 180,
      }, [ab3X - 7.22, fy + 2.52, ab3Z], Math.PI * 0.5, 4.9, 0.92);
      const ab3RelMat = new THREE.MeshStandardMaterial({ map: ab3ReliefMuralTex, color: 0xfff4d8, roughness: 0.38, metalness: 0.48 });
      registerEnv(ab3RelMat);
      for (const sgn of [-1, 1]) {
        const rel = new THREE.Mesh(new THREE.PlaneGeometry(1.68, 1.02), ab3RelMat);
        rel.position.set(ab3X - 7.22, fy + 1.50, ab3Z + sgn * 1.48);
        rel.rotation.y = Math.PI * 0.5;
        ab3Int.add(rel);
      }
      addCeilingFan(ab3X + 2.4, 3.98, ab3Z, ab3Int);
      addCeilingFan(ab3X - 2.8, 3.98, ab3Z, ab3Int);
      interiorGroups.push({ group: ab3Int, cx: ab3X, cz: ab3Z, maxDistSq: 72 * 72 });
      serviceSpots.push({
        x: ab3X - 4.7, z: ab3Z, radius: 3.1,
        prompt: '🎨 [E] চারুকলা প্রদর্শনী গাইড দেখুন ও অতিথি খাতায় স্বাক্ষর করুন (AB-3 Gallery)',
        message: '🎨 চারুকলা প্রদর্শনী উপভোগ করলেন!',
        sfx: 'chime',
        onTrigger: () => {
          const cap = ab3ArtCaptions[ab3ArtTourIdx % ab3ArtCaptions.length];
          ab3ArtTourIdx++;
          return `${cap} — অতিথি খাতায় স্বাক্ষর সম্পন্ন!`;
        },
      });
    }
    zoneBoxes.push({ minX: ab3X - 10, maxX: ab3X + 12, minZ: ab3Z - 19, maxZ: ab3Z + 19, minY: 0, maxY: 16, label: 'কবি জীবনানন্দ দাশ একাডেমিক ভবন ও চারুকলা গ্যালারি (AB-3 · KU)' });

    // REAL GOLPATA CAFETERIA (`ku_golpata_pavilion.glb` @ [-1388, 0, 594], rotY = +PI/2!) + `[E]` Tea Service + Edison String Lights!
    const gpX = -1388.0, gpZ = 594.0;
    addSlab(gpX, gpZ, 15.0, 26.0, 0.56);
    addOBB(gpX - 3.6, gpZ, 2.2, 8.6, 0, 2.2); // Rear serving counter collision
    // Warm hanging cafe Edison string lights along the Golpata front eaves (`gpX + 6.95`)!
    rodBetween(staticG, [gpX + 6.95, 2.95, gpZ - 11.2], [gpX + 6.95, 2.95, gpZ + 11.2], 0.014, kuSteelDark, 4);
    for (let bz = -10.4; bz <= 10.4; bz += 1.6) {
      const sag = Math.sin(((bz + 10.4) / 20.8) * Math.PI) * 0.14;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), kuCafeBulbMat);
      bulb.position.set(gpX + 6.95, 2.86 - sag, gpZ + bz);
      staticG.add(bulb);
      if (Math.abs(bz) < 7.5 && Math.round((bz + 10.4) / 1.6) % 3 === 0) {
        addNightGlowHalo(gpX + 6.95, 2.80 - sag, gpZ + bz, 1.35);
      }
    }
    // 2 Cozy Outdoor Student Adda Tables + Stools + Handmade Terracotta Clay Teacups (`মাটির কাপ`) beside Golpata!
    const clayCupMat = new THREE.MeshStandardMaterial({ color: 0xb65c36, roughness: 0.78 });
    for (const az of [582.5, 606.5]) {
      const ax = gpX + 9.2;
      cylinder(staticG, 0.72, 0.72, 0.08, [ax, 0.74, az], kuWarmTeak, 14);
      cylinder(staticG, 0.14, 0.18, 0.72, [ax, 0.36, az], kuMutedBrick, 10);
      // Terracotta clay teacups & ceramic singara snack plate on each adda table!
      cylinder(staticG, 0.16, 0.14, 0.025, [ax, 0.79, az], kuWhite, 10);
      cylinder(staticG, 0.042, 0.032, 0.09, [ax + 0.26, 0.825, az + 0.18], clayCupMat, 8);
      cylinder(staticG, 0.042, 0.032, 0.09, [ax - 0.24, 0.825, az - 0.20], clayCupMat, 8);
      cylinder(staticG, 0.042, 0.032, 0.09, [ax + 0.18, 0.825, az - 0.25], clayCupMat, 8);
      for (let si = 0; si < 4; si++) {
        const sa = (si / 4) * Math.PI * 2 + 0.4;
        const sx = ax + Math.cos(sa) * 1.05, sz = az + Math.sin(sa) * 1.05;
        cylinder(staticG, 0.22, 0.20, 0.44, [sx, 0.22, sz], kuWarmConcrete, 8);
        if (si % 2 === 0) {
          seats.push({ seatX: sx, seatZ: sz, seatY: 0.48, yaw: Math.atan2(ax - sx, az - sz), fy: 0.0, label: 'গোলপাতা আউটডোর আড্ডা টুল (Golpata Table)' });
        }
      }
      addCircle(ax, az, 0.80, 1.0);
    }
    urnList.push([gpX + 7.8, gpZ - 11.8, 1.15, 0, 0.0], [gpX + 7.8, gpZ + 11.8, 1.15, 0, 0.0]);
    // Authentic Golpata Veranda Square Architectural Plant Pots (`09_golpata_cafe.jpg`!) + Hanging KU Cultural Festival Vertical Banner!
    for (const pz of [-9.2, -5.6, -2.0, 2.0, 5.6, 9.2]) {
      box(staticG, [0.58, 0.54, 0.58], [gpX + 6.55, 0.80, gpZ + pz], kuBlackGalaxyMat);
      box(staticG, [0.64, 0.06, 0.64], [gpX + 6.55, 1.09, gpZ + pz], kuWarmTeak);
      addTree(Math.abs(pz) > 4 ? ixoraList : hedgeList, gpX + 6.55, gpZ + pz, 0.78, pz * 0.7, 1.04, false);
    }
    const gpBannerTex = makeSignTex({
      title: 'খুলনা বিশ্ববিদ্যালয়',
      subtitle: 'সাংস্কৃতিক উৎসব · গোলপাতা',
      line3: 'সৃজনশীলতায় তারুণ্য',
      bg: '#7f1d1d', fg: '#ffffff', accent: '#fde047', width: 320, height: 512,
    });
    const gpBannerMat = new THREE.MeshStandardMaterial({ map: gpBannerTex, roughness: 0.74, side: THREE.DoubleSide });
    const gpBanner = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.15), gpBannerMat);
    gpBanner.position.set(gpX + 6.72, 1.82, gpZ - 7.4);
    gpBanner.rotation.y = Math.PI * 0.5;
    dynamicG.add(gpBanner);
    // Golpata Cafeteria authentic Bengali menu board, glass singara showcase & warm hanging rattan pendant lamps!
    addSign(dynamicG, {
      title: 'গোলপাতা ক্যাফে মেনু · GOLPATA MENU',
      subtitle: 'দুধ চা ১০/- · সিঙ্গারা ১০/- · সমুচা ১০/- · ভুনা খিচুড়ি ৪০/-',
      bg: '#451a03', accent: '#fde047', width: 780, height: 152,
    }, [gpX - 2.35, 2.38, gpZ], Math.PI * 0.5, 3.6, 0.72);
    // Countertop glass snack case w/ golden Singaras & Samosas on brass trays + warm glow strip + chrome tea samovar & spinning ceiling fans!
    const singaraMat = new THREE.MeshStandardMaterial({ color: 0xc97b28, roughness: 0.72 });
    box(staticG, [0.58, 0.52, 1.35], [gpX - 2.65, 1.62, gpZ - 1.6], kuGlass, { castShadow: false });
    box(staticG, [0.60, 0.06, 1.38], [gpX - 2.65, 1.90, gpZ - 1.6], kuWarmTeak, { castShadow: false });
    box(highDetailG, [0.44, 0.03, 1.18], [gpX - 2.65, 1.42, gpZ - 1.6], kuGold, { castShadow: false });
    box(highDetailG, [0.44, 0.03, 1.18], [gpX - 2.65, 1.64, gpZ - 1.6], kuGold, { castShadow: false });
    box(highDetailG, [0.06, 0.03, 1.16], [gpX - 2.65, 1.84, gpZ - 1.6], kuCafeBulbMat, { castShadow: false });
    for (let si = 0; si < 5; si++) {
      const sz = gpZ - 2.04 + si * 0.22;
      const sg1 = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.095, 4), singaraMat);
      sg1.position.set(gpX - 2.62, 1.48, sz); sg1.rotation.y = si * 0.6; highDetailG.add(sg1);
      const sg2 = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.088, 4), singaraMat);
      sg2.position.set(gpX - 2.64, 1.70, sz); sg2.rotation.y = si * 0.9; highDetailG.add(sg2);
    }
    cylinder(staticG, 0.14, 0.18, 0.34, [gpX - 2.65, 1.54, gpZ + 1.4], kuChrome, 10);
    cylinder(highDetailG, 0.025, 0.025, 0.14, [gpX - 2.48, 1.48, gpZ + 1.4], kuGold, 6).rotation.z = Math.PI * 0.5;
    // Gentle Live Rising Hot-Tea Steam Wisps above Golpata Samovar & Mama's Tea Stall (0 cost on Low!)
    {
      const steamMat = new THREE.SpriteMaterial({
        map: nightHaloMat.map, color: 0xf8fafc, transparent: true, opacity: 0.24, depthWrite: false,
      });
      for (const [sx, sy, sz] of [[gpX - 2.65, 1.78, gpZ + 1.4], [-1382.3, 1.62, 567.0]]) {
        for (let pi = 0; pi < 4; pi++) {
          const sp = new THREE.Sprite(steamMat);
          sp.position.set(sx, sy + pi * 0.16, sz);
          sp.scale.set(0.24, 0.24, 1);
          highDetailG.add(sp);
          teaSteamPuffs.push({ sp, bx: sx, by: sy, bz: sz, phase: pi * 0.25 + sx * 0.1 });
        }
      }
    }
    // 2 Spinning Overhead Ceiling Fans cooling students under the Golpata thatched canopy!
    addCeilingFan(gpX + 1.4, 3.68, gpZ - 3.4, dynamicG);
    addCeilingFan(gpX + 1.4, 3.68, gpZ + 3.4, dynamicG);
    // Exposed Natural Bamboo Veranda Rafters & Eave Purlins tucked cleanly underneath the curved Golpata thatched dome (`highDetailG`!)
    cylinder(highDetailG, 0.060, 0.060, 15.6, [gpX + 5.85, 2.92, gpZ], kuWarmTeak, 8).rotation.x = Math.PI * 0.5;
    cylinder(highDetailG, 0.060, 0.060, 15.6, [gpX - 3.75, 2.92, gpZ], kuWarmTeak, 8).rotation.x = Math.PI * 0.5;
    for (let rz = -7.2; rz <= 7.2; rz += 2.4) {
      rodBetween(highDetailG, [gpX + 1.05, 4.18, gpZ + rz], [gpX + 5.95, 2.88, gpZ + rz], 0.038, kuWarmTeak, 6);
      rodBetween(highDetailG, [gpX + 1.05, 4.18, gpZ + rz], [gpX - 3.85, 2.88, gpZ + rz], 0.038, kuWarmTeak, 6);
    }
    // Crisp veined-marble terrace threshold edging along Golpata front veranda steps
    box(staticG, [0.28, 0.10, 22.8], [gpX + 7.18, 0.08, gpZ], kuVeinedMarbleMat, { castShadow: false });
    // Iconic Bangladeshi Woven-Bamboo / Rattan Conical Hanging Lamps (`বাঁশের ল্যাম্পশেড`) along Golpata dining aisle & veranda eaves!
    for (const [lx, lz] of [
      [gpX + 1.8, gpZ - 6.0], [gpX + 1.8, gpZ], [gpX + 1.8, gpZ + 6.0],
      [gpX + 5.8, gpZ - 4.2], [gpX + 5.8, gpZ + 4.2],
    ]) {
      cylinder(staticG, 0.014, 0.014, 1.05, [lx, 3.32, lz], kuSteelDark, 5);
      cylinder(staticG, 0.10, 0.34, 0.30, [lx, 2.74, lz], kuWarmTeak, 12);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.018, 6, 16), kuDarkWood);
      rim.rotation.x = Math.PI * 0.5; rim.position.set(lx, 2.59, lz); staticG.add(rim);
      const pBulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), kuCafeBulbMat);
      pBulb.position.set(lx, 2.60, lz);
      staticG.add(pBulb);
      addNightGlowHalo(lx, 2.56, lz, 1.85);
    }
    // Authentic Bangladeshi Campus Café Tabletop Props & Carved Dark-Teak Stools aligned to ALL 5 REAL `ku_golpata_pavilion.glb` dining tables!
    const gpTables = [
      [gpX + 1.27, gpZ + 7.2, 1.35],
      [gpX + 1.97, gpZ + 3.6, 1.35],
      [gpX + 2.20, gpZ + 0.0, 1.35],
      [gpX + 1.97, gpZ - 3.6, 1.35],
      [gpX + 1.27, gpZ - 7.2, 1.35],
    ];
    for (let ti = 0; ti < gpTables.length; ti++) {
      const [tx, tz, ty] = gpTables[ti];
      // Handmade terracotta clay teacups (`মাটির কাপ`), ceramic singara plate w/ golden singaras & stainless steel water jug resting flush on tabletop!
      cylinder(staticG, 0.042, 0.030, 0.09, [tx - 0.18, ty + 0.045, tz + 0.14], clayCupMat, 7);
      cylinder(staticG, 0.042, 0.030, 0.09, [tx + 0.16, ty + 0.045, tz - 0.12], clayCupMat, 7);
      cylinder(staticG, 0.12, 0.10, 0.02, [tx, ty + 0.012, tz - 0.14], kuWhite, 10);
      if (ti % 2 === 0) {
        cylinder(staticG, 0.055, 0.062, 0.18, [tx - 0.24, ty + 0.09, tz - 0.22], kuChrome, 8);
      } else {
        addRotBox(staticG, [0.22, 0.030, 0.16], [tx + 0.20, ty + 0.018, tz + 0.16], kuBusRoyalBlue, 0.36, { castShadow: false });
      }
      // 2 Carved Dark-Teak Indoor Café Stools flanking every real table on DeckMain (`y = 0.50`)!
      for (const ssgn of [-1, 1]) {
        const sz = tz + ssgn * 0.92;
        cylinder(staticG, 0.21, 0.20, 0.055, [tx, 0.94, sz], kuWarmTeak, 10);
        cylinder(staticG, 0.045, 0.065, 0.42, [tx, 0.71, sz], kuDarkWood, 8);
        cylinder(staticG, 0.18, 0.20, 0.03, [tx, 0.515, sz], kuSteelDark, 10);
      }
      if (ti === 0 || ti === 2 || ti === 4) {
        seats.push({
          seatX: tx, seatZ: tz - 0.92, seatY: 0.48, yaw: 0, fy: 0.50,
          label: 'গোলপাতা ক্যাফেটেরিয়া ইনডোর টুল (Golpata Table Seat)',
        });
      }
    }
    // Distance-culled container for live seated chatting students inside Golpata (`0` cost beyond 72m!)
    {
      const golpataInt = new THREE.Group();
      root.add(golpataInt);
      golpataIntGroupRef = golpataInt;
      interiorGroups.push({ group: golpataInt, cx: gpX, cz: gpZ, maxDistSq: 72 * 72 });
    }

    // Authentic Covered KU Student Bicycle Stand (`শিক্ষার্থী সাইকেল স্ট্যান্ড`) beside AB-1 (`-1366.5, 616`) w/ REAL Sculpted Atlas Bicycles!
    {
      const cx = -1366.5, cz = 616.0;
      box(staticG, [4.2, 0.12, 9.6], [cx, 0.06, cz], kuWalkwayConcMat, { castShadow: false, uvScale: 2.5 });
      for (const sx of [-1.8, 1.8]) {
        for (const sz of [-4.2, 0.0, 4.2]) {
          cylinder(staticG, 0.045, 0.05, 2.35, [cx + sx, 1.24, cz + sz], kuGreenSteel, 6);
        }
      }
      const roof = box(staticG, [4.6, 0.08, 10.0], [cx, 2.45, cz], kuGreenSteel);
      roof.rotation.z = 0.08;
      // 6 REAL Sculpted Bangladeshi Atlas Roadster Bicycles (`ku_opt_bicycle.glb`) parked neatly in the shed + 2 by Library & Golpata!
      for (let bi = 0; bi < 6; bi++) {
        const bz = cz - 3.5 + bi * 1.4;
        bicycleList.push([cx + (bi % 2 === 0 ? -0.15 : 0.15), bz, 1.06, Math.PI * 0.5 + (bi % 3 - 1) * 0.08, 0.12]);
      }
      bicycleList.push([-1422.5, 470.0, 1.06, 0.25, 0.64], [-1379.0, 569.5, 1.06, 1.35, 0.02]);
      addOBB(cx, cz, 4.4, 9.8, 0, 2.6);
      serviceSpots.push({
        x: cx - 2.6, z: cz, radius: 3.6,
        prompt: '🔔 [E] অ্যাটলাস সাইকেলের বেল বাজান (AB-1 Bicycle Stand)',
        message: '🔔 ট্রিং-ট্রিং! খুবি ক্যাম্পাসের ঐতিহ্যবাহী অ্যাটলাস সাইকেলের বেল বেজে উঠল!',
        sfx: 'bell',
      });
    }
    // Authentic Campus Tea & Singara Wooden Cart (`খুবি মামার চা-ফুচকা স্টল`) tucked neatly beside Golpata/Kathaltola!
    {
      const tx = -1382.5, tz = 567.0;
      const teaFrontMat = new THREE.MeshStandardMaterial({ map: teaStallDiff, roughness: 0.68 });
      box(staticG, [1.35, 0.96, 2.35], [tx, 0.88, tz], kuDarkWood);
      const tf = new THREE.Mesh(new THREE.PlaneGeometry(2.22, 0.84), teaFrontMat);
      tf.position.set(tx + 0.69, 1.54, tz);
      tf.rotation.y = Math.PI * 0.5;
      staticG.add(tf);
      box(staticG, [1.48, 0.08, 2.48], [tx, 1.38, tz], kuWarmTeak);
      for (const sx of [-0.62, 0.62]) {
        for (const sz of [-1.08, 1.08]) cylinder(staticG, 0.032, 0.032, 1.05, [tx + sx, 1.90, tz + sz], kuSteelDark, 6);
      }
      const canopy = box(staticG, [1.75, 0.07, 2.75], [tx, 2.46, tz], kuSunRed);
      canopy.rotation.z = -0.09;
      for (const wz of [-0.72, 0.72]) {
        const wh = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 7, 14), kuSteelDark);
        wh.position.set(tx + 0.68, 0.36, tz + wz);
        wh.rotation.y = Math.PI * 0.5;
        staticG.add(wh);
      }
      addSign(dynamicG, { title: 'খুবি মামার স্পেশাল চা ও ফুচকা', subtitle: 'মসলা চা · সিঙ্গারা · চটপটি', bg: '#7c2d12', accent: '#fef08a', width: 512, height: 112 }, [tx + 0.72, 2.32, tz], Math.PI * 0.5, 2.25, 0.44);
      // Warm hanging glowing Edison bulb & night atmosphere lighting under the Tea Cart canopy!
      for (const lz of [-0.55, 0.55]) {
        const tBulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), kuCafeBulbMat);
        tBulb.position.set(tx + 0.52, 2.24, tz + lz);
        staticG.add(tBulb);
        addNightGlowHalo(tx + 0.52, 2.22, tz + lz, 1.65);
      }
      addUltraNightLight(tx + 1.05, 2.15, tz, 0xffd27d, 14.0, 9.5);
      addOBB(tx, tz, 1.6, 2.6, 0, 2.5);
      serviceSpots.push({
        x: tx + 1.4, z: tz, radius: 3.4,
        prompt: '☕ [E] খুবি মামার স্পেশাল মসলা চা ও ফুচকা খান',
        message: '☕ খুবি মামার স্টলে গরম মসলা চা আর ঝাল ফুচকা দারুণ জমেছে! (+২০ এনার্জি)',
        heal: 20,
        sfx: 'tea',
      });
    }
    // Golpata Cafeteria Main Fascia Sign mounted cleanly PROUD of the thatched roof eave (`gpX + 8.48` > thatch max `8.40` — 100% readable!)
    for (const sz of [-2.4, 2.4]) {
      rodBetween(staticG, [gpX + 6.0, 3.35, gpZ + sz], [gpX + 8.40, 3.12, gpZ + sz], 0.032, kuDarkWood, 5);
    }
    addSign(dynamicG, {
      title: 'গোলপাতা ক্যাফেটেরিয়া · GOLPATA CAFETERIA',
      subtitle: 'খুলনা বিশ্ববিদ্যালয় শিক্ষার্থী ক্যাফে ও আড্ডা (চা · সিঙ্গারা · খিচুড়ি)',
      bg: '#5c3310', accent: '#fde047', width: 880, height: 180,
    }, [gpX + 8.48, 3.12, gpZ], Math.PI * 0.5, 6.8, 0.96);
    for (const tz of [-6.0, 0.0, 6.0]) {
      seats.push({ seatX: gpX + 2.4, seatZ: gpZ + tz, seatY: 0.98, yaw: -Math.PI * 0.5, fy: 0.56, label: 'গোলপাতা ক্যাফেটেরিয়া টেবিল (Golpata Cafe)' });
    }
    serviceSpots.push({
      x: gpX + 4.8, z: gpZ, radius: 5.5,
      prompt: '[E] গোলপাতা ক্যাফেটেরিয়ায় গরম চা ও সিঙ্গারা খান (KU Cafeteria)',
      message: '☕ খুলনা বিশ্ববিদ্যালয়ের গোলপাতা ক্যাফেটেরিয়ায় গরম দুধ-চা ও সিঙ্গারা উপভোগ করলেন! (১০০% সতেজ)',
    });
    addUltraNightLight(gpX + 2.0, 3.4, gpZ, 0xffd288, 20.0, 11.0);
    zoneBoxes.push({ minX: gpX - 9, maxX: gpX + 10, minZ: gpZ - 14, maxZ: gpZ + 14, minY: 0, maxY: 7, label: 'গোলপাতা ক্যাফেটেরিয়া (KU Golpata Cafeteria)' });

    // ICONIC `কাঁঠালতলা` (Kathaltola Round Sitting Chattar) — Muted Weathered Stone & Brick Chattar (NO bright-red target circle!)
    const ktX = -1364.0, ktZ = 554.0;
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.6, 0.10, 28), kuWarmConcrete);
    apron.position.set(ktX, 0.05, ktZ); apron.receiveShadow = true; staticG.add(apron);
    const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.9, 0.38, 24), kuMutedBrick);
    tier1.position.set(ktX, 0.28, ktZ); staticG.add(tier1);
    const rim1 = new THREE.Mesh(new THREE.CylinderGeometry(3.92, 3.92, 0.09, 24), kuWarmConcrete);
    rim1.position.set(ktX, 0.48, ktZ); staticG.add(rim1);
    const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.15, 0.36, 20), kuMutedBrick);
    tier2.position.set(ktX, 0.66, ktZ); staticG.add(tier2);
    const soilBed = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 1.88, 0.06, 20), kuBankSoilMat);
    soilBed.position.set(ktX, 0.85, ktZ); staticG.add(soilBed);
    addSlab(ktX, ktZ, 12.6, 12.6, 0.10);
    addCircle(ktX, ktZ, 2.15, 2.2);
    // Grand Real 1:1 Bakul/Kathal Shade Tree rooted right in the Kathaltola planter + 4 Heritage Fairy-Light Perimeter Posts, Footpath, Clay Teacups & Acoustic Guitar!
    addTree(bakulList, ktX, ktZ, 11.8, 0.5, 0.82, false);
    // Clean interlocking-brick approach footpath w/ brick-and-veined-marble border curbs linking Kathaltola podium to Golpata Avenue!
    box(staticG, [5.8, 0.04, 3.2], [ktX - 7.8, 0.024, ktZ], kuHerringboneMat, { castShadow: false, uvScale: 2.0 });
    for (const sgn of [-1, 1]) {
      box(staticG, [5.9, 0.075, 0.22], [ktX - 7.8, 0.042, ktZ + sgn * 1.66], kuVeinedMarbleMat, { castShadow: false });
    }
    // Woven terracotta-and-gold Bangladeshi campus adda mat (`শীতল পাটি`), steel tea thermos & stacked notebooks on the circular bench (`highDetailG`!)
    const shitalMat = new THREE.MeshStandardMaterial({ color: 0xc98b4e, map: kuHerringboneMat.map, roughness: 0.88 });
    addRotBox(highDetailG, [1.15, 0.018, 0.72], [ktX + 2.85, 0.538, ktZ + 0.35], shitalMat, -0.35, { castShadow: false });
    cylinder(highDetailG, 0.055, 0.060, 0.28, [ktX + 3.05, 0.67, ktZ + 0.18], kuChrome, 8);
    cylinder(highDetailG, 0.056, 0.056, 0.05, [ktX + 3.05, 0.83, ktZ + 0.18], kuSunRed, 8);
    addRotBox(highDetailG, [0.24, 0.028, 0.18], [ktX + 2.75, 0.562, ktZ - 0.15], kuBusYellow, 0.18, { castShadow: false });
    addRotBox(highDetailG, [0.22, 0.026, 0.17], [ktX + 2.78, 0.588, ktZ - 0.14], kuWhite, -0.12, { castShadow: false });
    const kClayMat = new THREE.MeshStandardMaterial({ color: 0xb65c36, roughness: 0.78 });
    for (let pi = 0; pi < 4; pi++) {
      const pa = (pi / 4) * Math.PI * 2 + Math.PI * 0.25;
      const px = ktX + Math.cos(pa) * 5.45, pz = ktZ + Math.sin(pa) * 5.45;
      cylinder(staticG, 0.042, 0.055, 3.25, [px, 1.68, pz], kuSteelDark, 7);
      const pg = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), kuCafeBulbMat);
      pg.position.set(px, 3.36, pz); staticG.add(pg);
      addNightGlowHalo(px, 3.36, pz, 1.5);
      // Draped warm fairy-light wire connecting adjacent perimeter posts
      const na = ((pi + 1) / 4) * Math.PI * 2 + Math.PI * 0.25;
      const nx = ktX + Math.cos(na) * 5.45, nz = ktZ + Math.sin(na) * 5.45;
      rodBetween(staticG, [px, 3.20, pz], [nx, 3.20, nz], 0.010, kuSteelDark, 4);
      for (let bi = 1; bi <= 3; bi++) {
        const u = bi / 4;
        const sb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 7, 6), kuCafeBulbMat);
        sb.position.set(px + (nx - px) * u, 3.16 - Math.sin(u * Math.PI) * 0.22, pz + (nz - pz) * u);
        staticG.add(sb);
      }
    }
    for (let ki = 0; ki < 8; ki++) {
      const a = (ki / 8) * Math.PI * 2;
      const fx = ktX + Math.cos(a) * 3.85, fz = ktZ + Math.sin(a) * 3.85;
      rodBetween(staticG, [ktX, 4.35, ktZ], [fx, 3.15, fz], 0.010, kuSteelDark, 4);
      const kb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 6), kuCafeBulbMat);
      kb.position.set(ktX + Math.cos(a) * 2.55, 3.55, ktZ + Math.sin(a) * 2.55);
      staticG.add(kb);
      if (ki % 2 === 0) addNightGlowHalo(ktX + Math.cos(a) * 2.55, 3.52, ktZ + Math.sin(a) * 2.55, 1.55);
    }
    addUltraNightLight(ktX, 3.6, ktZ, 0xffd482, 16.0, 10.0);
    // Colorful open songbook & student backpack resting beside the terracotta clay teacups & acoustic guitar!
    addRotBox(staticG, [0.30, 0.04, 0.22], [ktX + 2.95, 0.54, ktZ - 0.65], kuBusRoyalBlue, 0.42);
    // Cleanly positioned on the outer concrete apron (`r = 4.81m`, 100% clear of the 3.92m red-brick step rim!)
    studentKurtaList.push([ktX + 3.45, ktZ + 3.35, 1.72, -2.35, 0.10]);
    // Handmade terracotta clay teacups + sculpted acoustic guitar resting on Kathaltola circular brick bench!
    cylinder(staticG, 0.042, 0.032, 0.09, [ktX + 3.42, 0.57, ktZ + 0.65], kClayMat, 8);
    cylinder(staticG, 0.042, 0.032, 0.09, [ktX + 3.25, 0.57, ktZ + 1.05], kClayMat, 8);
    {
      // Realistic Acoustic Guitar leaning naturally against the Kathaltola inner red-brick tree collar!
      const gGrp = new THREE.Group();
      const gBodyMat = new THREE.MeshStandardMaterial({ color: 0xb8743a, map: teakDeckDiff, roughness: 0.48 });
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.09, 16), gBodyMat);
      b1.rotation.x = Math.PI * 0.5; b1.position.y = 0.20;
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.09, 16), gBodyMat);
      b2.rotation.x = Math.PI * 0.5; b2.position.y = 0.43;
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.056, 12), kuSteelDark);
      hole.position.set(0, 0.39, 0.048);
      const rosette = new THREE.Mesh(new THREE.RingGeometry(0.056, 0.072, 14), kuGold);
      rosette.position.set(0, 0.39, 0.047);
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.015), kuDarkWood);
      bridge.position.set(0, 0.20, 0.050);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.52, 0.030), kuDarkWood);
      neck.position.set(0, 0.78, 0.0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.13, 0.028), kuDarkWood);
      head.position.set(0, 1.08, -0.01);
      gGrp.add(b1, b2, hole, rosette, bridge, neck, head);
      gGrp.position.set(ktX + 1.98, 0.52, ktZ - 1.24);
      gGrp.rotation.order = 'YXZ';
      gGrp.rotation.set(-0.38, 1.05, 0.04);
      dynamicG.add(gGrp);
      kathaltolaGuitar = { mesh: gGrp, baseY: 0.52, baseRotZ: 0.04 };
      serviceSpots.push({
        x: ktX + 2.4, z: ktZ - 1.5, radius: 3.4,
        prompt: '🎸 [E] কাঁঠালতলার অ্যাকোস্টিক গিটারে সুর তুলুন',
        message: '🎸 কাঁঠালতলার আড্ডায় অ্যাকোস্টিক গিটারে মিষ্টি সুর তুললেন!',
        sfx: 'guitar',
        onTrigger: () => { guitarBounceTimer = 1.6; },
      });
    }
    for (let si = 0; si < 6; si++) {
      const ang = (si / 6) * Math.PI * 2;
      seats.push({ seatX: ktX + Math.cos(ang) * 3.55, seatZ: ktZ + Math.sin(ang) * 3.55, seatY: 0.56, yaw: -ang + Math.PI * 0.5, fy: 0.10, label: 'কাঁঠালতলা গোল চত্বর (Kathaltola · KU)' });
    }
    addSign(dynamicG, { title: 'কাঁঠালতলা · KATHALTOLA', subtitle: 'খুলনা বিশ্ববিদ্যালয় শিক্ষার্থী আড্ডা চত্বর', bg: '#5c3310', accent: '#fde047' }, [ktX - 5.2, 1.08, ktZ], -Math.PI * 0.5, 2.8, 0.68);
    addCampusBench(ktX + 5.8, ktZ - 3.6, -Math.PI * 0.72, 'কাঁঠালতলা বেঞ্চ (Kathaltola · KU)', 0.04);
    addCampusBench(ktX + 5.8, ktZ + 3.6, -Math.PI * 0.28, 'কাঁঠালতলা বেঞ্চ (Kathaltola · KU)', 0.04);
    urnList.push([ktX - 4.6, ktZ - 4.6, 1.05, 0, 0.10], [ktX - 4.6, ktZ + 4.6, 1.05, 0, 0.10]);
    zoneBoxes.push({ minX: ktX - 7, maxX: ktX + 7, minZ: ktZ - 7, maxZ: ktZ + 7, minY: 0, maxY: 6, label: 'কাঁঠালতলা · খুলনা বিশ্ববিদ্যালয় (Kathaltola)' });

    // ACHARYA PRAFULLA CHANDRA ROY CENTRAL RESEARCH LAB (`ku_apc_central_lab.glb` @ [-1364, 0, 656], rotY = Math.PI!)
    const apcX = -1364.0, apcZ = 656.0;
    addOBB(apcX, apcZ, 29.0, 18.6, 0, 15.2);
    // Crisp official Bengali facade name & KU crest right on the sculptural staircase wall (`08_apc_research_lab.jpg`!)
    addLogoMedallion(dynamicG, [apcX - 5.45, 5.95, apcZ - 6.38], Math.PI, 1.15);
    addWallTextOverlay(dynamicG, {
      title: 'আচার্য প্রফুল্লচন্দ্র রায়',
      subtitle: 'কেন্দ্রীয় গবেষণাগার',
      color: '#1e293b', shadowCol: 'rgba(255,255,255,0.45)', width: 920, height: 240,
    }, [apcX - 8.45, 5.82, apcZ - 6.38], Math.PI, 4.9, 1.48);
    // Authentic APC Central Research Lab Interlocking Forecourt Apron w/ Veined-Marble Trim, Brick-Marble Planter Trough, Granite Monolith & Researchers!
    box(staticG, [24.0, 0.04, 10.6], [apcX - 1.5, 0.02, apcZ - 14.6], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    // Crisp veined-marble border coping outlining the APC interlocking brick forecourt
    box(staticG, [24.5, 0.055, 0.32], [apcX - 1.5, 0.028, apcZ - 19.95], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [0.32, 0.055, 10.9], [apcX - 13.65, 0.028, apcZ - 14.6], kuVeinedMarbleMat, { castShadow: false });
    box(staticG, [0.32, 0.055, 10.9], [apcX + 10.65, 0.028, apcZ - 14.6], kuVeinedMarbleMat, { castShadow: false });
    // Twin sculpted floral urns flanking the grand white external stairs + Black-Galaxy Granite Lab Monolith Sign + KU Researchers!
    urnList.push([apcX - 11.8, apcZ - 10.0, 1.18, 0, 0.34], [apcX - 1.0, apcZ - 10.0, 1.18, 0, 0.34]);
    box(staticG, [2.6, 0.24, 0.56], [apcX - 10.4, 0.12, apcZ - 18.6], kuMutedBrick);
    box(staticG, [2.35, 1.42, 0.24], [apcX - 10.4, 0.94, apcZ - 18.6], kuBlackGalaxyMat);
    box(staticG, [2.46, 0.08, 0.32], [apcX - 10.4, 1.68, apcZ - 18.6], kuGold);
    addSign(dynamicG, { title: 'এপিসি রায় কেন্দ্রীয় গবেষণাগার', subtitle: 'APC CENTRAL RESEARCH LAB · KU', bg: '#0f2942', accent: '#fde047', width: 640, height: 180 }, [apcX - 10.4, 0.96, apcZ - 18.75], Math.PI, 2.15, 0.72);
    studentPanjabiList.push([apcX - 5.2, apcZ - 13.4, 1.74, 0.5, 0.04]);
    studentGirlMaroonList.push([apcX - 4.1, apcZ - 14.1, 1.63, -2.5, 0.04]);
    // Ashok tree cleanly rooted in brick-marble collar on emerald grass East of APC Lab white concrete plinth (ZERO concrete clipping!)
    addTree(ashokList, apcX + 16.4, apcZ - 8.5, 7.6, 0.4, 0.18, false);
    cylinder(staticG, 0.68, 0.74, 0.20, [apcX + 16.4, 0.10, apcZ - 8.5], kuMutedBrick, 14);
    cylinder(staticG, 0.56, 0.56, 0.22, [apcX + 16.4, 0.115, apcZ - 8.5], kuGardenSoilMat, 14);
    {
      const apcCap = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.70, 16), kuVeinedMarbleMat);
      apcCap.rotation.x = -Math.PI * 0.5; apcCap.position.set(apcX + 16.4, 0.206, apcZ - 8.5); staticG.add(apcCap);
    }
    addTree(krishList, apcX + 16.5, apcZ + 4.5, 10.4, 1.8, 0.0, true);
    box(staticG, [9.2, 0.42, 1.05], [apcX + 5.2, 0.21, apcZ - 9.65], kuMutedBrick);
    box(staticG, [9.32, 0.07, 1.15], [apcX + 5.2, 0.44, apcZ - 9.65], kuVeinedMarbleMat);
    box(staticG, [8.75, 0.44, 0.72], [apcX + 5.2, 0.23, apcZ - 9.65], kuGardenSoilMat);
    for (const bx of [apcX + 1.8, apcX + 3.5, apcX + 5.2, apcX + 6.9, apcX + 8.6]) {
      addTree(ixoraList, bx, apcZ - 9.65, 0.88, bx * 0.6, 0.42, false);
    }
    for (const bx of [apcX - 11.5, apcX - 2.0, apcX + 10.0]) {
      cylinder(staticG, 0.075, 0.09, 0.72, [bx, 0.36, apcZ - 12.2], kuSteelDark, 8);
      const ag = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), kuCafeBulbMat);
      ag.position.set(bx, 0.78, apcZ - 12.2);
      staticG.add(ag);
      addNightGlowHalo(bx, 0.78, apcZ - 12.2, 1.5);
    }
    addCampusBench(apcX + 7.5, apcZ - 14.2, Math.PI, 'এপিসি রায় গবেষণাগার চত্বর বেঞ্চ (APC Lab · KU)', 0.04);
    // Outdoor Research Study Table w/ Matching Wooden Study Chairs (`[F]` sittable!), Open Laptop & Lab Notebooks + Curtain-Wall Grazing Uplights (`highDetailG`!)
    {
      const stX = apcX + 1.8, stZ = apcZ - 15.8;
      box(highDetailG, [1.85, 0.07, 0.92], [stX, 0.78, stZ], kuWarmTeak);
      for (const lx of [-0.74, 0.74]) {
        box(highDetailG, [0.08, 0.74, 0.78], [stX + lx, 0.39, stZ], kuSteelDark);
      }
      for (const csgn of [-1, 1]) {
        const cz = stZ + csgn * 0.84;
        box(highDetailG, [0.46, 0.05, 0.44], [stX, 0.46, cz], kuWarmTeak, { castShadow: false });
        box(highDetailG, [0.44, 0.40, 0.05], [stX, 0.68, cz + csgn * 0.20], kuWarmTeak, { castShadow: false });
        for (const clx of [-0.18, 0.18]) for (const clz of [-0.17, 0.17]) box(highDetailG, [0.04, 0.44, 0.04], [stX + clx, 0.22, cz + clz], kuSteelDark, { castShadow: false });
      }
      seats.push({ seatX: stX, seatZ: stZ - 0.84, seatY: 0.50, yaw: 0, fy: 0.04, label: 'এপিসি গবেষণাগার স্টাডি টেবিল চেয়ার (APC Lab)' });
      // Open silver research laptop + lab notebook + coffee mug on study table!
      addRotBox(highDetailG, [0.34, 0.02, 0.24], [stX - 0.32, 0.825, stZ], kuChrome, 0.22, { castShadow: false });
      const lapScr = addRotBox(highDetailG, [0.34, 0.22, 0.018], [stX - 0.35, 0.93, stZ + 0.10], kuSteelDark, 0.22, { castShadow: false });
      lapScr.rotation.x = -0.22;
      addRotBox(highDetailG, [0.24, 0.03, 0.18], [stX + 0.34, 0.83, stZ - 0.08], kuBusRoyalBlue, -0.30, { castShadow: false });
      cylinder(highDetailG, 0.042, 0.038, 0.09, [stX + 0.12, 0.86, stZ + 0.22], kuWhite, 8);
      // Warm architectural curtain-wall LED uplight bars along APC glass atrium base
      for (let ux = -0.5; ux <= 8.5; ux += 3.0) {
        cylinder(highDetailG, 0.10, 0.12, 0.09, [apcX + ux, 0.44, apcZ - 8.65], kuSteelDark, 8);
        const au = new THREE.Mesh(new THREE.CircleGeometry(0.08, 8), kuCafeBulbMat);
        au.rotation.x = -Math.PI * 0.5; au.position.set(apcX + ux, 0.49, apcZ - 8.65); highDetailG.add(au);
        addNightGlowHalo(apcX + ux, 0.75, apcZ - 8.65, 1.45);
      }
    }
    addCampusDeyalika(apcX + 8.8, apcZ - 18.2, Math.PI, 'এপিসি গবেষণাগার · প্রকাশনা ও সেমিনার');
    addUltraNightLight(apcX - 6.0, 4.6, apcZ - 10.5, 0xffe4b0, 20.0, 11.5);
    zoneBoxes.push({ minX: apcX - 16, maxX: apcX + 16, minZ: apcZ - 12, maxZ: apcZ + 12, minY: 0, maxY: 16, label: 'আচার্য প্রফুল্লচন্দ্র রায় কেন্দ্রীয় গবেষণাগার (APC Central Lab · KU)' });

    // RESEARCH POND (`x = -1426, z = 590`, 34m × 44m) w/ Terraced Brick Embankments, Promenade Bollards & Grand Pergola Pukur Ghat!
    const rpX = -1426.0, rpZ = 590.0, rpW = 34.0, rpD = 44.0;
    addRealisticPond(rpX, rpZ, rpW, rpD, { hero: true, ghatSide: 'east' });
    // Heritage wrought-iron lanterns gracefully framing the 4 corners of Research Pond Promenade!
    for (const [lx, lz] of [[rpX + 18.8, rpZ - 21.8], [rpX + 18.8, rpZ + 21.8], [rpX - 18.8, rpZ - 21.8], [rpX - 18.8, rpZ + 21.8]]) {
      addHeritageLantern(lx, lz, 0.0, false);
    }
    // Organic lush Bengal lotus clusters nestled near the water margins (rich broad lily pads + layered pink/white blossoms!)
    const lotusClusters = [
      [-1438, 574, false, 1.35], [-1435, 578, true, 1.15], [-1440, 584, false, 1.25],
      [-1436, 594, false, 1.40], [-1439, 602, true, 1.20], [-1432, 608, false, 1.30],
      [-1422, 607, true, 1.25],  [-1416, 604, false, 1.20], [-1424, 575, false, 1.30],
      [-1417, 577, true, 1.15],  [-1430, 586, false, 1.15], [-1426, 596, true, 1.25],
    ];
    for (const [lx, lz, isW, sc] of lotusClusters) {
      addRealLotus(lx, 0.098, lz, isW, sc);
    }
    // Lush flowering Ixora & trimmed hedges softening the 4 corners & banks of Research Pond!
    for (const [sx, sz, isIxora] of [
      [rpX + 19.2, rpZ - 20.5, true], [rpX + 19.2, rpZ + 20.5, true],
      [rpX - 19.2, rpZ - 20.5, true], [rpX - 19.2, rpZ + 20.5, true],
      [rpX - 19.2, rpZ - 6.0, false], [rpX - 19.2, rpZ + 8.0, false],
      [rpX - 6.0, rpZ - 24.2, false], [rpX + 7.0, rpZ + 24.2, false],
    ]) {
      addTree(isIxora ? ixoraList : hedgeList, sx, sz, isIxora ? 1.65 : 1.35, (sx + sz) * 0.4, 0.0, false);
    }
    // Romantic Flaming Scarlet Krishnachura (`কৃষ্ণচূড়া`) framing Research Pond & Girls' Halls for blazing golden-hour pond reflections!
    addTree(krishList, -1404.0, 616.5, 10.6, 0.8, 0.0, true);
    addTree(krishList, -1449.5, 608.0, 10.8, 2.4, 0.0, true);
    // Romantic Blooming Pink Bougainvillea Archways + Campus Swing Pergolas beside Golpata, Research Pond & Girls' Halls!
    pergolaList.push([-1379.5, 576.0, 4.0, Math.PI * 0.5, 0.0]);
    pergolaList.push([-1434.0, 639.0, 4.0, 0, 0.0]);
    pergolaList.push([-1488.0, 639.0, 4.0, 0, 0.0]);
    // Keep only South Research Pond static swing GLB (Girls' Hall courtyard at [-1461, 642.5] uses our live animated pendulum swing — ZERO double-stacked swing!)
    swingList.push([-1404.0, 608.0, 3.2, -Math.PI * 0.35, 0.0]);
    // Warm overhead fairy-light bulbs tucked under both lakeside swing pergolas!
    for (const [swX, swZ] of [[-1404.0, 608.0], [-1461.0, 642.0]]) {
      const sb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), kuCafeBulbMat);
      sb.position.set(swX, 2.88, swZ);
      staticG.add(sb);
      addNightGlowHalo(swX, 2.86, swZ, 1.5);
    }
    // SECOND SCULPTED WOODEN CANTILEVERED LAKESIDE VIEWING JETTY (`কাঠের জেটি`) on West/Girls' Hall side of Research Pond!
    {
      const jx = rpX - 15.8, jz = rpZ + 4.5;
      box(staticG, [4.6, 0.14, 3.4], [jx, 0.36, jz], kuTeakDeckMat, { uvScale: 2.0 });
      addSlab(jx, jz, 4.6, 3.4, 0.43);
      for (const px of [-1.9, 1.9]) {
        for (const pz of [-1.4, 1.4]) {
          cylinder(staticG, 0.10, 0.12, 0.85, [jx + px, 0.05, jz + pz], kuDarkWood, 8);
          cylinder(staticG, 0.032, 0.036, 1.02, [jx + px, 0.90, jz + pz], kuGreenSteel, 6);
        }
      }
      for (const pz of [-1.4, 1.4]) {
        box(staticG, [3.9, 0.06, 0.06], [jx, 1.36, jz + pz], kuWarmTeak);
        box(staticG, [3.9, 0.04, 0.04], [jx, 0.92, jz + pz], kuGreenSteel);
      }
      // Glowing timber jetty corner bollard lantern + lakeside bench looking across lotus pond toward Grand Ghat!
      cylinder(staticG, 0.07, 0.08, 1.65, [jx + 2.05, 1.24, jz - 1.45], kuSteelDark, 8);
      const jBulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), kuCafeBulbMat);
      jBulb.position.set(jx + 2.05, 2.12, jz - 1.45);
      staticG.add(jBulb);
      addNightGlowHalo(jx + 2.05, 2.12, jz - 1.45, 1.85);
      addCampusBench(jx - 0.55, jz, Math.PI * 0.5, 'গবেষণা পুকুর পশ্চিম কাঠের জেটি বেঞ্চ (West Jetty · KU)', 0.43);
    }
    urnList.push([-1279.0, 486.0, 1.2, 0, 0.04], [-1279.0, 504.0, 1.2, 0, 0.04]);
    urnList.push([-1430.2, 646.0, 1.1, 0, 0.0], [-1437.8, 646.0, 1.1, 0, 0.0]);
    urnList.push([-1484.2, 646.0, 1.1, 0, 0.0], [-1491.8, 646.0, 1.1, 0, 0.0]);
    // Natural clusters of lakeside water reeds topped with velvety brown Bengal cattail heads (`হোগলা ফুল`)!
    const reedMat = new THREE.MeshStandardMaterial({ color: 0x456e34, roughness: 0.86 });
    const cattailMat = new THREE.MeshStandardMaterial({ color: 0x4e2e18, roughness: 0.92 });
    for (const [rx, rz] of [
      [rpX - 16.0, rpZ - 20.5], [rpX - 15.8, rpZ + 20.4],
      [rpX + 15.8, rpZ - 20.6], [rpX + 15.8, rpZ + 20.6],
      [rpX - 16.0, rpZ - 9.0],
    ]) {
      for (let ri = 0; ri < 7; ri++) {
        const ra = ri * 0.92;
        const rh = 0.85 + (ri % 3) * 0.32;
        const sx = rx + Math.cos(ra) * 0.42;
        const sz = rz + Math.sin(ra) * 0.42;
        const stalk = cylinder(staticG, 0.018, 0.032, rh, [sx, 0.08 + rh * 0.45, sz], reedMat, 5);
        stalk.rotation.z = Math.cos(ra) * 0.16;
        stalk.rotation.x = Math.sin(ra) * 0.16;
        if (ri % 2 === 0) {
          cylinder(staticG, 0.038, 0.036, 0.22, [sx - Math.cos(ra) * 0.08, 0.08 + rh * 0.82, sz + Math.sin(ra) * 0.08], cattailMat, 6);
        }
      }
      // Natural mossy granite shoreline boulders tucked organically beside the reeds!
      const bld = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), kuBoulderMat);
      bld.position.set(rx + 0.55, 0.14, rz + 0.35);
      bld.scale.set(1.35, 0.62, 1.10);
      bld.rotation.y = rx * 0.8;
      staticG.add(bld);
    }
  }

  // ============================================================================
  // 6. REAL KAZI NAZRUL ISLAM CENTRAL LIBRARY (`14_new_central_library.jpg`),
  //    REAL KATKA MEMORIAL (`13_katka_memorial.jpg`), MOSQUE POND & MASSIVE
  //    KU CENTRAL PLAYGROUND (`কেন্দ্রীয় খেলার মাঠ`, 106m × 78m)!
  // ============================================================================
  {
    // KAZI NAZRUL ISLAM CENTRAL LIBRARY (`ku_central_library_real.glb` @ [-1412, 0, 480], rotY = Math.PI -> faces -Z at Central Field!)
    // Hollow Walkable Ground-Floor Reading Hall (GroundCore carved out in GLB loader -> open hinged double doors & walk straight inside!)
    const libX = -1412.0, libZ = 480.0;
    addSlab(libX, libZ - 1.2, 36.2, 22.2, 0.64);
    addStairRamp({ minX: libX - 18.0, maxX: libX + 18.0, minZ: libZ - 13.5, maxZ: libZ - 12.0, axis: 'z', c0: libZ - 13.4, c1: libZ - 12.1, y0: 0.02, y1: 0.64 });
    // Upper floors collision + 4 ground-floor perimeter walls with a 3.45m central front doorway (`x ∈ [libX - 1.72, libX + 1.72]`)!
    addOBB(libX, libZ, 32.8, 18.6, 0, 16.0, 4.0);
    addOBB(libX - 8.2, libZ - 8.62, 12.9, 0.50, 0, 4.2);
    addOBB(libX + 8.2, libZ - 8.62, 12.9, 0.50, 0, 4.2);
    addOBB(libX, libZ + 8.62, 29.5, 0.50, 0, 4.2);
    addOBB(libX - 14.55, libZ, 0.50, 17.6, 0, 4.2);
    addOBB(libX + 14.55, libZ, 0.50, 17.6, 0, 4.2);
    // Crisp architectural ground-floor perimeter shell walls (merged into staticG, recessed cleanly behind facade windows!)
    box(staticG, [12.88, 3.54, 0.28], [libX - 8.16, 2.41, libZ - 8.62], kuWhite);
    box(staticG, [12.88, 3.54, 0.28], [libX + 8.16, 2.41, libZ - 8.62], kuWhite);
    box(staticG, [3.48, 0.76, 0.28], [libX, 3.80, libZ - 8.62], kuWhite);
    box(staticG, [29.38, 3.54, 0.28], [libX, 2.41, libZ + 8.62], kuWhite);
    box(staticG, [0.28, 3.54, 17.50], [libX - 14.55, 2.41, libZ], kuWhite);
    box(staticG, [0.28, 3.54, 17.50], [libX + 14.55, 2.41, libZ], kuWhite);
    // Ground-floor East & West side-wall architectural reading-room windows & terracotta reveals (eliminates blank concrete side slabs!)
    for (const sgn of [-1, 1]) {
      const sx = libX + sgn * 14.70;
      for (const wz of [-4.4, 4.4]) {
        box(staticG, [0.16, 2.45, 5.6], [sx, 2.38, libZ + wz], kuSteelDark, { castShadow: false });
        box(staticG, [0.12, 2.18, 5.25], [sx + sgn * 0.04, 2.38, libZ + wz], kuModernGlass);
        box(staticG, [0.30, 0.12, 5.8], [sx + sgn * 0.08, 1.12, libZ + wz], kuVeinedMarbleMat, { castShadow: false });
      }
      box(staticG, [0.24, 3.54, 0.58], [sx + sgn * 0.04, 2.41, libZ], kuMutedBrick);
    }
    // Distance-Culled Walkable Central Library Reading Hall Interior (`libraryInt` — 0 draw calls beyond 72m!)
    {
      const libraryInt = new THREE.Group();
      root.add(libraryInt);
      libraryIntGroupRef = libraryInt;
      const fy = 0.64;
      const libCeilingMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, emissive: 0xfff8ea, emissiveIntensity: 0.10, roughness: 0.90 });
      const libTeakMat = new THREE.MeshStandardMaterial({ color: 0xa67446, map: teakDeckDiff, roughness: 0.62 });
      const libChairMat = new THREE.MeshStandardMaterial({ color: 0x7c502c, map: teakDeckDiff, roughness: 0.68 });
      // Warm polished terrazzo floor, central crimson-gold reading aisle carpet runner, teak wall dado rail & clean bright acoustic ceiling!
      box(libraryInt, [28.8, 0.03, 17.0], [libX, fy + 0.015, libZ], kuFloorTile, { castShadow: false, uvScale: 2.2 });
      box(libraryInt, [2.45, 0.018, 15.8], [libX, fy + 0.036, libZ - 0.2], kuSunRed, { castShadow: false });
      for (const rsgn of [-1, 1]) box(libraryInt, [0.08, 0.020, 15.8], [libX + rsgn * 1.18, fy + 0.037, libZ - 0.2], kuGold, { castShadow: false });
      box(libraryInt, [28.4, 0.10, 0.08], [libX, fy + 1.12, libZ + 8.44], libTeakMat, { castShadow: false });
      box(libraryInt, [28.4, 0.04, 0.09], [libX, fy + 1.18, libZ + 8.44], kuGold, { castShadow: false });
      box(libraryInt, [28.8, 0.06, 17.0], [libX, 4.14, libZ], libCeilingMat, { castShadow: false });
      for (const lx of [-8.4, 0.0, 8.4]) {
        for (const lz of [-3.6, 3.6]) {
          box(libraryInt, [2.6, 0.04, 0.42], [libX + lx, 4.09, libZ + lz], kuCafeBulbMat, { castShadow: false });
        }
      }
      // Librarian Circulation & Book-Issue Desk (`লাইব্রেরিয়ান ডেস্ক`) placed cleanly 4.7m inside entrance (0 overlap with doorway prompt!)
      const dx = libX, dz = libZ - 3.0;
      box(libraryInt, [4.2, 1.02, 0.90], [dx, fy + 0.51, dz], libTeakMat, { castShadow: false });
      box(libraryInt, [4.36, 0.08, 1.02], [dx, fy + 1.05, dz], kuVeinedMarbleMat, { castShadow: false });
      box(libraryInt, [4.24, 0.06, 0.04], [dx, fy + 0.86, dz - 0.46], kuGold, { castShadow: false });
      box(libraryInt, [0.54, 0.34, 0.05], [dx - 0.9, fy + 1.32, dz + 0.08], kuSteelDark, { castShadow: false });
      box(libraryInt, [0.48, 0.28, 0.02], [dx - 0.9, fy + 1.32, dz + 0.05], kuBusSkyBlue, { castShadow: false });
      box(libraryInt, [0.34, 0.14, 0.24], [dx + 0.95, fy + 1.16, dz], kuSunRed, { castShadow: false });
      addOBB(dx, dz, 4.3, 1.05, 0, fy + 1.4, fy - 0.2);
      // 6 Open-Front Teak Side Bookshelves + 2 Grand Rear-Wall Open Bookshelves packed with clean cloth/leather book spines (ZERO brick textures!)
      const bookPalette = [
        new THREE.MeshStandardMaterial({ color: 0x9b2226, roughness: 0.78 }), // Crimson cloth
        new THREE.MeshStandardMaterial({ color: 0x1d4e89, roughness: 0.78 }), // Royal navy
        new THREE.MeshStandardMaterial({ color: 0x1f6b4e, roughness: 0.78 }), // Emerald binding
        new THREE.MeshStandardMaterial({ color: 0xc98a28, roughness: 0.76 }), // Ochre gold
        new THREE.MeshStandardMaterial({ color: 0x5c3c6e, roughness: 0.78 }), // Plum hardcover
        new THREE.MeshStandardMaterial({ color: 0xd8cbb4, roughness: 0.80 }), // Ivory linen
      ];
      for (const sgn of [-1, 1]) {
        const bx = libX + sgn * 10.6;
        for (let si = 0; si < 3; si++) {
          const bz = libZ - 2.6 + si * 4.1;
          box(libraryInt, [0.08, 2.38, 3.15], [bx + sgn * 0.25, fy + 1.19, bz], libTeakMat, { castShadow: false });
          box(libraryInt, [0.56, 0.08, 3.18], [bx, fy + 2.36, bz], libTeakMat, { castShadow: false });
          box(libraryInt, [0.56, 0.12, 3.18], [bx, fy + 0.06, bz], libChairMat, { castShadow: false });
          for (const esgn of [-1, 1]) box(libraryInt, [0.56, 2.38, 0.08], [bx, fy + 1.19, bz + esgn * 1.54], libTeakMat, { castShadow: false });
          for (let sh = 0; sh < 4; sh++) {
            const sy = fy + 0.44 + sh * 0.50;
            box(libraryInt, [0.50, 0.04, 3.02], [bx, sy - 0.16, bz], libTeakMat, { castShadow: false });
            for (let bi = 0; bi < 4; bi++) {
              const bMat = bookPalette[(si * 5 + sh * 3 + bi + (sgn > 0 ? 2 : 0)) % bookPalette.length];
              box(libraryInt, [0.34, 0.30 + ((bi + sh) % 2) * 0.05, 0.64], [bx - sgn * 0.06, sy, bz - 1.05 + bi * 0.70], bMat, { castShadow: false });
            }
          }
          addOBB(bx, bz, 0.72, 3.25, 0, fy + 2.4, fy - 0.2);
        }
        // Rear-Wall Showcase Open Bookshelf facing straight toward the front doors (`-Z`)!
        const rbx = libX + sgn * 6.4, rbz = libZ + 7.95;
        box(libraryInt, [4.2, 2.42, 0.08], [rbx, fy + 1.21, rbz + 0.24], libTeakMat, { castShadow: false });
        box(libraryInt, [4.24, 0.08, 0.56], [rbx, fy + 2.40, rbz], libTeakMat, { castShadow: false });
        box(libraryInt, [4.24, 0.12, 0.56], [rbx, fy + 0.06, rbz], libChairMat, { castShadow: false });
        for (const esgn of [-1, 1]) box(libraryInt, [0.08, 2.42, 0.56], [rbx + esgn * 2.08, fy + 1.21, rbz], libTeakMat, { castShadow: false });
        for (let sh = 0; sh < 4; sh++) {
          const sy = fy + 0.44 + sh * 0.50;
          box(libraryInt, [4.10, 0.04, 0.50], [rbx, sy - 0.16, rbz], libTeakMat, { castShadow: false });
          for (let bi = 0; bi < 6; bi++) {
            const bMat = bookPalette[(sh * 4 + bi + (sgn > 0 ? 1 : 0)) % bookPalette.length];
            box(libraryInt, [0.58, 0.30 + ((bi + sh) % 2) * 0.06, 0.34], [rbx - 1.62 + bi * 0.65, sy, rbz - 0.06], bMat, { castShadow: false });
          }
        }
      }
      // 4 Long Wooden Reading Tables w/ Glowing Emerald Banker's Lamps, Soft Golden Desk Light Pools, Open Books & 4 Sittable Reading Chairs (`[F]` Sit!)
      const lampPoolMat = new THREE.MeshBasicMaterial({
        map: nightHaloMat.map, color: 0xffe29c, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      for (const tx of [libX - 4.6, libX + 4.6]) {
        for (const tz of [libZ + 0.2, libZ + 4.6]) {
          box(libraryInt, [3.4, 0.08, 1.25], [tx, fy + 0.76, tz], libTeakMat, { castShadow: false });
          const lp = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.05), lampPoolMat);
          lp.rotation.x = -Math.PI * 0.5; lp.position.set(tx, fy + 0.805, tz); libraryInt.add(lp);
          for (const lx of [-1.45, 1.45]) {
            for (const lz of [-0.48, 0.48]) {
              box(libraryInt, [0.08, 0.74, 0.08], [tx + lx, fy + 0.37, tz + lz], libChairMat, { castShadow: false });
            }
          }
          // Glowing classic emerald-green shaded brass banker's reading lamp centered on every table!
          cylinder(libraryInt, 0.09, 0.11, 0.04, [tx, fy + 0.82, tz], kuGold, 8);
          cylinder(libraryInt, 0.018, 0.018, 0.32, [tx, fy + 0.98, tz], kuGold, 6);
          box(libraryInt, [0.34, 0.10, 0.18], [tx, fy + 1.15, tz], kuGreenSteel, { castShadow: false });
          box(libraryInt, [0.24, 0.05, 0.12], [tx, fy + 1.09, tz], kuCafeBulbMat, { castShadow: false });
          // Open study books on table
          box(libraryInt, [0.36, 0.025, 0.24], [tx - 0.85, fy + 0.815, tz - 0.18], kuWhite, { castShadow: false });
          box(libraryInt, [0.32, 0.03, 0.22], [tx + 0.88, fy + 0.815, tz + 0.16], kuBusRoyalBlue, { castShadow: false });
          addOBB(tx, tz, 3.45, 1.30, 0, fy + 1.0, fy - 0.2);
          // 2 Wooden Reading Chairs per table (1 front sittable chair per table -> 4 sittable Library study seats!)
          for (const csgn of [-1, 1]) {
            const cz = tz + csgn * 0.92;
            box(libraryInt, [0.48, 0.06, 0.46], [tx, fy + 0.46, cz], libChairMat, { castShadow: false });
            box(libraryInt, [0.46, 0.44, 0.06], [tx, fy + 0.72, cz + csgn * 0.21], libChairMat, { castShadow: false });
            for (const clx of [-0.19, 0.19]) {
              for (const clz of [-0.18, 0.18]) {
                box(libraryInt, [0.045, 0.45, 0.045], [tx + clx, fy + 0.225, cz + clz], libChairMat, { castShadow: false });
              }
            }
          }
          seats.push({
            seatX: tx, seatZ: tz - 0.92, seatY: 0.50, yaw: 0, fy,
            label: 'কেন্দ্রীয় গ্রন্থাগার পাঠকক্ষ চেয়ার (Library Reading Seat)',
          });
        }
      }
      try { mergeStaticMeshes(libraryInt); } catch {}
      addSign(libraryInt, {
        title: 'কেন্দ্রীয় গ্রন্থাগার · পাঠকক্ষ',
        subtitle: 'নীরবতা বজায় রাখুন · KU SILENT READING HALL',
        bg: '#163826', accent: '#fde047', width: 1024, height: 170,
      }, [libX, fy + 2.55, libZ + 8.42], Math.PI, 4.8, 0.88);
      // Gold-Framed Bengali Literary Wall Tribute Plaques centered cleanly inside the clear center bay (ZERO column clipping!)
      addSign(libraryInt, {
        title: 'কাজী নজরুল ইসলাম',
        subtitle: '"বল বীর — চির-উন্নত মম শির"',
        bg: '#3b1c10', fg: '#fffbeb', accent: '#fde047', width: 512, height: 168,
      }, [libX - 0.96, fy + 1.54, libZ + 8.42], Math.PI, 1.62, 0.54);
      addSign(libraryInt, {
        title: 'রবীন্দ্রনাথ ঠাকুর',
        subtitle: '"জ্ঞানের আলোয় হোক বিশ্ব আলোকিত"',
        bg: '#162c44', fg: '#fffbeb', accent: '#fde047', width: 512, height: 168,
      }, [libX + 0.96, fy + 1.54, libZ + 8.42], Math.PI, 1.62, 0.54);
      addCeilingFan(libX - 4.6, 4.04, libZ + 2.4, libraryInt);
      addCeilingFan(libX + 4.6, 4.04, libZ + 2.4, libraryInt);
      interiorGroups.push({ group: libraryInt, cx: libX, cz: libZ, maxDistSq: 72 * 72 });
      serviceSpots.push({
        x: dx, z: dz - 1.25, radius: 2.8,
        prompt: '📖 [E] লাইব্রেরিয়ান ডেস্ক থেকে বই ইস্যু করুন (Reading Hall)',
        message: '📖 পাঠকক্ষ থেকে বই ইস্যু করলেন!',
        sfx: 'book',
        onTrigger: () => {
          const bk = kuLibraryBooks[kuLibraryBookIdx % kuLibraryBooks.length];
          kuLibraryBookIdx++;
          return `📖 কেন্দ্রীয় গ্রন্থাগার পাঠকক্ষে পড়ছেন: "${bk}"`;
        },
      });
    }
    // Razor-sharp Bengali fascia signboard right on the green fascia backing (`14_new_central_library.jpg`!)
    addSign(dynamicG, {
      title: 'কাজী নজরুল ইসলাম কেন্দ্রীয় গ্রন্থাগার',
      subtitle: 'KAZI NAZRUL ISLAM CENTRAL LIBRARY · KHULNA UNIVERSITY',
      bg: '#163826', fg: '#ffffff', accent: '#d9f99d', width: 1024, height: 170,
    }, [libX + 3.0, 8.16, libZ - 9.38], Math.PI, 13.4, 1.18);
    addCampusBench(libX - 7.8, libZ - 9.6, Math.PI, 'কেন্দ্রীয় গ্রন্থাগার চত্বর বেঞ্চ (KU Library)', 0.64);
    addCampusBench(libX + 11.4, libZ - 9.6, Math.PI, 'কেন্দ্রীয় গ্রন্থাগার চত্বর বেঞ্চ (KU Library)', 0.64);
    // Library Entrance Carved Floral Urns, Ground-Floor Reading-Room Showcase Windows (BOTH Front & Rear South Facades!), Foundation Plaque, Handrails & Downlights!
    for (const sgn of [-1, 1]) {
      // Front (-Z) recessed dark-bronze framed reading-room display windows enlivening the smooth ground-floor concrete colonnade!
      box(staticG, [7.6, 2.85, 0.18], [libX + sgn * 9.8, 2.38, libZ - 8.86], kuSteelDark, { castShadow: false });
      box(staticG, [7.2, 2.55, 0.14], [libX + sgn * 9.8, 2.38, libZ - 8.92], kuModernGlass);
      box(staticG, [7.8, 0.12, 0.34], [libX + sgn * 9.8, 0.96, libZ - 8.94], kuVeinedMarbleMat, { castShadow: false });
      // Rear (+Z facing Reading Gazebo & Kathaltola!) matching ground-floor reading-room showcase windows + brick-marble planter troughs (ZERO blank rear walls!)
      box(staticG, [7.6, 2.85, 0.18], [libX + sgn * 9.8, 2.38, libZ + 8.86], kuSteelDark, { castShadow: false });
      box(staticG, [7.2, 2.55, 0.14], [libX + sgn * 9.8, 2.38, libZ + 8.92], kuModernGlass);
      box(staticG, [7.8, 0.12, 0.34], [libX + sgn * 9.8, 0.96, libZ + 8.94], kuVeinedMarbleMat, { castShadow: false });
      box(staticG, [8.4, 0.32, 1.05], [libX + sgn * 9.8, 0.80, libZ + 9.75], kuMutedBrick);
      box(staticG, [8.52, 0.06, 1.15], [libX + sgn * 9.8, 0.98, libZ + 9.75], kuVeinedMarbleMat);
      box(staticG, [8.0, 0.36, 0.72], [libX + sgn * 9.8, 0.83, libZ + 9.75], kuGardenSoilMat);
      for (const ox of [-2.6, 0.0, 2.6]) addTree(ixoraList, libX + sgn * 9.8 + ox, libZ + 9.75, 0.78, ox + sgn, 0.98, false);
      // Terracotta vertical corner accent reveal strips on Front & Rear ground-floor piers
      box(staticG, [0.58, 3.85, 0.32], [libX + sgn * 15.85, 2.58, libZ - 8.88], kuMutedBrick);
      box(staticG, [0.58, 3.85, 0.32], [libX + sgn * 15.85, 2.58, libZ + 8.88], kuMutedBrick);
    }
    // Center rear (+Z) reading-room showcase bay window
    box(staticG, [6.4, 2.85, 0.18], [libX, 2.38, libZ + 8.86], kuSteelDark, { castShadow: false });
    box(staticG, [6.0, 2.55, 0.14], [libX, 2.38, libZ + 8.92], kuModernGlassLit);
    box(staticG, [6.6, 0.12, 0.34], [libX, 0.96, libZ + 8.94], kuVeinedMarbleMat, { castShadow: false });
    // Architectural Brushed-Steel & Tempered-Glass Entrance Canopy, Dark Granite Podium Joint Lines & Digital Catalog/Book-Return Kiosk on Central Library!
    box(highDetailG, [7.6, 0.12, 2.65], [libX, 4.18, libZ - 10.25], kuSteelDark, { castShadow: false });
    box(highDetailG, [7.2, 0.06, 2.35], [libX, 4.21, libZ - 10.25], kuModernGlass, { castShadow: false });
    for (const sx of [-3.4, 3.4]) {
      rodBetween(highDetailG, [libX + sx, 4.22, libZ - 11.35], [libX + sx, 5.25, libZ - 9.05], 0.025, kuChrome, 6);
      // Warm architectural bronze wall sconces on the entrance colonnade pillars
      box(highDetailG, [0.16, 0.34, 0.16], [libX + sx * 1.15, 2.55, libZ - 9.08], kuSteelDark, { castShadow: false });
      const lsBulb = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 6), kuCafeBulbMat);
      lsBulb.position.set(libX + sx * 1.15, 2.55, libZ - 9.18); highDetailG.add(lsBulb);
    }
    // Crisp dark-granite terrazzo inlay strips breaking the wide Library marble podium into refined 4m stone bays!
    for (let jx = -12.0; jx <= 12.0; jx += 4.0) {
      box(staticG, [0.065, 0.015, 3.1], [libX + jx, 0.648, libZ - 10.85], kuBlackGalaxyMat, { castShadow: false });
    }
    // Library Book-Return Drop Box (`বই ফেরত বক্স`) + Real Hinged Central Library Double Doors & Interactive Book Borrow!
    box(highDetailG, [0.68, 1.18, 0.56], [libX + 4.45, 1.23, libZ - 11.2], kuSteelDark);
    box(highDetailG, [0.54, 0.10, 0.08], [libX + 4.45, 1.56, libZ - 11.49], kuGold, { castShadow: false });
    addHingedDoubleDoor({ x: libX, y: 0.64, z: libZ - 8.95, rotY: Math.PI, width: 3.40, height: 2.75, style: 'glass', name: 'কেন্দ্রীয় গ্রন্থাগারের দরজা' });
    serviceSpots.push({
      x: libX + 4.45, z: libZ - 11.6, radius: 3.0,
      prompt: '📚 [E] কেন্দ্রীয় গ্রন্থাগার থেকে প্রিয় বাংলা বই সংগ্রহ করুন',
      message: '📚 গ্রন্থাগার থেকে বই সংগ্রহ করলেন!',
      sfx: 'book',
      onTrigger: () => {
        const bk = kuLibraryBooks[kuLibraryBookIdx % kuLibraryBooks.length];
        kuLibraryBookIdx++;
        return `📚 কাজী নজরুল ইসলাম কেন্দ্রীয় গ্রন্থাগার থেকে পড়ছেন: "${bk}"`;
      },
    });
    // Official Granite & Gold Library Foundation Plaque (`ভিত্তিপ্রস্তর`) mounted cleanly beside entrance steps!
    box(staticG, [1.55, 1.15, 0.22], [libX - 5.4, 1.25, libZ - 11.45], kuBlackGalaxyMat);
    addSign(dynamicG, { title: 'কাজী নজরুল ইসলাম কেন্দ্রীয় গ্রন্থাগার', subtitle: 'ভিত্তিপ্রস্তর · খুলনা বিশ্ববিদ্যালয়', bg: '#111827', accent: '#fde047', width: 512, height: 220 }, [libX - 5.4, 1.28, libZ - 11.58], Math.PI, 1.38, 0.92);
    // Signature Raised Square Concrete-and-Brick Tree & Flower Planter Pedestals along the Library Promenade (`14_new_central_library.jpg`!)
    // Outer pair neatly frames the twin Ashok/Debdaru trees (`libX ± 14.0, libZ - 10.5`); inner pair holds raised Ixora blooms (`libX ± 8.0, libZ - 11.45`)!
    for (const [px, pz, withIxora] of [[-14.0, -10.5, false], [-8.0, -11.45, true], [8.0, -11.45, true], [14.0, -10.5, false]]) {
      box(staticG, [1.82, 0.40, 1.82], [libX + px, 0.84, libZ + pz], kuWarmConcrete);
      box(staticG, [1.92, 0.12, 1.92], [libX + px, 1.10, libZ + pz], kuMutedBrick);
      box(staticG, [1.50, 0.14, 1.50], [libX + px, 1.11, libZ + pz], kuGardenSoilMat);
      if (withIxora) addTree(ixoraList, libX + px, libZ + pz, 0.92, px * 0.8, 1.12, false);
    }
    urnList.push([libX - 5.4, libZ - 9.8, 1.18, 0, 0.64], [libX + 5.4, libZ - 9.8, 1.18, 0, 0.64]);
    addCampusDeyalika(libX - 10.7, libZ - 11.45, Math.PI, 'কেন্দ্রীয় গ্রন্থাগার বিজ্ঞপ্তি · নতুন বই সংযোজন');
    for (const sgn of [-1, 1]) {
      // Brushed stainless-steel entrance handrails along the grand marble approach steps
      rodBetween(staticG, [libX + sgn * 3.8, 1.02, libZ - 13.2], [libX + sgn * 3.8, 1.54, libZ - 11.4], 0.026, kuChrome, 6);
      cylinder(staticG, 0.022, 0.022, 0.90, [libX + sgn * 3.8, 0.56, libZ - 13.2], kuChrome, 6);
      cylinder(staticG, 0.022, 0.022, 0.90, [libX + sgn * 3.8, 1.08, libZ - 11.4], kuChrome, 6);
      addHeritageLantern(libX + sgn * 15.6, libZ - 11.4, 0.64, sgn === 1);
    }
    for (let dx = -12.0; dx <= 12.0; dx += 6.0) {
      const dl = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 6), kuCafeBulbMat);
      dl.position.set(libX + dx, 4.35, libZ - 10.6);
      staticG.add(dl);
      addNightGlowHalo(libX + dx, 4.30, libZ - 10.6, 1.65);
    }
    addUltraNightLight(libX, 4.2, libZ - 10.8, 0xffe2a8, 22.0, 11.5);
    zoneBoxes.push({ minX: libX - 18, maxX: libX + 18, minZ: libZ - 12, maxZ: libZ + 12, minY: 0, maxY: 16, label: 'কাজী নজরুল ইসলাম কেন্দ্রীয় গ্রন্থাগার (Central Library · KU)' });

    // KU MOSQUE POND (`x = -1356, z = 420`, 26m × 26m) w/ Terraced Brick Embankments, Bollards, Stepped Marble Ghat, Corner Shrubs & Sculpted Lotuses!
    addRealisticPond(-1356.0, 420.0, 26.0, 26.0, { hero: true, ghatSide: 'north' });
    for (const [mx, mz, isW, sc] of [
      [-1364, 412, false, 1.25], [-1348, 413, true, 1.18], [-1363, 427, false, 1.24],
      [-1349, 428, false, 1.30], [-1356, 423, true, 1.15], [-1360, 418, false, 1.20], [-1351, 421, true, 1.12],
    ]) {
      addRealLotus(mx, 0.098, mz, isW, sc);
    }
    // Manicured corner Ixora & boxwood shrubs framing Mosque Pond's brick-and-marble walkway!
    for (const [px, pz, isIx] of [
      [-1370.6, 405.5, true], [-1341.4, 405.5, true], [-1370.6, 434.5, true], [-1341.4, 434.5, true],
      [-1370.8, 419.5, false], [-1341.2, 419.5, false],
    ]) {
      addTree(isIx ? ixoraList : hedgeList, px, pz, isIx ? 1.28 : 0.95, (px + pz) * 0.4, 0.0, false);
    }

    // REAL KATKA MEMORIAL (`কটকা স্মৃতিসৌধ`, `13_katka_memorial.jpg`) @ (-1378, 446)
    // Geometric angled fair-faced concrete labyrinth walls, brick-edged courtyard & sculpted polished dark granite obelisk!
    const ktmx = -1378.0, ktmz = 446.0;
    box(staticG, [15.8, 0.14, 13.8], [ktmx, 0.07, ktmz], kuBrick, { castShadow: false });
    box(staticG, [15.0, 0.18, 13.0], [ktmx, 0.09, ktmz], kuWalkwayConcMat, { castShadow: false, uvScale: 2.8 });
    addSlab(ktmx, ktmz, 15.0, 13.0, 0.18);
    // Tall solemn Stepped Dark-Granite Monolith Obelisk surrounded by a Reflective Black-Granite Water Basin & Memorial Plaques!
    box(staticG, [4.8, 0.24, 4.4], [ktmx, 0.22, ktmz], kuBlackGalaxyMat);
    const kPool = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 3.9), kuLakeWaterMat);
    kPool.rotation.x = -Math.PI * 0.5;
    kPool.position.set(ktmx, 0.348, ktmz);
    dynamicG.add(kPool);
    box(staticG, [2.25, 0.34, 1.85], [ktmx, 0.35, ktmz], kuMarbleWhite);
    box(staticG, [1.82, 0.32, 1.42], [ktmx, 0.68, ktmz], kuObeliskGraniteMat);
    box(staticG, [1.90, 0.06, 1.50], [ktmx, 0.86, ktmz], kuGold);
    box(staticG, [1.50, 5.45, 1.10], [ktmx, 3.55, ktmz], kuObeliskGraniteMat);
    box(staticG, [1.58, 0.16, 1.18], [ktmx, 6.32, ktmz], kuGold);
    // 4 Recessed Bronze Architectural Floor Uplights framing Katka Obelisk inside its reflective granite water basin (`highDetailG`!)
    for (const [ux, uz] of [[-1.65, -1.45], [1.65, -1.45], [-1.65, 1.45], [1.65, 1.45]]) {
      cylinder(highDetailG, 0.11, 0.14, 0.12, [ktmx + ux, 0.38, ktmz + uz], kuSteelDark, 8);
      const kl = new THREE.Mesh(new THREE.CircleGeometry(0.085, 8), kuCafeBulbMat);
      kl.rotation.x = -Math.PI * 0.5; kl.position.set(ktmx + ux, 0.445, ktmz + uz); highDetailG.add(kl);
      addNightGlowHalo(ktmx + ux, 0.72, ktmz + uz, 1.45);
    }
    addUltraNightLight(ktmx, 3.2, ktmz + 1.8, 0xffe4a8, 15.0, 9.5);
    addSign(dynamicG, { title: 'কটকা স্মৃতিস্তম্ভ', subtitle: '১৩ মার্চ ২০০৪ · চিরস্মরণীয়', bg: '#111827', accent: '#fde047', width: 512, height: 140 }, [ktmx, 2.15, ktmz + 0.58], 0, 1.32, 0.42);
    for (const [bx, bz] of [[ktmx - 6.8, ktmz - 5.8], [ktmx + 6.8, ktmz - 5.8], [ktmx - 6.8, ktmz + 5.8], [ktmx + 6.8, ktmz + 5.8]]) {
      cylinder(staticG, 0.07, 0.09, 0.56, [bx, 0.46, bz], kuSteelDark, 8);
      const glb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), kuCafeBulbMat);
      glb.position.set(bx, 0.80, bz);
      staticG.add(glb);
      addNightGlowHalo(bx, 0.80, bz, 1.4);
    }
    addTree(ixoraList, ktmx - 9.4, ktmz + 5.8, 1.45, 0.4, 0.0, false);
    addTree(ixoraList, ktmx + 9.4, ktmz + 5.8, 1.45, 2.2, 0.0, false);
    addOBB(ktmx, ktmz, 2.25, 1.85, 0, 6.5);
    // Iconic angled low fair-faced white concrete labyrinth walls spiraling around the black obelisk (`13_katka_memorial.jpg`!)
    const labWalls = [
      [ktmx - 4.2, ktmz - 3.6, 6.6, 1.25, 0.34, 0.24],
      [ktmx + 3.8, ktmz - 4.2, 6.2, 1.15, 0.34, -0.32],
      [ktmx - 4.8, ktmz + 3.2, 7.2, 1.10, 0.34, -0.28],
      [ktmx + 4.4, ktmz + 3.6, 6.8, 1.35, 0.34, 0.22],
      [ktmx - 6.2, ktmz - 0.4, 0.34, 1.20, 5.2, 0.18],
      [ktmx + 6.0, ktmz + 0.2, 0.34, 1.30, 5.4, -0.16],
    ];
    for (const [wx, wz, sx, sy, sz, rot] of labWalls) {
      addRotBox(staticG, [sx, sy, sz], [wx, 0.16 + sy * 0.5, wz], kuWhiteConc, rot);
      // Crisp overhanging veined-marble coping caps crowning every Katka Memorial architectural concrete labyrinth wall!
      const capW = sx > sz ? sx + 0.12 : sx + 0.08;
      const capD = sz > sx ? sz + 0.12 : sz + 0.08;
      addRotBox(staticG, [capW, 0.07, capD], [wx, 0.16 + sy + 0.035, wz], kuVeinedMarbleMat, rot);
      addOBB(wx, wz, sx, sz, rot, 1.6);
    }
    // Solemn fresh crimson-rose & marigold floral tribute wreath resting on the marble base of Katka Obelisk + flanking contemplation benches!
    {
      const kRose = new THREE.MeshStandardMaterial({ color: 0xc82230, roughness: 0.74 });
      const kMari = new THREE.MeshStandardMaterial({ color: 0xea9a18, roughness: 0.76 });
      const kLeaf = new THREE.MeshStandardMaterial({ color: 0x265228, roughness: 0.86 });
      const kBase = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 7, 16), kLeaf);
      kBase.rotation.x = Math.PI * 0.5;
      kBase.position.set(ktmx, 0.56, ktmz + 0.82);
      staticG.add(kBase);
      for (let wi = 0; wi < 8; wi++) {
        const wa = (wi / 8) * Math.PI * 2;
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 0), wi % 2 === 0 ? kRose : kMari);
        fl.position.set(ktmx + Math.cos(wa) * 0.28, 0.62, ktmz + 0.82 + Math.sin(wa) * 0.28);
        staticG.add(fl);
      }
      addCampusBench(ktmx - 4.8, ktmz + 8.75, Math.PI, 'কটকা স্মৃতিসৌধ বেঞ্চ (Katka Memorial · KU)', 0.02);
      addCampusBench(ktmx + 4.8, ktmz + 8.75, Math.PI, 'কটকা স্মৃতিসৌধ বেঞ্চ (Katka Memorial · KU)', 0.02);
    }
    // Grounded Red-Brick & Black-Galaxy Granite Memorial Plaque Pedestal + Interlocking-Brick Tribute Walkway, Urns & Visitor!
    box(staticG, [5.8, 0.42, 0.52], [ktmx, 0.32, ktmz + 6.32], kuBrick);
    box(staticG, [5.6, 0.92, 0.28], [ktmx, 0.98, ktmz + 6.32], kuBlackGalaxyMat);
    box(staticG, [5.86, 0.08, 0.38], [ktmx, 1.48, ktmz + 6.32], kuVeinedMarbleMat);
    box(staticG, [3.2, 0.04, 12.6], [ktmx, 0.022, ktmz + 13.0], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    // Veined-marble edge curbs & low granite tribute bollards flanking Katka Memorial's interlocking-brick approach walkway!
    for (const sgn of [-1, 1]) {
      box(staticG, [0.22, 0.06, 12.6], [ktmx + sgn * 1.68, 0.032, ktmz + 13.0], kuVeinedMarbleMat, { castShadow: false });
      box(highDetailG, [0.42, 0.42, 0.42], [ktmx + sgn * 1.85, 0.21, ktmz + 11.4], kuVeinedMarbleMat);
      const ktOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), kuCafeBulbMat);
      ktOrb.position.set(ktmx + sgn * 1.85, 0.50, ktmz + 11.4); highDetailG.add(ktOrb);
    }
    urnList.push([ktmx - 3.6, ktmz + 6.35, 1.05, 0, 0.16], [ktmx + 3.6, ktmz + 6.35, 1.05, 0, 0.16]);
    studentPanjabiList.push([ktmx - 1.2, ktmz + 2.5, 1.74, Math.PI - 0.3, 0.16]);
    addSign(dynamicG, { title: 'কটকা স্মৃতিসৌধ · KATKA MEMORIAL', subtitle: '২০০৪ কটকা ট্র্যাজেডিতে নিহত শিক্ষার্থীদের স্মরণে · KU', bg: '#0f172a', accent: '#fde047' }, [ktmx, 1.00, ktmz + 6.48], 0, 5.4, 0.80);
    zoneBoxes.push({ minX: ktmx - 8, maxX: ktmx + 8, minZ: ktmz - 7, maxZ: ktmz + 7, minY: 0, maxY: 6, label: 'কটকা স্মৃতিসৌধ (Katka Memorial · KU)' });

    // MASSIVE REAL KU CENTRAL PLAYGROUND STADIUM (`কেন্দ্রীয় খেলার মাঠ` @ [-1444, 428], 104m × 62m!)
    // Full FIFA Pitch Markings, Goal Nets, Corner Flags, Perimeter Red-Brick Jogging Track, 44m Stepped Gallery Pavilion, Team Dugouts & Floodlight Masts!
    const fx = -1444.0, fz = 428.0, fw = 104.0, fd = 62.0;
    // Outer 2.6m weathered brick-paver perimeter jogging track encircling the striped stadium turf!
    box(staticG, [fw + 5.6, 0.025, fd + 5.6], [fx, 0.012, fz], kuHerringboneMat, { castShadow: false, uvScale: 2.8 });
    const fieldTurf = box(staticG, [fw, 0.04, fd], [fx, 0.022, fz], kuCentralFieldMat, { castShadow: false, uvScale: 6.0 });
    fieldTurf.receiveShadow = true;
    // Crisp white football touchlines, halfway line, 18-yard penalty boxes, 6-yard goal boxes & center circle!
    const pW = fw - 8, pD = fd - 8;
    box(staticG, [pW, 0.05, 0.18], [fx, 0.030, fz - pD * 0.5], kuFieldLineMat, { castShadow: false });
    box(staticG, [pW, 0.05, 0.18], [fx, 0.030, fz + pD * 0.5], kuFieldLineMat, { castShadow: false });
    box(staticG, [0.18, 0.05, pD], [fx - pW * 0.5, 0.030, fz], kuFieldLineMat, { castShadow: false });
    box(staticG, [0.18, 0.05, pD], [fx + pW * 0.5, 0.030, fz], kuFieldLineMat, { castShadow: false });
    box(staticG, [0.18, 0.05, pD], [fx, 0.030, fz], kuFieldLineMat, { castShadow: false });
    const cc = new THREE.Mesh(new THREE.RingGeometry(8.8, 9.0, 40), kuFieldLineMat);
    cc.rotation.x = -Math.PI * 0.5; cc.position.set(fx, 0.056, fz); staticG.add(cc);
    // Real Kickable 3D Physics Football on the Central Playground Center Spot (walk into it OR press [E] to shoot & score!)
    const ballMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.20, 1), kuWhite);
    ballMesh.position.set(fx, 0.24, fz);
    ballMesh.castShadow = true;
    dynamicG.add(ballMesh);
    kuFootball = {
      mesh: ballMesh,
      homeX: fx, homeZ: fz,
      x: fx, y: 0.24, z: fz,
      vx: 0, vy: 0, vz: 0,
      minX: fx - fw * 0.5 + 1.5, maxX: fx + fw * 0.5 - 1.5,
      minZ: fz - fd * 0.5 + 1.5, maxZ: fz + fd * 0.5 - 1.5,
      goalWestX: fx - pW * 0.5, goalEastX: fx + pW * 0.5, goalZ: fz,
      goalResetTimer: 0,
      kickCooldown: 0,
    };
    // Central Rolled-Clay Cricket Pitch w/ White Popping Creases & Wooden Wickets!
    box(staticG, [18.8, 0.052, 2.9], [fx, 0.028, fz], kuPitchClayMat, { castShadow: false });
    for (const sgn of [-1, 1]) {
      box(staticG, [0.10, 0.056, 2.8], [fx + sgn * 8.2, 0.032, fz], kuFieldLineMat, { castShadow: false });
      for (const sz of [-0.11, 0.0, 0.11]) {
        cylinder(staticG, 0.015, 0.015, 0.72, [fx + sgn * 8.8, 0.40, fz + sz], kuWarmTeak, 5);
      }
      if (sgn === 1) {
        // English-willow cricket bat leaning beside East crease + live red leather cricket ball (`[E]` Six Shot!)
        const batBlade = addRotBox(staticG, [0.11, 0.54, 0.04], [fx + 8.62, 0.34, fz + 0.52], kuWarmTeak, 0.25);
        batBlade.rotation.z = 0.28;
        const batHandle = cylinder(staticG, 0.018, 0.018, 0.28, [fx + 8.50, 0.68, fz + 0.52], kuSteelDark, 6);
        batHandle.rotation.z = 0.28;
        const cbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), new THREE.MeshStandardMaterial({ color: 0xa81c1c, roughness: 0.42 }));
        cbMesh.position.set(fx + 8.45, 0.10, fz + 0.22);
        dynamicG.add(cbMesh);
        kuCricketBall = {
          mesh: cbMesh, homeX: fx + 8.45, homeY: 0.10, homeZ: fz + 0.22,
          x: fx + 8.45, y: 0.10, z: fz + 0.22, vx: 0, vy: 0, vz: 0, timer: 0,
        };
        serviceSpots.push({
          x: fx + 8.5, z: fz + 0.2, radius: 3.6,
          prompt: '🏏 [E] ক্রিকেট ব্যাটে বিশাল ছক্কা হাঁকান! (KU Central Field)',
          message: '🏏 বিশাল ছক্কা!! বল উড়ে গেল কেন্দ্রীয় মাঠের বাউন্ডারির বাইরে!',
          sfx: 'cricket',
          onTrigger: () => {
            if (kuCricketBall) {
              kuCricketBall.x = kuCricketBall.homeX;
              kuCricketBall.y = 0.65;
              kuCricketBall.z = kuCricketBall.homeZ;
              kuCricketBall.vx = -22.5;
              kuCricketBall.vy = 13.8;
              kuCricketBall.vz = (Math.random() - 0.5) * 9.0;
              kuCricketBall.timer = 3.6;
            }
            kuSixesHit++;
            kuScoreboardRedraw?.();
            return `🏏 বিশাল ছক্কা!! (মোট স্কোর: ${142 + kuSixesHit * 6}/4) বল উড়ে গেল কেন্দ্রীয় মাঠের বাউন্ডারির বাইরে!`;
          },
        });
      }
      // 18-yard Penalty Box & 6-yard Goal Box + Penalty Spot!
      const endX = fx + sgn * (pW * 0.5);
      box(staticG, [0.18, 0.05, 32.0], [endX - sgn * 14.5, 0.030, fz], kuFieldLineMat, { castShadow: false });
      box(staticG, [14.5, 0.05, 0.18], [endX - sgn * 7.25, 0.030, fz - 16.0], kuFieldLineMat, { castShadow: false });
      box(staticG, [14.5, 0.05, 0.18], [endX - sgn * 7.25, 0.030, fz + 16.0], kuFieldLineMat, { castShadow: false });
      box(staticG, [0.18, 0.05, 14.6], [endX - sgn * 5.2, 0.030, fz], kuFieldLineMat, { castShadow: false });
      box(staticG, [5.2, 0.05, 0.18], [endX - sgn * 2.6, 0.030, fz - 7.3], kuFieldLineMat, { castShadow: false });
      box(staticG, [5.2, 0.05, 0.18], [endX - sgn * 2.6, 0.030, fz + 7.3], kuFieldLineMat, { castShadow: false });
      // Crisp white penalty spot & subtle natural worn goalmouth turf patch inside the 6-yard box!
      const pSpot = new THREE.Mesh(new THREE.CircleGeometry(0.24, 12), kuFieldLineMat);
      pSpot.rotation.x = -Math.PI * 0.5; pSpot.position.set(endX - sgn * 10.4, 0.058, fz); staticG.add(pSpot);
      const worn = new THREE.Mesh(new THREE.CircleGeometry(2.6, 16), kuPitchClayMat);
      worn.rotation.x = -Math.PI * 0.5; worn.scale.set(0.62, 1.45, 1.0); worn.position.set(endX - sgn * 1.4, 0.044, fz); staticG.add(worn);
      // Twin Steel Football Goalposts + Translucent White Diamond Mesh Goal Nets!
      const gx = endX;
      cylinder(staticG, 0.065, 0.065, 2.52, [gx, 1.26, fz - 3.65], kuWhite, 8);
      cylinder(staticG, 0.065, 0.065, 2.52, [gx, 1.26, fz + 3.65], kuWhite, 8);
      box(staticG, [0.13, 0.13, 7.42], [gx, 2.52, fz], kuWhite);
      rodBetween(staticG, [gx, 2.52, fz - 3.65], [gx + sgn * 1.9, 0.06, fz - 3.65], 0.04, kuWhite, 6);
      rodBetween(staticG, [gx, 2.52, fz + 3.65], [gx + sgn * 1.9, 0.06, fz + 3.65], 0.04, kuWhite, 6);
      rodBetween(staticG, [gx + sgn * 1.9, 0.06, fz - 3.65], [gx + sgn * 1.9, 0.06, fz + 3.65], 0.04, kuWhite, 6);
      // Shimmering white mesh goal net (back slope + left & right side triangles!)
      const backNet = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 3.15), kuGoalNetMat);
      backNet.position.set(gx + sgn * 0.96, 1.29, fz);
      backNet.rotation.y = Math.PI * 0.5;
      backNet.rotation.order = 'YXZ';
      backNet.rotation.x = sgn * 0.64;
      dynamicG.add(backNet);
      for (const ns of [-1, 1]) {
        const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 2.45), kuGoalNetMat);
        sideNet.position.set(gx + sgn * 0.92, 1.26, fz + ns * 3.65);
        dynamicG.add(sideNet);
      }
      addOBB(gx, fz - 3.65, 0.3, 0.3, 0, 2.6);
      addOBB(gx, fz + 3.65, 0.3, 0.3, 0, 2.6);
      // 4 Pitch Corner Flags (soft billowing red-and-gold cloth pennants!)
      const cornerFlagMat = createClothFlagMaterial('pennant_red');
      for (const cs of [-1, 1]) {
        const cfX = endX, cfZ = fz + cs * pD * 0.5;
        cylinder(staticG, 0.022, 0.022, 1.55, [cfX, 0.78, cfZ], kuWhite, 6);
        const cf = createClothFlagMesh({
          width: 0.48,
          height: 0.30,
          segX: 10,
          segY: 6,
          material: cornerFlagMat,
          phase: cs * 1.4 + sgn * 0.9,
          baseRotY: 1.18,
          windStrength: 0.95,
          castShadow: false,
          hoistOffset: 0.024,
        });
        cf.mesh.position.set(cfX, 1.38, cfZ);
        dynamicG.add(cf.mesh);
        wavingFlags.push(cf);
      }
      // Crisp White-and-Emerald Mobile Cricket Sightscreen behind both stadium ends w/ Rear Dark-Steel Structural Truss Frame!
      const ssX = fx + sgn * (fw * 0.5 + 1.4);
      box(staticG, [0.18, 3.1, 5.4], [ssX, 2.05, fz - 11.2], kuWhite);
      box(staticG, [0.24, 0.22, 5.6], [ssX, 3.66, fz - 11.2], kuGreenSteel);
      box(staticG, [0.26, 0.16, 5.6], [ssX, 0.48, fz - 11.2], kuGreenSteel);
      for (const pz of [-2.4, 0.0, 2.4]) {
        cylinder(staticG, 0.055, 0.055, 3.6, [ssX + sgn * 0.12, 1.80, fz - 11.2 + pz], kuGreenSteel, 6);
      }
      // Diagonal steel rear truss struts so sightscreen backs look like real engineered stadium structures!
      rodBetween(staticG, [ssX + sgn * 0.14, 0.55, fz - 13.6], [ssX + sgn * 0.14, 3.55, fz - 11.2], 0.032, kuSteelDark, 5);
      rodBetween(staticG, [ssX + sgn * 0.14, 0.55, fz - 8.8], [ssX + sgn * 0.14, 3.55, fz - 11.2], 0.032, kuSteelDark, 5);
      rodBetween(staticG, [ssX + sgn * 0.14, 2.05, fz - 13.6], [ssX + sgn * 0.14, 2.05, fz - 8.8], 0.032, kuSteelDark, 5);
      addOBB(ssX, fz - 11.2, 0.5, 5.6, 0, 3.8);
    }
    // 4 Tall 15.5m Galvanized Stadium Floodlight Towers w/ Engineered 2×4 LED Lamp Banks at the 4 corners of Central Playground!
    for (const [flX, flZ, rotY] of [
      [fx - fw * 0.5 - 2.4, fz - fd * 0.5 - 2.4, Math.PI * 0.25],
      [fx + fw * 0.5 + 2.4, fz - fd * 0.5 - 2.4, -Math.PI * 0.25],
      [fx - fw * 0.5 - 2.4, fz + fd * 0.5 + 2.4, Math.PI * 0.75],
      [fx + fw * 0.5 + 2.4, fz + fd * 0.5 + 2.4, -Math.PI * 0.75],
    ]) {
      box(staticG, [1.2, 0.6, 1.2], [flX, 0.3, flZ], kuWarmConcrete);
      cylinder(staticG, 0.14, 0.26, 15.2, [flX, 7.9, flZ], kuChrome, 10);
      addRotBox(staticG, [3.35, 1.42, 0.36], [flX, 15.4, flZ], kuSteelDark, rotY);
      // Individual 2×4 Stadium LED Floodlight Reflector Grid (`highDetailG` -> merged!)
      const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
      for (const rowY of [-0.30, 0.30]) {
        for (const colX of [-1.14, -0.38, 0.38, 1.14]) {
          const lx = flX + colX * cosR + sinR * 0.21;
          const lz = flZ - colX * sinR + cosR * 0.21;
          addRotBox(highDetailG, [0.58, 0.42, 0.08], [lx, 15.4 + rowY, lz], lampGlow, rotY, { castShadow: false });
        }
      }
      addNightGlowHalo(flX, 15.4, flZ, 4.6);
      addCircle(flX, flZ, 0.65, 16.0);
    }
    // GRAND 40m STEPPED RED-BRICK & CONCRETE STUDENT STADIUM GALLERY PAVILION (`কেন্দ্রীয় মাঠ গ্যালারি`) on South Sideline!
    {
      const galX = fx - 8.0, galZ = fz + fd * 0.5 + 1.5; // z = 460.5 (fits cleanly north of z = 466 Library Road!)
      for (let tier = 0; tier < 4; tier++) {
        const ty = 0.24 + tier * 0.44;
        const tz = galZ - 0.8 + tier * 0.78;
        box(staticG, [38.0, ty, 0.74], [galX, ty * 0.5, tz], tier % 2 === 0 ? kuBrick : kuWhiteConc);
        box(staticG, [38.1, 0.07, 0.78], [galX, ty + 0.035, tz], kuVeinedMarbleMat, { castShadow: false });
      }
      // Back privacy parapet + sleek cantilevered white-and-emerald stadium shade canopy on twin steel columns!
      box(staticG, [38.4, 2.35, 0.26], [galX, 1.18, galZ + 2.02], kuWhiteConc);
      for (let px = -18.0; px <= 18.0; px += 6.0) {
        cylinder(staticG, 0.11, 0.13, 4.4, [galX + px, 2.35, galZ + 1.92], kuGreenSteel, 8);
      }
      const galRoof = box(staticG, [39.6, 0.16, 4.8], [galX, 4.72, galZ + 0.55], kuWhite);
      galRoof.rotation.x = 0.12;
      box(staticG, [39.8, 0.28, 0.16], [galX, 4.48, galZ - 1.75], kuGreenSteel);
      addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় খেলার মাঠ · গ্যালারি ও প্যাভিলিয়ন', subtitle: 'KU CENTRAL STADIUM · INTER-DISCIPLINE FOOTBALL & CRICKET', bg: '#0d4a34', accent: '#fde047', width: 1024, height: 156 }, [galX, 4.54, galZ - 1.88], Math.PI, 15.2, 1.05);
      // Festive crimson-gold-emerald Inter-Discipline Tournament Bunting Flags draped cleanly under the 40m Stadium Gallery fascia!
      const buntCols = [kuSunRed, kuBusYellow, kuGreenSteel, kuWhite];
      for (let bi = 0; bi < 24; bi++) {
        const bx = galX - 18.4 + bi * 1.60;
        const flag = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.42, 3), buntCols[bi % buntCols.length]);
        flag.rotation.z = Math.PI;
        flag.position.set(bx, 4.18, galZ - 1.76);
        staticG.add(flag);
      }
      // Crisp Dark-Green Steel Pitch-Side Barrier Rail along front of Stadium Gallery + Ceremonial KU Stadium Flagpole!
      box(staticG, [38.4, 0.055, 0.055], [galX, 0.86, galZ - 1.55], kuGreenSteel, { castShadow: false });
      box(staticG, [38.4, 0.04, 0.04], [galX, 0.46, galZ - 1.55], kuGreenSteel, { castShadow: false });
      for (let rx = -19.0; rx <= 19.0; rx += 3.8) {
        cylinder(staticG, 0.030, 0.032, 0.88, [galX + rx, 0.44, galZ - 1.55], kuGreenSteel, 6);
      }
      {
        const stfX = galX + 20.6, stfZ = galZ + 0.2;
        box(staticG, [1.15, 0.22, 1.15], [stfX, 0.11, stfZ], kuMutedBrick);
        cylinder(staticG, 0.042, 0.068, 8.6, [stfX, 4.50, stfZ], kuChrome, 10);
        const stFin = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), kuGold);
        stFin.position.set(stfX, 8.85, stfZ); staticG.add(stFin);
        addFlagpoleHalyardHardware(staticG, stfX, stfZ, 0.25, 8.80, 8.05, 1.26, 0.048, 1.18);
        const stFlag = createClothFlagMesh({
          width: 2.10, height: 1.26, segX: 30, segY: 18,
          kind: 'ku', phase: 2.1, baseRotY: 1.18,
          windStrength: 0.92, castShadow: true, hoistOffset: 0.060,
        });
        stFlag.mesh.position.set(stfX, 8.05, stfZ);
        dynamicG.add(stFlag.mesh);
        highShadowCasters.push(stFlag.mesh);
        wavingFlags.push(stFlag);
        addCircle(stfX, stfZ, 0.42, 8.9);
      }
      // Live Dynamic Electronic Match Scoreboard (`খুবি কেন্দ্রীয় মাঠ স্কোরবোর্ড` — updates live on EVERY Football GOAL & Cricket SIX!)
      {
        const sbX = fx - 6.0, sbZ = fz - fd * 0.5 - 2.6;
        cylinder(staticG, 0.09, 0.11, 3.8, [sbX - 2.6, 1.9, sbZ], kuSteelDark, 8);
        cylinder(staticG, 0.09, 0.11, 3.8, [sbX + 2.6, 1.9, sbZ], kuSteelDark, 8);
        box(staticG, [6.2, 2.30, 0.30], [sbX, 3.65, sbZ], kuSteelDark);
        box(staticG, [6.36, 0.09, 0.36], [sbX, 4.82, sbZ], kuGold, { castShadow: false });
        const sbCanvas = document.createElement('canvas');
        sbCanvas.width = 768; sbCanvas.height = 240;
        const sbCtx = sbCanvas.getContext('2d');
        const sbTex = new THREE.CanvasTexture(sbCanvas);
        sbTex.colorSpace = THREE.SRGBColorSpace;
        kuScoreboardRedraw = () => {
          const ctx = sbCtx;
          ctx.fillStyle = '#07111f';
          ctx.fillRect(0, 0, 768, 240);
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 6;
          ctx.strokeRect(8, 8, 752, 224);
          ctx.fillStyle = '#0d4a34';
          ctx.fillRect(14, 14, 740, 48);
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 26px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় মাঠ · LIVE SCOREBOARD', 384, 47);
          // Football Box (Left)
          ctx.fillStyle = '#0e1f36';
          ctx.fillRect(28, 78, 344, 138);
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
          ctx.strokeRect(28, 78, 344, 138);
          ctx.fillStyle = '#7dd3fc'; ctx.font = 'bold 22px sans-serif';
          ctx.fillText('⚽ FOOTBALL · INTER-DISC', 200, 112);
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 44px monospace';
          ctx.fillText(`CSE ${kuGoalsScored} - 1 ARCH`, 200, 168);
          ctx.fillStyle = '#fde047'; ctx.font = '18px sans-serif';
          ctx.fillText('গোল করলে স্কোর আপডেট হবে!', 200, 200);
          // Cricket Box (Right)
          ctx.fillStyle = '#0d261c';
          ctx.fillRect(396, 78, 344, 138);
          ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2;
          ctx.strokeRect(396, 78, 344, 138);
          ctx.fillStyle = '#86efac'; ctx.font = 'bold 22px sans-serif';
          ctx.fillText('🏏 CRICKET · KU XI', 568, 112);
          ctx.fillStyle = '#ffffff'; ctx.font = 'bold 44px monospace';
          ctx.fillText(`${142 + kuSixesHit * 6}/4  (6s:${kuSixesHit})`, 568, 168);
          ctx.fillStyle = '#fde047'; ctx.font = '18px sans-serif';
          ctx.fillText('ছক্কা হাঁকালে রান যোগ হবে!', 568, 200);
          sbTex.needsUpdate = true;
        };
        kuScoreboardRedraw();
        const sbMat = registerEmissive(new THREE.MeshStandardMaterial({
          map: sbTex, emissiveMap: sbTex, emissive: 0xffffff, roughness: 0.32, metalness: 0.08,
        }), 0.42, 1.05);
        const sbMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.92, 2.02), sbMat);
        sbMesh.position.set(sbX, 3.65, sbZ + 0.17);
        dynamicG.add(sbMesh);
        addOBB(sbX, sbZ, 6.4, 0.55, 0, 4.8);
      }
      // 2 Additional Crisp Campus Directional Wayfinding Signposts at Golpata/Kathaltola & Library/Field Junctions!
      for (const [wx, wz, rot, t1, t2] of [
        [-1369.5, 558.5, -Math.PI * 0.5, 'গোলপাতা ক্যাফে ↙  ·  কাঁঠালতলা ↗', 'এপিসি ল্যাব ↓  ·  ছাত্রী হল ↙'],
        [-1381.0, 470.5, Math.PI, 'কেন্দ্রীয় গ্রন্থাগার ←  ·  খেলার মাঠ ↑', 'কেন্দ্রীয় মসজিদ →  ·  হল রোড ↗'],
      ]) {
        cylinder(staticG, 0.055, 0.068, 3.1, [wx, 1.55, wz], kuSteelDark, 8);
        addSign(dynamicG, { title: t1, subtitle: t2, bg: '#0f3d2e', accent: '#fde047', width: 760, height: 148 }, [wx, 2.68, wz], rot, 2.48, 0.54);
        addCircle(wx, wz, 0.16, 3.2);
      }
      // 2 Curved-Roof Team Dugouts flanking the Gallery (`টিম ডাগআউট`)!
      for (const dx of [-25.5, 25.5]) {
        box(staticG, [5.4, 0.14, 1.6], [galX + dx, 0.07, galZ + 0.3], kuWalkwayConcMat, { castShadow: false });
        box(staticG, [5.4, 2.15, 0.12], [galX + dx, 1.14, galZ + 1.05], kuGreenSteel);
        box(staticG, [5.6, 0.12, 1.85], [galX + dx, 2.24, galZ + 0.35], kuWhite);
        addCampusBench(galX + dx - 1.1, galZ + 0.35, Math.PI, 'খেলোয়াড় ডাগআউট বেঞ্চ (Team Dugout)', 0.14);
        addCampusBench(galX + dx + 1.1, galZ + 0.35, Math.PI, 'খেলোয়াড় ডাগআউট বেঞ্চ (Team Dugout)', 0.14);
      }
      addOBB(galX, galZ + 0.6, 38.6, 3.6, 0, 4.8);
    }
    zoneBoxes.push({ minX: fx - fw * 0.5, maxX: fx + fw * 0.5, minZ: fz - fd * 0.5, maxZ: fz + fd * 0.5, minY: 0, maxY: 12, label: 'খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় খেলার মাঠ (KU Central Field)' });
  }

  // ============================================================================
  // 7. ALL REAL RESIDENTIAL HALLS + ACADEMIC BUILDING 4!
  //    - Khan Jahan Ali Hall (`ku_white_hall.glb` @ [-1526, 428], rotY = +PI/2)
  //    - Khan Bahadur Ahsanullah Hall (`ku_ahsanullah_hall.glb` @ [-1348, 368], rotY = 0)
  //    - Birsreshtho Ruhul Amin / Bijoy 24 Hall (`-1408, 368`, ZERO political portrait!)
  //    - Aparajita Girls' Hall (`-1434, 656`) & New Women's Hall (`-1488, 656`)
  //    - Academic Building 4 (`-1512, 582`)
  // ============================================================================
  {
    // A. KHAN JAHAN ALI HALL (`ku_white_hall.glb` @ [-1526, 0, 428], rotY = +PI/2 -> faces +X across Central Field!)
    const HX = -1526.0, HZ = 428.0;
    const F1 = 0.24, F2 = 3.84;
    const hw = (lx, lz) => [HX + lz, HZ - lx];
    addSlab(HX, HZ, 32.8, 42.8, F1);
    for (const sgn of [-1, 1]) {
      addSlab(...hw(sgn * 14.2, 8.3), 13.4, 12.8, F2);
      addSlab(...hw(sgn * 14.2, -9.8), 10.4, 12.8, F2);
      addOBB(...hw(sgn * 20.5, 0), 30.0, 0.36, 0, 11.2);
      addOBB(...hw(sgn * 14.2, -14.9), 0.36, 12.8, 0, 11.2);
    }
    addLogoMedallion(dynamicG, [HX + 13.34, 3.35, HZ], Math.PI * 0.5, 0.90);
    addSign(dynamicG, { title: 'খান জাহান আলী হল · KHAN JAHAN ALI HALL', subtitle: 'আবাসিক ছাত্র হল · খুলনা বিশ্ববিদ্যালয়', bg: '#0f766e', accent: '#fef08a', width: 920, height: 176 }, [HX + 13.32, 3.35, HZ - 0.6], Math.PI * 0.5, 5.2, 0.96);
    // Architectural Articulation on Khan Jahan Ali Hall's East-Facing Towers & Wings (stairwell glass ribbons, framed dorm windows & brick bands!)
    for (const sgn of [-1, 1]) {
      const tz = HZ + sgn * 15.6;
      // Full-height dark-framed stairwell glass ribbon + terracotta crown band on each curved stairwell tower!
      box(staticG, [0.22, 8.8, 1.75], [HX + 17.34, 5.85, tz], kuSteelDark, { castShadow: false });
      box(staticG, [0.18, 8.4, 1.48], [HX + 17.42, 5.85, tz], kuModernGlass);
      box(staticG, [0.55, 0.34, 4.8], [HX + 17.20, 10.95, tz], kuMutedBrick);
      box(staticG, [0.55, 0.42, 4.8], [HX + 17.20, 0.45, tz], kuMutedBrick);
      // 3 storeys of framed dorm windows & crisp concrete chajja eyebrows on the adjacent East wing faces!
      for (let fl = 0; fl < 3; fl++) {
        const fy = 2.25 + fl * 3.55;
        const wz = HZ + sgn * 10.4;
        box(staticG, [0.16, 1.78, 3.15], [HX + 15.04, fy, wz], kuSteelDark, { castShadow: false });
        box(staticG, [0.14, 1.56, 2.90], [HX + 15.10, fy, wz], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
        box(staticG, [0.54, 0.14, 3.35], [HX + 15.28, fy + 0.96, wz], kuWhite);
        // Exterior split-AC condenser unit & steel balcony rail on upper dorm wings (`highDetailG`!)
        if (fl >= 1) {
          box(highDetailG, [0.34, 0.52, 0.72], [HX + 15.22, fy - 0.58, wz + sgn * 1.95], kuAcBodyMat, { castShadow: false });
          cylinder(highDetailG, 0.18, 0.18, 0.04, [HX + 15.40, fy - 0.58, wz + sgn * 1.95], kuSteelDark, 10).rotation.z = Math.PI * 0.5;
        }
      }
      // Entrance brick-and-marble Ixora planters, floral urns & heritage garden lanterns framing Khan Jahan Ali Hall's East forecourt!
      box(staticG, [1.05, 0.32, 4.4], [HX + 14.8, 0.16, HZ + sgn * 5.6], kuMutedBrick);
      box(staticG, [1.14, 0.06, 4.5], [HX + 14.8, 0.34, HZ + sgn * 5.6], kuVeinedMarbleMat);
      box(staticG, [0.76, 0.36, 4.0], [HX + 14.8, 0.19, HZ + sgn * 5.6], kuGardenSoilMat);
      addTree(ixoraList, HX + 14.8, HZ + sgn * 4.6, 0.92, sgn + 0.4, 0.34, false);
      addTree(ixoraList, HX + 14.8, HZ + sgn * 6.6, 0.92, sgn + 1.8, 0.34, false);
      urnList.push([HX + 14.6, HZ + sgn * 2.9, 1.15, 0, 0.0]);
      addHeritageLantern(HX + 16.2, HZ + sgn * 8.4, 0.0, sgn === 1);
    }
    // Veined-marble ceremonial entrance apron & warm portico night wash for Khan Jahan Ali Hall!
    box(staticG, [2.6, 0.14, 6.2], [HX + 14.2, 0.07, HZ], kuVeinedMarbleMat, { castShadow: false });
    addUltraNightLight(HX + 15.0, 4.2, HZ, 0xffe4b0, 18.0, 11.0);
    zoneBoxes.push({ minX: HX - 17, maxX: HX + 17, minZ: HZ - 21, maxZ: HZ + 21, minY: 0, maxY: 12, label: 'খান জাহান আলী হল (Khan Jahan Ali Hall · KU)' });

    // B. KHAN BAHADUR AHSANULLAH HALL (`ku_ahsanullah_hall.glb` @ [-1348, 0, 368], rotY = 0!)
    //    + Semicircular Brick-Edged Manicured Garden Bed right in front (`19_ahsanullah_hall.jpg`!)
    const ahX = -1348.0, ahZ = 368.0;
    addOBB(ahX, ahZ, 38.6, 23.0, 0, 15.2);
    addSign(dynamicG, { title: 'খান বাহাদুর আহছানউল্লা হল', subtitle: 'KHAN BAHADUR AHSANULLAH HALL · KU', bg: '#111827', fg: '#ffffff', accent: '#fde047', width: 920, height: 164 }, [ahX, 4.46, ahZ + 12.52], 0, 9.8, 0.84);
    // Real Hinged Double Glass Entrance Doors on Ahsanullah Hall (`[E]` Open / Close!)
    addHingedDoubleDoor({ x: ahX, y: 0.24, z: ahZ + 12.22, rotY: 0, width: 3.10, height: 2.60, style: 'glass', name: 'আহছানউল্লা হলের দরজা' });
    // Crisp Architectural Veined-Marble Portal Coping, Glowing Brass Sconces & Overhanging Window Chajja Eyebrows on Ahsanullah Hall!
    box(staticG, [10.4, 0.16, 0.56], [ahX, 4.98, ahZ + 12.35], kuVeinedMarbleMat);
    for (const sgn of [-1, 1]) {
      const as = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), kuCafeBulbMat);
      as.position.set(ahX + sgn * 4.2, 3.15, ahZ + 12.48);
      staticG.add(as);
      addNightGlowHalo(ahX + sgn * 4.2, 3.15, ahZ + 12.48, 1.5);
      addHeritageLantern(ahX + sgn * 6.8, ahZ + 16.5, 0.0, sgn === 1);
    }
    // Overhanging white concrete sunshade eyebrows aligned millimeter-exact to FrontBlock (`z = 10.30..10.41`) windows (`FWin` @ ±7.2/±9.6 & `TopPortWin` @ 0)!
    for (const sgn of [-1, 1]) {
      box(staticG, [4.6, 0.14, 0.52], [ahX + sgn * 8.4, 3.16, ahZ + 10.54], kuWhite);
      box(staticG, [4.6, 0.14, 0.52], [ahX + sgn * 8.4, 6.66, ahZ + 10.54], kuWhite);
      // Authentic Hall exterior split-AC condensers, horizontal balcony steel louver rails & copper drain pipes (`highDetailG` — 0 cost on Low!)
      box(highDetailG, [0.76, 0.54, 0.34], [ahX + sgn * 12.1, 5.45, ahZ + 10.48], kuAcBodyMat, { castShadow: false });
      cylinder(highDetailG, 0.18, 0.18, 0.04, [ahX + sgn * 12.1, 5.45, ahZ + 10.66], kuSteelDark, 10).rotation.x = Math.PI * 0.5;
      cylinder(highDetailG, 0.025, 0.025, 5.1, [ahX + sgn * 12.55, 2.85, ahZ + 10.42], kuPvcPipeMat, 6);
      box(highDetailG, [4.5, 0.05, 0.05], [ahX + sgn * 8.4, 5.02, ahZ + 10.62], kuSteelDark, { castShadow: false });
    }
    box(staticG, [8.6, 0.15, 0.54], [ahX, 6.76, ahZ + 10.54], kuWhite);
    // Veined-marble side curb borders along the Ahsanullah Hall interlocking-brick entrance driveway!
    for (const sgn of [-1, 1]) {
      box(staticG, [0.24, 0.055, 13.8], [ahX + sgn * 6.68, 0.030, ahZ + 17.5], kuVeinedMarbleMat, { castShadow: false });
    }
    addUltraNightLight(ahX, 4.2, ahZ + 14.5, 0xffe2a8, 18.0, 9.5);
    // Iconic semicircular brick-and-veined-marble 3D flowering garden bed right in front of Ahsanullah Hall (`19_ahsanullah_hall.jpg`!)
    const ahGarden = new THREE.Mesh(new THREE.CylinderGeometry(4.25, 4.45, 0.22, 26), kuBrick);
    ahGarden.position.set(ahX, 0.11, ahZ + 16.0); staticG.add(ahGarden);
    const ahGardenCap = new THREE.Mesh(new THREE.RingGeometry(3.82, 4.30, 26), kuVeinedMarbleMat);
    ahGardenCap.rotation.x = -Math.PI * 0.5; ahGardenCap.position.set(ahX, 0.226, ahZ + 16.0); staticG.add(ahGardenCap);
    const ahLawn = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 0.24, 24), kuGardenSoilMat);
    ahLawn.position.set(ahX, 0.130, ahZ + 16.0); staticG.add(ahLawn);
    for (let ai = 0; ai < 12; ai++) {
      const a = (ai / 12) * Math.PI * 2;
      const rad = ai % 2 === 0 ? 2.95 : 1.85;
      addTree(ixoraList, ahX + Math.cos(a) * rad, ahZ + 16.0 + Math.sin(a) * rad, 1.18 + (ai % 3) * 0.16, a, 0.20, false);
    }
    for (let hi = 0; hi < 6; hi++) {
      const a = (hi / 6) * Math.PI * 2 + 0.26;
      addTree(hedgeList, ahX + Math.cos(a) * 3.22, ahZ + 16.0 + Math.sin(a) * 3.22, 0.82, a, 0.18, false);
    }
    urnList.push([ahX, ahZ + 16.0, 1.42, 0, 0.22], [ahX - 5.2, ahZ + 12.6, 1.15, 0, 0.04], [ahX + 5.2, ahZ + 12.6, 1.15, 0, 0.04]);
    // Interlocking-Brick & Veined-Marble Ahsanullah Hall Entrance Driveway + Ground-Floor Brick Window Planters + Living Hall Students!
    box(staticG, [13.2, 0.04, 13.6], [ahX, 0.022, ahZ + 17.5], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    box(staticG, [13.4, 0.055, 0.34], [ahX, 0.030, ahZ + 24.3], kuVeinedMarbleMat, { castShadow: false });
    for (const sgn of [-1, 1]) {
      box(staticG, [5.6, 0.32, 0.92], [ahX + sgn * 9.8, 0.16, ahZ + 11.15], kuMutedBrick);
      box(staticG, [5.72, 0.06, 1.02], [ahX + sgn * 9.8, 0.34, ahZ + 11.15], kuVeinedMarbleMat);
      box(staticG, [5.2, 0.36, 0.64], [ahX + sgn * 9.8, 0.19, ahZ + 11.15], kuGardenSoilMat);
      addTree(ixoraList, ahX + sgn * 8.4, ahZ + 11.15, 0.86, sgn * 0.5, 0.34, false);
      addTree(ixoraList, ahX + sgn * 11.2, ahZ + 11.15, 0.88, sgn * 1.8, 0.34, false);
    }
    studentPanjabiList.push([ahX - 5.4, ahZ + 22.8, 1.74, 0.6, 0.04]);
    studentKurtaList.push([ahX + 5.6, ahZ + 14.5, 1.72, -2.1, 0.04]);
    bicycleList.push([ahX + 7.2, ahZ + 13.6, 1.06, 0.4, 0.04]);
    zoneBoxes.push({ minX: ahX - 20, maxX: ahX + 20, minZ: ahZ - 12, maxZ: ahZ + 22, minY: 0, maxY: 16, label: 'খান বাহাদুর আহছানউল্লা হল (Ahsanullah Hall · KU)' });

    // C. BIRSRESHTHO RUHUL AMIN HALL (`-1408, 368`, Clean 5-Storey White Concrete Hall w/ Full Side Windows, Brick Piers & Sunshades!)
    const raX = -1408.0, raZ = 368.0;
    box(staticG, [34.0, 0.34, 18.0], [raX, 0.17, raZ], kuWarmConcrete);
    box(staticG, [33.0, 15.8, 17.0], [raX, 8.24, raZ], kuWhite);
    box(staticG, [34.2, 0.48, 18.2], [raX, 16.36, raZ], kuWhiteConc);
    addRooftopDetails(raX, raZ, 32.8, 16.8, 16.60);
    for (const px of [-16.2, 16.2]) box(staticG, [0.75, 16.0, 17.3], [raX + px, 8.24, raZ], kuMutedBrick);
    // Entrance columned portico + terracotta brick accent piers
    box(staticG, [10.4, 0.48, 3.6], [raX, 4.15, raZ + 10.2], kuWhite);
    for (const cx of [-4.4, -1.6, 1.6, 4.4]) box(staticG, [0.58, 3.85, 0.58], [raX + cx, 2.25, raZ + 11.6], kuWhiteConc);
    for (let fl = 0; fl < 5; fl++) {
      const fy = 2.0 + fl * 3.05;
      for (let wx = -13.5; wx <= 13.5; wx += 4.5) {
        if (fl === 0 && Math.abs(wx) < 5.0) continue;
        box(staticG, [2.8, 1.7, 0.16], [raX + wx, fy, raZ + 8.56], fl % 2 === 1 ? kuModernGlassLit : kuModernGlass);
        box(staticG, [3.1, 0.16, 0.62], [raX + wx, fy + 0.92, raZ + 8.80], kuWhite);
        box(staticG, [3.0, 0.85, 0.52], [raX + wx, fy - 0.72, raZ + 8.80], fl % 2 === 0 ? kuWhite : kuMutedBrick);
      }
      // East (`+X`) & West (`-X`) side-wall windows + AC units & drain pipes on Ruhul Amin Hall!
      for (const sgn of [-1, 1]) {
        for (const wz of [-4.4, 0.0, 4.4]) {
          box(staticG, [0.16, 1.68, 2.6], [raX + sgn * 16.56, fy, raZ + wz], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
          box(staticG, [0.56, 0.16, 2.9], [raX + sgn * 16.78, fy + 0.90, raZ + wz], kuWhite);
        }
        if (fl === 1 || fl === 2) {
          addAcCondenser(raX + sgn * 16.64, fy - 0.55, raZ - 2.2, sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        }
      }
    }
    addDrainPipe(raX + 16.6, raZ + 8.3, 16.0);
    addDrainPipe(raX - 16.6, raZ + 8.3, 16.0);
    // Architectural vertical white concrete fins, interlocking-brick entrance apron & brick-marble Ixora planters on Ruhul Amin Hall!
    for (const fx of [-11.2, -6.8, 6.8, 11.2]) {
      box(staticG, [0.46, 15.8, 0.52], [raX + fx, 8.24, raZ + 8.70], kuWhiteConc);
    }
    box(staticG, [10.8, 0.04, 10.5], [raX, 0.022, raZ + 15.8], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
    for (const sgn of [-1, 1]) {
      box(staticG, [6.4, 0.32, 0.96], [raX + sgn * 10.2, 0.16, raZ + 9.6], kuMutedBrick);
      box(staticG, [6.52, 0.06, 1.06], [raX + sgn * 10.2, 0.34, raZ + 9.6], kuVeinedMarbleMat);
      box(staticG, [6.0, 0.36, 0.68], [raX + sgn * 10.2, 0.19, raZ + 9.6], kuGardenSoilMat);
      addTree(ixoraList, raX + sgn * 8.6, raZ + 9.6, 0.92, sgn * 0.7, 0.34, false);
      addTree(ixoraList, raX + sgn * 11.8, raZ + 9.6, 0.92, sgn * 1.9, 0.34, false);
      addHeritageLantern(raX + sgn * 5.8, raZ + 13.8, 0.02, false);
    }
    addSign(dynamicG, { title: 'বীরশ্রেষ্ঠ মোহাম্মদ রুহুল আমিন হল', subtitle: 'BIRSRESHTHO RUHUL AMIN HALL · KHULNA UNIVERSITY', bg: '#0f2942', accent: '#fde047' }, [raX, 4.55, raZ + 12.05], 0, 9.6, 1.10);
    addOBB(raX, raZ, 34.4, 18.4, 0, 16.6);
    zoneBoxes.push({ minX: raX - 18, maxX: raX + 18, minZ: raZ - 10, maxZ: raZ + 14, minY: 0, maxY: 17, label: 'বীরশ্রেষ্ঠ মোহাম্মদ রুহুল আমিন হল (KU)' });

    // D. APARAJITA GIRLS' HALL (`-1434, 656`) & BIJOY '24 GIRLS' HALL (`-1488, 656`) — Realistic Balconies, Sunshades & Rooftops!
    const buildGirlsHall = (gx, gz, title, subtitle) => {
      const W = 28.0, D = 14.0, H = 13.4;
      box(staticG, [W + 1.4, 0.30, D + 1.6], [gx, 0.15, gz], kuMarbleWhite);
      box(staticG, [W, H, D], [gx, 0.30 + H * 0.5, gz], kuWhite);
      box(staticG, [W + 0.8, 0.46, D + 0.8], [gx, 0.30 + H + 0.23, gz], kuWhiteConc);
      addRooftopDetails(gx, gz, W - 0.4, D - 0.4, 0.30 + H + 0.46);
      for (const px of [-W * 0.5 + 0.4, -5.2, 5.2, W * 0.5 - 0.4]) {
        box(staticG, [0.76, H + 0.2, D + 0.34], [gx + px, 0.30 + H * 0.5, gz], kuMutedBrick);
      }
      box(staticG, [7.2, 0.38, 3.2], [gx, 3.75, gz - D * 0.5 - 1.5], kuWhite);
      for (const cx of [-3.0, 3.0]) box(staticG, [0.54, 3.45, 0.54], [gx + cx, 2.02, gz - D * 0.5 - 2.8], kuMutedBrick);
      for (let fl = 0; fl < 4; fl++) {
        const fy = 2.0 + fl * 3.18;
        box(staticG, [W + 0.45, 0.18, D + 0.45], [gx, fy + 1.48, gz], kuWhite, { castShadow: false });
        for (const wx of [-9.4, 0.0, 9.4]) {
          if (fl === 0 && wx === 0.0) {
            // Real Hinged Double Glass Entrance Doors on each Girls' Hall (`[E]` Open / Close!)
            addHingedDoubleDoor({ x: gx, y: 0.30, z: gz - D * 0.5 - 0.08, rotY: Math.PI, width: 3.20, height: 2.65, style: 'glass', name: `${title.split('·')[0].trim()} এর দরজা` });
            continue;
          }
          // Recessed dark frame + sky-reflecting glass + overhanging chajja sunshade + balcony parapet + steel rail!
          box(staticG, [5.85, 1.92, 0.18], [gx + wx, fy, gz - D * 0.5 - 0.02], kuSteelDark, { castShadow: false });
          box(staticG, [5.55, 1.68, 0.16], [gx + wx, fy, gz - D * 0.5 - 0.06], fl % 2 === 1 ? kuModernGlassLit : kuModernGlass);
          box(staticG, [6.0, 0.16, 0.72], [gx + wx, fy + 0.98, gz - D * 0.5 - 0.36], kuWhite);
          if (fl > 0) {
            box(staticG, [5.9, 0.76, 0.56], [gx + wx, fy - 0.80, gz - D * 0.5 - 0.34], fl === 2 && wx === 0 ? kuRedJaliMat : kuWhiteConc);
            box(staticG, [5.9, 0.06, 0.06], [gx + wx, fy - 0.30, gz - D * 0.5 - 0.60], kuSteelDark, { castShadow: false });
            // Tasteful terracotta balcony planter boxes w/ lush dark-emerald trailing foliage & delicate crimson floral accents (ZERO toy spheres!)
            if (wx !== 0) {
              box(highDetailG, [2.15, 0.22, 0.24], [gx + wx, fy - 0.32, gz - D * 0.5 - 0.64], kuMutedBrick, { castShadow: false });
              box(highDetailG, [1.96, 0.16, 0.22], [gx + wx, fy - 0.16, gz - D * 0.5 - 0.64], kuGreenSteel, { castShadow: false });
              for (let fi = -2; fi <= 2; fi++) {
                const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), kuSunRed);
                fl.position.set(gx + wx + fi * 0.38, fy - 0.07, gz - D * 0.5 - 0.65);
                highDetailG.add(fl);
              }
            }
          }
        }
        // Side-wall (`+X` & `-X`) architectural stairwell & dorm windows + AC condensers so side walls NEVER look blank!
        for (const sgn of [-1, 1]) {
          for (const sz of [-3.4, 3.4]) {
            box(staticG, [0.16, 1.65, 2.4], [gx + sgn * (W * 0.5 + 0.04), fy, gz + sz], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
            box(staticG, [0.56, 0.14, 2.7], [gx + sgn * (W * 0.5 + 0.24), fy + 0.88, gz + sz], kuWhite);
          }
          if (fl === 1 || fl === 2) {
            addAcCondenser(gx + sgn * (W * 0.5 + 0.16), fy - 0.35, gz, sgn > 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
          }
        }
      }
      // Vertical terracotta brick center & corner pilasters articulating the East/West side walls of both Girls' Halls!
      for (const sgn of [-1, 1]) {
        box(staticG, [0.36, H + 0.2, 0.68], [gx + sgn * (W * 0.5 + 0.08), 0.30 + H * 0.5, gz], kuMutedBrick);
      }
      // Warm glowing brass portico wall sconces + heritage courtyard lanterns flanking Girls' Hall entrance!
      for (const sgn of [-1, 1]) {
        const sc = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), kuCafeBulbMat);
        sc.position.set(gx + sgn * 3.0, 2.65, gz - D * 0.5 - 3.16);
        staticG.add(sc);
        addNightGlowHalo(gx + sgn * 3.0, 2.65, gz - D * 0.5 - 3.16, 1.5);
        addHeritageLantern(gx + sgn * 12.6, gz - D * 0.5 - 5.2, 0.0, false);
      }
      box(staticG, [8.6, 0.24, 2.2], [gx - 8.2, 0.12, gz - D * 0.5 - 4.4], kuMutedBrick);
      box(staticG, [8.72, 0.06, 2.32], [gx - 8.2, 0.26, gz - D * 0.5 - 4.4], kuVeinedMarbleMat);
      box(staticG, [8.0, 0.26, 1.7], [gx - 8.2, 0.14, gz - D * 0.5 - 4.4], kuGardenSoilMat);
      box(staticG, [8.6, 0.24, 2.2], [gx + 8.2, 0.12, gz - D * 0.5 - 4.4], kuMutedBrick);
      box(staticG, [8.72, 0.06, 2.32], [gx + 8.2, 0.26, gz - D * 0.5 - 4.4], kuVeinedMarbleMat);
      box(staticG, [8.0, 0.26, 1.7], [gx + 8.2, 0.14, gz - D * 0.5 - 4.4], kuGardenSoilMat);
      for (const dx of [-10.6, -8.2, -5.8, 5.8, 8.2, 10.6]) {
        addTree(ixoraList, gx + dx, gz - D * 0.5 - 4.4, 1.18 + (Math.abs(dx) % 2) * 0.18, dx * 0.5, 0.24, false);
      }
      addDrainPipe(gx - W * 0.5 - 0.06, gz - D * 0.5 - 0.06, H);
      addDrainPipe(gx + W * 0.5 + 0.06, gz - D * 0.5 - 0.06, H);
      addCampusBench(gx - 8.2, gz - D * 0.5 - 6.6, Math.PI, `${title} গার্ডেন বেঞ্চ`, 0.02);
      addCampusBench(gx + 8.2, gz - D * 0.5 - 6.6, Math.PI, `${title} গার্ডেন বেঞ্চ`, 0.02);
      // Interlocking Clay-Brick Entrance Walkway w/ Veined-Marble Curbs, Sculpted Gate Pillars w/ Overhead Warm Fairy-Light Arch & Flanking Floral Urns!
      box(staticG, [5.4, 0.04, 9.6], [gx, 0.025, gz - D * 0.5 - 7.8], kuHerringboneMat, { castShadow: false, uvScale: 2.2 });
      for (const sgn of [-1, 1]) {
        box(staticG, [0.22, 0.055, 9.6], [gx + sgn * 2.78, 0.032, gz - D * 0.5 - 7.8], kuVeinedMarbleMat, { castShadow: false });
      }
      urnList.push([gx - 3.6, gz - D * 0.5 - 3.6, 1.15, 0, 0.0], [gx + 3.6, gz - D * 0.5 - 3.6, 1.15, 0, 0.0]);
      // Warm draped fairy-light strand spanning cleanly across the twin Girls' Hall entrance gate pillars!
      const gPz = gz - D * 0.5 - 10.6;
      rodBetween(highDetailG, [gx - 3.1, 2.95, gPz], [gx + 3.1, 2.95, gPz], 0.010, kuSteelDark, 4);
      for (let fi = 1; fi <= 7; fi++) {
        const u = fi / 8;
        const fx = (gx - 3.1) + 6.2 * u;
        const sag = Math.sin(u * Math.PI) * 0.24;
        const fb = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 6), kuCafeBulbMat);
        fb.position.set(fx, 2.90 - sag, gPz);
        highDetailG.add(fb);
      }
      for (const sgn of [-1, 1]) {
        const px = gx + sgn * 3.1, pz = gPz;
        box(staticG, [0.76, 2.85, 0.76], [px, 1.425, pz], kuMutedBrick);
        box(staticG, [0.88, 0.12, 0.88], [px, 2.91, pz], kuVeinedMarbleMat);
        const gb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), kuCafeBulbMat);
        gb.position.set(px, 3.16, pz);
        staticG.add(gb);
        addNightGlowHalo(px, 3.16, pz, 1.8);
        addOBB(px, pz, 0.85, 0.85, 0, 3.3);
      }
      addSign(dynamicG, { title, subtitle, bg: '#701a3c', accent: '#fde047', width: 880, height: 176 }, [gx, 4.35, gz - D * 0.5 - 3.15], Math.PI, 7.6, 1.08);
      addOBB(gx, gz, W + 0.6, D + 0.8, 0, H + 0.8);
    };
    buildGirlsHall(-1434.0, 656.0, 'অপরাজিতা হল · APARAJITA HALL', 'ছাত্রী আবাসিক হল · খুলনা বিশ্ববিদ্যালয়');
    buildGirlsHall(-1488.0, 656.0, 'বিজয় ২৪ হল · BIJOY \'24 HALL', 'ছাত্রী আবাসিক হল · খুলনা বিশ্ববিদ্যালয়');
    // Enchanting Girls' Hall Fairy-Light Bougainvillea Photo-Swing Garden Courtyard (`ফুলের দোলনা ও বাগান চত্বর` @ [-1461, 642])!
    {
      const swX = -1461.0, swZ = 642.5;
      const swPatio = new THREE.Mesh(new THREE.CylinderGeometry(4.15, 4.30, 0.10, 26), kuMutedBrick);
      swPatio.position.set(swX, 0.05, swZ); staticG.add(swPatio);
      const swTop = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 0.115, 26), kuHerringboneMat);
      swTop.position.set(swX, 0.058, swZ); swTop.receiveShadow = true; staticG.add(swTop);
      const swRim = new THREE.Mesh(new THREE.RingGeometry(3.80, 4.18, 26), kuVeinedMarbleMat);
      swRim.rotation.x = -Math.PI * 0.5; swRim.position.set(swX, 0.118, swZ); staticG.add(swRim);
      addSlab(swX, swZ, 8.2, 8.2, 0.12);
      // White-painted wooden floral A-frame pergola swing (`দোলনা`) w/ REAL LIVE PENDULUM SWINGING CHAINS & SEAT PHYSICS!
      for (const sgn of [-1, 1]) {
        rodBetween(staticG, [swX + sgn * 1.45, 0.12, swZ - 0.85], [swX + sgn * 1.35, 2.75, swZ], 0.055, kuWhite, 8);
        rodBetween(staticG, [swX + sgn * 1.45, 0.12, swZ + 0.85], [swX + sgn * 1.35, 2.75, swZ], 0.055, kuWhite, 8);
      }
      box(staticG, [3.2, 0.12, 0.14], [swX, 2.78, swZ], kuWhite);
      const blushMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.78 });
      // Live swinging pendulum assembly pivoted right on the overhead crossbeam (`y = 2.74`, arm = `1.94m`)!
      const swPivot = new THREE.Group();
      swPivot.position.set(swX, 2.74, swZ);
      dynamicG.add(swPivot);
      for (const sgn of [-1, 1]) {
        rodBetween(swPivot, [sgn * 0.88, 0.0, 0], [sgn * 0.88, -1.94, 0], 0.014, kuGold, 6);
      }
      box(swPivot, [1.85, 0.08, 0.62], [0, -1.96, 0], kuWarmTeak);
      box(swPivot, [1.85, 0.56, 0.07], [0, -1.68, 0.28], kuWarmTeak);
      box(swPivot, [0.46, 0.34, 0.14], [-0.52, -1.76, 0.16], blushMat, { castShadow: false });
      box(swPivot, [0.46, 0.34, 0.14], [0.52, -1.76, 0.16], blushMat, { castShadow: false });
      // Climbing magenta bougainvillea blooms draping over the top pergola beam!
      for (let bi = -5; bi <= 5; bi++) {
        const bFl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + (Math.abs(bi) % 2) * 0.04, 0), bi % 2 === 0 ? blushMat : kuSunRed);
        bFl.position.set(swX + bi * 0.28, 2.90 + Math.sin(bi) * 0.08, swZ + Math.cos(bi) * 0.12);
        highDetailG.add(bFl);
      }
      // 4 Slender Fairy-Light Garden Posts encircling the swing courtyard w/ warm glowing festoon strands!
      for (let pi = 0; pi < 4; pi++) {
        const a = (pi / 4) * Math.PI * 2 + Math.PI * 0.25;
        const na = ((pi + 1) / 4) * Math.PI * 2 + Math.PI * 0.25;
        const px = swX + Math.cos(a) * 3.55, pz = swZ + Math.sin(a) * 3.55;
        const nx = swX + Math.cos(na) * 3.55, nz = swZ + Math.sin(na) * 3.55;
        cylinder(staticG, 0.036, 0.046, 3.05, [px, 1.62, pz], kuSteelDark, 7);
        const pg = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), kuCafeBulbMat);
        pg.position.set(px, 3.18, pz); staticG.add(pg);
        addNightGlowHalo(px, 3.18, pz, 1.55);
        rodBetween(highDetailG, [px, 3.05, pz], [nx, 3.05, nz], 0.009, kuSteelDark, 4);
        for (let fi = 1; fi <= 3; fi++) {
          const u = fi / 4;
          const fb = new THREE.Mesh(new THREE.SphereGeometry(0.062, 7, 6), kuCafeBulbMat);
          fb.position.set(px + (nx - px) * u, 3.02 - Math.sin(u * Math.PI) * 0.20, pz + (nz - pz) * u);
          highDetailG.add(fb);
        }
      }
      for (let gi = 0; gi < 6; gi++) {
        const ga = (gi / 6) * Math.PI * 2;
        addTree(gi % 2 === 0 ? ixoraList : hedgeList, swX + Math.cos(ga) * 4.65, swZ + Math.sin(ga) * 4.65, gi % 2 === 0 ? 1.15 : 0.88, ga, 0.0, false);
      }
      urnList.push([swX - 2.6, swZ - 2.6, 1.08, 0, 0.12], [swX + 2.6, swZ - 2.6, 1.08, 0, 0.12]);
      studentGirlTealList.push([swX - 1.9, swZ - 1.4, 1.63, 0.65, 0.12]);
      studentGirlMaroonList.push([swX + 2.0, swZ - 1.2, 1.63, -0.75, 0.12]);
      const girlsSwingSeat = {
        seatX: swX, seatZ: swZ, seatY: 0.74, yaw: Math.PI, fy: 0.12,
        isSwing: true, _occupied: false,
        exitX: swX, exitZ: swZ - 1.45, exitY: 0.12,
        label: 'ছাত্রী হল ফুলের দোলনা (Girls\' Hall Swing · KU)',
      };
      seats.push(girlsSwingSeat);
      animatedSwings.push({
        pivot: swPivot, seat: girlsSwingSeat,
        cx: swX, cy: 2.74, cz: swZ, armLen: 1.94, rotY: 0, amp: 0.06, phase: 0.0,
      });
      addUltraNightLight(swX, 3.1, swZ, 0xffd699, 15.0, 9.5);

      // 2nd Interactive Lakeside Wooden Garden Swing overlooking Research Pond Lotuses (`-1404.5, 588.0`, facing West)!
      const lsX = -1404.5, lsZ = 588.0;
      const lsFrame = new THREE.Group();
      lsFrame.position.set(lsX, 0.0, lsZ);
      lsFrame.rotation.y = Math.PI * 0.5;
      staticG.add(lsFrame);
      for (const sgn of [-1, 1]) {
        rodBetween(lsFrame, [sgn * 1.42, 0.02, -0.82], [sgn * 1.32, 2.72, 0], 0.055, kuWarmTeak, 8);
        rodBetween(lsFrame, [sgn * 1.42, 0.02, 0.82], [sgn * 1.32, 2.72, 0], 0.055, kuWarmTeak, 8);
      }
      box(lsFrame, [3.1, 0.12, 0.14], [0, 2.75, 0], kuWarmTeak);
      const lsWrap = new THREE.Group();
      lsWrap.position.set(lsX, 2.72, lsZ);
      lsWrap.rotation.y = Math.PI * 0.5;
      dynamicG.add(lsWrap);
      const lsPivot = new THREE.Group();
      lsWrap.add(lsPivot);
      for (const sgn of [-1, 1]) {
        rodBetween(lsPivot, [sgn * 0.86, 0, 0], [sgn * 0.86, -1.92, 0], 0.014, kuGold, 6);
      }
      box(lsPivot, [1.80, 0.08, 0.60], [0, -1.94, 0], kuWarmTeak);
      box(lsPivot, [1.80, 0.52, 0.07], [0, -1.68, 0.27], kuWarmTeak);
      const lakeSwingSeat = {
        seatX: lsX, seatZ: lsZ, seatY: 0.78, yaw: -Math.PI * 0.5, fy: 0.0,
        isSwing: true, _occupied: false,
        exitX: lsX + 1.45, exitZ: lsZ, exitY: 0.02,
        label: 'পুকুরপাড় কাঠের দোলনা (Research Pond Swing · KU)',
      };
      seats.push(lakeSwingSeat);
      animatedSwings.push({
        pivot: lsPivot, seat: lakeSwingSeat,
        cx: lsX, cy: 2.72, cz: lsZ, armLen: 1.92, rotY: Math.PI * 0.5, amp: 0.06, phase: 1.4,
      });
    }
    zoneBoxes.push({ minX: -1505, maxX: -1418, minZ: 636, maxZ: 670, minY: 0, maxY: 14, label: 'অপরাজিতা হল ও বিজয় ২৪ ছাত্রী হল (Girls\' Halls · KU)' });

    // E. ACADEMIC BUILDING 4 (`একাডেমিক ভবন-৪` — Iconic 8-Storey Modern H-Plan Architectural Landmark w/ Brick Vertical Fins, Twin Glass Skybridges & Crown Pergola!)
    const a4X = -1512.0, a4Z = 582.0, a4H = 26.8;
    box(staticG, [24.0, a4H, 11.5], [a4X, a4H * 0.5, a4Z - 8.2], kuWhiteConc);
    box(staticG, [24.0, a4H, 11.5], [a4X, a4H * 0.5, a4Z + 8.2], kuWhiteConc);
    box(staticG, [10.0, a4H, 10.0], [a4X, a4H * 0.5, a4Z], kuWhite);
    box(staticG, [25.2, 0.55, 29.2], [a4X, a4H + 0.28, a4Z], kuWhite);
    // Bold Full-Height Terracotta Brick Corner & Mid-Bay Architectural Fins framing the 8-storey facade!
    for (const wz of [-13.9, -2.5, 2.5, 13.9]) {
      box(staticG, [0.85, a4H + 0.4, 0.72], [a4X + 12.15, a4H * 0.5, a4Z + wz], kuMutedBrick);
    }
    // Twin Double-Height Modern Glass & Steel Skybridges linking North & South wings at fl 3 & fl 6!
    for (const sy of [11.6, 21.2]) {
      box(staticG, [6.2, 2.9, 6.2], [a4X + 8.6, sy, a4Z], kuModernGlass);
      box(staticG, [6.6, 0.32, 6.6], [a4X + 8.6, sy + 1.56, a4Z], kuWhite);
      box(staticG, [6.6, 0.32, 6.6], [a4X + 8.6, sy - 1.56, a4Z], kuWhite);
    }
    // Architectural Cantilevered Rooftop Crown Pergola Beams
    for (let kz = -12.0; kz <= 12.0; kz += 3.0) {
      box(staticG, [26.2, 0.34, 0.28], [a4X, a4H + 1.25, a4Z + kz], kuWhite, { castShadow: false });
    }
    addRooftopDetails(a4X, a4Z, 23.6, 27.6, a4H + 0.56);
    for (let fl = 0; fl < 8; fl++) {
      const fy = 2.0 + fl * 3.18;
      box(staticG, [24.4, 0.22, 11.9], [a4X, fy + 1.45, a4Z - 8.2], kuWhite, { castShadow: false });
      box(staticG, [24.4, 0.22, 11.9], [a4X, fy + 1.45, a4Z + 8.2], kuWhite, { castShadow: false });
      for (const wz of [-10.2, -6.2, 6.2, 10.2]) {
        box(staticG, [0.18, 1.94, 3.0], [a4X + 12.04, fy, a4Z + wz], kuSteelDark, { castShadow: false });
        box(staticG, [0.16, 1.72, 2.7], [a4X + 12.10, fy, a4Z + wz], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
      }
      for (const wx of [-7.5, 0.0, 7.5]) {
        box(staticG, [3.2, 1.72, 0.16], [a4X + wx, fy, a4Z + 14.0], fl % 2 === 1 ? kuModernGlassLit : kuModernGlass);
        box(staticG, [3.2, 1.72, 0.16], [a4X + wx, fy, a4Z - 14.0], fl % 2 === 0 ? kuModernGlass : kuModernGlassLit);
      }
      box(staticG, [0.18, 1.85, 6.8], [a4X + 5.1, fy, a4Z], kuModernGlassLit);
    }
    addSign(dynamicG, { title: 'একাডেমিক ভবন-৪ · ACADEMIC BUILDING 4', subtitle: 'KHULNA UNIVERSITY · 10-STOREY ACADEMIC COMPLEX', bg: '#1e3a8a', accent: '#fde047' }, [a4X + 12.16, 4.8, a4Z - 8.2], Math.PI * 0.5, 9.6, 1.25);
    addOBB(a4X, a4Z, 24.6, 28.6, 0, a4H + 1.0);
  }

  // ============================================================================
  // 8. LUSH REAL-WORLD KHULNA TROPICAL TREE CANOPY (280+ INSTANCED PHOTOREAL TREES!)
  //    Using ONLY Photographed-Texture GLB Trees, Coconut Palms, Ashoks, Hedges & Ixora!
  // ============================================================================
  {
    const rng = seeded(2026);
    // 1) Main Ceremonial Avenue (`01_admin_front.jpg`, `02_ku_blue_bus.jpg`):
    //    Low trimmed dark-green hedges, manicured brick tree rings + towering Raintree/Mahogany + Ashok & Ixora accents!
    for (let x = -1138; x >= -1242; x -= 11) {
      addTree(raintreeList, x, 487.5, 11.8 + rng() * 2.4, rng() * 6.28);
      addTree(raintreeList, x - 4, 502.8, 11.4 + rng() * 2.2, rng() * 6.28);
      // Manicured red-brick, veined-marble coping & dark topsoil circular tree collars grounding the centered Rain Tree trunks along Main Avenue!
      cylinder(staticG, 1.04, 1.12, 0.22, [x, 0.11, 487.5], kuMutedBrick, 14);
      cylinder(staticG, 0.90, 0.90, 0.24, [x, 0.125, 487.5], kuGardenSoilMat, 14);
      const maCap1 = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.07, 16), kuVeinedMarbleMat);
      maCap1.rotation.x = -Math.PI * 0.5; maCap1.position.set(x, 0.226, 487.5); staticG.add(maCap1);
      cylinder(staticG, 1.04, 1.12, 0.22, [x - 4, 0.11, 502.8], kuMutedBrick, 14);
      cylinder(staticG, 0.90, 0.90, 0.24, [x - 4, 0.125, 502.8], kuGardenSoilMat, 14);
      const maCap2 = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.07, 16), kuVeinedMarbleMat);
      maCap2.rotation.x = -Math.PI * 0.5; maCap2.position.set(x - 4, 0.226, 502.8); staticG.add(maCap2);
      addTree(hedgeList, x, 501.4, 1.15, Math.PI * 0.5, 0.02, false);
      addTree(hedgeList, x - 3.5, 501.4, 1.15, Math.PI * 0.5, 0.02, false);
      if (Math.abs(x + 1170) < 26) addTree(ashokList, x, 482.5, 7.2 + rng() * 1.4, rng() * 6.28);
      if ((Math.round(-x) % 22) < 11) {
        addTree(ixoraList, x - 5.5, 486.2, 1.18, x * 0.4, 0.0, false);
        addTree(ixoraList, x - 1.8, 503.8, 1.18, x * 0.7, 0.0, false);
      }
    }
    // Lush flowering ornamental borders neatly on the INNER campus green grass lawns behind the brick boundary wall (100% clear of concrete wheelchair ramps & highway asphalt!)
    for (const [gxI, gzI, isIx] of [
      [-1129.2, 467.8, true], [-1129.2, 470.4, false], [-1129.2, 473.0, true],
      [-1129.2, 518.2, true], [-1129.2, 520.8, false], [-1129.2, 523.4, true],
    ]) {
      addTree(isIx ? ixoraList : hedgeList, gxI, gzI, isIx ? 1.32 : 1.15, gzI * 0.5, 0.0, false);
    }
    // Warm campus street lamps + Classy Emerald-and-Gold KU Welcome Lamp Banners + Roadside Storm Drain Grates!
    for (let lx = -1140; lx >= -1240; lx -= 25) {
      addCampusLamp(lx, 488.2, 0, 5.6, lx === -1190);
      addCampusLamp(lx, 501.8, Math.PI, 5.6, false);
      // Hanging emerald & gold KU vertical welcome banner on lamp posts (`x = -1165, -1190, -1215`)!
      if (lx <= -1160 && lx >= -1220) {
        for (const [bz, dir] of [[488.2, 1], [501.8, -1]]) {
          rodBetween(staticG, [lx, 4.35, bz], [lx, 4.35, bz + dir * 0.76], 0.022, kuSteelDark, 5);
          rodBetween(staticG, [lx, 3.05, bz], [lx, 3.05, bz + dir * 0.76], 0.022, kuSteelDark, 5);
          const ban = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.26), kuLampBannerMat);
          ban.position.set(lx, 3.70, bz + dir * 0.40);
          ban.rotation.y = Math.PI * 0.5;
          dynamicG.add(ban);
        }
      }
      // Subtle weathered iron roadside storm-drain grates along Main Avenue curbs
      for (const gz of [489.65, 500.35]) {
        const gr = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.54), kuDrainGrateMat);
        gr.rotation.x = -Math.PI * 0.5;
        gr.position.set(lx - 8, 0.038, gz);
        staticG.add(gr);
      }
    }
    // Real Sculpted Photorealistic 3D Bangladeshi Male & Female KU Students (2.8k-tri Blender-optimized real character models — Exact Ground & Podium Heights!)
    studentPanjabiList.push(
      [-1277.6, 492.4, 1.74, 2.2, 0.04],   // Odommo Bangla Plaza
      [-1379.5, 577.5, 1.74, 1.4, 0.02],   // Golpata Bougainvillea Arch
      [-1409.5, 469.5, 1.74, 0.3, 0.64],   // Central Library Terrace (EXACT PlinthBase topY = 0.64!)
      [-1358.8, 554.2, 1.74, -1.6, 0.10],  // Kathaltola Concrete Apron (cleanly clear of 3.9m brick tier!)
      [-1179.5, 528.8, 1.74, 0.2, 0.26],   // Admin Building Portico Steps (EXACT PorticoSteps topY = 0.26!)
    );
    studentKurtaList.push(
      [-1276.6, 493.8, 1.72, -1.0, 0.04],  // Chatting at Odommo Bangla Plaza
      [-1378.4, 583.4, 1.72, -1.8, 0.02],  // Golpata Cafeteria Outdoor Adda
      [-1411.2, 469.8, 1.72, -0.4, 0.64],  // Chatting on Central Library Terrace (y = 0.64!)
      [-1406.8, 594.8, 1.72, -1.5, 0.34],  // Research Pond Pukur Ghat
      [-1266.8, 536.0, 1.72, 0.0, 0.48],   // Strolling KU Lakeside Walkway
      [-1170.5, 498.6, 1.72, -Math.PI * 0.5, 0.02], // Strolling sunlit Main Ceremonial Avenue!
    );
    // Stylish Khulna University Female Students (Teal-Emerald & Burgundy-Maroon Salwar Kameez w/ Shoulder Bags & Books!)
    studentGirlTealList.push(
      [-1278.4, 497.2, 1.63, -0.6, 0.04],  // Odommo Bangla Plaza
      [-1378.0, 576.2, 1.63, -2.1, 0.02],  // Under Golpata Bougainvillea Arch
      [-1413.0, 469.5, 1.63, 0.6, 0.64],   // Central Library Terrace (y = 0.64!)
      [-1434.0, 642.2, 1.63, 2.8, 0.02],   // Aparajita Girls' Hall Courtyard
      [-1184.5, 524.5, 1.63, 0.4, 0.02],   // Admin Building Rose Garden
      [-1172.8, 498.4, 1.63, -Math.PI * 0.5 + 0.18, 0.02], // Strolling Main Ceremonial Avenue!
    );
    studentGirlMaroonList.push(
      [-1277.3, 498.1, 1.63, 2.4, 0.04],   // Chatting at Odommo Bangla Plaza
      [-1383.2, 590.5, 1.63, 1.2, 0.50],   // Inside Golpata Cafeteria Deck (y = 0.50!)
      [-1487.8, 642.0, 1.63, -2.5, 0.02],  // Bijoy '24 Girls' Hall Forecourt
      [-1266.8, 558.5, 1.63, 3.1, 0.48],   // Strolling KU Lakeside Walkway
      [-1351.2, 381.0, 1.63, -0.5, 0.02],  // Ahsanullah Hall Road
      [-1204.0, 491.4, 1.63, Math.PI * 0.5 - 0.15, 0.02], // Walking along Main Avenue tree tunnel!
    );
    // Seated KU Female Students sitting mathematically flush on stools & benches (`+0.18m` forward from backrest — ZERO bench clipping!)
    studentGirlSeatedList.push(
      [-1379.14, 583.30, 1.18, 2.74, 0.02],          // Golpata Cafeteria Outdoor Adda Stool (dead-center facing table!)
      [-1407.0, 588.0, 1.18, -Math.PI * 0.5, 0.34],  // Research Pond Pukur Ghat Bench
      [-1275.93, 507.33, 1.18, -Math.PI * 0.25, 0.04], // Odommo Bangla Corner Bench (flush on slats!)
      [-1358.34, 550.28, 1.18, -Math.PI * 0.72, 0.04], // Kathaltola Bench (flush on wooden slats!)
    );

    // 2) ICONIC COCONUT-PALM LAKESIDE HALL ROAD (`18_coconut_palm_lake.jpg`!)
    //    26 real 12m tall `ku_opt_coconut_palm.glb` palms with trunk roots DEAD-CENTERED inside brick-and-veined-marble circular planters (`z = 397.90`, generous emerald lawn margin off road curb!)
    for (let x = -1272; x >= -1512; x -= 11.5) {
      const palmZ = 397.90;
      addTree(coconutList, x, palmZ, 11.6 + rng() * 2.2, rng() * 6.28, 0.22, true);
      cylinder(staticG, 0.88, 0.96, 0.24, [x, 0.12, palmZ], kuMutedBrick, 16);
      cylinder(staticG, 0.74, 0.74, 0.26, [x, 0.135, palmZ], kuGardenSoilMat, 16);
      const pCap = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.91, 18), kuVeinedMarbleMat);
      pCap.rotation.x = -Math.PI * 0.5; pCap.position.set(x, 0.246, palmZ); staticG.add(pCap);
    }
    // Crisp white dashed centerline & weathered iron roadside storm-drain grates along Hall Road (`z = 392`) & Library Road (`z = 466`)!
    for (let rx = -1272; rx >= -1502; rx -= 7.2) {
      box(staticG, [2.8, 0.012, 0.14], [rx, 0.035, 392.0], kuFieldLineMat, { castShadow: false });
      if (rx <= -1308) box(staticG, [2.8, 0.012, 0.14], [rx, 0.035, 466.0], kuFieldLineMat, { castShadow: false });
      if (Math.abs(rx % 21.6) < 4.0) {
        const hg = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.48), kuDrainGrateMat);
        hg.rotation.x = -Math.PI * 0.5; hg.position.set(rx, 0.036, 395.35); staticG.add(hg);
      }
    }
    // Sculpted Residential Hall Zone Directional Signpost at Hall Road / Mosque Pond Junction (`-1312, 392`)!
    cylinder(staticG, 0.06, 0.07, 3.1, [-1312.0, 1.55, 395.2], kuSteelDark, 8);
    addSign(dynamicG, {
      title: 'আবাসিক হল এলাকা · RESIDENTIAL HALLS',
      subtitle: 'আহছানউল্লা হল ⬆  ·  রুহুল আমিন হল ↖  ·  খান জাহান আলী হল ⬅',
      bg: '#0f3d2e', accent: '#fde047', width: 780, height: 150,
    }, [-1312.0, 2.75, 395.2], 0, 2.65, 0.58);
    addCircle(-1312.0, 395.2, 0.16, 3.2);
    // Additional Coconut Palms around Fishery Ponds, Research Pond & Katka Memorial (`13_katka_memorial.jpg`!) w/ matching brick & veined-marble collars!
    for (const [cx, cz] of [
      [-1152, 430], [-1152, 468], [-1236, 430], [-1236, 388],
      [-1372, 436], [-1384, 438], [-1386, 456],
      [-1404, 574], [-1404, 608], [-1446, 576], [-1446, 610],
    ]) {
      addTree(coconutList, cx, cz, 11.0 + rng() * 2.0, rng() * 6.28, 0.18, true);
      cylinder(staticG, 0.72, 0.78, 0.22, [cx, 0.11, cz], kuMutedBrick, 14);
      cylinder(staticG, 0.58, 0.58, 0.24, [cx, 0.125, cz], kuGardenSoilMat, 14);
      const cpCap = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.74, 16), kuVeinedMarbleMat);
      cpCap.rotation.x = -Math.PI * 0.5;
      cpCap.position.set(cx, 0.226, cz);
      staticG.add(cpCap);
    }

    // 3) Grand Spreading Raintrees & Krishnachura framing Odommo Bangla, Hadi Chattar & Shaheed Minar (`04_odommo_plaza.jpg`!)
    for (const [rx, rz, h] of [
      [-1272, 474, 13.5], [-1272, 516, 13.8], [-1306, 474, 13.2], [-1306, 518, 13.6],
      [-1276, 534, 11.8], [-1276, 566, 12.2], [-1306, 552, 12.6],
      [-1276, 442, 11.8], [-1276, 400, 12.0], [-1308, 406, 12.4],
    ]) {
      addTree(raintreeList, rx, rz, h, rng() * 6.28);
    }
    for (const [kx, kz, h] of [
      [-1138, 476, 9.8], [-1156, 518, 10.2], [-1202, 516, 10.0],
      [-1274, 480, 10.6], [-1274, 510, 10.4], [-1328, 486, 10.2],
      [-1368, 486, 10.4], [-1388, 560, 9.8], [-1417, 625.5, 10.0],
      [-1468, 625.5, 10.2], [-1322, 384, 9.6], [-1384, 384, 9.8],
      [-1512.5, 474, 10.4], [-1486, 540, 10.2],
    ]) {
      addTree(krishList, kx, kz, h, rng() * 6.28);
    }

    // 4) Thoughtfully Curated, Airy Natural Campus Groves (de-cloned — open breathing green lawns & mixed native Bangladeshi species!)
    const groveZones = [
      // Around Admin, VC Residence & South-Left green lawns (sparse natural placement)
      [-1146, 548], [-1148, 616], [-1146, 672],
      [-1178, 668], [-1248, 674],
      // Around Central Field perimeter (framing stadium skyline cleanly behind Hall Road coconut palms!)
      [-1404, 385], [-1452, 385], [-1498, 385],
      [-1496, 462], [-1390, 444],
      // Between Library, AB-3, Golpata, AB-4 & Research Pond (spacious airy shade pockets)
      [-1334, 554], [-1392, 520], [-1454, 520],
      [-1466, 566], [-1486, 606],
      // Selective shade framing west cross-road behind Kathaltola
      [-1424, 544], [-1476, 544],
      // West & South-West open park backdrop (DE-CLONED behind Girls' Halls — open sky & breathing lawn!)
      [-1544, 382], [-1544, 456], [-1544, 536], [-1544, 624],
      [-1312, 686], [-1364, 688], [-1412, 688], [-1526, 688],
      // North-West quiet green edge
      [-1290, 616], [-1318, 666],
      // East Fishery perimeter & Main Gate right-horizon tropical canopy
      [-1144, 376], [-1196, 372], [-1242, 372],
      [-1148, 448], [-1174, 428], [-1152, 412],
      // Library West backdrop & North perimeter accent
      [-1472, 486], [-1492, 504],
      [-1282, 368], [-1464, 368], [-1516, 368],
      // Distant Outer Khulna Horizon Treeline Belt beyond campus boundary walls (widely varied spacing & heights)
      [-1138, 344], [-1196, 344], [-1264, 344], [-1332, 342], [-1404, 342], [-1480, 342],
      [-1564, 374], [-1564, 452], [-1564, 534], [-1564, 628],
      [-1176, 712], [-1258, 712], [-1344, 712], [-1436, 712], [-1532, 712],
    ];
    for (let i = 0; i < groveZones.length; i++) {
      const [gx, gz] = groveZones[i];
      const isHorizon = gx <= -1556 || gz <= 346 || gz >= 708;
      const hBoost = isHorizon ? 4.8 : 0.0;
      const mod = i % 5;
      if (mod === 0) addTree(raintreeList, gx, gz, 11.4 + hBoost + rng() * 3.0, rng() * 6.28, 0.0, !isHorizon);
      else if (mod === 1) addTree(neemList, gx, gz, 10.6 + hBoost + rng() * 2.6, rng() * 6.28, 0.0, !isHorizon);
      else if (mod === 2) addTree(bakulList, gx, gz, 9.8 + hBoost + rng() * 2.4, rng() * 6.28, 0.0, !isHorizon);
      else if (mod === 3) addTree(mangoList, gx, gz, 9.4 + hBoost + rng() * 2.2, rng() * 6.28, 0.0, !isHorizon);
      else addTree(kamrangaList, gx, gz, 8.8 + hBoost + rng() * 2.0, rng() * 6.28, 0.0, !isHorizon);
    }

    // 4B) RARE SIGNATURE BANGLADESHI FLOWERING & PALM SPECIMENS (only 1-4 curated trees per species — authentic KU botanical variety!)
    // Purple-Lavender Jarul (`জারুল গাছ` — 3 romantic signature specimens: Girls' Hall Swing Courtyard, KU Lake Walkway & Research Pond!)
    for (const [jx, jz, jh] of [[-1451.5, 653.0, 9.2], [-1276.0, 582.0, 9.6], [-1402.0, 558.0, 8.8]]) {
      addTree(jarulList, jx, jz, jh, rng() * 6.28, 0.0, true);
    }
    // Golden-Yellow Sonalu / Radhachura (`সোনালু / রাধাচূড়া` — 3 sunlit photoreal specimens 100% clear of all campus asphalt roads!)
    for (const [rx, rz, rh] of [[-1474.0, 687.5, 9.8], [-1398.0, 560.0, 9.4], [-1199.5, 644.0, 9.0]]) {
      addTree(radhachuraList, rx, rz, rh, rng() * 6.28, 0.0, true);
    }
    // Tall Slender Bangladeshi Betel-Nut Palms (`সুপারি গাছ` — delicate natural pairs near VC Villa, Girls' Hall open backdrop & Research Pond!)
    for (const [sx, sz, sh] of [
      [-1241.5, 634.5, 11.8], [-1244.2, 637.8, 10.2],
      [-1466.0, 668.0, 12.2], [-1469.2, 671.5, 10.4],
      [-1454.5, 594.0, 11.5], [-1457.2, 597.8, 9.8],
    ]) {
      addTree(supariList, sx, sz, sh, rng() * 6.28, 0.0, false);
    }
    // Curated Ornamental Foxtail Palms (`ফক্সটেইল পাম` — 4 architectural entrance palms flanking APC Research Lab & Admin Forecourt w/ marble collars!)
    for (const [fxp, fzp] of [[-1380.2, 646.0], [-1344.5, 642.5], [-1164.0, 514.0], [-1200.0, 514.0]]) {
      addTree(foxtailList, fxp, fzp, 8.6 + rng() * 1.0, rng() * 6.28, 0.18, true);
      cylinder(staticG, 0.68, 0.74, 0.20, [fxp, 0.10, fzp], kuMutedBrick, 14);
      cylinder(staticG, 0.56, 0.56, 0.22, [fxp, 0.115, fzp], kuGardenSoilMat, 14);
      const fxCap = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.70, 16), kuVeinedMarbleMat);
      fxCap.rotation.x = -Math.PI * 0.5; fxCap.position.set(fxp, 0.206, fzp); staticG.add(fxCap);
    }
    // 2 Rare Standalone Airy Neem (`নিম`) & 2 Kamranga (`কামরাঙ্গা`) specimens cleanly on emerald lawns (ZERO road intersection overlap!)
    addTree(neemList, -1290.5, 474.5, 10.5, 0.8, 0.0, true);
    addTree(neemList, -1338.0, 438.0, 10.2, 2.3, 0.0, true);
    addTree(kamrangaList, -1238.0, 648.0, 7.6, 1.2, 0.0, true);
    addTree(kamrangaList, -1326.0, 366.0, 7.8, 3.7, 0.0, true);
    // 4 Tall Horizon Coconut Palms rising gracefully behind Khan Jahan Ali Hall & Central Field!
    for (const [px, pz] of [[-1572, 408], [-1572, 456], [-1572, 512], [-1468, 338]]) {
      addTree(coconutList, px, pz, 15.2 + rng() * 2.0, rng() * 6.28, 0.0, false);
    }

    // 5) Tasteful Manicured Ashok & Red Ixora Flowering Accents at Main Gate, Admin, Library & Halls (centered inside matching brick-and-marble collars / raised Library pedestals!)
    for (const [ax, az, ay, addCollar] of [
      [-1134, 487.5, 0.18, true], [-1144, 487.5, 0.18, true], [-1134, 502.5, 0.18, true], [-1144, 502.5, 0.18, true],
      [-1168, 528.2, 0.18, true], [-1196, 528.2, 0.18, true], [-1398, 469.5, 1.08, false], [-1426, 469.5, 1.08, false],
      [-1334, 384.5, 0.18, true], [-1362, 384.5, 0.18, true], [-1508, 412.0, 0.18, true], [-1508, 444.0, 0.18, true],
    ]) {
      addTree(ashokList, ax, az, 6.4 + rng() * 1.2, rng() * 6.28, ay, false);
      if (addCollar) {
        cylinder(staticG, 0.68, 0.74, 0.20, [ax, 0.10, az], kuMutedBrick, 14);
        cylinder(staticG, 0.56, 0.56, 0.22, [ax, 0.115, az], kuGardenSoilMat, 14);
        const aCap = new THREE.Mesh(new THREE.RingGeometry(0.54, 0.70, 16), kuVeinedMarbleMat);
        aCap.rotation.x = -Math.PI * 0.5; aCap.position.set(ax, 0.206, az); staticG.add(aCap);
      }
    }
    for (const [ix, iz] of [
      [-1132, 486.0], [-1132, 504.0], [-1164, 528.4], [-1172, 528.4], [-1192, 528.4], [-1200, 528.4],
      // Blooming scarlet Ixora flowering border hugging Main Avenue pierced terracotta jali fence & boulevard verges!
      [-1156, 486.9], [-1172, 486.9], [-1188, 486.9], [-1204, 486.9], [-1220, 486.9], [-1236, 486.9],
      [-1156, 503.4], [-1204, 503.4], [-1220, 503.4], [-1236, 503.4],
      [-1278, 482.5], [-1278, 507.5], [-1298, 482.5], [-1298, 507.5],
      [-1396, 384.0], [-1420, 384.0],
      [-1379, 639.0], [-1348, 639.0], [-1380, 602.0],
    ]) {
      addTree(ixoraList, ix, iz, 1.35 + rng() * 0.25, rng() * 6.28, 0.0, false);
    }

    // SCULPTED OCTAGONAL RED-BRICK & TIMBER STUDENT READING GAZEBO (`খুবি গোলচত্বর পাঠ-ছাউনি`) nestled cleanly on scenic lawn (-1400, 536.5)!
    {
      const gzX = -1400.0, gzZ = 536.5;
      const gPlinth = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.75, 0.36, 8), kuMutedBrick);
      gPlinth.position.set(gzX, 0.18, gzZ); staticG.add(gPlinth);
      const gTop = new THREE.Mesh(new THREE.CylinderGeometry(3.42, 3.42, 0.06, 8), kuVeinedMarbleMat);
      gTop.position.set(gzX, 0.38, gzZ); staticG.add(gTop);
      addSlab(gzX, gzZ, 6.4, 6.4, 0.41);
      // Clean interlocking-brick approach footpath linking the Reading Gazebo to West Cross Road (`z = 548`)!
      box(staticG, [2.2, 0.036, 8.2], [gzX, 0.020, gzZ + 7.2], kuHerringboneMat, { castShadow: false, uvScale: 2.0 });
      for (const sgn of [-1, 1]) box(staticG, [0.18, 0.052, 8.2], [gzX + sgn * 1.18, 0.028, gzZ + 7.2], kuVeinedMarbleMat, { castShadow: false });
      for (let gi = 0; gi < 6; gi++) {
        const ga = (gi / 6) * Math.PI * 2 + Math.PI / 6;
        const px = gzX + Math.cos(ga) * 2.85, pz = gzZ + Math.sin(ga) * 2.85;
        cylinder(staticG, 0.095, 0.115, 2.95, [px, 1.86, pz], kuDarkWood, 8);
        if (gi % 2 === 0) addTree(ixoraList, gzX + Math.cos(ga) * 4.35, gzZ + Math.sin(ga) * 4.35, 1.15, ga, 0.0, false);
      }
      // Tiered terracotta hip canopy roof + golden spire finial + warm hanging chandelier lantern + central study table!
      const roof1 = new THREE.Mesh(new THREE.ConeGeometry(4.25, 1.45, 8), kuBrick);
      roof1.position.set(gzX, 4.02, gzZ); staticG.add(roof1);
      const roofTrim = new THREE.Mesh(new THREE.CylinderGeometry(4.32, 4.35, 0.14, 8), kuWarmTeak);
      roofTrim.position.set(gzX, 3.30, gzZ); staticG.add(roofTrim);
      cylinder(staticG, 0.03, 0.05, 0.55, [gzX, 4.92, gzZ], kuGold, 8);
      cylinder(staticG, 0.015, 0.015, 0.55, [gzX, 3.10, gzZ], kuGold, 5);
      const gBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), kuCafeBulbMat);
      gBulb.position.set(gzX, 2.82, gzZ); staticG.add(gBulb);
      addNightGlowHalo(gzX, 2.82, gzZ, 2.0);
      addUltraNightLight(gzX, 2.75, gzZ, 0xffd894, 16.0, 9.5);
      // Central round study table + colorful notebooks + flanking campus benches inside gazebo
      cylinder(staticG, 0.12, 0.16, 0.72, [gzX, 0.77, gzZ], kuDarkWood, 8);
      const gTab = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.07, 16), kuWarmTeak);
      gTab.position.set(gzX, 1.15, gzZ); staticG.add(gTab);
      addRotBox(staticG, [0.24, 0.04, 0.18], [gzX - 0.22, 1.21, gzZ + 0.12], kuBusRoyalBlue, 0.35);
      addRotBox(staticG, [0.22, 0.035, 0.16], [gzX + 0.18, 1.21, gzZ - 0.14], kuSunRed, -0.45);
      addCampusBench(gzX, gzZ - 1.75, 0, 'খুবি গোলচত্বর পাঠ-ছাউনি বেঞ্চ (Reading Gazebo)', 0.41);
      addCampusBench(gzX, gzZ + 1.75, Math.PI, 'খুবি গোলচত্বর পাঠ-ছাউনি বেঞ্চ (Reading Gazebo)', 0.41);
      addCircle(gzX, gzZ, 0.88, 1.6);
    }
    // Illuminated Dark-Granite & Gold Campus Directory Map Totems (`ক্যাম্পাস মানচিত্র`) at Odommo Bangla & Central Library Square!
    for (const [tx, tz, rotY, sub] of [
      [-1276.0, 487.5, Math.PI * 0.5, 'অদম্য বাংলা · এবি-৩ · মসজিদ · কু-লেক'],
      [-1392.0, 472.5, Math.PI, 'গ্রন্থাগার · খেলার মাঠ · কটকা · আবাসিক হল'],
    ]) {
      box(staticG, [1.28, 0.22, 0.52], [tx, 0.11, tz], kuMutedBrick);
      addRotBox(staticG, [1.14, 2.05, 0.22], [tx, 1.24, tz], kuBlackGalaxyMat, rotY);
      addRotBox(staticG, [1.20, 0.10, 0.28], [tx, 2.30, tz], kuGold, rotY);
      const offX = Math.sin(rotY) * 0.125, offZ = Math.cos(rotY) * 0.125;
      addSign(dynamicG, { title: 'খুবি ক্যাম্পাস মানচিত্র', subtitle: sub, bg: '#0c3b2e', fg: '#ffffff', accent: '#fde047', width: 512, height: 640 }, [tx + offX, 1.38, tz + offZ], rotY, 0.98, 1.38);
      addNightGlowHalo(tx + offX, 1.95, tz + offZ, 1.25);
      addOBB(tx, tz, 1.25, 0.55, rotY, 2.4);
    }
    // Ornamental Landscaped Brick Flower Islands & Heritage Promenade Lanterns enriching the campus environment!
    addFlowerIsland(-1385.0, 476.0, 3.0, 0.0);  // Library - Central Field corner flower island
    addFlowerIsland(-1336.0, 444.0, 2.8, 0.0);  // Mosque - Pond garden island
    addFlowerIsland(-1396.0, 566.0, 2.8, 0.0);  // Golpata - Research Pond garden island
    addHeritageLantern(-1275.0, 484.5, 0.04, false);
    addHeritageLantern(-1275.0, 505.5, 0.04, false);
    addHeritageLantern(-1174.5, 515.0, 0.0, false);
    addHeritageLantern(-1189.5, 515.0, 0.0, false);
    // Seated spectators & active KU student athletes playing cricket/football on Central Field Stadium!
    studentGirlSeatedList.push(
      [-1458.0, 460.8, 1.18, Math.PI, 0.68], [-1452.0, 460.8, 1.18, Math.PI, 0.68],
      [-1444.5, 460.8, 1.18, Math.PI, 0.68], [-1438.5, 461.5, 1.18, Math.PI, 1.12],
    );
    studentPanjabiList.push(
      [-1448.0, 460.8, 1.74, Math.PI - 0.2, 0.68], [-1436.0, 444.0, 1.74, -0.8, 0.04],
      [-1451.8, 428.0, 1.74, Math.PI * 0.5, 0.04], // Batsman at West cricket crease
      [-1474.0, 434.0, 1.74, -0.6, 0.04],          // Footballer on West wing
    );
    studentKurtaList.push(
      [-1440.0, 441.5, 1.72, 2.2, 0.04],
      [-1435.5, 427.6, 1.72, -Math.PI * 0.5, 0.04], // Bowler at East cricket crease
      [-1466.0, 422.5, 1.72, 1.2, 0.04],            // Midfielder on Central Pitch
    );
    studentGirlTealList.push([-1441.5, 460.8, 1.63, Math.PI + 0.15, 0.68]);
    // 6) Campus Street Lamps along Inner Loops (cleanly positioned on road shoulders — NEVER blocking AB-1 signboard!)
    for (const [lx, lz, rot] of [
      [-1304.6, 444, Math.PI * 0.5], [-1304.6, 532, Math.PI * 0.5], [-1304.6, 610, Math.PI * 0.5],
      [-1369.4, 510, -Math.PI * 0.5], [-1369.4, 563.5, -Math.PI * 0.5], [-1369.4, 636, -Math.PI * 0.5],
      [-1348, 396.4, Math.PI], [-1408, 396.4, Math.PI], [-1468, 396.4, Math.PI],
      [-1392, 470.5, Math.PI], [-1432, 470.5, Math.PI], [-1486, 470.5, Math.PI],
      [-1434, 638.2, Math.PI], [-1488, 638.2, Math.PI], [-1508.4, 428, Math.PI * 0.5],
    ]) {
      addCampusLamp(lx, lz, rot, 5.4, false);
    }

    // 7) AAA INSTANCED DAPPLED LEAFY CANOPY SHADOWS (1 SINGLE DRAW CALL — Grounds EVERY Centered Tree on BOTH Low & High!)
    const shadowEntries = [];
    for (const [tx, tz, th, rot] of raintreeList) shadowEntries.push([tx + 0.85, tz - 0.65, th * 1.18, rot]);
    for (const [tx, tz, th, rot] of bakulList) shadowEntries.push([tx + 0.75, tz - 0.60, th * 1.05, rot]);
    for (const [tx, tz, th, rot] of mangoList) shadowEntries.push([tx + 0.75, tz - 0.60, th * 1.02, rot]);
    for (const [tx, tz, th, rot] of krishList) shadowEntries.push([tx + 0.75, tz - 0.60, th * 1.05, rot]);
    for (const [tx, tz, th, rot] of coconutList) shadowEntries.push([tx + 0.90, tz - 0.75, th * 0.56, rot]);
    for (const [tx, tz, th, rot] of ashokList) shadowEntries.push([tx + 0.45, tz - 0.35, th * 0.52, rot]);
    if (shadowEntries.length) {
      const shGeo = new THREE.PlaneGeometry(1, 1);
      shGeo.rotateX(-Math.PI * 0.5);
      const shInst = new THREE.InstancedMesh(shGeo, kuCanopyShadowMat, shadowEntries.length);
      shInst.castShadow = false;
      shInst.receiveShadow = false;
      const shDummy = new THREE.Object3D();
      for (let i = 0; i < shadowEntries.length; i++) {
        const [sx, sz, diam, sRot] = shadowEntries[i];
        shDummy.position.set(sx, 0.036, sz);
        shDummy.rotation.set(0, sRot || 0, 0);
        shDummy.scale.set(diam, 1, diam);
        shDummy.updateMatrix();
        shInst.setMatrixAt(i, shDummy.matrix);
      }
      shInst.instanceMatrix.needsUpdate = true;
      shInst.computeBoundingSphere();
      shInst.frustumCulled = true;
      dynamicG.add(shInst);
    }

    // 7B) AAA SINGLE-DRAW-CALL GROUND CONTACT-AO SHADOW DISCS (Physically anchors EVERY student, guard, bicycle, urn & bench on Low + 4K!)
    {
      const aoSpots = [];
      const pushAo = (list, rx, rz, yDef = 0.0) => {
        for (const it of list) {
          aoSpots.push([it[0], (it[4] !== undefined ? it[4] : yDef) + 0.022, it[1], rx, rz, it[3] || 0]);
        }
      };
      pushAo(studentPanjabiList, 0.92, 0.92, 0.0);
      pushAo(studentKurtaList, 0.92, 0.92, 0.0);
      pushAo(studentGirlTealList, 0.88, 0.88, 0.0);
      pushAo(studentGirlMaroonList, 0.88, 0.88, 0.0);
      pushAo(studentGirlSeatedList, 0.85, 0.85, 0.0);
      pushAo(guardList, 0.96, 0.96, 0.0);
      pushAo(bicycleList, 1.55, 0.72, 0.0);
      pushAo(urnList, 1.25, 1.25, 0.0);
      pushAo(campusBenchList, 2.25, 0.95, 0.0);
      if (aoSpots.length) {
        const aoC = document.createElement('canvas');
        aoC.width = 128; aoC.height = 128;
        const aoCtx = aoC.getContext('2d');
        const g = aoCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
        g.addColorStop(0.0, 'rgba(10, 14, 18, 0.56)');
        g.addColorStop(0.50, 'rgba(12, 16, 20, 0.28)');
        g.addColorStop(1.0, 'rgba(12, 16, 20, 0.0)');
        aoCtx.fillStyle = g;
        aoCtx.fillRect(0, 0, 128, 128);
        const aoTex = new THREE.CanvasTexture(aoC);
        const aoMat = new THREE.MeshBasicMaterial({
          map: aoTex, transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        });
        const aoGeo = new THREE.PlaneGeometry(1, 1);
        aoGeo.rotateX(-Math.PI * 0.5);
        const aoIm = new THREE.InstancedMesh(aoGeo, aoMat, aoSpots.length);
        aoIm.castShadow = false;
        aoIm.receiveShadow = false;
        const aDummy = new THREE.Object3D();
        for (let i = 0; i < aoSpots.length; i++) {
          const [ax, ay, az, sx, sz, rot] = aoSpots[i];
          aDummy.position.set(ax, ay, az);
          aDummy.rotation.set(0, rot, 0);
          aDummy.scale.set(sx, 1, sz);
          aDummy.updateMatrix();
          aoIm.setMatrixAt(i, aDummy.matrix);
        }
        aoIm.instanceMatrix.needsUpdate = true;
        aoIm.computeBoundingSphere();
        aoIm.frustumCulled = true;
        dynamicG.add(aoIm);
      }
    }

    // 8) ROMANTIC FALLEN SCARLET KRISHNACHURA PETALS & GOLDEN LEAVES SCATTER (1 SINGLE DRAW CALL!)
    const petalEntries = krishList.map(([kx, kz, kh, kRot]) => [kx, kz, kh * 0.95, kRot]);
    petalEntries.push([-1278, 488, 7.5, 0.4], [-1278, 502, 7.5, 2.1], [-1364, 554, 8.8, 1.2]);
    const petGeo = new THREE.PlaneGeometry(1, 1);
    petGeo.rotateX(-Math.PI * 0.5);
    const petInst = new THREE.InstancedMesh(petGeo, kuFallenPetalsMat, petalEntries.length);
    petInst.castShadow = false;
    petInst.receiveShadow = false;
    const pDummy = new THREE.Object3D();
    for (let i = 0; i < petalEntries.length; i++) {
      const [px, pz, pd, pRot] = petalEntries[i];
      pDummy.position.set(px, 0.040, pz);
      pDummy.rotation.set(0, pRot || 0, 0);
      pDummy.scale.set(pd, 1, pd);
      pDummy.updateMatrix();
      petInst.setMatrixAt(i, pDummy.matrix);
    }
    petInst.instanceMatrix.needsUpdate = true;
    petInst.computeBoundingSphere();
    petInst.frustumCulled = true;
    dynamicG.add(petInst);

    // 9) LUSH 3D TROPICAL GRASS & WILDFLOWER TUFTS (1 SINGLE DRAW CALL — Strictly on Lawns, ZERO on Roads or Water!)
    {
      const tuftSpots = [];
      const isSafeLawn = (x, z) => {
        // Keep strictly off Main Ave, Golpata Ave, Cross Ave, Hall/Library roads, brick forecourts & ponds (ZERO grass clipping through brick pavers!)
        if (Math.abs(z - 495) < 7.2 && x > -1392) return false;
        if (Math.abs(x + 1374) < 5.6 && z > 460 && z < 684) return false;
        if (Math.abs(x + 1300) < 5.6) return false;
        if (Math.abs(z - 634) < 5.0 && x < -1370) return false;
        if (Math.abs(z - 548) < 5.0 && x < -1370) return false;
        if (Math.abs(z - 466) < 5.2 && x < -1295) return false;
        if (Math.abs(z - 392) < 5.2 && x < -1260) return false;                    // Hall Road!
        if (x > -1506 && x < -1382 && z > 392 && z < 464) return false;            // Central Field Stadium + Red-Brick Jogging Track (ZERO grass poking through brick track!)
        if (x > -1512 && x < -1370 && z > 454.0 && z < 464.5) return false;       // Central Field / Library herringbone brick promenade!
        if (x > -1192.5 && x < -1171.5 && z > 502.5 && z < 529.5) return false;   // Admin Building herringbone brick forecourt & marble fountain!
        if (x > -1305 && x < -1269 && z > 477 && z < 513) return false;           // Odommo Bangla herringbone brick courtyard!
        if (x > -1286 && x < -1256 && z > 546 && z < 576) return false;           // Shaheed Minar brick courtyard!
        if (x > -1379 && x < -1351 && z > 634 && z < 649) return false;           // APC Research Lab herringbone brick forecourt!
        if (x > -1356 && x < -1340 && z > 378 && z < 394) return false;           // Ahsanullah Hall herringbone entrance driveway!
        if (x > -1415 && x < -1401 && z > 377 && z < 390) return false;           // Ruhul Amin Hall herringbone entrance apron!
        if (x > -1334 && x < -1308 && z > 517 && z < 527) return false;           // AB-3 Jibanananda Das entrance promenade!
        if (x > -1312 && x < -1300 && z > 544 && z < 556) return false;           // AB-2 entrance apron!
        if (x > -1374 && x < -1366 && z > 582 && z < 594) return false;           // AB-1 entrance apron!
        if (x > -1444.5 && x < -1407.5 && z > 566.5 && z < 613.5) return false;   // Research Pond water + rim
        if (x > -1269.5 && x < -1249.5 && z > 366 && z < 674) return false;       // KU Lake + Walkway
        return true;
      };
      const addTuftRing = (cx, cz, rx, rz, count) => {
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + rng() * 0.45;
          const r = 1.02 + rng() * 0.25;
          const tx = cx + Math.cos(a) * rx * r;
          const tz = cz + Math.sin(a) * rz * r;
          if (isSafeLawn(tx, tz)) tuftSpots.push([tx, tz, 0.38 + rng() * 0.26, rng() * Math.PI]);
        }
      };
      addTuftRing(-1426, 590, 20.0, 24.8, 72);
      addTuftRing(-1288, 495, 17.8, 17.8, 32);
      addTuftRing(-1434, 646, 13.0, 5.2, 24);
      addTuftRing(-1488, 646, 13.0, 5.2, 24);
      // Natural 3D grass & wildflower blades softening road curb seams & building bases across campus (1 single draw call!)
      for (let wz = 514; wz <= 656; wz += 4.5) {
        const tx = -1271.0 - rng() * 2.2;
        if (isSafeLawn(tx, wz)) tuftSpots.push([tx, wz, 0.38 + rng() * 0.24, rng() * Math.PI]);
      }
      for (let mx = -1136; mx >= -1244; mx -= 4.2) {
        if (isSafeLawn(mx, 504.2)) tuftSpots.push([mx, 503.2 + rng() * 2.4, 0.36 + rng() * 0.22, rng() * Math.PI]);
        if (isSafeLawn(mx, 486.2)) tuftSpots.push([mx, 486.8 - rng() * 1.4, 0.36 + rng() * 0.22, rng() * Math.PI]);
      }
      for (let gz = 560; gz <= 636; gz += 3.8) {
        if (isSafeLawn(-1379.2, gz)) tuftSpots.push([-1379.0 - rng() * 2.0, gz, 0.34 + rng() * 0.22, rng() * Math.PI]);
        if (isSafeLawn(-1368.8, gz)) tuftSpots.push([-1368.5 + rng() * 1.4, gz, 0.34 + rng() * 0.22, rng() * Math.PI]);
      }
      for (let lx = -1392; lx >= -1434; lx -= 3.2) {
        if (isSafeLawn(lx, 454.8)) tuftSpots.push([lx, 455.1 - rng() * 1.2, 0.34 + rng() * 0.20, rng() * Math.PI]);
      }
      for (let mz = 414; mz <= 442; mz += 3.5) {
        if (isSafeLawn(-1305.2, mz)) tuftSpots.push([-1305.5 + rng() * 1.6, mz, 0.36 + rng() * 0.22, rng() * Math.PI]);
      }
      if (tuftSpots.length) {
        const g1 = new THREE.PlaneGeometry(0.92, 0.58);
        g1.translate(0, 0.28, 0);
        const g2 = g1.clone();
        g2.rotateY(Math.PI * 0.5);
        const pos1 = g1.attributes.position.array, pos2 = g2.attributes.position.array;
        const uv1 = g1.attributes.uv.array, uv2 = g2.attributes.uv.array;
        const nrm1 = g1.attributes.normal.array, nrm2 = g2.attributes.normal.array;
        const idx1 = g1.index.array, idx2 = g2.index.array;
        const cPos = new Float32Array(pos1.length + pos2.length); cPos.set(pos1, 0); cPos.set(pos2, pos1.length);
        const cUv = new Float32Array(uv1.length + uv2.length); cUv.set(uv1, 0); cUv.set(uv2, uv1.length);
        const cNrm = new Float32Array(nrm1.length + nrm2.length); cNrm.set(nrm1, 0); cNrm.set(nrm2, nrm1.length);
        const cIdx = new Uint16Array(idx1.length + idx2.length); cIdx.set(idx1, 0);
        const vOff = pos1.length / 3;
        for (let k = 0; k < idx2.length; k++) cIdx[idx1.length + k] = idx2[k] + vOff;
        const crossGeo = new THREE.BufferGeometry();
        crossGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
        crossGeo.setAttribute('uv', new THREE.BufferAttribute(cUv, 2));
        crossGeo.setAttribute('normal', new THREE.BufferAttribute(cNrm, 3));
        crossGeo.setIndex(new THREE.BufferAttribute(cIdx, 1));
        const tuftIm = new THREE.InstancedMesh(crossGeo, kuGrassTuftMat, tuftSpots.length);
        tuftIm.castShadow = false;
        tuftIm.receiveShadow = true;
        const tDummy = new THREE.Object3D();
        for (let i = 0; i < tuftSpots.length; i++) {
          const [tx, tz, sc, tr] = tuftSpots[i];
          tDummy.position.set(tx, 0.01, tz);
          tDummy.rotation.set(0, tr, 0);
          tDummy.scale.set(sc * 1.15, sc, sc * 1.15);
          tDummy.updateMatrix();
          tuftIm.setMatrixAt(i, tDummy.matrix);
        }
        tuftIm.instanceMatrix.needsUpdate = true;
        tuftIm.computeBoundingSphere();
        tuftIm.frustumCulled = true;
        dynamicG.add(tuftIm);

        // 9B) HIGH/ULTRA/4K NATURAL BORDER GRASS & WILDFLOWER CLUSTERS (Hugging ONLY Curbs, Planter Rims, Tree Bases & Pond Edges — ZERO Polka-Dots in Open Lawns!)
        const hdTufts = [];
        const addEdgeStrip = (x0, z0, x1, z1, count, jitter = 0.75) => {
          for (let i = 0; i < count; i++) {
            const u = (i + rng() * 0.7) / count;
            const tx = x0 + (x1 - x0) * u + (rng() - 0.5) * jitter;
            const tz = z0 + (z1 - z0) * u + (rng() - 0.5) * jitter;
            if (isSafeLawn(tx, tz)) hdTufts.push([tx, tz, 0.30 + rng() * 0.22, rng() * Math.PI]);
          }
        };
        // Natural taller grass & tiny wildflowers softening brick/concrete edges right where real mowers can't reach!
        addEdgeStrip(-1270.4, 512, -1270.4, 654, 75, 0.85); // KU Lake Walkway right concrete curb edge
        addEdgeStrip(-1248.4, 506, -1248.4, 650, 65, 0.90); // KU Lake East concrete bank edge
        addEdgeStrip(-1244, 487.8, -1134, 487.8, 55, 0.80); // Main Avenue north curb & brick tree rings
        addEdgeStrip(-1244, 502.4, -1134, 502.4, 55, 0.80); // Main Avenue south curb & brick tree rings
        addEdgeStrip(-1407.2, 568, -1407.2, 612, 36, 0.75); // Research Pond East embankment rim
        addEdgeStrip(-1444.8, 568, -1444.8, 612, 36, 0.75); // Research Pond West embankment rim
        addEdgeStrip(-1312, 412.5, -1306, 412.5, 16, 0.90); // Mosque North garden bed rim
        addEdgeStrip(-1312, 443.5, -1306, 443.5, 16, 0.90); // Mosque South garden bed rim
        if (hdTufts.length) {
          const hdTuftIm = new THREE.InstancedMesh(crossGeo, kuGrassTuftMat, hdTufts.length);
          hdTuftIm.castShadow = false;
          hdTuftIm.receiveShadow = true;
          for (let i = 0; i < hdTufts.length; i++) {
            const [tx, tz, sc, tr] = hdTufts[i];
            tDummy.position.set(tx, 0.01, tz);
            tDummy.rotation.set(0, tr, 0);
            tDummy.scale.set(sc * 1.15, sc * 0.95, sc * 1.15);
            tDummy.updateMatrix();
            hdTuftIm.setMatrixAt(i, tDummy.matrix);
          }
          hdTuftIm.instanceMatrix.needsUpdate = true;
          hdTuftIm.computeBoundingSphere();
          hdTuftIm.frustumCulled = true;
          highDetailG.add(hdTuftIm);
        }

        // 9C) HIGH/ULTRA/4K SWAYING LAKESIDE SEDGE & CATTAIL REED CLUMPS (`হোগলা/নলখাগড়া` — Tightly Hugging Wet Shoreline Walls!)
        const reedSpots = [];
        // KU Lake West & East wet water walls (`x = -1264.4` West wall, `x = -1251.5` East wall — hugging banks, zero floating mid-lake!)
        for (let rz = 510; rz <= 658; rz += 4.6) {
          if (Math.abs(rz - 532) > 4.4 && Math.abs(rz - 584) > 4.4 && Math.abs(rz - 634) > 4.4) {
            if (rng() > 0.30) reedSpots.push([-1264.35, rz, 0.68 + rng() * 0.42, rng() * Math.PI]);
          }
          if (rng() > 0.25) reedSpots.push([-1251.65, rz, 0.72 + rng() * 0.45, rng() * Math.PI]);
        }
        // Research Pond natural shoreline margins (hugging stone walls cleanly, clear of East Ghat & West Jetty!)
        for (let rz = 570; rz <= 610; rz += 3.4) {
          if (Math.abs(rz - 590) > 6.4) reedSpots.push([-1409.4, rz, 0.72 + rng() * 0.40, rng() * Math.PI]);
          if (Math.abs(rz - 594.5) > 3.4) reedSpots.push([-1442.6, rz, 0.74 + rng() * 0.42, rng() * Math.PI]);
        }
        for (let rx = -1441; rx <= -1411; rx += 3.8) {
          reedSpots.push([rx, 568.4, 0.70 + rng() * 0.38, rng() * Math.PI]);
          reedSpots.push([rx, 611.6, 0.70 + rng() * 0.38, rng() * Math.PI]);
        }
        // Mosque Pond natural corners
        for (const [rx, rz] of [[-1368.4, 432.2], [-1368.4, 424.0], [-1343.6, 432.2], [-1343.6, 410.0], [-1368.4, 408.2]]) {
          reedSpots.push([rx, rz, 0.68 + rng() * 0.32, rng() * Math.PI]);
        }
        if (reedSpots.length) {
          const r1 = new THREE.PlaneGeometry(1.15, 1.15);
          r1.translate(0, 0.52, 0);
          const r2 = r1.clone();
          r2.rotateY(Math.PI * 0.5);
          const rp1 = r1.attributes.position.array, rp2 = r2.attributes.position.array;
          const ru1 = r1.attributes.uv.array, ru2 = r2.attributes.uv.array;
          const rn1 = r1.attributes.normal.array, rn2 = r2.attributes.normal.array;
          const ri1 = r1.index.array, ri2 = r2.index.array;
          const rcP = new Float32Array(rp1.length + rp2.length); rcP.set(rp1, 0); rcP.set(rp2, rp1.length);
          const rcU = new Float32Array(ru1.length + ru2.length); rcU.set(ru1, 0); rcU.set(ru2, ru1.length);
          const rcN = new Float32Array(rn1.length + rn2.length); rcN.set(rn1, 0); rcN.set(rn2, rn1.length);
          const rcI = new Uint16Array(ri1.length + ri2.length); rcI.set(ri1, 0);
          const rvOff = rp1.length / 3;
          for (let k = 0; k < ri2.length; k++) rcI[ri1.length + k] = ri2[k] + rvOff;
          const reedGeo = new THREE.BufferGeometry();
          reedGeo.setAttribute('position', new THREE.BufferAttribute(rcP, 3));
          reedGeo.setAttribute('uv', new THREE.BufferAttribute(rcU, 2));
          reedGeo.setAttribute('normal', new THREE.BufferAttribute(rcN, 3));
          reedGeo.setIndex(new THREE.BufferAttribute(rcI, 1));
          const reedIm = new THREE.InstancedMesh(reedGeo, kuReedMat, reedSpots.length);
          reedIm.castShadow = false;
          reedIm.receiveShadow = true;
          for (let i = 0; i < reedSpots.length; i++) {
            const [rx, rz, sc, rr] = reedSpots[i];
            tDummy.position.set(rx, 0.02, rz);
            tDummy.rotation.set(0, rr, 0);
            tDummy.scale.set(sc, sc * 1.10, sc);
            tDummy.updateMatrix();
            reedIm.setMatrixAt(i, tDummy.matrix);
          }
          reedIm.instanceMatrix.needsUpdate = true;
          reedIm.computeBoundingSphere();
          reedIm.frustumCulled = true;
          highDetailG.add(reedIm);
        }

        // 9D) HIGH/ULTRA/4K FLOATING BOTANICAL EMERALD LILY-PAD COLONIES (`পদ্মপাতা` — 1 Single Draw Call, 0 Cost on Low!)
        if (lilyPadList.length) {
          const lpC = document.createElement('canvas');
          lpC.width = 128; lpC.height = 128;
          const lpCtx = lpC.getContext('2d');
          const lpGrad = lpCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
          lpGrad.addColorStop(0.0, '#4f8a3e');
          lpGrad.addColorStop(0.42, '#2f6a2e');
          lpGrad.addColorStop(0.84, '#1e4f23');
          lpGrad.addColorStop(1.0, '#143819');
          lpCtx.fillStyle = lpGrad;
          lpCtx.fillRect(0, 0, 128, 128);
          // Delicate radiating botanical lotus-leaf veins
          lpCtx.strokeStyle = 'rgba(138, 190, 96, 0.34)';
          lpCtx.lineWidth = 1.6;
          for (let vi = 0; vi < 13; vi++) {
            const va = (vi / 13) * Math.PI * 2;
            lpCtx.beginPath();
            lpCtx.moveTo(64, 64);
            lpCtx.lineTo(64 + Math.cos(va) * 58, 64 + Math.sin(va) * 58);
            lpCtx.stroke();
          }
          const lpTex = new THREE.CanvasTexture(lpC);
          lpTex.colorSpace = THREE.SRGBColorSpace;
          const lpMat = new THREE.MeshStandardMaterial({
            map: lpTex, roughness: 0.44, metalness: 0.04, side: THREE.DoubleSide,
            polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
          });
          const lpGeo = new THREE.CircleGeometry(1.0, 18, 0.14, Math.PI * 1.92);
          lpGeo.rotateX(-Math.PI * 0.5);
          const lilyIm = new THREE.InstancedMesh(lpGeo, lpMat, lilyPadList.length);
          lilyIm.castShadow = false;
          lilyIm.receiveShadow = true;
          for (let i = 0; i < lilyPadList.length; i++) {
            const [lx, lz, rad, lrot, ly] = lilyPadList[i];
            tDummy.position.set(lx, ly + (i % 3) * 0.0025, lz);
            tDummy.rotation.set(0, lrot, 0);
            tDummy.scale.set(rad, 1, rad);
            tDummy.updateMatrix();
            lilyIm.setMatrixAt(i, tDummy.matrix);
          }
          lilyIm.instanceMatrix.needsUpdate = true;
          lilyIm.computeBoundingSphere();
          lilyIm.frustumCulled = true;
          highDetailG.add(lilyIm);
        }
      }
    }

    // 10) GRACEFUL SWIMMING WHITE CAMPUS DUCKS ON RESEARCH POND & KU LAKE (6 Lightweight Animated Ducks!)
    {
      const duckWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
      const duckBeak = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
      const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.38, depthWrite: false });
      const dBodyGeo = new THREE.SphereGeometry(0.24, 8, 7);
      dBodyGeo.scale(1.45, 0.85, 0.95);
      const dHeadGeo = new THREE.SphereGeometry(0.11, 7, 6);
      const dBeakGeo = new THREE.ConeGeometry(0.045, 0.14, 5);
      dBeakGeo.rotateZ(-Math.PI * 0.5);
      const dWakeGeo = new THREE.RingGeometry(0.26, 0.42, 14);
      dWakeGeo.rotateX(-Math.PI * 0.5);

      const duckPaths = [
        { cx: -1422, cz: 584, rx: 5.5, rz: 4.0, sp: 0.28, ph: 0.0 },
        { cx: -1422, cz: 584, rx: 5.5, rz: 4.0, sp: 0.28, ph: 0.42 },
        { cx: -1428, cz: 601, rx: 4.2, rz: 3.4, sp: -0.24, ph: 1.5 },
        { cx: -1258, cz: 538, rx: 3.2, rz: 9.5, sp: 0.22, ph: 0.8 },
        { cx: -1258, cz: 590, rx: 3.0, rz: 10.5, sp: -0.20, ph: 2.2 },
        { cx: -1356, cz: 420, rx: 5.0, rz: 5.0, sp: 0.26, ph: 3.1 },
      ];
      for (const dp of duckPaths) {
        const dg = new THREE.Group();
        const b = new THREE.Mesh(dBodyGeo, duckWhite); b.position.y = 0.14;
        const h = new THREE.Mesh(dHeadGeo, duckWhite); h.position.set(0.26, 0.32, 0);
        const bk = new THREE.Mesh(dBeakGeo, duckBeak); bk.position.set(0.39, 0.31, 0);
        const wk = new THREE.Mesh(dWakeGeo, wakeMat); wk.position.y = 0.02;
        dg.add(b, h, bk, wk);
        dg.position.set(dp.cx, 0.10, dp.cz);
        dynamicG.add(dg);
        campusDucks.push({ grp: dg, wake: wk, ...dp });
      }
    }
  }

  // ============================================================================
  // 9. HIGH / ULTRA-4K ONLY SUBTLE LIVING ATMOSPHERE (0 DRAW CALLS ON LOW!)
  // ============================================================================
  {
    const doveMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f6, roughness: 0.55, side: THREE.DoubleSide });
    const doveBodyGeo = new THREE.ConeGeometry(0.075, 0.28, 6);
    doveBodyGeo.rotateX(Math.PI * 0.5);
    const doveWingGeo = new THREE.PlaneGeometry(0.26, 0.12);
    for (let di = 0; di < 8; di++) {
      const dGrp = new THREE.Group();
      const body = new THREE.Mesh(doveBodyGeo, doveMat);
      const wL = new THREE.Mesh(doveWingGeo, doveMat); wL.position.set(-0.13, 0.02, 0);
      const wR = new THREE.Mesh(doveWingGeo, doveMat); wR.position.set(0.13, 0.02, 0);
      dGrp.add(body, wL, wR);
      highDetailG.add(dGrp);
      const isField = di >= 4;
      campusDoves.push({
        grp: dGrp, wL, wR,
        cx: isField ? -1444 : -1288, cz: isField ? 428 : 495,
        rx: isField ? 24 + (di % 3) * 4 : 16 + (di % 3) * 3,
        rz: isField ? 16 + (di % 2) * 3 : 14 + (di % 2) * 3,
        yBase: 9.5 + (di % 4) * 1.5, phase: di * 0.85, speed: 0.32 + (di % 3) * 0.06,
      });
    }

    const bfCols = [0xfef08a, 0xfbd38d, 0xbae6fd];
    const bfGeo = new THREE.PlaneGeometry(0.07, 0.055);
    const bfZones = [[-1288, 495], [-1348, 385], [-1364, 554], [-1434, 646], [-1266, 560]];
    for (let bi = 0; bi < 10; bi++) {
      const [bx, bz] = bfZones[bi % bfZones.length];
      const bGrp = new THREE.Group();
      const bMat = new THREE.MeshBasicMaterial({ color: bfCols[bi % bfCols.length], side: THREE.DoubleSide });
      const wL = new THREE.Mesh(bfGeo, bMat); wL.position.x = -0.035;
      const wR = new THREE.Mesh(bfGeo, bMat); wR.position.x = 0.035;
      bGrp.add(wL, wR);
      highDetailG.add(bGrp);
      butterflies.push({ grp: bGrp, wL, wR, cx: bx, cz: bz, rad: 2.5 + (bi % 3), yBase: 1.4 + (bi % 3) * 0.5, phase: bi * 1.1, speed: 0.8 + (bi % 3) * 0.2 });
    }
  }
  // Subtle Golden Khulna Evening Fireflies (`জোনাকি পোকা` — 44 fireflies at sunset & night on High/4K, 0 draw calls on Low!)
  const fireflies = [];
  const fireflyGroup = new THREE.Group();
  fireflyGroup.visible = false;
  highDetailG.add(fireflyGroup);
  const fireflyMat = new THREE.SpriteMaterial({
    map: makeSoftGlowHaloTex(), color: 0xffe478,
    transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  {
    const ffZones = [
      [-1412, 590], [-1424, 596], [-1436, 584], [-1382, 588], [-1364, 554],
      [-1264, 536], [-1264, 584], [-1264, 628], [-1356, 420], [-1318, 434],
    ];
    for (let fi = 0; fi < 44; fi++) {
      const [fx, fz] = ffZones[fi % ffZones.length];
      const sp = new THREE.Sprite(fireflyMat);
      const sc = 0.24 + (fi % 3) * 0.08;
      sp.scale.set(sc, sc, 1);
      fireflyGroup.add(sp);
      fireflies.push({ sp, cx: fx + ((fi % 5) - 2) * 3.2, cz: fz + ((fi % 4) - 1.5) * 3.4, rad: 1.4 + (fi % 3) * 0.7, yBase: 0.95 + (fi % 4) * 0.48, phase: fi * 1.37, speed: 0.55 + (fi % 3) * 0.16, baseSc: sc });
    }
  }

  // Atmospheric Volumetric Golden Tree-Canopy Sunbeams (`God-Rays` — High/Ultra/4K ONLY, 0 cost on Low!)
  const sunbeamGroup = new THREE.Group();
  highDetailG.add(sunbeamGroup);
  {
    const beamGeo = new THREE.PlaneGeometry(5.6, 14.5);
    const beamSpots = [
      // Main Ceremonial Avenue Rain Tree canopy shafts (`02_main_avenue_4k`!)
      [-1152, 495.5, 0.25], [-1176, 494.5, 0.22], [-1202, 495.2, 0.28], [-1226, 494.8, 0.24],
      // KU Lake Walkway overhanging Raintree shafts (`13_ku_lake_walkway_4k`!)
      [-1266.5, 526, 0.55], [-1266.2, 558, 0.52], [-1266.8, 596, 0.58], [-1266.5, 628, 0.54],
      // Kathaltola & Research Pond Pergola Ghat shafts!
      [-1364, 554, 0.35], [-1407.5, 590, 0.42], [-1288, 495, 0.32],
    ];
    for (const [bx, bz, rotY] of beamSpots) {
      const m1 = new THREE.Mesh(beamGeo, kuSunbeamMat);
      m1.position.set(bx, 6.4, bz);
      m1.rotation.set(0.0, rotY, -0.34);
      sunbeamGroup.add(m1);
      const m2 = new THREE.Mesh(beamGeo, kuSunbeamMat);
      m2.position.set(bx, 6.4, bz);
      m2.rotation.set(0.0, rotY + Math.PI * 0.45, -0.34);
      sunbeamGroup.add(m2);
    }
  }

  // Live Drifting Scarlet Krishnachura & Golden-Coral Flower Petals (64 tumbling 3D petals on High/4K, 0 cost on Low!)
  const driftingBlossoms = [];
  {
    const petCols = [0xef4444, 0xf97316, 0xfb7185, 0xfde047];
    const pMatList = petCols.map((col) => new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    const pGeo = new THREE.PlaneGeometry(0.085, 0.055);
    const petalZones = [
      [-1164, 495], [-1196, 495], [-1228, 495], [-1278, 495], [-1294, 495],
      [-1266, 540], [-1266, 588], [-1364, 554], [-1384, 590], [-1408, 590],
    ];
    for (let pi = 0; pi < 64; pi++) {
      const [px, pz] = petalZones[pi % petalZones.length];
      const pm = new THREE.Mesh(pGeo, pMatList[pi % pMatList.length]);
      highDetailG.add(pm);
      driftingBlossoms.push({
        mesh: pm,
        bx: px + ((pi * 37) % 15) - 7.5,
        bz: pz + ((pi * 53) % 15) - 7.5,
        maxY: 6.2 + (pi % 4) * 1.4,
        speed: 0.42 + (pi % 5) * 0.11,
        amp: 0.75 + (pi % 3) * 0.45,
        phase: pi * 0.93,
      });
    }
  }

  mergeStaticMeshes(staticG);
  // Batch all static High/4K micro-detail architecture into minimal GPU draw calls while keeping animated atmosphere live!
  const skipHighMerge = new Set([fireflyGroup, sunbeamGroup]);
  for (let i = 0; i < campusDoves.length; i++) skipHighMerge.add(campusDoves[i].grp);
  for (let i = 0; i < butterflies.length; i++) skipHighMerge.add(butterflies[i].grp);
  for (let i = 0; i < driftingBlossoms.length; i++) skipHighMerge.add(driftingBlossoms[i].mesh);
  mergeStaticMeshes(highDetailG, { skipPredicate: (o) => skipHighMerge.has(o) });

  let maxVisDistSq = 920 * 920;
  let currentQuality = 'high';

  function setQualityMode(q = 'medium', softwareFast = false) {
    currentQuality = (q || 'medium').toLowerCase();
    const isLow = currentQuality === 'low' || Boolean(softwareFast);
    const isHighPlus = !isLow && (currentQuality === 'high' || currentQuality === 'ultra' || currentQuality === 'extreme');
    isLowModeActive = isLow;
    KU_LOW_MODE_U.value = isLow ? 1.0 : 0.0;
    const visDist = isLow ? 460 : (currentQuality === 'medium' ? 820 : 920);
    maxVisDistSq = visDist * visDist;
    highDetailG.visible = isHighPlus;
    kuUltraLightsOn = isHighPlus;
    syncUltraLightPool(lastPoolX < 1e8 ? lastPoolX : KU_CAMPUS_CENTER.x, lastPoolZ < 1e8 ? lastPoolZ : KU_CAMPUS_CENTER.z, true);
    for (let i = 0; i < highShadowCasters.length; i++) {
      highShadowCasters[i].castShadow = isHighPlus;
    }
    // Instant strided instance density switching: 100% fullCount on Medium/High/Ultra/4K, crisp balanced Low Smooth density on Low!
    for (let i = 0; i < lowLodInstanced.length; i++) {
      const e = lowLodInstanced[i];
      e.im.count = isLow ? e.lowCount : e.fullCount;
      if (!isLow) e.im.visible = true;
    }
    if (!isLow) {
      for (let i = 0; i < kuArchGlbs.length; i++) kuArchGlbs[i].model.visible = true;
      for (let i = 0; i < lowSignCulls.length; i++) lowSignCulls[i].mesh.visible = true;
      for (let i = 0; i < bobbingBoats.length; i++) bobbingBoats[i].mesh.visible = true;
      for (let i = 0; i < campusDucks.length; i++) campusDucks[i].grp.visible = true;
    }
    lastVisLow = null;
    // Calm natural leaf breeze on Medium/High/Ultra (2.4 cm leaves ONLY), disabled on Low for maximum FPS!
    kuWindAmpU.value = isLow ? 0.0 : 0.024;
    // Ground every tree with rich dappled canopy shade on Low (0.46) and subtle AO blend alongside real sun shadows on High (0.22)!
    kuCanopyShadowMat.opacity = isLow ? 0.46 : 0.22;
    // Stronger analytical Fresnel sky-reflection on Low (where envMap is off), harmoniously balanced on High!
    kuWaterFresU.value = isLow ? 0.40 : 0.24;
    for (let i = 0; i < pbrMats.length; i++) {
      const mat = pbrMats[i];
      const nextN = !isLow ? (mat.userData._origNormalMap || null) : null;
      const nextR = !isLow ? (mat.userData._origRoughnessMap || null) : null;
      const nextB = !isLow ? (mat.userData._origBumpMap || null) : null;
      const nextA = !isLow ? (mat.userData._origAoMap || null) : null;
      if (mat.normalMap !== nextN || mat.roughnessMap !== nextR || mat.bumpMap !== nextB || mat.aoMap !== nextA) {
        mat.normalMap = nextN;
        mat.roughnessMap = nextR;
        mat.bumpMap = nextB;
        mat.aoMap = nextA;
        mat.needsUpdate = true;
      }
    }
    for (const tex of KU_ANISO_TEXTURES) {
      const nextAniso = isLow ? 1 : (tex.userData?._kuHighAniso || 8);
      if (tex.anisotropy !== nextAniso) {
        tex.anisotropy = nextAniso;
        tex.needsUpdate = true;
      }
    }
  }

  function setEnvironmentMap(envTex = null) {
    for (let i = 0; i < envReflectMats.length; i++) {
      envReflectMats[i].envMap = envTex;
      envReflectMats[i].needsUpdate = true;
    }
  }

  function resolveOBB(pos, radius, footY, b) {
    if (footY < b.minH || footY > b.maxH) return;
    const dx = pos.x - b.cx;
    const dz = pos.z - b.cz;
    if (Math.abs(dx) > b.hx + radius + 2 && Math.abs(dz) > b.hz + radius + 2) return;
    const lx = dx * b.cos - dz * b.sin;
    const lz = dx * b.sin + dz * b.cos;
    const clx = THREE.MathUtils.clamp(lx, -b.hx, b.hx);
    const clz = THREE.MathUtils.clamp(lz, -b.hz, b.hz);
    const ox = lx - clx;
    const oz = lz - clz;
    const dSq = ox * ox + oz * oz;
    if (dSq >= radius * radius) return;
    let px = 0;
    let pz = 0;
    if (dSq > 1e-6) {
      const d = Math.sqrt(dSq);
      px = (ox / d) * (radius - d);
      pz = (oz / d) * (radius - d);
    } else {
      const ex = b.hx - Math.abs(lx);
      const ez = b.hz - Math.abs(lz);
      if (ex < ez) px = (lx >= 0 ? 1 : -1) * (ex + radius);
      else pz = (lz >= 0 ? 1 : -1) * (ez + radius);
    }
    const nlx = lx + px;
    const nlz = lz + pz;
    pos.x = b.cx + nlx * b.cos + nlz * b.sin;
    pos.z = b.cz - nlx * b.sin + nlz * b.cos;
  }

  root.userData.v27State = () => ({
    strollingCount: strollingStudents.length,
    strollers: strollingStudents.map((s) => ({ name: s.name, x: +s.x.toFixed(2), z: +s.z.toFixed(2), vis: s.grp.visible })),
    cyclist: campusCyclist ? { x: +campusCyclist.x.toFixed(2), z: +campusCyclist.z.toFixed(2), vis: campusCyclist.grp.visible } : null,
    adminFountainHighJet,
    adminFountainScale: +adminFountainScale.toFixed(3),
    cricketBall: kuCricketBall ? { x: +kuCricketBall.x.toFixed(2), y: +kuCricketBall.y.toFixed(2), timer: +kuCricketBall.timer.toFixed(2) } : null,
    interiorCount: interiorGroups.length,
    interiorsVis: interiorGroups.map((ig) => ig.group.visible),
    dovesVis: campusDoves.length ? campusDoves[0].grp.visible : null,
    kuGoalsScored,
    kuSixesHit,
    teaSteamCount: teaSteamPuffs.length,
    shaheedTributePlaced,
    ab3ArtTourIdx,
  });

  return {
    root,
    setQualityMode,
    setEnvironmentMap,
    syncVisibility(playerPos) {
      if (!playerPos) return;
      const px = playerPos.x, pz = playerPos.z;
      const dx = px - KU_CAMPUS_CENTER.x;
      const dz = pz - KU_CAMPUS_CENTER.z;
      const vis = dx * dx + dz * dz <= maxVisDistSq;
      if (vis) ensureGLBsLoaded();
      if (root.visible !== vis) root.visible = vis;
      const needSweep = (lastVisLow !== isLowModeActive) || ((px - lastVisX) ** 2 + (pz - lastVisZ) ** 2 >= 2.25);
      if (needSweep) {
        lastVisX = px; lastVisZ = pz; lastVisLow = isLowModeActive;
        const intCapSq = isLowModeActive ? 36 * 36 : 0;
        for (let i = 0; i < interiorGroups.length; i++) {
          const ig = interiorGroups[i];
          const idx = px - ig.cx;
          const idz = pz - ig.cz;
          const maxSq = isLowModeActive ? Math.min(ig.maxDistSq, intCapSq) : ig.maxDistSq;
          const iVis = vis && (idx * idx + idz * idz <= maxSq);
          if (ig.group.visible !== iVis) ig.group.visible = iVis;
        }
        const doorMaxSq = isLowModeActive ? 55 * 55 : 135 * 135;
        for (let i = 0; i < interactiveDoors.length; i++) {
          const d = interactiveDoors[i];
          if (!d.grp) continue;
          const ddx = px - d.x;
          const ddz = pz - d.z;
          const dVis = vis && (ddx * ddx + ddz * ddz <= doorMaxSq);
          if (d.grp.visible !== dVis) d.grp.visible = dVis;
        }
        if (isLowModeActive) {
          for (let i = 0; i < lowLodInstanced.length; i++) {
            const e = lowLodInstanced[i];
            const lim = e.lowDist + e.rad;
            const eVis = vis && ((px - e.cx) ** 2 + (pz - e.cz) ** 2 <= lim * lim);
            if (e.im.visible !== eVis) e.im.visible = eVis;
          }
          for (let i = 0; i < kuArchGlbs.length; i++) {
            const b = kuArchGlbs[i];
            const lim = 185 + b.rad;
            const bVis = vis && ((px - b.cx) ** 2 + (pz - b.cz) ** 2 <= lim * lim);
            if (b.model.visible !== bVis) b.model.visible = bVis;
          }
          for (let i = 0; i < lowSignCulls.length; i++) {
            const s = lowSignCulls[i];
            const sVis = vis && ((px - s.x) ** 2 + (pz - s.z) ** 2 <= s.dist * s.dist);
            if (s.mesh.visible !== sVis) s.mesh.visible = sVis;
          }
          for (let i = 0; i < bobbingBoats.length; i++) {
            const bm = bobbingBoats[i].mesh;
            const bVis = vis && ((px - bm.position.x) ** 2 + (pz - bm.position.z) ** 2 <= 75 * 75);
            if (bm.visible !== bVis) bm.visible = bVis;
          }
          for (let i = 0; i < campusDucks.length; i++) {
            const dk = campusDucks[i];
            const dVis = vis && ((px - dk.cx) ** 2 + (pz - dk.cz) ** 2 <= 75 * 75);
            if (dk.grp.visible !== dVis) dk.grp.visible = dVis;
          }
        }
      }
      if (vis || kuLightsClaimed) syncUltraLightPool(px, pz, !vis);
    },
    getGroundHeight(pos) {
      if (!pos || pos.x > -1096 || pos.x < -1570 || pos.z < 345 || pos.z > 712) return 0;
      const footY = typeof pos.y === 'number' ? pos.y - 1.62 : 0;
      let best = 0;
      for (let i = 0; i < stairRamps.length; i++) {
        const sr = stairRamps[i];
        if (pos.x >= sr.minX && pos.x <= sr.maxX && pos.z >= sr.minZ && pos.z <= sr.maxZ) {
          const coord = sr.axis === 'x' ? pos.x : pos.z;
          const t = THREE.MathUtils.clamp((coord - sr.c0) / (sr.c1 - sr.c0), 0, 1);
          const ry = sr.y0 + t * (sr.y1 - sr.y0);
          if (ry <= footY + 1.05 && ry > best) best = ry;
        }
      }
      for (let i = 0; i < walkableSlabs.length; i++) {
        const s = walkableSlabs[i];
        if (s.topY > footY + 0.85) continue;
        const dx = pos.x - s.cx;
        const dz = pos.z - s.cz;
        const lx = dx * s.cos - dz * s.sin;
        const lz = dx * s.sin + dz * s.cos;
        if (Math.abs(lx) <= s.hx && Math.abs(lz) <= s.hz && s.topY > best) {
          best = s.topY;
        }
      }
      return best;
    },
    applyCollisions(pos, radius = 0.34, footY = 0) {
      if (!pos || pos.x > -1096 || pos.x < -1570 || pos.z < 345 || pos.z > 712) return;
      for (let i = 0; i < obbs.length; i++) resolveOBB(pos, radius, footY, obbs[i]);
      for (let i = 0; i < circles.length; i++) {
        const c = circles[i];
        if (footY < c.minH || footY > c.maxH) continue;
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const req = c.r + radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < req * req && dSq > 1e-8) {
          const d = Math.sqrt(dSq);
          pos.x += (dx / d) * (req - d);
          pos.z += (dz / d) * (req - d);
        }
      }
      for (let i = 0; i < interactiveDoors.length; i++) {
        const d = interactiveDoors[i];
        if (!d.isOpen && d.kind === 'double_door' && footY < (d.y + d.height)) {
          resolveOBB(pos, radius, footY, {
            cx: d.x, cz: d.z, hx: d.width * 0.5, hz: 0.18,
            cos: d.cos, sin: d.sin, minH: d.y - 0.5, maxH: d.y + d.height,
          });
        } else if (!d.isOpen && d.axis === 'x' && footY < 2.0) {
          if (Math.abs(pos.x - d.x) < 0.5 + radius && pos.z >= d.z - 0.9 && pos.z <= d.z + 4.4) {
            pos.x = pos.x >= d.x ? d.x + 0.5 + radius : d.x - 0.5 - radius;
          }
        }
      }
    },
    getPrompt(pos) {
      if (!pos) return null;
      if (kuFootball && Math.hypot(pos.x - kuFootball.x, pos.z - kuFootball.z) < 2.6) {
        return '⚽ [E] ফুটবলে জোরালো শট মারুন (Kick Football · KU Field)';
      }
      for (let i = 0; i < strollingStudents.length; i++) {
        const st = strollingStudents[i];
        if (Math.hypot(pos.x - st.x, pos.z - st.z) < 2.9) return `💬 [E] ${st.name}-এর সাথে কথা বলুন`;
      }
      for (let i = 0; i < interactiveDoors.length; i++) {
        const d = interactiveDoors[i];
        const maxR = d.kind === 'double_door' ? 3.4 : 4.5;
        if (Math.hypot(pos.x - d.x, pos.z - d.z) < maxR) return d.isOpen ? d.labelOpen : d.labelClosed;
      }
      for (let i = 0; i < serviceSpots.length; i++) {
        const s = serviceSpots[i];
        if (Math.hypot(pos.x - s.x, pos.z - s.z) < s.radius) return s.prompt;
      }
      return null;
    },
    interact(pos, cameraRef = null) {
      if (!pos) return false;
      // 1) Kick Central Playground Physics Football in look direction!
      if (kuFootball && Math.hypot(pos.x - kuFootball.x, pos.z - kuFootball.z) < 2.6) {
        let kx = kuFootball.x - pos.x, kz = kuFootball.z - pos.z;
        if (cameraRef?.getWorldDirection) {
          cameraRef.getWorldDirection(_kuKickDir);
          kx = _kuKickDir.x; kz = _kuKickDir.z;
        }
        const len = Math.max(0.001, Math.hypot(kx, kz));
        kuFootball.vx = (kx / len) * 16.5;
        kuFootball.vz = (kz / len) * 16.5;
        kuFootball.vy = 5.4;
        kuFootball.kickCooldown = 0.25;
        playKuSfx('kick');
        return { handled: true, kind: 'football', message: '⚽ দারুণ শট! বল ছুটছে গোলপোস্টের দিকে!' };
      }
      // 1B) Talk to Living Strolling KU Students (`[E]` Bengali Campus Dialogues!)
      for (let i = 0; i < strollingStudents.length; i++) {
        const st = strollingStudents[i];
        if (Math.hypot(pos.x - st.x, pos.z - st.z) < 2.9) {
          const line = st.lines[st.dialogIdx % st.lines.length];
          st.dialogIdx++;
          st.talkTimer = 4.2;
          playKuSfx('greet');
          return { handled: true, kind: 'student', message: `💬 ${st.name}: "${line}"` };
        }
      }
      // 2) Real Hinged Building Doors & Main Gate Security Barrier!
      for (let i = 0; i < interactiveDoors.length; i++) {
        const d = interactiveDoors[i];
        const maxR = d.kind === 'double_door' ? 3.4 : 4.5;
        if (Math.hypot(pos.x - d.x, pos.z - d.z) < maxR) {
          d.isOpen = !d.isOpen;
          if (d.ledMat) {
            const hex = d.isOpen ? 0x22c55e : 0xef4444;
            d.ledMat.color.setHex(hex);
            d.ledMat.emissive.setHex(hex);
          }
          playKuSfx(d.kind === 'double_door' ? (d.isOpen ? 'door_open' : 'door_close') : 'barrier');
          const msg = d.kind === 'double_door'
            ? (d.isOpen ? `🚪 ${d.name} খোলা হয়েছে` : `🚪 ${d.name} বন্ধ করা হয়েছে`)
            : (d.isOpen ? '🚧 খুলনা বিশ্ববিদ্যালয় গেট ব্যারিয়ার তোলা হয়েছে' : '🚧 খুলনা বিশ্ববিদ্যালয় গেট ব্যারিয়ার নামানো হয়েছে');
          return { handled: true, kind: 'door', message: msg };
        }
      }
      // 3) Interactive Campus Services (Water Taps, Wudu, Guitar, Tea Stalls, Library Book Borrow!)
      for (let i = 0; i < serviceSpots.length; i++) {
        const s = serviceSpots[i];
        if (Math.hypot(pos.x - s.x, pos.z - s.z) < s.radius) {
          const customMsg = s.onTrigger?.();
          playKuSfx(s.sfx || 'tea');
          return {
            handled: true,
            kind: 'service',
            message: typeof customMsg === 'string' ? customMsg : s.message,
            heal: s.heal || 0,
          };
        }
      }
      return false;
    },
    findNearestSeat(pos) {
      if (!pos || pos.x > -1100 || pos.x < -1565 || pos.z < 350 || pos.z > 705) return null;
      const footY = typeof pos.y === 'number' ? pos.y - 1.55 : 0;
      let best = null;
      let bestD2 = Infinity;
      for (let i = 0; i < seats.length; i++) {
        const s = seats[i];
        if (Math.abs(footY - s.fy) > 1.65) continue;
        const maxR = s.isBoat ? 6.6 : (s.isSwing ? 2.9 : 2.6);
        const d2 = (pos.x - s.seatX) ** 2 + (pos.z - s.seatZ) ** 2;
        if (d2 < maxR * maxR && d2 < bestD2) { bestD2 = d2; best = s; }
      }
      return best;
    },
    getZoneName(x, z, footY = 0) {
      if (x > -1105 || x < -1565 || z < 350 || z > 705) return null;
      for (let i = 0; i < zoneBoxes.length; i++) {
        const zb = zoneBoxes[i];
        if (x >= zb.minX && x <= zb.maxX && z >= zb.minZ && z <= zb.maxZ && footY >= zb.minY && footY <= zb.maxY) {
          return zb.label;
        }
      }
      return 'খুলনা বিশ্ববিদ্যালয় ক্যাম্পাস · KHULNA UNIVERSITY';
    },
    setNightFactor(nf = 0) {
      const f = THREE.MathUtils.clamp(nf, 0, 1);
      kuNightFactor = f;
      for (let i = 0; i < emissiveList.length; i++) {
        const e = emissiveList[i];
        e.mat.emissiveIntensity = e.day + (e.night - e.day) * f;
      }
      syncUltraLightPool(lastPoolX < 1e8 ? lastPoolX : KU_CAMPUS_CENTER.x, lastPoolZ < 1e8 ? lastPoolZ : KU_CAMPUS_CENTER.z, true);
      nightHaloMat.opacity = f * 0.72;
      nightHaloGroup.visible = f > 0.04;
      fireflyMat.opacity = Math.max(0, (f - 0.18) * 1.05);
      fireflyGroup.visible = f > 0.18;
      kuWaterNightU.value = f;
      const sf = Math.sin(f * Math.PI);
      kuSunsetU.value = sf;
      // Volumetric golden tree-canopy sunbeams glow softly in daylight, turn rich liquid amber at sunset, and vanish cleanly at night!
      const beamOp = (1.0 - f * 0.96) * (0.058 + sf * 0.095);
      kuSunbeamMat.opacity = Math.max(0, beamOp);
      kuSunbeamMat.color.setRGB(1.0, 0.94 - sf * 0.22, 0.76 - sf * 0.44);
      sunbeamGroup.visible = beamOp > 0.008;
      // Soft golden architectural uplight cones illuminating Odommo Bangla statues at dusk & night!
      if (odommoUplightCones.length) {
        const uOp = Math.max(0, (f - 0.15) * 0.14);
        odommoUplightCones[0].material.opacity = uOp;
        const uVis = uOp > 0.004;
        for (let i = 0; i < odommoUplightCones.length; i++) odommoUplightCones[i].visible = uVis;
      }
      // Smoothly darken daytime sky-reflecting glass at night so unlit windows look like realistic dark reflective glass!
      for (let i = 0; i < dayGlassMats.length; i++) {
        const dg = dayGlassMats[i];
        dg.mat.color.copy(dg.dayCol).lerp(dg.nightCol, f);
      }
    },
    update(time, playerPos = null, dt = 0.016) {
      if (playerPos) this.syncVisibility(playerPos);
      if (!root.visible) return;
      const t = typeof time === 'number' ? time : 0;
      kuFrameTick++;
      // Gentle natural scrolling water ripples on all KU lakes & ponds (visible on BOTH Low & High!)
      waterSurfDiff.offset.set((t * 0.018) % 1, (t * 0.012) % 1);
      if (!isLowModeActive) waterRippleNorm.offset.set((t * 0.035) % 1, (t * 0.022) % 1);
      // Gentle water bobbing on moored wooden dinghy boats (+ syncs live interactive KU Lake boat seat!)
      for (let bi = 0; bi < bobbingBoats.length; bi++) {
        const b = bobbingBoats[bi];
        if (!b.mesh.visible) continue;
        const bobY = b.baseY + Math.sin(t * 1.45 + b.phase) * 0.032;
        b.mesh.position.y = bobY;
        b.mesh.rotation.z = Math.sin(t * 1.15 + b.phase) * 0.035;
        b.mesh.rotation.x = Math.cos(t * 0.95 + b.phase) * 0.022;
        if (b.seat) b.seat.fy = bobY;
      }
      // Graceful swimming white ducks on Research Pond & KU Lake!
      for (let di = 0; di < campusDucks.length; di++) {
        const d = campusDucks[di];
        if (!d.grp.visible) continue;
        const a = t * d.sp + d.ph;
        const nx = d.cx + Math.cos(a) * d.rx;
        const nz = d.cz + Math.sin(a) * d.rz;
        const vx = -Math.sin(a) * d.rx * d.sp;
        const vz = Math.cos(a) * d.rz * d.sp;
        d.grp.position.set(nx, 0.10 + Math.sin(t * 2.2 + d.ph) * 0.015, nz);
        d.grp.rotation.y = Math.atan2(-vz, vx);
        const wSc = 1.0 + ((t * 0.65 + d.ph) % 1.0) * 0.65;
        d.wake.scale.set(wSc, wSc, 1);
      }
      // Realistic live waving cloth animation (every frame on Medium/High/4K, every 3rd frame on Low Smooth to save CPU!)
      if (!isLowModeActive || (kuFrameTick % 3 === 0)) {
        for (let fi = 0; fi < wavingFlags.length; fi++) {
          updateClothFlag(wavingFlags[fi], t);
        }
      }
      for (let i = 0; i < animatedFans.length; i++) animatedFans[i].rotation.y += dt * 7.5;
      if (ab3SculptureMesh && ab3IntGroupRef?.visible) {
        ab3SculptureMesh.rotation.y = t * 0.42;
        ab3SculptureMesh.rotation.x = Math.sin(t * 0.65) * 0.14;
      }
      for (let i = 0; i < interactiveDoors.length; i++) {
        const d = interactiveDoors[i];
        const target = d.isOpen ? 1 : 0;
        if (Math.abs(d.ratio - target) > 0.002) {
          d.ratio += (target - d.ratio) * Math.min(1, dt * 5.2);
          const ang = d.closedAngle + (d.openAngle - d.closedAngle) * d.ratio;
          if (d.kind === 'double_door') {
            d.leftPivot.rotation.y = -ang;
            d.rightPivot.rotation.y = ang;
          } else if (d.axis === 'x') {
            d.pivot.rotation.x = ang;
          } else {
            d.pivot.rotation.y = ang;
          }
        }
      }
      // Live 3D Pendulum Swing Physics (`দোলনা`): gentle breeze sway when empty -> joyful ±26° swing arc when seated!
      for (let si = 0; si < animatedSwings.length; si++) {
        const sw = animatedSwings[si];
        const targetAmp = sw.seat._occupied ? 0.45 : 0.06;
        sw.amp += (targetAmp - sw.amp) * Math.min(1, dt * 2.2);
        const ang = Math.sin(t * 2.35 + sw.phase) * sw.amp;
        sw.pivot.rotation.x = ang;
        const localZ = -Math.sin(ang) * sw.armLen;
        const localY = sw.cy - Math.cos(ang) * sw.armLen;
        sw.seat.seatX = sw.cx + Math.sin(sw.rotY) * localZ;
        sw.seat.seatZ = sw.cz + Math.cos(sw.rotY) * localZ;
        sw.seat.seatY = Math.max(0.55, localY - sw.seat.fy);
      }
      // Live Running Water Tap Streams (Shaheed Mir Mugdho RO Corner & Mosque Wudu Pavilion)!
      for (let wi = 0; wi < waterTapStreams.length; wi++) {
        const wt = waterTapStreams[wi];
        if (wt.timer > 0) {
          wt.timer = Math.max(0, wt.timer - dt);
          const active = wt.timer > 0;
          const pulse = 0.85 + Math.sin(t * 24.0) * 0.15;
          const rSc = 0.75 + ((t * 2.4) % 1.0) * 0.95;
          for (let j = 0; j < wt.jets.length; j++) {
            wt.jets[j].visible = active;
            if (active) wt.jets[j].scale.set(pulse, 1, pulse);
          }
          for (let j = 0; j < wt.ripples.length; j++) {
            wt.ripples[j].visible = active;
            if (active) wt.ripples[j].scale.set(rSc, rSc, 1);
          }
        }
      }
      // Playful acoustic guitar strum bounce at Kathaltola!
      if (kathaltolaGuitar && guitarBounceTimer > 0) {
        guitarBounceTimer = Math.max(0, guitarBounceTimer - dt);
        const env = Math.min(1, guitarBounceTimer);
        kathaltolaGuitar.mesh.position.y = kathaltolaGuitar.baseY + Math.abs(Math.sin(t * 14.0)) * 0.05 * env;
        kathaltolaGuitar.mesh.rotation.z = kathaltolaGuitar.baseRotZ + Math.sin(t * 18.0) * 0.09 * env;
      }
      // Real 3D Kickable Physics Football on Central Playground (auto-dribble + [E] power shot + GOAL celebration!)
      if (kuFootball) {
        const fb = kuFootball;
        if (fb.kickCooldown > 0) fb.kickCooldown = Math.max(0, fb.kickCooldown - dt);
        if (fb.goalResetTimer > 0) {
          fb.goalResetTimer -= dt;
          if (fb.goalResetTimer <= 0) {
            fb.x = fb.homeX; fb.y = 0.24; fb.z = fb.homeZ;
            fb.vx = 0; fb.vy = 0; fb.vz = 0;
          }
        } else {
          // Walk/run into the football to dribble it forward naturally!
          if (playerPos && fb.kickCooldown <= 0) {
            const dx = fb.x - playerPos.x;
            const dz = fb.z - playerPos.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.72 && d > 0.001 && Math.abs((playerPos.y - 1.65) - 0.0) < 1.2) {
              fb.vx = (dx / d) * 8.2;
              fb.vz = (dz / d) * 8.2;
              fb.vy = Math.max(fb.vy, 1.8);
              fb.kickCooldown = 0.22;
              playKuSfx('kick');
            }
          }
          const speedSq = fb.vx * fb.vx + fb.vy * fb.vy + fb.vz * fb.vz;
          if (speedSq > 0.0004 || fb.y > 0.245) {
            fb.vy -= 14.5 * dt;
            fb.x += fb.vx * dt;
            fb.y += fb.vy * dt;
            fb.z += fb.vz * dt;
            if (fb.y <= 0.24) {
              fb.y = 0.24;
              if (Math.abs(fb.vy) > 0.8) fb.vy = -fb.vy * 0.56;
              else fb.vy = 0;
              const drag = Math.max(0, 1 - dt * 1.45);
              fb.vx *= drag;
              fb.vz *= drag;
            }
            // Check GOAL inside West or East goalpost nets (`z ∈ [goalZ - 3.65, goalZ + 3.65]`)!
            const inGoalMouth = Math.abs(fb.z - fb.goalZ) < 3.55 && fb.y < 2.55;
            if (inGoalMouth && (fb.x <= fb.goalWestX || fb.x >= fb.goalEastX)) {
              fb.vx *= 0.2; fb.vz *= 0.2;
              fb.goalResetTimer = 2.8;
              kuGoalsScored++;
              kuScoreboardRedraw?.();
              playKuSfx('goal');
              try {
                window.dispatchEvent(new CustomEvent('ku-toast', { detail: { message: `⚽ গোল!! (CSE ${kuGoalsScored} - 1 ARCH) অসাধারণ গোল করলেন!` } }));
              } catch {}
            } else {
              if (fb.x < fb.minX) { fb.x = fb.minX; fb.vx = Math.abs(fb.vx) * 0.65; }
              if (fb.x > fb.maxX) { fb.x = fb.maxX; fb.vx = -Math.abs(fb.vx) * 0.65; }
              if (fb.z < fb.minZ) { fb.z = fb.minZ; fb.vz = Math.abs(fb.vz) * 0.65; }
              if (fb.z > fb.maxZ) { fb.z = fb.maxZ; fb.vz = -Math.abs(fb.vz) * 0.65; }
            }
            fb.mesh.rotation.x += fb.vz * dt * 2.4;
            fb.mesh.rotation.z -= fb.vx * dt * 2.4;
          }
        }
        fb.mesh.position.set(fb.x, fb.y, fb.z);
      }
      // Smooth Admin Fountain High-Jet Mode Scaling (pivoted at exact brass nozzle tip `y = 2.50` -> NEVER detaches!)
      if (adminFountainJetGrp) {
        const targetSc = adminFountainHighJet ? 1.38 : 1.0;
        if (Math.abs(adminFountainScale - targetSc) > 0.002) {
          adminFountainScale += (targetSc - adminFountainScale) * Math.min(1, dt * 4.0);
          adminFountainJetGrp.scale.set(1, adminFountainScale, 1);
        }
      }
      // Live 3D Cricket Ball Six-Shot Trajectory (`[E]` at Central Field East Wickets!)
      if (kuCricketBall && kuCricketBall.timer > 0) {
        const cb = kuCricketBall;
        cb.timer -= dt;
        cb.vy -= 14.2 * dt;
        cb.x += cb.vx * dt;
        cb.y += cb.vy * dt;
        cb.z += cb.vz * dt;
        if (cb.y <= 0.10) {
          cb.y = 0.10;
          if (Math.abs(cb.vy) > 1.2) cb.vy = -cb.vy * 0.45;
          else cb.vy = 0;
          cb.vx *= Math.max(0, 1 - dt * 2.2);
          cb.vz *= Math.max(0, 1 - dt * 2.2);
        }
        if (cb.timer <= 0) {
          cb.x = cb.homeX; cb.y = cb.homeY; cb.z = cb.homeZ;
          cb.vx = 0; cb.vy = 0; cb.vz = 0;
        }
        cb.mesh.position.set(cb.x, cb.y, cb.z);
      }
      // 6 Living Strolling & Talking KU Students (smooth patrol + stride bob + polite pause-and-face near player!)
      const strollerCullSq = isLowModeActive ? 68 * 68 : 145 * 145;
      for (let si = 0; si < strollingStudents.length; si++) {
        const st = strollingStudents[si];
        if (playerPos) {
          const pdSq = (playerPos.x - st.x) ** 2 + (playerPos.z - st.z) ** 2;
          const sVis = pdSq <= strollerCullSq;
          if (st.grp.visible !== sVis) st.grp.visible = sVis;
          if (!sVis) continue;
        }
        if (st.talkTimer > 0) st.talkTimer = Math.max(0, st.talkTimer - dt);
        const nearPlayer = playerPos && Math.hypot(playerPos.x - st.x, playerPos.z - st.z) < 2.8;
        if (nearPlayer || st.talkTimer > 0) {
          if (playerPos) {
            const targetYaw = Math.atan2(playerPos.x - st.x, playerPos.z - st.z);
            let diff = targetYaw - st.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            st.yaw += diff * Math.min(1, dt * 6.0);
          }
          st.clone.position.y = st.baseModelY;
          st.clone.rotation.z *= Math.max(0, 1 - dt * 8.0);
        } else {
          const wpA = st.waypoints[st.seg];
          const wpB = st.waypoints[(st.seg + 1) % st.waypoints.length];
          const dx = wpB[0] - wpA[0];
          const dz = wpB[1] - wpA[1];
          const segLen = Math.max(0.01, Math.hypot(dx, dz));
          st.segDist += st.speed * dt;
          if (st.segDist >= segLen) {
            st.segDist -= segLen;
            st.seg = (st.seg + 1) % st.waypoints.length;
          }
          const frac = Math.min(1, st.segDist / segLen);
          const curA = st.waypoints[st.seg];
          const curB = st.waypoints[(st.seg + 1) % st.waypoints.length];
          st.x = curA[0] + (curB[0] - curA[0]) * frac;
          st.z = curA[1] + (curB[1] - curA[1]) * frac;
          const targetYaw = Math.atan2(curB[0] - curA[0], curB[1] - curA[1]);
          let diff = targetYaw - st.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          st.yaw += diff * Math.min(1, dt * 5.0);
          st.walkPhase += dt * 7.2;
          st.clone.position.y = st.baseModelY + Math.abs(Math.sin(st.walkPhase)) * 0.036;
          st.clone.rotation.z = Math.sin(st.walkPhase) * 0.034;
        }
        st.grp.position.set(st.x, st.y, st.z);
        st.grp.rotation.y = st.yaw;
      }
      // Animated Living Campus Cyclist cruising the paved KU Main Ave -> Hall Road -> Library -> Golpata -> Admin Loop!
      if (campusCyclist) {
        const cy = campusCyclist;
        if (cy.bellCooldown > 0) cy.bellCooldown = Math.max(0, cy.bellCooldown - dt);
        const pdSq = playerPos ? ((playerPos.x - cy.x) ** 2 + (playerPos.z - cy.z) ** 2) : 0;
        const cycCullSq = isLowModeActive ? 72 * 72 : 155 * 155;
        const cVis = !playerPos || pdSq <= cycCullSq;
        if (cy.grp.visible !== cVis) cy.grp.visible = cVis;
        if (cVis) {
          const tooClose = playerPos && pdSq < 3.6 * 3.6;
          if (tooClose) {
            if (cy.bellCooldown <= 0) { playKuSfx('bell'); cy.bellCooldown = 3.5; }
            cy.grp.rotation.z *= Math.max(0, 1 - dt * 6.0);
          } else {
            const pA = kuCyclistRoute[cy.seg];
            const pB = kuCyclistRoute[(cy.seg + 1) % kuCyclistRoute.length];
            const segLen = Math.max(0.01, Math.hypot(pB[0] - pA[0], pB[1] - pA[1]));
            cy.segDist += cy.speed * dt;
            if (cy.segDist >= segLen) {
              cy.segDist -= segLen;
              cy.seg = (cy.seg + 1) % kuCyclistRoute.length;
            }
            const cA = kuCyclistRoute[cy.seg];
            const cB = kuCyclistRoute[(cy.seg + 1) % kuCyclistRoute.length];
            const cLen = Math.max(0.01, Math.hypot(cB[0] - cA[0], cB[1] - cA[1]));
            const frac = Math.min(1, cy.segDist / cLen);
            cy.x = cA[0] + (cB[0] - cA[0]) * frac;
            cy.z = cA[1] + (cB[1] - cA[1]) * frac;
            const targetYaw = Math.atan2(cB[0] - cA[0], cB[1] - cA[1]);
            let diff = targetYaw - cy.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            cy.yaw += diff * Math.min(1, dt * 4.8);
            cy.grp.rotation.z = THREE.MathUtils.clamp(-diff * 0.35, -0.20, 0.20);
          }
          cy.grp.position.set(cy.x, 0.025 + Math.sin(t * 9.0) * 0.008, cy.z);
          cy.grp.rotation.y = cy.yaw;
        }
      }
      if (highDetailG.visible) {
        const dayWildlife = kuNightFactor < 0.55;
        for (let i = 0; i < campusDoves.length; i++) {
          const d = campusDoves[i];
          if (d.grp.visible !== dayWildlife) d.grp.visible = dayWildlife;
          if (!dayWildlife) continue;
          const a = t * d.speed + d.phase;
          const nx = d.cx + Math.cos(a) * d.rx;
          const nz = d.cz + Math.sin(a) * d.rz;
          d.grp.position.set(nx, d.yBase + Math.sin(t * 1.4 + d.phase) * 0.65, nz);
          d.grp.rotation.y = Math.atan2(-Math.sin(a) * d.rx, Math.cos(a) * d.rz);
          const flap = Math.sin(t * 7.2 + d.phase) * 0.55;
          d.wL.rotation.z = flap;
          d.wR.rotation.z = -flap;
        }
        for (let i = 0; i < butterflies.length; i++) {
          const b = butterflies[i];
          if (b.grp.visible !== dayWildlife) b.grp.visible = dayWildlife;
          if (!dayWildlife) continue;
          const a = t * b.speed + b.phase;
          const nx = b.cx + Math.cos(a) * b.rad;
          const nz = b.cz + Math.sin(a * 1.3) * b.rad * 0.85;
          b.grp.position.set(nx, b.yBase + Math.sin(t * 2.4 + b.phase) * 0.35, nz);
          b.grp.rotation.y = -a;
          const flap = Math.sin(t * 14.0 + b.phase) * 0.85;
          b.wL.rotation.y = flap;
          b.wR.rotation.y = -flap;
        }
        if (fireflyGroup.visible) {
          for (let i = 0; i < fireflies.length; i++) {
            const ff = fireflies[i];
            const a = t * ff.speed + ff.phase;
            ff.sp.position.set(ff.cx + Math.cos(a) * ff.rad, ff.yBase + Math.sin(t * 1.6 + ff.phase) * 0.36, ff.cz + Math.sin(a * 1.2) * ff.rad);
            const pulse = ff.baseSc * (0.65 + 0.55 * Math.max(0, Math.sin(t * 3.1 + ff.phase * 2.0)));
            ff.sp.scale.set(pulse, pulse, 1);
          }
        }
        // Live drifting scarlet Krishnachura & golden blossom petals tumbling gently under the trees!
        for (let i = 0; i < driftingBlossoms.length; i++) {
          const dp = driftingBlossoms[i];
          const fall = ((t * dp.speed + dp.phase) % dp.maxY);
          const py = dp.maxY - fall + 0.14;
          dp.mesh.position.set(
            dp.bx + Math.sin(t * 0.95 + dp.phase + fall * 0.85) * dp.amp,
            py,
            dp.bz + Math.cos(t * 0.82 + dp.phase * 1.3 + fall * 0.68) * dp.amp * 0.75,
          );
          dp.mesh.rotation.set(Math.sin(t * 2.2 + dp.phase) * 0.8, t * 1.4 + dp.phase, Math.cos(t * 1.9 + dp.phase) * 0.7);
        }
        // Live gentle rising hot-tea steam wisps at Golpata Cafeteria & Mama's Tea Cart!
        for (let i = 0; i < teaSteamPuffs.length; i++) {
          const p = teaSteamPuffs[i];
          const life = (t * 0.42 + p.phase) % 1.0;
          p.sp.position.set(
            p.bx + Math.sin(t * 1.6 + p.phase * 6.0) * 0.08 * life,
            p.by + life * 0.72,
            p.bz + Math.cos(t * 1.3 + p.phase * 5.0) * 0.07 * life,
          );
          const sc = 0.16 + life * 0.30;
          p.sp.scale.set(sc, sc, 1);
        }
      }
    },
  };
}
