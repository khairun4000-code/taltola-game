import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { box, cylinder, worldUV, mergeStaticMeshes, getSharedArchPointLights } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

/**
 * KHULNA CIRCUIT HOUSE MAIDAN (খুলনা সার্কিট হাউজ ময়দান — REAL STREET-VIEW & SATELLITE 3D GLB MODULE)
 *
 * Built specifically around the game's existing enterable Khulna Circuit House (leaving it 100% untouched):
 *  - Full sandy-and-grassy Maidan + Northern Extension + Blue Outdoor Sports Court + East-West Concrete Walkway
 *  - Authentic Main Entrance Gate ("খুলনা সার্কিট হাউজ ময়দান") with ribbed white ceramic tiles, posters & red-brown finials
 *  - Rusted steel A-frame/tripod pipe barriers (South & East), 6-course red-brick dwarf wall + white/red pillars (West),
 *    Liberation War Mural wall (East)
 *  - Interlocking diagonal red/cream/grey hexagonal paver footpaths, black-and-yellow striped curbs, storm drains & vendor cart
 *  - Surrounding Upper Jessore Rd, West & SE buildings (Hasan Tower, 5F Apartment, আঃ সাত্তার ম্যানসন, Heritage Colonial bldgs, Club Pavilion)
 */

export const MAIDAN_ANCHOR = {
  x: 40.0,
  z: -620.0,
};

// Spawn directly on Upper Jessore Rd (36 Upper Jessore Rd) facing North into the Main Gate!
export const MAIDAN_SPAWN = {
  x: 40.0,
  z: -520.2,
  lookX: 40.0,
  lookZ: -548.0,
};

const QUALITY_VIS_DIST = {
  low: 195,
  medium: 255,
  high: 305,
  ultra: 345,
  extreme: 360,
};

function resolveCircleAABB(pos, r, minX, maxX, minZ, maxZ) {
  const cx = THREE.MathUtils.clamp(pos.x, minX, maxX);
  const cz = THREE.MathUtils.clamp(pos.z, minZ, maxZ);
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const dSq = dx * dx + dz * dz;
  if (dSq < r * r) {
    if (dSq < 1e-8) {
      const dL = Math.abs(pos.x - minX);
      const dR = Math.abs(maxX - pos.x);
      const dN = Math.abs(pos.z - minZ);
      const dS = Math.abs(maxZ - pos.z);
      const m = Math.min(dL, dR, dN, dS);
      if (m === dL) pos.x = minX - r;
      else if (m === dR) pos.x = maxX + r;
      else if (m === dN) pos.z = minZ - r;
      else pos.z = maxZ + r;
    } else {
      const d = Math.sqrt(dSq);
      pos.x += (dx / d) * (r - d);
      pos.z += (dz / d) * (r - d);
    }
    return true;
  }
  return false;
}

function resolveCircleSegment(pos, r, ax, az, bx, bz, halfThick = 0.16) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? THREE.MathUtils.clamp(((pos.x - ax) * vx + (pos.z - az) * vz) / lenSq, 0, 1) : 0;
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const minDist = r + halfThick;
  const dSq = dx * dx + dz * dz;
  if (dSq < minDist * minDist) {
    const d = Math.sqrt(Math.max(dSq, 1e-8));
    pos.x = cx + (dx / d) * minDist;
    pos.z = cz + (dz / d) * minDist;
    return true;
  }
  return false;
}

