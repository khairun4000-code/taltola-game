import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';
import { decorateCorridorPole } from './khulna-street-props.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';
import {
  seeded,
  addRotBox,
  applyWorldPlanarUV,
  makeTileFloorTexture,
  makeMenuBoardTexture,
  createSatrastaKit,
  addSignBox,
  addSplitAcUnit,
  addPottedLeafyPalm,
  addSidewalkBench,
  addSidewalkStandee,
  buildSatrastaMultiBayBuilding,
  buildSatrastaKmpBox,
  addSolarMedianStreetlamp,
  addTeaTableProps,
  buildSatrastaShopkeeperNPC,
  buildSatrastaHandheldConsumable,
} from './satrasta-more-kit.js';

/**
 * AZAM KHAN GOVT. COMMERCE COLLEGE (স্থাপিত ১৯৫৩ · ৩ বাবু খান রোড),
 * GOVT. PIONEER WOMEN'S COLLEGE (স্থাপিত ১৯৬৯ · ৬ সাউথ সেন্ট্রাল রোড),
 * CHAR RASTA MORE (চার রাস্তার মোড় · -180.3, -388.5), SOUTH CENTRAL ROAD & BABU KHAN ROAD
 * — CARBON 1:1 REALISTIC KHULNA EDITION (Royal-More & Alia-Madrasah Parity)
 */

export const CHAR_RASTA_MORE_CENTER = { x: -180.3, z: -388.5 };
export const COMMERCE_COLLEGE_CENTER = { x: -120.0, z: -456.5 };

function sampleSpline2D(ctrlPts, subdivisions = 28) {
  if (ctrlPts.length <= 2) return ctrlPts;
  const v3 = ctrlPts.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal', 0.35);
  return curve.getPoints(subdivisions).map((p) => [p.x, p.z]);
}

function loadDistrictWebpTexture(url, srgb = true) {
  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/* ============================================================================
 * PROCEDURAL AAA PBR TEXTURES (MASONRY BRICK, DURBA TURF, WOOD, JAALI, BOARD)
 * ========================================================================== */

function makeCollegiateBrickTex(seedVal = 1953) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  // Sandy grey-beige cement mortar bed (Bangladeshi 1:5 sand-cement pointing)
  ctx.fillStyle = '#9a9387';
  ctx.fillRect(0, 0, S, S);
  const rows = 20;
  const cols = 10;
  const bh = S / rows;
  const bw = S / cols;
  for (let r = 0; r < rows; r++) {
    const xOff = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + xOff;
      const by = r * bh;
      // Authentic kiln-fired Bangladeshi 1st-class red-terracotta clay bricks + ~9% darker over-fired clinker bricks
      const isClinker = rnd() < 0.09;
      const R = isClinker ? (108 + Math.floor(rnd() * 24)) : (152 + Math.floor(rnd() * 30 - 12));
      const G = isClinker ? (48 + Math.floor(rnd() * 14)) : (68 + Math.floor(rnd() * 20 - 8));
      const B = isClinker ? (38 + Math.floor(rnd() * 12)) : (48 + Math.floor(rnd() * 16 - 6));
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillRect(bx + 2.2, by + 2.2, bw - 4.4, bh - 4.4);
      // Brick face micro-pitting & kiln soot stipple
      for (let sp = 0; sp < 5; sp++) {
        ctx.fillStyle = rnd() > 0.5 ? 'rgba(32,14,8,0.18)' : 'rgba(235,195,165,0.12)';
        ctx.fillRect(bx + 3 + rnd() * (bw - 8), by + 3 + rnd() * (bh - 8), 2 + rnd() * 5, 1.5 + rnd() * 3);
      }
      // Subtle top sunlit bevel & bottom mortar undercut shadow for crisp derived normal relief
      ctx.fillStyle = 'rgba(255,226,204,0.18)';
      ctx.fillRect(bx + 2.5, by + 2.4, bw - 5, 2.6);
      ctx.fillStyle = 'rgba(34,14,10,0.28)';
      ctx.fillRect(bx + 2.5, by + bh - 4.8, bw - 5, 2.4);
    }
  }
  // Subtle monsoon efflorescence & organic weathering wash
  for (let i = 0; i < 24; i++) {
    const wx = rnd() * S;
    const wy = rnd() * S;
    const r = 18 + rnd() * 44;
    const wg = ctx.createRadialGradient(wx, wy, 2, wx, wy, r);
    wg.addColorStop(0, rnd() > 0.35 ? 'rgba(32, 26, 20, 0.14)' : 'rgba(220, 212, 198, 0.10)');
    wg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wg;
    ctx.fillRect(wx - r, wy - r, r * 2, r * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Shared Lightweight World-Space Architectural Weathering & Rising-Damp Contact-AO Shader (`onBeforeCompile`)
 * Eliminates flat/tiled box plaster on multi-story Khulna buildings with organic ground-splash darkening
 * (y = 0.14..1.10m) and non-repeating world-space tonal variation — ZERO extra draw calls or textures!
 */
function applyKhulnaWallWeatheringShader(material) {
  if (!material || material.userData?._khWallWeatherPatched) return material;
  material.userData._khWallWeatherPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}khulna-wall-weather-v1`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKhWallWPos;\nvarying vec3 vKhWallWNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vKhWallWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vKhWallWNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKhWallWPos;\nvarying vec3 vKhWallWNorm;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _khVertWall = 1.0 - abs(vKhWallWNorm.y);
        float _khMacro = sin(vKhWallWPos.x * 0.19 + vKhWallWPos.z * 0.17) * cos(vKhWallWPos.y * 0.24 - vKhWallWPos.x * 0.09);
        float _khStreak = sin(vKhWallWPos.x * 2.1 + vKhWallWPos.z * 1.9 + sin(vKhWallWPos.x * 0.45) * 2.0) * 0.5 + 0.5;
        float _khTide = 0.88 + 0.28 * sin(vKhWallWPos.x * 0.72 + vKhWallWPos.z * 0.68) + 0.14 * _khStreak;
        float _khBaseDamp = (1.0 - smoothstep(0.14, _khTide, vKhWallWPos.y)) * _khVertWall;
        float _khDrip = sin(vKhWallWPos.x * 3.8 + vKhWallWPos.z * 3.4 + sin(vKhWallWPos.z * 0.9) * 1.6) * 0.5 + 0.5;
        float _khLedgeBand = smoothstep(2.9, 3.35, mod(vKhWallWPos.y, 3.45)) * _khDrip * _khVertWall * 0.065;
        // 4K Close-Up Triplanar Micro-Masonry Plaster/Stucco Grain Relief (zero smooth plastic look up close!)
        float _khMicro = sin(vKhWallWPos.x * 19.5 + vKhWallWPos.y * 23.0) * cos(vKhWallWPos.z * 21.0 - vKhWallWPos.y * 17.5);
        float _khPore = sin((vKhWallWPos.x + vKhWallWPos.z) * 44.0 + vKhWallWPos.y * 37.0);
        float _khTone = 1.0 + _khMacro * 0.048 + _khMicro * 0.019 + _khPore * 0.009 - _khBaseDamp * (0.19 + 0.09 * _khStreak) - _khLedgeBand;
        diffuseColor.rgb *= clamp(_khTone, 0.70, 1.08);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float _khRM = sin(vKhWallWPos.x * 0.65 - vKhWallWPos.z * 0.58 + vKhWallWPos.y * 0.42);
        float _khRMFine = sin(vKhWallWPos.x * 22.0 + vKhWallWPos.z * 19.0) * cos(vKhWallWPos.y * 25.0);
        roughnessFactor = clamp(roughnessFactor + _khRM * 0.055 + _khRMFine * 0.032, 0.52, 0.98);`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * World-space Khulna Asphalt Micro-Variation & Tire-Sheen Roughness Shader (`onBeforeCompile`):
 * Preserves rich dark charcoal-pitch asphalt albedo while modulating macro bitumen grain and subtle
 * roughness variation so shaded urban canyons retain realistic sky-reflected aggregate texture & crisp
 * nighttime streetlamp pools (ZERO pale/dusty tint, ZERO extra draw calls!).
 */
function applyKhulnaAsphaltMicroShader(material) {
  if (!material || material.userData?._khAsphaltMicroPatched) return material;
  material.userData._khAsphaltMicroPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}khulna-asphalt-micro-v2`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKhRoadWPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vKhRoadWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKhRoadWPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Multi-scale world-space Khulna bitumen aggregate, subtle bitumen patch variation & micro-pebble grit (ZERO pale tint!)
        float _khR1 = sin(vKhRoadWPos.x * 0.13 + vKhRoadWPos.z * 0.11) * cos(vKhRoadWPos.z * 0.17 - vKhRoadWPos.x * 0.09);
        float _khR2 = sin(vKhRoadWPos.x * 0.95 - vKhRoadWPos.z * 0.82 + _khR1 * 2.6) * 0.5 + 0.5;
        float _khGrit = fract(sin(dot(floor(vKhRoadWPos.xz * 14.0), vec2(127.1, 311.7))) * 43758.5453);
        float _khMicro = fract(sin(dot(floor(vKhRoadWPos.xz * 34.0), vec2(269.5, 183.3))) * 43758.5453);
        // Subtle meandering tar-seal micro-crack lines
        float _khCrack = abs(sin(vKhRoadWPos.x * 0.48 + sin(vKhRoadWPos.z * 0.37) * 1.9 + vKhRoadWPos.z * 0.21));
        float _khTarLine = smoothstep(0.022, 0.0, _khCrack) * smoothstep(0.45, 0.78, _khR2) * 0.14;
        float _khMod = clamp(0.97 + _khR1 * 0.065 + (_khR2 - 0.5) * 0.055 + (_khGrit - 0.5) * 0.065 + (_khMicro - 0.5) * 0.045 - _khTarLine, 0.80, 1.13);
        diffuseColor.rgb *= _khMod;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float _khSheen = sin(vKhRoadWPos.x * 0.28 + vKhRoadWPos.z * 0.24) * cos(vKhRoadWPos.z * 0.21 - vKhRoadWPos.x * 0.18);
        float _khTirePolish = pow(max(0.0, sin(vKhRoadWPos.z * 1.45 + sin(vKhRoadWPos.x * 0.06) * 1.2)), 4.0) * 0.11;
        float _khPebbleR = (fract(sin(dot(floor(vKhRoadWPos.xz * 26.0), vec2(419.2, 371.9))) * 43758.5453) - 0.5) * 0.12;
        roughnessFactor = clamp(roughnessFactor - _khSheen * 0.10 - _khTirePolish + _khPebbleR, 0.46, 0.96);`,
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * World-space Tropical Durba Grass Macro-Variation Shader (`onBeforeCompile`):
 * Breaks up tiling over wide 120m×90m college fields with organic lush-emerald vs sunlit-thatch patches!
 */
function applyKhulnaGrassMacroShader(material) {
  if (!material || material.userData?._khGrassMacroPatched) return material;
  material.userData._khGrassMacroPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}khulna-grass-macro-v1`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKhGrassWPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vKhGrassWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKhGrassWPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _g1 = sin(vKhGrassWPos.x * 0.095 + vKhGrassWPos.z * 0.082) * cos(vKhGrassWPos.z * 0.115 - vKhGrassWPos.x * 0.068);
        float _g2 = sin(vKhGrassWPos.x * 0.34 - vKhGrassWPos.z * 0.29 + _g1 * 2.1) * 0.5 + 0.5;
        float _g3 = sin(vKhGrassWPos.x * 1.15 + vKhGrassWPos.z * 0.92) * 0.5 + 0.5;
        vec3 _warmThatch = vec3(0.95, 0.99, 0.72);
        vec3 _lushShade = vec3(0.66, 0.95, 0.60);
        float _gBlade = sin(vKhGrassWPos.x * 16.5 + vKhGrassWPos.z * 13.8) * cos(vKhGrassWPos.z * 19.2 - vKhGrassWPos.x * 11.4);
        diffuseColor.rgb *= mix(_lushShade, _warmThatch, clamp(0.42 + _g1 * 0.34 + (_g2 - 0.5) * 0.22 + (_g3 - 0.5) * 0.08 + _gBlade * 0.035, 0.0, 1.0));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float _gDew = sin(vKhGrassWPos.x * 12.0 - vKhGrassWPos.z * 14.5) * 0.5 + 0.5;
        roughnessFactor = clamp(roughnessFactor - _gDew * 0.09, 0.62, 0.96);`,
      );
  };
  material.needsUpdate = true;
  return material;
}

function makeDurbaGrassTurfTex(seedVal = 19539) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#3b7322';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(84,138,44,0.18)' : 'rgba(36,74,20,0.18)';
    ctx.beginPath();
    ctx.arc(rnd() * S, rnd() * S, 16 + rnd() * 44, 0, Math.PI * 2);
    ctx.fill();
  }
  const cols = ['#4d8a2c', '#35681d', '#5c9c36', '#468028', '#68ab3f', '#2d5918'];
  for (let i = 0; i < 16000; i++) {
    ctx.strokeStyle = cols[Math.floor(rnd() * cols.length)];
    ctx.lineWidth = 1.0 + rnd() * 1.3;
    const bx = rnd() * S;
    const by = rnd() * S;
    const ang = (rnd() - 0.5) * 2.1 - Math.PI * 0.5;
    const len = 4 + rnd() * 8;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeCampusConcreteRoadTex(seedVal = 9153) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;

  const paint = (plasterImg) => {
    const rnd = seeded(seedVal);
    ctx.fillStyle = '#9e998c';
    ctx.fillRect(0, 0, S, S);
    // Large organic monsoon damp & sun-bleached blotches
    for (let b = 0; b < 32; b++) {
      const bx = rnd() * S, by = rnd() * S, br = 24 + rnd() * 72;
      const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
      const tone = rnd() > 0.45 ? 'rgba(68,66,56,0.14)' : 'rgba(208,200,182,0.13)';
      g.addColorStop(0, tone);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
    // Fine broom-finish sand & stone aggregate
    for (let i = 0; i < 11000; i++) {
      const v = 114 + Math.floor(rnd() * 68);
      ctx.fillStyle = `rgba(${v},${v - 3},${v - 9},${0.16 + rnd() * 0.22})`;
      ctx.fillRect(rnd() * S, rnd() * S, 1.3 + rnd() * 2.6, 1.3 + rnd() * 2.6);
    }
    // Multiply real photographic Khulna masonry micro-grain when loaded
    if (plasterImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.28;
      ctx.drawImage(plasterImg, 0, 0, S, S);
      ctx.restore();
    }
    // Longitudinal subtle tire/footstep tracking lanes
    for (const tx of [S * 0.30, S * 0.70]) {
      const tg = ctx.createLinearGradient(tx - 44, 0, tx + 44, 0);
      tg.addColorStop(0, 'rgba(58,54,46,0)');
      tg.addColorStop(0.5, 'rgba(58,54,46,0.15)');
      tg.addColorStop(1, 'rgba(58,54,46,0)');
      ctx.fillStyle = tg;
      ctx.fillRect(tx - 44, 0, 88, S);
    }
    // Poured RCC slab expansion joints with recessed dark gap + bright chipped edge
    for (const py of [128, 256, 384]) {
      ctx.fillStyle = 'rgba(48,45,39,0.46)';
      ctx.fillRect(0, py, S, 3);
      ctx.fillStyle = 'rgba(218,212,196,0.22)';
      ctx.fillRect(0, py + 3, S, 1.5);
    }
    ctx.fillStyle = 'rgba(48,45,39,0.34)';
    ctx.fillRect(S * 0.5, 0, 2.5, S);
    // Olive-moss & sandy soil feathering along both outer edges (where concrete meets Durba grass!)
    for (const [x0, x1, left] of [[0, 34, true], [S - 34, S, false]]) {
      const eg = ctx.createLinearGradient(x0, 0, x1, 0);
      eg.addColorStop(left ? 0 : 1, 'rgba(52,58,36,0.42)');
      eg.addColorStop(left ? 1 : 0, 'rgba(52,58,36,0)');
      ctx.fillStyle = eg;
      ctx.fillRect(x0, 0, 34, S);
    }
    // Organic hairline concrete cracks
    ctx.strokeStyle = 'rgba(44,42,36,0.36)';
    ctx.lineWidth = 1.1;
    for (let cr = 0; cr < 7; cr++) {
      let cx = rnd() * S, cy = rnd() * S;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (rnd() - 0.5) * 44; cy += (rnd() - 0.5) * 44;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    tex.needsUpdate = true;
  };
  paint(null);
  withKhulnaPlasterImage((img) => paint(img));
  return tex;
}

function makeTerrazzoMosaicTex(seedVal = 1979) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#ebe5d8';
  ctx.fillRect(0, 0, S, S);
  const chips = ['rgba(120,112,98,0.24)', 'rgba(88,84,76,0.20)', 'rgba(255,255,255,0.30)', 'rgba(158,92,74,0.18)'];
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = chips[Math.floor(rnd() * chips.length)];
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3.5, 2 + rnd() * 3.5);
  }
  ctx.strokeStyle = '#b4ab9b';
  ctx.lineWidth = 2.4;
  for (let p = 0; p < S; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0); ctx.lineTo(p, S);
    ctx.moveTo(0, p); ctx.lineTo(S, p);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function makeWoodGrainTex(baseHex = '#7c431f', grainHex = '#46220c', seedVal = 1953) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 2) {
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(255,220,175,0.06)' : 'rgba(35,14,5,0.12)';
    ctx.fillRect(0, y, S, 1.5);
  }
  ctx.strokeStyle = grainHex;
  ctx.globalAlpha = 0.24;
  for (let i = 0; i < 28; i++) {
    const y0 = rnd() * S;
    ctx.lineWidth = 1 + rnd() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(S * 0.35, y0 + (rnd() - 0.5) * 14, S * 0.68, y0 + (rnd() - 0.5) * 14, S, y0 + (rnd() - 0.5) * 8);
    ctx.stroke();
  }
  ctx.globalAlpha = 1.0;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeGraniteSpeckleTex(seedVal = 1966) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#6f757e';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 4200; i++) {
    const v = 42 + Math.floor(rnd() * 175);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.26 + rnd() * 0.45})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.4 + rnd() * 2.4, 1.4 + rnd() * 2.4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeIslamicJaaliTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5f4ef';
  ctx.fillRect(0, 0, S, S);
  const step = 64;
  ctx.lineWidth = 3;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      const cx = x + 32;
      const cy = y + 32;
      ctx.strokeStyle = '#0f766e';
      ctx.strokeRect(x + 4, y + 4, 56, 56);
      ctx.beginPath();
      ctx.moveTo(cx, y + 6); ctx.lineTo(x + 58, cy); ctx.lineTo(cx, y + 58); ctx.lineTo(x + 6, cy);
      ctx.closePath();
      ctx.fillStyle = 'rgba(13,148,136,0.22)';
      ctx.fill();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makePrayerCarpetTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b5c3e';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#d4af37';
  ctx.fillRect(0, 0, S, 10);
  ctx.fillRect(0, S - 10, S, 10);
  for (let x = 0; x < S; x += 64) {
    ctx.strokeStyle = '#e5c158';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 6, 18, 52, S - 36);
    ctx.beginPath();
    ctx.arc(x + 32, 66, 18, Math.PI, 0);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeAccountingChalkboardTex() {
  const W = 1024;
  const H = 448;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(19537);
  ctx.fillStyle = '#123e2e';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = `rgba(240,250,245,${0.015 + rnd() * 0.03})`;
    ctx.fillRect(rnd() * W, rnd() * H, 14 + rnd() * 44, 6 + rnd() * 20);
  }
  ctx.strokeStyle = '#6f4222';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 32px "Noto Sans Bengali", sans-serif';
  ctx.fillText('আযম খান সরকারি কমার্স কলেজ, খুলনা · হিসাববিজ্ঞান বিভাগ (অনার্স)', W * 0.5, 58);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
  ctx.fillText('আজকের পাঠ : রেওয়ামিল ও আর্থিক বিবরণী প্রস্তুতকরণ', W * 0.5, 106);
  ctx.strokeStyle = 'rgba(248,250,252,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(56, 130); ctx.lineTo(W - 56, 130); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '25px "Noto Sans Bengali", "Manrope", sans-serif';
  ctx.fillText('১। হিসাব সমীকরণ : Assets (সম্পদ) = Liabilities (দায়) + Owner\'s Equity (মালিকানা স্বত্ব)', 64, 182);
  ctx.fillText('২। দুতরফা দাখিলা পদ্ধতি : প্রতিটি ডেবিট দাখিলার সমপরিমাণ ক্রেডিট দাখিলা থাকে।', 64, 232);
  ctx.fillText('৩। নিট মুনাফা নির্ণয় : মোট বিক্রয় − বিক্রীত পণ্যের ব্যয় − পরিচালন ব্যয়।', 64, 282);
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('ক্লাস টেস্ট : আগামী রবিবারে অধ্যায় ৪ (আর্থিক অবস্থার বিবরণী)।', 64, 344);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Raised 3D Metallic Gold Cutout Bangla Lettering (`সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা`)
 * Transparent alpha-cutout canvas stacked in 3D depth slices directly over the dark-teal veined granite beam!
 */
function makePioneerGoldLettersCutoutTex() {
  const W = 1536;
  const H = 224;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  const title = 'সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 74px "Noto Sans Bengali", "Hind Siliguri", sans-serif';

  const goldGrad = ctx.createLinearGradient(0, H * 0.18, 0, H * 0.82);
  goldGrad.addColorStop(0.0, '#fef9c3');
  goldGrad.addColorStop(0.32, '#fde047');
  goldGrad.addColorStop(0.68, '#ca8a04');
  goldGrad.addColorStop(1.0, '#fef08a');
  ctx.fillStyle = goldGrad;
  ctx.fillText(title, W * 0.5, H * 0.52);

  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 1.6;
  ctx.strokeText(title, W * 0.5, H * 0.52);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Dusty Sun-Bleached Khulna Urban Asphalt with Sandy Curb Gutter & Utility Trench Patches (`step_28.png`, `step_32.png`)
 */
function makeDustyKhulnaAsphaltTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(22819);

  // Warm sun-bleached dusty Khulna asphalt base
  ctx.fillStyle = '#7b7870';
  ctx.fillRect(0, 0, S, S);

  // Coarse aggregate bitumen grain
  for (let i = 0; i < 9500; i++) {
    const v = 94 + Math.floor(rnd() * 58);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 6},${0.20 + rnd() * 0.22})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 3.0, 1.5 + rnd() * 3.0);
  }

  // Longitudinal darker tire-polished wheel tracks along traffic lanes
  for (const ty of [S * 0.28, S * 0.44, S * 0.58, S * 0.74]) {
    const g = ctx.createLinearGradient(0, ty - 34, 0, ty + 34);
    g.addColorStop(0, 'rgba(42,43,45,0)');
    g.addColorStop(0.5, 'rgba(42,43,45,0.22)');
    g.addColorStop(1, 'rgba(42,43,45,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, ty - 34, S, 68);
  }

  // Sandy Khulna roadside dust accumulation near north & south curbs
  for (const [y0, y1, top] of [[0, 68, true], [S - 68, S, false]]) {
    const dg = ctx.createLinearGradient(0, y0, 0, y1);
    dg.addColorStop(top ? 0 : 1, 'rgba(176,164,140,0.68)');
    dg.addColorStop(top ? 1 : 0, 'rgba(176,164,140,0)');
    ctx.fillStyle = dg;
    ctx.fillRect(0, y0, S, 68);
  }

  // Repaired utility trench tar seam & hairline road cracks
  ctx.fillStyle = 'rgba(54,55,56,0.28)';
  ctx.fillRect(0, 186, S, 24);
  ctx.strokeStyle = 'rgba(34,35,36,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 186, S, 24);
  ctx.lineWidth = 1.2;
  for (let cr = 0; cr < 8; cr++) {
    let cx = rnd() * S, cy = rnd() * S;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += 18 + rnd() * 36;
      cy += (rnd() - 0.5) * 24;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Cast-Iron KWASA / KCC Manhole Cover Texture (`step_34.png`)
 */
function makeKwasaManholeTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const cx = S * 0.5, cy = S * 0.5;

  ctx.fillStyle = '#484540';
  ctx.fillRect(0, 0, S, S);
  ctx.beginPath();
  ctx.arc(cx, cy, 120, 0, Math.PI * 2);
  ctx.fillStyle = '#383532';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#5c564e';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 98, 0, Math.PI * 2);
  ctx.strokeStyle = '#262422';
  ctx.lineWidth = 4;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
    ctx.lineTo(cx + Math.cos(a) * 96, cy + Math.sin(a) * 96);
    ctx.strokeStyle = '#575149';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  for (const r of [34, 64]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#5c564e';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  ctx.fillStyle = '#8b8377';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 16px "Manrope", sans-serif';
  ctx.fillText('KWASA', cx, cy - 8);
  ctx.font = 'bold 13px "Manrope", sans-serif';
  ctx.fillText('KHULNA', cx, cy + 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Monsoon Dampness, Moss Stain & Ground-Seam Ambient Occlusion Gradient Strip Texture
 * (Removes sterile CG seams wherever building walls / boundary walls meet footpaths or ground!)
 */
function makeWallBaseAOTex() {
  const W = 256;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(7719);
  ctx.clearRect(0, 0, W, H);
  // Smooth vertical AO gradient (dark charcoal-olive at bottom -> transparent at top)
  const g = ctx.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0.0, 'rgba(18, 22, 16, 0.56)');
  g.addColorStop(0.28, 'rgba(28, 34, 22, 0.30)');
  g.addColorStop(0.65, 'rgba(36, 40, 28, 0.10)');
  g.addColorStop(1.0, 'rgba(36, 40, 28, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Irregular rising damp / Khulna monsoon algae splash streaks
  for (let i = 0; i < 48; i++) {
    const x = rnd() * W;
    const h = 24 + rnd() * 82;
    const w = 4 + rnd() * 16;
    const dg = ctx.createLinearGradient(0, H, 0, H - h);
    dg.addColorStop(0, `rgba(24, 32, 18, ${0.18 + rnd() * 0.24})`);
    dg.addColorStop(1, 'rgba(24, 32, 18, 0)');
    ctx.fillStyle = dg;
    ctx.fillRect(x, H - h, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Soft Radial Ground Contact Ambient Occlusion Shadow Disc (grounded under every dynamic prop!)
 */
function makeContactShadowDiscTex() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.48);
  g.addColorStop(0.0, 'rgba(10, 12, 10, 0.52)');
  g.addColorStop(0.48, 'rgba(10, 12, 10, 0.26)');
  g.addColorStop(0.82, 'rgba(10, 12, 10, 0.06)');
  g.addColorStop(1.0, 'rgba(10, 12, 10, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Framed Map of Bangladesh Wall Chart for Pioneer Classroom 102 (`খুলনা` highlighted!)
 */
function makeBangladeshMapPosterTex() {
  const W = 320;
  const H = 420;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#5c3317';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(14, 14, W - 28, 46);
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px "Noto Sans Bengali", sans-serif';
  ctx.fillText('বাংলাদেশের মানচিত্র', W * 0.5, 44);
  // Stylized iconic silhouette of Bangladesh with Padma-Meghna-Jamuna rivers
  ctx.fillStyle = '#4ade80';
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 86); ctx.lineTo(132, 92); ctx.lineTo(154, 132);
  ctx.lineTo(222, 142); ctx.lineTo(242, 168); ctx.lineTo(212, 208);
  ctx.lineTo(226, 258); ctx.lineTo(256, 336); ctx.lineTo(234, 356);
  ctx.lineTo(206, 294); ctx.lineTo(174, 298); ctx.lineTo(148, 316);
  ctx.lineTo(96, 314); ctx.lineTo(88, 260); ctx.lineTo(66, 212);
  ctx.lineTo(78, 168); ctx.lineTo(68, 126); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Rivers in azure blue
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(126, 102); ctx.quadraticCurveTo(136, 186, 152, 224);
  ctx.moveTo(76, 188); ctx.quadraticCurveTo(126, 208, 166, 242);
  ctx.moveTo(214, 162); ctx.quadraticCurveTo(182, 212, 174, 292);
  ctx.stroke();
  // Khulna red star marker & Dhaka dot
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.arc(114, 272, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 14px "Noto Sans Bengali", sans-serif';
  ctx.fillText('খুলনা ★', 114, 294);
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath(); ctx.arc(160, 212, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillText('ঢাকা', 178, 214);
  ctx.font = 'bold 13px "Noto Sans Bengali", sans-serif';
  ctx.fillStyle = '#0369a1';
  ctx.fillText('বঙ্গোপসাগর', 142, 376);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Authentic Blue/White Khulna City Corporation College-Zone Road Sign (`ধীরে চলুন — হর্ন বাজানো নিষেধ`)
 */
function makeCollegeZoneSignTex() {
  const W = 256;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e40af';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  // Red prohibition circle for "No Horn"
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(W * 0.5, 106, 56, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 12;
  ctx.stroke();
  // Simple trumpet/horn silhouette
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(W * 0.5 - 26, 99, 32, 14);
  ctx.beginPath();
  ctx.moveTo(W * 0.5 + 4, 99); ctx.lineTo(W * 0.5 + 28, 84);
  ctx.lineTo(W * 0.5 + 28, 128); ctx.lineTo(W * 0.5 + 4, 113); ctx.fill();
  // Red slash
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(W * 0.5 - 38, 68); ctx.lineTo(W * 0.5 + 38, 144); ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.font = 'bold 28px "Noto Sans Bengali", sans-serif';
  ctx.fillText('কলেজ এলাকা', W * 0.5, 206);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px "Noto Sans Bengali", sans-serif';
  ctx.fillText('হর্ন বাজানো নিষেধ', W * 0.5, 242);
  ctx.font = 'bold 18px "Noto Sans Bengali", sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('সর্বোচ্চ গতি ২০ কি.মি.', W * 0.5, 280);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Real Pioneer College Monsoon-Moss Weathered Veranda Slab Fascia Texture (`CIHM0ogKEICAgIDSxua1hQE`):
 * Pastel pistachio-green spandrel edge heavily streaked with dark Khulna tropical rain-moss & charcoal patina!
 */
function makePioneerMossFasciaTex() {
  const W = 512, H = 128;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(202012);
  ctx.fillStyle = '#a4b88a';
  ctx.fillRect(0, 0, W, H);
  // Heavy dark charcoal-olive moss weathering along exposed outer concrete slab edge
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, 'rgba(26, 29, 23, 0.88)');
  g.addColorStop(0.38, 'rgba(34, 38, 28, 0.72)');
  g.addColorStop(0.72, 'rgba(48, 52, 38, 0.36)');
  g.addColorStop(1.0, 'rgba(80, 86, 66, 0.14)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) {
    const x = rnd() * W, y = rnd() * H * 0.65;
    const rx = 4 + rnd() * 18, ry = 8 + rnd() * 34;
    ctx.fillStyle = rnd() > 0.32 ? `rgba(22,25,20,${0.26 + rnd() * 0.42})` : `rgba(148,162,126,${0.18 + rnd() * 0.25})`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Real Pioneer College Continuous Closely-Spaced Dark Iron Veranda Grille Texture (`CIHM0ogKEICAgIDSxua1hQE`):
 * Crisp vertical dark charcoal bars + 2 thin horizontal cross rails over transparent openings (ultra-fast draw calls!).
 */
function makePioneerGrillBandTex() {
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#1f252b';
  // Top & bottom frame bars + 2 mid tie-bars
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 10, W, 10);
  ctx.fillRect(0, Math.floor(H * 0.34), W, 5);
  ctx.fillRect(0, Math.floor(H * 0.68), W, 5);
  // Dense vertical iron rods (~24 bars per bay, matching real Pioneer veranda security grilles!)
  for (let x = 0; x < W; x += 20) {
    ctx.fillStyle = '#1d2329';
    ctx.fillRect(x, 0, 4.5, H);
    ctx.fillStyle = '#39424b';
    ctx.fillRect(x + 1, 0, 1.2, H);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Real Pioneer College Iconic Teal-Blue Overlapping Arched-Loop & Spiked Iron Garden Fence Texture (`CIHM0ogKEICAgIDSxua1hQE`)
 */
function makeTealArchedFenceTex() {
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = '#1f708d';
  ctx.fillStyle = '#1f708d';
  // Horizontal rails
  ctx.fillRect(0, 42, W, 8);
  ctx.fillRect(0, 148, W, 6);
  ctx.fillRect(0, H - 10, W, 8);
  // Vertical teal rods + top overlapping rounded hoops (`∩∩∩`)!
  const step = 32;
  for (let x = 16; x < W; x += step) {
    ctx.fillRect(x - 2.5, 40, 5, H - 40);
    // Overlapping decorative arch hoop
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(x + step * 0.5, 44, step * 0.68, Math.PI, 0, false);
    ctx.stroke();
    // Small sharp finial diamond peak
    ctx.beginPath();
    ctx.moveTo(x, 12); ctx.lineTo(x - 4, 24); ctx.lineTo(x + 4, 24); ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Real Pioneer Foreground Dark-Green Freestanding Notice Board Texture (`CIHM0ogKEICAgIDSxua1hQE`):
 * Slightly weathered bottle-green board covered with 9 slightly askew white A4 printed college notices!
 */
function makePioneerFreestandingNoticeTex() {
  const W = 640, H = 384;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(196904);
  ctx.fillStyle = '#0e422b';
  ctx.fillRect(0, 0, W, H);
  // Subtle paint scuff & old tape wear on green wood board
  for (let i = 0; i < 45; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(220,232,224,0.09)' : 'rgba(5,22,14,0.16)';
    ctx.fillRect(rnd() * W, rnd() * H, 8 + rnd() * 28, 6 + rnd() * 22);
  }
  // 9 slightly tilted white/off-white A4 printed Bangla notice sheets pinned in 2 rows (exact layout of `step_16`!)
  const sheets = [
    [54, 44, 92, 134, -0.02], [178, 56, 86, 122, 0.015], [272, 48, 86, 126, -0.01],
    [364, 52, 82, 118, 0.02], [452, 34, 82, 128, -0.015], [536, 62, 78, 118, 0.01],
    [22, 198, 92, 132, 0.01], [116, 194, 92, 134, -0.018], [218, 198, 88, 126, 0.02],
    [396, 190, 92, 128, -0.01], [492, 186, 92, 126, 0.015],
  ];
  for (const [sx, sy, sw, sh, ang] of sheets) {
    ctx.save();
    ctx.translate(sx + sw * 0.5, sy + sh * 0.5);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(-sw * 0.5 + 3, -sh * 0.5 + 3, sw, sh);
    ctx.fillStyle = rnd() > 0.35 ? '#f5f2e9' : '#eae6da';
    ctx.fillRect(-sw * 0.5, -sh * 0.5, sw, sh);
    // Printed header + Bangla notice text lines + round principal stamp
    ctx.fillStyle = '#334155';
    ctx.fillRect(-sw * 0.34, -sh * 0.40, sw * 0.68, 4);
    ctx.fillStyle = '#64748b';
    for (let ly = -sh * 0.28; ly < sh * 0.34; ly += 8) {
      ctx.fillRect(-sw * 0.40, ly, sw * (0.58 + rnd() * 0.22), 2.2);
    }
    ctx.fillStyle = '#991b1b';
    ctx.beginPath(); ctx.arc(sw * 0.22, sh * 0.30, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Real Pioneer Scalloped Fence "NO MASK / NO ENTRY" & Campus Info Banner Texture (`CIHM0ogKEICAgIDSxua1hQE`)
 */
function makeNoMaskBannerTex(variant = 0) {
  const W = 256, H = 384;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.textAlign = 'center';
  if (variant === 0) {
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 42px "Manrope", sans-serif';
    ctx.fillText('NO MASK', W * 0.5, 68);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = 'bold 38px "Manrope", sans-serif';
    ctx.fillText('NO ENTRY', W * 0.5, 118);
    // Red protective mask graphic inside circle
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.ellipse(W * 0.5, 206, 56, 40, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(W * 0.5 - 56, 206, 18, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(W * 0.5 + 56, 206, 18, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
    ctx.fillText('মাস্ক ছাড়া প্রবেশ নিষেধ', W * 0.5, 294);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 19px "Noto Sans Bengali", sans-serif';
    ctx.fillText('সরকারি পাইওনিয়ার মহিলা কলেজ', W * 0.5, 336);
  } else {
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(12, 12, W - 24, 68);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
    ctx.fillText('ক্যাম্পাস নির্দেশনা', W * 0.5, 56);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px "Noto Sans Bengali", sans-serif';
    ctx.fillText('• পরিচয়পত্র সঙ্গে রাখুন', W * 0.5, 146);
    ctx.fillText('• ক্যাম্পাস পরিচ্ছন্ন রাখুন', W * 0.5, 198);
    ctx.fillText('• ফুল ছেঁড়া সম্পূর্ণ নিষেধ', W * 0.5, 250);
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 19px "Noto Sans Bengali", sans-serif';
    ctx.fillText('আদেশক্রমে : অধ্যক্ষ', W * 0.5, 326);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Framed Bengali Literary & Heritage Wall Poster for Pioneer Classroom 102
 */
function makeBanglaLiteraryPosterTex(variant = 0) {
  const W = 320;
  const H = 420;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f8f4e8';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#5c3317';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.strokeStyle = '#bfa36f';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, W - 40, H - 40);

  ctx.textAlign = 'center';
  if (variant === 0) {
    ctx.fillStyle = '#7c2d12';
    ctx.font = 'bold 22px "Noto Sans Bengali", sans-serif';
    ctx.fillText('বাংলা সাহিত্যের দুই নক্ষত্র', W * 0.5, 58);
    // Stylized sepia literary medallions
    for (const [mx, lbl] of [[98, 'রবীন্দ্রনাথ ঠাকুর'], [222, 'কাজী নজরুল ইসলাম']]) {
      ctx.fillStyle = '#dfd3be';
      ctx.beginPath(); ctx.arc(mx, 148, 46, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#451a03';
      ctx.beginPath(); ctx.arc(mx, 134, 16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(mx, 174, 26, Math.PI, 0); ctx.fill();
      ctx.font = 'bold 15px "Noto Sans Bengali", sans-serif';
      ctx.fillText(lbl, mx, 218);
    }
    ctx.fillStyle = '#1e293b';
    ctx.font = '16px "Noto Sans Bengali", sans-serif';
    ctx.fillText('“চিত্ত যেথা ভয়শূন্য, উচ্চ যেথা শির,', W * 0.5, 278);
    ctx.fillText('জ্ঞান যেথা মুক্ত...” — গীতাঞ্জলি', W * 0.5, 306);
    ctx.fillStyle = '#991b1b';
    ctx.fillText('“বল বীর — চির উন্নত মম শির!”', W * 0.5, 352);
  } else {
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 22px "Noto Sans Bengali", sans-serif';
    ctx.fillText('নারী জাগরণ ও একুশের চেতনা', W * 0.5, 58);
    // Stylized Shaheed Minar silhouette + Crimson Sun
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(W * 0.5, 152, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    for (const [sx, sh] of [[-38, 62], [-18, 76], [0, 92], [18, 76], [38, 62]]) {
      ctx.strokeRect(W * 0.5 + sx - 6, 206 - sh, 12, sh);
    }
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(72, 206, W - 144, 8);
    ctx.font = 'bold 18px "Noto Sans Bengali", sans-serif';
    ctx.fillText('অমর একুশে ফেব্রুয়ারি · ১৯৫২', W * 0.5, 254);
    ctx.fillStyle = '#334155';
    ctx.font = '16px "Noto Sans Bengali", sans-serif';
    ctx.fillText('“জাগো গো ভগিনী! শিক্ষাই মুক্তির পথ।”', W * 0.5, 308);
    ctx.fillText('— বেগম রোকেয়া সাখাওয়াত হোসেন', W * 0.5, 338);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Street View 1:1 U-Shaped Pointed College Shield Crest on Gate Leaves (`step_44_shot_1.png`):
 * Green shield border, cream vertically-ribbed center, bronze Shapla at top, 2 red + 1 green discs at bottom!
 */
function makePioneerShieldCrestTex() {
  const W = 256;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Background matches gate green sheet so rectangular quad blends cleanly inside 3D shield frame
  ctx.fillStyle = '#1d4d34';
  ctx.fillRect(0, 0, W, H);

  const shieldPath = (inset = 0) => {
    ctx.beginPath();
    ctx.moveTo(22 + inset, 20 + inset);
    ctx.lineTo(W - 22 - inset, 20 + inset);
    ctx.lineTo(W - 30 - inset, 168);
    ctx.quadraticCurveTo(W - 34 - inset, 266 - inset * 0.6, W * 0.5, H - 20 - inset);
    ctx.quadraticCurveTo(34 + inset, 266 - inset * 0.6, 30 + inset, 168);
    ctx.closePath();
  };

  // Outer forest-green raised shield border
  shieldPath(0);
  ctx.fillStyle = '#215e3d';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#133a24';
  ctx.stroke();

  // Inner cream/off-white vertically ribbed field
  ctx.save();
  shieldPath(24);
  ctx.fillStyle = '#ded7c5';
  ctx.fill();
  ctx.clip();
  for (let rx = 46; rx < W - 44; rx += 22) {
    ctx.strokeStyle = 'rgba(92, 82, 66, 0.34)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(rx, 36);
    ctx.lineTo(rx, H - 36);
    ctx.stroke();
  }

  // Stylized National Shapla (Water Lily) in antique bronze/gold at upper center
  const cx = W * 0.5, cy = 122;
  ctx.fillStyle = '#8b6f3d';
  ctx.strokeStyle = '#5c4622';
  ctx.lineWidth = 2.2;
  for (const ang of [-0.62, -0.32, 0, 0.32, 0.62]) {
    ctx.save();
    ctx.translate(cx, cy + 16);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(0, -26, 8, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Water waves under Shapla
  for (let wy = 144; wy <= 156; wy += 6) {
    ctx.beginPath();
    ctx.moveTo(cx - 26, wy);
    ctx.lineTo(cx + 26, wy);
    ctx.stroke();
  }

  // Three raised circular discs in inverted triangle: 2 crimson-red (left/right) + 1 forest-green (bottom center)
  for (const [dx, dy, col] of [[-28, 198, '#9e2627'], [28, 198, '#9e2627'], [0, 232, '#1f5c3a']]) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.arc(cx + dx + 2, dy + 3, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx + dx, dy, 18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Street View 1:1 1971 Genocide Memorial Plaque (`step_48_shot_1.png`):
 * `একাত্তরে সাউথ সেন্ট্রাল রোডের গণহত্যা` · `১৯৭১: গণহত্যা-নির্যাতন আর্কাইভ ও জাদুঘর`
 */
function make1971GenocidePlaqueTex() {
  const W = 512;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#e7e5df';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 18px "Noto Sans Bengali", sans-serif';
  ctx.fillText('খুলনা পাইওনিয়ার কলেজের প্রথম শিক্ষক আবদুস সাত্তার স্মরণে', W * 0.5, 48);

  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 28px "Noto Sans Bengali", sans-serif';
  ctx.fillText('একাত্তরে সাউথ সেন্ট্রাল রোডের গণহত্যা', W * 0.5, 88);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1e293b';
  ctx.font = '16px "Noto Sans Bengali", sans-serif';
  const lines = [
    'একাত্তরের মুক্তিযুদ্ধ চলাকালে খুলনা শহরের সাউথ সেন্ট্রাল রোড',
    'অঞ্চলে পাকিস্তানি হানাদার বাহিনী ও তাদের সহযোগীরা নিরীহ',
    'বাঙালি শিক্ষাবিদ, বুদ্ধিজীবী ও সাধারণ মানুষের ওপর নির্মম',
    'গণহত্যা ও নির্যাতন চালায়। তাঁদের অমর স্মৃতির প্রতি শ্রদ্ধা:',
    '  ০১. আবদুস সাত্তার (প্রথম শিক্ষক, পাইওনিয়ার মহিলা কলেজ)',
    '  ০২. সাউথ সেন্ট্রাল রোডের শহীদ এলাকাবাসী ও ছাত্র-জনতা',
    '  ০৩. মহান মুক্তিযুদ্ধে আত্মদানকারী সকল ভাষা ও মুক্তিসেনা',
    '',
    'এই স্মৃতিফলকটি সরকারি পাইওনিয়ার মহিলা কলেজ সংলগ্ন স্থানে',
    'স্থাপন করা হয়েছে যাতে নতুন প্রজন্ম মুক্তিযুদ্ধের ইতিহাস জানে।',
  ];
  lines.forEach((ln, idx) => ctx.fillText(ln, 32, 134 + idx * 32));

  ctx.textAlign = 'center';
  ctx.fillStyle = '#334155';
  ctx.font = 'bold 17px "Noto Sans Bengali", sans-serif';
  ctx.fillText('স্মৃতিফলক উন্মোচন : প্রফেসর ড. মুনতাসীর মামুন · ২০১৬', W * 0.5, 512);
  ctx.fillStyle = '#991b1b';
  ctx.font = 'bold 21px "Noto Sans Bengali", sans-serif';
  ctx.fillText('১৯৭১: গণহত্যা-নির্যাতন আর্কাইভ ও জাদুঘর', W * 0.5, 586);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Street View 1:1 East Boundary Wall Coaching Murals (`step_28.png`, `step_48_shot_1.png`, `step_52_shot_2.png`):
 * Composites authentic Khulna HSC coaching hand-painted murals (`কমার্স গ্যালারী`, Royal-Blue Arch `গোল্ডেন টাচ কোচিং`,
 * `শুভ স্যারের স্পেশাল ICT ল্যাব`, `প্যারাগন DMC মিশন`, `NAZMUL'S`) onto our photorealistic 1K monsoon-streaked
 * Bangladeshi lime-plaster & charcoal-black dado wall texture (`khulna_wall_plaster.webp`)!
 */
let _cachedPlasterImg = null;
let _plasterCallbacks = [];
function withKhulnaPlasterImage(cb) {
  if (_cachedPlasterImg) {
    cb(_cachedPlasterImg);
    return;
  }
  _plasterCallbacks.push(cb);
  if (_plasterCallbacks.length === 1 && typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      _cachedPlasterImg = img;
      for (const fn of _plasterCallbacks) fn(img);
      _plasterCallbacks = [];
    };
    img.src = './assets/commerce_college/textures/khulna_wall_plaster.webp';
  }
}

function makeCoachingWallBayTex(variant = 0) {
  const W = 1024;
  const H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const paintBay = (plasterImg = null) => {
    const rnd = seeded(8800 + variant * 37);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1.0;

    if (plasterImg) {
      ctx.drawImage(plasterImg, 0, 0, W, H);
    } else {
      ctx.fillStyle = '#ddd6c5';
      ctx.fillRect(0, 0, W, 468);
      ctx.fillStyle = '#181a1d';
      ctx.fillRect(0, 468, W, H - 468);
    }

    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.textAlign = 'center';

    if (variant === 0) {
      // Bay 1 next to 1971 plaque: `কমার্স গ্যালারী · একাদশ-দ্বাদশ · 01685-665838` (`step_48_shot_1.png`!)
      ctx.fillStyle = '#eab308';
      ctx.fillRect(88, 28, W - 176, 434);
      ctx.fillStyle = '#141619';
      ctx.fillRect(88, 394, W - 176, 192);
      ctx.fillStyle = '#b91c1c';
      ctx.font = 'bold 114px "Noto Sans Bengali", sans-serif';
      ctx.fillText('কমার্স', W * 0.5, 152);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 102px "Noto Sans Bengali", sans-serif';
      ctx.fillText('গ্যালারী', W * 0.5, 266);
      ctx.fillStyle = '#991b1b';
      ctx.font = 'bold 68px "Noto Sans Bengali", sans-serif';
      ctx.fillText('একাদশ-দ্বাদশ', W * 0.5, 362);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 40px "Noto Sans Bengali", sans-serif';
      ctx.fillText('করোনেশন স্কুলের বিপরীতে · সাউথ সেন্ট্রাল রোড', W * 0.5, 448);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 68px "Manrope", sans-serif';
      ctx.fillText('01685-665838', W * 0.5, 536);
      // Weathered pasted white paper coaching handbills on margins
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(22, 92, 56, 98);
      ctx.fillRect(26, 246, 52, 92);
      ctx.fillRect(W - 80, 84, 58, 104);
      ctx.fillRect(W - 76, 232, 54, 96);
    } else if (variant === 1) {
      // Bay 2: Weathered bare lime-plaster + torn corner flyer (`step_30.png`!)
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(72, 168, 96, 128);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(72, 168, 96, 28);
    } else if (variant === 2) {
      // Bay 3 (`step_52_shot_2.png`): Signature Royal-Blue Rounded Arch `গোল্ডেন টাচ কোচিং`!
      ctx.fillStyle = '#facc15';
      ctx.fillRect(36, 26, W - 72, 438);
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(74, 464);
      ctx.lineTo(74, 184);
      ctx.quadraticCurveTo(W * 0.5, 36, W - 74, 184);
      ctx.lineTo(W - 74, 464);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#dc2626';
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 84px "Noto Sans Bengali", sans-serif';
      ctx.fillText('গোল্ডেন টাচ', W * 0.5, 224);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 74px "Noto Sans Bengali", sans-serif';
      ctx.fillText('কোচিং সেন্টার', W * 0.5, 316);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 42px "Noto Sans Bengali", sans-serif';
      ctx.fillText('একাদশ-দ্বাদশ · বিজ্ঞান ও ব্যবসায় শিক্ষা', W * 0.5, 392);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 54px "Manrope", sans-serif';
      ctx.fillText('01711-179317', W * 0.5, 452);
    } else if (variant === 3) {
      // Bay 4 (`step_52_shot_2.png`): `শুভ স্যারের স্পেশাল ICT ল্যাব`!
      ctx.fillStyle = '#fde047';
      ctx.fillRect(32, 24, W - 64, 440);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(32, 24, W - 64, 96);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 56px "Noto Sans Bengali", sans-serif';
      ctx.fillText('শুভ স্যারের প্রাইভেট প্রোগ্রাম', W * 0.5, 88);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 92px "Noto Sans Bengali", "Manrope", sans-serif';
      ctx.fillText('স্পেশাল ICT ল্যাব', W * 0.5, 218);
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 48px "Noto Sans Bengali", sans-serif';
      ctx.fillText('HSC একাদশ-দ্বাদশ · হাতে-কলমে প্রোগ্রামিং ও HTML', W * 0.5, 306);
      ctx.fillStyle = '#991b1b';
      ctx.font = 'bold 64px "Manrope", sans-serif';
      ctx.fillText('01914-508192', W * 0.5, 404);
    } else if (variant === 4) {
      // Bay 5: Split Dual Coaching Mural (`প্যারাগন DMC মিশন` + `জাবের স্যার ব্যাচ`)!
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(28, 28, W * 0.46, 430);
      ctx.strokeStyle = '#1d4ed8';
      ctx.lineWidth = 8;
      ctx.strokeRect(28, 28, W * 0.46, 430);
      ctx.fillStyle = '#1d4ed8';
      ctx.font = 'bold 68px "Noto Sans Bengali", sans-serif';
      ctx.fillText('প্যারাগন', 28 + W * 0.23, 136);
      ctx.fillStyle = '#dc2626';
      ctx.font = 'bold 74px "Manrope", "Noto Sans Bengali", sans-serif';
      ctx.fillText('DMC মিশন', 28 + W * 0.23, 244);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 36px "Noto Sans Bengali", sans-serif';
      ctx.fillText('মেডিকেল ও ভার্সিটি ভর্তি', 28 + W * 0.23, 336);

      const rx0 = W * 0.51;
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(rx0, 28, W * 0.46, 430);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(rx0, 28, W * 0.46, 92);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 52px "Noto Sans Bengali", sans-serif';
      ctx.fillText('জাবের স্যার ব্যাচ', rx0 + W * 0.23, 90);
      ctx.fillStyle = '#991b1b';
      ctx.font = 'bold 56px "Noto Sans Bengali", sans-serif';
      ctx.fillText('পদার্থ ও গণিত', rx0 + W * 0.23, 214);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 46px "Manrope", sans-serif';
      ctx.fillText('01712-884310', rx0 + W * 0.23, 326);
    } else if (variant === 5) {
      // Bay 6: `NAZMUL'S` & `Solution Point`!
      ctx.fillStyle = '#facc15';
      ctx.fillRect(36, 28, W - 72, 430);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 10;
      ctx.strokeRect(42, 34, W - 84, 418);
      ctx.fillStyle = '#451a03';
      ctx.font = 'bold 96px "Manrope", sans-serif';
      ctx.fillText("NAZMUL'S", W * 0.5, 162);
      ctx.fillStyle = '#991b1b';
      ctx.font = 'bold 52px "Manrope", sans-serif';
      ctx.fillText('HSC & ADMISSION ENGLISH', W * 0.5, 256);
      ctx.fillStyle = '#1e3a8a';
      ctx.font = 'bold 48px "Noto Sans Bengali", sans-serif';
      ctx.fillText('সলিউশন পয়েন্ট · 01953-359099', W * 0.5, 358);
    }
    ctx.restore();

    // Multiply real plaster pores & cracks + paint monsoon rainwater algae drip streaks over the murals!
    if (plasterImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.34;
      ctx.drawImage(plasterImg, 0, 0, W, H);
      ctx.restore();
    }
    for (let d = 0; d < 28; d++) {
      const dx = rnd() * W;
      const dh = 48 + rnd() * 210;
      const dw = 4 + rnd() * 14;
      const g = ctx.createLinearGradient(0, 0, 0, dh);
      g.addColorStop(0, 'rgba(28, 36, 24, 0.42)');
      g.addColorStop(1, 'rgba(28, 36, 24, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(dx, 0, dw, dh);
    }
    // Lower dado mud/rain splash band
    const mud = ctx.createLinearGradient(0, H - 110, 0, H);
    mud.addColorStop(0, 'rgba(58, 52, 44, 0.0)');
    mud.addColorStop(1, 'rgba(68, 62, 52, 0.46)');
    ctx.fillStyle = mud;
    ctx.fillRect(0, H - 110, W, 110);

    tex.needsUpdate = true;
  };

  paintBay(null);
  withKhulnaPlasterImage((img) => paintBay(img));
  return tex;
}

/**
 * Street View 1:1 Royal-Blue College Notice Cabinet Texture (`step_30.png` right of gate)
 */
function makeBlueNoticeCabinetTex() {
  const W = 512;
  const H = 768;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(6619);

  // Textured dark royal-blue baize/felt corkboard backing inside glass notice case
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#163c8c');
  bg.addColorStop(0.5, '#1d4ea8');
  bg.addColorStop(1, '#122f6e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(8,16,38,0.08)';
    ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
  }
  // Brushed aluminum inner trim bevel & recessed shadow
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, W - 18, H - 18);
  ctx.strokeStyle = 'rgba(8, 15, 36, 0.55)';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, W - 44, H - 44);

  // 6 Authentic pinned official college notice sheets (admission, exam routine, class schedule, holiday circular)
  const sheets = [
    { x: 46, y: 54, w: 196, h: 248, rot: -0.02, hdr: '#b91c1c', title: 'জরুরী বিজ্ঞপ্তি', lines: 9, pin: '#ef4444' },
    { x: 266, y: 62, w: 194, h: 224, rot: 0.015, hdr: '#065f46', title: 'এইচএসসি রুটিন', lines: 8, pin: '#facc15' },
    { x: 52, y: 326, w: 184, h: 210, rot: 0.012, hdr: '#1e3a8a', title: 'ভর্তি নির্দেশিকা', lines: 7, pin: '#ef4444' },
    { x: 256, y: 312, w: 204, h: 244, rot: -0.014, hdr: '#9a3412', title: 'পরীক্ষার সময়সূচী', lines: 9, pin: '#22c55e' },
    { x: 64, y: 558, w: 174, h: 152, rot: -0.018, hdr: '#1d4ed8', title: 'বৃত্তি নোটিশ', lines: 5, pin: '#facc15' },
    { x: 264, y: 576, w: 186, h: 138, rot: 0.02, hdr: '#7f1d1d', title: 'কলেজ ছুটির তালিকা', lines: 4, pin: '#ef4444' },
  ];
  for (const s of sheets) {
    ctx.save();
    ctx.translate(s.x + s.w * 0.5, s.y + s.h * 0.5);
    ctx.rotate(s.rot);
    // Soft paper drop shadow onto blue felt
    ctx.fillStyle = 'rgba(6, 12, 28, 0.38)';
    ctx.fillRect(-s.w * 0.5 + 5, -s.h * 0.5 + 7, s.w, s.h);
    // Slightly warm off-white A4 sheet
    ctx.fillStyle = '#f8f6f0';
    ctx.fillRect(-s.w * 0.5, -s.h * 0.5, s.w, s.h);
    // Colored official college circular header strip
    ctx.fillStyle = s.hdr;
    ctx.fillRect(-s.w * 0.5 + 10, -s.h * 0.5 + 14, s.w - 20, 26);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText(s.title, 0, -s.h * 0.5 + 32);
    // Simulated crisp printed Bengali paragraphs & signature stamp
    ctx.fillStyle = '#334155';
    for (let li = 0; li < s.lines; li++) {
      const ly = -s.h * 0.5 + 54 + li * 18;
      const lw = li === s.lines - 1 ? (s.w - 32) * 0.58 : (s.w - 28 - ((li * 13) % 18));
      ctx.fillRect(-s.w * 0.5 + 14, ly, lw, 4);
      if (li % 2 === 0) {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-s.w * 0.5 + 14, ly + 7, lw * 0.88, 2.5);
        ctx.fillStyle = '#334155';
      }
    }
    // Official circular purple rubber stamp at bottom right
    ctx.strokeStyle = 'rgba(79, 70, 229, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.w * 0.5 - 30, s.h * 0.5 - 24, 13, 0, Math.PI * 2);
    ctx.stroke();
    // Glossy 3D plastic thumbtack pin at top center
    ctx.fillStyle = s.pin;
    ctx.beginPath();
    ctx.arc(0, -s.h * 0.5 + 8, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(-2, -s.h * 0.5 + 6, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle diagonal glass pane sheen & vertical split-door center shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.fillRect(W * 0.5 - 2, 18, 4, H - 36);
  const glare = ctx.createLinearGradient(0, 0, W, H * 0.72);
  glare.addColorStop(0.0, 'rgba(220, 240, 255, 0.16)');
  glare.addColorStop(0.28, 'rgba(220, 240, 255, 0.04)');
  glare.addColorStop(0.46, 'rgba(255, 255, 255, 0.22)');
  glare.addColorStop(0.56, 'rgba(220, 240, 255, 0.0)');
  glare.addColorStop(1.0, 'rgba(220, 240, 255, 0.08)');
  ctx.fillStyle = glare;
  ctx.fillRect(18, 18, W - 36, H - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Street View 1:1 Govt. Shishu Paribar (Girls) Boundary Wall Mural (`step_86`, `step_94_shot_3`, `step_103_shot_2`):
 * Cream-white recessed plaster panels framed in orange-terracotta borders with green "সমাজকল্যাণ মন্ত্রণালয় /
 * সমাজসেবা অধিদপ্তর" footer band and red/blue Bangla social-welfare slogans & decorative motifs!
 */
function makeShishuParibarMuralTex(variant = 0) {
  const W = 768;
  const H = 448;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(9400 + variant * 53);

  ctx.fillStyle = '#f2ede1';
  ctx.fillRect(0, 0, W, H);
  const topGrad = ctx.createLinearGradient(0, 0, W, 110);
  topGrad.addColorStop(0, variant % 2 === 0 ? '#e0f2fe' : '#fef3c7');
  topGrad.addColorStop(0.5, '#f8fafc');
  topGrad.addColorStop(1, variant % 2 === 0 ? '#dcfce7' : '#ffedd5');
  ctx.fillStyle = topGrad;
  ctx.fillRect(14, 14, W - 28, H - 122);

  ctx.strokeStyle = '#d95f2b';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, W - 48, H - 126);

  ctx.fillStyle = '#14532d';
  ctx.fillRect(16, H - 104, W - 32, 88);
  ctx.fillStyle = '#86efac';
  ctx.fillRect(16, H - 108, W - 32, 5);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সমাজকল্যাণ মন্ত্রণালয়', W * 0.5, H - 64);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সমাজসেবা অধিদপ্তর · খুলনা', W * 0.5, H - 28);

  ctx.fillStyle = variant % 2 === 0 ? '#0284c7' : '#dc2626';
  ctx.beginPath();
  ctx.arc(W * 0.5, 62, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(W * 0.5 - 110, 62);
  ctx.lineTo(W * 0.5 - 30, 62);
  ctx.moveTo(W * 0.5 + 30, 62);
  ctx.lineTo(W * 0.5 + 110, 62);
  ctx.stroke();

  const slogans = [
    ['ক্ষুধা ও দারিদ্র্যমুক্ত সমাজ বিনির্মাণে', 'সেবা ও সুযোগ প্রান্তজনে'],
    ['শিশুর নিরাপদ আশ্রয় ও সুশিক্ষা', 'আমাদের সবার সামাজিক দায়িত্ব'],
    ['সেবায় ও কল্যাণে অগ্রগতির পথে', 'সরকারি শিশু পরিবার, খুলনা'],
    ['মানবতার সেবায় সমাজকল্যাণ', 'অসহায় শিশুর পাশে আমরা আছি'],
  ];
  const [l1, l2] = slogans[variant % slogans.length];
  ctx.fillStyle = variant % 2 === 0 ? '#b91c1c' : '#1e3a8a';
  ctx.font = 'bold 42px "Noto Sans Bengali", sans-serif';
  ctx.fillText(l1, W * 0.5, 168);
  ctx.fillStyle = variant % 2 === 0 ? '#0f172a' : '#9a3412';
  ctx.font = 'bold 40px "Noto Sans Bengali", sans-serif';
  ctx.fillText(l2, W * 0.5, 236);
  ctx.fillStyle = '#15803d';
  ctx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সরকারি শিশু পরিবার বালিকা (উত্তর), খুলনা', W * 0.5, 296);

  for (let d = 0; d < 18; d++) {
    const dx = rnd() * W;
    const dh = 26 + rnd() * 95;
    const g = ctx.createLinearGradient(0, 0, 0, dh);
    g.addColorStop(0, 'rgba(38, 44, 34, 0.24)');
    g.addColorStop(1, 'rgba(38, 44, 34, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(dx, 0, 4 + rnd() * 9, dh);
  }
  const grime = ctx.createLinearGradient(0, H - 72, 0, H);
  grime.addColorStop(0, 'rgba(42, 38, 32, 0)');
  grime.addColorStop(1, 'rgba(42, 38, 32, 0.34)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, H - 72, W, 72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Realistic Bangladeshi Corrugated Rolling Steel Shop Shutter Texture (Horizontal Slats + Rust + Handle)
 */
function makeCorrugatedShutterTex(baseHex = '#cfc9bc', darkHex = '#9e9788', seedOffset = 1) {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(7700 + seedOffset * 41);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);
  // Authentic curved galvanized steel rolling shutter slats (natural matte sheen — zero synthetic chrome stripes!)
  for (let y = 0; y < H; y += 16) {
    const g = ctx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, darkHex);
    g.addColorStop(0.24, baseHex);
    g.addColorStop(0.46, 'rgba(255,255,255,0.19)');
    g.addColorStop(0.76, baseHex);
    g.addColorStop(1, darkHex);
    ctx.fillStyle = g;
    ctx.fillRect(0, y, W, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(0, y + 14, W, 2);
  }
  // Fine brushed-metal paint grain, vertical monsoon rain-drip streaks & side-rail rust (`step_24_shot_1.png`!)
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(22,20,18,0.075)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 22 + rnd() * 95);
  }
  for (let i = 0; i < 36; i++) {
    const sideX = rnd() > 0.5 ? (14 + rnd() * 34) : (W - 48 + rnd() * 34);
    ctx.fillStyle = `rgba(92, 46, 22, ${(0.14 + rnd() * 0.22).toFixed(2)})`;
    ctx.fillRect(sideX, H * 0.28 + rnd() * H * 0.70, 6 + rnd() * 20, 4 + rnd() * 14);
  }
  // Left & right steel U-channel side guide tracks with rivets
  ctx.fillStyle = 'rgba(15, 20, 26, 0.52)';
  ctx.fillRect(0, 0, 16, H);
  ctx.fillRect(W - 16, 0, 16, H);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
  ctx.fillRect(15, 0, 3, H);
  ctx.fillRect(W - 18, 0, 3, H);
  // Heavy bottom angle-iron T-bar, twin side lock hasps & central recessed lift handle
  ctx.fillStyle = 'rgba(24, 28, 34, 0.65)';
  ctx.fillRect(0, H - 24, W, 24);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(W * 0.5 - 42, H - 54, 84, 16);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(W * 0.5 - 32, H - 50, 64, 8);
  for (const lx of [58, W - 76]) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(lx, H - 38, 18, 22);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(lx + 4, H - 26, 10, 12);
  }
  // Monsoon ground-splash grime & subtle bottom rust patina
  const dust = ctx.createLinearGradient(0, H - 140, 0, H);
  dust.addColorStop(0, 'rgba(54, 44, 34, 0)');
  dust.addColorStop(1, 'rgba(46, 38, 30, 0.42)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, H - 140, W, 140);
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = `rgba(110, 56, 28, ${(0.06 + rnd() * 0.13).toFixed(2)})`;
    ctx.fillRect(rnd() * W, H * 0.45 + rnd() * H * 0.55, 8 + rnd() * 24, 3 + rnd() * 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Street View 1:1 SE Corner Weathered Masonry Compound Wall (clean architectural plaster panels,
 * upper ventilation slots, monsoon rain-drip patina & lower blue-white ceramic dado — ZERO religious text!)
 */
function makeRadhamadhabWallTex() {
  const W = 1024;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(9915);

  // Warm sun-baked aged Khulna lime-plaster base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0, '#dbd4c6');
  baseGrad.addColorStop(0.65, '#d2cab9');
  baseGrad.addColorStop(1, '#bcb3a2');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Fine mineral stucco micro-grain & subtle limewash trowel variation
  for (let i = 0; i < 4200; i++) {
    const a = 0.025 + rnd() * 0.055;
    ctx.fillStyle = rnd() > 0.48 ? `rgba(38, 34, 28, ${a.toFixed(3)})` : `rgba(255, 252, 244, ${(a * 0.85).toFixed(3)})`;
    ctx.fillRect(rnd() * W, rnd() * H, 1.5 + rnd() * 2.5, 1.5 + rnd() * 2.5);
  }

  // Recessed architectural masonry wall bays & pilaster shadow bevels (clean, zero lettering!)
  const bayW = 240;
  for (let bx = 24; bx < W - 40; bx += bayW + 12) {
    // Raised pilaster highlight on left edge
    ctx.fillStyle = 'rgba(255, 251, 242, 0.28)';
    ctx.fillRect(bx - 10, 12, 8, H - 78);
    ctx.fillStyle = 'rgba(42, 38, 32, 0.18)';
    ctx.fillRect(bx - 2, 12, 3, H - 78);
    // Recessed rectangular panel frame with subtle top shadow & bottom highlight
    ctx.fillStyle = 'rgba(44, 40, 34, 0.06)';
    ctx.fillRect(bx + 12, 92, bayW - 24, H - 172);
    ctx.strokeStyle = 'rgba(54, 48, 40, 0.34)';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx + 12, 92, bayW - 24, H - 172);
    ctx.strokeStyle = 'rgba(255, 252, 245, 0.36)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 15, 95, bayW - 30, H - 178);
    // Delicate inner moulding band
    ctx.strokeStyle = 'rgba(72, 62, 50, 0.20)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 24, 106, bayW - 48, H - 200);
  }

  // Upper dark recessed masonry ventilation slots with concrete lintel shadow
  for (let vx = 68; vx < W - 60; vx += 170) {
    ctx.fillStyle = 'rgba(255, 250, 240, 0.35)';
    ctx.fillRect(vx - 3, 28, 74, 42);
    ctx.fillStyle = '#24272c';
    ctx.fillRect(vx, 32, 68, 34);
    ctx.fillStyle = '#475569';
    ctx.fillRect(vx + 20, 32, 4, 34);
    ctx.fillRect(vx + 44, 32, 4, 34);
  }

  // Subtle Khulna monsoon rain-drip streaks beneath top cornice & vents
  for (let i = 0; i < 52; i++) {
    const dx = rnd() * W;
    const dh = 45 + rnd() * 165;
    const g = ctx.createLinearGradient(0, 0, 0, dh);
    g.addColorStop(0, `rgba(34, 40, 28, ${(0.12 + rnd() * 0.16).toFixed(3)})`);
    g.addColorStop(1, 'rgba(34, 40, 28, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(dx, 0, 3 + rnd() * 10, dh);
  }

  // Lower weathered cobalt-blue & ivory decorative ceramic tile dado band with mortar grout
  ctx.fillStyle = '#1e3a6e';
  ctx.fillRect(0, H - 58, W, 58);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, H - 62, W, 5);
  for (let tx = 8; tx < W; tx += 36) {
    ctx.fillStyle = '#e2edf8';
    ctx.fillRect(tx, H - 48, 22, 34);
    ctx.fillStyle = 'rgba(30, 58, 110, 0.22)';
    ctx.fillRect(tx + 4, H - 44, 14, 26);
  }
  const grime = ctx.createLinearGradient(0, H - 90, 0, H);
  grime.addColorStop(0, 'rgba(48, 42, 34, 0)');
  grime.addColorStop(1, 'rgba(42, 36, 28, 0.46)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, H - 90, W, 90);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Procedural Khulna Weathered Architectural Plaster & Raw Concrete Formwork Texture
 * Adds subtle stucco grain, monsoon rain-drip streaks, and optional concrete pour seams + tie-rod dimples.
 */
function makeWeatheredFacadePlasterTex(baseHex = '#dcd7cc', seedVal = 7711, { streak = 0.22, formwork = false } = {}) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  // Subtle broad limewash trowel sheen (ultra-soft alpha so plaster NEVER looks blotchy/spotted!)
  for (let i = 0; i < 22; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 55 + rnd() * 115;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const dark = rnd() > 0.48;
    g.addColorStop(0, dark ? 'rgba(34, 30, 26, 0.055)' : 'rgba(255, 252, 245, 0.055)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine sand-cement mineral stucco micro-grain (drives natural PBR roughness/normal surface!)
  for (let i = 0; i < 7400; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const a = 0.02 + rnd() * 0.052;
    ctx.fillStyle = rnd() > 0.48 ? `rgba(26, 22, 18, ${a.toFixed(3)})` : `rgba(255, 252, 246, ${(a * 0.85).toFixed(3)})`;
    ctx.fillRect(x, y, 1.2 + rnd() * 1.8, 1.2 + rnd() * 1.8);
  }

  // Delicate architectural hairline settlement plaster micro-cracks (authentic Khulna tropical walls)
  ctx.strokeStyle = 'rgba(36, 32, 28, 0.16)';
  ctx.lineWidth = 1.1;
  for (let cr = 0; cr < 3; cr++) {
    let cx = rnd() * S;
    let cy = rnd() * S;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let st = 0; st < 7; st++) {
      cx += (rnd() - 0.5) * 28;
      cy += 10 + rnd() * 24;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Refined top-down monsoon rain-drip streaks beneath roof coping / window sills
  const nStreaks = Math.floor(20 + streak * 55);
  for (let i = 0; i < nStreaks; i++) {
    const dx = rnd() * S;
    const sy = rnd() > 0.62 ? 0 : rnd() * S * 0.35;
    const dh = 42 + rnd() * 165;
    const g = ctx.createLinearGradient(0, sy, 0, sy + dh);
    g.addColorStop(0, `rgba(28, 34, 26, ${(streak * (0.30 + rnd() * 0.36)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(28, 34, 26, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(dx, sy, 2.0 + rnd() * 7.0, dh);
  }

  if (formwork) {
    // Raw shuttered Bangladeshi plywood concrete pour seams & tie-rod dimples
    ctx.strokeStyle = 'rgba(34, 38, 42, 0.30)';
    ctx.lineWidth = 2;
    for (let y = 64; y < S; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.lineWidth = 1.5;
    for (let x = 128; x < S; x += 128) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(28, 30, 32, 0.44)';
    for (let y = 32; y < S; y += 64) {
      for (let x = 64; x < S; x += 128) {
        ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Street View 1:1 `বিসমিল্লাহ স্টোর` Iconic Green 7UP Painted Rolling Steel Shutter (`step_51.png`)
 */
function makeSevenUpShutterTex() {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(7077);

  ctx.fillStyle = '#187042';
  ctx.fillRect(0, 0, W, H);
  // Subtle sunlit lime-green radial burst behind 7UP logo
  const glow = ctx.createRadialGradient(W * 0.52, H * 0.44, 24, W * 0.52, H * 0.44, 235);
  glow.addColorStop(0, 'rgba(163, 230, 53, 0.52)');
  glow.addColorStop(0.55, 'rgba(34, 197, 94, 0.24)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Fizz bubble accents
  for (let i = 0; i < 24; i++) {
    ctx.strokeStyle = 'rgba(220, 252, 231, 0.32)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(65 + rnd() * (W - 130), 65 + rnd() * 290, 6 + rnd() * 18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Bold hand-painted white `7`, iconic red dot, and `UP` badge (`step_51.png`)
  ctx.save();
  ctx.font = '900 185px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#064e3b';
  ctx.strokeText('7', W * 0.36, H * 0.45);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('7', W * 0.36, H * 0.45);

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(W * 0.54, H * 0.41, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = '900 94px Arial, sans-serif';
  ctx.fillStyle = '#fef08a';
  ctx.strokeStyle = '#064e3b';
  ctx.lineWidth = 7;
  ctx.strokeText('UP', W * 0.72, H * 0.44);
  ctx.fillText('UP', W * 0.72, H * 0.44);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
  ctx.font = 'bold 28px "Noto Sans Bengali", sans-serif';
  ctx.fillText('ঠাণ্ডা পানীয় · গ্রোসারি ও জেনারেল স্টোর', W * 0.5, H * 0.67);
  ctx.restore();

  // Horizontal steel rolling-shutter corrugation slats overlaid across painted metal
  for (let y = 0; y < H; y += 16) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.fillRect(0, y + 3, W, 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(0, y + 13, W, 3);
  }
  ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
  ctx.fillRect(0, 0, 14, H);
  ctx.fillRect(W - 14, 0, 14, H);
  ctx.fillStyle = '#334155';
  ctx.fillRect(W * 0.5 - 36, H - 46, 72, 14);
  // Lower Khulna street dust splash
  const dust = ctx.createLinearGradient(0, H - 150, 0, H);
  dust.addColorStop(0, 'rgba(64, 52, 40, 0)');
  dust.addColorStop(1, 'rgba(64, 52, 40, 0.44)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, H - 150, W, 150);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Street View 1:1 Corrugated Galvanized Construction Tin Fence Plastered with Khulna Tuition & Exam Posters (`step_55.png`)
 */
function makePosterTinFenceTex() {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(8842);

  // Corrugated galvanized steel vertical ridges
  for (let x = 0; x < W; x += 18) {
    const g = ctx.createLinearGradient(x, 0, x + 18, 0);
    g.addColorStop(0, '#7c8288');
    g.addColorStop(0.35, '#b6bcc2');
    g.addColorStop(0.70, '#8d949b');
    g.addColorStop(1, '#686e75');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 18, H);
  }
  // Subtle rust streaks & upper weathering
  for (let i = 0; i < 46; i++) {
    ctx.fillStyle = `rgba(124, 62, 30, ${(0.08 + rnd() * 0.16).toFixed(2)})`;
    ctx.fillRect(rnd() * W, rnd() * H, 8 + rnd() * 26, 22 + rnd() * 90);
  }
  // Horizontal rail bars behind/across tin
  ctx.fillStyle = 'rgba(42, 48, 56, 0.35)';
  ctx.fillRect(0, 68, W, 10);
  ctx.fillRect(0, H - 84, W, 10);

  // Hand-glued overlapping colorful Khulna posters (`HSC`, `MEDICAL`, `DMC SCHOLAR`, `বিসিএস কোচিং`)
  const posters = [
    { x: 46, y: 112, w: 152, h: 196, bg: '#fce7f3', hd: '#be185d', t1: 'DMC SCHOLAR', t2: 'মেডিকেল ভর্তি', t3: 'খুলনা শাখা', rot: -0.03 },
    { x: 214, y: 96, w: 162, h: 204, bg: '#fef9c3', hd: '#b91c1c', t1: 'HSC · 2026', t2: 'বিজ্ঞান ও বাণিজ্য', t3: 'ব্যাচ ভর্তি চলছে', rot: 0.025 },
    { x: 392, y: 126, w: 148, h: 184, bg: '#e0f2fe', hd: '#0369a1', t1: 'উদ্ভাস · উন্মেষ', t2: 'ইঞ্জিনিয়ারিং ও', t3: 'ভার্সিটি ক ব্যাচ', rot: -0.02 },
    { x: 562, y: 102, w: 158, h: 198, bg: '#dcfce7', hd: '#15803d', t1: 'BCS কনফিডেন্স', t2: '৪৭তম বিসিএস', t3: 'নতুন ব্যাচ শুরু', rot: 0.035 },
    { x: 742, y: 118, w: 156, h: 190, bg: '#fff7ed', hd: '#c2410c', t1: 'স্বপ্ন বাজার', t2: 'সাপ্তাহিক ছাড়!', t3: 'সাউথ সেন্ট্রাল', rot: -0.028 },
    { x: 896, y: 138, w: 112, h: 156, bg: '#f3e8ff', hd: '#7e22ce', t1: 'IELTS · ইংলিশ', t2: 'স্পোকেন কোর্স', t3: 'হাজী মহসিন মোড়', rot: 0.04 },
  ];
  for (const p of posters) {
    ctx.save();
    ctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.5);
    ctx.rotate(p.rot);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(-p.w * 0.5 + 4, -p.h * 0.5 + 5, p.w, p.h);
    ctx.fillStyle = p.bg;
    ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
    ctx.fillStyle = p.hd;
    ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, 46);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 19px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText(p.t1, 0, -p.h * 0.5 + 30);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 20px "Noto Sans Bengali", sans-serif';
    ctx.fillText(p.t2, 0, -8);
    ctx.fillStyle = p.hd;
    ctx.font = 'bold 16px "Noto Sans Bengali", sans-serif';
    ctx.fillText(p.t3, 0, 28);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-p.w * 0.36, 52, p.w * 0.72, 6);
    ctx.fillRect(-p.w * 0.28, 66, p.w * 0.56, 5);
    // Subtle corrugation shadowing stamped over glued paper
    for (let rx = -p.w * 0.5; rx < p.w * 0.5; rx += 18) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.09)';
      ctx.fillRect(rx, -p.h * 0.5, 5, p.h);
    }
    ctx.restore();
  }

  // Bottom street splash mud gradient
  const splash = ctx.createLinearGradient(0, H - 120, 0, H);
  splash.addColorStop(0, 'rgba(56, 46, 36, 0)');
  splash.addColorStop(1, 'rgba(46, 38, 30, 0.52)');
  ctx.fillStyle = splash;
  ctx.fillRect(0, H - 120, W, 120);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Street View 1:1 `তানহা ডিপার্টমেন্টাল স্টোর` Red-White-Blue Beverage Sponsored Wrap-Around Signboard (`01_west_view.jpg`)
 */
function makeTanhaSodaBillboardTex() {
  const W = 1024;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Rich crimson-red Coca-Cola / Pran beverage backdrop with sweeping white ribbon
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#991b1b');
  bg.addColorStop(0.5, '#dc2626');
  bg.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.bezierCurveTo(280, 90, 740, 230, W, 125);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Left chilled beverage bottle cluster silhouette (`01_west_view.jpg`)
  for (const [bx, col] of [[34, '#1e3a8a'], [80, '#0284c7'], [126, '#166534']]) {
    ctx.fillStyle = col;
    ctx.fillRect(bx, 68, 32, 148);
    ctx.fillRect(bx + 8, 42, 16, 28);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(bx + 2, 110, 28, 34);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(bx + 7, 34, 18, 10);
  }
  // Right chilled soda icon circle
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(W - 92, 124, 58, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সাথে আছে', W - 92, 114);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px "Noto Sans Bengali", sans-serif';
  ctx.fillText('প্রাণের টানে', W - 92, 148);

  // Crisp White Rounded Center Plaque for `তানহা ডিপার্টমেন্টাল স্টোর` (`01_west_view.jpg` — generous margin, zero overflow!)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(192, 26, 640, 152);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  ctx.strokeRect(192, 26, 640, 152);

  ctx.fillStyle = '#7f1d1d';
  ctx.font = 'bold 44px "Noto Sans Bengali", sans-serif';
  ctx.fillText('তানহা ডিপার্টমেন্টাল স্টোর', 512, 98);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 22px "Noto Sans Bengali", sans-serif';
  ctx.fillText('গ্রোসারি, বেভারেজ ও ডেইরি · ১৫ সাউথ সেন্ট্রাল রোড', 512, 148);

  // Bottom golden slogan strip
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 24px "Noto Sans Bengali", sans-serif';
  ctx.fillText('হাজী মহসিন রোড ও সাউথ সেন্ট্রাল রোড মোড় · খুলনা', 512, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Street View 1:1 Layered Pink/Yellow/White Khulna Tuition Poster Wrap for Concrete Utility Poles (`04_ne_under_const.jpg`)
 */
function makePolePosterWrapTex(seedVal = 4091) {
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  ctx.fillStyle = '#5c6168';
  ctx.fillRect(0, 0, W, H);
  const cols = [
    ['#fce7f3', '#be185d', 'DMC'],
    ['#fef08a', '#b91c1c', 'HSC'],
    ['#e0f2fe', '#0369a1', 'BCS'],
    ['#dcfce7', '#15803d', 'ভর্তি'],
    ['#ffffff', '#7e22ce', 'কোচিং'],
  ];
  for (let i = 0; i < 18; i++) {
    const [bg, hd, lbl] = cols[Math.floor(rnd() * cols.length)];
    const px = rnd() * (W - 70);
    const py = 24 + rnd() * (H - 130);
    const pw = 68 + rnd() * 58;
    const ph = 72 + rnd() * 68;
    ctx.fillStyle = bg;
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = hd;
    ctx.fillRect(px, py, pw, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Noto Sans Bengali", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lbl, px + pw * 0.5, py + 16);
    ctx.fillStyle = '#334155';
    ctx.fillRect(px + 8, py + 32, pw - 16, 4);
    ctx.fillRect(px + 12, py + 44, pw - 24, 4);
  }
  const grime = ctx.createLinearGradient(0, H - 110, 0, H);
  grime.addColorStop(0, 'rgba(42,36,30,0)');
  grime.addColorStop(1, 'rgba(42,36,30,0.62)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, H - 110, W, 110);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Street View 1:1 Custom Shop Fascia Boards (`Choco Park`, `Star World`, `Sofol Mishtanna`, `Ayesha Gallery` — `06`–`08`)
 */
function makeCustomShopFasciaTex(kind = 'choco') {
  const W = 1024;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center';

  if (kind === 'choco') {
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, W - 24, H - 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'italic bold 114px Georgia, serif';
    ctx.fillText('Choco Park', W * 0.5, 146);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 34px "Noto Sans Bengali", sans-serif';
    ctx.fillText('চকো পার্ক · ৮৫ সাউথ সেন্ট্রাল রোড · চকোলেট, গিফট ও কসমেটিকস', W * 0.5, 214);
  } else if (kind === 'starworld') {
    const bg = ctx.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, '#991b1b');
    bg.addColorStop(0.5, '#dc2626');
    bg.addColorStop(1, '#991b1b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 64px "Noto Sans Bengali", sans-serif';
    ctx.fillText('স্টার ওয়ার্ল্ড দ্যা ব্র্যান্ড শপ', W * 0.42, 110);
    // Right white STAR WORLD emblem badge (`07_choice_cosmetics_t_jnc.jpg`!)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(W - 220, 26, 192, 136);
    ctx.fillStyle = '#111827';
    ctx.font = '900 34px Arial, sans-serif';
    ctx.fillText('★ STAR', W - 124, 84);
    ctx.font = '900 32px Arial, sans-serif';
    ctx.fillText('WORLD', W - 124, 134);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 178, W, 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 32px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('১৩, সাউথ সেন্ট্রাল রোড, খুলনা · মোবাইল: 01976-684474, 01308-52', W * 0.5, 228);
  } else if (kind === 'sofol') {
    // Left Yellow-Blue `সফল মিষ্টান্ন ঘর` + Right Purple-Gold `আয়েশা গ্যালারী` (`08_approach_pioneer.jpg`!)
    ctx.fillStyle = '#fde047';
    ctx.fillRect(0, 0, W * 0.54, H);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, W * 0.54, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
    ctx.fillText('১০৯ সাউথ সেন্ট্রাল রোড · খুলনা', W * 0.27, 30);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 66px "Noto Sans Bengali", sans-serif';
    ctx.fillText('সফল মিষ্টান্ন ঘর', W * 0.27, 146);
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 30px "Noto Sans Bengali", sans-serif';
    ctx.fillText('খাঁটি দুধের মিষ্টি · দই · বিরিয়ানি', W * 0.27, 212);

    ctx.fillStyle = '#581c87';
    ctx.fillRect(W * 0.54, 0, W * 0.46, H);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.strokeRect(W * 0.54 + 6, 8, W * 0.46 - 14, H - 16);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 54px "Noto Sans Bengali", sans-serif';
    ctx.fillText('আয়েশা গ্যালারী', W * 0.77, 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 32px Georgia, serif';
    ctx.fillText('Ayesha Gallery', W * 0.77, 174);
    ctx.fillStyle = '#f9a8d4';
    ctx.font = 'bold 24px "Noto Sans Bengali", sans-serif';
    ctx.fillText('কসমেটিক্স ও লেডিস কর্নার', W * 0.77, 220);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Photorealistic Deep-Tinted Architectural Glass Window Texture (3 lived-in interior variants!)
 * Replaces flat bright-blue diagonal stickers with recessed dark interior room depth, subtle curtains/blinds,
 * soft tropical sky-horizon reflection wash, and real PBR clearcoat/envMap reflections!
 */
function makeReflectiveBlueWindowTex(variant = 0) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  // Deep realistic dark-tinted architectural glass (reflects real PMREM sky dome dynamically via clearcoat!)
  const bg = ctx.createLinearGradient(0, 0, 0, S);
  if (variant === 1) {
    bg.addColorStop(0, '#27435c');
    bg.addColorStop(0.38, '#1a2f44');
    bg.addColorStop(0.75, '#132130');
    bg.addColorStop(1, '#0c151f');
  } else if (variant === 2) {
    bg.addColorStop(0, '#32516b');
    bg.addColorStop(0.42, '#1f374d');
    bg.addColorStop(0.80, '#142434');
    bg.addColorStop(1, '#0e1924');
  } else {
    bg.addColorStop(0, '#233b54');
    bg.addColorStop(0.36, '#15283c');
    bg.addColorStop(0.74, '#0f1c2b');
    bg.addColorStop(1, '#09111b');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // Subtle recessed interior room ceiling soffit & warm sunlit room-wall bounce behind glass
  ctx.fillStyle = 'rgba(6, 11, 18, 0.48)';
  ctx.fillRect(0, 0, S, 46);
  const roomBounce = ctx.createRadialGradient(S * 0.52, S * 0.68, 12, S * 0.52, S * 0.68, 115);
  roomBounce.addColorStop(0, variant === 1 ? 'rgba(232, 206, 168, 0.22)' : 'rgba(182, 204, 224, 0.14)');
  roomBounce.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = roomBounce;
  ctx.fillRect(0, 0, S, S);

  if (variant === 1) {
    // Draped Bangladeshi residential side curtains & faint interior ceiling tube silhouette
    const curtL = ctx.createLinearGradient(0, 0, 62, 0);
    curtL.addColorStop(0, 'rgba(208, 195, 174, 0.28)');
    curtL.addColorStop(0.65, 'rgba(148, 134, 116, 0.16)');
    curtL.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = curtL;
    ctx.fillRect(0, 12, 62, S - 24);
    const curtR = ctx.createLinearGradient(S, 0, S - 58, 0);
    curtR.addColorStop(0, 'rgba(208, 195, 174, 0.26)');
    curtR.addColorStop(0.65, 'rgba(148, 134, 116, 0.14)');
    curtR.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = curtR;
    ctx.fillRect(S - 58, 12, 58, S - 24);
  } else if (variant === 2) {
    // Half-drawn aluminum Venetian blinds across top 55% of window
    for (let y = 14; y < S * 0.56; y += 9) {
      ctx.fillStyle = 'rgba(206, 222, 238, 0.15)';
      ctx.fillRect(10, y, S - 20, 3);
      ctx.fillStyle = 'rgba(6, 12, 20, 0.24)';
      ctx.fillRect(10, y + 3, S - 20, 2);
    }
  } else {
    // Subtle deep office blinds & faint interior window security grille silhouette behind glass
    ctx.fillStyle = 'rgba(186, 208, 228, 0.08)';
    for (let y = 16; y < S * 0.42; y += 11) ctx.fillRect(10, y, S - 20, 2.5);
    ctx.fillStyle = 'rgba(10, 16, 24, 0.24)';
    for (let gx = 48; gx < S - 20; gx += 52) ctx.fillRect(gx, 10, 3, S - 20);
  }

  // Ultra-subtle natural horizon sky reflection gradient across top half (NO harsh cartoon diagonal white stripe!)
  const skyWash = ctx.createLinearGradient(0, 0, S * 0.25, S * 0.55);
  skyWash.addColorStop(0, 'rgba(196, 224, 248, 0.22)');
  skyWash.addColorStop(0.55, 'rgba(164, 202, 234, 0.09)');
  skyWash.addColorStop(1, 'rgba(164, 202, 234, 0)');
  ctx.fillStyle = skyWash;
  ctx.fillRect(0, 0, S, S * 0.62);

  // Subtle lower glass dust & rubber neoprene gasket shadow border around aluminum frame
  const sillDust = ctx.createLinearGradient(0, S - 36, 0, S);
  sillDust.addColorStop(0, 'rgba(62, 56, 48, 0)');
  sillDust.addColorStop(1, 'rgba(54, 48, 40, 0.34)');
  ctx.fillStyle = sillDust;
  ctx.fillRect(0, S - 36, S, 36);

  ctx.strokeStyle = 'rgba(8, 13, 22, 0.68)';
  ctx.lineWidth = 12;
  ctx.strokeRect(5, 5, S - 10, S - 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Nighttime Bangladeshi Apartment Window Emissive Map (warm tungsten or cool fluorescent room glow + curtain depth)
 * EmissiveIntensity stays 0.0 during day so day glass stays 100% sunlit sky-reflective, ramping smoothly at dusk/night!
 */
function makeNightApartmentGlowTex(warm = true) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, S);
  if (warm) {
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.45, '#f6b95c');
    g.addColorStop(1, '#b45309');
  } else {
    g.addColorStop(0, '#eef6ff');
    g.addColorStop(0.50, '#bfdbfe');
    g.addColorStop(1, '#60a5fa');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Subtle ceiling tube-light band near upper quarter & soft draped side curtain silhouettes
  ctx.fillStyle = warm ? 'rgba(255, 250, 224, 0.85)' : 'rgba(255, 255, 255, 0.88)';
  ctx.fillRect(28, 22, S - 56, 20);
  ctx.fillStyle = 'rgba(24, 24, 34, 0.42)';
  ctx.fillRect(0, 0, 32, S);
  ctx.fillRect(S - 32, 0, 32, S);
  // Subtle Venetian blind ribs & dark sash inner margin
  ctx.fillStyle = 'rgba(20, 22, 30, 0.16)';
  for (let y = 18; y < S * 0.48; y += 14) ctx.fillRect(32, y, S - 64, 4);
  ctx.strokeStyle = 'rgba(12, 16, 26, 0.72)';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, S - 12, S - 12);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Photorealistic Backlit Cosmetics, Perfume & Footwear Brand-Shop Display Mural (`Star World` & `Choice Cosmetics`)
 * Rich 3D shelf-recess perspective, warm spotlight cones, glass reflections, silhouetted perfume flacons, handbags & boxed sneakers!
 */
function makeCosmeticsBrandDisplayTex() {
  const W = 1024;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(6139);

  // Deep warm luxury boutique interior walls with vignette depth & recessed lighting bays
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#3a2b22');
  bg.addColorStop(0.14, '#7d624c');
  bg.addColorStop(0.28, '#e8dac8');
  bg.addColorStop(0.85, '#c7b299');
  bg.addColorStop(1, '#4a3a2f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 4 Recessed luxury dark-walnut mirrored showcase bays with warm halogen ceiling downlight cones!
  for (let bay = 0; bay < 4; bay++) {
    const bx = bay * 256;
    const bayBg = ctx.createLinearGradient(bx, 22, bx, H - 52);
    bayBg.addColorStop(0, '#463327');
    bayBg.addColorStop(0.28, '#6e523f');
    bayBg.addColorStop(0.65, '#4f3a2c');
    bayBg.addColorStop(1, '#261b14');
    ctx.fillStyle = bayBg;
    ctx.fillRect(bx + 12, 22, 232, H - 78);

    // Rich warm halogen spotlight cone cascading from top soffit onto glass shelves
    const sp = ctx.createRadialGradient(bx + 128, 22, 8, bx + 128, 128, 175);
    sp.addColorStop(0, 'rgba(255, 246, 214, 0.90)');
    sp.addColorStop(0.45, 'rgba(255, 222, 162, 0.34)');
    sp.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = sp;
    ctx.fillRect(bx + 12, 22, 232, 265);
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(bx + 88, 22, 80, 8);
  }

  // 3-tier Illuminated Glass Shelving with subtle drop-shadows, perfume flacons, cosmetic gift boxes, handbags & branded footwear
  const shelfYs = [112, 202, 294];
  const palette = ['#9d174d', '#be123c', '#b45309', '#0f766e', '#1e3a8a', '#6b21a8', '#1c1917', '#db2777', '#d97706', '#047857'];
  for (let row = 0; row < shelfYs.length; row++) {
    const sy = shelfYs[row];
    for (let bay = 0; bay < 4; bay++) {
      const bx0 = bay * 256 + 22;
      const bx1 = bay * 256 + 234;
      // Soft under-shelf cast shadow
      ctx.fillStyle = 'rgba(42, 28, 18, 0.22)';
      ctx.fillRect(bx0 - 6, sy + 8, bx1 - bx0 + 12, 12);
      // Warm LED strip illuminating products from above
      ctx.fillStyle = 'rgba(255, 252, 230, 0.85)';
      ctx.fillRect(bx0 - 4, sy - 68, bx1 - bx0 + 8, 4);

      const step = row === 2 ? 56 : 30;
      for (let x = bx0; x < bx1 - 24; x += step) {
        const col = palette[Math.floor(rnd() * palette.length)];
        if (row === 0) {
          // Tapered glass perfume flacons with metallic gold caps & subtle specular highlight
          const bw = 13 + rnd() * 9, bh = 28 + rnd() * 18;
          ctx.fillStyle = 'rgba(28, 20, 14, 0.22)';
          ctx.fillRect(x + 3, sy - bh + 2, bw, bh);
          ctx.fillStyle = col;
          ctx.fillRect(x, sy - bh, bw, bh);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.fillRect(x + 2, sy - bh + 2, 3, bh - 4);
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(x + bw * 0.28, sy - bh - 8, bw * 0.44, 8);
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(x + 2, sy - bh * 0.58, bw - 4, 8);
        } else if (row === 1) {
          // Branded cosmetics gift boxes & skincare bottles
          const bw = 18 + rnd() * 10, bh = 26 + rnd() * 20;
          ctx.fillStyle = 'rgba(28, 20, 14, 0.22)';
          ctx.fillRect(x + 3, sy - bh + 2, bw, bh);
          ctx.fillStyle = col;
          ctx.fillRect(x, sy - bh, bw, bh);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(x + 2, sy - bh + 5, bw - 4, 4);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.fillRect(x + 3, sy - bh * 0.45, bw - 6, 7);
        } else {
          // Luxury handbags & display sneaker silhouettes on lower shelf
          ctx.fillStyle = 'rgba(28, 20, 14, 0.24)';
          ctx.fillRect(x + 4, sy - 38, 42, 38);
          ctx.fillStyle = col;
          ctx.fillRect(x, sy - 42, 42, 40);
          ctx.strokeStyle = '#d4af37';
          ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(x + 21, sy - 42, 11, Math.PI, 0); ctx.stroke();
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(x + 16, sy - 27, 10, 6);
        }
      }
      // Walnut-wood & brass-trimmed boutique shelf edge
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(bx0 - 8, sy, bx1 - bx0 + 16, 8);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(bx0 - 8, sy, bx1 - bx0 + 16, 2);
    }
  }

  // Dark walnut vertical showcase mullions & glass front counter base
  ctx.fillStyle = '#292524';
  for (let dx = 0; dx <= W; dx += 256) ctx.fillRect(dx - 8, 0, 16, H);
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(0, H - 56, W, 56);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, H - 58, W, 4);

  // Crisp multi-band outdoor sky/street glass reflection + thin aluminum frame borders across boutique window!
  ctx.save();
  ctx.rotate(-0.34);
  const refl = ctx.createLinearGradient(0, 48, 0, 175);
  refl.addColorStop(0, 'rgba(224, 242, 254, 0)');
  refl.addColorStop(0.42, 'rgba(224, 242, 254, 0.28)');
  refl.addColorStop(0.56, 'rgba(255, 255, 255, 0.36)');
  refl.addColorStop(1, 'rgba(224, 242, 254, 0)');
  ctx.fillStyle = refl;
  ctx.fillRect(-150, 48, W * 1.6, 125);
  const refl2 = ctx.createLinearGradient(0, 260, 0, 325);
  refl2.addColorStop(0, 'rgba(186, 230, 253, 0)');
  refl2.addColorStop(0.5, 'rgba(186, 230, 253, 0.19)');
  refl2.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = refl2;
  ctx.fillRect(-150, 260, W * 1.6, 65);
  ctx.restore();
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 4;
  for (let bay = 0; bay < 4; bay++) ctx.strokeRect(bay * 256 + 10, 14, 236, H - 72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Soft Radial Warm Golden Sidewalk Light-Spill Texture for Storefronts & Streetlamps (UE5 bounce glow!)
 */
function makeWarmGlowDiscTex() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 4, S * 0.5, S * 0.5, S * 0.5);
  g.addColorStop(0, 'rgba(255, 206, 118, 0.88)');
  g.addColorStop(0.42, 'rgba(255, 178, 72, 0.36)');
  g.addColorStop(0.76, 'rgba(248, 152, 48, 0.10)');
  g.addColorStop(1, 'rgba(245, 140, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Street View 1:1 Photorealistic Pink & White SMC / Joya ("এসএমসি · জয়া") Passenger Waiting Shed Billboard
 * Composites our photorealistic 1K `./assets/commerce_college/textures/smc_joya_bg.webp` studio portrait & packs
 * with crisp HarfBuzz-shaped Bangla typography (`step_30.png` & `step_32.png`)!
 */
function makeSmcJoyaBillboardTex(isBackWall = false, isArchedTopper = false) {
  const W = 1024;
  const H = isArchedTopper ? 640 : 512;
  // Exact match to smcShape archR / (rectTop + archR) = 0.62 / (1.36 + 0.62) = 0.3131 -> 200px!
  const yTopOff = isArchedTopper ? 200 : 0;
  const rectH = H - yTopOff;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const paintBillboard = (img = null) => {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#f9eef3');
    bg.addColorStop(0.55, '#f2d6e2');
    bg.addColorStop(1, '#e6bed0');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (img) {
      if (isArchedTopper) {
        // Stretch portrait side slightly higher into the die-cut arch (`x ≈ 160..440`) so mother/daughter hair & halo fill the arch!
        ctx.drawImage(img, 0, yTopOff * 0.32, W, H - yTopOff * 0.32);
      } else {
        ctx.drawImage(img, 0, 0, W, H);
      }
    }

    const textGlow = ctx.createRadialGradient(W * 0.68, yTopOff + rectH * 0.34, 20, W * 0.68, yTopOff + rectH * 0.34, 340);
    textGlow.addColorStop(0, 'rgba(252, 236, 243, 0.80)');
    textGlow.addColorStop(1, 'rgba(252, 236, 243, 0.0)');
    ctx.fillStyle = textGlow;
    ctx.fillRect(W * 0.36, yTopOff, W * 0.64, rectH * 0.68);

    // Top-left Blue SMC Crest Badge (`SMC · এসএমসি · সুস্থ জীবন`)
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillRect(26, yTopOff + 24, 150, 128);
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(26, yTopOff + 24, 150, 128);
    ctx.fillStyle = '#1d4ed8';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px "Manrope", sans-serif';
    ctx.fillText('SMC', 101, yTopOff + 66);
    ctx.font = 'bold 31px "Noto Sans Bengali", sans-serif';
    ctx.fillText('এসএমসি', 101, yTopOff + 104);
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px "Noto Sans Bengali", sans-serif';
    ctx.fillText('সুস্থ জীবন', 101, yTopOff + 134);

    // Campaign Bangla Slogan (`পিরিয়ডে কাপড় ফেলে জয়া আনুন · মেয়েকে এগিয়ে রাখুন`)
    const sx = isBackWall ? 660 : 650;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#831843';
    ctx.font = 'bold 38px "Noto Sans Bengali", sans-serif';
    ctx.fillText('পিরিয়ডে কাপড় ফেলে', sx, yTopOff + 124);
    ctx.fillStyle = '#be185d';
    ctx.font = 'bold 42px "Noto Sans Bengali", sans-serif';
    ctx.fillText('জয়া আনুন', sx, yTopOff + 176);
    ctx.fillStyle = '#500724';
    ctx.font = 'bold 33px "Noto Sans Bengali", sans-serif';
    ctx.fillText('মেয়েকে এগিয়ে রাখুন', sx, yTopOff + 224);

    // Iconic Blue & White `জয়া` Brand Logo on upper-right
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px "Noto Sans Bengali", sans-serif';
    ctx.fillText('জয়া', W - 34, yTopOff + 98);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillText('জয়া', W - 38, yTopOff + 95);

    if (!isArchedTopper) {
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, W - 10, H - 10);
    }
    tex.needsUpdate = true;
  };

  paintBillboard(null);
  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => paintBillboard(img);
    img.src = './assets/commerce_college/textures/smc_joya_bg.webp';
  }
  return tex;
}

/**
 * Weathered Flush Khulna Concrete Gate Apron Texture (tire wear, hairline cracks, monsoon dampness & fallen leaves)
 */
function makeWeatheredApronTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;

  const paint = (plasterImg) => {
    const rnd = seeded(22811);
    ctx.fillStyle = '#979489';
    ctx.fillRect(0, 0, S, S);
    // Warm sun-baked & damp Khulna cement patches
    for (let b = 0; b < 36; b++) {
      const bx = rnd() * S, by = rnd() * S, br = 20 + rnd() * 68;
      const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
      g.addColorStop(0, rnd() > 0.45 ? 'rgba(66,62,52,0.18)' : 'rgba(196,188,168,0.16)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
    // Coarse sandy grit, stone aggregate speckle & subtle horizontal concrete broom-finish micro-grooves (`junction_01`!)
    for (let byG = 0; byG < S; byG += 4) {
      ctx.fillStyle = byG % 8 === 0 ? 'rgba(255,252,244,0.045)' : 'rgba(34,34,30,0.05)';
      ctx.fillRect(0, byG, S, 1.4);
    }
    for (let i = 0; i < 8500; i++) {
      const v = 104 + Math.floor(rnd() * 68);
      ctx.fillStyle = `rgba(${v},${v - 3},${v - 9},${0.16 + rnd() * 0.24})`;
      ctx.fillRect(rnd() * S, rnd() * S, 1.4 + rnd() * 4.2, 1.4 + rnd() * 4.2);
    }
    if (plasterImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.34;
      ctx.drawImage(plasterImg, 0, 0, S, S);
      ctx.restore();
    }
    // Sandy dust accumulation near street edge & damp shadow right at gate threshold
    const wear = ctx.createLinearGradient(0, 0, 0, S);
    wear.addColorStop(0.0, 'rgba(42,44,38,0.42)');
    wear.addColorStop(0.25, 'rgba(72,70,62,0.12)');
    wear.addColorStop(0.75, 'rgba(138,124,102,0.16)');
    wear.addColorStop(1.0, 'rgba(92,82,66,0.34)');
    ctx.fillStyle = wear;
    ctx.fillRect(0, 0, S, S);

    // Subtle dark rubber wheel/foot tracks aiming toward the right wicket gate & center gate
    for (const tx of [S * 0.28, S * 0.52, S * 0.78]) {
      const tg = ctx.createLinearGradient(tx - 32, 0, tx + 32, 0);
      tg.addColorStop(0, 'rgba(48,46,40,0)');
      tg.addColorStop(0.5, 'rgba(48,46,40,0.19)');
      tg.addColorStop(1, 'rgba(48,46,40,0)');
      ctx.fillStyle = tg;
      ctx.fillRect(tx - 32, 0, 64, S);
    }

    // Recessed expansion joints with subtle highlight bevel
    for (const x of [170, 342]) {
      ctx.fillStyle = 'rgba(44,44,38,0.48)';
      ctx.fillRect(x, 0, 2.5, S);
      ctx.fillStyle = 'rgba(210,204,188,0.22)';
      ctx.fillRect(x + 2.5, 0, 1.5, S);
    }
    ctx.fillStyle = 'rgba(44,44,38,0.42)';
    ctx.fillRect(0, 256, S, 2.5);
    // Organic branching hairline cracks
    ctx.strokeStyle = 'rgba(38,38,34,0.42)';
    ctx.lineWidth = 1.2;
    for (let cr = 0; cr < 9; cr++) {
      let cx = rnd() * S, cy = rnd() * S;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      for (let s = 0; s < 6; s++) {
        cx += (rnd() - 0.5) * 44; cy += (rnd() - 0.5) * 44;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    // Natural tiny grit pebbles & weathered leaf flecks
    for (let lf = 0; lf < 40; lf++) {
      ctx.fillStyle = rnd() > 0.38 ? 'rgba(112,78,42,0.42)' : 'rgba(176,68,36,0.34)';
      ctx.beginPath();
      ctx.ellipse(rnd() * S, rnd() * S, 2 + rnd() * 3.5, 1 + rnd() * 1.8, rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    tex.needsUpdate = true;
  };
  paint(null);
  withKhulnaPlasterImage((img) => paint(img));
  return tex;
}

/**
 * Vertical Corrugated Forest-Green Painted Sheet-Metal Texture for Pioneer Gate Leaves (`step_44_shot_1.png`)
 */
function makeCorrugatedGateSheetTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(4401);
  for (let x = 0; x < S; x += 8) {
    ctx.fillStyle = '#1d4f35';
    ctx.fillRect(x, 0, 4, S);
    ctx.fillStyle = '#153c28';
    ctx.fillRect(x + 4, 0, 2, S);
    ctx.fillStyle = '#276344';
    ctx.fillRect(x + 6, 0, 2, S);
  }
  // Subtle lower gate dust/weathering
  const dust = ctx.createLinearGradient(0, S * 0.72, 0, S);
  dust.addColorStop(0, 'rgba(90,86,76,0)');
  dust.addColorStop(1, 'rgba(98,92,80,0.28)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, S * 0.72, S, S * 0.28);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(rnd() * S, rnd() * S, 3 + rnd() * 8, 2 + rnd() * 12);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Pioneer Women's College Honours Bangla & Humanities Chalkboard Texture
 */
function makePioneerBanglaChalkboardTex() {
  const W = 1024;
  const H = 448;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#133c2d';
  ctx.fillRect(0, 0, W, H);
  // Subtle realistic erased chalk-dust haze & vertical duster streaks!
  const rndCh = seeded(10277);
  for (let i = 0; i < 28; i++) {
    const cx = 40 + rndCh() * (W - 80), cy = 40 + rndCh() * (H - 80), cr = 45 + rndCh() * 110;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cr);
    cg.addColorStop(0, 'rgba(220,235,228,0.065)');
    cg.addColorStop(1, 'rgba(220,235,228,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#784421';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 28px "Noto Sans Bengali", sans-serif';
  ctx.fillText('সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা · বাংলা ও মানবিক বিভাগ (অনার্স)', W * 0.5, 58);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
  ctx.fillText('আজকের পাঠ : বাংলা সাহিত্যের ইতিহাস ও রবীন্দ্র কাব্য বিশ্লেষণ', W * 0.5, 106);
  ctx.strokeStyle = 'rgba(248,250,252,0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(56, 130); ctx.lineTo(W - 56, 130); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '25px "Noto Sans Bengali", sans-serif';
  ctx.fillText('১। চর্যাপদ : বাংলা ভাষা ও সাহিত্যের প্রাচীনতম নিদর্শন (আবিষ্কার : ১৯০৭ খ্রিঃ)।', 64, 184);
  ctx.fillText('২। মাইকেল মধুসূদন দত্ত : বাংলা সাহিত্যে অমিত্রাক্ষর ছন্দ ও সনেটের প্রবর্তক।', 64, 236);
  ctx.fillText('৩। বেগম রোকেয়া : নারী শিক্ষা ও বাংলার নারী জাগরণের অগ্রদূত।', 64, 288);
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('সেমিনার ক্লাস : আগামীকাল সকাল ১০:৩০ ঘটিকায় কক্ষ নং ১০২।', 64, 348);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Perforated Concrete Jali (Lattice) Screen Texture for Opposite North-Side Compound (`step_34.png`)
 */
function makeConcreteJaliWallTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#dfd9cc';
  ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#bfb7a6';
  ctx.lineWidth = 4;
  for (let y = 32; y < S; y += 64) {
    for (let x = 32; x < S; x += 64) {
      ctx.fillStyle = '#1f2428';
      ctx.beginPath();
      ctx.moveTo(x, y - 20);
      ctx.lineTo(x + 22, y);
      ctx.lineTo(x, y + 20);
      ctx.lineTo(x - 22, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeAnalogClockTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.stroke();
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2 - Math.PI * 0.5;
    ctx.lineWidth = h % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128, 66); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(176, 128); ctx.stroke();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath(); ctx.arc(128, 128, 7, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * True smooth ExtrudeGeometry Arch Spandrel (zero blocky rectangular arches!)
 */
function addTrueArchSpandrel(parent, { span, height, depth, archRise, pos, rotY = 0, mat }) {
  const hw = span * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, height);
  shape.lineTo(hw, height);
  shape.lineTo(hw, 0);
  const segs = 14;
  for (let i = 0; i <= segs; i++) {
    const ang = (i / segs) * Math.PI;
    shape.lineTo(Math.cos(ang) * hw, Math.sin(ang) * archRise);
  }
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
  geom.translate(0, 0, -depth * 0.5);
  const mesh = new THREE.Mesh(geom, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.y = rotY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Framed 3-Pane Bangladeshi Commercial Thai-Aluminum & Sunlit Sky-Blue Glass Window Texture
 * Upgrades all 22+ `buildSatrastaMultiBayBuilding` commercial facades from dark flat rectangles
 * to crisp white-aluminum sash frames, vertical mullions, horizontal transoms & sky reflections!
 */
function makeFramedMultiPaneWindowTex() {
  const W = 256;
  const H = 192;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Deep realistic dark-tinted commercial Thai-glass (rich interior depth, zero blown-out daytime white mirror!)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1e364d');
  bg.addColorStop(0.36, '#132436');
  bg.addColorStop(0.74, '#0c1826');
  bg.addColorStop(1, '#08101a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Recessed dark interior room depth: upper ceiling drop-shadow, subtle cloth drape & venetian blinds
  ctx.fillStyle = 'rgba(4, 8, 14, 0.58)';
  ctx.fillRect(0, 0, W, 42);
  for (let y = 14; y < H * 0.58; y += 9) {
    ctx.fillStyle = 'rgba(148, 178, 206, 0.08)';
    ctx.fillRect(10, y, W - 20, 2.2);
  }
  // Subtle interior vertical fabric curtain folds at left & right edges
  const curtL = ctx.createLinearGradient(12, 0, 56, 0);
  curtL.addColorStop(0, 'rgba(62, 54, 46, 0.34)');
  curtL.addColorStop(0.55, 'rgba(42, 38, 34, 0.16)');
  curtL.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = curtL;
  ctx.fillRect(12, 12, 44, H - 24);
  const curtR = ctx.createLinearGradient(W - 56, 0, W - 12, 0);
  curtR.addColorStop(0, 'rgba(0, 0, 0, 0)');
  curtR.addColorStop(0.45, 'rgba(42, 38, 34, 0.16)');
  curtR.addColorStop(1, 'rgba(62, 54, 46, 0.34)');
  ctx.fillStyle = curtR;
  ctx.fillRect(W - 56, 12, 44, H - 24);

  const warmGlow = ctx.createRadialGradient(W * 0.52, H * 0.72, 10, W * 0.52, H * 0.72, 92);
  warmGlow.addColorStop(0, 'rgba(186, 152, 112, 0.12)');
  warmGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = warmGlow;
  ctx.fillRect(0, 0, W, H);

  // Subtle diagonal sky reflection highlight (realistic dark-tinted glass without clipping to white!)
  const skyWash = ctx.createLinearGradient(0, 0, W * 0.32, H * 0.62);
  skyWash.addColorStop(0, 'rgba(142, 184, 218, 0.18)');
  skyWash.addColorStop(0.5, 'rgba(104, 148, 184, 0.06)');
  skyWash.addColorStop(1, 'rgba(104, 148, 184, 0)');
  ctx.fillStyle = skyWash;
  ctx.fillRect(0, 0, W, H * 0.64);

  // Outer anodized champagne/bronze-silver Thai-aluminum sash frame + rubber gasket + 3-pane mullions
  ctx.strokeStyle = '#7e8a96';
  ctx.lineWidth = 14;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.strokeStyle = 'rgba(8, 12, 20, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.fillStyle = '#7a8692';
  ctx.fillRect(Math.round(W / 3) - 4, 6, 8, H - 12);
  ctx.fillRect(Math.round((W * 2) / 3) - 4, 6, 8, H - 12);
  ctx.fillRect(6, 44, W - 12, 6);
  ctx.fillStyle = 'rgba(8, 12, 20, 0.55)';
  ctx.fillRect(Math.round(W / 3) + 4, 10, 2.5, H - 20);
  ctx.fillRect(Math.round((W * 2) / 3) + 4, 10, 2.5, H - 20);
  ctx.fillRect(10, 50, W - 20, 2.5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Photorealistic Woven Hessian Jute Burlap Texture (`চালের বস্তা`) with stitched grain & red-green rice-mill stripe
 */
function makeBurlapSackTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(7571);
  ctx.fillStyle = '#b99d72';
  ctx.fillRect(0, 0, S, S);
  // Crisp cross-hatch woven jute warp & weft fibers (drives tactile normal map!)
  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(72, 52, 28, 0.26)' : 'rgba(242, 224, 192, 0.18)';
    ctx.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(64, 46, 24, 0.24)' : 'rgba(245, 228, 198, 0.16)';
    ctx.fillRect(x, 0, 2, S);
  }
  // Classic Bangladeshi rice-mill green & crimson woven center stripe
  ctx.fillStyle = 'rgba(22, 101, 52, 0.55)';
  ctx.fillRect(0, S * 0.44, S, 10);
  ctx.fillStyle = 'rgba(185, 28, 28, 0.55)';
  ctx.fillRect(0, S * 0.50, S, 10);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(48, 34, 18, 0.14)' : 'rgba(255, 244, 220, 0.10)';
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 1.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Subtly Weathered Khulna White Thermoplastic Crosswalk Stripe Texture
 * Breaks up stark paper-white crosswalk blocks with fine asphalt grit poke-through & realistic tire scuffing!
 */
function makeThermoplasticStripeTex() {
  const W = 128;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(6029);
  ctx.fillStyle = '#dfdcd3';
  ctx.fillRect(0, 0, W, H);
  // Subtle rubber tire-wear bands running across the zebra bar
  for (const ty of [H * 0.28, H * 0.70]) {
    const tg = ctx.createLinearGradient(0, ty - 28, 0, ty + 28);
    tg.addColorStop(0, 'rgba(38, 40, 44, 0)');
    tg.addColorStop(0.5, 'rgba(38, 40, 44, 0.24)');
    tg.addColorStop(1, 'rgba(38, 40, 44, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(0, ty - 28, W, 56);
  }
  // Fine bitumen aggregate speckle poking through worn thermoplastic paint
  for (let i = 0; i < 1600; i++) {
    const a = 0.08 + rnd() * 0.24;
    ctx.fillStyle = rnd() > 0.22 ? `rgba(34, 36, 40, ${a.toFixed(2)})` : `rgba(255, 253, 248, ${(a * 0.8).toFixed(2)})`;
    ctx.fillRect(rnd() * W, rnd() * H, 1.5 + rnd() * 2.5, 1.5 + rnd() * 2.5);
  }
  // Slightly chipped outer paint perimeter
  ctx.strokeStyle = 'rgba(42, 44, 48, 0.32)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, W - 4, H - 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Soft Volumetric Humid-Air Streetlamp Cone Gradient Texture (transparent day, soft warm mist cone at night!)
 */
function makeLightConeTex() {
  const W = 64;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.0, 'rgba(255, 238, 198, 0.85)');
  g.addColorStop(0.18, 'rgba(255, 224, 168, 0.42)');
  g.addColorStop(0.55, 'rgba(255, 212, 146, 0.14)');
  g.addColorStop(1.0, 'rgba(255, 200, 125, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Photorealistic Weathered Khulna KCC Alternating Mustard-Ochre & Charcoal Concrete Curbstone Texture
 * Replaces pristine toy yellow-black stripes with mortar block joints, chipped paint wear, tire scuffs & gutter grime!
 */
function makeWeatheredKccCurbTex() {
  const W = 512;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(8319);

  // Two concrete kerb blocks per repeat: sun-faded mustard-ochre left, charcoal-bitumen right
  const blockW = W * 0.5;
  ctx.fillStyle = '#c89e2c';
  ctx.fillRect(0, 0, blockW, H);
  ctx.fillStyle = '#252930';
  ctx.fillRect(blockW, 0, blockW, H);

  // Fine pitted concrete grain & weathered sun-bleach speckles
  for (let i = 0; i < 3600; i++) {
    const x = rnd() * W;
    const y = rnd() * H;
    const a = 0.04 + rnd() * 0.10;
    ctx.fillStyle = rnd() > 0.45 ? `rgba(38, 36, 32, ${a.toFixed(2)})` : `rgba(235, 228, 212, ${(a * 0.78).toFixed(2)})`;
    ctx.fillRect(x, y, 1.5 + rnd() * 2.8, 1.5 + rnd() * 2.5);
  }
  // Chipped paint patches along top bevel exposing raw grey concrete underneath
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = `rgba(136, 134, 126, ${(0.22 + rnd() * 0.36).toFixed(2)})`;
    ctx.fillRect(rnd() * W, rnd() * 26, 5 + rnd() * 18, 3 + rnd() * 10);
  }
  // Recessed mortar joints between individual precast KCC concrete kerb blocks
  for (const jx of [0, blockW - 3, W - 4]) {
    ctx.fillStyle = 'rgba(20, 22, 24, 0.72)';
    ctx.fillRect(jx, 0, 5, H);
    ctx.fillStyle = 'rgba(220, 215, 204, 0.25)';
    ctx.fillRect(jx + 5, 0, 2, H);
  }
  // Subtle rubber tire scuffs on upper edge & monsoon gutter splash darkening at bottom
  const topBevel = ctx.createLinearGradient(0, 0, 0, 22);
  topBevel.addColorStop(0, 'rgba(255, 250, 236, 0.16)');
  topBevel.addColorStop(1, 'rgba(255, 250, 236, 0)');
  ctx.fillStyle = topBevel;
  ctx.fillRect(0, 0, W, 22);
  const botGrime = ctx.createLinearGradient(0, H - 46, 0, H);
  botGrime.addColorStop(0, 'rgba(38, 34, 28, 0)');
  botGrime.addColorStop(1, 'rgba(28, 25, 22, 0.56)');
  ctx.fillStyle = botGrime;
  ctx.fillRect(0, H - 46, W, 46);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Photorealistic Crushed Red-Brick Khoa & Sandy Earth Construction Rubble Texture (`মাটি ও ইটের খোয়া`)
 */
function makeKhoaRubbleTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(7729);
  ctx.fillStyle = '#754630';
  ctx.fillRect(0, 0, S, S);
  const cols = ['#8c3f2b', '#a44d34', '#633724', '#b47852', '#4c2c1d', '#98553a', '#7c6552'];
  // Dense layered crushed brick gravel chips & sandy clods (drives deep crunchy PBR normal map!)
  for (let i = 0; i < 4800; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const w = 3 + rnd() * 11;
    const h = 2.5 + rnd() * 8;
    ctx.fillStyle = 'rgba(24, 14, 10, 0.34)';
    ctx.fillRect(x + 1.5, y + 1.5, w, h);
    ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
    ctx.fillRect(x, y, w, h);
    if (rnd() > 0.65) {
      ctx.fillStyle = 'rgba(242, 206, 174, 0.24)';
      ctx.fillRect(x, y, w * 0.6, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Photorealistic Woven Polypropylene Bangladeshi Cement Sack Texture (`৫০ কেজি সিমেন্ট`)
 */
function makeCementSackTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(8891);
  ctx.fillStyle = '#ddd7ca';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(92, 86, 76, 0.14)' : 'rgba(255, 252, 245, 0.18)';
    ctx.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(92, 86, 76, 0.12)' : 'rgba(255, 252, 245, 0.14)';
    ctx.fillRect(x, 0, 2, S);
  }
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, S * 0.34, S, 26);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, S * 0.48, S, 16);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px Arial, sans-serif';
  ctx.fillText('KHULNA CEMENT · 50KG', S * 0.5, S * 0.42);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = `rgba(82, 72, 58, ${(0.05 + rnd() * 0.12).toFixed(2)})`;
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 2 + rnd() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Woven Blue-White Creased Poly-Tarpaulin Sheet Texture (`নীল ত্রিপল`) for street fruit vendors
 */
function makeTarpClothTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(5109);
  ctx.fillStyle = '#1d4c9c';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(10,22,48,0.16)';
    ctx.fillRect(0, y, S, 2);
  }
  for (let x = 0; x < S; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(10,22,48,0.14)';
    ctx.fillRect(x, 0, 2, S);
  }
  // Organic fold crease shadows
  for (let i = 0; i < 8; i++) {
    const fy = 24 + rnd() * (S - 48);
    ctx.strokeStyle = 'rgba(10, 20, 46, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(S, fy + (rnd() - 0.5) * 44); ctx.stroke();
  }
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, S - 8, S - 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


/**
 * Photorealistic Weathered Bangladeshi Compound Steel Double-Gate Texture (paneled sheet metal,
 * angle-iron framing rails, rivet seams, latch hardware & monsoon rust drip patina).
 */
function makeWeatheredSteelGateTex(baseHex = '#2c5b78', trimHex = '#1b3a4f', seedVal = 6103) {
  const W = 512, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);
  // Subtle brushed paint sheen & faded vertical sun weathering
  const sheen = ctx.createLinearGradient(0, 0, 0, H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.12)');
  sheen.addColorStop(0.5, 'rgba(0,0,0,0)');
  sheen.addColorStop(1, 'rgba(18,16,14,0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, W, H);

  // Two symmetric double-leaf steel panels with upper slatted grille bars & lower recessed embossed panels
  for (let leaf = 0; leaf < 2; leaf++) {
    const lx = leaf * (W * 0.5);
    const lw = W * 0.5;
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 14;
    ctx.strokeRect(lx + 10, 10, lw - 20, H - 20);
    // Mid horizontal rail
    ctx.fillStyle = trimHex;
    ctx.fillRect(lx + 12, H * 0.44, lw - 24, 16);
    // Upper recessed vertical security ribs
    for (let bx = lx + 30; bx < lx + lw - 22; bx += 28) {
      ctx.fillStyle = 'rgba(10, 18, 28, 0.36)';
      ctx.fillRect(bx, 24, 9, H * 0.44 - 30);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(bx + 9, 24, 3, H * 0.44 - 30);
    }
    // Lower embossed steel panel inset + diagonal X-brace rib
    ctx.strokeStyle = 'rgba(12, 20, 30, 0.42)';
    ctx.lineWidth = 6;
    ctx.strokeRect(lx + 26, H * 0.50, lw - 52, H * 0.42);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx + 30, H * 0.50 + 4, lw - 60, H * 0.42 - 8);
    // Weld rivets along outer frame
    ctx.fillStyle = 'rgba(225, 232, 240, 0.32)';
    for (let ry = 32; ry < H - 24; ry += 56) {
      ctx.beginPath(); ctx.arc(lx + 18, ry, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(lx + lw - 18, ry, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Center double-leaf gap seam + heavy iron slide-bolt latch
  ctx.fillStyle = 'rgba(8, 12, 18, 0.78)';
  ctx.fillRect(W * 0.5 - 3, 0, 6, H);
  ctx.fillStyle = '#334155';
  ctx.fillRect(W * 0.5 - 28, H * 0.46, 56, 14);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(W * 0.5 - 22, H * 0.46 + 4, 44, 5);
  // Realistic Khulna lower rust/mud splash patina & paint chips
  for (let i = 0; i < 420; i++) {
    const x = rnd() * W;
    const y = H * 0.74 + rnd() * (H * 0.26);
    ctx.fillStyle = rnd() > 0.4 ? `rgba(116, 56, 30, ${(0.08 + rnd() * 0.22).toFixed(2)})` : `rgba(42, 34, 28, ${(0.08 + rnd() * 0.18).toFixed(2)})`;
    ctx.fillRect(x, y, 3 + rnd() * 10, 3 + rnd() * 8);
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(12,16,22,0.06)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 4, 2 + rnd() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Photorealistic Galvanized WZPDCL / KCC Pole-Mounted Electric Meter & Junction Box Texture
 * (replaces bare grey cubes strapped to Khulna street corner utility poles!).
 */
function makeWzpdclMeterBoxTex() {
  const W = 256, H = 320;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(4407);
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(0, 0, W, H);
  // Subtle galvanized metal patina & rain streaks
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(0.5, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(35,28,22,0.28)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Outer cabinet door bezel & hinge seam
  ctx.strokeStyle = '#334155'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, W - 20, H - 20);
  // WZPDCL blue header band
  ctx.fillStyle = '#1e3a8a'; ctx.fillRect(22, 24, W - 44, 34);
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('WZPDCL · KHULNA', W * 0.5, 47);
  // Recessed glass kWh digital meter viewing window
  ctx.fillStyle = '#0f172a'; ctx.fillRect(46, 74, W - 92, 68);
  ctx.fillStyle = '#1e293b'; ctx.fillRect(54, 82, W - 108, 52);
  ctx.fillStyle = '#86efac'; ctx.font = 'bold 20px monospace';
  ctx.fillText('04829.6', W * 0.5, 114);
  // Yellow 440V High-Voltage Warning Triangle
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.moveTo(W * 0.5, 162); ctx.lineTo(W * 0.5 + 48, 242); ctx.lineTo(W * 0.5 - 48, 242); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#18181b'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#b91c1c'; ctx.font = '900 44px Arial, sans-serif';
  ctx.fillText('⚡', W * 0.5, 224);
  ctx.fillStyle = '#7f1d1d'; ctx.font = 'bold 18px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('বিপদজনক · ৪৪০ ভোল্ট', W * 0.5, 278);
  // Subtle monsoon rust specks along bottom edge
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(116,58,28,0.18)' : 'rgba(20,24,28,0.12)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Woven Bangladeshi Green HDPE Construction Safety Debris Mesh Netting Texture (`হাজী মহসিন মোড় নির্মাণাধীন ভবন`)
 */
function makeSafetyNetTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  // Fine knitted dark-emerald HDPE shade/debris mesh threads
  ctx.fillStyle = 'rgba(16, 108, 52, 0.72)';
  for (let y = 0; y < S; y += 6) ctx.fillRect(0, y, S, 2.5);
  for (let x = 0; x < S; x += 6) ctx.fillRect(x, 0, 2.5, S);
  // Subtle sun-faded vertical weave highlights
  ctx.fillStyle = 'rgba(52, 168, 92, 0.34)';
  for (let x = 3; x < S; x += 12) ctx.fillRect(x, 0, 1.5, S);
  // Heavy reinforced dark-green edge binding & vertical tie-strap bands
  ctx.fillStyle = 'rgba(10, 66, 34, 0.92)';
  ctx.fillRect(0, 0, S, 10);
  ctx.fillRect(0, S - 10, S, 10);
  ctx.fillRect(S * 0.5 - 4, 0, 8, S);
  // Brass/steel grommet eyelets along reinforcement seam
  ctx.fillStyle = '#cbd5e1';
  for (let gy = 28; gy < S - 20; gy += 48) {
    ctx.beginPath(); ctx.arc(S * 0.5, gy, 3.2, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Unplastered Weathered Grey/Buff Exposed-Brick Boundary Wall (`58 Babu Khan Rd` May 2024 Street View `step_20` & `step_32`)
 */
function makeWeatheredGreyBrickTex(seed = 58101) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(seed);
  // Dusty grey-tan lime-sand mortar bed
  ctx.fillStyle = '#8b857b';
  ctx.fillRect(0, 0, S, S);
  const rows = 16, cols = 8;
  const bh = S / rows, bw = S / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let k = -1; k <= cols; k++) {
      const bx = k * bw + off + 2.5;
      const by = r * bh + 2.2;
      const shade = 148 + Math.floor((rnd() - 0.5) * 34);
      const warm = Math.floor((rnd() - 0.35) * 18);
      ctx.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.6)}, ${shade - 8})`;
      ctx.fillRect(bx, by, bw - 5.0, bh - 4.4);
      // Subtle chipped edge & porous cement brick speckle
      ctx.fillStyle = `rgba(45, 42, 38, ${(0.08 + rnd() * 0.14).toFixed(2)})`;
      ctx.fillRect(bx, by + bh - 6.8, bw - 5.0, 2.4);
      if (rnd() > 0.65) {
        ctx.fillStyle = 'rgba(225, 220, 210, 0.16)';
        ctx.fillRect(bx + 3, by + 2, (bw - 10) * rnd(), 4);
      }
    }
  }
  // Authentic Khulna monsoon dampness & subtle moss streaks from top coping + splash grime near base
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0.0, 'rgba(38, 44, 34, 0.30)');
  g.addColorStop(0.22, 'rgba(48, 46, 40, 0.06)');
  g.addColorStop(0.75, 'rgba(42, 38, 32, 0.08)');
  g.addColorStop(1.0, 'rgba(36, 32, 26, 0.36)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(32, 38, 28, 0.09)' : 'rgba(220, 214, 202, 0.07)';
    ctx.fillRect(rnd() * S, rnd() * S, 3 + rnd() * 14, 2 + rnd() * 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.5, 1.0);
  tex.anisotropy = 8;
  return tex;
}

/**
 * M/S Asad LP Gas & Stove Shop Deep-Blue Long Fascia (`step_24_shot_1.png` directly opposite Azam Khan Commerce College Gate)
 */
function makeAsadLpGasFasciaTex() {
  const W = 1024, H = 160;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(58201);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#234a78');
  bg.addColorStop(0.55, '#2b588b');
  bg.addColorStop(1, '#1d3e66');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // Subtle galvanized metal top/bottom trim border
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  // Iconic white 2-burner gas stove panel on the left (`step_24_shot_1.png`)
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(16, 22, 118, H - 44);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 22, 118, H - 44);
  for (const bx of [47, 103]) {
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(bx, 68, 17, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#334155';
    ctx.beginPath(); ctx.arc(bx, 68, 7, 0, Math.PI * 2); ctx.fill();
    for (let a = 0; a < 4; a++) {
      const ang = a * Math.PI * 0.5 + 0.4;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(ang) * 9, 68 + Math.sin(ang) * 9);
      ctx.lineTo(bx + Math.cos(ang) * 20, 68 + Math.sin(ang) * 20);
      ctx.stroke();
    }
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(bx, 112, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Crisp Bengali lettering matching `step_24_shot_1.png`
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 42px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('সঠিক ওজন ও সাশ্রয়ী মূল্যে সব রকমের এল.পি গ্যাসসহ অত্যাধুনিক চুলার নির্ভরযোগ্য প্রতিষ্ঠান', 152, H * 0.5 + 2, W - 172);
  // Realistic Khulna weather fade & dust speckles
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.08)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 9, 2 + rnd() * 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * M/S Asad Upper Faded Light-Blue Signboard (`মেসার্স আছাদ এন্ড ব্রাদার্স · প্রতিষ্ঠাতা: মোঃ আনিছুর রহমান`, `step_24_shot_1.png`)
 */
function makeAsadUpperBoardTex() {
  const W = 768, H = 220;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(58202);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#8baec1');
  bg.addColorStop(0.6, '#a4c0cf');
  bg.addColorStop(1, '#94b2c2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#5c7c8e'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.fillStyle = '#47657a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('মেসার্স আছাদ এন্ড ব্রাদার্স', W * 0.5, 76, W - 40);
  ctx.font = 'bold 28px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillStyle = '#334e60';
  ctx.fillText('এল.পি গ্যাস, গ্যাসের চুলা ও হোম অ্যাপ্লায়েন্স ডিলার', W * 0.5, 134, W - 56);
  // Dark green-teal founder ribbon strip (`step_24_shot_1.png`)
  ctx.fillStyle = '#3d6e66';
  ctx.fillRect(140, 162, W - 280, 42);
  ctx.fillStyle = '#e2f1ed';
  ctx.font = 'bold 26px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('প্রতিষ্ঠাতা : মোঃ আনিছুর রহমান', W * 0.5, 183, W - 300);
  for (let i = 0; i < 360; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(30,45,55,0.06)';
    ctx.fillRect(rnd() * W, rnd() * H, 3 + rnd() * 14, 2 + rnd() * 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Vibrant Red & Gold Maggi Corner Fascia Banner (`step_34_shot_1.png` North Corner of M/S Asad Shop)
 */
function makeMaggiCornerBannerTex() {
  const W = 512, H = 128;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#b91c1c');
  g.addColorStop(0.55, '#dc2626');
  g.addColorStop(1, '#991b1b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, W - 8, H - 8);
  // Yellow Maggi emblem badge left
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.ellipse(76, H * 0.5, 52, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#b91c1c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '900 32px Arial, sans-serif';
  ctx.fillText('Maggi', 76, H * 0.5 + 2);
  // Bold Bengali slogan right
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'left';
  ctx.font = '900 44px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('স্বাদের মাজায় একসাথে ম্যাগী', 148, H * 0.5 + 3, W - 166);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 Authentic Commerce College Road Coaching & Alumni Banners (`UCC`, `HSC Final`, `UNIQUE`, `BCS অদিতি`, `প্রাক্তন ছাত্র সমিতি`)
 */
function makeUccCoachingBoardTex(variant = 'ucc_main') {
  const W = variant === 'ucc_kiosk_strip' ? 1024 : 768;
  const H = variant === 'ucc_kiosk_strip' ? 160 : (variant === 'alumni_reunion' ? 320 : 220);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(58300 + variant.length * 17);
  ctx.textBaseline = 'middle';

  if (variant === 'ucc_main') {
    // Maroon/slate UCC main signboard + yellow right strip (`গুচ্ছ ভর্তি কোচিং`, `step_26_shot_1.png`)
    ctx.fillStyle = '#3b242c';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, 0, W * 0.74, 42);
    ctx.fillStyle = '#fef08a'; ctx.textAlign = 'center'; ctx.font = 'bold 26px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('বিশ্ববিদ্যালয় ভর্তির সেরা ও নির্ভরযোগ্য কোচিং', W * 0.37, 22, W * 0.70);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 102px Arial, sans-serif';
    ctx.fillText('UCC', W * 0.37, 108);
    ctx.fillStyle = '#cbd5e1'; ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('UNIVERSITY COACHING CENTER', W * 0.37, 162);
    ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 178, W * 0.74, 42);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 26px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('খুলনা শাখা : 01921-381881', W * 0.37, 199, W * 0.70);
    // Right yellow panel: গুচ্ছ ভর্তি কোচিং
    ctx.fillStyle = '#facc15';
    ctx.fillRect(W * 0.74, 0, W * 0.26, H);
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 6; ctx.strokeRect(W * 0.74 + 3, 3, W * 0.26 - 6, H - 6);
    ctx.fillStyle = '#7f1d1d'; ctx.font = '900 42px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('গুচ্ছ', W * 0.87, 56);
    ctx.fillStyle = '#0f172a'; ctx.font = '900 34px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('ভর্তি', W * 0.87, 114);
    ctx.fillText('কোচিং', W * 0.87, 166);
  } else if (variant === 'ucc_hsc_lintel') {
    // Lower lintel strip (`HSC Final | UCC | একাদশ ও দ্বাদশ শ্রেণির English Batch / বাংলা / হিসাববিজ্ঞান`)
    ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, W * 0.34, H);
    ctx.fillStyle = '#111827'; ctx.textAlign = 'center';
    ctx.font = '900 52px Arial, sans-serif'; ctx.fillText('HSC Final', W * 0.17, 78, W * 0.31);
    ctx.font = 'bold 28px Arial, sans-serif'; ctx.fillText('(Exam & Solve Class)', W * 0.17, 152, W * 0.31);
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(W * 0.34, 0, W * 0.22, H);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 68px Arial, sans-serif'; ctx.fillText('UCC', W * 0.45, 92);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 22px Arial, sans-serif'; ctx.fillText('01921-381881', W * 0.45, 162);
    ctx.fillStyle = '#4c1d24'; ctx.fillRect(W * 0.56, 0, W * 0.44, H);
    ctx.fillStyle = '#fef08a'; ctx.font = 'bold 30px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('একাদশ ও দ্বাদশ শ্রেণির', W * 0.78, 52, W * 0.40);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('English Batch · বাংলা', W * 0.78, 112, W * 0.40);
    ctx.fillStyle = '#bae6fd'; ctx.font = 'bold 28px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('হিসাববিজ্ঞান · অর্থনীতি · পদার্থ', W * 0.78, 168, W * 0.40);
  } else if (variant === 'unique_med') {
    // White & maroon UNIQUE Medical & Dental Admission Care (`step_26_shot_1.png`)
    ctx.fillStyle = '#f1f5f9'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#991b1b'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
    ctx.fillStyle = '#991b1b'; ctx.fillRect(14, 18, W * 0.42, 128);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.font = '900 64px Arial, sans-serif';
    ctx.fillText('UNIQUE', W * 0.225, 82, W * 0.38);
    ctx.fillStyle = '#1e293b'; ctx.textAlign = 'left'; ctx.font = '900 44px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('মেডিকেল ও ডেন্টাল', W * 0.46, 62, W * 0.51);
    ctx.fillStyle = '#991b1b'; ctx.font = 'bold 38px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('এডমিশন কেয়ার', W * 0.46, 120, W * 0.51);
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(0, 164, W, 56);
    ctx.fillStyle = '#fef08a'; ctx.textAlign = 'center'; ctx.font = 'bold 30px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('খুলনা শাখা · কমার্স কলেজের বিপরীতে · 01711-004821', W * 0.5, 192, W - 32);
  } else if (variant === 'ucc_kiosk_strip') {
    // Repeated yellow/red/white UCC fascia on bamboo roadside kiosk (`step_32_shot_1.png`)
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = '#b91c1c'; ctx.fillRect(0, H - 24, W, 24);
    for (let k = 0; k < 4; k++) {
      const cxK = (k + 0.5) * (W / 4);
      ctx.fillStyle = k % 2 === 0 ? '#dc2626' : '#b91c1c';
      ctx.textAlign = 'center'; ctx.font = '900 94px Arial, sans-serif';
      ctx.fillText('UCC', cxK, H * 0.5 + 2);
      if (k > 0) {
        ctx.fillStyle = '#cbd5e1'; ctx.fillRect(k * (W / 4) - 2, 24, 4, H - 48);
      }
    }
  } else if (variant === 'bcs_oditi') {
    // White & green BCS Oditi banner inside south campus shed (`step_32_shot_1.png`)
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#15803d'; ctx.fillRect(0, 0, W, 22);
    ctx.fillRect(0, H - 22, W, 22);
    ctx.fillStyle = '#dc2626'; ctx.textAlign = 'center';
    ctx.font = '900 72px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('BCS অদিতি', W * 0.36, 98, W * 0.64);
    ctx.fillStyle = '#14532d'; ctx.font = 'bold 34px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('বিসিএস · ব্যাংক · চাকুরি প্রস্তুতি', W * 0.68, 102, W * 0.52);
    ctx.fillStyle = '#1e3a8a'; ctx.font = 'bold 30px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('খুলনা শাখা · বাবু খান রোড, কমার্স কলেজ সংলগ্ন', W * 0.5, 166, W - 40);
  } else if (variant === 'alumni_reunion') {
    // Cream-white Alumni Association Reunion Banner north of Main Gate (`step_20` & `step_42`)
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#065f46'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = '#065f46'; ctx.fillRect(14, 14, W - 28, 68);
    ctx.fillStyle = '#fde047'; ctx.textAlign = 'center';
    ctx.font = '900 44px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('প্রাক্তন ছাত্র সমিতি', W * 0.5, 48);
    ctx.fillStyle = '#0f172a'; ctx.font = 'bold 34px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('আজম খান সরকারী কমার্স কলেজ, খুলনা', W * 0.5, 122, W - 48);
    ctx.fillStyle = '#16a34a'; ctx.font = '900 64px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('পুনর্মিলনী ও সুবর্ণজয়ন্তী', W * 0.5, 206, W - 56);
    ctx.fillStyle = '#b91c1c'; ctx.font = 'bold 28px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('স্থাপিত : ১৯৫৩ খ্রিঃ  ·  ঐতিহ্য ও গৌরবের সাত দশক', W * 0.5, 276, W - 48);
  }
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.07)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 10, 2 + rnd() * 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 60 Babu Khan Rd Wide White & Blue Clinic Signboard (`ডায়াবেটিক এন্ড থাইরয়েড সেন্টার · ৬০, বাবু খান রোড`, `step_40_shot_1.png`)
 */
function make60BabuKhanThyroidBoardTex() {
  const W = 1024, H = 280;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(58401);
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#1e3a8a'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
  // Top header title
  ctx.fillStyle = '#0f2757';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 56px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('ডায়াবেটিক এন্ড থাইরয়েড সেন্টার', W * 0.5, 48, W - 48);
  // 6 specialist doctor info columns (`step_40_shot_1.png`)
  const docs = [
    ['ডায়াবেটিস ও হরমোন', 'ডাঃ হুমায়ুন কবির', 'এমবিবিএস, এমডি'],
    ['মেডিসিন বিশেষজ্ঞ', 'ডাঃ অলোক কুমার মণ্ডল', 'এমবিবিএস, এফসিপিএস'],
    ['হৃদরোগ বিশেষজ্ঞ', 'ডাঃ দেবাশীষ রায়', 'এমবিবিএস, ডি-কার্ড'],
    ['মেডিসিন ও বক্ষব্যাধি', 'ডাঃ নেয়াজ মোর্শেদ', 'খুলনা মেডিকেল কলেজ'],
    ['প্রসূতি ও গাইনী', 'ডাঃ ফাতেমা জোহরা', 'খুলনা সদর হাসপাতাল'],
    ['প্রসূতি ও গাইনী', 'ডাঃ আফরোজা আক্তার', 'এমবিবিএস, বিসিএস'],
  ];
  const colW = (W - 32) / docs.length;
  for (let i = 0; i < docs.length; i++) {
    const x0 = 16 + i * colW;
    ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 3, 88, colW - 6, 126);
    ctx.fillStyle = '#1e40af';
    ctx.fillRect(x0 + 6, 136, colW - 12, 32);
    ctx.fillStyle = '#7f1d1d'; ctx.font = 'bold 16px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText(docs[i][0], x0 + colW * 0.5, 112, colW - 16);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 17px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText(docs[i][1], x0 + colW * 0.5, 152, colW - 16);
    ctx.fillStyle = '#334155'; ctx.font = '15px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText(docs[i][2], x0 + colW * 0.5, 192, colW - 16);
  }
  // Royal-blue bottom address & hotline strip
  ctx.fillStyle = '#17386b';
  ctx.fillRect(0, 224, W, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('৬০, বাবু খান রোড, কমার্স কলেজের সামনে  ·  মোবাইল: ০১৭১৭-১৯৭৫৬৭, ০১৭১১-১৫৩৫১৫', W * 0.5, 252, W - 36);
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(20,30,45,0.06)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 8, 2 + rnd() * 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 60 Babu Khan Rd Hand-Painted Compound Wall Murals (`UCC`, `কমার্স গ্যালারী`, `HSC MEDICAL ADMISSION`, `step_40_shot_1.png`)
 */
function make60BabuKhanWallMuralTex(variant = 'ucc_mural') {
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(58500 + variant.length * 29);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (variant === 'ucc_mural') {
    ctx.fillStyle = '#e6c52e'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, W, 42);
    ctx.fillRect(0, H - 56, W, 56);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('বিশ্ববিদ্যালয় ভর্তির সেরা কোচিং', W * 0.5, 22, W - 24);
    ctx.lineWidth = 10; ctx.strokeStyle = '#ffffff';
    ctx.font = '900 124px Arial, sans-serif';
    ctx.strokeText('UCC', W * 0.5, 114);
    ctx.fillStyle = '#dc2626';
    ctx.fillText('UCC', W * 0.5, 114);
    ctx.fillStyle = '#14532d'; ctx.font = 'bold 22px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('খুলনা শাখা: কমার্স কলেজের সামনে 01921-381881', W * 0.5, 182, W - 20);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 20px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('দৌলতপুর শাখা: বি এল কলেজ রোড · 01712-888394', W * 0.5, 228, W - 24);
  } else if (variant === 'commerce_gallery') {
    ctx.fillStyle = '#e8c732'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#18181b'; ctx.fillRect(0, 0, W, 38);
    ctx.fillRect(0, H - 46, W, 46);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 22px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('ব্যবসায় শিক্ষা শাখার নির্ভরযোগ্য প্রতিষ্ঠান', W * 0.5, 20, W - 20);
    ctx.lineWidth = 6; ctx.strokeStyle = '#ffffff';
    ctx.font = '900 78px "Noto Sans Bengali", Arial, sans-serif';
    ctx.strokeText('কমার্স', W * 0.5, 86);
    ctx.fillStyle = '#dc2626'; ctx.fillText('কমার্স', W * 0.5, 86);
    ctx.font = '900 56px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillStyle = '#15803d'; ctx.fillText('গ্যালারী', W * 0.68, 146);
    ctx.fillStyle = '#1e3a8a'; ctx.fillRect(28, 122, 174, 46);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 24px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('একাদশ - দ্বাদশ', 115, 145);
    ctx.fillStyle = '#b91c1c'; ctx.font = '900 28px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('● একাদশ - দ্বাদশ ব্যাচে ভর্তি চলছে', W * 0.5, 190, W - 28);
    ctx.fillStyle = '#fde047'; ctx.font = '900 32px Arial, sans-serif';
    ctx.fillText('01685-665838', W * 0.5, 234);
  } else {
    // Weathered light-blue medical/print wall lettering (`step_40_shot_1.png`)
    ctx.fillStyle = '#9bb3bf'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#0f2757'; ctx.font = '900 40px Arial, sans-serif';
    ctx.fillText('HSC 1st & 2nd Yr', W * 0.36, 56, W * 0.62);
    ctx.font = '900 36px Arial, sans-serif';
    ctx.fillText('MEDICAL', W * 0.36, 112, W * 0.62);
    ctx.fillText('ADMISSION', W * 0.36, 156, W * 0.62);
    ctx.fillStyle = '#1e293b'; ctx.font = 'bold 26px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('ব্যাচে ভর্তি চলছে', W * 0.36, 210);
    // Right black strip: ই-মেইল / প্রিন্ট / ফটোস্ট্যাট
    ctx.fillStyle = '#18181b'; ctx.fillRect(W * 0.72, 0, W * 0.28, H);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 26px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('ই-মেইল', W * 0.86, 52);
    ctx.fillText('প্রিন্ট', W * 0.86, 112);
    ctx.fillText('ফটোস্ট্যাট', W * 0.86, 174);
    ctx.fillStyle = '#fde047'; ctx.font = 'bold 20px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText('কম্পোজ', W * 0.86, 224);
  }
  // Authentic Khulna flaking wall-plaster patina, peeled grey cement patches, rain drip streaks & road dust (`step_40_shot_1.png`!)
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(28,34,24,0.28)');
  g.addColorStop(0.18, 'rgba(28,32,26,0.06)');
  g.addColorStop(0.60, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(42,36,28,0.52)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Subtle vertical rainwater stain streaks down from concrete coping
  for (let s = 0; s < 28; s++) {
    const sx = rnd() * W;
    const sh = 35 + rnd() * 145;
    ctx.fillStyle = `rgba(38, 42, 34, ${(0.06 + rnd() * 0.11).toFixed(2)})`;
    ctx.fillRect(sx, 0, 2 + rnd() * 7, sh);
  }
  // Organic peeled-paint grey mortar islands (just like the real UCC mural flaking plaster in `step_40_shot_1.png`!)
  for (let p = 0; p < 16; p++) {
    const px = 18 + rnd() * (W - 36);
    const py = 26 + rnd() * (H - 52);
    const pr = 6 + rnd() * 18;
    ctx.fillStyle = `rgba(142, 138, 128, ${(0.28 + rnd() * 0.30).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * (0.8 + rnd() * 0.8), pr * 0.55, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 620; i++) {
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(138, 134, 126, 0.24)' : 'rgba(28, 26, 22, 0.16)';
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 11, 2 + rnd() * 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Authentic Blue-and-White Patterned Ceramic Tile Counter Front (`step_26_shot_1.png` Roadside Tea/Snack Stall opposite Commerce College!)
 */
function makeBlueWhitePatternTileTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, S, S);
  const step = 32;
  for (let y = 0; y < S; y += step) {
    for (let x = 0; x < S; x += step) {
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, step, step);
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.moveTo(x + step * 0.5, y + 3);
      ctx.lineTo(x + step - 3, y + step * 0.5);
      ctx.lineTo(x + step * 0.5, y + step - 3);
      ctx.lineTo(x + 3, y + step * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(x + step * 0.5, y + step * 0.5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.arc(x + step * 0.5, y + step * 0.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.0, 2.0);
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 Google Satellite Blue Outdoor Hardcourt (`step_4_shot_1.png` North edge of Azam Khan Commerce College field!)
 */
function makeBlueHardcourtTex() {
  const W = 1024, H = 640;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seeded(58601);
  // Concrete apron border
  ctx.fillStyle = '#aeb6bf'; ctx.fillRect(0, 0, W, H);
  // Painted slate-cobalt blue sports court surface (`step_4_shot_1.png`)
  ctx.fillStyle = '#3b6ea5'; ctx.fillRect(48, 42, W - 96, H - 84);
  ctx.fillStyle = '#2d5a8a'; ctx.fillRect(104, 88, W - 208, H - 176);
  // Crisp weathered white court lines (badminton/volleyball/multi-sport lines)
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)'; ctx.lineWidth = 8;
  ctx.strokeRect(104, 88, W - 208, H - 176);
  ctx.beginPath(); ctx.moveTo(W * 0.5, 88); ctx.lineTo(W * 0.5, H - 88); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(104, 130); ctx.lineTo(W - 104, 130);
  ctx.moveTo(104, H - 130); ctx.lineTo(W - 104, H - 130);
  ctx.moveTo(W * 0.34, 88); ctx.lineTo(W * 0.34, H - 88);
  ctx.moveTo(W * 0.66, 88); ctx.lineTo(W * 0.66, H - 88);
  ctx.moveTo(104, H * 0.5); ctx.lineTo(W * 0.34, H * 0.5);
  ctx.moveTo(W * 0.66, H * 0.5); ctx.lineTo(W - 104, H * 0.5);
  ctx.stroke();
  // Realistic shoe scuffs, rain stains & sun-faded chalk texture
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(18,32,48,0.07)';
    ctx.fillRect(rnd() * W, rnd() * H, 4 + rnd() * 18, 3 + rnd() * 12);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 `আযম খান কমার্স কলেজ জামে মসজিদ` Glazed Terracotta-Brick Ceramic Wall Tile (`step_34_shot_1.png`!)
 */
function makeMosqueTerracottaTileTex() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(58602);
  ctx.fillStyle = '#ede3d5'; ctx.fillRect(0, 0, S, S);
  const rows = 20, cols = 10;
  const bh = S / rows, bw = S / cols;
  const palette = ['#d68b5a', '#c97646', '#e0a274', '#be693c', '#cf8150'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let k = -1; k <= cols; k++) {
      ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
      ctx.fillRect(k * bw + off + 2.2, r * bh + 2.0, bw - 4.4, bh - 4.0);
      ctx.fillStyle = 'rgba(255,245,235,0.16)';
      ctx.fillRect(k * bw + off + 2.2, r * bh + 2.0, bw - 4.4, 3.0);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 Photoreal High-Detail Glazed Islamic Minaret Ceramic Tile Mural on Mosque 2F Piers (`step_34_shot_1.png`!)
 */
function makeMosqueMinaretPlaqueTex() {
  const W = 384, H = 768;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // Crisp white ceramic outer border + turquoise-gold arabesque inner border
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#0f766e'; ctx.lineWidth = 10; ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.strokeStyle = '#d97706'; ctx.lineWidth = 4; ctx.strokeRect(30, 30, W - 60, H - 60);
  // Deep azure-to-cerulean glazed sky gradient with soft painted clouds
  const sky = ctx.createLinearGradient(0, 36, 0, H - 36);
  sky.addColorStop(0, '#0284c7'); sky.addColorStop(0.55, '#38bdf8'); sky.addColorStop(0.85, '#bae6fd'); sky.addColorStop(1, '#e0f2fe');
  ctx.fillStyle = sky; ctx.fillRect(34, 34, W - 68, H - 68);
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.ellipse(120, 180, 68, 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(275, 250, 74, 24, 0, 0, Math.PI * 2); ctx.fill();
  // Golden sunburst glow behind crescent finial
  const sunG = ctx.createRadialGradient(192, 118, 12, 192, 118, 115);
  sunG.addColorStop(0, 'rgba(254,240,138,0.65)'); sunG.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = sunG; ctx.fillRect(34, 34, W - 68, 240);
  // Base Mosque Arch Hall silhouette & carved emerald-gold octagonal minaret shaft
  ctx.fillStyle = '#134e4a'; ctx.fillRect(46, 590, W - 92, 144);
  ctx.fillStyle = '#0f766e'; ctx.fillRect(118, 412, 148, 322);
  // Vertical stone-fluting ribs on lower shaft
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let fx = 132; fx <= 246; fx += 24) ctx.fillRect(fx, 420, 8, 308);
  // Lower gallery muqarnas balcony (amber & gold band + scalloped balusters)
  ctx.fillStyle = '#b45309'; ctx.fillRect(94, 386, 196, 32);
  ctx.fillStyle = '#fbbf24'; ctx.fillRect(88, 376, 208, 14);
  ctx.fillStyle = '#fef3c7';
  for (let gx = 98; gx <= 276; gx += 18) ctx.fillRect(gx, 390, 8, 20);
  // Upper lantern tier (rich ochre-gold with arched window cutouts)
  ctx.fillStyle = '#d97706'; ctx.fillRect(134, 242, 116, 134);
  ctx.fillStyle = '#064e3b';
  for (const ax of [158, 192, 226]) {
    ctx.beginPath(); ctx.arc(ax, 294, 13, Math.PI, 0); ctx.lineTo(ax + 13, 342); ctx.lineTo(ax - 13, 342); ctx.closePath(); ctx.fill();
  }
  // Upper gallery balcony (emerald-teal & gold)
  ctx.fillStyle = '#0d9488'; ctx.fillRect(112, 218, 160, 26);
  ctx.fillStyle = '#fde047'; ctx.fillRect(106, 208, 172, 12);
  // Ribbed Golden Onion/Pointed Dome + Brass Crescent Finial (`হেলাল`)
  const domeG = ctx.createLinearGradient(132, 110, 252, 210);
  domeG.addColorStop(0, '#fef08a'); domeG.addColorStop(0.45, '#f59e0b'); domeG.addColorStop(1, '#b45309');
  ctx.fillStyle = domeG;
  ctx.beginPath();
  ctx.moveTo(132, 208); ctx.quadraticCurveTo(126, 142, 192, 92); ctx.quadraticCurveTo(258, 142, 252, 208);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fde047'; ctx.fillRect(189, 54, 6, 42);
  ctx.beginPath(); ctx.arc(192, 54, 15, 0.35, Math.PI * 1.85); ctx.lineWidth = 5; ctx.strokeStyle = '#fef08a'; ctx.stroke();
  // Main pointed Islamic portal arch at bottom of minaret
  ctx.fillStyle = '#042f2e';
  ctx.beginPath(); ctx.moveTo(156, 734); ctx.lineTo(156, 560); ctx.quadraticCurveTo(192, 505, 228, 560); ctx.lineTo(228, 734); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.stroke();
  // Authentic Ceramic Tile Grout Grid Overlay + Subtle Gloss Highlight Band!
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2;
  for (let gy = 96; gy < H - 40; gy += 96) { ctx.beginPath(); ctx.moveTo(34, gy); ctx.lineTo(W - 34, gy); ctx.stroke(); }
  for (let gx = 128; gx < W - 40; gx += 128) { ctx.beginPath(); ctx.moveTo(gx, 34); ctx.lineTo(gx, H - 34); ctx.stroke(); }
  const sheen = ctx.createLinearGradient(0, 0, W, H * 0.7);
  sheen.addColorStop(0, 'rgba(255,255,255,0.16)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0)'); sheen.addColorStop(1, 'rgba(0,0,0,0.08)');
  ctx.fillStyle = sheen; ctx.fillRect(0, 0, W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 Bengali Ornate Diamond-and-Ogee Wrought-Iron Window Grille for Mosque 2F (`step_34_shot_1.png`!)
 */
function makeMosqueOrnamentalGrilleTex() {
  const S = 256;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.strokeStyle = '#dde3ea';
  // Primary outer frame + vertical mullions
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, S - 8, S - 8);
  ctx.lineWidth = 5;
  for (const x of [64, 128, 192]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke(); }
  for (const y of [64, 128, 192]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke(); }
  // Ornamental diamond & curved arch scrollwork inside every cell (`step_34_shot_1.png`!)
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#e5e9ef';
  for (let cy = 32; cy < S; cy += 64) {
    for (let cx = 32; cx < S; cx += 64) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 26); ctx.lineTo(cx + 24, cy); ctx.lineTo(cx, cy + 26); ctx.lineTo(cx - 24, cy);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

/**
 * Authentic Khulna Weathered Lime-Plaster Gatepost with Damp Streaking & Exposed Brick Flecks (`step_34_shot_1.png`!)
 */
function makeWeatheredMosquePostTex() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(58701);
  ctx.fillStyle = '#d3cbb8'; ctx.fillRect(0, 0, S, S);
  // Natural aged Khulna lime-plaster mottling (zero polka-dots!)
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(138,134,124,0.09)' : 'rgba(235,229,214,0.12)';
    ctx.beginPath(); ctx.arc(rnd() * S, rnd() * S, 18 + rnd() * 52, 0, Math.PI * 2); ctx.fill();
  }
  // Soft vertical monsoon rain & humidity streaks from rounded cap
  for (let i = 0; i < 75; i++) {
    const sx = rnd() * S;
    const len = 70 + rnd() * 320;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, 'rgba(82,84,78,0.16)'); g.addColorStop(1, 'rgba(82,84,78,0)');
    ctx.fillStyle = g; ctx.fillRect(sx, 0, 2 + rnd() * 8, len);
  }
  // Gentle realistic earthy dust & moisture shading along lower base (no harsh black band!)
  const damp = ctx.createLinearGradient(0, 360, 0, S);
  damp.addColorStop(0, 'rgba(88,86,78,0)'); damp.addColorStop(0.65, 'rgba(84,82,74,0.16)'); damp.addColorStop(1, 'rgba(72,70,62,0.32)');
  ctx.fillStyle = damp; ctx.fillRect(0, 360, S, S - 360);
  // Fine horizontal & vertical hairline plaster age cracks
  ctx.strokeStyle = 'rgba(92,88,80,0.18)'; ctx.lineWidth = 1.4;
  for (let k = 0; k < 14; k++) {
    let x = rnd() * S, y = rnd() * S;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) { x += (rnd() - 0.5) * 28; y += 10 + rnd() * 24; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Troweled Weathered Concrete Mosque Entry Sahn Texture (`step_34_shot_1.png`!)
 */
function makeMosqueSahnTex() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(58702);
  ctx.fillStyle = '#aeb5bc'; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rnd() > 0.48 ? 'rgba(72,82,92,0.10)' : 'rgba(222,226,230,0.12)';
    ctx.beginPath(); ctx.ellipse(rnd() * S, rnd() * S, 16 + rnd() * 58, 12 + rnd() * 44, rnd() * 3.14, 0, Math.PI * 2); ctx.fill();
  }
  // Subtle damp footpath darkening toward the central entry doorway
  const pathG = ctx.createRadialGradient(S * 0.5, S * 0.55, 24, S * 0.5, S * 0.55, S * 0.42);
  pathG.addColorStop(0, 'rgba(66,76,88,0.22)'); pathG.addColorStop(1, 'rgba(66,76,88,0)');
  ctx.fillStyle = pathG; ctx.fillRect(0, 0, S, S);
  // Subtle troweled concrete hairline joints
  ctx.strokeStyle = 'rgba(58,64,70,0.26)'; ctx.lineWidth = 2;
  for (const pos of [170, 340]) {
    ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, S); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(S, pos); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1:1 Deep Terracotta-Red Ceramic Paver Tile Texture for Shaheed Minar Steps & Forecourt (`step_28_shot_1.png`!)
 */
function makeShaheedBrickTileTex() {
  const S = 512;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(58703);
  ctx.fillStyle = '#5c2a2a'; ctx.fillRect(0, 0, S, S);
  const cols = 8, rows = 8;
  const tw = S / cols, th = S / rows;
  const shades = ['#8d3d3d', '#823636', '#964544', '#7b3233', '#8a3c3c'];
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      ctx.fillStyle = shades[Math.floor(rnd() * shades.length)];
      ctx.fillRect(k * tw + 2.2, r * th + 2.2, tw - 4.4, th - 4.4);
      ctx.fillStyle = 'rgba(255,220,210,0.08)';
      ctx.fillRect(k * tw + 2.2, r * th + 2.2, tw - 4.4, 3.5);
    }
  }
  // Subtle outdoor dust & footstep patina
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(215,195,180,0.06)' : 'rgba(32,14,14,0.07)';
    ctx.fillRect(rnd() * S, rnd() * S, 8 + rnd() * 26, 6 + rnd() * 22);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Subtle Faded White Chalk Football Pitch Markings for Central College Sports Field
 */
function makeCampusFieldChalkTex() {
  const W = 1024, H = 576;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  // Soft continuous worn chalk football lines (no dashed crosswalk artifacts!)
  ctx.strokeStyle = 'rgba(244, 248, 238, 0.24)';
  ctx.lineWidth = 4.5;
  ctx.strokeRect(42, 38, W - 84, H - 76);
  ctx.beginPath(); ctx.moveTo(W * 0.5, 38); ctx.lineTo(W * 0.5, H - 38); ctx.stroke();
  ctx.beginPath(); ctx.arc(W * 0.5, H * 0.5, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(42, H * 0.5 - 122, 148, 244);
  ctx.strokeRect(W - 42 - 148, H * 0.5 - 122, 148, 244);
  // Subtle natural grass wear breaks along chalk lines
  const rnd = seeded(58709);
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.45})`;
    ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, 10 + rnd() * 28, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Classic Stitched Black-and-White Leather Football (`ফুটবল`) Texture
 */
function makeClassicFootballTex() {
  const W = 256, H = 128;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f1f5f9'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
  ctx.fillStyle = '#181c22';
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const cx = (col + (row % 2) * 0.5) * (W / 6);
      const cy = (row + 0.5) * (H / 4);
      ctx.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 - Math.PI * 0.5;
        const px = cx + Math.cos(a) * 11, py = cy + Math.sin(a) * 11;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft Organic Rainwater & Leaf Dampness Decal for Poured Concrete Forecourts
 */
function makeCourtyardStainTex() {
  const S = 256;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(58704);
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 10, S * 0.5, S * 0.5, S * 0.48);
  g.addColorStop(0, 'rgba(62, 66, 60, 0.24)');
  g.addColorStop(0.55, 'rgba(72, 74, 68, 0.12)');
  g.addColorStop(1, 'rgba(72, 74, 68, 0.0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 120; i++) {
    const rx = rnd() * S, ry = rnd() * S;
    if (Math.hypot(rx - S * 0.5, ry - S * 0.5) < S * 0.42) {
      ctx.fillStyle = 'rgba(54, 58, 52, 0.09)';
      ctx.beginPath(); ctx.arc(rx, ry, 2 + rnd() * 9, 0, Math.PI * 2); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1:1 Yellow `যুব রেড ক্রিসেন্ট · আযম খান সরকারি কমার্স কলেজ ইউনিট` Signboard (`step_57_shot_2.png`!)
 */
function makeRedCrescentBannerTex() {
  const W = 512, H = 220;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, W - 8, H - 8);
  // White badge with crisp Red Crescent emblem left
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(76, 86, 44, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.arc(72, 86, 28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(84, 86, 22, 0, Math.PI * 2); ctx.fill();
  // Crisp Bengali header
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#b91c1c'; ctx.font = '900 50px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('যুব রেড ক্রিসেন্ট', 310, 74, 348);
  ctx.fillStyle = '#111827'; ctx.font = 'bold 24px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('আযম খান সরকারি কমার্স কলেজ ইউনিট', 268, 146, W - 36);
  ctx.fillStyle = '#7f1d1d'; ctx.font = 'bold 22px "Noto Sans Bengali", Arial, sans-serif';
  ctx.fillText('খুলনা  ·  মানবতার সেবায় যুব শক্তি', 256, 186, W - 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 1:1 White & Pale-Pink Tiled Border for Rectangular North-Walkway Garden Beds (`step_57_shot_1.png`!)
 */
function makePinkWhiteGardenTileTex() {
  const S = 128;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#f4c7c3';
  for (let y = 0; y < S; y += 32) {
    for (let x = 0; x < S; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 2); ctx.lineTo(x + 30, y + 16);
      ctx.lineTo(x + 16, y + 30); ctx.lineTo(x + 2, y + 16);
      ctx.closePath(); ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Soft Radial Worn Dry-Earth / Sandy Sports-Field Pitch Patch (`step_20_shot_1.png`!)
 */
function makeCampusWornPitchTex() {
  const S = 256;
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seeded(58609);
  const g = ctx.createRadialGradient(S * 0.5, S * 0.5, 16, S * 0.5, S * 0.5, S * 0.48);
  g.addColorStop(0.0, 'rgba(168, 146, 98, 0.72)');
  g.addColorStop(0.55, 'rgba(154, 138, 86, 0.42)');
  g.addColorStop(1.0, 'rgba(130, 124, 74, 0.0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) {
    const rx = rnd() * S, ry = rnd() * S;
    if (Math.hypot(rx - S * 0.5, ry - S * 0.5) < S * 0.42) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(186,164,114,0.22)' : 'rgba(92,108,54,0.20)';
      ctx.fillRect(rx, ry, 3 + rnd() * 10, 3 + rnd() * 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCommerceCollegeDistrict(parent, m, _renderer = null) {
  const root = new THREE.Group();
  root.name = 'KhulnaLandmark_CommerceCollegeCharRasta';
  const staticG = new THREE.Group();
  const dynamicG = new THREE.Group();
  const liveG = new THREE.Group();
  liveG.name = 'CommerceCollege_LiveActors';
  // High / Ultra-4K Exclusive Micro-Detailing & Real-Time Dynamic PointLights (OFF on Low Smooth -> 0 extra triangles & 0 extra lights on laptops!)
  const highDetailG = new THREE.Group();
  highDetailG.name = 'CommerceCollege_HighUltra4KDetail';
  const ultraLightsG = new THREE.Group();
  ultraLightsG.name = 'CommerceCollege_UltraDynamicLights';
  const ultraPointLights = [];
  const ultraReflectiveMats = [];
  const campusButterflies = [];
  root.add(staticG, dynamicG, liveG, highDetailG, ultraLightsG);
  parent.add(root);

  const bank = createSatrastaKit(m);
  // Clone & tune district asphalt for balanced shaded sky-IBL sheen + world-space bitumen micro-roughness (keeps rich dark charcoal pitch!)
  {
    const baseAsph = bank.asphalt;
    const distAsph = baseAsph.clone();
    distAsph.color.setHex(0xbcc0c6);
    distAsph.roughness = 0.84;
    distAsph.envMapIntensity = 0.38;
    distAsph.userData = {
      ...baseAsph.userData,
      _baseEnvIntensity: 0.38,
      _origNormalMap: baseAsph.userData?._origNormalMap || distAsph.normalMap || null,
      _origRoughnessMap: baseAsph.userData?._origRoughnessMap || distAsph.roughnessMap || null,
    };
    if (distAsph.normalScale) distAsph.normalScale.set(0.72, 0.72);
    if (distAsph.map) distAsph.map.anisotropy = 16;
    if (distAsph.normalMap) distAsph.normalMap.anisotropy = 16;
    applyKhulnaAsphaltMicroShader(distAsph);
    bank.pbrMats.push(distAsph);
    bank.asphalt = distAsph;
    // Boost herringbone brick footpath & curb PBR calibration (authentic dusty sunlit Khulna reflectance — no candy saturation!)
    if (bank.footpath) {
      bank.footpath.color.setHex(0xd6d0c6);
      if (bank.footpath.normalScale) bank.footpath.normalScale.set(0.72, 0.72);
      if (bank.footpath.map) bank.footpath.map.anisotropy = 16;
      if (bank.footpath.normalMap) bank.footpath.normalMap.anisotropy = 16;
      bank.footpath.envMapIntensity = 0.62;
    }
    if (bank.curbBlackYellow) {
      bank.curbBlackYellow.color.setHex(0xd8d2c6);
      bank.curbBlackYellow.envMapIntensity = 0.56;
    }
    // Upgrade ALL district commercial plaster walls (`crispWhite`, `modernWhite`, `creamWall`, `garibSandWall`) across Babu Khan Rd,
    // Char Rasta & Upper Jessore Rd to our true 1024px 4-Channel PBR smooth weathered Khulna plaster (`_n`, `_r`, `_ao`)!
    {
      const mkShared4Ch = (url, isColor = true, isAO = false) => {
        const t = loadDistrictWebpTexture(url, isColor);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 16;
        if (isAO) t.channel = 0;
        return t;
      };
      const dPlastMap = mkShared4Ch('./assets/commerce_college/textures/khulna_smooth_plaster.webp', true);
      const dPlastN   = mkShared4Ch('./assets/commerce_college/textures/khulna_smooth_plaster_n.webp', false);
      const dPlastR   = mkShared4Ch('./assets/commerce_college/textures/khulna_smooth_plaster_r.webp', false);
      const dPlastAO  = mkShared4Ch('./assets/commerce_college/textures/khulna_smooth_plaster_ao.webp', false, true);
      for (const [mRef, tintHex] of [
        [bank.crispWhite,    0xd5cfc2],
        [bank.modernWhite,   0xded9ce],
        [bank.creamWall,     0xd2c8b4],
        [bank.garibSandWall, 0xbdb098],
      ]) {
        if (!mRef) continue;
        mRef.map = dPlastMap;
        mRef.normalMap = dPlastN;
        mRef.normalScale = new THREE.Vector2(0.28, 0.28);
        mRef.roughnessMap = dPlastR;
        mRef.aoMap = dPlastAO;
        mRef.aoMapIntensity = 0.72;
        mRef.color.setHex(tintHex);
        mRef.roughness = 1.0;
        mRef.envMapIntensity = 0.64;
        mRef.userData.uvScale = 3.6;
        mRef.userData._origNormalMap = dPlastN;
        mRef.userData._origRoughnessMap = dPlastR;
        mRef.userData._baseEnvIntensity = 0.64;
        applyKhulnaWallWeatheringShader(mRef);
        mRef.needsUpdate = true;
      }
      // World-space weathered thermoplastic Khulna road-paint micro-chipping & tire-wear shader (`final_step_23.png` centerline realism!)
      const patchWeatheredRoadLine = (lineMat, isYellow = false) => {
        if (!lineMat || lineMat.userData?._khRoadLinePatched) return;
        lineMat.userData._khRoadLinePatched = true;
        if (isYellow) lineMat.color.setHex(0xdcb43c);
        else lineMat.color.setHex(0xdad7ce);
        lineMat.roughness = 0.86;
        lineMat.envMapIntensity = 0.36;
        lineMat.userData._baseEnvIntensity = 0.36;
        const prevC = lineMat.onBeforeCompile;
        const prevK = typeof lineMat.customProgramCacheKey === 'function' ? lineMat.customProgramCacheKey() : '';
        lineMat.customProgramCacheKey = () => `${prevK ? `${prevK}_` : ''}kh-road-paint-wear-v1`;
        lineMat.onBeforeCompile = (shader, r) => {
          if (prevC) prevC(shader, r);
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vKhLineWPos;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKhLineWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vKhLineWPos;')
            .replace(
              '#include <color_fragment>',
              `#include <color_fragment>
              float _lpGrit = fract(sin(dot(floor(vKhLineWPos.xz * 22.0), vec2(127.1, 311.7))) * 43758.5453);
              float _lpWear = sin(vKhLineWPos.x * 0.42 + vKhLineWPos.z * 0.38) * cos(vKhLineWPos.x * 1.15 - vKhLineWPos.z * 0.92);
              float _chip = smoothstep(0.62, 0.96, _lpGrit) * smoothstep(-0.1, 0.7, _lpWear) * 0.34;
              vec3 _bitumenBleed = vec3(0.14, 0.15, 0.16);
              diffuseColor.rgb = mix(diffuseColor.rgb * (0.90 + _lpGrit * 0.14), _bitumenBleed, _chip);`,
            );
        };
        lineMat.needsUpdate = true;
        bank.pbrMats.push(lineMat);
      };
      patchWeatheredRoadLine(bank.roadLineYellow, true);
      patchWeatheredRoadLine(bank.roadLineWhite, false);
    }
  }
  // Upgrade local `bank.mezWindow` & `bank.mezWindowLit` so all multi-bay buildings & Shaheen Hotel / Young Boys Club
  // show deep dark-tinted sky-reflecting daytime glass (ZERO clipped white blowout!) + warm inhabited apartment glow at night!
  {
    const multiPaneGlassTex = makeFramedMultiPaneWindowTex();
    bank.mezWindow = new THREE.MeshPhysicalMaterial({
      map: multiPaneGlassTex, color: 0x9cb4c9, roughness: 0.14, metalness: 0.16, clearcoat: 0.52, clearcoatRoughness: 0.14, envMapIntensity: 0.72,
    });
    bank.mezWindowLit = new THREE.MeshPhysicalMaterial({
      map: multiPaneGlassTex, color: 0x9cb4c9, roughness: 0.14, metalness: 0.16, clearcoat: 0.52, clearcoatRoughness: 0.14, envMapIntensity: 0.72,
      emissive: 0xffd084, emissiveMap: makeNightApartmentGlowTex(true), emissiveIntensity: 0.0,
    });
    bank.emissiveList.push({ mat: bank.mezWindowLit, day: 0.0, night: 1.05 });
  }
  const tripoFoliage = createTripoFoliageBatcher(root, m.shaderUniforms);
  const TRIPO_IXORA_URL = './assets/kda_median_ixora_bush.glb';
  const TRIPO_HEDGE_URL = './assets/kda_median_green_hedge.glb';
  const TRIPO_ASHOK_URL = './assets/kda_median_ashok_tree.glb';
  const TRIPO_BAKUL_URL = './assets/satrasta_bakul_tree.glb';
  const TRIPO_KRISHNA_URL = './assets/krishnachura_tree.glb';
  const PIONEER_ARAUCARIA_URL = './assets/commerce_college/pioneer_araucaria_pine.glb';
  const KHULNA_COCONUT_PALM_URL = './assets/commerce_college/khulna_coconut_palm.glb';
  const KHULNA_LEANING_RAINTREE_URL = './assets/commerce_college/khulna_leaning_raintree.glb';
  const KHULNA_BOUGAINVILLEA_URL = './assets/commerce_college/khulna_bougainvillea_shrub.glb';
  const PIONEER_FOXTAIL_PALM_URL = './assets/commerce_college/pioneer_foxtail_palm.glb';
  const KHULNA_TERRACOTTA_POT_URL = './assets/commerce_college/khulna_terracotta_pot_plant.glb';
  const KHULNA_PLASTIC_STOOL_URL = './assets/commerce_college/khulna_plastic_stool.glb';
  const KHULNA_KCC_DUSTBIN_URL = './assets/commerce_college/khulna_kcc_dustbin.glb';
  const KHULNA_WATER_BUCKET_URL = './assets/commerce_college/khulna_water_bucket.glb';
  const KHULNA_TRAFFIC_CONE_URL = './assets/commerce_college/khulna_traffic_cone.glb';
  const KHULNA_CAMPUS_BENCH_URL = './assets/commerce_college/khulna_campus_bench.glb';
  const KHULNA_CLASSROOM_CHAIR_URL = './assets/commerce_college/khulna_classroom_chair.glb';

  // Custom District PBR Material Extensions
  const brickTex = makeCollegiateBrickTex(1953);
  const porticoBrickMat = new THREE.MeshPhysicalMaterial({
    map: brickTex, roughness: 0.62, metalness: 0.02, clearcoat: 0.12, envMapIntensity: 0.58,
  });
  attachDerivedPBRMaps(porticoBrickMat, brickTex, { strength: 2.35, roughBase: 0.62, normalScale: 0.78 });
  applyKhulnaWallWeatheringShader(porticoBrickMat);
  porticoBrickMat.userData._origNormalMap = porticoBrickMat.normalMap;
  porticoBrickMat.userData._origRoughnessMap = porticoBrickMat.roughnessMap;
  bank.pbrMats.push(porticoBrickMat);

  // 1K Photorealistic Seamless Tropical Durba Grass Lawn + World-Space Macro Variation Shader (zero neon/tiling!)
  const durbaTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_durba_grass.webp', true);
  durbaTex.wrapS = durbaTex.wrapT = THREE.RepeatWrapping;
  const durbaTurfMat = new THREE.MeshStandardMaterial({ map: durbaTex, roughness: 0.92, metalness: 0.0 });
  attachDerivedPBRMaps(durbaTurfMat, durbaTex, { strength: 1.95, roughBase: 0.92, normalScale: 0.72 });
  applyKhulnaGrassMacroShader(durbaTurfMat);
  durbaTurfMat.userData._origNormalMap = durbaTurfMat.normalMap;
  durbaTurfMat.userData._origRoughnessMap = durbaTurfMat.roughnessMap;
  bank.pbrMats.push(durbaTurfMat);

  // 1K Photorealistic Broom-Finished Weathered Poured Concrete Courtyard Slabs + Subtle Micro-Variation!
  const campusRoadTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_weathered_concrete.webp', true);
  campusRoadTex.wrapS = campusRoadTex.wrapT = THREE.RepeatWrapping;
  const campusRoadMat = new THREE.MeshStandardMaterial({ map: campusRoadTex, roughness: 0.84, metalness: 0.02 });
  attachDerivedPBRMaps(campusRoadMat, campusRoadTex, { strength: 1.85, roughBase: 0.84, normalScale: 0.68 });
  applyKhulnaAsphaltMicroShader(campusRoadMat);
  campusRoadMat.userData._origNormalMap = campusRoadMat.normalMap;
  campusRoadMat.userData._origRoughnessMap = campusRoadMat.roughnessMap;
  bank.pbrMats.push(campusRoadMat);

  const mosaicTex = makeTerrazzoMosaicTex(1979);
  const mosaicFloorMat = new THREE.MeshPhysicalMaterial({
    map: mosaicTex, roughness: 0.28, metalness: 0.04, clearcoat: 0.48,
  });

  const teakTex = makeWoodGrainTex('#7c431f', '#3d1c08', 1953);
  const teakWoodMat = new THREE.MeshPhysicalMaterial({
    map: teakTex, roughness: 0.40, metalness: 0.04, clearcoat: 0.42, clearcoatRoughness: 0.22,
  });
  attachDerivedPBRMaps(teakWoodMat, teakTex, { strength: 1.7, roughBase: 0.40, normalScale: 0.52 });
  teakWoodMat.userData._origNormalMap = teakWoodMat.normalMap;
  teakWoodMat.userData._origRoughnessMap = teakWoodMat.roughnessMap;
  bank.pbrMats.push(teakWoodMat);
  const lightWoodTex = makeWoodGrainTex('#c49058', '#855628', 1954);
  const lightWoodMat = new THREE.MeshPhysicalMaterial({
    map: lightWoodTex, roughness: 0.42, metalness: 0.04, clearcoat: 0.36,
  });

  const graniteMat = new THREE.MeshPhysicalMaterial({
    map: makeGraniteSpeckleTex(1966), roughness: 0.24, metalness: 0.14, clearcoat: 0.72,
  });
  const mosqueJaaliMat = new THREE.MeshStandardMaterial({ map: makeIslamicJaaliTex(), roughness: 0.46 });
  const prayerCarpetMat = new THREE.MeshStandardMaterial({ map: makePrayerCarpetTex(), roughness: 0.90 });
  prayerCarpetMat.map.repeat.set(4, 5);
  const mosqueDomeMat = new THREE.MeshPhysicalMaterial({ color: 0x0d7377, roughness: 0.22, metalness: 0.18, clearcoat: 0.75 });
  const chalkboardMat = new THREE.MeshStandardMaterial({ map: makeAccountingChalkboardTex(), roughness: 0.84 });
  const clockFaceMat = new THREE.MeshStandardMaterial({ map: makeAnalogClockTex(), roughness: 0.36 });
  const benchSteelMat = new THREE.MeshStandardMaterial({ color: 0x1b3b2b, roughness: 0.42, metalness: 0.68 });
  const ironFenceMat = new THREE.MeshStandardMaterial({ color: 0x18221e, roughness: 0.38, metalness: 0.76 });
  const classDadoMat = new THREE.MeshStandardMaterial({ color: 0x3b6978, roughness: 0.76 });
  const warmInteriorMat = new THREE.MeshStandardMaterial({ color: 0xf5f0e4, roughness: 0.80 });
  const colonialCreamMat = applyKhulnaWallWeatheringShader(bank.creamWall);
  applyKhulnaWallWeatheringShader(bank.crispWhite);
  applyKhulnaWallWeatheringShader(bank.modernWhite);

  // 4 Photorealistic 1K Storefront / Interior WebP Murals
  const makeBacklitMuralMat = (url, dayEm = 0.22, nightEm = 0.78) => {
    const tex = loadDistrictWebpTexture(url, true);
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xfff8e8, emissiveMap: tex, emissiveIntensity: dayEm, roughness: 0.44,
    });
    bank.emissiveList.push({ mat, day: dayEm, night: nightEm });
    return mat;
  };
  const bookDepotWallMat = makeBacklitMuralMat('./assets/commerce_college/textures/book_depot_interior.webp', 0.22, 0.76);
  const canteenCounterMat = makeBacklitMuralMat('./assets/commerce_college/textures/canteen_counter.webp', 0.26, 0.85);
  const pastryCafeMat = makeBacklitMuralMat('./assets/commerce_college/textures/pastry_cafe_interior.webp', 0.28, 0.88);
  const khulnaSweetshopMat = makeBacklitMuralMat('./assets/commerce_college/textures/khulna_sweetshop_display.webp', 0.30, 0.96);
  const chocoParkDisplayMat = makeBacklitMuralMat('./assets/commerce_college/textures/choco_park_display.webp', 0.30, 0.96);
  const visiCoolerMat = makeBacklitMuralMat('./assets/commerce_college/textures/khulna_visicooler.webp', 0.34, 1.05);
  const teaStallShowcaseMat = makeBacklitMuralMat('./assets/commerce_college/textures/khulna_tea_stall_counter.webp', 0.32, 1.02);
  const shwapnoStoreMat = makeBacklitMuralMat('./assets/commerce_college/textures/shwapno_superstore_interior.webp', 0.28, 0.88);

  const tileFloorMat = new THREE.MeshStandardMaterial({
    map: makeTileFloorTexture('#ede9df', '#ded7c7', '#b5ad9c'), roughness: 0.32, metalness: 0.05,
  });

  const _bootUrlQuality = (typeof window !== 'undefined' && window.location)
    ? new URLSearchParams(window.location.search).get('quality')
    : null;
  let _bootStoredQuality = null;
  try { _bootStoredQuality = typeof localStorage !== 'undefined' ? localStorage.getItem('taltola_quality') : null; } catch {}
  let currentQuality = ['low', 'medium', 'high', 'ultra'].includes((_bootUrlQuality || _bootStoredQuality || '').toLowerCase())
    ? (_bootUrlQuality || _bootStoredQuality).toLowerCase()
    : 'high';
  let currentSoftwareFast = false;
  // Defer ultra-mega-poly (160K–725K tri) decorative vehicle GLBs while on Low to save ~2.5M tris & huge VRAM on 512MB integrated GPUs; flush immediately on Med/High/Ultra!
  const pendingMegaPolyLoaders = [];
  function runOrDeferMegaPoly(fn) {
    if (currentQuality === 'low') {
      pendingMegaPolyLoaders.push(fn);
    } else {
      fn();
    }
  }
  function flushMegaPolyLoaders() {
    while (pendingMegaPolyLoaders.length > 0) {
      const fn = pendingMegaPolyLoaders.shift();
      try { fn(); } catch (err) { console.warn('[CommerceCollege] Deferred loader failed:', err); }
    }
  }

  // Physics, Walkable Slabs, Stairs, Doors, Seats, Service & Culling Registries
  const circles = [];
  const obbs = [];
  const walkableSlabs = [];
  const stairRamps = [];
  const interactiveDoors = [];
  const animatedFans = [];
  const classroom102Fans = [];
  const classroom102LampMats = [];
  let classroom102PowerOn = true;
  const animatedShopkeepers = [];
  const strollingPedestrians = [];
  const riggedHumanMixers = [];
  const cruisingVehicles = [];
  const lightSpillMats = [];
  const _warmGlowTex = makeWarmGlowDiscTex();
  const _lightConeGeo = new THREE.CylinderGeometry(0.14, 2.35, 5.4, 24, 1, true);
  // Silky Fresnel-attenuated volumetric light cone ShaderMaterial (eliminates hard geometric cone edges!)
  const _lightConeMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffe6b8) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewNorm;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewNorm = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vViewNorm;
      varying vec3 vViewDir;
      void main() {
        float vertFade = pow(clamp(vUv.y, 0.0, 1.0), 1.85) * smoothstep(1.0, 0.88, vUv.y);
        float edgeSoft = pow(abs(dot(normalize(vViewNorm), normalize(vViewDir))), 2.35);
        float a = uOpacity * vertFade * edgeSoft;
        if (a < 0.001) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  lightSpillMats.push({ mat: _lightConeMat, uniformKey: 'uOpacity', day: 0.0, night: 0.22 });
  const _lampHaloGeo = new THREE.PlaneGeometry(1.15, 1.15);
  const _lampHaloMat = new THREE.MeshBasicMaterial({
    map: _warmGlowTex, color: 0xffefc8, transparent: true, opacity: 0.0,
    depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  lightSpillMats.push({ mat: _lampHaloMat, day: 0.0, night: 0.44 });
  function addStreetlampHalo(parentG, x, y, z) {
    const cone = new THREE.Mesh(_lightConeGeo, _lightConeMat);
    cone.position.set(x, y - 2.75, z);
    parentG.add(cone);
    const halo = new THREE.Mesh(_lampHaloGeo, _lampHaloMat);
    halo.position.set(x, y - 0.08, z);
    halo.rotation.x = Math.PI * 0.5;
    parentG.add(halo);
  }
  function addWarmLightSpill(parentG, x, y, z, sx = 5.2, sz = 3.2, rotY = 0, dayOp = 0.14, nightOp = 0.58) {
    const mat = new THREE.MeshBasicMaterial({
      map: _warmGlowTex, transparent: true, opacity: dayOp, depthWrite: false,
      blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    const msh = new THREE.Mesh(_contactShadowGeo, mat);
    msh.scale.set(sx, 1, sz);
    msh.rotation.y = rotY;
    msh.position.set(x, y + 0.018, z);
    parentG.add(msh);
    lightSpillMats.push({ mat, day: dayOp, night: nightOp });
    return msh;
  }
  /** Hanging festive colorful Bangladeshi shop bunting / pennant string (`রঙিন পতাকা`) */
  function addShopBunting(parentG, p0, p1, sag = 0.24, count = 11) {
    const bCols = [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xec4899, 0xf97316];
    const triGeo = new THREE.ConeGeometry(0.085, 0.20, 3);
    triGeo.rotateX(Math.PI);
    const bunGrp = new THREE.Group();
    parentG.add(bunGrp);
    let prev = p0;
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const drop = 4.0 * sag * t * (1.0 - t);
      const cur = [
        p0[0] + (p1[0] - p0[0]) * t,
        p0[1] + (p1[1] - p0[1]) * t - drop,
        p0[2] + (p1[2] - p0[2]) * t,
      ];
      rodBetween(bunGrp, prev, cur, 0.005, bank.steelDark || ironFenceMat, 3);
      if (i < count) {
        const fl = new THREE.Mesh(triGeo, new THREE.MeshStandardMaterial({ color: bCols[i % bCols.length], roughness: 0.55, side: THREE.DoubleSide }));
        fl.position.set(cur[0], cur[1] - 0.10, cur[2]);
        bunGrp.add(fl);
      }
      prev = cur;
    }
    return bunGrp;
  }
  const _riggedHumanCache = new Map();
  const glbLoader = createConfiguredGLTFLoader();
  // Low-mode-only distance culling registries (ZERO objects/people removed; High & Ultra 4K stay 100% untouched!)
  const lowDistCulledProps = [];   // { obj, x, z, maxDistSq, shadowMeshes? }
  const lowRiggedHumans = [];      // { holder, x, z, mixerEntry }
  const _lowTmpPos = new THREE.Vector3();
  let _lowDynCullBuilt = false;
  let _lowDynCullChildCount = 0;
  let _lowFrameTick = 0;

  function registerLowDistCull(obj, x, z, maxDistLow = 48) {
    if (!obj) return;
    lowDistCulledProps.push({ obj, x, z, maxDistSq: maxDistLow * maxDistLow });
    if (currentQuality === 'low' || currentSoftwareFast) {
      obj.traverse((ch) => { if (ch.isMesh) { ch.castShadow = false; ch.receiveShadow = false; } });
    }
  }

  function refreshLowDynamicCullList() {
    if (dynamicG.children.length === _lowDynCullChildCount && _lowDynCullBuilt) return;
    _lowDynCullChildCount = dynamicG.children.length;
    _lowDynCullBuilt = true;
    const seen = new Set(lowDistCulledProps.map((e) => e.obj));
    const b = new THREE.Box3();
    const s = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let i = 0; i < dynamicG.children.length; i++) {
      const ch = dynamicG.children[i];
      if (!ch || seen.has(ch) || ch.userData?._neverLowCull) continue;
      b.setFromObject(ch);
      if (b.isEmpty()) continue;
      b.getSize(s);
      const rad = Math.hypot(s.x, s.z) * 0.5;
      // Leave huge district-spanning road/wall wrappers always visible
      if (rad > 28) continue;
      b.getCenter(c);
      const maxD = rad < 2.2 ? 30 : (52 + rad * 0.75);
      lowDistCulledProps.push({ obj: ch, x: c.x, z: c.z, maxDistSq: maxD * maxD });
      seen.add(ch);
    }
  }

  function applyLowDistanceCulling(playerPos) {
    const isLow = currentQuality === 'low' || currentSoftwareFast;
    if (!isLow) {
      for (let i = 0; i < lowDistCulledProps.length; i++) {
        if (!lowDistCulledProps[i].obj.visible) lowDistCulledProps[i].obj.visible = true;
      }
      for (let i = 0; i < lowRiggedHumans.length; i++) {
        if (!lowRiggedHumans[i].holder.visible) lowRiggedHumans[i].holder.visible = true;
      }
      return;
    }
    if (!playerPos) return;
    if (!_lowDynCullBuilt || dynamicG.children.length !== _lowDynCullChildCount) {
      refreshLowDynamicCullList();
    }
    const px = playerPos.x, pz = playerPos.z;
    for (let i = 0; i < lowDistCulledProps.length; i++) {
      const e = lowDistCulledProps[i];
      const dx = px - e.x, dz = pz - e.z;
      const want = (dx * dx + dz * dz) <= e.maxDistSq;
      if (e.obj.visible !== want) e.obj.visible = want;
    }
    // Keep EVERY human/NPC 100% visible within 28m (ZERO removed people!), cull far offscreen/other-campus rigs beyond 28m on Low!
    const humLimSq = 28 * 28;
    for (let i = 0; i < lowRiggedHumans.length; i++) {
      const h = lowRiggedHumans[i];
      h.holder.getWorldPosition(_lowTmpPos);
      const dx = px - _lowTmpPos.x, dz = pz - _lowTmpPos.z;
      const dSq = dx * dx + dz * dz;
      const want = dSq <= humLimSq;
      if (h.holder.visible !== want) h.holder.visible = want;
      h.lastDistSq = dSq;
    }
  }

  function loadRiggedHumanTemplate(url) {
    if (!_riggedHumanCache.has(url)) {
      _riggedHumanCache.set(url, new Promise((resolve, reject) => {
        glbLoader.load(url, (gltf) => resolve(gltf), undefined, (err) => reject(err));
      }));
    }
    return _riggedHumanCache.get(url);
  }

  /**
   * Spawns a REAL photorealistic 3D rigged Bangladeshi human (`player-bangladeshi.glb`, `player-kurta-blue.glb`, or MPFB2 `pioneer_student_girl.glb`)
   * with SkeletonUtils.clone + live AnimationMixer (`Idle` / `Walk`) + ground AO contact shadow — ZERO blocky primitive NPCs!
   */
  function spawnRealisticHumanGLB({
    url = './assets/player-kurta-blue.glb?v=v2hd',
    x = 0, y = 0.16, z = 0, rotY = 0, targetH = 1.72,
    clipName = 'Idle', timeOffset = 0, kurtaTint = null, parentG = null,
  }) {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = rotY;
    (parentG || liveG).add(holder);
    const _humTrack = { holder, x, z, lastDistSq: 0 };
    lowRiggedHumans.push(_humTrack);

    // Subtle ground AO contact shadow beneath human shoes
    const sh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
    sh.scale.set(0.68, 1, 0.68);
    sh.position.set(0, 0.015, 0);
    holder.add(sh);

    loadRiggedHumanTemplate(url).then((gltf) => {
      const inst = SkeletonUtils.clone(gltf.scene);
      inst.traverse((ch) => {
        if (!ch.isMesh) return;
        ch.castShadow = true;
        ch.receiveShadow = true;
        ch.frustumCulled = false;
        const m = ch.material;
        if (m && kurtaTint) {
          const mn = ((m.name || '') + ' ' + (ch.name || '')).toLowerCase();
          const skip = /head|face|skin|hair|brow|lash|eye|mouth|teeth|tongue|shoe|sandal|foot/.test(mn);
          if (!skip && m.color) {
            const cm = m.clone();
            cm.color.multiply(new THREE.Color(kurtaTint));
            if ('metalness' in cm) cm.metalness = 0.0;
            if ('roughness' in cm) cm.roughness = Math.max(0.68, cm.roughness ?? 0.74);
            ch.material = cm;
          }
        }
      });

      let mixer = null;
      let hipsBone = null;
      let restHipsX = 0;
      let restHipsZ = 0;
      if (gltf.animations && gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(inst);
        const clip = gltf.animations.find((c) => c.name === clipName)
          || gltf.animations.find((c) => /walk/i.test(c.name) && clipName === 'Walk')
          || gltf.animations.find((c) => /idle/i.test(c.name))
          || gltf.animations[0];
        if (clip) {
          const act = mixer.clipAction(clip);
          act.play();
          mixer.update(timeOffset);
        }
        inst.traverse((o) => {
          if (o.isBone && !hipsBone && /hips$/i.test(o.name)) hipsBone = o;
        });
        if (hipsBone) {
          restHipsX = hipsBone.position.x;
          restHipsZ = hipsBone.position.z;
        }
        riggedHumanMixers.push({ mixer, hipsBone, restHipsX, restHipsZ, holder });
      }

      inst.updateMatrixWorld(true);
      const b3 = new THREE.Box3().setFromObject(inst);
      const sz = new THREE.Vector3();
      b3.getSize(sz);
      const s = targetH / Math.max(sz.y, 0.25);
      inst.scale.setScalar(s);
      inst.position.y = -b3.min.y * s;
      holder.add(inst);
    }).catch((err) => console.warn('[RealisticHumanGLB] load failed:', url, err));

    return holder;
  }
  const animatedSteamPuffs = [];
  const serviceStations = [];
  const seats = [];
  const interiorGroups = [];
  const shopZones = [];
  const dynamicProps = [];
  const interactiveFoliage = [];
  const debrisPuffs = [];
  const driftingPetals = [];
  const flagStrips = [];
  const skyBirds = [];
  const swayingBanners = [];

  // Shared Ground Contact AO Disc & Monsoon Wall-Base Dampness/AO Strip Materials
  const _contactShadowTex = makeContactShadowDiscTex();
  const _contactShadowGeo = new THREE.PlaneGeometry(1, 1);
  _contactShadowGeo.rotateX(-Math.PI * 0.5);
  const _contactShadowMat = new THREE.MeshBasicMaterial({
    map: _contactShadowTex, transparent: true, depthWrite: false, opacity: 0.72,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  const _wallBaseAOTex = makeWallBaseAOTex();
  const _wallBaseAOMat = new THREE.MeshBasicMaterial({
    map: _wallBaseAOTex, transparent: true, depthWrite: false, opacity: 0.78, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });

  function addWallBaseAOStrip(parentG, width, height, pos, rotY = 0) {
    const geo = new THREE.PlaneGeometry(width, height);
    const uv = geo.attributes.uv;
    const rep = Math.max(1, width / 4.5);
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep);
    const msh = new THREE.Mesh(geo, _wallBaseAOMat);
    msh.position.set(pos[0], pos[1] + height * 0.5, pos[2]);
    msh.rotation.y = rotY;
    parentG.add(msh);
    return msh;
  }

  /** Realistic gracefully sagging parabolic catenary overhead electric cable! */
  function addCatenaryWire(parentG, p0, p1, sag = 0.42, radius = 0.012, mat = ironFenceMat, segs = 7) {
    let prev = p0;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const drop = 4.0 * sag * t * (1.0 - t);
      const cur = [
        p0[0] + (p1[0] - p0[0]) * t,
        p0[1] + (p1[1] - p0[1]) * t - drop,
        p0[2] + (p1[2] - p0[2]) * t,
      ];
      rodBetween(parentG, prev, cur, radius, mat, 4);
      prev = cur;
    }
  }

  // Subtle procedural Web Audio Foley feedback when bumping, sliding, or toppling pots/stools/bins/bushes!
  let _propAudioCtx = null;
  let _lastFoleyAt = 0;
  function playPropFoley(kind = 'pot', hard = false) {
    if (typeof window === 'undefined') return;
    const now = performance.now();
    if (now - _lastFoleyAt < (hard ? 85 : 150)) return;
    _lastFoleyAt = now;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!_propAudioCtx) _propAudioCtx = new AC();
      if (_propAudioCtx.state === 'suspended') return;
      const t0 = _propAudioCtx.currentTime;
      const osc = _propAudioCtx.createOscillator();
      const gain = _propAudioCtx.createGain();
      const dur = hard ? 0.22 : 0.10;
      const baseHz = kind === 'bin' ? (hard ? 260 : 410)
        : kind === 'pot' ? (hard ? 165 : 240)
        : kind === 'bush' ? 120
        : (hard ? 210 : 320);
      osc.type = kind === 'bin' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseHz, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(45, baseHz * 0.42), t0 + dur);
      gain.gain.setValueAtTime(hard ? 0.14 : 0.055, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(_propAudioCtx.destination);
      osc.start(t0);
      osc.stop(t0 + dur);
    } catch {}
  }

  const _debrisSoilGeo = new THREE.DodecahedronGeometry(0.036, 0);
  const _debrisLeafGeo = new THREE.BoxGeometry(0.055, 0.008, 0.032);
  const _debrisDropGeo = new THREE.SphereGeometry(0.028, 6, 5);
  const _debrisSoilMat = new THREE.MeshStandardMaterial({ color: 0x3b291a, roughness: 0.96 });
  const _debrisLeafMat = new THREE.MeshStandardMaterial({ color: 0x2c6b2d, roughness: 0.78 });
  const _debrisPetalMat = new THREE.MeshStandardMaterial({ color: 0xc82333, roughness: 0.72 });
  const _debrisWaterMat = new THREE.MeshPhysicalMaterial({ color: 0x67b8de, roughness: 0.08, clearcoat: 0.9, transparent: true, opacity: 0.78 });

  function spawnPropDebris(wx, wy, wz, dirX, dirZ, count = 6, kind = 'pot') {
    const isWater = kind === 'bucket';
    const isPlant = kind === 'pot' || kind === true;
    for (let i = 0; i < count; i++) {
      let geo = _debrisSoilGeo;
      let mat = _debrisSoilMat;
      if (isWater) {
        geo = _debrisDropGeo;
        mat = _debrisWaterMat;
      } else if (isPlant && i % 3 === 1) {
        geo = _debrisLeafGeo;
        mat = _debrisLeafMat;
      } else if (isPlant && i % 4 === 2) {
        geo = _debrisLeafGeo;
        mat = _debrisPetalMat;
      }
      const msh = new THREE.Mesh(geo, mat);
      const spread = (i / Math.max(1, count) - 0.5) * 1.5;
      const spd = (isWater ? 1.15 : 0.72) + (i % 3) * 0.45;
      msh.position.set(wx + dirX * 0.12, wy + 0.18 + (i % 3) * 0.06, wz + dirZ * 0.12);
      msh.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      liveG.add(msh);
      debrisPuffs.push({
        mesh: msh,
        vx: (dirX + (-dirZ) * spread) * spd,
        vy: (isWater ? 1.45 : 1.15) + (i % 3) * 0.45,
        vz: (dirZ + dirX * spread) * spd,
        floorY: wy + (isWater ? 0.012 : 0.024),
        isWater,
        age: 0,
        maxAge: isWater ? 10.0 : 16.0,
      });
    }
    while (debrisPuffs.length > 64) {
      const old = debrisPuffs.shift();
      old.mesh.parent?.remove(old.mesh);
    }
  }

  /**
   * Register a Real-World Interactive Rigid-Body Prop (`গাছের টব`, `প্লাস্টিক টুল`, `ডাস্টবিন`, `স্ট্যান্ডি`, `চেয়ার`, `বালতি`):
   * - Slow walk contact: gently slides aside & rocks/wobbles smoothly back upright (`হালকা লাগলে হালকা সরে যাবে`).
   * - Hard sprint/run hit (or cumulative heavy shove): topples 87° onto its side, skids, scatters soil/leaves, & can be stood upright with `[E]` (`জোরে লাগলে পড়ে যাবে`)!
   */
  function registerDynamicProp({
    id, group, x, y, z, radius = 0.24, height = 0.75, mass = 1.0,
    toppleSpeed = 4.25, kind = 'pot', label = 'ফুলের টব', uprightRotY = 0, restSideY = 0.18,
  }) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    liveG.add(pivot);

    const tiltNode = new THREE.Group();
    pivot.add(tiltNode);

    group.position.set(0, 0, 0);
    group.rotation.y = uprightRotY;
    tiltNode.add(group);

    const shadowDisc = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
    const shScale = Math.max(0.46, radius * 2.75);
    shadowDisc.scale.set(shScale, 1, shScale);
    shadowDisc.position.set(x, y + 0.014, z);
    liveG.add(shadowDisc);

    const entry = {
      id: id || `prop_${dynamicProps.length}`,
      pivot,
      tiltNode,
      innerGroup: group,
      shadowDisc,
      shScale,
      x, y, z,
      origX: x, origY: y, origZ: z,
      vx: 0, vz: 0,
      yaw: 0, yawVel: 0,
      tilt: 0, tiltVel: 0,
      tiltDirX: 0, tiltDirZ: 1,
      radius, height, mass,
      toppleSpeed,
      kind,
      label,
      restSideY,
      fallen: false,
      debried: false,
      lastHitAt: -10,
      pushAccum: 0,
    };
    dynamicProps.push(entry);
    return entry;
  }

  function registerInteractiveFoliage(group, x, y, z, radius = 0.78) {
    interactiveFoliage.push({
      group, x, y, z, radius,
      swayX: 0, swayZ: 0, velX: 0, velZ: 0,
      baseRotX: group.rotation.x, baseRotZ: group.rotation.z,
    });
  }

  const handheldConsumable = buildSatrastaHandheldConsumable(bank);
  root.add(handheldConsumable.holder);
  const consumeState = {
    active: false,
    timer: 0,
    duration: 6.2,
    variant: 'singara_tea',
    label: '',
  };

  const addCircle = (x, z, r, maxH = 12, minH = -1) => circles.push({ x, z, r, minH, maxH });
  const addOBB = (cx, cz, width, depth, rotY = 0, maxH = 18, minH = -1) => obbs.push({
    cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), minH, maxH,
  });
  const addWalkableSlab = (cx, cz, width, depth, rotY = 0, topY = 0.16) => walkableSlabs.push({
    cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), topY,
  });

  function registerServiceStation({ id, x, z, y = 0.18, radius = 3.0, items }) {
    serviceStations.push({ id, x, z, y, radius, selectedIndex: 0, items });
  }

  function spawnAnimatedSteam(worldX, worldY, worldZ, count = 3, spread = 0.09) {
    const smMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false });
    for (let i = 0; i < count; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.052 + i * 0.014, 7, 5), smMat);
      const ox = worldX + (i - (count - 1) * 0.5) * spread;
      puff.position.set(ox, worldY + i * 0.13, worldZ);
      liveG.add(puff);
      animatedSteamPuffs.push({ mesh: puff, baseX: ox, baseY: worldY, baseZ: worldZ, phase: i * 2.1 + (worldX * 0.3) });
    }
  }

  function addSpinningFan(lx, ly, lz, parentG) {
    const fg = new THREE.Group();
    fg.position.set(lx, ly, lz);
    parentG.add(fg);
    cylinder(fg, 0.05, 0.07, 0.05, [0, -0.025, 0], bank.modernWhite, 8);
    cylinder(fg, 0.02, 0.02, 0.32, [0, -0.18, 0], bank.stainlessChrome, 6);
    const rotor = new THREE.Group();
    rotor.position.set(0, -0.34, 0);
    fg.add(rotor);
    cylinder(rotor, 0.14, 0.15, 0.07, [0, 0, 0], bank.modernWhite, 10);
    cylinder(rotor, 0.155, 0.155, 0.02, [0, 0, 0], bank.brass, 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.11), bank.modernWhite);
      blade.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      blade.rotation.y = -a;
      rotor.add(blade);
    }
    animatedFans.push(rotor);
    return rotor;
  }

  function addSimpleMenuBoard(parentG, title, lines, pos, rotY = 0, w = 2.0, h = 1.05, bg = '#0f3d2e') {
    const tex = makeMenuBoardTexture(title, lines, bg, '#f8fafc', '#fde047');
    const mat = new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xfff8e1, emissiveMap: tex, emissiveIntensity: 0.16, roughness: 0.40,
    });
    bank.emissiveList.push({ mat, day: 0.14, night: 0.82 });
    const grp = new THREE.Group();
    grp.position.set(pos[0], pos[1], pos[2]);
    grp.rotation.y = rotY;
    box(grp, [w + 0.08, h + 0.08, 0.05], [0, 0, -0.01], teakWoodMat);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    face.position.set(0, 0, 0.022);
    grp.add(face);
    parentG.add(grp);
  }

  /**
   * Recessed Bangladeshi Institutional Window with Teak Frame, Iron Security Grille & Concrete Chhajja Sunshade.
   * Local coords: placed on wall along local X or Z depending on `rotY`.
   */
  function addLocalGrilledWindow(parentG, lx, ly, lz, w = 1.85, h = 1.55, rotY = 0, lit = false) {
    const wg = new THREE.Group();
    wg.position.set(lx, ly, lz);
    wg.rotation.y = rotY;
    // Concrete sunshade chhajja projecting +Z (outward)
    box(wg, [w + 0.34, 0.09, 0.50], [0, h * 0.5 + 0.12, 0.22], colonialCreamMat);
    box(wg, [w + 0.22, 0.08, 0.26], [0, -h * 0.5 - 0.05, 0.08], bank.concrete);
    // Teak window frame + center mullion
    box(wg, [w, 0.08, 0.18], [0, h * 0.5 - 0.04, 0], teakWoodMat);
    box(wg, [w, 0.08, 0.18], [0, -h * 0.5 + 0.04, 0], teakWoodMat);
    box(wg, [0.08, h, 0.18], [-w * 0.5 + 0.04, 0, 0], teakWoodMat);
    box(wg, [0.08, h, 0.18], [w * 0.5 - 0.04, 0, 0], teakWoodMat);
    box(wg, [0.06, h, 0.16], [0, 0, 0], teakWoodMat);
    // Security iron grille rods
    for (let gx = -w * 0.36; gx <= w * 0.37; gx += 0.26) {
      box(wg, [0.022, h - 0.12, 0.022], [gx, 0, 0.03], ironFenceMat);
    }
    for (const gy of [-h * 0.25, h * 0.25]) {
      box(wg, [w - 0.12, 0.022, 0.022], [0, gy, 0.03], ironFenceMat);
    }
    // Photoreal deep-tinted sky-reflective glass (warm inhabited night glow when lit, zero flat cyan tint!)
    box(wg, [w - 0.12, h - 0.12, 0.03], [0, 0, -0.02], lit ? bank.mezWindowLit : bank.mezWindow, { castShadow: false });
    parentG.add(wg);
  }

  /**
   * Slotted Collegiate Veranda Balustrade (`| | | | |` concrete balusters + terracotta/iron top handrail)
   */
  function addSlottedBalustrade(parentG, lx, fy, lz, span, rotY = 0) {
    const bg = new THREE.Group();
    bg.position.set(lx, fy, lz);
    bg.rotation.y = rotY;
    box(bg, [span, 0.14, 0.22], [0, 0.07, 0], colonialCreamMat);
    box(bg, [span, 0.14, 0.24], [0, 0.94, 0], porticoBrickMat);
    box(bg, [span, 0.045, 0.06], [0, 1.08, 0], ironFenceMat);
    const count = Math.max(3, Math.floor(span / 0.42));
    for (let i = 0; i < count; i++) {
      const bx = -span * 0.44 + (i / (count - 1)) * (span * 0.88);
      box(bg, [0.16, 0.74, 0.16], [bx, 0.50, 0], colonialCreamMat);
    }
    parentG.add(bg);
  }

  /**
   * Authentic See-Through Bangladeshi College Boundary Fence:
   * 0.95m Plastered Brick Base Wall + Red-Brick Piers every ~4.2m + Ornate Wrought-Iron Spear Grille!
   */
  function addIronGrilleBoundarySpan(x0, z0, x1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.8) return;
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const yaw = Math.atan2(dx, dz);

    // Lower plastered brick dado wall (0.96m) + terracotta coping
    addRotBox(staticG, [0.32, 0.94, len], [mx, 0.47, mz], colonialCreamMat, yaw);
    addRotBox(staticG, [0.38, 0.10, len + 0.04], [mx, 0.98, mz], porticoBrickMat, yaw);
    // Upper horizontal iron rails (y = 1.18m & y = 2.08m)
    addRotBox(staticG, [0.05, 0.05, len], [mx, 1.18, mz], ironFenceMat, yaw);
    addRotBox(staticG, [0.05, 0.05, len], [mx, 2.06, mz], ironFenceMat, yaw);

    // Brick piers every ~4.2m + wrought-iron vertical spear pickets between piers
    const bays = Math.max(1, Math.round(len / 4.2));
    for (let b = 0; b <= bays; b++) {
      const t = b / bays;
      const px = x0 + dx * t;
      const pz = z0 + dz * t;
      addRotBox(staticG, [0.48, 2.28, 0.48], [px, 1.14, pz], porticoBrickMat, yaw);
      addRotBox(staticG, [0.56, 0.14, 0.56], [px, 2.32, pz], colonialCreamMat, yaw);
      if (b < bays) {
        const bars = 9;
        for (let k = 1; k < bars; k++) {
          const bt = (b + k / bars) / bays;
          const bx = x0 + dx * bt;
          const bz = z0 + dz * bt;
          cylinder(staticG, 0.016, 0.016, 1.14, [bx, 1.58, bz], ironFenceMat, 5);
          cylinder(staticG, 0.004, 0.032, 0.10, [bx, 2.18, bz], bank.brass, 4);
        }
      }
    }
    addOBB(mx, mz, 0.44, len, yaw, 2.5);
  }

  /**
   * Real Sculpted 3D Blender Pinnate Coconut Palm (`khulna_coconut_palm.glb`):
   * Curved ringed trunk + 9 tender coconuts (`ডাব`) + 15 parabolic fronds with 36 individual drooping V-leaflets + GPU wind sway!
   */
  function addCoconutPalm(x, z, height = 10.6, leanX = 0.55, leanZ = 0.35) {
    const rotY = Math.atan2(leanX, leanZ);
    tripoFoliage.add(KHULNA_COCONUT_PALM_URL, x, 0.04, z, height, rotY, {
      swayAmp: 0.042,
      castShadow: true,
      maxDist: 215,
    });
    addCircle(x, z, 0.28, height);
  }

  function addCampusGlobeLamp(x, z, h = 4.2, yBase = 0.16) {
    cylinder(staticG, 0.14, 0.20, 0.42, [x, yBase + 0.21, z], ironFenceMat, 8);
    cylinder(staticG, 0.05, 0.08, h, [x, yBase + h * 0.5 + 0.2, z], ironFenceMat, 8);
    box(staticG, [0.88, 0.06, 0.07], [x, yBase + h + 0.12, z], ironFenceMat);
    for (const sx of [-0.38, 0.38]) {
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bank.lampGlow);
      globe.position.set(x + sx, yBase + h + 0.26, z);
      dynamicG.add(globe);
    }
    addWarmLightSpill(dynamicG, x, yBase + 0.02, z, 7.6, 7.6, 0, 0.0, 0.44);
    addCircle(x, z, 0.22, h + 0.6);
  }

  /**
   * Wrap-around side & rear windows + split AC units on multi-bay commercial buildings
   * so NO building ever displays a blank grey concrete box from campus or oblique street angles!
   */
  const addCommercialSideAndBackDetail = (g, _dg, { w, d, gfH, totalH }) => {
    const upperFloors = Math.max(1, Math.round((totalH - gfH) / 3.08));
    for (let fl = 0; fl < upperFloors; fl++) {
      const wy = gfH + fl * 3.08 + 1.56;
      // Crisp side-wall window sunshades & sills + split-AC condensers (`buildSatrastaMultiBayBuilding` already places `[0..1]` UV `sWin` & `backWin`!)
      for (const side of [-1, 1]) {
        for (const wz of [-d * 0.26, d * 0.26]) {
          box(g, [0.36, 0.09, 2.15], [side * (w * 0.5 + 0.16), wy + 0.74, wz], colonialCreamMat);
          box(g, [0.24, 0.07, 2.02], [side * (w * 0.5 + 0.10), wy - 0.74, wz], bank.concrete);
        }
        if (fl % 2 === 0) {
          addSplitAcUnit(g, bank, [side * (w * 0.5 + 0.16), wy - 0.35, 0], side * Math.PI * 0.5);
        }
      }
      for (const wx of [-w * 0.28, 0, w * 0.28]) {
        box(g, [2.45, 0.09, 0.36], [wx, wy + 0.74, -d * 0.5 - 0.15], colonialCreamMat);
      }
    }
    // Exterior PVC rainwater downspouts, rooftop stair headroom (`চিলেকোঠা`) & ribbed Gazi water tank!
    cylinder(g, 0.045, 0.045, totalH - 0.2, [w * 0.5 + 0.08, totalH * 0.5, d * 0.38], bank.concrete, 6);
    box(g, [2.9, 2.25, 2.8], [w * 0.22, totalH + 1.12, -d * 0.16], colonialCreamMat);
    box(g, [3.2, 0.16, 3.1], [w * 0.22, totalH + 2.30, -d * 0.16], bank.darkConcrete);
    box(g, [1.45, 0.30, 1.45], [-w * 0.28, totalH + 0.15, -d * 0.22], porticoBrickMat);
    cylinder(g, 0.68, 0.70, 1.38, [-w * 0.28, totalH + 0.98, -d * 0.22], bank.waterTank, 12);
    cylinder(g, 0.705, 0.705, 0.14, [-w * 0.28, totalH + 1.05, -d * 0.22], bank.crispWhite, 12);
    cylinder(g, 0.24, 0.26, 0.16, [-w * 0.28, totalH + 1.72, -d * 0.22], bank.waterTank, 10);
  };

  // ============================================================================
  // 1) ROAD NETWORK, KCC HERRINGBONE BRICK FOOTPATHS & SEAMLESS CONNECTIONS
  // ============================================================================
  const PITCH_UV_SCALE = 6.4;

  function addSmoothRoadRibbon(pts, width, y = 0.007, customMat = null) {
    const pos = [], norm = [], uv = [], idx = [];
    const halfW = width * 0.5;
    let distAcc = 0;
    for (let i = 0; i < pts.length; i++) {
      const [px, pz] = pts[i];
      if (i > 0) distAcc += Math.hypot(px - pts[i - 1][0], pz - pts[i - 1][1]);
      let tx = 0, tz = 0;
      if (i < pts.length - 1) { tx += pts[i + 1][0] - px; tz += pts[i + 1][1] - pz; }
      if (i > 0) { tx += px - pts[i - 1][0]; tz += pz - pts[i - 1][1]; }
      const len = Math.hypot(tx, tz) || 1;
      const nx = (-tz / len) * halfW;
      const nz = (tx / len) * halfW;
      const lx = px - nx, lz = pz - nz;
      const rx = px + nx, rz = pz + nz;
      pos.push(lx, y, lz, rx, y, rz);
      norm.push(0, 1, 0, 0, 1, 0);
      if (customMat) {
        // Cross-road V [0..1] preserves curb-gutter sandy dust strips along both road edges!
        uv.push(distAcc / 8.5, 0.0, distAcc / 8.5, 1.0);
      } else {
        uv.push(lx / PITCH_UV_SCALE, lz / PITCH_UV_SCALE, rx / PITCH_UV_SCALE, rz / PITCH_UV_SCALE);
      }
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
    const mesh = new THREE.Mesh(geo, customMat || bank.asphalt);
    mesh.receiveShadow = true;
    staticG.add(mesh);
  }

  function addFlatRoadStripe(w, l, cx, y, cz, mat, yaw) {
    const geo = new THREE.PlaneGeometry(w, l);
    geo.rotateX(-Math.PI * 0.5);
    geo.rotateY(yaw);
    geo.translate(cx, y, cz);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    staticG.add(mesh);
  }

  function addRoadMarkings(pts, width, { dashedYellow = false, whiteEdges = false, y = 0.011 } = {}) {
    const halfW = width * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 1.0) continue;
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      if (whiteEdges) {
        const nx = (z1 - z0) / segLen;
        const nz = -(x1 - x0) / segLen;
        for (const s of [-1, 1]) {
          addFlatRoadStripe(0.11, segLen + 0.04, mx + nx * s * (halfW - 0.34), y, mz + nz * s * (halfW - 0.34), bank.roadLineWhite, yaw);
        }
      }
      if (dashedYellow) {
        const count = Math.max(1, Math.floor(segLen / 5.2));
        for (let k = 0; k < count; k++) {
          const t = (k + 0.5) / count;
          addFlatRoadStripe(0.12, Math.min(2.3, (segLen / count) * 0.46), x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t, bank.roadLineYellow, yaw);
        }
      }
    }
  }

  const curbGutterAOMat = new THREE.MeshBasicMaterial({
    color: 0x05070b, transparent: true, opacity: 0.28, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });

  // Photoreal Weathered KCC Concrete Curbstone Material (replaces pristine toy yellow-black stripes across entire district!)
  const weatheredKccCurbTex = makeWeatheredKccCurbTex();
  const weatheredKccCurbMat = new THREE.MeshStandardMaterial({
    map: weatheredKccCurbTex, roughness: 0.86, metalness: 0.02,
  });
  attachDerivedPBRMaps(weatheredKccCurbMat, weatheredKccCurbTex, { strength: 2.1, roughBase: 0.86, normalScale: 0.65 });
  weatheredKccCurbMat.userData._origNormalMap = weatheredKccCurbMat.normalMap;
  weatheredKccCurbMat.userData._origRoughnessMap = weatheredKccCurbMat.roughnessMap;
  bank.pbrMats.push(weatheredKccCurbMat);
  bank.curbBlackYellow = weatheredKccCurbMat;

  function addSidewalkAlongPolyline(pts, halfRoadW, sideSign, {
    walkWidth = 2.1, curbMat = bank.curbBlackYellow, addGrates = false, skipRangeFn = null,
  } = {}) {
    const curbW = 0.24;
    const totalW = curbW + walkWidth;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0, dz = z1 - z0;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.6) continue;
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      if (skipRangeFn && skipRangeFn(mx, mz)) continue;
      const yaw = Math.atan2(dx, dz);
      const nx = (dz / segLen) * sideSign;
      const nz = (-dx / segLen) * sideSign;
      const cx = mx + nx * (halfRoadW + curbW * 0.5 + walkWidth * 0.5);
      const cz = mz + nz * (halfRoadW + curbW * 0.5 + walkWidth * 0.5);
      addRotBox(staticG, [walkWidth, 0.16, segLen + 0.22], [cx, 0.08, cz], bank.footpath, yaw, { castShadow: false, uvScale: 1.55 });
      const kx = mx + nx * (halfRoadW + curbW * 0.5);
      const kz = mz + nz * (halfRoadW + curbW * 0.5);
      addRotBox(staticG, [curbW, 0.18, segLen + 0.20], [kx, 0.09, kz], curbMat, yaw, { castShadow: false, uvScale: 1.9 });
      // Crisp dark curb-gutter contact AO ribbon grounding curb against dark charcoal-pitch asphalt (zero pale/dusty tint!)
      const ax = mx + nx * (halfRoadW - 0.16);
      const az = mz + nz * (halfRoadW - 0.16);
      const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.36, segLen + 0.16), curbGutterAOMat);
      aoPlane.rotation.order = 'YXZ';
      aoPlane.rotation.y = yaw;
      aoPlane.rotation.x = -Math.PI * 0.5;
      aoPlane.position.set(ax, 0.0105, az);
      dynamicG.add(aoPlane);
      const swCenterX = mx + nx * (halfRoadW + (curbW + walkWidth) * 0.5);
      const swCenterZ = mz + nz * (halfRoadW + (curbW + walkWidth) * 0.5);
      addWalkableSlab(swCenterX, swCenterZ, totalW, segLen + 0.20, yaw, 0.16);
      if (addGrates && i % 5 === 2) {
        const gx = mx + nx * (halfRoadW - 0.24);
        const gz = mz + nz * (halfRoadW - 0.24);
        addRotBox(staticG, [0.40, 0.018, 0.62], [gx, 0.011, gz], bank.drainGrate, yaw, { castShadow: false });
      }
    }
  }

  const weatheredStripeMat = new THREE.MeshStandardMaterial({
    map: makeThermoplasticStripeTex(), roughness: 0.80, metalness: 0.02,
  });
  function addZebraCrosswalk(cx, cz, yaw, width = 6.2, stripes = 6) {
    for (let i = 0; i < stripes; i++) {
      const off = (i - (stripes - 1) * 0.5) * (width / stripes);
      addFlatRoadStripe(0.42, 2.35, cx + Math.cos(yaw) * off, 0.012, cz - Math.sin(yaw) * off, weatheredStripeMat, yaw);
    }
  }

  // Base urban ground beneath district (extends cleanly north to z = -552 to bridge Upper Jessore Rd & Circuit House Maidan!)
  box(staticG, [312, 0.02, 286], [-112, -0.055, -418], bank.urbanLot, { castShadow: false, uvScale: 16.0 });

  const skipCharRastaSidewalk = (mx, mz) => Math.hypot(mx - CHAR_RASTA_MORE_CENTER.x, mz - CHAR_RASTA_MORE_CENTER.z) < 13.6;
  const skipHajiSouthCentral = (mx, mz) => Math.hypot(mx - 0.0, mz - (-337.0)) < 13.0;

  // 1a. SOUTH CENTRAL ROAD WEST ([0,-337] -> [-40,-348.9] -> [-61.7,-355.4] -> [-123.7,-375.9] -> [-180.3,-388.5] -> [-244,-387.5])
  //     Uses the EXACT rich dark charcoal-pitch AAA road asphalt (`bank.asphalt`) matching Royal More & Satrasta More!
  //     Note: runs East->West (`dx < 0`), so `sideSign = +1` is SOUTH (`nz > 0`), `sideSign = -1` is NORTH (`nz < 0`)!
  const southCentralWestPts = sampleSpline2D([
    [0.0, -337.0],
    [-40.0, -348.9],
    [-61.7, -355.4],
    [-123.7, -375.9],
    [-180.3, -388.5],
    [-195.0, -389.0],
    [-244.0, -387.5],
  ], 58);
  addSmoothRoadRibbon(southCentralWestPts, 8.6, 0.006);
  // Crisp Royal/Satrasta-style dashed yellow centerlines & white road edge lines cleanly split outside BOTH 4-way junction boxes!
  addRoadMarkings(southCentralWestPts.filter(([px]) => px <= -11.4 && px >= -169.5), 8.6, { dashedYellow: true, whiteEdges: true, y: 0.012 });
  addRoadMarkings(southCentralWestPts.filter(([px]) => px <= -191.5), 8.6, { dashedYellow: true, whiteEdges: true, y: 0.012 });

  // Cast-iron KWASA / KCC utility manhole covers with concrete collar rings flush on dark charcoal-pitch South Central Rd & Babu Khan Rd!
  const kwasaManholeMat = new THREE.MeshStandardMaterial({ map: makeKwasaManholeTex(), roughness: 0.58, metalness: 0.62 });
  for (const [mhx, mhz] of [
    [-136.4, -378.8], [-126.8, -376.2], [-147.6, -381.4], [-34.0, -347.1], [-76.0, -359.8],
    [0.2, -337.1], [-1.2, -350.0], [14.5, -333.0],
    [-180.3, -388.5], [-177.4, -406.5], [-180.6, -368.5],
  ]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.010, 20), bank.concrete);
    collar.position.set(mhx, 0.009, mhz);
    collar.receiveShadow = true;
    staticG.add(collar);
    const mh = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.014, 20), kwasaManholeMat);
    mh.position.set(mhx, 0.012, mhz);
    mh.receiveShadow = true;
    dynamicG.add(mh);
  }

  // Authentic Khulna College-Zone Asphalt Speed Breakers (`স্পিড ব্রেকার`) with crisp warning bars East & West of Pioneer Gate!
  for (const [sbx, sbz, sbYaw] of [[-122.0, -374.9, 1.35], [-156.8, -383.8, 1.38]]) {
    const sbG = new THREE.Group();
    sbG.position.set(sbx, 0.009, sbz);
    sbG.rotation.y = sbYaw;
    const bumpGeo = new THREE.CylinderGeometry(0.32, 0.32, 8.2, 10, 1, false, 0, Math.PI);
    bumpGeo.rotateZ(Math.PI * 0.5);
    bumpGeo.scale(1, 0.22, 1);
    const bumpMesh = new THREE.Mesh(bumpGeo, bank.darkConcrete);
    bumpMesh.receiveShadow = true;
    sbG.add(bumpMesh);
    for (let st = -3.4; st <= 3.5; st += 1.15) {
      box(sbG, [0.46, 0.018, 0.52], [st, 0.068, 0], bank.roadLineWhite, { castShadow: false });
    }
    staticG.add(sbG);
  }
  // South side (`+1`): leave exact 7.6m curb-cut driveway apron right at Govt. Pioneer Women's College Main Gate (x ≈ -138.1)!
  addSidewalkAlongPolyline(southCentralWestPts, 4.3, 1, {
    walkWidth: 1.85, curbMat: bank.curbBlackYellow, addGrates: true,
    skipRangeFn: (mx, mz) => skipHajiSouthCentral(mx, mz) || skipCharRastaSidewalk(mx, mz) || Math.abs(mx - (-138.1)) < 4.5,
  });
  // North side (`-1`): leave clean 5.6m T-junction mouth for Fire Brigade Road (`x ≈ -75.0`)!
  addSidewalkAlongPolyline(southCentralWestPts, 4.3, -1, {
    walkWidth: 2.1, curbMat: bank.curbBlackYellow, addGrates: true,
    skipRangeFn: (mx, mz) => skipHajiSouthCentral(mx, mz) || skipCharRastaSidewalk(mx, mz) || Math.abs(mx - (-75.0)) < 3.4,
  });

  // Fire Brigade Road (`ফায়ার ব্রিগেড রোড`) T-Junction branching North from S Central Rd at x = -75.0 (`step_8.png` & `07_choice_cosmetics_t_jnc.jpg`!)
  {
    const fbPts = sampleSpline2D([[-75.0, -359.5], [-74.4, -384.0], [-73.8, -412.5]], 12);
    addSmoothRoadRibbon(fbPts, 4.8, 0.0055);
    addSidewalkAlongPolyline(fbPts, 2.4, 1, { walkWidth: 1.15, curbMat: bank.curbBlackYellow, skipRangeFn: (_mx, mz) => mz > -367.5 });
    addSidewalkAlongPolyline(fbPts, 2.4, -1, { walkWidth: 1.15, curbMat: bank.curbBlackYellow, skipRangeFn: (_mx, mz) => mz > -367.5 });
  }

  // 1b. BABU KHAN ROAD (South [-188,-286] -> S Central × Babu Khan (-180.3,-388.5) -> Commerce College Gate (-173,-456.5) -> Upper Jessore [-165,-515] -> North to R37 [-161.6,-549.8])
  // Runs South->North (`dz < 0`), so `sideSign = +1` is WEST, `sideSign = -1` is EAST (Commerce College Gate side)!
  const skipUpperJessoreJnc = (mx, mz) => Math.hypot(mx - (-165.0), mz - (-515.0)) < 12.6;
  const babuKhanPts = sampleSpline2D([
    [-188.0, -286.0],
    [-184.1, -308.9],
    [-182.0, -352.0],
    [-180.3, -388.5],
    [-177.9, -411.8],
    [-174.8, -441.8],
    [-171.4, -469.8],
    [-166.9, -502.3],
    [-165.0, -515.0],
    [-164.4, -527.0],
    [-161.6, -549.8],
  ], 64);
  addSmoothRoadRibbon(babuKhanPts, 8.8, 0.007);
  addRoadMarkings(babuKhanPts.filter(([, pz]) => pz >= -377.5), 8.8, { dashedYellow: true, whiteEdges: true, y: 0.012 });
  addRoadMarkings(babuKhanPts.filter(([, pz]) => pz <= -399.5 && pz >= -504.5), 8.8, { dashedYellow: true, whiteEdges: true, y: 0.012 });
  addRoadMarkings(babuKhanPts.filter(([, pz]) => pz <= -526.0), 8.8, { dashedYellow: true, whiteEdges: true, y: 0.012 });
  addSidewalkAlongPolyline(babuKhanPts, 4.4, 1, {
    walkWidth: 2.1, curbMat: bank.curbBlackYellow, addGrates: true,
    skipRangeFn: (mx, mz) => skipCharRastaSidewalk(mx, mz) || skipUpperJessoreJnc(mx, mz) || Math.abs(mz - (-465.2)) < 3.4 || mz < -545.0,
  });
  addSidewalkAlongPolyline(babuKhanPts, 4.4, -1, {
    walkWidth: 2.1, curbMat: bank.curbBlackYellow, addGrates: true,
    skipRangeFn: (mx, mz) => skipCharRastaSidewalk(mx, mz) || skipUpperJessoreJnc(mx, mz) || Math.abs(mz - (-456.5)) < 5.6 || mz < -545.0,
  });

  // 1b-ii. REAL 1:1 OPEN JUNCTION: BABU KHAN RD × UPPER JESSORE RD × SHAMSUR RAHMAN RD (-165.0, -515.0)
  //        Direct link from Azam Khan Govt. Commerce College straight East onto Upper Jessore Rd -> Khulna Circuit House Maidan (বড় মাঠ)!
  {
    const UJX = -165.0, UJZ = -515.0;
    const ujDiscGeo = new THREE.CircleGeometry(10.8, 48);
    ujDiscGeo.rotateX(-Math.PI * 0.5);
    ujDiscGeo.translate(UJX, 0.0082, UJZ);
    applyWorldPlanarUV(ujDiscGeo, PITCH_UV_SCALE);
    const ujDiscMesh = new THREE.Mesh(ujDiscGeo, bank.asphalt);
    ujDiscMesh.receiveShadow = true;
    staticG.add(ujDiscMesh);

    // Authentic May 2024 Street View SE curved white flare edge line guiding traffic turning right toward Circuit House Maidan (`step_14_shot_1`)
    for (let k = 0; k < 8; k++) {
      const a0 = -Math.PI * 0.5 + (k / 8) * (Math.PI * 0.48);
      const a1 = -Math.PI * 0.5 + ((k + 1) / 8) * (Math.PI * 0.48);
      const am = (a0 + a1) * 0.5;
      const fx = (UJX + 8.8) - Math.cos(am) * 4.4;
      const fz = (UJZ + 8.6) + Math.sin(am) * 4.4;
      addFlatRoadStripe(0.13, 0.88, fx, 0.0125, fz, bank.roadLineWhite, am);
    }

    // UNIFIED 1:1 MAY 2024 STREET VIEW UPPER JESSORE ROAD (আপার যশোর রোড · কমার্স কলেজ -> বড় মাঠ / সার্কিট হাউজ!)
    // Continuous 8.4m dark charcoal-pitch asphalt + solid double-yellow centerline all the way to Circuit House Rd (+109, -521)!
    // Fits flush (±4.2m) inside `khulna_circuit_house_maidan.glb`'s own hex-paver sidewalks & black-yellow striped curbs (`x = -95 .. +109`)!
    const upperJessoreLinkPts = sampleSpline2D([
      [-165.0, -515.0],
      [-146.0, -516.3],
      [-126.0, -517.4],
      [-110.0, -518.0],
      [-95.0,  -517.6],
      [-66.5,  -516.8],
      [-38.0,  -516.0],
      [1.0,    -519.0],
      [40.0,   -522.0],
      [74.5,   -521.5],
      [109.0,  -521.0],
    ], 78);
    addSmoothRoadRibbon(upperJessoreLinkPts, 8.4, 0.0092);
    // Authentic May 2024 Street View SOLID DOUBLE-YELLOW CENTERLINE + Crisp White Edge Stripes (`final_step_23.png` & `step_21_shot_1.png`!)
    {
      const markPts = upperJessoreLinkPts.filter(([px]) => px >= -154.0 && px <= 104.5);
      for (let i = 0; i < markPts.length - 1; i++) {
        const [x0, z0] = markPts[i];
        const [x1, z1] = markPts[i + 1];
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        if (segLen < 0.35) continue;
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        const yaw = Math.atan2(x1 - x0, z1 - z0);
        const nx = (z1 - z0) / segLen, nz = -(x1 - x0) / segLen;
        for (const dyOff of [-0.14, 0.14]) {
          addFlatRoadStripe(0.11, segLen + 0.09, mx + nx * dyOff, 0.0138, mz + nz * dyOff, bank.roadLineYellow, yaw);
        }
        // Leave clean curb-edge stripe breaks at Advocate Manjirul Ilam / Fire Brigade (-38) & Haji Mohsin (-16.8) T-mouths
        const atNorthBranch = Math.abs(mx - (-38.0)) < 4.5 || Math.abs(mx - 40.0) < 3.6;
        const atSouthBranch = Math.abs(mx - (-16.8)) < 4.5 || Math.abs(mx - (-118.0)) < 3.5;
        if (!atNorthBranch) addFlatRoadStripe(0.11, segLen + 0.09, mx + nx * 3.86, 0.0138, mz + nz * 3.86, bank.roadLineWhite, yaw);
        if (!atSouthBranch) addFlatRoadStripe(0.11, segLen + 0.09, mx - nx * 3.86, 0.0138, mz - nz * 3.86, bank.roadLineWhite, yaw);
      }
    }
    // Note: runs West->East (`dx > 0`), so `sideSign = +1` is NORTH (`nz < 0`), `sideSign = -1` is SOUTH (`nz > 0`, Commerce College North side!)
    // Sidewalks extend flush to x = -94.2 so brick footpath locks seamlessly onto Circuit House Maidan GLB's hex pavers with ZERO gap!
    addSidewalkAlongPolyline(upperJessoreLinkPts, 4.2, 1, {
      walkWidth: 2.35, curbMat: bank.curbBlackYellow, addGrates: true,
      skipRangeFn: (mx, mz) => skipUpperJessoreJnc(mx, mz) || mx > -94.2,
    });
    addSidewalkAlongPolyline(upperJessoreLinkPts, 4.2, -1, {
      walkWidth: 2.35, curbMat: bank.curbBlackYellow, addGrates: true,
      // Clean 6.8m curb-cut driveway apron at Azam Khan Commerce College North Gate (x = -118.0)!
      skipRangeFn: (mx, mz) => skipUpperJessoreJnc(mx, mz) || mx > -94.2 || Math.abs(mx - (-118.0)) < 3.6,
    });
    // Flush concrete apron connecting Commerce College North Gate (-118, -503) directly onto Upper Jessore Rd (-118, -513.5)!
    box(staticG, [6.6, 0.162, 10.6], [-118.0, 0.081, -508.2], bank.footpath, { castShadow: false, uvScale: 2.4 });
    addWalkableSlab(-118.0, -508.2, 6.8, 10.8, 0, 0.162);

    // SHAMSUR RAHMAN ROAD WEST LINK (`R24`: [-165,-515] -> [-229.3,-518.7]) with striped KCC curbs & brick footpaths!
    const shamsurNorthWestPts = sampleSpline2D([
      [-165.0, -515.0],
      [-186.0, -516.3],
      [-207.8, -517.6],
      [-229.3, -518.7],
    ], 18);
    addSmoothRoadRibbon(shamsurNorthWestPts, 7.2, 0.0068);
    addRoadMarkings(shamsurNorthWestPts.filter(([px]) => px <= -175.8), 7.2, { dashedYellow: false, whiteEdges: true, y: 0.012 });
    addSidewalkAlongPolyline(shamsurNorthWestPts, 3.6, 1, {
      walkWidth: 1.75, curbMat: bank.curbBlackYellow, skipRangeFn: (mx, mz) => skipUpperJessoreJnc(mx, mz),
    });
    addSidewalkAlongPolyline(shamsurNorthWestPts, 3.6, -1, {
      walkWidth: 1.75, curbMat: bank.curbBlackYellow, skipRangeFn: (mx, mz) => skipUpperJessoreJnc(mx, mz),
    });

    // Crisp 4-way Zebra Crosswalks framing the open Babu Khan Rd × Upper Jessore Rd junction!
    addZebraCrosswalk(UJX + 10.2, UJZ - 0.7, Math.PI * 0.5 + 0.06, 6.4);
    addZebraCrosswalk(UJX - 10.0, UJZ - 0.6, -Math.PI * 0.5 + 0.06, 5.4);
    addZebraCrosswalk(UJX - 0.6,  UJZ + 10.0, 0.12, 6.4);
    addZebraCrosswalk(UJX + 0.4,  UJZ - 10.2, 0.08, 6.2);

    // Snug KCC KWASA manhole covers along the Upper Jessore Rd link
    for (const [mhx, mhz] of [[-165.0, -515.0], [-142.0, -516.5], [-116.0, -517.8], [-98.5, -517.6]]) {
      const colM = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 0.010, 18), bank.concrete);
      colM.position.set(mhx, 0.009, mhz); colM.receiveShadow = true; staticG.add(colM);
      const capM = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.43, 0.014, 18), kwasaManholeMat);
      capM.position.set(mhx, 0.012, mhz); capM.receiveShadow = true; dynamicG.add(capM);
    }
    // Fully paved 4-Corner Herringbone Brick Junction Aprons + Corner KCC Planter & Bollards around Babu Khan Rd × Upper Jessore Rd (-165, -515)!
    // Eliminates ALL bare smooth grey ground slabs visible in `roadlink_02` left & right foreground while keeping 100% of roadways & crosswalks open!
    {
      // NE corner apron (trimmed cleanly East of Babu Khan Rd North zebra crosswalk `frame_10.jpg`!)
      box(staticG, [10.4, 0.16, 4.6], [-153.0, 0.08, -524.0], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(staticG, [9.2, 0.18, 0.22], [-152.6, 0.09, -521.75], bank.curbBlackYellow, { castShadow: false });
      // SE corner apron (wrapping cleanly around Mahmud Sir's blue corrugated tin shed to Babu Khan Rd East curb!)
      box(staticG, [10.4, 0.16, 5.8], [-155.2, 0.08, -509.1], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(staticG, [8.6, 0.18, 0.22], [-154.4, 0.09, -511.92], bank.curbBlackYellow, { castShadow: false });
      // NW & SW corner brick paving aprons
      box(staticG, [9.5, 0.16, 4.2], [-177.2, 0.08, -523.8], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(staticG, [9.5, 0.16, 4.6], [-177.5, 0.08, -508.2], bank.footpath, { castShadow: false, uvScale: 1.55 });
      // Lush red-brick KCC corner planter bed & flowering shrubs tucked cleanly beneath the NE green directional highway signboard!
      box(staticG, [3.2, 0.34, 1.05], [-156.2, 0.25, -523.6], porticoBrickMat, { castShadow: false });
      box(staticG, [2.95, 0.28, 0.82], [-156.2, 0.32, -523.6], durbaTurfMat, { castShadow: false });
      for (const [fxC, uC] of [[-157.2, TRIPO_IXORA_URL], [-156.2, KHULNA_BOUGAINVILLEA_URL], [-155.2, TRIPO_IXORA_URL]]) {
        tripoFoliage.add(uC, fxC, 0.42, -523.6, 0.78, fxC, { swayAmp: 0.02, castShadow: false, maxDist: 170 });
      }
      // Classic KCC black-and-yellow striped steel corner pedestrian safety bollards (cleanly behind curbs — 0 roadway interference!)
      for (const [bxP, bzP] of [[-159.4, -522.1], [-158.0, -522.1], [-159.0, -511.6], [-157.6, -511.6]]) {
        cylinder(staticG, 0.065, 0.072, 0.78, [bxP, 0.55, bzP], bank.steelDark, 8);
        cylinder(staticG, 0.068, 0.068, 0.14, [bxP, 0.76, bzP], bank.roadLineYellow, 8);
        cylinder(staticG, 0.068, 0.068, 0.12, [bxP, 0.46, bzP], bank.roadLineYellow, 8);
      }
    }

    // TRUE 4-Channel PBR Texture Library (`Albedo + Calibrated Subtle Normal + Spatial Roughness + Cavity AO`) for real Khulna walls & shops!
    const load4ChTex = (url, isColor = true, isAO = false) => {
      const t = loadDistrictWebpTexture(url, isColor);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 16;
      if (isAO) t.channel = 0;
      return t;
    };
    const ujPlastMap = load4ChTex('./assets/commerce_college/textures/khulna_smooth_plaster.webp', true);
    const ujPlastN   = load4ChTex('./assets/commerce_college/textures/khulna_smooth_plaster_n.webp', false);
    const ujPlastR   = load4ChTex('./assets/commerce_college/textures/khulna_smooth_plaster_r.webp', false);
    const ujPlastAO  = load4ChTex('./assets/commerce_college/textures/khulna_smooth_plaster_ao.webp', false, true);

    const ujShutMap  = load4ChTex('./assets/commerce_college/textures/khulna_rolling_shutter.webp', true);
    const ujShutN    = load4ChTex('./assets/commerce_college/textures/khulna_rolling_shutter_n.webp', false);
    const ujShutR    = load4ChTex('./assets/commerce_college/textures/khulna_rolling_shutter_r.webp', false);
    const ujShutAO   = load4ChTex('./assets/commerce_college/textures/khulna_rolling_shutter_ao.webp', false, true);

    const ujBrickMap = load4ChTex('./assets/commerce_college/textures/khulna_exposed_grey_brick.webp', true);
    const ujBrickN   = load4ChTex('./assets/commerce_college/textures/khulna_exposed_grey_brick_n.webp', false);
    const ujBrickR   = load4ChTex('./assets/commerce_college/textures/khulna_exposed_grey_brick_r.webp', false);
    const ujBrickAO  = load4ChTex('./assets/commerce_college/textures/khulna_exposed_grey_brick_ao.webp', false, true);

    const makeUjPbrPlaster = (hexStr, _seedVal, { rough = 1.0, normalScale = 0.28, envI = 0.66 } = {}) => {
      const mat = new THREE.MeshStandardMaterial({
        map: ujPlastMap,
        normalMap: ujPlastN,
        normalScale: new THREE.Vector2(normalScale, normalScale),
        roughnessMap: ujPlastR,
        aoMap: ujPlastAO,
        aoMapIntensity: 0.72,
        color: new THREE.Color(hexStr),
        roughness: rough,
        metalness: 0.02,
        envMapIntensity: envI,
      });
      applyKhulnaWallWeatheringShader(mat);
      mat.userData.uvScale = 3.6;
      mat.userData._origNormalMap = ujPlastN;
      mat.userData._origRoughnessMap = ujPlastR;
      mat.userData._baseEnvIntensity = envI;
      bank.pbrMats.push(mat);
      return mat;
    };
    const makeUjCorrugatedMat = (baseHex, darkHex, seedIdx, rough = 1.0, metal = 0.44, usePhotoShutter = false) => {
      if (usePhotoShutter) {
        const mat = new THREE.MeshStandardMaterial({
          map: ujShutMap,
          normalMap: ujShutN,
          normalScale: new THREE.Vector2(0.85, 0.85),
          roughnessMap: ujShutR,
          aoMap: ujShutAO,
          aoMapIntensity: 0.86,
          color: new THREE.Color(baseHex),
          roughness: rough,
          metalness: metal,
          envMapIntensity: 1.18,
        });
        mat.userData.uvScale = 2.3;
        mat.userData._origNormalMap = ujShutN;
        mat.userData._origRoughnessMap = ujShutR;
        mat.userData._baseEnvIntensity = 1.18;
        bank.pbrMats.push(mat);
        return mat;
      }
      const t = makeCorrugatedShutterTex(baseHex, darkHex, seedIdx);
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: metal, envMapIntensity: 0.92 });
      attachDerivedPBRMaps(mat, t, { strength: 1.85, roughBase: rough, normalScale: 0.58 });
      mat.userData._origNormalMap = mat.normalMap;
      mat.userData._origRoughnessMap = mat.roughnessMap;
      mat.userData._baseEnvIntensity = 0.92;
      bank.pbrMats.push(mat);
      return mat;
    };
    // Authentic weathered Khulna tea-stall glazed ceramic tile counter (muted ivory & slate-blue tiles w/ bottom floor-splash patina & real grout PBR!)
    const makeTeaCounterTileMat = () => {
      const W = 256, H = 256;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const cx = cv.getContext('2d');
      const rndT = seeded(61823);
      cx.fillStyle = '#9e9b92'; cx.fillRect(0, 0, W, H);
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const isBand = r === 1 || r === 6;
          const vOff = Math.round((rndT() - 0.5) * 10);
          cx.fillStyle = isBand
            ? `rgb(${48 + vOff},${78 + vOff},${96 + vOff})`
            : `rgb(${204 + vOff},${206 + vOff},${202 + vOff})`;
          cx.fillRect(c * 32 + 2, r * 32 + 2, 28, 28);
          cx.fillStyle = 'rgba(255,255,255,0.14)';
          cx.fillRect(c * 32 + 3, r * 32 + 3, 26, 3);
        }
      }
      // Subtle realistic tea-stall grime & lower rain/foot-scuff splash gradient near counter base
      const gGrime = cx.createLinearGradient(0, H * 0.65, 0, H);
      gGrime.addColorStop(0, 'rgba(55,48,38,0.0)');
      gGrime.addColorStop(1, 'rgba(42,36,28,0.42)');
      cx.fillStyle = gGrime; cx.fillRect(0, H * 0.65, W, H * 0.35);
      const tx = new THREE.CanvasTexture(cv);
      tx.colorSpace = THREE.SRGBColorSpace;
      tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
      tx.anisotropy = 16;
      const mat = new THREE.MeshPhysicalMaterial({
        map: tx, roughness: 0.32, metalness: 0.04, clearcoat: 0.52, clearcoatRoughness: 0.22, envMapIntensity: 0.95,
      });
      attachDerivedPBRMaps(mat, tx, { strength: 1.75, roughBase: 0.34, normalScale: 0.44 });
      mat.userData._origNormalMap = mat.normalMap;
      mat.userData._origRoughnessMap = mat.roughnessMap;
      mat.userData._baseEnvIntensity = 0.95;
      bank.pbrMats.push(mat);
      return mat;
    };

    // 4 Real Photographic 4-Channel PBR Roadside Compound Wall Bays (matching May 2024 Khulna Street View `final_step_23.png` & `final_step_103.png` — ZERO religious/political text!)
    const makePhotoRoadWallMat = (basePath, { color = 0xeae6de, normScale = 0.55, repX = 1.0, repY = 1.0, envI = 0.64 } = {}) => {
      const mMap = load4ChTex(`${basePath}.webp`, true);
      const mN   = load4ChTex(`${basePath}_n.webp`, false);
      const mR   = load4ChTex(`${basePath}_r.webp`, false);
      const mAO  = load4ChTex(`${basePath}_ao.webp`, false, true);
      for (const tx of [mMap, mN, mR, mAO]) tx.repeat.set(repX, repY);
      const mat = new THREE.MeshStandardMaterial({
        map: mMap, normalMap: mN, normalScale: new THREE.Vector2(normScale, normScale),
        roughnessMap: mR, aoMap: mAO, aoMapIntensity: 0.82,
        color, roughness: 1.0, metalness: 0.02, envMapIntensity: envI,
      });
      mat.userData._origNormalMap = mN;
      mat.userData._origRoughnessMap = mR;
      mat.userData._baseEnvIntensity = envI;
      bank.pbrMats.push(mat);
      return mat;
    };
    const ujRealWallA = makePhotoRoadWallMat('./assets/commerce_college/textures/khulna_roadwall_a', { color: 0xe6e2d8, normScale: 0.62, repX: 1.6, repY: 0.96 });
    const ujRealWallB = makePhotoRoadWallMat('./assets/commerce_college/textures/khulna_roadwall_b', { color: 0xdedad0, normScale: 0.42, repX: 1.0, repY: 1.0 });
    const ujRealWallC = makePhotoRoadWallMat('./assets/commerce_college/textures/khulna_roadwall_b', { color: 0xd0ccc2, normScale: 0.45, repX: 1.0, repY: 1.0 });
    const ujRealPosterStripMat = makePhotoRoadWallMat('./assets/commerce_college/textures/khulna_street_posters_collage', { color: 0xe4e0d8, normScale: 0.48, repX: 1.25, repY: 0.85, envI: 0.78 });
    // Torn-paper irregular alphaMask so wall poster clusters blend organically onto weathered masonry (ZERO sharp square sticker borders!)
    const ujRealPosterWallMat = (() => {
      const m = ujRealPosterStripMat.clone();
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
      const cx = cv.getContext('2d');
      const rP = seeded(61909);
      cx.fillStyle = '#000'; cx.fillRect(0, 0, 128, 128);
      cx.fillStyle = '#fff';
      // 6 overlapping organically torn rectangular flyers composing a realistic Khulna roadside poster cluster
      for (const [rx, ry, rw, rh] of [[8, 12, 42, 54], [46, 8, 44, 58], [84, 16, 36, 48], [14, 62, 46, 56], [56, 58, 44, 58], [88, 66, 32, 48]]) {
        cx.fillRect(rx, ry, rw, rh);
        // Subtle ragged torn notches along top/bottom flyer corners
        cx.fillStyle = '#000';
        for (let k = 0; k < 4; k++) {
          cx.beginPath();
          cx.arc(rx + rP() * rw, ry + (k % 2 === 0 ? 0 : rh), 2.5 + rP() * 4.5, 0, Math.PI * 2);
          cx.fill();
        }
        cx.fillStyle = '#fff';
      }
      const aTex = new THREE.CanvasTexture(cv);
      m.alphaMap = aTex;
      m.transparent = true;
      m.alphaTest = 0.28;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -2;
      m.polygonOffsetUnits = -2;
      m.userData._origNormalMap = ujRealPosterStripMat.userData._origNormalMap;
      m.userData._origRoughnessMap = ujRealPosterStripMat.userData._origRoughnessMap;
      m.userData._baseEnvIntensity = 0.78;
      bank.pbrMats.push(m);
      return m;
    })();
    const ujWeatheredBrickMat = new THREE.MeshStandardMaterial({
      map: ujBrickMap, normalMap: ujBrickN, normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: ujBrickR, aoMap: ujBrickAO, aoMapIntensity: 0.86,
      color: 0xb68a7a, roughness: 1.0, metalness: 0.02, envMapIntensity: 0.58,
    });
    ujWeatheredBrickMat.userData.uvScale = 2.0;
    ujWeatheredBrickMat.userData._origNormalMap = ujBrickN;
    ujWeatheredBrickMat.userData._origRoughnessMap = ujBrickR;
    ujWeatheredBrickMat.userData._baseEnvIntensity = 0.58;
    bank.pbrMats.push(ujWeatheredBrickMat);

    // Subtle sun-faded hand-painted civic panel blended naturally onto weathered Khulna masonry (used sparingly every 4th bay!)
    const makeWeatheredCivicPanelMat = (idx) => {
      const W = 512, H = 256;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const cx = cv.getContext('2d');
      const r = seeded(61200 + idx * 37);
      cx.fillStyle = '#c8c2b5'; cx.fillRect(0, 0, W, H);
      // Heavy authentic Khulna tropical monsoon algae & rainwater streaks dripping down from top coping
      for (let i = 0; i < 110; i++) {
        const sx = r() * W, sw = 2 + r() * 14, sh = 35 + r() * 175;
        const g = cx.createLinearGradient(sx, 0, sx, sh);
        g.addColorStop(0, `rgba(34,38,32,${(0.10 + r() * 0.16).toFixed(3)})`);
        g.addColorStop(1, 'rgba(34,38,32,0)');
        cx.fillStyle = g; cx.fillRect(sx, 0, sw, sh);
      }
      // Subtle sun-faded dusty mortar patches & bottom muddy rain-splash stain
      const gBot = cx.createLinearGradient(0, H - 62, 0, H);
      gBot.addColorStop(0, 'rgba(38,40,36,0)');
      gBot.addColorStop(0.45, 'rgba(36,38,36,0.68)');
      gBot.addColorStop(1, 'rgba(26,28,26,0.92)');
      cx.fillStyle = gBot; cx.fillRect(0, H - 62, W, 62);
      // Muted sun-bleached weathered hand-brushed border & lettering (NOT neon crisp digital ink!)
      cx.strokeStyle = 'rgba(130,52,44,0.62)'; cx.lineWidth = 5;
      cx.strokeRect(28, 30, W - 56, H - 96);
      const entries = [
        ['খুলনা সিটি কর্পোরেশন', 'পরিচ্ছন্ন শহর গড়ুন · নির্ধারিত স্থানে ময়লা ফেলুন', 'rgba(22,82,58,0.78)'],
        ['সবুজ খুলনা · বৃক্ষরোপণ', 'গাছ লাগান, পরিবেশ বাঁচান · আপার যশোর রোড', 'rgba(30,92,50,0.76)'],
        ['ইয়াং বয়েজ ক্লাব · খুলনা', 'ক্রীড়াই শক্তি · সুস্থ বিনোদন ও ক্রীড়াঙ্গন', 'rgba(36,62,110,0.78)'],
        ['শিক্ষা জাতির মেরুদণ্ড', 'আযম খান সরকারি কমার্স কলেজ সড়ক', 'rgba(128,42,38,0.78)'],
      ];
      const [h1, h2, col] = entries[idx % entries.length];
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillStyle = col; cx.font = 'bold 31px "Noto Sans Bengali", sans-serif';
      cx.fillText(h1, W * 0.5, 92, W - 96);
      cx.fillStyle = 'rgba(42,46,48,0.74)'; cx.font = 'bold 19px "Noto Sans Bengali", sans-serif';
      cx.fillText(h2, W * 0.5, 138, W - 96);
      // Subtle plaster flaking specks over paint so text looks genuinely painted onto old wall
      for (let i = 0; i < 420; i++) {
        cx.fillStyle = `rgba(204,198,184,${(0.18 + r() * 0.35).toFixed(2)})`;
        cx.fillRect(r() * W, r() * (H - 48), 1 + r() * 4, 1 + r() * 3);
      }
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 16;
      const mat = new THREE.MeshStandardMaterial({
        map: tex, normalMap: ujPlastN, normalScale: new THREE.Vector2(0.32, 0.32),
        roughnessMap: ujPlastR, aoMap: ujPlastAO, aoMapIntensity: 0.72,
        roughness: 1.0, metalness: 0.01, envMapIntensity: 0.62,
      });
      mat.userData._origNormalMap = ujPlastN;
      mat.userData._origRoughnessMap = ujPlastR;
      mat.userData._baseEnvIntensity = 0.62;
      bank.pbrMats.push(mat);
      return mat;
    };
    const ujWallWhiteMat = makeUjPbrPlaster('#cbc5b8', 61101, { rough: 1.0, normalScale: 0.28 });
    const ujWallTrimMat = makeUjPbrPlaster('#8c433a', 61102, { rough: 1.0, normalScale: 0.30 });
    const ujWallBaseMat = makeUjPbrPlaster('#363a3e', 61103, { rough: 1.0, normalScale: 0.32 });
    const ujCivicBayMats = [0, 1, 2, 3].map(makeWeatheredCivicPanelMat);
    const ujWallBaysPool = [ujRealWallB, ujRealWallA, ujRealWallC, null, ujRealWallA, ujRealWallB];
    // Lush green tropical lawn ground replacing bare grey void behind North compound wall (`x = -100 .. -44, z = -556 .. -524.5`)!
    box(staticG, [56.0, 0.06, 31.5], [-72.0, 0.03, -540.2], durbaTurfMat, { castShadow: false, uvScale: 12.0 });
    let bayCount = 0;
    const weedMatUJ = new THREE.MeshStandardMaterial({ color: 0x425b2c, roughness: 0.88, metalness: 0.01 });
    for (let wx = -152.0; wx <= -50.5; wx += 4.5) {
      // Leave clean 4.5m open pedestrian/club gate mouth into Young Boys Club compound at wx = -75.5
      if (Math.abs(wx - (-75.5)) < 2.2) {
        box(staticG, [0.48, 2.55, 0.48], [wx, 1.27, -525.15], ujWallWhiteMat);
        box(staticG, [0.56, 0.14, 0.56], [wx, 2.58, -525.15], ujWallTrimMat);
        box(staticG, [0.48, 2.55, 0.48], [wx + 4.5, 1.27, -525.15], ujWallWhiteMat);
        box(staticG, [0.56, 0.14, 0.56], [wx + 4.5, 2.58, -525.15], ujWallTrimMat);
        // Folded-open wrought-iron twin club gate leaves framing the open 4.5m entrance (100% walkable!)
        for (const sideX of [wx + 0.34, wx + 4.16]) {
          box(staticG, [0.06, 1.85, 1.35], [sideX, 1.02, -525.95], ironFenceMat);
          box(staticG, [0.08, 0.08, 1.38], [sideX, 1.94, -525.95], bank.steelDark);
        }
        addSignBox(dynamicG, bank, {
          title: 'ইয়াং বয়েজ ক্লাব · খুলনা',
          subtitle: 'YOUNG BOYS CLUB · UPPER JESSORE RD',
          bg: '#0c523e', fg: '#f4f2ea', accent: '#e5c452', width: 420, height: 100, align: 'center',
          dayEmissive: 0.0, nightEmissive: 0.24,
        }, [wx + 2.25, 2.75, -525.15], 0, 4.6, 0.72);
        continue;
      }
      box(staticG, [4.52, 2.05, 0.28], [wx + 2.25, 1.02, -525.15], ujWallWhiteMat);
      box(staticG, [4.58, 0.13, 0.36], [wx + 2.25, 2.09, -525.15], bayCount % 3 === 0 ? ujWeatheredBrickMat : ujWallTrimMat);
      box(staticG, [0.36, 2.20, 0.40], [wx, 1.10, -525.15], bayCount % 4 === 1 ? ujWeatheredBrickMat : ujWallWhiteMat);
      box(staticG, [0.42, 0.11, 0.46], [wx, 2.22, -525.15], ujWallTrimMat);
      // Real Photographic 4-Channel PBR Khulna Roadside Wall Surface alternating organically across bays!
      const chosenBayMat = ujWallBaysPool[bayCount % ujWallBaysPool.length] || ujCivicBayMats[(bayCount >> 1) % ujCivicBayMats.length];
      const bPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.16, 1.96), chosenBayMat);
      bPlane.position.set(wx + 2.25, 1.02, -524.99);
      bPlane.receiveShadow = true;
      dynamicG.add(bPlane);
      // Authentic pasted Khulna torn-edge coaching flyer cluster (irregular torn paper alphaMap + 4-ch PBR paper specular!)
      if (bayCount % 3 === 2) {
        const pW = 1.65 + (bayCount % 2) * 0.45;
        const pH = 1.04 + (bayCount % 3) * 0.10;
        const pPatch = new THREE.Mesh(new THREE.PlaneGeometry(pW, pH), ujRealPosterWallMat);
        pPatch.position.set(wx + 1.55 + (bayCount % 2) * 1.15, 1.14, -524.975);
        pPatch.receiveShadow = true;
        dynamicG.add(pPatch);
      }
      // Natural roadside weed/grass tufts sprouting along the wall-footpath crack (`final_step_23.png`!)
      if (bayCount % 2 === 0) {
        box(staticG, [0.48, 0.14, 0.14], [wx + 1.2 + (bayCount % 3) * 0.85, 0.20, -524.92], weedMatUJ, { castShadow: false });
      }
      bayCount++;
    }
    addWallBaseAOStrip(dynamicG, 75.5, 0.44, [-114.2, 0.16, -524.96], 0);
    addWallBaseAOStrip(dynamicG, 24.5, 0.44, [-58.5,  0.16, -524.96], 0);
    addOBB(-114.0, -525.15, 76.0, 0.55, 0, 2.4);
    addOBB(-58.5,  -525.15, 24.5, 0.55, 0, 2.4);

    // REAL 1:1 MAY 2024 STREET VIEW `ইয়াং বয়েজ ক্লাব` 2-Story Weathered PBR Clubhouse inside the lush green compound (`cx = -74, cz = -538.5`!)
    {
      const ycX = -74.0, ycZ = -538.5;
      const ycCreamMat = makeUjPbrPlaster('#e4decb', 61111, { rough: 0.85, streak: 0.24 });
      const ycMintMat = makeUjPbrPlaster('#9bc0a5', 61112, { rough: 0.83, streak: 0.20 });
      const ycRoofMat = makeUjPbrPlaster('#2c5c4c', 61113, { rough: 0.76, streak: 0.14 });
      box(staticG, [16.8, 6.8, 8.6], [ycX, 3.4, ycZ], ycCreamMat);
      box(staticG, [17.0, 0.55, 8.8], [ycX, 0.28, ycZ], ujWallBaseMat);
      box(staticG, [17.1, 2.2, 8.75], [ycX, 5.15, ycZ], ycMintMat);
      box(staticG, [17.6, 0.26, 9.4], [ycX, 3.45, ycZ], ujWallWhiteMat);
      box(staticG, [17.8, 0.42, 9.6], [ycX, 6.95, ycZ], ycRoofMat);
      // 3D Framed & Grilled Windows (`addLocalGrilledWindow`) + concrete sunshades + front veranda piers & porch downlights!
      for (const ox of [-6.0, -2.0, 2.0, 6.0]) {
        box(staticG, [0.36, 3.3, 0.36], [ycX + ox, 1.65, ycZ + 4.95], ujWallWhiteMat);
        addLocalGrilledWindow(staticG, ycX + ox, 5.15, ycZ + 4.42, 1.82, 1.32, 0, ox === -2 || ox === 2);
        addLocalGrilledWindow(staticG, ycX + ox, 1.85, ycZ + 4.35, 1.82, 1.32, 0, true);
        box(staticG, [2.15, 0.12, 0.42], [ycX + ox, 5.90, ycZ + 4.58], ujWallWhiteMat, { castShadow: false });
      }
      // 2F open veranda parapet & railing
      box(staticG, [14.5, 0.18, 1.6], [ycX, 3.35, ycZ + 4.8], ycRoofMat);
      box(staticG, [14.4, 0.88, 0.16], [ycX, 3.88, ycZ + 5.45], ycCreamMat);
      box(staticG, [14.5, 0.08, 0.22], [ycX, 4.36, ycZ + 5.45], ujWallTrimMat);
      cylinder(dynamicG, 0.09, 0.09, 0.06, [ycX - 3.0, 3.22, ycZ + 4.8], bank.lampGlow, 8);
      cylinder(dynamicG, 0.09, 0.09, 0.06, [ycX + 3.0, 3.22, ycZ + 4.8], bank.lampGlow, 8);
      // Rooftop black/blue Gazi overhead water tank on steel legs + walkway + rising-damp AO
      cylinder(staticG, 0.56, 0.58, 1.18, [ycX + 4.8, 7.82, ycZ - 1.2], bank.waterTank, 10);
      box(staticG, [4.2, 0.08, 13.0], [ycX, 0.07, -531.5], bank.footpath, { castShadow: false, uvScale: 2.2 });
      addWallBaseAOStrip(dynamicG, 17.0, 0.46, [ycX, 0.08, ycZ + 4.44], 0);
      addOBB(ycX, ycZ, 17.2, 9.2, 0, 7.2);
      // Shade trees & palms with authentic Khulna whitewashed-and-red-banded trunks (`চুনকাম`) framing Young Boys Club lawn!
      const ycLimeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f0, roughness: 0.90 });
      for (const [txY, tzY, thY, uY] of [
        [-88.5, -533.0, 12.2, TRIPO_BAKUL_URL],
        [-58.5, -534.5, 11.8, TRIPO_KRISHNA_URL],
        [-49.0, -529.2, 11.4, TRIPO_BAKUL_URL],
        [-85.0, -546.0, 12.0, TRIPO_ASHOK_URL],
      ]) {
        tripoFoliage.add(uY, txY, 0.06, tzY, thY, txY * 0.3, { swayAmp: 0.025, maxDist: 260 });
        cylinder(staticG, 0.24, 0.26, 0.86, [txY, 0.50, tzY], ycLimeMat, 10);
        cylinder(staticG, 0.25, 0.255, 0.16, [txY, 0.84, tzY], ujWallTrimMat, 10);
        addCircle(txY, tzY, 0.42, thY);
      }
      addCoconutPalm(-63.5, -528.2, 13.5, 0.32, 0.25);
      addCoconutPalm(-82.5, -528.0, 12.8, -0.28, 0.30);
    }

    // REAL 1:1 MAY 2024 STREET VIEW `শাহীন হোটেল (SHAHEEN HOTEL)` & Photoreal Roadside Tea/Snack Stall (`step_21_shot_1`!)
    // Upgraded with Calibrated Smooth 4-Ch PBR Plaster (NO bumpy orange-peel!) + Varied Real Khulna Shutters + Ground Contact AO + Beverage Crates!
    {
      const shHX = -83.5, shHZ = -506.2;
      const shRoseMat = makeUjPbrPlaster('#8d534e', 61121, { rough: 1.0, normalScale: 0.28 });
      const shMintMat = makeUjPbrPlaster('#93ab8e', 61122, { rough: 1.0, normalScale: 0.26 });
      const shSlateMat = makeUjPbrPlaster('#4b5c6b', 61123, { rough: 1.0, normalScale: 0.26 });
      // Varied authentic Khulna rolling steel shutters matching May 2024 Street View (`final_step_103.png`: weathered rust-orange + slate-blue + teal-grey!)
      const shShutRustMat = makeUjCorrugatedMat('#cc886a', '#5a2b1c', 31, 1.0, 0.38, true);
      const shShutBlueMat = makeUjCorrugatedMat('#a2bccf', '#223547', 31, 1.0, 0.42, true);
      const shShutTealMat = makeUjCorrugatedMat('#9ab8ae', '#223b35', 31, 1.0, 0.42, true);
      const shTinAwningMat = makeUjCorrugatedMat('#547565', '#344b40', 32, 0.56, 0.42, false);
      const teaTileMat = makeTeaCounterTileMat();
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9963a, roughness: 0.28, metalness: 0.84, envMapIntensity: 1.35 });
      bank.pbrMats.push(brassMat);
      const teaDisplayTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_tea_stall_counter.webp', true);
      teaDisplayTex.anisotropy = 16;
      const teaDisplayMat = new THREE.MeshStandardMaterial({
        map: teaDisplayTex, roughness: 0.18, metalness: 0.08, envMapIntensity: 0.95,
        emissive: new THREE.Color(0xffdfa8), emissiveMap: teaDisplayTex, emissiveIntensity: 0.22,
      });
      bank.emissiveList.push({ mat: teaDisplayMat, day: 0.20, night: 0.96 });
      const diningIntTex = loadDistrictWebpTexture('./assets/commerce_college/textures/canteen_counter.webp', true);
      diningIntTex.repeat.set(1.0, 0.76);
      diningIntTex.offset.set(0.0, 0.0);
      const diningIntMat = new THREE.MeshStandardMaterial({
        map: diningIntTex, roughness: 0.58, metalness: 0.05,
        emissive: new THREE.Color(0xffe4b4), emissiveMap: diningIntTex, emissiveIntensity: 0.18,
      });
      bank.emissiveList.push({ mat: diningIntMat, day: 0.16, night: 0.82 });

      // Main 3-story rose-terracotta, slate-blue & sage-mint smooth 4-channel PBR stucco facade matching `step_21_shot_1`!
      box(staticG, [20.5, 9.8, 5.2], [shHX, 4.9, shHZ], shRoseMat);
      box(staticG, [20.6, 1.45, 5.3], [shHX, 5.05, shHZ], shSlateMat);
      box(staticG, [20.6, 2.55, 5.3], [shHX, 7.68, shHZ], shMintMat);
      for (const fyH of [3.28, 6.48, 9.85]) {
        box(staticG, [21.0, 0.24, 5.65], [shHX, fyH, shHZ], ujWallWhiteMat);
      }
      // 6 slim terracotta structural pilasters dividing bays + 3D framed grilled windows w/ concrete chhajja sunshades!
      for (let pxS = -9.9; pxS <= 10.0; pxS += 3.96) {
        box(staticG, [0.30, 9.85, 0.30], [shHX + pxS, 4.92, shHZ - 2.66], shRoseMat);
      }
      for (let bx = -7.9; bx <= 8.0; bx += 3.96) {
        addLocalGrilledWindow(staticG, shHX + bx, 4.95, shHZ - 2.68, 1.82, 1.28, Math.PI, Math.round(bx) % 2 === 0);
        addLocalGrilledWindow(staticG, shHX + bx, 8.05, shHZ - 2.68, 1.82, 1.28, Math.PI, Math.round(bx) % 2 !== 0);
        box(staticG, [2.15, 0.11, 0.42], [shHX + bx, 5.68, shHZ - 2.84], ujWallWhiteMat, { castShadow: false });
        box(staticG, [2.15, 0.11, 0.42], [shHX + bx, 8.78, shHZ - 2.84], ujWallWhiteMat, { castShadow: false });
      }
      // Dress the West end-wall (`x = shHX - 10.25`, facing Commerce College) with real 3D grilled side windows, chhajjas & meter box!
      addLocalGrilledWindow(staticG, shHX - 10.32, 4.95, shHZ - 0.5, 1.65, 1.24, -Math.PI * 0.5, true);
      addLocalGrilledWindow(staticG, shHX - 10.32, 8.05, shHZ - 0.5, 1.65, 1.24, -Math.PI * 0.5, false);
      box(staticG, [0.42, 0.11, 2.02], [shHX - 10.48, 5.66, shHZ - 0.5], ujWallWhiteMat, { castShadow: false });
      box(staticG, [0.42, 0.11, 2.02], [shHX - 10.48, 8.76, shHZ - 0.5], ujWallWhiteMat, { castShadow: false });
      box(staticG, [0.22, 0.62, 0.44], [shHX - 10.36, 1.65, shHZ - 1.85], bank.steelDark);
      addWallBaseAOStrip(dynamicG, 5.4, 0.44, [shHX - 10.32, 0.16, shHZ], -Math.PI * 0.5);

      // Ground-floor bays: Authentic Varied Khulna 4-Ch PBR Rolling Shutters (`-3.6` rust-orange, `+3.6` slate-blue) + Half-Open Lit Dining Entrance (`0.0`) + Open Tea Stall (`-7.2`)!
      for (const [sx, sMat] of [[-3.6, shShutRustMat], [3.6, shShutBlueMat]]) {
        box(staticG, [2.95, 2.30, 0.16], [shHX + sx, 1.30, shHZ - 2.62], sMat);
        box(staticG, [3.08, 0.24, 0.26], [shHX + sx, 2.54, shHZ - 2.64], bank.steelDark);
        // Concrete threshold step + bottom steel pull-handle & brass padlock latch
        box(staticG, [3.12, 0.12, 0.42], [shHX + sx, 0.21, shHZ - 2.82], bank.concrete, { castShadow: false });
        box(staticG, [0.34, 0.05, 0.08], [shHX + sx, 0.36, shHZ - 2.71], bank.stainlessChrome, { castShadow: false });
        box(staticG, [0.09, 0.14, 0.09], [shHX + sx + 0.95, 0.24, shHZ - 2.71], brassMat, { castShadow: false });
      }
      // Classic Khulna `TO-LET` paper notice pasted on the rust-orange shutter (`final_step_103.png` authenticity!)
      addSignBox(dynamicG, bank, {
        title: 'TO-LET · দোকান ভাড়া',
        subtitle: 'যোগাযোগ: ০১৭১১-XXXXXX',
        bg: '#f2efe8', fg: '#1e293b', accent: '#991b1b', width: 210, height: 90, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.02,
      }, [shHX - 3.6, 1.56, shHZ - 2.71], Math.PI, 0.52, 0.24);
      // Half-open warm-lit Shaheen Hotel dining entrance (`sx = 0.0`) showing interior food counter & glowing tube light!
      {
        const entX = shHX, entZ = shHZ - 2.62;
        box(staticG, [3.08, 0.24, 0.26], [entX, 2.54, entZ - 0.04], bank.steelDark);
        box(staticG, [2.95, 0.44, 0.16], [entX, 2.22, entZ - 0.02], shShutTealMat); // Half-rolled teal shutter top
        box(staticG, [3.12, 0.12, 0.42], [entX, 0.21, entZ - 0.20], bank.concrete, { castShadow: false });
        // Dark teak door frame jambs + outward-flush warm-lit dining room interior (`canteen_counter.webp`, cropped cleanly!)
        box(staticG, [0.10, 2.15, 0.12], [entX - 1.44, 1.14, entZ - 0.04], teakWoodMat);
        box(staticG, [0.10, 2.15, 0.12], [entX + 1.44, 1.14, entZ - 0.04], teakWoodMat);
        const dBack = new THREE.Mesh(new THREE.PlaneGeometry(2.78, 1.94), diningIntMat);
        dBack.position.set(entX, 1.12, entZ - 0.05);
        dBack.rotation.y = Math.PI;
        dynamicG.add(dBack);
        box(dynamicG, [1.25, 0.05, 0.08], [entX, 1.98, entZ - 0.09], bank.lampGlow, { castShadow: false });
      }
      // Live Photoreal Open Roadside Tea, Singara & Confectionery Stall (`x = shHX - 7.2`) with Lit Shop Interior Alcove, Contact AO & Bottle Crates!
      {
        const teaX = shHX - 7.2, teaZ = shHZ - 2.65;
        box(staticG, [3.08, 0.24, 0.26], [teaX, 2.54, teaZ], bank.steelDark);
        // Real illuminated tea-stall back interior (trimmed cleanly behind 2.62m counter — ZERO side edge sticking out behind crates!)
        const alcoveWallMat = makeUjPbrPlaster('#b8c4b2', 61888, { rough: 1.0, normalScale: 0.24, envI: 0.42 });
        box(staticG, [2.56, 2.28, 0.10], [teaX, 1.32, teaZ + 0.14], alcoveWallMat, { castShadow: false });
        box(staticG, [2.52, 0.72, 0.08], [teaX, 0.56, teaZ + 0.08], teaTileMat, { castShadow: false });
        box(staticG, [2.32, 0.06, 0.28], [teaX, 1.72, teaZ + 0.02], teakWoodMat, { castShadow: false });
        box(staticG, [2.32, 0.06, 0.26], [teaX, 1.28, teaZ + 0.02], teakWoodMat, { castShadow: false });
        for (const [jxA, jcA] of [[-0.90, 0xc97b36], [-0.58, 0xd8a648], [-0.24, 0x9b4432], [0.14, 0x2d6a4f], [0.50, 0xd49a3a], [0.84, 0x8b3a2e]]) {
          cylinder(staticG, 0.082, 0.082, 0.24, [teaX + jxA, 1.87, teaZ + 0.01], new THREE.MeshStandardMaterial({ color: jcA, roughness: 0.26, metalness: 0.12 }), 8);
        }
        box(dynamicG, [1.55, 0.045, 0.06], [teaX, 2.34, teaZ + 0.02], bank.lampGlow, { castShadow: false });
        // Authentic Bangladeshi roadside hanging snack/chips packet strips (`চিপস-চানাচুরের মালা`) & ceramic teacup on marble counter!
        for (const [sxM, colArr] of [[teaX - 1.38, [0xc8372d, 0xd98a1c, 0x26734d, 0x255a9c]], [teaX + 1.22, [0xd49824, 0xb83232, 0x2a7852]]]) {
          rodBetween(staticG, [sxM, 2.48, teaZ - 0.56], [sxM, 1.56, teaZ - 0.56], 0.006, bank.steelDark, 4);
          for (let pk = 0; pk < colArr.length; pk++) {
            box(staticG, [0.13, 0.17, 0.032], [sxM, 2.28 - pk * 0.21, teaZ - 0.56],
              new THREE.MeshStandardMaterial({ color: colArr[pk], roughness: 0.34, metalness: 0.16, envMapIntensity: 0.85 }),
              { castShadow: false });
          }
        }
        // Small ceramic serving cup & stainless sugar tin sitting on counter edge
        cylinder(staticG, 0.038, 0.032, 0.07, [teaX + 0.42, 1.15, teaZ - 0.68], bank.marbleWhite, 8);
        cylinder(staticG, 0.055, 0.055, 0.11, [teaX + 0.26, 1.17, teaZ - 0.66], bank.stainlessChrome, 8);
        // Soft Ground Contact Ambient Occlusion shadow canvas grounding the tea counter & all 3 red stools!
        const aoCv = document.createElement('canvas'); aoCv.width = 64; aoCv.height = 64;
        const aoCt = aoCv.getContext('2d');
        const aoG = aoCt.createRadialGradient(32, 32, 4, 32, 32, 31);
        aoG.addColorStop(0, 'rgba(10,12,14,0.52)');
        aoG.addColorStop(0.55, 'rgba(10,12,14,0.24)');
        aoG.addColorStop(1, 'rgba(10,12,14,0)');
        aoCt.fillStyle = aoG; aoCt.fillRect(0, 0, 64, 64);
        const contactAoMat = new THREE.MeshBasicMaterial({
          map: new THREE.CanvasTexture(aoCv), transparent: true, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        });
        const cntAo = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 1.25), contactAoMat);
        cntAo.rotation.x = -Math.PI * 0.5; cntAo.position.set(teaX, 0.168, teaZ - 0.36);
        dynamicG.add(cntAo);
        // Weathered ceramic-tiled lower counter + stainless kickplate + stone worktop
        box(staticG, [2.62, 0.88, 0.72], [teaX, 0.62, teaZ - 0.36], teaTileMat);
        box(staticG, [2.66, 0.09, 0.76], [teaX, 0.20, teaZ - 0.36], bank.stainlessChrome, { castShadow: false });
        box(staticG, [2.72, 0.055, 0.82], [teaX, 1.09, teaZ - 0.36], bank.marbleWhite);
        // Stacked authentic slatted Bangladeshi beverage bottle crates (dark recessed interior + bottle necks!) beside the tea counter!
        const crateRedMat = new THREE.MeshStandardMaterial({ color: 0x992b26, roughness: 0.50, metalness: 0.06, envMapIntensity: 0.75 });
        const crateBlueMat = new THREE.MeshStandardMaterial({ color: 0x1f4d7a, roughness: 0.50, metalness: 0.06, envMapIntensity: 0.75 });
        const bottleGlassMat = new THREE.MeshStandardMaterial({ color: 0x164e32, roughness: 0.14, metalness: 0.15, envMapIntensity: 1.1 });
        for (const [cyB, cMat] of [[0.30, crateBlueMat], [0.58, crateRedMat]]) {
          box(staticG, [0.46, 0.06, 0.36], [teaX - 1.62, cyB - 0.11, teaZ - 0.26], cMat);
          box(staticG, [0.46, 0.06, 0.36], [teaX - 1.62, cyB + 0.11, teaZ - 0.26], cMat);
          box(staticG, [0.42, 0.16, 0.32], [teaX - 1.62, cyB, teaZ - 0.26], bank.steelDark, { castShadow: false });
          for (const pxC of [-0.20, 0.0, 0.20]) box(staticG, [0.05, 0.26, 0.36], [teaX - 1.62 + pxC, cyB, teaZ - 0.26], cMat, { castShadow: false });
        }
        for (const bxG of [-0.14, -0.05, 0.05, 0.14]) for (const bzG of [-0.07, 0.07]) {
          cylinder(staticG, 0.016, 0.026, 0.12, [teaX - 1.62 + bxG, 0.73, teaZ - 0.26 + bzG], bottleGlassMat, 6);
        }
        // Photoreal Glass Display Showcase (`khulna_tea_stall_counter.webp`: singara, samucha, bon-ruti, biscuit jars & glowing tungsten bulbs!)
        box(staticG, [1.86, 0.86, 0.46], [teaX - 0.32, 1.55, teaZ - 0.34], bank.stainlessChrome);
        const dispFront = new THREE.Mesh(new THREE.PlaneGeometry(1.76, 0.78), teaDisplayMat);
        dispFront.position.set(teaX - 0.32, 1.55, teaZ - 0.58);
        dispFront.rotation.y = Math.PI;
        dynamicG.add(dispFront);
        const dispSide = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.78), teaDisplayMat);
        dispSide.position.set(teaX - 1.26, 1.55, teaZ - 0.34);
        dispSide.rotation.y = -Math.PI * 0.5;
        dynamicG.add(dispSide);
        // Brushed Brass & Steel Tea Boiler Samovar + copper tap + stacked ceramic tea cups + live rising steam puffs!
        cylinder(staticG, 0.15, 0.17, 0.38, [teaX + 0.88, 1.31, teaZ - 0.34], bank.stainlessChrome, 12);
        cylinder(staticG, 0.16, 0.16, 0.06, [teaX + 0.88, 1.51, teaZ - 0.34], brassMat, 12);
        cylinder(staticG, 0.04, 0.06, 0.12, [teaX + 0.88, 1.58, teaZ - 0.34], brassMat, 8);
        box(staticG, [0.04, 0.04, 0.10], [teaX + 0.88, 1.22, teaZ - 0.52], brassMat, { castShadow: false });
        for (let c = 0; c < 3; c++) {
          cylinder(staticG, 0.036, 0.030, 0.065, [teaX + 0.62, 1.15 + c * 0.062, teaZ - 0.54], bank.marbleWhite, 8);
        }
        // Hanging wooden Bangla tea-stall menu plaque + warm caged tungsten pendant bulb
        addSignBox(dynamicG, bank, {
          title: 'চা · কফি · সিঙ্গারা',
          subtitle: 'বনরুটি · বিস্কুট · কেক',
          bg: '#3f2212', fg: '#fef08a', accent: '#f97316', width: 220, height: 96, align: 'center',
          dayEmissive: 0.0, nightEmissive: 0.14,
        }, [teaX + 0.75, 2.15, teaZ - 0.20], Math.PI, 0.96, 0.42);
        cylinder(staticG, 0.012, 0.012, 0.30, [teaX + 0.15, 2.40, teaZ - 0.42], bank.steelDark, 6);
        const bulbT = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 6), bank.lampGlow);
        bulbT.position.set(teaX + 0.15, 2.24, teaZ - 0.42); dynamicG.add(bulbT);
        // Dedicated warm tungsten tea-stall PointLight (`ultraLightsG` — 0 cost on Low Smooth!)
        const teaPt = new THREE.PointLight(0xffbe66, 0.0, 11.5, 2.0);
        teaPt.position.set(teaX, 2.05, teaZ - 0.85);
        teaPt.castShadow = false;
        ultraLightsG.add(teaPt);
        ultraPointLights.push({ light: teaPt, day: 0.0, night: 7.5 });
        // Animated rising tea-boiler steam puffs (`animatedSteamPuffs`!)
        const steamMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.36, depthWrite: false });
        for (let sp = 0; sp < 3; sp++) {
          const sm = new THREE.Mesh(new THREE.SphereGeometry(0.052, 6, 5), steamMat);
          sm.position.set(teaX + 0.88, 1.66 + sp * 0.12, teaZ - 0.34);
          liveG.add(sm);
          animatedSteamPuffs.push({ mesh: sm, baseX: teaX + 0.88, baseY: 1.66, phase: sp * 0.33 });
        }
        for (const [stX, stZ] of [[teaX - 0.92, teaZ - 1.18], [teaX + 0.12, teaZ - 1.28], [teaX + 1.05, teaZ - 1.12]]) {
          tripoFoliage.add(KHULNA_PLASTIC_STOOL_URL, stX, 0.16, stZ, 0.48, stX, { swayAmp: 0.0, castShadow: false, maxDist: 165 });
          const stAo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), contactAoMat);
          stAo.rotation.x = -Math.PI * 0.5; stAo.position.set(stX, 0.168, stZ);
          dynamicG.add(stAo);
        }
      }
      // Sloped corrugated galvanized tin awning + steel gutter flashing + 2 longitudinal steel purlin beams + rafters + steel support posts!
      const shAwning = box(staticG, [20.2, 0.08, 1.75], [shHX, 2.74, shHZ - 3.35], shTinAwningMat);
      shAwning.rotation.x = -0.22;
      box(staticG, [20.3, 0.07, 0.09], [shHX, 2.54, shHZ - 4.21], bank.steelDark, { castShadow: false });
      box(staticG, [20.1, 0.045, 0.055], [shHX, 2.78, shHZ - 3.05], bank.steelDark, { castShadow: false });
      box(staticG, [20.1, 0.045, 0.055], [shHX, 2.64, shHZ - 3.68], bank.steelDark, { castShadow: false });
      for (const pxP of [-9.4, -4.7, 0.0, 4.7, 9.4]) {
        cylinder(staticG, 0.032, 0.038, 2.48, [shHX + pxP, 1.38, shHZ - 4.10], bank.steelDark, 6);
        rodBetween(staticG, [shHX + pxP, 2.88, shHZ - 2.62], [shHX + pxP, 2.54, shHZ - 4.14], 0.022, bank.steelDark, 6);
      }
      addSignBox(dynamicG, bank, {
        title: 'শাহীন হোটেল ও রেস্টুরেন্ট · SHAHEEN HOTEL',
        subtitle: 'আবাসিক ও খাবার হোটেল · আপার যশোর রোড, খুলনা',
        bg: '#065f46', fg: '#ffffff', accent: '#fde047', width: 640, height: 140, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.28,
      }, [shHX, 3.68, shHZ - 2.74], Math.PI, 6.8, 0.92);
      // Iconic May 2024 Street View wall slogan plaque (`step_21_shot_1`: `Health is Wealth · স্বাস্থ্যই সকল সুখের মূল`)!
      addSignBox(dynamicG, bank, {
        title: 'Health is Wealth',
        subtitle: 'স্বাস্থ্যই সকল সুখের মূল',
        bg: '#f1f5f9', fg: '#7f1d1d', accent: '#0f766e', width: 260, height: 110, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.04,
      }, [shHX + 8.6, 1.25, shHZ - 2.68], Math.PI, 1.85, 0.72);
      // Rooftop black Gazi overhead water tank on steel legs + rising-damp AO
      cylinder(staticG, 0.56, 0.58, 1.18, [shHX - 5.2, 10.6, shHZ], bank.waterTank, 10);
      addWallBaseAOStrip(dynamicG, 20.6, 0.44, [shHX, 0.16, shHZ - 2.72], Math.PI);
      addOBB(shHX, shHZ, 20.8, 5.5, 0, 10.2);

      // Seamless brick-to-hex sidewalk & curb tie-in across x = -97.0..-93.2 (eliminates gap between Commerce College & Boro Math walkways!)
      box(staticG, [3.85, 0.164, 2.42], [-95.15, 0.082, -512.02], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(staticG, [3.85, 0.164, 2.42], [-95.15, 0.082, -523.18], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(staticG, [2.40, 0.18, 0.22], [-95.3, 0.09, -513.30], bank.curbBlackYellow, { castShadow: false });
      box(staticG, [2.40, 0.18, 0.22], [-95.3, 0.09, -521.92], bank.curbBlackYellow, { castShadow: false });

      // High / Ultra-4K Exclusive Craft on Shaheen Hotel & Young Boys Club (`highDetailG` — 0 cost on Low Smooth!)
      const ujHD = new THREE.Group();
      const ujPvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x7a8590, roughness: 0.48, metalness: 0.14 });
      for (let dx = -9.6; dx <= 9.6; dx += 1.2) {
        box(ujHD, [0.20, 0.18, 0.22], [shHX + dx, 9.64, shHZ - 2.74], shRoseMat, { castShadow: false });
      }
      // East & West vertical PVC rainwater downspouts w/ stainless wall clamps
      for (const [dpX, dpZ] of [[shHX + 9.9, shHZ - 2.72], [shHX - 10.30, shHZ - 2.35]]) {
        cylinder(ujHD, 0.042, 0.042, 9.5, [dpX, 4.9, dpZ], ujPvcPipeMat, 8);
        for (let cy = 1.4; cy <= 8.8; cy += 1.75) {
          cylinder(ujHD, 0.052, 0.052, 0.05, [dpX, cy, dpZ], bank.stainlessChrome, 8);
        }
      }
      // Rooftop silver DTH satellite dish + steel water-tank frame + 2 overhead metal gooseneck signboard lamps on Shaheen Hotel!
      cylinder(ujHD, 0.03, 0.035, 1.05, [shHX + 6.4, 10.45, shHZ - 1.2], bank.steelDark, 6);
      const dishM = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.10, 0.14, 12), bank.stainlessChrome);
      dishM.position.set(shHX + 6.4, 10.95, shHZ - 1.25);
      dishM.rotation.x = 0.72;
      ujHD.add(dishM);
      for (const glX of [shHX - 2.2, shHX + 2.2]) {
        box(ujHD, [0.04, 0.04, 0.56], [glX, 4.24, shHZ - 3.02], bank.steelDark, { castShadow: false });
        cylinder(ujHD, 0.06, 0.13, 0.10, [glX, 4.18, shHZ - 3.28], bank.steelDark, 8);
      }
      addSplitAcUnit(ujHD, bank, [shHX + 5.8, 5.15, shHZ - 2.82], Math.PI);
      addSplitAcUnit(ujHD, bank, [shHX - 2.2, 8.20, shHZ - 2.82], Math.PI);
      addSplitAcUnit(ujHD, bank, [-74.0 + 4.1, 5.25, -538.5 + 4.48], 0);
      mergeStaticMeshes(ujHD);
      highDetailG.add(ujHD);
    }

    // Authentic May 2024 Street View KCC Roadside Stormwater Drain Grates (`boro_maath_drain_grate.png`!) + Subtle Swept-Dust Curb Gutter Film (`final_step_23.png`!)
    {
      const dgTex = loadDistrictWebpTexture('./assets/boro_maath_drain_grate.png', true);
      dgTex.anisotropy = 8;
      const dgMat = new THREE.MeshStandardMaterial({
        map: dgTex, roughness: 0.62, metalness: 0.48, envMapIntensity: 0.85,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      bank.pbrMats.push(dgMat);
      for (const gxD of [-148.0, -124.0, -99.0, -74.0, -48.0]) {
        for (const gzOff of [-4.02, 4.02]) {
          const gzD = (gxD < -95 ? -517.2 : -516.8) + gzOff;
          box(staticG, [0.84, 0.022, 0.48], [gxD, 0.016, gzD], bank.concrete, { castShadow: false });
          const gr = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.36), dgMat);
          gr.rotation.x = -Math.PI * 0.5;
          gr.position.set(gxD, 0.028, gzD);
          gr.receiveShadow = true;
          dynamicG.add(gr);
        }
      }
      // Subtle feathered swept-sand/grit accumulation right along the 0.48m asphalt curb gutter (keeps driving lanes dark charcoal-pitch!)
      const dCv = document.createElement('canvas'); dCv.width = 64; dCv.height = 64;
      const dCt = dCv.getContext('2d');
      const dGr = dCt.createLinearGradient(0, 0, 0, 64);
      dGr.addColorStop(0, 'rgba(176,168,154,0.34)');
      dGr.addColorStop(0.45, 'rgba(164,156,142,0.14)');
      dGr.addColorStop(1, 'rgba(155,148,136,0.0)');
      dCt.fillStyle = dGr; dCt.fillRect(0, 0, 64, 64);
      const gutterDustMat = new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(dCv), transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      });
      for (const [gzC, flipZ] of [[-521.48, 0], [-513.52, Math.PI]]) {
        const gm = new THREE.Mesh(new THREE.PlaneGeometry(60.0, 0.72), gutterDustMat);
        gm.rotation.x = -Math.PI * 0.5;
        gm.rotation.z = flipZ;
        gm.position.set(-125.0, 0.013, gzC);
        dynamicG.add(gm);
      }
    }

    // Lush Green Verge, Brick Curbing, Flowering Shrubs & Waiting Bench outside Commerce College North Fence (`x = -112 .. -94, z = -503 .. -511`)!
    {
      box(staticG, [18.6, 0.10, 6.2], [-103.5, 0.05, -506.8], durbaTurfMat, { castShadow: false, uvScale: 4.5 });
      box(staticG, [18.8, 0.20, 0.22], [-103.5, 0.10, -509.9], porticoBrickMat, { castShadow: false });
      for (const [hx, hz, uH] of [
        [-110.2, -506.2, KHULNA_BOUGAINVILLEA_URL],
        [-106.5, -507.4, TRIPO_IXORA_URL],
        [-102.0, -506.0, KHULNA_BOUGAINVILLEA_URL],
        [-97.2,  -507.4, TRIPO_IXORA_URL],
      ]) {
        tripoFoliage.add(uH, hx, 0.10, hz, 0.95, hx * 0.5, { swayAmp: 0.02, castShadow: false, maxDist: 190 });
      }
      // Classic wooden campus waiting bench right outside Commerce College North Gate
      box(staticG, [1.85, 0.09, 0.56], [-110.8, 0.52, -510.6], porticoBrickMat);
      box(staticG, [1.85, 0.42, 0.08], [-110.8, 0.78, -510.32], porticoBrickMat);
      for (const lxB of [-0.72, 0.72]) box(staticG, [0.14, 0.44, 0.48], [-110.8 + lxB, 0.28, -510.6], bank.darkConcrete);
      addOBB(-110.8, -510.6, 1.95, 0.65, 0, 1.0);
    }

    // Circuit House Maidan (`বড় মাঠ`) Approach Wayfinding Signboard (`-33.5, -510.2`), Zebra Crosswalk & Khulna Speed Breaker (`x = 24.0, z = -520.8`)!
    {
      cylinder(staticG, 0.06, 0.075, 4.4, [-33.5, 2.2, -510.2], bank.steelDark, 8);
      addSignBox(dynamicG, bank, {
        title: 'খুলনা সার্কিট হাউজ ময়দান (বড় মাঠ) ▶',
        subtitle: '▲ অ্যাডভোকেট মঞ্জুরুল ইমাম রোড   |   ◀ কমার্স কলেজ',
        bg: '#065f46', fg: '#ffffff', accent: '#fde047', width: 560, height: 148, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.28,
      }, [-33.5, 3.72, -510.2], -Math.PI * 0.5, 3.55, 0.96);
      addZebraCrosswalk(28.5, -521.1, Math.PI * 0.5 + 0.08, 6.6);
      const sbM = new THREE.Group();
      sbM.position.set(23.5, 0.011, -520.7);
      sbM.rotation.y = Math.PI * 0.5 + 0.08;
      const bGeoM = new THREE.CylinderGeometry(0.30, 0.30, 8.0, 10, 1, false, 0, Math.PI);
      bGeoM.rotateZ(Math.PI * 0.5); bGeoM.scale(1, 0.20, 1);
      const bMshM = new THREE.Mesh(bGeoM, bank.darkConcrete); bMshM.receiveShadow = true; sbM.add(bMshM);
      for (let st = -3.2; st <= 3.3; st += 1.10) {
        box(sbM, [0.44, 0.018, 0.48], [st, 0.064, 0], bank.roadLineWhite, { castShadow: false });
      }
      staticG.add(sbM);
    }

    // 12 Live Fluttering Tropical Butterflies (`highDetailG` — 0 CPU on Low!) + 4 Circling Sky Birds linking Commerce College & Boro Math!
    {
      const bfGeoU = new THREE.PlaneGeometry(0.11, 0.08);
      const bfMatsU = [
        new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }),
        new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide }),
      ];
      const rndBU = seeded(61311);
      const uCenters = [[-104.5, -506.8], [-98.5, -506.8], [-74.0, -529.5], [-60.5, -533.0], [-84.5, -532.0], [-52.0, -529.0]];
      for (let i = 0; i < 12; i++) {
        const [cxU, czU] = uCenters[i % uCenters.length];
        const grp = new THREE.Group();
        const bM = bfMatsU[i % bfMatsU.length];
        const lw = new THREE.Mesh(bfGeoU, bM); lw.position.x = -0.055;
        const rw = new THREE.Mesh(bfGeoU, bM); rw.position.x = 0.055;
        grp.add(lw, rw);
        highDetailG.add(grp);
        campusButterflies.push({
          grp, lw, rw, cx: cxU, cz: czU,
          r: 0.75 + rndBU() * 1.4, baseY: 0.85 + rndBU() * 0.95,
          speed: 0.85 + rndBU() * 0.75, phase: rndBU() * Math.PI * 2,
        });
      }
      const bMatU = new THREE.MeshBasicMaterial({ color: 0x1d242b, side: THREE.DoubleSide });
      const wGeoU = new THREE.PlaneGeometry(0.44, 0.14);
      for (let b = 0; b < 4; b++) {
        const bg = new THREE.Group();
        const lw = new THREE.Mesh(wGeoU, bMatU); lw.position.x = -0.21;
        const rw = new THREE.Mesh(wGeoU, bMatU); rw.position.x = 0.21;
        bg.add(lw, rw); liveG.add(bg);
        skyBirds.push({
          grp: bg, lw, rw, cx: -75.0 + b * 18.0, cz: -528.0 + (b % 2) * 14.0,
          r: 18.0 + b * 4.0, y: 22.0 + b * 2.5, speed: 0.17 + (b % 2) * 0.04, phase: b * 1.4,
        });
      }
    }

    // Authentic May 2024 Street View KCC Large Green Municipal Waste Container (`final_step_23.png` beside North curb approaching Boro Math!)
    {
      const dmX = -52.5, dmZ = -523.4;
      const kccBinMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.58, metalness: 0.28 });
      box(staticG, [2.15, 1.12, 1.18], [dmX, 0.72, dmZ], kccBinMat);
      box(staticG, [2.25, 0.09, 1.28], [dmX, 1.28, dmZ], bank.steelDark);
      for (const wxB of [-0.72, 0.72]) cylinder(staticG, 0.14, 0.14, 1.24, [dmX + wxB, 0.22, dmZ], bank.steelDark, 8);
      addOBB(dmX, dmZ, 2.3, 1.3, 0, 1.4);
    }

    // Authentic Khulna Concrete Utility Poles wrapped in Coaching Posters + Coiled ISP Cables + Overhead Wires (`step_14_shot_1`!)
    {
      const ujCableMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.15 });
      const ujPostTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_street_posters_collage.webp', true);
      ujPostTex.wrapS = ujPostTex.wrapT = THREE.RepeatWrapping;
      const ujPostMat = new THREE.MeshStandardMaterial({ map: ujPostTex, roughness: 0.84, metalness: 0.02 });
      const ujPoles = [
        [-159.0, -508.8], [-173.2, -507.2], [-152.5, -523.8],
        [-128.0, -524.0], [-102.0, -524.0], [-78.0, -524.0], [-50.0, -523.8],
      ];
      const addDroopingCable = (p0, p1, sag = 0.55, rad = 0.013) => {
        const segs = 5;
        let prev = p0;
        for (let s = 1; s <= segs; s++) {
          const t = s / segs;
          const drop = 4 * t * (1 - t) * sag;
          const cur = [
            p0[0] + (p1[0] - p0[0]) * t,
            p0[1] + (p1[1] - p0[1]) * t - drop,
            p0[2] + (p1[2] - p0[2]) * t,
          ];
          rodBetween(staticG, prev, cur, rad, ujCableMat, 4);
          prev = cur;
        }
      };
      for (let i = 0; i < ujPoles.length; i++) {
        const [pxU, pzU] = ujPoles[i];
        cylinder(staticG, 0.11, 0.16, 8.6, [pxU, 4.3, pzU], bank.concrete, 8);
        cylinder(staticG, 0.145, 0.158, 2.2, [pxU, 1.95, pzU], ujRealPosterStripMat, 8);
        box(staticG, [0.92, 0.08, 0.08], [pxU, 8.15, pzU], bank.steelDark, { castShadow: false });
        // Coiled dark ISP fiber-optic cable loop + rusty pole meter box (classic Khulna skyline detail!)
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.024, 5, 12), ujCableMat);
        coil.position.set(pxU, 5.45, pzU + (pzU < -517 ? 0.18 : -0.18));
        staticG.add(coil);
        if (i % 2 === 1) box(staticG, [0.34, 0.44, 0.24], [pxU, 4.1, pzU + 0.22], bank.steelDark, { castShadow: false });
        addCircle(pxU, pzU, 0.18, 8.6);
        if (i >= 2 && i < ujPoles.length - 1) {
          const [nxU, nzU] = ujPoles[i + 1];
          addDroopingCable([pxU, 7.85, pzU], [nxU, 7.85, nzU], 0.58, 0.013);
          addDroopingCable([pxU, 8.15, pzU], [nxU, 8.15, nzU], 0.42, 0.011);
          addDroopingCable([pxU, 6.95, pzU], [nxU, 6.95, nzU], 0.72, 0.015);
        }
      }
      // Cross-junction sagging overhead cables linking SE & SW poles to North side (`final_step_23.png`!)
      addDroopingCable([-159.0, 7.95, -508.8], [-152.5, 7.95, -523.8], 0.48, 0.013);
      addDroopingCable([-173.2, 8.10, -507.2], [-159.0, 8.10, -508.8], 0.42, 0.012);
      addDroopingCable([-173.2, 7.80, -507.2], [-152.5, 7.80, -523.8], 0.55, 0.012);
    }

    // 6 Real Rigged 3D Bangladeshi Students & Pedestrians bringing Commerce College <-> Boro Math sidewalks to life (ZERO added vehicles!)
    for (const stU of [
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: -146.5, y: 0.16, z: -510.8, rotY: Math.PI * 0.5, targetH: 1.72, clipName: 'Idle', timeOffset: 0.5, kurtaTint: 0xdbeafe },
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -119.2, y: 0.16, z: -510.2, rotY: 0.25,          targetH: 1.70, clipName: 'Idle', timeOffset: 1.7, kurtaTint: 0xfef3c7 },
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: -88.2,  y: 0.16, z: -511.2, rotY: -Math.PI * 0.45, targetH: 1.73, clipName: 'Idle', timeOffset: 2.4, kurtaTint: 0xd1fae5 },
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -64.5,  y: 0.16, z: -522.4, rotY: Math.PI * 0.52, targetH: 1.71, clipName: 'Idle', timeOffset: 1.1, kurtaTint: 0xfde68a },
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -18.5,  y: 0.16, z: -522.6, rotY: Math.PI * 0.50, targetH: 1.71, clipName: 'Idle', timeOffset: 2.9, kurtaTint: 0xe0e7ff },
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: 16.0,   y: 0.16, z: -525.2, rotY: -Math.PI * 0.48, targetH: 1.73, clipName: 'Idle', timeOffset: 0.8, kurtaTint: 0xfecdd3 },
    ]) {
      spawnRealisticHumanGLB(stU);
    }

    // Ultra-4K Exclusive Upper Jessore Corridor Micro-Details (`highDetailG` — 0 triangles, 0 draw calls, 0ms on Low Smooth!)
    {
      const ujCnt = 260;
      const ujGeo = new THREE.OctahedronGeometry(0.042, 0);
      ujGeo.scale(1.4, 0.35, 0.88);
      const ujMatS = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 });
      const ujScat = new THREE.InstancedMesh(ujGeo, ujMatS, ujCnt);
      ujScat.castShadow = false; ujScat.receiveShadow = true;
      const rndUJ = seeded(58991);
      const dmU = new THREE.Object3D();
      const clU = new THREE.Color();
      for (let k = 0; k < ujCnt; k++) {
        const northSide = k % 2 === 0;
        const sx = -160.0 + rndUJ() * 145.0;
        const sz = northSide ? (-522.6 - rndUJ() * 2.0) : (-511.0 - rndUJ() * 1.6);
        dmU.position.set(sx, 0.166, sz);
        dmU.rotation.set((rndUJ() - 0.5) * 0.35, rndUJ() * Math.PI * 2, (rndUJ() - 0.5) * 0.35);
        dmU.scale.setScalar(0.65 + rndUJ() * 0.72);
        dmU.updateMatrix();
        ujScat.setMatrixAt(k, dmU.matrix);
        clU.setHex(k % 5 === 0 ? 0xd94520 : (k % 2 === 0 ? 0x9c7432 : 0x705832));
        ujScat.setColorAt(k, clU);
      }
      ujScat.instanceMatrix.needsUpdate = true;
      if (ujScat.instanceColor) ujScat.instanceColor.needsUpdate = true;
      ujScat.frustumCulled = false;
      highDetailG.add(ujScat);

      // Subtle organic feathered wet-concrete gutter sheens near Upper Jessore storm drains (ZERO oval sticker edges!)
      const pCv = document.createElement('canvas'); pCv.width = 128; pCv.height = 128;
      const pCt = pCv.getContext('2d');
      const pIm = pCt.createImageData(128, 128);
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        const nx = (x / 128 - 0.5) * 2, ny = (y / 128 - 0.5) * 2;
        const aAng = Math.atan2(ny, nx);
        const lobe = 0.78 + 0.15 * Math.sin(aAng * 3.0 + 7.1) + 0.08 * Math.cos(aAng * 5.0);
        const r = Math.hypot(nx, ny) / Math.max(0.35, lobe);
        const a = Math.max(0, Math.min(1, 1.0 - Math.pow(r, 2.2)));
        const v = Math.round((a * a * (3 - 2 * a)) * 255);
        const idx = (y * 128 + x) * 4;
        pIm.data[idx] = v; pIm.data[idx + 1] = v; pIm.data[idx + 2] = v; pIm.data[idx + 3] = 255;
      }
      pCt.putImageData(pIm, 0, 0);
      const ujWetMat = new THREE.MeshPhysicalMaterial({
        color: 0x161f28, roughness: 0.045, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.035,
        alphaMap: new THREE.CanvasTexture(pCv), transparent: true, opacity: 0.32, envMapIntensity: 1.45,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      });
      ultraReflectiveMats.push(ujWetMat);
      for (const [wx, wz, rx, rz] of [[-144.0, -513.4, 1.65, 0.58], [-102.0, -520.9, 1.80, 0.62], [-56.0, -513.4, 1.55, 0.55]]) {
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), ujWetMat);
        pm.rotation.x = -Math.PI * 0.5; pm.scale.set(rx, rz, 1); pm.position.set(wx, 0.015, wz);
        highDetailG.add(pm);
      }
    }

    // Authentic May 2024 Street View SE Corner Corrugated Tin Photocopy & Academic Shed (`roadlink_02` right foreground, full 4-channel PBR!)
    {
      const shX = -153.5, shZ = -507.6;
      const blueTinMat = makeUjCorrugatedMat('#82a6c4', '#4a6a86', 29, 1.0, 0.42, true);
      const rustTinRoofMat = makeUjCorrugatedMat('#9e8674', '#5c4a3e', 30, 1.0, 0.36, true);
      const shedIntTex = loadDistrictWebpTexture('./assets/commerce_college/textures/book_depot_interior.webp', true);
      const shedIntMat = new THREE.MeshStandardMaterial({
        map: shedIntTex, roughness: 0.56, metalness: 0.04,
        emissive: new THREE.Color(0xffe6b8), emissiveMap: shedIntTex, emissiveIntensity: 0.18,
      });
      bank.emissiveList.push({ mat: shedIntMat, day: 0.16, night: 0.85 });
      // Weathered exposed red-brick plinth + concrete entrance step + 4-channel PBR sky-blue corrugated tin walls!
      box(staticG, [4.28, 0.44, 2.88], [shX, 0.22, shZ], ujWeatheredBrickMat);
      box(staticG, [3.95, 2.34, 2.54], [shX, 1.60, shZ], blueTinMat);
      // Warm-lit half-open roadside doorway facing Upper Jessore Rd (`North`, -Z) + teak jambs + concrete step!
      box(staticG, [1.55, 0.14, 0.45], [shX + 0.55, 0.22, shZ - 1.56], bank.concrete, { castShadow: false });
      box(staticG, [0.09, 1.98, 0.12], [shX - 0.16, 1.44, shZ - 1.29], teakWoodMat);
      box(staticG, [0.09, 1.98, 0.12], [shX + 1.26, 1.44, shZ - 1.29], teakWoodMat);
      const sDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 1.88), shedIntMat);
      sDoor.position.set(shX + 0.55, 1.40, shZ - 1.30);
      sDoor.rotation.y = Math.PI;
      dynamicG.add(sDoor);
      box(dynamicG, [0.85, 0.04, 0.06], [shX + 0.55, 2.30, shZ - 1.32], bank.lampGlow, { castShadow: false });
      for (const oxP of [-1.96, 1.96]) for (const ozP of [-1.26, 1.26]) {
        cylinder(staticG, 0.048, 0.054, 2.66, [shX + oxP, 1.64, shZ + ozP], bank.steelDark, 6);
      }
      // Overhanging weathered corrugated tin sloped roof + purlin rafters + torn coaching flyers on West corner!
      const sRoof = box(staticG, [4.85, 0.09, 3.45], [shX, 2.94, shZ - 0.12], rustTinRoofMat);
      sRoof.rotation.x = -0.10;
      const sPoster = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.92), ujRealPosterWallMat);
      sPoster.position.set(shX - 1.05, 1.38, shZ - 1.29);
      sPoster.rotation.y = Math.PI;
      dynamicG.add(sPoster);
      addSignBox(dynamicG, bank, {
        title: 'মাহমুদ স্যারের HSC গণিত ব্যাচ',
        subtitle: 'বিজ্ঞান ও ব্যবসায় শিক্ষা · ২ বাবু খান রোড',
        bg: '#edeae2', fg: '#991b1b', accent: '#1e3a8a', width: 320, height: 150, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.08,
      }, [shX - 2.00, 1.62, shZ], -Math.PI * 0.5, 2.05, 0.94);
      addWallBaseAOStrip(dynamicG, 4.4, 0.40, [shX, 0.16, shZ - 1.48], Math.PI);
      addOBB(shX, shZ, 4.35, 2.95, 0, 3.1);
    }

    // Prominent KCC Green Directional Highway Signboard facing South down Babu Khan Rd (immediately visible coming out of Commerce College!)
    {
      const sgX = -156.2, sgZ = -523.6;
      cylinder(staticG, 0.075, 0.095, 5.2, [sgX - 1.55, 2.6, sgZ], bank.steelDark, 8);
      cylinder(staticG, 0.075, 0.095, 5.2, [sgX + 1.55, 2.6, sgZ], bank.steelDark, 8);
      addSignBox(dynamicG, bank, {
        title: 'সার্কিট হাউজ ও বড় মাঠ (২০০ মি.) ▶',
        subtitle: '▲ হাদিস পার্ক · আপার যশোর রোড   |   ◀ শামসুর রহমান রোড',
        bg: '#065f46', fg: '#ffffff', accent: '#fde047', width: 640, height: 180, align: 'center',
        dayEmissive: 0.04, nightEmissive: 0.34,
      }, [sgX, 4.35, sgZ + 0.08], 0, 4.35, 1.24);
      // Secondary small direction plate facing East/West along Upper Jessore Rd by Commerce College North Gate
      cylinder(staticG, 0.05, 0.06, 3.4, [-113.4, 1.7, -511.6], bank.steelDark, 8);
      addSignBox(dynamicG, bank, {
        title: 'আযম খান সরকারি কমার্স কলেজ (উত্তর গেট)',
        subtitle: '◀ বাবু খান রোড   |   সার্কিট হাউজ ময়দান (বড় মাঠ) ▶',
        bg: '#0f766e', fg: '#ffffff', accent: '#fef08a', width: 520, height: 130, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.22,
      }, [-113.4, 2.88, -511.68], Math.PI, 2.85, 0.72);
    }

    // 7 Tall KCC Single-Arm LED Streetlamps along Upper Jessore Rd link (-160 .. -98) + 2 High/Ultra-4K dynamic night PointLights!
    for (const [lx, lz, armDir] of [
      [-158.6, -509.2, -1],
      [-144.0, -523.4,  1],
      [-130.0, -511.4, -1],
      [-118.0, -523.8,  1],
      [-105.0, -511.8, -1],
      [-96.0,  -523.5,  1],
      [-172.0, -522.4,  1],
    ]) {
      cylinder(staticG, 0.065, 0.095, 6.8, [lx, 3.4, lz], bank.steelDark, 8);
      rodBetween(staticG, [lx, 6.65, lz], [lx, 7.05, lz + armDir * 1.45], 0.042, bank.steelDark, 6);
      box(staticG, [0.34, 0.09, 0.56], [lx, 7.02, lz + armDir * 1.55], bank.steelDark, { castShadow: false });
      box(dynamicG, [0.26, 0.04, 0.44], [lx, 6.96, lz + armDir * 1.55], bank.lampGlow, { castShadow: false });
      addCircle(lx, lz, 0.14, 6.8);
    }
    for (const [pxL, pyL, pzL, colL, distL, nightI] of [
      [-165.0, 5.4, -515.0, 0xffd592, 26.0, 12.5], // Babu Khan Rd × Upper Jessore Rd junction glow
      [-118.0, 5.1, -517.8, 0xffe2a8, 25.0, 11.2], // Upper Jessore Rd / Commerce College North Gate link glow
      [-82.0,  5.0, -516.8, 0xffd896, 26.0, 11.4], // Shaheen Hotel & Young Boys Club warm avenue pool
      [-38.0,  5.2, -516.0, 0xffe0a2, 26.0, 11.8], // Circuit House Maidan SW Corner / Fire Brigade More
      [40.0,   5.4, -522.0, 0xffe6b0, 28.0, 12.6], // Khulna Circuit House Maidan (বড় মাঠ) Main Gate arrival glow
    ]) {
      const uPt = new THREE.PointLight(colL, 0.0, distL, 2.0);
      uPt.position.set(pxL, pyL, pzL);
      uPt.castShadow = false;
      ultraLightsG.add(uPt);
      ultraPointLights.push({ light: uPt, day: 0.0, night: nightI });
    }
  }

  // Shamsur Rahman Road (`শামসুর রহমান রোড`) West T-Junction directly opposite Azam Khan Commerce College (`step_34` & `step_42`)
  {
    const srPts = sampleSpline2D([[-172.0, -465.2], [-194.0, -464.8], [-228.0, -464.0]], 14);
    addSmoothRoadRibbon(srPts, 5.4, 0.0062);
    addSidewalkAlongPolyline(srPts, 2.7, 1, { walkWidth: 1.25, curbMat: bank.curbBlackYellow, skipRangeFn: (mx) => mx > -179.2 });
    addSidewalkAlongPolyline(srPts, 2.7, -1, { walkWidth: 1.25, curbMat: bank.curbBlackYellow, skipRangeFn: (mx) => mx > -179.2 });
  }

  // 1c. HAJI MOHSIN ROAD NORTH EXTENSION ([0,-337] -> smooth S-curve -> [-16.8,-516.5] onto Upper Jessore Rd & Circuit House Maidan!)
  const hajiNorthPts = sampleSpline2D([
    [0.0, -337.0],
    [-0.8, -415.0],
    [-7.5, -462.0],
    [-16.8, -488.0],
    [-16.8, -516.5],
  ], 32);
  addSmoothRoadRibbon(hajiNorthPts, 7.6, 0.006);
  addRoadMarkings(hajiNorthPts.filter(([, pz]) => pz <= -348.2 && pz >= -511.2), 7.6, { dashedYellow: true, whiteEdges: true, y: 0.012 });
  addSidewalkAlongPolyline(hajiNorthPts, 3.8, 1, {
    walkWidth: 1.75, curbMat: bank.curbBlackYellow, addGrates: true,
    skipRangeFn: (_mx, mz) => mz > -348.5 || mz < -484.0,
  });
  addSidewalkAlongPolyline(hajiNorthPts, 3.8, -1, {
    walkWidth: 1.75, curbMat: bank.curbBlackYellow, addGrates: true,
    skipRangeFn: (_mx, mz) => mz > -348.5 || mz < -484.0,
  });
  // Smooth open dark-pitch T-junction flare joining Haji Mohsin Rd North (-16.8, -514.2) cleanly onto the South mouth of Upper Jessore Rd!
  {
    const hmUjGeo = new THREE.CircleGeometry(5.2, 32);
    hmUjGeo.rotateX(-Math.PI * 0.5);
    hmUjGeo.translate(-16.8, 0.0068, -514.2);
    applyWorldPlanarUV(hmUjGeo, PITCH_UV_SCALE);
    const hmUjMesh = new THREE.Mesh(hmUjGeo, bank.asphalt);
    hmUjMesh.receiveShadow = true;
    staticG.add(hmUjMesh);
  }

  // 1d. REAL 1:1 OPEN 4-WAY INTERSECTION: SOUTH CENTRAL RD × BABU KHAN RD (পাইওনিয়ার ও কমার্স কলেজ মোড়)
  //     Verified from May 2024 Google Street View (`3 S Central Rd × 53 Babu Khan Rd`):
  //     100% OPEN asphalt crossroad — ZERO fake clock-tower rotary, ZERO KMP box, ZERO highway gantry!
  const CRX = CHAR_RASTA_MORE_CENTER.x;
  const CRZ = CHAR_RASTA_MORE_CENTER.z;
  const crDiscGeo = new THREE.CircleGeometry(10.8, 48);
  crDiscGeo.rotateX(-Math.PI * 0.5);
  crDiscGeo.translate(CRX, 0.0085, CRZ);
  applyWorldPlanarUV(crDiscGeo, PITCH_UV_SCALE);
  const crDiscMesh = new THREE.Mesh(crDiscGeo, bank.asphalt);
  crDiscMesh.receiveShadow = true;
  staticG.add(crDiscMesh);

  // Snug 4-corner KCC brick-tile sidewalk aprons framing the tight urban crossroad cleanly (zero protruding pucks!)
  for (const [apX, apZ, apW, apD, apYaw] of [
    [CRX + 9.4, CRZ - 9.4, 8.6, 8.4, -0.18],   // NE (Sage-Green Corner Bldg)
    [CRX + 9.2, CRZ + 9.2, 8.6, 8.4, 0.18],    // SE (Pioneer Women's College rounded wall)
    [CRX - 9.4, CRZ - 9.4, 8.6, 8.4, 0.12],    // NW (Govt. Shishu Paribar Girls)
    [CRX - 9.4, CRZ + 9.2, 8.6, 8.4, -0.12],   // SW (Colorbox Cosmetics & shop row)
  ]) {
    addRotBox(staticG, [apW, 0.16, apD], [apX, 0.08, apZ], bank.footpath, apYaw, { castShadow: false, uvScale: 1.55 });
    addWalkableSlab(apX, apZ, apW, apD, apYaw, 0.16);
  }

  // Crisp 4-way zebra crosswalks & Khulna white thermoplastic stop-lines framing the open intersection (`bank.roadLineWhite` on rich dark charcoal pitch!)
  addZebraCrosswalk(CRX + 9.6, CRZ - 2.1, Math.PI * 0.5 - 0.22, 6.2);
  addZebraCrosswalk(CRX - 9.6, CRZ - 0.1, -Math.PI * 0.5, 6.2);
  addZebraCrosswalk(CRX - 0.8, CRZ - 9.6, 0.08, 6.2);
  addZebraCrosswalk(CRX + 0.6, CRZ + 9.6, Math.PI + 0.08, 6.2);
  addZebraCrosswalk(-173.0, -456.5, 0.08, 7.2);
  addZebraCrosswalk(-16.8, -511.5, 0.0, 5.8);
  const bkStopBarMat = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.72 });
  for (const [sx, sz, syaw, sw] of [
    [CRX + 12.0, CRZ - 2.6, Math.PI * 0.5 - 0.22, 4.2],
    [CRX - 12.0, CRZ - 0.1, -Math.PI * 0.5, 4.2],
    [CRX - 0.6, CRZ - 12.0, 0.08, 4.2],
    [CRX + 0.8, CRZ + 12.0, Math.PI + 0.08, 4.2],
  ]) {
    addRotBox(staticG, [sw, 0.012, 0.30], [sx, 0.011, sz], bkStopBarMat, syaw, { castShadow: false });
  }

  // Authentic Khulna 4-Corner Concrete Utility Poles + Poster Wraps + WZPDCL Meter Boxes + Double Coiled ISP Cables + Service Drop-Wires + Curb Grates!
  {
    const cornerPoles = [
      { id: 'NE', x: CRX + 6.9, z: CRZ - 6.3, yaw: -0.22 },
      { id: 'SE', x: CRX + 6.6, z: CRZ + 6.3, yaw: 0.22 },
      { id: 'NW', x: CRX - 6.3, z: CRZ - 6.4, yaw: 0.12 },
      { id: 'SW', x: CRX - 5.5, z: CRZ + 6.7, yaw: -0.12 },
    ];
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.15 });
    const bkPosterTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_street_posters_collage.webp', true);
    bkPosterTex.wrapS = bkPosterTex.wrapT = THREE.RepeatWrapping;
    const bkPolePosterMat = new THREE.MeshStandardMaterial({ map: bkPosterTex, roughness: 0.84, metalness: 0.02 });
    const wzpdclMeterMat = new THREE.MeshStandardMaterial({ map: makeWzpdclMeterBoxTex(), roughness: 0.48, metalness: 0.42 });
    const bkGrateMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.64, metalness: 0.58 });
    for (let i = 0; i < cornerPoles.length; i++) {
      const cp = cornerPoles[i];
      cylinder(staticG, 0.105, 0.145, 9.0, [cp.x, 4.5, cp.z], bank.concrete, 8);
      // Real 1K photoreal peeling academic poster wrap around lower 2.35m of concrete pole (`step_86` & `step_92_shot_2`!)
      cylinder(dynamicG, 0.148, 0.156, 2.35, [cp.x, 1.32, cp.z], bkPolePosterMat, 10);
      // Photoreal textured WZPDCL / KCC galvanized junction meter box strapped to pole
      const mb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.24), wzpdclMeterMat);
      mb.position.set(cp.x + (i < 2 ? -0.18 : 0.18), 2.75, cp.z);
      mb.rotation.y = cp.yaw; mb.castShadow = true; dynamicG.add(mb);
      // Sleek multi-strand coiled black telecom/ISP fiber loops hugged tightly below cross-arms!
      for (const [cy, cr, rt, tilt] of [[5.88, 0.23, 0.024, 0.32], [5.62, 0.20, 0.022, -0.28], [5.38, 0.18, 0.019, 0.40]]) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(cr, rt, 6, 14), cableMat);
        coil.position.set(cp.x + Math.cos(i + cy) * 0.09, cy, cp.z + Math.sin(i + cy) * 0.09);
        coil.rotation.set(tilt, i * 1.1 + cy, tilt * 0.5);
        staticG.add(coil);
      }
      // Steel crossarms + white glazed porcelain pin insulators on BOTH upper & lower crossarms!
      addRotBox(staticG, [1.25, 0.07, 0.08], [cp.x, 8.25, cp.z], ironFenceMat, cp.yaw);
      addRotBox(staticG, [1.15, 0.06, 0.07], [cp.x, 7.45, cp.z], ironFenceMat, cp.yaw);
      for (const ioff of [-0.46, 0.0, 0.46]) {
        const ix = cp.x + Math.cos(cp.yaw) * ioff;
        const iz = cp.z - Math.sin(cp.yaw) * ioff;
        cylinder(staticG, 0.042, 0.052, 0.13, [ix, 8.34, iz], bank.porcelain, 8);
        cylinder(staticG, 0.036, 0.046, 0.11, [ix, 7.53, iz], bank.porcelain, 8);
      }
      // Curved streetlight arm pointing into the open crossroad + volumetric nighttime light-haze cone
      const inDx = (CRX - cp.x) * 0.22;
      const inDz = (CRZ - cp.z) * 0.22;
      rodBetween(staticG, [cp.x, 8.45, cp.z], [cp.x + inDx, 8.85, cp.z + inDz], 0.032, ironFenceMat, 6);
      box(dynamicG, [0.22, 0.08, 0.42], [cp.x + inDx, 8.80, cp.z + inDz], bank.lampGlow, { castShadow: false });
      addStreetlampHalo(dynamicG, cp.x + inDx, 8.76, cp.z + inDz);
      addWarmLightSpill(dynamicG, cp.x + inDx, 0.012, cp.z + inDz, 6.8, 6.8, 0, 0.06, 0.48);
      addCircle(cp.x, cp.z, 0.22, 9.0);
    }
    // Cast-iron stormwater curb grates (`নর্দমার লোহার জালি`) flush beside NE/NW/SW Babu Khan More gutters
    for (const [gx, gz, gyaw] of [
      [CRX + 5.1, CRZ - 8.2, 0.08],
      [CRX - 5.1, CRZ - 8.4, 0.08],
      [CRX - 7.8, CRZ + 4.3, 0.0],
    ]) {
      addRotBox(staticG, [0.58, 0.016, 0.92], [gx, 0.010, gz], bkGrateMat, gyaw, { castShadow: false });
      for (let sl = -0.34; sl <= 0.34; sl += 0.11) {
        addRotBox(staticG, [0.46, 0.020, 0.035], [gx, 0.013, gz + sl], cableMat, gyaw, { castShadow: false });
      }
    }

    // Sagging catenary power & cable wire bundles spanning across the open crossroad (`step_86_shot_1.png` signature look!)
    const addSaggingWire = (ax, ay, az, bx, by, bz, sag = 0.55) => {
      const midX = (ax + bx) * 0.5;
      const midZ = (az + bz) * 0.5;
      const midY = (ay + by) * 0.5 - sag;
      const segs = 6;
      let px0 = ax, py0 = ay, pz0 = az;
      for (let s = 1; s <= segs; s++) {
        const t = s / segs;
        const omt = 1 - t;
        const nx = omt * omt * ax + 2 * omt * t * midX + t * t * bx;
        const ny = omt * omt * ay + 2 * omt * t * midY + t * t * by;
        const nz = omt * omt * az + 2 * omt * t * midZ + t * t * bz;
        rodBetween(staticG, [px0, py0, pz0], [nx, ny, nz], 0.014, cableMat, 4);
        px0 = nx; py0 = ny; pz0 = nz;
      }
    };
    const [neP, seP, nwP, swP] = cornerPoles;
    for (const [hOff, sag] of [[8.25, 0.48], [7.88, 0.62], [7.42, 0.78]]) {
      addSaggingWire(neP.x, hOff, neP.z, nwP.x, hOff, nwP.z, sag);
      addSaggingWire(seP.x, hOff, seP.z, swP.x, hOff, swP.z, sag);
      addSaggingWire(neP.x, hOff, neP.z, seP.x, hOff, seP.z, sag);
      addSaggingWire(nwP.x, hOff, nwP.z, swP.x, hOff, swP.z, sag);
    }
    addSaggingWire(neP.x, 7.65, neP.z, swP.x, 7.65, swP.z, 0.85);
    // Authentic Khulna diagonal overhead service drop-wires into all 4 corner shop/compound roofs!
    addSaggingWire(neP.x, 7.18, neP.z, -170.4, 4.15, -396.5, 0.26);
    addSaggingWire(seP.x, 7.18, seP.z, -172.2, 3.45, -379.2, 0.24);
    addSaggingWire(nwP.x, 7.18, nwP.z, -191.2, 4.25, -398.5, 0.28);
    addSaggingWire(swP.x, 7.18, swP.z, -190.2, 3.95, -380.2, 0.26);

    // NW Corner: Own slim steel post for `P - পার্কিং নিষেধ` + cleanly spaced `স্বপ্ন · ৬৯৯/-` & `BCS অদিতি` banners (`step_86` & `step_94_shot_3`!)
    cylinder(staticG, 0.032, 0.036, 2.55, [nwP.x - 1.45, 1.28, nwP.z - 0.10], bank.stainlessChrome, 6);
    addSignBox(dynamicG, bank, {
      title: '⊘ P · পার্কিং নিষেধ', subtitle: 'NO PARKING · KMP',
      bg: '#f8fafc', fg: '#b91c1c', accent: '#1d4ed8', width: 220, height: 260, align: 'center',
    }, [nwP.x - 1.45, 2.52, nwP.z + 0.04], 0.15, 0.56, 0.68);
    const nwBnr1 = addSignBox(dynamicG, bank, {
      title: 'স্বপ্ন · গরুর মাংস ৬৯৯/-', subtitle: 'তাজা বাজার · সাউথ সেন্ট্রাল রোড আউটলেট',
      bg: '#facc15', fg: '#991b1b', accent: '#0f172a', width: 420, height: 140, align: 'center',
    }, [nwP.x - 2.05, 4.35, nwP.z - 0.18], 0.20, 2.35, 0.80);
    const nwBnr2 = addSignBox(dynamicG, bank, {
      title: 'BCS অদিতি · ভর্তি চলছে', subtitle: '৪৭তম বিসিএস ও ব্যাংক জব কোচিং · খুলনা',
      bg: '#dcfce7', fg: '#14532d', accent: '#dc2626', width: 420, height: 110, align: 'center',
    }, [nwP.x - 2.05, 3.60, nwP.z - 0.18], 0.20, 2.35, 0.54);
    if (nwBnr1) swayingBanners.push({ mesh: nwBnr1, baseRx: 0, phase: 0.7 });
    if (nwBnr2) swayingBanners.push({ mesh: nwBnr2, baseRx: 0, phase: 1.9 });

    // NE Corner Pole: Realistic compact KCC directional street-name plate (accurate road names — NO fake highway gantry!)
    addSignBox(dynamicG, bank, {
      title: 'সাউথ সেন্ট্রাল রোড × বাবু খান রোড',
      subtitle: '↑ কমার্স কলেজ · → পাইওনিয়ার মহিলা কলেজ · ← করোনেশন স্কুল',
      bg: '#0c4a6e', fg: '#ffffff', accent: '#fde047', width: 520, height: 132, align: 'center',
    }, [neP.x - 0.35, 3.65, neP.z + 0.35], -0.45, 2.15, 0.56);

    // SE Corner Pole: Yellow `স্বপ্ন` hanging street banners right beside Pioneer College rounded wall (`step_94_shot_1`!)
    const seBnr = addSignBox(dynamicG, bank, {
      title: 'স্বপ্ন · সয়াবিন ও চাল অফার', subtitle: 'সাউথ সেন্ট্রাল রোড · খুলনা',
      bg: '#fde047', fg: '#7f1d1d', accent: '#1e3a8a', width: 320, height: 120, align: 'center',
    }, [seP.x + 0.4, 3.62, seP.z - 0.45], -Math.PI * 0.55, 1.55, 0.62);
    if (seBnr) swayingBanners.push({ mesh: seBnr, baseRx: 0, phase: 2.6 });
  }

  // Roadside Solar Streetlamps & Concrete Utility Poles cleanly behind curbs (zero poles on road asphalt!)
  const lampSpots = [
    [-82.8, -367.4, -0.275], [-102, -375.8, -0.275], [-146, -387.0, -0.275], [-214, -394.0, 0.0],
    [-187.4, -342.5, 0.06], [-170.2, -432.5, 0.09], [-164.6, -478.5, 0.09], [-5.5, -382, 0.0], [-13.2, -458, 0.22],
  ];
  for (const [lx, lz, lyaw] of lampSpots) {
    addSolarMedianStreetlamp(staticG, dynamicG, bank, lx, lz, lyaw);
    addCircle(lx, lz, 0.24, 9.5);
  }
  const poleSpots = [
    [-50.5, -344.2, -0.275], [-87.8, -356.2, -0.275], [-156, -377.4, -0.275], [-210, -381.0, 0.0],
    [-190.5, -348, 0.06], [-179.0, -450.2, 0.11], [-175.6, -469.2, 0.11], [3.8, -390, 0.0], [2.8, -464, 0.0],
  ];
  for (let i = 0; i < poleSpots.length; i++) {
    const [px, pz, pyaw] = poleSpots[i];
    cylinder(staticG, 0.10, 0.14, 8.6, [px, 4.3, pz], bank.darkConcrete, 8);
    addCircle(px, pz, 0.20, 8.6);
    decorateCorridorPole(dynamicG, px, pz, pyaw, 2100 + i);
  }

  // ============================================================================
  // HELPER: WALK-IN CORNER STOREFRONT / CAFE / PAVILION (WARM INTERIOR + WINDOWS)
  // ============================================================================
  function buildWalkableShop({
    name, zoneLabel, cx, cz, rotY = 0, w, d, h = 4.05, upperFloors = 2,
    wallMat = bank.crispWhite, intWallMat = warmInteriorMat, dadoMat = classDadoMat,
    accentMat = bank.emeraldWall, floorMat = tileFloorMat,
    tinAwning = false, doorWidth = 3.8, signTitle, signSub, signBg = '#143829', signAccent = '#fde047',
    upperSign = null, buildInterior,
  }) {
    const hw = w * 0.5, hd = d * 0.5;
    const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
    const toWorld = (lx, lz) => ({ x: cx + lx * cosR + lz * sinR, z: cz - lx * sinR + lz * cosR });

    const shopS = new THREE.Group();
    shopS.position.set(cx, 0, cz);
    shopS.rotation.y = rotY;
    staticG.add(shopS);

    const shopD = new THREE.Group();
    shopD.position.set(cx, 0, cz);
    shopD.rotation.y = rotY;
    dynamicG.add(shopD);

    box(shopS, [w, 0.18, d], [0, 0.09, 0], floorMat, { uvScale: 1.8 });
    box(shopS, [w + 1.2, 0.16, 2.2], [0, 0.08, hd + 1.05], bank.footpath, { castShadow: false, uvScale: 1.55 });
    box(shopS, [doorWidth + 0.6, 0.08, 0.52], [0, 0.13, hd + 0.24], bank.marbleWhite, { uvScale: 1.2 });
    const wc = toWorld(0, 0.55);
    addWalkableSlab(wc.x, wc.z, w + 1.2, d + 2.6, rotY, 0.18);

    // Exterior shell + warm interior plaster lining + wainscoting dado (zero ugly grey interior streaks!)
    box(shopS, [w, h, 0.26], [0, h * 0.5 + 0.18, -hd + 0.13], wallMat);
    box(shopS, [w - 0.56, h - 0.1, 0.04], [0, h * 0.5 + 0.18, -hd + 0.28], intWallMat);
    const bw = toWorld(0, -hd + 0.14);
    addOBB(bw.x, bw.z, w, 0.34, rotY, h + 1);

    for (const side of [-1, 1]) {
      box(shopS, [0.26, h, d], [side * (hw - 0.13), h * 0.5 + 0.18, 0], wallMat);
      box(shopS, [0.04, h - 0.1, d - 0.5], [side * (hw - 0.28), h * 0.5 + 0.18, 0], intWallMat);
      box(shopS, [0.06, 1.12, d - 0.5], [side * (hw - 0.30), 0.74, 0], dadoMat);
      const sw = toWorld(side * (hw - 0.14), 0);
      addOBB(sw.x, sw.z, 0.34, d, rotY, h + 1);
    }

    const sideFrontW = Math.max(0.8, (w - doorWidth) * 0.5);
    for (const side of [-1, 1]) {
      const fx = side * (doorWidth * 0.5 + sideFrontW * 0.5);
      box(shopS, [sideFrontW, 1.0, 0.24], [fx, 0.68, hd - 0.12], porticoBrickMat);
      box(shopS, [sideFrontW, 0.07, 0.28], [fx, 1.19, hd - 0.10], bank.darkConcrete);
      // Dark bronze-anodized architectural aluminum storefront frame & center mullion around crystal-clear display glass!
      box(shopS, [sideFrontW, 0.06, 0.18], [fx, h + 0.14, hd - 0.10], ironFenceMat);
      box(shopS, [0.065, h - 1.0, 0.18], [fx - sideFrontW * 0.5 + 0.03, 1.18 + (h - 1.0) * 0.5, hd - 0.10], ironFenceMat);
      box(shopS, [0.065, h - 1.0, 0.18], [fx + sideFrontW * 0.5 - 0.03, 1.18 + (h - 1.0) * 0.5, hd - 0.10], ironFenceMat);
      if (sideFrontW > 2.2) {
        box(shopS, [0.045, h - 1.0, 0.14], [fx, 1.18 + (h - 1.0) * 0.5, hd - 0.10], ironFenceMat);
      }
      box(shopD, [sideFrontW - 0.10, h - 1.08, 0.04], [fx, 1.18 + (h - 1.0) * 0.5, hd - 0.10], bank.glassClearTint, { castShadow: false });
      const fw = toWorld(fx, hd - 0.12);
      addOBB(fw.x, fw.z, sideFrontW, 0.30, rotY, h + 1);
    }
    // Crisp dark-aluminum doorway jambs framing the open walk-in shop entrance
    for (const side of [-1, 1]) {
      box(shopS, [0.07, h - 0.72, 0.22], [side * (doorWidth * 0.5), (h - 0.72) * 0.5 + 0.18, hd - 0.10], ironFenceMat);
    }
    box(shopS, [doorWidth + 0.4, 0.92, 0.28], [0, h - 0.26, hd - 0.14], accentMat);

    box(shopS, [w, 0.22, d], [0, h + 0.28, 0], bank.ceilingBright);
    if (tinAwning) {
      const awn = box(shopS, [w + 0.8, 0.08, 1.85], [0, 3.28, hd + 0.88], bank.corrugatedTin, { uvScale: 1.6 });
      awn.rotation.x = 0.16;
    } else {
      box(shopS, [w + 0.4, 0.12, 1.55], [0, 3.35, hd + 0.72], accentMat);
    }
    addSignBox(shopD, bank, {
      title: signTitle, subtitle: signSub, bg: signBg, fg: '#ffffff', accent: signAccent, width: 680, height: 160,
    }, [0, 3.90, hd + 0.16], 0, Math.min(w - 0.4, 10.2), 1.12);
    // Warm golden entrance sidewalk spill, festive bunting & wall-base contact AO strips!
    addWarmLightSpill(shopD, 0, 0.165, hd + 1.55, Math.min(w + 0.4, 8.6), 3.4, 0, 0.14, 0.56);
    addShopBunting(shopD, [-hw + 0.45, 3.16, hd + 0.42], [hw - 0.45, 3.16, hd + 0.42], 0.20, Math.max(8, Math.round(w)));
    addWallBaseAOStrip(shopD, w + 0.2, 0.44, [0, 0.16, hd + 0.04], 0);
    addWallBaseAOStrip(shopD, d + 0.2, 0.44, [-hw - 0.04, 0.16, 0], -Math.PI * 0.5);
    addWallBaseAOStrip(shopD, d + 0.2, 0.44, [hw + 0.04, 0.16, 0], Math.PI * 0.5);

    const totalH = h + 0.36 + upperFloors * 3.1;
    if (upperFloors > 0) {
      const uh = upperFloors * 3.1;
      const uy = h + 0.36 + uh * 0.5;
      box(shopS, [w - 0.10, uh, d - 0.14], [0, uy, -0.04], wallMat);
      box(shopS, [w + 0.26, 0.52, d + 0.26], [0, totalH + 0.22, -0.04], porticoBrickMat);
      const nFrontWin = Math.max(2, Math.min(4, Math.floor((w - 1.4) / 2.6)));
      const winSpan = (w - 2.4) / Math.max(1, nFrontWin - 1);
      for (let fl = 0; fl < upperFloors; fl++) {
        const floorBaseY = h + 0.36 + fl * 3.1;
        const wy = floorBaseY + 1.56;
        // Crisp horizontal architectural slab cornice band between floors
        box(shopS, [w + 0.12, 0.16, d + 0.16], [0, floorBaseY + 0.06, 0.02], colonialCreamMat);
        // Individual framed Bangladeshi grilled windows + chajja sunshades (replaces flat dark band!)
        for (let wi = 0; wi < nFrontWin; wi++) {
          const wx = nFrontWin === 1 ? 0 : (-w * 0.5 + 1.2 + wi * winSpan);
          addLocalGrilledWindow(shopS, wx, wy, hd - 0.06, 1.72, 1.38, 0, (fl + wi) % 2 === 0);
        }
        // Compact iron railing guard bar across front facade ledge
        box(shopS, [w - 0.9, 0.045, 0.045], [0, floorBaseY + 0.86, hd + 0.12], ironFenceMat);
        // Side-wall framed grilled windows on BOTH gables (zero blank side walls!)
        for (const side of [-1, 1]) {
          addLocalGrilledWindow(shopS, side * (hw - 0.06), wy, -d * 0.18, 1.68, 1.32, side * Math.PI * 0.5, fl % 2 === 1);
          addLocalGrilledWindow(shopS, side * (hw - 0.06), wy, d * 0.20, 1.68, 1.32, side * Math.PI * 0.5, fl % 2 === 0);
        }
        addSplitAcUnit(shopS, bank, [-hw + 1.15, wy - 0.55, hd + 0.10], 0);
      }
      // Rooftop black Gazi/RFL water tank on brick plinth
      box(shopS, [1.35, 0.30, 1.35], [hw * 0.35, totalH + 0.56, -hd * 0.25], porticoBrickMat);
      cylinder(shopS, 0.60, 0.62, 1.24, [hw * 0.35, totalH + 1.30, -hd * 0.25], bank.waterTank, 10);
      if (upperSign) {
        addSignBox(shopD, bank, {
          title: upperSign.title, subtitle: upperSign.sub || '', bg: upperSign.bg || '#1e3a8a', accent: '#fde047', width: 620, height: 150,
        }, [0, h + 1.95, hd + 0.16], 0, Math.min(w - 1.2, 8.8), 1.25);
      }
    }

    const intG = new THREE.Group();
    intG.position.set(cx, 0, cz);
    intG.rotation.y = rotY;
    root.add(intG);
    interiorGroups.push({ group: intG, cx, cz, maxDistSq: 88 * 88 });

    const staticIntG = new THREE.Group();
    intG.add(staticIntG);

    addSpinningFan(-w * 0.24, h + 0.16, 0.2, intG);
    addSpinningFan(w * 0.24, h + 0.16, 0.2, intG);
    // Emissive ceiling tube lamps illuminate shop shelves & doorway cleanly without toggling dynamic PointLight shader counts!
    for (const lx of [-w * 0.28, w * 0.28]) {
      box(staticIntG, [1.35, 0.045, 0.14], [lx, h + 0.16, 0.2], bank.lampGlow, { castShadow: false });
    }
    addPottedLeafyPalm(shopD, bank, -doorWidth * 0.5 - 0.45, 0.16, hd + 0.55);
    addPottedLeafyPalm(shopD, bank, doorWidth * 0.5 + 0.45, 0.16, hd + 0.55);

    shopZones.push({
      label: zoneLabel || name,
      cx, cz, hx: hw + 0.8, hz: hd + 1.2, cos: cosR, sin: sinR, minY: -0.5, maxY: h + 1.2,
    });

    buildInterior?.({ intG: staticIntG, liveIntG: intG, shopS, shopD, toWorld, rotY, hw, hd, floorY: 0.18, h });
    mergeStaticMeshes(staticIntG);
  }

  // ============================================================================
  // 2) REAL 1:1 SOUTH CENTRAL RD × BABU KHAN RD INTERSECTION 4 CORNERS (MAY 2024 STREET VIEW)
  //    - NE Corner: 2-Story Weathered Sage-Green & Red-Brick Jaali Corner Building + `আল আমিন স্টোর`
  //                 + East Ornate Bronze Gate/Slat Connector + Walk-in `অনিয়া বুক সেন্টার ও কমার্স বুক ডিপো`
  //    - SE Corner: Pioneer Women's College Rounded Grey-Terracotta Wall + Leaning Rain Tree
  //                 + Walk-in `ভাই ভাই চা ও বেকারী` + 4-Story Modern Slate-Blue `Regal` Building
  //    - NW Corner: `সরকারি শিশু পরিবার বালিকা (উত্তর), খুলনা` (Orange-Pilaster Mural Wall + Dark-Green Gate
  //                 + 2-Story Red-White Heritage Pediment Building + 5-Story Red-White Striped Dormitory)
  //    - SW Corner: `COLORBOX COSMETICS` (Black Board + Teal Shutter) + White-Shuttered Shop Row
  //                 + Weathered 2-Story Brick Building + Walk-in `CHEF DE DOLCE` Cafe
  // ============================================================================
  // Upgrade ALL 8 Babu Khan Junction architectural wall materials from flat untextured colors to full Weathered PBR Plaster + Rising-Damp Shader!
  const makeJncPbrPlaster = (hexStr, seedVal, { rough = 0.86, metal = 0.02, streak = 0.24, strength = 1.55, normalScale = 0.48 } = {}) => {
    const tex = makeWeatheredFacadePlasterTex(hexStr, seedVal, { streak });
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: metal });
    attachDerivedPBRMaps(mat, tex, { strength, roughBase: rough, normalScale });
    applyKhulnaWallWeatheringShader(mat);
    mat.userData._origNormalMap = mat.normalMap;
    mat.userData._origRoughnessMap = mat.roughnessMap;
    bank.pbrMats.push(mat);
    return mat;
  };
  const jncPlasterGreyMat = makeJncPbrPlaster('#a2a8ae', 7801, { rough: 0.88, streak: 0.26 });
  const jncTerracottaMat = makeJncPbrPlaster('#9e4c36', 7802, { rough: 0.84, streak: 0.22 });
  const jncSageGreenMat = makeJncPbrPlaster('#9db299', 7803, { rough: 0.86, streak: 0.26 });
  const jncDarkMossMat = makeJncPbrPlaster('#64725f', 7804, { rough: 0.90, streak: 0.30 });
  const jncBrightGrilleMat = new THREE.MeshStandardMaterial({ color: 0x2f8750, roughness: 0.42, metalness: 0.34, envMapIntensity: 0.9 });
  const jncOrangePilasterMat = makeJncPbrPlaster('#c55c30', 7805, { rough: 0.82, streak: 0.22 });
  const jncBottleGreenGateMat = new THREE.MeshStandardMaterial({ color: 0x155730, roughness: 0.40, metalness: 0.42, envMapIntensity: 0.95 });
  const jncHeritageRedMat = makeJncPbrPlaster('#9d3b30', 7806, { rough: 0.84, streak: 0.24 });
  const jncYellowAnnexMat = makeJncPbrPlaster('#d9c682', 7807, { rough: 0.86, streak: 0.22 });
  const jncBronzeGateMat = new THREE.MeshStandardMaterial({ color: 0x57402d, roughness: 0.42, metalness: 0.58, envMapIntensity: 1.05 });
  const jncSlateBlueMat = makeJncPbrPlaster('#5e768e', 7808, { rough: 0.78, metal: 0.04, streak: 0.18 });
  const jncDarkRecessMat = new THREE.MeshStandardMaterial({ color: 0x2b332e, roughness: 0.94 });
  const jncBrickJaaliMat = new THREE.MeshStandardMaterial({ map: makeConcreteJaliWallTex(), color: 0xc26549, roughness: 0.84 });

  const makePbrShutterMat = (baseHex, darkHex, seedIdx, rough = 0.46, metal = 0.34) => {
    const tex = makeCorrugatedShutterTex(baseHex, darkHex, seedIdx);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: metal, envMapIntensity: 0.92 });
    attachDerivedPBRMaps(mat, tex, { strength: 2.15, roughBase: rough, normalScale: 0.68 });
    mat.userData._origNormalMap = mat.normalMap;
    mat.userData._origRoughnessMap = mat.roughnessMap;
    bank.pbrMats.push(mat);
    return mat;
  };
  const creamShutterMat = makePbrShutterMat('#e2dbd0', '#aca492', 1, 0.50, 0.28);
  const orangeShutterMat = makePbrShutterMat('#cf5637', '#96351c', 2, 0.46, 0.32);
  const tealShutterMat = makePbrShutterMat('#2d9c90', '#19635b', 3, 0.46, 0.34);
  const whiteShutterMat = makePbrShutterMat('#e4e8ee', '#adb5c0', 4, 0.48, 0.28);

  // ----------------------------------------------------------------------------
  // 2a. NE CORNER (`step_92_shot_2`, `step_90_shot_1`, `step_103_shot_2`, `step_103_shot_3`):
  //     Iconic 2-Story Weathered Sage-Green & Red-Brick Jaali Corner Building + `আল আমিন স্টোর`
  //     + East Ornate Bronze Gate/Slat Connector + Walk-in `অনিয়া বুক সেন্টার ও কমার্স বুক ডিপো`
  // ----------------------------------------------------------------------------
  {
    const cxN = -164.5, czN = -398.5, rotN = -0.219; // local +Z faces SSW onto S Central Rd; local -X faces Babu Khan Rd!
    const wN = 13.4, dN = 7.4, hwN = wN * 0.5, hdN = dN * 0.5;
    const gS = new THREE.Group();
    gS.position.set(cxN, 0, czN);
    gS.rotation.y = rotN;
    staticG.add(gS);
    const gD = new THREE.Group();
    gD.position.set(cxN, 0, czN);
    gD.rotation.y = rotN;
    dynamicG.add(gD);

    // Concrete 3-step entry plinth hugging the SW chamfered corner (`step_92_shot_2.png`)
    box(gS, [wN + 0.8, 0.36, dN + 0.8], [0, 0.18, 0], bank.concrete);
    for (let st = 0; st < 3; st++) {
      box(gS, [9.2, 0.12, 0.36], [-1.6, 0.06 + st * 0.12, hdN + 0.86 - st * 0.24], bank.concrete);
    }

    // Ground-floor weathered cream-plaster masonry shell (`h = 3.45m`)
    box(gS, [wN - 0.1, 3.45, dN - 0.1], [0, 2.08, 0], colonialCreamMat);
    // 3 bays of pale cream corrugated rolling steel shutters facing South Central Rd (on gD for crisp [0..1] slats + steel guide tracks & lock bars!)
    for (const sx of [-4.6, -1.6, 1.35]) {
      const shM = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.55, 0.12), creamShutterMat);
      shM.position.set(sx, 1.68, hdN + 0.02);
      shM.castShadow = true; shM.receiveShadow = true;
      gD.add(shM);
      box(gS, [2.66, 0.24, 0.28], [sx, 3.06, hdN + 0.10], bank.darkConcrete);
      // Galvanized side guide tracks + bottom steel lock bar + center padlock hasp
      box(gS, [0.07, 2.60, 0.16], [sx - 1.30, 1.68, hdN + 0.05], ironFenceMat);
      box(gS, [0.07, 2.60, 0.16], [sx + 1.30, 1.68, hdN + 0.05], ironFenceMat);
      box(gS, [2.58, 0.08, 0.16], [sx, 0.44, hdN + 0.06], ironFenceMat);
      box(gS, [0.16, 0.18, 0.08], [sx, 0.62, hdN + 0.10], bank.stainlessChrome);
    }
    // Bright Red-Orange Corrugated Shutter Shop (`আল আমিন স্টোর`) facing West onto Babu Khan Rd (`step_103_shot_3.png`!)
    for (const sz of [-1.45, 1.45]) {
      const oSh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.55, 2.48), orangeShutterMat);
      oSh.position.set(-hwN - 0.02, 1.68, sz);
      oSh.castShadow = true; oSh.receiveShadow = true;
      gD.add(oSh);
      box(gS, [0.26, 0.24, 2.58], [-hwN - 0.09, 3.06, sz], bank.darkConcrete);
      box(gS, [0.16, 0.08, 2.50], [-hwN - 0.06, 0.44, sz], ironFenceMat);
      box(gS, [0.08, 0.18, 0.16], [-hwN - 0.10, 0.62, sz], bank.stainlessChrome);
    }
    addSignBox(gD, bank, {
      title: 'আল আমিন স্টোর', subtitle: 'স্টেশনারি, বই ও ফটোকপি · বাবু খান রোড',
      bg: '#b91c1c', fg: '#ffffff', accent: '#fde047', width: 420, height: 112, align: 'center',
    }, [-hwN - 0.16, 3.42, 0], -Math.PI * 0.5, 4.6, 0.72);
    // Authentic pink bKash/Nagad agent wall board + 2F split-AC units + wall-base contact AO + warm shutter light-spill!
    addSignBox(gD, bank, {
      title: 'বিকাশ · নগদ · রকেট', subtitle: 'ক্যাশ ইন · ক্যাশ আউট · ফ্লেক্সিলোড',
      bg: '#be185d', fg: '#ffffff', accent: '#fde047', width: 320, height: 140, align: 'center',
    }, [-hwN - 0.14, 2.38, -3.15], -Math.PI * 0.5, 1.05, 0.56);
    addSplitAcUnit(gS, bank, [-3.4, 4.42, hdN + 0.44], 0);
    addSplitAcUnit(gS, bank, [-hwN - 0.32, 4.42, -1.5], -Math.PI * 0.5);
    addWallBaseAOStrip(gD, wN + 0.6, 0.44, [0, 0.18, hdN + 0.42], 0);
    addWallBaseAOStrip(gD, dN + 0.6, 0.44, [-hwN - 0.42, 0.18, 0], -Math.PI * 0.5);
    addWarmLightSpill(gD, -hwN - 1.35, 0.165, 0, 2.6, 5.2, 0, 0.12, 0.50);

    // 2nd Floor: Signature Weathered Sage-Green Overhanging Veranda + Slotted Balustrade + Green Diamond Lattice (`step_92_shot_2.png`!)
    const f2Y = 3.82;
    box(gS, [wN + 0.55, 0.24, dN + 0.65], [-0.08, f2Y, 0.12], jncDarkMossMat);
    box(gS, [wN - 2.6, 3.35, dN - 0.4], [-1.35, f2Y + 1.78, -0.18], jncSageGreenMat);
    // Horizontal slotted concrete veranda balustrade along South & West sides (`— — —` slots!)
    box(gS, [10.4, 0.46, 0.20], [-1.5, f2Y + 0.34, hdN + 0.32], jncSageGreenMat);
    box(gS, [10.4, 0.16, 0.22], [-1.5, f2Y + 1.02, hdN + 0.32], jncSageGreenMat);
    for (let sx = -6.2; sx <= 3.3; sx += 1.05) {
      box(gS, [0.34, 0.48, 0.18], [sx, f2Y + 0.76, hdN + 0.32], jncSageGreenMat);
    }
    box(gS, [0.20, 0.46, dN + 0.4], [-hwN - 0.24, f2Y + 0.34, 0.08], jncSageGreenMat);
    box(gS, [0.22, 0.16, dN + 0.4], [-hwN - 0.24, f2Y + 1.02, 0.08], jncSageGreenMat);
    // Bright Leaf-Green Veranda Security Grille Enclosure above balustrade with REAL 3D Recessed Interior Veranda Depth (`junction_05`, `junction_09`!)
    // Warm cream plastered veranda rear wall recessed inside + soffit ceiling + teak veranda windows & warm fluorescent tube light!
    box(gS, [10.0, 1.92, 0.10], [-1.5, f2Y + 2.04, hdN - 0.22], colonialCreamMat, { castShadow: false });
    box(gS, [10.1, 0.10, 0.56], [-1.5, f2Y + 2.98, hdN + 0.04], bank.modernWhite, { castShadow: false });
    for (const vwx of [-4.6, -1.5, 1.6]) {
      box(gS, [1.38, 1.35, 0.08], [vwx, f2Y + 1.98, hdN - 0.15], teakWoodMat, { castShadow: false });
      box(gS, [1.14, 1.12, 0.06], [vwx, f2Y + 1.98, hdN - 0.12], vwx === -1.5 ? bank.mezWindowLit : bank.mezWindow, { castShadow: false });
    }
    box(gD, [3.2, 0.05, 0.07], [-1.5, f2Y + 2.90, hdN + 0.08], bank.lampGlow, { castShadow: false });
    for (let gx = -6.3; gx <= 3.3; gx += 0.38) {
      box(gS, [0.032, 1.90, 0.04], [gx, f2Y + 2.04, hdN + 0.28], jncBrightGrilleMat);
    }
    for (let gy = 0; gy < 5; gy++) {
      box(gS, [10.1, 0.032, 0.04], [-1.5, f2Y + 1.24 + gy * 0.40, hdN + 0.28], jncBrightGrilleMat);
    }
    // West 2F veranda grille facing Babu Khan Rd with recessed warm interior wall & veranda tube
    box(gS, [0.10, 1.92, dN - 0.4], [-hwN + 0.22, f2Y + 2.04, 0], colonialCreamMat, { castShadow: false });
    box(gS, [0.08, 1.35, 1.42], [-hwN + 0.16, f2Y + 1.98, -0.8], teakWoodMat, { castShadow: false });
    box(gS, [0.06, 1.12, 1.18], [-hwN + 0.13, f2Y + 1.98, -0.8], bank.mezWindowLit, { castShadow: false });
    box(gD, [0.07, 0.05, 2.2], [-hwN - 0.02, f2Y + 2.90, 0], bank.lampGlow, { castShadow: false });
    for (let gz = -3.2; gz <= 3.2; gz += 0.42) {
      box(gS, [0.04, 1.90, 0.032], [-hwN - 0.22, f2Y + 2.04, gz], jncBrightGrilleMat);
    }
    // Exterior galvanized PVC rainwater downpipe along the stair-tower junction
    cylinder(gS, 0.045, 0.045, 7.65, [3.52, 4.02, hdN + 0.34], bank.concrete, 6);
    // Weathered sage-green top cornice fascia & mossy parapet (`step_92_shot_2.png`!)
    box(gS, [10.6, 0.92, dN + 0.72], [-1.5, f2Y + 3.42, 0.12], jncSageGreenMat);
    box(gS, [10.7, 0.24, dN + 0.80], [-1.5, f2Y + 3.92, 0.12], jncDarkMossMat);

    // SIGNATURE EAST 2-STORY TERRACOTTA BRICK-JAALI & 4 VERTICAL WHITE BRISE-SOLEIL FIN STAIR TOWER (`step_92_shot_2.png`!)
    const twX = 5.15;
    box(gS, [3.15, 7.75, dN + 0.28], [twX, 4.05, 0.05], jncSageGreenMat);
    box(gS, [3.26, 0.42, dN + 0.48], [twX, 8.02, 0.08], jncDarkMossMat);
    // Flanking exposed terracotta-red perforated brick jaali strips left & right of fins
    for (const jx of [twX - 1.22, twX + 1.22]) {
      box(gS, [0.58, 5.45, 0.18], [jx, 4.82, hdN + 0.18], jncBrickJaaliMat, { uvScale: 0.75 });
    }
    // Deep recessed stair glazing + 4 iconic bold vertical sculpted white concrete brise-soleil fins (`||||`, `step_92_shot_2.png`!)
    box(gS, [1.84, 5.45, 0.12], [twX, 4.82, hdN + 0.08], jncDarkRecessMat, { castShadow: false });
    for (let fi = 0; fi < 4; fi++) {
      const fx = twX - 0.66 + fi * 0.44;
      box(gS, [0.17, 2.38, 0.62], [fx, 3.35, hdN + 0.36], bank.crispWhite);
      box(gS, [0.17, 2.38, 0.62], [fx, 6.20, hdN + 0.36], bank.crispWhite);
    }
    box(gS, [2.95, 0.22, 0.52], [twX, 4.78, hdN + 0.26], jncDarkMossMat);
    cylinder(gS, 0.62, 0.64, 1.25, [-2.2, 8.68, -1.2], bank.waterTank, 12);
    addOBB(cxN, czN, wN + 0.4, dN + 0.6, rotN, 8.6);

    // East Compound Connector (`step_90_shot_1.png`!): Ornate Bronze Iron Gate + Concrete Vertical-Slat Wall
    // bridging seamlessly from NE Sage-Green Building's East stair tower to Opposite North Compound (`-145.9, -388.6`)!
    const connPts = [
      [-157.8, -393.1],
      [-145.8, -389.0],
    ];
    const cdx = connPts[1][0] - connPts[0][0];
    const cdz = connPts[1][1] - connPts[0][1];
    const cLen = Math.hypot(cdx, cdz);
    const cYaw = Math.atan2(cdx, cdz);
    const cmx = (connPts[0][0] + connPts[1][0]) * 0.5;
    const cmz = (connPts[0][1] + connPts[1][1]) * 0.5;
    const connG = new THREE.Group();
    connG.position.set(cmx, 0, cmz);
    connG.rotation.y = rotN;
    staticG.add(connG);
    const connD = new THREE.Group();
    connD.position.set(cmx, 0, cmz);
    connD.rotation.y = rotN;
    dynamicG.add(connD);
    // White gate piers + Ornate Dark-Bronze Wrought-Iron Double Gate (`step_92_shot_2.png` bottom right!)
    for (const pxG of [-cLen * 0.5 + 0.45, -cLen * 0.5 + 3.65]) {
      box(connG, [0.56, 2.35, 0.56], [pxG, 1.18, 0], bank.modernWhite);
      box(connG, [0.68, 0.14, 0.68], [pxG, 2.40, 0], jncTerracottaMat);
    }
    box(connG, [2.72, 2.02, 0.08], [-cLen * 0.5 + 2.05, 1.08, 0], jncBronzeGateMat);
    for (let bg = -1.15; bg <= 1.18; bg += 0.22) {
      cylinder(connG, 0.018, 0.018, 2.04, [-cLen * 0.5 + 2.05 + bg, 1.08, 0.04], bank.brass, 5);
    }
    // Concrete vertical-slat wall running East to Opposite North Compound (`step_90_shot_1.png`!)
    box(connG, [cLen - 4.0, 0.56, 0.24], [1.85, 0.28, 0], bank.concrete);
    box(connG, [cLen - 4.0, 0.14, 0.28], [1.85, 2.08, 0], bank.concrete);
    for (let sxC = -cLen * 0.5 + 4.15; sxC <= cLen * 0.5 - 0.15; sxC += 0.36) {
      box(connG, [0.16, 1.52, 0.12], [sxC, 1.28, 0], jncSageGreenMat);
    }
    // Overhead blue-and-white `উদ্ভাস-উন্মেষ · মেডিকেল/ইঞ্জিনিয়ারিং ভর্তি` banner (`step_90_shot_1.png`!)
    const udvBnr = addSignBox(connD, bank, {
      title: 'উদ্ভাস-উন্মেষ · মেডিকেল ও ইঞ্জিনিয়ারিং ভর্তি',
      subtitle: 'HSC ২০২৬ একাডেমিক ও অ্যাডমিশন প্রোগ্রাম · খুলনা শাখা',
      bg: '#eff6ff', fg: '#1d4ed8', accent: '#dc2626', width: 520, height: 150, align: 'center',
    }, [-0.6, 4.15, 0.95], 0.10, 4.6, 1.12);
    if (udvBnr) swayingBanners.push({ mesh: udvBnr, baseRx: 0, phase: 1.2 });
    // Overhanging lush Bakul shade canopy inside the NE compound behind bronze gate
    tripoFoliage.add(TRIPO_BAKUL_URL, cmx - 1.2, 0.14, cmz - 3.6, 7.6, 1.4, { swayAmp: 0.025, maxDist: 205 });
    addOBB(cmx, cmz, 0.42, cLen, cYaw, 2.6);
  }

  // Walk-in `"অনিয়া বুক সেন্টার ও খুলনা কমার্স বুক ডিপো"` immediately North on Babu Khan Rd East (`step_103_shot_2.png`!)
  // Positioned cleanly between NE Sage-Green Building (`z <= -403.6`) & Commerce College South Fence (`z = -413.2`)!
  buildWalkableShop({
    name: 'KhulnaCommerceBookDepot',
    zoneLabel: 'ANIA BOOK CENTER & COMMERCE BOOK DEPOT',
    cx: -167.2, cz: -408.2, rotY: -Math.PI * 0.5 + 0.08, w: 8.4, d: 7.4, upperFloors: 2,
    wallMat: bank.crispWhite, dadoMat: teakWoodMat, accentMat: bank.acpBlue, doorWidth: 3.4,
    signTitle: 'অনিয়া বুক সেন্টার ও কমার্স বুক ডিপো',
    signSub: 'অনার্স · মাস্টার্স বই, নোটস ও লেজার ফটোকপি · বাবু খান রোড',
    signBg: '#1e3a8a', signAccent: '#fde047',
    upperSign: { title: 'প্রফেসরস ও পাঞ্জেরী একাডেমিক কর্নার', sub: '২য় তলা · বাবু খান রোড · কমার্স কলেজ সংলগ্ন', bg: '#0f172a' },
    buildInterior: ({ intG, liveIntG, toWorld, rotY, hw, hd, floorY }) => {
      const backMural = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 3.80), bookDepotWallMat);
      backMural.position.set(0, floorY + 1.90, -hd + 0.34);
      intG.add(backMural);

      // Photoreal backlit bookstore shelf bays on both side walls (replaces chunky primary-color cubes visible in `junction_07`!)
      for (const side of [-1, 1]) {
        const sx = side * (hw - 0.50);
        box(intG, [0.10, 3.16, 4.52], [sx + side * 0.16, floorY + 1.58, -0.3], teakWoodMat);
        box(intG, [0.42, 3.16, 0.09], [sx, floorY + 1.58, -2.52], teakWoodMat);
        box(intG, [0.42, 3.16, 0.09], [sx, floorY + 1.58, 1.92], teakWoodMat);
        box(intG, [0.44, 0.10, 4.54], [sx, floorY + 3.14, -0.3], teakWoodMat);
        const sideShelfMural = new THREE.Mesh(new THREE.PlaneGeometry(4.36, 2.98), bookDepotWallMat);
        sideShelfMural.position.set(sx - side * 0.02, floorY + 1.56, -0.3);
        sideShelfMural.rotation.y = -side * Math.PI * 0.5;
        intG.add(sideShelfMural);
        // Subtle projecting teakwood shelf edge trim rails for 3D parallax depth
        for (let sh = 0; sh < 5; sh++) {
          const sy = floorY + 0.36 + sh * 0.58;
          box(intG, [0.18, 0.035, 4.38], [sx - side * 0.09, sy, -0.3], lightWoodMat);
        }
      }

      box(intG, [4.2, 0.96, 0.80], [0.2, floorY + 0.48, -hd + 2.05], teakWoodMat);
      box(intG, [4.3, 0.06, 0.88], [0.2, floorY + 0.98, -hd + 2.05], bank.marbleWhite);
      box(intG, [1.5, 0.46, 0.58], [-0.9, floorY + 1.24, -hd + 2.05], bank.glassClearTint);
      const cw = toWorld(0.2, -hd + 2.05);
      addOBB(cw.x, cw.z, 4.3, 0.92, rotY, 2.5);

      box(intG, [0.98, 1.15, 0.84], [2.45, floorY + 0.58, -hd + 1.55], bank.modernSlate);
      box(intG, [0.88, 0.14, 0.76], [2.45, floorY + 1.22, -hd + 1.55], bank.modernWhite);

      spawnRealisticHumanGLB({
        url: './assets/player-kurta-blue.glb?v=v2hd',
        x: 0.2, y: floorY + 0.02, z: -hd + 1.22, rotY: 0, targetH: 1.72,
        clipName: 'Idle', timeOffset: 0.9, kurtaTint: 0xbfdbfe, parentG: liveIntG || intG,
      });

      box(intG, [1.85, 0.44, 0.50], [-2.1, floorY + 0.22, 1.35], teakWoodMat);
      const seatPos = toWorld(-2.1, 1.35);
      seats.push({ seatX: seatPos.x, seatZ: seatPos.z, seatY: floorY + 0.46, yaw: rotY, fy: floorY, label: 'বইয়ের দোকানের বেঞ্চ', shopServiceId: 'book_depot' });

      const svcPos = toWorld(0.1, 0.2);
      registerServiceStation({
        id: 'book_depot', x: svcPos.x, z: svcPos.z, y: floorY, radius: 3.4,
        items: [
          {
            label: 'কমার্স লেকচার নোট ও ফটোকপি (৳৩০)',
            price: 30, heal: 8, variant: 'medicine_ors',
            prompt: '[E] নোট ফটোকপি ও স্টেশনারি কিনুন (৳৩০)  [K] মেনু বদলান',
            toast: '📚 অনিয়া ও কমার্স বুক ডিপো থেকে নতুন লেকচার শীট ফটোকপি করা হলো!',
          },
          {
            label: 'ঠান্ডা মিনারেল ওয়াটার (৳২০)',
            price: 20, heal: 16, variant: 'medicine_ors',
            prompt: '[E] ঠান্ডা মিনারেল ওয়াটার নিন (৳২০ · +16 HP)  [K] মেনু বদলান',
            toast: '💧 ঠান্ডা পানিতে প্রশান্তি পেলেন (+16 HP)!',
          },
        ],
      });
    },
  });

  // ----------------------------------------------------------------------------
  // 2b. SE CORNER (`step_94_shot_1`, `step_103_shot_3`):
  //     Pioneer Women's College Rounded Grey-Terracotta Boundary Wall Extension + Arching Shade Trees
  //     + Walk-in `ভাই ভাই চা ও বেকারী` + 4-Story Modern Slate-Blue `Regal` Building down Babu Khan South!
  // ----------------------------------------------------------------------------
  {
    const addPioneerCornerWallSeg = (x0, z0, x1, z1) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.4) return;
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const yaw = Math.atan2(dx, dz);
      addRotBox(staticG, [0.30, 2.16, len], [mx, 1.08, mz], jncPlasterGreyMat, yaw);
      // Lower damp plinth ledge + upper terracotta coping & subtle architectural cornice drip bead
      addRotBox(staticG, [0.36, 0.28, len + 0.04], [mx, 0.16, mz], bank.darkConcrete, yaw, { castShadow: false });
      addRotBox(staticG, [0.44, 0.13, len + 0.10], [mx, 2.21, mz], jncTerracottaMat, yaw);
      addRotBox(staticG, [0.35, 0.06, len + 0.04], [mx, 2.08, mz], bank.darkConcrete, yaw, { castShadow: false });
      const nPil = Math.max(1, Math.round(len / 2.85));
      for (let i = 0; i <= nPil; i++) {
        const t = i / nPil;
        const px = x0 + dx * t, pz = z0 + dz * t;
        addRotBox(staticG, [0.40, 2.28, 0.32], [px, 1.14, pz], jncTerracottaMat, yaw);
        addRotBox(staticG, [0.46, 0.07, 0.38], [px, 2.30, pz], jncTerracottaMat, yaw);
      }
      addOBB(mx, mz, 0.42, len, yaw, 2.5);
    };
    // Seamlessly extends Pioneer's West front wall (-160.1,-378.0) all the way to the rounded SE corner & South down Babu Khan Rd East!
    addPioneerCornerWallSeg(-160.05, -377.95, -171.85, -380.55);
    addPioneerCornerWallSeg(-171.85, -380.55, -173.45, -379.55);
    addPioneerCornerWallSeg(-173.45, -379.55, -174.15, -377.65);
    addPioneerCornerWallSeg(-174.15, -377.65, -174.75, -356.40);
    addPioneerCornerWallSeg(-174.75, -356.40, -164.40, -358.40);

    // Lush enclosed SE green garden patch + overhanging shade trees & spilling bougainvillea vines framing the rounded SE corner (`junction_08`!)
    box(staticG, [10.6, 0.14, 21.6], [-168.8, 0.07, -368.5], durbaTurfMat, { castShadow: false, uvScale: 5.5 });
    tripoFoliage.add(KHULNA_LEANING_RAINTREE_URL, -170.8, 0.14, -376.4, 6.4, 2.55, { swayAmp: 0.030, castShadow: true, maxDist: 220 });
    tripoFoliage.add(TRIPO_BAKUL_URL, -170.2, 0.14, -365.5, 8.6, 0.9, { swayAmp: 0.026, maxDist: 215 });
    for (const [bvx, bvy, bvz, bvs, bvr] of [
      [-166.5, 2.18, -379.2, 1.55, 0.4],
      [-172.6, 2.15, -379.8, 1.75, 1.9],
      [-174.3, 2.16, -371.4, 1.65, 2.8],
      [-174.5, 2.15, -362.8, 1.55, 0.9],
    ]) {
      tripoFoliage.add(KHULNA_BOUGAINVILLEA_URL, bvx, bvy, bvz, bvs, bvr, { swayAmp: 0.022, castShadow: false, maxDist: 195 });
    }
    addCoconutPalm(-168.5, -372.5, 11.2, -0.5, -0.4);
  }

  // Walk-in `"ভাই ভাই চা ও বেকারী"` positioned cleanly South of Pioneer SE Corner Wall on Babu Khan Rd East (`cz = -348.5`)!
  buildWalkableShop({
    name: 'CharRastaBhaiBhaiTea',
    zoneLabel: 'BHAI BHAI TEA & BAKERY · BABU KHAN ROAD',
    cx: -169.5, cz: -348.5, rotY: -1.51, w: 11.0, d: 8.0, upperFloors: 2,
    wallMat: colonialCreamMat, dadoMat: porticoBrickMat, accentMat: bank.acpEmerald,
    tinAwning: true, doorWidth: 3.6,
    signTitle: 'ভাই ভাই চা ও বেকারী · বাবু খান রোড',
    signSub: 'গরম দুধ চা · সিঙ্গারা · বন-বিস্কুট · ২৪ ঘণ্টা ছাত্র আড্ডা',
    signBg: '#065f46', signAccent: '#fef08a',
    buildInterior: ({ intG, liveIntG, toWorld, rotY, hd, floorY }) => {
      const shelfMural = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 3.65), bank.billalShelfWall);
      shelfMural.position.set(0, floorY + 1.88, -hd + 0.34);
      intG.add(shelfMural);

      box(intG, [5.2, 0.96, 0.86], [0, floorY + 0.48, -hd + 1.85], bank.creamSubwayTile);
      box(intG, [5.3, 0.07, 0.96], [0, floorY + 0.98, -hd + 1.85], bank.marbleWhite);
      box(intG, [0.75, 0.22, 0.65], [-1.5, floorY + 1.08, -hd + 1.85], porticoBrickMat);
      box(intG, [0.42, 0.08, 0.42], [-1.5, floorY + 1.20, -hd + 1.85], bank.emberGlow, { castShadow: false });
      cylinder(intG, 0.24, 0.27, 0.42, [-1.5, floorY + 1.42, -hd + 1.85], bank.stainlessChrome, 14);
      const stW = toWorld(-1.5, -hd + 1.85);
      spawnAnimatedSteam(stW.x, floorY + 1.70, stW.z, 3, 0.08);
      box(intG, [1.6, 0.72, 0.62], [1.45, floorY + 1.35, -hd + 1.85], bank.glassClearTint);
      const cw = toWorld(0, -hd + 1.85);
      addOBB(cw.x, cw.z, 5.3, 0.96, rotY, 2.5);

      spawnRealisticHumanGLB({
        url: './assets/player-bangladeshi.glb?v=v8clean',
        x: -0.2, y: floorY + 0.02, z: -hd + 1.08, rotY: 0, targetH: 1.70,
        clipName: 'Idle', timeOffset: 1.7, kurtaTint: 0xa7f3d0, parentG: liveIntG || intG,
      });

      for (const tx of [-2.4, 2.4]) {
        box(intG, [1.35, 0.72, 0.84], [tx, floorY + 0.36, 1.05], teakWoodMat);
        addTeaTableProps(intG, bank, tx, floorY + 0.72, 1.05, 'malai');
        const tw = toWorld(tx, 1.05);
        addOBB(tw.x, tw.z, 1.35, 0.84, rotY, 1.4);
        const sPos = toWorld(tx, 1.90);
        seats.push({ seatX: sPos.x, seatZ: sPos.z, seatY: floorY + 0.46, yaw: rotY + Math.PI, fy: floorY, label: 'ভাই ভাই টি স্টল বেঞ্চ', shopServiceId: 'charrasta_tea' });
      }
      const svcPos = toWorld(0, -hd + 3.05);
      registerServiceStation({
        id: 'charrasta_tea', x: svcPos.x, z: svcPos.z, y: floorY, radius: 3.1,
        items: [
          {
            label: 'স্পেশাল দুধ চা ও বন (৳২৫)',
            price: 25, heal: 22, variant: 'malai_tea',
            prompt: '[E] গরম দুধ চা ও বন অর্ডার করুন (৳২৫ · +22 HP)  [K] মেনু বদলান',
            toast: '☕ ভাই ভাই চা-এর দোকানে গরম দুধ চা পান করলেন (+22 HP)!',
          },
          {
            label: 'গরম সিঙ্গারা ও দুধ চা (৳৩০)',
            price: 30, heal: 25, variant: 'singara_tea',
            prompt: '[E] গরম সিঙ্গারা ও চা অর্ডার করুন (৳৩০ · +25 HP)  [K] মেনু বদলান',
            toast: '🥟 বাবু খান রোডে গরম সিঙ্গারা ও চা খেলেন (+25 HP)!',
          },
        ],
      });
    },
  });

  // 4-Story Modern Slate-Blue `Regal` Building visible looking South down Babu Khan Rd (`step_103_shot_3.png`!)
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -168.0, cz: -331.5, rotY: -Math.PI * 0.5 + 0.06, w: 15.0, d: 9.2, floors: 4,
    wallMat: jncSlateBlueMat, accentMat: bank.acpBlue, seed: 808,
    customBuild: addCommercialSideAndBackDetail,
    bays: [
      { kind: 'glass', interiorKind: 'dept_store', title: 'REGAL · ফার্নিচার ও হোম ডেকোর', sub: 'BABU KHAN RD SOUTH · KHULNA', bg: '#1e3a8a' },
      { kind: 'glass', interiorKind: 'pharm', title: 'ব্লুজ ক্যাফে ও জেনারেল মার্ট', sub: 'NEAR PIONEER COLLEGE', bg: '#0f172a' },
    ],
    upperSign: { title: 'REGAL FURNITURE & APPLIANCES', sub: 'বাবু খান রোড, খুলনা', bg: '#0f172a', accent: '#fde047' },
  });

  // ----------------------------------------------------------------------------
  // 2c. NW CORNER (`step_86_shot_1`, `step_94_shot_3`, `step_103_shot_2`):
  //     `সরকারি শিশু পরিবার বালিকা (উত্তর), খুলনা · সমাজসেবা অধিদপ্তর`
  //     - Orange-Terracotta Pyramidal-Cap Pilasters & Colorful Social Welfare Mural Boundary Wall
  //     - Interactive `[E]` Dark Bottle-Green Double-Leaf Steel Gate with Golden-Orange Circular Emblem
  //     - Iconic 2-Story Red-and-White Heritage Pediment Main Building + 5-Story Red-White Striped Dormitory
  //     - 1-Story Yellow Staff Annex Block north along Babu Khan Rd + Mature Courtyard Mango & Palm Trees!
  // ----------------------------------------------------------------------------
  {
    const muralMats = [0, 1, 2, 3].map((v) => new THREE.MeshStandardMaterial({
      map: makeShishuParibarMuralTex(v), roughness: 0.84, metalness: 0.02, side: THREE.DoubleSide,
    }));
    const addShishuMuralWall = (x0, z0, x1, z1, bayCount, startIdx = 0, faceOutSign = 1) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      const yaw = Math.atan2(dx, dz);
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const bayLen = len / bayCount;
      // Continuous masonry wall backing & terracotta coping
      addRotBox(staticG, [0.30, 2.18, len], [mx, 1.09, mz], colonialCreamMat, yaw);
      addRotBox(staticG, [0.38, 0.14, len + 0.06], [mx, 2.24, mz], jncOrangePilasterMat, yaw);
      // Outward normal for street-facing Social Welfare mural planes
      const nx = (dz / len) * faceOutSign;
      const nz = (-dx / len) * faceOutSign;
      const planeYaw = Math.atan2(nx, nz);
      for (let i = 0; i < bayCount; i++) {
        const t = (i + 0.5) / bayCount;
        const bx = x0 + dx * t;
        const bz = z0 + dz * t;
        const muralM = new THREE.Mesh(new THREE.PlaneGeometry(bayLen - 0.40, 1.92), muralMats[(startIdx + i) % muralMats.length]);
        muralM.position.set(bx + nx * 0.175, 1.12, bz + nz * 0.175);
        muralM.rotation.y = planeYaw;
        dynamicG.add(muralM);
      }
      // Signature Orange-Terracotta Square Pilasters topped with 3D Pyramidal Concrete Caps (`step_103_shot_2.png`!)
      for (let i = 0; i <= bayCount; i++) {
        const t = i / bayCount;
        const px = x0 + dx * t;
        const pz = z0 + dz * t;
        addRotBox(staticG, [0.42, 2.34, 0.42], [px, 1.17, pz], jncOrangePilasterMat, yaw);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.28, 4), jncOrangePilasterMat);
        cap.position.set(px, 2.48, pz);
        cap.rotation.y = yaw + Math.PI * 0.25;
        staticG.add(cap);
      }
      addOBB(mx, mz, 0.45, len, yaw, 2.7);
    };

    // Enclosed lush green courtyard lawn inside Govt. Shishu Paribar compound (`x: -222..-186, z: -435.2..-396`)
    box(staticG, [35.5, 0.14, 39.2], [-204.0, 0.07, -415.6], durbaTurfMat, { castShadow: false, uvScale: 3.6 });
    addWalkableSlab(-204.0, -415.6, 36.0, 39.8, 0, 0.15);

    // 1. South wall along South Central Rd West (`(-187.2, -395.4)` -> `(-221.8, -394.6)`, faces South `+Z` -> `faceOutSign = +1`!)
    addShishuMuralWall(-187.2, -395.4, -221.8, -394.6, 10, 0, 1);
    // 2. Corner chamfer (`(-187.2, -395.4)` -> `(-186.4, -397.4)`, faces SE -> `faceOutSign = -1`!)
    addShishuMuralWall(-187.2, -395.4, -186.4, -397.4, 1, 2, -1);
    // 3. Babu Khan Rd North wall South of Main Gate (`(-186.4, -397.4)` -> `(-185.6, -405.4)`, faces East `+X` -> `faceOutSign = -1`!)
    addShishuMuralWall(-186.4, -397.4, -185.6, -405.4, 3, 1, -1);
    // 4. Babu Khan Rd North wall North of Main Gate (`(-185.1, -410.4)` -> `(-183.0, -435.2)`, faces East `+X` -> `faceOutSign = -1`!)
    addShishuMuralWall(-185.1, -410.4, -183.0, -435.2, 7, 0, -1);
    // Rear North & West compound walls closing the compound cleanly south of UCC / UNIQUE Coaching Row (`z = -435.2`)
    addRotBox(staticG, [38.8, 2.2, 0.30], [-202.4, 1.1, -435.2], colonialCreamMat, 0);
    addOBB(-202.4, -435.2, 38.8, 0.36, 0, 2.5);
    addRotBox(staticG, [0.30, 2.2, 40.6], [-221.8, 1.1, -414.9], colonialCreamMat, 0);
    addOBB(-221.8, -414.9, 0.36, 40.6, 0, 2.5);

    // Iconic Double-Leaf Dark Bottle-Green Steel Main Gate + Golden-Orange Circular Center Emblem + Elevated Dark-Green Signboard (`step_94_shot_3.png`!)
    {
      const gx = -185.35, gz = -407.9, gYaw = Math.PI * 0.5 + 0.085;
      const gCos = Math.cos(gYaw), gSin = Math.sin(gYaw);
      const gwPos = (lx, lz) => ({ x: gx + lx * gCos + lz * gSin, z: gz - lx * gSin + lz * gCos });
      const gateGrp = new THREE.Group();
      gateGrp.position.set(gx, 0, gz);
      gateGrp.rotation.y = gYaw;
      staticG.add(gateGrp);
      const gateDyn = new THREE.Group();
      gateDyn.position.set(gx, 0, gz);
      gateDyn.rotation.y = gYaw;
      dynamicG.add(gateDyn);

      for (const side of [-1, 1]) {
        box(gateGrp, [0.76, 2.86, 0.76], [side * 2.55, 1.43, 0], jncOrangePilasterMat);
        box(gateGrp, [0.64, 2.10, 0.79], [side * 2.55, 1.32, 0], colonialCreamMat);
        const gCap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.36, 4), jncOrangePilasterMat);
        gCap.position.set(side * 2.55, 3.04, 0);
        gCap.rotation.y = Math.PI * 0.25;
        gateGrp.add(gCap);
        const pw = gwPos(side * 2.55, 0);
        addOBB(pw.x, pw.z, 0.80, 0.80, gYaw, 3.2);

        // Steel signboard support posts rising above the gate piers
        cylinder(gateGrp, 0.045, 0.045, 2.15, [side * 2.15, 3.65, 0], bank.modernWhite, 6);

        // Interactive `[E]` Dark Bottle-Green Solid Steel Gate Leaf + Half Circular Golden-Orange Emblem!
        const leafPiv = new THREE.Group();
        const pivW = gwPos(side * 2.15, 0);
        leafPiv.position.set(pivW.x, 0.16, pivW.z);
        leafPiv.rotation.y = gYaw;
        const leafW = 2.12;
        const lxOff = -side * (leafW * 0.5);
        box(leafPiv, [leafW, 2.28, 0.07], [lxOff, 1.18, 0], jncBottleGreenGateMat);
        box(leafPiv, [leafW - 0.22, 0.06, 0.09], [lxOff, 2.22, 0], bank.modernWhite);
        box(leafPiv, [leafW - 0.22, 0.06, 0.09], [lxOff, 0.24, 0], bank.modernWhite);
        // Half golden-orange circular Social Welfare medallion meeting cleanly at center!
        const halfDisc = new THREE.Mesh(
          new THREE.CircleGeometry(0.46, 18, side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5, Math.PI),
          jncOrangePilasterMat,
        );
        halfDisc.position.set(-side * (leafW - 0.02), 1.24, 0.045);
        leafPiv.add(halfDisc);
        dynamicG.add(leafPiv);
        interactiveDoors.push({
          groupId: 'shishu_paribar_gate',
          pivot: leafPiv,
          x: gx + 1.0,
          z: gz + side * 1.1,
          open: false,
          baseAngle: gYaw,
          openAngle: gYaw - side * 1.48,
          angle: gYaw,
          label: 'সরকারি শিশু পরিবার গেট',
        });
      }
      // Elevated Dark-Green Institutional Signboard directly above the steel gate (`step_94_shot_3.png`!)
      addSignBox(gateDyn, bank, {
        title: 'সরকারি শিশু পরিবার বালিকা (উত্তর), খুলনা',
        subtitle: 'সমাজসেবা অধিদপ্তর · সমাজকল্যাণ মন্ত্রণালয় · খুলনা',
        bg: '#0b4a2b', fg: '#ffffff', accent: '#fde047', width: 720, height: 150, align: 'center',
      }, [0, 3.88, 0.16], 0, 5.2, 1.06);
      // Concrete driveway apron inside gate
      box(gateGrp, [4.6, 0.16, 10.5], [0, 0.08, -4.5], campusRoadMat, { castShadow: false });
    }

    // ICONIC 2-STORY RED-AND-WHITE HERITAGE PEDIMENT MAIN BUILDING (`step_86_shot_1.png` & `step_94_shot_3.png`!)
    {
      const hx = -199.2, hz = -407.2, hYaw = 0.06; // faces South (+Z) & East toward the intersection!
      const hG = new THREE.Group();
      hG.position.set(hx, 0, hz);
      hG.rotation.y = hYaw;
      staticG.add(hG);
      // 2-story terracotta-red masonry body with crisp white belt-courses & plinth
      box(hG, [15.4, 0.36, 9.8], [0, 0.18, 0], bank.concrete);
      box(hG, [15.0, 7.2, 9.2], [0, 3.96, 0], jncHeritageRedMat);
      for (const fyH of [3.75, 7.52]) {
        box(hG, [15.4, 0.28, 9.6], [0, fyH, 0], bank.modernWhite);
      }
      // White vertical classical pilasters & arched ground/2F bays (`step_86_shot_1.png`)
      for (let bx = -6.6; bx <= 6.7; bx += 2.64) {
        box(hG, [0.36, 7.2, 0.38], [bx, 3.96, 4.65], bank.modernWhite);
        if (bx < 6.0) {
          addLocalGrilledWindow(hG, bx + 1.32, 2.05, 4.62, 1.68, 1.52, 0, false);
          addLocalGrilledWindow(hG, bx + 1.32, 5.65, 4.62, 1.68, 1.48, 0, true);
        }
      }
      // Continuous White Slotted Roof Parapet Balustrade (`||||||`) + Central Red-Framed Triangular Classical Pediment Gable!
      addSlottedBalustrade(hG, -4.6, 7.66, 4.55, 5.4, 0);
      addSlottedBalustrade(hG, 4.6, 7.66, 4.55, 5.4, 0);
      box(hG, [4.8, 1.35, 0.45], [0, 8.34, 4.55], jncHeritageRedMat);
      box(hG, [4.4, 0.65, 0.48], [0, 8.28, 4.58], bank.modernWhite);
      // Triangular pediment roof gable
      const pedS = new THREE.Shape();
      pedS.moveTo(-2.75, 0); pedS.lineTo(2.75, 0); pedS.lineTo(0, 1.45); pedS.closePath();
      const pedGeo = new THREE.ExtrudeGeometry(pedS, { depth: 0.56, bevelEnabled: false });
      const pedM = new THREE.Mesh(pedGeo, jncHeritageRedMat);
      pedM.position.set(0, 9.0, 4.30);
      hG.add(pedM);
      const pedInS = new THREE.Shape();
      pedInS.moveTo(-2.15, 0.16); pedInS.lineTo(2.15, 0.16); pedInS.lineTo(0, 1.15); pedInS.closePath();
      const pedInM = new THREE.Mesh(new THREE.ShapeGeometry(pedInS), bank.modernWhite);
      pedInM.position.set(0, 9.0, 4.88);
      hG.add(pedInM);
      // East side windows facing Babu Khan Rd gate
      for (const fyH of [2.05, 5.65]) {
        addLocalGrilledWindow(hG, 7.52, fyH, -2.0, 1.75, 1.45, Math.PI * 0.5, false);
        addLocalGrilledWindow(hG, 7.52, fyH, 2.0, 1.75, 1.45, Math.PI * 0.5, true);
      }
      addOBB(hx, hz, 15.6, 10.0, hYaw, 10.5);
    }

    // TALL 5-STORY RED-AND-WHITE VERTICAL-STRIPE MODERN BUILDING (`step_86_shot_1.png` background left of Heritage Building!)
    {
      const tx = -214.0, tz = -411.5;
      const tG = new THREE.Group();
      tG.position.set(tx, 0, tz);
      staticG.add(tG);
      box(tG, [11.6, 16.5, 10.2], [0, 8.25, 0], bank.modernWhite);
      // Signature bold vertical terracotta-red bands framing central recessed balconies (`step_86_shot_1.png`!)
      for (const rx of [-4.6, -1.2, 2.4, 5.1]) {
        box(tG, [1.55, 16.6, 10.42], [rx, 8.3, 0], jncHeritageRedMat);
      }
      for (let fl = 0; fl < 5; fl++) {
        const fyT = 1.7 + fl * 3.18;
        box(tG, [11.85, 0.22, 10.55], [0, fyT + 1.45, 0], bank.modernWhite);
        for (const wx of [-2.9, 0.6, 3.75]) {
          addLocalGrilledWindow(tG, wx, fyT, 5.22, 1.45, 1.38, 0, fl % 2 === 1);
        }
      }
      box(tG, [11.9, 0.72, 10.6], [0, 16.85, 0], jncHeritageRedMat);
      cylinder(tG, 0.72, 0.74, 1.42, [-2.5, 17.85, -1.2], bank.waterTank, 12);
      addOBB(tx, tz, 12.0, 10.6, 0, 17.5);
    }

    // 1-Story Yellow-Plastered Staff/Office Annex peeking above Babu Khan Rd North mural wall (`junction_07`!)
    {
      const ax = -192.4, az = -426.5;
      box(staticG, [11.5, 3.85, 15.8], [ax, 1.92, az], jncYellowAnnexMat);
      box(staticG, [12.15, 0.24, 16.45], [ax, 3.92, az], jncTerracottaMat);
      box(staticG, [11.95, 0.48, 16.25], [ax, 4.28, az], jncYellowAnnexMat);
      box(staticG, [12.10, 0.14, 16.40], [ax, 4.56, az], jncTerracottaMat);
      // Visible terracotta corner pilasters, raised upper ventilators/windows with concrete chhajja sunshades & rooftop Gazi water tank!
      for (const pzA of [-434.2, -429.0, -424.0, -418.8]) {
        box(staticG, [0.34, 4.05, 0.38], [ax + 5.76, 2.02, pzA], jncTerracottaMat);
      }
      for (const wz of [-431.6, -426.5, -421.4]) {
        addLocalGrilledWindow(staticG, ax + 5.76, 2.72, wz, 1.72, 1.24, Math.PI * 0.5, wz === -426.5);
        box(staticG, [0.46, 0.12, 2.02], [ax + 5.96, 3.44, wz], bank.concrete);
      }
      box(staticG, [1.25, 0.28, 1.25], [ax + 2.2, 4.66, az - 2.6], porticoBrickMat);
      cylinder(staticG, 0.54, 0.56, 1.12, [ax + 2.2, 5.34, az - 2.6], bank.waterTank, 10);
      addOBB(ax, az, 11.8, 16.0, 0, 4.6);
    }

    // Mature courtyard shade trees & palms rising above the Shishu Paribar mural wall (`step_86` & `step_94_shot_3`!)
    tripoFoliage.add(TRIPO_BAKUL_URL, -190.5, 0.14, -402.5, 8.8, 0.7, { swayAmp: 0.025, maxDist: 215 });
    tripoFoliage.add(TRIPO_BAKUL_URL, -189.8, 0.14, -413.5, 9.2, 2.1, { swayAmp: 0.026, maxDist: 215 });
    tripoFoliage.add(TRIPO_ASHOK_URL, -206.5, 0.14, -399.5, 9.6, 1.3, { swayAmp: 0.022, maxDist: 215 });
    addCoconutPalm(-205.5, -421.5, 12.0, 0.45, -0.35);
    addCoconutPalm(-216.5, -426.5, 11.4, -0.40, 0.35);
  }

  // ----------------------------------------------------------------------------
  // 2d. SW CORNER (`step_86_shot_1`, `step_94_shot_2`):
  //     `COLORBOX COSMETICS` (Matte-Black Board + Bright Teal-Mint Shutter) + White-Shuttered Shop Row
  //     + Weathered 2-Story Brick/Concrete Building + Coconut Palms + Walk-in `CHEF DE DOLCE` Cafe!
  // ----------------------------------------------------------------------------
  {
    const swX = -199.2, swZ = -376.8, swRot = Math.PI - 0.03; // local +Z faces NORTH onto South Central Rd West!
    const swW = 21.8, swD = 8.4, hwS = swW * 0.5, hdS = swD * 0.5;
    const sG = new THREE.Group();
    sG.position.set(swX, 0, swZ);
    sG.rotation.y = swRot;
    staticG.add(sG);
    const sD = new THREE.Group();
    sD.position.set(swX, 0, swZ);
    sD.rotation.y = swRot;
    dynamicG.add(sD);

    // Ground-floor urban shopfront plinth & concrete step apron along S Central Rd West
    box(sG, [swW + 0.6, 0.32, swD + 0.8], [0, 0.16, 0.15], bank.concrete);
    // Right/East 1-story low commercial shop block (`COLORBOX COSMETICS` + White-Shuttered Stores — local lx = -10.9..+0.8 -> East end near Babu Khan Rd!)
    box(sG, [11.8, 3.65, swD], [-5.0, 2.08, 0], colonialCreamMat);
    box(sG, [12.1, 0.36, swD + 0.3], [-5.0, 4.02, 0], jncDarkMossMat);
    // Eastmost Corner Bay (`COLORBOX COSMETICS` — `step_86` & `step_94_shot_2.png`!): Matte-Black Signboard + Bright Teal-Mint Shutter + steel guide tracks & lock bar!
    const tealSh = new THREE.Mesh(new THREE.BoxGeometry(3.55, 2.48, 0.12), tealShutterMat);
    tealSh.position.set(-8.8, 1.56, hdS + 0.02);
    tealSh.castShadow = true; tealSh.receiveShadow = true;
    sD.add(tealSh);
    box(sG, [3.68, 0.22, 0.24], [-8.8, 2.90, hdS + 0.08], bank.darkConcrete);
    box(sG, [0.065, 2.52, 0.15], [-8.8 - 1.78, 1.56, hdS + 0.04], ironFenceMat);
    box(sG, [0.065, 2.52, 0.15], [-8.8 + 1.78, 1.56, hdS + 0.04], ironFenceMat);
    box(sG, [3.58, 0.075, 0.15], [-8.8, 0.36, hdS + 0.06], ironFenceMat);
    box(sG, [0.16, 0.17, 0.08], [-8.8, 0.52, hdS + 0.10], bank.stainlessChrome);
    addSignBox(sD, bank, {
      title: 'COLORBOX COSMETICS', subtitle: 'COSMETICS · SKIN CARE · GIFT CORNER',
      bg: '#0f172a', fg: '#ffffff', accent: '#2dd4bf', width: 460, height: 120, align: 'center',
    }, [-8.8, 3.42, hdS + 0.16], 0, 3.85, 0.82);

    // Adjacent White-Shuttered Neighborhood Stores (`ইউনানী ও হারবাল ঔষধ বিক্রয় কেন্দ্র` + Pharmacy — `step_94_shot_2.png`!)
    for (const [bxSh, titleSh, bgSh] of [
      [-5.0, 'ইউনানী ও হারবাল ঔষধ কেন্দ্র', '#065f46'],
      [-1.3, 'খুলনা মেডিকেল ও স্টোর', '#1e3a8a'],
    ]) {
      const wSh = new THREE.Mesh(new THREE.BoxGeometry(3.35, 2.48, 0.12), whiteShutterMat);
      wSh.position.set(bxSh, 1.56, hdS + 0.02);
      wSh.castShadow = true; wSh.receiveShadow = true;
      sD.add(wSh);
      box(sG, [3.46, 0.20, 0.22], [bxSh, 2.90, hdS + 0.08], bank.darkConcrete);
      box(sG, [0.06, 2.50, 0.15], [bxSh - 1.68, 1.56, hdS + 0.04], ironFenceMat);
      box(sG, [0.06, 2.50, 0.15], [bxSh + 1.68, 1.56, hdS + 0.04], ironFenceMat);
      box(sG, [3.38, 0.075, 0.15], [bxSh, 0.36, hdS + 0.06], ironFenceMat);
      box(sG, [0.15, 0.16, 0.08], [bxSh, 0.52, hdS + 0.10], bank.stainlessChrome);
      addSignBox(sD, bank, {
        title: titleSh, subtitle: '৯৫ সাউথ সেন্ট্রাল রোড · খুলনা',
        bg: bgSh, fg: '#ffffff', accent: '#fde047', width: 380, height: 100, align: 'center',
      }, [bxSh, 3.42, hdS + 0.16], 0, 3.45, 0.72);
    }
    // Sloped corrugated tin shopfront awning with steel angle brackets + glowing storefront tubes + festive bunting + sidewalk warm light-spill!
    const swAwn = box(sG, [11.9, 0.08, 1.55], [-5.0, 2.98, hdS + 0.72], bank.corrugatedTin, { uvScale: 1.8 });
    swAwn.rotation.x = 0.18;
    for (const stX of [-10.4, -6.9, -3.1, 0.4]) {
      rodBetween(sG, [stX, 2.66, hdS + 0.04], [stX, 2.86, hdS + 1.32], 0.022, ironFenceMat, 4);
    }
    for (const lxSw of [-8.8, -5.0, -1.3]) {
      box(sD, [1.55, 0.035, 0.05], [lxSw, 2.88, hdS + 0.55], bank.lampGlow, { castShadow: false });
    }
    addShopBunting(sD, [-10.6, 2.86, hdS + 0.45], [0.6, 2.86, hdS + 0.45], 0.22, 13);
    addWarmLightSpill(sD, -6.2, 0.165, hdS + 1.75, 9.6, 3.2, 0, 0.12, 0.52);
    addWallBaseAOStrip(sD, swW + 0.4, 0.44, [0, 0.16, hdS + 0.12], 0);
    addWallBaseAOStrip(sD, swD + 0.4, 0.44, [-hwS - 0.10, 0.16, 0], -Math.PI * 0.5);

    // West Half (`lx = +0.9..+10.9`): Weathered 2-Story Exposed-Brick & Concrete Terrace Building (`step_86_shot_1.png`!)
    box(sG, [10.0, 7.1, swD], [5.9, 3.82, 0], porticoBrickMat);
    box(sG, [10.2, 0.32, swD + 0.4], [5.9, 3.88, 0.12], jncDarkMossMat);
    box(sG, [10.3, 0.56, swD + 0.4], [5.9, 7.42, 0.08], jncDarkMossMat);
    for (const sxW of [3.2, 7.4]) {
      const cSh = new THREE.Mesh(new THREE.BoxGeometry(3.55, 2.48, 0.12), creamShutterMat);
      cSh.position.set(sxW, 1.56, hdS + 0.02);
      cSh.castShadow = true; cSh.receiveShadow = true;
      sD.add(cSh);
      addLocalGrilledWindow(sG, sxW, 5.55, hdS + 0.02, 2.25, 1.48, 0, sxW > 5);
    }
    // East upper brick gable facing Babu Khan More (`junction_06_sw_colorbox_sedan.jpg`) — 2 framed grilled windows + AC unit (zero blank brick wall!)
    addLocalGrilledWindow(sG, 0.88, 5.55, -1.65, 1.85, 1.42, -Math.PI * 0.5, true);
    addLocalGrilledWindow(sG, 0.88, 5.55, 1.65, 1.85, 1.42, -Math.PI * 0.5, false);
    addSplitAcUnit(sG, bank, [0.76, 4.48, 0.0], -Math.PI * 0.5);
    addSlottedBalustrade(sG, 5.9, 4.02, hdS + 0.26, 9.4, 0);
    cylinder(sG, 0.62, 0.64, 1.25, [5.8, 8.32, -1.0], bank.waterTank, 12);
    // East gable shop shutter facing Babu Khan Rd South + Signboard + Tin Awning + Pink bKash Agent Wall Board!
    const eSh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.45, 3.2), whiteShutterMat);
    eSh.position.set(-hwS - 0.02, 1.56, 0.4);
    eSh.castShadow = true; eSh.receiveShadow = true;
    sD.add(eSh);
    box(sG, [0.22, 0.20, 3.35], [-hwS - 0.08, 2.88, 0.4], bank.darkConcrete);
    const eAwn = box(sG, [1.25, 0.08, 4.4], [-hwS - 0.60, 2.94, 0.4], bank.corrugatedTin, { uvScale: 1.4 });
    eAwn.rotation.z = 0.18;
    addSignBox(sD, bank, {
      title: 'বিসমিল্লাহ টেলিকম ও স্টেশনারি', subtitle: 'বিকাশ · নগদ · ফ্লেক্সিলোড · বাবু খান রোড',
      bg: '#881337', fg: '#ffffff', accent: '#fde047', width: 420, height: 112, align: 'center',
    }, [-hwS - 0.16, 3.42, 0.4], -Math.PI * 0.5, 4.4, 0.72);
    addSignBox(sD, bank, {
      title: 'বিকাশ · নগদ', subtitle: 'এজেন্ট পয়েন্ট',
      bg: '#be185d', fg: '#ffffff', accent: '#fde047', width: 240, height: 140, align: 'center',
    }, [-hwS - 0.14, 2.25, -2.55], -Math.PI * 0.5, 0.92, 0.58);
    addWarmLightSpill(sD, -hwS - 1.35, 0.165, 0.4, 2.6, 4.8, 0, 0.12, 0.48);
    addOBB(swX, swZ, swW + 0.4, swD + 0.5, swRot, 8.2);

    // Tall Khulna Coconut Palms & green foliage rising behind SW shops (`step_86_shot_1.png` skyline!)
    addCoconutPalm(-203.8, -369.5, 12.2, 0.45, 0.35);
    addCoconutPalm(-212.5, -369.8, 11.5, -0.38, 0.40);
    tripoFoliage.add(TRIPO_BAKUL_URL, -193.2, 0.14, -370.5, 7.4, 1.2, { swayAmp: 0.024, maxDist: 210 });
  }

  // Walk-in `"CHEF DE DOLCE · শেফ দে ডলস ক্যাফে ও পেস্ট্রি"` neatly tucked around the SW corner on Babu Khan Rd South West!
  // Keeps the real Google Maps landmark 100% open & walkable with zero overlap against SW shop row or Babu Khan South row!
  buildWalkableShop({
    name: 'ChefDeDolceCafe',
    zoneLabel: 'CHEF DE DOLCE PASTRY & COFFEE LOUNGE',
    cx: -196.2, cz: -359.5, rotY: Math.PI * 0.5 + 0.05, w: 12.2, d: 8.4, upperFloors: 2,
    wallMat: colonialCreamMat, dadoMat: teakWoodMat, accentMat: bank.acpOrange, doorWidth: 3.6,
    signTitle: 'CHEF DE DOLCE · শেফ দে ডলস ক্যাফে ও পেস্ট্রি',
    signSub: 'BIRTHDAY CAKES · ESPRESSO · PASTRY · SAVORIES · বাবু খান রোড',
    signBg: '#7c2d12', signAccent: '#fde047',
    buildInterior: ({ intG, liveIntG, toWorld, rotY, hw, hd, floorY }) => {
      const pastryMural = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 3.80), pastryCafeMat);
      pastryMural.position.set(0, floorY + 1.90, -hd + 0.34);
      intG.add(pastryMural);
      // Warm illuminated side-wall patisserie display murals + hanging warm pendant lamps (visible at oblique angles down Babu Khan Rd in `junction_06`!)
      const leftWallArt = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.55), chocoParkDisplayMat);
      leftWallArt.position.set(-hw + 0.34, floorY + 2.15, 0.25);
      leftWallArt.rotation.y = Math.PI * 0.5;
      intG.add(leftWallArt);
      const rightWallArt = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.55), pastryCafeMat);
      rightWallArt.position.set(hw - 0.34, floorY + 2.15, 0.25);
      rightWallArt.rotation.y = -Math.PI * 0.5;
      intG.add(rightWallArt);
      for (const pxL of [-2.8, 0.0, 2.8]) {
        cylinder(intG, 0.012, 0.012, 0.72, [pxL, floorY + 3.45, 0.65], ironFenceMat, 5);
        cylinder(intG, 0.14, 0.24, 0.18, [pxL, floorY + 3.04, 0.65], bank.brass, 10);
        const pBulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), bank.lampGlow);
        pBulb.position.set(pxL, floorY + 2.94, 0.65);
        intG.add(pBulb);
      }

      box(intG, [5.8, 0.98, 0.88], [0, floorY + 0.49, -hd + 1.95], teakWoodMat);
      box(intG, [5.9, 0.06, 0.96], [0, floorY + 0.99, -hd + 1.95], bank.marbleWhite);
      box(intG, [2.6, 0.78, 0.68], [-1.3, floorY + 1.40, -hd + 1.95], bank.glassClearTint);
      const cw = toWorld(0, -hd + 1.95);
      addOBB(cw.x, cw.z, 5.9, 0.96, rotY, 2.5);

      spawnRealisticHumanGLB({
        url: './assets/player-bangladeshi.glb?v=v8clean',
        x: 1.1, y: floorY + 0.02, z: -hd + 1.18, rotY: 0, targetH: 1.72,
        clipName: 'Idle', timeOffset: 2.3, kurtaTint: 0xfde68a, parentG: liveIntG || intG,
      });

      for (const tx of [-3.0, 3.0]) {
        cylinder(intG, 0.54, 0.54, 0.05, [tx, floorY + 0.74, 1.15], bank.marbleWhite, 16);
        cylinder(intG, 0.06, 0.22, 0.72, [tx, floorY + 0.36, 1.15], bank.stainlessChrome, 10);
        const tw = toWorld(tx, 1.15);
        addCircle(tw.x, tw.z, 0.56, 1.2);
        const sPos = toWorld(tx, 1.96);
        seats.push({ seatX: sPos.x, seatZ: sPos.z, seatY: floorY + 0.46, yaw: rotY + Math.PI, fy: floorY, label: 'Chef De Dolce টেবিল', shopServiceId: 'chef_de_dolce' });
      }
      const svcPos = toWorld(0, -hd + 3.15);
      registerServiceStation({
        id: 'chef_de_dolce', x: svcPos.x, z: svcPos.z, y: floorY, radius: 3.2,
        items: [
          {
            label: 'ব্ল্যাক ফরেস্ট পেস্ট্রি ও কোল্ড কফি (৳১২০)',
            price: 120, heal: 30, variant: 'shawarma_sweet',
            prompt: '[E] Chef De Dolce পেস্ট্রি ও কোল্ড কফি নিন (৳১২০ · +30 HP)  [K] মেনু বদলান',
            toast: '🍰 Chef De Dolce-এর দারুণ পেস্ট্রি ও কোল্ড কফি উপভোগ করলেন (+30 HP)!',
          },
          {
            label: 'গরম ক্যাপুচিনো ও চিকেন প্যাটিস (৳৯০)',
            price: 90, heal: 24, variant: 'butter_bun',
            prompt: '[E] ক্যাপুচিনো ও চিকেন প্যাটিস নিন (৳৯০ · +24 HP)  [K] মেনু বদলান',
            toast: '☕ গরম ক্যাপুচিনো ও ক্রিস্পি প্যাটিস খেলেন (+24 HP)!',
          },
        ],
      });
    },
  });

  // ============================================================================
  // 3) GOVT. PIONEER WOMEN'S COLLEGE, KHULNA (সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা)
  //    100% 1:1 GOOGLE STREET VIEW REBUILD (`22.8111317, 89.5677954`, `panoid: aQ_RMIohmcbrnaKttLUKYA`)
  //    - Dark Teal / Slate-Blue Veined Granite Portal Gate + Raised 3D Gold Bangla Lettering
  //    - Forest-Green & Crimson-Red Double-Leaf Gate + U-Shaped Shapla/3-Disc Shield Crests + OPEN Right Wicket Gate!
  //    - Left (East): 1971 Genocide Memorial Plaque + Cream/Black HSC Coaching Murals + Bougainvillea + Twin H-Pole Transformer
  //    - Right (West): Royal-Blue Glass Notice Cabinet + Pink/White SMC "জয়া" Waiting Shed + Grey/Terracotta Pilaster Wall
  //    - Inside: 1F Pale-Yellow Gatehouse, 2F East Wing, 3F Flat-Slab Cream & Terracotta Main Building, Tall Araucaria Pine!
  // ============================================================================
  let pioneerGateOpen = false;
  let pioneerGateClosedOBB = null;
  {
    const px = -142.0;
    const pz = -355.5;
    const pYaw = 2.9226; // local +Z points NNW onto South Central Rd; local -X = Left (East), local +X = Right (West)!
    const wallZ = 18.0;

    const pG = new THREE.Group();
    pG.position.set(px, 0, pz);
    pG.rotation.y = pYaw;
    staticG.add(pG);
    const pDyn = new THREE.Group();
    pDyn.position.set(px, 0, pz);
    pDyn.rotation.y = pYaw;
    dynamicG.add(pDyn);

    const pCos = Math.cos(pYaw), pSin = Math.sin(pYaw);
    const pWorld = (lx, lz) => ({ x: px + lx * pCos + lz * pSin, z: pz - lx * pSin + lz * pCos });

    // Photorealistic 1K Dark-Teal Veined Granite Tile Material (`pioneer_slate_tiles.webp`) for Gate Columns & Lintel!
    const pioneerSlateTex = loadDistrictWebpTexture('./assets/commerce_college/textures/pioneer_slate_tiles.webp', true);
    pioneerSlateTex.wrapS = pioneerSlateTex.wrapT = THREE.RepeatWrapping;
    const pioneerSlateMat = new THREE.MeshPhysicalMaterial({
      map: pioneerSlateTex, roughness: 0.20, metalness: 0.12, clearcoat: 0.82, clearcoatRoughness: 0.14, envMapIntensity: 1.18,
    });
    attachDerivedPBRMaps(pioneerSlateMat, pioneerSlateTex, { strength: 1.75, roughBase: 0.20, normalScale: 0.46 });
    pioneerSlateMat.userData._origNormalMap = pioneerSlateMat.normalMap;
    pioneerSlateMat.userData._origRoughnessMap = pioneerSlateMat.roughnessMap;
    bank.pbrMats.push(pioneerSlateMat);
    ultraReflectiveMats.push(pioneerSlateMat);

    // 3D Extruded Cutout Metallic Gold Bangla Lettering Materials (`সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা`)
    const goldCutoutTex = makePioneerGoldLettersCutoutTex();
    const goldLetterFrontMat = new THREE.MeshPhysicalMaterial({
      map: goldCutoutTex,
      alphaTest: 0.36,
      roughness: 0.18,
      metalness: 0.88,
      clearcoat: 0.82,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.35,
      emissive: 0x6b4a08,
      emissiveMap: goldCutoutTex,
      emissiveIntensity: 0.26,
    });
    const goldLetterSideMat = new THREE.MeshStandardMaterial({
      color: 0x6b440b,
      map: goldCutoutTex,
      alphaTest: 0.34,
      roughness: 0.38,
      metalness: 0.84,
    });
    const gateSheetTex = makeCorrugatedGateSheetTex();
    const gateGreenSheetMat = new THREE.MeshStandardMaterial({
      map: gateSheetTex, roughness: 0.48, metalness: 0.52,
    });
    attachDerivedPBRMaps(gateGreenSheetMat, gateSheetTex, { strength: 1.9, roughBase: 0.48, normalScale: 0.55 });
    const gateGreenMat = new THREE.MeshStandardMaterial({ color: 0x1a4931, roughness: 0.42, metalness: 0.62 });
    const gateCrimsonMat = new THREE.MeshStandardMaterial({ color: 0x9e2627, roughness: 0.40, metalness: 0.64 });
    const shieldCreamMat = new THREE.MeshStandardMaterial({ color: 0xe3dcc8, roughness: 0.52 });
    const shaplaBronzeMat = new THREE.MeshStandardMaterial({ color: 0x9c7b38, roughness: 0.34, metalness: 0.72 });
    ultraReflectiveMats.push(goldLetterFrontMat, shaplaBronzeMat);
    // Photorealistic 1K Aged Monsoon-Weathered Khulna College Plaster (`khulna_aged_plaster_facade.webp`)!
    const agedPlasterTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_aged_plaster_facade.webp', true);
    agedPlasterTex.wrapS = agedPlasterTex.wrapT = THREE.RepeatWrapping;
    const pioneerTerracottaMat = new THREE.MeshStandardMaterial({
      color: 0xa1443a, map: agedPlasterTex, roughness: 0.78, metalness: 0.02,
    });
    attachDerivedPBRMaps(pioneerTerracottaMat, agedPlasterTex, { strength: 1.4, roughBase: 0.78, normalScale: 0.42 });
    applyKhulnaWallWeatheringShader(pioneerTerracottaMat);
    const weatheredWhiteTex = loadDistrictWebpTexture('./assets/royal_more/textures/weathered_whitewash.webp', true);
    const khulnaPaverTex = loadDistrictWebpTexture('./assets/royal_more/textures/khulna_pavers.webp', true);
    const rustedTinTex = loadDistrictWebpTexture('./assets/royal_more/textures/corrugated_rusted_tin.webp', true);
    khulnaPaverTex.wrapS = khulnaPaverTex.wrapT = THREE.RepeatWrapping;
    rustedTinTex.wrapS = rustedTinTex.wrapT = THREE.RepeatWrapping;
    const pioneerMintCreamMat = new THREE.MeshStandardMaterial({
      color: 0xe7e4da, map: agedPlasterTex, roughness: 0.84, metalness: 0.01,
    });
    applyKhulnaWallWeatheringShader(pioneerMintCreamMat);
    // EXACT Google Maps photo-matched pastel pistachio/mint-green plaster (`CIHM0ogKEICAgIDSxua1hQE`)!
    const pioneerPistachioMat = new THREE.MeshStandardMaterial({
      color: 0xb0c492, map: agedPlasterTex, roughness: 0.84, metalness: 0.01,
    });
    attachDerivedPBRMaps(pioneerPistachioMat, agedPlasterTex, { strength: 1.5, roughBase: 0.84, normalScale: 0.45 });
    applyKhulnaWallWeatheringShader(pioneerPistachioMat);
    bank.pbrMats.push(pioneerPistachioMat);
    const pioneerMossFasciaMat = new THREE.MeshStandardMaterial({
      map: makePioneerMossFasciaTex(), roughness: 0.92, metalness: 0.01,
    });
    const pioneerGrillBandMat = new THREE.MeshStandardMaterial({
      map: makePioneerGrillBandTex(), alphaTest: 0.35, roughness: 0.48, metalness: 0.58, side: THREE.DoubleSide,
    });
    const pioneerScallopBlueMat = new THREE.MeshStandardMaterial({
      color: 0x869ab8, map: agedPlasterTex, roughness: 0.86, metalness: 0.01,
    });
    const pioneerTealFenceMat = new THREE.MeshStandardMaterial({
      map: makeTealArchedFenceTex(), alphaTest: 0.35, roughness: 0.44, metalness: 0.48, side: THREE.DoubleSide,
    });
    ultraReflectiveMats.push(pioneerTealFenceMat);
    const pioneerBlueGreyWingMat = new THREE.MeshStandardMaterial({
      color: 0xb1c3cd, map: agedPlasterTex, roughness: 0.82, metalness: 0.01,
    });
    applyKhulnaWallWeatheringShader(pioneerBlueGreyWingMat);
    const pioneerOrangeTrimMat = new THREE.MeshStandardMaterial({
      color: 0xcf6343, map: agedPlasterTex, roughness: 0.78, metalness: 0.02,
    });
    const pioneerAnnexYellowMat = new THREE.MeshStandardMaterial({
      color: 0xe9cf6e, map: agedPlasterTex, roughness: 0.84, metalness: 0.01,
    });
    applyKhulnaWallWeatheringShader(pioneerAnnexYellowMat);
    const pioneerVerandaDarkMat = new THREE.MeshStandardMaterial({
      color: 0x262d2a, roughness: 0.94, metalness: 0.0,
    });
    const pioneerWhiteTileMat = new THREE.MeshStandardMaterial({
      map: makeTileFloorTexture('#f2f1ec', '#e5e3dc', '#c6c2b8'), roughness: 0.28, metalness: 0.04,
    });
    attachDerivedPBRMaps(pioneerMintCreamMat, agedPlasterTex, { strength: 1.5, roughBase: 0.84, normalScale: 0.46 });
    const pioneerInteriorWallMat = new THREE.MeshStandardMaterial({
      color: 0xf1ece0, map: agedPlasterTex, roughness: 0.86, metalness: 0.0,
    });
    const pioneerCeilingMat = new THREE.MeshStandardMaterial({
      color: 0xf5f2ea, map: agedPlasterTex, roughness: 0.90, metalness: 0.0,
    });
    const pioneerYellowWallMat = new THREE.MeshStandardMaterial({
      color: 0xe6d495, map: agedPlasterTex, roughness: 0.85, metalness: 0.01,
    });
    const pioneerGreyWallMat = new THREE.MeshStandardMaterial({
      color: 0x7c828a, map: agedPlasterTex, roughness: 0.86,
    });
    applyKhulnaWallWeatheringShader(pioneerGreyWallMat);
    const pioneerPaverMat = new THREE.MeshStandardMaterial({
      map: khulnaPaverTex, roughness: 0.82, metalness: 0.02,
    });
    attachDerivedPBRMaps(pioneerPaverMat, khulnaPaverTex, { strength: 1.9, roughBase: 0.82, normalScale: 0.58 });
    bank.pbrMats.push(pioneerPaverMat);
    const pioneerRustedTinMat = new THREE.MeshStandardMaterial({
      map: rustedTinTex, roughness: 0.58, metalness: 0.36,
    });
    attachDerivedPBRMaps(pioneerRustedTinMat, rustedTinTex, { strength: 1.8, roughBase: 0.58, normalScale: 0.55 });
    bank.pbrMats.push(pioneerRustedTinMat);
    const weatheredApronTex = makeWeatheredApronTex();
    const weatheredApronMat = new THREE.MeshStandardMaterial({
      map: weatheredApronTex, roughness: 0.88, metalness: 0.02,
    });
    attachDerivedPBRMaps(weatheredApronMat, weatheredApronTex, { strength: 1.5, roughBase: 0.88, normalScale: 0.48 });
    const tarpBlueMat = new THREE.MeshStandardMaterial({ color: 0x163d73, roughness: 0.66, metalness: 0.05 });
    const pvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x8e959c, roughness: 0.46, metalness: 0.12 });
    const plaque1971Mat = new THREE.MeshStandardMaterial({ map: make1971GenocidePlaqueTex(), roughness: 0.55 });
    const blueNoticeMat = new THREE.MeshPhysicalMaterial({
      map: makeBlueNoticeCabinetTex(), roughness: 0.12, metalness: 0.14, clearcoat: 0.96, clearcoatRoughness: 0.08, envMapIntensity: 1.35,
    });
    const smcTopperMat = new THREE.MeshStandardMaterial({ map: makeSmcJoyaBillboardTex(false, true), roughness: 0.40 });
    const smcSideTopMat = new THREE.MeshStandardMaterial({ map: makeSmcJoyaBillboardTex(false, false), roughness: 0.42 });
    const smcBackMat = new THREE.MeshStandardMaterial({ map: makeSmcJoyaBillboardTex(true, false), roughness: 0.44 });

    /**
     * True Cutout 3D Sculpted U-Shaped Pointed College Shield Crest (`step_44_shot_1.png`):
     * ZERO rectangular quad border! Exact extruded U-shield rim + cream ribbed field + 3D bronze Shapla + 3 raised red/green discs!
     */
    const uShieldRimShape = new THREE.Shape();
    uShieldRimShape.moveTo(-0.26, 0.32);
    uShieldRimShape.lineTo(0.26, 0.32);
    uShieldRimShape.lineTo(0.22, -0.04);
    uShieldRimShape.quadraticCurveTo(0.19, -0.24, 0, -0.34);
    uShieldRimShape.quadraticCurveTo(-0.19, -0.24, -0.22, -0.04);
    uShieldRimShape.closePath();
    const uShieldRimGeo = new THREE.ExtrudeGeometry(uShieldRimShape, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, curveSegments: 10 });
    uShieldRimGeo.translate(0, 0, -0.018);

    const uShieldInnerShape = new THREE.Shape();
    uShieldInnerShape.moveTo(-0.19, 0.25);
    uShieldInnerShape.lineTo(0.19, 0.25);
    uShieldInnerShape.lineTo(0.16, -0.03);
    uShieldInnerShape.quadraticCurveTo(0.13, -0.19, 0, -0.27);
    uShieldInnerShape.quadraticCurveTo(-0.13, -0.19, -0.16, -0.03);
    uShieldInnerShape.closePath();
    const uShieldInnerGeo = new THREE.ExtrudeGeometry(uShieldInnerShape, { depth: 0.052, bevelEnabled: false, curveSegments: 10 });
    uShieldInnerGeo.translate(0, 0, -0.026);

    const addSculptedPioneerCrest = (targetPivot, cxPos, cyPos) => {
      const cg = new THREE.Group();
      cg.position.set(cxPos, cyPos, 0);
      const rimM = new THREE.Mesh(uShieldRimGeo, gateGreenMat);
      const inM = new THREE.Mesh(uShieldInnerGeo, shieldCreamMat);
      cg.add(rimM, inM);
      // 5 vertical ribs + 3D Shapla petals + 3 raised discs on BOTH front (+1) and back (-1)!
      for (const sgn of [-1, 1]) {
        const zFace = sgn * 0.029;
        for (let rx = -0.12; rx <= 0.121; rx += 0.06) {
          box(cg, [0.008, 0.40, 0.006], [rx, 0.02, zFace], pioneerGreyWallMat);
        }
        // 5 3D Bronze Shapla (Water Lily) petals + water wave bars
        for (const ang of [-0.58, -0.29, 0, 0.29, 0.58]) {
          const pet = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.11, 0.010), shaplaBronzeMat);
          pet.position.set(Math.sin(ang) * 0.045, 0.10 + Math.cos(ang) * 0.02, zFace + sgn * 0.005);
          pet.rotation.z = -ang;
          cg.add(pet);
        }
        box(cg, [0.11, 0.012, 0.010], [0, 0.03, zFace + sgn * 0.005], shaplaBronzeMat);
        // 3 raised circular discs: 2 crimson-red + 1 forest-green below!
        for (const [dx, dy, dMat] of [[-0.062, -0.08, gateCrimsonMat], [0.062, -0.08, gateCrimsonMat], [0, -0.165, gateGreenMat]]) {
          const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.016, 14), dMat);
          disc.rotation.x = Math.PI * 0.5;
          disc.position.set(dx, dy, zFace + sgn * 0.007);
          cg.add(disc);
        }
      }
      targetPivot.add(cg);
    };

    const _pioneerCharCache = new Map();
    const _charGltfLoader = createConfiguredGLTFLoader();
    const guardianAbayaPrimaryMat = new THREE.MeshStandardMaterial({ color: 0x1b1d24, roughness: 0.86 });
    const guardianAbayaSecondaryMat = new THREE.MeshStandardMaterial({ color: 0x2a2436, roughness: 0.84 });

    const loadPioneerCharacterTemplate = (url) => {
      if (!_pioneerCharCache.has(url)) {
        _pioneerCharCache.set(url, new Promise((resolve, reject) => {
          _charGltfLoader.load(url, (gltf) => {
            const tpl = gltf.scene;
            tpl.updateMatrixWorld(true);
            const b3 = new THREE.Box3().setFromObject(tpl);
            tpl.traverse((ch) => {
              if (!ch.isMesh) return;
              ch.castShadow = true;
              ch.receiveShadow = true;
              const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
              for (const mt of mats) {
                if (mt?.map) mt.map.anisotropy = 4;
              }
            });
            resolve({ tpl, minY: b3.min.y });
          }, undefined, reject);
        }));
      }
      return _pioneerCharCache.get(url);
    };

    /**
     * Real Anatomical 3D MakeHuman/MPFB2 Bangladeshi Female Character (`pioneer_student_girl.glb`, `pioneer_student_seated.glb`, `pioneer_seated_guardian.glb`)
     */
    const buildPioneerFemaleFigure = ({ lx, ly = 0.16, lz, rotY = 0, style = 'student', seated = false, parentG = null }) => {
      const fg = new THREE.Group();
      fg.position.set(lx, ly, lz);
      fg.rotation.y = rotY;
      (parentG || pDyn).add(fg);
      lowRiggedHumans.push({ holder: fg, x: -142.0, z: -355.5, lastDistSq: 99999 });

      const url = style === 'student'
        ? (seated ? './assets/commerce_college/pioneer_student_seated.glb' : './assets/commerce_college/pioneer_student_girl.glb')
        : './assets/commerce_college/pioneer_seated_guardian.glb';

      loadPioneerCharacterTemplate(url).then(({ tpl, minY }) => {
        const inst = tpl.clone(true);
        inst.position.y = -minY;
        if (style === 'guardian_black') {
          inst.traverse((ch) => {
            if (!ch.isMesh || !ch.material) return;
            const mName = ch.material.name || '';
            if (mName.includes('GuardianPrimaryMat')) ch.material = guardianAbayaPrimaryMat;
            else if (mName.includes('GuardianSecondaryMat')) ch.material = guardianAbayaSecondaryMat;
          });
        }
        fg.add(inst);
      }).catch((err) => console.warn('[PioneerNPC] GLB load failed:', url, err));
    };

    // 3a. Exact 1:1 Campus Grounds (`CIHM0ogKEICAgIDSxua1hQE` + `step_71` + `step_32`):
    // Full compound green lawn spanning `lz = +18 .. -40` (front garden + central inner lawn with diagonal footpath!)
    box(pG, [47.2, 0.14, 58.6], [-0.95, 0.07, -11.2], durbaTurfMat, { castShadow: false, uvScale: 16.0 });
    // Warm light-beige concrete entrance driveway (`lx = -1.85 .. +3.55`, meets inner plaza cleanly at `lz = -0.8` — ZERO z-fighting!)
    box(pG, [5.45, 0.162, 18.9], [0.85, 0.081, 8.65], weatheredApronMat, { castShadow: false, uvScale: 4.8 });
    // Wide concrete inner courtyard plaza (`step_71_shot_1` — between Shaheed Minar, Rear Wing & Inner Yellow Annex!)
    box(pG, [19.8, 0.165, 7.6], [-1.3, 0.0825, -4.6], campusRoadMat, { castShadow: false, uvScale: 3.4 });
    // Connecting straight shaded concrete walkway heading south alongside the 4-story blue-grey wing (`step_26` & `step_80_shot_1`!)
    box(pG, [3.4, 0.162, 31.3], [6.8, 0.081, -24.05], weatheredApronMat, { castShadow: false, uvScale: 3.6 });
    // East perimeter shaded Ashok-tree walkway (`step_63`!) + South connecting cross-path
    box(pG, [2.8, 0.158, 22.8], [-19.4, 0.079, -28.0], weatheredApronMat, { castShadow: false, uvScale: 3.2 });
    box(pG, [26.8, 0.160, 2.4], [-6.2, 0.080, -18.2], weatheredApronMat, { castShadow: false, uvScale: 3.2 });
    // Iconic narrow worn dirt/concrete diagonal footpath bisecting the rear central green lawn (`step_32` & `step_59`!)
    {
      const diagLen = Math.hypot(21.5, 17.5);
      const diagPath = box(pG, [1.05, 0.152, diagLen], [-6.2, 0.076, -28.2], weatheredApronMat, { castShadow: false, uvScale: 2.2 });
      diagPath.rotation.y = Math.atan2(21.5, 17.5);
    }
    // Flush, gently sloped weathered concrete gate apron (`step_30.png` & `step_44_shot_1.png` — NO sharp step-up!)
    const apronRamp = box(pG, [8.6, 0.09, 4.5], [0, 0.048, wallZ + 2.05], weatheredApronMat, { castShadow: false, uvScale: 4.5 });
    apronRamp.rotation.x = 0.022;
    // Weathered terracotta paver footpath + concrete curb with dark rectangular storm-drain slots on East & West!
    for (const [fxMid, fxLen] of [[-14.5, 20.2], [13.6, 18.8]]) {
      box(pG, [fxLen, 0.15, 1.72], [fxMid, 0.075, wallZ + 0.96], pioneerPaverMat, { castShadow: false, uvScale: 2.0 });
      box(pG, [fxLen, 0.17, 0.24], [fxMid, 0.085, wallZ + 1.92], pioneerGreyWallMat, { castShadow: false });
      const slotCount = Math.floor(fxLen / 4.2);
      for (let s = 0; s < slotCount; s++) {
        const sxSlot = fxMid - fxLen * 0.42 + s * 4.2;
        box(pG, [0.52, 0.09, 0.06], [sxSlot, 0.055, wallZ + 2.03], ironFenceMat, { castShadow: false });
      }
    }
    // Subtle worn curb edge on right driveway border (`lx = +3.55`, leaving clean wide open driveway matching `step_16` & `step_80_shot_2`!)
    box(pG, [0.16, 0.18, 17.5], [3.55, 0.09, 9.2], pioneerGreyWallMat, { castShadow: false });
    const pwSlab = pWorld(-0.95, -10.5);
    addWalkableSlab(pwSlab.x, pwSlab.z, 49.0, 62.0, pYaw, 0.16);

    // 3b. MONUMENTAL DARK SLATE-TEAL GRANITE PORTAL GATE (`সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা`)
    const colX = 3.22;
    const colW = 0.94;
    const colD = 0.88;
    const colH = 3.56;
    for (const side of [-1, 1]) {
      box(pG, [colW, colH, colD], [side * colX, colH * 0.5 + 0.08, wallZ], pioneerSlateMat, { uvScale: 1.05 });
      box(pG, [colW - 0.06, 0.07, colD - 0.06], [side * colX, colH + 0.10, wallZ], ironFenceMat);
      // Heavy iron barrel hinges connecting columns to gate frame (`step_48_shot_1.png`!)
      for (const hy of [0.46, 1.52, 2.58]) {
        cylinder(pG, 0.036, 0.036, 0.14, [side * (colX - 0.49), hy, wallZ - 0.04], gateGreenMat, 8);
      }
      const pilW = pWorld(side * colX, wallZ);
      addOBB(pilW.x, pilW.z, colW + 0.06, colD + 0.06, pYaw, 4.8);
    }
    // 3 Recessed Warm-Gold Architectural LED Downlights embedded under the granite portal soffit (`junction_01`!)
    for (const ulX of [-1.95, 0.0, 1.95]) {
      cylinder(pG, 0.085, 0.085, 0.035, [ulX, 3.60, wallZ], ironFenceMat, 10);
      cylinder(pDyn, 0.064, 0.064, 0.022, [ulX, 3.59, wallZ], bank.lampGlow, 10);
    }
    // Recessed LED downlight fixtures above already provide warm portal accent; dynamic accent lighting stays gated off on Low Smooth.
    // Pasted white paper college notice sheets on inner face of left column + vertical Bangla flyers on right column (`step_20.png` Jul 2024!)
    box(pG, [0.015, 0.28, 0.21], [-colX + 0.48, 1.88, wallZ + 0.16], bank.crispWhite);
    box(pG, [0.015, 0.24, 0.19], [-colX + 0.48, 2.28, wallZ + 0.18], bank.crispWhite);
    addSignBox(pDyn, bank, {
      title: 'ডাঃ শিহাব', subtitle: 'চিকিৎসা', bg: '#e0f2fe', fg: '#0f766e', accent: '#dc2626', width: 96, height: 220, align: 'center',
    }, [colX - 0.18, 2.86, wallZ + 0.455], 0, 0.30, 0.68);
    box(pG, [0.30, 0.42, 0.012], [colX + 0.22, 1.25, wallZ + 0.448], bank.crispWhite);

    // Flat-soffit, shallow cambered/gabled crown lintel beam (`width = 7.82m`, overhanging columns by 0.16m on each side!)
    {
      const beamHW = 3.91;
      const beamShape = new THREE.Shape();
      beamShape.moveTo(-beamHW, 0);
      beamShape.lineTo(beamHW, 0);
      beamShape.lineTo(beamHW, 0.94);
      beamShape.lineTo(0, 1.16);
      beamShape.lineTo(-beamHW, 0.94);
      beamShape.closePath();
      const beamGeo = new THREE.ExtrudeGeometry(beamShape, { depth: 0.94, bevelEnabled: false });
      beamGeo.translate(0, 3.62, wallZ - 0.47);
      beamGeo.computeVertexNormals();
      // Tri-planar facade UV projection so vertical front/back stone faces show crisp square veined granite tiles (no XZ floor stretching!)
      {
        const bPos = beamGeo.attributes.position;
        const bNrm = beamGeo.attributes.normal;
        const bUv = new Float32Array(bPos.count * 2);
        const sTile = 1.05;
        for (let vi = 0; vi < bPos.count; vi++) {
          const vx = bPos.getX(vi), vy = bPos.getY(vi), vz = bPos.getZ(vi);
          const nx = Math.abs(bNrm.getX(vi)), ny = Math.abs(bNrm.getY(vi)), nz = Math.abs(bNrm.getZ(vi));
          if (nz >= nx && nz >= ny) {
            bUv[vi * 2] = vx * sTile;
            bUv[vi * 2 + 1] = vy * sTile;
          } else if (nx >= ny) {
            bUv[vi * 2] = vz * sTile;
            bUv[vi * 2 + 1] = vy * sTile;
          } else {
            bUv[vi * 2] = vx * sTile;
            bUv[vi * 2 + 1] = vz * sTile;
          }
        }
        beamGeo.setAttribute('uv', new THREE.BufferAttribute(bUv, 2));
      }
      const beamMesh = new THREE.Mesh(beamGeo, pioneerSlateMat);
      beamMesh.castShadow = true;
      beamMesh.receiveShadow = true;
      pG.add(beamMesh);
    }

    // True 3D Multi-Layer Extruded Metallic Gold Bangla Lettering (`সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা`)
    // Mounted directly onto the continuous veined dark-teal granite beam (zero rectangular fascia border!)
    const letterGeo = new THREE.PlaneGeometry(7.24, 0.86);
    for (const dirSgn of [1, -1]) {
      const rotL = dirSgn === 1 ? 0 : Math.PI;
      for (const [dOff, isFront] of [[0.008, false], [0.016, false], [0.024, false], [0.032, true]]) {
        const lMesh = new THREE.Mesh(letterGeo, isFront ? goldLetterFrontMat : goldLetterSideMat);
        lMesh.position.set(0, 4.13, wallZ + dirSgn * (0.47 + dOff));
        lMesh.rotation.y = rotL;
        pDyn.add(lMesh);
      }
    }

    // White bullet CCTV camera + mounting bracket on inner-right column corner (`step_26.png`!)
    box(pG, [0.08, 0.08, 0.14], [colX - 0.50, 3.38, wallZ + 0.08], bank.modernWhite);
    const cctvBody = cylinder(pG, 0.042, 0.046, 0.22, [colX - 0.56, 3.35, wallZ + 0.18], bank.modernWhite, 10);
    cctvBody.rotation.x = Math.PI * 0.42;
    cctvBody.rotation.z = 0.25;

    // Recessed iron ground track across gate threshold
    box(pG, [5.58, 0.02, 0.08], [0, 0.135, wallZ - 0.05], ironFenceMat, { castShadow: false });

    // 3c. FOREST-GREEN CORRUGATED & CRIMSON-RED DOUBLE-LEAF GATE + 3D SCULPTED CRESTS + OPEN RIGHT WICKET DOOR!
    const buildPioneerGateLeaf = (side) => {
      const leafW = 2.74;
      const pivLocalX = side * 2.75;
      const pivW = pWorld(pivLocalX, wallZ - 0.05);
      const pivot = new THREE.Group();
      pivot.position.set(pivW.x, 0.14, pivW.z);
      const closedAng = pYaw;
      const openAng = pYaw + side * 1.48;
      pivot.rotation.y = closedAng;

      const dir = -side;
      box(pivot, [leafW, 0.06, 0.06], [dir * leafW * 0.5, 0.04, 0], gateGreenMat);
      box(pivot, [leafW, 0.06, 0.06], [dir * leafW * 0.5, 2.04, 0], gateGreenMat);
      box(pivot, [leafW, 0.06, 0.06], [dir * leafW * 0.5, 2.64, 0], gateGreenMat);
      box(pivot, [0.06, 2.64, 0.06], [0, 1.34, 0], gateGreenMat);
      box(pivot, [0.06, 2.64, 0.06], [dir * leafW, 1.34, 0], gateGreenMat);

      if (side === -1) {
        // LEFT LEAF (`lx = -2.75 .. 0`): Corrugated green sheet + 18 crimson-red bars + diamond + 3D cutout U-Shield Crest!
        box(pivot, [leafW - 0.08, 1.96, 0.026], [dir * leafW * 0.5, 1.04, 0], gateGreenSheetMat, { uvScale: 1.4 });
        for (let b = 1; b <= 17; b++) {
          const bx = dir * (b / 18) * leafW;
          box(pivot, [0.026, 2.86, 0.038], [bx, 1.48, 0], gateCrimsonMat);
          cylinder(pivot, 0.002, 0.022, 0.14, [bx, 2.96, 0], gateCrimsonMat, 4);
        }
        const cxL = dir * leafW * 0.5;
        rodBetween(pivot, [0.06, 1.06, 0.024], [cxL, 1.98, 0.024], 0.022, gateCrimsonMat, 4);
        rodBetween(pivot, [cxL, 1.98, 0.024], [dir * (leafW - 0.06), 1.06, 0.024], 0.022, gateCrimsonMat, 4);
        rodBetween(pivot, [dir * (leafW - 0.06), 1.06, 0.024], [cxL, 0.14, 0.024], 0.022, gateCrimsonMat, 4);
        rodBetween(pivot, [cxL, 0.14, 0.024], [0.06, 1.06, 0.024], 0.022, gateCrimsonMat, 4);
        addSculptedPioneerCrest(pivot, cxL, 1.10);
        // Center meeting stile drop-bolt, heavy padlock hasp & gleaming brass padlock + chain!
        cylinder(pivot, 0.016, 0.016, 0.95, [dir * (leafW - 0.05), 0.52, 0.035], ironFenceMat, 6);
        box(pivot, [0.14, 0.08, 0.05], [dir * leafW, 1.18, 0.035], ironFenceMat);
        box(pivot, [0.068, 0.075, 0.032], [dir * leafW, 1.09, 0.058], bank.brass);
        const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 12, Math.PI), bank.stainlessChrome);
        shackle.position.set(dir * leafW, 1.132, 0.058);
        pivot.add(shackle);
        for (let cl = 0; cl < 4; cl++) {
          const link = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.004, 4, 8), ironFenceMat);
          link.position.set(dir * (leafW - 0.03 - cl * 0.022), 1.14 - Math.sin((cl / 3) * Math.PI) * 0.05, 0.052);
          link.rotation.y = cl % 2 === 0 ? 0 : Math.PI * 0.5;
          pivot.add(link);
        }
      } else {
        // RIGHT LEAF (`lx = 0 .. +2.75`): Fixed inner panel + 3D cutout U-Shield Crest + OPEN Right Pedestrian Wicket Door!
        const fixedStart = -1.22;
        const fixedW = leafW - 1.22;
        const fixedMid = fixedStart - fixedW * 0.5;
        box(pivot, [fixedW, 1.96, 0.026], [fixedMid, 1.04, 0], gateGreenSheetMat, { uvScale: 1.4 });
        box(pivot, [0.055, 2.04, 0.055], [fixedStart, 1.04, 0], gateCrimsonMat);
        for (let b = 1; b <= 17; b++) {
          const bx = dir * (b / 18) * leafW;
          if (Math.abs(bx) < 1.20) {
            box(pivot, [0.026, 0.86, 0.038], [bx, 2.48, 0], gateCrimsonMat);
          } else {
            box(pivot, [0.026, 2.86, 0.038], [bx, 1.48, 0], gateCrimsonMat);
          }
          cylinder(pivot, 0.002, 0.022, 0.14, [bx, 2.96, 0], gateCrimsonMat, 4);
        }
        rodBetween(pivot, [fixedStart - 0.04, 1.06, 0.024], [fixedMid, 1.96, 0.024], 0.022, gateCrimsonMat, 4);
        rodBetween(pivot, [fixedMid, 1.96, 0.024], [-leafW + 0.05, 1.06, 0.024], 0.022, gateCrimsonMat, 4);
        rodBetween(pivot, [-leafW + 0.05, 1.06, 0.024], [fixedMid, 0.14, 0.024], 0.022, gateCrimsonMat, 4);
        rodBetween(pivot, [fixedMid, 0.14, 0.024], [fixedStart - 0.04, 1.06, 0.024], 0.022, gateCrimsonMat, 4);
        addSculptedPioneerCrest(pivot, fixedMid, 1.10);

        // PROPPED-OPEN PEDESTRIAN WICKET DOOR (`width = 1.18m`, swung OPEN 84° inward into campus!)
        const wicket = new THREE.Group();
        wicket.position.set(-0.04, 0.04, -0.02);
        wicket.rotation.y = 1.46;
        box(wicket, [1.16, 1.94, 0.026], [-0.58, 0.98, 0], gateGreenSheetMat, { uvScale: 1.4 });
        box(wicket, [1.18, 0.05, 0.05], [-0.59, 0.02, 0], gateCrimsonMat);
        box(wicket, [1.18, 0.05, 0.05], [-0.59, 1.96, 0], gateCrimsonMat);
        box(wicket, [0.05, 1.96, 0.05], [-1.16, 0.98, 0], gateCrimsonMat);
        for (let wb = 1; wb <= 7; wb++) {
          box(wicket, [0.024, 1.92, 0.036], [-(wb / 8) * 1.16, 0.98, 0], gateCrimsonMat);
        }
        pivot.add(wicket);
      }

      mergeStaticMeshes(pivot);
      dynamicG.add(pivot);
      const doorTrigW = pWorld(-0.8, wallZ + 0.8);
      interactiveDoors.push({
        groupId: 'pioneer_gate',
        pivot,
        x: doorTrigW.x,
        z: doorTrigW.z,
        open: false,
        baseAngle: closedAng,
        openAngle: openAng,
        angle: closedAng,
        label: 'পাইওনিয়ার মহিলা কলেজ মেইন গেট',
      });
    };
    buildPioneerGateLeaf(-1);
    buildPioneerGateLeaf(1);

    const pgClosedCenter = pWorld(-0.64, wallZ - 0.05);
    pioneerGateClosedOBB = {
      cx: pgClosedCenter.x,
      cz: pgClosedCenter.z,
      hx: 2.12,
      hz: 0.22,
      cos: pCos,
      sin: pSin,
    };

    // 3d. LEFT (EAST, `lx < -3.69`): 1971 GENOCIDE MEMORIAL PLAQUE + WEATHERED COACHING MURAL WALL + H-POLE TRANSFORMER
    {
      const plX = -4.46;
      // Weathered grey masonry plinth + damp base band + torn white flyer corner (`step_48_shot_1.png`!)
      box(pG, [1.50, 0.62, 0.58], [plX, 0.31, wallZ + 0.14], pioneerGreyWallMat);
      box(pG, [1.52, 0.14, 0.60], [plX, 0.07, wallZ + 0.14], bank.darkConcrete);
      const tornFlyer = box(pG, [0.36, 0.30, 0.02], [plX - 0.34, 0.32, wallZ + 0.44], bank.crispWhite);
      tornFlyer.rotation.z = -0.38;
      addSignBox(pDyn, bank, {
        title: 'HSC Special Care · জাবের স্যার', subtitle: 'পদার্থবিজ্ঞান ও উচ্চতর গণিত · ভর্তি চলছে',
        bg: '#fde047', fg: '#0f172a', accent: '#b91c1c', width: 320, height: 96,
      }, [plX + 0.24, 0.32, wallZ + 0.45], 0, 0.74, 0.30);
      // Terracotta-red recessed memorial stele + white marble 1971 inscription slab
      box(pG, [1.28, 1.36, 0.38], [plX, 1.30, wallZ + 0.06], pioneerTerracottaMat);
      box(pG, [1.34, 0.08, 0.44], [plX, 2.00, wallZ + 0.06], pioneerTerracottaMat);
      const plaqueFace = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.12), plaque1971Mat);
      plaqueFace.position.set(plX, 1.30, wallZ + 0.26);
      pDyn.add(plaqueFace);
      const plqSvc = pWorld(plX, wallZ + 1.4);
      registerServiceStation({
        id: 'pioneer_1971_plaque', x: plqSvc.x, z: plqSvc.z, y: 0.16, radius: 2.4,
        items: [{
          label: 'একাত্তরে সাউথ সেন্ট্রাল রোডের গণহত্যা স্মৃতিফলক পড়ুন',
          price: 0, heal: 4, variant: null,
          prompt: '[E] একাত্তরে সাউথ সেন্ট্রাল রোডের গণহত্যা স্মৃতিফলক পড়ুন',
          toast: '🕯️ একাত্তরে সাউথ সেন্ট্রাল রোডের গণহত্যা স্মৃতিফলক · পাইওনিয়ার কলেজের প্রথম শিক্ষক শহীদ আবদুস সাত্তার ও শহীদদের প্রতি বিনম্র শ্রদ্ধা।',
        }],
      });

      // Solid East Boundary Wall (`lx = -5.20 .. -24.40`) with Coaching Murals & Weathered Pilasters!
      const eastWallLen = 19.2;
      const eastMidX = -5.20 - eastWallLen * 0.5;
      box(pG, [eastWallLen, 2.16, 0.30], [eastMidX, 1.08, wallZ], pioneerMintCreamMat);
      box(pG, [eastWallLen + 0.1, 0.10, 0.38], [eastMidX, 2.20, wallZ], pioneerGreyWallMat);
      const ewW = pWorld(eastMidX, wallZ);
      addOBB(ewW.x, ewW.z, eastWallLen + 1.5, 0.40, pYaw, 2.6);

      for (let b = 0; b < 6; b++) {
        const bx = -5.20 - (b + 0.5) * 3.20;
        const pilX = -5.20 - b * 3.20;
        box(pG, [0.34, 2.26, 0.38], [pilX, 1.13, wallZ], pioneerGreyWallMat);
        // Pasted torn white paper coaching handbills on concrete pilasters (`step_52_shot_2.png`!)
        if (b % 2 === 0) {
          box(pG, [0.22, 0.30, 0.015], [pilX, 1.48, wallZ + 0.195], bank.crispWhite);
        }
        const bayTex = makeCoachingWallBayTex(b);
        const bayMat = new THREE.MeshStandardMaterial({ map: bayTex, roughness: 0.86, metalness: 0.01 });
        const bayMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 2.04), bayMat);
        bayMesh.position.set(bx, 1.06, wallZ + 0.165);
        bayMesh.receiveShadow = true;
        pDyn.add(bayMesh);
      }

      // Twin Concrete H-Pole Transformer + Dual Meter Boxes + Coiled Fiber Cable + Stacked Yellow/Blue Coaching Banners (`step_52_shot_2.png`!)
      for (const hpx of [-11.8, -13.4]) {
        cylinder(pG, 0.11, 0.15, 9.2, [hpx, 4.6, wallZ + 1.55], bank.darkConcrete, 8);
        cylinder(pG, 0.155, 0.16, 1.6, [hpx, 1.6, wallZ + 1.55], bank.modernWhite, 8);
        box(pG, [0.28, 0.42, 0.22], [hpx, 2.05, wallZ + 1.70], pioneerGreyWallMat);
        const hpw = pWorld(hpx, wallZ + 1.55);
        addCircle(hpw.x, hpw.z, 0.22, 9.2);
      }
      box(pG, [2.2, 0.12, 0.14], [-12.6, 5.4, wallZ + 1.55], ironFenceMat);
      box(pG, [2.2, 0.10, 0.12], [-12.6, 7.6, wallZ + 1.55], ironFenceMat);
      box(pG, [0.88, 0.96, 0.60], [-12.6, 6.02, wallZ + 1.55], pioneerGreyWallMat);
      // Coiled black fiber-optic telecom loop strapped on right H-pole (`step_52_shot_2.png`!)
      const fiberLoop = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 6, 16), ironFenceMat);
      fiberLoop.position.set(-11.8, 4.65, wallZ + 1.72);
      pG.add(fiberLoop);
      for (const bxBush of [-12.9, -12.6, -12.3]) {
        cylinder(pG, 0.04, 0.05, 0.22, [bxBush, 6.60, wallZ + 1.55], porticoBrickMat, 6);
      }
      addSignBox(pDyn, bank, {
        title: 'ভর্তি চলছে · ১৩৫/-', subtitle: 'HSC একাদশ-দ্বাদশ স্পেশাল ব্যাচ',
        bg: '#facc15', fg: '#0f172a', accent: '#b91c1c', width: 320, height: 140, align: 'center',
      }, [-12.6, 3.58, wallZ + 1.68], 0, 1.62, 0.72);
      addSignBox(pDyn, bank, {
        title: 'শুভ স্যার ICT · জাবের স্যার ফিজিক্স', subtitle: 'সাউথ সেন্ট্রাল রোড · খুলনা',
        bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047', width: 320, height: 120, align: 'center',
      }, [-12.6, 2.76, wallZ + 1.68], 0, 1.62, 0.62);

      // Multi-strand overhead sagging parabolic catenary black electric cables (`step_26.png` — authentic gentle droop!)
      for (const [wy, wzOff, sag] of [[4.28, 1.48, 0.44], [4.46, 1.56, 0.38], [4.68, 1.62, 0.34], [4.92, 1.52, 0.28]]) {
        addCatenaryWire(pG, [-13.4, wy + 1.18, wallZ + wzOff], [16.5, wy + 0.84, wallZ + wzOff], sag, 0.012, ironFenceMat, 8);
      }
      // Cross-street insulated service drop wires reaching toward the North-side electric pole (`step_32.png`!)
      addCatenaryWire(pG, [-11.8, 5.55, wallZ + 1.55], [-5.2, 6.20, wallZ + 11.4], 0.55, 0.011, ironFenceMat, 7);
      addCatenaryWire(pG, [-13.4, 5.80, wallZ + 1.55], [-5.4, 6.45, wallZ + 11.4], 0.48, 0.011, ironFenceMat, 7);

      // Authentic KCC Blue "কলেজ এলাকা · হর্ন বাজানো নিষেধ" College-Zone Road Sign on black-white striped pole East of gate!
      {
        const srx = -9.15, srz = wallZ + 1.72;
        for (let st = 0; st < 7; st++) {
          cylinder(pG, 0.032, 0.032, 0.34, [srx, 0.30 + st * 0.34, srz], st % 2 === 0 ? bank.modernWhite : ironFenceMat, 8);
        }
        const czMat = new THREE.MeshStandardMaterial({ map: makeCollegeZoneSignTex(), roughness: 0.34, metalness: 0.14 });
        const czBoard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.032), [ironFenceMat, ironFenceMat, ironFenceMat, ironFenceMat, czMat, ironFenceMat]);
        czBoard.position.set(srx, 2.74, srz);
        czBoard.rotation.y = 0.52; // Angled toward approaching South Central Rd traffic from East!
        pDyn.add(czBoard);
        const czW = pWorld(srx, srz);
        addCircle(czW.x, czW.z, 0.14, 3.2);
      }
      // Monsoon wall-base dampness & ground contact AO strip along East boundary wall & 1971 plaque base!
      addWallBaseAOStrip(pDyn, eastWallLen, 0.52, [eastMidX, 0.14, wallZ + 0.175], 0);
      addWallBaseAOStrip(pDyn, 1.56, 0.42, [plX, 0.08, wallZ + 0.445], 0);
      addWallBaseAOStrip(pDyn, 1.05, 0.46, [-colX, 0.08, wallZ + 0.46], 0);
      addWallBaseAOStrip(pDyn, 1.05, 0.46, [colX, 0.08, wallZ + 0.46], 0);
    }

    // 3e. RIGHT (WEST, `lx > +3.69`): ROYAL-BLUE NOTICE CABINET + PHOTOREALISTIC SMC "জয়া" SHED + GUARDIAN NPCS + WALL
    {
      const nbX = 4.58;
      box(pG, [1.78, 2.52, 0.34], [nbX, 1.26, wallZ - 0.04], pioneerGreyWallMat);
      box(pG, [1.92, 0.14, 0.44], [nbX, 2.56, wallZ - 0.02], pioneerTerracottaMat);
      box(pG, [0.28, 2.56, 0.42], [nbX + 0.84, 1.28, wallZ - 0.02], pioneerTerracottaMat);
      // Small green/yellow top plaque above the royal-blue notice cabinet (`step_30.png`!)
      addSignBox(pDyn, bank, {
        title: 'নোটিশ বোর্ড · পাইওনিয়ার মহিলা কলেজ', subtitle: 'NOTICE BOARD',
        bg: '#15803d', fg: '#ffffff', accent: '#fde047', width: 260, height: 64, align: 'center',
      }, [nbX - 0.05, 2.22, wallZ + 0.16], 0, 1.10, 0.22);
      const nbMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 1.52), blueNoticeMat);
      nbMesh.position.set(nbX - 0.05, 1.24, wallZ + 0.17);
      pDyn.add(nbMesh);
      // 3D brushed-aluminum glass notice cabinet outer frame & brass lock knob (`junction_01`!)
      box(pG, [1.22, 0.055, 0.08], [nbX - 0.05, 2.01, wallZ + 0.16], bank.stainlessChrome);
      box(pG, [1.22, 0.055, 0.08], [nbX - 0.05, 0.47, wallZ + 0.16], bank.stainlessChrome);
      box(pG, [0.055, 1.58, 0.08], [nbX - 0.64, 1.24, wallZ + 0.16], bank.stainlessChrome);
      box(pG, [0.055, 1.58, 0.08], [nbX + 0.54, 1.24, wallZ + 0.16], bank.stainlessChrome);
      cylinder(pG, 0.022, 0.022, 0.04, [nbX + 0.46, 1.24, wallZ + 0.21], bank.brass, 8);
      const nbW = pWorld(nbX, wallZ);
      addOBB(nbW.x, nbW.z, 1.9, 0.42, pYaw, 2.7);

      // Covered Passenger Waiting Shed (`এসএমসি · জয়া`, `lx = +5.65 .. +12.05`, `step_30.png` & `step_32.png`!)
      const shMidX = 8.85;
      const shW = 6.40;
      const shZ = wallZ + 0.96;
      // Weathered grey cement shed platform floor matching `step_32.png` + galvanized post flange baseplates + tubular roof rafters!
      box(pG, [shW + 0.14, 0.165, 1.72], [shMidX, 0.083, shZ], weatheredApronMat, { castShadow: false, uvScale: 2.5 });
      for (const spx of [5.80, 8.85, 11.90]) {
        cylinder(pG, 0.045, 0.045, 2.52, [spx, 1.34, wallZ + 1.72], bank.stainlessChrome, 8);
        cylinder(pG, 0.045, 0.045, 2.52, [spx, 1.34, wallZ + 0.22], bank.stainlessChrome, 8);
        box(pG, [0.16, 0.025, 0.16], [spx, 0.17, wallZ + 1.72], ironFenceMat);
        // Cross roof rafter tying front & back steel pipes
        box(pG, [0.05, 0.055, 1.56], [spx, 2.55, shZ], bank.stainlessChrome);
      }
      box(pG, [shW, 0.05, 0.05], [shMidX, 2.55, wallZ + 1.70], bank.stainlessChrome);
      box(pG, [shW, 0.05, 0.05], [shMidX, 2.55, wallZ + 0.26], bank.stainlessChrome);
      // Faded pasted tuition flyers wrapped around galvanized front-left & center posts (`step_32.png`!)
      cylinder(pG, 0.052, 0.052, 0.65, [5.80, 1.42, wallZ + 1.72], bank.crispWhite, 8);
      cylinder(pG, 0.051, 0.051, 0.42, [8.85, 1.25, wallZ + 1.72], bank.acpBlue, 8);
      box(pG, [shW + 0.2, 0.08, 1.78], [shMidX, 2.62, shZ], pioneerRustedTinMat);
      // Unified Die-Cut Arched 1K SMC "এসএমসি · জয়া" Topper Fascia (`step_52_shot_1.png` — ZERO separate pink semicircle seam!)
      {
        const hwS = shW * 0.5;
        const rectTop = 1.36;
        const archCx = -1.48; // Centered directly over the mother & daughter studio portrait!
        const archR = 0.62;
        const smcShape = new THREE.Shape();
        smcShape.moveTo(-hwS, 0);
        smcShape.lineTo(hwS, 0);
        smcShape.lineTo(hwS, rectTop);
        smcShape.lineTo(archCx + archR, rectTop);
        smcShape.absarc(archCx, rectTop, archR, 0, Math.PI, false);
        smcShape.lineTo(-hwS, rectTop);
        smcShape.closePath();

        // White 3D PVC die-cut backing rim
        const backRimGeo = new THREE.ExtrudeGeometry(smcShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.018, curveSegments: 20 });
        const backRimMesh = new THREE.Mesh(backRimGeo, bank.modernWhite);
        backRimMesh.position.set(shMidX, 2.66, wallZ + 1.75);
        pG.add(backRimMesh);

        // Front unified die-cut artwork plane with normalized [0..1] UVs spanning rectangle + arch!
        const frontArtGeo = new THREE.ShapeGeometry(smcShape, 24);
        const posAttr = frontArtGeo.attributes.position;
        const uvArr = new Float32Array(posAttr.count * 2);
        const totalTopH = rectTop + archR;
        for (let vi = 0; vi < posAttr.count; vi++) {
          uvArr[vi * 2] = (posAttr.getX(vi) + hwS) / shW;
          uvArr[vi * 2 + 1] = posAttr.getY(vi) / totalTopH;
        }
        frontArtGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
        const topFascia = new THREE.Mesh(frontArtGeo, smcTopperMat);
        topFascia.position.set(shMidX, 2.66, wallZ + 1.812);
        pDyn.add(topFascia);
      }

      // Full Back Wall & Side Panels with Photorealistic SMC Joya Artwork
      const backAd = new THREE.Mesh(new THREE.PlaneGeometry(shW - 0.16, 2.18), smcBackMat);
      backAd.position.set(shMidX, 1.34, wallZ + 0.24);
      pDyn.add(backAd);
      for (const sSide of [-1, 1]) {
        const sxAd = shMidX + sSide * (shW * 0.5);
        box(pG, [0.05, 2.42, 1.56], [sxAd, 1.36, shZ], bank.modernWhite);
        const sideAdTop = new THREE.Mesh(new THREE.PlaneGeometry(1.50, 1.30), smcSideTopMat);
        sideAdTop.position.set(sxAd + sSide * 0.035, 3.32, shZ);
        sideAdTop.rotation.y = sSide * Math.PI * 0.5;
        pDyn.add(sideAdTop);
        const sideAdLower = new THREE.Mesh(new THREE.PlaneGeometry(1.50, 2.28), smcBackMat);
        sideAdLower.position.set(sxAd + sSide * 0.035, 1.38, shZ);
        sideAdLower.rotation.y = sSide * Math.PI * 0.5;
        pDyn.add(sideAdLower);
      }

      // Slatted Stainless-Steel Tubular Multi-Seat Waiting Benches (`step_30.png` & `step_32.png`!)
      for (const bOff of [-1.55, 1.55]) {
        const bxS = shMidX + bOff;
        for (const zBar of [0.44, 0.54, 0.64, 0.72]) {
          box(pG, [2.48, 0.032, 0.065], [bxS, 0.50, wallZ + zBar], bank.stainlessChrome);
        }
        for (const yBar of [0.68, 0.80, 0.92]) {
          box(pG, [2.48, 0.032, 0.04], [bxS, yBar, wallZ + 0.36], bank.stainlessChrome);
        }
        for (const lxLeg of [-1.08, 0, 1.08]) {
          box(pG, [0.045, 0.48, 0.42], [bxS + lxLeg, 0.26, wallZ + 0.56], ironFenceMat);
        }
      }
      // Real 3D MPFB2 Seated Guardian Women on the East bench (`step_30.png` & `step_32.png`!), leaving West bench `[F]` sittable!
      buildPioneerFemaleFigure({ lx: shMidX - 1.92, ly: 0.15, lz: wallZ + 0.56, rotY: 0.12, style: 'guardian_ochre', seated: true });
      buildPioneerFemaleFigure({ lx: shMidX - 1.18, ly: 0.15, lz: wallZ + 0.56, rotY: -0.14, style: 'guardian_black', seated: true });
      const freeSeatW = pWorld(shMidX + 1.55, wallZ + 0.62);
      seats.push({ seatX: freeSeatW.x, seatZ: freeSeatW.z, seatY: 0.56, yaw: pYaw, fy: 0.16, label: 'পাইওনিয়ার কলেজ যাত্রী ছাউনি বেঞ্চ', shopServiceId: null });

      // West Solid Grey-Panel & Terracotta-Pilaster Boundary Wall (`lx = +5.50 .. +22.50`, `step_32.png`!)
      const westWallLen = 17.0;
      const westMidX = 5.50 + westWallLen * 0.5;
      box(pG, [westWallLen, 2.16, 0.30], [westMidX, 1.08, wallZ], pioneerGreyWallMat);
      box(pG, [westWallLen + 0.16, 0.12, 0.40], [westMidX, 2.20, wallZ], pioneerTerracottaMat);
      for (let pxW = 5.6; pxW <= 22.6; pxW += 2.82) {
        box(pG, [0.30, 2.26, 0.38], [pxW, 1.13, wallZ], pioneerTerracottaMat);
      }
      const wwW = pWorld(westMidX, wallZ);
      addOBB(wwW.x, wwW.z, westWallLen, 0.40, pYaw, 2.5);

      const sideD = 58.0;
      for (const sEdge of [-24.4, 22.5]) {
        box(pG, [0.30, 2.16, sideD], [sEdge, 1.08, wallZ - sideD * 0.5], pioneerGreyWallMat);
        box(pG, [0.38, 0.10, sideD], [sEdge, 2.20, wallZ - sideD * 0.5], pioneerTerracottaMat);
        const swEdge = pWorld(sEdge, wallZ - sideD * 0.5);
        addOBB(swEdge.x, swEdge.z, 0.38, sideD, pYaw, 2.5);
      }
      // Architectural terracotta pilasters, coaching mural & grounded red-brick Bougainvillea planter bed along visible East outer wall (`haji_10`!)
      for (let pzE = 18.0; pzE >= 2.0; pzE -= 3.2) {
        box(pG, [0.40, 2.26, 0.30], [-24.42, 1.13, pzE], pioneerTerracottaMat);
      }
      box(pG, [0.95, 0.52, 12.6], [-25.02, 0.26, 11.4], porticoBrickMat);
      box(pG, [1.04, 0.08, 12.7], [-25.02, 0.54, 11.4], pioneerMintCreamMat);
      box(pG, [0.76, 0.08, 12.2], [-25.02, 0.49, 11.4], durbaTurfMat, { castShadow: false });
      addWallBaseAOStrip(pDyn, 16.4, 0.48, [-24.58, 0.16, 10.0], -Math.PI * 0.5);
      addSignBox(pDyn, bank, {
        title: 'পাইওনিয়ার মোড় কোচিং জোন · ভর্তি চলছে',
        subtitle: 'SSC · HSC · মেডিকেল ও ভার্সিটি ভর্তি কোচিং · সাউথ সেন্ট্রাল রোড',
        bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047', width: 520, height: 120, align: 'center',
      }, [-24.60, 1.66, 13.4], -Math.PI * 0.5, 5.4, 0.94);
      addSignBox(pDyn, bank, {
        title: 'সরকারী পাইওনিয়ার মহিলা কলেজ, খুলনা',
        subtitle: 'পূর্ব প্রাচীর · ধূমপান ও পোস্টার লাগানো নিষেধ',
        bg: '#065f46', fg: '#ffffff', accent: '#fde047', width: 460, height: 112, align: 'center',
      }, [-24.60, 1.66, 7.0], -Math.PI * 0.5, 4.8, 0.90);
      for (const [bzE, bhE, bryE] of [[16.2, 1.42, 0.5], [13.2, 1.50, 1.9], [10.0, 1.45, 3.3], [6.8, 1.38, 4.6]]) {
        const bw = pWorld(-25.02, bzE);
        tripoFoliage.add(KHULNA_BOUGAINVILLEA_URL, bw.x, 0.42, bw.z, bhE, bryE, { swayAmp: 0.028, castShadow: false, maxDist: 215 });
      }
      // Rear South perimeter wall behind Pioneer Main Building (`lz = wallZ - sideD = -18.0`)
      box(pG, [46.9, 2.16, 0.30], [-0.95, 1.08, wallZ - sideD], pioneerGreyWallMat);
      const rwW = pWorld(-0.95, wallZ - sideD);
      addOBB(rwW.x, rwW.z, 47.0, 0.38, pYaw, 2.5);

      // Real Sculpted 3D Gnarled Arching Khulna Rain Tree (`khulna_leaning_raintree.glb`) projecting gracefully over West wall (`step_32.png`!)
      const ltW = pWorld(18.0, wallZ - 0.8);
      tripoFoliage.add(KHULNA_LEANING_RAINTREE_URL, ltW.x, 0.14, ltW.z, 6.2, pYaw, {
        swayAmp: 0.032,
        castShadow: true,
        maxDist: 220,
      });
      // Two yellow roadside Khulna banners suspended beneath the arching West-wall bough (gently sway in breeze!)
      const bnr1 = addSignBox(pDyn, bank, {
        title: 'ভর্তি চলছে · HSC', subtitle: 'পাইওনিয়ার রোড ব্যাচ',
        bg: '#eab308', fg: '#7f1d1d', accent: '#1e3a8a', width: 220, height: 110, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.05,
      }, [15.4, 2.92, wallZ + 1.15], 0.22, 1.25, 0.56);
      const bnr2 = addSignBox(pDyn, bank, {
        title: 'স্পেশাল কেয়ার', subtitle: 'বিজ্ঞান ও বাণিজ্য',
        bg: '#eab308', fg: '#0f172a', accent: '#b91c1c', width: 220, height: 110, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.05,
      }, [17.2, 2.86, wallZ + 1.28], 0.15, 1.18, 0.54);
      if (bnr1) swayingBanners.push({ mesh: bnr1, baseRx: 0, phase: 0.4 });
      if (bnr2) swayingBanners.push({ mesh: bnr2, baseRx: 0, phase: 2.1 });
      // Monsoon wall-base AO strip along West boundary wall & notice cabinet plinth
      addWallBaseAOStrip(pDyn, westWallLen, 0.50, [westMidX, 0.14, wallZ + 0.17], 0);
      addWallBaseAOStrip(pDyn, 1.82, 0.44, [nbX, 0.14, wallZ + 0.155], 0);
    }

    // 3f. EXACT 1:1 REAL GOOGLE MAPS INSIDE REBUILD OF GOVT. PIONEER WOMEN'S COLLEGE, KHULNA
    //     Matched directly to `CIHM0ogKEICAgIDSxua1hQE` (hero), `step_80_shot_2`, `step_71_shot_1`,
    //     `step_26`, `step_32`, `step_59`, `step_63`, `step_80_shot_1` & top-down Satellite!
    const gfP = 0.36;
    const f2P = 3.72;
    const f3P = 7.08;
    const rfP = 10.44;
    const hSpan = rfP - gfP;

    // (1) FRONT-RIGHT 1-STORY PALE-YELLOW "কলেজ অফিস" (College Office — `step_80_shot_2`!)
    {
      const ghX = 5.95, ghZ = 11.4;
      box(pG, [4.4, 3.15, 8.6], [ghX, 1.58, ghZ], pioneerYellowWallMat, { uvScale: 2.2 });
      box(pG, [4.46, 0.72, 8.66], [ghX, 0.36, ghZ], pioneerGreyWallMat);
      // Overhanging flat/low-pitched RCC concrete roof with crisp white soffit & dark mossy fascia edge (`step_80_shot_2`!)
      box(pG, [5.15, 0.14, 9.35], [ghX - 0.12, 3.18, ghZ], bank.crispWhite);
      box(pG, [5.22, 0.16, 9.42], [ghX - 0.12, 3.32, ghZ], pioneerMossFasciaMat);
      box(pG, [4.85, 0.08, 9.05], [ghX - 0.12, 3.42, ghZ], pioneerRustedTinMat);
      // Open casement wood/iron-framed window shutter with pasted notice sheet facing the driveway (`step_80_shot_2`!)
      addLocalGrilledWindow(pG, ghX - 2.22, 1.62, ghZ - 1.35, 1.38, 1.22, -Math.PI * 0.5, false);
      const openShutter = box(pG, [0.54, 1.14, 0.045], [ghX - 2.44, 1.62, ghZ - 0.54], teakWoodMat);
      openShutter.rotation.y = 0.42;
      box(pG, [0.34, 0.42, 0.02], [ghX - 2.47, 1.56, ghZ - 0.52], bank.crispWhite);
      // Electric meter box + PVC rainwater downspout + security wall lamp
      box(pG, [0.14, 0.42, 0.32], [ghX - 2.24, 1.72, ghZ + 3.35], bank.modernWhite);
      cylinder(pG, 0.018, 0.018, 1.45, [ghX - 2.23, 2.48, ghZ + 3.35], ironFenceMat, 6);
      cylinder(pG, 0.045, 0.045, 3.15, [ghX - 2.26, 1.65, ghZ - 3.95], pvcPipeMat, 8);
      box(pG, [0.10, 0.20, 0.14], [ghX - 2.26, 2.72, ghZ + 1.85], bank.lampGlow, { castShadow: false });
      // Exact dark plaque reading "কলেজ অফিস" above doorway (`step_80_shot_2`!)
      addSignBox(pDyn, bank, {
        title: 'কলেজ অফিস', subtitle: 'COLLEGE OFFICE',
        bg: '#1c2529', fg: '#f8fafc', accent: '#cbd5e1', width: 220, height: 74, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.08,
      }, [ghX - 2.24, 2.52, ghZ + 1.68], -Math.PI * 0.5, 1.22, 0.36);
      // Hinged Interactive Blue-Grey Steel College Office Door (`[E]` open/close!)
      const ghDoorW = pWorld(ghX - 2.22, ghZ + 2.22);
      const ghDoorPiv = new THREE.Group();
      ghDoorPiv.position.set(ghDoorW.x, 0.16, ghDoorW.z);
      const ghBaseAng = pYaw;
      ghDoorPiv.rotation.y = ghBaseAng;
      box(ghDoorPiv, [0.06, 2.04, 0.96], [0, 1.02, -0.48], classDadoMat);
      box(ghDoorPiv, [0.09, 0.12, 0.04], [-0.04, 1.02, -0.84], bank.stainlessChrome);
      dynamicG.add(ghDoorPiv);
      interactiveDoors.push({
        groupId: 'pioneer_gatehouse_door',
        pivot: ghDoorPiv,
        x: ghDoorW.x,
        z: ghDoorW.z,
        open: false,
        baseAngle: ghBaseAng,
        openAngle: ghBaseAng + 1.48,
        angle: ghBaseAng,
        label: 'কলেজ অফিসের দরজা',
      });
      // Guard wooden desk & visitor register tucked beside window (`lx = 3.30`)
      box(pG, [0.76, 0.72, 1.15], [ghX - 2.66, 0.52, ghZ + 0.15], teakWoodMat);
      box(pG, [0.32, 0.032, 0.22], [ghX - 2.66, 0.90, ghZ + 0.25], bank.crispWhite);
      cylinder(pG, 0.034, 0.028, 0.082, [ghX - 2.52, 0.92, ghZ - 0.18], bank.stainlessChrome, 8);
      addWallBaseAOStrip(pDyn, 8.68, 0.58, [ghX - 2.24, 0.16, ghZ], -Math.PI * 0.5);
      addWallBaseAOStrip(pDyn, 4.48, 0.50, [ghX, 0.16, ghZ + 4.34], 0);
      const ghw = pWorld(ghX, ghZ);
      addOBB(ghw.x, ghw.z, 4.5, 8.7, pYaw, 3.6);
    }

    // (2) INNER-RIGHT 1-STORY BRIGHT-YELLOW ANNEX PAVILION (`step_71_shot_1` — facing East `-X` across inner plaza toward Shaheed Minar!)
    {
      const ax = 12.2, az = -3.8, aW = 6.6, aL = 12.0; // front wall faces `-X` at `lx = +8.9`
      box(pG, [aW, 3.28, aL], [ax, 1.64, az], pioneerAnnexYellowMat, { uvScale: 2.5 });
      box(pG, [aW + 0.08, 0.34, aL + 0.08], [ax, 0.17, az], pioneerGreyWallMat);
      // Bright overhanging white-painted sloped roof + black Gazi rooftop water tank (`step_71_shot_1`!)
      const aRoof = box(pG, [aW + 1.55, 0.18, aL + 1.45], [ax - 0.22, 3.42, az], bank.crispWhite);
      aRoof.rotation.z = 0.055;
      box(pG, [aW + 1.45, 0.10, aL + 1.35], [ax - 0.22, 3.29, az], bank.modernWhite);
      cylinder(pG, 0.58, 0.60, 1.18, [ax + 0.4, 4.08, az - 1.4], bank.waterTank, 12);
      // Recessed shaded front veranda bays with dark teal-green security grilles flanking central collapsible steel gate!
      for (const vz of [az - 3.65, az + 0.65]) {
        box(pG, [0.16, 1.92, 3.15], [ax - aW * 0.5 - 0.02, 1.72, vz], pioneerVerandaDarkMat, { castShadow: false });
        const grl = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 1.88), pioneerTealFenceMat);
        grl.position.set(ax - aW * 0.5 - 0.11, 1.72, vz);
        grl.rotation.y = -Math.PI * 0.5;
        pDyn.add(grl);
        box(pG, [0.22, 0.78, 3.22], [ax - aW * 0.5 - 0.04, 0.42, vz], pioneerAnnexYellowMat);
      }
      // North side barred casement window (`step_71_shot_1` right bay!)
      addLocalGrilledWindow(pG, ax - aW * 0.5 - 0.02, 1.78, az + 4.15, 1.82, 1.24, -Math.PI * 0.5, false);
      // Central entrance with stepped grey threshold + collapsible steel diamond-lattice gate + white signboard above!
      box(pG, [0.95, 0.28, 2.65], [ax - aW * 0.5 - 0.45, 0.14, az - 1.50], pioneerGreyWallMat);
      box(pG, [0.18, 2.28, 1.95], [ax - aW * 0.5 - 0.03, 1.42, az - 1.50], pioneerVerandaDarkMat, { castShadow: false });
      for (let cb = -0.82; cb <= 0.83; cb += 0.20) {
        box(pG, [0.03, 2.22, 0.025], [ax - aW * 0.5 - 0.12, 1.42, az - 1.50 + cb], bank.stainlessChrome);
      }
      addSignBox(pDyn, bank, {
        title: 'অ্যাকাডেমিক ও বিজ্ঞান শাখা', subtitle: 'সরকারি পাইওনিয়ার মহিলা কলেজ',
        bg: '#f1f5f9', fg: '#0f172a', accent: '#1e3a8a', width: 220, height: 64, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.06,
      }, [ax - aW * 0.5 - 0.12, 2.74, az - 1.50], -Math.PI * 0.5, 1.18, 0.34);
      addWallBaseAOStrip(pDyn, aL + 0.1, 0.45, [ax - aW * 0.5 - 0.08, 0.16, az], -Math.PI * 0.5);
      const aw = pWorld(ax, az);
      addOBB(aw.x, aw.z, aW + 0.2, aL + 0.2, pYaw, 3.8);

      // Iconic curved half-oval light-blue-walled raised flower garden directly in front of the Yellow Annex (`step_71_shot_1`!)
      {
        const gxC = 6.95, gzC = 0.05;
        const gShape = new THREE.Shape();
        gShape.moveTo(1.85, -2.55);
        gShape.lineTo(-0.35, -2.55);
        gShape.absarc(-0.35, 0.0, 2.55, -Math.PI * 0.5, Math.PI * 0.5, true);
        gShape.lineTo(1.85, 2.55);
        gShape.closePath();
        const bedGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.46, bevelEnabled: false, curveSegments: 18 });
        bedGeo.rotateX(-Math.PI * 0.5);
        bedGeo.translate(gxC, 0.15, gzC);
        const bedMesh = new THREE.Mesh(bedGeo, pioneerScallopBlueMat);
        bedMesh.receiveShadow = true; bedMesh.castShadow = true;
        pG.add(bedMesh);
        const soilGeo = new THREE.ExtrudeGeometry(gShape, { depth: 0.04, bevelEnabled: false, curveSegments: 16 });
        soilGeo.rotateX(-Math.PI * 0.5);
        soilGeo.scale(0.94, 1, 0.94);
        soilGeo.translate(gxC, 0.60, gzC);
        pG.add(new THREE.Mesh(soilGeo, bank.soilBed));
        // Real 3D sculpted flowering Bougainvillea & Ixora shrubs + wire-mesh stakes lining the curved blue flower garden (`step_71_shot_1`!)
        for (let k = 0; k <= 12; k++) {
          const a = -Math.PI * 0.5 + (k / 12) * Math.PI;
          const fx = gxC - 0.35 - Math.cos(a) * 2.02;
          const fz = gzC + Math.sin(a) * 2.02;
          if (k % 2 === 0) {
            const fw = pWorld(fx, fz);
            tripoFoliage.add(k % 4 === 0 ? TRIPO_IXORA_URL : KHULNA_BOUGAINVILLEA_URL, fw.x, 0.58, fw.z, 0.68, a, { swayAmp: 0.02, castShadow: false, maxDist: 175 });
          }
          // Slim vertical wire-mesh fence stakes along curved coping
          cylinder(pG, 0.016, 0.016, 0.68, [gxC - 0.35 - Math.cos(a) * 2.48, 0.88, gzC + Math.sin(a) * 2.48], ironFenceMat, 5);
        }
        const gbW = pWorld(gxC - 0.4, gzC);
        addOBB(gbW.x, gbW.z, 4.3, 4.9, pYaw, 1.2);
      }

      // Real 3D Sculpted Trimmed Green Hedge (`kda_median_green_hedge.glb`) + Colorful Slanted Ceremonial Campus Flags (`step_80_shot_2` & `step_71_shot_1`!)
      for (let hz = 3.2; hz <= 6.9; hz += 1.2) {
        const hw = pWorld(4.45, hz);
        tripoFoliage.add(TRIPO_HEDGE_URL, hw.x, 0.14, hw.z, 0.86, pYaw + Math.PI * 0.5, { swayAmp: 0.015, castShadow: false, maxDist: 185 });
      }
      const pennantColors = [0xdc2626, 0xeab308, 0x16a34a, 0x7c3aed, 0xf8fafc, 0xea580c];
      for (const [fIdx, [flx, flz, lean]] of [
        [3.92, 6.4, -0.22], [3.92, 5.2, -0.26], [3.92, 4.0, -0.20], [3.92, 2.8, -0.25], [3.92, 1.6, -0.22],
        [-2.05, 5.6, 0.22], [-2.05, 4.2, 0.24], [-2.05, 2.8, 0.20], [-2.05, 1.4, 0.24], [-2.05, 0.2, 0.22],
      ].entries()) {
        const pole = cylinder(pG, 0.014, 0.016, 2.45, [flx, 1.32, flz], bank.stainlessChrome, 5);
        pole.rotation.z = lean;
        const pMat = new THREE.MeshStandardMaterial({ color: pennantColors[fIdx % pennantColors.length], roughness: 0.68, side: THREE.DoubleSide });
        const triS = new THREE.Shape();
        triS.moveTo(0, 0); triS.lineTo(0, -0.64); triS.lineTo(0.46, -0.32); triS.closePath();
        const pen = new THREE.Mesh(new THREE.ShapeGeometry(triS), pMat);
        pen.position.set(flx - lean * 1.15, 2.42, flz);
        pen.rotation.y = fIdx < 5 ? -0.4 : 2.7;
        pDyn.add(pen);
        swayingBanners.push({ mesh: pen, baseRx: 0, phase: fIdx * 0.85 });
      }
    }

    // (3) HERO L-SHAPED 3-STORY PASTEL PISTACHIO / MINT-GREEN & TERRACOTTA ACADEMIC BUILDING
    //     EXACT 1:1 TO `CIHM0ogKEICAgIDSxua1hQE` & `step_80_shot_2`!
    //     (3a) LONG LEFT (EAST) 7-BAY WING (`lx = -19.0 .. -11.4`, `lz = -9.6 .. +15.2`, facing WEST `+X` toward driveway!)
    {
      const ewX = -15.2, ewFrontX = -11.4, ewW = 7.6;
      const ewZ0 = -9.6, ewZ1 = 15.2, ewL = ewZ1 - ewZ0, ewMidZ = (ewZ0 + ewZ1) * 0.5;
      // Inner recessed solid mass inset `0.50m` clear of `-19.00` pistachio outer back wall (100% eliminates coplanar z-fighting in `haji_10`!)
      box(pG, [ewW - 2.25, hSpan, ewL - 0.12], [ewX - 0.725, gfP + hSpan * 0.5, ewMidZ], pioneerVerandaDarkMat);
      // Outer side/rear pistachio-green shell + terracotta floor plinth & horizontal belt-courses + framed East classroom windows!
      box(pG, [ewW, gfP, ewL + 0.2], [ewX, gfP * 0.5, ewMidZ], pioneerGreyWallMat);
      box(pG, [0.34, hSpan, ewL], [ewX - ewW * 0.5 + 0.17, gfP + hSpan * 0.5, ewMidZ], pioneerPistachioMat, { uvScale: 3.4 });
      for (const fyE of [gfP, f2P, f3P, rfP]) {
        box(pG, [0.22, 0.22, ewL + 0.24], [ewX - ewW * 0.5 - 0.04, fyE, ewMidZ], pioneerTerracottaMat);
      }
      for (const [fIdxE, fyWE] of [gfP, f2P, f3P].entries()) {
        for (const wzE of [-5.8, -0.4, 5.2, 10.6]) {
          addLocalGrilledWindow(pG, ewX - ewW * 0.5 - 0.02, fyWE + 1.65, wzE, 1.75, 1.30, -Math.PI * 0.5, (fIdxE + Math.round(wzE)) % 2 === 0);
        }
      }
      // North & South end gable walls (`lz = +15.2` & `lz = -9.6` — seals East wing completely from Ashok walkway view too!)
      box(pG, [ewW, hSpan, 0.32], [ewX, gfP + hSpan * 0.5, ewZ1 - 0.16], pioneerPistachioMat, { uvScale: 2.6 });
      box(pG, [ewW, hSpan, 0.34], [ewX, gfP + hSpan * 0.5, ewZ0 + 0.16], pioneerPistachioMat, { uvScale: 2.6 });
      for (const fyN of [gfP, f2P, f3P, rfP]) {
        box(pG, [ewW + 0.25, 0.22, 0.38], [ewX, fyN, ewZ1 - 0.08], pioneerTerracottaMat);
        box(pG, [ewW + 0.25, 0.22, 0.38], [ewX, fyN, ewZ0 + 0.08], pioneerTerracottaMat);
      }
      for (const fyS of [gfP, f2P, f3P]) {
        addLocalGrilledWindow(pG, ewX - 1.6, fyS + 1.65, ewZ0 - 0.02, 1.55, 1.26, Math.PI, false);
        addLocalGrilledWindow(pG, ewX + 1.6, fyS + 1.65, ewZ0 - 0.02, 1.55, 1.26, Math.PI, false);
      }
      addLocalGrilledWindow(pG, ewX - 1.5, gfP + 1.65, ewZ1 + 0.02, 1.65, 1.28, 0, false);
      addLocalGrilledWindow(pG, ewX + 1.5, f2P + 1.65, ewZ1 + 0.02, 1.65, 1.28, 0, true);
      addLocalGrilledWindow(pG, ewX - 1.5, f2P + 1.65, ewZ1 + 0.02, 1.65, 1.28, 0, false);
      addLocalGrilledWindow(pG, ewX + 1.5, f3P + 1.65, ewZ1 + 0.02, 1.65, 1.28, 0, true);
      addLocalGrilledWindow(pG, ewX - 1.5, f3P + 1.65, ewZ1 + 0.02, 1.65, 1.28, 0, false);

      // Continuous horizontal floor slabs with SIGNATURE MOSS-STAINED OVERHANGING CONCRETE FASCIAS (`step_16`!)
      for (const [fi, fy] of [f2P, f3P, rfP].entries()) {
        box(pG, [ewW + 0.38, 0.24, ewL + 0.24], [ewX + 0.16, fy - 0.08, ewMidZ], pioneerMossFasciaMat, { uvScale: 3.2 });
        box(pG, [0.14, 0.12, ewL + 0.28], [ewFrontX + 0.34, fy - 0.20, ewMidZ], pioneerTerracottaMat);
        // Solid pastel pistachio-green continuous veranda spandrel/balustrade (`1.22m` tall on 2F/3F, `0.98m` parapet on roof!)
        const balH = fi < 2 ? 1.18 : 0.96;
        box(pG, [0.22, balH, ewL], [ewFrontX, fy + balH * 0.5, ewMidZ], pioneerPistachioMat, { uvScale: 3.4 });
        if (fi === 2) {
          // Thin terracotta top roof coping cap (`step_16`!)
          box(pG, [0.34, 0.11, ewL + 0.22], [ewFrontX, fy + balH + 0.05, ewMidZ], pioneerTerracottaMat);
          box(pG, [ewW + 0.2, 0.12, ewL + 0.15], [ewX, rfP + 0.04, ewMidZ], pioneerGreyWallMat);
        } else {
          // Continuous closely-spaced dark vertical iron security grille band spanning waist -> lintel!
          const gH = 1.98;
          const grGeo = new THREE.PlaneGeometry(ewL - 0.3, gH);
          const guv = grGeo.attributes.uv;
          for (let vi = 0; vi < guv.count; vi++) guv.setX(vi, guv.getX(vi) * 7.0);
          const grM = new THREE.Mesh(grGeo, pioneerGrillBandMat);
          grM.position.set(ewFrontX + 0.06, fy + balH + gH * 0.5, ewMidZ);
          grM.rotation.y = Math.PI * 0.5;
          pDyn.add(grM);
          // Subtle mossy drip weathering along base of pistachio balustrade where rain sits on slab!
          addWallBaseAOStrip(pDyn, ewL, 0.44, [ewFrontX + 0.125, fy - 0.02, ewMidZ], Math.PI * 0.5);
        }
      }
      // Ground-floor dark iron veranda grilles along East wing
      const gfGrGeo = new THREE.PlaneGeometry(ewL - 0.4, 2.35);
      for (let vi = 0; vi < gfGrGeo.attributes.uv.count; vi++) gfGrGeo.attributes.uv.setX(vi, gfGrGeo.attributes.uv.getX(vi) * 7.0);
      const gfGrM = new THREE.Mesh(gfGrGeo, pioneerGrillBandMat);
      gfGrM.position.set(ewFrontX + 0.05, gfP + 1.82, ewMidZ);
      gfGrM.rotation.y = Math.PI * 0.5;
      pDyn.add(gfGrM);
      box(pG, [0.22, 0.68, ewL], [ewFrontX, gfP + 0.34, ewMidZ], pioneerPistachioMat, { uvScale: 3.2 });

      // 8 slim rusty terracotta-red vertical pilasters dividing the 7 bays (`step_16` signature rhythm!)
      const nBaysE = 7;
      for (let b = 0; b <= nBaysE; b++) {
        const bz = ewZ0 + (b / nBaysE) * ewL;
        box(pG, [0.34, hSpan + 1.02, 0.28], [ewFrontX + 0.04, gfP + (hSpan + 1.02) * 0.5, bz], pioneerTerracottaMat);
      }
      addWallBaseAOStrip(pDyn, ewL, 0.52, [ewFrontX + 0.14, 0.15, ewMidZ], Math.PI * 0.5);
      cylinder(pG, 0.62, 0.64, 1.28, [ewX - 1.5, rfP + 1.15, ewZ1 - 4.2], bank.waterTank, 12);
      const eww = pWorld(ewX, ewMidZ);
      addOBB(eww.x, eww.z, ewW + 0.4, ewL + 0.2, pYaw, 11.6);
    }

    //     (3b) PERPENDICULAR REAR (SOUTH) 4-BAY WING (`lx = -12.4 .. +3.8`, `lz = -16.8 .. -8.2`, facing NORTH `+Z` down driveway!)
    //          **100% WALK-IN ENTERABLE** (Lobby + Marble Staircase to 2F Grilled Veranda + Honours Bangla Classroom 102!)
    {
      const bX0 = -12.4, bX1 = 3.8, bW = bX1 - bX0, bMidX = (bX0 + bX1) * 0.5; // 16.2m wide (terminates cleanly at lx = +3.8!)
      const bRearZ = -16.8;
      const bPartZ = -10.4; // open GF/2F corridor spans lz = -10.4 .. -8.2!
      const bFrontZ = -8.2;
      const bD = bFrontZ - bRearZ; // 8.6m deep
      const bZ = (bRearZ + bFrontZ) * 0.5; // -12.5

      // Terrazzo GF Plinth & Walkable 2nd-Floor Slab (`f2P = 3.72m`)
      box(pG, [bW + 0.2, gfP, bD + 0.2], [bMidX, gfP * 0.5, bZ], graniteMat);
      box(pG, [bW, 0.04, bD], [bMidX, gfP + 0.01, bZ], mosaicFloorMat, { castShadow: false, uvScale: 3.4 });
      const gfSlabW = pWorld(bMidX, bZ + 0.4);
      addWalkableSlab(gfSlabW.x, gfSlabW.z, bW + 0.6, bD + 1.2, pYaw, gfP);

      box(pG, [bW, 0.24, bD], [bMidX, f2P - 0.12, bZ], pioneerPistachioMat);
      box(pG, [bW - 0.1, 0.04, bD - 0.1], [bMidX, f2P + 0.01, bZ], mosaicFloorMat, { castShadow: false, uvScale: 3.4 });
      const f2SlabW = pWorld(bMidX, bZ);
      addWalkableSlab(f2SlabW.x, f2SlabW.z, bW, bD, pYaw, f2P);

      // 3rd Floor, Overhanging Mossy Roof Slab, Pistachio Parapet & Terracotta Coping + Rooftop Water Tanks (`step_16`!)
      box(pG, [bW, 0.24, bD], [bMidX, f3P - 0.12, bZ], pioneerPistachioMat);
      box(pG, [bW, 3.36, bD - 2.1], [bMidX, f3P + 1.68, bZ - 1.05], pioneerPistachioMat, { uvScale: 3.0 });
      box(pG, [bW + 0.72, 0.24, bD + 0.72], [bMidX + 0.12, rfP, bZ + 0.15], pioneerMossFasciaMat, { uvScale: 3.0 });
      box(pG, [bW + 0.18, 0.96, bD + 0.18], [bMidX, rfP + 0.56, bZ], pioneerPistachioMat, { uvScale: 3.2 });
      box(pG, [bW + 0.36, 0.12, bD + 0.36], [bMidX, rfP + 1.08, bZ], pioneerTerracottaMat);
      // Small rooftop corner finials + stairhead mumty & twin Gazi tanks (`step_16` top right silhouette!)
      box(pG, [0.24, 0.52, 0.24], [bX1 - 0.08, rfP + 1.32, bFrontZ - 0.08], pioneerPistachioMat);
      box(pG, [0.24, 0.44, 0.24], [bX0 + 8.1, rfP + 1.28, bFrontZ - 0.08], pioneerPistachioMat);
      box(pG, [3.8, 2.2, 4.2], [1.4, rfP + 2.05, bZ - 1.4], pioneerPistachioMat);
      for (const txTank of [0.2, 2.4]) {
        cylinder(pG, 0.62, 0.64, 1.25, [txTank, rfP + 3.78, bZ - 1.4], bank.waterTank, 12);
      }

      // Solid Rear Wall (`bRearZ = -16.8`, visible from south green lawn `step_26` & `step_32` with pale pistachio plaster & windows on ALL 3 floors!)
      box(pG, [bW, hSpan, 0.32], [bMidX, gfP + hSpan * 0.5, bRearZ], pioneerPistachioMat, { uvScale: 3.2 });
      for (const fyR of [gfP, f2P, f3P]) {
        box(pG, [bW + 0.3, 0.20, 0.45], [bMidX, fyR, bRearZ - 0.06], pioneerTerracottaMat);
        for (const wxR of [-9.4, -5.4, -1.2, 1.8]) {
          addLocalGrilledWindow(pG, wxR, fyR + 1.62, bRearZ - 0.18, 1.52, 1.25, Math.PI, false);
        }
      }
      const rwPos = pWorld(bMidX, bRearZ);
      addOBB(rwPos.x, rwPos.z, bW + 0.2, 0.42, pYaw, 11.5);

      // Right (West) End Wall (`lx = +3.8`, clean pistachio corner with terracotta pilasters & side windows) + Left junction wall
      box(pG, [0.32, hSpan, bD], [bX1, gfP + hSpan * 0.5, bZ], pioneerPistachioMat, { uvScale: 2.8 });
      box(pG, [0.36, hSpan + 1.0, 0.34], [bX1, gfP + (hSpan + 1.0) * 0.5, bFrontZ], pioneerTerracottaMat);
      box(pG, [0.36, hSpan + 1.0, 0.34], [bX1, gfP + (hSpan + 1.0) * 0.5, bRearZ], pioneerTerracottaMat);
      for (const fyS of [gfP, f2P, f3P]) {
        addLocalGrilledWindow(pG, bX1 + 0.06, fyS + 1.65, bZ - 1.2, 1.65, 1.28, Math.PI * 0.5, false);
      }
      cylinder(pG, 0.055, 0.055, hSpan, [bX1 + 0.16, gfP + hSpan * 0.5, bFrontZ - 0.45], pvcPipeMat, 8);
      const rwEnd = pWorld(bX1, bZ);
      addOBB(rwEnd.x, rwEnd.z, 0.42, bD, pYaw, 11.5);

      // GF & 2F Corridor Partition Wall (`bPartZ = -10.4`) with Open Lobby (`lx = -2.4..+3.5`) & Double-Leaf Room 102 Door (`lx = -6.8`)!
      for (const fy of [gfP, f2P]) {
        for (const [x0, x1] of [[-11.3, -8.0], [-5.6, -2.4]]) {
          const segW = x1 - x0, mx = (x0 + x1) * 0.5;
          box(pG, [segW, 3.16, 0.26], [mx, fy + 1.58, bPartZ], pioneerInteriorWallMat, { uvScale: 2.6 });
          box(pG, [segW, 1.02, 0.28], [mx, fy + 0.51, bPartZ], classDadoMat, { castShadow: false });
          box(pG, [segW, 0.05, 0.30], [mx, fy + 1.03, bPartZ], pioneerTerracottaMat, { castShadow: false });
          addLocalGrilledWindow(pG, mx, fy + 1.68, bPartZ + 0.14, Math.min(1.75, segW - 0.8), 1.32, 0, true);
          if (fy === gfP) {
            const pwSeg = pWorld(mx, bPartZ);
            addOBB(pwSeg.x, pwSeg.z, segW, 0.34, pYaw, f2P);
          }
        }
        // Room 102 doorway lintel & hinged double-leaf teak doors (`lx = -6.8`)
        const dxDoor = -6.8;
        box(pG, [2.4, 0.80, 0.28], [dxDoor, fy + 2.76, bPartZ], pioneerInteriorWallMat);
        box(pG, [0.10, 2.36, 0.32], [dxDoor - 1.15, fy + 1.18, bPartZ], teakWoodMat);
        box(pG, [0.10, 2.36, 0.32], [dxDoor + 1.15, fy + 1.18, bPartZ], teakWoodMat);
        if (fy === gfP) {
          const dMidW = pWorld(dxDoor, bPartZ);
          const closedDoorOBB = { cx: dMidW.x, cz: dMidW.z, hx: 1.12, hz: 0.16, cos: pCos, sin: pSin, minH: gfP - 0.1, maxH: f2P };
          for (const leafSide of [-1, 1]) {
            const dPivW = pWorld(dxDoor + leafSide * 1.10, bPartZ);
            const dPiv = new THREE.Group();
            dPiv.position.set(dPivW.x, fy, dPivW.z);
            const closedA = pYaw;
            const openA = pYaw - leafSide * 1.65;
            dPiv.rotation.y = openA;
            box(dPiv, [1.08, 2.30, 0.06], [-leafSide * 0.54, 1.15, 0], teakWoodMat);
            box(dPiv, [0.12, 0.04, 0.14], [-leafSide * 0.94, 1.05, 0], bank.brass);
            dynamicG.add(dPiv);
            interactiveDoors.push({
              groupId: 'pioneer_room102_door',
              pivot: dPiv, x: dMidW.x, z: dMidW.z,
              open: true, baseAngle: closedA, openAngle: openA, angle: openA,
              label: 'বাংলা কক্ষ ১০২-এর দরজা',
              closedOBB: leafSide === -1 ? closedDoorOBB : null,
            });
          }
        }
      }

      // Front Facade (`bFrontZ = -8.2`): 4 Real-Photo Bays with Terracotta Pilasters, Pistachio Balustrades, Mossy Slab Fascias & Closely-Spaced Vertical Iron Grilles!
      const rearBayCols = [-11.4, -7.6, -3.8, 0.0, 3.8];
      for (const [ci, bx] of rearBayCols.entries()) {
        box(pG, [0.30, hSpan + 1.0, 0.34], [bx, gfP + (hSpan + 1.0) * 0.5, bFrontZ], pioneerTerracottaMat);
        if (bx > -11.0 && bx < 3.6) {
          const cp = pWorld(bx, bFrontZ);
          addOBB(cp.x, cp.z, 0.38, 0.38, pYaw, 8.0);
        }
        if (ci < rearBayCols.length - 1) {
          const midX = (bx + rearBayCols[ci + 1]) * 0.5;
          const spanW = rearBayCols[ci + 1] - bx;
          for (const fy of [f2P, f3P]) {
            box(pG, [spanW - 0.18, 1.12, 0.20], [midX, fy + 0.56, bFrontZ], pioneerPistachioMat, { uvScale: 2.8 });
            box(pG, [spanW + 0.08, 0.22, 0.44], [midX, fy - 0.07, bFrontZ + 0.12], pioneerMossFasciaMat);
            box(pG, [spanW + 0.08, 0.10, 0.48], [midX, fy - 0.18, bFrontZ + 0.14], pioneerTerracottaMat);
            if (fy === f2P) {
              // Real 3D dark iron bars on walkable 2nd-floor veranda so looking OUT works smoothly!
              for (let gx = -spanW * 0.42; gx <= spanW * 0.43; gx += 0.24) {
                box(pG, [0.022, 2.02, 0.022], [midX + gx, fy + 2.12, bFrontZ], ironFenceMat);
              }
              const railP = pWorld(midX, bFrontZ);
              addOBB(railP.x, railP.z, spanW - 0.2, 0.26, pYaw, f2P + 2.4, f2P - 0.15);
            } else {
              const g3 = new THREE.Mesh(new THREE.PlaneGeometry(spanW - 0.24, 2.02), pioneerGrillBandMat);
              g3.position.set(midX, fy + 2.12, bFrontZ + 0.05);
              pDyn.add(g3);
            }
          }
          // Ground-floor louvered ventilation slits beneath terracotta lintel (`step_16`!)
          box(pG, [spanW - 0.24, 0.62, 0.14], [midX, gfP + 2.72, bFrontZ - 0.04], pioneerPistachioMat);
          for (const sy of [2.56, 2.72, 2.88]) {
            box(pG, [spanW - 1.1, 0.045, 0.18], [midX, gfP + sy, bFrontZ - 0.02], ironFenceMat);
          }
        }
      }
      // Signature Deep-Red College Signboard/Banner across GF front lintel (`step_80_shot_2` & `step_71_shot_1`!)
      addSignBox(pDyn, bank, {
        title: 'ভর্তি ও ফরম পূরণ আবেদন কেন্দ্র · সরকারি পাইওনিয়ার মহিলা কলেজ',
        subtitle: 'উচ্চ মাধ্যমিক, ডিগ্রি ও অনার্স শাখা · খুলনা',
        bg: '#8b1a1a', fg: '#fef08a', accent: '#ffffff', width: 640, height: 112, align: 'center',
      }, [-3.8, gfP + 2.68, bFrontZ + 0.18], 0, 6.8, 0.68);
      // Dark-green glass wall notice cabinet on far-right GF pier (`step_16`!) + pasted white notices
      box(pG, [1.02, 0.84, 0.14], [2.45, gfP + 1.38, bFrontZ + 0.06], gateGreenMat);
      box(pG, [0.24, 0.32, 0.02], [2.22, gfP + 1.40, bFrontZ + 0.14], bank.crispWhite);
      box(pG, [0.24, 0.32, 0.02], [2.62, gfP + 1.38, bFrontZ + 0.14], bank.crispWhite);
      addWallBaseAOStrip(pDyn, bW, 0.42, [bMidX, 0.16, bFrontZ + 0.19], 0);
      // Raised white-tiled low sitting bench ledge along GF rear wing base (`step_71_shot_1` bottom-left!)
      box(pG, [4.6, 0.42, 0.72], [0.8, 0.36, bFrontZ + 0.56], pioneerWhiteTileMat);
      const ledgeSeatW = pWorld(0.8, bFrontZ + 0.62);
      seats.push({ seatX: ledgeSeatW.x, seatZ: ledgeSeatW.z, seatY: 0.58, yaw: pYaw, fy: 0.16, label: 'একাডেমিক ভবন সিঁড়ি বেদি', shopServiceId: null });

      // Sleek tall flagpole on right front edge (`step_16` & `step_71_shot_1`!) flying seamless official 10:6 Bangladesh National Flag!
      {
        const flX = 1.95, flZ = bFrontZ + 0.72;
        cylinder(pG, 0.032, 0.044, 7.6, [flX, 4.18, flZ], bank.stainlessChrome, 10);
        const finial = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), bank.brass);
        finial.position.set(flX, 8.00, flZ);
        pG.add(finial);
        const flagW = pWorld(flX, flZ);
        addCircle(flagW.x, flagW.z, 0.25, 8.0);
        const flagRoot = new THREE.Group();
        flagRoot.position.set(flagW.x, 7.45, flagW.z);
        flagRoot.rotation.y = pYaw + 0.45;
        liveG.add(flagRoot);
        const fCan = document.createElement('canvas');
        fCan.width = 512; fCan.height = 307;
        const fCtx = fCan.getContext('2d');
        fCtx.fillStyle = '#006a4e'; fCtx.fillRect(0, 0, 512, 307);
        fCtx.fillStyle = '#f42a41';
        fCtx.beginPath(); fCtx.arc(512 * 0.45, 307 * 0.5, 512 * 0.20, 0, Math.PI * 2); fCtx.fill();
        const bdFlagTex = new THREE.CanvasTexture(fCan);
        bdFlagTex.colorSpace = THREE.SRGBColorSpace;
        const bdFlagMat = new THREE.MeshStandardMaterial({ map: bdFlagTex, roughness: 0.72, side: THREE.DoubleSide });
        const nSeg = 7, segW = 1.44 / nSeg;
        for (let fs = 0; fs < nSeg; fs++) {
          const strip = new THREE.Group();
          strip.position.set(fs * segW, 0, 0);
          const geoS = new THREE.PlaneGeometry(segW + 0.004, 0.86);
          const u0 = fs / nSeg, u1 = (fs + 1) / nSeg;
          const uvA = geoS.attributes.uv;
          uvA.setXY(0, u0, 1); uvA.setXY(1, u1, 1); uvA.setXY(2, u0, 0); uvA.setXY(3, u1, 0);
          const cloth = new THREE.Mesh(geoS, bdFlagMat);
          cloth.position.x = segW * 0.5;
          strip.add(cloth);
          flagRoot.add(strip);
          flagStrips.push({ strip, idx: fs });
        }
      }

      // Walkable Marble Staircase (`lx = +1.5`, `lz = -10.4` -> `-16.0`, climbing GF `0.36m` -> 2F `3.72m`!)
      for (let st = 0; st < 14; st++) {
        const t = st / 13;
        const sz = -10.4 - t * 5.6;
        const sy = gfP + (st + 0.5) * ((f2P - gfP) / 14);
        box(pG, [2.1, 0.24, 0.46], [1.5, sy - 0.12, sz], bank.marbleWhite);
        box(pG, [2.1, 0.025, 0.06], [1.5, sy + 0.005, sz + 0.20], graniteMat);
      }
      rodBetween(pG, [0.48, gfP + 0.90, -10.4], [0.48, f2P + 0.90, -16.0], 0.036, bank.stainlessChrome, 6);
      rodBetween(pG, [2.52, gfP + 0.90, -10.4], [2.52, f2P + 0.90, -16.0], 0.036, bank.stainlessChrome, 6);
      stairRamps.push({
        local: true, cx: px, cz: pz, cos: pCos, sin: pSin,
        lxMin: 0.35, lxMax: 2.65, lzStart: -10.2, lzEnd: -16.2, yStart: gfP, yEnd: f2P,
      });

      // Furnished Interior Group — HONOURS BANGLA & HUMANITIES LECTURE ROOM 102 (`lx = -11.4 .. -2.4, lz = -16.6 .. -10.4`)!
      const pHallMid = pWorld(bMidX, bZ);
      const pHallG = new THREE.Group();
      pHallG.position.set(px, 0, pz);
      pHallG.rotation.y = pYaw;
      root.add(pHallG);
      interiorGroups.push({ group: pHallG, cx: pHallMid.x, cz: pHallMid.z, maxDistSq: 92 * 92 });
      const pHallStatic = new THREE.Group();
      pHallG.add(pHallStatic);

      const room102LampMat = new THREE.MeshStandardMaterial({
        color: 0xffffff, emissive: 0xfff8e7, emissiveIntensity: 0.92, roughness: 0.2,
      });
      classroom102LampMats.push(room102LampMat);
      for (const fx of [-6.9, -0.8]) {
        addSpinningFan(fx, gfP + 3.12, -9.2, pHallG);
        const rmFan = addSpinningFan(fx, gfP + 3.12, -13.4, pHallG);
        addSpinningFan(fx, f2P + 3.12, -9.2, pHallG);
        if (fx === -6.9 && rmFan) classroom102Fans.push(rmFan);
        box(pHallStatic, [1.4, 0.042, 0.14], [fx, gfP + 3.14, -13.2], fx === -6.9 ? room102LampMat : bank.lampGlow, { castShadow: false });
      }
      // Classroom 102 Wall Switchboard right inside doorway (`[E]` toggles Room 102 fan & LED tube lights!)
      box(pHallStatic, [0.22, 0.28, 0.04], [-5.42, gfP + 1.38, bPartZ - 0.16], bank.modernWhite);
      box(pHallStatic, [0.05, 0.05, 0.05], [-5.46, gfP + 1.42, bPartZ - 0.18], gateCrimsonMat);
      box(pHallStatic, [0.05, 0.05, 0.05], [-5.38, gfP + 1.42, bPartZ - 0.18], bank.acpBlue);
      cylinder(pHallStatic, 0.014, 0.014, 1.66, [-5.42, gfP + 2.34, bPartZ - 0.16], bank.modernWhite, 6);
      const swW = pWorld(-5.42, bPartZ - 0.65);
      registerServiceStation({
        id: 'pioneer_room102_switch', x: swW.x, z: swW.z, y: gfP, radius: 1.15,
        items: [{
          label: 'কক্ষ ১০২-এর ফ্যান ও লাইট সুইচ',
          price: 0, heal: 0, variant: null, toggleRoom102: true,
          prompt: '[E] কক্ষ ১০২-এর সিলিং ফ্যান ও টিউব লাইট চালু/বন্ধ করুন',
          toast: '💡 কক্ষ ১০২-এর ফ্যান ও লাইট সুইচ টগল করা হয়েছে!',
        }],
      });

      // Textured cream plaster ceiling, rear wall, East/West partitions, RCC structural ceiling beams & corner column!
      box(pHallStatic, [bW - 0.2, 0.04, 6.2], [bMidX, f2P - 0.25, -13.5], pioneerCeilingMat, { castShadow: false, uvScale: 4.0 });
      box(pHallStatic, [bW - 0.2, 3.16, 0.05], [bMidX, gfP + 1.58, bRearZ + 0.20], pioneerInteriorWallMat, { castShadow: false, uvScale: 3.6 });
      for (const wxDiv of [-11.35, -2.35]) {
        box(pHallStatic, [0.14, 3.16, 6.2], [wxDiv, gfP + 1.58, -13.5], pioneerInteriorWallMat, { castShadow: false, uvScale: 2.6 });
        box(pHallStatic, [0.18, 1.10, 6.2], [wxDiv, gfP + 0.55, -13.5], classDadoMat, { castShadow: false });
        box(pHallStatic, [0.20, 0.05, 6.2], [wxDiv, gfP + 1.11, -13.5], pioneerTerracottaMat, { castShadow: false });
      }
      box(pHallStatic, [0.34, 3.18, 0.34], [-11.20, gfP + 1.59, bRearZ + 0.24], pioneerInteriorWallMat, { castShadow: false });
      box(pHallStatic, [0.36, 1.10, 0.36], [-11.20, gfP + 0.55, bRearZ + 0.24], classDadoMat, { castShadow: false });
      for (const bmX of [-9.6, -6.9, -4.1]) {
        box(pHallStatic, [0.24, 0.22, 6.2], [bmX, f2P - 0.36, -13.5], pioneerCeilingMat, { castShadow: false });
      }
      box(pHallStatic, [9.0, 0.07, 0.07], [-6.85, f2P - 0.30, bRearZ + 0.25], pioneerTerracottaMat, { castShadow: false });
      box(pHallStatic, [1.62, 0.05, 0.09], [-6.85, gfP + 3.12, bRearZ + 0.46], bank.modernWhite, { castShadow: false });
      box(pHallStatic, [1.54, 0.034, 0.06], [-6.85, gfP + 3.08, bRearZ + 0.48], room102LampMat, { castShadow: false });
      const sunPatchMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.16, depthWrite: false });
      for (const spX of [-9.9, -3.8]) {
        const sp = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 2.05), sunPatchMat);
        sp.rotation.x = -Math.PI * 0.5; sp.position.set(spX, gfP + 0.036, bRearZ + 1.65);
        pHallStatic.add(sp);
      }

      // Room 102 Chalkboard, Analog Clock, Rear Grilled Windows, Literary Charts, Bangladesh Map & Teak Book Almira!
      const pBoardMat = new THREE.MeshStandardMaterial({ map: makePioneerBanglaChalkboardTex(), roughness: 0.84 });
      const litPoster0Mat = new THREE.MeshStandardMaterial({ map: makeBanglaLiteraryPosterTex(0), roughness: 0.55 });
      const litPoster1Mat = new THREE.MeshStandardMaterial({ map: makeBanglaLiteraryPosterTex(1), roughness: 0.55 });
      const bdMapMat = new THREE.MeshStandardMaterial({ map: makeBangladeshMapPosterTex(), roughness: 0.52 });
      box(pHallStatic, [9.0, 1.10, 0.06], [-6.85, gfP + 0.55, bRearZ + 0.23], classDadoMat);
      box(pHallStatic, [9.0, 0.05, 0.08], [-6.85, gfP + 1.11, bRearZ + 0.24], pioneerTerracottaMat);
      box(pHallStatic, [3.8, 0.15, 1.45], [-6.85, gfP + 0.075, bRearZ + 1.08], lightWoodMat);
      const pBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 1.48), pBoardMat);
      pBoard.position.set(-6.85, gfP + 1.88, bRearZ + 0.27); pHallStatic.add(pBoard);
      box(pHallStatic, [3.92, 0.045, 0.10], [-6.85, gfP + 1.11, bRearZ + 0.31], teakWoodMat);
      box(pHallStatic, [0.16, 0.042, 0.06], [-6.15, gfP + 1.14, bRearZ + 0.32], gateCrimsonMat);
      box(pHallStatic, [0.12, 0.055, 0.065], [-7.75, gfP + 1.14, bRearZ + 0.32], bank.acpYellow);
      const roomClock = new THREE.Mesh(new THREE.CircleGeometry(0.19, 20), clockFaceMat);
      roomClock.position.set(-6.85, gfP + 2.82, bRearZ + 0.27); pHallStatic.add(roomClock);
      addLocalGrilledWindow(pHallStatic, -9.95, gfP + 1.84, bRearZ + 0.24, 1.38, 1.24, 0, true);
      addLocalGrilledWindow(pHallStatic, -3.75, gfP + 1.84, bRearZ + 0.24, 1.38, 1.24, 0, true);
      const posterL = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.78), litPoster0Mat);
      posterL.position.set(-9.02, gfP + 1.92, bRearZ + 0.27); pHallStatic.add(posterL);
      const posterR = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.78), litPoster1Mat);
      posterR.position.set(-4.68, gfP + 1.92, bRearZ + 0.27); pHallStatic.add(posterR);
      const bdMapM = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.06), bdMapMat);
      bdMapM.position.set(-11.24, gfP + 1.90, -14.2); bdMapM.rotation.y = Math.PI * 0.5; pHallStatic.add(bdMapM);
      // Hollow Glass-Fronted Departmental Book Almira on right wall of Room 102 (books clearly visible through glass!)
      {
        const axA = -2.85, azA = bRearZ + 0.62;
        box(pHallStatic, [0.90, 2.02, 0.05], [axA, gfP + 1.01, azA - 0.19], teakWoodMat); // back
        box(pHallStatic, [0.05, 2.02, 0.44], [axA - 0.43, gfP + 1.01, azA], teakWoodMat); // left
        box(pHallStatic, [0.05, 2.02, 0.44], [axA + 0.43, gfP + 1.01, azA], teakWoodMat); // right
        box(pHallStatic, [0.90, 0.06, 0.46], [axA, gfP + 2.01, azA], teakWoodMat);        // top
        box(pHallStatic, [0.90, 0.40, 0.44], [axA, gfP + 0.20, azA], teakWoodMat);        // base plinth
        const bookCols = [gateCrimsonMat, bank.acpBlue, bank.acpEmerald, bank.acpYellow, porticoBrickMat];
        for (let sh = 0; sh < 4; sh++) {
          const sy = gfP + 0.48 + sh * 0.37;
          box(pHallStatic, [0.80, 0.03, 0.38], [axA, sy, azA], lightWoodMat);
          for (let bk = 0; bk < 8; bk++) {
            const bh = 0.21 + ((bk + sh) % 3) * 0.032;
            box(pHallStatic, [0.055, bh, 0.22], [axA - 0.30 + bk * 0.084, sy + bh * 0.5 + 0.015, azA + 0.04], bookCols[(bk + sh * 2) % bookCols.length]);
          }
        }
        const almGlass = new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, roughness: 0.12, transparent: true, opacity: 0.16, depthWrite: false });
        box(pHallStatic, [0.80, 1.56, 0.014], [axA, gfP + 1.18, azA + 0.21], almGlass, { castShadow: false });
      }
      // Teacher's podium desk & student wooden benches + 3 untouched seated MPFB2 students!
      box(pHallStatic, [1.40, 0.74, 0.74], [-6.85, gfP + 0.52, bRearZ + 1.24], teakWoodMat);
      box(pHallStatic, [1.45, 0.04, 0.78], [-6.85, gfP + 0.90, bRearZ + 1.24], mosqueDomeMat);
      box(pHallStatic, [0.34, 0.03, 0.24], [-6.68, gfP + 0.93, bRearZ + 1.26], bank.crispWhite);
      box(pHallStatic, [0.22, 0.11, 0.16], [-7.18, gfP + 0.96, bRearZ + 1.18], bank.acpBlue);
      for (let r = 0; r < 2; r++) {
        const rz = -14.2 + r * 1.75;
        for (const bxD of [-8.85, -4.85]) {
          box(pHallStatic, [1.95, 0.042, 0.40], [bxD, gfP + 0.73, rz], lightWoodMat);
          box(pHallStatic, [1.95, 0.04, 0.30], [bxD, gfP + 0.43, rz + 0.64], lightWoodMat);
          box(pHallStatic, [1.95, 0.19, 0.035], [bxD, gfP + 0.68, rz + 0.78], teakWoodMat);
          for (const sxL of [-0.85, 0.85]) {
            box(pHallStatic, [0.04, 0.73, 0.04], [bxD + sxL, gfP + 0.365, rz], benchSteelMat);
            box(pHallStatic, [0.04, 0.74, 0.04], [bxD + sxL, gfP + 0.37, rz + 0.74], benchSteelMat);
          }
          box(pHallStatic, [0.26, 0.032, 0.20], [bxD - 0.40, gfP + 0.77, rz], bank.crispWhite);
          box(pHallStatic, [0.21, 0.042, 0.17], [bxD + 0.44, gfP + 0.775, rz - 0.03], bank.acpEmerald);
        }
      }
      buildPioneerFemaleFigure({ lx: -8.55, ly: gfP + 0.19, lz: -14.2 + 0.58, rotY: Math.PI, style: 'student', seated: true, parentG: pHallG });
      buildPioneerFemaleFigure({ lx: -5.15, ly: gfP + 0.19, lz: -14.2 + 0.58, rotY: Math.PI, style: 'student', seated: true, parentG: pHallG });
      buildPioneerFemaleFigure({ lx: -9.05, ly: gfP + 0.19, lz: -12.45 + 0.58, rotY: Math.PI + 0.05, style: 'student', seated: true, parentG: pHallG });
      addSignBox(pHallStatic, bank, {
        title: 'বাংলা ও মানবিক বিভাগ · অনার্স কক্ষ ১০২',
        subtitle: "GOVT. PIONEER WOMEN'S COLLEGE, KHULNA",
        bg: '#065f46', accent: '#fde047', width: 480, height: 108, align: 'center',
      }, [-6.8, gfP + 2.58, bPartZ + 0.16], 0, 2.35, 0.46);
      // Lobby Notice Board + Fire Extinguisher
      addSimpleMenuBoard(pHallStatic, 'সরকারি পাইওনিয়ার মহিলা কলেজ · নোটিশ বোর্ড', [
        ['উচ্চ মাধ্যমিক ও অনার্স', 'সকাল ৯:০০ – দুপুর ২:১৫ (নিয়মিত ক্লাস)'],
        ['বাংলা ও মানবিক কক্ষ ১০২', 'বাম পাশের দরজা দিয়ে প্রবেশ করুন'],
        ['২য় তলার বারান্দা', 'ডান পাশের মার্বেল সিঁড়ি বেয়ে ওপরে উঠুন'],
      ], [-0.95, gfP + 1.80, bRearZ + 0.30], 0, 2.4, 1.25, '#065f46');
      cylinder(pHallStatic, 0.072, 0.072, 0.44, [-2.12, gfP + 1.32, bPartZ + 0.24], gateCrimsonMat, 10);
      mergeStaticMeshes(pHallStatic);

      const pNoticeW = pWorld(-0.95, -11.4);
      registerServiceStation({
        id: 'pioneer_college_notice', x: pNoticeW.x, z: pNoticeW.z, y: gfP, radius: 3.4,
        items: [{
          label: 'পাইওনিয়ার মহিলা কলেজ একাডেমিক নোটিশ দেখুন',
          price: 0, heal: 5, variant: null,
          prompt: '[E] পাইওনিয়ার মহিলা কলেজের ক্লাস রুটিন ও নোটিশ পড়ুন',
          toast: '🏫 সরকারি পাইওনিয়ার মহিলা কলেজ, খুলনা · কক্ষ ১০২ ঘুরে দেখুন অথবা সিঁড়ি বেয়ে ২য় তলার বারান্দা থেকে শহীদ মিনার ও ক্যাম্পাস দেখুন!',
        }],
      });
      shopZones.push({
        label: "GOVT. PIONEER WOMEN'S COLLEGE · ACADEMIC HALL",
        cx: pHallMid.x, cz: pHallMid.z, hx: 11.0, hz: 5.5, cos: pCos, sin: pSin, minY: -0.5, maxY: 9.0,
      });
    }

    // (4) ICONIC SCALLOPED CONCAVE LIGHT-BLUE & EXPOSED RED-BRICK GARDEN FENCE + TEAL ARCHED IRON GRILLE (`CIHM0ogKEICAgIDSxua1hQE`!)
    {
      const addScallopedBay = (x0, z0, x1, z1, bannerMat = null) => {
        const dx = x1 - x0, dz = z1 - z0;
        const span = Math.hypot(dx, dz);
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        const yaw = Math.atan2(dx, dz) - Math.PI * 0.5;
        const hw = (span - 0.34) * 0.5;
        // Exposed dark red-brick rectangular pier at start of bay (`step_16`!)
        box(pG, [0.36, 1.34, 0.36], [x0, 0.16 + 0.67, z0], porticoBrickMat, { uvScale: 1.5 });
        box(pG, [0.42, 0.08, 0.42], [x0, 0.16 + 1.36, z0], pioneerGreyWallMat);

        // Concave parabolic scalloped light periwinkle-blue masonry wall (1.18m high at piers, dipping cleanly to 0.38m at center!)
        const sh = new THREE.Shape();
        sh.moveTo(-hw, 0);
        sh.lineTo(hw, 0);
        sh.lineTo(hw, 1.16);
        const segs = 12;
        for (let k = segs - 1; k >= 0; k--) {
          const t = -1.0 + (k / segs) * 2.0; // +1 -> -1
          const sy = 0.36 + (t * t) * 0.80;
          sh.lineTo(t * hw, sy);
        }
        sh.closePath();
        const wGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false });
        wGeo.translate(0, 0, -0.08);
        const wMesh = new THREE.Mesh(wGeo, pioneerScallopBlueMat);
        wMesh.position.set(mx, 0.16, mz);
        wMesh.rotation.y = yaw;
        wMesh.castShadow = true; wMesh.receiveShadow = true;
        pG.add(wMesh);

        // Subtle dark weathered concrete coping rim curving over concave lip
        for (let k = 0; k < 8; k++) {
          const t0 = -1 + (k / 8) * 2, t1 = -1 + ((k + 1) / 8) * 2;
          const tm = (t0 + t1) * 0.5;
          const y0 = 0.36 + t0 * t0 * 0.80, y1 = 0.36 + t1 * t1 * 0.80;
          const segG = new THREE.Group();
          segG.position.set(mx, 0.16, mz);
          segG.rotation.y = yaw;
          rodBetween(segG, [t0 * hw, y0 + 0.02, 0], [t1 * hw, y1 + 0.02, 0], 0.042, bank.darkConcrete, 5);
          pG.add(segG);
        }

        // Teal-blue overlapping arched-loop & spiked iron fence filling concave curve flush to y = 1.44m!
        const fGeo = new THREE.PlaneGeometry(hw * 2.0, 1.12);
        const fMesh = new THREE.Mesh(fGeo, pioneerTealFenceMat);
        fMesh.position.set(mx, 0.16 + 0.90, mz);
        fMesh.rotation.y = yaw;
        pDyn.add(fMesh);

        // Optional hanging banner (`NO MASK / NO ENTRY` etc. matching `step_16`!)
        if (bannerMat) {
          const bMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.18), bannerMat);
          bMesh.position.set(mx + Math.sin(yaw) * 0.12, 0.16 + 0.72, mz + Math.cos(yaw) * 0.12);
          bMesh.rotation.y = yaw;
          pDyn.add(bMesh);
        }
      };

      const noMaskMat = new THREE.MeshStandardMaterial({ map: makeNoMaskBannerTex(0), roughness: 0.55, side: THREE.DoubleSide });
      const infoBanMat = new THREE.MeshStandardMaterial({ map: makeNoMaskBannerTex(1), roughness: 0.55, side: THREE.DoubleSide });

      // 7 scalloped bays running along the LEFT edge of the concrete entrance driveway (`lx = -1.85`, `lz = +15.0 -> -0.9`)!
      const nDriveBays = 7;
      for (let i = 0; i < nDriveBays; i++) {
        const z0 = 15.0 - (i / nDriveBays) * 15.9;
        const z1 = 15.0 - ((i + 1) / nDriveBays) * 15.9;
        const bMat = i === 3 ? noMaskMat : (i === 4 ? infoBanMat : null);
        addScallopedBay(-1.85, z0, -1.85, z1, bMat);
      }
      // Corner red-brick pier at (-1.85, -0.9) + 4 scalloped bays turning 90° EAST along `lz = -0.9` (`step_71_shot_1`!)
      for (let i = 0; i < 4; i++) {
        const x0 = -1.85 - (i / 4) * 9.35;
        const x1 = -1.85 - ((i + 1) / 4) * 9.35;
        addScallopedBay(x0, -0.9, x1, -0.9, null);
      }
      box(pG, [0.36, 1.34, 0.36], [-11.2, 0.16 + 0.67, -0.9], porticoBrickMat, { uvScale: 1.5 });
      box(pG, [0.42, 0.08, 0.42], [-11.2, 0.16 + 1.36, -0.9], pioneerGreyWallMat);
      // Solid OBBs along the scalloped garden fence
      const fOb1 = pWorld(-1.85, 7.05); addOBB(fOb1.x, fOb1.z, 0.38, 16.0, pYaw, 1.7);
      const fOb2 = pWorld(-6.52, -0.9); addOBB(fOb2.x, fOb2.z, 9.5, 0.38, pYaw, 1.7);
      // Square stepped red-brick memorial plinth perched inside south corner of fenced garden (`step_71_shot_1`!)
      box(pG, [1.55, 0.34, 1.55], [-2.85, 0.32, 0.15], pioneerTerracottaMat);
      box(pG, [1.18, 1.05, 1.18], [-2.85, 0.98, 0.15], porticoBrickMat, { uvScale: 1.4 });
      box(pG, [1.26, 0.09, 1.26], [-2.85, 1.54, 0.15], pioneerTerracottaMat);
      // Low brick garden walkway border inside garden (`step_71_shot_1`!)
      box(pG, [0.22, 0.18, 11.5], [-9.2, 0.22, 5.2], porticoBrickMat);

      // FOREGROUND ICONIC FREESTANDING DARK-GREEN NOTICE BOARD WITH SLOPED TERRACOTTA CANOPY & SILVER BALL FINIALS (`step_16` & `step_80_shot_2`!)
      {
        const nbG = new THREE.Group();
        nbG.position.set(-1.35, 0.16, 12.65);
        nbG.rotation.y = Math.PI * 0.5 - 0.18; // Angled invitingly toward students walking inward along driveway!
        pDyn.add(nbG);
        for (const sx of [-1.06, 1.06]) {
          // Round white concrete footing disc (`step_16` foreground bottom!)
          cylinder(nbG, 0.22, 0.24, 0.08, [sx, 0.04, 0], bank.modernWhite, 14);
          // Slim brick-red tubular steel post
          cylinder(nbG, 0.032, 0.032, 2.24, [sx, 1.16, 0], pioneerTerracottaMat, 10);
          // Gleaming silver chrome sphere finial topping each post (`step_16`!)
          const ball = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), bank.stainlessChrome);
          ball.position.set(sx, 2.33, 0);
          nbG.add(ball);
        }
        // Sloped curved terracotta-red overhanging canopy hood
        const hood = box(nbG, [2.32, 0.045, 0.56], [0, 2.18, 0.16], pioneerTerracottaMat);
        hood.rotation.x = 0.28;
        box(nbG, [2.30, 0.025, 0.52], [0, 2.14, 0.16], bank.modernWhite).rotation.x = 0.28;
        // Bottle-green wooden board + 11 pinned white printed paper A4 college notices!
        box(nbG, [2.06, 1.26, 0.06], [0, 1.46, 0], gateGreenMat);
        const nbFrontMat = new THREE.MeshStandardMaterial({ map: makePioneerFreestandingNoticeTex(), roughness: 0.58 });
        const nbFace = new THREE.Mesh(new THREE.PlaneGeometry(2.00, 1.20), nbFrontMat);
        nbFace.position.set(0, 1.46, 0.034); nbG.add(nbFace);
        const nbBack = new THREE.Mesh(new THREE.PlaneGeometry(2.00, 1.20), nbFrontMat);
        nbBack.position.set(0, 1.46, -0.034); nbBack.rotation.y = Math.PI; nbG.add(nbBack);

        const nbSvcW = pWorld(-0.4, 12.65);
        registerServiceStation({
          id: 'pioneer_front_noticeboard', x: nbSvcW.x, z: nbSvcW.z, y: 0.16, radius: 2.2,
          items: [{
            label: 'ক্যাম্পাস নোটিশ বোর্ড পড়ুন',
            price: 0, heal: 2, variant: null,
            prompt: '[E] সরকারি পাইওনিয়ার মহিলা কলেজের সাম্প্রতিক নোটিশ পড়ুন',
            toast: '📋 নোটিশ বোর্ড: একাদশ-দ্বাদশ ও অনার্স পরীক্ষার সময়সূচী, বৃত্তি বিজ্ঞপ্তি এবং ক্যাম্পাসে পরিচ্ছন্নতা বজায় রাখার নির্দেশনা।',
          }],
        });
      }
    }

    // (5) WHITE STEPPED CERAMIC-TILED SHAHEED MINAR AT INNER L-CORNER (`step_16` & `step_71_shot_1`!)
    {
      const smX = -7.2, smZ = -4.55;
      // 3 broad white-tiled stepped altar tiers with iconic dark maroon/brown expansion border stripes (`step_71_shot_1`!)
      const tiers = [[5.4, 3.6, 0.18], [4.5, 2.9, 0.36], [3.6, 2.2, 0.54]];
      for (const [tw, td, ty] of tiers) {
        box(pG, [tw, 0.18, td], [smX, 0.16 + ty - 0.09, smZ], pioneerWhiteTileMat, { uvScale: 2.0 });
        for (let sx = -tw * 0.36; sx <= tw * 0.37; sx += tw * 0.24) {
          box(pG, [0.055, 0.185, td + 0.02], [smX + sx, 0.16 + ty - 0.09, smZ], pioneerTerracottaMat, { castShadow: false });
        }
      }
      const baseTop = 0.16 + 0.54;
      // Crimson sun disc centered behind the white frames
      const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(0.92, 24), new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.55, side: THREE.DoubleSide }));
      sunDisc.position.set(smX, baseTop + 1.48, smZ - 0.32);
      pG.add(sunDisc);
      // 5 iconic white vertical framed Shaheed Minar column slabs (center bent head + flanking pairs)
      const buildSmFrame = (ox, oz, w, h, ry = 0, bent = false) => {
        const fg = new THREE.Group();
        fg.position.set(smX + ox, baseTop, smZ + oz);
        fg.rotation.y = ry;
        box(fg, [0.13, h, 0.13], [-w * 0.5, h * 0.5, 0], bank.marbleWhite);
        box(fg, [0.13, h, 0.13], [w * 0.5, h * 0.5, 0], bank.marbleWhite);
        box(fg, [w + 0.13, 0.13, 0.13], [0, h, 0], bank.marbleWhite);
        box(fg, [w + 0.06, 0.05, 0.06], [0, h * 0.5, 0], ironFenceMat);
        for (const rx of [-w * 0.25, 0, w * 0.25]) {
          box(fg, [0.032, h - 0.08, 0.032], [rx, h * 0.5, 0], ironFenceMat);
        }
        if (bent) {
          const head = new THREE.Group();
          head.position.set(0, h, 0);
          head.rotation.x = 0.52;
          box(head, [0.13, 0.85, 0.13], [-w * 0.5, 0.42, 0], bank.marbleWhite);
          box(head, [0.13, 0.85, 0.13], [w * 0.5, 0.42, 0], bank.marbleWhite);
          box(head, [w + 0.13, 0.13, 0.13], [0, 0.85, 0], bank.marbleWhite);
          for (const rx of [-w * 0.25, 0, w * 0.25]) {
            box(head, [0.032, 0.82, 0.032], [rx, 0.41, 0], ironFenceMat);
          }
          fg.add(head);
        }
        pG.add(fg);
      };
      buildSmFrame(0, 0, 0.94, 3.05, 0, true);
      buildSmFrame(-0.88, 0.08, 0.58, 2.35, 0.18, false);
      buildSmFrame(0.88, 0.08, 0.58, 2.35, -0.18, false);
      buildSmFrame(-1.52, 0.24, 0.48, 1.78, 0.34, false);
      buildSmFrame(1.52, 0.24, 0.48, 1.78, -0.34, false);
      const smW = pWorld(smX, smZ);
      addOBB(smW.x, smW.z, 3.8, 2.2, pYaw, 4.2);
      const smSeatW = pWorld(smX + 2.35, smZ);
      seats.push({ seatX: smSeatW.x, seatZ: smSeatW.z, seatY: 0.52, yaw: pYaw + Math.PI * 0.5, fy: 0.16, label: 'শহীদ মিনার সিঁড়ি বেদি', shopServiceId: null });
    }

    // (6) REAR 4-STORY PALE BLUE-GREY & TERRACOTTA-ORANGE ACADEMIC BUILDING + CENTRAL LAWN + ASHOK AVENUE (`step_26`, `step_32`, `step_59`, `step_63`, `step_80_shot_1`!)
    {
      const bgX = 12.6, bgZ = -28.4, bgW = 7.4, bgL = 21.4, bgH = 13.6;
      const bgFrontX = bgX - bgW * 0.5; // +8.9, facing EAST `-X` onto shaded concrete walkway & central green lawn!
      box(pG, [bgW, bgH, bgL], [bgX, bgH * 0.5 + 0.16, bgZ], pioneerBlueGreyWingMat, { uvScale: 3.4 });
      // Dark charcoal lower plinth (`step_80_shot_1`!)
      box(pG, [bgW + 0.12, 0.62, bgL + 0.12], [bgX, 0.46, bgZ], bank.darkConcrete);
      // Crisp terracotta-orange floor slab fascia bands + roof coping (`step_26` & `step_32`!)
      for (let fl = 0; fl < 4; fl++) {
        const fyB = 0.72 + fl * 3.22;
        box(pG, [bgW + 0.28, 0.22, bgL + 0.24], [bgX - 0.08, fyB + 3.16, bgZ], pioneerOrangeTrimMat);
        for (let b = 0; b < 6; b++) {
          const wz = bgZ - bgL * 0.5 + (b + 0.5) * (bgL / 6);
          addLocalGrilledWindow(pG, bgFrontX - 0.02, fyB + 1.56, wz, 2.05, 1.38, -Math.PI * 0.5, fl % 2 === 1);
        }
      }
      // 7 slim terracotta-orange vertical structural pilasters dividing the 6 bays
      for (let b = 0; b <= 6; b++) {
        const pzB = bgZ - bgL * 0.5 + (b / 6) * bgL;
        box(pG, [0.30, bgH + 0.35, 0.28], [bgFrontX - 0.04, bgH * 0.5 + 0.25, pzB], pioneerOrangeTrimMat);
      }
      // Signature flat cantilevered terracotta-trimmed entrance porch canopy spanning walkway (`step_26`!)
      box(pG, [3.15, 0.28, 3.85], [bgFrontX - 1.52, 3.18, bgZ + 1.2], pioneerOrangeTrimMat);
      box(pG, [2.95, 0.14, 3.65], [bgFrontX - 1.52, 3.28, bgZ + 1.2], pioneerMossFasciaMat);
      cylinder(pG, 0.06, 0.06, 3.05, [bgFrontX - 2.90, 1.66, bgZ - 0.55], pioneerOrangeTrimMat, 8);
      cylinder(pG, 0.06, 0.06, 3.05, [bgFrontX - 2.90, 1.66, bgZ + 2.95], pioneerOrangeTrimMat, 8);
      // Wall-mounted curved streetlamp hood (`step_80_shot_1`!)
      rodBetween(pG, [bgFrontX - 0.05, 4.15, bgZ + 6.4], [bgFrontX - 0.95, 4.35, bgZ + 6.4], 0.028, bank.stainlessChrome, 6);
      cylinder(pG, 0.18, 0.24, 0.10, [bgFrontX - 0.98, 4.28, bgZ + 6.4], bank.lampGlow, 10);
      addWallBaseAOStrip(pDyn, bgL, 0.52, [bgFrontX - 0.08, 0.16, bgZ], -Math.PI * 0.5);
      // Low brick-and-railing border separating walkway from central green lawn (`step_26`!)
      box(pG, [0.22, 0.42, bgL], [5.05, 0.36, bgZ], pioneerGreyWallMat);
      for (let bp = -bgL * 0.48; bp <= bgL * 0.49; bp += 3.2) {
        box(pG, [0.34, 0.68, 0.34], [5.05, 0.49, bgZ + bp], porticoBrickMat);
      }
      const bgWPos = pWorld(bgX, bgZ);
      addOBB(bgWPos.x, bgWPos.z, bgW + 0.3, bgL + 0.2, pYaw, 14.5);

      // East Perimeter Shaded Ashok-Tree Avenue & 4 Classic Red-Topped Concrete Benches (`step_63` & `step_32`!)
      for (let bzA = -20.5; bzA >= -37.0; bzA -= 3.2) {
        const aw = pWorld(-21.6, bzA);
        tripoFoliage.add(TRIPO_ASHOK_URL, aw.x, 0.14, aw.z, 9.2, bzA, { swayAmp: 0.024, maxDist: 215 });
        addCircle(aw.x, aw.z, 0.28, 9.2);
      }
      for (const bnz of [-21.8, -26.4, -31.0, -35.6]) {
        box(pG, [0.62, 0.09, 1.72], [-17.4, 0.56, bnz], pioneerTerracottaMat);
        box(pG, [0.54, 0.42, 0.16], [-17.4, 0.35, bnz - 0.66], pioneerGreyWallMat);
        box(pG, [0.54, 0.42, 0.16], [-17.4, 0.35, bnz + 0.66], pioneerGreyWallMat);
        const bw = pWorld(-17.4, bnz);
        addOBB(bw.x, bw.z, 0.68, 1.76, pYaw, 0.8);
        seats.push({ seatX: bw.x, seatZ: bw.z, seatY: 0.62, yaw: pYaw + Math.PI * 0.5, fy: 0.16, label: 'ছায়াঘেরা কংক্রিট বেঞ্চ', shopServiceId: null });
      }
      // Large central-lawn Neem/Bakul shade tree (`step_32` & `step_59`!)
      for (const [txL, tzL, thL] of [[-5.8, -26.2, 10.6], [-12.2, -33.5, 9.8], [1.6, -34.8, 9.2]]) {
        const lw = pWorld(txL, tzL);
        tripoFoliage.add(TRIPO_BAKUL_URL, lw.x, 0.14, lw.z, thL, txL, { swayAmp: 0.028, maxDist: 220 });
        addCircle(lw.x, lw.z, 0.42, thL);
      }
    }

    // (7) TOWERING ARAUCARIA (COOK PINE) AT EXACT INNER GARDEN CORNER (`step_16`!), PALMS, BOUGAINVILLEA, FALLEN PETALS & BIRDS!
    {
      // Iconic towering Araucaria (Cook Pine) inside the scalloped garden right at the inner L-corner (`step_16`!)
      const arX = -4.55, arZ = 2.65, arH = 16.8;
      cylinder(pG, 0.72, 0.80, 0.20, [arX, 0.18, arZ], bank.soilBed, 12);
      const arW = pWorld(arX, arZ);
      tripoFoliage.add(PIONEER_ARAUCARIA_URL, arW.x, 0.14, arW.z, arH, 0.38, {
        swayAmp: 0.024, castShadow: true, maxDist: 235,
      });
      addCircle(arW.x, arW.z, 0.58, arH);

      // Low feathery young palm right inside the scalloped garden (`step_16` center-left!) + arching gate palm
      for (const [fx, fz, fh, fry] of [[-5.45, 7.8, 4.1, 0.95], [-2.55, 15.6, 5.2, 0.55]]) {
        const fw = pWorld(fx, fz);
        tripoFoliage.add(PIONEER_FOXTAIL_PALM_URL, fw.x, 0.14, fw.z, fh, pYaw + fry, {
          swayAmp: 0.040, castShadow: true, maxDist: 210,
        });
      }
      // Lush Bougainvillea crowning East coaching wall & 1971 plaque coping cleanly above `"কমার্স গ্যালারী"` lettering (`junction_01`!)
      for (const [bxB, byB, bzB, bhB, brB] of [
        [-4.9, 1.96, 17.25, 1.48, 0.3], [-6.6, 2.02, 17.20, 1.62, 1.8],
        [-8.5, 1.98, 17.20, 1.58, 3.2], [-10.4, 1.94, 17.25, 1.52, 4.7],
        // Flowering garden shrubs inside the scalloped fence (`step_16` & `step_71_shot_1`!)
        [-4.2, 0.16, 11.2, 1.35, 0.7], [-6.8, 0.16, 5.2, 1.42, 2.4], [-3.8, 0.16, 0.8, 1.25, 4.1],
      ]) {
        const bw = pWorld(bxB, bzB);
        tripoFoliage.add(KHULNA_BOUGAINVILLEA_URL, bw.x, byB, bw.z, bhB, pYaw + brB, {
          swayAmp: 0.030, castShadow: false, maxDist: 195,
        });
      }
      // Small rounded shade trees between 'কলেজ অফিস' and Inner Yellow Annex (`step_80_shot_2` & `step_71_shot_1`!)
      for (const [txS, tzS, thS] of [[6.8, 5.4, 4.8], [9.4, 4.4, 5.6], [11.5, 13.8, 8.2], [16.5, 10.2, 8.8], [-4.8, -17.6, 11.2], [5.4, -15.8, 10.4]]) {
        const sw = pWorld(txS, tzS);
        tripoFoliage.add(TRIPO_BAKUL_URL, sw.x, 0.14, sw.z, thS, txS, { swayAmp: 0.026, maxDist: 220 });
      }
      // Tall Khulna Coconut Palms framing East/West skyline
      for (const [cxP, czP, chP, lx, lz] of [[-6.8, 15.8, 10.4, 0.65, -0.45], [-10.2, 15.6, 11.2, -0.55, -0.35], [14.6, 4.8, 10.6, -0.4, 0.45]]) {
        const cw = pWorld(cxP, czP);
        addCoconutPalm(cw.x, cw.z, chP, lx, lz);
      }

      // Natural organic fallen Krishnachura petals & dry leaves along gate apron & entrance driveway
      const petalMat = new THREE.MeshStandardMaterial({ color: 0xd94520, roughness: 0.82, side: THREE.DoubleSide });
      const dryLeafMat = new THREE.MeshStandardMaterial({ color: 0x7a5f32, roughness: 0.90, side: THREE.DoubleSide });
      const petalOvalGeo = new THREE.CircleGeometry(0.036, 6);
      petalOvalGeo.rotateX(-Math.PI * 0.5);
      petalOvalGeo.scale(1.45, 1, 0.62);
      const rndPet = seeded(19699);
      for (let lp = 0; lp < 52; lp++) {
        const lxP = lp < 26 ? ((rndPet() - 0.42) * 11.8) : (-1.2 + rndPet() * 4.4);
        const lzP = lp < 26 ? (wallZ + 0.45 + rndPet() * 3.85) : (-6.5 + rndPet() * 23.0);
        const lyP = lzP > wallZ ? 0.096 : 0.168;
        const pet = new THREE.Mesh(petalOvalGeo, lp % 3 !== 2 ? petalMat : dryLeafMat);
        pet.position.set(lxP, lyP, lzP);
        pet.rotation.y = rndPet() * Math.PI * 2;
        const ps = 0.68 + rndPet() * 0.78;
        pet.scale.set(ps, 1, ps);
        pG.add(pet);
      }
      // 18 Living Drifting Krishnachura Blossoms spiraling gently above the gate & SMC shed!
      for (let dp = 0; dp < 18; dp++) {
        const baseW = pWorld(-1.5 + rndPet() * 12.5, wallZ - 1.5 + rndPet() * 4.5);
        const msh = new THREE.Mesh(petalOvalGeo, dp % 4 === 0 ? dryLeafMat : petalMat);
        msh.scale.setScalar(1.05 + (dp % 3) * 0.28);
        liveG.add(msh);
        driftingPetals.push({
          mesh: msh, bx: baseW.x, bz: baseW.z,
          maxY: 4.8 + rndPet() * 2.8, speed: 0.36 + rndPet() * 0.28,
          phase: rndPet() * Math.PI * 2, amp: 0.45 + rndPet() * 0.55,
        });
      }
      // 6 Circling Tropical Sky Birds soaring above campus
      {
        const birdMat = new THREE.MeshBasicMaterial({ color: 0x1e2428, side: THREE.DoubleSide });
        const wingGeo = new THREE.PlaneGeometry(0.42, 0.14);
        const cW = pWorld(0, 6);
        for (let b = 0; b < 6; b++) {
          const bg = new THREE.Group();
          const lw = new THREE.Mesh(wingGeo, birdMat); lw.position.x = -0.20;
          const rw = new THREE.Mesh(wingGeo, birdMat); rw.position.x = 0.20;
          bg.add(lw, rw); liveG.add(bg);
          skyBirds.push({
            grp: bg, lw, rw,
            cx: cW.x + (b - 2.5) * 4.5, cz: cW.z + (b % 2) * 6.0,
            r: 14.0 + b * 3.8, y: 18.5 + b * 2.2,
            speed: 0.18 + (b % 3) * 0.045, phase: b * 1.15,
          });
        }
      }

      // Untouched existing 3D MPFB2 Pioneer Students walking along the entrance driveway & inner Shaheed Minar plaza!
      buildPioneerFemaleFigure({ lx: 1.96, ly: 0.16, lz: 14.5, rotY: 0.08, style: 'student', seated: false });
      buildPioneerFemaleFigure({ lx: 1.15, ly: 0.16, lz: 4.8, rotY: Math.PI + 0.12, style: 'student', seated: false });
      buildPioneerFemaleFigure({ lx: -2.15, ly: 0.16, lz: -4.2, rotY: 0.38, style: 'student', seated: false });
      buildPioneerFemaleFigure({ lx: -1.32, ly: 0.16, lz: -4.5, rotY: -0.45, style: 'student', seated: false });

      // Interactive Bump-Slide-Topple Coaching Standee Board along East H-pole sidewalk (unobstructed frontage!)
      const spawnCoachingStandeeProp = (id, lx, ly, lz, rotY, title, sub, bgHex) => {
        const w = pWorld(lx, lz);
        const stg = new THREE.Group();
        addSignBox(stg, bank, {
          title, subtitle: sub, bg: bgHex, fg: '#0f172a', accent: '#b91c1c', width: 220, height: 320, align: 'center',
          dayEmissive: 0.0, nightEmissive: 0.05,
        }, [0, 0.62, 0.05], 0, 0.56, 0.82);
        box(stg, [0.58, 0.88, 0.03], [0, 0.62, -0.05], ironFenceMat).rotation.x = -0.18;
        box(stg, [0.04, 1.04, 0.04], [-0.27, 0.52, 0.04], ironFenceMat);
        box(stg, [0.04, 1.04, 0.04], [0.27, 0.52, 0.04], ironFenceMat);
        registerDynamicProp({
          id, group: stg, x: w.x, y: ly, z: w.z,
          radius: 0.30, height: 1.04, mass: 0.85, toppleSpeed: 3.70,
          kind: 'standee', label: 'কোচিং স্ট্যান্ডি বোর্ড', uprightRotY: pYaw + rotY, restSideY: 0.10,
        });
      };
      spawnCoachingStandeeProp('standee_east_wall', -10.05, 0.15, wallZ + 1.32, 0.14, 'কমার্স গ্যালারী', 'ভর্তি চলছে · HSC', '#facc15');
    }

    // 3g. OPPOSITE (NORTH) SIDE OF SOUTH CENTRAL ROAD (`step_34.png`: Sky-Blue Gate + Perforated Concrete Jali Wall + Classic White Lattice Building!)
    {
      const nx = -139.5, nz = -393.5, nYaw = pYaw - Math.PI; // local +Z faces South-Southeast directly across road at Pioneer Gate!
      const nG = new THREE.Group();
      nG.position.set(nx, 0, nz);
      nG.rotation.y = nYaw;
      staticG.add(nG);
      const nD = new THREE.Group();
      nD.position.set(nx, 0, nz);
      nD.rotation.y = nYaw;
      dynamicG.add(nD);
      const nCos = Math.cos(nYaw), nSin = Math.sin(nYaw);
      const nWorld = (lx, lz) => ({ x: nx + lx * nCos + lz * nSin, z: nz - lx * nSin + lz * nCos });

      const skyGateTex = makeWeatheredSteelGateTex('#5d94b8', '#335d7a', 6103);
      const skyBlueGateMat = new THREE.MeshStandardMaterial({ map: skyGateTex, roughness: 0.46, metalness: 0.34, envMapIntensity: 0.90 });
      attachDerivedPBRMaps(skyBlueGateMat, skyGateTex, { strength: 2.0, roughBase: 0.46, normalScale: 0.56 });
      skyBlueGateMat.userData._origNormalMap = skyBlueGateMat.normalMap;
      skyBlueGateMat.userData._origRoughnessMap = skyBlueGateMat.roughnessMap;
      bank.pbrMats.push(skyBlueGateMat);

      const deepBlueGateTex = makeWeatheredSteelGateTex('#244f72', '#132d44', 6109);
      const deepBlueGateMat = new THREE.MeshStandardMaterial({ map: deepBlueGateTex, roughness: 0.46, metalness: 0.36, envMapIntensity: 0.92 });
      attachDerivedPBRMaps(deepBlueGateMat, deepBlueGateTex, { strength: 2.05, roughBase: 0.46, normalScale: 0.58 });
      deepBlueGateMat.userData._origNormalMap = deepBlueGateMat.normalMap;
      deepBlueGateMat.userData._origRoughnessMap = deepBlueGateMat.roughnessMap;
      bank.pbrMats.push(deepBlueGateMat);

      const jaliWallMat = new THREE.MeshStandardMaterial({ map: makeConcreteJaliWallTex(), roughness: 0.78 });
      const fzN = 6.2;

      // Right/East white mosaic-diamond pillars + Weathered Paneled Sky-Blue Double-Leaf Metal Gate (`step_34.png`!)
      for (const pxB of [-5.2, -1.6]) {
        box(nG, [0.68, 2.35, 0.68], [pxB, 1.18, fzN], bank.modernWhite);
        box(nG, [0.78, 0.12, 0.78], [pxB, 2.40, fzN], pioneerTerracottaMat);
      }
      const eastGateMesh = new THREE.Mesh(new THREE.BoxGeometry(2.92, 2.05, 0.08), skyBlueGateMat);
      eastGateMesh.position.set(-3.4, 1.08, fzN); eastGateMesh.castShadow = true; eastGateMesh.receiveShadow = true; nD.add(eastGateMesh);
      box(nG, [2.96, 0.08, 0.12], [-3.4, 2.10, fzN], ironFenceMat);
      box(nG, [0.06, 2.08, 0.12], [-3.4, 1.08, fzN], ironFenceMat);

      // Center Perforated Concrete Jali Wall + `কমার্স গ্যালারী` Banner on Lower Wall (`step_34.png`!)
      box(nG, [6.6, 1.02, 0.24], [1.7, 0.51, fzN], colonialCreamMat);
      box(nG, [6.6, 1.16, 0.20], [1.7, 1.60, fzN], jaliWallMat, { uvScale: 0.95 });
      addSignBox(nD, bank, {
        title: 'কমার্স গ্যালারী · একাদশ-দ্বাদশ',
        subtitle: 'করোনেশন স্কুলের বিপরীতে · 01685-665838',
        bg: '#facc15', fg: '#b91c1c', accent: '#0f172a', width: 520, height: 120, align: 'center',
      }, [1.7, 0.56, fzN + 0.15], 0, 5.8, 0.82);

      // West Concrete Vertical-Slat Fence + Photoreal Weathered Paneled Steel Double-Gate (`junction_02` right edge!)
      box(nG, [0.54, 2.28, 0.54], [5.05, 1.14, fzN], bank.modernWhite);
      box(nG, [0.64, 0.12, 0.64], [5.05, 2.32, fzN], pioneerTerracottaMat);
      const westGateMesh = new THREE.Mesh(new THREE.BoxGeometry(2.16, 1.94, 0.08), deepBlueGateMat);
      westGateMesh.position.set(6.35, 1.00, fzN); westGateMesh.castShadow = true; westGateMesh.receiveShadow = true; nD.add(westGateMesh);
      box(nG, [2.22, 0.08, 0.12], [6.35, 1.98, fzN], ironFenceMat);
      box(nG, [2.22, 0.07, 0.12], [6.35, 1.10, fzN], ironFenceMat);
      box(nG, [0.06, 1.96, 0.12], [6.35, 1.00, fzN], ironFenceMat);
      for (let sp = -0.96; sp <= 0.98; sp += 0.24) {
        cylinder(nG, 0.014, 0.014, 0.22, [6.35 + sp, 2.08, fzN], ironFenceMat, 5);
      }
      addWallBaseAOStrip(nD, 18.8, 0.44, [4.2, 0.16, fzN + 0.14], 0);
      for (let sxS = 7.6; sxS <= 13.8; sxS += 0.34) {
        box(nG, [0.16, 1.75, 0.12], [sxS, 0.92, fzN], bank.darkConcrete);
      }
      box(nG, [6.6, 0.22, 0.22], [10.7, 0.12, fzN], bank.darkConcrete);
      const nWallW = nWorld(4.2, fzN);
      addOBB(nWallW.x, nWallW.z, 19.6, 0.40, nYaw, 2.5);

      // 1-Story Tin-Roof Shuttered Shops behind West slat fence (real galvanized rolling steel shutters + brick plinth!)
      const shopShutterMat = new THREE.MeshStandardMaterial({
        map: bank.corrugatedTin.map || null, color: 0x738596, roughness: 0.50, metalness: 0.36,
      });
      box(nG, [8.4, 3.1, 6.2], [10.6, 1.55, 0.8], pioneerMintCreamMat, { uvScale: 2.5 });
      box(nG, [8.8, 0.14, 6.8], [10.6, 3.16, 0.8], pioneerRustedTinMat);
      box(nG, [7.6, 0.30, 0.85], [10.6, 0.15, 4.10], pioneerGreyWallMat);
      for (const shX of [8.2, 10.6, 13.0]) {
        box(nG, [2.15, 2.25, 0.10], [shX, 1.42, 3.92], shopShutterMat);
        box(nG, [2.25, 0.16, 0.20], [shX, 2.60, 3.96], ironFenceMat);
      }
      addSignBox(nD, bank, {
        title: 'ইলিশ ৩৮০/-', subtitle: 'তাজা মাছ ও বাজার · সাউথ সেন্ট্রাল রোড',
        bg: '#fde047', fg: '#0f172a', accent: '#b91c1c', width: 320, height: 140, align: 'center',
      }, [8.4, 3.45, fzN + 1.1], 0.18, 2.2, 0.95);

      // Poster-Plastered Concrete Electric Pole across South Central Rd (`step_32.png`!) with streetlamp arm & coiled telecom wire
      cylinder(nG, 0.11, 0.14, 8.2, [6.9, 4.1, fzN + 0.95], bank.darkConcrete, 8);
      cylinder(nG, 0.145, 0.15, 0.72, [6.9, 1.35, fzN + 0.95], bank.crispWhite, 8);
      cylinder(nG, 0.142, 0.145, 0.55, [6.9, 2.05, fzN + 0.95], bank.acpBlue, 8);
      cylinder(nG, 0.138, 0.142, 0.46, [6.9, 2.62, fzN + 0.95], bank.acpYellow, 8);
      box(nG, [0.34, 0.44, 0.24], [6.9, 3.35, fzN + 1.10], pioneerGreyWallMat);
      rodBetween(nG, [6.9, 7.65, fzN + 0.95], [6.9, 8.05, fzN + 2.35], 0.032, ironFenceMat, 6);
      box(nG, [0.22, 0.08, 0.42], [6.9, 8.02, fzN + 2.38], bank.lampGlow, { castShadow: false });
      const nPoleW = nWorld(6.9, fzN + 0.95);
      addCircle(nPoleW.x, nPoleW.z, 0.22, 8.2);

      // Classic 3-Story Weathered White Khulna Residential/Institutional Building with Ornate Lattice Balcony Railings (`step_34.png`!)
      box(nG, [13.6, 9.6, 8.6], [-0.4, 4.8, -1.8], pioneerMintCreamMat, { uvScale: 3.2 });
      // Corner terracotta pilasters + recessed upper-floor grilled teak windows, balcony doors & porch bulbs (zero blank wall!)
      for (const pxPil of [-7.12, -2.6, 1.8, 6.32]) {
        box(nG, [0.34, 9.6, 0.26], [pxPil, 4.8, 2.56], pioneerTerracottaMat);
      }
      for (const fyN of [3.2, 6.4, 9.6]) {
        box(nG, [14.0, 0.24, 2.25], [-0.4, fyN, 2.8], pioneerTerracottaMat);
        if (fyN < 9.0) {
          box(nG, [13.6, 0.88, 0.16], [-0.4, fyN + 0.48, 3.82], jaliWallMat, { uvScale: 0.95 });
          box(nG, [13.7, 0.08, 0.22], [-0.4, fyN + 0.94, 3.82], pioneerTerracottaMat);
          for (const wxN of [-4.85, 4.05]) {
            addLocalGrilledWindow(nG, wxN, fyN + 1.65, 2.52, 1.65, 1.28, 0, fyN < 4.0);
          }
          // Recessed wooden veranda door at center bay + warm veranda ceiling bulb
          box(nG, [1.18, 2.15, 0.14], [-0.4, fyN + 1.08, 2.50], teakWoodMat);
          box(nG, [0.96, 1.98, 0.08], [-0.4, fyN + 1.08, 2.55], bank.glassClearTint, { castShadow: false });
          cylinder(nG, 0.07, 0.07, 0.10, [-0.4, fyN + 2.95, 3.15], bank.lampGlow, 8);
        }
      }
      // Split AC outdoor unit mounted cleanly on plaster beside the right window + vertical PVC rainwater downspout + rooftop water tank!
      addSplitAcUnit(nG, bank, [5.52, 5.15, 2.66], 0);
      cylinder(nG, 0.055, 0.055, 9.4, [6.45, 4.8, 2.62], pvcPipeMat, 8);
      box(nG, [13.8, 0.42, 8.8], [-0.4, 9.85, -1.8], pioneerTerracottaMat);
      cylinder(nG, 0.64, 0.66, 1.32, [-4.2, 10.65, -1.6], bank.waterTank, 12);
      addWallBaseAOStrip(nD, 6.6, 0.42, [1.7, 0.04, fzN + 0.135], 0);
      addWallBaseAOStrip(nD, 8.4, 0.44, [10.6, 0.16, 3.98], 0);
      const nBldW = nWorld(-0.4, -1.2);
      addOBB(nBldW.x, nBldW.z, 14.0, 9.8, nYaw, 10.2);
    }

    // =========================================================================
    // 3h. PIONEER WOMEN'S COLLEGE HIGH / ULTRA-4K EXCLUSIVE SHOWCASE LAYER
    //     100% OFF on `Low Smooth` (0 triangles, 0 dynamic lights, 0 CPU on laptop!)
    //     100% ON on `High` & `Ultra 4K` for dedicated-GPU / 4K showcase quality!
    // =========================================================================
    {
      const pHD = new THREE.Group();
      pHD.position.set(px, 0, pz);
      pHD.rotation.y = pYaw;
      highDetailG.add(pHD);
      const pHDStatic = new THREE.Group();
      pHD.add(pHDStatic);

      // (1) 8 Real-Time Dynamic Pioneer Campus PBR PointLights (`ultraLightsG` — warm architectural night cinema!)
      for (const [lxL, lyL, lzL, colL, distL, dayI, nightI] of [
        [0.0,   3.55, wallZ + 0.40, 0xffd28a, 20.5, 0.0, 12.2], // Dark-Teal Granite Portal Gate & 3D Gold Bangla Title
        [8.6,   3.05, wallZ + 1.60, 0xfff1d6, 15.5, 0.0,  7.8], // SMC "জয়া" Waiting Shed & Royal-Blue Notice Cabinet
        [-4.6,  1.65, wallZ + 1.10, 0xffcf80, 12.5, 0.0,  6.8], // 1971 Genocide Memorial Plaque Architectural Uplight
        [2.2,   3.45, 11.4,         0xffd896, 18.0, 0.0,  9.2], // College Office (`কলেজ অফিস`) & Front Entrance Driveway
        [-6.8,  2.65, -2.2,         0xffd696, 21.5, 0.0, 10.6], // Inner Courtyard & White Marble Shaheed Minar Uplight
        [-6.2,  4.20, -7.2,         0xffeec8, 22.0, 0.0, 10.2], // 3F Pistachio L-Wing Veranda & Walk-in Lobby Glow
        [7.6,   3.40, -3.5,         0xffd996, 18.0, 0.0,  8.4], // Yellow Science Annex & Curved Half-Oval Flower Bed
        [6.8,   3.85, -27.2,        0xffd288, 22.0, 0.0,  9.8], // Rear 4F Blue-Grey Wing Cantilevered Porch & Ashok Lawn
      ]) {
        const wL = pWorld(lxL, lzL);
        const pt = new THREE.PointLight(colL, dayI, distL, 2.0);
        pt.position.set(wL.x, lyL, wL.z);
        pt.castShadow = false;
        ultraLightsG.add(pt);
        ultraPointLights.push({ light: pt, day: dayI, night: nightI });
      }

      // (2) Dark-Teal Granite Portal Gate 4K Finishing: brushed-brass plinth/capital trims, hinge bolts, dome CCTV & drip flashing!
      for (const side of [-1, 1]) {
        // Brushed-brass architectural base plinth collar & capital reveal ring wrapping both granite gate piers
        box(pHDStatic, [1.00, 0.065, 0.94], [side * 3.22, 0.13, wallZ], bank.brass, { castShadow: false });
        box(pHDStatic, [0.98, 0.045, 0.92], [side * 3.22, 3.55, wallZ], bank.brass, { castShadow: false });
        // Stainless-steel heavy bolt-head caps on the 3 barrel hinge brackets
        for (const hy of [0.46, 1.52, 2.58]) {
          cylinder(pHDStatic, 0.022, 0.022, 0.04, [side * 2.74, hy + 0.08, wallZ + 0.04], bank.stainlessChrome, 6);
        }
      }
      // Waterproof white/dark dome CCTV security camera tucked cleanly beneath the right granite portal soffit
      cylinder(pHDStatic, 0.075, 0.082, 0.06, [2.42, 3.56, wallZ - 0.18], bank.modernWhite, 10);
      const pCamDome = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 6, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), bank.steelDark);
      pCamDome.position.set(2.42, 3.53, wallZ - 0.18); pHDStatic.add(pCamDome);
      // Dark anodized aluminum drip-edge flashing along the cambered lintel overhang eaves
      box(pHDStatic, [7.94, 0.04, 0.08], [0, 3.63, wallZ + 0.48], bank.steelDark, { castShadow: false });
      box(pHDStatic, [7.94, 0.04, 0.08], [0, 3.63, wallZ - 0.48], bank.steelDark, { castShadow: false });

      // (3) 3D Terracotta & Orange Cornice Dentil Blocks under 3F Pistachio L-Wing & 4F Blue-Grey Rear Wing Rooflines!
      for (let dz = -9.2; dz <= 14.8; dz += 1.18) {
        box(pHDStatic, [0.22, 0.20, 0.20], [-11.12, rfP - 0.22, dz], pioneerTerracottaMat, { castShadow: false });
      }
      for (let dx = -11.8; dx <= 3.4; dx += 1.18) {
        box(pHDStatic, [0.20, 0.20, 0.22], [dx, rfP - 0.20, -7.88], pioneerTerracottaMat, { castShadow: false });
      }
      for (let dz = -38.6; dz <= -18.2; dz += 1.20) {
        box(pHDStatic, [0.22, 0.22, 0.22], [8.76, 13.52, dz], pioneerOrangeTrimMat, { castShadow: false });
      }

      // (4) 3D Veranda Ceiling Fans & Fluorescent Tube-Light Battens visible behind 1F–3F Grilled Verandas!
      const pFanMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f5, roughness: 0.44, metalness: 0.18 });
      for (const fyP of [f2P, f3P, rfP]) {
        for (let fzP = -7.2; fzP <= 12.6; fzP += 6.6) {
          cylinder(pHDStatic, 0.020, 0.020, 0.36, [-12.25, fyP - 0.36, fzP], pFanMat, 5);
          cylinder(pHDStatic, 0.095, 0.095, 0.05, [-12.25, fyP - 0.55, fzP], pFanMat, 8);
          for (let bl = 0; bl < 3; bl++) {
            const aB = (bl * Math.PI * 2) / 3 + fzP * 0.25;
            const bm = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.014, 0.088), pFanMat);
            bm.position.set(-12.25 + Math.cos(aB) * 0.27, fyP - 0.55, fzP + Math.sin(aB) * 0.27);
            bm.rotation.y = -aB;
            pHDStatic.add(bm);
          }
          box(pHDStatic, [0.06, 0.04, 1.12], [-11.95, fyP - 0.22, fzP + 3.1], pFanMat, { castShadow: false });
        }
      }
      for (const fyR of [f2P, f3P]) {
        for (const fxR of [-9.4, -4.6, 0.2]) {
          cylinder(pHDStatic, 0.020, 0.020, 0.36, [fxR, fyR - 0.36, -9.15], pFanMat, 5);
          cylinder(pHDStatic, 0.095, 0.095, 0.05, [fxR, fyR - 0.55, -9.15], pFanMat, 8);
          box(pHDStatic, [1.10, 0.04, 0.06], [fxR + 2.2, fyR - 0.22, -8.85], pFanMat, { castShadow: false });
        }
      }

      // (5) 2F & 3F Veranda Terracotta Clay Flowerpots (`টব`) with Lush Foliage & Crimson/Pink Blossoms!
      const pPotLeafMat = new THREE.MeshStandardMaterial({ color: 0x2c6e26, roughness: 0.84 });
      const pPotBloomMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.70 });
      for (const pyV of [f2P + 1.28, f3P + 1.28]) {
        for (const pzV of [-6.4, -1.8, 2.8, 7.4, 12.0]) {
          cylinder(pHDStatic, 0.13, 0.095, 0.22, [-11.68, pyV, pzV], porticoBrickMat, 8);
          const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), pPotLeafMat);
          lf.position.set(-11.68, pyV + 0.21, pzV); pHDStatic.add(lf);
          if (Math.round(pzV) % 2 === 0) {
            const bl = new THREE.Mesh(new THREE.SphereGeometry(0.052, 5, 4), pPotBloomMat);
            bl.position.set(-11.62, pyV + 0.32, pzV + 0.04); pHDStatic.add(bl);
          }
        }
        for (const pxV of [-10.2, -5.8, -1.4, 2.2]) {
          cylinder(pHDStatic, 0.13, 0.095, 0.22, [pxV, pyV, -8.45], porticoBrickMat, 8);
          const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), pPotLeafMat);
          lf.position.set(pxV, pyV + 0.21, -8.45); pHDStatic.add(lf);
        }
      }

      // (6) Utility Micro-Craft: Stainless Pipe-Clamp Rings on Downspouts, Electrical Sub-Panels, Split-AC Units w/ L-Brackets & Rooftop Gazi Water Tanks!
      for (const [pxD, pzD, hD] of [[3.69, 7.45, 3.10], [-11.24, 14.95, 10.2], [-11.24, -9.25, 10.2], [8.80, -18.1, 13.2], [8.80, -38.6, 13.2]]) {
        if (hD > 4.0) cylinder(pHDStatic, 0.044, 0.044, hD, [pxD, hD * 0.5 + 0.18, pzD], pvcPipeMat, 8);
        for (let cy = 1.25; cy < hD; cy += 1.65) {
          cylinder(pHDStatic, 0.052, 0.052, 0.05, [pxD, cy, pzD], bank.stainlessChrome, 8);
        }
      }
      // Split-AC Outdoor Units on heavy steel L-brackets + insulated white copper tubing (College Office & Rear 4F Wing!)
      for (const [acX, acY, acZ, acRy] of [
        [3.66, 2.48, 8.95, -Math.PI * 0.5],
        [-11.30, 4.38, 11.4, Math.PI * 0.5],
        [8.74, 4.65, -24.2, -Math.PI * 0.5],
        [8.74, 7.88, -24.2, -Math.PI * 0.5],
      ]) {
        const acG = new THREE.Group();
        acG.position.set(acX, acY, acZ); acG.rotation.y = acRy;
        addSplitAcUnit(acG, bank, [0, 0, 0], 0);
        for (const sB of [-0.28, 0.28]) {
          box(acG, [0.038, 0.038, 0.38], [sB, -0.30, 0.02], bank.steelDark);
          rodBetween(acG, [sB, -0.30, 0.16], [sB, -0.56, -0.14], 0.016, bank.steelDark, 4);
        }
        rodBetween(acG, [0.34, -0.08, 0.02], [0.42, -0.44, -0.14], 0.020, bank.modernWhite, 5);
        pHDStatic.add(acG);
      }
      // Rooftop Gazi Overhead Water Tanks on 4-leg angle-iron stands + GI outlet pipe headers (3F Rear Wing & 4F Blue-Grey Wing!)
      const pGaziBlk = new THREE.MeshStandardMaterial({ color: 0x1d232a, roughness: 0.42, metalness: 0.12 });
      const pGaziBlu = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, metalness: 0.08 });
      for (const [txW, tyW, tzW, tM] of [
        [-6.5, rfP + 0.52, -13.2, pGaziBlk],
        [-4.4, rfP + 0.52, -13.2, pGaziBlu],
        [12.8, 13.86, -24.5, pGaziBlk],
        [12.8, 13.86, -26.8, pGaziBlk],
      ]) {
        for (const ox of [-0.48, 0.48]) for (const oz of [-0.48, 0.48]) {
          box(pHDStatic, [0.05, 0.82, 0.05], [txW + ox, tyW + 0.36, tzW + oz], bank.steelDark, { castShadow: false });
        }
        box(pHDStatic, [1.14, 0.06, 1.14], [txW, tyW + 0.78, tzW], bank.steelDark, { castShadow: false });
        cylinder(pHDStatic, 0.58, 0.60, 1.28, [txW, tyW + 1.44, tzW], tM, 12);
        cylinder(pHDStatic, 0.22, 0.22, 0.10, [txW, tyW + 2.12, tzW], tM, 8);
        cylinder(pHDStatic, 0.030, 0.030, 1.05, [txW + 0.64, tyW + 0.62, tzW], bank.stainlessChrome, 6);
      }

      // (7) Pioneer Shaheed Minar Ceremonial Marigold & Crimson-Rose Floral Wreath (`পুষ্পস্তবক`) + Flanking Brass Urn Lamps!
      {
        const smX = -7.2, smZ = -4.55;
        const wrG = new THREE.Group();
        wrG.position.set(smX, 0.73, smZ + 0.78);
        wrG.rotation.x = -0.34;
        const wrRingMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 });
        const wrRoseMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68 });
        const wrLeafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.80 });
        wrG.add(new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.065, 8, 20), wrLeafMat));
        for (let wi = 0; wi < 12; wi++) {
          const wa = (wi / 12) * Math.PI * 2;
          const fl = new THREE.Mesh(new THREE.SphereGeometry(0.062, 6, 5), wi % 3 === 0 ? wrRoseMat : wrRingMat);
          fl.position.set(Math.cos(wa) * 0.36, Math.sin(wa) * 0.36, 0.045);
          wrG.add(fl);
        }
        pHDStatic.add(wrG);
        for (const ux of [-2.18, 2.18]) {
          cylinder(pHDStatic, 0.12, 0.16, 0.28, [smX + ux, 0.48, smZ + 1.25], bank.brass, 10);
          const uOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bank.lampGlow);
          uOrb.position.set(smX + ux, 0.72, smZ + 1.25); pHDStatic.add(uOrb);
        }
      }

      // (8) 5 Ornamental Cast-Iron Campus Lamp Posts, Whitewashed Tree-Trunk Collars (`চুনকাম`), Storm Grates & Waste Bins!
      for (const [lpX, lpZ] of [[3.35, 14.8], [-1.95, 7.6], [-2.10, -2.5], [4.95, -18.5], [-16.6, -24.0]]) {
        cylinder(pHDStatic, 0.11, 0.15, 0.46, [lpX, 0.39, lpZ], bank.steelDark, 8);
        cylinder(pHDStatic, 0.042, 0.058, 3.25, [lpX, 2.04, lpZ], bank.steelDark, 8);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), bank.lampGlow);
        globe.position.set(lpX, 3.74, lpZ); pHDStatic.add(globe);
        cylinder(pHDStatic, 0.03, 0.22, 0.14, [lpX, 3.94, lpZ], bank.steelDark, 8);
      }
      // Whitewashed-and-terracotta-striped Bangladeshi college tree trunk collars (`চুনকাম করা গাছ`)!
      const pLimeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f0, roughness: 0.90 });
      for (const [txC, tzC, rC] of [
        [-4.55, 2.65, 0.25], [-5.8, -26.2, 0.24], [-12.2, -33.5, 0.22], [1.6, -34.8, 0.21],
        [-21.6, -20.5, 0.16], [-21.6, -26.9, 0.16], [-21.6, -33.3, 0.16],
      ]) {
        cylinder(pHDStatic, rC, rC + 0.025, 0.85, [txC, 0.58, tzC], pLimeMat, 10);
        cylinder(pHDStatic, rC + 0.008, rC + 0.012, 0.16, [txC, 0.92, tzC], pioneerTerracottaMat, 10);
      }
      // Slatted cast-iron storm drain grates & pedestal green/yellow waste bins
      const pBinGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.56 });
      const pBinCap = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.50 });
      for (const [gxP, gzP] of [[3.35, 7.6], [-1.75, 16.5], [4.65, -14.2]]) {
        box(pHDStatic, [0.54, 0.02, 0.36], [gxP, 0.168, gzP], bank.steelDark, { castShadow: false });
        for (let sl = -0.12; sl <= 0.13; sl += 0.06) {
          box(pHDStatic, [0.46, 0.022, 0.026], [gxP, 0.174, gzP + sl], bank.stainlessChrome, { castShadow: false });
        }
      }
      for (const [bxP, bzP] of [[3.25, 13.4], [3.35, 4.4], [-16.6, -28.6]]) {
        cylinder(pHDStatic, 0.030, 0.036, 0.76, [bxP, 0.54, bzP], bank.steelDark, 6);
        cylinder(pHDStatic, 0.18, 0.15, 0.52, [bxP, 0.66, bzP], pBinGreen, 10);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.185, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), pBinCap);
        cap.position.set(bxP, 0.91, bzP); pHDStatic.add(cap);
      }

      // (9) Organic Feathered 4K Wet-Concrete Micro-Puddle Sheens (soft irregular radial alpha — ZERO circular sticker edge!)
      const makePioneerOrganicPuddleTex = (seedP = 19697) => {
        const S = 256;
        const c = document.createElement('canvas'); c.width = S; c.height = S;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(S, S);
        for (let y = 0; y < S; y++) {
          for (let x = 0; x < S; x++) {
            const nx = (x / S - 0.5) * 2.0;
            const ny = (y / S - 0.5) * 2.0;
            const ang = Math.atan2(ny, nx);
            const lobe = 0.78
              + 0.15 * Math.sin(ang * 3.0 + seedP)
              + 0.09 * Math.cos(ang * 5.0 - seedP * 0.6)
              + 0.05 * Math.sin(ang * 7.0 + seedP * 1.4);
            const r = Math.hypot(nx, ny) / Math.max(0.35, lobe);
            const ripple = 0.92 + 0.08 * Math.sin(nx * 14.0 + ny * 11.0);
            const a = Math.max(0, Math.min(1, (1.0 - Math.pow(r, 2.2)) * ripple));
            const sm = a * a * (3.0 - 2.0 * a);
            const v = Math.round(sm * 255);
            const idx = (y * S + x) * 4;
            img.data[idx] = v; img.data[idx + 1] = v; img.data[idx + 2] = v; img.data[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
        const t = new THREE.CanvasTexture(c);
        t.needsUpdate = true;
        return t;
      };
      const pWetPuddleMat = new THREE.MeshPhysicalMaterial({
        color: 0x1a232b, roughness: 0.045, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.035,
        alphaMap: makePioneerOrganicPuddleTex(19697), transparent: true, opacity: 0.34, envMapIntensity: 1.48,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      });
      ultraReflectiveMats.push(pWetPuddleMat);
      for (const [wx, wy, wz, rx, rz, ry] of [
        [3.20, 0.171, 7.65, 0.95, 0.68, 0.4],     // Subtle damp concrete sheen beneath College Office downspout!
        [-2.85, 0.099, wallZ + 2.15, 1.35, 0.62, 0.12], // Subtle South Central Rd gate curb gutter dampness!
        [4.65, 0.171, -13.9, 0.88, 0.64, 0.85],   // Inner courtyard drain grate subtle wet sheen!
      ]) {
        const pd = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), pWetPuddleMat);
        pd.rotation.order = 'YXZ'; pd.rotation.y = ry; pd.rotation.x = -Math.PI * 0.5;
        pd.scale.set(rx, rz, 1); pd.position.set(wx, wy, wz);
        pHD.add(pd);
      }

      // (10) 420 Single-Draw-Call 4K Pioneer Ground Micro-Scatter (`InstancedMesh`): Krishnachura petals, Ashok leaves & lawn clover blooms!
      {
        const pCnt = 420;
        const pGeo = new THREE.OctahedronGeometry(0.040, 0);
        pGeo.scale(1.38, 0.36, 0.90);
        const pMatS = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 });
        const pScat = new THREE.InstancedMesh(pGeo, pMatS, pCnt);
        pScat.castShadow = false; pScat.receiveShadow = true;
        const rndPS = seeded(19691);
        const dmP = new THREE.Object3D();
        const clP = new THREE.Color();
        let pi = 0;
        const putP = (x, y, z, hex, sMin, sMax) => {
          if (pi >= pCnt) return;
          dmP.position.set(x, y, z);
          dmP.rotation.set((rndPS() - 0.5) * 0.4, rndPS() * Math.PI * 2, (rndPS() - 0.5) * 0.4);
          dmP.scale.setScalar(sMin + rndPS() * (sMax - sMin));
          dmP.updateMatrix();
          pScat.setMatrixAt(pi, dmP.matrix);
          clP.setHex(hex);
          pScat.setColorAt(pi, clP);
          pi++;
        };
        // Crimson/orange Krishnachura petals & dry leaves along front gate apron, SMC shed & entrance driveway
        for (let k = 0; k < 140; k++) {
          const onApron = k < 65;
          putP(
            onApron ? ((rndPS() - 0.45) * 18.0) : (-1.7 + rndPS() * 5.0),
            onApron ? 0.098 : 0.168,
            onApron ? (wallZ + 0.55 + rndPS() * 3.4) : (-4.5 + rndPS() * 21.5),
            k % 3 === 0 ? 0xe0481e : (k % 3 === 1 ? 0xc2410c : 0x856430),
            0.65, 1.30,
          );
        }
        // Dry golden-brown Ashok & Bakul leaves along East shaded walkway & inner plaza edges
        for (let k = 0; k < 140; k++) {
          putP(-18.8 + rndPS() * 4.4, 0.168, -37.2 + rndPS() * 22.0, k % 2 === 0 ? 0x9a7332 : 0x735228, 0.70, 1.25);
        }
        // Sunlit white & yellow wild clover blooms dotting the scalloped front garden & rear central green lawn!
        while (pi < pCnt) {
          const inFront = pi % 3 === 0;
          putP(
            inFront ? (-9.2 + rndPS() * 6.5) : (-14.5 + rndPS() * 18.5),
            0.152,
            inFront ? (0.5 + rndPS() * 14.5) : (-36.5 + rndPS() * 17.5),
            pi % 2 === 0 ? 0xfef08a : 0xf8fafc,
            0.55, 0.95,
          );
        }
        pScat.instanceMatrix.needsUpdate = true;
        if (pScat.instanceColor) pScat.instanceColor.needsUpdate = true;
        pScat.frustumCulled = false;
        pHD.add(pScat);
      }

      // (11) 16 Live Fluttering Tropical Butterflies (`প্রজাপতি`) dancing above Pioneer's scalloped garden, Yellow Annex flower bed & Ashok lawn!
      {
        const bfGeoP = new THREE.PlaneGeometry(0.11, 0.08);
        const bfMatsP = [
          new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }), // Monarch orange
          new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }), // Sulfur yellow
          new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide }), // Tropical pink
          new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }), // White cabbage butterfly
        ];
        const rndBP = seeded(19695);
        const pCenters = [
          [-5.2, 8.8], [-4.4, 2.4], [6.4, 0.1], [-7.2, -3.6],
          [-6.8, 17.3], [-16.2, -24.5], [-5.5, -26.5], [6.8, -1.8],
        ];
        for (let i = 0; i < 16; i++) {
          const [clx, clz] = pCenters[i % pCenters.length];
          const cw = pWorld(clx, clz);
          const grp = new THREE.Group();
          const bM = bfMatsP[i % bfMatsP.length];
          const lw = new THREE.Mesh(bfGeoP, bM); lw.position.x = -0.055;
          const rw = new THREE.Mesh(bfGeoP, bM); rw.position.x = 0.055;
          grp.add(lw, rw);
          highDetailG.add(grp);
          campusButterflies.push({
            grp, lw, rw, cx: cw.x, cz: cw.z,
            r: 0.65 + rndBP() * 1.25, baseY: 0.78 + rndBP() * 0.95,
            speed: 0.85 + rndBP() * 0.80, phase: rndBP() * Math.PI * 2,
          });
        }
      }

      mergeStaticMeshes(pHDStatic);
    }
  }

  // ============================================================================
  // 4) AZAM KHAN GOVT. COMMERCE COLLEGE WALKABLE 1:1 CAMPUS (স্থাপিত ১৯৫৩)
  //    Full Campus Footprint: x [-165 .. -44], z [-503 .. -413.2]
  // ============================================================================
  {
    const N_Z = -503.0;
    const S_Z = -413.2;
    const E_X = -44.0;
    const GATE_Z = -456.5;

    // 4a. REAL 1:1 AZAM KHAN GOVT. COMMERCE COLLEGE CAMPUS GROUND & PERIMETER WALKWAYS (Verified Google Satellite `step_4` + Inside Photos!)
    //     Uninterrupted HUGE green central sports field (`মাঠ`) — NO fictional road slicing the middle!
    box(staticG, [120.0, 0.14, 89.8], [-104.5, 0.07, -458.1], durbaTurfMat, { castShadow: false, uvScale: 3.6 });
    addWalkableSlab(-104.5, -458.1, 121.0, 90.6, 0, 0.15);

    // Subtle realistic worn sandy/dry-earth cricket & football patches on the green central sports field (`step_20_shot_1.png`!)
    {
      const pitchTex = makeCampusWornPitchTex();
      const pitchMat = new THREE.MeshStandardMaterial({
        map: pitchTex, transparent: true, roughness: 0.96, metalness: 0.0, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      });
      for (const [px, pz, sx, sz, ry] of [
        [-106.0, -444.0, 14.5, 4.8, 0.08],  // Center cricket pitch strip wear
        [-118.5, -438.5, 9.2, 6.4, 0.55],   // SW grass wear patch
        [-91.5, -449.5, 8.6, 5.8, -0.40],   // NE grass wear patch
        [-102.0, -434.2, 7.2, 4.6, 0.22],   // South midfield patch
      ]) {
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), pitchMat);
        pm.rotation.order = 'YXZ'; pm.rotation.y = ry; pm.rotation.x = -Math.PI * 0.5;
        pm.position.set(px, 0.146, pz); pm.receiveShadow = true; dynamicG.add(pm);
      }

      // Subtle worn white-chalk football touchlines, penalty boxes & center circle on the open green central field!
      const chalkMat = new THREE.MeshStandardMaterial({
        map: makeCampusFieldChalkTex(), transparent: true, roughness: 0.96, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      const chalkMsh = new THREE.Mesh(new THREE.PlaneGeometry(66.0, 31.0), chalkMat);
      chalkMsh.rotation.x = -Math.PI * 0.5;
      chalkMsh.position.set(-106.0, 0.148, -444.2);
      chalkMsh.receiveShadow = true;
      dynamicG.add(chalkMsh);

      // Authentic Weathered White-Painted Steel College Football Goalposts (`ফুটবল গোলপোস্ট`) + Sagging Nylon Nets!
      const goalPipeMat = new THREE.MeshStandardMaterial({ color: 0xe6eaef, roughness: 0.52, metalness: 0.45 });
      const goalNetMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9, transparent: true, opacity: 0.36, roughness: 0.92, side: THREE.DoubleSide, depthWrite: false,
      });
      for (const [gx, dirX] of [[-138.2, -1], [-73.8, 1]]) {
        const gz = -444.2;
        const gW = 5.4, gH = 2.25, gD = 1.65;
        // Front uprights + top crossbar
        cylinder(staticG, 0.048, 0.052, gH, [gx, 0.14 + gH * 0.5, gz - gW * 0.5], goalPipeMat, 8);
        cylinder(staticG, 0.048, 0.052, gH, [gx, 0.14 + gH * 0.5, gz + gW * 0.5], goalPipeMat, 8);
        rodBetween(staticG, [gx, 0.14 + gH, gz - gW * 0.5], [gx, 0.14 + gH, gz + gW * 0.5], 0.048, goalPipeMat, 8);
        // Back angled support stays + ground frame
        for (const zs of [-gW * 0.5, gW * 0.5]) {
          rodBetween(staticG, [gx, 0.14 + gH, gz + zs], [gx + dirX * gD, 0.14 + gH * 0.72, gz + zs], 0.032, goalPipeMat, 6);
          rodBetween(staticG, [gx + dirX * gD, 0.14 + gH * 0.72, gz + zs], [gx + dirX * gD, 0.18, gz + zs], 0.032, goalPipeMat, 6);
          rodBetween(staticG, [gx, 0.18, gz + zs], [gx + dirX * gD, 0.18, gz + zs], 0.030, goalPipeMat, 6);
        }
        rodBetween(staticG, [gx + dirX * gD, 0.18, gz - gW * 0.5], [gx + dirX * gD, 0.18, gz + gW * 0.5], 0.030, goalPipeMat, 6);
        // Translucent back & side nylon goal mesh
        const backNet = new THREE.Mesh(new THREE.PlaneGeometry(gW, gH * 0.85), goalNetMat);
        backNet.rotation.y = Math.PI * 0.5;
        backNet.position.set(gx + dirX * gD, 0.14 + gH * 0.42, gz);
        dynamicG.add(backNet);
        for (const zs of [-gW * 0.5, gW * 0.5]) {
          const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(gD, gH * 0.85), goalNetMat);
          sideNet.position.set(gx + dirX * gD * 0.5, 0.14 + gH * 0.42, gz + zs);
          dynamicG.add(sideNet);
        }
        addCircle(gx, gz - gW * 0.5, 0.14, gH);
        addCircle(gx, gz + gW * 0.5, 0.14, gH);
      }

      // 950 SINGLE-DRAW-CALL LOW SOFT SPLAYED DURBA GRASS EDGE TUFTS tucked strictly along perimeter kerbs, brick planters & tree trunks (zero spikes in open field!)
      {
        const bladeCount = 950;
        const posArr = new Float32Array([
          // Soft low outward-splayed grass sprigs (`h = 0.09..0.11m`, seamlessly blending with Durba turf!)
          -0.055, 0.0, 0.0,    0.055, 0.0, 0.0,    0.085, 0.105, 0.025,
          -0.055, 0.0, 0.0,    0.055, 0.0, 0.0,   -0.080, 0.095, -0.020,
          -0.025, 0.0, -0.055, 0.025, 0.0, 0.055,  0.020, 0.100, 0.085,
          -0.025, 0.0, -0.055, 0.025, 0.0, 0.055, -0.025, 0.090, -0.080,
        ]);
        const colArr = new Float32Array([
          0.26, 0.42, 0.14,  0.26, 0.42, 0.14,  0.46, 0.64, 0.24,
          0.24, 0.40, 0.13,  0.24, 0.40, 0.13,  0.48, 0.66, 0.25,
          0.26, 0.42, 0.14,  0.26, 0.42, 0.14,  0.44, 0.62, 0.23,
          0.25, 0.41, 0.14,  0.25, 0.41, 0.14,  0.47, 0.65, 0.24,
        ]);
        const tuftGeo = new THREE.BufferGeometry();
        tuftGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
        tuftGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
        tuftGeo.computeVertexNormals();
        const tuftMat = new THREE.MeshStandardMaterial({
          vertexColors: true, roughness: 0.94, metalness: 0.0, side: THREE.DoubleSide,
        });
        const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, bladeCount);
        tufts.castShadow = false;
        tufts.receiveShadow = true;
        const rndG = seeded(58777);
        const dummy = new THREE.Object3D();
        const tmpCol = new THREE.Color();
        let idxG = 0;
        const placeTuft = (x, z, scaleMin = 0.70, scaleMax = 1.25) => {
          if (idxG >= bladeCount) return;
          if (x > -132.8 && x < -115.2 && z > -468.8 && z < -458.0) return;
          dummy.position.set(x, 0.138, z);
          dummy.rotation.set((rndG() - 0.5) * 0.12, rndG() * Math.PI * 2, (rndG() - 0.5) * 0.12);
          const sc = scaleMin + rndG() * (scaleMax - scaleMin);
          dummy.scale.set(sc * 1.15, sc * 0.85, sc * 1.15);
          dummy.updateMatrix();
          tufts.setMatrixAt(idxG, dummy.matrix);
          tmpCol.setHSL(0.24 + (rndG() - 0.5) * 0.03, 0.42 + rndG() * 0.12, 0.46 + rndG() * 0.10);
          tufts.setColorAt(idxG, tmpCol);
          idxG++;
        };
        // Soft natural grass edge fringe tucked right along perimeter kerbs (`0.55m` strip) & brick planters / tree trunks ONLY!
        for (let i = 0; i < 240; i++) placeTuft(-144.8 + rndG() * 76.5, -429.9 - rndG() * 0.55, 0.75, 1.30);
        for (let i = 0; i < 160; i++) placeTuft(-145.2 + rndG() * 0.60, -456.8 + rndG() * 26.8, 0.75, 1.25);
        for (let i = 0; i < 180; i++) placeTuft(-67.9 - rndG() * 0.65, -464.5 + rndG() * 34.5, 0.75, 1.25);
        for (let i = 0; i < 110; i++) placeTuft(-115.0 + rndG() * 46.0, -466.0 + rndG() * 0.65, 0.70, 1.18);
        for (const [cxT, czT, radT, cntT] of [
          [-86.5, -433.6, 1.65, 65], [-79.8, -434.2, 1.65, 65], [-142.0, -441.0, 1.8, 65], [-68.5, -432.5, 1.8, 65],
        ]) {
          for (let i = 0; i < cntT; i++) {
            const a = rndG() * Math.PI * 2, r = 0.55 + rndG() * radT;
            placeTuft(cxT + Math.cos(a) * r, czT + Math.sin(a) * r, 0.75, 1.35);
          }
        }
        tufts.count = idxG;
        tufts.instanceMatrix.needsUpdate = true;
        if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
        tufts.frustumCulled = false;
        dynamicG.add(tufts);
      }

      // Soft Organic Rainwater & Leaf Dampness Decals grounding the poured concrete entrance plaza & North academic forecourt!
      {
        const stainMat = new THREE.MeshStandardMaterial({
          map: makeCourtyardStainTex(), transparent: true, roughness: 0.94, depthWrite: false,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
        });
        for (const [sxD, szD, scD, ryD] of [
          [-156.2, -456.8, 5.4, 0.4], [-148.5, -460.2, 4.6, 1.8], [-134.0, -472.2, 6.2, 0.9],
          [-118.0, -471.6, 5.6, 2.4], [-98.5, -472.4, 5.2, 1.2], [-82.0, -471.8, 4.8, 0.3],
        ]) {
          const stM = new THREE.Mesh(new THREE.PlaneGeometry(scD, scD * 0.72), stainMat);
          stM.rotation.order = 'YXZ'; stM.rotation.y = ryD; stM.rotation.x = -Math.PI * 0.5;
          stM.position.set(sxD, 0.168, szD); stM.receiveShadow = true; dynamicG.add(stM);
        }
      }
    }

    // West Main Gate Paved Entrance Plaza: inner courtyard pad (`-163.5..-145.6`) + narrow 10.2m outer driveway mouth (`-168.4..-163.5, z: -461.6..-451.4`)
    // leaving North & South Babu Khan Rd KCC brick footpaths & black-yellow curbs 100% seamless with ZERO curb overlap!
    box(staticG, [18.0, 0.165, 18.0], [-154.5, 0.082, -459.5], campusRoadMat, { castShadow: false, uvScale: 6.4 });
    box(staticG, [5.4, 0.162, 10.4], [-166.0, 0.081, GATE_Z], campusRoadMat, { castShadow: false, uvScale: 6.4 });
    addWalkableSlab(-157.0, -459.5, 23.4, 18.6, 0, 0.165);
    // Wide North Academic Concrete Forecourt in front of 4F Accounting/Management Wing & 2F Historic Wing (`step_24` & `step_57_1`!)
    box(staticG, [94.0, 0.165, 8.2], [-111.0, 0.082, -472.5], campusRoadMat, { castShadow: false, uvScale: 6.4 });
    addWalkableSlab(-111.0, -472.5, 94.6, 8.8, 0, 0.165);
    // West, South (`step_20`) & East perimeter concrete pedestrian walkways circling the wide green field!
    box(staticG, [3.6, 0.165, 42.0], [-147.4, 0.082, -447.5], campusRoadMat, { castShadow: false, uvScale: 6.4 });
    addWalkableSlab(-147.4, -447.5, 4.2, 42.6, 0, 0.165);
    box(staticG, [84.6, 0.165, 3.6], [-106.5, 0.082, -427.8], campusRoadMat, { castShadow: false, uvScale: 6.4 });
    addWalkableSlab(-106.5, -427.8, 85.2, 4.2, 0, 0.165);
    box(staticG, [3.6, 0.165, 47.0], [-65.8, 0.082, -449.5], campusRoadMat, { castShadow: false, uvScale: 6.4 });
    addWalkableSlab(-65.8, -449.5, 4.2, 47.6, 0, 0.165);
    // North link concrete path connecting North Gate (-118, -503) to rear lane
    box(staticG, [6.4, 0.165, 16.0], [-118.0, 0.082, -495.0], campusRoadMat, { castShadow: false, uvScale: 6.4 });
    addWalkableSlab(-118.0, -495.0, 6.8, 16.5, 0, 0.165);
    // Low brick-and-whitewashed kerbs edging the wide open sports field (`step_20` & `step_57_1`)
    for (let kxS = -144.0; kxS <= -68.0; kxS += 3.2) {
      box(staticG, [1.55, 0.21, 0.22], [kxS, 0.11, -429.7], Math.round(kxS) % 2 === 0 ? colonialCreamMat : porticoBrickMat, { castShadow: false });
      box(staticG, [1.55, 0.21, 0.22], [kxS + 1.6, 0.11, -429.7], porticoBrickMat, { castShadow: false });
    }
    box(staticG, [0.22, 0.20, 29.0], [-145.5, 0.11, -444.2], porticoBrickMat, { castShadow: false });
    box(staticG, [0.22, 0.20, 39.0], [-67.7, 0.11, -449.0], porticoBrickMat, { castShadow: false });

    // ICONIC SATELLITE BLUE OUTDOOR HARDCOURT (`ব্যাডমিন্টন / ভলিবল কোর্ট`, `step_4_shot_1.png` North-West edge of field!)
    {
      const hcX = -124.0, hcZ = -463.4, hcW = 16.4, hcD = 9.8;
      const hcTex = makeBlueHardcourtTex();
      const hcMat = new THREE.MeshStandardMaterial({ map: hcTex, roughness: 0.78, metalness: 0.02 });
      attachDerivedPBRMaps(hcMat, hcTex, { strength: 1.15, roughBase: 0.78, normalScale: 0.30 });
      box(staticG, [hcW + 0.5, 0.17, hcD + 0.5], [hcX, 0.085, hcZ], bank.concrete, { castShadow: false });
      const hcMesh = new THREE.Mesh(new THREE.PlaneGeometry(hcW, hcD), hcMat);
      hcMesh.rotation.x = -Math.PI * 0.5;
      hcMesh.position.set(hcX, 0.174, hcZ);
      hcMesh.receiveShadow = true;
      dynamicG.add(hcMesh);
      addWalkableSlab(hcX, hcZ, hcW + 0.6, hcD + 0.6, 0, 0.175);
      // White steel net posts & taut translucent court net across center
      for (const szN of [-hcD * 0.40, hcD * 0.40]) {
        cylinder(staticG, 0.036, 0.042, 1.95, [hcX, 1.14, hcZ + szN], bank.modernWhite, 8);
      }
      const netMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0, transparent: true, opacity: 0.48, roughness: 0.9, side: THREE.DoubleSide,
      });
      const netBand = new THREE.Mesh(new THREE.PlaneGeometry(hcD * 0.78, 0.76), netMat);
      netBand.rotation.y = Math.PI * 0.5;
      netBand.position.set(hcX, 1.66, hcZ);
      dynamicG.add(netBand);
      rodBetween(staticG, [hcX, 2.04, hcZ - hcD * 0.40], [hcX, 2.04, hcZ + hcD * 0.40], 0.016, bank.modernWhite, 4);
      // 4 Slender Evening Badminton/Volleyball Court LED Floodlight Corner Poles + Sideline Spectator Bench & Rackets (`commerce_14` night glow!)
      for (const sxF of [-1, 1]) {
        for (const szF of [-1, 1]) {
          const fxC = hcX + sxF * (hcW * 0.5 + 0.55);
          const fzC = hcZ + szF * (hcD * 0.5 + 0.45);
          cylinder(staticG, 0.036, 0.052, 5.4, [fxC, 2.84, fzC], bank.steelDark, 6);
          box(dynamicG, [0.34, 0.18, 0.12], [fxC - sxF * 0.12, 5.50, fzC - szF * 0.10], bank.lampGlow, { castShadow: false });
          if (szF === -1) addStreetlampHalo(dynamicG, fxC - sxF * 0.16, 5.42, fzC + 0.14);
          addCircle(fxC, fzC, 0.12, 5.6);
        }
      }
      addWarmLightSpill(dynamicG, hcX, 0.18, hcZ, hcW * 1.05, hcD * 1.12, 0, 0.0, 0.42);
      // Sideline blue-and-wood players' bench + resting badminton rackets on North-East court edge
      box(staticG, [2.1, 0.06, 0.42], [hcX + 4.8, 0.58, hcZ - hcD * 0.5 - 0.68], lightWoodMat);
      for (const lsB of [-0.82, 0.82]) box(staticG, [0.06, 0.44, 0.36], [hcX + 4.8 + lsB, 0.34, hcZ - hcD * 0.5 - 0.68], bank.steelDark);
      const rkMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.45 });
      const rkHead = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 14), rkMat);
      rkHead.rotation.x = Math.PI * 0.5; rkHead.position.set(hcX + 5.1, 0.625, hcZ - hcD * 0.5 - 0.68); staticG.add(rkHead);
      rodBetween(staticG, [hcX + 4.68, 0.625, hcZ - hcD * 0.5 - 0.66], [hcX + 4.99, 0.625, hcZ - hcD * 0.5 - 0.68], 0.008, bank.steelDark, 4);
    }

    // Seamless KCC interlocking brick-paver pedestrian aprons + matching weathered KCC curbstone closing BOTH sides of Main Gate driveway flush to road line!
    addRotBox(staticG, [5.6, 0.158, 6.8], [-166.65, 0.079, GATE_Z + 7.4], bank.footpath, 0.08, { castShadow: false, uvScale: 1.55 });
    addRotBox(staticG, [0.24, 0.175, 6.8], [-169.36, 0.087, GATE_Z + 7.4], bank.curbBlackYellow, 0.08, { castShadow: false, uvScale: 1.9 });
    // Flush North brick-paver apron cleanly meeting the continuous Babu Khan Rd sidewalk curb (zero double-curb overlap!)
    addRotBox(staticG, [4.8, 0.152, 6.2], [-165.52, 0.076, GATE_Z - 7.1], bank.footpath, 0.08, { castShadow: false, uvScale: 1.55 });
    // Beveled concrete driveway apron ramp & cast-iron drainage trench grate seamlessly grounding campus avenue into Babu Khan Rd asphalt!
    const gateRamp = box(staticG, [0.95, 0.12, 8.6], [-168.75, 0.045, GATE_Z], bank.concrete, { castShadow: false });
    gateRamp.rotation.z = 0.11;
    box(staticG, [0.36, 0.02, 8.4], [-168.92, 0.015, GATE_Z], bank.drainGrate, { castShadow: false, uvScale: 2.2 });

    // Perimeter Boundary Walls:
    //  - Babu Khan Rd South Frontage (`58 Babu Khan Rd` May 2024 Street View `step_20` & `step_32`):
    //    Photoreal 1K AI-Generated UNPLASTERED WEATHERED GREY/BUFF EXPOSED-BRICK WALL (`khulna_exposed_grey_brick.webp`) + Plastered Pilasters!
    //  - Babu Khan Rd North Frontage (`step_20` & `step_42`): Low plastered wall with terracotta base dado & posters!
    //  - Interior Campus South, East & North perimeters keep authentic open see-through brick-pier iron grille fence.
    const greyBrickTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_exposed_grey_brick.webp', true);
    greyBrickTex.wrapS = greyBrickTex.wrapT = THREE.RepeatWrapping;
    const greyExposedBrickMat = new THREE.MeshStandardMaterial({ map: greyBrickTex, roughness: 0.90, metalness: 0.02 });
    attachDerivedPBRMaps(greyExposedBrickMat, greyBrickTex, { strength: 2.35, roughBase: 0.90, normalScale: 0.86 });
    applyKhulnaWallWeatheringShader(greyExposedBrickMat);
    greyExposedBrickMat.userData._origNormalMap = greyExposedBrickMat.normalMap;
    greyExposedBrickMat.userData._origRoughnessMap = greyExposedBrickMat.roughnessMap;
    bank.pbrMats.push(greyExposedBrickMat);

    const creamGuardWallMat = makeJncPbrPlaster('#dfd3a8', 58112, { rough: 0.88, streak: 0.28 });
    const terracottaTrimMat = makeJncPbrPlaster('#a23c2c', 58113, { rough: 0.82, streak: 0.20 });
    const lightGreyEdgeMat = makeJncPbrPlaster('#bfc7ce', 58114, { rough: 0.84, streak: 0.22 });
    const northLimeWallMat = makeJncPbrPlaster('#bfb9ad', 58115, { rough: 0.90, streak: 0.28 });
    // 1K Photorealistic Split-Face Stacked Rustic Stone Cladding (`khulna_split_stone_facade.webp` for 5F North Corner Tower `step_34`!)
    const splitStoneTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_split_stone_facade.webp', true);
    splitStoneTex.wrapS = splitStoneTex.wrapT = THREE.RepeatWrapping;
    const splitStoneMat = new THREE.MeshStandardMaterial({ map: splitStoneTex, roughness: 0.86, metalness: 0.04 });
    attachDerivedPBRMaps(splitStoneMat, splitStoneTex, { strength: 2.25, roughBase: 0.86, normalScale: 0.88 });
    applyKhulnaWallWeatheringShader(splitStoneMat);
    splitStoneMat.userData._origNormalMap = splitStoneMat.normalMap;
    splitStoneMat.userData._origRoughnessMap = splitStoneMat.roughnessMap;
    bank.pbrMats.push(splitStoneMat);
    const tealCopingMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.56, metalness: 0.08 });
    const akccMintGateMat = new THREE.MeshPhysicalMaterial({
      color: 0xe4edd0, roughness: 0.38, metalness: 0.30, clearcoat: 0.28, envMapIntensity: 0.96,
    });
    const akccLetterPlateMat = new THREE.MeshStandardMaterial({ color: 0x3b6e68, roughness: 0.46, metalness: 0.35 });
    const posterCollageTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_street_posters_collage.webp', true);
    posterCollageTex.wrapS = posterCollageTex.wrapT = THREE.RepeatWrapping;
    const gatePosterWrapMat = new THREE.MeshStandardMaterial({ map: posterCollageTex, roughness: 0.84, metalness: 0.02 });
    attachDerivedPBRMaps(gatePosterWrapMat, posterCollageTex, { strength: 1.4, roughBase: 0.84, normalScale: 0.36 });
    gatePosterWrapMat.userData._origNormalMap = gatePosterWrapMat.normalMap;
    gatePosterWrapMat.userData._origRoughnessMap = gatePosterWrapMat.roughnessMap;
    bank.pbrMats.push(gatePosterWrapMat);
    const bambooPostMat = new THREE.MeshStandardMaterial({ color: 0x9c8252, roughness: 0.88, metalness: 0.02 });

    // Helper: Unplastered Grey Exposed-Brick Boundary Wall with Plastered Flat-Cap Concrete Pilasters (`step_20` & `step_32`)
    const addExposedGreyBrickWallSpan = (x0, z0, x1, z1, { wallH = 1.98, baySpan = 3.7, isNorthPlastered = false } = {}) => {
      const dx = x1 - x0, dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.8) return;
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const yaw = Math.atan2(dx, dz);
      if (isNorthPlastered) {
        addRotBox(staticG, [0.30, 0.78, len], [mx, 0.39, mz], terracottaTrimMat, yaw);
        addRotBox(staticG, [0.28, wallH - 0.78, len], [mx, 0.78 + (wallH - 0.78) * 0.5, mz], northLimeWallMat, yaw);
      } else {
        // True 1:1 brick scale (1.50m = 17 real Khulna brick courses so every chipped brick & mortar joint shines!)
        addRotBox(staticG, [0.32, wallH, len], [mx, wallH * 0.5, mz], greyExposedBrickMat, yaw, { uvScale: 1.50 });
      }
      addRotBox(staticG, [0.38, 0.10, len + 0.04], [mx, wallH + 0.05, mz], bank.concrete, yaw);
      // Ground contact AO ribbon along outer sidewalk base + weathered brick-chip debris bits (`step_32_shot_1.png`!)
      addWallBaseAOStrip(dynamicG, len, 0.42, [mx - 0.24, 0.165, mz], yaw - Math.PI * 0.5);
      const bays = Math.max(1, Math.round(len / baySpan));
      for (let b = 0; b <= bays; b++) {
        const t = b / bays;
        const px = x0 + dx * t, pz = z0 + dz * t;
        addRotBox(staticG, [0.46, wallH + 0.32, 0.46], [px, (wallH + 0.32) * 0.5, pz], jncPlasterGreyMat, yaw);
        addRotBox(staticG, [0.54, 0.12, 0.54], [px, wallH + 0.38, pz], bank.concrete, yaw);
      }
      if (!isNorthPlastered) {
        const rndRub = seeded(58199);
        for (let r = 0; r < 22; r++) {
          const rt = 0.06 + rndRub() * 0.88;
          const rx = x0 + dx * rt - 0.32 - rndRub() * 0.36;
          const rz = z0 + dz * rt;
          const rs = 0.05 + rndRub() * 0.08;
          box(staticG, [rs * 1.4, rs * 0.65, rs], [rx, 0.17 + rs * 0.28, rz], r % 3 === 0 ? porticoBrickMat : bank.concrete, { castShadow: false });
        }
      }
      addOBB(mx, mz, 0.44, len, yaw, wallH + 0.5);
    };

    addExposedGreyBrickWallSpan(-166.8, S_Z, -163.9, -451.0, { wallH: 1.98, baySpan: 3.65, isNorthPlastered: false });
    addExposedGreyBrickWallSpan(-163.1, -462.0, -160.2, N_Z, { wallH: 1.95, baySpan: 3.85, isNorthPlastered: true });
    addIronGrilleBoundarySpan(-166.8, S_Z, E_X, S_Z);
    addIronGrilleBoundarySpan(E_X, S_Z, E_X, -485.0);
    addIronGrilleBoundarySpan(E_X, -485.0, -71.5, -485.0);
    addIronGrilleBoundarySpan(-71.5, -485.0, -71.5, N_Z);
    addIronGrilleBoundarySpan(-160.2, N_Z, -122.4, N_Z);
    addIronGrilleBoundarySpan(-113.6, N_Z, -71.5, N_Z);

    // 4b. 1:1 MAY 2024 STREET VIEW MAIN GATE (`58 Babu Khan Rd` · `step_20_shot_1.png` & `step_42_shot_1.png`):
    //     Cream-Plastered Terracotta-Trimmed Pillars + Pastel Cream-Mint `A K C C` 4-Diamond Double Steel Gate [E]
    //     + Clean Cream-Terracotta Heritage Header + Alumni Reunion Banner (`প্রাক্তন ছাত্র সমিতি`) + South Guard Room!
    const gx = -163.5;
    const gz = GATE_Z;
    const gYaw = -Math.PI * 0.5 + 0.08;
    const gateS = new THREE.Group();
    gateS.position.set(gx, 0, gz);
    gateS.rotation.y = gYaw;
    staticG.add(gateS);
    const gateD = new THREE.Group();
    gateD.position.set(gx, 0, gz);
    gateD.rotation.y = gYaw;
    dynamicG.add(gateD);

    const gCos = Math.cos(gYaw), gSin = Math.sin(gYaw);
    const gWorld = (lx, lz) => ({ x: gx + lx * gCos + lz * gSin, z: gz - lx * gSin + lz * gCos });

    // Helper: Crisp single-letter metal emblem plate (`A`, `K`, `C`, `C`) mounted inside each diamond lattice frame!
    const makeGateLetterMat = (ch) => {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#dbe5c0';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#476b64'; ctx.lineWidth = 8; ctx.strokeRect(8, 8, 112, 112);
      ctx.fillStyle = '#1f4944';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 84px Arial, sans-serif';
      ctx.fillText(ch, 64, 68);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.44, metalness: 0.25, side: THREE.DoubleSide });
    };

    for (const side of [-1, 1]) {
      // Cream-plastered gate pillar with terracotta vertical side trim & stepped cap (`step_20_shot_1.png`!)
      box(gateS, [1.18, 4.85, 1.18], [side * 4.65, 2.42, 0], colonialCreamMat);
      box(gateS, [0.22, 4.92, 1.24], [side * 5.20, 2.46, 0], terracottaTrimMat);
      box(gateS, [1.46, 0.26, 1.46], [side * 4.65, 4.94, 0], terracottaTrimMat);
      box(gateS, [1.34, 0.16, 1.34], [side * 4.65, 5.14, 0], colonialCreamMat);
      // Terracotta base plinth & authentic photoreal layered Khulna academic coaching posters pasted on lower pillar faces
      box(gateS, [1.26, 1.25, 1.26], [side * 4.65, 0.62, 0], terracottaTrimMat);
      const pWrap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 2.38, 1.22), gatePosterWrapMat);
      pWrap.position.set(side * 4.62, 2.48, 0.01);
      gateD.add(pWrap);
      // Warm collegiate brass lantern sconce + overhead LED soffit downlight on each gate pillar!
      box(gateS, [0.16, 0.24, 0.20], [side * 4.65, 4.35, 0.66], ironFenceMat);
      box(gateD, [0.14, 0.18, 0.14], [side * 4.65, 4.35, 0.72], bank.lampGlow, { castShadow: false });
      const pw = gWorld(side * 4.65, 0);
      addOBB(pw.x, pw.z, 1.40, 1.40, gYaw, 5.4);

      // Iconic Pastel Cream-Mint `A K C C` 4-Diamond Double-Leaf Swinging Steel Gate (`step_20_shot_1.png`!)
      // Starts swung open ~56° inward so players walk through freely while BOTH `A K` & `C C` leaves shine from Babu Khan Rd!
      const leafPivot = new THREE.Group();
      const pivW = gWorld(side * 4.02, 0);
      leafPivot.position.set(pivW.x, 0.18, pivW.z);
      const openAng = gYaw - side * 0.92;
      leafPivot.rotation.y = openAng;
      const leafW = 3.92;
      const lxOff = -side * (leafW * 0.5);
      // Horizontal steel frame bars (bottom, mid-lower, mid-upper, top rail)
      box(leafPivot, [leafW, 0.08, 0.06], [lxOff, 0.16, 0], akccMintGateMat);
      box(leafPivot, [leafW, 0.07, 0.06], [lxOff, 1.22, 0], akccMintGateMat);
      box(leafPivot, [leafW, 0.07, 0.06], [lxOff, 2.10, 0], akccMintGateMat);
      box(leafPivot, [leafW, 0.07, 0.06], [lxOff, 2.66, 0], akccMintGateMat);
      // Outer & center-meeting vertical stile posts
      box(leafPivot, [0.08, 2.68, 0.08], [-side * 0.04, 1.40, 0], akccMintGateMat);
      box(leafPivot, [0.08, 2.86, 0.08], [-side * leafW, 1.48, 0], akccMintGateMat);
      // Closely spaced pastel cream-mint vertical picket bars rising in gentle arch toward center meeting seam!
      const barCount = 22;
      for (let b = 1; b < barCount; b++) {
        const frac = b / barCount;
        const bx = -side * frac * leafW;
        const archRise = Math.sin(frac * Math.PI * 0.5) * 0.34;
        const barH = 2.62 + archRise;
        box(leafPivot, [0.024, barH, 0.024], [bx, 0.16 + barH * 0.5, 0], akccMintGateMat);
        // Pointed steel picket spike tip
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.11, 4), akccMintGateMat);
        tip.position.set(bx, 0.16 + barH + 0.055, 0);
        leafPivot.add(tip);
      }
      // 2 Signature Diamond Lattice Frames per Leaf bearing `A` `K` (North leaf) and `C` `C` (South leaf)!
      const letters = side < 0 ? ['A', 'K'] : ['C', 'C'];
      for (let d = 0; d < 2; d++) {
        const dCx = -side * (leafW * (0.26 + d * 0.48));
        const dCy = 1.15;
        const dW = 0.78, dH = 0.62;
        rodBetween(leafPivot, [dCx - dW, dCy, 0.035], [dCx, dCy + dH, 0.035], 0.022, akccMintGateMat, 4);
        rodBetween(leafPivot, [dCx, dCy + dH, 0.035], [dCx + dW, dCy, 0.035], 0.022, akccMintGateMat, 4);
        rodBetween(leafPivot, [dCx + dW, dCy, 0.035], [dCx, dCy - dH, 0.035], 0.022, akccMintGateMat, 4);
        rodBetween(leafPivot, [dCx, dCy - dH, 0.035], [dCx - dW, dCy, 0.035], 0.022, akccMintGateMat, 4);
        // Horizontal band across diamond holding bold letter emblem (`A`, `K`, `C`, `C`)
        box(leafPivot, [dW * 1.85, 0.24, 0.045], [dCx, dCy, 0.025], akccLetterPlateMat);
        const lPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), makeGateLetterMat(letters[d]));
        lPlate.position.set(dCx, dCy, 0.056);
        leafPivot.add(lPlate);
        const lPlateB = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), makeGateLetterMat(letters[d]));
        lPlateB.position.set(dCx, dCy, -0.056);
        lPlateB.rotation.y = Math.PI;
        leafPivot.add(lPlateB);
      }
      dynamicG.add(leafPivot);
      interactiveDoors.push({
        groupId: 'commerce_gate',
        pivot: leafPivot,
        x: gx - 1.2,
        z: gz + side * 3.2,
        open: true,
        baseAngle: gYaw,
        openAngle: openAng,
        angle: openAng,
        label: 'আযম খান সরকারি কমার্স কলেজ মেইন গেট (A K C C)',
      });
    }

    // Crisp Cream-and-Terracotta Heritage Overhead Portal Arch & College Title Signboards + Warm Portal Soffit Downlights
    addTrueArchSpandrel(gateS, {
      span: 8.1, height: 1.25, depth: 0.96, archRise: 0.68,
      pos: [0, 4.45, 0], rotY: 0, mat: colonialCreamMat,
    });
    for (const dxL of [-2.4, 0.0, 2.4]) {
      box(gateD, [0.42, 0.04, 0.16], [dxL, 4.42, 0.0], bank.lampGlow, { castShadow: false });
    }
    addWarmLightSpill(dynamicG, gx - 1.5, 0.17, gz, 9.5, 9.5, gYaw, 0.04, 0.44);
    box(gateS, [11.2, 0.34, 1.28], [0, 5.82, 0], terracottaTrimMat);
    box(gateS, [10.8, 0.09, 1.34], [0, 4.54, 0], colonialCreamMat);
    box(gateS, [4.0, 0.82, 0.72], [0, 6.38, 0], colonialCreamMat);
    box(gateS, [4.28, 0.18, 0.86], [0, 6.82, 0], terracottaTrimMat);
    // Molded decorative terracotta dentils under portal cornice + Circular 1953 AKCC Heritage Crest Medallion!
    for (let dxD = -4.8; dxD <= 4.81; dxD += 0.80) {
      box(gateS, [0.22, 0.12, 0.12], [dxD, 5.64, 0.62], terracottaTrimMat);
    }
    {
      const cc = document.createElement('canvas'); cc.width = 256; cc.height = 256;
      const cctx = cc.getContext('2d');
      cctx.fillStyle = '#064e3b'; cctx.beginPath(); cctx.arc(128, 128, 122, 0, Math.PI * 2); cctx.fill();
      cctx.strokeStyle = '#eab308'; cctx.lineWidth = 12; cctx.stroke();
      cctx.strokeStyle = '#fef08a'; cctx.lineWidth = 4; cctx.beginPath(); cctx.arc(128, 128, 102, 0, Math.PI * 2); cctx.stroke();
      cctx.fillStyle = '#fde047'; cctx.textAlign = 'center'; cctx.textBaseline = 'middle';
      cctx.font = '900 44px Arial, sans-serif'; cctx.fillText('AKCC', 128, 98);
      cctx.fillStyle = '#ffffff'; cctx.font = 'bold 34px "Noto Sans Bengali", Arial, sans-serif'; cctx.fillText('১৯৫৩', 128, 152);
      cctx.fillStyle = '#bbf7d0'; cctx.font = 'bold 20px Arial, sans-serif'; cctx.fillText('KHULNA', 128, 192);
      const cTex = new THREE.CanvasTexture(cc); cTex.colorSpace = THREE.SRGBColorSpace;
      const cMat = new THREE.MeshStandardMaterial({ map: cTex, roughness: 0.36, metalness: 0.32 });
      const crest = new THREE.Mesh(new THREE.CircleGeometry(0.46, 28), cMat);
      crest.position.set(0, 6.38, 0.40); gateD.add(crest);
      const crestRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.038, 8, 28), bank.brass);
      crestRim.position.set(0, 6.38, 0.40); gateD.add(crestRim);
    }
    // Subtle campus security CCTV camera mounted on South gate pillar corner + glazed college official notice cabinet flush on outer South brick wall!
    box(gateS, [0.06, 0.06, 0.24], [4.18, 4.02, 0.66], bank.modernWhite);
    const cctvBody = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.20, 10), bank.modernWhite);
    cctvBody.rotation.x = Math.PI * 0.58; cctvBody.position.set(4.18, 3.98, 0.80); gateS.add(cctvBody);
    const noticeTexG = makeBlueNoticeCabinetTex();
    const noticeMatG = new THREE.MeshStandardMaterial({ map: noticeTexG, roughness: 0.30, metalness: 0.14 });
    box(gateS, [1.22, 1.38, 0.12], [7.25, 1.24, 0.24], bank.stainlessChrome);
    const noticeFace = new THREE.Mesh(new THREE.PlaneGeometry(1.10, 1.26), noticeMatG);
    noticeFace.position.set(7.25, 1.24, 0.31); gateD.add(noticeFace);
    // Authentic non-backlit cream-stone concrete overhead gate beam with bold dark charcoal Bengali lettering (`step_18_shot_1.png`!)
    // Uses realistic low `nightEmissive: 0.20` (illuminated naturally by 4 warm downward LED spotlights instead of glowing like a lightbox!)
    addSignBox(gateD, bank, {
      title: 'আযম খান সরকারী কমার্স কলেজ',
      subtitle: 'স্থাপিত : ১৯৫৩ খ্রিঃ  ·  ৫৮ বাবু খান রোড, খুলনা',
      bg: '#dbd4c5', fg: '#182026', accent: '#7f1d1d', width: 690, height: 156, align: 'center',
      dayEmissive: 0.02, nightEmissive: 0.20,
    }, [0, 5.24, 0.58], 0, 10.2, 1.18);
    addSignBox(gateD, bank, {
      title: 'AZAM KHAN GOVT. COMMERCE COLLEGE, KHULNA',
      subtitle: 'ESTD. 1953 · BANGLADESH\'S FIRST SPECIALIZED COMMERCE COLLEGE',
      bg: '#dbd4c5', fg: '#182026', accent: '#7f1d1d', width: 820, height: 156, align: 'center',
      dayEmissive: 0.02, nightEmissive: 0.20,
    }, [0, 5.24, -0.58], Math.PI, 10.2, 1.14);
    // Warm overhead soffit LED downlights + silky Fresnel volumetric night haze halos casting golden evening light pool across Main Gate driveway (`commerce_08`!)
    for (const gxL of [-3.6, -1.2, 1.2, 3.6]) {
      box(gateD, [0.46, 0.04, 0.18], [gxL, 4.56, 0.0], bank.lampGlow, { castShadow: false });
    }
    for (const gxH of [-2.4, 2.4]) {
      const hW = gWorld(gxH, 0.15);
      addStreetlampHalo(dynamicG, hW.x, 4.52, hW.z);
    }
    // 3D Stainless-steel barrel hinges anchoring the `A K C C` double steel gates into both terracotta pillars!
    for (const sH of [-1, 1]) {
      for (const hy of [0.72, 2.24]) {
        cylinder(gateS, 0.042, 0.042, 0.20, [sH * 4.52, hy, 0.02], bank.stainlessChrome, 8);
      }
    }
    addWarmLightSpill(dynamicG, gx, 0.17, GATE_Z, 12.5, 9.5, gYaw, 0.0, 0.52);

    // Real South-Side Cream-Yellow Flat-Roofed Darwan Guard Room + Thin Terracotta Roof Overhang + Black Water Tank (`step_20` & `step_32`!)
    box(gateS, [4.8, 2.95, 3.1], [7.8, 1.48, -2.0], creamGuardWallMat);
    box(gateS, [5.45, 0.16, 3.65], [7.8, 3.04, -1.92], terracottaTrimMat);
    // Green PVC rain pipe on front face + grilled window + black ribbed plastic water tank on back roof!
    cylinder(gateS, 0.042, 0.042, 2.85, [6.4, 1.50, -0.38], bank.emeraldWall, 6);
    addLocalGrilledWindow(gateS, 7.8, 1.65, -0.44, 1.35, 1.05, 0, true);
    cylinder(gateS, 0.56, 0.58, 1.18, [8.6, 3.70, -2.75], bank.waterTank, 12);
    cylinder(gateS, 0.22, 0.24, 0.14, [8.6, 4.35, -2.75], bank.waterTank, 10);
    const guardW = gWorld(7.8, -2.0);
    addOBB(guardW.x, guardW.z, 4.9, 3.2, gYaw, 3.2);

    // North-Wing Gate Concrete Canopy + Authentic `প্রাক্তন ছাত্র সমিতি` Alumni Reunion Banner (`step_20` & `step_42`!)
    box(gateS, [6.8, 2.85, 2.6], [-8.8, 1.42, -1.45], jncPlasterGreyMat);
    box(gateS, [7.2, 0.22, 3.0], [-8.8, 2.94, -1.35], bank.concrete);
    const alumniBannerMat = new THREE.MeshStandardMaterial({ map: makeUccCoachingBoardTex('alumni_reunion'), roughness: 0.72, metalness: 0.02 });
    const alumniMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.30, 0.12), alumniBannerMat);
    alumniMesh.position.set(-8.8, 4.96, 0.12);
    alumniMesh.castShadow = true;
    gateD.add(alumniMesh);
    // Authentic `AZIZUL'S ENGLISH BATCH` Blue-Yellow Wall Sign + 3 Hanging Yellow Price Banners (`১৩৫`, `৭৯১`, `৬৯৯`) North of Gate (`step_42`!)
    addSignBox(gateD, bank, {
      title: 'AZIZUL\'S ENGLISH BATCH',
      subtitle: 'HSC & SSC · কমার্স কলেজ রোড',
      bg: '#1e3a8a', fg: '#fde047', accent: '#ffffff', width: 420, height: 150, align: 'center',
      dayEmissive: 0.0, nightEmissive: 0.12,
    }, [-14.8, 1.18, 0.26], 0, 2.55, 0.96);
    // Braided horizontal steel wire + rope tie-loops suspending the 3 yellow promotional price banners (`১৩৫`, `৭৯১`, `৬৯৯`) with subtle wind sway!
    rodBetween(gateS, [-15.2, 3.32, 0.45], [-7.8, 3.32, 0.45], 0.012, ironFenceMat, 4);
    for (const [bxP, priceTxt, subTxt, ph] of [
      [-13.8, '১৩৫', 'খাঁটি গুঁড়া দুধ', 0.4],
      [-11.6, '৭৯১', 'ফ্রেশ সয়াবিন তেল', 1.7],
      [-9.4, '৬৯৯', 'গরুর মাংস · স্বপ্ন', 3.1],
    ]) {
      rodBetween(gateS, [bxP - 0.65, 3.32, 0.45], [bxP - 0.65, 3.22, 0.45], 0.008, ironFenceMat, 4);
      rodBetween(gateS, [bxP + 0.65, 3.32, 0.45], [bxP + 0.65, 3.22, 0.45], 0.008, ironFenceMat, 4);
      const yBnr = addSignBox(gateD, bank, {
        title: priceTxt + '/-',
        subtitle: subTxt,
        bg: '#eab308', fg: '#7f1d1d', accent: '#1e293b', width: 220, height: 165, align: 'center',
        dayEmissive: 0.0, nightEmissive: 0.04,
      }, [bxP, 2.72, 0.45], 0, 1.72, 1.12);
      if (yBnr) swayingBanners.push({ mesh: yBnr, baseRx: 0, phase: ph });
    }
    // Weathered academic coaching poster panel pasted along North boundary wall face (`step_42_shot_1.png`!)
    const nWallPost = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 1.48), gatePosterWrapMat);
    nWallPost.position.set(-7.15, 1.12, 0.18);
    gateD.add(nWallPost);

    // Inside South Boundary Wall (`step_32_shot_1.png`): Green-Trimmed Pitched-Roof Campus Shed + `BCS অদিতি` Banner!
    {
      const sdG = new THREE.Group();
      sdG.position.set(-161.2, 0.14, -440.2);
      sdG.rotation.y = gYaw;
      staticG.add(sdG);
      box(sdG, [5.2, 2.65, 3.4], [0, 1.32, 0], colonialCreamMat);
      box(sdG, [5.5, 0.22, 3.7], [0, 2.72, 0], bank.emeraldWall);
      for (const rxS of [-2.4, -0.8, 0.8, 2.4]) {
        rodBetween(sdG, [rxS, 2.86, -1.85], [rxS, 3.16, 1.92], 0.036, teakWoodMat, 4);
      }
      const sdRoof = box(sdG, [5.7, 0.10, 3.9], [0, 3.05, 0], bank.corrugatedTin, { uvScale: 1.8 });
      sdRoof.rotation.x = 0.14;
      const bcsMat = new THREE.MeshStandardMaterial({ map: makeUccCoachingBoardTex('bcs_oditi'), roughness: 0.72 });
      const bcsM = new THREE.Mesh(new THREE.BoxGeometry(5.1, 1.12, 0.10), bcsMat);
      bcsM.position.set(0, 3.55, 1.86);
      dynamicG.add(bcsM);
      bcsM.position.set(-162.8, 3.68, -440.2);
      bcsM.rotation.y = gYaw;
      addOBB(-161.2, -440.2, 5.2, 3.4, gYaw, 3.4);
    }

    // Outside South Boundary Wall (`step_32_shot_1.png`): Rustic Bamboo-and-Tin Roadside `UCC` Student Info Kiosk! (Zero new vehicles!)
    {
      const kkG = new THREE.Group();
      kkG.position.set(-167.0, 0.16, -432.6);
      kkG.rotation.y = gYaw;
      staticG.add(kkG);
      const kkD = new THREE.Group();
      kkD.position.set(-167.0, 0.16, -432.6);
      kkD.rotation.y = gYaw;
      dynamicG.add(kkD);
      // Bamboo corner & front support posts + diagonal bamboo rafters & horizontal eaves purlin (`step_32_shot_1.png`!)
      for (const bxK of [-3.6, -1.2, 1.2, 3.6]) {
        cylinder(kkG, 0.048, 0.056, 2.55, [bxK, 1.28, 0.92], bambooPostMat, 6);
        cylinder(kkG, 0.048, 0.056, 2.75, [bxK, 1.38, -0.78], bambooPostMat, 6);
        rodBetween(kkG, [bxK, 2.72, -0.82], [bxK, 2.48, 0.98], 0.032, bambooPostMat, 5);
      }
      rodBetween(kkG, [-3.75, 2.50, 0.92], [3.75, 2.50, 0.92], 0.034, bambooPostMat, 5);
      // Sloped corrugated tin roof overhang + photoreal peeling poster backing + counter table with stacked prospectus piles!
      const kRoof = box(kkG, [7.9, 0.09, 2.42], [0, 2.66, 0.10], bank.corrugatedTin, { uvScale: 1.8 });
      kRoof.rotation.x = 0.16;
      box(kkG, [7.4, 2.15, 0.10], [0, 1.08, -0.72], jncPlasterGreyMat);
      const kBackPost = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.92), gatePosterWrapMat);
      kBackPost.position.set(0, 1.10, -0.64);
      kkD.add(kBackPost);
      box(kkG, [5.8, 0.78, 0.56], [0, 0.39, -0.18], lightWoodMat);
      box(kkG, [5.85, 0.04, 0.60], [0, 0.80, -0.18], bank.acpBlue);
      // Stacked UCC prospectus/admission booklets on counter (`step_32` student info desk detail!)
      for (const [pxB, pCol] of [[-1.8, bank.modernWhite], [-1.35, bank.acpYellow], [0.85, bank.modernWhite], [1.42, bank.acpRed]]) {
        box(kkG, [0.32, 0.14, 0.24], [pxB, 0.89, -0.18], pCol);
      }
      // Iconic repeated Yellow/Red/White `"UCC · UCC · UCC"` Kiosk Roof Fascia (`step_32_shot_1.png`!)
      const uccStripMat = new THREE.MeshStandardMaterial({ map: makeUccCoachingBoardTex('ucc_kiosk_strip'), roughness: 0.64 });
      const uccStrip = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.86, 0.10), uccStripMat);
      uccStrip.position.set(0, 2.38, 1.02);
      uccStrip.castShadow = true;
      kkD.add(uccStrip);
      addOBB(-167.0, -432.6, 7.6, 1.5, gYaw, 2.8);
    }

    // Lush Mature Green Shade Trees Towering Directly Behind Guard Room & `BCS অদিতি` Shed (`step_20` & `step_32` exact skyline!)
    tripoFoliage.add(TRIPO_BAKUL_URL, -158.0, 0.14, -445.5, 10.2, 1.2, { swayAmp: 0.024, maxDist: 225 });
    tripoFoliage.add(KHULNA_LEANING_RAINTREE_URL, -156.5, 0.14, -434.2, 9.6, 2.6, { swayAmp: 0.026, maxDist: 225 });
    tripoFoliage.add(PIONEER_FOXTAIL_PALM_URL, -153.5, 0.14, -448.8, 9.2, 0.4, { swayAmp: 0.032, maxDist: 215 });

    // South-West Campus Edge 2-Story Light-Grey Building with Teal-Green Roof Trim & Brown Louvers (`step_32_shot_1.png` right!)
    {
      const egG = new THREE.Group();
      egG.position.set(-161.4, 0, -419.4);
      egG.rotation.y = gYaw;
      staticG.add(egG);
      box(egG, [9.2, 6.2, 6.2], [0, 3.10, 0], lightGreyEdgeMat);
      box(egG, [9.55, 0.38, 6.55], [0, 6.32, 0], tealCopingMat);
      box(egG, [9.35, 0.20, 6.35], [0, 3.22, 0], bank.concrete);
      for (const wxE of [-2.8, 0, 2.8]) {
        addLocalGrilledWindow(egG, wxE, 4.75, 3.12, 1.75, 1.38, 0, wxE === 0);
        box(egG, [2.15, 2.25, 0.12], [wxE, 1.25, 3.08], teakWoodMat);
      }
      // North & South end windows, cream corner pilasters, exterior PVC drainpipe & rooftop rail on 2F light-grey building (`step_32`!)
      for (const sEnd of [-1, 1]) {
        box(egG, [0.28, 6.22, 0.28], [sEnd * 4.55, 3.10, 3.06], colonialCreamMat);
        addLocalGrilledWindow(egG, sEnd * 4.62, 4.75, 0.8, 1.65, 1.35, sEnd * Math.PI * 0.5, false);
        addLocalGrilledWindow(egG, sEnd * 4.62, 4.75, -1.4, 1.55, 1.35, sEnd * Math.PI * 0.5, sEnd < 0);
      }
      cylinder(egG, 0.042, 0.042, 6.1, [-4.38, 3.05, 3.16], bank.concrete, 6);
      box(egG, [9.25, 0.05, 0.05], [0, 6.95, 3.10], ironFenceMat);
      for (let rxE = -4.4; rxE <= 4.41; rxE += 2.2) {
        box(egG, [0.05, 0.55, 0.05], [rxE, 6.68, 3.10], ironFenceMat);
      }
      addOBB(-161.4, -419.4, 9.4, 6.4, gYaw, 6.6);
    }

    // 4b-2. (Merged into real 1:1 48m East-West 4-Story Cream & Terracotta-Orange North-West Wing in section 4f below;
    //        its detailed terracotta-pilastered West gable rises cleanly behind the `A K C C` Main Gate!)

    // 4b-3. 5-Story Modern Cream-Grey 1K SPLIT-FACE STONE-CLAD Corner Tower + Red Multi-Story Neighbor (`step_20` & `step_34`!)
    {
      const ntX = -153.2, ntZ = -498.5;
      const ntG = new THREE.Group();
      ntG.position.set(ntX, 0, ntZ);
      ntG.rotation.y = gYaw;
      staticG.add(ntG);
      box(ntG, [13.2, 16.5, 9.2], [0, 8.25, 0], lightGreyEdgeMat);
      // True 1K Photorealistic Split-Face Stacked Stone Vertical Architectural Piers (`khulna_split_stone_facade.webp`!)
      for (const pxT of [-6.0, 0.0, 6.0]) {
        box(ntG, [1.52, 16.6, 9.58], [pxT, 8.3, 0], splitStoneMat, { uvScale: 1.85 });
      }
      for (let fl = 0; fl < 5; fl++) {
        const fyT = 1.65 + fl * 3.22;
        box(ntG, [13.62, 0.34, 9.72], [0, fyT + 1.48, 0], colonialCreamMat);
        for (const wxT of [-3.0, 3.0]) {
          // Recessed sky-reflective blue apartment glazing + sleek modern glass-and-stainless-steel balcony railing (`step_34_shot_1.png`!)
          box(ntG, [3.85, 1.68, 0.12], [wxT, fyT + 0.25, 4.66], fl % 2 === 0 ? bank.mezWindow : bank.mezWindowLit, { castShadow: false });
          box(ntG, [3.95, 0.72, 0.06], [wxT, fyT - 0.88, 4.86], bank.glassClearTint, { castShadow: false });
          box(ntG, [4.02, 0.055, 0.08], [wxT, fyT - 0.48, 4.86], bank.stainlessChrome);
          box(ntG, [4.02, 0.035, 0.06], [wxT, fyT - 0.72, 4.86], bank.stainlessChrome);
          for (const bxR of [-1.85, 0.0, 1.85]) {
            box(ntG, [0.045, 0.82, 0.06], [wxT + bxR, fyT - 0.88, 4.86], bank.stainlessChrome);
          }
        }
        if (fl % 2 === 1) addSplitAcUnit(ntG, bank, [0.0, fyT + 0.1, 4.86], 0);
      }
      box(ntG, [13.68, 0.55, 9.78], [0, 16.75, 0], bank.darkConcrete);
      // Rooftop stair headroom (`চিলেকোঠা`) & black Gazi water tank
      box(ntG, [3.2, 2.35, 2.8], [-2.4, 17.95, -1.2], colonialCreamMat);
      box(ntG, [3.5, 0.16, 3.1], [-2.4, 19.16, -1.2], bank.darkConcrete);
      cylinder(ntG, 0.68, 0.70, 1.38, [3.2, 17.72, -1.4], bank.waterTank, 12);
      addOBB(ntX, ntZ, 13.5, 9.6, gYaw, 17.5);

      // Red Multi-Story Commercial-Residential Building relocated cleanly to North side of Shamsur Rahman Rd West (leaves Upper Jessore Rd 100% WIDE OPEN!)
      const rdX = -212.0, rdZ = -530.5;
      const rdG = new THREE.Group();
      rdG.position.set(rdX, 0, rdZ);
      rdG.rotation.y = 0;
      staticG.add(rdG);
      box(rdG, [12.4, 13.8, 8.8], [0, 6.9, 0], jncHeritageRedMat);
      for (let fl = 0; fl < 4; fl++) {
        const fyR = 1.65 + fl * 3.30;
        box(rdG, [12.75, 0.26, 9.1], [0, fyR + 1.48, 0], colonialCreamMat);
        for (const wxR of [-3.6, 0, 3.6]) {
          addLocalGrilledWindow(rdG, wxR, fyR, 4.46, 1.82, 1.42, 0, fl % 2 === 1);
        }
      }
      addOBB(rdX, rdZ, 12.8, 9.2, 0, 14.5);
    }

    // North Gate Pillars & Curved Arch onto Upper Jessore Rd (-118.0, -503.0)
    for (const side of [-1, 1]) {
      box(staticG, [1.15, 4.7, 1.15], [-118.0 + side * 4.2, 2.35, N_Z], porticoBrickMat);
      addOBB(-118.0 + side * 4.2, N_Z, 1.25, 1.25, 0, 4.9);
    }
    addTrueArchSpandrel(staticG, {
      span: 7.25, height: 1.15, depth: 0.78, archRise: 0.70,
      pos: [-118.0, 3.85, N_Z], rotY: 0, mat: colonialCreamMat,
    });
    addSignBox(dynamicG, bank, {
      title: 'আযম খান সরকারি কমার্স কলেজ (উত্তর গেট)',
      subtitle: 'আপার যশোর রোড প্রবেশপথ · খুলনা',
      bg: '#064e3b', accent: '#fde047', width: 640, height: 144, align: 'center',
    }, [-118.0, 4.48, N_Z - 0.45], Math.PI, 8.2, 0.94);

    // 4c. REAL 1:1 CAMPUS SHAHEED MINAR (`step_28_shot_1.png` — NW Entrance Plaza, -153.5, -468.2, faces South!)
    //     5-pillar stark-white concrete frames (3-column forward-tilted central frame + 2 medium + 2 small outer frames),
    //     thin vertical silver rods, thin CRIMSON-RED OUTLINED circular metal ring behind center,
    //     atop a 5-stepped brick-red tiled plinth (#8b3b3b) with low red-brick side parapets & silver crest rail!
    {
      const smx = -153.5;
      const smz = -468.2;
      const smS = new THREE.Group();
      smS.position.set(smx, 0, smz);
      staticG.add(smS);
      const smD = new THREE.Group();
      smD.position.set(smx, 0, smz);
      dynamicG.add(smD);

      const minarTileTex = makeShaheedBrickTileTex();
      const minarBrickRedMat = new THREE.MeshStandardMaterial({ map: minarTileTex, roughness: 0.76, metalness: 0.04 });
      attachDerivedPBRMaps(minarBrickRedMat, minarTileTex, { strength: 1.45, roughBase: 0.76, normalScale: 0.48 });
      const minarForecourtMat = new THREE.MeshStandardMaterial({ map: minarTileTex, color: 0xebd0ca, roughness: 0.82, metalness: 0.02 });
      attachDerivedPBRMaps(minarForecourtMat, minarTileTex, { strength: 1.25, roughBase: 0.82, normalScale: 0.42 });
      const minarWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.56, metalness: 0.02 });
      const minarSunRingMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.35 });

      // Brick-red ceramic tiled memorial forecourt pad right in front of the 5 steps (`step_28_shot_1.png`!)
      box(smS, [9.8, 0.172, 5.2], [0, 0.086, 5.4], minarForecourtMat, { castShadow: false, uvScale: 1.45 });
      addWalkableSlab(smx, smz + 5.4, 10.0, 5.4, 0, 0.175);

      // 5 crisp stepped brick-red ceramic tiled risers climbing from y = 0.165 to podiumTopY = 0.965
      const stepCount = 5;
      const stepH = 0.16;
      const podiumTopY = 0.165 + stepCount * stepH; // 0.965m
      for (let s = 0; s < stepCount; s++) {
        const sy = 0.165 + (s + 0.5) * stepH;
        const frontZ = 3.05 - s * 0.34;
        const backZ = -2.65;
        const sd = frontZ - backZ;
        box(smS, [8.6, stepH, sd], [0, sy, (frontZ + backZ) * 0.5], minarBrickRedMat, { uvScale: 1.35 });
        // Subtle crisp darker mortar nosing line under each brick riser
        box(smS, [8.62, 0.022, 0.04], [0, sy - stepH * 0.46, frontZ + 0.01], bank.darkConcrete, { castShadow: false });
      }
      // Respectful Marigold & Crimson-Rose Circular Floral Wreath Tribute (`পুষ্পস্তবক`) resting at base of central columns
      {
        const wMatG = new THREE.MeshStandardMaterial({ color: 0x2d6a22, roughness: 0.88 });
        const wMatM = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 });
        const wMatR = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68 });
        const wrBase = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 22), wMatG);
        wrBase.rotation.x = Math.PI * 0.5 - 0.18;
        wrBase.position.set(0.0, podiumTopY + 0.14, 1.05);
        smS.add(wrBase);
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          const b = new THREE.Mesh(new THREE.SphereGeometry(0.068, 6, 5), k % 2 === 0 ? wMatM : wMatR);
          b.position.set(Math.cos(a) * 0.42, podiumTopY + 0.19 - Math.sin(a) * 0.075, 1.05 + Math.sin(a) * 0.42);
          smS.add(b);
        }
      }
      addWalkableSlab(smx, smz + 0.2, 8.8, 6.0, 0, 0.48);
      addOBB(smx, smz - 0.5, 8.4, 3.8, 0, 5.8);

      // Low brick-red side & rear parapet walls with tiny silver diamond/spear cresting rail (`step_28_shot_1.png`!)
      for (const sSide of [-1, 1]) {
        box(smS, [0.28, 0.54, 4.35], [sSide * 4.16, podiumTopY + 0.27, -0.45], minarBrickRedMat);
        rodBetween(smS, [sSide * 4.16, podiumTopY + 0.72, -2.55], [sSide * 4.16, podiumTopY + 0.72, 1.65], 0.016, bank.stainlessChrome, 5);
        for (let rz = -2.45; rz <= 1.56; rz += 0.32) {
          cylinder(smS, 0.008, 0.014, 0.22, [sSide * 4.16, podiumTopY + 0.65, rz], bank.stainlessChrome, 4);
        }
      }
      box(smS, [8.6, 0.46, 0.26], [0, podiumTopY + 0.23, -2.52], minarBrickRedMat);

      // Helper for rectangular white concrete flanking frame arches with thin vertical silver rods
      const addFlankMinarFrame = (lx, lz, w, h, yaw) => {
        const fg = new THREE.Group();
        fg.position.set(lx, podiumTopY, lz);
        fg.rotation.y = yaw;
        smS.add(fg);
        const colT = 0.25, colD = 0.26;
        box(fg, [colT, h, colD], [-w * 0.5 + colT * 0.5, h * 0.5, 0], minarWhiteMat);
        box(fg, [colT, h, colD], [w * 0.5 - colT * 0.5, h * 0.5, 0], minarWhiteMat);
        box(fg, [w, colT * 0.96, colD], [0, h - colT * 0.48, 0], minarWhiteMat);
        const innerW = w - colT * 2;
        for (let k = 1; k <= 3; k++) {
          const rx = -innerW * 0.5 + (innerW * k) / 4;
          cylinder(fg, 0.014, 0.014, h - colT, [rx, (h - colT) * 0.5, 0], bank.stainlessChrome, 5);
        }
        for (const ry of [h * 0.33, h * 0.66]) {
          box(fg, [innerW, 0.024, 0.024], [0, ry, 0], bank.stainlessChrome, { castShadow: false });
        }
      };

      // 2 Small outer frames + 2 Medium inner flanking frames (`step_28_shot_1.png`!)
      addFlankMinarFrame(-3.26, 0.35, 0.96, 2.02, 0.22);
      addFlankMinarFrame(-2.14, 0.02, 1.06, 2.98, 0.13);
      addFlankMinarFrame(2.14, 0.02, 1.06, 2.98, -0.13);
      addFlankMinarFrame(3.26, 0.35, 0.96, 2.02, -0.22);

      // Tall central 3-COLUMN SPLIT white concrete frame with signature FORWARD-TILTED TOP CAP (`step_28_shot_1.png`!)
      {
        const cg = new THREE.Group();
        cg.position.set(0, podiumTopY, -0.35);
        smS.add(cg);
        const baseH = 4.08;
        const colW = 0.34, colD = 0.32;
        for (const cxM of [-1.02, 0.0, 1.02]) {
          box(cg, [colW, baseH, colD], [cxM, baseH * 0.5, 0], minarWhiteMat);
          // Forward-tilted upper rib (`+Z` lean ~38 deg) forming the iconic bent Shaheed Minar head!
          const rib = new THREE.Group();
          rib.position.set(cxM, baseH - 0.05, 0);
          rib.rotation.x = 0.66;
          box(rib, [colW, 1.48, colD], [0, 0.72, 0], minarWhiteMat);
          cg.add(rib);
        }
        // Horizontal top beam joining the 3 tilted upper ribs at the front edge (`z = sin(0.66)*1.42, y = baseH + cos(0.66)*1.42`)
        const tiltY = baseH - 0.05 + Math.cos(0.66) * 1.40;
        const tiltZ = Math.sin(0.66) * 1.40;
        const capBar = box(cg, [2.38, 0.32, 0.34], [0, tiltY, tiltZ], minarWhiteMat);
        capBar.rotation.x = 0.66;
        // Subtle lower miter band at the bend knee
        box(cg, [2.36, 0.14, 0.32], [0, baseH - 0.02, 0.02], minarWhiteMat);

        // Thin vertical silver metal rods spanning BOTH central bays + horizontal bracing rods
        for (const bayC of [-0.51, 0.51]) {
          for (const roff of [-0.20, 0.0, 0.20]) {
            cylinder(cg, 0.015, 0.015, baseH - 0.06, [bayC + roff, (baseH - 0.06) * 0.5, 0], bank.stainlessChrome, 5);
          }
          for (const ry of [1.05, 2.15, 3.20]) {
            box(cg, [0.68, 0.025, 0.025], [bayC, ry, 0], bank.stainlessChrome, { castShadow: false });
          }
        }
        // Signature THIN RED-OUTLINED circular metal ring mounted behind the 3 central columns (`step_28_shot_1.png`!)
        const redRing = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.055, 10, 40), minarSunRingMat);
        redRing.position.set(0, 2.22, -0.28);
        redRing.castShadow = true;
        cg.add(redRing);
        // Subtle inner thin silver crossbar supporting the red ring
        box(cg, [2.46, 0.032, 0.032], [0, 2.22, -0.28], bank.stainlessChrome, { castShadow: false });
        box(cg, [0.032, 2.46, 0.032], [0, 2.22, -0.28], bank.stainlessChrome, { castShadow: false });
      }

      // Lush sculpted 3D botanical boxwood hedges framing West & East flanks (`step_28_shot_1.png` — real Tripo GLB foliage!)
      const addTrimmedBoxwoodRow = (hx0, hz0, len, rotY) => {
        const cnt = Math.max(3, Math.round(len / 1.15));
        const cs = Math.cos(rotY), sn = Math.sin(rotY);
        for (let i = 0; i < cnt; i++) {
          const off = -len * 0.45 + (i / Math.max(1, cnt - 1)) * len * 0.90;
          const bx = hx0 + off * sn;
          const bz = hz0 + off * cs;
          tripoFoliage.add(TRIPO_HEDGE_URL, bx, 0.15, bz, 1.12 + (i % 3) * 0.08, rotY + (i % 2) * Math.PI * 0.5, { swayAmp: 0.012, maxDist: 195 });
        }
      };
      addTrimmedBoxwoodRow(smx - 5.45, smz + 1.4, 7.2, 0);
      addTrimmedBoxwoodRow(smx + 5.65, smz + 4.8, 3.8, 0);
      addOBB(smx - 5.45, smz + 1.4, 0.92, 7.2, 0, 1.2);

      // Modest dark-granite memorial plaque at front-left base of steps
      addSignBox(smD, bank, {
        title: 'শহীদ মিনার · আযম খান সরকারি কমার্স কলেজ',
        subtitle: 'মহান একুশের অমর স্মৃতির প্রতি শ্রদ্ধা',
        bg: '#1e1b22', fg: '#f8fafc', accent: '#dc2626', width: 460, height: 96, align: 'center',
      }, [-2.6, 0.66, 3.16], 0, 2.55, 0.46);

      addCampusGlobeLamp(smx - 4.8, smz + 3.8, 3.7, 0.16);
      addWarmLightSpill(dynamicG, smx, 0.18, smz + 4.0, 10.5, 7.2, 0, 0.0, 0.38);
      // Lush tall green tropical canopy framing behind Shaheed Minar (`step_28_shot_1.png`!)
      tripoFoliage.add(TRIPO_BAKUL_URL, -160.2, 0.14, -472.2, 11.4, 0.8, { swayAmp: 0.024, maxDist: 225 });
      tripoFoliage.add(TRIPO_ASHOK_URL, -157.4, 0.14, -474.5, 11.8, 1.9, { swayAmp: 0.022, maxDist: 225 });

      // Tall Chrome Flagpole with Green & Red Bangladesh Flag standing cleanly east of memorial plaza
      const fx = -144.2, fz = -468.2;
      box(staticG, [1.8, 0.22, 1.8], [fx, 0.13, fz], bank.marbleWhite);
      box(staticG, [1.2, 0.20, 1.2], [fx, 0.34, fz], minarBrickRedMat);
      cylinder(staticG, 0.052, 0.082, 9.4, [fx, 4.9, fz], bank.stainlessChrome, 10);
      box(dynamicG, [2.1, 1.26, 0.04], [fx + 1.08, 8.95, fz], bank.emeraldWall);
      const redSun = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.055, 16), bank.acpRed);
      redSun.rotation.x = Math.PI * 0.5;
      redSun.position.set(fx + 0.95, 8.95, fz);
      dynamicG.add(redSun);
      addCircle(fx, fz, 0.26, 9.8);
    }

    // 4d. REAL 1:1 WALK-IN 2-STORY `আযম খান কমার্স কলেজ জামে মসজিদ` ON EAST EDGE (`step_34_shot_1.png`!)
    //     Location: (-54.0, -449.5, rotY = -Math.PI*0.5, faces WEST across the open green sports field!).
    //     NO big turquoise sphere dome! Flat concrete roof, warm glazed terracotta-brick ceramic wall tiles,
    //     white horizontal tiled signboard, white-tiled CUSPED MOORISH ARCHES, colorful minaret tile plaques on 2F piers,
    //     concrete entry sahn, weathered cream gateposts & swung-open MAROON-RED iron double gate!
    {
      const mqx = -54.0, mqz = -449.5;
      const mqRot = -Math.PI * 0.5; // local +Z faces WEST (-X world), local +X faces NORTH (-Z world)
      const mqY = 0.26;
      const mqCos = Math.cos(mqRot), mqSin = Math.sin(mqRot);
      const mqWorld = (lx, lz) => ({ x: mqx + lx * mqCos + lz * mqSin, z: mqz - lx * mqSin + lz * mqCos });

      const mqS = new THREE.Group();
      mqS.position.set(mqx, 0, mqz);
      mqS.rotation.y = mqRot;
      staticG.add(mqS);
      const mqD = new THREE.Group();
      mqD.position.set(mqx, 0, mqz);
      mqD.rotation.y = mqRot;
      dynamicG.add(mqD);

      // Glazed terracotta-brick ceramic tile PBR material (`step_34_shot_1.png`!)
      const mqTileTex = makeMosqueTerracottaTileTex();
      const mqTileMat = new THREE.MeshStandardMaterial({ map: mqTileTex, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.85 });
      attachDerivedPBRMaps(mqTileMat, mqTileTex, { strength: 1.45, roughBase: 0.42, normalScale: 0.52 });
      ultraReflectiveMats.push(mqTileMat);
      const mqWhiteTileMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.34, metalness: 0.05 });
      const mqGateMaroonMat = new THREE.MeshStandardMaterial({ color: 0x8a3324, roughness: 0.54, metalness: 0.52 });
      const mqPostTex = makeWeatheredMosquePostTex();
      const mqPostWeathMat = new THREE.MeshStandardMaterial({ map: mqPostTex, roughness: 0.90, metalness: 0.02 });
      attachDerivedPBRMaps(mqPostWeathMat, mqPostTex, { strength: 1.55, roughBase: 0.90, normalScale: 0.58 });
      const mqSahnTex = makeMosqueSahnTex();
      const mqSahnMat = new THREE.MeshStandardMaterial({ map: mqSahnTex, roughness: 0.86, metalness: 0.02 });
      attachDerivedPBRMaps(mqSahnMat, mqSahnTex, { strength: 1.35, roughBase: 0.86, normalScale: 0.44 });
      const mqOrnGrilleMat = new THREE.MeshStandardMaterial({
        map: makeMosqueOrnamentalGrilleTex(), transparent: true, alphaTest: 0.38, roughness: 0.40, metalness: 0.62, side: THREE.DoubleSide,
      });
      const mqGrilleMat = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.42, metalness: 0.62 });
      const mqCollapsibleMat = new THREE.MeshStandardMaterial({ color: 0xd9d3be, roughness: 0.48, metalness: 0.55 });
      const mqMahoganyMat = new THREE.MeshStandardMaterial({ color: 0x4f2115, roughness: 0.44, metalness: 0.08 });
      const mqOchreDadoMat = makeJncPbrPlaster('#c9a24b', 58632, { rough: 0.72, streak: 0.14 });
      const mqMinaretPlaqueMat = new THREE.MeshStandardMaterial({ map: makeMosqueMinaretPlaqueTex(), roughness: 0.30, metalness: 0.06 });
      const mqMedallionMat = new THREE.MeshStandardMaterial({ color: 0x4b5c78, roughness: 0.36, metalness: 0.18 });
      const mqInteriorWallMat = makeJncPbrPlaster('#eae4d7', 58633, { rough: 0.82, streak: 0.10 });
      const mqRecessDarkMat = new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.92 });

      // True Cusped Moorish / Ogee Multi-Foil Arch Spandrel helper (`step_34_shot_1.png`!)
      const addCuspedMosqueArch = (parent, span, height, depth, pos, mat) => {
        const hw = span * 0.5;
        const sh = new THREE.Shape();
        sh.moveTo(-hw, 0);
        sh.lineTo(-hw, height);
        sh.lineTo(hw, height);
        sh.lineTo(hw, 0);
        // Right shoulder -> lower lobe -> inner cusp -> pointed ogee crown -> left cusp -> left lobe -> left shoulder
        const pts = [
          [hw * 0.86, 0.0],
          [hw * 0.82, 0.34],
          [hw * 0.64, 0.56],
          [hw * 0.44, 0.62],
          [hw * 0.36, 0.86],
          [hw * 0.16, 1.06],
          [0.0, 1.24],
          [-hw * 0.16, 1.06],
          [-hw * 0.36, 0.86],
          [-hw * 0.44, 0.62],
          [-hw * 0.64, 0.56],
          [-hw * 0.82, 0.34],
          [-hw * 0.86, 0.0],
        ];
        for (const [px, py] of pts) sh.lineTo(px, py);
        sh.closePath();
        const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
        geo.translate(0, 0, -depth * 0.5);
        const msh = new THREE.Mesh(geo, mat);
        msh.position.set(pos[0], pos[1], pos[2]);
        msh.castShadow = true;
        msh.receiveShadow = true;
        parent.add(msh);
      };

      // Paved troweled weathered grey concrete entry sahn (`উঠান`, `step_34_shot_1.png`!) & Prayer Hall Floor Slab
      box(mqS, [16.2, 0.20, 5.0], [0, 0.10, 7.8], mqSahnMat, { castShadow: false, uvScale: 4.8 });
      box(mqS, [15.8, mqY, 11.4], [0, mqY * 0.5, 0], mqWhiteTileMat, { castShadow: false });
      box(mqS, [13.8, 0.03, 7.8], [0, mqY + 0.015, -1.2], prayerCarpetMat, { castShadow: false });
      // Narrow emerald entry runner strip across GF veranda threshold (`step_34_shot_1.png`!)
      box(mqS, [14.2, 0.025, 0.85], [0, mqY + 0.013, 4.95], bank.emeraldWall, { castShadow: false });
      const sahnW = mqWorld(0, 2.2);
      addWalkableSlab(sahnW.x, sahnW.z, 16.4, 16.2, mqRot, mqY);

      const gfH = 3.82;
      const fl2Y = mqY + gfH; // 4.08
      const fl2H = 3.75;
      const roofY = fl2Y + fl2H; // 7.83

      // Solid Rear (-Z local -> East world) & Side Walls across BOTH stories (terracotta front returns + warm cream plaster sides)
      box(mqS, [15.6, gfH + fl2H, 0.34], [0, mqY + (gfH + fl2H) * 0.5, -5.5], mqInteriorWallMat);
      const rearW = mqWorld(0, -5.5);
      addOBB(rearW.x, rearW.z, 15.6, 0.42, mqRot, 8.6);
      // Warm decorative ochre interior dado along inner walls & mihrab alcove hint
      box(mqS, [15.0, 0.95, 0.06], [0, mqY + 0.48, -5.28], mqOchreDadoMat, { castShadow: false });
      for (const sSide of [-1, 1]) {
        box(mqS, [0.34, gfH + fl2H, 11.2], [sSide * 7.65, mqY + (gfH + fl2H) * 0.5, 0], mqInteriorWallMat);
        // Side grilled mosque windows so North/South facades are NEVER blank!
        for (const wzM of [-2.4, 1.8]) {
          addLocalGrilledWindow(mqS, sSide * 7.82, mqY + 1.95, wzM, 2.1, 1.55, sSide * Math.PI * 0.5, false);
          addLocalGrilledWindow(mqS, sSide * 7.82, fl2Y + 1.88, wzM, 2.1, 1.55, sSide * Math.PI * 0.5, true);
        }
        const sideW = mqWorld(sSide * 7.65, 0);
        addOBB(sideW.x, sideW.z, 0.42, 11.2, mqRot, 8.6);
      }

      // Recessed inner prayer-hall glass-and-mahogany doorway wall (lz = +2.85, leaving central bay wide open to walk onto carpet!)
      for (const bxM of [-4.8, 0.0, 4.8]) {
        if (bxM !== 0.0) {
          box(mqS, [4.6, gfH, 0.24], [bxM, mqY + gfH * 0.5, 2.85], mqInteriorWallMat);
          // Glossy mahogany double prayer door (`step_34_shot_1.png`!) with brushed aluminum frame
          box(mqS, [1.96, 2.48, 0.08], [bxM, mqY + 1.24, 2.98], bank.stainlessChrome);
          box(mqS, [1.78, 2.34, 0.09], [bxM, mqY + 1.20, 2.99], mqMahoganyMat);
          box(mqS, [0.58, 0.28, 0.02], [bxM, mqY + 1.72, 3.05], mqWhiteTileMat, { castShadow: false }); // crisp notice slip
          const dw = mqWorld(bxM, 2.85);
          addOBB(dw.x, dw.z, 4.4, 0.30, mqRot, fl2Y);
        } else {
          // Center bay: wide walkable portal with swung-open mahogany door leaves + Islamic Arabic lintel plaque (`step_34_shot_1.png`!)
          box(mqS, [1.2, gfH, 0.24], [-1.95, mqY + gfH * 0.5, 2.85], mqInteriorWallMat);
          box(mqS, [1.2, gfH, 0.24], [1.95, mqY + gfH * 0.5, 2.85], mqInteriorWallMat);
          box(mqS, [2.7, 1.28, 0.24], [0, mqY + 3.18, 2.85], mqInteriorWallMat);
          box(mqS, [0.98, 2.42, 0.07], [-1.32, mqY + 1.21, 2.28], mqMahoganyMat);
          box(mqS, [0.98, 2.42, 0.07], [1.32, mqY + 1.21, 2.28], mqMahoganyMat);
          addSignBox(mqD, bank, {
            title: 'নীরবতা ও পরিচ্ছন্নতা বজায় রাখুন',
            subtitle: 'জুতা নির্ধারিত র‍্যাকে রাখুন · মোবাইল সাইলেন্ট রাখুন',
            bg: '#f4f6f8', fg: '#064e3b', accent: '#d97706', width: 420, height: 96, align: 'center',
            dayEmissive: 0.02, nightEmissive: 0.24,
          }, [0, mqY + 2.82, 3.00], 0, 2.35, 0.42);
        }
      }
      // Authentic Teak Mosque Shoe-Rack (`জুতার তাক`) & Marble Wudu/Ablution Tap Bench (`ওজুখানা`) tucked neatly inside South/North veranda wings!
      box(mqS, [2.15, 0.96, 0.36], [-6.15, mqY + 0.48, 3.32], teakWoodMat);
      for (const syR of [0.24, 0.52, 0.80]) box(mqS, [2.05, 0.035, 0.38], [-6.15, mqY + syR, 3.34], lightWoodMat);
      box(mqS, [2.45, 0.44, 0.58], [6.05, mqY + 0.22, 3.45], mqWhiteTileMat);
      for (const txW of [5.25, 5.78, 6.32, 6.85]) {
        cylinder(mqS, 0.018, 0.022, 0.48, [txW, mqY + 0.68, 3.16], bank.stainlessChrome, 6);
        box(mqS, [0.04, 0.03, 0.14], [txW, mqY + 0.88, 3.23], bank.brass);
      }

      // FRONT GF TERRACOTTA-TILED PIERS + 3 WHITE-TILED CUSPED MOORISH ARCHES (`step_34_shot_1.png`!)
      const frontZ = 5.55;
      for (const pxM of [-7.25, -2.42, 2.42, 7.25]) {
        box(mqS, [1.02, gfH + fl2H, 0.44], [pxM, mqY + (gfH + fl2H) * 0.5, frontZ], mqTileMat, { uvScale: 1.45 });
        const pw = mqWorld(pxM, frontZ);
        addOBB(pw.x, pw.z, 1.06, 0.48, mqRot, 8.2);
      }
      // Upper GF terracotta frieze band right beneath the white signboard
      box(mqS, [15.6, 0.36, 0.42], [0, fl2Y - 0.18, frontZ], mqTileMat, { uvScale: 1.45 });

      for (const bxM of [-4.83, 0.0, 4.83]) {
        // White ceramic tiled cusped Moorish arch spandrel (`y = mqY + 2.18 .. mqY + 3.58`)
        addCuspedMosqueArch(mqS, 3.84, 1.44, 0.30, [bxM, mqY + 2.12, frontZ], mqWhiteTileMat);
        // Tiny blue-silver calligraphic square ceramic medallion tiles flanking each ogee arch (`step_34_shot_1.png`!)
        for (const ms of [-1.22, 1.22]) {
          box(mqS, [0.28, 0.34, 0.04], [bxM + ms, mqY + 3.18, frontZ + 0.16], mqMedallionMat, { castShadow: false });
          box(mqS, [0.20, 0.26, 0.05], [bxM + ms, mqY + 3.18, frontZ + 0.17], mqWhiteTileMat, { castShadow: false });
        }
        // Fine decorative white/silver metal lattice grille filling the arched tympanum (`y = 2.12..3.32`)
        for (const gy of [2.36, 2.64, 2.92]) {
          const gw = gy < 2.5 ? 3.25 : (gy < 2.8 ? 2.45 : 1.42);
          box(mqS, [gw, 0.024, 0.024], [bxM, mqY + gy, frontZ + 0.02], mqGrilleMat, { castShadow: false });
        }
        for (const gx of [-1.1, -0.55, 0, 0.55, 1.1]) {
          const gh = Math.abs(gx) < 0.2 ? 1.12 : (Math.abs(gx) < 0.7 ? 0.84 : 0.48);
          box(mqS, [0.024, gh, 0.024], [bxM + gx, mqY + 2.12 + gh * 0.5, frontZ + 0.02], mqGrilleMat, { castShadow: false });
        }
        // Horizontal bottom arch beam
        box(mqS, [3.84, 0.07, 0.26], [bxM, mqY + 2.12, frontZ], mqGrilleMat);
      }
      // Swung-open cream diamond-lattice collapsible iron gate tucked beside center-right pier (`step_34_shot_1.png`!)
      {
        const cgGrp = new THREE.Group();
        cgGrp.position.set(1.86, mqY, frontZ + 0.04);
        cgGrp.rotation.y = 0.14;
        mqS.add(cgGrp);
        box(cgGrp, [0.055, 0.055, 0.92], [0, 2.08, 0.46], mqCollapsibleMat);
        box(cgGrp, [0.055, 0.055, 0.92], [0, 0.08, 0.46], mqCollapsibleMat);
        for (let k = 0; k <= 5; k++) {
          box(cgGrp, [0.032, 2.04, 0.032], [0, 1.06, 0.04 + k * 0.168], mqCollapsibleMat);
        }
        for (const cyD of [0.55, 1.15, 1.68]) {
          rodBetween(cgGrp, [0, cyD - 0.18, 0.06], [0, cyD + 0.18, 0.86], 0.014, mqCollapsibleMat, 4);
          rodBetween(cgGrp, [0, cyD + 0.18, 0.06], [0, cyD - 0.18, 0.86], 0.014, mqCollapsibleMat, 4);
        }
      }

      // CRISP WHITE HORIZONTAL CERAMIC TILED SIGNBOARD BAND: `আযম খান কমার্স কলেজ জামে মসজিদ` (`step_34_shot_1.png`!)
      box(mqS, [15.9, 0.54, 0.52], [0, fl2Y + 0.22, frontZ + 0.08], mqWhiteTileMat);
      addSignBox(mqD, bank, {
        title: 'আযম খান কমার্স কলেজ জামে মসজিদ',
        subtitle: '',
        bg: '#f4f6f8', fg: '#1e293b', accent: '#cbd5e1', width: 920, height: 108, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.22,
      }, [0, fl2Y + 0.22, frontZ + 0.36], 0, 12.6, 0.50);

      // SECOND FLOOR: 3 Wide Ornate Grilled Prayer-Hall Windows + 4 Glazed Minaret Ceramic Tile Plaques (`step_34_shot_1.png`!)
      box(mqS, [15.6, 0.24, 11.4], [0, fl2Y - 0.06, 0], mqWhiteTileMat);
      box(mqS, [15.6, 0.62, 0.42], [0, fl2Y + 0.76, frontZ], mqTileMat, { uvScale: 1.45 });
      box(mqS, [15.6, 0.52, 0.42], [0, roofY - 0.26, frontZ], mqTileMat, { uvScale: 1.45 });

      // Colorful Glazed Islamic Minaret Ceramic Tile Plaques mounted on ALL 4 terracotta 2F piers!
      for (const pxM of [-7.25, -2.42, 2.42, 7.25]) {
        const plq = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.98), mqMinaretPlaqueMat);
        plq.position.set(pxM, fl2Y + 2.18, frontZ + 0.235);
        mqD.add(plq);
      }
      // 3 wide 2F dark recessed windows fitted with authentic Bengali geometric diamond-and-arch wrought-iron grilles (`step_34_shot_1.png`!)
      for (const bxM of [-4.83, 0.0, 4.83]) {
        box(mqS, [3.84, 2.38, 0.14], [bxM, fl2Y + 2.22, frontZ - 0.08], mqRecessDarkMat, { castShadow: false });
        const grPane = new THREE.Mesh(new THREE.PlaneGeometry(3.82, 2.34), mqOrnGrilleMat);
        grPane.position.set(bxM, fl2Y + 2.22, frontZ + 0.08);
        mqD.add(grPane);
        // Subtle glowing warm prayer-hall strip inside window depth for night realism
        box(mqD, [2.6, 0.06, 0.06], [bxM, fl2Y + 3.22, frontZ - 0.01], bank.lampGlow, { castShadow: false });
      }

      // Clean Flat Concrete Roof Slab + Terracotta-Tiled Parapet (NO big turquoise dome!)
      box(mqS, [16.0, 0.34, 11.8], [0, roofY + 0.14, 0], mqWhiteTileMat);
      box(mqS, [16.1, 0.72, 0.32], [0, roofY + 0.66, frontZ + 0.02], mqTileMat, { uvScale: 1.45 });
      box(mqS, [16.1, 0.16, 0.42], [0, roofY + 1.08, frontZ + 0.04], mqWhiteTileMat);
      box(mqS, [16.0, 0.58, 0.26], [0, roofY + 0.58, -5.65], mqInteriorWallMat);
      for (const sSide of [-1, 1]) {
        box(mqS, [0.28, 0.58, 11.4], [sSide * 7.82, roofY + 0.58, 0], mqInteriorWallMat);
      }
      // Subtle rooftop Gazi water tank for wudu (ablution) & twin white PA horn loudspeakers (`মাইক`) on slender steel mast!
      cylinder(mqS, 0.62, 0.64, 1.18, [5.4, roofY + 0.88, -3.2], bank.waterTank, 10);
      cylinder(mqS, 0.032, 0.042, 2.35, [-6.4, roofY + 1.85, 4.6], bank.stainlessChrome, 6);
      for (const [hyM, yawM] of [[2.88, 0.35], [2.58, -0.55]]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.38, 10, 1, true), mqWhiteTileMat);
        horn.position.set(-6.4 + Math.sin(yawM) * 0.22, roofY + hyM, 4.6 + Math.cos(yawM) * 0.22);
        horn.rotation.order = 'YXZ'; horn.rotation.y = yawM; horn.rotation.x = Math.PI * 0.52;
        mqS.add(horn);
      }

      // SACRED INTERIOR DETAILS VISIBLE RIGHT THROUGH OPEN MAROON GATE & CUSPED ARCH (`commerce_12`!):
      // Emerald-and-gold tiled pointed Mihrab niche (`মেহরাব`), 3-step carved teak Mimbar (`মিম্বর`), glowing Jamat Prayer-Time LED Board & hanging brass mosque lanterns!
      {
        const mihrabEmeraldMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.36, metalness: 0.14 });
        const mihrabGoldMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.32, metalness: 0.58 });
        // Pointed Mihrab arch frame on the inner back wall (`lz = -5.24`, clearly framed dead-center through the open doorway!)
        box(mqS, [2.45, 3.15, 0.14], [0, mqY + 1.58, -5.26], mihrabEmeraldMat);
        box(mqS, [2.62, 0.14, 0.18], [0, mqY + 3.18, -5.24], mihrabGoldMat);
        for (const msX of [-1.24, 1.24]) box(mqS, [0.14, 3.16, 0.18], [msX, mqY + 1.58, -5.24], mihrabGoldMat);
        addCuspedMosqueArch(mqS, 1.98, 1.18, 0.18, [0, mqY + 1.96, -5.20], mihrabGoldMat);
        box(mqS, [1.86, 1.96, 0.08], [0, mqY + 0.98, -5.20], bank.modernWhite, { castShadow: false });
        // Carved 3-step teak wood Mimbar (`মিম্বর`) right beside the Mihrab
        for (let stM = 0; stM < 3; stM++) {
          box(mqS, [0.82, 0.26, 0.38], [1.95, mqY + 0.13 + stM * 0.24, -4.35 - stM * 0.32], mqMahoganyMat);
        }
        box(mqS, [0.88, 1.55, 0.72], [1.95, mqY + 0.78, -5.02], teakWoodMat);
        // Digital Jamat Prayer-Time LED Board (`নামাজের সময়সূচি`) on inner left wall
        addSignBox(mqD, bank, {
          title: 'জামাতের সময়সূচি · ফজর ৫:১৫ · যোহর ১:৩০ · আছর ৪:৪৫',
          subtitle: 'মাগরিব ৫:৩৫ · এশা ৭:৩০ · জুমআ ১:১৫',
          bg: '#091118', fg: '#ef4444', accent: '#22c55e', width: 520, height: 112, align: 'center',
          dayEmissive: 0.35, nightEmissive: 0.95,
        }, [-2.85, mqY + 2.38, -5.22], 0, 2.35, 0.56);
        // 3 Hanging brass-and-glass Islamic mosque lanterns down the central prayer aisle!
        for (const lzLan of [0.8, -2.6]) {
          cylinder(mqS, 0.010, 0.010, 0.68, [0, mqY + 3.44, lzLan], mihrabGoldMat, 4);
          cylinder(mqS, 0.22, 0.14, 0.34, [0, mqY + 2.98, lzLan], bank.lampGlow, 8);
          cylinder(mqS, 0.25, 0.25, 0.05, [0, mqY + 3.16, lzLan], mihrabGoldMat, 8);
        }
      }

      // Low Weathered Cream Courtyard Boundary Wall + Thick Rounded-Cap Concrete Gateposts + SWUNG-OPEN MAROON IRON GATE (`step_34_shot_1.png`!)
      const gateZ = 9.75;
      for (const sSide of [-1, 1]) {
        // Flanking low compound wall returning back to mosque corners
        box(mqS, [4.65, 1.92, 0.28], [sSide * 5.45, 0.96, gateZ], mqPostWeathMat);
        box(mqS, [0.28, 1.92, 4.25], [sSide * 7.65, 0.96, 7.65], mqPostWeathMat);
        const fWallW = mqWorld(sSide * 5.45, gateZ);
        addOBB(fWallW.x, fWallW.z, 4.7, 0.36, mqRot, 2.2);

        // Tall thick weathered cream-beige concrete gatepost with arched/rounded top cap & organic Khulna plaster weathering (`step_34_shot_1.png`!)
        const postX = sSide * 2.86;
        box(mqS, [0.78, 2.95, 0.78], [postX, 1.48, gateZ], mqPostWeathMat);
        const capCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.78, 12, 1, false, 0, Math.PI), mqPostWeathMat);
        capCyl.rotation.z = Math.PI * 0.5;
        capCyl.rotation.y = Math.PI * 0.5;
        capCyl.position.set(postX, 2.95, gateZ);
        mqS.add(capCyl);
        const gpW = mqWorld(postX, gateZ);
        addOBB(gpW.x, gpW.z, 0.86, 0.86, mqRot, 3.4);

        // Swung-open MAROON-RED (`#8a3324`) iron gate leaf swung 90° inward so entryway is wide open & walkable!
        const leafX = sSide * 2.38;
        const leafLen = 2.15;
        // Solid lower steel plate (y = 0.22 .. 2.02)
        box(mqS, [0.06, 1.80, leafLen], [leafX, 1.12, gateZ - leafLen * 0.5 - 0.12], mqGateMaroonMat);
        // Perimeter rails & vertical spear-bars along upper lattice section (y = 2.02 .. 2.74)
        box(mqS, [0.075, 0.06, leafLen + 0.04], [leafX, 2.04, gateZ - leafLen * 0.5 - 0.12], mqGateMaroonMat);
        box(mqS, [0.075, 0.055, leafLen + 0.04], [leafX, 2.66, gateZ - leafLen * 0.5 - 0.12], mqGateMaroonMat);
        for (let b = 0; b <= 9; b++) {
          const bz = gateZ - 0.20 - (b / 9) * (leafLen - 0.16);
          box(mqS, [0.025, 0.76, 0.025], [leafX, 2.42, bz], mqGateMaroonMat);
        }
      }

      // Interior ceiling fans & fluorescent lights in GF prayer hall
      addSpinningFan(-3.8, mqY + 3.55, -1.2, mqD);
      addSpinningFan(0.0, mqY + 3.55, -1.2, mqD);
      addSpinningFan(3.8, mqY + 3.55, -1.2, mqD);
      for (const lxF of [-4.0, 0.0, 4.0]) {
        box(mqD, [1.4, 0.04, 0.12], [lxF, mqY + 3.60, 4.15], bank.lampGlow, { castShadow: false });
      }
      const sahnGlowW = mqWorld(0, 7.6);
      addWarmLightSpill(dynamicG, sahnGlowW.x, 0.22, sahnGlowW.z, 11.0, 6.8, mqRot, 0.0, 0.48);
      shopZones.push({
        label: 'AZAM KHAN COMMERCE COLLEGE JAME MOSQUE',
        cx: mqx, cz: mqz, hx: 8.2, hz: 7.8, cos: mqCos, sin: mqSin, minY: -0.5, maxY: 6.5,
      });
    }

    // 4e. REAL 1:1 4-STORY SOUTH / SE ARCHED ACADEMIC BUILDING (`ফিন্যান্স ও ব্যাংকিং ও মার্কেটিং বিভাগ`, `step_20` & `step_22`!)
    //     Cool light-grey walls (#dde2e8), SLATE-GREY horizontal lower-half band (#95a2b2) on every floor,
    //     BOLD CRIMSON-RED vertical pilasters & projecting flat roof cornice (#c93338),
    //     7 bays of TRUE SEMI-CIRCULAR ARCHED VERANDAS fitted with horizontal metal security grilles across ALL 4 floors,
    //     1-story projecting crimson entrance portico at screen-LEFT (East, local lx = -16.2)!
    {
      const b2x = -96.5, b2z = -419.8;
      const b2W = 40.0, b2Dpt = 10.6;
      const b2G = new THREE.Group();
      b2G.position.set(b2x, 0, b2z);
      b2G.rotation.y = Math.PI; // local +Z faces NORTH (-Z world) across the wide open green sports field!
      staticG.add(b2G);
      const b2D = new THREE.Group();
      b2D.position.set(b2x, 0, b2z);
      b2D.rotation.y = Math.PI;
      dynamicG.add(b2D);

      const archLightGreyMat = makeJncPbrPlaster('#e4e8ee', 58641, { rough: 0.80, streak: 0.18 });
      const archSlateBandMat = makeJncPbrPlaster('#7f90a8', 58642, { rough: 0.84, streak: 0.22 });
      const archCrimsonMat = makeJncPbrPlaster('#c93338', 58643, { rough: 0.72, streak: 0.14 });
      const archCorridorDarkMat = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.90 });
      const archGrilleBarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.58 });
      const archHedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f5e24, roughness: 0.90 });
      const planterSoilMat = new THREE.MeshStandardMaterial({ color: 0x4f3e2e, roughness: 0.96 });

      const flH = 3.38;
      const plinthH = 0.36;
      const totalH = flH * 4; // 13.52m (top slab at 13.88m)
      const frontZ = b2Dpt * 0.5; // +5.3

      // Solid Plinth & Recessed Core Academic Block (deep 1.9m shadowed veranda along North front!)
      box(b2G, [b2W + 0.4, plinthH, b2Dpt + 0.4], [0, plinthH * 0.5, 0], graniteMat);
      box(b2G, [b2W - 0.1, totalH, b2Dpt - 2.0], [0, plinthH + totalH * 0.5, -1.0], archLightGreyMat);
      addOBB(b2x, b2z, b2W + 0.5, b2Dpt + 0.5, 0, totalH + 1.4);

      // 7 Semi-Circular Arched Bays spanning lx = -18.9 .. +18.9 (bayStep = 5.4m, piers every 5.4m!)
      const bays = 7;
      const bayStep = 5.4;
      const startX = -bays * bayStep * 0.5; // -18.9

      for (let fl = 0; fl < 4; fl++) {
        const fy = plinthH + fl * flH;
        // Continuous veranda floor slab + cool shadowed corridor ceiling
        box(b2G, [b2W + 0.16, 0.22, 2.25], [0, fy + 0.11, frontZ - 1.05], archLightGreyMat);
        // Thin crisp crimson horizontal floor drip band across entire facade (`step_22_shot_1.png`!)
        box(b2G, [b2W + 0.34, 0.11, 0.22], [0, fy + 0.16, frontZ + 0.08], archCrimsonMat);

        // Signature SLATE-GREY horizontal lower belly band behind the end bays & front cheeks (`step_22_shot_1.png`!)
        box(b2G, [b2W - 0.04, 1.32, 0.08], [0, fy + 1.48, frontZ - 1.96], archCorridorDarkMat, { castShadow: false });

        for (let b = 0; b < bays; b++) {
          const midX = startX + (b + 0.5) * bayStep; // -16.2, -10.8, -5.4, 0, +5.4, +10.8, +16.2
          const span = bayStep - 0.44; // 4.96m clear width between crimson pilasters

          // Signature two-tone veranda parapet (`step_22_shot_1.png`! Crisp light-grey base + prominent blue-grey horizontal band!)
          if (fl > 0) {
            box(b2G, [span, 0.34, 0.26], [midX, fy + 0.34, frontZ - 0.02], archLightGreyMat);
            box(b2G, [span, 0.46, 0.27], [midX, fy + 0.72, frontZ - 0.02], archSlateBandMat);
          }

          // Side slate-grey masonry cheeks flanking the arch spring (`step_22_shot_1.png`!)
          for (const cs of [-1, 1]) {
            box(b2G, [0.38, fl === 0 ? 1.72 : 1.02, 0.27], [midX + cs * (span * 0.5 - 0.19), fy + (fl === 0 ? 0.96 : 1.42), frontZ - 0.02], archSlateBandMat);
          }

          // TRUE SEMI-CIRCULAR ARCHED SPANDREL ON EVERY FLOOR (`GF, 2F, 3F, 4F`, `step_20` & `step_22`!)
          const archSpringY = fy + (fl === 0 ? 1.62 : 1.74);
          const archSpandrelH = (fy + flH) - archSpringY;
          const archInnerSpan = span - 0.68; // 4.28m crisp true arch opening
          // Split slate-grey lower arch cheek + cool light-grey upper spandrel (`step_22_shot_1.png` color-band fidelity!)
          addTrueArchSpandrel(b2G, {
            span: archInnerSpan, height: archSpandrelH, depth: 0.28, archRise: Math.min(1.18, archSpandrelH - 0.30),
            pos: [midX, archSpringY, frontZ - 0.02], rotY: 0, mat: archLightGreyMat,
          });
          box(b2G, [0.34, archSpandrelH, 0.28], [midX - (span * 0.5 - 0.17), archSpringY + archSpandrelH * 0.5, frontZ - 0.02], archLightGreyMat);
          box(b2G, [0.34, archSpandrelH, 0.28], [midX + (span * 0.5 - 0.17), archSpringY + archSpandrelH * 0.5, frontZ - 0.02], archLightGreyMat);

          // Recessed dark shadowed corridor backing + glowing corridor tube + classroom window inside!
          addLocalGrilledWindow(b2G, midX, fy + 1.68, frontZ - 1.92, 2.15, 1.44, 0, (fl + b) % 3 === 0);
          box(b2D, [1.3, 0.04, 0.10], [midX, fy + flH - 0.16, frontZ - 0.92], bank.lampGlow, { castShadow: false });

          // Crisp HORIZONTAL METAL SECURITY GRILLE RODS across ALL arched veranda openings (`step_22_shot_1.png`!)
          const isPorticoEntry = (fl === 0 && b === 0);
          if (!isPorticoEntry) {
            const gBot = fl === 0 ? fy + 0.34 : fy + 0.90;
            const gTop = archSpringY + 1.06;
            const barRows = fl === 0 ? 8 : 7;
            for (let r = 0; r < barRows; r++) {
              const by = gBot + (r / (barRows - 1)) * (gTop - gBot);
              let bw = archInnerSpan - 0.04;
              if (by > archSpringY) {
                const tH = Math.min(0.96, (by - archSpringY) / 1.18);
                bw = archInnerSpan * Math.sqrt(Math.max(0.06, 1 - tH * tH));
              }
              box(b2G, [bw, 0.024, 0.024], [midX, by, frontZ - 0.06], archGrilleBarMat, { castShadow: false });
            }
            for (const vx of [-1.25, 0.0, 1.25]) {
              const tX = Math.abs(vx) / (archInnerSpan * 0.5);
              const vTop = archSpringY + 1.14 * Math.sqrt(Math.max(0.05, 1 - tX * tX));
              box(b2G, [0.026, vTop - gBot, 0.026], [midX + vx, (gBot + vTop) * 0.5, frontZ - 0.06], archGrilleBarMat, { castShadow: false });
            }
          }
        }
      }

      // 8 BOLD BRIGHT CRIMSON-RED VERTICAL PILASTERS + Corner Pilasters (`step_20` & `step_22`!)
      for (let i = 0; i <= bays; i++) {
        const px = startX + i * bayStep;
        box(b2G, [0.46, totalH + 0.18, 0.44], [px, plinthH + totalH * 0.5, frontZ + 0.05], archCrimsonMat);
      }
      for (const sEnd of [-1, 1]) {
        box(b2G, [0.56, totalH + 0.18, 0.48], [sEnd * (b2W * 0.5 - 0.24), plinthH + totalH * 0.5, frontZ + 0.04], archCrimsonMat);
        // End strip infill beside outermost bay (`18.9 .. 20.0`) with crisp non-overlapping cool-grey & slate bands!
        for (let fl = 0; fl < 4; fl++) {
          const fy = plinthH + fl * flH;
          box(b2G, [0.95, 0.76, 0.28], [sEnd * 19.38, fy + 0.38, frontZ - 0.02], archLightGreyMat);
          box(b2G, [0.95, 1.28, 0.28], [sEnd * 19.38, fy + 1.40, frontZ - 0.02], archSlateBandMat);
          box(b2G, [0.95, flH - 2.04, 0.28], [sEnd * 19.38, fy + 2.04 + (flH - 2.04) * 0.5, frontZ - 0.02], archLightGreyMat);
        }
      }

      // Bold Projecting Flat CRIMSON-RED Roof Fascia Cornice (`step_20` & `step_22`!) + Rooftop Stair Mumty & Water Tanks
      box(b2G, [b2W + 0.85, 0.72, b2Dpt + 0.85], [0, plinthH + totalH + 0.36, 0.08], archCrimsonMat);
      box(b2G, [b2W + 0.96, 0.12, b2Dpt + 0.96], [0, plinthH + totalH + 0.76, 0.08], archLightGreyMat);
      box(b2G, [4.2, 2.25, 3.4], [-13.5, plinthH + totalH + 1.82, -1.6], archLightGreyMat);
      box(b2G, [4.5, 0.32, 3.7], [-13.5, plinthH + totalH + 3.06, -1.6], archCrimsonMat);
      cylinder(b2G, 0.72, 0.74, 1.32, [10.5, plinthH + totalH + 1.38, -2.0], bank.waterTank, 12);

      // 1-Story Projecting Flat-Roofed CRIMSON ENTRANCE PORTICO at East / Screen-Left Bay (`local lx = -16.2`, `step_20` & `step_22`!)
      {
        const ptX = -16.2;
        box(b2G, [5.4, 0.34, 2.4], [ptX, 0.17, frontZ + 1.15], graniteMat);
        box(b2G, [0.44, 2.86, 0.44], [ptX - 2.35, plinthH + 1.43, frontZ + 2.05], archCrimsonMat);
        box(b2G, [0.44, 2.86, 0.44], [ptX + 2.35, plinthH + 1.43, frontZ + 2.05], archCrimsonMat);
        box(b2G, [5.65, 0.46, 2.55], [ptX, plinthH + 3.05, frontZ + 1.18], archCrimsonMat);
      }

      // Richly detailed East, West End Gables & Rear South Face (ZERO blank walls! Slate belly bands + crimson pilasters + windows!)
      for (const sEnd of [-1, 1]) {
        const endX = sEnd * (b2W * 0.5 - 0.04);
        for (const ezP of [-5.12, -1.0, 3.05]) {
          box(b2G, [0.36, totalH + 0.16, 0.42], [endX, plinthH + totalH * 0.5, ezP], archCrimsonMat);
        }
        for (let fl = 0; fl < 4; fl++) {
          const fy = plinthH + fl * flH;
          box(b2G, [0.08, 1.28, b2Dpt - 2.1], [endX + sEnd * 0.02, fy + 1.42, -1.0], archSlateBandMat, { castShadow: false });
          box(b2G, [0.22, 0.12, b2Dpt - 1.9], [endX + sEnd * 0.04, fy + 0.16, -1.0], archCrimsonMat);
          addLocalGrilledWindow(b2G, endX, fy + 1.66, -3.1, 1.85, 1.42, sEnd * Math.PI * 0.5, fl % 2 === 1);
          addLocalGrilledWindow(b2G, endX, fy + 1.66, 1.05, 1.85, 1.42, sEnd * Math.PI * 0.5, fl % 2 === 0);
        }
      }
      for (let fl = 0; fl < 4; fl++) {
        const fy = plinthH + fl * flH;
        box(b2G, [b2W - 0.2, 1.25, 0.08], [0, fy + 1.42, -b2Dpt * 0.5 - 0.02], archSlateBandMat, { castShadow: false });
        for (let rx = -15.0; rx <= 15.1; rx += 6.0) {
          addLocalGrilledWindow(b2G, rx, fy + 1.66, -b2Dpt * 0.5 + 0.02, 2.0, 1.42, Math.PI, false);
        }
      }

      // Authentic Non-Political Department Signboards (`step_22_shot_1.png`! Non-backlit painted metal signs stay natural at night!)
      addSignBox(b2D, bank, {
        title: 'ফিন্যান্স ও ব্যাংকিং বিভাগ',
        subtitle: 'আযম খান সরকারি কমার্স কলেজ, খুলনা',
        bg: '#162544', fg: '#ffffff', accent: '#cbd5e1', width: 520, height: 146, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.16,
      }, [0.0, plinthH + flH * 2 + 1.38, frontZ + 0.20], 0, 3.65, 0.92);
      addSignBox(b2D, bank, {
        title: 'ব্যবসায় শিক্ষা অনুষদ · একাডেমিক ভবন',
        subtitle: 'অনার্স ও মাস্টার্স সেমিনার ও ক্লাস রুটিন',
        bg: '#eef4fb', fg: '#0f294a', accent: '#2563eb', width: 580, height: 112, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.16,
      }, [0.0, plinthH + flH * 1 + 0.56, frontZ + 0.20], 0, 4.15, 0.68);
      addSignBox(b2D, bank, {
        title: 'মার্কেটিং বিভাগ',
        subtitle: 'আযম খান সরকারি কমার্স কলেজ, খুলনা',
        bg: '#1b2740', fg: '#ffffff', accent: '#fde047', width: 500, height: 132, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.16,
      }, [0.0, plinthH + 2.42, frontZ + 0.20], 0, 3.55, 0.82);
      addSignBox(b2D, bank, {
        title: 'শিক্ষার্থী তথ্য ও সেমিনার কক্ষ',
        subtitle: 'ফিন্যান্স, ব্যাংকিং ও মার্কেটিং',
        bg: '#dbeafe', fg: '#1e3a8a', accent: '#0284c7', width: 420, height: 120, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.16,
      }, [10.8, plinthH + 1.48, frontZ + 0.20], 0, 2.85, 0.72);

      // Low Real 3D Botanical Plinth Hedge along GF facade (`step_22_shot_1.png` — zero blocky green boxes!)
      for (let hx = -114.6; hx <= -83.8; hx += 1.55) {
        const useIx = Math.round(hx) % 5 === 0;
        tripoFoliage.add(useIx ? TRIPO_IXORA_URL : TRIPO_HEDGE_URL, hx, 0.14, b2z - frontZ - 0.46, useIx ? 0.96 : 0.88, hx * 0.7, { swayAmp: 0.014, maxDist: 205 });
      }
      // Vertical grey PVC rainwater downspouts along end crimson pilasters + wall-mounted LED security floodlights + weathered slate notice board beside East portico (`step_22_shot_1.png`!)
      const pvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.58, metalness: 0.12 });
      for (const pxPipe of [-19.48, 19.48]) {
        cylinder(b2G, 0.045, 0.048, totalH - 0.2, [pxPipe, plinthH + totalH * 0.5, frontZ + 0.18], pvcPipeMat, 7);
      }
      for (const lxFl of [-10.8, 0.0, 10.8]) {
        box(b2D, [0.32, 0.16, 0.10], [lxFl, plinthH + flH + 0.04, frontZ + 0.18], bank.lampGlow, { castShadow: false });
        addWarmLightSpill(dynamicG, b2x - lxFl, 0.17, b2z - frontZ - 2.4, 9.2, 5.2, 0, 0.0, 0.36);
      }
      // Weathered dark-slate notice board tucked right beside East/screen-left crimson portico (`step_22_shot_1.png`!)
      addSimpleMenuBoard(b2D, 'ফিন্যান্স ও মার্কেটিং নোটিশ', [
        ['ক্লাস সময়', 'সকাল ৯:৩০ – ২:০০'],
        ['সেমিনার লাইব্রেরি', '২য় তলা · রুম ২০৫'],
      ], [-20.8, 1.52, frontZ + 1.15], 0, 2.35, 1.12, '#334155');

      // 2 Low Rectangular Red-Brick Soil Garden Planter Boxes sitting in the foreground green lawn (`step_22_shot_1.png`!)
      for (const [pxB, pzB, pyaw] of [[-86.5, -433.6, 0.04], [-79.8, -434.2, -0.02]]) {
        const pb = new THREE.Group();
        pb.position.set(pxB, 0.14, pzB);
        pb.rotation.y = pyaw;
        staticG.add(pb);
        box(pb, [2.85, 0.30, 1.18], [0, 0.15, 0], porticoBrickMat);
        box(pb, [2.52, 0.32, 0.86], [0, 0.16, 0], planterSoilMat);
        addOBB(pxB, pzB, 2.85, 1.18, pyaw, 0.48);
      }
    }

    // 4f. REAL 1:1 NORTH ACADEMIC COMPLEX (`step_24`, `step_26`, `step_57_1`, `step_57_2`!):
    //     (1) Walkable 48m 4-Story Cream & Terracotta-Orange North-West Wing (-132.5, -481.5, rotY = 0, faces SOUTH!)
    //         with Accounting Hall 101, Principal's Office, Central Lobby `[E]` notice board & GF->2F marble stairs!
    //     (2) Stark PURE-WHITE 3-Story Rectangular Stairwell Connector (-105.4, -481.5, w = 6.2m, `step_26`!)
    //     (3) Historic Older 2-Story Cream-Beige North-East Wing (-85.0, -482.0, w = 34.6m, coral-pink roof trim, `step_57_1`!)
    {
      // --- (1) 48m WALKABLE 4-STORY NORTH-WEST ACADEMIC WING ---
      const acx = -132.5;
      const acz = -481.5;
      const rotY = 0; // local +Z faces SOUTH (+Z world) directly onto North forecourt & Blue Hardcourt!
      const w = 48.0;
      const d = 10.6;
      const hw = w * 0.5; // 24.0 -> x: -156.5 .. -108.5
      const hd = d * 0.5; // 5.3  -> z: -486.8 .. -476.2
      const gfY = 0.34;
      const fl2Y = 3.74;
      const fl3Y = 7.14;
      const fl4Y = 10.54;
      const roofY = 13.94;
      const flH = 3.40;
      const wallSpanH = roofY - gfY;

      const acadS = new THREE.Group();
      acadS.position.set(acx, 0, acz);
      staticG.add(acadS);
      const acadD = new THREE.Group();
      acadD.position.set(acx, 0, acz);
      dynamicG.add(acadD);

      const aCos = 1, aSin = 0;
      const aWorld = (lx, lz) => ({ x: acx + lx, z: acz + lz });

      const nwCreamMat = makeJncPbrPlaster('#e4e2d7', 58651, { rough: 0.84, streak: 0.28 });
      const nwTerraMat = makeJncPbrPlaster('#cc593d', 58652, { rough: 0.78, streak: 0.18 });
      const nwGrilleMat = new THREE.MeshStandardMaterial({ color: 0x2a3138, roughness: 0.48, metalness: 0.65 });
      const cypressDarkMat = new THREE.MeshStandardMaterial({ color: 0x234c1e, roughness: 0.90 });
      const cypressMidMat = new THREE.MeshStandardMaterial({ color: 0x326929, roughness: 0.86 });
      const redCrescentMat = new THREE.MeshStandardMaterial({ map: makeRedCrescentBannerTex(), roughness: 0.55 });

      // Plinth & Walkable Terrazzo Floors (GF & 2F!)
      box(acadS, [w + 0.4, gfY, d + 0.5], [0, gfY * 0.5, 0.08], graniteMat);
      box(acadS, [w - 0.1, 0.04, d + 0.1], [0, gfY + 0.01, 0.05], mosaicFloorMat, { castShadow: false, uvScale: 4.2 });
      addWalkableSlab(acx, acz + 0.1, w + 0.5, d + 1.0, 0, gfY);

      // 2F Walkable Floor Slab (with open stairwell cutout behind lx = +6.1..+8.9, lz = -4.8..+1.8 so stairs feel genuine!)
      box(acadS, [30.1, 0.22, d], [-8.95, fl2Y - 0.11, 0], nwCreamMat);
      box(acadS, [15.1, 0.22, d], [16.45, fl2Y - 0.11, 0], nwCreamMat);
      box(acadS, [2.8, 0.22, 3.6], [7.5, fl2Y - 0.11, 3.5], nwCreamMat);
      box(acadS, [w - 0.2, 0.03, 3.2], [0, fl2Y + 0.01, 3.7], mosaicFloorMat, { castShadow: false, uvScale: 4.2 });
      addWalkableSlab(acx, acz + 0.0, w, d, 0, fl2Y);

      // 3F, 4F & Roof Slabs + Terracotta-Orange Cantilevered Roof Cornice (`step_24` & `step_57_2`!)
      box(acadS, [w + 0.2, 0.22, d + 0.18], [0, fl3Y - 0.11, 0.06], nwCreamMat);
      box(acadS, [w + 0.2, 0.22, d + 0.18], [0, fl4Y - 0.11, 0.06], nwCreamMat);
      box(acadS, [w + 0.5, 0.34, d + 0.45], [0, roofY + 0.12, 0.10], nwCreamMat);
      box(acadS, [w + 0.72, 0.48, d + 0.65], [0, roofY + 0.50, 0.12], nwTerraMat);
      // Rooftop stair headroom (`চিলেকোঠা`) & black Gazi water tanks (`step_57_2`!)
      box(acadS, [5.6, 2.35, 3.8], [6.5, roofY + 1.85, -1.2], nwCreamMat);
      box(acadS, [5.9, 0.30, 4.1], [6.5, roofY + 3.10, -1.2], nwTerraMat);
      for (const tx of [-16.0, -4.0, 15.0]) {
        cylinder(acadS, 0.72, 0.74, 1.38, [tx, roofY + 1.36, -1.9], bank.waterTank, 12);
      }

      // Solid Rear Wall (-hd + 0.16) & West/East End Walls across ALL 4 floors
      box(acadS, [w, wallSpanH, 0.32], [0, gfY + wallSpanH * 0.5, -hd + 0.16], nwCreamMat);
      addOBB(acx, acz - hd + 0.16, w, 0.38, 0, roofY + 0.8);

      // West End Gable (x = -156.5, faces Babu Khan Rd directly above `A K C C` Main Gate — ZERO blank wall!)
      box(acadS, [0.34, wallSpanH, d], [-hw + 0.17, gfY + wallSpanH * 0.5, 0], nwCreamMat);
      addOBB(acx - hw + 0.17, acz, 0.40, d, 0, roofY + 0.8);
      for (const wzP of [-5.1, 0.0, 5.1]) {
        box(acadS, [0.46, wallSpanH + 0.28, 0.46], [-hw + 0.04, gfY + wallSpanH * 0.5, wzP], nwTerraMat);
      }
      for (const fy of [gfY, fl2Y, fl3Y, fl4Y]) {
        box(acadS, [0.24, 0.24, d + 0.18], [-hw - 0.04, fy + flH - 0.10, 0], nwCreamMat);
        addLocalGrilledWindow(acadS, -hw - 0.02, fy + 1.66, -2.55, 2.05, 1.44, -Math.PI * 0.5, fy === fl2Y || fy === fl4Y);
        addLocalGrilledWindow(acadS, -hw - 0.02, fy + 1.66, 2.55, 1.92, 1.44, -Math.PI * 0.5, fy === fl3Y);
        if (fy === fl2Y || fy === fl3Y) {
          addSplitAcUnit(acadS, bank, [-hw - 0.18, fy + 1.05, 0.0], -Math.PI * 0.5);
        }
      }
      // East End Wall connecting flush into White 3F Stairwell Connector
      box(acadS, [0.34, wallSpanH, d], [hw - 0.17, gfY + wallSpanH * 0.5, 0], nwCreamMat);
      addOBB(acx + hw - 0.17, acz, 0.40, d, 0, roofY + 0.8);

      // Rear North Face Windows facing Upper Jessore Rd
      for (const fy of [gfY, fl2Y, fl3Y, fl4Y]) {
        for (let wx = -20.0; wx <= 20.1; wx += 5.0) {
          addLocalGrilledWindow(acadS, wx, fy + 1.66, -hd - 0.02, 1.95, 1.44, Math.PI, Math.abs(wx) > 9);
        }
      }

      // Inner Corridor Partition Wall (lz = +2.35 -> spacious 2.95m deep covered front veranda!)
      // Leaves wide open doorways for Accounting Hall 101 (-14.4), Central Lobby (-3.2..+3.2), Stairwell (+6.1..+8.9), Principal Office (+14.4)!
      for (const fy of [gfY, fl2Y]) {
        for (const [x0, x1] of [[-23.6, -15.6], [-13.2, -3.2], [3.2, 6.1], [8.9, 13.2], [15.6, 23.6]]) {
          const segW = x1 - x0;
          const mx = (x0 + x1) * 0.5;
          box(acadS, [segW, flH - 0.18, 0.24], [mx, fy + (flH - 0.18) * 0.5, 2.35], warmInteriorMat);
          if (segW >= 3.2) {
            addLocalGrilledWindow(acadS, mx, fy + 1.66, 2.49, Math.min(2.2, segW - 1.4), 1.40, 0, true);
          }
          if (fy === gfY) {
            addOBB(acx + mx, acz + 2.35, segW, 0.30, 0, fl2Y);
          }
        }
        for (const dxDoor of [-14.4, 14.4]) {
          box(acadS, [2.4, 0.88, 0.26], [dxDoor, fy + 2.86, 2.35], warmInteriorMat);
          box(acadS, [0.10, 2.42, 0.30], [dxDoor - 1.15, fy + 1.21, 2.35], teakWoodMat);
          box(acadS, [0.10, 2.42, 0.30], [dxDoor + 1.15, fy + 1.21, 2.35], teakWoodMat);
          box(acadS, [0.92, 2.32, 0.06], [dxDoor - 1.08, fy + 1.16, 1.84], teakWoodMat);
        }
      }
      // 3F & 4F Recessed Classroom Corridor Walls + Dark-Glazed Grilled Windows
      for (const fy of [fl3Y, fl4Y]) {
        box(acadS, [w - 0.4, flH - 0.18, 0.26], [0, fy + (flH - 0.18) * 0.5, 2.35], nwCreamMat);
        for (let wx = -20.5; wx <= 20.6; wx += 4.55) {
          addLocalGrilledWindow(acadS, wx, fy + 1.66, 2.50, 2.05, 1.44, 0, fy === fl3Y);
        }
      }

      // FRONT SOUTH VERANDA FACADE (`lz = +5.25`) — ICONIC TERRACOTTA-ORANGE VERTICAL PILASTERS + TWIN CENTER EXPANSION SEAM (`step_24` & `step_57_2`!)
      const colZ = hd - 0.04; // +5.26
      const pilXs = [-23.72, -19.0, -14.25, -9.5, -4.75, -0.34, 0.34, 4.75, 9.5, 14.25, 19.0, 23.72];
      for (const px of pilXs) {
        const pw = Math.abs(px) < 0.5 ? 0.36 : 0.44;
        box(acadS, [pw, wallSpanH + 0.34, 0.46], [px, gfY + wallSpanH * 0.5 + 0.10, colZ + 0.08], nwTerraMat);
        if (Math.abs(px) > 3.6) {
          addOBB(acx + px, acz + colZ + 0.08, pw + 0.06, 0.50, 0, fl2Y);
        }
      }
      // Bay pairs between pilasters (skip tiny 0.68m expansion seam between -0.34 and +0.34!)
      const bayRanges = [
        [-23.5, -19.22], [-18.78, -14.47], [-14.03, -9.72], [-9.28, -4.97], [-4.53, -0.52],
        [0.52, 4.53], [4.97, 9.28], [9.72, 14.03], [14.47, 18.78], [19.22, 23.5],
      ];
      for (let bi = 0; bi < bayRanges.length; bi++) {
        const [x0, x1] = bayRanges[bi];
        const midX = (x0 + x1) * 0.5;
        const bw = x1 - x0;

        // GF (`fl=0`): open walkable portals at bays 1 (Accounting access), 4 & 5 (Central Lobby), 7 (Office/Stairs); dark gridded grilles on rest (`step_24`!)
        const isOpenGfBay = (bi === 1 || bi === 4 || bi === 5 || bi === 8);
        // Subtle cream concrete transom beam above GF opening (`step_24_shot_1.png`!)
        box(acadS, [bw, 0.34, 0.24], [midX, gfY + flH - 0.18, colZ], nwCreamMat);
        if (!isOpenGfBay) {
          box(acadS, [bw, 0.24, 0.22], [midX, gfY + 0.12, colZ], nwCreamMat);
          for (let r = 1; r <= 6; r++) {
            box(acadS, [bw, 0.022, 0.022], [midX, gfY + 0.24 + r * 0.42, colZ], nwGrilleMat, { castShadow: false });
          }
          for (let c = 1; c <= 7; c++) {
            box(acadS, [0.022, flH - 0.48, 0.022], [x0 + (bw * c) / 8, gfY + 1.56, colZ], nwGrilleMat, { castShadow: false });
          }
          addOBB(acx + midX, acz + colZ, bw, 0.24, 0, fl2Y);
        }

        // 2F & 3F: crisp cream waist-high concrete parapet + upper transom band + continuous dark steel security grille grid (`step_24` & `step_57_2`!)
        for (const fy of [fl2Y, fl3Y]) {
          box(acadS, [bw, 0.90, 0.22], [midX, fy + 0.45, colZ], nwCreamMat);
          box(acadS, [bw, 0.28, 0.24], [midX, fy + flH - 0.14, colZ], nwCreamMat);
          for (let r = 1; r <= 4; r++) {
            box(acadS, [bw, 0.020, 0.020], [midX, fy + 0.90 + r * 0.42, colZ - 0.02], nwGrilleMat, { castShadow: false });
          }
          for (let c = 1; c <= 7; c++) {
            box(acadS, [0.020, 2.18, 0.020], [x0 + (bw * c) / 8, fy + 1.99, colZ - 0.02], nwGrilleMat, { castShadow: false });
          }
          if (fy === fl2Y) {
            addOBB(acx + midX, acz + colZ, bw, 0.28, 0, fl2Y + 1.05, fl2Y - 0.12);
          }
        }

        // 4F (Top Floor, `step_57_shot_2.png`!): SIGNATURE OPEN DOUBLE-RAIL CREAM CONCRETE VERANDA (no cage grille!)
        box(acadS, [bw, 0.56, 0.22], [midX, fl4Y + 0.28, colZ], nwCreamMat);
        box(acadS, [bw, 0.28, 0.22], [midX, fl4Y + 1.12, colZ], nwCreamMat);
        box(acadS, [bw, 0.26, 0.24], [midX, fl4Y + flH - 0.12, colZ], nwCreamMat);
        // Subtle vertical fluorescent shadow tube inside 2F & 3F verandas
        box(acadD, [1.25, 0.036, 0.09], [midX, fl3Y + flH - 0.24, colZ - 1.15], bank.lampGlow, { castShadow: false });
      }

      // REAL NON-POLITICAL DEPARTMENT SIGNBOARDS & SPLIT AC UNITS (`step_24` & `step_57_2` — ZERO political banners!)
      // (a) `হিসাববিজ্ঞান বিভাগ` (deep purple-plum header on 3F bay 2 `step_24` + dark slate board on 3F bay 1 `step_57_2`!)
      addSignBox(acadD, bank, {
        title: 'হিসাববিজ্ঞান বিভাগ',
        subtitle: 'আযম খান সরকারি কমার্স কলেজ, খুলনা',
        bg: '#4c2c69', fg: '#ffffff', accent: '#f5d0fe', width: 480, height: 140, align: 'center',
      }, [-11.88, fl3Y + 0.62, colZ + 0.22], 0, 3.25, 0.90);
      addSignBox(acadD, bank, {
        title: 'হিসাববিজ্ঞান বিভাগ',
        subtitle: 'অনার্স ও মাস্টার্স শাখা',
        bg: '#1c2430', fg: '#e2e8f0', accent: '#94a3b8', width: 440, height: 104, align: 'center',
      }, [-16.62, fl3Y + 0.48, colZ + 0.22], 0, 3.45, 0.68);

      // (b) ICONIC BRIGHT YELLOW `যুব রেড ক্রিসেন্ট` SIGNBOARD right east of the twin terracotta expansion pilaster + Split AC beside it (`step_57_shot_2.png`!)
      const yrcMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.68, 1.16), redCrescentMat);
      yrcMesh.position.set(1.92, fl3Y + 2.48, colZ + 0.24);
      acadD.add(yrcMesh);
      box(acadS, [2.74, 1.22, 0.06], [1.92, fl3Y + 2.48, colZ + 0.19], bank.steelDark);
      addSplitAcUnit(acadS, bank, [3.86, fl3Y + 2.28, colZ + 0.22], 0);

      // (c) `রোভার ইউনিট · আযম খান সরকারি কমার্স কলেজ` (clean sky-blue/white painted board, natural night lighting!)
      addSignBox(acadD, bank, {
        title: 'রোভার স্কাউট ইউনিট',
        subtitle: 'আযম খান সরকারি কমার্স কলেজ, খুলনা',
        bg: '#e0f2fe', fg: '#0c4a6e', accent: '#0284c7', width: 460, height: 132, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.16,
      }, [2.52, fl2Y + 1.85, colZ + 0.22], 0, 2.95, 0.82);

      // (d) `ব্যবস্থাপনা বিভাগ` (dark navy-slate board with crisp golden-yellow text on 3F east bay, `step_57_shot_2.png`!)
      addSignBox(acadD, bank, {
        title: 'ব্যবস্থাপনা বিভাগ',
        subtitle: 'আযম খান সরকারি কমার্স কলেজ, খুলনা',
        bg: '#172542', fg: '#fde047', accent: '#93c5fd', width: 480, height: 122, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.16,
      }, [16.62, fl3Y + 0.56, colZ + 0.22], 0, 3.45, 0.76);
      addSplitAcUnit(acadS, bank, [20.2, fl2Y + 1.48, colZ + 0.22], 0);
      addSplitAcUnit(acadS, bank, [20.2, fl3Y + 1.48, colZ + 0.22], 0);

      // (e) `চিকিৎসা সেবা কেন্দ্র` vertical magenta/blue plaque beside GF east entrance (`step_24_shot_1.png`!)
      addSignBox(acadD, bank, {
        title: 'চিকিৎসা সেবা কেন্দ্র',
        subtitle: 'প্রাথমিক স্বাস্থ্য সেবা · রোভার ও রেড ক্রিসেন্ট',
        bg: '#be185d', fg: '#ffffff', accent: '#93c5fd', width: 280, height: 340, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.16,
      }, [4.12, gfY + 1.62, colZ + 0.22], 0, 0.92, 1.18);

      // (f) Main non-political college identification fascia centered at 2F parapet (`অধ্যক্ষের কার্যালয় ও মূল একাডেমিক ভবন`)
      addSignBox(acadD, bank, {
        title: 'আযম খান সরকারি কমার্স কলেজ, খুলনা · মূল একাডেমিক ভবন',
        subtitle: 'স্থাপিত : ১৯৫৩ খ্রিঃ  ·  হিসাববিজ্ঞান ও ব্যবস্থাপনা বিভাগ · অধ্যক্ষের কার্যালয়',
        bg: '#064e3b', fg: '#ffffff', accent: '#fde047', width: 880, height: 132, align: 'center',
      }, [-7.12, fl2Y + 0.46, colZ + 0.24], 0, 7.2, 0.84);

      // 2 Freestanding Steel-Legged Glass/Plywood Academic Notice Boards along GF Concrete Apron (`step_24_shot_1.png`!)
      for (const [nbX, nbTitle, nbBg, nbFg, nbLines] of [
        [-11.8, 'ক্লাস রুটিন ও পরীক্ষার সময়সূচি ২০২৬', '#e0f2fe', '#0f172a', [
          ['হিসাববিজ্ঞান (অনার্স)', 'সকাল ৯:৩০ · কক্ষ ১০১'],
          ['ব্যবস্থাপনা (অনার্স)', 'সকাল ১০:৩০ · কক্ষ ২০৪'],
          ['ফিন্যান্স ও মার্কেটিং', 'সকাল ১১:১৫ · দক্ষিণ ভবন'],
        ]],
        [-7.2, 'অফিসিয়াল একাডেমিক নোটিশ বোর্ড', '#f5f2e9', '#1e293b', [
          ['ভর্তি ও রেজিস্ট্রেশন', 'সকাল ৯:০০ – দুপুর ২:০০'],
          ['যুব রেড ক্রিসেন্ট ক্যাম্প', 'প্রতি মঙ্গলবার দুপুর ১২:৩০'],
          ['লাইব্রেরি কার্ড বিতরণ', '২য় তলা সেমিনার কক্ষ'],
        ]],
      ]) {
        const nbZ = colZ + 0.62;
        for (const ls of [-1.42, 1.42]) {
          cylinder(acadS, 0.032, 0.036, 2.28, [nbX + ls, 1.14, nbZ], bank.steelDark, 6);
        }
        box(acadS, [3.16, 0.08, 0.48], [nbX, 2.34, nbZ + 0.08], bank.corrugatedTin);
        addSimpleMenuBoard(acadD, nbTitle, nbLines, [nbX, 1.56, nbZ + 0.06], 0, 2.96, 1.32, nbBg === '#e0f2fe' ? '#1d4ed8' : '#475569');
        addOBB(acx + nbX, acz + nbZ, 3.1, 0.35, 0, 2.3);
      }

      // Real Sculpted 3D Compact Green Courtyard Shrubs along GF wall apron (`step_24_shot_1.png` — zero low-poly cones!)
      for (const sxSh of [-20.4, -13.6, -9.55, 1.55, 3.35, 11.4, 15.8]) {
        const szSh = colZ + 0.82;
        cylinder(acadS, 0.38, 0.32, 0.22, [sxSh, 0.26, szSh], porticoBrickMat, 10);
        tripoFoliage.add(TRIPO_HEDGE_URL, acx + sxSh, 0.34, acz + szSh, 1.18 + (Math.abs(Math.round(sxSh)) % 2) * 0.14, sxSh * 0.9, { swayAmp: 0.015, maxDist: 195 });
      }

      // Wide Walkable Marble Staircase with Granite Nosing & Chrome Handrails (GF -> 2F at lx = +7.5, `local: true`!)
      for (let st = 0; st < 15; st++) {
        const t = st / 14;
        const sz = 2.0 - t * 6.2; // rises North from veranda (+2.0) to rear landing (-4.2)
        const sy = gfY + (st + 0.5) * ((fl2Y - gfY) / 15);
        box(acadS, [2.3, 0.24, 0.50], [7.5, sy - 0.12, sz], bank.marbleWhite);
        box(acadS, [2.3, 0.025, 0.055], [7.5, sy + 0.005, sz + 0.22], graniteMat);
      }
      rodBetween(acadS, [6.38, gfY + 0.95, 2.0], [6.38, fl2Y + 0.95, -4.2], 0.036, bank.stainlessChrome, 6);
      rodBetween(acadS, [8.62, gfY + 0.95, 2.0], [8.62, fl2Y + 0.95, -4.2], 0.036, bank.stainlessChrome, 6);
      stairRamps.push({
        local: true,
        cx: acx, cz: acz, cos: aCos, sin: aSin,
        lxMin: 6.25, lxMax: 8.75,
        lzStart: 2.2, lzEnd: -4.3,
        yStart: gfY, yEnd: fl2Y,
      });

      // FURNISHED WALK-IN GROUND & 2ND FLOOR ROOMS (Accounting Lecture Hall 101 + Principal's Office + Central Lobby!)
      const hallG = new THREE.Group();
      hallG.position.set(acx, 0, acz);
      root.add(hallG);
      interiorGroups.push({ group: hallG, cx: acx, cz: acz, maxDistSq: 96 * 96 });

      const hallStatic = new THREE.Group();
      hallG.add(hallStatic);

      for (const lx of [-18, -10, 0, 11, 19]) {
        addSpinningFan(lx, gfY + 3.12, 3.8, hallG);  // GF veranda fans
        addSpinningFan(lx, gfY + 3.12, -1.4, hallG); // GF room fans
        addSpinningFan(lx, fl2Y + 3.12, 3.8, hallG); // 2F veranda fans
        box(hallStatic, [1.45, 0.04, 0.13], [lx, gfY + 3.14, -1.6], bank.lampGlow, { castShadow: false });
      }

      // Central Lobby Notice Board, Reception Desk & Polished Hanging Brass College Bell (`কলেজ ঘণ্টা`)!
      addSimpleMenuBoard(hallStatic, 'অধ্যক্ষদের নামের তালিকা ও প্রতিষ্ঠা ইতিহাস (১৯৫৩–২০২৬)', [
        ['১৯৫৩', 'খান বাহাদুর আযম খান কর্তৃক কলেজ প্রতিষ্ঠা'],
        ['১৯৭৯', 'জাতীয়করণ · বাংলাদেশের প্রথম সরকারি কমার্স কলেজ'],
        ['হিসাববিজ্ঞান ও ব্যবস্থাপনা', 'সকাল ৯:০০ – দুপুর ২:৩০ (অনার্স ও মাস্টার্স)'],
        ['একাডেমিক নোটিশ', '[E] চেপে আজকের নোটিশ ও রুটিন পড়ুন'],
      ], [-1.2, gfY + 1.88, -hd + 0.44], 0, 3.6, 1.56, '#064e3b');
      addSimpleMenuBoard(hallStatic, 'ক্যাম্পাস ভবন ও বিভাগ নির্দেশিকা', [
        ['উত্তর-পশ্চিম ৪ তলা ভবন', 'হিসাববিজ্ঞান, ব্যবস্থাপনা, অধ্যক্ষ কার্যালয়'],
        ['দক্ষিণ ৪ তলা আর্চড ভবন', 'ফিন্যান্স ও ব্যাংকিং · মার্কেটিং বিভাগ'],
        ['পূর্ব প্রাঙ্গণ', 'জামে মসজিদ · ক্যান্টিন · সাইকেল গ্যারেজ'],
      ], [2.45, gfY + 1.88, -hd + 0.44], 0, 2.55, 1.38, '#1e3a8a');
      box(hallStatic, [2.3, 0.90, 0.82], [0, gfY + 0.45, -1.5], teakWoodMat);
      box(hallStatic, [2.4, 0.05, 0.88], [0, gfY + 0.92, -1.5], lightWoodMat);
      // Iconic hanging brass school/college bell (`কলেজ ঘণ্টা`) mounted on steel bracket by lobby pillar
      rodBetween(hallStatic, [-3.05, gfY + 2.38, 2.20], [-2.55, gfY + 2.38, 2.20], 0.025, bank.steelDark, 5);
      cylinder(hallStatic, 0.09, 0.16, 0.24, [-2.68, gfY + 2.18, 2.20], bank.brass, 12);
      addOBB(acx, acz - 1.5, 2.4, 0.88, 0, 2.2);

      // WEST WING GF ROOM (lx = -22..-9): HONOURS ACCOUNTING LECTURE HALL 101!
      box(hallStatic, [29.4, 0.04, 7.2], [-9.0, fl2Y - 0.24, -1.4], bank.ceilingBright, { castShadow: false });
      box(hallStatic, [14.4, 0.04, 7.2], [16.5, fl2Y - 0.24, -1.4], bank.ceilingBright, { castShadow: false });
      box(hallStatic, [13.2, 3.18, 0.04], [-16.5, gfY + 1.59, -hd + 0.36], warmInteriorMat, { castShadow: false });
      box(hallStatic, [12.0, 1.08, 0.05], [-16.5, gfY + 0.54, -hd + 0.39], classDadoMat);
      box(hallStatic, [4.6, 0.16, 1.55], [-16.5, gfY + 0.08, -hd + 1.25], lightWoodMat);
      const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.58), chalkboardMat);
      boardMesh.position.set(-16.5, gfY + 1.88, -hd + 0.43);
      hallStatic.add(boardMesh);
      box(hallStatic, [1.5, 0.76, 0.74], [-16.5, gfY + 0.54, -hd + 1.42], teakWoodMat);
      // Chalk box, wooden duster, stacked Accounting ledgers, classroom wall clock & electrical fan-regulator switchboard!
      box(hallStatic, [0.22, 0.06, 0.10], [-16.95, gfY + 0.95, -hd + 1.42], bank.modernWhite);
      box(hallStatic, [0.16, 0.04, 0.06], [-16.65, gfY + 0.94, -hd + 1.38], teakWoodMat);
      box(hallStatic, [0.34, 0.08, 0.24], [-16.15, gfY + 0.96, -hd + 1.44], bank.acpBlue);
      const clkFace = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), clockFaceMat);
      clkFace.position.set(-13.4, gfY + 2.48, -hd + 0.42); hallStatic.add(clkFace);
      box(hallStatic, [0.32, 0.42, 0.05], [-12.2, gfY + 1.42, -hd + 0.42], bank.modernWhite);
      // Live Bangladeshi Accounting Lecturer standing at the wooden podium teaching Class 101!
      spawnRealisticHumanGLB({
        url: './assets/player-kurta-blue.glb?v=v2hd',
        x: -17.85, y: gfY + 0.16, z: -hd + 1.35, rotY: 0.28, targetH: 1.74,
        clipName: 'Idle', timeOffset: 0.5, kurtaTint: 0xfef3c7, parentG: hallG,
      });
      spawnRealisticHumanGLB({
        url: './assets/player-bangladeshi.glb?v=v8clean',
        x: -13.8, y: gfY + 0.02, z: -1.35, rotY: Math.PI, targetH: 1.70,
        clipName: 'Idle', timeOffset: 1.9, kurtaTint: 0xbfdbfe, parentG: hallG,
      });

      const addCollegiateBenchSet = (bx, bz, fy) => {
        box(hallStatic, [2.05, 0.045, 0.42], [bx, fy + 0.74, bz], lightWoodMat);
        box(hallStatic, [1.95, 0.03, 0.32], [bx, fy + 0.58, bz], teakWoodMat);
        for (const sx of [-0.92, 0.92]) {
          box(hallStatic, [0.04, 0.74, 0.04], [bx + sx, fy + 0.37, bz - 0.15], benchSteelMat);
          box(hallStatic, [0.04, 0.74, 0.04], [bx + sx, fy + 0.37, bz + 0.15], benchSteelMat);
          box(hallStatic, [0.04, 0.44, 0.04], [bx + sx, fy + 0.22, bz + 0.58], benchSteelMat);
          box(hallStatic, [0.04, 0.80, 0.04], [bx + sx, fy + 0.40, bz + 0.82], benchSteelMat);
        }
        box(hallStatic, [2.05, 0.04, 0.32], [bx, fy + 0.44, bz + 0.70], lightWoodMat);
        box(hallStatic, [2.05, 0.22, 0.035], [bx, fy + 0.72, bz + 0.84], teakWoodMat);
        box(hallStatic, [0.28, 0.03, 0.22], [bx - 0.50, fy + 0.78, bz], bank.modernWhite);
        box(hallStatic, [0.25, 0.04, 0.20], [bx + 0.48, fy + 0.78, bz], bank.acpBlue);
      };
      for (let r = 0; r < 2; r++) {
        const rz = -2.2 + r * 2.15;
        addCollegiateBenchSet(-19.2, rz, gfY);
        addCollegiateBenchSet(-13.8, rz, gfY);
        addCollegiateBenchSet(-16.5, rz, fl2Y);
      }
      addSignBox(hallStatic, bank, {
        title: 'হিসাববিজ্ঞান বিভাগ · অনার্স লেকচার হল ১০১',
        subtitle: 'DEPARTMENT OF ACCOUNTING · HONOURS & MASTERS',
        bg: '#1e3a8a', accent: '#fde047', width: 520, height: 116, align: 'center',
      }, [-14.4, gfY + 2.66, 2.52], 0, 2.75, 0.54);

      // EAST WING GF ROOM (lx = +11..+23): PRINCIPAL'S EXECUTIVE OFFICE (`অধ্যক্ষের কার্যালয়` — museum-grade Bangladeshi collegiate office!)
      {
        const leatherMat = new THREE.MeshStandardMaterial({ color: 0x2c1b14, roughness: 0.48, metalness: 0.08 });
        const trophyGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.24, roughness: 0.12, metalness: 0.05 });
        // Warm cream painted interior walls + rich polished teak wainscoting dado covering raw exterior plaster cleanly!
        box(hallStatic, [14.2, 3.18, 0.04], [16.5, gfY + 1.59, -hd + 0.36], warmInteriorMat, { castShadow: false });
        box(hallStatic, [14.0, 1.06, 0.05], [16.5, gfY + 0.53, -hd + 0.39], teakWoodMat);
        box(hallStatic, [0.05, 3.18, 7.2], [23.58, gfY + 1.59, -1.4], warmInteriorMat, { castShadow: false });
        box(hallStatic, [0.06, 1.06, 7.1], [23.54, gfY + 0.53, -1.4], teakWoodMat);
        // Royal Crimson Office Carpet seated cleanly ABOVE mosaic terrazzo top (`gfY + 0.045`)!
        box(hallStatic, [5.8, 0.025, 4.6], [17.0, gfY + 0.045, -1.6], bank.redCarpet);
        // Executive mahogany desk + leather blotter + brass nameplate + Bangladesh tabletop flag + computer monitor!
        box(hallStatic, [2.15, 0.78, 0.96], [17.0, gfY + 0.40, -2.55], teakWoodMat);
        box(hallStatic, [2.22, 0.05, 1.02], [17.0, gfY + 0.81, -2.55], lightWoodMat);
        box(hallStatic, [0.56, 0.36, 0.05], [16.55, gfY + 1.03, -2.74], bank.steelDark);
        box(hallStatic, [0.46, 0.14, 0.08], [17.0, gfY + 0.90, -2.14], bank.brass); // brass `অধ্যক্ষ` desk nameplate
        box(hallStatic, [0.34, 0.05, 0.24], [17.62, gfY + 0.86, -2.50], bank.acpBlue); // ledger folder stack
        // Miniature desktop Bangladesh flag on brass stand
        cylinder(hallStatic, 0.05, 0.06, 0.03, [17.85, gfY + 0.85, -2.82], bank.brass, 8);
        cylinder(hallStatic, 0.008, 0.008, 0.36, [17.85, gfY + 1.03, -2.82], bank.brass, 5);
        box(hallStatic, [0.22, 0.13, 0.01], [17.96, gfY + 1.13, -2.82], bank.emeraldWall);
        // High-back executive leather chair + 2 visitor armchairs facing desk
        box(hallStatic, [0.64, 0.10, 0.58], [17.0, gfY + 0.49, -3.45], leatherMat);
        box(hallStatic, [0.62, 0.78, 0.10], [17.0, gfY + 0.91, -3.72], leatherMat);
        cylinder(hallStatic, 0.04, 0.05, 0.46, [17.0, gfY + 0.24, -3.45], bank.stainlessChrome, 8);
        for (const vx of [16.25, 17.75]) {
          box(hallStatic, [0.56, 0.09, 0.52], [vx, gfY + 0.47, -1.42], leatherMat);
          box(hallStatic, [0.56, 0.48, 0.09], [vx, gfY + 0.73, -1.18], leatherMat);
          for (const lxC of [-0.24, 0.24]) for (const lzC of [-0.22, 0.22]) {
            cylinder(hallStatic, 0.018, 0.018, 0.44, [vx + lxC, gfY + 0.23, -1.42 + lzC], bank.stainlessChrome, 5);
          }
        }
        // Clear-glass Mahogany Trophy & Record Almirah (`ট্রফি ও রেকর্ড আলমারি`) displaying gleaming golden cups & bound ledgers!
        box(hallStatic, [2.5, 2.28, 0.10], [20.6, gfY + 1.14, -hd + 0.44], teakWoodMat);
        for (const sxA of [-1.20, 1.20]) box(hallStatic, [0.10, 2.28, 0.54], [20.6 + sxA, gfY + 1.14, -hd + 0.66], teakWoodMat);
        for (const syA of [0.10, 0.76, 1.38, 2.22]) box(hallStatic, [2.44, 0.07, 0.52], [20.6, gfY + syA, -hd + 0.66], lightWoodMat);
        for (const txC of [19.85, 20.45, 21.15]) {
          cylinder(hallStatic, 0.11, 0.05, 0.30, [txC, gfY + 1.62, -hd + 0.68], bank.brass, 10);
          box(hallStatic, [0.24, 0.34, 0.22], [txC, gfY + 0.98, -hd + 0.68], txC > 20.5 ? bank.acpRed : bank.acpBlue);
        }
        const alGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 2.02), trophyGlassMat);
        alGlass.position.set(20.6, gfY + 1.16, -hd + 0.93);
        hallG.add(alGlass);
        // Welcoming College Principal standing beside executive desk
        spawnRealisticHumanGLB({
          url: './assets/player-kurta-blue.glb?v=v2hd',
          x: 18.65, y: gfY + 0.06, z: -2.85, rotY: -0.35, targetH: 1.74,
          clipName: 'Idle', timeOffset: 1.2, kurtaTint: 0xe2e8f0, parentG: hallG,
        });
        // Non-political heritage crest plaque on cream back wall (`স্থাপিত ১৯৫৩ · ঐতিহ্যবাহী কমার্স কলেজ`) + indoor potted corner plant
        addSimpleMenuBoard(hallStatic, 'আযম খান সরকারি কমার্স কলেজ · ১৯৫৩', [
          ['প্রতিষ্ঠাতা', 'খান বাহাদুর আযম খান'],
          ['অবস্থান', '৫৮ বাবু খান রোড, খুলনা'],
          ['মর্যাদা', 'দেশের প্রথম সরকারি কমার্স কলেজ'],
        ], [17.0, gfY + 2.02, -hd + 0.44], 0, 2.65, 1.18, '#064e3b');
        cylinder(hallStatic, 0.22, 0.16, 0.34, [13.4, gfY + 0.18, -hd + 0.95], porticoBrickMat, 8);
        tripoFoliage.add(TRIPO_HEDGE_URL, acx + 13.4, gfY + 0.32, acz - hd + 0.95, 1.15, 0.6, { swayAmp: 0.005, maxDist: 96 });
      }
      addSignBox(hallStatic, bank, {
        title: 'অধ্যক্ষের কার্যালয় (PRINCIPAL\'S OFFICE)',
        subtitle: 'আযম খান সরকারি কমার্স কলেজ, খুলনা',
        bg: '#064e3b', accent: '#fde047', width: 520, height: 116, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.16,
      }, [14.4, gfY + 2.66, 2.52], 0, 2.75, 0.54);
      mergeStaticMeshes(hallStatic);

      shopZones.push({
        label: 'AZAM KHAN GOVT. COMMERCE COLLEGE · MAIN HALL',
        cx: acx, cz: acz, hx: hw + 1.2, hz: hd + 2.0, cos: 1, sin: 0, minY: -0.5, maxY: 9.5,
      });
      const recSvcW = aWorld(0, 0.1);
      registerServiceStation({
        id: 'commerce_college_notice', x: recSvcW.x, z: recSvcW.z, y: gfY, radius: 3.6,
        items: [{
          label: 'কলেজ নোটিশ বোর্ড ও ক্লাস রুটিন দেখুন',
          price: 0, heal: 5, variant: null,
          prompt: '[E] ১৯৫৩ সালের ঐতিহ্যবাহী কমার্স কলেজের ইতিহাস ও নোটিশ পড়ুন',
          toast: '🏛️ আযম খান সরকারি কমার্স কলেজ (স্থাপিত ১৯৫৩) · হিসাববিজ্ঞান কক্ষ ১০১ ঘুরে দেখুন বা সিঁড়ি বেয়ে ২য় তলার বারান্দায় উঠুন!',
        }],
      });

      // --- (2) STARK PURE-WHITE 3-STORY RECTANGULAR STAIRWELL CONNECTOR (`step_26_shot_1.png` dead center!) ---
      {
        const swX = -105.4, swZ = -481.5, swW = 6.2, swD = 9.8, swH = 11.4;
        const pureWhiteStairMat = makeJncPbrPlaster('#f2f4f7', 58656, { rough: 0.74, streak: 0.08 });
        const stairInteriorMat = makeJncPbrPlaster('#5c6670', 58657, { rough: 0.92, streak: 0.20 });
        const stairFlightMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.86 });
        const swG = new THREE.Group();
        swG.position.set(swX, 0, swZ);
        staticG.add(swG);
        const swDGrp = new THREE.Group();
        swDGrp.position.set(swX, 0, swZ);
        dynamicG.add(swDGrp);

        // Rear stairwell enclosure recessed 0.85m behind the front white concrete frame for authentic 3D architectural depth!
        box(swG, [swW, swH, swD - 0.85], [0, swH * 0.5 + 0.16, -0.425], pureWhiteStairMat);
        box(swG, [swW + 0.24, 0.28, swD + 0.24], [0, swH + 0.30, 0], pureWhiteStairMat);
        // Subtle 4th-level rooftop concrete stairwell frame above white block (`step_26_shot_1.png`!)
        box(swG, [swW - 0.6, 2.2, 4.6], [0, swH + 1.48, -1.4], lightGreyEdgeMat);
        box(swG, [swW - 0.3, 0.24, 4.9], [0, swH + 2.66, -1.4], bank.darkConcrete);
        // Front pierced white concrete facade frame (`fzS = swD*0.5`) revealing real angled 3D stair flights & handrails inside!
        const fzS = swD * 0.5 - 0.10;
        // Vertical outer & middle structural white piers
        box(swG, [0.68, swH, 0.28], [-swW * 0.5 + 0.34, swH * 0.5 + 0.16, fzS], pureWhiteStairMat);
        box(swG, [0.56, swH, 0.28], [0.58, swH * 0.5 + 0.16, fzS], pureWhiteStairMat);
        box(swG, [0.66, swH, 0.28], [swW * 0.5 - 0.33, swH * 0.5 + 0.16, fzS], pureWhiteStairMat);
        // Horizontal spandrel beams between GF, 2F & 3F openings
        for (const syB of [0.34, 3.45, 6.95, 10.45]) {
          box(swG, [swW + 0.08, 1.30, 0.30], [0, syB, fzS], pureWhiteStairMat);
        }
        for (const [wy, wh] of [[1.75, 1.90], [5.20, 2.10], [8.70, 1.95]]) {
          // Dark shaded interior stairwell backing + real angled diagonal concrete stair flight & dark iron handrail inside!
          box(swG, [swW - 0.4, wh + 0.3, 0.10], [0, wy, fzS - 0.72], stairInteriorMat, { castShadow: false });
          const flight = box(swG, [2.75, 0.24, 0.52], [-1.05, wy - 0.08, fzS - 0.44], stairFlightMat);
          flight.rotation.z = 0.46;
          rodBetween(swG, [-2.25, wy - 0.18, fzS - 0.22], [0.15, wy + 0.85, fzS - 0.22], 0.028, bank.steelDark, 4);
          // Crisp slender vertical white mullion + slim security horizontal bars
          box(swG, [0.14, wh + 0.1, 0.18], [-1.05, wy, fzS], pureWhiteStairMat);
          for (const gyB of [-0.45, 0.0, 0.45]) {
            box(swG, [4.8, 0.022, 0.022], [-0.05, wy + gyB, fzS - 0.04], bank.steelDark, { castShadow: false });
          }
          // Warm interior staircase fluorescent tube glowing softly at night!
          box(swDGrp, [1.45, 0.05, 0.10], [-1.05, wy + wh * 0.44, fzS - 0.48], bank.lampGlow, { castShadow: false });
        }
        addOBB(swX, swZ, swW, swD, 0, swH + 1.0);
      }

      // --- (3) HISTORIC OLDER 2-STORY NORTH-EAST ACADEMIC WING (`step_26` & `step_57_1`!) ---
      {
        const neX = -85.0, neZ = -482.0, neW = 34.6, neD = 9.4, neH = 7.4;
        const oldCreamBeigeMat = makeJncPbrPlaster('#d9d2bc', 58658, { rough: 0.88, streak: 0.36 });
        const oldCoralTrimMat = makeJncPbrPlaster('#c97a6b', 58659, { rough: 0.82, streak: 0.22 });
        const oldRecessDarkMat = new THREE.MeshStandardMaterial({ color: 0x1a2024, roughness: 0.92 });
        const neG = new THREE.Group();
        neG.position.set(neX, 0, neZ);
        staticG.add(neG);
        const neDGrp = new THREE.Group();
        neDGrp.position.set(neX, 0, neZ);
        dynamicG.add(neDGrp);

        box(neG, [neW + 0.3, 0.32, neD + 0.3], [0, 0.16, 0], graniteMat);
        // Core rear body recessed behind deep 2.1m heritage covered veranda
        box(neG, [neW, neH, neD - 2.1], [0, 0.32 + neH * 0.5, -1.05], oldCreamBeigeMat);
        // Veranda 2F & Roof slabs + signature weathered CORAL-PINK rooftop parapet trim (`step_57_shot_1.png`!)
        box(neG, [neW + 0.16, 0.24, 2.35], [0, 0.32 + 3.68, neD * 0.5 - 1.12], oldCreamBeigeMat);
        box(neG, [neW + 0.34, 0.32, neD + 0.36], [0, 0.32 + neH + 0.12, 0.04], oldCreamBeigeMat);
        box(neG, [neW + 0.42, 0.52, neD + 0.44], [0, 0.32 + neH + 0.52, 0.04], oldCoralTrimMat);
        // Raised vintage cream stairwell turret on roof (`step_57_shot_1.png`!)
        box(neG, [3.6, 2.2, 3.2], [-2.5, 0.32 + neH + 1.72, -1.2], oldCreamBeigeMat);
        box(neG, [3.85, 0.26, 3.45], [-2.5, 0.32 + neH + 2.90, -1.2], oldCoralTrimMat);

        // 10-Bay deep shadowed GF & 2F veranda colonnade (`step_26` & `step_57_1`!)
        const neBays = 10;
        const neStep = neW / neBays; // 3.46m
        const neFz = neD * 0.5 - 0.08;
        for (let i = 0; i <= neBays; i++) {
          const px = -neW * 0.5 + i * neStep;
          box(neG, [0.36, neH, 0.38], [px, 0.32 + neH * 0.5, neFz], oldCreamBeigeMat);
        }
        for (let b = 0; b < neBays; b++) {
          const mx = -neW * 0.5 + (b + 0.5) * neStep;
          const bw = neStep - 0.36;
          // Deep dark classroom back-shadow band & vintage grilled windows
          box(neG, [bw, 2.45, 0.10], [mx, 0.32 + 1.48, neFz - 1.98], oldRecessDarkMat, { castShadow: false });
          box(neG, [bw, 1.95, 0.10], [mx, 0.32 + 5.15, neFz - 1.98], oldRecessDarkMat, { castShadow: false });
          addLocalGrilledWindow(neG, mx, 0.32 + 1.65, neFz - 1.92, 1.55, 1.38, 0, false);
          addLocalGrilledWindow(neG, mx, 0.32 + 5.25, neFz - 1.92, 1.65, 1.38, 0, b % 3 === 0);
          // 2F weathered waist-high parapet + vintage carved jali ventilator louvers + warm veranda ceiling tube!
          box(neG, [bw, 0.96, 0.22], [mx, 0.32 + 4.18, neFz], oldCreamBeigeMat);
          for (const jx of [-0.75, 0.0, 0.75]) {
            box(neG, [0.36, 0.18, 0.24], [mx + jx, 0.32 + 4.32, neFz], oldRecessDarkMat, { castShadow: false });
          }
          box(neG, [bw, 0.42, 0.22], [mx, 0.32 + 3.42, neFz], oldCreamBeigeMat);
          box(neG, [bw, 0.42, 0.22], [mx, 0.32 + 7.16, neFz], oldCreamBeigeMat);
          if (b % 2 === 0) {
            box(neDGrp, [1.2, 0.04, 0.10], [mx, 0.32 + 3.46, neFz - 0.95], bank.lampGlow, { castShadow: false });
            box(neDGrp, [1.2, 0.04, 0.10], [mx, 0.32 + 7.10, neFz - 0.95], bank.lampGlow, { castShadow: false });
          }
        }
        // Detailed East gable facing Canteen & Cycle Shed (zero blank wall!)
        for (const fy of [0.32, 4.02]) {
          addLocalGrilledWindow(neG, neW * 0.5 + 0.01, fy + 1.66, -2.5, 1.65, 1.38, Math.PI * 0.5, false);
          addLocalGrilledWindow(neG, neW * 0.5 + 0.01, fy + 1.66, 0.8, 1.65, 1.38, Math.PI * 0.5, false);
        }
        // Subtle historic heritage wing nameplate
        addSignBox(neDGrp, bank, {
          title: 'পুরাতন একাডেমিক ভবন (১৯৫৩) · অর্থনীতি ও বাংলা বিভাগ',
          subtitle: 'OLD ACADEMIC WING · ESTD. 1953',
          bg: '#3f3a34', fg: '#fef3c7', accent: '#c97a6b', width: 640, height: 108, align: 'center',
        }, [0, 0.32 + 4.18, neFz + 0.18], 0, 6.2, 0.68);
        addOBB(neX, neZ, neW + 0.2, neD + 0.2, 0, neH + 1.2);
      }
    }

    // 4g. RELOCATED WALK-IN "কমার্স কলেজ ক্যান্টিন" (-54.8, -471.0, East edge facing West!) + CYCLE SHED (-56.2, -483.0)
    //     + REAL WHITE-AND-PINK TILED GARDEN BEDS (`step_57_1`) + WHITEWASHED TREE TRUNKS + DENSE EAST SHADE BELT + PALMYRA PALM!
    buildWalkableShop({
      name: 'CommerceCollegeCanteen',
      zoneLabel: 'COMMERCE COLLEGE CANTEEN',
      cx: -54.8, cz: -471.0, rotY: -Math.PI * 0.5, w: 11.6, d: 8.2, upperFloors: 0,
      wallMat: colonialCreamMat, dadoMat: teakWoodMat, accentMat: porticoBrickMat, floorMat: tileFloorMat,
      tinAwning: true, doorWidth: 4.4,
      signTitle: 'কমার্স কলেজ ক্যান্টিন · স্টুডেন্ট কর্নার',
      signSub: 'গরম সিঙ্গারা · সমুচা · মাটির ভাড় দুধ চা · বাটার বন ও তেহারি',
      signBg: '#064e3b', signAccent: '#fde047',
      buildInterior: ({ intG, liveIntG, shopS, toWorld, rotY, hw, hd, floorY, h }) => {
        box(shopS, [12.4, 0.42, 8.8], [0, h + 0.52, 0], porticoBrickMat);
        box(shopS, [12.8, 0.14, 9.2], [0, h + 0.80, 0], bank.corrugatedTin, { uvScale: 2.0 });

        const counterMural = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 3.70), canteenCounterMat);
        counterMural.position.set(0, floorY + 1.88, -hd + 0.34);
        intG.add(counterMural);

        addSimpleMenuBoard(intG, 'কমার্স কলেজ ক্যান্টিন মূল্যতালিকা', [
          ['গরম সিঙ্গারা / সমুচা', '৳১০'],
          ['মাটির ভাড় দুধ চা', '৳১০'],
          ['স্পেশাল বাটার বন ও মালাই চা', '৳৩০'],
          ['ছাত্র প্যাকেজ তেহারি (হাফ)', '৳৬০'],
        ], [-hw + 0.38, floorY + 2.02, 0.4], Math.PI * 0.5, 2.5, 1.32, '#064e3b');

        box(intG, [5.8, 0.96, 0.86], [0, floorY + 0.48, -hd + 1.88], teakWoodMat);
        box(intG, [5.9, 0.06, 0.94], [0, floorY + 0.98, -hd + 1.88], bank.stainlessChrome);
        box(intG, [2.1, 0.82, 0.64], [-1.7, floorY + 1.40, -hd + 1.88], bank.glassClearTint);
        cylinder(intG, 0.23, 0.26, 0.42, [1.55, floorY + 1.22, -hd + 1.88], bank.brass, 14);
        const cw = toWorld(0, -hd + 1.88);
        addOBB(cw.x, cw.z, 5.9, 0.96, rotY, 2.5);
        const stW = toWorld(1.55, -hd + 1.88);
        spawnAnimatedSteam(stW.x, floorY + 1.54, stW.z, 3, 0.09);

        spawnRealisticHumanGLB({
          url: './assets/player-bangladeshi.glb?v=v8clean',
          x: 0.25, y: floorY + 0.02, z: -hd + 1.12, rotY: 0, targetH: 1.70,
          clipName: 'Idle', timeOffset: 3.1, kurtaTint: 0x99f6e4, parentG: liveIntG || intG,
        });

        for (const tx of [-3.2, 3.2]) {
          box(intG, [1.50, 0.72, 0.86], [tx, floorY + 0.36, 1.05], teakWoodMat);
          box(intG, [1.58, 0.04, 0.92], [tx, floorY + 0.74, 1.05], bank.stainlessChrome);
          addTeaTableProps(intG, bank, tx, floorY + 0.76, 1.05, 'malta');
          const tw = toWorld(tx, 1.05);
          addOBB(tw.x, tw.z, 1.58, 0.92, rotY, 1.4);
          const sPos = toWorld(tx, 1.92);
          seats.push({ seatX: sPos.x, seatZ: sPos.z, seatY: floorY + 0.46, yaw: rotY + Math.PI, fy: floorY, label: 'কলেজ ক্যান্টিন টেবিল', shopServiceId: 'college_canteen' });
        }

        const svcPos = toWorld(0, -hd + 3.0);
        registerServiceStation({
          id: 'college_canteen', x: svcPos.x, z: svcPos.z, y: floorY, radius: 3.2,
          items: [
            {
              label: 'গরম সিঙ্গারা + দুধ চা (৳২০)',
              price: 20, heal: 24, variant: 'singara_tea',
              prompt: '[E] ক্যান্টিনে গরম সিঙ্গারা ও দুধ চা খান (৳২০ · +24 HP)  [K] মেনু বদলান',
              toast: '🥟 ক্যান্টিন মামা গরম সিঙ্গারা ও কড়া দুধ চা দিলেন (+24 HP)!',
            },
            {
              label: 'ক্যান্টিনের স্পেশাল বন ও মালাই চা (৳৩০)',
              price: 30, heal: 28, variant: 'butter_bun',
              prompt: '[E] বাটার বন ও মালাই চা খান (৳৩০ · +28 HP)  [K] মেনু বদলান',
              toast: '🥐 বাটার বন আর মালাই চায়ের আড্ডায় প্রাণ ফিরে এলো (+28 HP)!',
            },
            {
              label: 'তেহারি প্লেট (হাফ · ছাত্র প্যাকেজ ৳৬০)',
              price: 60, heal: 40, variant: 'khichuri_tehari',
              prompt: '[E] ছাত্র প্যাকেজ তেহারি খান (৳৬০ · +40 HP)  [K] মেনু বদলান',
              toast: '🍛 কমার্স কলেজ ক্যান্টিনের গরম তেহারি খেলেন (+40 HP)!',
            },
          ],
        });
      },
    });
    // Paved concrete apron connecting Canteen entrance cleanly to East walkway (`x = -65.8`)
    box(staticG, [6.4, 0.165, 11.8], [-61.8, 0.082, -471.0], campusRoadMat, { castShadow: false, uvScale: 5.5 });
    addWalkableSlab(-61.8, -471.0, 6.8, 12.2, 0, 0.165);

    // Relocated Covered Student Cycle & Motorcycle Shed (-56.2, -483.0 — shelters the 4 existing relocated bikes!)
    {
      const shx = -56.2, shz = -483.0;
      box(staticG, [9.2, 0.16, 5.4], [shx, 0.08, shz], campusRoadMat, { castShadow: false });
      for (const sx of [-4.2, 0, 4.2]) {
        for (const sz of [-2.3, 2.3]) {
          cylinder(staticG, 0.055, 0.065, 2.75, [shx + sx, 1.45, shz + sz], ironFenceMat, 6);
        }
      }
      const shedRoof = box(staticG, [9.8, 0.10, 6.0], [shx, 2.86, shz], bank.corrugatedTin, { uvScale: 1.8 });
      shedRoof.rotation.x = 0.10;
      // Steel bicycle wheel-slot parking rack rail + evening CFL illumination inside Cycle Shed
      rodBetween(staticG, [shx - 4.0, 0.42, shz - 1.65], [shx + 4.0, 0.42, shz - 1.65], 0.022, ironFenceMat, 5);
      for (let rxB = shx - 3.6; rxB <= shx + 3.65; rxB += 0.9) {
        box(staticG, [0.03, 0.42, 0.52], [rxB, 0.28, shz - 1.65], ironFenceMat);
      }
      box(dynamicG, [1.2, 0.05, 0.10], [shx, 2.72, shz], bank.lampGlow, { castShadow: false });
      addWarmLightSpill(dynamicG, shx, 0.17, shz + 1.2, 8.8, 6.2, 0, 0.0, 0.36);
      addSignBox(dynamicG, bank, {
        title: 'ছাত্র সাইকেল ও মোটরসাইকেল গ্যারেজ',
        subtitle: 'STUDENT CYCLE & BIKE PARKING',
        bg: '#1e293b', accent: '#fde047', width: 440, height: 104, align: 'center',
        dayEmissive: 0.02, nightEmissive: 0.18,
      }, [shx, 2.68, shz + 2.98], 0, 4.4, 0.52);
    }

    // 4 Real Rectangular WHITE-AND-PINK TILED GARDEN BEDS along North Walkway (`step_57_shot_1.png`!)
    {
      const pwTileTex = makePinkWhiteGardenTileTex();
      const pwTileMat = new THREE.MeshStandardMaterial({ map: pwTileTex, roughness: 0.42, metalness: 0.04 });
      const bedSoilMat = new THREE.MeshStandardMaterial({ color: 0x453526, roughness: 0.96 });
      const bedFernMat = new THREE.MeshStandardMaterial({ color: 0x3b7a24, roughness: 0.86 });
      const bedSproutMat = new THREE.MeshStandardMaterial({ color: 0x5ca02e, roughness: 0.82 });
      const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.70 });
      const roseBudMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.68 });
      const rndBed = seeded(58671);

      for (const gx of [-106.5, -96.5, -86.5, -76.5]) {
        const gz = -467.3;
        const bw = 4.25, bd = 1.48, bh = 0.34;
        // White ceramic vertical outer curb sides + patterned white-and-pink tiled top rim (`step_57_shot_1.png`!)
        box(staticG, [bw, bh, bd], [gx, 0.14 + bh * 0.5, gz], bank.modernWhite);
        box(staticG, [bw + 0.06, 0.05, bd + 0.06], [gx, 0.14 + bh + 0.02, gz], pwTileMat, { uvScale: 0.65 });
        box(staticG, [bw - 0.38, 0.06, bd - 0.38], [gx, 0.14 + bh + 0.028, gz], bedSoilMat, { castShadow: false });
        // Real sculpted 3D botanical greenery & flowering Ixora shrubs inside each white-and-pink tiled bed (`step_57_shot_1.png`!)
        for (let k = 0; k < 4; k++) {
          const px = gx - 1.38 + k * 0.92;
          const pz = gz + (rndBed() - 0.5) * 0.18;
          const isIx = (k === 1 || k === 3) && (Math.round(gx) % 2 === 0);
          tripoFoliage.add(isIx ? TRIPO_IXORA_URL : TRIPO_HEDGE_URL, px, 0.14 + bh, pz, isIx ? 0.72 : 0.68, rndBed() * 6.28, { swayAmp: 0.018, maxDist: 195 });
        }
        addOBB(gx, gz, bw, bd, 0, 0.55);
      }
    }

    // REAL FULL-HEIGHT MATURE CAMPUS TREES WITH WHITEWASHED TRUNKS (`চুনকাম করা গাছ`, `step_22` & `step_57_1`!)
    // + DENSE LUSH EAST & SE SHADE BELT (`step_4`, `step_20`, `step_26`!) — central sports field stays 100% WIDE OPEN!
    {
      const limeWashMat = new THREE.MeshStandardMaterial({ color: 0xf1f3f2, roughness: 0.92 });
      const redBandMat = new THREE.MeshStandardMaterial({ color: 0xb9382c, roughness: 0.86 });
      const addWhitewashedCampusTree = (tx, tz, heightM, url, yaw = tx * 0.45, collar = true) => {
        tripoFoliage.add(url, tx, 0.14, tz, heightM, yaw, { swayAmp: 0.025, maxDist: 235 });
        if (collar) {
          // Classic Bangladeshi govt. college whitewashed lower bark collar + thin terracotta-red stripe (`step_22` & `step_57_1`!)
          const isBakul = (url === TRIPO_BAKUL_URL);
          const rTop = isBakul ? Math.min(0.44, heightM * 0.032) : 0.20;
          const rBot = isBakul ? Math.min(0.52, heightM * 0.039) : 0.25;
          cylinder(staticG, rTop, rBot, 1.36, [tx, 0.80, tz], limeWashMat, 10);
          cylinder(staticG, rTop + 0.015, rBot - 0.01, 0.18, [tx, 0.68, tz], redBandMat, 10);
        }
        addCircle(tx, tz, 0.36, heightM);
      };

      // North Walkway whitewashed-trunk trees (`step_26` & `step_57_1` — kept clear of Blue Hardcourt & wing sightlines!)
      addWhitewashedCampusTree(-112.5, -467.4, 9.8, TRIPO_BAKUL_URL, 0.8, true);
      addWhitewashedCampusTree(-91.5, -467.2, 10.6, TRIPO_ASHOK_URL, 1.7, true);
      addWhitewashedCampusTree(-71.2, -466.8, 11.4, TRIPO_BAKUL_URL, 2.4, true);

      // Iconic East-Corner Shade Tree with whitewashed-and-red-ringed trunk framing South 4F Arched Building (`step_22_shot_1.png`!)
      addWhitewashedCampusTree(-74.6, -427.6, 12.6, TRIPO_BAKUL_URL, 1.1, true);
      // West-side framing shade trees flanking 4F Arched Building (`step_20_shot_1.png` far right!)
      addWhitewashedCampusTree(-121.8, -424.5, 11.2, TRIPO_BAKUL_URL, 2.2, true);
      addWhitewashedCampusTree(-134.5, -423.8, 10.4, TRIPO_ASHOK_URL, 0.5, true);
      addWhitewashedCampusTree(-149.8, -434.2, 9.6, TRIPO_BAKUL_URL, 1.9, true);

      // DENSE LUSH EAST & SE SHADE TREE BELT (`step_4`, `step_20`, `step_26` — clear of Mosque entry sahn `z: -457..-442`!)
      for (const [tx, tz, th, url] of [
        [-64.2, -434.5, 12.2, TRIPO_BAKUL_URL],
        [-58.5, -426.0, 13.4, TRIPO_BAKUL_URL],
        [-52.0, -420.5, 12.8, TRIPO_ASHOK_URL],
        [-48.2, -430.5, 13.2, TRIPO_BAKUL_URL],
        [-54.5, -436.2, 11.6, TRIPO_ASHOK_URL],
        [-48.0, -439.5, 12.4, TRIPO_BAKUL_URL],
        [-64.8, -461.8, 11.8, TRIPO_BAKUL_URL],
        [-50.5, -461.5, 12.6, TRIPO_ASHOK_URL],
        [-48.2, -478.0, 12.0, TRIPO_BAKUL_URL],
        [-49.5, -492.5, 11.8, TRIPO_BAKUL_URL],
        [-64.5, -494.5, 11.4, TRIPO_ASHOK_URL],
        [-70.5, -421.2, 11.8, TRIPO_BAKUL_URL],
      ]) {
        addWhitewashedCampusTree(tx, tz, th, url, tx * 0.37, tx < -62);
      }

      // ICONIC 15.8m TALL LEANING PALMYRA PALM (`তালগাছ`) towering over the SE shade tree belt (`step_20` & `step_26`!)
      {
        const ptx = -61.8, ptz = -424.2;
        const palmBarkMat = new THREE.MeshStandardMaterial({ color: 0x4b4238, roughness: 0.94 });
        const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x2f5922, roughness: 0.84, side: THREE.DoubleSide });
        const palmDryMat = new THREE.MeshStandardMaterial({ color: 0x7c5832, roughness: 0.92, side: THREE.DoubleSide });
        const segs = 10;
        const totalPH = 15.8;
        let topX = ptx, topZ = ptz;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs, t1 = (s + 1) / segs;
          const x0 = ptx - Math.pow(t0, 1.35) * 2.6, z0 = ptz - Math.pow(t0, 1.35) * 1.1;
          const x1 = ptx - Math.pow(t1, 1.35) * 2.6, z1 = ptz - Math.pow(t1, 1.35) * 1.1;
          const r = 0.28 * (1 - t0 * 0.42);
          rodBetween(staticG, [x0, 0.14 + t0 * totalPH, z0], [x1, 0.14 + t1 * totalPH, z1], r, palmBarkMat, 8);
          topX = x1; topZ = z1;
        }
        // Tight round fan-palm crown (`তালগাছের মাথা`) with dry golden hanging petioles underneath (`step_20` & `step_26`!)
        for (let d = 0; d < 7; d++) {
          const da = (d / 7) * Math.PI * 2;
          const df = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.35, 5), palmDryMat);
          df.position.set(topX + Math.cos(da) * 0.55, totalPH - 0.55, topZ + Math.sin(da) * 0.55);
          df.rotation.z = Math.cos(da) * 0.55; df.rotation.x = -Math.sin(da) * 0.55;
          staticG.add(df);
        }
        for (let f = 0; f < 16; f++) {
          const fa = (f / 16) * Math.PI * 2;
          const elev = f % 2 === 0 ? 0.52 : -0.18;
          const fan = new THREE.Mesh(new THREE.CircleGeometry(1.18, 7, 0, Math.PI * 1.25), palmFrondMat);
          fan.position.set(topX + Math.cos(fa) * 1.45, totalPH + 0.55 + elev * 1.15, topZ + Math.sin(fa) * 1.45);
          fan.rotation.set(0.75 + elev, -fa, 0.25);
          fan.castShadow = true;
          staticG.add(fan);
        }
        addCircle(ptx, ptz, 0.34, totalPH);
      }

      // Tall Coconut Palms rising cleanly behind North Academic Wing & East canopy (`step_26` & `step_57_2`!)
      addCoconutPalm(-142.0, -496.5, 13.4, 0.5, 0.3);
      addCoconutPalm(-124.5, -494.5, 14.2, -0.4, 0.35);
      addCoconutPalm(-113.0, -495.0, 13.8, 0.35, -0.3);
      addCoconutPalm(-74.0, -495.5, 13.6, -0.45, 0.35);
      addCoconutPalm(-63.5, -431.0, 11.4, -0.55, 0.3);
      addCoconutPalm(-156.8, -417.0, 11.2, 0.4, -0.35);
    }

    // Flowering Bougainvillea accents near Mosque courtyard edge, South walkway & Gate lawn (NEVER inside the open field!)
    for (const [bxF, bzF, scF] of [
      [-64.2, -458.5, 1.65], [-64.2, -440.5, 1.65], [-150.5, -445.0, 1.55], [-125.0, -425.2, 1.45],
    ]) {
      tripoFoliage.add(KHULNA_BOUGAINVILLEA_URL, bxF, 0.14, bzF, scF, bxF * 0.7, { swayAmp: 0.02, maxDist: 195 });
    }

    // Distant lush treeline outside North college perimeter fence (Upper Jessore Rd skyline green backdrop!)
    for (const [ntx, ntz, nth, nUrl] of [
      [-142.0, -508.5, 11.8, TRIPO_BAKUL_URL], [-126.5, -509.5, 12.4, TRIPO_ASHOK_URL],
      [-104.5, -508.5, 12.0, TRIPO_BAKUL_URL], [-98.2, -507.5, 11.4, TRIPO_ASHOK_URL],
      [-66.0, -508.0, 11.6, TRIPO_ASHOK_URL],
    ]) {
      tripoFoliage.add(nUrl, ntx, 0.14, ntz, nth, ntx * 0.3, { swayAmp: 0.024, maxDist: 245 });
    }

    // Fallen Crimson Krishnachura Petals & Golden Bakul Leaves beneath the SW & SE Krishnachura canopies
    {
      const cPetMat = new THREE.MeshStandardMaterial({ color: 0xd94520, roughness: 0.82, side: THREE.DoubleSide });
      const cLeafMat = new THREE.MeshStandardMaterial({ color: 0xb48234, roughness: 0.88, side: THREE.DoubleSide });
      const cPetGeo = new THREE.CircleGeometry(0.044, 6);
      cPetGeo.rotateX(-Math.PI * 0.5);
      cPetGeo.scale(1.4, 1, 0.65);
      const rndC = seeded(58911);
      for (const [cxP, czP] of [[-142.0, -441.0], [-68.5, -432.5]]) {
        for (let k = 0; k < 34; k++) {
          const ang = rndC() * Math.PI * 2;
          const rad = 0.6 + rndC() * 4.8;
          const pM = new THREE.Mesh(cPetGeo, k % 3 === 0 ? cLeafMat : cPetMat);
          pM.position.set(cxP + Math.cos(ang) * rad, 0.152, czP + Math.sin(ang) * rad);
          pM.rotation.y = rndC() * Math.PI * 2;
          staticG.add(pM);
        }
      }
    }

    // Tall Vintage Curved Campus Yard Light Pole beside North Forecourt (`step_57_shot_2.png`!) + Diagonal Overhead Fiber/Power Drop Cable (`step_24_shot_1.png`!) + PVC AC Drain Pipes & CCTV on 4F NW Wing!
    {
      const plX = -128.5, plZ = -469.2;
      cylinder(staticG, 0.065, 0.095, 7.6, [plX, 3.94, plZ], bank.steelDark, 8);
      rodBetween(staticG, [plX, 7.35, plZ], [plX - 1.35, 7.85, plZ + 0.35], 0.036, bank.steelDark, 6);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 10), bank.concrete);
      hood.position.set(plX - 1.38, 7.82, plZ + 0.36);
      staticG.add(hood);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bank.lampGlow);
      bulb.position.set(plX - 1.38, 7.68, plZ + 0.36);
      dynamicG.add(bulb);
      addStreetlampHalo(dynamicG, plX - 1.38, 7.64, plZ + 0.36);
      addWarmLightSpill(dynamicG, plX - 0.8, 0.18, plZ + 0.2, 11.5, 11.5, 0, 0.0, 0.48);
      addCircle(plX, plZ, 0.18, 7.8);
      // Diagonal overhead power/fiber cable stretching naturally from yard pole into 4F NW Wing (`step_24_shot_1.png`!)
      rodBetween(staticG, [plX, 6.45, plZ], [-139.5, 9.85, -476.1], 0.012, ironFenceMat, 4);
      rodBetween(staticG, [plX, 6.25, plZ], [-118.0, 8.95, -476.1], 0.011, ironFenceMat, 4);
      // Authentic PVC AC condensate pipes, rainwater downspouts & wall-mounted campus CCTV cameras on 4F NW Wing
      const nwPvcMat = new THREE.MeshStandardMaterial({ color: 0x708090, roughness: 0.56 });
      for (const pxD of [-155.9, -128.4, -112.1]) {
        cylinder(staticG, 0.032, 0.036, 10.6, [pxD, 5.5, -476.02], nwPvcMat, 6);
      }
      for (const [cxC, cyC] of [[-146.7, 4.15], [-132.1, 4.15], [-118.2, 4.15]]) {
        box(staticG, [0.11, 0.09, 0.22], [cxC, cyC, -475.86], bank.modernWhite);
        cylinder(staticG, 0.032, 0.032, 0.06, [cxC, cyC - 0.01, -475.73], bank.steelDark, 6);
        addWarmLightSpill(dynamicG, cxC, 0.18, -473.5, 9.5, 6.2, 0, 0.0, 0.36);
      }
    }

    // ARCHITECTURAL SKYLINE DRESS-UP FOR BACKGROUND `SW 10F CONCRETE TOWER` (-58.0, -499.0, looming behind NE Wing in `commerce_13` & `commerce_02`!)
    // Includes solid warm-cream apartment core & glazed windows so it NEVER appears hollow regardless of Circuit House GLB distance culling!
    {
      const tx10 = -58.0, tz10 = -499.0;
      const tWallMat = makeJncPbrPlaster('#ddd9ce', 58710, { rough: 0.86, streak: 0.26 });
      const tBalMat = makeJncPbrPlaster('#e6e3da', 58711, { rough: 0.84, streak: 0.20 });
      const tTrimMat = makeJncPbrPlaster('#b84c38', 58712, { rough: 0.78, streak: 0.16 });
      const tRailMat = new THREE.MeshStandardMaterial({ color: 0x26313d, roughness: 0.45, metalness: 0.65 });
      const tMastRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.52, metalness: 0.45 });
      // Solid 10-story apartment core body (cleanly nested inside corner pilasters & balconies!)
      box(staticG, [18.2, 30.6, 17.6], [tx10, 15.3, tz10], tWallMat);
      // Corner terracotta-ochre vertical pilasters wrapping South-West & South-East edges (`z = -489.9`)
      for (const [cxP, czP] of [[-67.35, -489.95], [-48.65, -489.95], [-67.35, -508.05], [-48.65, -508.05]]) {
        box(staticG, [0.68, 30.8, 0.68], [cxP, 15.4, czP], tTrimMat);
      }
      // Projecting concrete balconies, sky-reflective apartment windows & dark-steel railings across Floors 3..10 facing Commerce College!
      for (let fl = 2; fl < 10; fl++) {
        const fy = fl * 3.05 + 0.35;
        // South face balconies & 4-bay glazed apartment windows (facing directly into `commerce_13` & `commerce_02`!)
        box(staticG, [18.9, 0.24, 0.95], [tx10, fy, -489.58], tBalMat);
        box(staticG, [18.9, 0.08, 0.08], [tx10, fy + 0.92, -489.14], tRailMat);
        box(staticG, [18.9, 0.05, 0.06], [tx10, fy + 0.52, -489.14], tRailMat);
        for (let rx = -66.5; rx <= -49.4; rx += 2.85) {
          box(staticG, [0.06, 0.92, 0.06], [rx, fy + 0.46, -489.14], tRailMat);
        }
        for (const wx10 of [-64.0, -60.0, -56.0, -52.0]) {
          const litWin = ((fl + Math.abs(Math.round(wx10))) % 3 === 0);
          box(staticG, [2.35, 1.56, 0.10], [wx10, fy + 1.52, -490.16], litWin ? bank.mezWindowLit : bank.mezWindow, { castShadow: false });
          box(staticG, [2.52, 0.08, 0.22], [wx10, fy + 2.34, -490.08], tBalMat);
        }
        // West face sunshade ledges, balcony rails & glazed apartment windows (visible from `commerce_02` & `commerce_13`!)
        box(staticG, [0.85, 0.22, 18.2], [-67.62, fy, tz10], tBalMat);
        box(staticG, [0.08, 0.07, 18.2], [-67.98, fy + 0.88, tz10], tRailMat);
        for (const wz10 of [-504.5, -499.0, -493.5]) {
          box(staticG, [0.10, 1.52, 2.55], [-67.14, fy + 1.50, wz10], (fl % 2 === 0) ? bank.mezWindow : bank.mezWindowLit, { castShadow: false });
        }
      }
      // Rooftop terracotta crown band, stair mumty, Gazi water tanks & tall Khulna red-white steel telecom lattice mast (`step_26_shot_1.png`!)
      box(staticG, [19.4, 0.72, 18.8], [tx10, 30.95, tz10], tTrimMat);
      box(staticG, [4.6, 2.8, 4.2], [-56.0, 32.5, -498.5], tBalMat);
      cylinder(staticG, 0.85, 0.88, 1.55, [-62.5, 32.0, -495.5], bank.waterTank, 10);
      // Iconic Khulna rooftop telecom lattice mast (`h = 11.5m` alternating red/white sections + aviation beacon!)
      const mxT = -61.8, mzT = -494.5, mBaseY = 31.3;
      for (let seg = 0; seg < 6; seg++) {
        const y0 = mBaseY + seg * 1.9, y1 = y0 + 1.9;
        const w0 = 0.78 * (1 - seg * 0.11), w1 = 0.78 * (1 - (seg + 1) * 0.11);
        const sMat = seg % 2 === 0 ? tMastRed : bank.modernWhite;
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          rodBetween(staticG, [mxT + sx * w0, y0, mzT + sz * w0], [mxT + sx * w1, y1, mzT + sz * w1], 0.036, sMat, 5);
        }
        rodBetween(staticG, [mxT - w0, y0, mzT + w0], [mxT + w1, y1, mzT + w1], 0.022, sMat, 4);
        rodBetween(staticG, [mxT + w0, y0, mzT + w0], [mxT - w1, y1, mzT + w1], 0.022, sMat, 4);
      }
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
      beacon.position.set(mxT, mBaseY + 11.6, mzT);
      dynamicG.add(beacon);
    }

    // Perimeter Student Benches (with grounded AO contact shadows!), Campus Pedestal Waste Bins, Stormwater Drain Grates,
    // Drinking-Water Tap Stand, Field Cricket Stumps + Football, Living College Students, Drifting Petals & Soaring Sky Birds!
    for (const [bx, bz, byaw] of [
      [-136.5, -469.2, 0], [-115.2, -469.2, 0], [-81.5, -469.2, 0],
      [-130.0, -426.3, Math.PI], [-108.0, -426.3, Math.PI], [-88.0, -426.3, Math.PI],
      [-149.1, -448.5, Math.PI * 0.5], [-64.2, -463.8, -Math.PI * 0.5],
    ]) {
      addSidewalkBench(dynamicG, bank, bx, bz, byaw);
      const bSh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
      bSh.scale.set(2.15, 1, 0.92); bSh.rotation.y = byaw; bSh.position.set(bx, 0.169, bz); dynamicG.add(bSh);
      addOBB(bx, bz, 1.75, 0.52, byaw, 1.1);
    }
    for (const [lx, lz] of [
      [-144.8, -469.2], [-101.5, -468.8], [-74.0, -468.8],
      [-138.0, -429.4], [-96.5, -429.4], [-67.2, -441.5], [-67.2, -457.2],
    ]) {
      addCampusGlobeLamp(lx, lz, 4.1, 0.16);
    }

    // Lush Tall East Tree Screen masking exterior background commercial block behind NE Canteen/Cycle Shed (`commerce_13` far-right!)
    tripoFoliage.add(TRIPO_BAKUL_URL, -45.8, 0.14, -476.5, 14.2, 0.9, { swayAmp: 0.025, maxDist: 245 });
    tripoFoliage.add(TRIPO_ASHOK_URL, -45.2, 0.14, -486.5, 14.8, 2.2, { swayAmp: 0.022, maxDist: 245 });

    // Authentic Bangladeshi College Sports Field Props: Stitched Leather Classic Football (`ফুটবল`) + Wooden Cricket Stumps & Bails (`ক্রিকেট স্ট্যাম্প`)!
    {
      const ballMat = new THREE.MeshStandardMaterial({ map: makeClassicFootballTex(), roughness: 0.54, metalness: 0.04 });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 12), ballMat);
      ball.position.set(-105.6, 0.305, -443.8); ball.castShadow = true; dynamicG.add(ball);
      const ballSh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
      ballSh.scale.set(0.42, 1, 0.42); ballSh.position.set(-105.6, 0.150, -443.8); dynamicG.add(ballSh);
      // Twin sets of wooden cricket stumps + bails pitched along the worn center cricket strip!
      const stumpMat = new THREE.MeshStandardMaterial({ color: 0xdcb478, roughness: 0.68 });
      for (const sxW of [-112.2, -99.8]) {
        for (const szOff of [-0.11, 0.0, 0.11]) {
          cylinder(staticG, 0.016, 0.018, 0.72, [sxW, 0.50, -444.0 + szOff], stumpMat, 6);
        }
        rodBetween(staticG, [sxW, 0.87, -444.11], [sxW, 0.87, -443.89], 0.011, stumpMat, 4);
      }
    }

    // 3D Recessed Metallic Slatted Stormwater Drain Grates tucked cleanly along gutter edges (zero black rectangle on open plaza!)
    // + Pedestal Waste Bins (`ডাস্টবিন`) + Tiled Drinking-Water Tap Stand!
    {
      const binGreenMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.48, metalness: 0.15 });
      const binCapMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.44 });
      const grateRimMat = new THREE.MeshStandardMaterial({ color: 0x8a929a, roughness: 0.78 });
      const grateBarMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.42, metalness: 0.72 });
      const gratePitMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.96 });
      for (const [gxD, gzD, rD] of [
        [-145.9, -451.6, 0], [-141.0, -468.5, Math.PI * 0.5], [-118.0, -468.5, Math.PI * 0.5], [-89.0, -468.5, Math.PI * 0.5],
      ]) {
        const gGrp = new THREE.Group();
        gGrp.position.set(gxD, 0.166, gzD);
        gGrp.rotation.y = rD;
        staticG.add(gGrp);
        box(gGrp, [0.56, 0.014, 0.92], [0, 0.002, 0], grateRimMat, { castShadow: false });
        box(gGrp, [0.42, 0.015, 0.78], [0, 0.004, 0], gratePitMat, { castShadow: false });
        for (let sl = -0.34; sl <= 0.35; sl += 0.085) {
          box(gGrp, [0.44, 0.018, 0.032], [0, 0.008, sl], grateBarMat, { castShadow: false });
        }
      }
      for (const [bxB, bzB] of [[-134.8, -469.2], [-113.5, -469.2], [-86.2, -426.3], [-64.2, -466.0]]) {
        cylinder(staticG, 0.032, 0.038, 0.78, [bxB, 0.55, bzB], bank.steelDark, 6);
        cylinder(staticG, 0.19, 0.16, 0.54, [bxB, 0.68, bzB], binGreenMat, 10);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.195, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), binCapMat);
        cap.position.set(bxB, 0.94, bzB); staticG.add(cap);
        const shB = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
        shB.scale.set(0.65, 1, 0.65); shB.position.set(bxB, 0.169, bzB); dynamicG.add(shB);
        addCircle(bxB, bzB, 0.22, 1.15);
      }
      // Clean Ceramic-Tiled Campus Drinking-Water Tap Stand (`বিশুদ্ধ পানির কল`) at North-West wing corner (`-109.2, -474.8`)
      box(staticG, [1.28, 0.36, 0.76], [-109.2, 0.34, -474.8], bank.modernWhite);
      box(staticG, [1.05, 0.05, 0.56], [-109.2, 0.54, -474.8], bank.drainGrate, { castShadow: false });
      box(staticG, [1.16, 1.15, 0.22], [-109.2, 0.96, -475.12], bank.acpBlue);
      for (const txTap of [-109.52, -108.88]) {
        box(staticG, [0.035, 0.035, 0.18], [txTap, 1.06, -474.94], bank.stainlessChrome);
      }
      addOBB(-109.2, -474.8, 1.32, 0.80, 0, 1.6);
    }

    // 22 LIVING DRIFTING KRISHNACHURA BLOSSOM PETALS fluttering beneath BOTH campus Krishnachura canopies + 6 SOARING TROPICAL SKY BIRDS above the sports field!
    {
      const pMat = new THREE.MeshStandardMaterial({ color: 0xe0481e, roughness: 0.80, side: THREE.DoubleSide });
      const pGeo = new THREE.CircleGeometry(0.044, 6);
      pGeo.rotateX(-Math.PI * 0.5); pGeo.scale(1.45, 1, 0.65);
      const rndP = seeded(58931);
      for (const [kx, kz] of [[-142.0, -441.0], [-68.5, -432.5]]) {
        for (let dp = 0; dp < 11; dp++) {
          const msh = new THREE.Mesh(pGeo, pMat);
          msh.scale.setScalar(1.0 + (dp % 3) * 0.25);
          liveG.add(msh);
          driftingPetals.push({
            mesh: msh,
            bx: kx + (rndP() - 0.5) * 6.5, bz: kz + (rndP() - 0.5) * 6.5,
            maxY: 4.5 + rndP() * 3.2, speed: 0.32 + rndP() * 0.26,
            phase: rndP() * Math.PI * 2, amp: 0.55 + rndP() * 0.65,
          });
        }
      }
      // 6 Circling Tropical Sky Birds soaring gently above Azam Khan Govt. Commerce College sports field!
      const birdMat = new THREE.MeshBasicMaterial({ color: 0x1d242b, side: THREE.DoubleSide });
      const wingGeo = new THREE.PlaneGeometry(0.44, 0.14);
      for (let b = 0; b < 6; b++) {
        const bg = new THREE.Group();
        const lw = new THREE.Mesh(wingGeo, birdMat); lw.position.x = -0.21;
        const rw = new THREE.Mesh(wingGeo, birdMat); rw.position.x = 0.21;
        bg.add(lw, rw); liveG.add(bg);
        skyBirds.push({
          grp: bg, lw, rw,
          cx: -106.0 + (b - 2.5) * 6.5, cz: -446.0 + (b % 2) * 7.5,
          r: 18.0 + b * 4.5, y: 21.0 + b * 2.4,
          speed: 0.16 + (b % 3) * 0.04, phase: b * 1.05,
        });
      }
    }

    // LIVING KHULNA COMMERCE COLLEGE STUDENTS & GATE SECURITY GUARD (Real Rigged 3D Bangladeshi GLB Humans — zero removed NPCs!)
    for (const st of [
      // 2 students reading the freestanding `ক্লাস রুটিন ও নোটিশ বোর্ড` on North Forecourt (`step_24_shot_1.png`!)
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -143.8, y: 0.165, z: -474.1, rotY: Math.PI - 0.18, targetH: 1.72, clipName: 'Idle', timeOffset: 0.4, kurtaTint: 0xe2e8f0 },
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: -139.2, y: 0.165, z: -474.0, rotY: Math.PI + 0.22, targetH: 1.70, clipName: 'Idle', timeOffset: 1.8, kurtaTint: 0xbfdbfe },
      // 2 students chatting casually beside the Cobalt-Blue Outdoor Hardcourt (`commerce_02` & `commerce_10`!)
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: -134.8, y: 0.165, z: -464.5, rotY: 1.25, targetH: 1.73, clipName: 'Idle', timeOffset: 2.3, kurtaTint: 0xd1fae5 },
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -133.4, y: 0.165, z: -463.9, rotY: -1.85, targetH: 1.69, clipName: 'Idle', timeOffset: 0.9, kurtaTint: 0xfef3c7 },
      // 2 students walking along the South walkway in front of 4F Finance & Banking Building (`step_20_shot_1.png`!)
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -104.5, y: 0.165, z: -427.8, rotY: Math.PI * 0.5, targetH: 1.71, clipName: 'Idle', timeOffset: 3.2, kurtaTint: 0xe0e7ff },
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: -85.2,  y: 0.165, z: -427.9, rotY: -Math.PI * 0.5, targetH: 1.72, clipName: 'Idle', timeOffset: 1.1, kurtaTint: 0xfecdd3 },
      // 2 students chatting outside relocated `কমার্স কলেজ ক্যান্টিন` (`commerce_13` right!)
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: -63.4,  y: 0.165, z: -470.0, rotY: 2.4, targetH: 1.72, clipName: 'Idle', timeOffset: 2.7, kurtaTint: 0xfde68a },
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -62.2,  y: 0.165, z: -471.4, rotY: -0.7, targetH: 1.70, clipName: 'Idle', timeOffset: 0.6, kurtaTint: 0xcffafe },
      // 1 student/worshipper walking into `আযম খান কমার্স কলেজ জামে মসজিদ` sahn (`commerce_12`!)
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: -62.2,  y: 0.21,  z: -448.2, rotY: Math.PI * 0.5 + 0.12, targetH: 1.71, clipName: 'Idle', timeOffset: 1.5, kurtaTint: 0xf8fafc },
      // 1 College Gate Security Guard (`দারোয়ান`) neatly beside the Guard Room inside Main Gate (100% clear of swinging gate leaf!)
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -161.2, y: 0.165, z: -451.8, rotY: -Math.PI * 0.5 + 0.35, targetH: 1.74, clipName: 'Idle', timeOffset: 0.2, kurtaTint: 0x334155 },
      // 2 College students walking along Babu Khan Rd KCC brick footpath right outside the `A K C C` Main Gate (`commerce_01` & `commerce_03`!)
      { url: './assets/player-kurta-blue.glb?v=v2hd',     x: -167.0, y: 0.165, z: -449.2, rotY: Math.PI - 0.12, targetH: 1.71, clipName: 'Idle', timeOffset: 1.4, kurtaTint: 0xe0f2fe },
      { url: './assets/player-bangladeshi.glb?v=v8clean', x: -166.1, y: 0.165, z: -463.8, rotY: 0.18, targetH: 1.72, clipName: 'Idle', timeOffset: 2.9, kurtaTint: 0xfde68a },
    ]) {
      spawnRealisticHumanGLB(st);
    }
    // Flowering Bougainvillea vines spilling organically over the top of the South exposed grey-brick wall (`58 Babu Khan Rd`!)
    for (const [vxB, vyB, vzB, vSc] of [[-163.5, 2.22, -442.2, 1.35], [-163.9, 2.22, -434.8, 1.25]]) {
      tripoFoliage.add(KHULNA_BOUGAINVILLEA_URL, vxB, vyB, vzB, vSc, vzB * 0.4, { swayAmp: 0.022, maxDist: 205 });
    }
    // Extra Coconut Palm cluster behind the Historic 2F NE Wing roofline (`step_26_shot_1.png` authentic skyline!)
    addCoconutPalm(-93.5, -496.0, 14.0, 0.4, 0.3);
    addCoconutPalm(-82.5, -496.5, 13.5, -0.35, 0.25);

    // =========================================================================
    // 4h. HIGH / ULTRA-4K EXCLUSIVE SHOWCASE DETAIL LAYER (`highDetailG` & `ultraLightsG`)
    //     100% OFF on `Low Smooth` (0 triangles, 0 dynamic lights, 0 CPU cost on integrated laptops!)
    //     100% ON on `High` & `Ultra 4K` for dedicated-GPU / 4K players!
    // =========================================================================
    {
      const hdStatic = new THREE.Group();
      highDetailG.add(hdStatic);

      // (1) 6 Real-Time Dynamic Campus PBR PointLights (`ultraLightsG`, warm evening/night diffuse & specular highlights!)
      for (const [lxP, lyP, lzP, colP, distP, dayI, nightI] of [
        [-163.5, 4.35, -456.5, 0xffcf86, 20.0, 0.0, 10.5],  // Main Gate archway overhead LED pool
        [-153.5, 2.35, -464.0, 0xffd79e, 18.0, 0.0, 8.2],   // Shaheed Minar steps & white columns uplight
        [-60.8,  3.65, -449.5, 0xffe2ad, 21.0, 0.0, 9.8],   // Jame Mosque Entry Sahn & Cusped Moorish Archway
        [-128.5, 5.20, -470.5, 0xfff0d4, 24.0, 0.0, 11.5],  // North Academic Forecourt & Cobalt-Blue Hardcourt
        [-86.0,  3.70, -426.5, 0xffda9e, 22.0, 0.0, 9.4],   // South 4F Arched Academic Building Portico & Walkway
        [-59.2,  3.30, -471.0, 0xffcf84, 17.5, 0.0, 7.6],   // Campus Canteen & Covered Cycle Shed Night Spill
      ]) {
        const ptL = new THREE.PointLight(colP, dayI, distP, 2.0);
        ptL.position.set(lxP, lyP, lzP);
        ptL.castShadow = false;
        ultraLightsG.add(ptL);
        ultraPointLights.push({ light: ptL, day: dayI, night: nightI });
      }

      // (2) 3D Terracotta Cornice Dentil Blocks & Roof Drip Moldings on 4F NW Wing, 4F South Arched Bldg & Historic 2F NE Wing!
      const dentilTerraMat = makeJncPbrPlaster('#b84432', 58801, { rough: 0.78, streak: 0.14 });
      const dentilCrimMat = makeJncPbrPlaster('#b92a2e', 58802, { rough: 0.72, streak: 0.12 });
      const dentilCoralMat = makeJncPbrPlaster('#bc6f60', 58803, { rough: 0.80, streak: 0.16 });
      for (let dx = -156.0; dx <= -109.0; dx += 1.20) {
        box(hdStatic, [0.22, 0.20, 0.24], [dx, 14.18, -475.90], dentilTerraMat, { castShadow: false });
      }
      for (let dx = -116.0; dx <= -77.0; dx += 1.18) {
        box(hdStatic, [0.22, 0.22, 0.26], [dx, 13.86, -425.44], dentilCrimMat, { castShadow: false });
      }
      for (let dx = -101.8; dx <= -68.2; dx += 1.25) {
        box(hdStatic, [0.20, 0.18, 0.22], [dx, 7.98, -477.12], dentilCoralMat, { castShadow: false });
      }

      // (2b) Authentic Bangladeshi Rooftop Overhead Water Tanks (`Gazi Tank` black/blue tanks on steel stands + GI pipework)
      const gaziBlackMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.42, metalness: 0.12 });
      const gaziBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, metalness: 0.08 });
      for (const [txW, tyW, tzW, tMat] of [
        [-149.0, 14.85, -482.5, gaziBlackMat],
        [-146.9, 14.85, -482.5, gaziBlackMat],
        [-115.8, 14.85, -482.2, gaziBlueMat],
        [-84.5,  8.55,  -483.8, gaziBlackMat],
      ]) {
        // 4 steel angle-iron legs + top deck frame
        for (const ox of [-0.52, 0.52]) for (const oz of [-0.52, 0.52]) {
          box(hdStatic, [0.055, 0.92, 0.055], [txW + ox, tyW - 0.18, tzW + oz], bank.steelDark, { castShadow: false });
        }
        box(hdStatic, [1.22, 0.07, 1.22], [txW, tyW + 0.28, tzW], bank.steelDark, { castShadow: false });
        cylinder(hdStatic, 0.62, 0.64, 1.38, [txW, tyW + 1.00, tzW], tMat, 12);
        cylinder(hdStatic, 0.24, 0.24, 0.12, [txW, tyW + 1.72, tzW], tMat, 8);
        // Galvanized outlet header pipe descending into roof slab
        cylinder(hdStatic, 0.032, 0.032, 1.10, [txW + 0.68, tyW + 0.15, tzW], bank.stainlessChrome, 6);
      }

      // (2c) 3D Veranda Ceiling Fans & Fluorescent Tube Battens visible inside 1F–3F Grilled Academic Verandas!
      const fanWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.45, metalness: 0.18 });
      for (const fyV of [3.48, 6.88, 10.28]) {
        for (let fxV = -150.5; fxV <= -114.5; fxV += 7.2) {
          cylinder(hdStatic, 0.022, 0.022, 0.42, [fxV, fyV - 0.21, -477.15], fanWhiteMat, 5);
          cylinder(hdStatic, 0.11, 0.11, 0.06, [fxV, fyV - 0.43, -477.15], fanWhiteMat, 8);
          for (let bl = 0; bl < 3; bl++) {
            const angB = (bl * Math.PI * 2) / 3 + fxV * 0.2;
            const bm = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.015, 0.095), fanWhiteMat);
            bm.position.set(fxV + Math.cos(angB) * 0.30, fyV - 0.43, -477.15 + Math.sin(angB) * 0.30);
            bm.rotation.y = -angB;
            hdStatic.add(bm);
          }
          // Twin ceiling tube-light batten housings beside each bay
          box(hdStatic, [1.18, 0.045, 0.065], [fxV + 3.5, fyV - 0.05, -476.92], fanWhiteMat, { castShadow: false });
        }
      }
      // 1F–2F South 4F Arched Building veranda tube housings & ceiling fans
      for (const fyS of [3.45, 6.85]) {
        for (let fxS = -112.5; fxS <= -80.5; fxS += 6.4) {
          cylinder(hdStatic, 0.022, 0.022, 0.38, [fxS, fyS - 0.19, -424.15], fanWhiteMat, 5);
          cylinder(hdStatic, 0.10, 0.10, 0.055, [fxS, fyS - 0.39, -424.15], fanWhiteMat, 8);
          box(hdStatic, [1.10, 0.04, 0.06], [fxS + 3.1, fyS - 0.04, -424.28], fanWhiteMat, { castShadow: false });
        }
      }

      // (2d) Jame Mosque Rooftop Marble Parapet Coping Trim, 4 Corner Mini-Finials & Polished Brass Entry Handles!
      const mqCopingMat = new THREE.MeshStandardMaterial({ color: 0xebe6dc, roughness: 0.34, metalness: 0.05, envMapIntensity: 1.05 });
      ultraReflectiveMats.push(mqCopingMat);
      box(hdStatic, [0.36, 0.12, 14.35], [-60.35, 8.26, -449.5], mqCopingMat, { castShadow: false });
      for (const fzM of [-456.45, -451.75, -447.25, -442.55]) {
        cylinder(hdStatic, 0.09, 0.12, 0.32, [-60.35, 8.46, fzM], mqCopingMat, 8);
        const fOrb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bank.brass);
        fOrb.position.set(-60.35, 8.70, fzM); hdStatic.add(fOrb);
      }
      // Brass vertical pull handles on Mosque arched iron entry doors
      for (const dzH of [-450.55, -448.45]) {
        cylinder(hdStatic, 0.018, 0.018, 0.42, [-60.58, 1.32, dzH], bank.brass, 6);
      }

      // (2e) Ceremonial Stainless-Steel Campus Flagpole & Gently Waving Bangladesh National Flag (`জাতীয় পতাকা`) beside Shaheed Minar!
      {
        const fpX = -148.2, fpZ = -464.3;
        box(hdStatic, [1.45, 0.22, 1.45], [fpX, 0.27, fpZ], porticoBrickMat);
        box(hdStatic, [1.10, 0.24, 1.10], [fpX, 0.50, fpZ], bank.modernWhite);
        cylinder(hdStatic, 0.036, 0.056, 8.6, [fpX, 4.92, fpZ], bank.stainlessChrome, 10);
        const fTop = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), bank.brass);
        fTop.position.set(fpX, 9.26, fpZ); hdStatic.add(fTop);
        // High-res Bangladesh National Flag (`সবুজের বুকে লাল সূর্য`) in 7 breezy animated cloth segments!
        const fCv = document.createElement('canvas'); fCv.width = 256; fCv.height = 154;
        const fCtx = fCv.getContext('2d');
        fCtx.fillStyle = '#006a4e'; fCtx.fillRect(0, 0, 256, 154);
        fCtx.fillStyle = '#f42a41'; fCtx.beginPath(); fCtx.arc(115, 77, 46, 0, Math.PI * 2); fCtx.fill();
        const bdCampusFlagTex = new THREE.CanvasTexture(fCv);
        bdCampusFlagTex.colorSpace = THREE.SRGBColorSpace;
        const bdCampusFlagMat = new THREE.MeshStandardMaterial({ map: bdCampusFlagTex, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide });
        const cFlagRoot = new THREE.Group();
        cFlagRoot.position.set(fpX + 0.04, 8.62, fpZ);
        cFlagRoot.rotation.y = 0.28;
        highDetailG.add(cFlagRoot);
        const nSegF = 7, segWF = 1.68 / nSegF;
        for (let fs = 0; fs < nSegF; fs++) {
          const strip = new THREE.Group();
          strip.position.set(fs * segWF, 0, 0);
          const geoS = new THREE.PlaneGeometry(segWF + 0.005, 1.00);
          const u0 = fs / nSegF, u1 = (fs + 1) / nSegF;
          const uvA = geoS.attributes.uv;
          uvA.setXY(0, u0, 1); uvA.setXY(1, u1, 1); uvA.setXY(2, u0, 0); uvA.setXY(3, u1, 0);
          const cloth = new THREE.Mesh(geoS, bdCampusFlagMat);
          cloth.position.x = segWF * 0.5;
          strip.add(cloth);
          cFlagRoot.add(strip);
          flagStrips.push({ strip, idx: fs });
        }
      }

      // (3) Realistic Utility Micro-Detail: Stainless Pipe-Clamp Rings along PVC Downspouts + Wall Electrical Sub-Panels & Conduits + AC L-Brackets!
      for (const pxClamp of [-155.9, -128.4, -112.1]) {
        for (let cy = 1.4; cy <= 10.2; cy += 1.75) {
          cylinder(hdStatic, 0.048, 0.048, 0.055, [pxClamp, cy, -476.02], bank.stainlessChrome, 8);
        }
      }
      for (const [exB, eyB, ezB] of [[-146.7, 1.55, -476.04], [-118.2, 1.55, -476.04], [-77.1, 1.55, -425.18]]) {
        box(hdStatic, [0.38, 0.52, 0.16], [exB, eyB, ezB], bank.steelDark);
        box(hdStatic, [0.30, 0.42, 0.02], [exB, eyB, ezB + 0.085], bank.concrete, { castShadow: false });
        cylinder(hdStatic, 0.016, 0.016, 2.4, [exB + 0.08, eyB + 1.45, ezB - 0.02], bank.stainlessChrome, 5);
        cylinder(hdStatic, 0.016, 0.016, 2.4, [exB - 0.08, eyB + 1.45, ezB - 0.02], bank.stainlessChrome, 5);
      }
      // Split-AC heavy steel mounting L-brackets & white insulated copper tubing under North-West Wing AC condensers
      for (const [acX, acY] of [[-128.64, 9.42], [-112.3, 5.22], [-112.3, 8.62]]) {
        for (const sB of [-0.30, 0.30]) {
          box(hdStatic, [0.04, 0.04, 0.42], [acX + sB, acY - 0.32, -475.98], bank.steelDark);
          rodBetween(hdStatic, [acX + sB, acY - 0.32, -475.80], [acX + sB, acY - 0.62, -476.16], 0.018, bank.steelDark, 4);
        }
        rodBetween(hdStatic, [acX + 0.36, acY - 0.10, -475.96], [acX + 0.44, acY - 0.48, -476.14], 0.022, bank.modernWhite, 5);
      }

      // (4) Students' 2F & 3F Veranda Terracotta Clay Flowerpots (`টব`) lining 4F North-West Wing upper balconies (`step_57_shot_2.png`!)
      const potLeafMat = new THREE.MeshStandardMaterial({ color: 0x2f6d24, roughness: 0.84 });
      const potFlowerMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.72 });
      for (const pyF of [4.68, 8.08]) {
        for (const pxP of [-149.2, -144.8, -138.4, -124.2, -119.5, -114.6]) {
          cylinder(hdStatic, 0.14, 0.10, 0.24, [pxP, pyF, -476.48], porticoBrickMat, 8);
          const lf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), potLeafMat);
          lf.position.set(pxP, pyF + 0.22, -476.48); hdStatic.add(lf);
          if (Math.round(pxP) % 2 === 0) {
            const fl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 5, 4), potFlowerMat);
            fl.position.set(pxP + 0.05, pyF + 0.34, -476.44); hdStatic.add(fl);
          }
        }
      }

      // (5) Organic Feathered 4K Wet-Concrete Micro-Puddle Sheens (soft irregular alpha edges — ZERO circular sticker edge!)
      const makeOrganicPuddleAlphaTex = (seedP = 58841) => {
        const S = 256;
        const c = document.createElement('canvas'); c.width = S; c.height = S;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(S, S);
        for (let y = 0; y < S; y++) {
          for (let x = 0; x < S; x++) {
            const nx = (x / S - 0.5) * 2.0;
            const ny = (y / S - 0.5) * 2.0;
            const ang = Math.atan2(ny, nx);
            const lobe = 0.78
              + 0.14 * Math.sin(ang * 3.0 + seedP)
              + 0.09 * Math.cos(ang * 5.0 - seedP * 0.7)
              + 0.05 * Math.sin(ang * 7.0 + seedP * 1.3);
            const r = Math.hypot(nx, ny) / Math.max(0.35, lobe);
            const ripple = 0.92 + 0.08 * Math.sin(nx * 14.0 + ny * 11.0);
            const a = Math.max(0, Math.min(1, (1.0 - Math.pow(r, 2.2)) * ripple));
            const smooth = a * a * (3.0 - 2.0 * a);
            const v = Math.round(smooth * 255);
            const idx = (y * S + x) * 4;
            img.data[idx] = v; img.data[idx + 1] = v; img.data[idx + 2] = v; img.data[idx + 3] = 255;
          }
        }
        ctx.putImageData(img, 0, 0);
        const t = new THREE.CanvasTexture(c);
        t.needsUpdate = true;
        return t;
      };
      const wetPuddleMat = new THREE.MeshPhysicalMaterial({
        color: 0x1a232b, roughness: 0.045, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.035,
        alphaMap: makeOrganicPuddleAlphaTex(58841), transparent: true, opacity: 0.36, envMapIntensity: 1.45,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      });
      ultraReflectiveMats.push(wetPuddleMat);
      for (const [wx, wy, wz, rx, rz, ry] of [
        [-109.1, 0.171, -474.05, 1.15, 0.78, 0.42],  // Damp splash sheen beneath Drinking-Water Tap Stand!
        [-61.4,  0.205, -451.85, 1.05, 0.72, 0.85],  // Subtle off-center wudu damp sheen beside Mosque north drain!
        [-169.0, 0.019, -451.80, 0.72, 2.05, 0.06],  // Babu Khan Rd Main Gate curb drainage gutter sheen!
      ]) {
        const pd = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), wetPuddleMat);
        pd.rotation.order = 'YXZ'; pd.rotation.y = ry; pd.rotation.x = -Math.PI * 0.5;
        pd.scale.set(rx, rz, 1); pd.position.set(wx, wy, wz);
        highDetailG.add(pd);
      }

      // (6) 480 Single-Draw-Call 4K Ground Micro-Scatter (`InstancedMesh`): brick rubble chips along grey-brick wall, fallen dry leaves & clover blossoms!
      {
        const sCnt = 480;
        const sGeo = new THREE.OctahedronGeometry(0.042, 0);
        sGeo.scale(1.35, 0.38, 0.92);
        const sMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.02 });
        const scatter = new THREE.InstancedMesh(sGeo, sMat, sCnt);
        scatter.castShadow = false; scatter.receiveShadow = true;
        const rndS = seeded(58819);
        const dm = new THREE.Object3D();
        const cl = new THREE.Color();
        let si = 0;
        const putChip = (x, y, z, hex, scMin, scMax) => {
          if (si >= sCnt) return;
          dm.position.set(x, y, z);
          dm.rotation.set((rndS() - 0.5) * 0.4, rndS() * Math.PI * 2, (rndS() - 0.5) * 0.4);
          dm.scale.setScalar(scMin + rndS() * (scMax - scMin));
          dm.updateMatrix();
          scatter.setMatrixAt(si, dm.matrix);
          cl.setHex(hex);
          scatter.setColorAt(si, cl);
          si++;
        };
        // Weathered grey/terracotta brick rubble chips along `58 Babu Khan Rd` exposed brick wall base (`commerce_01` & `commerce_04`!)
        for (let k = 0; k < 120; k++) {
          putChip(-165.4 + (rndS() - 0.5) * 1.1, 0.162, -448.5 + rndS() * 24.0, k % 3 === 0 ? 0x9b5a44 : 0x7c7b74, 0.65, 1.35);
        }
        // Fallen golden/bronze Bakul leaves along North walkway, South walkway & Shaheed Minar edges
        for (let k = 0; k < 180; k++) {
          const onNorth = k < 95;
          putChip(onNorth ? (-142 + rndS() * 74) : (-136 + rndS() * 64), 0.168, onNorth ? (-471.5 + rndS() * 4.2) : (-428.8 + rndS() * 2.2), k % 2 === 0 ? 0xa37835 : 0x7c5a2c, 0.7, 1.25);
        }
        // Tiny sunlit white & yellow wild clover blooms dotting the lush sports field perimeter margins!
        while (si < sCnt) {
          const zBand = si % 2 === 0 ? (-431.2 - rndS() * 3.8) : (-463.2 + rndS() * 3.8);
          putChip(-143.5 + rndS() * 74.0, 0.152, zBand, si % 3 === 0 ? 0xfde047 : 0xf8fafc, 0.55, 0.95);
        }
        scatter.instanceMatrix.needsUpdate = true;
        if (scatter.instanceColor) scatter.instanceColor.needsUpdate = true;
        scatter.frustumCulled = false;
        highDetailG.add(scatter);
      }

      // (7) 14 Live Fluttering Tropical Butterflies (`প্রজাপতি`) dancing gently above flower beds, Shaheed Minar hedges & planters!
      {
        const bfGeo = new THREE.PlaneGeometry(0.11, 0.08);
        const bfMats = [
          new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }), // Monarch orange
          new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }), // Sulfur yellow
          new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }), // White cabbage butterfly
        ];
        const rndB = seeded(58823);
        const centers = [
          [-106.5, -467.3], [-96.5, -467.3], [-86.5, -467.3], [-76.5, -467.3],
          [-153.5, -464.5], [-86.5, -433.6], [-79.8, -434.2],
        ];
        for (let i = 0; i < 14; i++) {
          const [cxB, czB] = centers[i % centers.length];
          const grp = new THREE.Group();
          const bMat = bfMats[i % bfMats.length];
          const lw = new THREE.Mesh(bfGeo, bMat); lw.position.x = -0.055;
          const rw = new THREE.Mesh(bfGeo, bMat); rw.position.x = 0.055;
          grp.add(lw, rw);
          highDetailG.add(grp);
          campusButterflies.push({
            grp, lw, rw, cx: cxB, cz: czB,
            r: 0.65 + rndB() * 1.15, baseY: 0.72 + rndB() * 0.85,
            speed: 0.85 + rndB() * 0.75, phase: rndB() * Math.PI * 2,
          });
        }
      }

      mergeStaticMeshes(hdStatic);
    }
  }

  // ============================================================================
  // 5) REAL 1:1 `15 S CENTRAL RD × HAJI MOHASIN RD` INTERSECTION (0.0, -337.0)
  //    & SOUTH CENTRAL ROAD WEST CORRIDOR TO PIONEER COLLEGE (MAY 2024 STREET VIEW!)
  //    Connects:
  //      - SOUTH: Haji Mohsin Road -> SK Arshan Alif Tower / Fakir Bari Lane / Kaborkhana More
  //      - NORTH: Haji Mohsin Road -> Upper Jessore Rd & Khulna Circuit House Maidan (`বড় মাঠ`)
  //      - EAST:  South Central Road -> Altapole Lane (`আলতাপোল লেন`)
  //      - WEST:  South Central Road -> Shwapno -> Choco Park -> Choice Cosmetics -> Pioneer Women's College!
  // ============================================================================
  {
    const HMX = 0.0, HMZ = -337.0;
    const scAng = -0.289; // South Central Rd axis angle at (0, -337)

    // 5.0 Open 4-Way Royal/Satrasta Dark Charcoal-Pitch Junction Pad + 4 Zebra Crosswalks + 4 Snug Corner Aprons!
    const hmDiscGeo = new THREE.CircleGeometry(11.2, 48);
    hmDiscGeo.rotateX(-Math.PI * 0.5);
    hmDiscGeo.translate(HMX, 0.0085, HMZ);
    applyWorldPlanarUV(hmDiscGeo, PITCH_UV_SCALE);
    const hmDiscMesh = new THREE.Mesh(hmDiscGeo, bank.asphalt);
    hmDiscMesh.receiveShadow = true;
    staticG.add(hmDiscMesh);

    for (const [apX, apZ, apW, apD, apYaw] of [
      [HMX + 8.8, HMZ - 8.8, 8.6, 8.2, scAng],       // NE (Under-Construction Tower)
      [HMX + 8.8, HMZ + 8.4, 8.6, 8.2, scAng],       // SE (Radhamadhab Mandir Corner)
      [HMX - 9.0, HMZ - 9.6, 9.6, 9.2, scAng],       // NW (Tanha Dept. Store — seamless apron into Haji North footpath)
      [HMX - 8.8, HMZ + 8.2, 8.8, 8.2, scAng],       // SW (Bismillah Store & Banana Vendor)
    ]) {
      addRotBox(staticG, [apW, 0.16, apD], [apX, 0.08, apZ], bank.footpath, apYaw, { castShadow: false, uvScale: 1.55 });
      addWalkableSlab(apX, apZ, apW, apD, apYaw, 0.16);
    }

    addZebraCrosswalk(HMX + 9.6, HMZ + 2.8, Math.PI * 0.5 + scAng, 6.4);  // East (to Altapole Ln)
    addZebraCrosswalk(HMX - 9.6, HMZ - 2.8, Math.PI * 0.5 + scAng, 6.4);  // West (to Pioneer College)
    addZebraCrosswalk(HMX - 0.1, HMZ - 9.8, 0.0, 6.0);                    // North (to Circuit House Maidan)
    addZebraCrosswalk(HMX + 0.0, HMZ + 9.8, Math.PI, 6.2);                // South (Haji Mohsin Rd)
    // Crisp Khulna white thermoplastic stop-lines ahead of all 4 crosswalks (`haji_01`, `haji_03`, `haji_04`, `haji_06`)
    const stopBarMat = new THREE.MeshStandardMaterial({ color: 0xe6e4dc, roughness: 0.72 });
    for (const [sx, sz, syaw, sw] of [
      [HMX + 11.9, HMZ + 3.45, Math.PI * 0.5 + scAng, 4.2],
      [HMX - 11.9, HMZ - 3.45, Math.PI * 0.5 + scAng, 4.2],
      [HMX - 0.1, HMZ - 12.1, 0.0, 4.0],
      [HMX + 0.0, HMZ + 12.1, Math.PI, 4.2],
    ]) {
      addRotBox(staticG, [sw, 0.012, 0.30], [sx, 0.011, sz], stopBarMat, syaw, { castShadow: false });
    }

    // 4 Authentic Khulna Corner Utility Poles with Dense Black Coiled ISP Cables + Sagging Overhead Bundles (`step_45`, `step_55`)!
    const hmPoles = [
      { id: 'NE', x: 6.2, z: -342.4, yaw: scAng },
      { id: 'SE', x: 6.2, z: -330.6, yaw: scAng },
      { id: 'NW', x: -5.45, z: -344.8, yaw: scAng },
      { id: 'SW', x: -6.2, z: -331.2, yaw: scAng },
    ];
    const hmCableMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.15 });
    const hmPosterTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_street_posters_collage.webp', true);
    hmPosterTex.wrapS = hmPosterTex.wrapT = THREE.RepeatWrapping;
    const hmPolePosterMat = new THREE.MeshStandardMaterial({ map: hmPosterTex, roughness: 0.84, metalness: 0.02 });
    const hmMeterBoxMat = new THREE.MeshStandardMaterial({ map: makeWzpdclMeterBoxTex(), roughness: 0.48, metalness: 0.42 });
    const hmGrateMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.64, metalness: 0.58 });
    for (let i = 0; i < hmPoles.length; i++) {
      const cp = hmPoles[i];
      cylinder(staticG, 0.105, 0.145, 9.0, [cp.x, 4.5, cp.z], bank.concrete, 8);
      // Real 1K photoreal peeling academic poster wrap around lower 2.4m of intersection concrete pole (`04_ne_under_const.jpg`!)
      cylinder(dynamicG, 0.148, 0.156, 2.35, [cp.x, 1.32, cp.z], hmPolePosterMat, 10);
      // Textured WZPDCL / KCC galvanized junction meter box strapped to pole (`05_se_east_altapole.jpg`)
      const hmb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.24), hmMeterBoxMat);
      hmb.position.set(cp.x + (i < 2 ? -0.18 : 0.18), 2.75, cp.z);
      hmb.rotation.y = cp.yaw; hmb.castShadow = true; dynamicG.add(hmb);
      // Sleek multi-strand coiled black telecom/ISP fiber loops hugged tightly below cross-arms!
      for (const [cy, cr, rt, tilt] of [[5.88, 0.23, 0.024, 0.30], [5.62, 0.20, 0.022, -0.26], [5.38, 0.18, 0.019, 0.38]]) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(cr, rt, 6, 14), hmCableMat);
        coil.position.set(cp.x + Math.cos(i + cy) * 0.09, cy, cp.z + Math.sin(i + cy) * 0.09);
        coil.rotation.set(tilt, i * 0.9 + cy, tilt * 0.5);
        staticG.add(coil);
      }
      addRotBox(staticG, [1.22, 0.07, 0.08], [cp.x, 8.25, cp.z], ironFenceMat, cp.yaw);
      addRotBox(staticG, [1.12, 0.06, 0.07], [cp.x, 7.42, cp.z], ironFenceMat, cp.yaw);
      for (const ioff of [-0.44, 0.0, 0.44]) {
        const ix = cp.x + Math.cos(cp.yaw) * ioff;
        const iz = cp.z - Math.sin(cp.yaw) * ioff;
        cylinder(staticG, 0.042, 0.052, 0.13, [ix, 8.34, iz], bank.porcelain, 8);
        cylinder(staticG, 0.036, 0.046, 0.11, [ix, 7.50, iz], bank.porcelain, 8);
      }
      const inDx = (HMX - cp.x) * 0.24;
      const inDz = (HMZ - cp.z) * 0.24;
      rodBetween(staticG, [cp.x, 8.45, cp.z], [cp.x + inDx, 8.85, cp.z + inDz], 0.032, ironFenceMat, 6);
      box(dynamicG, [0.22, 0.08, 0.42], [cp.x + inDx, 8.80, cp.z + inDz], bank.lampGlow, { castShadow: false });
      addStreetlampHalo(dynamicG, cp.x + inDx, 8.76, cp.z + inDz);
      addWarmLightSpill(dynamicG, cp.x + inDx, 0.012, cp.z + inDz, 6.8, 6.8, 0, 0.06, 0.48);
      addCircle(cp.x, cp.z, 0.22, 9.0);
    }
    // Real Khulna cast-iron stormwater gutter grates (`নর্দমার লোহার জালি`) flush beside NE/NW/SW curbs (`03_north_haji.jpg`!)
    for (const [gx, gz, gyaw] of [[4.95, -344.2, 0], [-4.95, -345.0, 0], [-5.25, -330.6, scAng]]) {
      addRotBox(staticG, [0.58, 0.016, 0.92], [gx, 0.010, gz], hmGrateMat, gyaw, { castShadow: false });
      for (let sl = -0.34; sl <= 0.34; sl += 0.11) {
        addRotBox(staticG, [0.46, 0.020, 0.035], [gx, 0.013, gz + sl], hmCableMat, gyaw, { castShadow: false });
      }
    }
    const addHmWire = (ax, ay, az, bx, by, bz, sag = 0.55) => {
      const midX = (ax + bx) * 0.5, midZ = (az + bz) * 0.5, midY = (ay + by) * 0.5 - sag;
      let px0 = ax, py0 = ay, pz0 = az;
      for (let s = 1; s <= 6; s++) {
        const t = s / 6, omt = 1 - t;
        const nx = omt * omt * ax + 2 * omt * t * midX + t * t * bx;
        const ny = omt * omt * ay + 2 * omt * t * midY + t * t * by;
        const nz = omt * omt * az + 2 * omt * t * midZ + t * t * bz;
        rodBetween(staticG, [px0, py0, pz0], [nx, ny, nz], 0.014, hmCableMat, 4);
        px0 = nx; py0 = ny; pz0 = nz;
      }
    };
    const [pNE, pSE, pNW, pSW] = hmPoles;
    for (const [hOff, sag] of [[8.25, 0.48], [7.85, 0.62], [7.38, 0.78]]) {
      addHmWire(pNE.x, hOff, pNE.z, pNW.x, hOff, pNW.z, sag);
      addHmWire(pSE.x, hOff, pSE.z, pSW.x, hOff, pSW.z, sag);
      addHmWire(pNE.x, hOff, pNE.z, pSE.x, hOff, pSE.z, sag);
      addHmWire(pNW.x, hOff, pNW.z, pSW.x, hOff, pSW.z, sag);
    }
    addHmWire(pNE.x, 7.62, pNE.z, pSW.x, 7.62, pSW.z, 0.85);
    // Authentic Khulna diagonal overhead service drop-wires into all 4 corner shop roofs (`01`–`05`!)
    addHmWire(pNW.x, 7.20, pNW.z, -11.5, 4.25, -349.0, 0.28);
    addHmWire(pSW.x, 7.20, pSW.z, -11.5, 4.20, -330.8, 0.28);
    addHmWire(pSE.x, 7.20, pSE.z, 10.6, 3.65, -325.2, 0.24);
    addHmWire(pNE.x, 7.20, pNE.z, 12.4, 6.80, -349.5, 0.34);

    // Realistic Pole Signs matching Street View (`step_51_shot_1`, `step_45`, `step_55`)!
    // SW Pole: Exact Yellow-Red `ক্যাডেট MCSK চাইল্ড হেভেন · ৫৭, হাজী মহসিন রোড` vertical pole sign (`step_51_shot_1.png`)!
    addSignBox(dynamicG, bank, {
      title: 'ক্যাডেট MCSK', subtitle: 'চাইল্ড হেভেন · ৫৭ হাজী মহসিন রোড',
      bg: '#facc15', fg: '#b91c1c', accent: '#14532d', width: 320, height: 280, align: 'center',
    }, [pSW.x + 0.16, 4.15, pSW.z + 0.12], Math.PI * 0.48, 0.78, 0.88);
    // NW Pole: Compact KCC Blue Street Directional Plate raised cleanly above Tanha Store signboard (`haji_01`, `haji_04`!)
    addSignBox(dynamicG, bank, {
      title: 'হাজী মহসিন রোড × সাউথ সেন্ট্রাল রোড',
      subtitle: '↑ সার্কিট হাউস বড় মাঠ · → আলতাপোল লেন · ← পাইওনিয়ার কলেজ',
      bg: '#0c4a6e', fg: '#ffffff', accent: '#fde047', width: 540, height: 132, align: 'center',
    }, [pNW.x + 0.35, 5.20, pNW.z + 0.35], 0.38, 2.35, 0.58);
    // SE Pole: Colorful `GRAND OPENING` flyer board (`step_45_shot_1.png`)
    addSignBox(dynamicG, bank, {
      title: 'GRAND OPENING', subtitle: 'সাউথ সেন্ট্রাল রোড · খুলনা',
      bg: '#fef08a', fg: '#b91c1c', accent: '#15803d', width: 280, height: 260, align: 'center',
    }, [pSE.x - 0.16, 3.25, pSE.z - 0.16], -Math.PI * 0.48, 0.72, 0.84);

    // Local AAA PBR Weathered Plaster, Concrete Formwork, 7UP Shutter & Poster Tin Fence Materials (`haji_mohasin`)!
    const makeHmPBRMat = (hexStr, seedVal, { rough = 0.84, metal = 0.03, streak = 0.22, formwork = false, strength = 1.55, normalScale = 0.48 } = {}) => {
      const tex = makeWeatheredFacadePlasterTex(hexStr, seedVal, { streak, formwork });
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: metal });
      attachDerivedPBRMaps(mat, tex, { strength, roughBase: rough, normalScale });
      applyKhulnaWallWeatheringShader(mat);
      mat.userData._origNormalMap = mat.normalMap;
      mat.userData._origRoughnessMap = mat.roughnessMap;
      bank.pbrMats.push(mat);
      return mat;
    };
    const hmPeachMat = makeHmPBRMat('#d8a084', 7701, { rough: 0.82, streak: 0.18 });
    const hmLavenderMat = makeHmPBRMat('#959fae', 7702, { rough: 0.80, streak: 0.20 });
    const hmBlueGlassTex0 = makeReflectiveBlueWindowTex(0);
    const hmBlueGlassTex1 = makeReflectiveBlueWindowTex(1);
    const hmBlueGlassTex2 = makeReflectiveBlueWindowTex(2);
    const hmBlueGlassMats = [hmBlueGlassTex0, hmBlueGlassTex1, hmBlueGlassTex2].map((gTex) => new THREE.MeshPhysicalMaterial({
      map: gTex, color: 0xffffff, roughness: 0.07, metalness: 0.26, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.65,
    }));
    const hmBlueGlassMat = hmBlueGlassMats[0];
    const hmBlueGlassLitMat = new THREE.MeshPhysicalMaterial({
      map: hmBlueGlassTex1, color: 0xffffff, roughness: 0.08, metalness: 0.22, clearcoat: 0.96, clearcoatRoughness: 0.06, envMapIntensity: 1.50,
      emissive: 0xffd28a, emissiveMap: makeNightApartmentGlowTex(true), emissiveIntensity: 0.0,
    });
    const hmBlueGlassTubeLitMat = new THREE.MeshPhysicalMaterial({
      map: hmBlueGlassTex2, color: 0xffffff, roughness: 0.08, metalness: 0.22, clearcoat: 0.96, clearcoatRoughness: 0.06, envMapIntensity: 1.50,
      emissive: 0xdbeafe, emissiveMap: makeNightApartmentGlowTex(false), emissiveIntensity: 0.0,
    });
    bank.emissiveList.push({ mat: hmBlueGlassLitMat, day: 0.0, night: 0.96 });
    bank.emissiveList.push({ mat: hmBlueGlassTubeLitMat, day: 0.0, night: 0.76 });
    const hmSkyTowerMat = makeHmPBRMat('#ced7e0', 7708, { rough: 0.80, streak: 0.16 });
    const hmNeSkyBlueMat = makeHmPBRMat('#86aecb', 7709, { rough: 0.80, streak: 0.20 });
    const hmNeCoralRedMat = makeHmPBRMat('#c46052', 7710, { rough: 0.80, streak: 0.18 });
    const hmTanhaSodaTex = makeTanhaSodaBillboardTex();
    const hmTanhaSodaMat = new THREE.MeshPhysicalMaterial({
      map: hmTanhaSodaTex, emissive: 0xfff5e4, emissiveMap: hmTanhaSodaTex, emissiveIntensity: 0.08,
      roughness: 0.24, metalness: 0.08, clearcoat: 0.72, clearcoatRoughness: 0.18,
    });
    bank.emissiveList.push({ mat: hmTanhaSodaMat, day: 0.08, night: 1.28 });
    const hmFrameAlumMat = new THREE.MeshStandardMaterial({ color: 0xcad3de, roughness: 0.30, metalness: 0.72, envMapIntensity: 1.1 });
    const hmLightGreyMat = makeHmPBRMat('#c4cbd4', 7703, { rough: 0.80, streak: 0.18 });
    const hmDarkSlateMat = makeHmPBRMat('#434e5b', 7704, { rough: 0.76, metal: 0.05, streak: 0.16 });
    const hmRawConcreteMat = makeHmPBRMat('#8a9095', 7705, { rough: 0.92, streak: 0.26, formwork: true, strength: 1.95, normalScale: 0.62 });
    const hmOchreHeritageMat = makeHmPBRMat('#b08862', 7706, { rough: 0.88, streak: 0.32, strength: 1.72, normalScale: 0.54 });
    const hmCoralMat = makeHmPBRMat('#c86c52', 7707, { rough: 0.80, streak: 0.16 });
    const hmPinkShutterMat = makePbrShutterMat('#ae5768', '#783442', 7, 0.46, 0.32);
    const hmGreyShutterMat = makePbrShutterMat('#555c65', '#343a40', 8, 0.44, 0.38);
    const hmSevenUpTex = makeSevenUpShutterTex();
    const hmSevenUpShutterMat = new THREE.MeshStandardMaterial({ map: hmSevenUpTex, roughness: 0.44, metalness: 0.34, envMapIntensity: 0.92 });
    attachDerivedPBRMaps(hmSevenUpShutterMat, hmSevenUpTex, { strength: 2.0, roughBase: 0.44, normalScale: 0.62 });
    hmSevenUpShutterMat.userData._origNormalMap = hmSevenUpShutterMat.normalMap;
    hmSevenUpShutterMat.userData._origRoughnessMap = hmSevenUpShutterMat.roughnessMap;
    bank.pbrMats.push(hmSevenUpShutterMat);
    const hmTinFenceTex = makePosterTinFenceTex();
    const hmTinFenceMat = new THREE.MeshStandardMaterial({ map: hmTinFenceTex, roughness: 0.52, metalness: 0.36, envMapIntensity: 0.95 });
    attachDerivedPBRMaps(hmTinFenceMat, hmTinFenceTex, { strength: 1.9, roughBase: 0.52, normalScale: 0.58 });
    hmTinFenceMat.userData._origNormalMap = hmTinFenceMat.normalMap;
    hmTinFenceMat.userData._origRoughnessMap = hmTinFenceMat.roughnessMap;
    bank.pbrMats.push(hmTinFenceMat);
    const hmRadhaWallTex = makeRadhamadhabWallTex();
    const hmRadhaWallMat = new THREE.MeshStandardMaterial({ map: hmRadhaWallTex, roughness: 0.84, metalness: 0.03, side: THREE.DoubleSide });
    attachDerivedPBRMaps(hmRadhaWallMat, hmRadhaWallTex, { strength: 1.75, roughBase: 0.84, normalScale: 0.52 });
    hmRadhaWallMat.userData._origNormalMap = hmRadhaWallMat.normalMap;
    hmRadhaWallMat.userData._origRoughnessMap = hmRadhaWallMat.roughnessMap;
    bank.pbrMats.push(hmRadhaWallMat);
    const hmBambooMat = new THREE.MeshStandardMaterial({ color: 0x9b824f, roughness: 0.84, metalness: 0.02 });
    const hmBambooDarkMat = new THREE.MeshStandardMaterial({ color: 0x6f5a34, roughness: 0.88, metalness: 0.02 });
    const hmPvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.52, metalness: 0.12 });
    const hmSandMat = new THREE.MeshStandardMaterial({ color: 0xc9a875, roughness: 0.96, metalness: 0.0 });
    const hmCementBagMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.90, metalness: 0.02 });

    // Architectural Balcony with Concrete Slab + Dark-Iron Railings + Vertical Balusters + Lived-In Khulna Potted Balcony Plants!
    const balcPotMat = new THREE.MeshStandardMaterial({ color: 0xa64b2a, roughness: 0.82, metalness: 0.02 });
    const balcLeafMat = new THREE.MeshStandardMaterial({ color: 0x2d6a2e, roughness: 0.72, metalness: 0.02 });
    const balcBloomMat = new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.62 });
    const addBalconyRailing = (parentG, bx, by, bz, w, d, rotY = 0) => {
      const bg = new THREE.Group();
      bg.position.set(bx, by, bz);
      bg.rotation.y = rotY;
      box(bg, [w, 0.14, d], [0, 0, 0], bank.modernWhite);
      box(bg, [w + 0.06, 0.04, d + 0.05], [0, -0.07, 0.01], bank.darkConcrete, { castShadow: false });
      box(bg, [w + 0.04, 0.06, 0.06], [0, 0.96, d * 0.5 - 0.03], ironFenceMat);
      box(bg, [w, 0.04, 0.04], [0, 0.16, d * 0.5 - 0.03], ironFenceMat);
      box(bg, [0.05, 0.05, d], [-w * 0.5 + 0.03, 0.96, 0], ironFenceMat);
      box(bg, [0.05, 0.05, d], [w * 0.5 - 0.03, 0.96, 0], ironFenceMat);
      const nBars = Math.max(3, Math.round(w / 0.28));
      for (let i = 0; i <= nBars; i++) {
        const px = -w * 0.5 + 0.04 + (i / nBars) * (w - 0.08);
        box(bg, [0.026, 0.88, 0.026], [px, 0.52, d * 0.5 - 0.03], ironFenceMat);
      }
      // Subtle Khulna apartment balcony terracotta potted plants (`টবে ফুল গাছ`) for authentic lived-in facade depth!
      const hHash = Math.abs(Math.round(bx * 7 + by * 13 + bz * 5)) % 3;
      if (w >= 2.2 && hHash !== 0) {
        const potX = hHash === 1 ? -w * 0.30 : w * 0.28;
        cylinder(bg, 0.12, 0.09, 0.22, [potX, 0.18, d * 0.22], balcPotMat, 7);
        const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), balcLeafMat);
        foliage.scale.set(1.1, 1.35, 1.0);
        foliage.position.set(potX, 0.44, d * 0.22);
        bg.add(foliage);
        if (hHash === 2) {
          const flw = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), balcBloomMat);
          flw.position.set(potX + 0.08, 0.62, d * 0.28);
          bg.add(flw);
        }
      }
      parentG.add(bg);
    };

    // Authentic Khulna Rooftop Parapet Coping + Stair Headroom (`চিলেকোঠা`) + Water Tank + Akash DTH Dish!
    const addRooftopDetail = (parentG, roofY, w, d, sideSign = 1) => {
      box(parentG, [w + 0.16, 0.86, 0.22], [0, roofY + 0.43, d * 0.5 - 0.08], bank.modernWhite);
      box(parentG, [w + 0.16, 0.86, 0.22], [0, roofY + 0.43, -d * 0.5 + 0.08], bank.modernWhite);
      box(parentG, [0.22, 0.86, d], [-w * 0.5 + 0.08, roofY + 0.43, 0], bank.modernWhite);
      box(parentG, [0.22, 0.86, d], [w * 0.5 - 0.08, roofY + 0.43, 0], bank.modernWhite);
      // Concrete stair headroom (`চিলেকোঠা`)
      const shx = sideSign * (w * 0.20), shz = -d * 0.16;
      box(parentG, [3.4, 2.65, 3.2], [shx, roofY + 1.32, shz], hmRawConcreteMat);
      box(parentG, [3.75, 0.18, 3.55], [shx, roofY + 2.72, shz], bank.modernWhite);
      box(parentG, [0.95, 1.95, 0.08], [shx, roofY + 1.02, shz + 1.62], ironFenceMat);
      // Overhead Black Gazi/RFL Water Tank on Brick Plinth
      box(parentG, [1.55, 0.36, 1.55], [-sideSign * (w * 0.24), roofY + 0.18, -d * 0.18], porticoBrickMat);
      cylinder(parentG, 0.72, 0.74, 1.48, [-sideSign * (w * 0.24), roofY + 1.08, -d * 0.18], bank.waterTank, 12);
      // Akash DTH Parabolic Satellite Dish
      const dx = sideSign * (w * 0.36), dz = d * 0.24;
      cylinder(parentG, 0.028, 0.032, 1.35, [dx, roofY + 0.68, dz], hmFrameAlumMat, 6);
      const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.10, 0.18, 12), hmFrameAlumMat);
      dish.position.set(dx, roofY + 1.38, dz + 0.08);
      dish.rotation.x = 0.85;
      parentG.add(dish);
    };

    // Vertical Exterior PVC Rainwater Downspout with Clamps
    const addDownspout = (parentG, px, pz, h) => {
      cylinder(parentG, 0.048, 0.048, h, [px, h * 0.5 + 0.2, pz], hmPvcPipeMat, 6);
      for (let cy = 2.6; cy < h; cy += 3.4) {
        box(parentG, [0.13, 0.06, 0.13], [px, cy, pz], ironFenceMat);
      }
    };

    // Framed Bangladeshi Thai-Aluminum Tinted Reflective Window with Recessed Reveal, Chhajja Sunshade Lintel, 3 Interior Variants & Night Occupancy!
    const addFramedBlueWindow = (parentG, wx, wy, wz, w, h, rotY = 0) => {
      const wg = new THREE.Group();
      wg.position.set(wx, wy, wz);
      wg.rotation.y = rotY;
      // Sloped concrete window sill + projecting chhajja concrete sunshade hood casting real sunlight shadow across glass!
      box(wg, [w + 0.18, 0.09, 0.28], [0, -h * 0.5 - 0.05, 0.07], bank.modernWhite);
      box(wg, [w + 0.24, 0.10, 0.38], [0, h * 0.5 + 0.05, 0.14], bank.modernWhite);
      // Recessed anodized aluminum outer jambs + center mullion + upper transom bar
      box(wg, [w, 0.07, 0.14], [0, h * 0.5 - 0.03, 0.03], hmFrameAlumMat);
      box(wg, [w, 0.07, 0.14], [0, -h * 0.5 + 0.03, 0.03], hmFrameAlumMat);
      box(wg, [0.07, h, 0.14], [-w * 0.5 + 0.03, 0, 0.03], hmFrameAlumMat);
      box(wg, [0.07, h, 0.14], [w * 0.5 - 0.03, 0, 0.03], hmFrameAlumMat);
      box(wg, [0.055, h, 0.14], [0, 0, 0.035], hmFrameAlumMat);
      box(wg, [w - 0.08, 0.045, 0.13], [0, h * 0.22, 0.032], hmFrameAlumMat);
      // ~36% warm amber tungsten, ~18% cool fluorescent tube-light, ~46% unlit 3-variant realistic tinted glass!
      const hKey = Math.abs(Math.round(wx * 13 + wy * 29 + wz * 17)) % 11;
      const paneMat = hKey < 4 ? hmBlueGlassLitMat : (hKey < 6 ? hmBlueGlassTubeLitMat : hmBlueGlassMats[hKey % 3]);
      const glassPane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.10, h - 0.10), paneMat);
      glassPane.position.set(0, 0, 0.012);
      wg.add(glassPane);
      parentG.add(wg);
    };

    // --------------------------------------------------------------------------
    // 5.1 NW CORNER (`01_west_view.jpg`, `step_47.png`):
    //     `তানহা ডিপার্টমেন্টাল স্টোর` (1F Tin-Roof Shop Row + Rose-Pink Shutter + Hanging Chips + Water Bottles)
    //     + 2F Weathered Concrete Block + HERO 8-STORY PEACH & LAVENDER BLUE-GLASS TOWER (`পরিচর্যা ক্লিনিক`)!
    // --------------------------------------------------------------------------
    {
      const nx = -16.2, nz = -352.2, nRot = scAng;
      const gS = new THREE.Group(); gS.position.set(nx, 0, nz); gS.rotation.y = nRot; staticG.add(gS);
      const gD = new THREE.Group(); gD.position.set(nx, 0, nz); gD.rotation.y = nRot; dynamicG.add(gD);
      const nwW = 15.6, nwD = 7.4, hw = nwW * 0.5, hd = nwD * 0.5;

      // 1-Story Weathered Concrete Shop Block + Corrugated Tin Veranda Awning (`01_west_view.jpg`!)
      box(gS, [nwW, 3.65, nwD], [0, 1.82, 0], colonialCreamMat);
      box(gS, [nwW + 0.4, 0.52, nwD + 0.3], [0, 3.92, 0], hmRawConcreteMat);
      const tinAwn = box(gS, [nwW + 1.2, 0.08, 1.75], [0.2, 2.92, hd + 0.82], bank.corrugatedTin, { uvScale: 2.2 });
      tinAwn.rotation.x = 0.18;
      for (const pxP of [-7.2, -2.6, 2.2, 7.6]) {
        cylinder(gS, 0.036, 0.04, 2.85, [pxP, 1.42, hd + 1.52], ironFenceMat, 6);
      }

      // Eastmost Corner Bay (`তানহা ডিপার্টমেন্টাল স্টোর` — Bright Backlit Grocery Interior + Shopkeeper NPC + Counter + Biscuit Jars + Red Fridge + `[E]` Interactive Service!)
      const tanhaW = (lx, lz) => ({
        x: nx + lx * Math.cos(nRot) + lz * Math.sin(nRot),
        z: nz - lx * Math.sin(nRot) + lz * Math.cos(nRot),
      });
      // Bright backlit stocked departmental store shelf backdrop + warm recessed jamb cheeks
      const tanhaShelf = new THREE.Mesh(new THREE.PlaneGeometry(4.45, 2.48), shwapnoStoreMat);
      tanhaShelf.position.set(4.85, 1.44, hd + 0.04);
      gD.add(tanhaShelf);
      box(gS, [0.16, 2.65, 0.78], [2.56, 1.44, hd + 0.36], colonialCreamMat);
      box(gS, [0.16, 2.65, 0.78], [7.12, 1.44, hd + 0.36], colonialCreamMat);
      // Glowing white tube light, warm light-spill decal & spinning ceiling fan under Tanha awning!
      box(gD, [1.85, 0.06, 0.09], [4.85, 2.68, hd + 0.72], bank.lampGlow, { castShadow: false });
      addWarmLightSpill(gD, 4.85, 0.16, hd + 1.55, 5.4, 3.0, 0, 0.16, 0.62);
      addSpinningFan(4.85, 2.74, hd + 0.96, gD);
      // Varnished Teakwood Counter with Chrome Trim + Glossy Glass Biscuit/Toffee Jars + Glowing Digital Scale + Awning Under-LED (`haji_08`!)
      box(gS, [4.25, 0.92, 0.64], [4.85, 0.62, hd + 0.62], teakWoodMat);
      box(gS, [4.32, 0.05, 0.70], [4.85, 1.09, hd + 0.62], bank.stainlessChrome);
      box(gD, [3.85, 0.035, 0.05], [4.85, 2.90, hd + 1.08], bank.lampGlow, { castShadow: false });
      const jarGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xe6f4ff, roughness: 0.05, metalness: 0.04, clearcoat: 1.0, transparent: true, opacity: 0.42, envMapIntensity: 1.6,
      });
      for (const [jx, jCol, lidMat] of [[3.35, 0xeab308, bank.acpRed], [3.72, 0xb45309, bank.acpEmerald], [4.08, 0xf97316, bank.acpBlue]]) {
        cylinder(gD, 0.112, 0.106, 0.29, [jx, 1.26, hd + 0.70], jarGlassMat, 12);
        cylinder(gD, 0.088, 0.084, 0.21, [jx, 1.22, hd + 0.70], new THREE.MeshStandardMaterial({ color: jCol, roughness: 0.55 }), 10);
        cylinder(gD, 0.118, 0.118, 0.048, [jx, 1.43, hd + 0.70], lidMat, 12);
      }
      // Realistic Khulna Stainless-Pan Digital Grocery Weighing Scale with glowing green LED `0.000 kg` readout!
      box(gS, [0.36, 0.11, 0.32], [4.46, 1.17, hd + 0.68], bank.modernWhite);
      box(gS, [0.34, 0.032, 0.28], [4.46, 1.245, hd + 0.68], bank.stainlessChrome);
      box(gS, [0.24, 0.06, 0.02], [4.46, 1.17, hd + 0.845], ironFenceMat);
      box(gD, [0.18, 0.036, 0.014], [4.46, 1.17, hd + 0.855], new THREE.MeshStandardMaterial({
        color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.4, roughness: 0.2,
      }), { castShadow: false });
      // REAL HD 3D Rigged Bangladeshi Shopkeeper (`player-kurta-blue.glb`) behind Tanha Store counter!
      {
        const skPos = tanhaW(4.85, hd + 0.18);
        spawnRealisticHumanGLB({
          url: './assets/player-kurta-blue.glb?v=v2hd',
          x: skPos.x, y: 0.16, z: skPos.z, rotY: nRot, targetH: 1.72, clipName: 'Idle', timeOffset: 0.6,
        });
      }
      // Register Interactive `[E]` Service Station at Tanha Departmental Store!
      {
        const svcT = tanhaW(4.85, hd + 1.65);
        registerServiceStation({
          id: 'tanha_dept_store', x: svcT.x, z: svcT.z, y: 0.16, radius: 3.2,
          items: [
            {
              label: 'ঠাণ্ডা মিনারেল ওয়াটার (৫০০ মিলি · ৳২০)',
              price: 20, heal: 16, variant: 'malta_tea',
              prompt: '[E] তানহা স্টোর থেকে ঠাণ্ডা পানি কিনুন (৳২০ · +16 HP)  [K] আইটেম বদলান',
              toast: '💧 তানহা ডিপার্টমেন্টাল স্টোর থেকে ঠাণ্ডা পানি খেলেন (+16 HP)!',
            },
            {
              label: 'চিপস ও প্রাণ ম্যাঙ্গো জুস প্যাক (৳৪০)',
              price: 40, heal: 24, variant: 'butter_bun',
              prompt: '[E] চিপস ও প্রাণ ম্যাঙ্গো জুস খান (৳৪০ · +24 HP)  [K] আইটেম বদলান',
              toast: '🥭 চিপস আর ঠাণ্ডা ম্যাঙ্গো জুসে দারুণ এনার্জি ফিরলো (+24 HP)!',
            },
            {
              label: 'এনার্জি বিস্কুট ও কোল্ড ড্রিংকস (৳৩৫)',
              price: 35, heal: 22, variant: 'singara_tea',
              prompt: '[E] বিস্কুট ও ঠাণ্ডা ড্রিংকস খান (৳৩৫ · +22 HP)  [K] আইটেম বদলান',
              toast: '🥤 তানহা স্টোরের বিস্কুট ও ঠাণ্ডা পানীয় নিলেন (+22 HP)!',
            },
          ],
        });
      }
      // Photoreal 1K Illuminated Crimson Glass-Door Beverage Visi-Cooler (`khulna_visicooler.webp`) + Chrome Handle + 3 Woven Rice Sacks (`haji_08`!)
      box(gS, [0.84, 1.94, 0.70], [7.38, 1.13, hd + 0.35], bank.acpRed);
      const coolerFront = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.90), visiCoolerMat);
      coolerFront.position.set(7.38, 1.13, hd + 0.71);
      gD.add(coolerFront);
      box(gS, [0.035, 0.32, 0.06], [7.00, 1.24, hd + 0.74], bank.stainlessChrome);
      box(gD, [0.76, 1.38, 0.02], [7.38, 1.16, hd + 0.725], bank.glassClearTint, { castShadow: false });
      // 3 stacked woven-jute burlap rice/lentil sacks (`চালের বস্তা`) tucked cleanly beside Tanha's left counter pier (`haji_08`!)
      const tanhaBurlapTex = makeBurlapSackTex();
      const tanhaBurlapMat = new THREE.MeshStandardMaterial({ map: tanhaBurlapTex, roughness: 0.92, metalness: 0.0 });
      attachDerivedPBRMaps(tanhaBurlapMat, tanhaBurlapTex, { strength: 1.9, roughBase: 0.92, normalScale: 0.62 });
      tanhaBurlapMat.userData._origNormalMap = tanhaBurlapMat.normalMap;
      tanhaBurlapMat.userData._origRoughnessMap = tanhaBurlapMat.roughnessMap;
      bank.pbrMats.push(tanhaBurlapMat);
      for (let sk = 0; sk < 3; sk++) {
        const sack = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.34, 6, 12), tanhaBurlapMat);
        sack.rotation.z = Math.PI * 0.5;
        sack.rotation.y = (sk % 2) * 0.18;
        sack.position.set(2.98, 0.28 + sk * 0.21, hd + 0.96);
        sack.castShadow = true;
        sack.receiveShadow = true;
        gD.add(sack);
      }
      // Glass-front aluminum countertop snack display showcase positioned cleanly to right of shopkeeper (`haji_08`!)
      {
        const scX = 5.72, scY = 1.32, scZ = hd + 0.66;
        box(gS, [0.78, 0.03, 0.44], [scX, 1.12, scZ], hmFrameAlumMat);
        box(gS, [0.78, 0.03, 0.44], [scX, 1.54, scZ], hmFrameAlumMat);
        for (const cxS of [-0.37, 0.37]) {
          for (const czS of [-0.20, 0.20]) {
            box(gS, [0.026, 0.44, 0.026], [scX + cxS, scY, scZ + czS], hmFrameAlumMat);
          }
        }
        box(gS, [0.72, 0.02, 0.36], [scX, 1.32, scZ], hmFrameAlumMat);
        const makeBoxPackMat = (bgHex, stripeHex, lbl) => {
          const bc = document.createElement('canvas'); bc.width = 96; bc.height = 96;
          const bctx = bc.getContext('2d');
          bctx.fillStyle = bgHex; bctx.fillRect(0, 0, 96, 96);
          bctx.fillStyle = stripeHex; bctx.fillRect(0, 26, 96, 40);
          bctx.strokeStyle = '#fef08a'; bctx.lineWidth = 3; bctx.strokeRect(4, 4, 88, 88);
          bctx.fillStyle = '#ffffff'; bctx.textAlign = 'center'; bctx.font = 'bold 16px Arial, sans-serif';
          bctx.fillText(lbl, 48, 52);
          const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace;
          return new THREE.MeshStandardMaterial({ map: bt, roughness: 0.34, metalness: 0.08 });
        };
        const packMats = [
          makeBoxPackMat('#b91c1c', '#991b1b', 'ENERGY'),
          makeBoxPackMat('#d97706', '#b45309', 'LEXUS'),
          makeBoxPackMat('#1d4ed8', '#1e3a8a', 'CAKE'),
          makeBoxPackMat('#15803d', '#14532d', 'TOAST'),
        ];
        for (let tier = 0; tier < 2; tier++) {
          for (let pi = 0; pi < 4; pi++) {
            box(gD, [0.14, 0.14, 0.18], [scX - 0.24 + pi * 0.16, 1.20 + tier * 0.20, scZ], packMats[(pi + tier * 2) % packMats.length]);
          }
        }
        box(gD, [0.74, 0.40, 0.40], [scX, scY, scZ], bank.glassClearTint, { castShadow: false });
      }
      // Photoreal puffed glossy metallic foil hanging snack pouches on chrome clip rails (`step_47.png` & `haji_08`!)
      const makeSnackMat = (bgHex, darkBgHex, bandHex, txt, subTxt) => {
        const sc = document.createElement('canvas'); sc.width = 128; sc.height = 160;
        const sctx = sc.getContext('2d');
        // Curved pillow-pack foil gradient simulating real inflated snack bag specular highlight
        const fg = sctx.createLinearGradient(0, 0, 128, 0);
        fg.addColorStop(0.0, darkBgHex);
        fg.addColorStop(0.24, bgHex);
        fg.addColorStop(0.46, '#ffffff');
        fg.addColorStop(0.56, bgHex);
        fg.addColorStop(0.84, bgHex);
        fg.addColorStop(1.0, darkBgHex);
        sctx.fillStyle = fg;
        sctx.fillRect(0, 0, 128, 160);
        sctx.fillStyle = bgHex;
        sctx.globalAlpha = 0.72;
        sctx.fillRect(0, 0, 128, 160);
        sctx.globalAlpha = 1.0;
        // Serrated silver foil top & bottom heat-crimped edges
        sctx.fillStyle = '#cbd5e1';
        sctx.fillRect(0, 0, 128, 13);
        sctx.fillRect(0, 147, 128, 13);
        sctx.fillStyle = '#64748b';
        for (let cx = 2; cx < 126; cx += 6) {
          sctx.fillRect(cx, 2, 2, 9);
          sctx.fillRect(cx, 149, 2, 9);
        }
        // Angled brand ribbon & crisp snack product graphic badge
        sctx.fillStyle = bandHex;
        sctx.fillRect(8, 36, 112, 52);
        sctx.strokeStyle = '#fef08a';
        sctx.lineWidth = 3;
        sctx.strokeRect(10, 38, 108, 48);
        sctx.fillStyle = '#ffffff';
        sctx.textAlign = 'center';
        sctx.font = '900 22px Arial, sans-serif';
        sctx.fillText(txt, 64, 68);
        sctx.fillStyle = '#fef08a';
        sctx.font = 'bold 13px Arial, sans-serif';
        sctx.fillText(subTxt, 64, 114);
        // Subtle crisp golden chip/snack illustration circle at bottom
        sctx.fillStyle = '#fde047';
        sctx.beginPath(); sctx.ellipse(64, 132, 26, 9, 0, 0, Math.PI * 2); sctx.fill();
        sctx.strokeStyle = '#b45309'; sctx.lineWidth = 2; sctx.stroke();
        const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
        return new THREE.MeshPhysicalMaterial({
          map: stex, roughness: 0.22, metalness: 0.42, clearcoat: 0.86, clearcoatRoughness: 0.14, envMapIntensity: 1.25,
        });
      };
      const snackMats = [
        makeSnackMat('#eab308', '#a16207', '#b91c1c', 'CHIPS', 'MASALA'),
        makeSnackMat('#dc2626', '#7f1d1d', '#991b1b', 'PRAN', 'POTATO'),
        makeSnackMat('#16a34a', '#14532d', '#065f46', 'ALU', 'CRISPY'),
        makeSnackMat('#2563eb', '#1e3a8a', '#c2410c', 'RING', 'CHEESE'),
      ];
      const snackGeo = new THREE.BoxGeometry(0.15, 0.20, 0.044);
      for (let st = 0; st < 4; st++) {
        const sx = 6.52 + st * 0.22;
        cylinder(gD, 0.008, 0.008, 1.52, [sx, 1.84, hd + 1.44], bank.stainlessChrome, 5);
        for (let pk = 0; pk < 6; pk++) {
          const pkt = new THREE.Mesh(snackGeo, snackMats[(st + pk) % snackMats.length]);
          pkt.position.set(sx, 2.42 - pk * 0.23, hd + 1.44);
          pkt.rotation.y = (st % 2 === 0 ? 0.16 : -0.16) + ((pk % 3) - 1) * 0.05;
          pkt.rotation.x = 0.06;
          pkt.castShadow = true;
          gD.add(pkt);
        }
      }
      // Crystal-clear Sky-Blue 5L Mineral Water Bottles with White Labels & Blue Caps (`step_47.png`!)
      const waterBottleMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8, roughness: 0.06, metalness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.05, transparent: true, opacity: 0.72, envMapIntensity: 1.4,
      });
      const waterCapMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.34 });
      for (let b = 0; b < 5; b++) {
        const bxW = 4.15 + b * 0.24;
        cylinder(gD, 0.095, 0.10, 0.30, [bxW, 0.31, hd + 1.16], waterBottleMat, 10);
        cylinder(gD, 0.098, 0.098, 0.09, [bxW, 0.32, hd + 1.16], bank.crispWhite, 10);
        cylinder(gD, 0.032, 0.045, 0.05, [bxW, 0.48, hd + 1.16], waterBottleMat, 8);
        cylinder(gD, 0.034, 0.034, 0.03, [bxW, 0.51, hd + 1.16], waterCapMat, 8);
      }
      // Real Street View Red-White-Blue Backlit Beverage Sponsored Wrap-Around Lightboxes with 3D Steel Bezel Frames (`haji_08`!)
      box(gS, [5.58, 1.34, 0.14], [4.95, 3.88, hd + 0.14], ironFenceMat);
      const tanhaSignFront = new THREE.Mesh(new THREE.BoxGeometry(5.45, 1.22, 0.16), hmTanhaSodaMat);
      tanhaSignFront.position.set(4.95, 3.88, hd + 0.18);
      tanhaSignFront.castShadow = true;
      gD.add(tanhaSignFront);
      box(gS, [0.14, 1.30, 4.78], [hw + 0.10, 3.88, 1.45], ironFenceMat);
      const tanhaSignEast = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.18, 4.65), hmTanhaSodaMat);
      tanhaSignEast.position.set(hw + 0.14, 3.88, 1.45);
      tanhaSignEast.castShadow = true;
      gD.add(tanhaSignEast);
      // Subtle monsoon wall-base AO grounding strip along NW shopfront
      addWallBaseAOStrip(gD, nwW + 0.2, 0.46, [0, 0.16, hd + 0.08], 0);
      addWallBaseAOStrip(gD, nwD + 0.2, 0.46, [hw + 0.08, 0.16, 0], Math.PI * 0.5);

      // Center Bay: Signature Dusty Rose-Pink Corrugated Rolling Steel Shutter (`01_west_view.jpg`!)
      const pSh = new THREE.Mesh(new THREE.BoxGeometry(3.45, 2.52, 0.12), hmPinkShutterMat);
      pSh.position.set(0.1, 1.42, hd + 0.02); pSh.castShadow = true; pSh.receiveShadow = true; gD.add(pSh);
      // West Bay: Dark Grey Rolling Steel Shutters (`জে & আর ফ্যাশন`)
      for (const sx of [-3.5, -6.5]) {
        const dSh = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.52, 0.12), hmGreyShutterMat);
        dSh.position.set(sx, 1.42, hd + 0.02); dSh.castShadow = true; dSh.receiveShadow = true; gD.add(dSh);
      }
      addSignBox(gD, bank, {
        title: 'জে & আর ফ্যাশন ও স্টোর', subtitle: 'সাউথ সেন্ট্রাল রোড · হাজী মহসিন রোড মোড়',
        bg: '#1e293b', fg: '#ffffff', accent: '#fde047', width: 420, height: 110, align: 'center',
      }, [-4.6, 3.65, hd + 0.18], 0, 4.8, 0.92);
      // East face along Haji Mohasin Rd North (`step_47.png` left shops + authentic bKash/Nagad Agent wall board!)
      const eSh1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.52, 2.85), hmPinkShutterMat);
      eSh1.position.set(hw + 0.02, 1.42, -1.2); eSh1.castShadow = true; eSh1.receiveShadow = true; gD.add(eSh1);
      addSignBox(gD, bank, {
        title: 'বিকাশ · নগদ · রকেট এজেন্ট', subtitle: 'ক্যাশ ইন · ক্যাশ আউট · মোবাইল রিচার্জ',
        bg: '#db2777', fg: '#ffffff', accent: '#fde047', width: 380, height: 130, align: 'center',
      }, [hw + 0.10, 1.98, 2.38], Math.PI * 0.5, 2.12, 0.78);
      addSidewalkStandee(staticG, dynamicG, bank, {
        x: -10.8, z: -346.8, yaw: nRot + 0.18, title: 'বিকাশ ও নগদ', sub: 'তানহা স্টোর!',
        bgTop: '#fce7f3', bgBot: '#f472b6', fg: '#9d174d',
      });
      addOBB(nx, nz, nwW + 0.4, nwD + 0.6, nRot, 4.5);

      // 3-Story Weathered Cream-Grey Concrete Commercial Building behind Tanha Store (`01_west_view.jpg` far right — windows & GF shutter on BOTH faces!)
      box(staticG, [13.5, 9.6, 8.8], [-12.8, 4.8, -360.8], colonialCreamMat);
      for (const fyBand of [3.4, 6.6, 9.75]) {
        box(staticG, [13.9, 0.24, 9.2], [-12.8, fyBand, -360.8], hmRawConcreteMat);
      }
      // Ground-floor East rolling shutters & classic `টু-লেট / বাসা ভাড়া` board eliminating blank lower East wall (`haji_01`, `haji_04`)!
      for (const ez of [-358.6, -362.8]) {
        const gfSh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.55, 2.95), hmGreyShutterMat);
        gfSh.position.set(-12.8 + 6.76, 1.45, ez); gfSh.castShadow = true; gfSh.receiveShadow = true; dynamicG.add(gfSh);
      }
      addSignBox(dynamicG, bank, {
        title: 'টু-লেট · ফ্ল্যাট ও অফিস ভাড়া', subtitle: 'হাজী মহসিন রোড · যোগাযোগ: ০১৭১১-XXXXXX',
        bg: '#f8fafc', fg: '#b91c1c', accent: '#1e3a8a', width: 360, height: 112, align: 'center',
      }, [-12.8 + 6.84, 3.15, -360.8], Math.PI * 0.5, 2.45, 0.72);
      addWallBaseAOStrip(dynamicG, 8.8, 0.44, [-12.8 + 6.82, 0.16, -360.8], Math.PI * 0.5);
      for (const fyA of [5.2, 8.2]) {
        addLocalGrilledWindow(staticG, -12.8 + 6.76, fyA, -358.8, 1.85, 1.35, Math.PI * 0.5, false);
        addLocalGrilledWindow(staticG, -12.8 + 6.76, fyA, -362.8, 1.85, 1.35, Math.PI * 0.5, true);
        addLocalGrilledWindow(staticG, -16.2, fyA, -356.38, 1.85, 1.35, 0, false);
        addLocalGrilledWindow(staticG, -12.2, fyA, -356.38, 1.85, 1.35, 0, true);
        addLocalGrilledWindow(staticG, -8.5, fyA, -356.38, 1.85, 1.35, 0, false);
      }
      addSplitAcUnit(dynamicG, bank, [-12.8 + 6.92, 4.45, -360.8], Math.PI * 0.5);
      addSplitAcUnit(dynamicG, bank, [-14.2, 7.45, -356.24], 0);
      addDownspout(staticG, -6.02, -356.38, 9.5);
      addRooftopDetail(staticG, 9.8, 13.5, 8.8, 1);
      addOBB(-12.8, -360.8, 13.8, 9.0, 0, 10.0);

      // HERO 8-STORY PEACH/CORAL & LAVENDER-GREY BLUE-GLASS TOWER (`পরিচর্যা ক্লিনিক টাওয়ার` — `01_west_view.jpg` centerpiece!)
      const tx = -32.2, tz = -359.2;
      const tG = new THREE.Group(); tG.position.set(tx, 0, tz); tG.rotation.y = nRot; staticG.add(tG);
      const tD = new THREE.Group(); tD.position.set(tx, 0, tz); tD.rotation.y = nRot; dynamicG.add(tD);
      const tw = 14.8, td = 10.4, th = 25.6;
      box(tG, [tw, th, td], [0, th * 0.5, 0], hmLavenderMat);
      for (const pxB of [-6.8, -2.4, 2.4, 6.8]) {
        box(tG, [1.45, th + 0.2, td + 0.35], [pxB, th * 0.5, 0], hmPeachMat);
      }
      for (let fl = 0; fl < 8; fl++) {
        const fyT = 1.6 + fl * 3.12;
        box(tG, [tw + 0.45, 0.34, td + 0.55], [0, fyT + 1.48, 0], fl % 2 === 0 ? hmPeachMat : bank.modernWhite);
        if (fl > 0) {
          for (const wx of [-4.6, 0.0, 4.6]) {
            addFramedBlueWindow(tG, wx, fyT, td * 0.5 + 0.10, 2.35, 1.52, 0);
            addFramedBlueWindow(tG, wx, fyT, -td * 0.5 - 0.10, 2.35, 1.52, Math.PI);
          }
          // Projecting front & side architectural balconies with iron railings!
          if (fl % 2 === 1) {
            addBalconyRailing(tG, 0.0, fyT - 0.92, td * 0.5 + 0.66, 3.0, 1.05, 0);
          } else {
            addBalconyRailing(tG, -4.6, fyT - 0.92, td * 0.5 + 0.62, 2.65, 0.95, 0);
            addBalconyRailing(tG, 4.6, fyT - 0.92, td * 0.5 + 0.62, 2.65, 0.95, 0);
          }
          for (const side of [-1, 1]) {
            for (const wz of [-2.4, 2.4]) {
              addFramedBlueWindow(tG, side * (tw * 0.5 + 0.24), fyT, wz, 2.45, 1.52, side * Math.PI * 0.5);
            }
            addBalconyRailing(tG, side * (tw * 0.5 + 0.52), fyT - 0.92, 0, 3.6, 0.85, side * Math.PI * 0.5);
          }
          // Split-AC compressor units mounted neatly beside upper balconies
          if (fl === 2 || fl === 4 || fl === 6) {
            addSplitAcUnit(tD, bank, [2.38, fyT - 0.25, td * 0.5 + 0.36], 0);
            addSplitAcUnit(tD, bank, [tw * 0.5 + 0.38, fyT - 0.25, 4.15], Math.PI * 0.5);
          }
        }
      }
      addDownspout(tG, tw * 0.5 + 0.28, td * 0.5 + 0.22, th - 0.4);
      addDownspout(tG, -tw * 0.5 - 0.28, td * 0.5 + 0.22, th - 0.4);
      addRooftopDetail(tG, th, tw, td, -1);
      // Ground-floor `পরিচর্যা ক্লিনিক` & commercial entrance
      box(tG, [11.5, 2.6, 0.18], [0, 1.55, td * 0.5 + 0.12], bank.shopClearGlass);
      addWallBaseAOStrip(tD, tw + 0.2, 0.50, [0, 0.16, td * 0.5 + 0.24], 0);
      addSignBox(tD, bank, {
        title: 'পরিচর্যা ক্লিনিক এন্ড ডায়াগনস্টিক', subtitle: 'সাউথ সেন্ট্রাল রোড · হাজী মহসিন রোড মোড় সংলগ্ন',
        bg: '#0c4a6e', fg: '#ffffff', accent: '#fde047', width: 580, height: 132, align: 'center',
      }, [0, 3.55, td * 0.5 + 0.28], 0, 10.6, 1.15);
      addOBB(tx, tz, tw + 0.5, td + 0.6, nRot, th + 1.0);
    }

    // --------------------------------------------------------------------------
    // 5.2 SW CORNER (`step_51.png`, `step_51_shot_1.png`, `02_sw_building.jpg`):
    //     `বিসমিল্লাহ স্টোর` (7Up Green Shutter) + Charcoal-Grey Rolling Shutters wrapping corner
    //     + Golden Corner Banana Vendor Display (`কলার ঝাঁকা`) + Wooden Push-Van (`ভ্যানগাড়ি`)
    //     + HERO 7-STORY PALE-GREY & DARK-SLATE BLUE-GLASS TOWER!
    // --------------------------------------------------------------------------
    {
      const swx = -16.2, swz = -330.6, swRot = Math.PI + scAng; // local +Z faces NNE onto S Central Rd!
      const sG = new THREE.Group(); sG.position.set(swx, 0, swz); sG.rotation.y = swRot; staticG.add(sG);
      const sD = new THREE.Group(); sD.position.set(swx, 0, swz); sD.rotation.y = swRot; dynamicG.add(sD);
      const swW = 15.8, swD = 6.6, hw = swW * 0.5, hd = swD * 0.5;

      // 1-Story Weathered White-Pier & Charcoal-Shutter Corner Shop Row (`step_51.png`!)
      box(sG, [swW, 3.65, swD], [0, 1.82, 0], colonialCreamMat);
      box(sG, [swW + 0.3, 0.55, swD + 0.3], [0, 3.92, 0], bank.modernWhite);
      // Bold crisp white corner pier (`step_51.png` center foreground!)
      box(sG, [0.95, 3.85, 0.95], [-hw + 0.35, 1.92, hd - 0.35], bank.crispWhite);
      // Tall Charcoal-Grey Rolling Shutter facing S Central Rd (`step_51.png`) + steel guide tracks & lock bars (`haji_02`)
      const gSh1 = new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.75, 0.12), hmGreyShutterMat);
      gSh1.position.set(-5.2, 1.54, hd + 0.02); gSh1.castShadow = true; gSh1.receiveShadow = true; sD.add(gSh1);
      // Iconic Green `বিসমিল্লাহ স্টোর` (7Up-painted green rolling shutter + green signboard + glowing storefront bulb — `haji_02`!)
      const bSh = new THREE.Mesh(new THREE.BoxGeometry(3.25, 2.75, 0.12), hmSevenUpShutterMat);
      bSh.position.set(-1.6, 1.54, hd + 0.02); bSh.castShadow = true; bSh.receiveShadow = true; sD.add(bSh);
      for (const shX of [-5.2, -1.6, 2.1, 5.6]) {
        box(sG, [0.065, 2.78, 0.15], [shX - 1.62, 1.54, hd + 0.04], ironFenceMat);
        box(sG, [0.065, 2.78, 0.15], [shX + 1.62, 1.54, hd + 0.04], ironFenceMat);
        box(sG, [3.26, 0.08, 0.15], [shX, 0.22, hd + 0.06], ironFenceMat);
        box(sG, [0.16, 0.18, 0.08], [shX, 0.40, hd + 0.10], bank.stainlessChrome);
      }
      for (const lxB of [-1.6, 3.8]) {
        box(sD, [1.35, 0.04, 0.06], [lxB, 3.00, hd + 0.22], bank.lampGlow, { castShadow: false });
      }
      addSignBox(sD, bank, {
        title: 'বিসমিল্লাহ স্টোর', subtitle: 'গ্রোসারি ও জেনারেল স্টোর · সাউথ সেন্ট্রাল রোড',
        bg: '#14532d', fg: '#ffffff', accent: '#fde047', width: 420, height: 108, align: 'center',
      }, [-1.6, 3.38, hd + 0.18], 0, 3.55, 0.72);
      // Adjacent West shops (`তাহমিদ পোলট্রি ও ফ্যাশন`)
      for (const sx of [2.1, 5.6]) {
        const wSh = new THREE.Mesh(new THREE.BoxGeometry(3.15, 2.75, 0.12), creamShutterMat);
        wSh.position.set(sx, 1.54, hd + 0.02); wSh.castShadow = true; wSh.receiveShadow = true; sD.add(wSh);
      }
      addSignBox(sD, bank, {
        title: 'তাহমিদ পোলট্রি ঘর ও জেনারেল স্টোর', subtitle: '৬১, হাজী মহসিন রোড · খুলনা',
        bg: '#1e293b', fg: '#ffffff', accent: '#fde047', width: 480, height: 112, align: 'center',
      }, [3.8, 3.45, hd + 0.18], 0, 6.2, 0.85);
      // East side charcoal-grey shutters facing Haji Mohasin Rd South + snug corrugated awning with iron brackets (zero pole pierce in `haji_03`!)
      const swEastAwn = box(sG, [0.64, 0.08, swD - 0.55], [-hw - 0.30, 3.04, 0.1], bank.corrugatedTin, { uvScale: 1.6 });
      swEastAwn.rotation.z = 0.22;
      for (const bz of [-2.4, 0.1, 2.6]) {
        rodBetween(sG, [-hw - 0.04, 2.74, bz], [-hw - 0.54, 2.98, bz], 0.022, ironFenceMat, 4);
      }
      for (const sz of [-1.2, 1.6]) {
        const eSh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.75, 2.55), hmGreyShutterMat);
        eSh.position.set(-hw - 0.02, 1.54, sz); eSh.castShadow = true; eSh.receiveShadow = true; sD.add(eSh);
      }
      // Seamless Khulna brick-paver shopfront apron eliminating raw grey ground gap outside Bismillah Store (`haji_02`!)
      box(sG, [swW + 0.6, 0.16, 2.85], [0, 0.08, hd + 1.32], bank.footpath, { castShadow: false, uvScale: 1.55 });
      addWarmLightSpill(sD, -1.6, 0.165, hd + 1.45, 7.6, 3.0, 0, 0.12, 0.52);
      addShopBunting(sD, [-6.8, 2.94, hd + 0.28], [6.8, 2.94, hd + 0.28], 0.22, 14);
      addWallBaseAOStrip(sD, swW + 0.2, 0.46, [0, 0.16, hd + 0.08], 0);
      addWallBaseAOStrip(sD, swD + 0.2, 0.46, [-hw - 0.08, 0.16, 0], -Math.PI * 0.5);
      addOBB(swx, swz, swW + 0.4, swD + 0.5, swRot, 4.4);

      // Authentic Street-Corner Golden Banana Vendor Spread + Woven Blue Tarpaulin + Bamboo Basket (`কলার ঝাঁকা`) (`step_51.png`!)
      {
        const bx = -7.9, bz = -332.9;
        const tarpTex = makeTarpClothTex();
        const tarpMat = new THREE.MeshStandardMaterial({ map: tarpTex, roughness: 0.68, metalness: 0.04 });
        attachDerivedPBRMaps(tarpMat, tarpTex, { strength: 1.5, roughBase: 0.68, normalScale: 0.45 });
        tarpMat.userData._origNormalMap = tarpMat.normalMap;
        tarpMat.userData._origRoughnessMap = tarpMat.roughnessMap;
        bank.pbrMats.push(tarpMat);
        box(staticG, [1.58, 0.024, 1.22], [bx, 0.174, bz], tarpMat, { castShadow: false });
        const banMat = new THREE.MeshStandardMaterial({ color: 0xf4c41c, roughness: 0.42, metalness: 0.02 });
        const banTipMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.80 });
        // Layered arched banana hands (`কলার ছড়া`) neatly fanned across the corner woven tarp
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 5; col++) {
            const ox = (col - 2) * 0.25 + (row % 2) * 0.05;
            const oz = (row - 1) * 0.29;
            const hand = new THREE.Group();
            hand.position.set(bx + ox, 0.22 + (row === 1 ? 0.05 : 0.0), bz + oz);
            hand.rotation.y = (col - 2) * 0.28 + row * 0.55;
            for (let f = -2; f <= 2; f++) {
              const fin = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.11, 4, 6), banMat);
              fin.position.set(f * 0.032, 0.025, Math.abs(f) * 0.012);
              fin.rotation.set(0.45, f * 0.18, 0.32);
              hand.add(fin);
            }
            box(hand, [0.16, 0.032, 0.036], [0, 0.072, -0.055], banTipMat);
            staticG.add(hand);
          }
        }
        // Woven Bamboo Fruit Basket (`বাঁশের ঝুড়ি`) brimming with ripe golden bananas & green guavas
        const bskX = bx - 0.58, bskZ = bz + 0.42;
        cylinder(staticG, 0.32, 0.22, 0.30, [bskX, 0.32, bskZ], hmBambooMat, 12);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 6, 14), hmBambooDarkMat);
        rim.rotation.x = Math.PI * 0.5;
        rim.position.set(bskX, 0.47, bskZ);
        staticG.add(rim);
        const guavaMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.48 });
        for (let g = 0; g < 6; g++) {
          const ang = (g / 6) * Math.PI * 2;
          const fr = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 6), g % 2 === 0 ? banMat : guavaMat);
          fr.position.set(bskX + Math.cos(ang) * 0.14, 0.48, bskZ + Math.sin(ang) * 0.14);
          staticG.add(fr);
        }
      }

      // SW Haji Mohasin Rd curb push-van (`-5.4, -321.5`) is now a real 3D `bangladeshi_cargo_van.glb` loaded in section 6c!

      // HERO 7-STORY PALE-GREY & DARK-SLATE BLUE-GLASS TOWER (`step_51.png` & `step_51_shot_1.png`!)
      const t2x = -16.2, t2z = -319.6;
      const t2G = new THREE.Group(); t2G.position.set(t2x, 0, t2z); t2G.rotation.y = swRot; staticG.add(t2G);
      const t2D = new THREE.Group(); t2D.position.set(t2x, 0, t2z); t2D.rotation.y = swRot; dynamicG.add(t2D);
      const t2W = 15.4, t2D_ = 10.6, t2H = 22.8;
      box(t2G, [t2W, t2H, t2D_], [0, t2H * 0.5, 0], hmLightGreyMat);
      // Dark Charcoal-Slate Vertical Accent Bands (`step_51_shot_1.png`!)
      for (const sxB of [-7.1, -1.8, 4.4]) {
        box(t2G, [1.85, t2H + 0.15, t2D_ + 0.28], [sxB, t2H * 0.5, 0], hmDarkSlateMat);
      }
      for (let fl = 1; fl < 7; fl++) {
        const fy = 1.8 + fl * 3.18;
        box(t2G, [t2W + 0.35, 0.24, t2D_ + 0.42], [0, fy + 1.48, 0], bank.modernWhite);
        for (const wx of [-4.4, 1.3, 6.2]) {
          addFramedBlueWindow(t2G, wx, fy, t2D_ * 0.5 + 0.08, 2.15, 1.46, 0);
          addFramedBlueWindow(t2G, wx, fy, -t2D_ * 0.5 - 0.08, 2.15, 1.46, Math.PI);
        }
        addBalconyRailing(t2G, 1.3, fy - 0.94, t2D_ * 0.5 + 0.56, 2.75, 0.92, 0);
        // Placed proud of dark-slate corner band (`x = -8.025`) so all 12 reflective East windows shine clearly in `haji_02` & `haji_03`!
        for (const wz of [-2.6, 2.4]) {
          addFramedBlueWindow(t2G, -t2W * 0.5 - 0.38, fy, wz, 2.25, 1.48, -Math.PI * 0.5);
        }
        if (fl % 2 === 1) {
          addBalconyRailing(t2G, -t2W * 0.5 - 0.78, fy - 0.94, -0.1, 3.4, 0.85, -Math.PI * 0.5);
        }
        if (fl === 2 || fl === 4 || fl === 5) {
          addSplitAcUnit(t2D, bank, [-1.8, fy - 0.22, t2D_ * 0.5 + 0.30], 0);
          addSplitAcUnit(t2D, bank, [-t2W * 0.5 - 0.48, fy - 0.22, 4.1], -Math.PI * 0.5);
        }
      }
      addDownspout(t2G, -t2W * 0.5 - 0.42, t2D_ * 0.5 + 0.18, t2H - 0.4);
      addDownspout(t2G, t2W * 0.5 + 0.22, t2D_ * 0.5 + 0.18, t2H - 0.4);
      addRooftopDetail(t2G, t2H, t2W, t2D_, 1);
      addOBB(t2x, t2z, t2W + 0.4, t2D_ + 0.5, swRot, t2H + 1.0);

      // Connecting 3-Story Commercial Row South along Haji Mohasin Rd West (`z = -305.5`) bridging cleanly to `northWestBuildings` (`z = -288`)!
      buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
        cx: -11.4, cz: -305.2, rotY: Math.PI * 0.5, w: 14.0, d: 8.6, floors: 3,
        wallMat: colonialCreamMat, accentMat: bank.acpBlue, seed: 861,
        customBuild: addCommercialSideAndBackDetail,
        bays: [
          { kind: 'glass', interiorKind: 'pharm', title: 'তাহমিদ পোলট্রি ও ফুড হাউস', sub: '৬১ হাজী মহসিন রোড', bg: '#065f46' },
          { kind: 'shutter', title: 'কোজি ফ্যাশন ও বুটিকস', sub: 'HAJI MOHASIN RD', bg: '#1e3a8a' },
        ],
      });
    }

    // --------------------------------------------------------------------------
    // 5.3 NE CORNER (`step_47.png`, `step_55.png`, `04_ne_under_const.jpg`):
    //     ICONIC 6-STORY RAW CONCRETE UNDER-CONSTRUCTION CORNER TOWER
    //     + Signature Diagonal Concrete Corner Brace + Corrugated Galvanized Tin Site Fence
    //     + Twin Yellow `স্বপ্ন · ৪৭/-` Hanging Banners + `সোনার বাংলা শিশু বিদ্যা নিকেতন` North!
    // --------------------------------------------------------------------------
    {
      const nex = 16.8, nez = -352.4, neRot = scAng;
      const nG = new THREE.Group(); nG.position.set(nex, 0, nez); nG.rotation.y = neRot; staticG.add(nG);
      const nD = new THREE.Group(); nD.position.set(nex, 0, nez); nD.rotation.y = neRot; dynamicG.add(nD);
      const cw = 14.4, cd = 11.0, flH = 3.25, nFloors = 6;

      // 6 Open Raw-Concrete Floor Slabs + Exposed Red-Brick Central Lift/Stair Core + Interior Columns (replaces dark pitch-black cube void!)
      box(nG, [4.6, nFloors * flH + 0.4, 3.8], [1.2, (nFloors * flH) * 0.5 + 0.2, -0.8], porticoBrickMat);
      box(nG, [4.85, 0.28, 4.05], [1.2, nFloors * flH + 0.55, -0.8], hmRawConcreteMat);
      for (const icx of [-2.8, 3.4]) {
        box(nG, [0.48, nFloors * flH, 0.48], [icx, (nFloors * flH) * 0.5, 1.4], hmRawConcreteMat);
      }
      // Stacked red-brick masonry pallets & bamboo props resting visibly on open floors 1..3 (`haji_05`!)
      for (let fl = 1; fl <= 3; fl++) {
        box(nG, [1.85, 0.78, 1.15], [-2.2 + fl * 0.8, 0.78 + fl * flH, 2.6], porticoBrickMat);
        box(nG, [1.35, 0.56, 0.95], [3.6, 0.66 + fl * flH, 1.8], hmSandMat);
      }
      for (let fl = 0; fl <= nFloors; fl++) {
        const sy = 0.25 + fl * flH;
        box(nG, [cw, 0.30, cd], [0, sy, 0], hmRawConcreteMat);
        // White painted construction edge beam stripes on outer concrete slabs (`step_55.png`!)
        if (fl >= 2 && fl < nFloors) {
          box(nG, [cw + 0.14, 0.34, 0.20], [0, sy + 0.04, cd * 0.5 + 0.06], bank.modernWhite);
          box(nG, [0.20, 0.34, cd + 0.14], [-cw * 0.5 - 0.06, sy + 0.04, 0], bank.modernWhite);
        }
      }
      // Concrete Structural Columns around perimeter + Exposed Red-Brick Infill Walls on Upper Bays!
      for (const cxC of [-cw * 0.46, -cw * 0.16, cw * 0.16, cw * 0.46]) {
        for (const czC of [-cd * 0.46, cd * 0.46]) {
          box(nG, [0.58, nFloors * flH + 1.2, 0.58], [cxC, (nFloors * flH) * 0.5 + 0.5, czC], hmRawConcreteMat);
          // Protruding steel rebar starter rods above roof slab
          for (const rx of [-0.14, 0.14]) {
            cylinder(nG, 0.016, 0.016, 1.35, [cxC + rx, nFloors * flH + 1.35, czC], ironFenceMat, 4);
          }
        }
      }
      // SIGNATURE ANGLED DIAGONAL CONCRETE CORNER SHEAR COLUMN (`step_55.png` unmistakable landmark feature!)
      const diagCol = box(nG, [0.82, nFloors * flH * 0.92, 0.72], [-cw * 0.34, nFloors * flH * 0.48, cd * 0.48], bank.modernWhite);
      diagCol.rotation.z = 0.24;
      // Partial exposed red-brick masonry infill bays on floors 2..5 (`step_55.png`)
      for (let fl = 1; fl < 5; fl++) {
        box(nG, [3.6, 1.25, 0.26], [3.2, 0.95 + fl * flH, cd * 0.46], porticoBrickMat);
        box(nG, [0.26, 1.35, 3.8], [-cw * 0.46, 0.95 + fl * flH, -2.2], porticoBrickMat);
      }
      // AUTHENTIC BANGLADESHI BAMBOO SCAFFOLDING (`বাঁশের মাচা`) wrapping South & West construction faces (`step_55.png`!)
      {
        const scafH = flH * 4.2;
        // South face bamboo verticals, ledgers, planks & X-bracing
        const sZ = cd * 0.5 + 0.68;
        const sCols = [-6.2, -3.6, -1.0, 1.6, 4.2, 6.4];
        for (const bx of sCols) {
          cylinder(nG, 0.048, 0.056, scafH, [bx, scafH * 0.5 + 0.1, sZ], hmBambooMat, 6);
          cylinder(nG, 0.045, 0.052, scafH, [bx, scafH * 0.5 + 0.1, sZ - 0.52], hmBambooDarkMat, 6);
        }
        for (let lv = 1; lv <= 4; lv++) {
          const ly = lv * flH - 0.15;
          rodBetween(nG, [sCols[0] - 0.3, ly, sZ], [sCols[sCols.length - 1] + 0.3, ly, sZ], 0.042, hmBambooMat, 6);
          rodBetween(nG, [sCols[0] - 0.3, ly + 0.95, sZ], [sCols[sCols.length - 1] + 0.3, ly + 0.95, sZ], 0.032, hmBambooDarkMat, 5);
          if (lv === 2 || lv === 3) {
            box(nG, [12.8, 0.06, 0.46], [0.1, ly + 0.04, sZ - 0.26], lightWoodMat);
          }
        }
        rodBetween(nG, [-6.2, 1.2, sZ + 0.05], [-1.0, flH * 3.1, sZ + 0.05], 0.040, hmBambooDarkMat, 5);
        rodBetween(nG, [1.6, 1.2, sZ + 0.05], [6.4, flH * 3.1, sZ + 0.05], 0.040, hmBambooDarkMat, 5);
        // West face bamboo scaffold along Haji Mohasin Rd North
        const wX = -cw * 0.5 - 0.68;
        const wRows = [-4.6, -2.0, 0.6, 3.2, 5.2];
        for (const bz of wRows) {
          cylinder(nG, 0.048, 0.056, scafH, [wX, scafH * 0.5 + 0.1, bz], hmBambooMat, 6);
        }
        for (let lv = 1; lv <= 4; lv++) {
          const ly = lv * flH - 0.15;
          rodBetween(nG, [wX, ly, wRows[0] - 0.2], [wX, ly, wRows[wRows.length - 1] + 0.2], 0.042, hmBambooMat, 6);
        }
        rodBetween(nG, [wX - 0.05, 1.4, -4.6], [wX - 0.05, flH * 3.2, 3.2], 0.040, hmBambooDarkMat, 5);
        // Authentic Woven Green HDPE Construction Safety Debris Mesh Netting draped across upper bamboo scaffolding bays (`haji_05`!)
        const safeNetMat = new THREE.MeshStandardMaterial({
          map: makeSafetyNetTex(), roughness: 0.90, transparent: true, opacity: 0.92, alphaTest: 0.08, side: THREE.DoubleSide,
        });
        const netS = new THREE.Mesh(new THREE.PlaneGeometry(5.2, flH * 2.1), safeNetMat);
        netS.position.set(3.8, flH * 2.95, sZ + 0.07); nD.add(netS);
        const netW = new THREE.Mesh(new THREE.PlaneGeometry(5.0, flH * 2.1), safeNetMat);
        netW.position.set(wX - 0.07, flH * 2.95, -1.8); netW.rotation.y = -Math.PI * 0.5; nD.add(netW);
        // Vertical bamboo slab-shuttering props (`বাঁশের সাটারিং খুটি`) under Floor 3 slab + Khulna safety notice board on tin fence (`haji_05`!)
        for (const propX of [-4.2, -2.6, 0.4, 2.2]) {
          cylinder(nG, 0.042, 0.048, flH - 0.30, [propX, flH * 2.5 + 0.15, cd * 0.34], hmBambooDarkMat, 5);
        }
        addSignBox(dynamicG, bank, {
          title: '⚠ সতর্কতা · নির্মাণ কাজ চলছে',
          subtitle: 'সাবধানে চলাচল করুন · হেলমেট ছাড়া প্রবেশ নিষেধ',
          bg: '#facc15', fg: '#18181b', accent: '#b91c1c', width: 380, height: 150, align: 'center',
        }, [8.4, 1.38, -341.68], scAng, 1.55, 0.74);
        // Hanging warm tungsten construction work bulbs + PointLight under floor 2 & 3 slabs!
        for (const [bxL, byL, bzL] of [[-1.5, flH * 1.92, cd * 0.36], [2.4, flH * 2.92, cd * 0.36]]) {
          cylinder(nD, 0.008, 0.008, 0.42, [bxL, byL + 0.21, bzL], hmCableMat, 4);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), bank.lampGlow);
          bulb.position.set(bxL, byL, bzL); nD.add(bulb);
        }
        // Emissive hanging bulbs illuminate the slab without dynamic PointLight shader recompiles
        // Yellow Steel Concrete Mixer (`ঢালাই মেশিন`), 2 Blue 200L Plastic Water Drums & Rebar Bundle in NE construction forecourt (`haji_05`!)
        const mixYellowMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.54, metalness: 0.32 });
        const drumBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.08 });
        box(nG, [1.15, 0.12, 0.78], [-4.4, 0.42, cd * 0.5 + 1.35], ironFenceMat);
        for (const wxM of [-4.85, -3.95]) {
          const wh = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 12), hmCableMat);
          wh.position.set(wxM, 0.26, cd * 0.5 + 1.35); wh.rotation.y = Math.PI * 0.5; nG.add(wh);
        }
        const mixDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 0.82, 10), mixYellowMat);
        mixDrum.position.set(-4.4, 0.98, cd * 0.5 + 1.35); mixDrum.rotation.z = 0.48; nG.add(mixDrum);
        for (const dxB of [-2.4, -1.65]) {
          cylinder(nG, 0.28, 0.28, 0.88, [dxB, 0.60, cd * 0.5 + 1.42], drumBlueMat, 12);
          cylinder(nG, 0.29, 0.29, 0.06, [dxB, 0.82, cd * 0.5 + 1.42], bank.crispWhite, 12);
        }
        for (let rb = 0; rb < 6; rb++) {
          cylinder(nG, 0.018, 0.018, 3.6, [1.8, 0.24 + (rb % 2) * 0.04, cd * 0.5 + 1.25 + rb * 0.045], ironFenceMat, 5).rotation.z = Math.PI * 0.5;
        }
      }
      addOBB(nex, nez, cw + 0.5, cd + 0.5, neRot, nFloors * flH + 1.0);

      // Corrugated Galvanized Tin Construction Hoarding Fence with Khulna Tuition Posters (`step_55.png` & `step_47.png`!)
      const addTinFence = (x0, z0, x1, z1) => {
        const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz), mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        const fGeo = new THREE.BoxGeometry(0.14, 2.08, len);
        const uv = fGeo.attributes.uv;
        const rep = Math.max(1, len / 4.4);
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep);
        const fM = new THREE.Mesh(fGeo, hmTinFenceMat);
        fM.position.set(mx, 1.04, mz); fM.rotation.y = yaw; fM.castShadow = true; fM.receiveShadow = true;
        dynamicG.add(fM);
        addWallBaseAOStrip(dynamicG, len, 0.44, [mx, 0.16, mz], yaw + Math.PI * 0.5);
        for (let i = 0; i <= Math.ceil(len / 3.2); i++) {
          const t = i / Math.max(1, Math.ceil(len / 3.2));
          addRotBox(staticG, [0.26, 2.24, 0.26], [x0 + dx * t, 1.12, z0 + dz * t], hmRawConcreteMat, yaw);
        }
        addOBB(mx, mz, 0.32, len, yaw, 2.3);
      };
      addTinFence(6.4, -342.4, 29.8, -335.4);   // Along S Central Rd East North side (`step_55.png`!)
      addTinFence(6.4, -342.4, 6.2, -361.5);    // Along Haji Mohasin Rd North East side (`step_47.png`!)
      // Twin Bright Yellow `স্বপ্ন · ৪৭/-` & `ডিম অফার` Cloth Banners strung above NE Tin Fence (`step_55.png`!)
      const neB1 = addSignBox(dynamicG, bank, {
        title: 'স্বপ্ন · ৪৭/- চিনি ও চাল', subtitle: 'তাজা বাজার · সাউথ সেন্ট্রাল রোড',
        bg: '#facc15', fg: '#7f1d1d', accent: '#0f172a', width: 380, height: 140, align: 'center',
      }, [10.6, 3.65, -341.0], scAng, 2.85, 0.92);
      const neB2 = addSignBox(dynamicG, bank, {
        title: 'স্বপ্ন · ডিম ও তেল অফার', subtitle: 'খুলনা সাউথ সেন্ট্রাল আউটলেট',
        bg: '#fde047', fg: '#0f172a', accent: '#b91c1c', width: 380, height: 140, align: 'center',
      }, [14.2, 3.62, -339.9], scAng, 2.85, 0.92);
      if (neB1) swayingBanners.push({ mesh: neB1, baseRx: 0, phase: 0.6 });
      if (neB2) swayingBanners.push({ mesh: neB2, baseRx: 0, phase: 2.0 });

      // Red Brick Stack + Conical Sylhet River-Sand Mound + Stacked Cement Bags neatly beside NE fence (`step_47.png`!)
      box(staticG, [1.45, 0.62, 1.15], [7.3, 0.44, -346.5], porticoBrickMat);
      const sandCone = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.78, 12), hmSandMat);
      sandCone.position.set(8.2, 0.54, -349.0);
      sandCone.castShadow = true; sandCone.receiveShadow = true;
      staticG.add(sandCone);
      for (let cb = 0; cb < 6; cb++) {
        box(staticG, [0.72, 0.16, 0.46], [7.25 + (cb % 2) * 0.08, 0.24 + Math.floor(cb / 2) * 0.17, -344.8 - (cb % 2) * 0.52], hmCementBagMat);
      }
      // `সোনার বাংলা শিশু বিদ্যা নিকেতন` 3-Story School Building immediately North along Haji Mohasin Rd (`step_47.png`!)
      buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
        cx: 12.6, cz: -367.5, rotY: -Math.PI * 0.5, w: 12.6, d: 9.2, floors: 3,
        wallMat: bank.crispWhite, accentMat: bank.acpRed, seed: 863,
        customBuild: addCommercialSideAndBackDetail,
        bays: [
          { kind: 'glass', interiorKind: 'dept_store', title: 'সোনার বাংলা শিশু বিদ্যা নিকেতন', sub: '৮, হাজী মহসিন রোড · খুলনা', bg: '#991b1b' },
          { kind: 'shutter', title: 'পরিবর্তন-খুলনা · অফিস', sub: 'HAJI MOHASIN ROAD', bg: '#1e3a8a' },
        ],
      });

      // REAL 1:1 4-Story Vibrant Sky-Blue & Coral-Red Balcony Apartment immediately East of NE Under-Construction Tower (`04_ne_under_const.jpg` right!)
      {
        const bxN = 29.8, bzN = -343.8;
        const nbG = new THREE.Group(); nbG.position.set(bxN, 0, bzN); nbG.rotation.y = neRot; staticG.add(nbG);
        const nbD = new THREE.Group(); nbD.position.set(bxN, 0, bzN); nbD.rotation.y = neRot; dynamicG.add(nbD);
        const nbW = 10.2, nbD_ = 8.6, nbH = 13.4;
        box(nbG, [nbW, nbH, nbD_], [0, nbH * 0.5, 0], hmNeSkyBlueMat);
        // Crisp white parapet coping band & cornice trim
        box(nbG, [nbW + 0.36, 0.24, nbD_ + 0.42], [0, nbH + 0.10, 0], bank.modernWhite);
        for (let fl = 1; fl < 4; fl++) {
          const fy = 1.65 + fl * 3.15;
          box(nbG, [nbW + 0.32, 0.28, nbD_ + 0.38], [0, fy + 1.46, 0], hmNeCoralRedMat);
          for (const wx of [-2.8, 2.8]) {
            addFramedBlueWindow(nbG, wx, fy, nbD_ * 0.5 + 0.08, 2.05, 1.38, 0);
          }
          // Signature bright coral-red projecting center balcony with recessed wooden balcony door & warm soffit!
          box(nbG, [2.75, 0.96, 0.92], [0, fy - 0.36, nbD_ * 0.5 + 0.46], hmNeCoralRedMat);
          box(nbG, [1.18, 2.04, 0.10], [0, fy + 0.14, nbD_ * 0.5 + 0.03], teakWoodMat, { castShadow: false });
          box(nbG, [0.96, 1.78, 0.06], [0, fy + 0.18, nbD_ * 0.5 + 0.06], fl === 2 ? hmBlueGlassLitMat : hmBlueGlassMat, { castShadow: false });
          addBalconyRailing(nbG, 0, fy - 0.88, nbD_ * 0.5 + 0.52, 2.75, 0.92, 0);
          addFramedBlueWindow(nbG, -nbW * 0.5 - 0.08, fy, 0, 2.15, 1.38, -Math.PI * 0.5);
          if (fl === 2 || fl === 3) addSplitAcUnit(nbD, bank, [3.65, fy - 0.24, nbD_ * 0.5 + 0.28], 0);
        }
        addDownspout(nbG, nbW * 0.5 + 0.08, nbD_ * 0.5 + 0.08, nbH - 0.2);
        addRooftopDetail(nbG, nbH, nbW, nbD_, 1);
        addOBB(bxN, bzN, nbW + 0.4, nbD_ + 0.5, neRot, nbH + 1.0);
      }

      // 2nd Colorful Red-Blue Umbrella Street Cart on South Central Rd East North curb (`05_se_east_altapole.jpg`!)
      {
        const u2x = 27.6, u2z = -333.2;
        const u2G = new THREE.Group(); u2G.position.set(u2x, 0, u2z); u2G.rotation.y = scAng; staticG.add(u2G);
        box(u2G, [1.45, 0.12, 0.92], [0, 0.68, 0], teakWoodMat);
        for (const wz of [-0.48, 0.48]) {
          const wh = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 6, 12), hmCableMat);
          wh.position.set(0, 0.32, wz); u2G.add(wh);
        }
        cylinder(u2G, 0.030, 0.030, 2.30, [0, 1.52, 0], bank.stainlessChrome, 6);
        const umb2 = new THREE.Mesh(new THREE.ConeGeometry(1.16, 0.44, 8), bank.acpBlue);
        umb2.position.set(0, 2.66, 0); u2G.add(umb2);
        const umb2T = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.16, 8), bank.acpRed);
        umb2T.position.set(0, 2.48, 0); u2G.add(umb2T);
        addCircle(u2x, u2z, 0.85, 2.8);
      }
    }

    // --------------------------------------------------------------------------
    // 5.4 SE CORNER (`step_45_shot_1_east_int_east.png`, `step_51_shot_1_sv_south.png`):
    //     1-Story Weathered Tin-Roof Shop (`15 S Central Rd`) with Blue-White Ceramic Tile Base
    //     + `শ্রীশ্রী রাধামাধব মন্দির` Red-Lettered Boundary Wall down Haji Mohasin Rd East
    //     + 2-Story Warm Ochre Heritage House with Terracotta Wooden Louvered Shutters (`খড়খড়ি`)
    //     + 6-Story Coral-Orange & Blue-Glass Apartment Tower East + Red-Blue Umbrella Vending Cart!
    // --------------------------------------------------------------------------
    {
      // Corner 1-Story Tin-Roof Structure with Blue-White Tile Dado & High Barred Window (`step_45_shot_1.png`!)
      const sxC = 10.6, szC = -324.2, sRot = Math.PI + scAng;
      const seG = new THREE.Group(); seG.position.set(sxC, 0, szC); seG.rotation.y = sRot; staticG.add(seG);
      const seD = new THREE.Group(); seD.position.set(sxC, 0, szC); seD.rotation.y = sRot; dynamicG.add(seD);
      box(seG, [6.6, 3.15, 5.2], [0, 1.58, 0], colonialCreamMat);
      // Signature decorative blue-white tile band along lower base (`step_45_shot_1.png`)
      box(seG, [6.72, 0.36, 5.32], [0, 0.22, 0], bank.acpBlue);
      box(seG, [6.75, 0.08, 5.35], [0, 0.42, 0], bank.crispWhite);
      // High horizontal sky-reflective louvered security transom window with concrete chhajja & steel bars facing S Central Rd (`haji_03`!)
      box(seG, [3.38, 0.10, 0.34], [0.2, 2.79, 2.66], hmRawConcreteMat);
      box(seG, [3.32, 0.08, 0.22], [0.2, 1.98, 2.62], bank.modernWhite);
      box(seG, [3.24, 0.76, 0.14], [0.2, 2.38, 2.58], hmFrameAlumMat);
      box(seG, [3.10, 0.64, 0.08], [0.2, 2.38, 2.62], hmBlueGlassMat, { castShadow: false });
      box(seG, [3.16, 0.032, 0.04], [0.2, 2.38, 2.67], ironFenceMat);
      for (let gx = -1.3; gx <= 1.7; gx += 0.24) {
        box(seG, [0.030, 0.70, 0.04], [gx, 2.38, 2.67], ironFenceMat);
      }
      // Authentic SE corner rolling shop shutter + clean secular Khulna stationery signboard + Khulna coaching posters
      const seSh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.25, 2.45), hmGreyShutterMat);
      seSh.position.set(3.32, 1.48, 0.35); seSh.castShadow = true; seSh.receiveShadow = true; seD.add(seSh);
      addSignBox(seD, bank, {
        title: 'সাউথ সেন্ট্রাল স্টেশনারী ও গিফট শপ', subtitle: 'বই, খাতা ও দৈনন্দিন সামগ্রী · ১৫ সাউথ সেন্ট্রাল রোড',
        bg: '#1e3a5f', fg: '#ffffff', accent: '#fde047', width: 440, height: 108, align: 'center',
      }, [3.38, 2.86, 0.35], Math.PI * 0.5, 3.45, 0.56);
      const sePoster = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.45), hmTinFenceMat);
      sePoster.position.set(-0.2, 1.25, 2.64); seD.add(sePoster);
      addWarmLightSpill(seD, 4.35, 0.165, 0.35, 2.4, 3.8, 0, 0.10, 0.44);
      // Snug concrete cornice fascia & pitched corrugated galvanized tin roof (eliminates razor-thin edge strip near SE pole in `haji_03`!)
      box(seG, [6.76, 0.22, 5.36], [0, 3.16, 0], hmRawConcreteMat);
      const tinRoofSE = box(seG, [6.70, 0.10, 5.30], [0, 3.32, 0], bank.corrugatedTin, { uvScale: 1.8 });
      tinRoofSE.rotation.x = 0.08;
      addWallBaseAOStrip(seD, 6.8, 0.42, [0, 0.16, 2.68], 0);
      addWallBaseAOStrip(seD, 5.4, 0.42, [3.38, 0.16, 0], Math.PI * 0.5);
      addOBB(sxC, szC, 6.8, 5.4, sRot, 3.8);

      // `শ্রীশ্রী রাধামাধব মন্দির · সাউথ সেন্ট্রাল রোড, খুলনা` Red-Lettered Masonry Compound Wall + Temple Shikhar Arch + Brass Kalash + Ribbed Gazi Water Tanks!
      box(staticG, [0.34, 2.45, 20.4], [6.6, 1.22, -313.8], colonialCreamMat);
      box(staticG, [0.44, 0.12, 20.6], [6.6, 2.48, -313.8], jncTerracottaMat);
      // 1-story temple porch slab + Ornate Ochre-Terracotta Temple Shikhar Spire, Brass Kalash Finial & Fluttering Saffron Temple Flag (`haji_03`, `haji_06`!)
      box(staticG, [4.6, 2.65, 12.5], [9.1, 1.32, -313.8], colonialCreamMat);
      box(staticG, [2.6, 1.45, 2.6], [8.5, 3.35, -318.2], hmOchreHeritageMat);
      box(staticG, [2.85, 0.18, 2.85], [8.5, 4.12, -318.2], jncTerracottaMat);
      const shikhar = new THREE.Mesh(new THREE.ConeGeometry(1.48, 2.35, 4), hmOchreHeritageMat);
      shikhar.position.set(8.5, 5.36, -318.2);
      shikhar.rotation.y = Math.PI * 0.25;
      staticG.add(shikhar);
      cylinder(staticG, 0.20, 0.08, 0.28, [8.5, 6.62, -318.2], bank.brass, 10);
      const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), bank.brass);
      kalash.position.set(8.5, 6.84, -318.2);
      staticG.add(kalash);
      cylinder(staticG, 0.02, 0.03, 1.25, [8.5, 7.45, -318.2], bank.brass, 6);
      {
        const flagMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.62, side: THREE.DoubleSide });
        const fShape = new THREE.Shape();
        fShape.moveTo(0, 0); fShape.lineTo(0, -0.46); fShape.lineTo(0.95, -0.23); fShape.closePath();
        const tFlag = new THREE.Mesh(new THREE.ShapeGeometry(fShape), flagMat);
        tFlag.position.set(8.5, 7.98, -318.2);
        dynamicG.add(tFlag);
        swayingBanners.push({ mesh: tFlag, baseRx: 0, phase: 1.4 });
      }
      // Twin ribbed black Gazi rooftop water tanks with white brand bands, raised lids & PVC plumbing pipes!
      for (const [txW, tzW, rW, hW] of [[8.6, -312.6, 0.62, 1.24], [8.8, -315.2, 0.52, 1.06]]) {
        box(staticG, [rW * 2.2, 0.22, rW * 2.2], [txW, 2.76, tzW], porticoBrickMat);
        cylinder(staticG, rW, rW * 1.03, hW, [txW, 2.87 + hW * 0.5, tzW], bank.waterTank, 12);
        cylinder(staticG, rW * 1.035, rW * 1.035, 0.13, [txW, 2.95 + hW * 0.55, tzW], bank.crispWhite, 12);
        cylinder(staticG, rW * 0.36, rW * 0.40, 0.14, [txW, 2.92 + hW, tzW], bank.waterTank, 10);
        cylinder(staticG, 0.028, 0.028, 1.4, [txW - rW - 0.06, 2.75, tzW], hmPvcPipeMat, 6);
      }
      const radhaSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 2.32), hmRadhaWallMat);
      radhaSignPlane.position.set(6.41, 1.24, -315.4);
      radhaSignPlane.rotation.y = -Math.PI * 0.5;
      dynamicG.add(radhaSignPlane);
      addWallBaseAOStrip(dynamicG, 20.2, 0.42, [6.36, 0.16, -313.8], -Math.PI * 0.5);
      addOBB(6.6, -313.8, 0.42, 20.6, 0, 2.6);

      // HERO 9-STORY LIGHT-BLUE & BRIGHT SKY-GLASS TOWER directly behind `শ্রীশ্রী রাধামাধব মন্দির` & 2F Ochre House (`02_sw_building.jpg` left hero landmark!!)
      {
        const t9x = 14.2, t9z = -307.6;
        const t9G = new THREE.Group(); t9G.position.set(t9x, 0, t9z); t9G.rotation.y = -Math.PI * 0.5; staticG.add(t9G);
        const t9D = new THREE.Group(); t9D.position.set(t9x, 0, t9z); t9D.rotation.y = -Math.PI * 0.5; dynamicG.add(t9D);
        const t9W = 11.4, t9D_ = 10.6, t9H = 28.4;
        box(t9G, [t9W, t9H, t9D_], [0, t9H * 0.5, 0], hmSkyTowerMat);
        for (let fl = 1; fl < 9; fl++) {
          const fy = 1.65 + fl * 3.10;
          box(t9G, [t9W + 0.34, 0.24, t9D_ + 0.40], [0, fy + 1.44, 0], bank.modernWhite);
          for (const wx of [-3.4, 0.0, 3.4]) {
            addFramedBlueWindow(t9G, wx, fy, t9D_ * 0.5 + 0.08, 2.05, 1.54, 0);
            addFramedBlueWindow(t9G, wx, fy, -t9D_ * 0.5 - 0.08, 2.05, 1.54, Math.PI);
          }
          // Projecting front & corner balconies facing Haji Mohasin Rd South (`02_sw_building.jpg`!)
          addBalconyRailing(t9G, 0.0, fy - 0.92, t9D_ * 0.5 + 0.56, 2.95, 0.92, 0);
          for (const wz of [-2.4, 2.4]) {
            addFramedBlueWindow(t9G, t9W * 0.5 + 0.08, fy, wz, 2.15, 1.54, Math.PI * 0.5);
            addFramedBlueWindow(t9G, -t9W * 0.5 - 0.08, fy, wz, 2.15, 1.54, -Math.PI * 0.5);
          }
          if (fl % 2 === 0) {
            addBalconyRailing(t9G, t9W * 0.5 + 0.48, fy - 0.92, 0.0, 3.1, 0.85, Math.PI * 0.5);
          }
          if (fl === 3 || fl === 5 || fl === 7) {
            addSplitAcUnit(t9D, bank, [2.1, fy - 0.22, t9D_ * 0.5 + 0.28], 0);
            addSplitAcUnit(t9D, bank, [t9W * 0.5 + 0.26, fy - 0.22, 3.6], Math.PI * 0.5);
          }
        }
        addDownspout(t9G, t9W * 0.5 + 0.18, t9D_ * 0.5 + 0.18, t9H - 0.4);
        addRooftopDetail(t9G, t9H, t9W, t9D_, -1);
        addOBB(t9x, t9z, t9W + 0.4, t9D_ + 0.5, -Math.PI * 0.5, t9H + 1.0);
      }

      // 2-Story Warm-Ochre Weathered Heritage House with Tall Terracotta Wooden Louvered Shutters (`খড়খড়ি জানালা` — `step_45_shot_1.png`!)
      const hxS = 16.4, hzS = -317.8;
      const hG = new THREE.Group(); hG.position.set(hxS, 0, hzS); hG.rotation.y = sRot; staticG.add(hG);
      box(hG, [10.4, 7.6, 7.6], [0, 3.8, 0], hmOchreHeritageMat);
      box(hG, [10.8, 0.26, 8.0], [0, 3.85, 0], hmRawConcreteMat);
      box(hG, [10.8, 0.48, 8.0], [0, 7.75, 0], hmRawConcreteMat);
      // Tall terracotta wooden louvered shutters (`খড়খড়ি`) with cream architrave moldings, vertical center stiles, brass handles & concrete chhajja sunshades (`haji_03`, `haji_06`!)
      for (const wx of [-3.2, -0.4, 2.8]) {
        box(hG, [1.74, 0.14, 0.54], [wx, 6.74, 4.02], hmRawConcreteMat);
        box(hG, [1.56, 2.28, 0.10], [wx, 5.55, 3.79], colonialCreamMat);
        box(hG, [1.62, 0.10, 0.28], [wx, 4.40, 3.90], hmRawConcreteMat);
        box(hG, [1.35, 2.15, 0.14], [wx, 5.55, 3.82], jncTerracottaMat);
        box(hG, [0.06, 2.16, 0.17], [wx, 5.55, 3.85], teakWoodMat);
        box(hG, [0.04, 0.18, 0.06], [wx - 0.07, 5.45, 3.94], bank.brass);
        for (let sl = -0.88; sl <= 0.88; sl += 0.18) {
          box(hG, [1.18, 0.04, 0.18], [wx, 5.55 + sl, 3.84], teakWoodMat);
        }
      }
      for (const wz of [-1.6, 1.6]) {
        box(hG, [0.54, 0.14, 1.64], [5.42, 6.74, wz], hmRawConcreteMat);
        box(hG, [0.10, 2.20, 1.44], [5.19, 5.55, wz], colonialCreamMat);
        box(hG, [0.28, 0.10, 1.50], [5.30, 4.46, wz], hmRawConcreteMat);
        box(hG, [0.14, 2.05, 1.25], [5.22, 5.55, wz], jncTerracottaMat);
        box(hG, [0.17, 2.06, 0.06], [5.25, 5.55, wz], teakWoodMat);
        box(hG, [0.06, 0.18, 0.04], [5.34, 5.45, wz + 0.07], bank.brass);
        for (let sl = -0.82; sl <= 0.82; sl += 0.18) {
          box(hG, [0.18, 0.04, 1.10], [5.24, 5.55 + sl, wz], teakWoodMat);
        }
      }
      addDownspout(hG, 5.26, 3.86, 7.5);
      addOBB(hxS, hzS, 10.6, 7.8, sRot, 8.2);

      // 6-Story Vibrant Coral-Orange & Sky-Blue-Glass Modern Apartment Building down South Central Rd East (`step_45_shot_1.png`!)
      const cxA = 30.2, czA = -315.6;
      const cG = new THREE.Group(); cG.position.set(cxA, 0, czA); cG.rotation.y = sRot; staticG.add(cG);
      const cD_ = new THREE.Group(); cD_.position.set(cxA, 0, czA); cD_.rotation.y = sRot; dynamicG.add(cD_);
      const cW = 13.8, cD = 9.4, cH = 19.6;
      box(cG, [cW, cH, cD], [0, cH * 0.5, 0], hmCoralMat);
      for (let fl = 0; fl < 6; fl++) {
        const fy = 1.65 + fl * 3.15;
        box(cG, [cW + 0.35, 0.26, cD + 0.42], [0, fy + 1.48, 0], bank.modernWhite);
        if (fl > 0) {
          for (const wx of [-4.2, 0.0, 4.2]) {
            addFramedBlueWindow(cG, wx, fy, cD * 0.5 + 0.08, 2.25, 1.42, 0);
          }
          addBalconyRailing(cG, 0.0, fy - 0.92, cD * 0.5 + 0.58, 2.85, 0.94, 0);
          addFramedBlueWindow(cG, -cW * 0.5 - 0.08, fy, 0.0, 2.35, 1.42, -Math.PI * 0.5);
          if (fl === 2 || fl === 4) {
            addSplitAcUnit(cD_, bank, [2.15, fy - 0.22, cD * 0.5 + 0.28], 0);
            addSplitAcUnit(cD_, bank, [-cW * 0.5 - 0.24, fy - 0.22, 2.4], -Math.PI * 0.5);
          }
        }
      }
      addDownspout(cG, -cW * 0.5 - 0.20, cD * 0.5 + 0.16, cH - 0.4);
      addRooftopDetail(cG, cH, cW, cD, -1);
      addOBB(cxA, czA, cW + 0.4, cD + 0.5, sRot, cH + 1.0);

      // SE South Central East umbrella produce cart (`19.6, -326.8`) is now a real 3D `bangladeshi_cargo_van.glb` loaded in section 6c!
    }
  }

  // 5a-East. Fill South-Side Corridor between SW Tower & Shwapno (`তাহমিদ পোলট্রি ও সাজ কসমেটিক্স` — `step_8.png` & `06_choco_park_west.jpg`!)
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -41.5, cz: -334.4, rotY: Math.PI - 0.275, w: 18.2, d: 9.6, floors: 4,
    wallMat: colonialCreamMat, accentMat: bank.acpRed, seed: 814,
    customBuild: addCommercialSideAndBackDetail,
    bays: [
      { kind: 'glass', interiorKind: 'dept_store', title: 'সাজ কসমেটিক্স ও লেডিস কর্নার', sub: 'SAJ COSMETICS · SOUTH CENTRAL ROAD', bg: '#9d174d' },
      { kind: 'glass', interiorKind: 'pharm', title: 'পিবিআই খুলনা সংলগ্ন মেডিকেল ও স্টোর', sub: 'SOUTH CENTRAL ROAD · KHULNA', bg: '#065f46', emblem: 'medcross' },
    ],
  });

  // 5a. Flagship "স্বপ্ন সুপার শপ (SHWAPNO SUPERSTORE)" on South Central Rd South (-62.0, -340.5) using our 1K WebP!
  buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
    cx: -62.0, cz: -340.5, rotY: Math.PI - 0.275, w: 19.5, d: 10.2, floors: 4,
    wallMat: bank.modernWhite, accentMat: bank.acpRed, seed: 815,
    customBuild: (g, dg, dims) => {
      addCommercialSideAndBackDetail(g, dg, dims);
      const shMural = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.48), shwapnoStoreMat);
      shMural.position.set(-4.5, 1.52, dims.frontZ - 1.28);
      dg.add(shMural);
    },
    bays: [
      { kind: 'glass', interiorKind: 'dept_store', title: 'স্বপ্ন সুপার শপ · SHWAPNO SUPERSTORE', sub: 'SOUTH CENTRAL ROAD · FRESH GROCERY & DAILY NEEDS', bg: '#b91c1c' },
      { kind: 'glass', interiorKind: 'atm', title: 'নাবিলস প্লেস ও ডাচ-বাংলা এটিএম বুথ', sub: '24H FAST TRACK · SOUTH CENTRAL RD', bg: '#14532d', emblem: 'dbbl' },
    ],
    upperSign: { title: 'SHWAPNO · স্বপ্ন সাউথ সেন্ট্রাল আউটলেট', sub: 'খুলনা সদর · তাজা শাকসবজি, মাছ-মাংস ও গ্রোসারি', bg: '#991b1b', accent: '#fde047' },
  });

  // 5b. REAL 1:1 STREET VIEW SOUTH CENTRAL RD WEST CORRIDOR (`06_choco_park_west.jpg`, `07_choice_cosmetics_t_jnc.jpg`, `08_approach_pioneer.jpg`)!
  {
    const scWestAng = -0.275;
    const rustShutterMat = makePbrShutterMat('#683b2e', '#402018', 11, 0.52, 0.34);
    const goldShutterMat = makePbrShutterMat('#bfa065', '#876937', 12, 0.48, 0.32);
    const redShutterMat = makePbrShutterMat('#a82424', '#721818', 13, 0.46, 0.34);
    const blueShutterMat = makePbrShutterMat('#234db8', '#19357e', 14, 0.46, 0.34);
    const tealShutterMat = makePbrShutterMat('#146d66', '#0e4f4a', 15, 0.46, 0.34);
    const makeBacklitFasciaMat = (kind) => {
      const fTex = makeCustomShopFasciaTex(kind);
      const fMat = new THREE.MeshPhysicalMaterial({
        map: fTex, emissive: 0xfff7e6, emissiveMap: fTex, emissiveIntensity: 0.08,
        roughness: 0.24, metalness: 0.06, clearcoat: 0.72, clearcoatRoughness: 0.18,
      });
      bank.emissiveList.push({ mat: fMat, day: 0.08, night: 1.30 });
      return fMat;
    };
    const chocoFasciaMat = makeBacklitFasciaMat('choco');
    const starWorldFasciaMat = makeBacklitFasciaMat('starworld');
    const sofolFasciaMat = makeBacklitFasciaMat('sofol');
    // Photoreal 1K DSLR Cosmetics, Perfume & Handbag Boutique Mural (`cosmetics_boutique_display.webp`) for Star World, Choice Cosmetics & Royal Charmy!
    const cosmeticsDisplayMat = makeBacklitMuralMat('./assets/commerce_college/textures/cosmetics_boutique_display.webp', 0.26, 0.92);
    const rawConcCorridorTex = makeWeatheredFacadePlasterTex('#8d9296', 7721, { streak: 0.30, formwork: true });
    const rawConcCorridorMat = new THREE.MeshStandardMaterial({ map: rawConcCorridorTex, roughness: 0.90, metalness: 0.02 });
    attachDerivedPBRMaps(rawConcCorridorMat, rawConcCorridorTex, { strength: 1.7, roughBase: 0.90, normalScale: 0.52 });
    applyKhulnaWallWeatheringShader(rawConcCorridorMat);
    rawConcCorridorMat.userData._origNormalMap = rawConcCorridorMat.normalMap;
    rawConcCorridorMat.userData._origRoughnessMap = rawConcCorridorMat.roughnessMap;
    bank.pbrMats.push(rawConcCorridorMat);
    const soilHeapTex = makeKhoaRubbleTex();
    const soilHeapMat = new THREE.MeshStandardMaterial({ map: soilHeapTex, roughness: 0.96, metalness: 0.0 });
    attachDerivedPBRMaps(soilHeapMat, soilHeapTex, { strength: 2.6, roughBase: 0.96, normalScale: 0.90 });
    soilHeapMat.userData._origNormalMap = soilHeapMat.normalMap;
    soilHeapMat.userData._origRoughnessMap = soilHeapMat.roughnessMap;
    bank.pbrMats.push(soilHeapMat);
    const brickBatMat = new THREE.MeshStandardMaterial({ color: 0x963b2a, roughness: 0.94, metalness: 0.0 });
    const cementSackTex = makeCementSackTex();
    const whiteSackMat = new THREE.MeshStandardMaterial({ map: cementSackTex, roughness: 0.90, metalness: 0.02 });
    attachDerivedPBRMaps(whiteSackMat, cementSackTex, { strength: 1.6, roughBase: 0.90, normalScale: 0.50 });
    whiteSackMat.userData._origNormalMap = whiteSackMat.normalMap;
    whiteSackMat.userData._origRoughnessMap = whiteSackMat.roughnessMap;
    bank.pbrMats.push(whiteSackMat);
    const plotPosterTex = makePosterTinFenceTex();
    const plotPosterMat = new THREE.MeshStandardMaterial({ map: plotPosterTex, roughness: 0.64, metalness: 0.24 });
    attachDerivedPBRMaps(plotPosterMat, plotPosterTex, { strength: 1.7, roughBase: 0.64, normalScale: 0.50 });
    plotPosterMat.userData._origNormalMap = plotPosterMat.normalMap;
    plotPosterMat.userData._origRoughnessMap = plotPosterMat.roughnessMap;
    bank.pbrMats.push(plotPosterMat);
    const darkCableMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.74 });

    // (A) 85 & 13 S Central Rd NORTH SIDE (`Choco Park` + `Star World The Brand Shop` — `06_choco_park_west.jpg` & `07_choice_cosmetics_t_jnc.jpg`!)
    {
      const cx = -57.5, cz = -370.2, rot = scWestAng;
      const gS = new THREE.Group(); gS.position.set(cx, 0, cz); gS.rotation.y = rot; staticG.add(gS);
      const gD = new THREE.Group(); gD.position.set(cx, 0, cz); gD.rotation.y = rot; dynamicG.add(gD);
      const w = 21.6, d = 9.6, hd = d * 0.5;

      // Ground-floor continuous commercial body + recessed 3-story weathered dark-grey concrete residential terrace behind Star World (`07_choice_cosmetics_t_jnc.jpg`!)
      box(gS, [w, 3.85, d], [0, 1.92, 0], colonialCreamMat);
      box(gS, [11.6, 10.6, 8.8], [-5.0, 5.3, -0.35], rawConcCorridorMat);
      for (const fyB of [3.95, 7.25, 10.65]) {
        box(gS, [12.0, 0.24, 9.2], [-5.0, fyB, -0.35], bank.modernWhite);
      }
      for (const fyW of [5.55, 8.85]) {
        for (const wx of [-8.8, -5.0, -1.2]) {
          addLocalGrilledWindow(gS, wx, fyW, 4.10, 2.05, 1.42, 0, fyW > 7);
          box(gS, [2.35, 0.14, 0.45], [wx, fyW + 0.80, 4.25], rawConcCorridorMat);
        }
        // East gable side windows + concrete chhajjas above Choco Park (eliminates blank concrete wall in `haji_07`!)
        for (const ez of [-2.2, 1.6]) {
          addLocalGrilledWindow(gS, 0.82, fyW, ez, 1.95, 1.38, Math.PI * 0.5, fyW > 7);
          box(gS, [0.42, 0.13, 2.25], [0.96, fyW + 0.78, ez], rawConcCorridorMat);
        }
      }
      addSplitAcUnit(gD, bank, [0.98, 4.75, -0.3], Math.PI * 0.5);
      cylinder(gS, 0.65, 0.68, 1.35, [-6.5, 11.45, -1.2], bank.waterTank, 10);
      addWarmLightSpill(gD, -5.4, 0.16, hd + 1.55, 9.2, 3.2, 0, 0.14, 0.55);
      addShopBunting(gD, [-10.2, 2.90, hd + 0.45], [-0.8, 2.90, hd + 0.45], 0.22, 12);
      // East Half (`চকো পার্ক · Choco Park` — `haji_07`!): Open illuminated 1K photoreal chocolate/cake/gift boutique showcase + aluminum mullions + East corrugated rust shutter!
      const cpAwn = box(gS, [10.4, 0.08, 1.65], [5.4, 2.98, hd + 0.72], bank.corrugatedTin, { uvScale: 2.0 });
      cpAwn.rotation.x = 0.18;
      for (const px of [0.8, 5.4, 10.2]) cylinder(gS, 0.036, 0.04, 2.92, [px, 1.46, hd + 1.44], ironFenceMat, 6);
      // Open gleaming 1K Choco Park Confectionery & Cake Boutique glass storefront (`lx = 1.0..7.2`)
      const chocoDisplay = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 2.62), chocoParkDisplayMat);
      chocoDisplay.position.set(4.1, 1.48, hd + 0.04); gD.add(chocoDisplay);
      box(gD, [6.15, 2.64, 0.04], [4.1, 1.48, hd + 0.11], bank.glassClearTint, { castShadow: false });
      for (const mx of [1.05, 4.10, 7.15]) {
        box(gS, [0.065, 2.68, 0.16], [mx, 1.48, hd + 0.10], ironFenceMat);
      }
      box(gS, [6.20, 0.07, 0.18], [4.1, 2.82, hd + 0.10], ironFenceMat);
      box(gS, [6.20, 0.07, 0.18], [4.1, 0.18, hd + 0.10], ironFenceMat);
      box(gD, [4.6, 0.04, 0.06], [4.1, 2.88, hd + 0.65], bank.lampGlow, { castShadow: false });
      addWarmLightSpill(gD, 4.1, 0.16, hd + 1.55, 6.8, 3.0, 0, 0.15, 0.58);
      // East bay corrugated rust-brown rolling shutter with steel guide tracks & lock bar
      const shCpE = new THREE.Mesh(new THREE.BoxGeometry(2.86, 2.65, 0.12), rustShutterMat);
      shCpE.position.set(8.9, 1.48, hd + 0.02); shCpE.castShadow = true; shCpE.receiveShadow = true; gD.add(shCpE);
      box(gS, [2.90, 0.08, 0.15], [8.9, 0.22, hd + 0.06], ironFenceMat);
      box(gS, [0.16, 0.18, 0.08], [8.9, 0.40, hd + 0.10], bank.stainlessChrome);
      const chocoSign = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.32, 0.16), chocoFasciaMat);
      chocoSign.position.set(5.4, 3.82, hd + 0.16); chocoSign.castShadow = true; gD.add(chocoSign);
      // Iconic hanging crisp white `চকো পার্ক` sub-board & vibrant red `Kolo` banner (`06_choco_park_west.jpg`!)
      addSignBox(gD, bank, {
        title: 'চকো পার্ক', subtitle: 'CHOCO PARK · ৮৫ সাউথ সেন্ট্রাল',
        bg: '#f8fafc', fg: '#18181b', accent: '#b91c1c', width: 280, height: 112, align: 'center',
      }, [7.6, 2.48, hd + 1.46], 0, 2.35, 0.62);
      addSignBox(gD, bank, {
        title: 'Kolo · কোলো কসমেটিক্স', subtitle: 'চকোলেট · গিফট · ফ্যাশন',
        bg: '#dc2626', fg: '#ffffff', accent: '#fde047', width: 320, height: 110, align: 'center',
      }, [2.4, 2.52, hd + 1.46], 0, 3.15, 0.64);

      // West Half (`স্টার ওয়ার্ল্ড দ্যা ব্র্যান্ড শপ · STAR WORLD · 13 S Central Rd` — `07_choice_cosmetics_t_jnc.jpg`!)
      // Crisp white ceramic-tiled shop piers + bright illuminated display glass showcase!
      for (const pxT of [-10.4, -6.2, -0.6]) {
        box(gS, [0.68, 3.45, 0.42], [pxT, 1.72, hd + 0.06], bank.crispWhite);
      }
      const swDisplay = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 2.62), cosmeticsDisplayMat);
      swDisplay.position.set(-5.4, 1.50, hd + 0.04); gD.add(swDisplay);
      box(gS, [9.5, 2.65, 0.08], [-5.4, 1.50, hd + 0.12], bank.shopClearGlass, { castShadow: false });
      // Iconic bold Crimson-Red `স্টার ওয়ার্ল্ড দ্যা ব্র্যান্ড শপ · STAR WORLD` fascia (`07_choice_cosmetics_t_jnc.jpg`!)
      const swSign = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.24, 0.18), starWorldFasciaMat);
      swSign.position.set(-5.4, 3.42, hd + 0.22); swSign.castShadow = true; gD.add(swSign);
      // Split-AC compressor mounted visibly right above Star World's red signboard (`07_choice_cosmetics_t_jnc.jpg` upper right!)
      addSplitAcUnit(gD, bank, [-1.8, 4.48, hd + 0.28], 0);
      // Seamless Khulna interlocking brick-paver shopfront apron bridging `Choco Park` & `Star World` to roadside sidewalk (`haji_07`, `haji_09`!)
      box(gS, [w + 2.2, 0.16, 5.0], [0, 0.08, hd + 2.45], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(gS, [10.4, 0.07, 0.55], [-5.4, 0.195, hd + 0.26], bank.concrete, { castShadow: false });
      addWallBaseAOStrip(gD, w + 0.2, 0.44, [0, 0.16, hd + 0.10], 0);
      addOBB(cx, cz, w + 0.4, d + 0.5, rot, 11.0);
    }

    // (B) `Choice Cosmetics` & `Royal Charmy` immediately West of Fire Brigade Rd T-junction (`-92.0, -380.6` — `07_choice_cosmetics_t_jnc.jpg`!)
    {
      const cx = -92.0, cz = -380.6, rot = scWestAng;
      const gS = new THREE.Group(); gS.position.set(cx, 0, cz); gS.rotation.y = rot; staticG.add(gS);
      const gD = new THREE.Group(); gD.position.set(cx, 0, cz); gD.rotation.y = rot; dynamicG.add(gD);
      const w = 19.6, d = 9.6, hd = d * 0.5;
      box(gS, [w, 10.2, d], [0, 5.1, 0], rawConcCorridorMat);
      for (const fyB of [3.7, 6.9, 10.25]) box(gS, [w + 0.35, 0.24, d + 0.38], [0, fyB, 0], bank.modernWhite);
      for (const fyW of [5.25, 8.45]) {
        for (const wx of [-6.8, -2.2, 2.4, 6.8]) {
          addLocalGrilledWindow(gS, wx, fyW, hd + 0.04, 2.0, 1.38, 0, wx > 0);
        }
        // East side wall windows facing Fire Brigade Rd T-junction (`haji_09`!)
        for (const wz of [-2.2, 2.2]) {
          addLocalGrilledWindow(gS, w * 0.5 + 0.04, fyW, wz, 2.05, 1.38, Math.PI * 0.5, wz > 0);
        }
      }
      addSignBox(gD, bank, {
        title: 'CHOICE COSMETICS · ফায়ার ব্রিগেড মোড়', subtitle: 'চয়েজ কসমেটিক্স · সাউথ সেন্ট্রাল রোড',
        bg: '#be185d', fg: '#ffffff', accent: '#fde047', width: 460, height: 112, align: 'center',
      }, [w * 0.5 + 0.18, 3.45, 0.2], Math.PI * 0.5, 7.6, 1.02);
      // East Ground-Floor Illuminated Cosmetics Side Showcase + Teal Rolling Shutter + Tin Awning (eliminates blank grey East ground wall in `haji_09`!)
      const chEastMural = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 2.52), cosmeticsDisplayMat);
      chEastMural.position.set(w * 0.5 + 0.04, 1.48, 2.05);
      chEastMural.rotation.y = Math.PI * 0.5;
      gD.add(chEastMural);
      box(gD, [0.04, 2.54, 3.88], [w * 0.5 + 0.11, 1.48, 2.05], bank.glassClearTint, { castShadow: false });
      for (const ezM of [0.12, 2.05, 3.98]) {
        box(gS, [0.16, 2.60, 0.065], [w * 0.5 + 0.10, 1.48, ezM], ironFenceMat);
      }
      box(gS, [0.18, 0.07, 3.94], [w * 0.5 + 0.10, 2.78, 2.05], ironFenceMat);
      box(gS, [0.18, 0.07, 3.94], [w * 0.5 + 0.10, 0.20, 2.05], ironFenceMat);
      const chEastSh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.58, 3.15), tealShutterMat);
      chEastSh.position.set(w * 0.5 + 0.04, 1.48, -2.05); chEastSh.castShadow = true; chEastSh.receiveShadow = true; gD.add(chEastSh);
      box(gS, [0.22, 0.20, 3.28], [w * 0.5 + 0.09, 2.84, -2.05], bank.darkConcrete);
      box(gS, [0.15, 0.08, 3.18], [w * 0.5 + 0.07, 0.22, -2.05], ironFenceMat);
      const chEastAwn = box(gS, [1.15, 0.07, 7.8], [w * 0.5 + 0.56, 2.94, 0.2], bank.corrugatedTin, { uvScale: 1.6 });
      chEastAwn.rotation.z = -0.18;
      addWarmLightSpill(gD, w * 0.5 + 1.25, 0.16, 2.05, 2.8, 4.4, 0, 0.12, 0.50);
      addWallBaseAOStrip(gD, d + 0.2, 0.44, [w * 0.5 + 0.10, 0.16, 0], Math.PI * 0.5);
      // Vibrant Magenta-Red `CHOICE COSMETICS · চয়েজ কসমেটিক্স` East corner bay facing Fire Brigade Rd T-junction!
      const chMural = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.55), cosmeticsDisplayMat);
      chMural.position.set(4.8, 1.48, hd + 0.04); gD.add(chMural);
      box(gS, [8.3, 2.58, 0.08], [4.8, 1.48, hd + 0.12], bank.shopClearGlass, { castShadow: false });
      addSignBox(gD, bank, {
        title: 'CHOICE COSMETICS · চয়েজ কসমেটিক্স', subtitle: 'ফায়ার ব্রিগেড রোড পশ্চিম কোণা · সাউথ সেন্ট্রাল রোড',
        bg: '#be185d', fg: '#ffffff', accent: '#fde047', width: 560, height: 132, align: 'center',
      }, [4.8, 3.45, hd + 0.22], 0, 9.4, 1.15);
      // West bay: `ROYAL CHARMY` with teal shutters
      for (const sx of [-2.4, -6.2]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.62, 0.12), tealShutterMat);
        sh.position.set(sx, 1.48, hd + 0.04); sh.castShadow = true; gD.add(sh);
      }
      addSignBox(gD, bank, {
        title: 'রয়্যাল চার্মি ও কফি কর্নার · ROYAL CHARMY', subtitle: 'OPPOSITE PIONEER WOMEN\'S COLLEGE · KHULNA',
        bg: '#0f766e', fg: '#ffffff', accent: '#fde047', width: 520, height: 122, align: 'center',
      }, [-4.4, 3.45, hd + 0.22], 0, 9.0, 1.05);
      addSplitAcUnit(gD, bank, [0.4, 5.1, hd + 0.26], 0);
      addWarmLightSpill(gD, 4.8, 0.16, hd + 1.55, 8.6, 3.0, 0, 0.14, 0.55);
      addShopBunting(gD, [0.8, 2.88, hd + 0.42], [9.2, 2.88, hd + 0.42], 0.22, 11);
      // Seamless Khulna brick-paver apron outside `Choice Cosmetics` & `Royal Charmy` + Fire Brigade corner (`haji_09`, `haji_10`!)
      box(gS, [w + 2.4, 0.16, 4.4], [0, 0.08, hd + 2.15], bank.footpath, { castShadow: false, uvScale: 1.55 });
      box(gS, [3.0, 0.16, d + 2.2], [w * 0.5 + 1.4, 0.08, 0.6], bank.footpath, { castShadow: false, uvScale: 1.55 });
      addWallBaseAOStrip(gD, w + 0.2, 0.44, [0, 0.16, hd + 0.10], 0);
      addOBB(cx, cz, w + 0.4, d + 0.5, rot, 10.6);
    }

    // (C) `109 S Central Rd` NORTH SIDE (`-115.5, -386.8` — `08_approach_pioneer.jpg` right foreground!):
    //     Exposed Red-Brick & Raw Concrete 4F Building fronted by 1F Tin-Roof Shops with RED & BLUE Shutters + 3 Red LPG Gas Cylinders!
    {
      const cx = -115.5, cz = -386.8, rot = scWestAng;
      const gS = new THREE.Group(); gS.position.set(cx, 0, cz); gS.rotation.y = rot; staticG.add(gS);
      const gD = new THREE.Group(); gD.position.set(cx, 0, cz); gD.rotation.y = rot; dynamicG.add(gD);
      const w = 18.4, d = 9.6, hd = d * 0.5;
      // 4-story raw brick & weathered concrete residential mass behind 1F tin-roof shop row (`08_approach_pioneer.jpg` upper right!)
      box(gS, [w, 12.8, d - 1.4], [0, 6.4, -0.7], porticoBrickMat);
      for (const fyB of [3.8, 7.0, 10.1, 13.0]) box(gS, [w + 0.3, 0.28, d - 1.0], [0, fyB, -0.7], rawConcCorridorMat);
      for (const fyW of [5.4, 8.6, 11.6]) {
        for (const wx of [-6.0, -1.8, 2.4, 6.4]) {
          addLocalGrilledWindow(gS, wx, fyW, hd - 1.38, 1.85, 1.32, 0, wx < 0);
        }
        // East brick gable stairwell windows + sunshades (eliminates blank salmon brick wall in `haji_10`!)
        for (const ez of [-2.4, 1.2]) {
          addLocalGrilledWindow(gS, w * 0.5 + 0.04, fyW, ez, 1.65, 1.24, Math.PI * 0.5, fyW > 9);
          box(gS, [0.38, 0.12, 1.95], [w * 0.5 + 0.16, fyW + 0.72, ez], rawConcCorridorMat);
        }
      }
      cylinder(gS, 0.045, 0.045, 12.6, [w * 0.5 + 0.10, 6.4, 3.0], bank.concrete, 6);
      // 1-Story Projecting Corrugated Tin-Roof Shop Row with Bright RED & BLUE Rolling Steel Shutters (`08_approach_pioneer.jpg` right!)
      box(gS, [w, 3.35, 2.2], [0, 1.68, hd - 0.85], colonialCreamMat);
      const rbAwn = box(gS, [w + 0.6, 0.08, 2.85], [0, 3.25, hd + 0.22], bank.corrugatedTin, { uvScale: 2.0 });
      rbAwn.rotation.x = 0.16;
      const shutterSpecs = [
        [-6.6, blueShutterMat], [-3.2, redShutterMat], [0.2, blueShutterMat], [3.6, redShutterMat], [7.0, tealShutterMat],
      ];
      for (const [sx, smat] of shutterSpecs) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(3.05, 2.62, 0.12), smat);
        sh.position.set(sx, 1.46, hd + 0.24); sh.castShadow = true; sh.receiveShadow = true; gD.add(sh);
      }
      addSignBox(gD, bank, {
        title: 'ইসলামী ডায়াগনস্টিক · স্মাইল ডেন্টাল ও এলপি গ্যাস', subtitle: 'সাউথ সেন্ট্রাল রোড · পাইওনিয়ার কলেজের বিপরীতে',
        bg: '#991b1b', fg: '#ffffff', accent: '#fde047', width: 580, height: 120, align: 'center',
      }, [-0.6, 3.85, hd - 0.15], 0, 12.2, 0.96);
      // 3 Glossy Red Bangladeshi LPG Gas Cylinders (`বসুন্ধরা / ওমেরা এলপি গ্যাস`) stacked neatly outside the blue shutter (`08_approach_pioneer.jpg` far right!)
      const lpgRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.34, metalness: 0.38 });
      for (const [gx, gz] of [[-5.1, hd + 0.78], [-5.52, hd + 0.88], [-4.72, hd + 0.92]]) {
        cylinder(gD, 0.16, 0.16, 0.56, [gx, 0.44, gz], lpgRedMat, 12);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), lpgRedMat);
        dome.position.set(gx, 0.72, gz); gD.add(dome);
        cylinder(gD, 0.085, 0.095, 0.11, [gx, 0.86, gz], lpgRedMat, 8);
        cylinder(gD, 0.022, 0.022, 0.06, [gx, 0.84, gz], bank.brass, 6);
      }
      // Seamless brick-paver shopfront apron for `109 S Central North` red/blue shutter row (`haji_10`!)
      box(gS, [w + 2.0, 0.16, 3.0], [0, 0.08, hd + 1.45], bank.footpath, { castShadow: false, uvScale: 1.55 });
      addWallBaseAOStrip(gD, w + 0.2, 0.44, [0, 0.16, hd + 0.30], 0);
      addOBB(cx, cz, w + 0.4, d + 0.5, rot, 13.4);
    }

    // (D) Open Poster-Covered Brick Wall Plot + Red-Soil Mound + 5 Woven White Sacks (`বস্তা`) + Turquoise Cosmetics Shop (`-79.2, -346.4` — `07_choice_cosmetics_t_jnc.jpg` left!)
    {
      const px = -79.2, pz = -346.4, rot = Math.PI + scWestAng;
      const pG = new THREE.Group(); pG.position.set(px, 0, pz); pG.rotation.y = rot; staticG.add(pG);
      const pD = new THREE.Group(); pD.position.set(px, 0, pz); pD.rotation.y = rot; dynamicG.add(pD);
      // Weathered brick boundary wall plastered with Khulna tuition posters (`07_choice_cosmetics_t_jnc.jpg` left!)
      box(pG, [8.4, 2.35, 0.32], [-2.2, 1.18, 3.6], porticoBrickMat);
      const pPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 2.05), plotPosterMat);
      pPlane.position.set(-2.2, 1.18, 3.79); pD.add(pPlane);
      // Sloped mound of red-brown construction earth (`মাটির স্তূপ`) + 5 sculpted woven white sacks (`বস্তা`)!
      // Textured Khulna brick-paver apron covering the entire plot & Red Rose Cosmetics foreground (`haji_09`!)
      box(pG, [17.2, 0.16, 5.2], [1.4, 0.08, 6.0], bank.footpath, { castShadow: false, uvScale: 1.55 });
      addWallBaseAOStrip(pD, 8.4, 0.42, [-2.2, 0.16, 3.78], 0);
      // Organic multi-lobe sculpted red-soil & brick-khoa mound (`মাটি ও ইটের খোয়ার স্তূপ`) + scattered brick bats + leaning shovel (zero low-poly cone!)
      for (const [mx, my, mz, rx, ry, rz, ryaw] of [
        [-0.7, 0.22, 4.35, 2.35, 0.72, 1.35, 0.12],
        [-1.3, 0.20, 4.55, 1.45, 0.56, 1.05, -0.35],
        [0.45, 0.18, 4.48, 1.55, 0.48, 1.08, 0.42],
        [-0.4, 0.42, 4.22, 1.28, 0.58, 0.88, 0.18],
        [-0.85, 0.56, 4.18, 0.82, 0.44, 0.62, -0.22],
        [1.15, 0.16, 4.68, 0.92, 0.28, 0.72, 0.65],
        [-2.05, 0.16, 4.65, 0.88, 0.25, 0.68, -0.52],
      ]) {
        const lobe = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), soilHeapMat);
        lobe.scale.set(rx, ry, rz);
        lobe.position.set(mx, my, mz);
        lobe.rotation.y = ryaw;
        lobe.castShadow = true; lobe.receiveShadow = true;
        pG.add(lobe);
      }
      for (let bi = 0; bi < 14; bi++) {
        const ang = (bi / 14) * Math.PI * 1.3 - 0.15;
        const rad = 1.65 + (bi % 3) * 0.42;
        const bat = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065 + (bi % 3) * 0.02, 0), bi % 3 === 0 ? soilHeapMat : brickBatMat);
        bat.scale.set(1.25, 0.68, 0.95);
        bat.position.set(-0.6 + Math.cos(ang) * rad, 0.19, 4.32 + Math.sin(ang) * (rad * 0.62));
        bat.rotation.set(bi * 0.5, bi * 1.1, bi * 0.3);
        pG.add(bat);
      }
      // Classic Bangladeshi wooden-handle shovel (`বেলচা`) stuck into the mound!
      rodBetween(pG, [0.35, 0.42, 4.42], [0.85, 1.32, 4.68], 0.022, lightWoodMat, 6);
      box(pG, [0.24, 0.22, 0.03], [0.34, 0.44, 4.42], ironFenceMat);
      for (let sk = 0; sk < 5; sk++) {
        const sack = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.36, 4, 8), whiteSackMat);
        sack.position.set(-4.2 + sk * 0.44, 0.32 + (sk % 2) * 0.03, 4.25 + (sk % 2) * 0.14);
        sack.rotation.set(0.22, sk * 0.5, (sk - 2) * 0.08);
        sack.castShadow = true; pG.add(sack);
      }
      addWallBaseAOStrip(pD, 6.4, 0.42, [4.9, 0.16, 3.96], 0);
      // Adjacent 1-Story Turquoise-Blue Shutter Cosmetics Shop (`LUX / রেড রোজ কসমেটিক্স` — `07_choice_cosmetics_t_jnc.jpg` left mid!)
      box(pG, [6.4, 3.45, 6.2], [4.9, 1.72, 0.8], colonialCreamMat);
      for (const sx of [3.2, 6.5]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(2.85, 2.55, 0.12), tealShutterMat);
        sh.position.set(sx, 1.46, 3.92); sh.castShadow = true; pD.add(sh);
      }
      addSignBox(pD, bank, {
        title: 'রেড রোজ কসমেটিক্স · LUX কর্নার', subtitle: 'সাউথ সেন্ট্রাল রোড · খুলনা',
        bg: '#1e1b4b', fg: '#ffffff', accent: '#f472b6', width: 420, height: 108, align: 'center',
      }, [4.9, 3.25, 4.02], 0, 6.2, 0.82);
      addOBB(px, pz, 14.5, 6.5, rot, 3.8);
    }

    // (E) REAL 1:1 `109 S Central Rd` SOUTH SIDE (`সফল মিষ্টান্ন ঘর ও আয়েশা গ্যালারী` + Open Live Sweet Counter `[E]` + Cream-Gold Shutters + `ENGLISH ACADEMY` — `08_approach_pioneer.jpg`!)
    {
      const cx = -98.0, cz = -352.0, rot = Math.PI + scWestAng;
      const sG = new THREE.Group(); sG.position.set(cx, 0, cz); sG.rotation.y = rot; staticG.add(sG);
      const sD = new THREE.Group(); sD.position.set(cx, 0, cz); sD.rotation.y = rot; dynamicG.add(sD);
      const w = 19.8, d = 8.8, hd = d * 0.5;
      const sofolW = (lx, lz) => ({
        x: cx + lx * Math.cos(rot) + lz * Math.sin(rot),
        z: cz - lx * Math.sin(rot) + lz * Math.cos(rot),
      });
      // 1-Story Weathered Concrete Shop Row front + Recessed 2-Story Residential Rear behind (`08_approach_pioneer.jpg` left!)
      box(sG, [w, 3.75, d], [0, 1.88, 0], colonialCreamMat);
      box(sG, [w + 0.35, 0.42, d + 0.35], [0, 3.92, 0], rawConcCorridorMat);
      box(sG, [15.5, 6.8, 5.8], [-1.0, 3.4, -1.6], rawConcCorridorMat);
      box(sG, [15.85, 0.24, 6.1], [-1.0, 6.88, -1.6], bank.modernWhite);
      // Upper residential grilled windows + rooftop tank on the rear 2F concrete block (eliminates blank grey parapet in `haji_09`!)
      for (const uwx of [-5.2, -1.0, 3.2]) {
        addLocalGrilledWindow(sG, uwx, 5.25, 1.32, 1.75, 1.28, 0, uwx === -1.0);
      }
      addLocalGrilledWindow(sG, -8.76, 5.25, -1.6, 1.65, 1.24, -Math.PI * 0.5, false);
      cylinder(sG, 0.52, 0.55, 1.05, [-5.6, 7.42, -2.2], bank.waterTank, 10);
      // East bay (`সফল মিষ্টান্ন ঘর`): Live glowing 1K photoreal Bangladeshi sweet-shop counter + warm PointLight + bunting + brass mishti trays + clay Bogura doi pots + left-wall menu board & customer handwash basin + HD Bangladeshi shopkeeper + `[E]` service!
      // Authentic framed Bengali daily sweets menu board & wall-mounted ceramic customer handwash sink on the left beige wall (`haji_10b`!)
      box(sG, [0.22, 3.60, 0.26], [-7.48, 1.80, hd + 0.02], bank.modernWhite);
      addSignBox(sD, bank, {
        title: 'আজকের স্পেশাল · মিষ্টান্ন মেনু',
        subtitle: 'গরম রসগোল্লা ৳৩০ · বগুড়ার দই ৳৫০ · মালাই সন্দেশ ৳৪০ · জিলাপি',
        bg: '#7c2d12', fg: '#fef9c3', accent: '#fde047', width: 420, height: 220, align: 'center',
      }, [-8.68, 2.24, hd + 0.07], 0, 1.72, 0.96);
      box(sG, [0.48, 0.22, 0.36], [-8.68, 0.96, hd + 0.18], bank.modernWhite);
      box(sG, [0.42, 0.04, 0.28], [-8.68, 1.07, hd + 0.18], bank.darkConcrete);
      cylinder(sG, 0.016, 0.016, 0.18, [-8.68, 1.18, hd + 0.08], bank.stainlessChrome, 6);
      cylinder(sG, 0.042, 0.042, 0.16, [-8.36, 1.16, hd + 0.12], bank.acpBlue, 8);
      cylinder(sG, 0.032, 0.032, 0.80, [-8.68, 0.52, hd + 0.12], bank.concrete, 6);
      const sweetBack = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.55), khulnaSweetshopMat);
      sweetBack.position.set(-5.0, 1.48, hd + 0.04); sD.add(sweetBack);
      box(sD, [2.1, 0.06, 0.09], [-5.0, 2.66, hd + 0.62], bank.lampGlow, { castShadow: false });
      addWarmLightSpill(sD, -5.0, 0.16, hd + 1.55, 5.4, 3.0, 0, 0.15, 0.58);
      addShopBunting(sD, [-7.4, 2.86, hd + 0.36], [-2.4, 2.86, hd + 0.36], 0.18, 9);
      addSpinningFan(-5.0, 2.72, hd + 0.75, sD);
      box(sG, [4.5, 0.92, 0.62], [-5.0, 0.62, hd + 0.56], teakWoodMat);
      box(sG, [4.56, 0.05, 0.68], [-5.0, 1.09, hd + 0.56], bank.stainlessChrome);
      // Sleek stainless glass showcase rails + 3 glowing brass mishti trays (`রসগোল্লা · কালোজাম · জিলিপি`) + terracotta Bogura mishti doi clay pots (`মাটির হাঁড়ি দই`)
      for (const rx of [-7.18, -2.82]) {
        box(sG, [0.04, 0.44, 0.04], [rx, 1.32, hd + 0.82], bank.stainlessChrome);
        box(sG, [0.04, 0.44, 0.04], [rx, 1.32, hd + 0.32], bank.stainlessChrome);
      }
      box(sG, [4.42, 0.035, 0.54], [-5.0, 1.53, hd + 0.57], bank.stainlessChrome);
      box(sD, [4.15, 0.025, 0.04], [-5.0, 1.50, hd + 0.78], bank.lampGlow, { castShadow: false });
      const doiPotMat = new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.78, metalness: 0.02 });
      const doiClothMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.82 });
      for (let dp = 0; dp < 4; dp++) {
        const dpx = -6.92 + dp * 0.25;
        cylinder(sG, 0.095, 0.075, 0.14, [dpx, 1.62, hd + 0.44], doiPotMat, 10);
        cylinder(sG, 0.102, 0.098, 0.032, [dpx, 1.69, hd + 0.44], doiClothMat, 10);
      }
      for (const [tx, mCol] of [[-6.15, 0xfef3c7], [-5.0, 0x92400e], [-3.85, 0xf97316]]) {
        box(sG, [0.92, 0.05, 0.46], [tx, 1.15, hd + 0.58], bank.brass);
        for (let mi = 0; mi < 8; mi++) {
          const ms = new THREE.Mesh(new THREE.SphereGeometry(0.044, 7, 5), new THREE.MeshStandardMaterial({ color: mCol, roughness: 0.28, metalness: 0.05 }));
          ms.position.set(tx - 0.30 + (mi % 4) * 0.20, 1.21, hd + 0.48 + Math.floor(mi / 4) * 0.20);
          sD.add(ms);
        }
        box(sD, [0.98, 0.38, 0.50], [tx, 1.32, hd + 0.58], bank.glassClearTint, { castShadow: false });
      }
      {
        const kp = sofolW(-5.0, hd + 0.16);
        spawnRealisticHumanGLB({
          url: './assets/player-bangladeshi.glb?v=v8clean',
          x: kp.x, y: 0.16, z: kp.z, rotY: rot, targetH: 1.72, clipName: 'Idle', timeOffset: 1.2,
        });
        const sp = sofolW(-5.0, hd + 1.65);
        registerServiceStation({
          id: 'sofol_mishtanna', x: sp.x, z: sp.z, y: 0.16, radius: 3.2,
          items: [
            {
              label: 'গরম রসগোল্লা (২ পিস · ৳৩০)',
              price: 30, heal: 22, variant: 'butter_bun',
              prompt: '[E] সফল মিষ্টান্ন ঘর থেকে গরম রসগোল্লা খান (৳৩০ · +22 HP)  [K] আইটেম বদলান',
              toast: '🍮 সফল মিষ্টান্ন ঘরের টাটকা গরম রসগোল্লা খেলেন (+22 HP)!',
            },
            {
              label: 'খাঁটি বগুড়ার মিষ্টি দই কাপ (৳৫০)',
              price: 50, heal: 30, variant: 'malta_tea',
              prompt: '[E] বগুড়ার মিষ্টি দই খান (৳৫০ · +30 HP)  [K] আইটেম বদলান',
              toast: '🍨 ঠাণ্ডা বগুড়ার দইয়ে মনটা জুড়িয়ে গেলো (+30 HP)!',
            },
            {
              label: 'স্পেশাল মালাই সন্দেশ ও নিমকি (৳৪০)',
              price: 40, heal: 26, variant: 'singara_tea',
              prompt: '[E] স্পেশাল সন্দেশ ও নিমকি খান (৳৪০ · +26 HP)  [K] আইটেম বদলান',
              toast: '🍬 খাঁটি দুধের সন্দেশ ও মচমচে নিমকি নিলেন (+26 HP)!',
            },
          ],
        });
      }
      // Warm Cream-Gold Corrugated Rolling Steel Shutters on `আয়েশা গ্যালারী` & `ENGLISH ACADEMY` bays (`08_approach_pioneer.jpg`!)
      for (const sx of [-0.6, 2.8, 6.4]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(3.05, 2.65, 0.12), goldShutterMat);
        sh.position.set(sx, 1.48, hd + 0.04); sh.castShadow = true; sh.receiveShadow = true; sD.add(sh);
      }
      // Authentic Dual Yellow-Blue `সফল মিষ্টান্ন ঘর` + Purple-Gold `আয়েশা গ্যালারী (Ayesha Gallery)` Fascia!
      const sofolSign = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.18, 0.16), sofolFasciaMat);
      sofolSign.position.set(-1.4, 3.45, hd + 0.18); sofolSign.castShadow = true; sD.add(sofolSign);
      addSignBox(sD, bank, {
        title: 'ENGLISH ACADEMY, KHULNA', subtitle: 'SSC · HSC · IELTS · ১০৯ সাউথ সেন্ট্রাল রোড',
        bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047', width: 420, height: 112, align: 'center',
      }, [6.8, 3.42, hd + 0.18], 0, 5.4, 0.92);
      // Continuous Khulna interlocking brick-paver apron running outside `সফল মিষ্টান্ন ঘর`, `আয়েশা গ্যালারী`, `ENGLISH ACADEMY` all the way to Pioneer East Wall (`haji_10`!)
      box(sG, [w + 15.8, 0.16, 4.8], [6.6, 0.08, hd + 2.35], bank.footpath, { castShadow: false, uvScale: 1.55 });
      // Grounding pedestrian edge bollards along the wide brick plaza approaching Pioneer College (`haji_10`!)
      for (const bxBol of [11.2, 13.8, 16.4]) {
        cylinder(sG, 0.11, 0.13, 0.62, [bxBol, 0.47, hd + 4.15], bank.curbBlackYellow, 10);
        cylinder(sG, 0.115, 0.115, 0.08, [bxBol, 0.80, hd + 4.15], bank.acpYellow, 10);
      }
      addWallBaseAOStrip(sD, w + 0.2, 0.44, [0, 0.16, hd + 0.10], 0);
      addOBB(cx, cz, w + 0.4, d + 0.5, rot, 7.2);
    }
    // Note: Choco Park umbrella fruit van (`-52.2, -349.65`) & Sofol Mishtanna leafy vegetable van (`-96.4, -361.4`)
    // are now real 3D `bangladeshi_cargo_van.glb` models loaded with sculpted organic produce in section 6c!
  }

  // ============================================================================
  // 5b. 1:1 MAY 2024 STREET VIEW: OPPOSITE AZAM KHAN COMMERCE COLLEGE (`58–60 BABU KHAN RD` & `SHAMSUR RAHMAN RD`)
  //     Verified from exact panoids `DYbus1CZSEoVxaIgIhDx7Q` (`step_24`, `step_26`, `step_28`, `step_34`)
  //     and `Pji03IIqP3xbyyQn1WchMg` (`step_40`, `step_42`) — ZERO added cars/vehicles!
  // ============================================================================
  {
    const wYaw = Math.PI * 0.5 + 0.12; // local +Z faces East (+X) onto Babu Khan Rd; local +X = North (-Z), local -X = South (+Z)!
    const asadGreyShutterMat = makePbrShutterMat('#8b8e88', '#595c57', 12, 0.64, 0.22);
    const uccBrownShutterMat = makePbrShutterMat('#6b5344', '#453429', 13, 0.64, 0.22);
    const darkWeatheredConcMat = makeJncPbrPlaster('#7a7f7c', 58220, { rough: 0.92, streak: 0.34 });
    const paleConcreteMat = makeJncPbrPlaster('#cfd4d8', 58221, { rough: 0.86, streak: 0.22 });
    const snackOrangeBaseMat = makeJncPbrPlaster('#c97a40', 58222, { rough: 0.84, streak: 0.20 });
    const blueWhiteTileTex = makeBlueWhitePatternTileTex();
    const blueWhiteTileMat = new THREE.MeshPhysicalMaterial({
      map: blueWhiteTileTex, roughness: 0.26, metalness: 0.04, clearcoat: 0.65, envMapIntensity: 0.95,
    });
    const tarpaulinMat = new THREE.MeshStandardMaterial({ color: 0x3b4958, roughness: 0.88, side: THREE.DoubleSide });
    const asadPosterTex = loadDistrictWebpTexture('./assets/commerce_college/textures/khulna_street_posters_collage.webp', true);
    asadPosterTex.wrapS = asadPosterTex.wrapT = THREE.RepeatWrapping;
    const asadPosterMat = new THREE.MeshStandardMaterial({ map: asadPosterTex, roughness: 0.84 });
    const bkWzpdclMat = new THREE.MeshStandardMaterial({ map: makeWzpdclMeterBoxTex(), roughness: 0.48, metalness: 0.42 });
    const bkCableMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.14 });

    // A) 3-STORY WHITE/CREAM COACHING BUILDING WITH BROWN `"C"` EMBLEM & VERTICAL `UCC` BLADE SIGN (`z = -438.4`, `step_26` & `step_28`!)
    {
      const cx = -186.2, cz = -438.4, w = 5.6, d = 8.4, h = 9.8;
      const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = wYaw; staticG.add(g);
      const gd = new THREE.Group(); gd.position.set(cx, 0, cz); gd.rotation.y = wYaw; dynamicG.add(gd);
      box(g, [w, h, d], [0, h * 0.5, 0], paleConcreteMat);
      box(g, [w + 0.3, 0.24, d + 0.3], [0, 3.45, 0], bank.concrete);
      box(g, [w + 0.3, 0.24, d + 0.3], [0, 6.65, 0], bank.concrete);
      box(g, [w + 0.35, 0.42, d + 0.35], [0, h + 0.18, 0], jncTerracottaMat);
      // Ground floor shutter + 2F/3F windows (Front + South side gable facing Babu Khan More in `junction_07` — zero blank wall!)
      const shA = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.58, 0.12), uccBrownShutterMat);
      shA.position.set(0, 1.45, d * 0.5 + 0.04); shA.castShadow = true; gd.add(shA);
      addLocalGrilledWindow(g, 0, 5.05, d * 0.5 + 0.02, 2.4, 1.45, 0, true);
      addLocalGrilledWindow(g, 0, 8.20, d * 0.5 + 0.02, 2.6, 1.45, 0, false);
      for (const fyS of [5.05, 8.20]) {
        addLocalGrilledWindow(g, -w * 0.5 - 0.02, fyS, 1.6, 1.85, 1.42, -Math.PI * 0.5, fyS > 6);
        addLocalGrilledWindow(g, -w * 0.5 - 0.02, fyS, -1.6, 1.85, 1.42, -Math.PI * 0.5, false);
      }
      // Iconic Brown `"C"` Emblem Board + `"নার্সিং ভর্তি কোচিং"` + Bold Vertical White/Red `"U C C"` Blade Sign!
      addSignBox(gd, bank, {
        title: 'C · ক্যারিয়ার কোচিং', subtitle: 'নার্সিং ও বিশ্ববিদ্যালয় ভর্তি কেয়ার',
        bg: '#5c4028', fg: '#f8fafc', accent: '#fde047', width: 420, height: 180, align: 'center',
      }, [0, 5.25, d * 0.5 + 0.24], 0, 3.4, 1.48);
      addSignBox(gd, bank, {
        title: 'নার্সিং ভর্তি কোচিং · খুলনা', subtitle: 'ডিপ্লোমা ও বিএসসি নার্সিং · ব্যাচে ভর্তি চলছে',
        bg: '#0f766e', fg: '#ffffff', accent: '#fde047', width: 460, height: 120, align: 'center',
      }, [0, 3.32, d * 0.5 + 0.20], 0, 4.9, 0.82);
      // High-contrast vertical UCC blade sign (`step_28_shot_1.png`)
      {
        const vc = document.createElement('canvas'); vc.width = 160; vc.height = 420;
        const vctx = vc.getContext('2d');
        vctx.fillStyle = '#f8fafc'; vctx.fillRect(0, 0, 160, 420);
        vctx.strokeStyle = '#b91c1c'; vctx.lineWidth = 12; vctx.strokeRect(6, 6, 148, 408);
        vctx.fillStyle = '#b91c1c'; vctx.textAlign = 'center'; vctx.textBaseline = 'middle';
        vctx.font = '900 112px Arial, sans-serif';
        vctx.fillText('U', 80, 92); vctx.fillText('C', 80, 206); vctx.fillText('C', 80, 320);
        vctx.fillStyle = '#1e293b'; vctx.font = 'bold 26px "Noto Sans Bengali", Arial, sans-serif';
        vctx.fillText('খুলনা শাখা', 80, 388);
        const vTex = new THREE.CanvasTexture(vc); vTex.colorSpace = THREE.SRGBColorSpace;
        const vMat = new THREE.MeshStandardMaterial({ map: vTex, roughness: 0.52 });
        const vSign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.48, 0.88), vMat);
        vSign.position.set(-2.25, 6.85, d * 0.5 + 0.72); vSign.castShadow = true; gd.add(vSign);
        // Steel wall-mounting brackets supporting vertical UCC blade sign!
        for (const byV of [5.85, 7.85]) {
          box(g, [0.06, 0.06, 0.52], [-2.25, byV, d * 0.5 + 0.24], ironFenceMat);
        }
      }
      box(g, [w + 0.4, 0.16, 1.2], [0, 0.08, d * 0.5 + 0.55], bank.footpath, { castShadow: false, uvScale: 1.55 });
      addOBB(cx, cz, w + 0.3, d + 0.3, wYaw, h + 0.6);
    }

    // B) 2-STORY WEATHERED DARK-CONCRETE COACHING BUILDING (`UCC খুলনা শাখা` + `UNIQUE মেডিকেল ও ডেন্টাল` + ROADSIDE BLUE-WHITE TILED TEA/SNACK STALL, `z = -445.6`, `step_26_shot_1.png`!)
    {
      const cx = -185.2, cz = -445.6, w = 9.0, d = 8.6, h = 6.9;
      const hw = w * 0.5, hd = d * 0.5;
      const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = wYaw; staticG.add(g);
      const gd = new THREE.Group(); gd.position.set(cx, 0, cz); gd.rotation.y = wYaw; dynamicG.add(gd);
      const wCos = Math.cos(wYaw), wSin = Math.sin(wYaw);
      const toW = (lx, lz) => ({ x: cx + lx * wCos + lz * wSin, z: cz - lx * wSin + lz * wCos });

      box(g, [w, h, d], [0, h * 0.5, 0], darkWeatheredConcMat);
      box(g, [w + 0.3, 0.22, d + 0.3], [0, 3.62, 0], bank.concrete);
      box(g, [w + 0.4, 0.36, d + 0.4], [0, h + 0.16, 0], bank.darkConcrete);
      // 2F Recessed Black-Grilled Windows + Concrete Chhajja Sunshade + Split AC Condenser (`step_26_shot_1.png`!)
      for (const wx2 of [-2.3, 2.1]) {
        addLocalGrilledWindow(g, wx2, 5.25, hd + 0.02, 2.35, 1.48, 0, wx2 > 0);
        box(g, [2.75, 0.12, 0.56], [wx2, 6.08, hd + 0.28], bank.concrete);
      }
      // North upper side window overlooking M/S Asad roof (`step_24` & `step_26`!)
      addLocalGrilledWindow(g, hw + 0.02, 5.25, 1.4, 2.10, 1.45, Math.PI * 0.5, false);
      addSplitAcUnit(g, bank, [3.95, 4.75, hd + 0.18], 0);
      // North/Right 2 Ground-Floor Bays: Weathered Brown Corrugated Rolling Shutters + Emerald-Green Jamb Trim (`step_26`!)
      box(g, [0.24, 2.85, 0.28], [4.38, 1.44, hd + 0.04], bank.emeraldWall);
      for (const sxU of [0.85, 3.15]) {
        const shU = new THREE.Mesh(new THREE.BoxGeometry(2.12, 2.52, 0.12), uccBrownShutterMat);
        shU.position.set(sxU, 1.40, hd + 0.05); shU.castShadow = true; gd.add(shU);
        box(g, [2.24, 0.24, 0.24], [sxU, 2.74, hd + 0.10], bank.darkConcrete);
      }
      // Stacked Authentic Coaching Signboards (`UCC খুলনা শাখা` + `গুচ্ছ` + `UNIQUE মেডিকেল ও ডেন্টাল` + `HSC Final` lintel!)
      const uccMainMat = new THREE.MeshStandardMaterial({ map: makeUccCoachingBoardTex('ucc_main'), roughness: 0.64 });
      const uccMainM = new THREE.Mesh(new THREE.BoxGeometry(4.65, 1.32, 0.12), uccMainMat);
      uccMainM.position.set(2.05, 4.18, hd + 0.24); uccMainM.castShadow = true; gd.add(uccMainM);

      const uniqueMat = new THREE.MeshStandardMaterial({ map: makeUccCoachingBoardTex('unique_med'), roughness: 0.64 });
      const uniqueM = new THREE.Mesh(new THREE.BoxGeometry(4.15, 1.24, 0.12), uniqueMat);
      uniqueM.position.set(-2.35, 4.12, hd + 0.24); uniqueM.castShadow = true; gd.add(uniqueM);

      const hscLintelMat = new THREE.MeshStandardMaterial({ map: makeUccCoachingBoardTex('ucc_hsc_lintel'), roughness: 0.64 });
      const hscLintelM = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.86, 0.14), hscLintelMat);
      hscLintelM.position.set(1.55, 3.04, hd + 0.26); hscLintelM.castShadow = true; gd.add(hscLintelM);

      // Authentic Roadside Tea & Snack Stall under Tarpaulin Awning on South/Left Bay (`lx = -4.2 .. -0.3`, `step_26_shot_1.png`!)
      const awnM = new THREE.Mesh(new THREE.BoxGeometry(4.25, 0.06, 1.95), tarpaulinMat);
      awnM.position.set(-2.25, 2.52, hd + 0.92);
      awnM.rotation.x = 0.22;
      awnM.castShadow = true;
      g.add(awnM);
      for (const pxA of [-4.22, -0.35]) {
        cylinder(g, 0.032, 0.036, 2.38, [pxA, 1.22, hd + 1.72], ironFenceMat, 6);
      }
      // Iconic Blue-and-White Patterned Ceramic Tile Counter Front + Orange-Brown Plastered Side Bench + Photoreal 1K Illuminated Singara/Tea Showcase!
      box(g, [1.55, 0.92, 0.78], [-1.35, 0.62, hd + 1.15], snackOrangeBaseMat);
      box(g, [1.60, 0.06, 0.84], [-1.35, 1.09, hd + 1.15], teakWoodMat);
      const tileFront = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.96, 0.72), blueWhiteTileMat);
      tileFront.position.set(-2.48, 0.64, hd + 1.18); tileFront.castShadow = true; tileFront.receiveShadow = true; g.add(tileFront);
      // Brushed stainless-steel cabinet + photoreal 1K backlit singara, bun-ruti & biscuit jar display (`khulna_tea_stall_counter.webp`)!
      box(g, [1.34, 0.82, 0.68], [-3.48, 0.58, hd + 1.10], bank.stainlessChrome);
      box(g, [1.34, 0.74, 0.56], [-3.48, 1.35, hd + 1.10], bank.stainlessChrome);
      const teaGlassFace = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.66), teaStallShowcaseMat);
      teaGlassFace.position.set(-3.48, 1.35, hd + 1.39);
      gd.add(teaGlassFace);
      const teaGlassSide = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.66), teaStallShowcaseMat);
      teaGlassSide.position.set(-4.16, 1.35, hd + 1.10);
      teaGlassSide.rotation.y = -Math.PI * 0.5;
      gd.add(teaGlassSide);
      // Warm hanging tungsten tea-stall bulb under the tarpaulin awning + brass milk-tea kettle + rising steam!
      cylinder(g, 0.008, 0.008, 0.42, [-2.25, 2.34, hd + 1.05], ironFenceMat, 4);
      const teaBulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), bank.lampGlow);
      teaBulb.position.set(-2.25, 2.10, hd + 1.05); gd.add(teaBulb);
      const teaSpillW = toW(-2.25, hd + 1.15);
      addWarmLightSpill(dynamicG, teaSpillW.x, 0.17, teaSpillW.z, 4.6, 4.2, wYaw, 0.05, 0.42);
      cylinder(g, 0.16, 0.19, 0.30, [-2.45, 1.26, hd + 1.15], bank.brass, 12);
      cylinder(g, 0.14, 0.14, 0.03, [-2.45, 1.42, hd + 1.15], bank.stainlessChrome, 10); // kettle lid
      // Authentic Khulna roadside tea-stall counter props: biscuit/cake display jars, ceramic cup stacks, condensed milk tin & plastic customer stools (`commerce_05`!)
      for (const [jx, jc] of [[-1.82, 0xe11d48], [-1.52, 0x16a34a], [-1.22, 0x2563eb]]) {
        cylinder(g, 0.082, 0.088, 0.24, [jx, 1.24, hd + 1.02], bank.glassClearTint, 10);
        cylinder(g, 0.086, 0.086, 0.038, [jx, 1.37, hd + 1.02], new THREE.MeshStandardMaterial({ color: jc, roughness: 0.42 }), 10);
      }
      // Stacked porcelain teacups (`চায়ের কাপ`) & condensed milk tin on teak serving bench
      for (let cS = 0; cS < 4; cS++) {
        cylinder(g, 0.038, 0.032, 0.055, [-0.88, 1.15 + cS * 0.052, hd + 1.18], bank.modernWhite, 8);
      }
      cylinder(g, 0.044, 0.044, 0.12, [-1.06, 1.18, hd + 1.28], bank.acpBlue, 8);
      // 2 Vibrant Bangladeshi molded plastic roadside tea stools (`টুল`) outside counter
      for (const [stX, stCol] of [[-1.78, 0xdc2626], [-0.96, 0x15803d]]) {
        const stM = new THREE.MeshStandardMaterial({ color: stCol, roughness: 0.55 });
        box(g, [0.34, 0.045, 0.34], [stX, 0.62, hd + 1.78], stM);
        for (const lxS of [-0.13, 0.13]) {
          for (const lzS of [-0.13, 0.13]) {
            cylinder(g, 0.018, 0.014, 0.46, [stX + lxS, 0.38, hd + 1.78 + lzS], stM, 5);
          }
        }
      }
      const stTea = toW(-2.45, hd + 1.15);
      spawnAnimatedSteam(stTea.x, 1.46, stTea.z, 2, 0.07);
      // Hanging Red-and-White Snack Menu Banner tucked under awning (`step_26_shot_1.png`!)
      addSignBox(gd, bank, {
        title: 'কমার্স কলেজ রোড চা ও নাস্তা কর্নার', subtitle: 'গরম দুধ চা · সিঙ্গারা · সমুচা · রুটি-ভাজি',
        bg: '#b91c1c', fg: '#ffffff', accent: '#fde047', width: 420, height: 112, align: 'center',
      }, [-2.20, 2.02, hd + 1.42], 0, 2.45, 0.52);

      const teaSvc = toW(-2.2, hd + 2.25);
      registerServiceStation({
        id: 'ucc_corner_tea_stall', x: teaSvc.x, z: teaSvc.z, y: 0.16, radius: 2.8,
        items: [
          {
            label: 'কড়া দুধ চা ও গরম সিঙ্গারা (৳১৫)',
            price: 15, heal: 22, variant: 'singara_tea',
            prompt: '[E] UCC মোড়ের স্টলে গরম দুধ চা ও সিঙ্গারা খান (৳১৫ · +22 HP)  [K] বদলান',
            toast: '☕ বাবু খান রোডের জমজমাট চায়ের আড্ডায় গরম দুধ চা ও সিঙ্গারা নিলেন (+22 HP)!',
          },
          {
            label: 'লেবু চা ও কেক-বিস্কুট (৳২০)',
            price: 20, heal: 20, variant: 'butter_bun',
            prompt: '[E] গরম লেবু চা ও কেক খান (৳২০ · +20 HP)  [K] বদলান',
            toast: '🍋 তাজা লেবু চা ও বাটার কেক খেলেন (+20 HP)!',
          },
        ],
      });
      box(g, [w + 0.4, 0.16, 1.2], [0, 0.08, hd + 0.55], bank.footpath, { castShadow: false, uvScale: 1.55 });
      addWallBaseAOStrip(gd, w + 0.2, 0.44, [0, 0.16, hd + 0.10], 0);
      addOBB(cx, cz, w + 0.3, d + 0.3, wYaw, h + 0.6);
    }

    // C) 1-STORY `মেসার্স আছাদ এন্ড ব্রাদার্স` LP GAS & STOVE CORNER SHOP DIRECTLY OPPOSITE MAIN GATE (`z = -456.3`, `step_24` & `step_34`!)
    {
      const cx = -183.7, cz = -456.3, w = 12.2, d = 8.4, h = 3.65;
      const hw = w * 0.5, hd = d * 0.5;
      const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = wYaw; staticG.add(g);
      const gd = new THREE.Group(); gd.position.set(cx, 0, cz); gd.rotation.y = wYaw; dynamicG.add(gd);

      box(g, [w, h, d], [0, h * 0.5, 0], paleConcreteMat);
      box(g, [w + 0.35, 0.28, d + 0.35], [0, h + 0.12, 0], bank.concrete);
      // 4 Authentic Weathered Grey Corrugated Rolling Shutters matching exact `step_24_shot_1.png` widths!
      const shutterLayout = [
        [-4.55, 2.25], // South shutter
        [-1.35, 3.65], // Wide center-south main shutter
        [2.05, 2.65],  // Center-north shutter
        [4.65, 2.15],  // North corner shutter (`Maggi` corner!)
      ];
      for (const [sxA, swA] of shutterLayout) {
        const shM = new THREE.Mesh(new THREE.BoxGeometry(swA, 2.52, 0.12), asadGreyShutterMat);
        shM.position.set(sxA, 1.42, hd + 0.04); shM.castShadow = true; gd.add(shM);
        box(g, [swA + 0.14, 0.26, 0.32], [sxA, 2.74, hd + 0.12], bank.darkConcrete);
        box(g, [0.10, 2.68, 0.16], [sxA - swA * 0.5 - 0.05, 1.44, hd + 0.08], ironFenceMat);
        // Steel shutter bottom handle bar & brass padlock hasp detail (`step_24_shot_1.png`!)
        box(g, [0.34, 0.05, 0.06], [sxA, 0.32, hd + 0.12], ironFenceMat);
        box(g, [0.06, 0.10, 0.06], [sxA + swA * 0.38, 0.26, hd + 0.12], bank.brass);
      }
      // Iconic Long Deep-Blue Fascia Signboard with Galvanized Box-Bezel Trim + 3 Gooseneck Shop Spot-Lamps (`step_24_shot_1.png`!)
      const asadBlueTex = makeAsadLpGasFasciaTex();
      const asadBlueMat = new THREE.MeshStandardMaterial({ map: asadBlueTex, roughness: 0.58, metalness: 0.08 });
      attachDerivedPBRMaps(asadBlueMat, asadBlueTex, { strength: 1.1, roughBase: 0.58, normalScale: 0.25 });
      box(g, [w + 0.38, 0.98, 0.14], [0, 3.24, hd + 0.22], ironFenceMat);
      const asadBlueM = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.88, 0.18), asadBlueMat);
      asadBlueM.position.set(0, 3.24, hd + 0.28); asadBlueM.castShadow = true; gd.add(asadBlueM);
      for (const lxL of [-4.0, 0.0, 4.0]) {
        rodBetween(g, [lxL, 3.68, hd + 0.24], [lxL, 3.82, hd + 0.88], 0.018, ironFenceMat, 5);
        box(gd, [0.22, 0.06, 0.14], [lxL, 3.78, hd + 0.88], bank.lampGlow, { castShadow: false });
      }
      // Upper Faded Light-Blue Signboard + Rear Steel Mounting Struts (`মেসার্স আছাদ এন্ড ব্রাদার্স · প্রতিষ্ঠাতা : মোঃ আনিছুর রহমান`, `step_24_shot_1.png`!)
      const asadUpMat = new THREE.MeshStandardMaterial({ map: makeAsadUpperBoardTex(), roughness: 0.68 });
      const asadUpM = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.68, 0.14), asadUpMat);
      asadUpM.position.set(2.45, 4.54, hd + 0.16); asadUpM.castShadow = true; gd.add(asadUpM);
      for (const sxB of [-0.4, 2.45, 5.3]) {
        rodBetween(g, [sxB, 3.78, hd - 0.95], [sxB, 5.20, hd + 0.08], 0.024, ironFenceMat, 5);
      }
      // North Corner Vibrant Red-Yellow `Maggi (ম্যাগী)` Hanging Fascia Banner + Sidewalk Glass Display Cabinet (`step_34_shot_1.png`!)
      const maggiMat = new THREE.MeshStandardMaterial({ map: makeMaggiCornerBannerTex(), roughness: 0.54 });
      const maggiM = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.68, 0.12), maggiMat);
      maggiM.position.set(4.15, 2.58, hd + 0.46); maggiM.castShadow = true; gd.add(maggiM);
      // Glass & aluminum display showcase with LPG stove boxes & red/blue cylinder accents standing on NE sidewalk (`step_34_shot_1.png`)
      box(g, [0.95, 1.18, 0.56], [5.15, 0.75, hd + 0.56], bank.stainlessChrome);
      box(g, [0.86, 0.88, 0.48], [5.15, 0.86, hd + 0.58], bank.glassClearTint);
      box(g, [0.34, 0.22, 0.30], [4.98, 0.68, hd + 0.56], bank.acpRed);
      box(g, [0.34, 0.22, 0.30], [5.34, 0.68, hd + 0.56], bank.acpBlue);
      cylinder(g, 0.11, 0.11, 0.38, [5.15, 1.02, hd + 0.56], bank.acpRed, 10);
      // Narrow White-Tiled Stepped Concrete Staircase & Postered Wall Cheek on South End (`step_24` & `step_26`!)
      for (let st = 0; st < 4; st++) {
        box(g, [1.05, 0.20, 0.34], [-hw - 0.52, 0.24 + st * 0.20, hd - 0.15 - st * 0.32], bank.marbleWhite);
      }
      box(g, [0.18, 1.05, 1.55], [-hw - 1.04, 0.68, hd - 0.52], paleConcreteMat);
      const cheekPost = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 2.15), asadPosterMat);
      cheekPost.position.set(-hw - 0.12, 1.45, hd + 0.16); gd.add(cheekPost);
      // Crisp Blue `শামসুর রহমান রোড` T-Junction Street Nameplate on North Corner!
      addSignBox(gd, bank, {
        title: 'শামসুর রহমান রোড', subtitle: 'SHAMSUR RAHMAN ROAD · KHULNA',
        bg: '#1e3a8a', fg: '#ffffff', accent: '#fde047', width: 380, height: 110, align: 'center',
      }, [hw + 0.08, 3.22, hd - 1.2], Math.PI * 0.5, 2.35, 0.56);
      box(g, [w + 0.6, 0.16, 1.1], [0, 0.08, hd + 0.50], bank.footpath, { castShadow: false, uvScale: 1.55 });
      addWallBaseAOStrip(gd, w + 0.2, 0.42, [0, 0.16, hd + 0.10], 0);
      addOBB(cx, cz, w + 0.4, d + 0.4, wYaw, h + 0.6);
    }

    // D) `60 BABU KHAN RD` COMPOUND WALL + HAND-PAINTED `UCC` / `কমার্স গ্যালারী` MURALS + WIDE `ডায়াবেটিক এন্ড থাইরয়েড সেন্টার` BOARD (`z = -468.5..-484.2`, `step_40_shot_1.png`!)
    {
      const cx = -178.45, cz = -476.4, wallLen = 15.8, wallH = 2.02;
      const g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = wYaw; staticG.add(g);
      const gd = new THREE.Group(); gd.position.set(cx, 0, cz); gd.rotation.y = wYaw; dynamicG.add(gd);
      // Weathered masonry boundary wall with rusted iron pedestrian gate opening on South bay (`lx = -5.4..-3.9`)
      box(g, [2.2, wallH, 0.30], [-6.8, wallH * 0.5, 0], jncPlasterGreyMat);
      box(g, [11.6, wallH, 0.30], [2.1, wallH * 0.5, 0], jncPlasterGreyMat);
      // Square plastered concrete gate & bay pilasters
      for (const pxW of [-7.9, -5.65, -3.75, 0.15, 4.15, 7.9]) {
        box(g, [0.46, wallH + 0.22, 0.46], [pxW, (wallH + 0.22) * 0.5, 0], paleConcreteMat);
        box(g, [0.54, 0.10, 0.54], [pxW, wallH + 0.26, 0], bank.concrete);
      }
      // Small rusted iron vertical-bar pedestrian gate (`step_40_shot_1.png` left!)
      box(g, [1.55, 0.06, 0.06], [-4.70, 0.22, 0], jncBronzeGateMat);
      box(g, [1.55, 0.06, 0.06], [-4.70, 1.10, 0], jncBronzeGateMat);
      box(g, [1.55, 0.06, 0.06], [-4.70, 1.98, 0], jncBronzeGateMat);
      for (let gxI = -5.32; gxI <= -4.08; gxI += 0.18) {
        box(g, [0.025, 1.82, 0.025], [gxI, 1.08, 0], jncBronzeGateMat);
      }
      // 3 Iconic Hand-Painted Khulna Wall Murals with FULL Masonry Normal/Roughness PBR + Rising-Damp Weathering Shader (`step_40_shot_1.png`!)
      const makeWeatheredMuralMat = (vName) => {
        const tx = make60BabuKhanWallMuralTex(vName);
        const mt = new THREE.MeshStandardMaterial({ map: tx, roughness: 0.90, metalness: 0.01 });
        attachDerivedPBRMaps(mt, tx, { strength: 1.65, roughBase: 0.90, normalScale: 0.44 });
        applyKhulnaWallWeatheringShader(mt);
        mt.userData._origNormalMap = mt.normalMap;
        mt.userData._origRoughnessMap = mt.roughnessMap;
        bank.pbrMats.push(mt);
        return mt;
      };
      const mUcc = makeWeatheredMuralMat('ucc_mural');
      const mCom = makeWeatheredMuralMat('commerce_gallery');
      const mMed = makeWeatheredMuralMat('medical_print');
      for (const [mxM, mwM, mMat] of [
        [-6.8, 1.95, mUcc],
        [-1.80, 3.45, mMed],
        [2.15, 3.55, mCom],
        [6.05, 3.45, mUcc],
      ]) {
        const mp = new THREE.Mesh(new THREE.PlaneGeometry(mwM, 1.82), mMat);
        mp.position.set(mxM, 1.02, 0.175);
        mp.receiveShadow = true;
        gd.add(mp);
      }
      // Massive Wide White-and-Blue Clinic Signboard inside rusted steel angle-iron frame (`ডায়াবেটিক এন্ড থাইরয়েড সেন্টার · ৬০, বাবু খান রোড`, `step_40`!)
      const thyroidTex = make60BabuKhanThyroidBoardTex();
      const thyroidMat = new THREE.MeshStandardMaterial({ map: thyroidTex, roughness: 0.62, metalness: 0.04 });
      attachDerivedPBRMaps(thyroidMat, thyroidTex, { strength: 1.0, roughBase: 0.62, normalScale: 0.22 });
      box(g, [10.96, 2.04, 0.12], [2.1, 3.12, 0.08], jncBronzeGateMat);
      const thyroidM = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.92, 0.14), thyroidMat);
      thyroidM.position.set(2.1, 3.12, 0.12); thyroidM.castShadow = true; gd.add(thyroidM);
      for (const sxS of [-2.4, 2.1, 6.6]) {
        cylinder(g, 0.038, 0.038, 2.25, [sxS, 2.85, -0.10], ironFenceMat, 6);
      }
      // Subtle weathered concrete wall-top coping + sidewalk contact AO strip (`step_40_shot_1.png`!)
      box(g, [11.75, 0.10, 0.36], [2.1, wallH + 0.05, 0], bank.darkConcrete);
      addWallBaseAOStrip(gd, wallLen, 0.42, [0, 0.165, 0.22], 0);
      addOBB(cx, cz, wallLen, 0.50, wYaw, 2.4);

      // Overhanging leafy mango/bakul courtyard tree right behind `60 Babu Khan Rd` wall framing Thyroid Board cleanly (`step_40_shot_1.png`!)
      tripoFoliage.add(TRIPO_BAKUL_URL, -180.6, 0.22, -474.0, 7.6, 1.4, { swayAmp: 0.024, maxDist: 215 });
    }

    // E) AUTHENTIC BABU KHAN RD OVERHEAD CATENARY CABLE BUNDLES + POLE POSTER WRAPS + WZPDCL METERS (`step_20`, `step_24`, `step_34`, `step_42`)
    {
      const addBabuWire = (ax, ay, az, bx, by, bz, sag = 0.42) => {
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5, my = (ay + by) * 0.5 - sag;
        let px0 = ax, py0 = ay, pz0 = az;
        for (let s = 1; s <= 5; s++) {
          const t = s / 5, omt = 1 - t;
          const nx = omt * omt * ax + 2 * omt * t * mx + t * t * bx;
          const ny = omt * omt * ay + 2 * omt * t * my + t * t * by;
          const nz = omt * omt * az + 2 * omt * t * mz + t * t * bz;
          rodBetween(staticG, [px0, py0, pz0], [nx, ny, nz], 0.013, bkCableMat, 4);
          px0 = nx; py0 = ny; pz0 = nz;
        }
      };
      // East-side concrete poles matching `step_32` & `step_42`
      for (const [epx, epz] of [[-168.5, -445.5], [-166.2, -469.5]]) {
        cylinder(staticG, 0.095, 0.135, 8.6, [epx, 4.3, epz], bank.darkConcrete, 8);
        decorateCorridorPole(dynamicG, epx, epz, 0.11, Math.round(Math.abs(epz)));
        addCircle(epx, epz, 0.20, 8.6);
      }
      // Photoreal academic poster sleeves, WZPDCL 440V meter boxes & nighttime warm LED streetlight arms + volumetric cones on Commerce College poles (`commerce_08`!)
      for (const [ppx, ppz, sideX] of [
        [-179.0, -450.2, 0.18], [-175.6, -469.2, 0.18], [-168.5, -445.5, -0.18], [-166.2, -469.5, -0.18],
      ]) {
        cylinder(dynamicG, 0.140, 0.148, 1.95, [ppx, 1.25, ppz], asadPosterMat, 10);
        const mbB = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.22), bkWzpdclMat);
        mbB.position.set(ppx + sideX, 2.58, ppz);
        mbB.rotation.y = 0.11; mbB.castShadow = true; dynamicG.add(mbB);
        const armDir = sideX > 0 ? 1.55 : -1.55;
        rodBetween(staticG, [ppx, 8.15, ppz], [ppx + armDir, 8.55, ppz], 0.030, ironFenceMat, 6);
        box(dynamicG, [0.40, 0.07, 0.20], [ppx + armDir, 8.50, ppz], bank.lampGlow, { castShadow: false });
        addStreetlampHalo(dynamicG, ppx + armDir, 8.46, ppz);
        addWarmLightSpill(dynamicG, ppx + armDir, 0.012, ppz, 7.2, 7.2, 0, 0.03, 0.52);
      }
      for (const [hW, sag] of [[7.95, 0.34], [7.45, 0.46], [6.95, 0.56]]) {
        addBabuWire(-179.0, hW, -450.2, -168.5, hW, -445.5, sag);
        addBabuWire(-175.6, hW, -469.2, -166.2, hW, -469.5, sag);
        addBabuWire(-179.0, hW, -450.2, -175.6, hW, -469.2, sag + 0.15);
        addBabuWire(-168.5, hW, -445.5, -166.2, hW, -469.5, sag + 0.15);
      }
      // Diagonal service drop-wires from Babu Khan poles into M/S Asad roof & Commerce College Guard Room (`step_20` & `step_24`!)
      addBabuWire(-179.0, 6.95, -450.2, -183.4, 3.92, -455.5, 0.28);
      addBabuWire(-168.5, 6.95, -445.5, -161.2, 3.18, -448.8, 0.24);
      // Tall Khulna Coconut Palms framing the Babu Khan Rd North skyline (`step_34_shot_1.png`!)
      addCoconutPalm(-174.5, -497.5, 12.2, 0.35, -0.25);
      addCoconutPalm(-159.4, -504.6, 11.8, -0.25, 0.25);
    }
  }

  // Custom Shamsur Rahman Rd South-Wall Diagnostic Entrance & Signboard on `সন্ধানী ক্লিনিক` (closes bare ground-floor flank in `commerce_06`!)
  const addShandhaniSideDetail = (g, dg, dims) => {
    addCommercialSideAndBackDetail(g, dg, dims);
    const { w, d } = dims;
    // South ground-floor wall (`lx = -w * 0.5`) faces Shamsur Rahman Rd T-junction!
    box(g, [0.12, 2.75, 4.4], [-w * 0.5 - 0.04, 1.52, 0.4], bank.glassClearTint);
    box(g, [0.16, 2.85, 0.12], [-w * 0.5 - 0.06, 1.52, -1.80], ironFenceMat);
    box(g, [0.16, 2.85, 0.12], [-w * 0.5 - 0.06, 1.52, 0.40], ironFenceMat);
    box(g, [0.16, 2.85, 0.12], [-w * 0.5 - 0.06, 1.52, 2.60], ironFenceMat);
    box(g, [0.42, 0.14, 4.8], [-w * 0.5 - 0.20, 0.12, 0.4], bank.marbleWhite);
    addSignBox(dg, bank, {
      title: 'সন্ধানী ডায়াগনস্টিক · ৬০ বাবু খান রোড',
      subtitle: 'ডিজিটাল এক্স-রে · আল্ট্রাসোনোগ্রাম · থাইরয়েড ল্যাব',
      bg: '#0c4a6e', fg: '#ffffff', accent: '#fde047', width: 560, height: 120, align: 'center',
    }, [-w * 0.5 - 0.18, 3.28, 0.4], -Math.PI * 0.5, 5.2, 0.88);
  };

  const streetRowBuildings = [
    // 4-Story Grey-White Concrete Building behind `60 Babu Khan Rd` Walled Plot (`সন্ধানী ক্লিনিক ও ডায়াগনস্টিক সেন্টার`, `step_34` & `step_40`!)
    { cx: -188.5, cz: -482.0, rotY: Math.PI * 0.5 + 0.12, w: 21.5, d: 10.0, floors: 4, wall: bank.crispWhite, acc: bank.acpBlue, seed: 827,
      customBuild: addShandhaniSideDetail,
      bays: [
        { kind: 'glass', interiorKind: 'diagnostic', title: 'সন্ধানী ক্লিনিক ও ডায়াগনস্টিক সেন্টার', sub: '৬০ বাবু খান রোড · কমার্স কলেজের সামনে, খুলনা', bg: '#0c4a6e', emblem: 'medcross' },
        { kind: 'glass', interiorKind: 'pharm', title: 'সন্ধানী ২৪ ঘণ্টা মডেল ফার্মেসী', sub: 'MEDICINE · DIGITAL X-RAY · THYROID LAB', bg: '#065f46', emblem: 'medcross' },
      ],
      rooftopBillboard: { w: 13.5, h: 4.8, variant: 0 } },
    // Real Google Maps landmark: `জুবায়ের বেকারি এন্ড কনফেকশনারি` on Babu Khan Rd West between Shamsur Rahman Rd & Upper Jessore Rd (`z = -498.5`)
    { cx: -185.2, cz: -498.5, rotY: Math.PI * 0.5 + 0.12, w: 16.0, d: 9.6, floors: 3, wall: colonialCreamMat, acc: bank.acpOrange, seed: 831,
      bays: [
        { kind: 'glass', interiorKind: 'sweets', title: 'জুবায়ের বেকারি এন্ড কনফেকশনারি', sub: 'JABAYER BAKERY · BABU KHAN RD', bg: '#7c2d12' },
        { kind: 'glass', interiorKind: 'dept_store', title: 'বাগমারি অফসেট প্রেস ও বাইন্ডিং', sub: 'THESIS BINDING · LASER PRINT', bg: '#1e3a8a' },
      ] },
    // Shamsur Rahman Road West Flanking Buildings (closes lane sightlines looking West down Shamsur Rahman Rd in `step_24` & `step_42`!)
    { cx: -206.0, cz: -457.5, rotY: Math.PI, w: 17.0, d: 9.2, floors: 3, wall: colonialCreamMat, acc: bank.acpEmerald, seed: 829,
      bays: [
        { kind: 'glass', interiorKind: 'dept_store', title: 'শামসুর রহমান রোড কনফেকশনারী ও স্টোর', sub: 'SHAMSUR RAHMAN ROAD · KHULNA', bg: '#064e3b' },
        { kind: 'shutter', title: 'খুলনা কম্পিউটার কম্পোজ ও ফটোকপি', sub: 'PRINT · SCAN · LAMINATING', bg: '#1e293b' },
      ] },
    { cx: -207.5, cz: -473.5, rotY: 0, w: 17.5, d: 9.2, floors: 4, wall: bank.garibSandWall, acc: bank.acpBlue, seed: 830,
      bays: [
        { kind: 'glass', interiorKind: 'pharm', title: 'ন্যাশনাল হোমিও ও ডায়াগনস্টিক', sub: 'SHAMSUR RAHMAN ROAD · KHULNA', bg: '#1e3a8a', emblem: 'medcross' },
        { kind: 'glass', interiorKind: 'dept_store', title: 'কমার্স বুক কর্নার ও স্টেশনারী', sub: 'BOOKS · NOTEBOOKS · GUIDES', bg: '#7c2d12' },
      ] },
    // Babu Khan Rd South Leg (South of Char Rasta More)
    { cx: -199.0, cz: -336.0, rotY: Math.PI * 0.5 + 0.05, w: 18.0, d: 9.6, floors: 3, wall: colonialCreamMat, acc: bank.acpEmerald, seed: 833,
      bays: [
        { kind: 'glass', interiorKind: 'dept_store', title: 'বাবু খান রোড জেনারেল স্টোর ও টেইলার্স', sub: 'BABU KHAN RD SOUTH · KHULNA', bg: '#064e3b' },
        { kind: 'shutter', title: 'খুলনা পেপার ও স্টেশনারি ডিপো', sub: 'WHOLESALE PAPER', bg: '#1e293b' },
      ] },
    // Far South Babu Khan Rd Urban Horizon Continuity (West & East sides closing bare green terrain in `junction_06` & `junction_08`!)
    { cx: -201.5, cz: -311.0, rotY: Math.PI * 0.5 + 0.08, w: 19.5, d: 9.6, floors: 4, wall: bank.garibSandWall, acc: bank.acpBlue, seed: 861,
      bays: [
        { kind: 'glass', interiorKind: 'sweets', title: 'বিক্রমপুর মিষ্টান্ন ও কনফেকশনারী', sub: 'BABU KHAN RD SOUTH · KHULNA', bg: '#7c2d12' },
        { kind: 'glass', interiorKind: 'elec', title: 'খুলনা আইটি ও প্রিন্টিং প্রেস', sub: 'OFFSET PRINT · DIGITAL SIGN', bg: '#1e3a8a' },
      ] },
    { cx: -171.5, cz: -308.0, rotY: -Math.PI * 0.5 + 0.08, w: 19.5, d: 9.6, floors: 4, wall: bank.crispWhite, acc: bank.acpMaroon, seed: 863,
      bays: [
        { kind: 'glass', interiorKind: 'pharm', title: 'আম্বিয়া ফার্মেসী ও কেয়ার সেন্টার', sub: '24H MEDICINE · BABU KHAN RD', bg: '#065f46', emblem: 'medcross' },
        { kind: 'glass', interiorKind: 'dept_store', title: 'খান বাহাদুর সুপার মার্কেট', sub: 'GROCERY · COSMETICS · GIFT', bg: '#7f1d1d' },
      ] },
    // Far West South Central Rd Horizon (South & North sides past SW Brick House & NW Shishu Paribar — closes bare horizon in `junction_03` & `junction_06`!)
    { cx: -222.5, cz: -375.5, rotY: Math.PI, w: 19.5, d: 9.6, floors: 4, wall: colonialCreamMat, acc: bank.acpBlue, seed: 865,
      bays: [
        { kind: 'glass', interiorKind: 'dept_store', title: 'করোনেশন স্কুল মোড় সুপার মার্কেট', sub: 'SOUTH CENTRAL RD WEST · KHULNA', bg: '#1e3a8a' },
        { kind: 'glass', interiorKind: 'diagnostic', title: 'খুলনা ফার্মা ও ডায়াগনস্টিক', sub: 'PATHOLOGY · DIGITAL X-RAY', bg: '#0c4a6e', emblem: 'medcross' },
      ] },
    { cx: -234.0, cz: -401.0, rotY: 0, w: 19.0, d: 9.8, floors: 4, wall: bank.modernWhite, acc: bank.acpOrange, seed: 867,
      bays: [
        { kind: 'glass', interiorKind: 'dept_store', title: 'পশ্চিম সাউথ সেন্ট্রাল প্লাজা', sub: 'TEXTILE · TAILORS · FOOTWEAR', bg: '#9a3412' },
        { kind: 'shutter', title: 'নূরজাহান বস্ত্র বিতান ও ফ্যাশন', sub: 'SAREE · THREE-PIECE · PANJABI', bg: '#1e293b' },
      ] },
    // Far West South Central Rd Terminus Backdrop (cleanly past road end x = -244; closes open grass gap straight West in `junction_02` & `junction_03`!)
    { cx: -255.0, cz: -387.8, rotY: Math.PI * 0.5, w: 24.0, d: 10.0, floors: 5, wall: colonialCreamMat, acc: bank.acpBlue, seed: 868,
      bays: [
        { kind: 'glass', interiorKind: 'dept_store', title: 'করোনেশন মোড় সেন্ট্রাল কমপ্লেক্স', sub: 'SOUTH CENTRAL ROAD WEST · KHULNA', bg: '#1e3a8a' },
        { kind: 'glass', interiorKind: 'pharm', title: 'সিটি মডেল ফার্মেসী ও ল্যাব', sub: '24H MEDICINE · DIAGNOSTIC', bg: '#065f46', emblem: 'medcross' },
      ],
      rooftopBillboard: { w: 14.0, h: 4.8, variant: 0 } },
    // Far South Babu Khan Rd Terminus Backdrop (cleanly past road end z = -286; closes open horizon gap straight South in `junction_08`!)
    { cx: -190.5, cz: -273.5, rotY: Math.PI + 0.08, w: 22.0, d: 9.8, floors: 4, wall: bank.garibSandWall, acc: bank.acpMaroon, seed: 864,
      bays: [
        { kind: 'glass', interiorKind: 'sweets', title: 'ময়লাপোতা লিংক প্লাজা ও সুপার মার্ট', sub: 'BABU KHAN ROAD SOUTH · KHULNA', bg: '#7f1d1d' },
        { kind: 'glass', interiorKind: 'elec', title: 'খুলনা ইলেকট্রনিক্স ও মোবাইল হাউস', sub: 'AC · FRIDGE · SMARTPHONE', bg: '#0c4a6e' },
      ] },
    // Open 4-Way Babu Khan Rd × Upper Jessore Rd × Shamsur Rahman Rd Corner Framing (100% CLEAR of ALL roadways!)
    // NW Corner (North of Shamsur Rahman Rd z=-516, West of Babu Khan Rd North x=-165)
    { cx: -187.5, cz: -531.0, rotY: 0, w: 18.0, d: 9.2, floors: 4, wall: bank.garibSandWall, acc: bank.acpEmerald, seed: 869,
      bays: [
        { kind: 'glass', interiorKind: 'elec', title: 'খুলনা কম্পিউটার সিটি ও ল্যাপটপ জোন', sub: 'UPPER JESSORE RD × BABU KHAN RD', bg: '#0f172a' },
        { kind: 'glass', interiorKind: 'dept_store', title: 'আপার যশোর রোড কমার্শিয়াল কমপ্লেক্স', sub: 'BOOKS · STATIONERY · OFFICE', bg: '#064e3b' },
      ] },
    // NE Side (Set cleanly back behind the 105m North weathered compound wall z=-525.2 with realistic courtyard setback!)
    { cx: -138.0, cz: -536.6, rotY: 0, w: 22.0, d: 9.2, floors: 5, wall: bank.crispWhite, acc: bank.acpBlue, seed: 871,
      bays: [
        { kind: 'glass', interiorKind: 'atm', title: 'আপার যশোর রোড কর্পোরেট প্লাজা', sub: 'NEAR CIRCUIT HOUSE MAIDAN · KHULNA', bg: '#1e3a8a', emblem: 'dbbl' },
        { kind: 'glass', interiorKind: 'dept_store', title: 'সোনালী চেম্বার ও সুপার মার্ট', sub: 'UPPER JESSORE ROAD · KHULNA', bg: '#0c4a6e' },
      ],
      rooftopBillboard: { w: 14.0, h: 4.8, variant: 1 } },
    // Mid-North Residential/Commercial Block cleanly behind the 105m compound wall (no duplicate Young Boys Club sign!)
    { cx: -108.0, cz: -536.8, rotY: 0, w: 18.0, d: 9.0, floors: 3, wall: colonialCreamMat, acc: bank.acpEmerald, seed: 873,
      bays: [
        { kind: 'glass', interiorKind: 'dept_store', title: 'হাদিস পার্ক লিংক ম্যানসন', sub: 'UPPER JESSORE ROAD · KHULNA', bg: '#065f46' },
        { kind: 'glass', interiorKind: 'malta_tea', title: 'সার্কিট হাউজ স্পোর্টস ও টি লাউঞ্জ', sub: 'CRICKET · FOOTBALL · NEAR বড় মাঠ', bg: '#1e3a8a' },
      ] },
    // Haji Mohsin Rd North East & West Row Buildings (harmonious 3–4 stories with full 360° windows!)
    { cx: 14.5, cz: -384.0, rotY: -Math.PI * 0.5, w: 18.0, d: 9.6, floors: 4, wall: colonialCreamMat, acc: bank.acpMaroon, seed: 835,
      bays: [
        { kind: 'glass', interiorKind: 'dept_store', title: 'হাজী মহসিন সুপার শপ ও গ্রোসারি', sub: 'HAJI MOHSIN RD NORTH', bg: '#7f1d1d' },
        { kind: 'shutter', title: 'খুলনা ইলেকট্রিক ও সোলার সিস্টেম', sub: 'IPS · BATTERY · WIRE', bg: '#1e293b' },
      ] },
    { cx: 13.5, cz: -434.0, rotY: -Math.PI * 0.5, w: 18.0, d: 9.6, floors: 3, wall: bank.modernWhite, acc: bank.acpEmerald, seed: 839,
      bays: [
        { kind: 'glass', interiorKind: 'malta_tea', title: 'মহসিন মোড় কফি ও স্ন্যাক্স কর্নার', sub: 'HAJI MOHSIN NORTH', bg: '#064e3b' },
        { kind: 'glass', interiorKind: 'pharm', title: 'নূরজাহান ফার্মেসী ও মেডিকেল হল', sub: '24H MEDICINE', bg: '#0f766e' },
      ] },
    { cx: 13.5, cz: -468.0, rotY: -Math.PI * 0.5, w: 17.0, d: 9.6, floors: 4, wall: bank.garibSandWall, acc: bank.acpBlue, seed: 843,
      bays: [
        { kind: 'glass', interiorKind: 'atm', title: 'ডাচ-বাংলা ব্যাংক ফাস্ট ট্র্যাক', sub: 'UPPER JESSORE LINK', bg: '#1e3a8a', emblem: 'dbbl' },
        { kind: 'glass', interiorKind: 'sweets', title: 'যশোর রোড সুইটস ও বেকারী', sub: 'FRESH MISHTI · CAKE', bg: '#7c2d12' },
      ] },
    { cx: -21.0, cz: -388.0, rotY: Math.PI * 0.5, w: 17.5, d: 9.6, floors: 3, wall: bank.crispWhite, acc: bank.acpRed, seed: 847,
      bays: [
        { kind: 'glass', interiorKind: 'kabab', title: 'চাঁদনী হোটেল ও কাবাব কর্নার', sub: 'HAJI MOHSIN RD WEST', bg: '#991b1b' },
        { kind: 'shutter', title: 'বিজয় টেইলার্স ও ফ্যাব্রিক্স', sub: 'BLAZER · SHIRT', bg: '#1e293b' },
      ] },
    { cx: -22.5, cz: -442.0, rotY: Math.PI * 0.5, w: 19.0, d: 9.8, floors: 3, wall: colonialCreamMat, acc: bank.acpBlue, seed: 851,
      bays: [
        { kind: 'glass', interiorKind: 'dept_store', title: 'কমার্স কলেজ পূর্বাঞ্চল বুক সেন্টার', sub: 'ALL ACADEMIC TEXTBOOKS', bg: '#1e3a8a' },
        { kind: 'glass', interiorKind: 'elec', title: 'নিউ টেক আইটি ও কম্পিউটার ল্যাব', sub: 'MS OFFICE · WEB TRAINING', bg: '#0f172a' },
      ] },
    { cx: -31.5, cz: -474.0, rotY: Math.PI * 0.5, w: 17.5, d: 9.6, floors: 3, wall: bank.modernWhite, acc: bank.acpEmerald, seed: 855,
      bays: [
        { kind: 'glass', interiorKind: 'diagnostic', title: 'খুলনা ডায়াগনস্টিক ও ডেন্টাল কেয়ার', sub: 'UPPER JESSORE CORRIDOR', bg: '#064e3b', emblem: 'medcross' },
        { kind: 'glass', interiorKind: 'rice_hotel', title: 'আপার যশোর ফুড কোর্ট', sub: 'BREAKFAST · LUNCH · DINNER', bg: '#7c2d12' },
      ] },
    // (Removed old road-blocking backdrop building at cx=-6.5, cz=-522.5 so Upper Jessore Rd & Haji Mohsin Rd North open directly onto Khulna Circuit House Maidan / বড় মাঠ!)
  ];

  for (const b of streetRowBuildings) {
    buildSatrastaMultiBayBuilding(staticG, dynamicG, bank, addOBB, addWalkableSlab, {
      cx: b.cx, cz: b.cz, rotY: b.rotY, w: b.w, d: b.d, floors: b.floors,
      wallMat: b.wall, accentMat: b.acc, bays: b.bays,
      rooftopBillboard: b.rooftopBillboard || null, seed: b.seed,
      customBuild: b.customBuild || addCommercialSideAndBackDetail,
    });
  }

  addSidewalkStandee(staticG, dynamicG, bank, {
    x: -172.2, z: -405.2, yaw: -Math.PI * 0.5 + 0.08, title: 'বই ও ফটোকপি', sub: 'অনিয়া বুক সেন্টার!',
    bgTop: '#dbeafe', bgBot: '#93c5fd', fg: '#1e3a8a',
    photoRel: 'assets/commerce_college/textures/book_depot_interior.webp',
  });
  addSidewalkStandee(staticG, dynamicG, bank, {
    x: -64.4, z: -467.8, yaw: -Math.PI * 0.5, title: 'সিঙ্গারা-সমুচা', sub: 'মাত্র ১০ টাকা!',
    bgTop: '#dcfce7', bgBot: '#86efac', fg: '#064e3b',
    photoRel: 'assets/commerce_college/textures/canteen_counter.webp',
  });

  // Outdoor Bookstore Textbook Display Rack outside `অনিয়া বুক সেন্টার`, Bistro Umbrella Table outside `Chef De Dolce` & Fallen Tropical Petals at Babu Khan More!
  {
    // 1. Slanted Teakwood BCS/Honours Textbook Display Rack outside `অনিয়া বুক সেন্টার` (`junction_05`, `junction_07`)
    const rkG = new THREE.Group();
    rkG.position.set(-171.3, 0.16, -405.8);
    rkG.rotation.y = -Math.PI * 0.5 + 0.08;
    box(rkG, [1.28, 1.18, 0.42], [0, 0.59, 0], teakWoodMat);
    const bkCols = [bank.acpBlue, bank.acpRed, bank.acpYellow, bank.acpEmerald];
    for (let r = 0; r < 3; r++) {
      box(rkG, [1.20, 0.04, 0.36], [0, 0.28 + r * 0.34, 0.04], lightWoodMat);
      for (let b = 0; b < 5; b++) {
        box(rkG, [0.19, 0.24, 0.05], [-0.46 + b * 0.23, 0.41 + r * 0.34, 0.16], bkCols[(r + b) % bkCols.length]).rotation.x = -0.20;
      }
    }
    staticG.add(rkG);

    // 2. Burgundy-and-Cream Outdoor Café Patio Umbrella + Marble Bistro Table + Coffee Cups outside `Chef De Dolce` (`junction_06`)
    const cfG = new THREE.Group();
    cfG.position.set(-190.7, 0.16, -356.2);
    cylinder(cfG, 0.48, 0.48, 0.05, [0, 0.74, 0], bank.marbleWhite, 14);
    cylinder(cfG, 0.05, 0.18, 0.72, [0, 0.36, 0], bank.stainlessChrome, 8);
    cylinder(cfG, 0.026, 0.026, 2.25, [0, 1.12, 0], bank.stainlessChrome, 6);
    const cfUmb = new THREE.Mesh(new THREE.ConeGeometry(1.18, 0.42, 10), bank.acpMaroon);
    cfUmb.position.set(0, 2.28, 0); cfG.add(cfUmb);
    const cfTrim = new THREE.Mesh(new THREE.ConeGeometry(1.20, 0.12, 10), colonialCreamMat);
    cfTrim.position.set(0, 2.11, 0); cfG.add(cfTrim);
    for (const cxC of [-0.18, 0.18]) {
      cylinder(cfG, 0.042, 0.032, 0.08, [cxC, 0.80, 0.06], bank.crispWhite, 8);
    }
    staticG.add(cfG);
    addCircle(-190.7, -356.2, 0.56, 2.4);

    // 3. Natural Fallen Crimson Krishnachura Petals & Golden Bakul Leaves on SE Pioneer & NW Shishu Paribar brick aprons (`junction_04`, `junction_08`)
    const jPetMat = new THREE.MeshStandardMaterial({ color: 0xd94520, roughness: 0.82, side: THREE.DoubleSide });
    const jLeafMat = new THREE.MeshStandardMaterial({ color: 0xb48234, roughness: 0.88, side: THREE.DoubleSide });
    const jPetGeo = new THREE.CircleGeometry(0.038, 6);
    jPetGeo.rotateX(-Math.PI * 0.5);
    jPetGeo.scale(1.4, 1, 0.65);
    const rndJ = seeded(40988);
    for (const [cxP, czP] of [[-172.6, -378.8], [-188.6, -396.4]]) {
      for (let k = 0; k < 22; k++) {
        const ang = rndJ() * Math.PI * 2;
        const rad = 0.4 + rndJ() * 2.4;
        const pM = new THREE.Mesh(jPetGeo, k % 3 === 0 ? jLeafMat : jPetMat);
        pM.position.set(cxP + Math.cos(ang) * rad, 0.168, czP + Math.sin(ang) * rad);
        pM.rotation.y = rndJ() * Math.PI * 2;
        staticG.add(pM);
      }
    }
  }

  // Merge all static corridor & collegiate campus geometry in one shot for locked 60+ FPS!
  mergeStaticMeshes(staticG);

  // ============================================================================
  // 6) ASYNC REAL 3D .GLB ENHANCEMENTS (3D GRASS CLUMPS, KRISHNACHURA TREES, RICKSHAWS, CNGS & BIKES)
  // ============================================================================
  // (`glbLoader` hoisted above for early rigged human NPC loading!)

  // 6a. GPU-Instanced 3D Lush Grass Clumps across Commerce College & Pioneer College Gardens!
  glbLoader.load('./assets/alia_grass_clumps.glb', (gltf) => {
    const templates = [];
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((ch) => {
      if (!ch.isMesh || !ch.geometry) return;
      const geom = ch.geometry.clone();
      geom.computeBoundingBox();
      const bb = geom.boundingBox;
      if (bb) geom.translate(-(bb.min.x + bb.max.x) * 0.5, -bb.min.y, -(bb.min.z + bb.max.z) * 0.5);
      const sm = Array.isArray(ch.material) ? ch.material[0] : ch.material;
      const mat = new THREE.MeshStandardMaterial({
        map: sm?.map || null,
        color: sm?.map ? 0xffffff : 0x3f7d24,
        roughness: 0.85,
        side: THREE.DoubleSide,
      });
      templates.push({ geom, mat });
    });
    if (!templates.length) return;
    const rnd = seeded(195307);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const perClump = 110;
    for (const { geom, mat } of templates) {
      const inst = new THREE.InstancedMesh(geom, mat, perClump);
      for (let i = 0; i < perClump; i++) {
        // 75% on Commerce College green field, 25% on Pioneer College South garden
        let gx, gz;
        if (i < perClump * 0.75) {
          gx = -158.0 + rnd() * 64.0;
          gz = i % 2 === 0 ? (-499.0 + rnd() * 34.0) : (-448.0 + rnd() * 20.0);
          if (Math.abs(gx - (-118.0)) < 4.5) gx -= 8.0;
        } else {
          // Pioneer College green lawns ONLY (front-left scalloped garden + rear central rectangular green lawn!)
          const pCosG = Math.cos(2.9226), pSinG = Math.sin(2.9226);
          const inRearLawn = i % 3 !== 0;
          const lxG = inRearLawn ? (-15.5 + rnd() * 19.0) : (-10.2 + rnd() * 7.2);
          const lzG = inRearLawn ? (-37.0 + rnd() * 16.5) : (0.5 + rnd() * 13.0);
          gx = -142.0 + lxG * pCosG + lzG * pSinG;
          gz = -355.5 - lxG * pSinG + lzG * pCosG;
        }
        dummy.position.set(gx, 0.14, gz);
        dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
        dummy.scale.set(1.55 + rnd() * 0.75, 0.085 + rnd() * 0.045, 1.55 + rnd() * 0.75);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
        col.setHSL(0.27 + (rnd() - 0.5) * 0.04, 0.28 + rnd() * 0.14, 0.76 + rnd() * 0.18);
        inst.setColorAt(i, col);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      dynamicG.add(inst);
    }
  });

  // 6b. Real Blooming 3D Krishnachura Trees (`krishnachura_tree.glb`) on Commerce & Pioneer Campuses!
  glbLoader.load('./assets/krishnachura_tree.glb', (gltf) => {
    const tpl = gltf.scene;
    tpl.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(tpl);
    const sz = new THREE.Vector3();
    b3.getSize(sz);
    tpl.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = false;
      ch.receiveShadow = true;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const mt of mats) {
        if (!mt) continue;
        if (mt.transparent || mt.alphaMap || ch.name.includes('Foliage') || (mt.name && mt.name.includes('Canopy'))) {
          mt.transparent = false;
          mt.alphaTest = 0.32;
          mt.side = THREE.DoubleSide;
          mt.depthWrite = true;
        }
        mt.roughness = 0.72;
        mt.needsUpdate = true;
      }
    });
    mergeStaticMeshes(tpl);
    const baseH = Math.max(0.1, sz.y);
    for (const [kx, kz, th, ry] of [
      [-142.0, -441.0, 9.2, 0.4],  // SW corner of Commerce College central field (`step_20`!)
      [-68.5, -432.5, 9.8, 2.1],   // SE lush shade tree belt framing 4F Finance & Banking Bldg (`step_20`!)
      [-148.2, -370.8, 9.8, 1.3],  // Pioneer Women's College Right/West Canopy above Gate & SMC Shed (`step_30.png`)
      [-142.5, -390.8, 8.4, 2.5],  // Opposite North-side Jali Compound Spreading Tree (`step_34.png`)
      [-10.2, -371.5, 8.8, 0.9],   // Haji Mohasin Rd North West blooming Krishnachura behind Tanha 3F building (`haji_04`!)
      [8.8, -284.0, 9.2, 1.8],     // Haji Mohasin Rd South East overarching crimson canopy (`haji_03`!)
      [-9.2, -276.0, 9.0, 0.5],    // Haji Mohasin Rd South West overarching crimson canopy (`haji_03`!)
      [-205.5, -404.0, 8.8, 2.2],  // NW Shishu Paribar West-courtyard blooming Krishnachura framing Heritage Pediment without blocking it (`junction_03`)!
    ]) {
      const tr = tpl.clone(true);
      const s = th / baseH;
      tr.scale.setScalar(s);
      tr.rotation.y = ry;
      tr.position.set(kx, 0.14 - b3.min.y * s, kz);
      dynamicG.add(tr);
      addCircle(kx, kz, 0.42, th);
    }
  });

  // 6c. Cached GLB loader, Low-mode mega-poly deferring & per-vehicle distance culling for Parked Rickshaws, CNGs, Motorcycles & Bicycles!
  const _propVehicleGlbCache = new Map();
  const parkedVehicleEntries = [];
  function loadCachedPropVehicleGLB(url, onReady) {
    let entry = _propVehicleGlbCache.get(url);
    if (!entry) {
      entry = { tpl: null, maxHoriz: 1, callbacks: [] };
      _propVehicleGlbCache.set(url, entry);
      glbLoader.load(url, (gltf) => {
        const tpl = gltf.scene;
        tpl.updateMatrixWorld(true);
        const b3 = new THREE.Box3().setFromObject(tpl);
        const sz = new THREE.Vector3();
        b3.getSize(sz);
        entry.maxHoriz = Math.max(sz.x, sz.z, 0.01);
        tpl.traverse((ch) => {
          if (ch.isMesh) { ch.castShadow = false; ch.receiveShadow = true; }
        });
        mergeStaticMeshes(tpl);
        entry.tpl = tpl;
        const cbs = entry.callbacks;
        entry.callbacks = [];
        for (let i = 0; i < cbs.length; i++) cbs[i](tpl, entry.maxHoriz);
      });
    }
    if (entry.tpl) onReady(entry.tpl, entry.maxHoriz);
    else entry.callbacks.push(onReady);
  }

  function placeParkedVehicleGLB(url, targetLen, placements) {
    const isMegaPolyVeh = /bangladeshi_cng|bike_125cc|pulsar/i.test(url);
    const startLoad = () => loadCachedPropVehicleGLB(url, (tpl, maxHoriz) => {
      const s = targetLen / maxHoriz;
      for (const [vx, vy, vz, ry, rCol] of placements) {
        const inst = tpl.clone(true);
        inst.scale.setScalar(s);
        inst.rotation.y = ry;
        inst.updateMatrixWorld(true);
        const sb = new THREE.Box3().setFromObject(inst);
        const sc = new THREE.Vector3();
        sb.getCenter(sc);
        inst.position.set(vx - sc.x, vy - sb.min.y, vz - sc.z);
        dynamicG.add(inst);
        parkedVehicleEntries.push({ obj: inst, x: vx, z: vz });
        // On Low (512MB iGPU), tightly distance-cull parked vehicles (and skip mega-poly VRAM upload until Med/High/Ultra)!
        registerLowDistCull(inst, vx, vz, isMegaPolyVeh ? 0 : 34);
        // Crisp dark AO ground contact shadow beneath every parked 3D vehicle!
        const sh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
        sh.scale.set(Math.max(1.1, targetLen * 0.55), 1, Math.max(1.2, targetLen * 1.02));
        sh.rotation.y = ry;
        sh.position.set(vx, vy + 0.015, vz);
        dynamicG.add(sh);
        registerLowDistCull(sh, vx, vz, isMegaPolyVeh ? 0 : 34);
        if (rCol > 0) addCircle(vx, vz, rCol, 2.2);
      }
    });
    if (isMegaPolyVeh) runOrDeferMegaPoly(startLoad);
    else startLoad();
  }

  // Real 3D Photorealistic Bangladeshi Pedal Cargo Vans (`bangladeshi_cargo_van.glb`) with Rich Organic Flatbed Produce & Umbrellas!
  glbLoader.load('./assets/bangladeshi_cargo_van.glb', (gltf) => {
    const tpl = gltf.scene;
    tpl.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(tpl);
    const sz = new THREE.Vector3();
    b3.getSize(sz);
    const s = 2.40 / Math.max(sz.x, sz.z, 0.01);
    tpl.traverse((ch) => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; } });
    mergeStaticMeshes(tpl);

    const bskMat = new THREE.MeshStandardMaterial({ color: 0xa1804e, roughness: 0.88 });
    const bskRimMat = new THREE.MeshStandardMaterial({ color: 0x6b4f2a, roughness: 0.90 });
    const sackBurlapMat = new THREE.MeshStandardMaterial({ color: 0xc4a77d, roughness: 0.94 });
    const leafDarkMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.78, side: THREE.DoubleSide });
    const leafBrightMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.74, side: THREE.DoubleSide });
    const leafStemMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.76, side: THREE.DoubleSide });
    const melonMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.42 });
    const tomatoMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });
    const mangoMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.44 });
    const guavaMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.48 });
    const brinjalMat = new THREE.MeshStandardMaterial({ color: 0x581c87, roughness: 0.36 });

    const addWovenBasket = (parentG, bx, by, bz, r = 0.24, h = 0.18, fillCols = [mangoMat]) => {
      cylinder(parentG, r, r * 0.72, h, [bx, by + h * 0.5, bz], bskMat, 12);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 6, 14), bskRimMat);
      rim.rotation.x = Math.PI * 0.5; rim.position.set(bx, by + h, bz); parentG.add(rim);
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rr = i === 8 ? 0.0 : r * 0.52;
        const fr = new THREE.Mesh(new THREE.SphereGeometry(0.044, 7, 5), fillCols[i % fillCols.length]);
        fr.scale.set(1.15, 0.92, 1.0);
        fr.position.set(bx + Math.cos(a) * rr, by + h + (i === 8 ? 0.05 : 0.015), bz + Math.sin(a) * rr);
        parentG.add(fr);
      }
    };

    const addVendorUmbrella = (parentG, ux, uy, uz) => {
      cylinder(parentG, 0.024, 0.024, 1.95, [ux, uy + 0.95, uz], bank.stainlessChrome, 6);
      const u1 = new THREE.Mesh(new THREE.ConeGeometry(1.12, 0.40, 10), bank.acpRed);
      u1.position.set(ux, uy + 1.92, uz); parentG.add(u1);
      const u2 = new THREE.Mesh(new THREE.ConeGeometry(1.14, 0.14, 10), bank.acpBlue);
      u2.position.set(ux, uy + 1.76, uz); parentG.add(u2);
      rodBetween(parentG, [ux, uy + 1.28, uz], [ux + 0.28, uy + 1.28, uz + 0.14], 0.012, bank.brass, 4);
      cylinder(parentG, 0.10, 0.075, 0.025, [ux + 0.26, uy + 1.02, uz + 0.12], bank.brass, 8);
    };

    const coconutGreenMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.44 });
    const coconutLightMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.48 });

    for (const [vx, vy, vz, ry, cargo] of [
      [-5.4, 0.02, -321.5, 0.08, 'sacks'],                       // SW Haji Mohasin Rd curb (`02_sw_building.jpg`)
      [19.6, 0.02, -326.8, -0.289 - Math.PI * 0.5, 'se_melon'],  // SE South Central East (`05_se_east_altapole.jpg`)
      [-52.2, 0.02, -349.65, -0.275 + Math.PI * 0.5, 'fruit'],   // Opposite Choco Park (`06_choco_park_west.jpg`)
      [-96.4, 0.02, -361.4, -0.275 + Math.PI * 0.5, 'veg'],      // Outside Sofol Mishtanna (`08_approach_pioneer.jpg`)
      [-177.5, 0.02, -371.2, 0.05, 'coconut'],                   // SE Babu Khan More Pioneer curb green-coconut & fruit van (`junction_08`!)
    ]) {
      const wrap = new THREE.Group();
      wrap.position.set(vx, vy, vz);
      wrap.rotation.y = ry;
      dynamicG.add(wrap);

      const inst = tpl.clone(true);
      inst.scale.setScalar(s);
      inst.updateMatrixWorld(true);
      const sb = new THREE.Box3().setFromObject(inst);
      const sc = new THREE.Vector3();
      sb.getCenter(sc);
      inst.position.set(-sc.x, -sb.min.y, -sc.z);
      wrap.add(inst);

      const deckY = 0.74;
      const deckZ = -0.36;
      if (cargo === 'sacks') {
        for (let k = 0; k < 4; k++) {
          const sk = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.42, 4, 8), sackBurlapMat);
          sk.rotation.z = Math.PI * 0.5;
          sk.rotation.y = (k % 2) * 0.15;
          sk.position.set((k % 2 - 0.5) * 0.32, deckY + 0.14 + Math.floor(k / 2) * 0.22, deckZ + (k - 1.5) * 0.12);
          wrap.add(sk);
        }
      } else if (cargo === 'se_melon') {
        addVendorUmbrella(wrap, 0, deckY, deckZ);
        for (const [mx, my, mz] of [[-0.24, deckY + 0.12, deckZ - 0.22], [0.16, deckY + 0.12, deckZ - 0.24], [-0.04, deckY + 0.24, deckZ - 0.18]]) {
          const ml = new THREE.Mesh(new THREE.SphereGeometry(0.135, 9, 7), melonMat);
          ml.scale.set(1.18, 0.92, 0.96); ml.position.set(mx, my, mz); wrap.add(ml);
        }
        addWovenBasket(wrap, 0.22, deckY, deckZ + 0.22, 0.22, 0.16, [tomatoMat]);
        addWovenBasket(wrap, -0.22, deckY, deckZ + 0.22, 0.22, 0.16, [guavaMat, mangoMat]);
      } else if (cargo === 'fruit') {
        addVendorUmbrella(wrap, 0, deckY, deckZ);
        addWovenBasket(wrap, -0.24, deckY, deckZ - 0.20, 0.23, 0.17, [mangoMat]);
        addWovenBasket(wrap, 0.24, deckY, deckZ - 0.20, 0.23, 0.17, [tomatoMat]);
        addWovenBasket(wrap, 0.0, deckY, deckZ + 0.24, 0.25, 0.18, [guavaMat, mangoMat]);
      } else if (cargo === 'veg') {
        // Rich organic layered Bangladeshi leafy-greens (`কলমি / লাউ শাক`), bottle gourds (`লাউ`) & brinjals (`বেগুন`)!
        addWovenBasket(wrap, -0.24, deckY, deckZ + 0.28, 0.22, 0.16, [brinjalMat]);
        addWovenBasket(wrap, 0.24, deckY, deckZ + 0.28, 0.22, 0.16, [tomatoMat]);
        const leafGeo = new THREE.PlaneGeometry(0.28, 0.14);
        const lMats = [leafDarkMat, leafBrightMat, leafStemMat];
        for (let i = 0; i < 42; i++) {
          const ang = (i / 42) * Math.PI * 6.0;
          const rad = 0.08 + (i % 7) * 0.058;
          const lf = new THREE.Mesh(leafGeo, lMats[i % 3]);
          lf.position.set(
            Math.cos(ang) * rad * 0.95,
            deckY + 0.08 + (1.0 - rad * 1.4) * 0.26 + (i % 3) * 0.03,
            deckZ - 0.14 + Math.sin(ang) * rad * 1.15,
          );
          lf.rotation.set(-0.55 + (i % 4) * 0.24, ang, (i % 3 - 1) * 0.35);
          wrap.add(lf);
        }
        for (const [gx, gz, gry] of [[-0.22, deckZ - 0.36, 0.4], [0.18, deckZ - 0.38, -0.3]]) {
          const gd = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.22, 4, 8), guavaMat);
          gd.position.set(gx, deckY + 0.12, gz); gd.rotation.set(0.1, gry, 1.35); wrap.add(gd);
        }
      } else if (cargo === 'coconut') {
        // Iconic Khulna tender green-coconut (`ডাব`) & seasonal fruit cargo van with red-blue striped umbrella!
        addVendorUmbrella(wrap, 0, deckY, deckZ);
        for (let ci = 0; ci < 14; ci++) {
          const row = Math.floor(ci / 5);
          const col = ci % 5;
          const cxC = (col - 2) * 0.15 + (row % 2) * 0.06;
          const cyC = deckY + 0.10 + (ci >= 10 ? 0.16 : 0.0);
          const czC = deckZ - 0.28 + row * 0.19;
          const nut = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 6), ci % 2 === 0 ? coconutGreenMat : coconutLightMat);
          nut.scale.set(0.95, 1.22, 0.95);
          nut.rotation.set((ci % 3 - 1) * 0.28, ci * 0.6, (ci % 2 - 0.5) * 0.22);
          nut.position.set(cxC, cyC, czC);
          wrap.add(nut);
        }
        addWovenBasket(wrap, -0.22, deckY, deckZ + 0.28, 0.22, 0.16, [mangoMat]);
        addWovenBasket(wrap, 0.22, deckY, deckZ + 0.28, 0.22, 0.16, [guavaMat, tomatoMat]);
      }

      const sh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
      sh.scale.set(1.25, 1, 2.45);
      sh.position.set(0, 0.015, 0);
      wrap.add(sh);
      registerLowDistCull(wrap, vx, vz, 34);
      addOBB(vx, vz, 1.15, 2.35, ry, 1.4);
    }
  });

  // Real 3D Leafy Overhanging Shrub Canopy (`satrasta_bakul_tree.glb`) over Pioneer College East Wall, 1971 Plaque & Leaning West Tree!
  glbLoader.load('./assets/satrasta_bakul_tree.glb', (gltf) => {
    const tpl = gltf.scene;
    tpl.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(tpl);
    const sz = new THREE.Vector3();
    b3.getSize(sz);
    tpl.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = false;
      ch.receiveShadow = true;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const mt of mats) {
        if (!mt) continue;
        if (mt.transparent || mt.alphaMap) {
          mt.transparent = false;
          mt.alphaTest = 0.35;
          mt.side = THREE.DoubleSide;
          mt.depthWrite = true;
        }
        mt.needsUpdate = true;
      }
    });
    mergeStaticMeshes(tpl);
    const pCosF = Math.cos(2.9226), pSinF = Math.sin(2.9226);
    const pwF = (lx, lz) => [-142.0 + lx * pCosF + lz * pSinF, -355.5 - lx * pSinF + lz * pCosF];
    const baseH = Math.max(0.1, sz.y);
    for (const [lx, ly, lz, targetH, sxMul, ry] of [
      // Dense overhanging green canopy cascading over 1971 Plaque & East Coaching Bays 1–2 (`step_30.png` & `step_48_shot_1.png`!)
      [-5.1, 0.95, 17.5, 2.9, 1.35, 0.4],
      [-7.2, 0.85, 17.4, 3.2, 1.45, 1.9],
      [-9.5, 0.80, 17.4, 3.1, 1.40, 3.4],
      [-11.4, 0.85, 17.5, 2.8, 1.25, 5.1],
    ]) {
      const [wx, wz] = pwF(lx, lz);
      const inst = tpl.clone(true);
      const s = targetH / baseH;
      inst.scale.set(s * sxMul, s, s * sxMul);
      inst.rotation.y = ry;
      inst.position.set(wx, ly - b3.min.y * s, wz);
      dynamicG.add(inst);
    }
  });

  // Real 3D Interactive Terracotta Hibiscus Flower Pots (`khulna_terracotta_pot_plant.glb`, `মাটির টব`) with bump-slide-topple physics!
  glbLoader.load(KHULNA_TERRACOTTA_POT_URL, (gltf) => {
    const tpl = gltf.scene;
    tpl.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(tpl);
    const sz = new THREE.Vector3();
    b3.getSize(sz);
    tpl.traverse((ch) => {
      if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; }
    });
    const s = 0.94 / Math.max(sz.y, 0.1);
    const pCosF = Math.cos(2.9226), pSinF = Math.sin(2.9226);
    const pwF = (lx, lz) => [-142.0 + lx * pCosF + lz * pSinF, -355.5 - lx * pSinF + lz * pCosF];
    const potPlacements = [
      // Exact row of terracotta clay flowerpots lining the outer driveway base of the scalloped light-blue fence (`CIHM0ogKEICAgIDSxua1hQE`!)
      ['pot_fence_1', -1.36, 0.16, 9.2, 0.4],
      ['pot_fence_2', -1.36, 0.16, 6.8, 1.9],
      ['pot_courtyard_1', -1.36, 0.16, 4.4, 0.8],
      ['pot_fence_4', -1.36, 0.16, 2.1, 3.1],
      ['pot_fence_5', -1.36, 0.16, 0.1, 2.2],
      // Right driveway row beside the trimmed golden Duranta hedge & 'কলেজ অফিস' (`step_80_shot_2`!)
      ['pot_wicket_1', 3.18, 0.16, 15.2, 0.3],
      ['pot_wicket_2', 3.18, 0.16, 12.8, 1.7],
      ['pot_courtyard_2', 2.65, 0.16, 4.4, 4.1],
      // Terracotta pots rimming the curved light-blue flower garden in front of Inner Yellow Annex (`step_71_shot_1`!)
      ['pot_annex_1', 4.15, 0.16, 1.15, 0.6],
      ['pot_annex_2', 3.78, 0.16, -0.35, 2.5],
      ['pot_annex_3', 4.55, 0.16, -2.05, 4.2],
      ['pot_gate_east', -3.65, 0.15, 19.2, 1.2],
      ['pot_smc_corner', 5.25, 0.15, 18.85, 3.8],
    ];
    for (const [pid, lx, ly, lz, ry] of potPlacements) {
      const [wx, wz] = pwF(lx, lz);
      const wrap = new THREE.Group();
      const inst = tpl.clone(true);
      inst.scale.setScalar(s);
      inst.position.y = -b3.min.y * s;
      wrap.add(inst);
      registerDynamicProp({
        id: pid, group: wrap, x: wx, y: ly, z: wz,
        radius: 0.24, height: 0.94, mass: 0.95, toppleSpeed: 4.15,
        kind: 'pot', label: 'মাটির ফুলের টব', uprightRotY: ry, restSideY: 0.19,
      });
    }
  });

  // Real 3D Interactive Brush-Sway Courtyard Garden Shrubs (`kda_median_ixora_bush.glb` — lush flowering bushes that sway when brushed!)
  glbLoader.load(TRIPO_IXORA_URL, (gltf) => {
    const tpl = gltf.scene;
    tpl.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(tpl);
    const sz = new THREE.Vector3();
    b3.getSize(sz);
    tpl.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = false;
      ch.receiveShadow = true;
      const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
      for (const mt of mats) {
        if (!mt) continue;
        if (mt.transparent || mt.alphaMap) {
          mt.transparent = false;
          mt.alphaTest = 0.35;
          mt.side = THREE.DoubleSide;
          mt.depthWrite = true;
        }
        mt.needsUpdate = true;
      }
    });
    mergeStaticMeshes(tpl);
    const s = 0.78 / Math.max(sz.y, 0.1);
    const pCosF = Math.cos(2.9226), pSinF = Math.sin(2.9226);
    const pwF = (lx, lz) => [-142.0 + lx * pCosF + lz * pSinF, -355.5 - lx * pSinF + lz * pCosF];
    for (const [ix, iz, ry] of [
      // Lush flowering red Ixora bushes inside the scalloped front-left garden (`step_16` & `step_71_shot_1`!)
      [-3.8, 12.4, 0.4], [-4.6, 9.6, 2.1], [-6.4, 7.2, 3.8],
      [-7.8, 3.4, 1.2], [-5.2, 0.8, 4.5], [-8.4, 10.6, 5.2],
      [6.2, 0.4, 2.7], [4.8, -1.2, 0.9],
    ]) {
      const [wx, wz] = pwF(ix, iz);
      const bushG = new THREE.Group();
      bushG.position.set(wx, 0.15, wz);
      liveG.add(bushG);
      const inst = tpl.clone(true);
      inst.scale.setScalar(s);
      inst.rotation.y = ry;
      inst.position.y = -b3.min.y * s;
      bushG.add(inst);
      registerInteractiveFoliage(bushG, wx, 0.15, wz, 0.72);
    }
  });

  // Real 3D Potted Areca Palms (`castle_areca_palm_pot.glb`) along Pioneer Gatehouse & Veranda — ALSO physically bumpable/toppleable!
  glbLoader.load('./assets/castle_salam/castle_areca_palm_pot.glb', (gltf) => {
    const tpl = gltf.scene;
    tpl.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(tpl);
    const sz = new THREE.Vector3();
    b3.getSize(sz);
    tpl.traverse((ch) => {
      if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; }
    });
    mergeStaticMeshes(tpl);
    const s = 1.48 / Math.max(sz.y, 0.1);
    const pCosF = Math.cos(2.9226), pSinF = Math.sin(2.9226);
    const pwF = (lx, lz) => [-142.0 + lx * pCosF + lz * pSinF, -355.5 - lx * pSinF + lz * pCosF];
    for (const [idxP, [lx, ly, lz, ry]] of [
      [3.15, 0.16, 10.2, 0.5],
      [3.15, 0.16, 7.6, 2.1],
      [-3.15, 0.16, -7.2, 0.8],
      [1.25, 0.16, -7.2, 2.4],
    ].entries()) {
      const [wx, wz] = pwF(lx, lz);
      const wrap = new THREE.Group();
      const inst = tpl.clone(true);
      inst.scale.setScalar(s);
      inst.position.y = -b3.min.y * s;
      wrap.add(inst);
      registerDynamicProp({
        id: `areca_pot_${idxP}`, group: wrap, x: wx, y: ly, z: wz,
        radius: 0.28, height: 1.48, mass: 1.25, toppleSpeed: 4.55,
        kind: 'pot', label: 'পাম গাছের টব', uprightRotY: ry, restSideY: 0.24,
      });
    }
  });

  // Waiting Cycle Rickshaws outside Commerce College Gate, Babu Khan Rd, Pioneer East Wall & Haji Mohasin × South Central Rd (`01_west_view.jpg`, `step_45.png`)!
  placeParkedVehicleGLB('./assets/bangladeshi_rickshaw.glb', 2.42, [
    [-168.4, 0.02, -447.8, 0.12, 0.78],
    [-168.9, 0.02, -465.2, 3.05, 0.78],
    [-174.4, 0.02, -416.2, 0.08, 0.78],
    [-123.5, 0.02, -372.2, 1.35, 0.78],
    [-21.5, 0.02, -339.8, -1.85, 0.78],
    [25.5, 0.02, -326.6, 1.28, 0.78],
    [-64.5, 0.02, -352.1, -1.85, 0.78],
  ]);
  // Maroon Bangladeshi Battery Easybike (`dowedo_autorickshaw.glb`) cruising past Pioneer College West Wall (`step_32.png`)!
  placeParkedVehicleGLB('./assets/dowedo_autorickshaw.glb', 2.76, [
    [-154.7, 0.02, -379.96, -1.79, 0.95],
  ]);
  // Waiting Green CNG Auto-Rickshaws on South Central Rd West curb & Haji Mohasin Rd North (`step_47.png`!)
  placeParkedVehicleGLB('./assets/bangladeshi_cng.glb', 2.68, [
    [-204.5, 0.02, -385.6, 1.56, 0.95],
    [3.15, 0.02, -356.5, 0.02, 0.92],
  ]);
  // Parked Glossy Dark Sedans outside `COLORBOX COSMETICS` SW corner (`step_94_shot_2.png`) & `Choco Park` (`06_choco_park_west.jpg`!)
  // Deferred from VRAM upload strictly when starting in Low (465K tris each); loaded automatically at 100% quality on Med/High/Ultra!
  runOrDeferMegaPoly(() => glbLoader.load('./assets/toyota_corolla_game_ready.glb', (gltf) => {
    const tpl = gltf.scene;
    tpl.updateMatrixWorld(true);
    const b3 = new THREE.Box3().setFromObject(tpl);
    const sz = new THREE.Vector3();
    b3.getSize(sz);
    const s = 4.35 / Math.max(sz.x, sz.z, 0.01);
    tpl.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = false;
      ch.receiveShadow = true;
    });
    for (const [cx, cz, ry, paintHex] of [
      [-192.4, -385.4, -Math.PI * 0.5, 0x16191f],
      [-48.0, -354.9, -Math.PI * 0.5 - 0.285, 0x1e293b],
    ]) {
      const car = tpl.clone(true);
      car.scale.setScalar(s);
      car.rotation.y = ry;
      car.traverse((ch) => {
        if (!ch.isMesh) return;
        const nm = (ch.name + ' ' + (ch.material?.name || '')).toLowerCase();
        if (nm.includes('body') || nm.includes('paint') || nm.includes('car') || nm.includes('door') || nm.includes('hood') || nm.includes('roof')) {
          const bm = ch.material.clone();
          bm.color.setHex(paintHex);
          bm.roughness = 0.24;
          bm.metalness = 0.68;
          ch.material = bm;
        }
      });
      car.updateMatrixWorld(true);
      const sb = new THREE.Box3().setFromObject(car);
      const sc = new THREE.Vector3();
      sb.getCenter(sc);
      car.position.set(cx - sc.x, 0.02 - sb.min.y, cz - sc.z);
      try { mergeStaticMeshes(car); } catch {}
      dynamicG.add(car);
      parkedVehicleEntries.push({ obj: car, x: cx, z: cz });
      registerLowDistCull(car, cx, cz, 0);
      addOBB(cx, cz, 4.4, 1.85, ry + Math.PI * 0.5, 1.6);
    }
  }));
  // Student Motorcycles & Commuter Bikes parked at Campus Shed (NE edge `-56.5, -483.0` — zero added/removed!) + Tanha Store + Sofol Mishtanna!
  placeParkedVehicleGLB('./assets/bike_125cc.glb', 2.04, [
    [-58.4, 0.16, -483.0, 0.15, 0.55],
    [-56.9, 0.16, -483.0, -0.10, 0.55],
    [-12.8, 0.02, -343.9, -1.86, 0.52],
    [-94.4, 0.16, -357.8, 1.05, 0.50],
  ]);
  placeParkedVehicleGLB('./assets/atlas_roadster_bicycle.glb', 1.82, [
    [-55.2, 0.16, -483.0, 0.08, 0.45],
    [-53.8, 0.16, -483.0, -0.12, 0.45],
    // Security guard's classic Atlas bicycle parked neatly beside Pioneer's Gatehouse inside courtyard!
    [-142.0 + 4.15 * Math.cos(2.9226) + 6.45 * Math.sin(2.9226), 0.16, -355.5 - 4.15 * Math.sin(2.9226) + 6.45 * Math.cos(2.9226), 2.9226 + 0.18, 0.42],
  ]);
  // Classic Bajaj Pulsar commuter motorcycles outside Pharmacy opposite Pioneer East wall & Shwapno (`06_choco_park_west.jpg`)!
  placeParkedVehicleGLB('./assets/pulsar.glb', 2.04, [
    [-124.2, 0.02, -382.2, -1.84, 0.55],
    [-56.0, 0.02, -350.5, 1.28, 0.52],
    // Dark motorcycle tucked neatly beside far-right GF pier of Rear Pistachio Wing (`CIHM0ogKEICAgIDSxua1hQE`!)
    [-142.0 + 3.65 * Math.cos(2.9226) + (-7.35) * Math.sin(2.9226), 0.16, -355.5 - 3.65 * Math.sin(2.9226) + (-7.35) * Math.cos(2.9226), 2.9226 + 0.65, 0.55],
  ]);

  // 6d. Load Sculpted Blender 4.5 Draco-Compressed Dynamic Rigid-Body Props & Campus Garden Benches!
  {
    const pCosP = Math.cos(2.9226), pSinP = Math.sin(2.9226);
    const pwP = (lx, lz) => [-142.0 + lx * pCosP + lz * pSinP, -355.5 - lx * pSinP + lz * pCosP];
    const registerSculptedDynamicGLB = (url, targetH, placements, opts = {}) => {
      glbLoader.load(url, (gltf) => {
        const tpl = gltf.scene;
        tpl.updateMatrixWorld(true);
        const b3 = new THREE.Box3().setFromObject(tpl);
        const sz = new THREE.Vector3();
        b3.getSize(sz);
        tpl.traverse((ch) => {
          if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; }
        });
        const s = targetH / Math.max(sz.y, 0.05);
        for (const item of placements) {
          const [pid, lx, ly, lz, ry, tintHex] = item;
          const [wx, wz] = pwP(lx, lz);
          const wrap = new THREE.Group();
          const inst = tpl.clone(true);
          if (tintHex) {
            inst.traverse((ch) => {
              if (ch.isMesh && ch.material && (ch.material.name || '').includes('StoolPlasticMat')) {
                const nm = ch.material.clone();
                nm.color.setHex(tintHex);
                ch.material = nm;
              }
            });
          }
          inst.scale.setScalar(s);
          inst.position.y = -b3.min.y * s;
          wrap.add(inst);
          registerDynamicProp({
            id: pid, group: wrap, x: wx, y: ly, z: wz,
            radius: opts.radius ?? 0.24,
            height: targetH,
            mass: opts.mass ?? 0.9,
            toppleSpeed: opts.toppleSpeed ?? 4.0,
            kind: opts.kind ?? 'pot',
            label: opts.label ?? 'বস্তু',
            uprightRotY: 2.9226 + (ry || 0),
            restSideY: opts.restSideY ?? 0.17,
          });
        }
      });
    };

    // Sculpted RFL molded stackable plastic stools (`প্লাস্টিক টুল` — red & royal blue!)
    registerSculptedDynamicGLB(KHULNA_PLASTIC_STOOL_URL, 0.46, [
      ['stool_gatehouse', 3.12, 0.16, 11.4, 0.3, null],
      ['stool_shed_east', 12.35, 0.15, 19.05, 0.9, 0x1d4ed8],
      ['stool_courtyard', -0.78, 0.16, 3.6, 0.5, null],
    ], { radius: 0.22, mass: 0.65, toppleSpeed: 3.75, kind: 'stool', label: 'প্লাস্টিক টুল', restSideY: 0.165 });

    // Sculpted Khulna City Corporation ribbed dome-hood street & classroom dustbins (`কেসিসি ডাস্টবিন`)!
    registerSculptedDynamicGLB(KHULNA_KCC_DUSTBIN_URL, 0.74, [
      ['bin_smc_west', 13.15, 0.15, 19.12, 0.0, null],
      ['bin_east_hpole', -10.85, 0.15, 19.25, 0.0, null],
      ['bin_courtyard_hall', -1.25, 0.16, -2.05, 0.25, null],
      ['bin_annex_corner', 5.25, 0.16, -6.25, -0.5, null],
      ['bin_room102', -3.45, 0.36, -11.35, -0.8, null],
    ], { radius: 0.25, mass: 1.05, toppleSpeed: 4.10, kind: 'bin', label: 'কেসিসি ডাস্টবিন', restSideY: 0.21 });

    // 2 Real Blue Wheeled KCC Dustbins lined outside Babu Khan Rd North Shishu Paribar mural wall (`step_103_shot_2.png`!)
    glbLoader.load(KHULNA_KCC_DUSTBIN_URL, (gltf) => {
      const tpl = gltf.scene;
      tpl.updateMatrixWorld(true);
      const b3 = new THREE.Box3().setFromObject(tpl);
      const sz = new THREE.Vector3();
      b3.getSize(sz);
      const s = 0.86 / Math.max(sz.y, 0.05);
      for (const [bid, wx, wz] of [['bin_shishu_1', -183.4, -419.6], ['bin_shishu_2', -183.2, -421.2]]) {
        const wrap = new THREE.Group();
        const inst = tpl.clone(true);
        inst.traverse((ch) => {
          if (!ch.isMesh) return;
          ch.castShadow = true;
          ch.receiveShadow = true;
          if (ch.material) {
            const bm = ch.material.clone();
            bm.color.setHex(0x1d4ed8);
            ch.material = bm;
          }
        });
        inst.scale.setScalar(s);
        inst.position.y = -b3.min.y * s;
        wrap.add(inst);
        registerDynamicProp({
          id: bid, group: wrap, x: wx, y: 0.15, z: wz,
          radius: 0.28, height: 0.86, mass: 1.15, toppleSpeed: 4.20,
          kind: 'bin', label: 'নীল কেসিসি ডাস্টবিন', uprightRotY: Math.PI * 0.5, restSideY: 0.24,
        });
      }
    });

    // Sculpted Bangladeshi molded blue plastic water buckets with wire bail handle & glossy water (`পানির বালতি` — splashes!)
    registerSculptedDynamicGLB(KHULNA_WATER_BUCKET_URL, 0.40, [
      ['bucket_garden', -1.28, 0.16, 11.05, 0.6, null],
      ['bucket_office', 3.22, 0.16, 8.65, -0.4, null],
    ], { radius: 0.20, mass: 0.72, toppleSpeed: 3.65, kind: 'bucket', label: 'পানির বালতি', restSideY: 0.155 });

    // Sculpted KMP reflective orange-white college-zone safety traffic cones flanking gate apron (`ট্রাফিক কোন`)!
    registerSculptedDynamicGLB(KHULNA_TRAFFIC_CONE_URL, 0.68, [
      ['cone_gate_east', -4.75, 0.04, 20.65, 0.0, null],
      ['cone_gate_west', 4.75, 0.04, 20.65, 0.0, null],
    ], { radius: 0.20, mass: 0.62, toppleSpeed: 3.55, kind: 'cone', label: 'ট্রাফিক কোন', restSideY: 0.13 });

    // Sculpted classic Bangladeshi varnished teakwood chairs (College Office desk chair + Classroom 102 visitor chair)!
    registerSculptedDynamicGLB(KHULNA_CLASSROOM_CHAIR_URL, 0.88, [
      ['chair_guard_desk', 2.85, 0.16, 10.65, -1.15, null],
      ['chair_room102_podium', -9.15, 0.36, -15.35, 0.55, null],
    ], { radius: 0.26, mass: 0.95, toppleSpeed: 3.95, kind: 'chair', label: 'কাঠের চেয়ার', restSideY: 0.22 });

    // Sculpted ornate cast-iron & varnished teakwood garden benches in shaded rear campus (`[F]` sittable!)
    glbLoader.load(KHULNA_CAMPUS_BENCH_URL, (gltf) => {
      const tpl = gltf.scene;
      tpl.updateMatrixWorld(true);
      const b3 = new THREE.Box3().setFromObject(tpl);
      const sz = new THREE.Vector3();
      b3.getSize(sz);
      tpl.traverse((ch) => { if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; } });
      const s = 0.88 / Math.max(sz.y, 0.1);
      for (const [blx, blz, bry] of [[3.65, -24.5, -Math.PI * 0.5], [3.65, -31.8, -Math.PI * 0.5]]) {
        const [wx, wz] = pwP(blx, blz);
        const inst = tpl.clone(true);
        inst.scale.setScalar(s);
        inst.rotation.y = 2.9226 + bry;
        inst.position.set(wx, 0.14 - b3.min.y * s, wz);
        dynamicG.add(inst);
        const sh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
        sh.scale.set(2.1, 1, 0.95);
        sh.rotation.y = 2.9226 + bry;
        sh.position.set(wx, 0.155, wz);
        dynamicG.add(sh);
        addOBB(wx, wz, 1.72, 0.58, 2.9226 + bry, 1.1);
        seats.push({ seatX: wx, seatZ: wz, seatY: 0.58, yaw: 2.9226 + bry, fy: 0.16, label: 'ক্যাম্পাস বাগান বেঞ্চ', shopServiceId: null });
      }
    });

    // World-Space Interactive Bump-Slide-Topple `.glb` Street Props around Haji Mohasin × South Central Rd & Corridor!
    const registerWorldDynamicGLB = (url, targetH, placements, opts = {}) => {
      glbLoader.load(url, (gltf) => {
        const tpl = gltf.scene;
        tpl.updateMatrixWorld(true);
        const b3 = new THREE.Box3().setFromObject(tpl);
        const sz = new THREE.Vector3();
        b3.getSize(sz);
        tpl.traverse((ch) => {
          if (ch.isMesh) { ch.castShadow = true; ch.receiveShadow = true; }
        });
        const s = targetH / Math.max(sz.y, 0.05);
        for (const [pid, wx, wy, wz, ry, tintHex] of placements) {
          const wrap = new THREE.Group();
          const inst = tpl.clone(true);
          if (tintHex) {
            inst.traverse((ch) => {
              if (ch.isMesh && ch.material && (ch.material.name || '').includes('StoolPlasticMat')) {
                const nm = ch.material.clone();
                nm.color.setHex(tintHex);
                ch.material = nm;
              }
            });
          }
          inst.scale.setScalar(s);
          inst.position.y = -b3.min.y * s;
          wrap.add(inst);
          registerDynamicProp({
            id: pid, group: wrap, x: wx, y: wy, z: wz,
            radius: opts.radius ?? 0.24,
            height: targetH,
            mass: opts.mass ?? 0.9,
            toppleSpeed: opts.toppleSpeed ?? 4.0,
            kind: opts.kind ?? 'pot',
            label: opts.label ?? 'বস্তু',
            uprightRotY: ry || 0,
            restSideY: opts.restSideY ?? 0.17,
          });
        }
      });
    };

    registerWorldDynamicGLB(KHULNA_PLASTIC_STOOL_URL, 0.46, [
      ['stool_bismillah_banana', -8.4, 0.16, -332.0, 0.4, null],
      ['stool_tanha_front', -11.8, 0.16, -346.6, 0.9, 0x1d4ed8],
      ['stool_choco_park', -53.2, 0.16, -361.8, 0.3, null],
      ['stool_colorbox_sw', -189.2, 0.16, -381.6, 0.5, null],
      ['stool_bhaibhai_se', -174.2, 0.16, -349.8, -0.6, 0x1d4ed8],
      ['stool_ucc_tea_1', -179.4, 0.16, -443.4, 0.3, 0xdc2626],
      ['stool_ucc_tea_2', -179.6, 0.16, -442.4, -0.7, 0x1d4ed8],
      ['stool_ucc_kiosk_1', -167.8, 0.16, -431.6, 0.4, 0x16a34a],
      ['stool_ucc_kiosk_2', -168.0, 0.16, -433.6, -0.5, 0xdc2626],
    ], { radius: 0.22, mass: 0.65, toppleSpeed: 3.75, kind: 'stool', label: 'প্লাস্টিক টুল', restSideY: 0.165 });

    registerWorldDynamicGLB(KHULNA_KCC_DUSTBIN_URL, 0.74, [
      ['bin_haji_nw', -8.8, 0.16, -345.4, -0.28, null],
      ['bin_haji_se', 8.6, 0.16, -329.2, 2.85, null],
      ['bin_shwapno_front', -59.2, 0.16, -347.2, 2.85, null],
      ['bin_choice_cosmetics', -86.4, 0.16, -371.6, -0.28, null],
      ['bin_alamin_ne', -173.2, 0.16, -396.2, -1.5, null],
      ['bin_chefdolce_sw', -190.4, 0.16, -364.2, 1.5, null],
      ['bin_commerce_gate', -166.4, 0.16, -449.2, -1.48, null],
    ], { radius: 0.25, mass: 1.05, toppleSpeed: 4.10, kind: 'bin', label: 'কেসিসি ডাস্টবিন', restSideY: 0.21 });

    registerWorldDynamicGLB(KHULNA_WATER_BUCKET_URL, 0.40, [
      ['bucket_tanha_corner', -13.4, 0.16, -346.9, 0.5, null],
      ['bucket_bismillah_curb', -6.8, 0.16, -334.0, -0.4, null],
      ['bucket_coconut_van_se', -175.9, 0.16, -370.2, 0.4, null],
      ['bucket_alamin_ne', -172.8, 0.16, -400.5, -0.3, null],
      ['bucket_ucc_tea', -180.1, 0.16, -444.4, 0.6, null],
    ], { radius: 0.20, mass: 0.72, toppleSpeed: 3.65, kind: 'bucket', label: 'পানির বালতি', restSideY: 0.155 });

    registerWorldDynamicGLB(KHULNA_TRAFFIC_CONE_URL, 0.68, [
      ['cone_ne_const_1', 7.2, 0.16, -341.4, 0.0, null],
      ['cone_ne_const_2', 11.8, 0.16, -340.0, 0.0, null],
      ['cone_ne_const_3', 6.0, 0.16, -346.8, 0.0, null],
      ['cone_babukhan_ne', -173.8, 0.16, -394.4, 0.0, null],
      ['cone_babukhan_sw', -186.8, 0.16, -382.2, 0.0, null],
    ], { radius: 0.20, mass: 0.62, toppleSpeed: 3.55, kind: 'cone', label: 'ট্রাফিক কোন', restSideY: 0.13 });

    registerWorldDynamicGLB(KHULNA_TERRACOTTA_POT_URL, 0.94, [
      ['pot_paricharja_clinic', -28.4, 0.16, -352.2, 0.4, null],
      ['pot_shwapno_entry', -65.2, 0.16, -348.8, 1.2, null],
      ['pot_ania_book_ne', -171.6, 0.16, -404.6, 0.8, null],
      ['pot_colorbox_sw', -187.6, 0.16, -378.8, 1.4, null],
      ['pot_commerce_gate_n', -164.6, 0.16, -461.5, 0.5, null],
      ['pot_commerce_gate_s', -165.4, 0.16, -451.5, 1.8, null],
      ['pot_commerce_portico_n', -138.0, 0.18, -475.5, 0.2, null],
      ['pot_commerce_portico_s', -126.0, 0.18, -475.5, 2.2, null],
    ], { radius: 0.24, mass: 1.0, toppleSpeed: 4.05, kind: 'pot', label: 'মাটির টব', restSideY: 0.19 });
  }

  // Lush Tropical Khulna Shade Trees & Coconut Palms framing Haji Mohasin Rd (North & SE), Choco Park, Pioneer Approach (`03`, `06`, `08`) & Babu Khan Horizon!
  for (const [tx, tz, th, url] of [
    [14.5, -308.5, 11.2, TRIPO_BAKUL_URL],      // Rising behind SE Radhamadhab Mandir & Ochre Heritage House (`step_45.png`)
    [22.8, -310.5, 10.4, TRIPO_ASHOK_URL],      // SE heritage garden canopy (`step_45.png`)
    [21.5, -365.5, 10.6, TRIPO_BAKUL_URL],      // NE Sonar Bangla School courtyard (`step_47.png`)
    [8.4, -378.5, 11.4, TRIPO_BAKUL_URL],       // Haji Mohasin Rd North East overarching street canopy (`03_north_haji.jpg`!)
    [8.2, -402.0, 10.8, TRIPO_ASHOK_URL],       // Haji Mohasin Rd North East street canopy (`03_north_haji.jpg`!)
    [-8.6, -374.0, 10.5, TRIPO_BAKUL_URL],      // Haji Mohasin Rd North West overarching canopy (`03_north_haji.jpg`!)
    [-9.2, -404.0, 11.2, TRIPO_BAKUL_URL],      // Haji Mohasin Rd North West street canopy (`03_north_haji.jpg`!)
    [-26.5, -323.0, 9.8, TRIPO_BAKUL_URL],      // SW tower lane green canopy (`step_51.png`)
    [-51.5, -378.5, 11.6, TRIPO_BAKUL_URL],     // Large green shade tree behind Choco Park (`06_choco_park_west.jpg`!)
    [-69.5, -384.5, 9.6, TRIPO_ASHOK_URL],      // Fire Brigade Rd East mouth
    [-81.0, -386.0, 10.2, TRIPO_BAKUL_URL],     // Fire Brigade Rd West mouth
    [-108.5, -347.5, 12.2, TRIPO_BAKUL_URL],    // Tall Banyan/Bakul canopy rising behind `সফল মিষ্টান্ন ঘর` & Pioneer East Wall (`08_approach_pioneer.jpg`!)
    [-115.0, -351.2, 11.4, TRIPO_BAKUL_URL],    // Pioneer East Wall overarching green canopy (`08_approach_pioneer.jpg`!)
    [-177.5, -525.8, 11.5, TRIPO_BAKUL_URL],    // Babu Khan Rd × Upper Jessore NW corner canopy (100% clear of road!)
    [-198.5, -507.5, 10.8, TRIPO_ASHOK_URL],    // Shamsur Rahman Rd South setback canopy (100% clear of road!)
    [-150.5, -506.5, 11.4, TRIPO_BAKUL_URL],    // Commerce College NW corner Upper Jessore setback canopy (100% clear of road!)
    [-124.5, -527.2, 11.2, TRIPO_BAKUL_URL],    // North compound wall overhanging shade canopy (`step_14_shot_1`!)
    [-98.5,  -527.0, 10.8, TRIPO_ASHOK_URL],    // Upper Jessore North canopy leading into Circuit House Maidan (`বড় মাঠ`)!
    [-245.5, -396.5, 11.6, TRIPO_BAKUL_URL],    // Far West South Central Rd North horizon canopy (`junction_03`)
    [-244.5, -378.0, 11.2, TRIPO_BAKUL_URL],    // Far West South Central Rd South horizon canopy (`junction_06`)
    [-235.0, -372.5, 10.4, TRIPO_ASHOK_URL],    // Far West South Central Rd mid canopy
    [-176.5, -294.5, 11.5, TRIPO_BAKUL_URL],    // Far South Babu Khan Rd East horizon canopy (`junction_08`)
    [-195.5, -295.0, 10.8, TRIPO_ASHOK_URL],    // Far South Babu Khan Rd West horizon canopy
  ]) {
    tripoFoliage.add(url, tx, 0.14, tz, th, tx * 0.4, { swayAmp: 0.026, maxDist: 250 });
    addCircle(tx, tz, 0.42, th);
  }
  addCoconutPalm(12.2, -304.2, 12.0, -0.45, 0.35);
  addCoconutPalm(24.8, -346.5, 12.6, -0.40, -0.30);
  addCoconutPalm(7.8, -392.0, 12.8, -0.45, 0.25);     // Iconic palm leaning over Haji Mohasin North (`03_north_haji.jpg`!)
  addCoconutPalm(-27.2, -312.5, 11.8, 0.40, 0.35);
  addCoconutPalm(-111.5, -345.0, 13.0, 0.35, -0.30);  // Tall palm behind Pioneer East approach (`08_approach_pioneer.jpg`!)
  addCoconutPalm(-149.5, -527.4, 13.4, 0.35, 0.30);  // Authentic May 2024 Street View coconut palms behind Upper Jessore North wall (`step_14_shot_1`!)
  addCoconutPalm(-131.5, -527.2, 12.9, -0.30, 0.25);
  addCoconutPalm(-114.5, -527.5, 13.2, 0.28, 0.28);
  addCoconutPalm(-196.5, -524.5, 12.8, 0.45, -0.25);
  addCoconutPalm(-238.5, -395.5, 12.6, 0.40, 0.35);   // Far West South Central Rd palm
  addCoconutPalm(-236.5, -379.5, 12.2, -0.38, -0.32); // Far West South Central Rd South palm
  addCoconutPalm(-174.0, -320.5, 12.4, -0.42, 0.30);  // Babu Khan Rd South East palm (`junction_08`)
  addCoconutPalm(-196.0, -323.5, 11.8, 0.45, -0.28);  // Babu Khan Rd South West palm

  // 8 REAL HD 3D Rigged Local Khulna Sidewalk Pedestrians (`player-bangladeshi.glb`, `player-kurta-blue.glb`) across BOTH Junctions!
  for (const [ax, az, bx, bz, modelUrl, targetH, tintHex, spd, ph, isRigged] of [
    [-10.4, -346.2, -18.2, -348.5, './assets/player-bangladeshi.glb?v=v8clean', 1.72, 0xfef08a, 0.85, 0.4, true],       // Cream/warm yellow panjabi outside Tanha (`01_west_view.jpg`)
    [5.45, -350.5, 5.45, -360.5, './assets/player-kurta-blue.glb?v=v2hd', 1.72, 0xe2a8b8, 0.78, 1.6, true],             // Local strolling along Haji Mohasin North (`03_north_haji.jpg`)
    [10.8, -329.8, 17.5, -327.9, './assets/player-kurta-blue.glb?v=v2hd', 1.72, null, 0.82, 2.7, true],                 // Blue kurta local walking past SE Radhamadhab (`05_se_east_altapole.jpg`)
    [-51.0, -361.2, -64.0, -365.0, './assets/player-bangladeshi.glb?v=v8clean', 1.72, 0x99f6e4, 0.86, 3.9, true],       // Local walking past Choco Park / Star World with live Walk animation (`06_choco_park_west.jpg`)
    [-91.5, -358.0, -103.0, -361.4, './assets/player-bangladeshi.glb?v=v8clean', 1.72, null, 0.76, 5.1, true],          // Local in cream panjabi strolling outside Sofol Mishtanna (`08_approach_pioneer.jpg`)
    [-189.2, -394.0, -206.0, -393.8, './assets/player-bangladeshi.glb?v=v8clean', 1.72, 0xfde68a, 0.82, 0.9, true],     // Strolling outside NW Shishu Paribar mural wall (`junction_03`, `junction_04`)
    [-172.9, -403.5, -172.2, -415.0, './assets/player-kurta-blue.glb?v=v2hd', 1.72, 0x93c5fd, 0.80, 2.1, true],         // Student walking past NE Aniya Book Center (`junction_05`, `junction_07`)
    [-188.0, -382.1, -201.5, -381.7, './assets/player-bangladeshi.glb?v=v8clean', 1.72, 0xfecdd3, 0.78, 3.3, true],     // Shopper walking past SW Colorbox Cosmetics & pharmacies (`junction_03`, `junction_06`)
    [-147.8, -387.5, -160.2, -390.5, './assets/player-kurta-blue.glb?v=v2hd', 1.72, 0xbfdbfe, 0.76, 1.4, true],        // Guardian strolling along Pioneer West approach North sidewalk (`junction_02`!)
  ]) {
    const holder = spawnRealisticHumanGLB({
      url: modelUrl, x: ax, y: 0.16, z: az, rotY: Math.atan2(bx - ax, bz - az),
      targetH, clipName: 'Walk', timeOffset: ph, kurtaTint: tintHex,
    });
    strollingPedestrians.push({ holder, ax, az, bx, bz, speed: spd, phase: ph, isRigged, dist: Math.max(0.5, Math.hypot(bx - ax, bz - az)) });
  }
  // 5 Standing HD Bangladeshi Shoppers & Vendors (`বিসমিল্লাহ স্টোর`, `Star World`, `অনিয়া বুক সেন্টার`, SE `ডাব ভ্যান` & `Choco Park` fruit van!)
  spawnRealisticHumanGLB({
    url: './assets/player-bangladeshi.glb?v=v8clean', x: -9.4, y: 0.16, z: -333.6, rotY: 1.05, targetH: 1.72, clipName: 'Idle', timeOffset: 1.8, kurtaTint: 0xbfdbfe,
  });
  spawnRealisticHumanGLB({
    url: './assets/player-kurta-blue.glb?v=v2hd', x: -62.5, y: 0.16, z: -365.2, rotY: Math.PI - 0.28, targetH: 1.72, clipName: 'Idle', timeOffset: 2.4,
  });
  spawnRealisticHumanGLB({
    url: './assets/player-kurta-blue.glb?v=v2hd', x: -171.8, y: 0.16, z: -407.8, rotY: Math.PI * 0.5, targetH: 1.72, clipName: 'Idle', timeOffset: 1.1, kurtaTint: 0xa7f3d0,
  });
  spawnRealisticHumanGLB({
    url: './assets/player-bangladeshi.glb?v=v8clean', x: -175.6, y: 0.16, z: -372.4, rotY: -Math.PI * 0.45, targetH: 1.72, clipName: 'Idle', timeOffset: 2.9, kurtaTint: 0xfef08a,
  });
  spawnRealisticHumanGLB({
    url: './assets/player-bangladeshi.glb?v=v8clean', x: -50.8, y: 0.16, z: -347.9, rotY: -0.28, targetH: 1.71, clipName: 'Idle', timeOffset: 0.6, kurtaTint: 0xfde68a,
  });

  // 7 Live Cruising Khulna Street Vehicles across BOTH Junctions with Smooth Suspension Bob, Ground AO Contact Shadows & Polite Player-Yield Braking!
  {
    const vehicleSpecs = [
      { url: './assets/bangladeshi_rickshaw.glb', targetLen: 2.42, ax: -12.0,  az: -342.1, bx: -128.0, bz: -375.2, speed: 3.4, initP: 0.14, bobAmp: 0.016, bobFreq: 7.5 },
      { url: './assets/bangladeshi_cng.glb',      targetLen: 2.68, ax: -1.70,  az: -405.0, bx: -1.70,  bz: -265.0, speed: 5.8, initP: 0.54, bobAmp: 0.010, bobFreq: 14.0 },
      { url: './assets/dowedo_autorickshaw.glb',  targetLen: 2.76, ax: -126.0, az: -371.1, bx: 54.0,   bz: -319.6, speed: 5.2, initP: 0.24, bobAmp: 0.011, bobFreq: 11.0 },
      { url: './assets/pulsar.glb',               targetLen: 2.04, ax: 1.35,   az: -268.0, bx: 1.35,   bz: -408.0, speed: 6.8, initP: 0.62, bobAmp: 0.008, bobFreq: 16.0 },
      // Babu Khan More (`(-180.3, -388.5)`) live urban traffic: Northbound Rickshaw, Southbound Maroon Easybike & Westbound Green CNG!
      { url: './assets/bangladeshi_rickshaw.glb', targetLen: 2.42, ax: -182.6, az: -335.0, bx: -171.0, bz: -482.0, speed: 3.3, initP: 0.64, bobAmp: 0.016, bobFreq: 7.5 },
      { url: './assets/dowedo_autorickshaw.glb',  targetLen: 2.76, ax: -173.4, az: -482.0, bx: -185.4, bz: -335.0, speed: 4.8, initP: 0.74, bobAmp: 0.011, bobFreq: 11.0 },
      { url: './assets/bangladeshi_cng.glb',      targetLen: 2.68, ax: -172.0, az: -389.6, bx: -234.0, bz: -389.4, speed: 5.4, initP: 0.42, bobAmp: 0.010, bobFreq: 14.0 },
    ];
    const vehHeadMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb, emissive: 0xffe49e, emissiveIntensity: 0.06, roughness: 0.20,
    });
    const vehTailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 0.08, roughness: 0.26,
    });
    bank.emissiveList.push(
      { mat: vehHeadMat, day: 0.05, night: 2.35 },
      { mat: vehTailMat, day: 0.08, night: 1.85 },
    );

    for (const vs of vehicleSpecs) {
      const dx = vs.bx - vs.ax, dz = vs.bz - vs.az;
      const dist = Math.max(1.0, Math.hypot(dx, dz));
      const yaw = Math.atan2(dx, dz);
      const holder = new THREE.Group();
      holder.position.set(vs.ax + dx * vs.initP, 0.02, vs.az + dz * vs.initP);
      holder.rotation.y = yaw;
      liveG.add(holder);
      const sh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
      sh.scale.set(Math.max(1.15, vs.targetLen * 0.55), 1, vs.targetLen * 1.04);
      sh.position.set(0, 0.015, 0);
      holder.add(sh);

      // Nighttime headlamps, ruby-red taillamps & gliding golden asphalt headlight beam pool (`dayOp = 0` -> invisible by day, rich beam at night!)
      const isRick = vs.url.includes('rickshaw') && !vs.url.includes('auto');
      const isBike = vs.url.includes('pulsar');
      const fZ = vs.targetLen * 0.47;
      const rZ = -vs.targetLen * 0.47;
      const headLamp = new THREE.Mesh(new THREE.SphereGeometry(isRick ? 0.048 : 0.072, 8, 6), vehHeadMat);
      headLamp.scale.set(1.15, 0.95, 0.55);
      headLamp.position.set(0, isRick ? 0.96 : (isBike ? 0.78 : 0.68), fZ);
      holder.add(headLamp);
      addWarmLightSpill(
        holder, 0, -0.006, vs.targetLen * 0.5 + (isRick ? 1.8 : 2.6),
        isRick ? 1.9 : 2.7, isRick ? 3.4 : 5.4, 0, 0.0, isRick ? 0.40 : 0.68,
      );
      for (const txOff of (isBike || isRick ? [0] : [-0.42, 0.42])) {
        const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.04), vehTailMat);
        tailLamp.position.set(txOff, isRick ? 0.54 : 0.62, rZ);
        holder.add(tailLamp);
      }

      const isMegaCruiser = /bangladeshi_cng|pulsar/i.test(vs.url);
      const loadCruiser = () => loadCachedPropVehicleGLB(vs.url, (tpl, maxHoriz) => {
        const inst = tpl.clone(true);
        const s = vs.targetLen / maxHoriz;
        inst.scale.setScalar(s);
        inst.updateMatrixWorld(true);
        const sb = new THREE.Box3().setFromObject(inst);
        const sc = new THREE.Vector3();
        sb.getCenter(sc);
        inst.position.set(-sc.x, -sb.min.y, -sc.z);
        holder.add(inst);
      });
      if (isMegaCruiser) runOrDeferMegaPoly(loadCruiser);
      else loadCruiser();

      cruisingVehicles.push({
        holder, ax: vs.ax, az: vs.az, dx, dz, dirX: dx / dist, dirZ: dz / dist,
        dist, yaw, speed: vs.speed, curSpeed: vs.speed, progress: vs.initP,
        bobAmp: vs.bobAmp, bobFreq: vs.bobFreq, isMegaCruiser,
      });
    }
  }

  // Build all GPU-instanced 3D botanical trees, palms, Araucaria pine, Ixora bushes & hedges!
  tripoFoliage.setGroundResolver((x, z) => getGroundHeight({ x, y: 1.68, z }));
  tripoFoliage.build();

  // ============================================================================
  // 7) VISIBILITY, COLLISIONS, STAIRS, DOORS, INTERACTIONS & CONSUMABLE SYSTEM
  // ============================================================================
  let maxDistSq = 440 * 440;
  function inBounds(pos) {
    return pos && pos.x >= -262 && pos.x <= 122 && pos.z >= -562 && pos.z <= -274;
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - (-115.0);
    const dz = playerPos.z - (-425.0);
    const want = dx * dx + dz * dz <= maxDistSq;
    if (root.visible !== want) root.visible = want;
    if (want) {
      tripoFoliage.syncVisibility(playerPos);
      const vehDistSq = (currentQuality === 'ultra' || currentQuality === 'extreme') ? (185 * 185) : (currentQuality === 'high' ? (150 * 150) : (115 * 115));
      for (let i = 0; i < parkedVehicleEntries.length; i++) {
        const pv = parkedVehicleEntries[i];
        const vdx = playerPos.x - pv.x;
        const vdz = playerPos.z - pv.z;
        const vWant = vdx * vdx + vdz * vdz <= vehDistSq;
        if (pv.obj.visible !== vWant) pv.obj.visible = vWant;
      }
      applyLowDistanceCulling(playerPos);
    }
  }

  let lastDistrictEnvTex = null;
  function setQualityMode(q = 'high', softwareFast = false) {
    currentQuality = q;
    currentSoftwareFast = Boolean(softwareFast);
    if (q !== 'low') flushMegaPolyLoaders();
    const d = q === 'low' ? 195 : (q === 'medium' ? 375 : (q === 'ultra' ? 520 : 460));
    maxDistSq = d * d;
    const lowFast = q === 'low' || currentSoftwareFast;
    const wantUltraTier = !lowFast && (q === 'high' || q === 'ultra');
    highDetailG.visible = wantUltraTier;
    ultraLightsG.visible = wantUltraTier;
    const aniso = lowFast ? 2 : (q === 'medium' ? 4 : (q === 'ultra' ? 16 : 8));
    const envMult = lowFast ? 0.0 : (q === 'ultra' ? 1.15 : 1.0);
    for (const mt of bank.pbrMats) {
      if (!mt) continue;
      if (mt.userData._origAoMap === undefined) mt.userData._origAoMap = mt.aoMap || null;
      if (mt.userData._origMetalness === undefined) mt.userData._origMetalness = mt.metalness ?? 0;
      if (mt.userData._origClearcoat === undefined && 'clearcoat' in mt) mt.userData._origClearcoat = mt.clearcoat ?? 0;
      // Strictly strip heavy normal/roughness/ao/clearcoat/envMap lookups on Low Smooth (512MB AMD Radeon iGPU) while preserving 100% 4-ch PBR on Med/High/Ultra!
      const wantN = lowFast ? null : (mt.userData._origNormalMap || mt.userData.pbrNormalMap || null);
      const wantR = lowFast ? null : (mt.userData._origRoughnessMap || mt.userData.pbrRoughnessMap || null);
      const wantAO = lowFast ? null : (mt.userData._origAoMap || null);
      const baseEnv = mt.userData._baseEnvIntensity ?? (mt.envMapIntensity || 0.65);
      mt.userData._baseEnvIntensity = baseEnv;
      mt.envMapIntensity = baseEnv * envMult;
      // Keep metallic rolling shutters & trim brightly colored on Low without PMREM cubeUV lookups (restored on Med/High/Ultra!)
      if (typeof mt.metalness === 'number' && mt.userData._origMetalness > 0.18) {
        mt.metalness = lowFast ? 0.06 : mt.userData._origMetalness;
      }
      if ('clearcoat' in mt && mt.userData._origClearcoat !== undefined) {
        mt.clearcoat = lowFast ? 0.0 : mt.userData._origClearcoat;
      }
      if (mt.normalMap !== wantN || mt.roughnessMap !== wantR || mt.aoMap !== wantAO) {
        mt.normalMap = wantN;
        mt.roughnessMap = wantR;
        mt.aoMap = wantAO;
        if (lowFast && mt.userData._origRoughnessMap) mt.roughness = 0.84;
        else if (!lowFast && mt.userData._origRoughnessMap) mt.roughness = 1.0;
        mt.needsUpdate = true;
      }
      for (const tx of [mt.map, mt.normalMap, mt.roughnessMap, mt.aoMap]) {
        if (tx && tx.anisotropy !== aniso) {
          tx.anisotropy = aniso;
          tx.needsUpdate = true;
        }
      }
    }
    setEnvironmentMap(lastDistrictEnvTex);
    applyLowDistanceCulling(null);
    tripoFoliage.setQualityMode(q, currentSoftwareFast);
  }

  function setEnvironmentMap(envTex = null) {
    lastDistrictEnvTex = envTex || null;
    tripoFoliage.setEnvironmentMap(envTex);
    // Full live 4K HDRI PMREM across Med/High/Ultra; disable expensive cubeUV fetch strictly on Low Smooth for 512MB integrated GPUs!
    const lowFast = currentQuality === 'low' || currentSoftwareFast;
    const activeEnv = lowFast ? null : (envTex || null);
    const seenEnvMats = new Set();
    const bindEnv = (mt) => {
      if (!mt || seenEnvMats.has(mt)) return;
      seenEnvMats.add(mt);
      if (mt.envMap !== activeEnv) {
        mt.envMap = activeEnv;
        mt.needsUpdate = true;
      }
    };
    for (const mt of bank.pbrMats) bindEnv(mt);
    for (const mt of [
      bank.asphalt, bank.footpath, bank.curbBlackYellow, bank.steelDark, bank.waterTank, bank.marbleWhite,
      bank.brass, bank.stainlessChrome, bank.maltaTeaAmber, bank.glassClearTint,
      bank.mezWindow, bank.mezWindowLit, bank.acpBlue, bank.acpRed,
      porticoBrickMat, graniteMat, mosaicFloorMat, tileFloorMat, mosqueDomeMat,
      ...ultraReflectiveMats,
    ]) bindEnv(mt);
  }

  function getGroundHeight(pos, _isGrounded = true, _velY = 0) {
    if (!inBounds(pos)) return 0;
    const footY = (pos.y ?? 1.68) - 1.68;
    const maxStepUp = Math.max(1.35, footY + 0.95);
    let bestY = 0;

    for (let i = 0; i < walkableSlabs.length; i++) {
      const s = walkableSlabs[i];
      if (s.topY > maxStepUp) continue;
      const dx = pos.x - s.cx;
      const dz = pos.z - s.cz;
      const lx = dx * s.cos - dz * s.sin;
      const lz = dx * s.sin + dz * s.cos;
      if (Math.abs(lx) <= s.hx + 0.02 && Math.abs(lz) <= s.hz + 0.02 && s.topY > bestY) {
        bestY = s.topY;
      }
    }

    for (let i = 0; i < stairRamps.length; i++) {
      const r = stairRamps[i];
      if (r.local) {
        const dx = pos.x - r.cx;
        const dz = pos.z - r.cz;
        const lx = dx * r.cos - dz * r.sin;
        const lz = dx * r.sin + dz * r.cos;
        if (lx >= r.lxMin && lx <= r.lxMax) {
          const lo = Math.min(r.lzStart, r.lzEnd) - 0.18;
          const hi = Math.max(r.lzStart, r.lzEnd) + 0.18;
          if (lz >= lo && lz <= hi) {
            const t = THREE.MathUtils.clamp((lz - r.lzStart) / (r.lzEnd - r.lzStart), 0, 1);
            const rampY = r.yStart + t * (r.yEnd - r.yStart);
            if (rampY <= footY + maxStepUp && rampY > bestY) {
              bestY = rampY;
            }
          }
        }
      } else if (pos.z >= r.zMin && pos.z <= r.zMax) {
        const lo = Math.min(r.start, r.end) - 0.15;
        const hi = Math.max(r.start, r.end) + 0.15;
        if (pos.x >= lo && pos.x <= hi) {
          const t = THREE.MathUtils.clamp((pos.x - r.start) / (r.end - r.start), 0, 1);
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
    // Closed gate blocking when user closes Commerce College Main Gate!
    const commDoor = interactiveDoors.find((d) => d.groupId === 'commerce_gate');
    if (commDoor && !commDoor.open && footY < 2.8) {
      if (Math.abs(pos.x - (-163.5)) < 0.55 + radius && pos.z >= -461.2 && pos.z <= -451.8) {
        pos.x = pos.x < -163.5 ? (-164.05 - radius) : (-162.95 + radius);
      }
    }
    // Pioneer Women's College closed vehicle leaves (leaving the 1.22m OPEN Right Wicket Door 100% walkable!)
    if (!pioneerGateOpen && pioneerGateClosedOBB && footY < 2.8) {
      const b = pioneerGateClosedOBB;
      const dx = pos.x - b.cx, dz = pos.z - b.cz;
      let lx = dx * b.cos - dz * b.sin;
      let lz = dx * b.sin + dz * b.cos;
      const clx = THREE.MathUtils.clamp(lx, -b.hx, b.hx);
      const clz = THREE.MathUtils.clamp(lz, -b.hz, b.hz);
      const rx = lx - clx, rz = lz - clz;
      const dSq = rx * rx + rz * rz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(Math.max(dSq, 1e-8));
        lx += (rx / d) * (radius - d);
        lz += (rz / d) * (radius - d);
        pos.x = b.cx + lx * b.cos + lz * b.sin;
        pos.z = b.cz - lx * b.sin + lz * b.cos;
      }
    }
    // Closed hinged interior doors (Room 102 / Principal's Office) block passage cleanly when closed!
    for (let i = 0; i < interactiveDoors.length; i++) {
      const idr = interactiveDoors[i];
      if (!idr.open && idr.closedOBB) {
        const b = idr.closedOBB;
        if (footY >= b.minH && footY < b.maxH) {
          const dx = pos.x - b.cx, dz = pos.z - b.cz;
          let lx = dx * b.cos - dz * b.sin;
          let lz = dx * b.sin + dz * b.cos;
          const clx = THREE.MathUtils.clamp(lx, -b.hx, b.hx);
          const clz = THREE.MathUtils.clamp(lz, -b.hz, b.hz);
          const rx = lx - clx, rz = lz - clz;
          const dSq = rx * rx + rz * rz;
          if (dSq < radius * radius) {
            const d = Math.sqrt(Math.max(dSq, 1e-8));
            lx += (rx / d) * (radius - d);
            lz += (rz / d) * (radius - d);
            pos.x = b.cx + lx * b.cos + lz * b.sin;
            pos.z = b.cz - lx * b.sin + lz * b.cos;
          }
        }
      }
    }
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      if (footY < c.minH || footY >= c.maxH) continue;
      const dx = pos.x - c.x, dz = pos.z - c.z;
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
        const dx = pos.x - b.cx, dz = pos.z - b.cz;
        const maxE = b.hx + b.hz + radius + 0.5;
        if (Math.abs(dx) > maxE || Math.abs(dz) > maxE) continue;
        let lx = dx * b.cos - dz * b.sin;
        let lz = dx * b.sin + dz * b.cos;
        const clx = THREE.MathUtils.clamp(lx, -b.hx, b.hx);
        const clz = THREE.MathUtils.clamp(lz, -b.hz, b.hz);
        const rx = lx - clx, rz = lz - clz;
        const dSq = rx * rx + rz * rz;
        if (dSq < radius * radius) {
          if (dSq > 1e-8) {
            const d = Math.sqrt(dSq);
            lx += (rx / d) * (radius - d);
            lz += (rz / d) * (radius - d);
          } else {
            const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz);
            if (px < pz) lx = lx >= 0 ? (b.hx + radius) : -(b.hx + radius);
            else lz = lz >= 0 ? (b.hz + radius) : -(b.hz + radius);
          }
          pos.x = b.cx + lx * b.cos + lz * b.sin;
          pos.z = b.cz - lx * b.sin + lz * b.cos;
        }
      }
    }
  }

  function findNearestServiceStation(pos) {
    if (!inBounds(pos)) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null, bestD = Infinity;
    for (const st of serviceStations) {
      if (Math.abs(footY - (st.y ?? 0.18)) > 1.55) continue;
      const dist = Math.hypot(pos.x - st.x, pos.z - st.z);
      if (dist <= st.radius && dist < bestD) { bestD = dist; best = { station: st, dist }; }
    }
    return best;
  }

  function findNearestDoor(pos) {
    if (!inBounds(pos) || (pos.y - 1.68) > 2.2) return null;
    let best = null, bestD = 3.2;
    for (const d of interactiveDoors) {
      const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  function findNearestSeat(pos) {
    if (!inBounds(pos)) return null;
    const footY = pos.y - 1.68;
    let best = null, bestD = 1.65;
    for (const s of seats) {
      if (Math.abs(footY - s.fy) > 1.35) continue;
      const d = Math.hypot(pos.x - s.seatX, pos.z - s.seatZ);
      if (d < bestD) { bestD = d; best = { ...s, dist: d }; }
    }
    return best;
  }

  function getZoneName(x, z, footY = 0) {
    if (x < -255 || x > 45 || z < -548 || z > -278) return null;
    for (const sz of shopZones) {
      if (footY < sz.minY || footY > sz.maxY) continue;
      const dx = x - sz.cx, dz = z - sz.cz;
      const lx = dx * sz.cos - dz * sz.sin;
      const lz = dx * sz.sin + dz * sz.cos;
      if (Math.abs(lx) <= sz.hx && Math.abs(lz) <= sz.hz) return sz.label;
    }
    if (x >= -195 && x <= -88 && z >= -528 && z <= -506) {
      return 'UPPER JESSORE RD · সার্কিট হাউজ ও বড় মাঠ লিংক (KHULNA)';
    }
    if (Math.hypot(x - 0.0, z - (-337.0)) < 26) {
      return 'HAJI MOHASIN RD × SOUTH CENTRAL RD (হাজী মহসিন রোড মোড়) · KHULNA';
    }
    if (x >= -166 && x <= -44 && z >= -504 && z <= -413) {
      return 'AZAM KHAN GOVT. COMMERCE COLLEGE · BABU KHAN ROAD';
    }
    if (Math.hypot(x - CRX, z - CRZ) < 28) {
      return 'PIONEER & COMMERCE COLLEGE MORE (সাউথ সেন্ট্রাল × বাবু খান রোড) · KHULNA';
    }
    if (x >= -174 && x <= -114 && z >= -374 && z <= -308) {
      return 'GOVT. PIONEER WOMEN\'S COLLEGE · SOUTH CENTRAL RD';
    }
    return 'SOUTH CENTRAL & BABU KHAN ROAD · KHULNA';
  }

  function triggerConsumeVisual(item) {
    if (!item || !item.variant) return;
    handheldConsumable.setVariant(item.variant);
    consumeState.active = true;
    consumeState.timer = 0;
    consumeState.duration = 6.2;
    consumeState.variant = item.variant;
    consumeState.label = item.label || '';
    handheldConsumable.holder.visible = true;
  }

  const _camFwd = new THREE.Vector3();
  const _camRight = new THREE.Vector3();
  const _camUp = new THREE.Vector3();
  const _handPos = new THREE.Vector3();

  function updateHandheldConsumable(delta, camera = null, playerCharacter = null, firstPerson = true) {
    if (!consumeState.active) {
      if (handheldConsumable.holder.visible) handheldConsumable.holder.visible = false;
      return;
    }
    consumeState.timer += delta;
    if (consumeState.timer >= consumeState.duration) {
      consumeState.active = false;
      handheldConsumable.holder.visible = false;
      return;
    }
    const t = consumeState.timer;
    const sipWave = Math.max(0, Math.sin(t * 3.1));
    for (let i = 0; i < handheldConsumable.steamWisps.length; i++) {
      const sp = handheldConsumable.steamWisps[i];
      const cyc = (t * 0.9 + i * 0.33) % 1;
      sp.position.y = 0.11 + cyc * 0.14;
      sp.position.x = Math.sin(t * 3.6 + i) * 0.018;
      sp.scale.setScalar(0.75 + cyc * 0.65);
    }
    if (!firstPerson && playerCharacter?.getBoneWorldPosition) {
      if (playerCharacter.getBoneWorldPosition('RightHand', _handPos)) {
        handheldConsumable.holder.position.copy(_handPos);
        handheldConsumable.holder.position.y += 0.04;
        handheldConsumable.holder.rotation.set(sipWave * 0.35, 0, 0);
        handheldConsumable.holder.scale.setScalar(1.35);
        handheldConsumable.holder.visible = true;
        return;
      }
    }
    if (camera) {
      camera.getWorldDirection(_camFwd);
      _camRight.crossVectors(_camFwd, camera.up).normalize();
      _camUp.crossVectors(_camRight, _camFwd).normalize();
      handheldConsumable.holder.position.copy(camera.position)
        .addScaledVector(_camFwd, 0.54 - sipWave * 0.07)
        .addScaledVector(_camRight, 0.23 - sipWave * 0.08)
        .addScaledVector(_camUp, -0.21 + sipWave * 0.08);
      handheldConsumable.holder.quaternion.copy(camera.quaternion);
      handheldConsumable.holder.rotateX(-0.18 + sipWave * 0.42);
      handheldConsumable.holder.scale.setScalar(0.76);
      handheldConsumable.holder.visible = true;
    }
  }

  // Helper: Find nearest toppled dynamic prop so player can stand it back upright with `[E]`
  function findNearestFallenProp(pos) {
    if (!inBounds(pos)) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null, bestD = 2.15;
    for (let i = 0; i < dynamicProps.length; i++) {
      const p = dynamicProps[i];
      if (!p.fallen || Math.abs(footY - p.y) > 1.35) continue;
      const d = Math.hypot(pos.x - p.x, pos.z - p.z);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  let _prevPlayerX = null;
  let _prevPlayerZ = null;
  let _prevUpdateTime = null;
  let _smoothPvx = 0;
  let _smoothPvz = 0;
  const _tiltAxis = new THREE.Vector3();
  const _qTilt = new THREE.Quaternion();
  const _qYaw = new THREE.Quaternion();
  const _upVec = new THREE.Vector3(0, 1, 0);

  function stepDynamicPropsAndFoliage(dt, playerPos) {
    // 1) Compute real-time player horizontal velocity vector `(pvx, pvz)` & speed (`walk ~3.4 m/s` vs `sprint ~7.6 m/s`)
    let pSpeed = 0;
    let pFootY = 0;
    if (playerPos) {
      pFootY = (playerPos.y ?? 1.68) - 1.68;
      if (_prevPlayerX !== null) {
        const dxP = playerPos.x - _prevPlayerX;
        const dzP = playerPos.z - _prevPlayerZ;
        const stepDist = Math.hypot(dxP, dzP);
        if (stepDist < 2.2) {
          const ivx = dxP / dt;
          const ivz = dzP / dt;
          _smoothPvx = _smoothPvx * 0.45 + ivx * 0.55;
          _smoothPvz = _smoothPvz * 0.45 + ivz * 0.55;
        } else {
          // Teleport jump: zero velocity so teleporting never explodes props
          _smoothPvx = 0;
          _smoothPvz = 0;
        }
      }
      _prevPlayerX = playerPos.x;
      _prevPlayerZ = playerPos.z;
      pSpeed = Math.hypot(_smoothPvx, _smoothPvz);
    }

    const nowSec = _prevUpdateTime ?? 0;

    // 2) Step Rigid-Body Dynamic Props (`গাছের টব`, `প্লাস্টিক টুল`, `ডাস্টবিন`, `স্ট্যান্ডি`, `বালতি`)
    for (let i = 0; i < dynamicProps.length; i++) {
      const p = dynamicProps[i];

      // Player foot/body collision check
      if (playerPos && Math.abs(pFootY - p.y) < 1.15) {
        const dx = p.x - playerPos.x;
        const dz = p.z - playerPos.z;
        const dist = Math.hypot(dx, dz);
        const touchDist = 0.38 + p.radius;
        if (dist < touchDist) {
          const nx = dist > 1e-4 ? dx / dist : (_smoothPvx / Math.max(0.1, pSpeed) || 1);
          const nz = dist > 1e-4 ? dz / dist : (_smoothPvz / Math.max(0.1, pSpeed) || 0);
          const overlap = touchDist - dist;
          const approachSpeed = Math.max(pSpeed, (_smoothPvx * nx + _smoothPvz * nz));

          // Always gently scoot prop clear of player's feet so walking never snags!
          p.x += nx * overlap * 0.65;
          p.z += nz * overlap * 0.65;

          if (!p.fallen) {
            // Track fall direction away from impact
            p.tiltDirX = nx;
            p.tiltDirZ = nz;
            const isHardHit = approachSpeed >= p.toppleSpeed || p.pushAccum > 0.52;

            if (isHardHit) {
              // HARD SPRINT / FAST KICK -> TOPPLE OVER (`জোরে লাগলে পড়ে যাবে`)!
              p.fallen = true;
              const kickMag = THREE.MathUtils.clamp(approachSpeed * 0.58, 2.2, 5.2) / p.mass;
              p.vx += nx * kickMag;
              p.vz += nz * kickMag;
              p.tiltVel = Math.max(p.tiltVel, 5.6 + kickMag * 0.85);
              p.yawVel += (nx * _smoothPvz - nz * _smoothPvx) * 0.55;
              p.lastHitAt = nowSec;
              if (!p.debried) {
                p.debried = true;
                spawnPropDebris(p.x, p.y, p.z, nx, nz, p.kind === 'pot' ? 8 : (p.kind === 'bucket' ? 7 : 3), p.kind);
              }
              playPropFoley(p.kind, true);
            } else {
              // LIGHT WALK BUMP -> GENTLY SLIDE ASIDE & WOBBLE (`আস্তে লাগলে হালকা সরে যাবে`)!
              const nudge = THREE.MathUtils.clamp(approachSpeed * 0.36 + 0.38, 0.38, 1.55) / p.mass;
              p.vx = p.vx * 0.5 + nx * nudge;
              p.vz = p.vz * 0.5 + nz * nudge;
              p.tiltVel = Math.max(p.tiltVel, 1.85 + approachSpeed * 0.42);
              p.yawVel += (nx * _smoothPvz - nz * _smoothPvx) * 0.25;
              p.pushAccum += dt * (0.55 + approachSpeed * 0.14);
              if (nowSec - p.lastHitAt > 0.22) {
                p.lastHitAt = nowSec;
                playPropFoley(p.kind, false);
              }
            }
          } else {
            // Already fallen on ground -> kick & roll smoothly across pavement!
            const rollMag = THREE.MathUtils.clamp(approachSpeed * 0.48 + 0.55, 0.55, 3.6) / p.mass;
            p.vx += nx * rollMag * 0.55;
            p.vz += nz * rollMag * 0.55;
            p.yawVel += (nx * _smoothPvz - nz * _smoothPvx) * 0.7;
            if (nowSec - p.lastHitAt > 0.24) {
              p.lastHitAt = nowSec;
              playPropFoley(p.kind, false);
            }
          }
        } else {
          p.pushAccum = Math.max(0, p.pushAccum - dt * 0.9);
        }
      }

      // Prop-to-prop soft push so a knocked pot can bump an adjacent pot!
      if (Math.hypot(p.vx, p.vz) > 0.25) {
        for (let j = 0; j < dynamicProps.length; j++) {
          if (i === j) continue;
          const q = dynamicProps[j];
          if (Math.abs(p.y - q.y) > 0.6) continue;
          const ddx = q.x - p.x, ddz = q.z - p.z;
          const dd = Math.hypot(ddx, ddz);
          const minD = p.radius + q.radius;
          if (dd > 1e-4 && dd < minD) {
            const pnx = ddx / dd, pnz = ddz / dd;
            const ov = (minD - dd) * 0.5;
            p.x -= pnx * ov; p.z -= pnz * ov;
            q.x += pnx * ov; q.z += pnz * ov;
            const tr = Math.hypot(p.vx, p.vz) * 0.52;
            q.vx += pnx * tr; q.vz += pnz * tr;
            q.tiltDirX = pnx; q.tiltDirZ = pnz;
            q.tiltVel += tr * 1.4;
            if (!q.fallen && tr > 1.85) {
              q.fallen = true;
              q.tiltVel = Math.max(q.tiltVel, 5.0);
              if (!q.debried) { q.debried = true; spawnPropDebris(q.x, q.y, q.z, pnx, pnz, 6, q.kind); }
              playPropFoley(q.kind, true);
            }
            p.vx *= 0.45; p.vz *= 0.45;
          }
        }
      }

      // Integrate sliding velocity + ground friction + wall OBB bounce!
      const speed = Math.hypot(p.vx, p.vz);
      if (speed > 0.004) {
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        const fric = Math.exp(-(p.fallen ? 4.4 : 6.8) * dt);
        p.vx *= fric;
        p.vz *= fric;

        // Bounce cleanly off nearby static walls/pillars so props never clip into buildings!
        for (let k = 0; k < obbs.length; k++) {
          const b = obbs[k];
          if (p.y < b.minH || p.y >= b.maxH) continue;
          const bx = p.x - b.cx, bz = p.z - b.cz;
          const maxE = b.hx + b.hz + p.radius + 0.4;
          if (Math.abs(bx) > maxE || Math.abs(bz) > maxE) continue;
          let lx = bx * b.cos - bz * b.sin;
          let lz = bx * b.sin + bz * b.cos;
          const clx = THREE.MathUtils.clamp(lx, -b.hx, b.hx);
          const clz = THREE.MathUtils.clamp(lz, -b.hz, b.hz);
          const rx = lx - clx, rz = lz - clz;
          const dSq = rx * rx + rz * rz;
          if (dSq > 1e-8 && dSq < p.radius * p.radius) {
            const d = Math.sqrt(dSq);
            const rnx = rx / d, rnz = rz / d;
            lx += rnx * (p.radius - d);
            lz += rnz * (p.radius - d);
            p.x = b.cx + lx * b.cos + lz * b.sin;
            p.z = b.cz - lx * b.sin + lz * b.cos;
            p.vx *= -0.35;
            p.vz *= -0.35;
          }
        }
      } else {
        p.vx = 0; p.vz = 0;
      }

      // Integrate yaw spin & upright-spring vs fallen-gravity tilt!
      if (Math.abs(p.yawVel) > 0.005) {
        p.yaw += p.yawVel * dt;
        p.yawVel *= Math.exp(-5.5 * dt);
      }
      if (!p.fallen) {
        if (Math.abs(p.tilt) > 0.001 || Math.abs(p.tiltVel) > 0.005) {
          // Damped restoring pendulum torque (`rocks and stands right back up after light walk bump!`)
          p.tiltVel += (-26.0 * p.tilt - 5.2 * p.tiltVel) * dt;
          p.tilt += p.tiltVel * dt;
          if (p.tilt > 0.62) {
            p.fallen = true;
            p.tiltVel = Math.max(p.tiltVel, 4.2);
            if (!p.debried) { p.debried = true; spawnPropDebris(p.x, p.y, p.z, p.tiltDirX, p.tiltDirZ, p.kind === 'bucket' ? 7 : 6, p.kind); }
            playPropFoley(p.kind, true);
          } else if (p.tilt < -0.22) {
            p.tilt = -0.22;
            p.tiltVel *= -0.35;
          }
        }
      } else {
        // Gravity accelerates fall all the way down to horizontal (`87°`) with realistic ground bounce!
        const targetTilt = Math.PI * 0.485;
        if (p.tilt < targetTilt || Math.abs(p.tiltVel) > 0.05) {
          p.tiltVel += 18.5 * dt;
          p.tilt += p.tiltVel * dt;
          if (p.tilt >= targetTilt) {
            p.tilt = targetTilt;
            if (Math.abs(p.tiltVel) > 1.2) {
              p.tiltVel = -p.tiltVel * 0.26;
              playPropFoley(p.kind, false);
            } else {
              p.tiltVel = 0;
            }
          }
        }
      }

      // Apply world transform smoothly to pivot + tiltNode + dynamic ground contact AO shadow disc!
      const sideLift = p.restSideY * Math.sin(Math.max(0, p.tilt));
      p.pivot.position.set(p.x, p.y + sideLift, p.z);
      _tiltAxis.set(p.tiltDirZ, 0, -p.tiltDirX).normalize();
      if (_tiltAxis.lengthSq() < 0.1) _tiltAxis.set(1, 0, 0);
      _qTilt.setFromAxisAngle(_tiltAxis, p.tilt);
      _qYaw.setFromAxisAngle(_upVec, p.yaw);
      p.tiltNode.quaternion.copy(_qTilt).multiply(_qYaw);
      if (p.shadowDisc) {
        const sSin = Math.sin(Math.max(0, p.tilt));
        const off = sSin * p.height * 0.34;
        p.shadowDisc.position.set(p.x + p.tiltDirX * off, p.y + 0.015, p.z + p.tiltDirZ * off);
        p.shadowDisc.rotation.y = Math.atan2(p.tiltDirX, p.tiltDirZ);
        p.shadowDisc.scale.set(p.shScale * (1.0 - sSin * 0.12), 1, p.shScale * (1.0 + sSin * 0.72));
      }
    }

    // 3) Step Foliage Brush-Sway Springs (courtyard shrubs bend away & rustle as you walk past!)
    for (let i = 0; i < interactiveFoliage.length; i++) {
      const f = interactiveFoliage[i];
      if (playerPos && Math.abs(pFootY - f.y) < 1.35) {
        const dx = f.x - playerPos.x;
        const dz = f.z - playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d < f.radius + 0.35 && d > 1e-4) {
          const push = (1.0 - d / (f.radius + 0.35)) * (1.8 + pSpeed * 0.45);
          f.velX += (dz / d) * push * dt * 10.0;
          f.velZ += (-dx / d) * push * dt * 10.0;
          if (pSpeed > 1.2) playPropFoley('bush', false);
        }
      }
      f.velX += (-22.0 * f.swayX - 4.4 * f.velX) * dt;
      f.velZ += (-22.0 * f.swayZ - 4.4 * f.velZ) * dt;
      f.swayX = THREE.MathUtils.clamp(f.swayX + f.velX * dt, -0.52, 0.52);
      f.swayZ = THREE.MathUtils.clamp(f.swayZ + f.velZ * dt, -0.52, 0.52);
      f.group.rotation.x = f.baseRotX + f.swayX;
      f.group.rotation.z = f.baseRotZ + f.swayZ;
    }

    // 4) Step Toppled Soil & Leaf Debris Particles
    for (let i = debrisPuffs.length - 1; i >= 0; i--) {
      const dp = debrisPuffs[i];
      dp.age += dt;
      if (dp.age > dp.maxAge) {
        dp.mesh.parent?.remove(dp.mesh);
        debrisPuffs.splice(i, 1);
        continue;
      }
      if (dp.mesh.position.y > dp.floorY || dp.vy > 0) {
        dp.vy -= 9.8 * dt;
        dp.mesh.position.x += dp.vx * dt;
        dp.mesh.position.y += dp.vy * dt;
        dp.mesh.position.z += dp.vz * dt;
        dp.mesh.rotation.x += dt * 4.2;
        if (dp.mesh.position.y <= dp.floorY) {
          dp.mesh.position.y = dp.floorY;
          dp.vy = 0;
          dp.vx *= 0.25;
          dp.vz *= 0.25;
          if (dp.isWater) dp.mesh.scale.set(2.4, 0.14, 2.4); // Flatten landed water drop into a wet puddle bead!
        }
      }
    }
  }

  return {
    root,
    getGroundHeight,
    applyCollisions,
    setQualityMode,
    setEnvironmentMap,
    getDynamicPropsSnapshot() {
      return dynamicProps.map((p) => ({
        id: p.id, kind: p.kind, label: p.label,
        x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)), z: Number(p.z.toFixed(3)),
        origX: Number(p.origX.toFixed(3)), origZ: Number(p.origZ.toFixed(3)),
        movedDist: Number(Math.hypot(p.x - p.origX, p.z - p.origZ).toFixed(3)),
        tiltDeg: Number(THREE.MathUtils.radToDeg(p.tilt).toFixed(1)),
        fallen: p.fallen,
      }));
    },
    hasPriorityService(pos) {
      return Boolean(findNearestServiceStation(pos));
    },
    getPrompt(pos) {
      const fp = findNearestFallenProp(pos);
      if (fp) return `[E] পড়ে যাওয়া ${fp.label} সোজা করে বসান`;
      const sv = findNearestServiceStation(pos);
      if (sv) {
        const cur = sv.station.items[sv.station.selectedIndex] || sv.station.items[0];
        return cur?.prompt || null;
      }
      const d = findNearestDoor(pos);
      if (d) return d.open ? `[E] ${d.label} বন্ধ করুন` : `[E] ${d.label} খুলুন`;
      return null;
    },
    interact(pos) {
      const fp = findNearestFallenProp(pos);
      if (fp) {
        fp.fallen = false;
        fp.debried = false;
        fp.tilt = 0;
        fp.tiltVel = 0;
        fp.vx = 0;
        fp.vz = 0;
        fp.yawVel = 0;
        fp.pushAccum = 0;
        fp.pivot.position.set(fp.x, fp.y, fp.z);
        fp.tiltNode.quaternion.identity();
        if (fp.shadowDisc) {
          fp.shadowDisc.position.set(fp.x, fp.y + 0.015, fp.z);
          fp.shadowDisc.scale.set(fp.shScale, 1, fp.shScale);
        }
        return {
          handled: true,
          kind: 'service',
          price: 0,
          heal: 0,
          message: `🪴 ${fp.label} আবার সুন্দরভাবে সোজা করে বসানো হয়েছে!`,
        };
      }
      const sv = findNearestServiceStation(pos);
      if (sv) {
        const cur = sv.station.items[sv.station.selectedIndex] || sv.station.items[0];
        if (!cur) return false;
        if (cur.toggleRoom102) {
          classroom102PowerOn = !classroom102PowerOn;
          for (const lm of classroom102LampMats) {
            lm.emissiveIntensity = classroom102PowerOn ? 0.92 : 0.04;
          }
          return {
            handled: true,
            kind: 'service',
            price: 0,
            heal: 0,
            message: classroom102PowerOn ? '💡 কক্ষ ১০২-এর সিলিং ফ্যান ও টিউব লাইট চালু করা হয়েছে!' : '🔌 কক্ষ ১০২-এর ফ্যান ও লাইট বন্ধ করা হয়েছে!',
          };
        }
        if (cur.variant) triggerConsumeVisual(cur);
        return {
          handled: true,
          kind: 'service',
          price: cur.price || 0,
          atmCash: 0,
          heal: cur.heal || 0,
          variant: cur.variant || null,
          label: cur.label || '',
          message: cur.toast || cur.label || 'সম্পন্ন হয়েছে!',
        };
      }
      const d = findNearestDoor(pos);
      if (d) {
        const nextOpen = !d.open;
        for (const gd of interactiveDoors) {
          if (gd.groupId === d.groupId) gd.open = nextOpen;
        }
        if (d.groupId === 'pioneer_gate') pioneerGateOpen = nextOpen;
        return {
          handled: true,
          kind: 'door',
          open: nextOpen,
          message: nextOpen ? `${d.label} খোলা হয়েছে` : `${d.label} বন্ধ করা হয়েছে`,
        };
      }
      return false;
    },
    cycleNearestMenu(pos) {
      const sv = findNearestServiceStation(pos);
      if (!sv || sv.station.items.length <= 1) return null;
      sv.station.selectedIndex = (sv.station.selectedIndex + 1) % sv.station.items.length;
      const cur = sv.station.items[sv.station.selectedIndex];
      return {
        stationId: sv.station.id,
        item: cur,
        message: `📋 মেনু নির্বাচন: ${cur.label} (৳${cur.price || 0}) — [E] চাপুন!`,
      };
    },
    orderFromSeat(seat) {
      if (!seat?.shopServiceId) return null;
      const st = serviceStations.find((s) => s.id === seat.shopServiceId);
      if (!st || !st.items.length) return null;
      const cur = st.items[st.selectedIndex] || st.items[0];
      st.selectedIndex = (st.selectedIndex + 1) % st.items.length;
      if (cur.variant) triggerConsumeVisual(cur);
      return {
        handled: true,
        kind: 'service',
        price: cur.price || 0,
        heal: cur.heal || 0,
        variant: cur.variant || null,
        label: cur.label || '',
        message: cur.toast || cur.label,
      };
    },
    updateHandheldConsumable,
    get consumeState() { return consumeState; },
    findNearestSeat,
    getZoneName,
    setNightFactor(nf = 0) {
      const n = THREE.MathUtils.clamp(nf, 0, 1);
      for (const item of bank.emissiveList) {
        item.mat.emissiveIntensity = item.day + (item.night - item.day) * n;
      }
      for (const ls of lightSpillMats) {
        const val = ls.day + (ls.night - ls.day) * n;
        if (ls.uniformKey && ls.mat.uniforms?.[ls.uniformKey]) {
          ls.mat.uniforms[ls.uniformKey].value = val;
        } else {
          ls.mat.opacity = val;
        }
      }
      // Scale High/Ultra-4K real-time dynamic PointLights smoothly into golden-hour & night (0 on Low Smooth!)
      const lGain = currentQuality === 'ultra' ? 1.15 : 0.92;
      for (const pl of ultraPointLights) {
        pl.light.intensity = (pl.day + (pl.night - pl.day) * n) * lGain;
      }
    },
    syncVisibility,
    update(time = 0, playerPos = null, delta = 0.016) {
      if (playerPos) {
        syncVisibility(playerPos);
        if (root.visible) applyLowDistanceCulling(playerPos);
      }
      if (!root.visible) return;
      _lowFrameTick++;
      const isLowPerf = currentQuality === 'low' || currentSoftwareFast;
      const dt = (_prevUpdateTime !== null && time > _prevUpdateTime && (time - _prevUpdateTime) < 0.25)
        ? (time - _prevUpdateTime)
        : Math.min(0.05, Math.max(0.004, delta || 0.016));
      _prevUpdateTime = time;

      const step = Math.min(1, dt * 6.0);
      for (const d of interactiveDoors) {
        const tgt = d.open ? d.openAngle : d.baseAngle;
        if (Math.abs(tgt - d.angle) > 0.001) {
          d.angle += (tgt - d.angle) * step;
          d.pivot.rotation.y = d.angle;
        }
      }
      for (const ig of interiorGroups) {
        if (playerPos) {
          const dSq = (playerPos.x - ig.cx) ** 2 + (playerPos.z - ig.cz) ** 2;
          const want = dSq <= ig.maxDistSq;
          if (ig.group.visible !== want) ig.group.visible = want;
        }
      }
      const rotD = dt * 5.8;
      for (const fan of animatedFans) {
        if (!classroom102PowerOn && classroom102Fans.includes(fan)) continue;
        fan.rotation.y += rotD;
      }

      const nearLive = playerPos ? ((playerPos.x - (-95)) ** 2 + (playerPos.z - (-400)) ** 2) <= 220 * 220 : false;
      if (liveG.visible !== nearLive) liveG.visible = nearLive;
      if (liveG.visible) {
        stepDynamicPropsAndFoliage(dt, playerPos);
        const nowT = typeof time === 'number' && time > 0 ? time : performance.now() * 0.001;
        // Animate waving Bangladesh National Flag cloth strips in tropical breeze
        for (let fi = 0; fi < flagStrips.length; fi++) {
          const fs = flagStrips[fi];
          const wAmp = 0.02 + fs.idx * 0.028;
          fs.strip.rotation.y = Math.sin(nowT * 4.2 - fs.idx * 0.65) * wAmp;
          fs.strip.position.z = Math.sin(nowT * 4.2 - fs.idx * 0.65) * (fs.idx * 0.014);
        }
        // Animate drifting golden-red Krishnachura blossoms over Pioneer Gate & SMC Shed
        for (let pi = 0; pi < driftingPetals.length; pi++) {
          const dp = driftingPetals[pi];
          const fall = ((nowT * dp.speed + dp.phase) % dp.maxY);
          const py = dp.maxY - fall + 0.18;
          dp.mesh.position.set(
            dp.bx + Math.sin(nowT * 1.15 + dp.phase + fall * 0.9) * dp.amp,
            py,
            dp.bz + Math.cos(nowT * 0.95 + dp.phase * 1.3 + fall * 0.7) * dp.amp * 0.65,
          );
          dp.mesh.rotation.set(Math.sin(nowT * 2.4 + dp.phase) * 0.6, nowT * 1.6 + dp.phase, Math.cos(nowT * 2.1 + dp.phase) * 0.5);
        }
        // Animate swaying yellow roadside hanging banners under leaning Rain Tree
        for (let bi = 0; bi < swayingBanners.length; bi++) {
          const bn = swayingBanners[bi];
          bn.mesh.rotation.x = bn.baseRx + Math.sin(nowT * 1.9 + bn.phase) * 0.055;
        }
        // Animate soaring tropical sky birds circling lazily above Pioneer & South Central Rd
        for (let si = 0; si < skyBirds.length; si++) {
          const sb = skyBirds[si];
          const ang = nowT * sb.speed + sb.phase;
          sb.grp.position.set(sb.cx + Math.cos(ang) * sb.r, sb.y + Math.sin(ang * 2.0) * 0.55, sb.cz + Math.sin(ang) * sb.r);
          sb.grp.rotation.y = -ang;
          const flap = Math.sin(nowT * 5.2 + sb.phase * 3.0) * 0.42;
          sb.lw.rotation.z = flap;
          sb.rw.rotation.z = -flap;
        }
        // High / Ultra-4K Exclusive: fluttering tropical butterflies dancing above campus flower beds (0 CPU on Low!)
        if (highDetailG.visible) {
          for (let bi = 0; bi < campusButterflies.length; bi++) {
            const bf = campusButterflies[bi];
            const ang = nowT * bf.speed + bf.phase;
            bf.grp.position.set(
              bf.cx + Math.cos(ang) * bf.r,
              bf.baseY + Math.sin(nowT * 3.4 + bf.phase) * 0.24,
              bf.cz + Math.sin(ang * 1.35) * bf.r * 0.72,
            );
            bf.grp.rotation.y = -ang + Math.PI * 0.5;
            const wing = Math.sin(nowT * 18.0 + bf.phase * 4.0) * 0.78;
            bf.lw.rotation.z = wing;
            bf.rw.rotation.z = -wing;
          }
        }
        for (const sp of animatedSteamPuffs) {
          const cyc = (nowT * 0.55 + sp.phase) % 1;
          sp.mesh.position.y = sp.baseY + cyc * 0.44;
          sp.mesh.position.x = sp.baseX + Math.sin(nowT * 2.4 + sp.phase) * 0.04;
          sp.mesh.scale.setScalar(0.75 + cyc * 0.85);
        }
        for (const npc of animatedShopkeepers) {
          const w = nowT * 3.0 + npc.phase;
          npc.headPivot.rotation.y = Math.sin(w * 0.45) * 0.20;
          if (npc.role === 'tea_master') {
            const pull = Math.sin(w * 1.25);
            npc.leftArm.rotation.x = -0.35 + pull * 0.36;
            npc.rightArm.rotation.x = -0.35 - pull * 0.36;
            if (npc.pourStream) {
              npc.pourStream.position.y = 1.02 + Math.abs(pull) * 0.08;
              npc.pourStream.rotation.z = pull * 0.42;
              npc.pourStream.scale.y = 0.78 + Math.abs(pull) * 0.48;
            }
          } else {
            npc.rightArm.rotation.x = -0.25 + Math.sin(w) * 0.22;
            npc.leftArm.rotation.x = -0.10 - Math.sin(w * 0.8) * 0.12;
          }
        }
        // Step real skeletal AnimationMixers for HD 3D Bangladeshi shopkeepers & pedestrians (skip hidden far rigs on Low!)
        for (let mi = 0; mi < riggedHumanMixers.length; mi++) {
          const rm = riggedHumanMixers[mi];
          if (isLowPerf && rm.holder && !rm.holder.visible) continue;
          if (isLowPerf && ((mi + _lowFrameTick) & 1) === 1) continue;
          rm.mixer.update(isLowPerf ? dt * 2.0 : dt);
          if (rm.hipsBone) {
            rm.hipsBone.position.x = rm.restHipsX;
            rm.hipsBone.position.z = rm.restHipsZ;
          }
        }
        // Animate strolling Khulna sidewalk pedestrians back-and-forth along dedicated footpaths
        for (let pi = 0; pi < strollingPedestrians.length; pi++) {
          const sp = strollingPedestrians[pi];
          const cyc = ((nowT * sp.speed / sp.dist) + sp.phase) % 2.0;
          const fwd = cyc < 1.0;
          const u = fwd ? cyc : (2.0 - cyc);
          const wx = sp.ax + (sp.bx - sp.ax) * u;
          const wz = sp.az + (sp.bz - sp.az) * u;
          const bob = sp.isRigged ? 0.0 : Math.abs(Math.sin(nowT * 5.8 + sp.phase * 2.0)) * 0.022;
          sp.holder.position.set(wx, 0.16 + bob, wz);
          sp.holder.rotation.y = Math.atan2(fwd ? (sp.bx - sp.ax) : (sp.ax - sp.bx), fwd ? (sp.bz - sp.az) : (sp.az - sp.bz));
        }
        // Step 4 live cruising Khulna street vehicles with polite player-yield safety braking!
        for (let ci = 0; ci < cruisingVehicles.length; ci++) {
          const cv = cruisingVehicles[ci];
          let vx = cv.ax + cv.dx * cv.progress;
          let vz = cv.az + cv.dz * cv.progress;
          let wantSpd = cv.speed;
          if (isLowPerf && cv.isMegaCruiser) {
            cv.holder.visible = false;
            continue;
          }
          if (playerPos) {
            const dNow = Math.hypot(playerPos.x - vx, playerPos.z - vz);
            const dFwd = Math.hypot(playerPos.x - (vx + cv.dirX * 3.6), playerPos.z - (vz + cv.dirZ * 3.6));
            if (dNow < 3.0 || dFwd < 2.8) wantSpd = 0.0;
            cv.holder.visible = !isLowPerf || dNow <= 38.0;
          } else if (!isLowPerf) {
            cv.holder.visible = true;
          }
          cv.curSpeed += (wantSpd - cv.curSpeed) * Math.min(1, dt * 6.0);
          cv.progress = (cv.progress + (cv.curSpeed * dt) / cv.dist) % 1.0;
          vx = cv.ax + cv.dx * cv.progress;
          vz = cv.az + cv.dz * cv.progress;
          const bob = cv.curSpeed > 0.4 ? Math.abs(Math.sin(nowT * cv.bobFreq + ci * 1.7)) * cv.bobAmp : 0.0;
          cv.holder.position.set(vx, 0.02 + bob, vz);
        }
      }
    },
  };
}