export function buildKhulnaCircuitHouseMaidan(parent, _m, renderer = null) {
  const root = new THREE.Group();
  root.name = 'KhulnaCircuitHouseMaidan_RealGLB';
  root.position.set(MAIDAN_ANCHOR.x, 0.0, MAIDAN_ANCHOR.z);
  root.visible = false;
  root.matrixAutoUpdate = false;
  root.updateMatrix();
  parent.add(root);

  const state = {
    loaded: false,
    loading: false,
    qualityMode: 'medium',
    nightFactor: 0.0,
    envMap: null,
    visDistSq: QUALITY_VIS_DIST.medium * QUALITY_VIS_DIST.medium,
    allMats: [],
    allMeshes: [],
    nightUniform: { value: 0.0 },
    timeUniform: { value: 0.0 },
    emissiveMats: [],
    ultraLights: [],
    archHighDetailG: null,
    ultraLightsG: null,
  };

  // Load shared 1024px WebP 4-channel PBR texture library (Albedo + Calibrated Subtle Normal + Spatial Roughness + Cavity AO!)
  const texLoader = new THREE.TextureLoader();
  const loadPbrTex = (url, isColor = true, repX = 1, repY = 1, isAO = false) => {
    const t = texLoader.load(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    if (isAO) t.channel = 0; // Share primary UV channel cleanly across all GLB & procedural meshes!
    return t;
  };
  const pbrTex = {
    stucco: loadPbrTex('./assets/commerce_college/textures/khulna_smooth_plaster.webp', true, 1, 1),
    stuccoN: loadPbrTex('./assets/commerce_college/textures/khulna_smooth_plaster_n.webp', false, 1, 1),
    stuccoR: loadPbrTex('./assets/commerce_college/textures/khulna_smooth_plaster_r.webp', false, 1, 1),
    stuccoAO: loadPbrTex('./assets/commerce_college/textures/khulna_smooth_plaster_ao.webp', false, 1, 1, true),
    concrete: loadPbrTex('./assets/commerce_college/textures/khulna_weathered_concrete.webp', true, 1, 1),
    brick: loadPbrTex('./assets/commerce_college/textures/khulna_exposed_grey_brick.webp', true, 1, 1),
    brickN: loadPbrTex('./assets/commerce_college/textures/khulna_exposed_grey_brick_n.webp', false, 1, 1),
    brickR: loadPbrTex('./assets/commerce_college/textures/khulna_exposed_grey_brick_r.webp', false, 1, 1),
    brickAO: loadPbrTex('./assets/commerce_college/textures/khulna_exposed_grey_brick_ao.webp', false, 1, 1, true),
    canopy: loadPbrTex('./assets/commerce_college/textures/khulna_tropical_canopy_leaves.webp', true, 2.8, 2.8),
    canopyN: loadPbrTex('./assets/commerce_college/textures/khulna_tropical_canopy_leaves_n.webp', false, 2.8, 2.8),
    canopyR: loadPbrTex('./assets/commerce_college/textures/khulna_tropical_canopy_leaves_r.webp', false, 2.8, 2.8),
    canopyAO: loadPbrTex('./assets/commerce_college/textures/khulna_tropical_canopy_leaves_ao.webp', false, 2.8, 2.8, true),
    shutter: loadPbrTex('./assets/commerce_college/textures/khulna_rolling_shutter.webp', true, 1, 1),
    shutterN: loadPbrTex('./assets/commerce_college/textures/khulna_rolling_shutter_n.webp', false, 1, 1),
    shutterR: loadPbrTex('./assets/commerce_college/textures/khulna_rolling_shutter_r.webp', false, 1, 1),
    shutterAO: loadPbrTex('./assets/commerce_college/textures/khulna_rolling_shutter_ao.webp', false, 1, 1, true),
    durba: loadPbrTex('./assets/commerce_college/textures/khulna_durba_grass.webp', true, 1, 1),
    durbaN: loadPbrTex('./assets/commerce_college/textures/khulna_durba_grass_n.webp', false, 36, 42),
  };

  // World-space Khulna monsoon rainwater streaks & rising-damp base AO shader for GLB architectural walls
  function patchMaidanWallWeathering(mat) {
    if (!mat || mat.userData?._mdWallPatched) return;
    mat.userData._mdWallPatched = true;
    const prevCompile = mat.onBeforeCompile;
    const prevKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}maidan-wall-pbr-v1`;
    mat.onBeforeCompile = (shader, r) => {
      if (prevCompile) prevCompile(shader, r);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMdWallPos;\nvarying vec3 vMdWallNrm;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vMdWallPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vMdWallNrm = normalize(mat3(modelMatrix) * objectNormal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMdWallPos;\nvarying vec3 vMdWallNrm;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float _isVert = 1.0 - abs(vMdWallNrm.y);
          float _damp = mix(0.74, 1.0, smoothstep(0.0, 1.65, max(0.0, vMdWallPos.y)));
          float _st1 = sin(vMdWallPos.x * 1.45 + vMdWallPos.z * 1.28) * cos(vMdWallPos.x * 3.1 - vMdWallPos.z * 2.4);
          float _st2 = sin(vMdWallPos.x * 0.38 - vMdWallPos.z * 0.41 + vMdWallPos.y * 0.14);
          float _rainStreak = smoothstep(0.32, 0.92, _st1 * 0.5 + 0.5) * smoothstep(2.0, 24.0, vMdWallPos.y) * 0.085;
          float _macroPatina = 0.96 + _st2 * 0.045;
          diffuseColor.rgb *= mix(1.0, _damp * _macroPatina * (1.0 - _rainStreak), _isVert * 0.85);`,
        );
    };
    mat.needsUpdate = true;
  }

  // World-space photoreal Durba grass + stadium mowed stripes + sandy footpath micro-grain shader for Boro Math terrain
  function patchMaidanFieldTurf(mat) {
    if (!mat || mat.userData?._mdTurfPatched) return;
    mat.userData._mdTurfPatched = true;
    const prevCompile = mat.onBeforeCompile;
    const prevKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}maidan-turf-4k-v1`;
    mat.onBeforeCompile = (shader, r) => {
      if (prevCompile) prevCompile(shader, r);
      shader.uniforms.uDurbaMap = { value: pbrTex.durba };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMdFieldWPos;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vMdFieldWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform sampler2D uDurbaMap;\nvarying vec3 vMdFieldWPos;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          // Now runs AFTER map_fragment so diffuseColor.rgb holds the real baked GLB green-grass vs sandy-earth color!
          float _isGrass = smoothstep(0.015, 0.085, diffuseColor.g - diffuseColor.r);
          vec3 _dNear = texture2D(uDurbaMap, vMdFieldWPos.xz * 0.22).rgb;
          vec3 _dFar  = texture2D(uDurbaMap, vMdFieldWPos.zx * 0.065 + vec2(0.37, 0.61)).rgb;
          vec3 _durbaMix = mix(_dNear, _dFar, 0.36);
          float _mowStripe = sin(vMdFieldWPos.x * 0.52) * 0.032;
          float _macroPatch = sin(vMdFieldWPos.x * 0.055 + vMdFieldWPos.z * 0.052) * cos(vMdFieldWPos.z * 0.068 - vMdFieldWPos.x * 0.041);
          float _wearPatch = smoothstep(0.14, 0.72, _macroPatch * 0.5 + 0.5 + sin(vMdFieldWPos.x * 0.14 - vMdFieldWPos.z * 0.12) * 0.22);
          vec3 _lushTurf = _durbaMix * vec3(0.72, 0.80, 0.54) * (0.94 + _mowStripe);
          // Warm sun-baked dusty Khulna sandy-earth micro-grain matching real May 2024 Street View Boro Math!
          float _sandGrain = fract(sin(dot(floor(vMdFieldWPos.xz * 22.0), vec2(127.1, 311.7))) * 43758.5453);
          vec3 _sandySoil = vec3(0.68, 0.63, 0.53) * (0.88 + _sandGrain * 0.14 + _macroPatch * 0.06);
          vec3 _fieldBlend = mix(_lushTurf, _sandySoil, _wearPatch * 0.42);
          diffuseColor.rgb = mix(diffuseColor.rgb * (0.88 + _sandGrain * 0.14), _fieldBlend, _isGrass);`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float _dewSpec = sin(vMdFieldWPos.x * 11.5 - vMdFieldWPos.z * 13.2) * 0.5 + 0.5;
          roughnessFactor = clamp(roughnessFactor - _dewSpec * 0.10, 0.64, 0.96);`,
        );
    };
    mat.needsUpdate = true;
  }

  // Sun-dappled backlit tropical rain-tree canopy shader (kills dark blocky low-poly blob look + adds gentle breeze sway!)
  function patchMaidanCanopyFoliage(mat) {
    if (!mat || mat.userData?._mdCanopyPatched) return;
    mat.userData._mdCanopyPatched = true;
    const prevCompile = mat.onBeforeCompile;
    const prevKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}maidan-canopy-sss-v2`;
    mat.onBeforeCompile = (shader, r) => {
      if (prevCompile) prevCompile(shader, r);
      shader.uniforms.uMdTime = state.timeUniform;
      shader.uniforms.uMdNight = state.nightUniform;
      shader.uniforms.uCanopyTri = { value: pbrTex.canopy };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uMdTime;\nvarying vec3 vMdLeafWPos;\nvarying vec3 vMdLeafNrm;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec3 _wInit = (modelMatrix * vec4(transformed, 1.0)).xyz;
          float _gust = sin(uMdTime * 1.45 + _wInit.x * 0.28 + _wInit.z * 0.24) * 0.065;
          float _flutter = cos(uMdTime * 2.9 + _wInit.x * 1.15 - _wInit.y * 0.85) * 0.022;
          float _hMask = smoothstep(5.0, 11.5, _wInit.y);
          transformed.x += (_gust + _flutter) * _hMask;
          transformed.z += (_gust * 0.6 - _flutter) * _hMask;
          vMdLeafWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vMdLeafNrm = normalize(mat3(modelMatrix) * objectNormal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uMdNight;\nuniform sampler2D uCanopyTri;\nvarying vec3 vMdLeafWPos;\nvarying vec3 vMdLeafNrm;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Seamless world-space triplanar botanical leaf sampling (ZERO UV stretching on any angled canopy face!)
          vec3 _triW = pow(abs(vMdLeafNrm), vec3(3.0));
          _triW /= max(_triW.x + _triW.y + _triW.z, 0.0001);
          vec3 _cX = texture2D(uCanopyTri, vMdLeafWPos.zy * 0.48).rgb;
          vec3 _cY = texture2D(uCanopyTri, vMdLeafWPos.xz * 0.48).rgb;
          vec3 _cZ = texture2D(uCanopyTri, vMdLeafWPos.xy * 0.48).rgb;
          vec3 _leafTri = _cX * _triW.x + _cY * _triW.y + _cZ * _triW.z;
          // Sun-dappled warm top crown vs cool deep shaded underside + subtle leaf cluster variation!
          float _topSun = smoothstep(-0.35, 0.82, vMdLeafNrm.y);
          float _clump = sin(vMdLeafWPos.x * 1.85 + vMdLeafWPos.y * 1.35) * cos(vMdLeafWPos.z * 1.75 - vMdLeafWPos.x * 0.95);
          vec3 _deepShade = vec3(0.62, 0.78, 0.56);
          vec3 _sunCrown = vec3(1.18, 1.26, 0.88);
          diffuseColor.rgb = _leafTri * mix(_deepShade, _sunCrown, clamp(_topSun * 0.78 + _clump * 0.16 + 0.16, 0.0, 1.0));`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          // Subtle sunlit chlorophyll subsurface translucency on sunlit upper leaves during daytime
          float _sssDay = max(0.0, 1.0 - uMdNight * 1.25) * smoothstep(0.15, 0.95, vMdLeafNrm.y) * 0.085;
          totalEmissiveRadiance += vec3(0.28, 0.42, 0.09) * _sssDay;`,
        );
    };
    mat.needsUpdate = true;
  }

  // Architectural reflective glass with procedural aluminum mullions + realistic inhabited night apartment glow!
  function patchMaidanWindowGlass(mat, isFullFacadeTex = false) {
    if (!mat || mat.userData?._mdWinPatched) return;
    mat.userData._mdWinPatched = true;
    const prevCompile = mat.onBeforeCompile;
    const prevKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey() : '';
    mat.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}maidan-win-${isFullFacadeTex ? 'fac' : 'pane'}-v1`;
    mat.onBeforeCompile = (shader, r) => {
      if (prevCompile) prevCompile(shader, r);
      shader.uniforms.uMdNight = state.nightUniform;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vMdWinPos;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vMdWinPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uMdNight;\nvarying vec3 vMdWinPos;')
        .replace(
          isFullFacadeTex ? '#include <map_fragment>' : '#include <color_fragment>',
          isFullFacadeTex
            ? `#include <map_fragment>
               float _fStucco = (fract(sin(dot(floor(vMdWinPos.xy * 12.0 + vMdWinPos.z * 12.0), vec2(127.1, 311.7))) * 43758.5453) - 0.5) * 0.045;
               float _fDamp = mix(0.84, 1.0, smoothstep(0.0, 1.8, max(0.0, vMdWinPos.y)));
               diffuseColor.rgb *= clamp(_fDamp + _fStucco, 0.78, 1.06);`
            : `#include <color_fragment>
               // Crisp anodized aluminum vertical/horizontal mullions + soft interior blind gradient inside each glass bay!
               float _uW = fract((vMdWinPos.x + vMdWinPos.z) * 0.85);
               float _vW = fract(vMdWinPos.y * 0.72);
               float _mull = max(smoothstep(0.055, 0.02, min(_uW, 1.0 - _uW)), smoothstep(0.055, 0.02, min(_vW, 1.0 - _vW)));
               float _midBar = smoothstep(0.032, 0.01, abs(_uW - 0.5));
               float _frame = max(_mull, _midBar * 0.85);
               float _blind = 0.86 + 0.14 * sin(vMdWinPos.y * 28.0) * step(0.45, _vW);
               vec3 _glassCol = vec3(0.09, 0.15, 0.21) * _blind;
               vec3 _frameCol = vec3(0.42, 0.46, 0.50);
               diffuseColor.rgb = mix(_glassCol, _frameCol, _frame);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          isFullFacadeTex
            ? `#include <emissivemap_fragment>
               // Gently light dark glass panes baked into Sattar Mansion & Hasan Tower facades at night!
               float _isDarkGlass = smoothstep(0.36, 0.18, dot(diffuseColor.rgb, vec3(0.35, 0.45, 0.20))) * step(4.8, vMdWinPos.y);
               vec2 _cellF = floor(vec2((vMdWinPos.x + vMdWinPos.z) * 0.28, vMdWinPos.y * 0.28));
               float _rndF = fract(sin(dot(_cellF, vec2(127.1, 311.7))) * 43758.5453);
               float _litF = step(0.44, _rndF) * _isDarkGlass * uMdNight;
               vec3 _wColF = _rndF > 0.84 ? vec3(0.75, 0.88, 1.0) : vec3(1.0, 0.78, 0.44);
               totalEmissiveRadiance += _wColF * _litF * 0.78;`
            : `#include <emissivemap_fragment>
               // Checkerboard warm tungsten & cool fluorescent inhabited apartments across Maidan towers at night!
               vec2 _cellW = floor(vec2((vMdWinPos.x + vMdWinPos.z) * 0.30, vMdWinPos.y * 0.30));
               float _rndW = fract(sin(dot(_cellW, vec2(91.7, 241.3))) * 43758.5453);
               float _uM = fract((vMdWinPos.x + vMdWinPos.z) * 0.85);
               float _vM = fract(vMdWinPos.y * 0.72);
               float _inPane = smoothstep(0.04, 0.08, min(_uM, 1.0 - _uM)) * smoothstep(0.04, 0.08, min(_vM, 1.0 - _vM));
               float _litW = step(0.42, _rndW) * _inPane * uMdNight;
               vec3 _aptCol = _rndW > 0.85 ? vec3(0.76, 0.90, 1.0) : vec3(1.0, 0.79, 0.46);
               totalEmissiveRadiance += _aptCol * _litW * (0.68 + 0.42 * fract(_rndW * 13.7));`,
        );
    };
    mat.needsUpdate = true;
  }

  // Real 3D Architectural Detailing on flat Maidan-corridor towers (SW 10F Tower, A. Sattar Mansion, SW Shaheen Block, 5F Cream Apt)
  // + 4 Dynamic Warm Avenue PointLights (`ultraLightsG`) — visible on High/Ultra 4K ONLY (0 cost on Low Smooth!)
  function buildCorridorTowerArchitecture() {
    const hdG = new THREE.Group();
    hdG.name = 'MaidanCorridor_3DArchDetails';

    const concreteTrimMat = new THREE.MeshStandardMaterial({
      map: pbrTex.stucco, normalMap: pbrTex.stuccoN, normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: pbrTex.stuccoR, aoMap: pbrTex.stuccoAO, aoMapIntensity: 0.75,
      color: 0xd0cbc0, roughness: 1.0, metalness: 0.02,
    });
    const terracottaTrimMat = new THREE.MeshStandardMaterial({
      map: pbrTex.stucco, normalMap: pbrTex.stuccoN, normalScale: new THREE.Vector2(0.30, 0.30),
      roughnessMap: pbrTex.stuccoR, aoMap: pbrTex.stuccoAO, aoMapIntensity: 0.78,
      color: 0x91493f, roughness: 1.0, metalness: 0.02,
    });
    const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.46, metalness: 0.65 });
    const alumMullionMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d0, roughness: 0.28, metalness: 0.78 });
    const acBodyMat = new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.55, metalness: 0.14 });
    const pvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x6c7580, roughness: 0.48, metalness: 0.15 });
    const gaziTankMat = new THREE.MeshStandardMaterial({ color: 0x181e26, roughness: 0.36, metalness: 0.12 });
    const curtainGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a423c, roughness: 0.10, metalness: 0.26, clearcoat: 0.65, clearcoatRoughness: 0.12, envMapIntensity: 1.15,
    });
    patchMaidanWindowGlass(curtainGlassMat, false);
    const towerGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1b2d3f, roughness: 0.13, metalness: 0.22, clearcoat: 0.55, clearcoatRoughness: 0.14, envMapIntensity: 1.0,
    });
    patchMaidanWindowGlass(towerGlassMat, false);

    for (const dm of [concreteTrimMat, terracottaTrimMat, darkIronMat, alumMullionMat, acBodyMat, pvcPipeMat, gaziTankMat, curtainGlassMat, towerGlassMat]) {
      dm.userData._origNormalMap = dm.normalMap || null;
      state.allMats.push(dm);
    }

    const addMiniAC = (lx, ly, lz, rotY = 0) => {
      const g = new THREE.Group();
      g.position.set(lx, ly, lz);
      g.rotation.y = rotY;
      box(g, [0.76, 0.52, 0.30], [0, 0, 0.15], acBodyMat, { castShadow: false });
      cylinder(g, 0.18, 0.18, 0.04, [-0.14, 0, 0.30], darkIronMat, 8);
      for (const bx of [-0.28, 0.28]) box(g, [0.05, 0.06, 0.34], [bx, -0.29, 0.15], darkIronMat, { castShadow: false });
      hdG.add(g);
    };

    // 1) SW 10F Concrete Tower (local x: -107.7..-88.3, z: 111.79..130.21, y: 0..36.65 — directly behind Shaheen Hotel!)
    //    Transforms the flat grey West face (`x = -107.7`, facing Shaheen Hotel) & North face (`z = 111.79`) with real 3D balconies,
    //    wrought-iron railings, sliding glass balcony doors, chhajjas, rainwater pipes, rooftop tanks & Split-ACs!
    {
      const xW = -107.72, zN = 111.76;
      for (let fl = 2; fl <= 9; fl++) {
        const fy = fl * 3.55;
        // West-facing cantilevered balconies (`z = 114.6..127.4`) facing Shaheen Hotel & Upper Jessore Rd camera!
        box(hdG, [0.95, 0.18, 12.6], [xW - 0.44, fy, 121.0], concreteTrimMat, { castShadow: false });
        box(hdG, [0.06, 0.06, 12.6], [xW - 0.88, fy + 1.02, 121.0], darkIronMat, { castShadow: false });
        box(hdG, [0.05, 0.04, 12.6], [xW - 0.88, fy + 0.54, 121.0], darkIronMat, { castShadow: false });
        for (let bz = 115.0; bz <= 127.0; bz += 1.5) {
          box(hdG, [0.045, 0.94, 0.045], [xW - 0.88, fy + 0.55, bz], darkIronMat, { castShadow: false });
        }
        // Recessed balcony glass door panels along West face
        for (const bz of [117.2, 121.0, 124.8]) {
          box(hdG, [0.08, 2.25, 2.15], [xW - 0.02, fy + 1.25, bz], towerGlassMat, { castShadow: false });
          box(hdG, [0.12, 0.12, 2.35], [xW - 0.04, fy + 2.42, bz], concreteTrimMat, { castShadow: false });
        }
        // North road-facing concrete floor cornice & window chhajja sunshades (`x = -106..-90`)
        box(hdG, [19.6, 0.18, 0.34], [-98.0, fy, zN - 0.14], concreteTrimMat, { castShadow: false });
        for (const bx of [-104.2, -98.0, -91.8]) {
          box(hdG, [2.6, 0.10, 0.42], [bx, fy + 2.45, zN - 0.20], concreteTrimMat, { castShadow: false });
        }
        if (fl % 2 === 0) addMiniAC(xW - 0.06, fy + 0.65, 113.4, -Math.PI * 0.5);
        if (fl % 3 === 1) addMiniAC(-95.2, fy + 0.72, zN - 0.06, Math.PI);
      }
      // Vertical PVC rainwater downspouts + rooftop parapet & twin Gazi overhead water tanks
      cylinder(hdG, 0.055, 0.055, 34.5, [xW - 0.08, 17.5, 112.4], pvcPipeMat, 8);
      cylinder(hdG, 0.055, 0.055, 34.5, [-88.6, 17.5, zN - 0.08], pvcPipeMat, 8);
      box(hdG, [19.8, 0.95, 0.26], [-98.0, 37.1, zN + 0.15], terracottaTrimMat, { castShadow: false });
      box(hdG, [0.26, 0.95, 18.6], [xW + 0.15, 37.1, 121.0], terracottaTrimMat, { castShadow: false });
      cylinder(hdG, 0.78, 0.80, 1.65, [-103.5, 37.5, 116.5], gaziTankMat, 10);
      cylinder(hdG, 0.78, 0.80, 1.65, [-101.2, 37.5, 116.5], gaziTankMat, 10);
    }

    // 2) আঃ সাত্তার ম্যানসন · ৩৯ যশোর রোড (local x: -53.53..-34.47, z: 112.69..130.31, y: 0..23.0 — foreground right of Boro Math!)
    //    Adds crisp 3D projecting curtain-wall aluminum mullions, glossy reflective emerald-tinted glass bays (including mezzanine y=3.65..5.40
    //    replacing the flat matte green rectangle, while keeping the ground-floor `আঃ সাত্তার ম্যানসন` Bangla sign at y<3.45 100% readable!),
    //    floor ledges, terracotta vertical pilasters & rooftop parapet/tanks!
    {
      const zN = 112.64;
      for (const fy of [3.55, 5.45, 9.25, 13.05, 16.85, 20.65, 23.02]) {
        box(hdG, [19.4, 0.20, 0.40], [-44.0, fy, zN - 0.16], concreteTrimMat, { castShadow: false });
      }
      // 4 projecting terracotta vertical corner & bay pilasters framing all glass curtain bays (mezzanine + upper floors!)
      for (const px of [-53.35, -47.2, -40.8, -34.65]) {
        box(hdG, [0.46, 19.5, 0.36], [px, 13.30, zN - 0.14], terracottaTrimMat, { castShadow: false });
      }
      // 3 tall recessed reflective tinted architectural glass bays w/ crisp 3D anodized aluminum vertical & horizontal mullions!
      for (const bx of [-50.25, -44.0, -37.75]) {
        box(hdG, [5.45, 18.85, 0.08], [bx, 13.12, zN - 0.02], curtainGlassMat, { castShadow: false });
        for (const mx of [-2.72, -0.92, 0.92, 2.72]) {
          box(hdG, [0.09, 19.0, 0.16], [bx + mx, 13.12, zN - 0.07], alumMullionMat, { castShadow: false });
        }
        for (let my = 4.5; my <= 22.0; my += 1.85) {
          box(hdG, [5.52, 0.08, 0.15], [bx, my, zN - 0.07], alumMullionMat, { castShadow: false });
        }
      }
      addMiniAC(-52.2, 6.1, zN - 0.10, Math.PI);
      addMiniAC(-35.8, 9.9, zN - 0.10, Math.PI);
      cylinder(hdG, 0.05, 0.05, 22.5, [-53.45, 11.4, zN - 0.12], pvcPipeMat, 8);
      box(hdG, [19.5, 0.85, 0.28], [-44.0, 23.45, zN + 0.15], terracottaTrimMat, { castShadow: false });
      cylinder(hdG, 0.72, 0.74, 1.50, [-49.5, 23.8, 118.0], gaziTankMat, 10);
    }

    // 3) SW Shaheen Commercial Block (local x: -80.27..-59.73, z: 113.91, y: 0..20.0) & 5F Cream Apartment (local x: -29.8..-14.2, z: 111.8)
    {
      for (let fl = 1; fl <= 5; fl++) {
        const fy = fl * 3.55;
        box(hdG, [20.8, 0.20, 0.36], [-70.0, fy, 113.78], concreteTrimMat, { castShadow: false });
        for (const bx of [-76.5, -70.0, -63.5]) {
          box(hdG, [3.2, 0.10, 0.42], [bx, fy + 2.35, 113.72], concreteTrimMat, { castShadow: false });
        }
        if (fl <= 4) {
          box(hdG, [15.9, 0.18, 0.34], [-22.0, fy, 111.66], concreteTrimMat, { castShadow: false });
          for (const bx of [-26.8, -22.0, -17.2]) {
            box(hdG, [2.6, 0.10, 0.40], [bx, fy + 2.35, 111.60], concreteTrimMat, { castShadow: false });
          }
        }
      }
      addMiniAC(-61.5, 4.3, 113.80, Math.PI);
      addMiniAC(-78.0, 7.8, 113.80, Math.PI);
      addMiniAC(-16.2, 4.4, 111.72, Math.PI);
      cylinder(hdG, 0.70, 0.72, 1.45, [-74.0, 20.75, 119.0], gaziTankMat, 10);
      cylinder(hdG, 0.68, 0.70, 1.40, [-25.0, 18.0, 116.5], gaziTankMat, 10);
    }

    try { mergeStaticMeshes(hdG); } catch {}
    hdG.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = true;
        o.matrixAutoUpdate = false;
        o.updateMatrix();
      }
    });

    // 4) Organic Alpha-Cutout 3D Botanical Rain-Tree Outer-Crown Twig Clusters (ONE InstancedMesh draw call!)
    //    Breaks up smooth round polygon crown silhouettes along all 26 roadside Boro Math trees into airy sunlit Khulna rain-tree twigs (`final_step_23.png`!)
    {
      const cCv = document.createElement('canvas'); cCv.width = 256; cCv.height = 256;
      const cCt = cCv.getContext('2d');
      cCt.clearRect(0, 0, 256, 256);
      // Draw natural branching rain-tree twig stem + 5 radiating compound pinnate frond sprays with sunlit emerald & olive leaflets!
      const drawSpray = (x0, y0, ang, len, leafCols) => {
        cCt.strokeStyle = '#3b2e22'; cCt.lineWidth = 3.2;
        const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
        cCt.beginPath(); cCt.moveTo(x0, y0); cCt.lineTo(x1, y1); cCt.stroke();
        const pairs = 9;
        for (let p = 1; p <= pairs; p++) {
          const t = p / (pairs + 0.4);
          const bx = x0 + (x1 - x0) * t, by = y0 + (y1 - y0) * t;
          const sz = (1.0 - Math.abs(t - 0.45) * 0.75) * 16.5;
          for (const side of [-1, 1]) {
            const la = ang + side * 1.05;
            cCt.save();
            cCt.translate(bx + Math.cos(la) * sz * 0.55, by + Math.sin(la) * sz * 0.55);
            cCt.rotate(la);
            cCt.fillStyle = leafCols[(p + (side > 0 ? 1 : 0)) % leafCols.length];
            cCt.beginPath();
            cCt.ellipse(0, 0, sz * 0.68, sz * 0.30, 0, 0, Math.PI * 2);
            cCt.fill();
            cCt.restore();
          }
        }
      };
      const greens = ['#335e22', '#44762a', '#284d1a', '#558732', '#3a6824'];
      drawSpray(128, 240, -Math.PI * 0.5, 196, greens);
      drawSpray(128, 212, -Math.PI * 0.5 - 0.56, 152, greens);
      drawSpray(128, 212, -Math.PI * 0.5 + 0.56, 152, greens);
      drawSpray(128, 165, -Math.PI * 0.5 - 0.88, 118, greens);
      drawSpray(128, 165, -Math.PI * 0.5 + 0.88, 118, greens);
      drawSpray(128, 122, -Math.PI * 0.5 - 0.65, 92, greens);
      drawSpray(128, 122, -Math.PI * 0.5 + 0.65, 92, greens);

      const twigTex = new THREE.CanvasTexture(cCv);
      twigTex.colorSpace = THREE.SRGBColorSpace;
      twigTex.anisotropy = 8;
      const twigMat = new THREE.MeshStandardMaterial({
        map: twigTex, alphaTest: 0.32, side: THREE.DoubleSide,
        roughness: 0.72, metalness: 0.0, envMapIntensity: 0.58,
      });
      twigMat.userData._baseEnvIntensity = 0.58;
      // Dedicated lightweight wind sway + sunlit leaf SSS (preserves crisp twigTex alpha & per-instance HSL tint without double-multiplying!)
      twigMat.customProgramCacheKey = () => 'maidan-twig-wind-sss-v1';
      twigMat.onBeforeCompile = (shader) => {
        shader.uniforms.uMdTime = state.timeUniform;
        shader.uniforms.uMdNight = state.nightUniform;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uMdTime;\nvarying float vTwigH;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            vec4 _twW = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
            float _twG = sin(uMdTime * 1.65 + _twW.x * 0.32 + _twW.z * 0.28) * 0.085;
            float _twF = cos(uMdTime * 3.1 + _twW.x * 1.4 - _twW.y * 0.9) * 0.032;
            transformed.x += _twG + _twF;
            transformed.z += _twG * 0.55 - _twF;
            vTwigH = smoothstep(6.2, 11.2, _twW.y);`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uMdNight;\nvarying float vTwigH;')
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            float _twSSS = max(0.0, 1.0 - uMdNight * 1.25) * (0.04 + vTwigH * 0.09);
            totalEmissiveRadiance += vec3(0.30, 0.44, 0.10) * _twSSS;`,
          );
      };
      state.allMats.push(twigMat);

      // Build crossed double-quad twig card geometry so each instance has full 3D volume from every camera angle!
      const p1 = new THREE.PlaneGeometry(2.45, 2.45);
      const p2 = new THREE.PlaneGeometry(2.45, 2.45);
      p2.rotateY(Math.PI * 0.5);
      const cGeo = new THREE.BufferGeometry();
      const pos1 = p1.attributes.position.array, pos2 = p2.attributes.position.array;
      const nrm1 = p1.attributes.normal.array,   nrm2 = p2.attributes.normal.array;
      const uv1  = p1.attributes.uv.array,       uv2  = p2.attributes.uv.array;
      const idx1 = p1.index.array,               idx2 = p2.index.array;
      const mergedPos = new Float32Array(pos1.length + pos2.length);
      mergedPos.set(pos1, 0); mergedPos.set(pos2, pos1.length);
      const mergedNrm = new Float32Array(nrm1.length + nrm2.length);
      mergedNrm.set(nrm1, 0); mergedNrm.set(nrm2, nrm1.length);
      const mergedUv = new Float32Array(uv1.length + uv2.length);
      mergedUv.set(uv1, 0); mergedUv.set(uv2, uv1.length);
      const mergedIdx = new Uint16Array(idx1.length + idx2.length);
      mergedIdx.set(idx1, 0);
      for (let k = 0; k < idx2.length; k++) mergedIdx[idx1.length + k] = idx2[k] + 4;
      cGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
      cGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNrm, 3));
      cGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
      cGeo.setIndex(new THREE.BufferAttribute(mergedIdx, 1));
      p1.dispose(); p2.dispose();

      // Exact 26 roadside tree trunk centers along Upper Jessore Rd & Boro Math extracted from khulna_circuit_house_maidan.glb!
      const roadsideTrunks = [
        [-71.6, 96.5], [-71.6, 109.4], [-70.3, 93.7], [-62.4, 95.7], [-55.6, 108.1],
        [-53.3, 94.9], [-44.1, 94.2], [-39.7, 106.9], [-34.9, 93.4], [-25.8, 92.7],
        [-23.7, 105.7], [-16.6, 92.0], [-6.6, 91.2], [5.8, 91.4], [11.0, 90.8],
        [20.2, 91.0], [24.2, 104.2], [29.4, 91.1], [38.6, 91.2], [40.2, 104.4],
        [47.7, 91.4], [56.2, 104.7], [56.9, 91.5], [64.2, 87.7],
      ];
      const perTree = 14;
      const twigInst = new THREE.InstancedMesh(cGeo, twigMat, roadsideTrunks.length * perTree);
      twigInst.castShadow = false;
      twigInst.receiveShadow = true;
      twigInst.frustumCulled = false;
      const dObj = new THREE.Object3D();
      const tCol = new THREE.Color();
      let idxM = 0;
      for (let ti = 0; ti < roadsideTrunks.length; ti++) {
        const [tx, tz] = roadsideTrunks[ti];
        for (let j = 0; j < perTree; j++) {
          const seed = (ti * 37 + j * 19) * 0.6180339;
          const frac = (v) => v - Math.floor(v);
          const ang = (j / perTree) * Math.PI * 2 + frac(seed * 7.3) * 0.45;
          const isUpper = j >= 10;
          const rad = isUpper ? (1.2 + frac(seed * 11.1) * 1.8) : (2.7 + frac(seed * 13.7) * 1.9);
          const py = isUpper ? (10.2 + frac(seed * 5.9) * 1.4) : (6.6 + frac(seed * 9.3) * 2.8);
          dObj.position.set(tx + Math.cos(ang) * rad, py, tz + Math.sin(ang) * rad);
          dObj.rotation.set(
            (frac(seed * 3.1) - 0.5) * 0.65,
            ang + frac(seed * 4.7) * Math.PI,
            (frac(seed * 6.2) - 0.5) * 0.55,
          );
          const sc = 0.85 + frac(seed * 8.9) * 0.68;
          dObj.scale.set(sc, sc * 0.88, sc);
          dObj.updateMatrix();
          twigInst.setMatrixAt(idxM, dObj.matrix);
          tCol.setHSL(0.26 + (frac(seed * 2.3) - 0.5) * 0.04, 0.36 + frac(seed * 5.1) * 0.14, 0.44 + (isUpper ? 0.10 : 0.0));
          twigInst.setColorAt(idxM, tCol);
          idxM++;
        }
      }
      twigInst.instanceMatrix.needsUpdate = true;
      if (twigInst.instanceColor) twigInst.instanceColor.needsUpdate = true;
      // Attach directly to root so BOTH Ultra 4K and Low Smooth get airy real tree silhouettes at 1 draw call!
      root.add(twigInst);
    }

    root.add(hdG);
    state.archHighDetailG = hdG;

    // Dynamic Warm Avenue Night Light descriptors along Upper Jessore Rd & Boro Math Main Gate (claimed via shared arch pool — ZERO shader recompiles!)
    for (const [lx, ly, lz, col, dist, nInt] of [
      [-64.0, 5.4, 101.0, 0xffd996, 26.0, 11.2], // SW 10F Tower / Shaheen Block avenue glow
      [-44.0, 5.4, 100.5, 0xffe0a4, 26.0, 11.5], // A. Sattar Mansion & West Maidan walkway glow
      [-14.0, 5.5, 99.0,  0xffdfa0, 28.0, 12.0], // Mid Upper Jessore Rd beside Boro Math
      [0.0,   5.8, 92.5,  0xffe7b8, 30.0, 13.2], // Main Gate (`খুলনা সার্কিট হাউজ ময়দান`) dramatic night wash!
    ]) {
      const wp = localToWorld(lx, ly, lz);
      state.ultraLights.push({ x: wp.x, y: wp.y, z: wp.z, color: col, distance: dist, night: nInt });
    }
  }

  let _maidanLightClaimed = false;
  function syncMaidanSharedLights(playerPos = null) {
    const archPool = getSharedArchPointLights(root);
    if (!archPool) return;
    const q = state.qualityMode;
    const isHighOrUltra = q === 'high' || q === 'ultra' || q === 'extreme';
    const nf = state.nightFactor;
    if (!root.visible || !isHighOrUltra || nf <= 0.04 || !playerPos) {
      if (_maidanLightClaimed) {
        archPool.release('maidan_corridor');
        _maidanLightClaimed = false;
      }
      return;
    }
    const specs = [];
    for (let i = 0; i < state.ultraLights.length; i++) {
      const u = state.ultraLights[i];
      const dx = u.x - playerPos.x;
      const dz = u.z - playerPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= 42 * 42) {
        specs.push({ x: u.x, y: u.y, z: u.z, color: u.color, intensity: u.night * nf, distance: u.distance, decay: 1.8, dSq });
      }
    }
    if (specs.length === 0) {
      if (_maidanLightClaimed) {
        archPool.release('maidan_corridor');
        _maidanLightClaimed = false;
      }
      return;
    }
    specs.sort((a, b) => a.dSq - b.dSq);
    archPool.claim('maidan_corridor', specs.slice(0, 2));
    _maidanLightClaimed = true;
  }

  function applyNightToLoadedAssets() {
    const nf = state.nightFactor;
    state.nightUniform.value = nf;
    for (let i = 0; i < state.emissiveMats.length; i++) {
      const e = state.emissiveMats[i];
      e.mat.emissiveIntensity = e.day + (e.night - e.day) * nf;
    }
    syncMaidanSharedLights();
  }

  function applyQualityToLoadedAssets() {
    const q = state.qualityMode;
    const isLow = q === 'low';
    const isMed = q === 'medium';
    const isUltra = q === 'ultra' || q === 'extreme';
    const isHighOrUltra = q === 'high' || isUltra;
    const aniso = isLow ? 1 : (isMed ? 4 : (isUltra ? 16 : 8));
    for (let i = 0; i < state.allMats.length; i++) {
      const mat = state.allMats[i];
      const baseEnv = mat.userData._baseEnvIntensity ?? 0.68;
      if (mat.userData._origAoMap === undefined) mat.userData._origAoMap = mat.aoMap || null;
      if (mat.userData._origMetalness === undefined) mat.userData._origMetalness = mat.metalness ?? 0;
      if (mat.userData._origClearcoat === undefined && 'clearcoat' in mat) mat.userData._origClearcoat = mat.clearcoat ?? 0;
      // Strictly strip heavy PBR map/IBL/clearcoat cost on Low Smooth (512MB iGPU) while keeping Medium/High/Ultra 100% 4-channel PBR!
      mat.envMapIntensity = isLow ? 0.0 : (isUltra ? baseEnv * 1.18 : baseEnv);
      if (state.envMap !== undefined) {
        mat.envMap = isLow ? null : state.envMap;
      }
      // Keep painted metals bright & readable on Low without envMap reflections (restored automatically on Med/High/Ultra!)
      if (typeof mat.metalness === 'number' && mat.userData._origMetalness > 0.18) {
        mat.metalness = isLow ? 0.06 : mat.userData._origMetalness;
      }
      if ('clearcoat' in mat && mat.userData._origClearcoat !== undefined) {
        mat.clearcoat = isLow ? 0.0 : mat.userData._origClearcoat;
      }
      const wantNorm = isLow ? null : (mat.userData._origNormalMap || null);
      const wantRough = isLow ? null : (mat.userData._origRoughnessMap || null);
      const wantAo = isLow ? null : (mat.userData._origAoMap || null);
      if (mat.normalMap !== wantNorm || mat.roughnessMap !== wantRough || mat.aoMap !== wantAo) {
        mat.normalMap = wantNorm;
        mat.roughnessMap = wantRough;
        mat.aoMap = wantAo;
        if (isLow && mat.userData._origRoughnessMap) mat.roughness = 0.84;
        else if (!isLow && mat.userData._origRoughnessMap) mat.roughness = 1.0;
        mat.needsUpdate = true;
      }
      for (const tx of [mat.map, mat.normalMap, mat.roughnessMap, mat.aoMap]) {
        if (tx && tx.anisotropy !== aniso) {
          tx.anisotropy = aniso;
          tx.needsUpdate = true;
        }
      }
    }
    for (let i = 0; i < state.allMeshes.length; i++) {
      const mesh = state.allMeshes[i];
      mesh.castShadow = !isLow && Boolean(mesh.userData._canCastShadow);
      mesh.receiveShadow = !isLow && Boolean(mesh.userData._canReceiveShadow);
    }
    if (state.archHighDetailG) state.archHighDetailG.visible = isHighOrUltra;
    if (state.ultraLightsG) state.ultraLightsG.visible = isHighOrUltra;
    applyNightToLoadedAssets();
  }

  function ensureLoaded() {
    if (state.loaded || state.loading) return;
    state.loading = true;

    const loader = new GLTFLoader();
    loader.load(
      './assets/khulna_circuit_house_maidan.glb',
      (gltf) => {
        const model = gltf.scene;
        model.name = 'KhulnaCircuitHouseMaidan_GLB_Scene';
        model.updateMatrixWorld(true);

        const seenMats = new Set();
        const tmpBox = new THREE.Box3();
        const tmpSize = new THREE.Vector3();

        const stuccoMatNames = new Set([
          'M_Building_Cream', 'M_Building_Yellow', 'M_Building_LightGrey',
          'M_Building_MintGreen', 'M_Building_Terracotta', 'M_Terracotta_Paint',
          'M_Concrete_Whitewash',
        ]);
        const concreteMatNames = new Set([
          'M_Concrete_Walkway', 'M_Concrete_Dark', 'M_Curb_Black', 'M_Curb_Yellow',
        ]);
        const deriveNormalMatNames = new Set([
          'M_Hasan_Tower_Facade', 'M_Sattar_Mansion_Facade', 'M_Gate_Pillar_Tiled',
          'M_West_Red_Brick', 'M_East_Mural_Wall', 'M_Utility_Pole_Poster',
          'M_Drain_Grate', 'M_Painted_Tree_Trunk', 'M_Road_Asphalt', 'M_Basketball_Court',
        ]);

        model.traverse((obj) => {
          if (!obj.isMesh) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          const primaryMat = mats[0];
          const mName = primaryMat?.name || '';

          // Generate clean meter-scale box-projected UVs on originally untextured GLB primitives so PBR textures tile cleanly!
          if (obj.geometry && mats.length === 1) {
            if (stuccoMatNames.has(mName)) {
              worldUV(obj.geometry, 3.6);
            } else if (concreteMatNames.has(mName)) {
              worldUV(obj.geometry, 2.6);
            } else if (mName === 'M_Building_RedBrick') {
              worldUV(obj.geometry, 2.4);
            } else if (mName === 'M_Shutter_Green') {
              worldUV(obj.geometry, 2.2);
            } else if (mName === 'M_Rusted_Tripod_Steel') {
              worldUV(obj.geometry, 1.4);
            } else if (mName === 'M_Tropical_Canopy') {
              // Smooth faceted normals on tree canopies so foliage blends organically under sunlit SSS!
              try { obj.geometry.computeVertexNormals(); } catch {}
              worldUV(obj.geometry, 3.2);
            }
          }

          let hasNormalMap = false;
          for (const mat of mats) {
            if (!mat) continue;
            if (!seenMats.has(mat)) {
              seenMats.add(mat);
              const mn = mat.name || '';
              if (mn === 'M_Blue_Mesh_Net') {
                mat.transparent = true;
                mat.opacity = 0.72;
                mat.color.setHex(0x3a6f96); // Authentic sun-faded dusty blue shade-net (`final_step_23.png` — not neon cyan!)
                mat.normalMap = pbrTex.stuccoN;
                mat.normalScale = new THREE.Vector2(0.45, 0.45);
                mat.roughness = 0.82;
                mat.side = THREE.DoubleSide;
                mat.depthWrite = false;
                mat.userData._baseEnvIntensity = 0.52;
              } else if (mn === 'M_Blue_Tarpaulin') {
                mat.color.setHex(0x2e5b86);
                mat.normalMap = pbrTex.stuccoN;
                mat.normalScale = new THREE.Vector2(0.42, 0.42);
                mat.roughnessMap = pbrTex.stuccoR;
                mat.roughness = 0.72;
                mat.userData._baseEnvIntensity = 0.65;
              } else if (mn === 'M_Field_Ground') {
                mat.normalMap = pbrTex.durbaN;
                mat.normalScale = new THREE.Vector2(0.75, 0.75);
                mat.roughness = 0.90;
                mat.userData._baseEnvIntensity = 0.35;
                patchMaidanFieldTurf(mat);
              } else if (mn === 'M_Tropical_Canopy') {
                // Triplanar uCanopyTri in patchMaidanCanopyFoliage provides crisp non-stretched leaves (keep mat.map null to avoid dark double-multiply!)
                mat.map = null;
                mat.normalMap = pbrTex.canopyN;
                mat.normalScale = new THREE.Vector2(1.05, 1.05);
                mat.roughnessMap = pbrTex.canopyR;
                mat.aoMap = pbrTex.canopyAO;
                mat.aoMapIntensity = 0.65;
                mat.color.setHex(0xffffff);
                mat.roughness = 1.0;
                mat.metalness = 0.0;
                mat.userData._baseEnvIntensity = 0.60;
                patchMaidanCanopyFoliage(mat);
              } else if (stuccoMatNames.has(mn)) {
                mat.map = pbrTex.stucco;
                mat.normalMap = pbrTex.stuccoN;
                mat.normalScale = new THREE.Vector2(0.28, 0.28);
                mat.roughnessMap = pbrTex.stuccoR;
                mat.aoMap = pbrTex.stuccoAO;
                mat.aoMapIntensity = 0.72;
                mat.roughness = 1.0;
                mat.userData._baseEnvIntensity = 0.62;
                patchMaidanWallWeathering(mat);
              } else if (concreteMatNames.has(mn)) {
                mat.map = pbrTex.concrete;
                mat.normalMap = pbrTex.stuccoN;
                mat.normalScale = new THREE.Vector2(0.36, 0.36);
                mat.roughnessMap = pbrTex.stuccoR;
                mat.aoMap = pbrTex.stuccoAO;
                mat.aoMapIntensity = 0.70;
                mat.roughness = 1.0;
                if (mn === 'M_Curb_Yellow') mat.color.setHex(0xc89e3c); // Weathered dusty KCC curb amber (not neon toy yellow!)
                if (mn === 'M_Curb_Black') mat.color.setHex(0x282b30);
                mat.userData._baseEnvIntensity = 0.52;
                if (mn === 'M_Curb_Black' || mn === 'M_Curb_Yellow') {
                  patchMaidanWallWeathering(mat);
                }
              } else if (mn === 'M_Building_RedBrick') {
                mat.map = pbrTex.brick;
                mat.normalMap = pbrTex.brickN;
                mat.normalScale = new THREE.Vector2(0.68, 0.68);
                mat.roughnessMap = pbrTex.brickR;
                mat.aoMap = pbrTex.brickAO;
                mat.aoMapIntensity = 0.85;
                mat.roughness = 1.0;
                mat.userData._baseEnvIntensity = 0.55;
                patchMaidanWallWeathering(mat);
              } else if (mn === 'M_Shutter_Green') {
                mat.map = pbrTex.shutter;
                mat.normalMap = pbrTex.shutterN;
                mat.normalScale = new THREE.Vector2(0.85, 0.85);
                mat.roughnessMap = pbrTex.shutterR;
                mat.aoMap = pbrTex.shutterAO;
                mat.aoMapIntensity = 0.88;
                mat.color.setHex(0xb4ccc0);
                mat.roughness = 1.0;
                mat.metalness = 0.42;
                mat.userData._baseEnvIntensity = 1.05;
              } else if (mn === 'M_Rusted_Tripod_Steel') {
                mat.map = pbrTex.concrete;
                mat.normalMap = pbrTex.stuccoN;
                mat.normalScale = new THREE.Vector2(0.45, 0.45);
                mat.roughnessMap = pbrTex.shutterR;
                mat.roughness = 0.92;
                mat.metalness = 0.58;
                mat.userData._baseEnvIntensity = 1.05;
              } else if (mn === 'M_Window_Glass_Dark') {
                mat.roughness = 0.11;
                mat.metalness = 0.26;
                mat.userData._baseEnvIntensity = 1.25;
                patchMaidanWindowGlass(mat, false);
              } else if (mn === 'M_Hex_Paver_Sidewalk') {
                if (mat.normalScale) mat.normalScale.set(0.78, 0.78);
                // Sun-bleached dusty real Khulna hex-paver reflectance (`final_step_23.png` — removes toy-bright saturation!)
                mat.color.setHex(0xd2cdc4);
                mat.roughness = 0.82;
                mat.roughnessMap = pbrTex.stuccoR;
                mat.userData._baseEnvIntensity = 0.58;
              } else if (mn === 'M_Globe_Lamp_White') {
                mat.emissive = new THREE.Color(0xffe4b0);
                mat.emissiveIntensity = 0.0;
                mat.roughness = 0.22;
                mat.userData._baseEnvIntensity = 0.95;
                state.emissiveMats.push({ mat, day: 0.0, night: 1.65 });
              } else if (mn === 'M_Gate_Lintel_Sign') {
                mat.emissive = new THREE.Color(0xfff2d6);
                mat.emissiveIntensity = 0.0;
                mat.userData._baseEnvIntensity = 0.65;
                state.emissiveMats.push({ mat, day: 0.0, night: 0.34 });
              } else if (mn === 'M_Chrome_Silver') {
                mat.roughness = 0.18;
                mat.metalness = 0.88;
                mat.userData._baseEnvIntensity = 1.35;
              } else if (deriveNormalMatNames.has(mn) && mat.map) {
                try {
                  attachDerivedPBRMaps(mat, mat.map, {
                    strength: mn === 'M_West_Red_Brick' || mn === 'M_Painted_Tree_Trunk' ? 1.85 : 1.35,
                    roughBase: mat.roughness || 0.78,
                    roughSpread: 0.24,
                    normalScale: mn === 'M_Sattar_Mansion_Facade' || mn === 'M_Hasan_Tower_Facade' ? 0.34 : 0.56,
                    size: 256,
                  });
                } catch {}
                if (mn === 'M_Sattar_Mansion_Facade' || mn === 'M_Hasan_Tower_Facade') {
                  // Calibrate sun-bleached real brick-terracotta reflectance matching `final_step_23.png`!
                  if (mn === 'M_Sattar_Mansion_Facade') mat.color.setHex(0xd6cbc4);
                  mat.userData._baseEnvIntensity = 0.82;
                  patchMaidanWindowGlass(mat, true);
                } else if (mn === 'M_Road_Asphalt') {
                  mat.color.setHex(0xbcc0c6);
                  mat.roughness = 0.84;
                  mat.userData._baseEnvIntensity = 0.38;
                } else if (mn === 'M_Painted_Tree_Trunk') {
                  // Authentic chalky limewash (`চুনকাম`) + aged mossy bark patina matching `final_step_23.png`!
                  mat.color.setHex(0xe2ddd2);
                  mat.roughness = 0.90;
                  mat.userData._baseEnvIntensity = 0.48;
                } else {
                  mat.userData._baseEnvIntensity = 0.58;
                }
              }
              mat.userData._origNormalMap = mat.normalMap || null;
              mat.userData._origRoughnessMap = mat.roughnessMap || null;
              mat.needsUpdate = true;
              state.allMats.push(mat);
            }
            if (mat.normalMap) hasNormalMap = true;
          }

          // Sanitize any zero-area UV side-cap triangles on normal-mapped meshes so dFdx/dFdy tangent frames never emit NaN under HDR Bloom!
          if (hasNormalMap && obj.geometry && obj.geometry.attributes.uv && obj.geometry.attributes.position) {
            if (obj.geometry.index) {
              obj.geometry = obj.geometry.toNonIndexed();
            }
            const uvAttr = obj.geometry.attributes.uv;
            const posAttr = obj.geometry.attributes.position;
            for (let t = 0; t + 2 < uvAttr.count; t += 3) {
              const u0 = uvAttr.getX(t), v0 = uvAttr.getY(t);
              const u1 = uvAttr.getX(t + 1), v1 = uvAttr.getY(t + 1);
              const u2 = uvAttr.getX(t + 2), v2 = uvAttr.getY(t + 2);
              const area2 = Math.abs((u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0));
              if (area2 < 1e-8) {
                for (let k = 0; k < 3; k++) {
                  const px = posAttr.getX(t + k);
                  const py = posAttr.getY(t + k);
                  const pz = posAttr.getZ(t + k);
                  uvAttr.setXY(t + k, (px + pz) * 0.5, py * 0.5);
                }
              }
            }
            uvAttr.needsUpdate = true;
          }

          const n = obj.name || '';
          const isGroundLike = (
            n.includes('Terrain')
            || n.includes('Footpaths')
            || n.includes('Curbs')
            || n.includes('Roads')
            || n.includes('Walkway')
            || n.includes('Drain')
            || n.includes('Grass_Tufts')
          );

          let casts = false;
          if (!isGroundLike && obj.geometry) {
            if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
            if (obj.geometry.boundingBox) {
              tmpBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
              tmpBox.getSize(tmpSize);
              casts = Math.max(tmpSize.x, tmpSize.y, tmpSize.z) >= 2.8;
            }
          }
          obj.castShadow = casts;
          obj.receiveShadow = true;
        });

        root.add(model);
        buildCorridorTowerArchitecture();
        root.updateMatrixWorld(true);

        try {
          mergeStaticMeshes(model);
        } catch (err) {
          console.warn('[KhulnaCircuitHouseMaidan] Static batching fallback:', err);
        }

        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.matrixAutoUpdate = false;
            obj.updateMatrix();
            obj.userData._canCastShadow = obj.castShadow;
            obj.userData._canReceiveShadow = obj.receiveShadow;
            state.allMeshes.push(obj);
          }
        });

        applyQualityToLoadedAssets();
        state.loaded = true;
        state.loading = false;

        if (renderer && typeof renderer.initTexture === 'function') {
          const texList = [];
          const seenTex = new Set();
          for (const mat of state.allMats) {
            for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap]) {
              if (t && !seenTex.has(t)) {
                seenTex.add(t);
                texList.push(t);
              }
            }
          }
          let idx = 0;
          const warmBatch = () => {
            const end = Math.min(idx + 4, texList.length);
            for (; idx < end; idx++) {
              try { renderer.initTexture(texList[idx]); } catch {}
            }
            if (idx < texList.length) requestAnimationFrame(warmBatch);
          };
          requestAnimationFrame(warmBatch);
        }
      },
      undefined,
      (err) => {
        state.loading = false;
        console.error('[KhulnaCircuitHouseMaidan] Failed to load ./assets/khulna_circuit_house_maidan.glb:', err);
      }
    );
  }

  function setQualityMode(q = 'medium') {
    state.qualityMode = q;
    const d = QUALITY_VIS_DIST[q] ?? QUALITY_VIS_DIST.medium;
    state.visDistSq = d * d;
    if (state.loaded) applyQualityToLoadedAssets();
  }

  function setEnvironmentMap(envTex = null) {
    state.envMap = envTex || null;
    if (state.loaded) applyQualityToLoadedAssets();
  }

  function setNightFactor(nf = 0.0) {
    state.nightFactor = THREE.MathUtils.clamp(Number(nf) || 0, 0, 1);
    if (state.loaded) applyNightToLoadedAssets();
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - MAIDAN_ANCHOR.x;
    const dz = playerPos.z - MAIDAN_ANCHOR.z;
    const distSq = dx * dx + dz * dz;
    const vis = distSq <= state.visDistSq;
    if (vis && !state.loaded && !state.loading) ensureLoaded();
    if (root.visible !== vis) root.visible = vis;
    if (state.loaded) syncMaidanSharedLights(playerPos);
  }

  function getZoneName(wx, wz) {
    // Never override existing Khulna Circuit House zone!
    if (wx >= 83.0 && wz <= -651.5) return null;
    if (Math.abs(wx - 40.0) <= 7.5 && wz >= -532.5 && wz <= -523.5) {
      return 'খুলনা সার্কিট হাউজ ময়দান · MAIN GATE (36 UPPER JESSORE RD)';
    }
    if (wx >= -1.0 && wx <= 17.0 && wz >= -715.0 && wz <= -685.0) {
      return 'খুলনা সার্কিট হাউজ ময়দান · BLUE SPORTS COURT';
    }
    if (wx >= -33.0 && wx <= 131.0 && wz >= -729.5 && wz <= -523.0) {
      return 'খুলনা সার্কিট হাউজ ময়দান · CIRCUIT HOUSE GROUND';
    }
    return null;
  }

  function getGroundHeight(pos) {
    if (!pos) return 0;
    const { x, z } = pos;
    if (x < -98 || x > 142 || z < -737 || z > -488) return 0;
    // Defer NE Circuit House compound entirely to khulna-circuit-house.js!
    if (x >= 83.0 && z <= -651.5) return 0;

    // 1) Main Gate smooth entrance apron (x = 36.9..43.1, z = -530.5..-524.5)
    if (x >= 36.9 && x <= 43.1 && z >= -530.5 && z <= -524.5) {
      return 0.055;
    }

    // 2) Upper Jessore Rd North & South Hex-Paver Sidewalks (curb + 2.5m footpath)
    if (x >= -94 && x <= 139 && z >= -530.0 && z <= -510.0) {
      // Interpolate road centerline z along Upper Jessore Rd
      let roadZ = -522.0;
      if (x < -38.0) {
        const t = THREE.MathUtils.clamp((x - (-95.0)) / 57.0, 0, 1);
        roadZ = -517.6 + t * 1.6;
      } else if (x < 40.0) {
        const t = (x - (-38.0)) / 78.0;
        roadZ = -516.0 + t * (-6.0);
      } else if (x < 109.0) {
        const t = (x - 40.0) / 69.0;
        roadZ = -522.0 + t * 1.0;
      } else {
        const t = THREE.MathUtils.clamp((x - 109.0) / 31.0, 0, 1);
        roadZ = -521.0 + t * 1.2;
      }
      const off = Math.abs(z - roadZ);
      if (off >= 4.2 && off <= 6.85) return 0.16;
    }

    // 3) East-West Concrete Walkway across northern Maidan
    if (x >= -20.0 && x <= 83.0 && z >= -653.5 && z <= -650.5) {
      return 0.065;
    }

    // 4) Northern Blue Basketball / Sports Court
    if (x >= -0.5 && x <= 16.5 && z >= -714.5 && z <= -685.5) {
      return 0.068;
    }

    // 5) Open Maidan Interior
    if (x >= -33.5 && x <= 131.5 && z >= -729.5 && z <= -523.0) {
      return 0.032;
    }

    return 0;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, _isVehicle = false) {
    if (!pos || footY > 34.0) return;
    const { x, z } = pos;
    if (x < -80 || x > 150 || z < -736 || z > -485) return;
    // Never interfere with existing Khulna Circuit House!
    if (x >= 83.0 && z <= -651.5) return;

    // 1) Twin Main Gate Pillars at (40.0, -528.2) — clear 5.8m opening between x=37.1 and x=42.9!
    if (footY < 4.8) {
      resolveCircleAABB(pos, radius, 36.02, 37.08, -528.75, -527.65);
      resolveCircleAABB(pos, radius, 42.92, 43.98, -528.75, -527.65);
    }

    // 2) Low Tripod Pipe Barriers & West Brick Wall (passable when jumping over footY > 1.25m)
    if (footY < 1.25) {
      // South Tripod Barrier (West of Gate & East of Gate)
      resolveCircleSegment(pos, radius, -33.5, -522.2, 0.0, -525.0, 0.15);
      resolveCircleSegment(pos, radius, 0.0, -525.0, 36.1, -528.0, 0.15);
      resolveCircleSegment(pos, radius, 43.9, -528.1, 78.0, -527.6, 0.15);
      resolveCircleSegment(pos, radius, 78.0, -527.6, 104.2, -527.2, 0.15);

      // East Tripod Barrier along Southern Circuit House Rd (stops south of existing Circuit House!)
      resolveCircleSegment(pos, radius, 104.2, -527.2, 112.4, -567.0, 0.15);
      resolveCircleSegment(pos, radius, 112.4, -567.0, 131.5, -650.5, 0.15);

      // West Red-Brick Dwarf Wall (leaving pedestrian openings at z=-652.0 walkway & z=-700 court!)
      resolveCircleSegment(pos, radius, -33.5, -522.2, -22.5, -551.0, 0.18);
      resolveCircleSegment(pos, radius, -22.5, -551.0, -32.4, -610.0, 0.18);
      resolveCircleSegment(pos, radius, -32.4, -610.0, -20.5, -649.0, 0.18);
      resolveCircleSegment(pos, radius, -18.8, -655.0, -9.6, -695.0, 0.18);
      resolveCircleSegment(pos, radius, -9.6, -703.2, -9.6, -728.8, 0.18);
    }

    // 3) East Opposite Liberation War Mural Wall (footY < 2.0)
    if (footY < 2.0) {
      resolveCircleSegment(pos, radius, 116.2, -526.0, 123.8, -562.0, 0.18);
      resolveCircleSegment(pos, radius, 123.8, -562.0, 131.0, -593.5, 0.18);
    }

    // 4) Surrounding Neighborhood Buildings (South Upper Jessore Rd, West & East)
    resolveCircleAABB(pos, radius, 30.7, 49.3, -510.6, -491.4);   // Hasan Tower (35 Lower Jessore Rd)
    resolveCircleAABB(pos, radius, 10.2, 25.8, -508.2, -492.0);   // 5F Cream Apartment
    resolveCircleAABB(pos, radius, -13.5, 5.5, -511.4, -490.0);   // A. Sattar Mansion & Terracotta Wall
    resolveCircleAABB(pos, radius, -40.0, -20.0, -506.0, -489.0); // SW Shaheen Commercial Block
    resolveCircleAABB(pos, radius, -67.3, -48.7, -508.0, -490.0); // SW 10F Concrete Tower
    resolveCircleAABB(pos, radius, 54.5, 75.5, -514.4, -493.5);   // SE White Wall & 4F Building
    resolveCircleAABB(pos, radius, 82.0, 100.0, -508.3, -494.7);  // SE White Colonial Building
    resolveCircleAABB(pos, radius, 105.7, 124.3, -508.5, -494.5); // SE Red-Brick Heritage Building
    resolveCircleAABB(pos, radius, -60.6, -41.3, -580.5, -555.5); // West Mint Institutional Compound
    resolveCircleAABB(pos, radius, -57.2, -46.8, -658.4, -617.6); // West Terracotta/White Club Pavilion
    resolveCircleAABB(pos, radius, 127.0, 141.0, -555.5, -536.5); // East Southern Bldg 1
    resolveCircleAABB(pos, radius, 131.7, 146.3, -585.3, -566.7); // East Southern Bldg 2
  }

  function update(time, playerPos = null, skipSyncVisibility = false) {
    if (typeof time === 'number') state.timeUniform.value = time;
    if (playerPos && !skipSyncVisibility) syncVisibility(playerPos);
  }

  setTimeout(() => ensureLoaded(), 320);

  return {
    root,
    preload: ensureLoaded,
    setQualityMode,
    setEnvironmentMap,
    syncVisibility,
    setNightFactor,
    update,
    getZoneName,
    getGroundHeight,
    applyCollisions,
  };
}
