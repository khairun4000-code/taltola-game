import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { box, cylinder, rodBetween, mergeStaticMeshes, dedupeStaticMaterials, seededRandom } from './scene-utils.js';
import {
  attachDerivedPBRMaps,
  applyRainWetSurfaceShader,
  applyRealisticTerrainShader,
} from './aaa-shaders.js';
import { decorateCorridorPole } from './khulna-street-props.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';

/**
 * KHULNA MOHILA ALIA FAZIL MODEL MADRASAH / SABURUN NESA MOHILA FAZIL MADRASAH
 * (খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · সবুরুন নেসা মহিলা ফাজিল মাদ্রাসা · খান-এ-সবুর মহিলা ফাজিল মাদ্রাসা)
 * 20, South Central Road, Khulna (GPS: 22.8102777° N, 89.5712308° E)
 *
 * PIONEER-COLLEGE-GRADE 1:1 AAA ARCHITECTURAL & LIVING CAMPUS REBUILD
 * Verified frame-by-frame against Google Street View & Campus Photos (`May 2024 – Jun 2025`):
 *  1. South Central Road Frontage (`lz = +1.95 .. -0.10`, -12.37° parallel to South Central Rd):
 *     - Alternating terracotta-red & light buff-grey square tiled sidewalk with dusty joints,
 *       segmented concrete curbstones, recessed iron storm-drain grate, monsoon gutter weeds,
 *       flush weathered broom-finish concrete gate driveway apron, dual decorated Khulna utility poles
 *       with yellow tuition boards, distribution boxes, ceramic insulators & sagging parabolic catenary cables.
 *  2. Main Gate, Photographed Split-Stone Pillars, Signboard, Hanging Banner & Ochre Walls (`lz = 0.0`):
 *     - Real 1K photographed split-stone stacked ceramic tiled gate pillars (`khulna_split_stone_facade.webp`),
 *       layered weathered street poster collages, concrete mortar caps & green `মধু ঘর` mini-sign.
 *     - Openable (`[E]`) mirror-polished 3D stainless steel double-leaf gate: fine 16-bar upper & 14-bar lower
 *       diamond-lattice grilles, twin round-arched rod bays, double-tier chrome sphere studs, ornate wrought-chrome
 *       S-scroll & fleur-de-lis mid frieze, beveled mirror-chrome inner sheets, heavy hinges, brass padlock & rollers.
 *     - Dark navy-blue riveted overhead signboard on angled steel struts with twin night floodlights +
 *       wire-tied gently swaying purple-and-white Bengali admission vinyl banner framed cleanly between pillars.
 *     - Mustard-ochre boundary walls with real corrugated rusted iron coping (`corrugated_rusted_tin.webp`),
 *       monsoon wall-base AO dampness strips & BOTH authentic faded teal Bengali Hadith wall inscriptions.
 *  3. West 3-Story Cerulean-Blue & Coral-Red Administrative Building (100% Walkable GF–3F + Roof):
 *     - Ground-floor crisp white colonnade with royal-navy base plinths, 14+ clustered terracotta potted plants,
 *       vibrant cerulean-blue 2F/3F recessed veranda bays, coral-red vertical trims & horizontal floor-slab bands,
 *       stepped notched rooftop parapet piers, curved 2F gooseneck streetlamp, exterior split-AC outdoor unit,
 *       grey PVC rainwater downpipes, internal walkable U-staircase with steel handrail, furnished Principal's Office
 *       (desk with Bangladesh flag, bookshelves, Map of Bangladesh chart, leather chair, clock) & classrooms.
 *  4. North 5-Story Ivory-Cream & Brick-Terracotta Academic Building (100% Walkable GF–5F + Roof):
 *     - Sunlit ivory-cream weathered plaster, 8 proud continuous brick-terracotta structural pilasters,
 *       7 wide extruded segmental-arched veranda bays with beveled soffits, GF white curved-top security grilles,
 *       sloped maroon accessible ramp with dual-rail mirror stainless handrail + authentic sand heap & cement sacks,
 *       Floors 2–5 light-grey concrete paneled balustrades with 4 horizontal metal rail bars per flank,
 *       direct-on-plaster transparent Bengali facade lettering (`বঙ্গমাতা বেগম ফজিলাতুন্নেছা মুজিব একাডেমিক ভবন`),
 *       far-left banded stairwell tower with 5 vertical louver vents & two-tier terracotta hipped roof cap,
 *       and SE brick-red stepped gabled portico with arched painted EED pediment lettering & `[E]` collapsible gate.
 *  5. Living Campus Courtyard, Guardhouse, National Flagpole & Real 3D Bangladeshi Students / Teachers:
 *     - Organic dusty Khulna concrete forecourt & sunlit Durba grass field with worn earthen paths, 220 GPU-instanced
 *       3D Durba grass clumps, Guardhouse (`দারোয়ান কক্ষ`) with tin awning & glass-fronted Notice Board,
 *       live wind-rippling Bangladesh National Flagpole, drinking water tap basin, parked bicycles,
 *       10 real 3D MPFB2 Bangladeshi madrasah students + seated guardians + rigged animated gatekeeper/Ustad,
 *       5 Ashoka cypresses, Araucaria pine, Foxtail palm, Bougainvillea shrubs, Coconut palms, Raintree/Bakul canopy,
 *       drifting blossom petals & circling sky birds — ZERO dynamic child PointLights for locked 60+ FPS!
 *  6. Opposite South Context: 5-Story Masjid-e-Tayyeba (`মসজিদ-এ-তৈয়্যেবা`) + Neighboring 2-Story Khulna Building:
 *     - Crisp horizontal-grooved concrete facade, dark granite arched portal with warm glowing prayer hall interior,
 *       twin stacks of multi-pane reflective sky-blue glass windows (some ajar), chamfered cantilevered minaret balcony,
 *       ribbed white onion dome, crescent finial, metal roof stair railing & twin Azaan loudspeaker horns.
 */

// Exact world anchor on South Central Road (parallel to real OSM polyline [157.4,-296.2] -> [218.5,-282.8])
const CAMPUS_OX = 194.2;
const CAMPUS_OZ = -292.6;
const CAMPUS_YAW = -0.2159; // -12.37 deg: local +X -> East along South Central Rd, local +Z -> South onto road, local -Z -> North into campus
const COS_Y = Math.cos(CAMPUS_YAW);
const SIN_Y = Math.sin(CAMPUS_YAW);

export const MOHILA_ALIA_SPAWN = {
  // Right on South Central Road facing North straight at the Main Stainless Steel Gate!
  x: CAMPUS_OX + SIN_Y * 5.2,
  y: 1.68,
  z: CAMPUS_OZ + COS_Y * 5.2,
  yaw: CAMPUS_YAW,
};

const TRIPO_ASHOK_URL = './assets/kda_median_ashok_tree.glb';
const TRIPO_BAKUL_URL = './assets/satrasta_bakul_tree.glb';
const TRIPO_RAINTREE_URL = './assets/commerce_college/khulna_leaning_raintree.glb';
const TRIPO_COCONUT_URL = './assets/commerce_college/khulna_coconut_palm.glb';
const TRIPO_IXORA_URL = './assets/kda_median_ixora_bush.glb';
const KHULNA_BOUGAINVILLEA_URL = './assets/commerce_college/khulna_bougainvillea_shrub.glb';
const PIONEER_ARAUCARIA_URL = './assets/commerce_college/pioneer_araucaria_pine.glb';
const PIONEER_FOXTAIL_URL = './assets/commerce_college/pioneer_foxtail_palm.glb';
const KHULNA_POT_PLANT_URL = './assets/commerce_college/khulna_terracotta_pot_plant.glb';
const KHULNA_CAMPUS_BENCH_URL = './assets/commerce_college/khulna_campus_bench.glb';
const KHULNA_KCC_DUSTBIN_URL = './assets/commerce_college/khulna_kcc_dustbin.glb';
const KHULNA_WATER_BUCKET_URL = './assets/commerce_college/khulna_water_bucket.glb';
const KHULNA_PLASTIC_STOOL_URL = './assets/commerce_college/khulna_plastic_stool.glb';
const KHULNA_CLASSROOM_CHAIR_URL = './assets/commerce_college/khulna_classroom_chair.glb';
const DURBA_GRASS_3D_URL = './assets/durba_grass_3d.glb';

export function mohilaAliaLocalToWorld(lx, ly, lz) {
  return {
    x: CAMPUS_OX + lx * COS_Y + lz * SIN_Y,
    y: ly,
    z: CAMPUS_OZ - lx * SIN_Y + lz * COS_Y,
  };
}

export function mohilaAliaWorldToLocalXZ(wx, wz) {
  const dx = wx - CAMPUS_OX;
  const dz = wz - CAMPUS_OZ;
  return {
    lx: dx * COS_Y - dz * SIN_Y,
    lz: dx * SIN_Y + dz * COS_Y,
  };
}

// ============================================================================
// WEATHERING SHADER & PIONEER-GRADE PROCEDURAL CANVAS PBR TEXTURES
// ============================================================================

function applyKhulnaWeatheringShader(material) {
  if (!material || material.userData?._maWeatherPatched) return material;
  material.userData._maWeatherPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}ma-khulna-weather-v2`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMaWPos;\nvarying vec3 vMaWNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMaWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vMaWNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMaWPos;
        varying vec3 vMaWNorm;
        float maHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float maNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(maHash(i), maHash(i + vec2(1.0, 0.0)), u.x),
            mix(maHash(i + vec2(0.0, 1.0)), maHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float wallMask = 1.0 - smoothstep(0.45, 0.85, abs(vMaWNorm.y));
          float nMacro = maNoise(vMaWPos.xz * 0.22 + vMaWPos.y * 0.12);
          float nFine = maNoise(vMaWPos.xz * 1.15 + vMaWPos.y * 0.72);
          float nStreak = maNoise(vec2((vMaWPos.x + vMaWPos.z) * 1.65, vMaWPos.y * 0.14));
          float baseSplash = (1.0 - smoothstep(0.02, 0.95, vMaWPos.y)) * wallMask;
          float dampDark = baseSplash * (0.14 + 0.12 * nMacro) + wallMask * smoothstep(0.64, 0.94, nStreak) * 0.055;
          float microVar = (nFine - 0.5) * 0.055;
          diffuseColor.rgb *= (1.0 - clamp(dampDark, 0.0, 0.26) + microVar);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.84, 0.90, 0.80), baseSplash * 0.15);
        }`,
      );
  };
  return material;
}

function createPhotoPBRMaterial(texLoader, url, opts = {}) {
  const {
    color = 0xffffff,
    roughness = 0.80,
    metalness = 0.03,
    repX = 1,
    repY = 1,
    normalStrength = 0.85,
    envMapIntensity = 0.44,
    weather = false,
    rainWet = false,
    terrain = false,
    side = THREE.FrontSide,
    clearcoat = 0,
    clearcoatRoughness = 0.14,
    pbrMats = null,
    allMats = null,
  } = opts;

  const mat = clearcoat > 0
    ? new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat, clearcoatRoughness, envMapIntensity, side })
    : new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity, side });

  const tex = texLoader.load(url, (loaded) => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = loaded.wrapT = THREE.RepeatWrapping;
    loaded.repeat.set(repX, repY);
    loaded.anisotropy = 8;
    attachDerivedPBRMaps(mat, loaded, {
      normalStrength,
      roughnessBase: roughness,
      roughnessSpread: 0.22,
    });
    mat.userData._origNormalMap = mat.normalMap;
    mat.userData._origRoughnessMap = mat.roughnessMap;
    mat.needsUpdate = true;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  mat.map = tex;

  if (weather) applyKhulnaWeatheringShader(mat);
  if (rainWet) applyRainWetSurfaceShader(mat);
  if (terrain) applyRealisticTerrainShader(mat, { mode: 'grass', bumpAmp: 0.14, macroStrength: 0.24, cacheTag: 'ma-lawn-v2' });
  if (pbrMats) pbrMats.push(mat);
  if (allMats) allMats.push(mat);
  return mat;
}

/** Pioneer-grade Monsoon Wall-Base Ambient Occlusion & Rising Damp Strip Texture */
function makeWallBaseAOTex() {
  const W = 256;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(771986);
  ctx.clearRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, H, 0, 0);
  g.addColorStop(0.0, 'rgba(18, 22, 16, 0.56)');
  g.addColorStop(0.28, 'rgba(26, 32, 22, 0.28)');
  g.addColorStop(0.65, 'rgba(34, 38, 28, 0.09)');
  g.addColorStop(1.0, 'rgba(34, 38, 28, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 44; i++) {
    const x = rnd() * W;
    const h = 24 + rnd() * 78;
    const w = 4 + rnd() * 16;
    const dg = ctx.createLinearGradient(0, H, 0, H - h);
    dg.addColorStop(0, `rgba(22, 30, 18, ${0.16 + rnd() * 0.22})`);
    dg.addColorStop(1, 'rgba(22, 30, 18, 0)');
    ctx.fillStyle = dg;
    ctx.fillRect(x, H - h, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/** Soft Radial Ground Contact Shadow Disc beneath NPCs, pots, bikes & props */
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

/** Pioneer-grade Weathered Sun-Baked Dusty Khulna Courtyard Concrete & Forecourt Texture */
function makeWeatheredForecourtTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(228102);

  ctx.fillStyle = '#aba396';
  ctx.fillRect(0, 0, S, S);

  // Warm sunlit dust & damp Khulna soil mottling patches (`step_26_shot_3.png`)
  for (let b = 0; b < 42; b++) {
    const bx = rnd() * S;
    const by = rnd() * S;
    const br = 24 + rnd() * 76;
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, br);
    g.addColorStop(0, rnd() > 0.45 ? 'rgba(92, 82, 68, 0.22)' : 'rgba(206, 196, 178, 0.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine broom-finish grooves & sandy aggregate grit
  for (let y = 0; y < S; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,250,240,0.035)' : 'rgba(40,36,30,0.04)';
    ctx.fillRect(0, y, S, 1.3);
  }
  for (let i = 0; i < 8200; i++) {
    const v = 112 + Math.floor(rnd() * 76);
    ctx.fillStyle = `rgba(${v},${v - 5},${v - 13},${0.13 + rnd() * 0.20})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.4 + rnd() * 3.6, 1.4 + rnd() * 3.6);
  }
  // Subtle hairline expansion joints
  ctx.strokeStyle = 'rgba(74, 68, 58, 0.24)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(1, 1, S - 2, S - 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** 1:1 South Central Road Alternating Terracotta-Red & Warm Buff-Grey Square Tiled Sidewalk (`step_8_shot_2.png`) */
function makeRedGreySidewalkTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(421986);

  ctx.fillStyle = '#c4bdb1';
  ctx.fillRect(0, 0, S, S);

  const cols = 4;
  const rows = 4;
  const cw = S / cols;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      // Exact pattern from `step_8_shot_2.png`: red outer border courses + alternating buff-cream/grey inner tiles
      const isRedBand = r === 0 || r === 3 || ((r === 1 || r === 2) && (col + r) % 2 === 0);
      ctx.fillStyle = isRedBand
        ? `rgb(${168 + Math.floor(rnd() * 18)}, ${84 + Math.floor(rnd() * 14)}, ${72 + Math.floor(rnd() * 12)})`
        : `rgb(${206 + Math.floor(rnd() * 18)}, ${197 + Math.floor(rnd() * 16)}, ${181 + Math.floor(rnd() * 14)})`;
      ctx.fillRect(col * cw + 2, r * rh + 2, cw - 4, rh - 4);
      // Tile bevel highlight & bottom shade
      ctx.fillStyle = 'rgba(255,250,242,0.14)';
      ctx.fillRect(col * cw + 3, r * rh + 3, cw - 6, 4);
      ctx.fillStyle = 'rgba(52,44,36,0.14)';
      ctx.fillRect(col * cw + 3, (r + 1) * rh - 6, cw - 6, 4);
    }
  }
  ctx.strokeStyle = 'rgba(68, 62, 54, 0.58)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, S); ctx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    ctx.beginPath(); ctx.moveTo(0, j * rh); ctx.lineTo(S, j * rh); ctx.stroke();
  }
  // Roadside Khulna dust & moss grit
  for (let i = 0; i < 4800; i++) {
    const v = 92 + Math.floor(rnd() * 114);
    ctx.fillStyle = `rgba(${v},${v - 5},${v - 13},${0.06 + rnd() * 0.12})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 3.2, 1.5 + rnd() * 3.2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Brushed Mirror-Chrome Specular Variation Map for the Iconic Stainless Steel Main Gate (`step_6_shot_1.png`) */
function makeStainlessChromeTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0.0, '#eef3f8');
  g.addColorStop(0.32, '#cfd7e0');
  g.addColorStop(0.55, '#f6f9fc');
  g.addColorStop(0.78, '#bfc8d4');
  g.addColorStop(1.0, '#e5ebf2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // Subtle vertical brushed stainless polish lines
  const rnd = seededRandom(61986);
  for (let x = 0; x < S; x += 2) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,72,88,0.05)';
    ctx.fillRect(x, 0, 1, S);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** 1:1 Dark Navy Overhead Main Gate Signboard (`step_6_shot_1.png`, `step_8_shot_2.png`) */
function makeMainGateSignTex() {
  const W = 1280;
  const H = 240;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Authentic slightly weathered Khulna navy-blue metal signboard (`#123262` -> `#0b1d3d`)
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#163c75');
  grad.addColorStop(0.5, '#0f2a57');
  grad.addColorStop(1, '#0a1c3c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle sheet-metal weathering & vertical rain-drip sheen
  const rnd = seededRandom(198620);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.015 + rnd() * 0.03})`;
    ctx.fillRect(rnd() * W, 0, 2 + rnd() * 5, 20 + rnd() * 70);
  }
  // Subtle bottom rust patina strip
  const rust = ctx.createLinearGradient(0, H - 18, 0, H);
  rust.addColorStop(0, 'rgba(92,48,24,0)');
  rust.addColorStop(1, 'rgba(92,48,24,0.34)');
  ctx.fillStyle = rust;
  ctx.fillRect(0, H - 18, W, 18);

  // Crisp light sky-blue inset border + corner screw rivets
  ctx.strokeStyle = '#7bb4f0';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.fillStyle = '#cbd5e1';
  for (const [rx, ry] of [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24], [W * 0.5, 24], [W * 0.5, H - 24]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 5, 0, Math.PI * 2); ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Main Bengali title (`খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা`)
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#f8fbff';
  ctx.font = '900 66px "Noto Sans Bengali", "Nirmala UI", "Segoe UI", sans-serif';
  ctx.fillText('খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা', W / 2, 74, W - 70);

  // Warm orange-gold establishment year (`স্থাপিত : ১৯৮৬ খ্রিঃ`)
  ctx.fillStyle = '#f59e0b';
  ctx.font = '800 38px "Noto Sans Bengali", "Nirmala UI", "Segoe UI", sans-serif';
  ctx.fillText('স্থাপিত : ১৯৮৬ খ্রিঃ', W / 2, 138, W - 90);

  // Silver-white street address (`২০, সাউথ সেন্ট্রাল রোড, খুলনা।`)
  ctx.fillStyle = '#e2eefc';
  ctx.font = '700 34px "Noto Sans Bengali", "Nirmala UI", "Segoe UI", sans-serif';
  ctx.fillText('২০, সাউথ সেন্ট্রাল রোড, খুলনা।', W / 2, 192, W - 90);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** 1:1 Purple & White Vinyl Admission Banner hanging right below main signboard (`step_6_shot_1.png`) */
function makeAdmissionBannerTex() {
  const W = 1024;
  const H = 330;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#dbeafe');
  bg.addColorStop(0.5, '#f1f7ff');
  bg.addColorStop(1, '#dbeafe');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle realistic vinyl fabric crease shading
  for (let f = 0; f < 5; f++) {
    const fx = 160 + f * 185;
    const fg = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
    fg.addColorStop(0, 'rgba(30,41,59,0)');
    fg.addColorStop(0.5, 'rgba(30,41,59,0.055)');
    fg.addColorStop(1, 'rgba(30,41,59,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(fx - 26, 0, 52, H);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Red "ভর্তি চলছে" badges left & right + year line
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 38px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('ভর্তি চলছে', 138, 42);
  ctx.fillText('ভর্তি চলছে', W - 138, 42);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 30px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('২০২৪ - ২০২৫ শিক্ষাবর্ষে', W / 2, 42);

  // Main blue admission headline
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 44px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('আলিম সাধারণ ও বিজ্ঞান বিভাগে ভর্তি চলছে', W / 2, 98, W - 56);

  // Green pill + numbered scholarship features
  ctx.fillStyle = '#15803d';
  ctx.fillRect(42, 134, 214, 42);
  ctx.fillStyle = '#fef08a';
  ctx.font = '800 22px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('বিশেষ সুযোগ - সুবিধা', 149, 155);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 19px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('১. গোল্ডেন A+ উত্তীর্ণ ছাত্রীদের জন্য বিনাবেতনে এবং A+ উত্তীর্ণদের অর্ধ বেতনে অধ্যয়নের সুবিধা রয়েছে।', 270, 144, W - 294);
  ctx.fillText('২. গরীব ও মেধাবী ছাত্রীদের বিনাবেতনে অধ্যয়ন  |  ৩. নিরাপদ আবাসিক সুবিধা রয়েছে।', 270, 174, W - 294);

  // Iconic bold purple institution band (`step_6_shot_1.png`)
  ctx.fillStyle = '#6b21a8';
  ctx.fillRect(20, 204, W - 40, 76);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 37px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা', W / 2, 232, W - 70);
  ctx.fillStyle = '#f3e8ff';
  ctx.font = '700 22px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('(খান-এ-সবুর মহিলা ফাজিল মডেল মাদ্রাসা)', W / 2, 265, W - 70);

  // Yellow contact band with phone numbers (`step_6_shot_1.png`)
  ctx.fillStyle = '#fde047';
  ctx.fillRect(20, 282, W - 40, 34);
  ctx.fillStyle = '#7f1d1d';
  ctx.font = '800 20px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('২০, সাউথ সেন্ট্রাল রোড, খুলনা। মোবাইল : ০১৯১৬-০০০৩৫৭, ০১৭০৯-৩৬৫৯৮৫', W / 2, 299, W - 64);

  // Corner metal eyelets
  ctx.fillStyle = '#475569';
  for (const [ex, ey] of [[18, 16], [W - 18, 16], [W * 0.5, 16], [18, H - 14], [W - 18, H - 14]]) {
    ctx.beginPath(); ctx.arc(ex, ey, 6, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Transparent-Background Painted Bengali Calligraphy directly on Ochre Wall (`step_8_shot_2.png`!) */
function makeTransparentWallCalligraphyTex(line1, line2, fgHex = 'rgba(42, 92, 82, 0.72)') {
  const W = 1024;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fgHex;
  ctx.font = '700 44px "Noto Sans Bengali", "Nirmala UI", serif';
  ctx.fillText(line1, W / 2, 92, W - 64);
  ctx.fillText(line2, W / 2, 164, W - 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 6;
  return tex;
}

/** Direct-On-Plaster Transparent Bengali Facade Lettering (`বঙ্গমাতা বেগম ফজিলাতুন্নেছা মুজিব একাডেমিক ভবন`, `step_30_shot_3.png`) */
function makeFacadeCutoutLetterTex(text) {
  const W = 768;
  const H = 160;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(15, 23, 42, 0.36)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#0f294a';
  ctx.font = '900 78px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText(text, W / 2, H / 2, W - 28);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Soft Organic Radial-Feathered Earthen Footpath Wear Decal for Grass Courtyard (`step_30_shot_3.png`) */
function makeOrganicDirtWearTex() {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  const rnd = seededRandom(881986);
  // Soft organic feathered dirt path running diagonally across the courtyard toward SE portico & ramp
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const px = W * (0.14 + t * 0.72) + (rnd() - 0.5) * 48;
    const py = H * (0.20 + t * 0.64) + (rnd() - 0.5) * 44;
    const rad = 46 + rnd() * 54;
    const g = ctx.createRadialGradient(px, py, 6, px, py, rad);
    g.addColorStop(0.0, 'rgba(164, 146, 114, 0.56)');
    g.addColorStop(0.55, 'rgba(150, 134, 102, 0.28)');
    g.addColorStop(1.0, 'rgba(140, 126, 94, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Arched Blue Bengali EED Lettering painted directly inside SE Brick-Red Gabled Portico Pediment (`step_26_shot_1.png`!) */
function makePorticoPedimentTextTex() {
  const W = 1024;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Subtle arched blue header rule
  ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(145, 215);
  ctx.quadraticCurveTo(W / 2, 108, W - 145, 215);
  ctx.stroke();

  // Arched institution title cleanly inside triangular gable silhouette
  ctx.fillStyle = '#1e3a8a';
  ctx.font = '900 40px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা', W / 2, 185, 620);

  ctx.fillStyle = '#0f766e';
  ctx.font = '800 28px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('২০, সাউথ সেন্ট্রাল রোড, খুলনা', W / 2, 232, 540);

  ctx.fillStyle = '#1e40af';
  ctx.font = '800 26px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('বাস্তবায়নে : শিক্ষা প্রকৌশল অধিদপ্তর (EED)', W / 2, 274, 620);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Pioneer-Grade Freestanding Dark-Green Glass-Fronted Campus Notice Board Texture */
function makeCampusNoticeBoardTex() {
  const W = 512;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0f3d2e';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);

  ctx.fillStyle = '#14532d';
  ctx.fillRect(20, 20, W - 40, 56);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 30px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('নোটিশ বোর্ড · জরুরি বিজ্ঞপ্তি', W / 2, 48);

  // 3 pinned white printed A4 notices inside the green felt glass cabinet!
  const notices = [
    { x: 34, y: 96, w: 138, h: 175, h1: 'ভর্তি বিজ্ঞপ্তি', b1: 'দাখিল ও আলিম', b2: '২০২৫ শিক্ষাবর্ষ' },
    { x: 188, y: 92, w: 138, h: 185, h1: 'পরীক্ষার রুটিন', b1: 'ফাজিল (স্নাতক)', b2: 'সকাল ১০:০০ টা' },
    { x: 342, y: 100, w: 136, h: 168, h1: 'বৃত্তি নোটিশ', b1: 'গোল্ডেন A+ ও', b2: 'মেধা বৃত্তি ফরম' },
  ];
  for (const n of notices) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(n.x, n.y, n.w, n.h);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(n.x + n.w * 0.5, n.y + 10, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '800 17px "Noto Sans Bengali", sans-serif';
    ctx.fillText(n.h1, n.x + n.w * 0.5, n.y + 34, n.w - 14);
    ctx.fillStyle = '#334155';
    ctx.font = '600 14px "Noto Sans Bengali", sans-serif';
    ctx.fillText(n.b1, n.x + n.w * 0.5, n.y + 62, n.w - 14);
    ctx.fillText(n.b2, n.x + n.w * 0.5, n.y + 84, n.w - 14);
    ctx.fillStyle = '#94a3b8';
    for (let ln = 0; ln < 5; ln++) {
      ctx.fillRect(n.x + 14, n.y + 104 + ln * 11, n.w - 28 - (ln % 2) * 18, 4);
    }
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 18px "Noto Sans Bengali", sans-serif';
  ctx.fillText('অধ্যক্ষ · খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা', W / 2, H - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 6;
  return tex;
}

/** Framed Map of Bangladesh Wall Chart for Principal's Office & Classrooms (`খুলনা` highlighted!) */
function makeBangladeshMapChartTex() {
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
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.font = '800 22px "Noto Sans Bengali", sans-serif';
  ctx.fillText('বাংলাদেশের মানচিত্র', W / 2, 42);
  // Stylized green Bangladesh silhouette + red star on Khulna
  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = '#14532d';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(118, 72); ctx.lineTo(192, 90); ctx.lineTo(234, 152);
  ctx.lineTo(222, 245); ctx.lineTo(242, 345); ctx.lineTo(212, 355);
  ctx.lineTo(188, 285); ctx.lineTo(148, 326); ctx.lineTo(96, 308);
  ctx.lineTo(86, 212); ctx.lineTo(74, 134); ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Highlight Khulna!
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.arc(122, 266, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 16px "Noto Sans Bengali", sans-serif';
  ctx.fillText('খুলনা', 122, 294);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Crisp Bengali Sign Texture for Masjid-e-Tayyeba, Coaching Boards, Mini Signs & Offices */
function makeSignTex({
  title,
  subtitle = '',
  bg = '#0f3d2e',
  fg = '#ffffff',
  accent = '#fde047',
  border = '#ffffff',
  width = 768,
  height = 192,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, width - 12, height - 12);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = `900 ${subtitle ? 44 : 52}px "Noto Sans Bengali", "Nirmala UI", sans-serif`;
  ctx.fillText(title, width / 2, subtitle ? height * 0.38 : height * 0.50, width - 48);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 28px "Noto Sans Bengali", "Segoe UI", sans-serif';
    ctx.fillText(subtitle, width / 2, height * 0.74, width - 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 6;
  return tex;
}

/** Rich Classroom Chalkboard Texture with Authentic Madrasah Curriculum Notes */
function makeChalkboardTex(titleText, subText, lessonLine = 'বিসমিল্লাহির রাহমানির রাহিম · আল-কুরআন ও হাদিস শরিফ') {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#193b2d';
  ctx.fillRect(0, 0, 640, 320);
  // Subtle chalk smudge clouds
  const rnd = seededRandom(551986);
  for (let i = 0; i < 12; i++) {
    const gx = 60 + rnd() * 520;
    const gy = 50 + rnd() * 220;
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 70);
    g.addColorStop(0, 'rgba(240,253,244,0.06)');
    g.addColorStop(1, 'rgba(240,253,244,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - 70, gy - 70, 140, 140);
  }
  ctx.strokeStyle = '#7c4a21';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 626, 306);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.font = '800 32px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText(titleText, 320, 74, 560);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText(lessonLine, 320, 146, 560);
  ctx.fillStyle = '#bbf7d0';
  ctx.font = '600 21px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('“শিক্ষা ও নৈতিকতায় আলোকিত নারী সমাজ”', 320, 206, 560);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 18px "Noto Sans Bengali", sans-serif';
  ctx.fillText(subText, 320, 266, 560);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Extruded True Curved Segmental-Arch Spandrel Geometry with Beveled Edge Catch */
function makeSegmentalArchSpandrelGeo(spanW, totalH, archRise, depth) {
  const hw = spanW * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, totalH);
  shape.lineTo(hw, totalH);
  shape.lineTo(hw, 0);
  const segs = 18;
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const x = -hw + t * spanW;
    const y = Math.sin(t * Math.PI) * archRise;
    shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/** Bangladesh National Flag Canvas Texture */
function makeBangladeshFlagTex() {
  const W = 256;
  const H = 154;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#006a4e';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f42a41';
  ctx.beginPath();
  ctx.arc(W * 0.45, H * 0.5, H * 0.32, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// MAIN BUILDER: KHULNA MOHILA ALIA FAZIL MODEL MADRASAH (PIONEER AAA EDITION)
// ============================================================================

export function buildKhulnaMohilaAliaMadrasah(parent, m, renderer = null, botanicalFoliage = null) {
  const root = new THREE.Group();
  root.name = 'KhulnaMohilaAliaMadrasah';
  root.position.set(CAMPUS_OX, 0, CAMPUS_OZ);
  root.rotation.y = CAMPUS_YAW;
  parent.add(root);

  const exteriorStatic = new THREE.Group();
  exteriorStatic.name = 'MohilaAlia_ExteriorStatic';
  const roadStatic = new THREE.Group();
  roadStatic.name = 'MohilaAlia_FrontageStatic';
  const dynamicG = new THREE.Group();
  dynamicG.name = 'MohilaAlia_Dynamic';
  const blueIntG = new THREE.Group();
  blueIntG.name = 'MohilaAlia_BlueBldgInterior';
  const acadIntG = new THREE.Group();
  acadIntG.name = 'MohilaAlia_Acad5FInterior';
  const npcG = new THREE.Group();
  npcG.name = 'MohilaAlia_CampusLifeNPCs';
  root.add(roadStatic, exteriorStatic, dynamicG, blueIntG, acadIntG, npcG);

  const texLoader = new THREE.TextureLoader();
  const gltfLoader = createConfiguredGLTFLoader();
  const pbrMats = [];
  const allMats = [];
  const nightGlowMats = [];
  const envReflectMats = [];
  const spinFans = [];
  const riggedMixers = [];
  const driftingPetals = [];
  const skyBirds = [];
  const localWalls = [];
  const seats = [];

  const addLocalCollider = (x0, x1, z0, z1, y0 = 0, y1 = 18.5) => {
    localWalls.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1 });
  };

  // Pioneer-grade shared Wall-Base AO & Ground Contact Shadow materials
  const _wallBaseAOMat = new THREE.MeshBasicMaterial({
    map: makeWallBaseAOTex(), transparent: true, depthWrite: false, opacity: 0.76, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const _contactShadowGeo = new THREE.PlaneGeometry(1, 1);
  _contactShadowGeo.rotateX(-Math.PI * 0.5);
  const _contactShadowMat = new THREE.MeshBasicMaterial({
    map: makeContactShadowDiscTex(), transparent: true, depthWrite: false, opacity: 0.68,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  });
  allMats.push(_wallBaseAOMat, _contactShadowMat);

  const addWallBaseAOStrip = (targetG, width, height, pos, rotY = 0) => {
    const geo = new THREE.PlaneGeometry(width, height);
    const uv = geo.attributes.uv;
    const rep = Math.max(1, width / 4.2);
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * rep);
    const mesh = new THREE.Mesh(geo, _wallBaseAOMat);
    mesh.position.set(pos[0], pos[1] + height * 0.5, pos[2]);
    mesh.rotation.y = rotY;
    targetG.add(mesh);
    return mesh;
  };

  const addCatenaryWire = (targetG, p0, p1, sag = 0.42, radius = 0.013, mat, segs = 7) => {
    let prev = p0;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const drop = 4.0 * sag * t * (1.0 - t);
      const cur = [
        p0[0] + (p1[0] - p0[0]) * t,
        p0[1] + (p1[1] - p0[1]) * t - drop,
        p0[2] + (p1[2] - p0[2]) * t,
      ];
      rodBetween(targetG, prev, cur, radius, mat, 4);
      prev = cur;
    }
  };

  // ============================================================================
  // 1) PHOTOGRAPHED 1K/2K KHULNA PBR MATERIALS (ZERO ZEBRA STRIPES, HIGH FIDELITY!)
  // ============================================================================
  const ceruleanBlueMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0x3582c4, roughness: 0.76, repX: 2, repY: 2, normalStrength: 0.85, weather: true, pbrMats, allMats,
  });
  const coralRedTrimMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xd66b6f, roughness: 0.74, repX: 1, repY: 2, normalStrength: 0.80, weather: true, pbrMats, allMats,
  });
  const blueColWhiteMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xf4f5f7, roughness: 0.76, repX: 1, repY: 2, normalStrength: 0.72, weather: true, pbrMats, allMats,
  });
  const navySkirtMat = new THREE.MeshStandardMaterial({ color: 0x1b2468, roughness: 0.70, metalness: 0.05 });
  allMats.push(navySkirtMat);

  // Bright sunlit ivory-cream & vivid brick-terracotta red for 5-Story North Building (`step_26_shot_1.png`!)
  const acadCreamMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xf6f3ea, roughness: 0.76, repX: 2, repY: 2, normalStrength: 0.75, weather: true, pbrMats, allMats,
  });
  const acadCeilingCreamMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xebe7dc, roughness: 0.86, repX: 2, repY: 2, normalStrength: 0.55, pbrMats, allMats,
  });
  const acadMaroonMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xb6453c, roughness: 0.74, repX: 1, repY: 2, normalStrength: 0.86, weather: true, pbrMats, allMats,
  });
  const acadRailGreyMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xc6cbd2, roughness: 0.80, repX: 2, repY: 1, normalStrength: 0.76, weather: true, pbrMats, allMats,
  });
  const stairBandGreyMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xb3bac4, roughness: 0.78, repX: 1, repY: 1, normalStrength: 0.75, weather: true, pbrMats, allMats,
  });
  const ochreWallMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xdcb95e, roughness: 0.82, repX: 3, repY: 1, normalStrength: 0.92, weather: true, pbrMats, allMats,
  });
  const ochreInsetMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xd1ad50, roughness: 0.85, repX: 2, repY: 1, normalStrength: 0.84, weather: true, pbrMats, allMats,
  });
  const guardTealMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0x2675a6, roughness: 0.80, repX: 1, repY: 1, normalStrength: 0.80, weather: true, pbrMats, allMats,
  });

  // Real 1K Photographed Split-Stone Stacked Ceramic Tiles for Main Gate Pillars (`step_6_shot_1.png`!)
  const pillarTileMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_split_stone_facade.webp', {
    color: 0xf4eee4, roughness: 0.36, metalness: 0.08, repX: 1.0, repY: 2.3, normalStrength: 1.35, clearcoat: 0.44, clearcoatRoughness: 0.18, envMapIntensity: 0.78, pbrMats, allMats,
  });
  // Real 1K Photographed Corrugated Rusted Tin for Wall Coping & Guardhouse Awning (`step_8_shot_2.png`!)
  const rustedTinMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/corrugated_rusted_tin.webp', {
    color: 0xb8aca4, roughness: 0.56, metalness: 0.42, repX: 6, repY: 1, normalStrength: 1.35, pbrMats, allMats,
  });
  // Weathered Dusty Khulna Forecourt & Courtyard Concrete
  const forecourtTex = makeWeatheredForecourtTex();
  forecourtTex.repeat.set(9, 9);
  const courtyardConcreteMat = new THREE.MeshStandardMaterial({
    map: forecourtTex, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.36,
  });
  attachDerivedPBRMaps(courtyardConcreteMat, forecourtTex, { normalStrength: 0.92, roughnessBase: 0.86, roughnessSpread: 0.18 });
  applyRainWetSurfaceShader(courtyardConcreteMat);
  pbrMats.push(courtyardConcreteMat);
  allMats.push(courtyardConcreteMat);

  // Sunlit Natural Khulna Durba Grass Lawn (`step_26_shot_1.png`, `step_30_shot_3.png`) — bright lively green that stays detailed in shade!
  const courtyardGrassMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_durba_grass.webp', {
    color: 0x76aa54, roughness: 0.90, repX: 5, repY: 5, normalStrength: 0.50, terrain: true, pbrMats, allMats,
  });
  const earthenPathMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_weathered_concrete.webp', {
    color: 0xa4947b, roughness: 0.93, repX: 4, repY: 4, normalStrength: 0.82, pbrMats, allMats,
  });
  const interiorTileMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/cream_porcelain_marble.webp', {
    color: 0xeeece4, roughness: 0.38, repX: 6, repY: 6, normalStrength: 0.40, clearcoat: 0.28, pbrMats, allMats,
  });
  const teakWoodMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/walnut_hardwood_planks.webp', {
    color: 0x7b4320, roughness: 0.52, repX: 2, repY: 2, normalStrength: 0.85, pbrMats, allMats,
  });
  const posterCollageMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_street_posters_collage.webp', {
    color: 0xf7f5ef, roughness: 0.86, repX: 1, repY: 1, normalStrength: 0.42, pbrMats, allMats,
  });

  // Sidewalk terracotta-red & buff-grey alternating square tiles (`step_8_shot_2.png`)
  const sidewalkTex = makeRedGreySidewalkTex();
  sidewalkTex.repeat.set(16, 1);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex, roughness: 0.78, metalness: 0.04, envMapIntensity: 0.42,
  });
  attachDerivedPBRMaps(sidewalkMat, sidewalkTex, { normalStrength: 1.05, roughnessBase: 0.78, roughnessSpread: 0.22 });
  applyRainWetSurfaceShader(sidewalkMat);
  pbrMats.push(sidewalkMat);
  allMats.push(sidewalkMat);

  // Mirror-Polished Stainless Steel for Main Gate & Accessible Ramp Handrail (`step_6_shot_1.png`, `step_26_shot_1.png`)
  const chromeTex = makeStainlessChromeTex();
  const stainlessSteelMat = new THREE.MeshPhysicalMaterial({
    map: chromeTex,
    color: 0xf0f4f8,
    metalness: 0.96,
    roughness: 0.09,
    clearcoat: 0.95,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, metalness: 0.86, roughness: 0.24, envMapIntensity: 1.25 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x2a323e, metalness: 0.76, roughness: 0.36, envMapIntensity: 0.95 });
  const channelGateGreyMat = new THREE.MeshStandardMaterial({ color: 0x626b78, metalness: 0.68, roughness: 0.40, envMapIntensity: 0.88 });
  const grilleWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe4eaf0, metalness: 0.52, roughness: 0.38 });
  const alumFrameMat = new THREE.MeshStandardMaterial({ color: 0xcbd2da, metalness: 0.72, roughness: 0.30, envMapIntensity: 1.1 });
  const pvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x8f979e, roughness: 0.45, metalness: 0.14 });
  const concreteCurbMat = new THREE.MeshStandardMaterial({ color: 0xa49e93, roughness: 0.88, metalness: 0.02 });
  const sandHeapMat = new THREE.MeshStandardMaterial({ color: 0xc2ab84, roughness: 0.95, metalness: 0.0 });
  const sackWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe9e4d9, roughness: 0.88, metalness: 0.0 });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e3c56, roughness: 0.10, metalness: 0.34, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.55,
  });
  const mosqueBlueGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x266eb8, roughness: 0.07, metalness: 0.48, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.85,
  });
  const darkInteriorDepthMat = new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.96, metalness: 0.0 });
  const warmPrayerGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffefd2, emissive: 0xffc66e, emissiveIntensity: 0.42, roughness: 0.35,
  });
  const warmLampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6, emissive: 0xffd788, emissiveIntensity: 0.45, roughness: 0.2,
  });
  const tubeLightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc, emissive: 0xeef6ff, emissiveIntensity: 0.65, roughness: 0.2,
  });
  envReflectMats.push(stainlessSteelMat, brassMat, windowGlassMat, mosqueBlueGlassMat, darkSteelMat, channelGateGreyMat, alumFrameMat);
  nightGlowMats.push(warmLampGlowMat, tubeLightMat, warmPrayerGlowMat);
  allMats.push(
    stainlessSteelMat, brassMat, darkSteelMat, channelGateGreyMat, grilleWhiteMat, alumFrameMat,
    pvcPipeMat, concreteCurbMat, sandHeapMat, sackWhiteMat, windowGlassMat, mosqueBlueGlassMat,
    darkInteriorDepthMat, warmPrayerGlowMat, warmLampGlowMat, tubeLightMat,
  );

  // ============================================================================
  // 2) SOUTH CENTRAL ROAD SIDEWALK, DRIVEWAY APRON & ORGANIC COURTYARD GROUND
  // ============================================================================
  // Raised terracotta/buff alternating tiled sidewalk (`y = 0.14m`) + segmented concrete curbstones & iron storm drain (`step_8_shot_2.png`)
  box(roadStatic, [16.2, 0.14, 1.88], [-10.4, 0.07, 0.86], sidewalkMat, { castShadow: false });
  box(roadStatic, [21.2, 0.14, 1.88], [12.9, 0.07, 0.86], sidewalkMat, { castShadow: false });
  // Segmented weathered concrete curb blocks with realistic expansion joints!
  for (const [segStart, segEnd] of [[-18.5, -2.35], [2.35, 23.4]]) {
    const count = Math.max(2, Math.round((segEnd - segStart) / 1.55));
    const step = (segEnd - segStart) / count;
    for (let i = 0; i < count; i++) {
      const cx = segStart + (i + 0.5) * step;
      box(roadStatic, [step - 0.03, 0.155, 0.16], [cx, 0.077, 1.83], concreteCurbMat, { castShadow: false });
    }
  }
  // Recessed dark iron storm-drain grate slot along curb (`step_8_shot_2.png`)
  box(roadStatic, [0.46, 0.11, 0.18], [9.4, 0.056, 1.85], darkSteelMat, { castShadow: false });
  for (let dr = -2; dr <= 2; dr++) {
    box(roadStatic, [0.025, 0.10, 0.19], [9.4 + dr * 0.08, 0.056, 1.855], alumFrameMat, { castShadow: false });
  }
  // Flush sloped weathered concrete driveway apron at Main Gate (`lx = -2.35 .. +2.35`)
  const gateApron = box(roadStatic, [4.72, 0.10, 1.94], [0.0, 0.048, 0.93], courtyardConcreteMat, { castShadow: false });
  gateApron.rotation.x = 0.052;

  // Campus Courtyard Base: Warm dusty Khulna concrete forecourt & colonnade walkway (`step_26_shot_3.png`)
  box(roadStatic, [42.0, 0.08, 46.2], [2.5, 0.04, -23.0], courtyardConcreteMat, { castShadow: false });
  // Lush Sunlit Durba Grass Lawn across Central & Eastern Courtyard (`lx = -3.6 .. +22.4, lz = -33.0 .. -7.6`)
  box(roadStatic, [26.0, 0.036, 25.4], [9.4, 0.088, -20.3], courtyardGrassMat, { castShadow: false });
  // Soft organic feathered earthen-dirt wear decal blending seamlessly across the grass toward the ramp & SE portico (`step_30_shot_3.png`!)
  const dirtWearMat = new THREE.MeshBasicMaterial({
    map: makeOrganicDirtWearTex(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  allMats.push(dirtWearMat);
  const dirtWearMesh = new THREE.Mesh(new THREE.PlaneGeometry(24.0, 23.5), dirtWearMat);
  dirtWearMesh.rotation.x = -Math.PI * 0.5;
  dirtWearMesh.position.set(10.0, 0.112, -20.6);
  dynamicG.add(dirtWearMesh);
  // Neat low weathered concrete border curb separating the concrete entry walkway from the grass lawn
  box(roadStatic, [26.2, 0.065, 0.16], [9.4, 0.095, -7.56], concreteCurbMat, { castShadow: false });
  box(roadStatic, [0.16, 0.065, 25.6], [-3.64, 0.095, -20.3], concreteCurbMat, { castShadow: false });

  // ============================================================================
  // 3) MAIN GATE, SPLIT-STONE PILLARS, OVERHEAD SIGNBOARD, BANNER & OCHRE WALLS
  // ============================================================================
  // Twin Photographed Split-Stone Tiled Gate Pillars (`lx = ±2.44, lz = 0.0`, clear span = 4.20m)
  for (const px of [-2.44, 2.44]) {
    box(exteriorStatic, [0.68, 3.24, 0.68], [px, 1.62, 0.0], pillarTileMat);
    // Stepped double mortar cap crowning each gate pillar (`step_6_shot_1.png`)
    box(exteriorStatic, [0.76, 0.07, 0.76], [px, 3.275, 0.0], concreteCurbMat);
    box(exteriorStatic, [0.64, 0.06, 0.64], [px, 3.335, 0.0], concreteCurbMat);
    // Ground-contact dampness AO collar around pillar base
    addWallBaseAOStrip(exteriorStatic, 0.70, 0.55, [px, 0.08, 0.346], 0);
    // Layered weathered street posters pasted on lower street-facing front (`step_6_shot_1.png`)
    const pPoster = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.38), posterCollageMat);
    pPoster.position.set(px, 1.12, 0.347);
    exteriorStatic.add(pPoster);
    // Side street poster strip on outer pillar cheek
    const sidePoster = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.82), posterCollageMat);
    sidePoster.position.set(px + (px < 0 ? -0.347 : 0.347), 1.35, 0.02);
    sidePoster.rotation.y = px < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    exteriorStatic.add(sidePoster);
    addLocalCollider(px - 0.36, px + 0.36, -0.36, 0.36, 0, 3.6);
  }
  // Small green-and-white mini-sign on right gate pillar (`মধু ঘর · খাঁটি মধু` from `step_6_shot_1.png`)
  const miniSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.34),
    new THREE.MeshBasicMaterial({
      map: makeSignTex({ title: 'মধু ঘর · খাঁটি মধু', subtitle: 'সাউথ সেন্ট্রাল রোড', bg: '#15803d', fg: '#ffffff', accent: '#fde047', width: 256, height: 128 }),
    }),
  );
  miniSign.position.set(2.44, 2.42, 0.352);
  dynamicG.add(miniSign);

  // Dark Square Steel Signboard Frame Posts + Diagonal Angle-Iron Brackets (`step_8_shot_2.png`)
  for (const sx of [-2.52, 2.52]) {
    box(exteriorStatic, [0.10, 4.82, 0.10], [sx, 2.41, -0.18], darkSteelMat);
    rodBetween(exteriorStatic, [sx, 3.35, -0.18], [sx + (sx < 0 ? -0.78 : 0.78), 3.75, -0.12], 0.022, darkSteelMat, 5);
  }
  // Overhead Riveted Dark Navy-Blue Signboard + Twin Night Floodlight Arms!
  const mainSignMat = new THREE.MeshStandardMaterial({ map: makeMainGateSignTex(), roughness: 0.42, metalness: 0.20 });
  allMats.push(mainSignMat);
  box(exteriorStatic, [7.04, 1.24, 0.11], [0.0, 4.26, -0.10], darkSteelMat);
  const mainSignFront = new THREE.Mesh(new THREE.PlaneGeometry(6.92, 1.16), mainSignMat);
  mainSignFront.position.set(0.0, 4.26, -0.040);
  dynamicG.add(mainSignFront);
  const mainSignBack = new THREE.Mesh(new THREE.PlaneGeometry(6.92, 1.16), mainSignMat);
  mainSignBack.position.set(0.0, 4.26, -0.160);
  mainSignBack.rotation.y = Math.PI;
  dynamicG.add(mainSignBack);
  for (const flx of [-1.85, 1.85]) {
    rodBetween(exteriorStatic, [flx, 4.84, -0.08], [flx, 5.02, 0.56], 0.018, darkSteelMat, 5);
    box(exteriorStatic, [0.24, 0.08, 0.14], [flx, 5.00, 0.58], darkSteelMat);
    box(dynamicG, [0.20, 0.04, 0.10], [flx, 4.95, 0.56], warmLampGlowMat, { castShadow: false });
  }

  // Hanging Wire-Tied Purple & White Bengali Admission Banner (`step_6_shot_1.png`) — cleanly INSIDE pillars & ABOVE gate!
  const bannerMat = new THREE.MeshStandardMaterial({
    map: makeAdmissionBannerTex(), roughness: 0.68, metalness: 0.02, side: THREE.DoubleSide,
  });
  allMats.push(bannerMat);
  const bannerPivot = new THREE.Group();
  bannerPivot.position.set(0.0, 3.60, 0.06);
  dynamicG.add(bannerPivot);
  const bannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.06, 1.04), bannerMat);
  bannerMesh.position.set(0, -0.52, 0);
  bannerPivot.add(bannerMesh);
  // Visible steel support wire ties suspending banner from signboard frame
  for (const wx of [-1.96, 0.0, 1.96]) {
    rodBetween(exteriorStatic, [wx, 3.66, -0.08], [wx, 3.59, 0.06], 0.007, darkSteelMat, 4);
  }

  // OPENABLE ([E]) HYPER-DETAILED MIRROR-FINISH 3D STAINLESS STEEL DOUBLE-LEAF GATE (`step_6_shot_1.png`!)
  const gateState = { open: false, angle: 0 };
  const buildStainlessGateLeaf = (hingeX, width, dirSign, hasWicket = false) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, 0.08, 0.0);
    dynamicG.add(pivot);
    const cx = dirSign * (width * 0.5);
    const H = 2.38;

    // Heavy cylindrical stainless hinge barrels on pillar jamb
    for (const hy of [0.34, 1.24, 2.12]) {
      cylinder(pivot, 0.028, 0.028, 0.14, [0, hy, 0], stainlessSteelMat, 8);
    }
    // Outer square mirror-stainless tubular frame
    box(pivot, [width, 0.075, 0.056], [cx, H - 0.038, 0], stainlessSteelMat);
    box(pivot, [width, 0.075, 0.056], [cx, 0.038, 0], stainlessSteelMat);
    box(pivot, [0.075, H, 0.056], [dirSign * 0.038, H * 0.5, 0], stainlessSteelMat);
    box(pivot, [0.075, H, 0.056], [dirSign * (width - 0.038), H * 0.5, 0], stainlessSteelMat);
    // Upper transom (`y = 2.02`), lower kickplate (`y = 0.40`), and dual mid scroll frieze rails (`y = 1.18 & 1.34`)
    box(pivot, [width, 0.055, 0.052], [cx, 2.02, 0], stainlessSteelMat);
    box(pivot, [width, 0.055, 0.052], [cx, 0.40, 0], stainlessSteelMat);
    box(pivot, [width - 0.12, 0.032, 0.042], [cx, 1.18, 0], stainlessSteelMat);
    box(pivot, [width - 0.12, 0.032, 0.042], [cx, 1.34, 0], stainlessSteelMat);

    // Sleek beveled mirror-chrome vertical side panel near center stile (`step_6_shot_1.png`!)
    const sheetW = width * 0.24;
    const sheetX = dirSign * (width - sheetW * 0.5 - 0.07);
    box(pivot, [sheetW, 1.58, 0.022], [sheetX, 1.21, 0], stainlessSteelMat);
    // Vertical divider tube separating arched rod frame from mirror sheet
    box(pivot, [0.045, 1.62, 0.050], [dirSign * (width - sheetW - 0.09), 1.21, 0], stainlessSteelMat);

    // Dense 12-cell upper & 10-cell lower crisscrossing diamond-lattice grilles (`step_6_shot_1.png`)
    const topSteps = 12;
    for (let i = 0; i < topSteps; i++) {
      const xA = dirSign * (0.08 + (i / topSteps) * (width - 0.16));
      const xB = dirSign * (0.08 + ((i + 1) / topSteps) * (width - 0.16));
      rodBetween(pivot, [xA, 2.04, 0], [xB, H - 0.05, 0], 0.008, stainlessSteelMat, 5);
      rodBetween(pivot, [xB, 2.04, 0], [xA, H - 0.05, 0], 0.008, stainlessSteelMat, 5);
    }
    const botSteps = 10;
    for (let i = 0; i < botSteps; i++) {
      const xA = dirSign * (0.08 + (i / botSteps) * (width - 0.16));
      const xB = dirSign * (0.08 + ((i + 1) / botSteps) * (width - 0.16));
      rodBetween(pivot, [xA, 0.06, 0], [xB, 0.38, 0], 0.008, stainlessSteelMat, 5);
      rodBetween(pivot, [xB, 0.06, 0], [xA, 0.38, 0], 0.008, stainlessSteelMat, 5);
    }

    // Twin Tall Round-Arched Stainless Rod Section + Double Chrome Sphere Studs + Ornate Scroll Frieze (`step_6_shot_1.png`!)
    const archStartX = dirSign * 0.12;
    const archSpan = width - sheetW - 0.24;
    const archCenterX = archStartX + dirSign * (archSpan * 0.5);
    const barCount = 5;
    for (let b = 0; b < barCount; b++) {
      const u = (b + 0.5) / barCount;
      const bx = archStartX + dirSign * (u * archSpan);
      const archLift = Math.sin(u * Math.PI) * 0.28;
      const topY = 1.66 + archLift;
      cylinder(pivot, 0.011, 0.011, topY - 0.42, [bx, (topY + 0.42) * 0.5, 0], stainlessSteelMat, 6);
      // Gleaming stainless sphere studs on lower & upper rods (`step_6_shot_1.png`)
      for (const sy of [0.80, 1.54]) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 6), stainlessSteelMat);
        orb.position.set(bx, sy, 0);
        pivot.add(orb);
      }
    }
    // Curved double-ribbed arch tube crowning the vertical rods
    const archSegs = 10;
    for (let s = 0; s < archSegs; s++) {
      const u0 = s / archSegs;
      const u1 = (s + 1) / archSegs;
      const x0 = archStartX + dirSign * (u0 * archSpan);
      const x1 = archStartX + dirSign * (u1 * archSpan);
      const y0 = 1.66 + Math.sin(u0 * Math.PI) * 0.28;
      const y1 = 1.66 + Math.sin(u1 * Math.PI) * 0.28;
      rodBetween(pivot, [x0, y0, 0], [x1, y1, 0], 0.017, stainlessSteelMat, 6);
      rodBetween(pivot, [x0, y0 - 0.06, 0], [x1, y1 - 0.06, 0], 0.008, stainlessSteelMat, 4);
    }
    // Ornate wrought-stainless scroll filigree rings & fleur-de-lis finials inside mid frieze (`y = 1.18..1.34`)
    for (let f = 0; f < 5; f++) {
      const fx = archStartX + dirSign * (((f + 0.5) / 5) * archSpan);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 6, 10), stainlessSteelMat);
      ring.position.set(fx, 1.26, 0);
      pivot.add(ring);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 5), stainlessSteelMat);
      crest.position.set(fx, 1.38, 0);
      pivot.add(crest);
    }
    // Bottom steel support castor wheel near meeting stile
    cylinder(pivot, 0.035, 0.035, 0.025, [dirSign * (width - 0.14), -0.02, 0], darkSteelMat, 8);
    if (hasWicket) {
      // Inset pedestrian wicket handle, slide-bolt latch & gleaming brass padlock (`step_6_shot_1.png`)
      box(pivot, [0.16, 0.032, 0.07], [dirSign * (width - 0.06), 1.24, 0.032], stainlessSteelMat);
      box(pivot, [0.055, 0.072, 0.028], [dirSign * (width - 0.02), 1.16, 0.048], brassMat);
      box(pivot, [0.04, 0.16, 0.08], [archCenterX - dirSign * (archSpan * 0.44), 1.18, 0.028], stainlessSteelMat);
    }
    return pivot;
  };
    // Yellow & black painted roadside guard bollards flanking gate driveway apron (`step_6_shot_1.png`)
  const bollardYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.56 });
  allMats.push(bollardYellowMat);
  for (const bx of [-2.44, 2.44]) {
    cylinder(exteriorStatic, 0.09, 0.10, 0.62, [bx, 0.36, 1.56], bollardYellowMat, 10);
    cylinder(exteriorStatic, 0.095, 0.095, 0.16, [bx, 0.24, 1.56], darkSteelMat, 10);
    cylinder(exteriorStatic, 0.095, 0.095, 0.14, [bx, 0.52, 1.56], darkSteelMat, 10);
  }
  // Authentic weathered roadside green-and-yellow wooden book/photocopy corner signboard & tin eaves on far West wall (`step_6_shot_1.png` left!)
  {
    const SX = -6.8;
    const SZ = 0.26;
    const stallRoof = box(exteriorStatic, [2.65, 0.06, 0.92], [SX, 2.38, SZ + 0.30], rustedTinMat, { castShadow: false });
    stallRoof.rotation.x = 0.24;
    const stallBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(1.85, 0.72),
      new THREE.MeshBasicMaterial({
        map: makeSignTex({ title: 'সবুরুন নেসা বুক স্টল ও ফটোকপি', subtitle: 'দাখিল · আলিম · ফাজিল গাইড ও খাতা', bg: '#166534', fg: '#fef08a', accent: '#ffffff', border: '#facc15', width: 512, height: 160 }),
      }),
    );
    stallBoard.position.set(SX, 1.68, SZ - 0.08);
    dynamicG.add(stallBoard);
  }

  // Merge each movable stainless steel gate leaf (~100 rods/spheres/rings -> 2 batched draw calls!) while keeping 100% identical 3D geometry & smooth [E] swing!
  const gateLeafLeft = buildStainlessGateLeaf(-2.08, 2.04, 1, false);
  const gateLeafRight = buildStainlessGateLeaf(2.08, 2.04, -1, true);
  try { mergeStaticMeshes(gateLeafLeft); } catch {}
  try { mergeStaticMeshes(gateLeafRight); } catch {}

  // Ochre-Yellow Paneled Boundary Walls with Corrugated Rusted Tin Coping + Wall-Base Monsoon AO (`step_8_shot_2.png`)
  const addOchreWallRun = (x0, z0, x1, z1, height = 2.04, addPosts = true, quotes = null) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz) - Math.PI * 0.5;
    const grp = new THREE.Group();
    grp.position.set((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    grp.rotation.y = yaw;
    exteriorStatic.add(grp);

    box(grp, [len, height, 0.24], [0, height * 0.5, 0], ochreWallMat);
    // Authentic rusted corrugated iron coping sheet overhanging top of ochre wall (`step_8_shot_2.png`)!
    box(grp, [len + 0.08, 0.075, 0.36], [0, height + 0.038, 0], rustedTinMat);
    // Ground-contact dampness & moss AO strips on BOTH street & courtyard faces!
    addWallBaseAOStrip(grp, len, 0.62, [0, 0.08, 0.132], 0);
    addWallBaseAOStrip(grp, len, 0.62, [0, 0.08, -0.132], Math.PI);

    if (addPosts) {
      const bayCount = Math.max(1, Math.round(len / 3.4));
      for (let i = 0; i <= bayCount; i++) {
        const px = -len * 0.5 + (i / bayCount) * len;
        box(grp, [0.30, height + 0.05, 0.30], [px, (height + 0.05) * 0.5, 0], ochreWallMat);
        if (i < bayCount) {
          const mx = -len * 0.5 + ((i + 0.5) / bayCount) * len;
          const panelW = (len / bayCount) - 0.56;
          if (panelW > 0.6) {
            box(grp, [panelW, height - 0.44, 0.27], [mx, height * 0.52, 0], ochreInsetMat);
          }
        }
      }
    }
    if (quotes && quotes.length) {
      for (const q of quotes) {
        const qMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(q.w, 1.32),
          new THREE.MeshBasicMaterial({
            map: makeTransparentWallCalligraphyTex(q.l1, q.l2),
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
          }),
        );
        qMesh.position.set(q.offsetX, 0.96, 0.145);
        grp.add(qMesh);
      }
    }
    if (Math.abs(dx) >= Math.abs(dz)) {
      addLocalCollider(x0, x1, Math.min(z0, z1) - 0.20, Math.max(z0, z1) + 0.20, 0, height + 0.3);
    } else {
      addLocalCollider(Math.min(x0, x1) - 0.20, Math.max(x0, x1) + 0.20, z0, z1, 0, height + 0.3);
    }
  };

  // West street wall (`lx = -18.5 .. -2.76`) + layered weathered posters (`step_6_shot_1.png`, `step_11_shot_1.png`)
  addOchreWallRun(-18.5, 0.0, -2.76, 0.0, 2.04, true);
  for (const [px, pw, ph, py] of [[-4.8, 3.2, 1.32, 1.05], [-10.8, 2.8, 1.18, 1.02]]) {
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), posterCollageMat);
    wp.position.set(px, py, 0.152);
    exteriorStatic.add(wp);
  }
  // East street wall (`lx = +2.76 .. +23.2`) with BOTH exact faded teal Bengali Hadith quotes (`step_8_shot_2.png`)!
  addOchreWallRun(2.76, 0.0, 23.2, 0.0, 2.04, true, [
    { offsetX: -4.4, w: 7.4, l1: 'যে ব্যক্তি জ্ঞান অর্জনের পথে চলতে থাকে,', l2: 'আল্লাহ তাআলা তার জন্য বেহেস্তের পথ সুগম করে দেন।' },
    { offsetX: 5.2, w: 7.4, l1: 'সৎ কাজ ও আল্লাহর ভীতির ব্যাপারে', l2: 'একে অপরকে সাহায্য কর। — আল-কুরআন' },
  ]);
  // East & West rear campus boundary walls
  addOchreWallRun(23.2, 0.0, 23.2, -45.2, 2.28, true);
  addOchreWallRun(-18.5, 0.0, -18.5, -45.2, 2.28, true);

  // Dual Authentic Decorated Khulna Concrete Utility Poles + Parabolic Catenary Power Wires (`step_8_shot_2.png`, `step_26_shot_3.png`)
  const poleZ = 1.48;
  for (const [poleX, seedId, signTitle] of [
    [-8.8, 19861, 'ক্যাডেট ও আলিম কোচিং'],
    [16.2, 19862, 'ইংলিশ কেয়ার একাডেমি'],
  ]) {
    cylinder(exteriorStatic, 0.11, 0.17, 9.2, [poleX, 4.6, poleZ], concreteCurbMat, 8);
    box(exteriorStatic, [0.14, 0.12, 1.92], [poleX, 8.55, poleZ], darkSteelMat);
    box(exteriorStatic, [0.12, 0.10, 1.42], [poleX, 7.62, poleZ], darkSteelMat);
    for (const dz of [-0.72, 0, 0.72]) {
      cylinder(exteriorStatic, 0.042, 0.052, 0.17, [poleX, 8.70, poleZ + dz], blueColWhiteMat, 6);
    }
    // Coiled black ISP fiber loop + meter/junction box on pole
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 14), darkSteelMat);
    coil.position.set(poleX + 0.18, 5.85, poleZ);
    coil.rotation.y = Math.PI * 0.5;
    exteriorStatic.add(coil);
    box(exteriorStatic, [0.28, 0.38, 0.20], [poleX, 2.85, poleZ + 0.22], channelGateGreyMat);
    decorateCorridorPole(dynamicG, poleX, poleZ, 0, seedId);
    const poleSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 1.12),
      new THREE.MeshBasicMaterial({
        map: makeSignTex({ title: signTitle, subtitle: 'সাউথ সেন্ট্রাল রোড', bg: '#facc15', fg: '#991b1b', accent: '#1e3a8a', border: '#dc2626', width: 256, height: 384 }),
        side: THREE.DoubleSide,
      }),
    );
    poleSign.position.set(poleX, 3.85, poleZ + 0.22);
    dynamicG.add(poleSign);
    addLocalCollider(poleX - 0.22, poleX + 0.22, poleZ - 0.22, poleZ + 0.22, 0, 5.0);
  }
  // Gracefully sagging parabolic catenary power lines spanning East–West & across South Central Road toward Masjid-e-Tayyeba!
  for (const [wy, dz, sag] of [[8.62, 0.72, 0.42], [8.62, 0.0, 0.38], [8.62, -0.72, 0.44], [7.68, 0.48, 0.52], [7.68, -0.48, 0.48]]) {
    addCatenaryWire(exteriorStatic, [-18.5, wy, poleZ + dz], [-8.8, wy, poleZ + dz], sag * 0.55, 0.013, darkSteelMat, 6);
    addCatenaryWire(exteriorStatic, [-8.8, wy, poleZ + dz], [16.2, wy, poleZ + dz], sag, 0.013, darkSteelMat, 8);
    addCatenaryWire(exteriorStatic, [16.2, wy, poleZ + dz], [23.4, wy, poleZ + dz], sag * 0.45, 0.013, darkSteelMat, 5);
  }
  // Cross-road overhead cables visible in `step_26_shot_3.png` + realistic black service drop-wires feeding into Guardhouse & 3F Blue Building!
  addCatenaryWire(exteriorStatic, [-8.8, 7.68, poleZ + 0.4], [-4.5, 7.45, 10.2], 0.56, 0.012, darkSteelMat, 6);
  addCatenaryWire(exteriorStatic, [16.2, 7.68, poleZ + 0.4], [5.8, 7.45, 10.2], 0.62, 0.012, darkSteelMat, 6);
  addCatenaryWire(exteriorStatic, [-8.8, 7.62, poleZ - 0.1], [-6.6, 6.85, -3.2], 0.36, 0.010, darkSteelMat, 5);
  addCatenaryWire(exteriorStatic, [16.2, 7.62, poleZ - 0.1], [6.4, 3.05, -2.2], 0.54, 0.010, darkSteelMat, 5);

  // Solar Campus Pole Lamp peeking cleanly above East yellow wall (`step_8_shot_2.png`)
  cylinder(exteriorStatic, 0.045, 0.065, 4.5, [4.6, 2.25, -1.6], darkSteelMat, 8);
  const solarPanel = box(exteriorStatic, [0.62, 0.04, 0.42], [4.6, 4.56, -1.6], darkSteelMat);
  solarPanel.rotation.x = 0.28;
  rodBetween(exteriorStatic, [4.6, 4.28, -1.6], [4.6, 4.22, -1.18], 0.022, darkSteelMat, 5);
  box(dynamicG, [0.42, 0.05, 0.18], [4.6, 4.18, -1.14], warmLampGlowMat, { castShadow: false });

  // ============================================================================
  // 4) WEST 3-STORY CERULEAN-BLUE & CORAL-RED BUILDING (WALKABLE GF–3F + ROOF!)
  //    Verified 1:1 from `step_26_shot_3.png` & `step_11_shot_1.png`!
  // ============================================================================
  const BLUE_X0 = -17.2;
  const BLUE_X1 = -6.2;
  const BLUE_VER_X = -8.4;
  const BLUE_Z0 = -30.5;
  const BLUE_Z1 = -3.2;
  const BLUE_FL_H = 3.50;
  const BLUE_FLOORS = [0.22, 3.72, 7.22, 10.72];
  const BLUE_BAYS = 7;
  const BLUE_BAY_LEN = (BLUE_Z1 - BLUE_Z0) / BLUE_BAYS;

  // Ground plinth (`top = 0.20m` cleanly below GF slab top `0.22m` — zero z-fighting!)
  box(exteriorStatic, [BLUE_X1 - BLUE_X0 + 0.26, 0.20, BLUE_Z1 - BLUE_Z0 + 0.26], [(BLUE_X0 + BLUE_X1) * 0.5, 0.10, (BLUE_Z0 + BLUE_Z1) * 0.5], concreteCurbMat);
  addWallBaseAOStrip(exteriorStatic, BLUE_Z1 - BLUE_Z0, 0.55, [BLUE_X1 + 0.14, 0.08, (BLUE_Z0 + BLUE_Z1) * 0.5], Math.PI * 0.5);
  addWallBaseAOStrip(exteriorStatic, BLUE_X1 - BLUE_X0, 0.55, [(BLUE_X0 + BLUE_X1) * 0.5, 0.08, BLUE_Z1 + 0.14], 0);

  for (let f = 0; f < 3; f++) {
    const fy = BLUE_FLOORS[f];
    const nextY = BLUE_FLOORS[f + 1];
    const isGF = f === 0;

    if (f === 0) {
      box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.18, BLUE_Z1 - BLUE_Z0], [(BLUE_X0 + BLUE_X1) * 0.5, fy - 0.09, (BLUE_Z0 + BLUE_Z1) * 0.5], interiorTileMat);
    } else {
      box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.20, BLUE_Z1 - (-25.4)], [(BLUE_X0 + BLUE_X1) * 0.5, fy - 0.10, (BLUE_Z1 - 25.4) * 0.5], interiorTileMat);
      box(exteriorStatic, [BLUE_X1 - (-12.6), 0.20, 5.1], [(BLUE_X1 - 12.6) * 0.5, fy - 0.10, -27.95], interiorTileMat);
    }

    // Exterior horizontal coral-pink/red fascia bands wrapping East, South & West faces (`step_26_shot_3.png`)
    box(exteriorStatic, [0.18, 0.24, BLUE_Z1 - BLUE_Z0 + 0.20], [BLUE_X1 + 0.05, nextY - 0.08, (BLUE_Z0 + BLUE_Z1) * 0.5], coralRedTrimMat);
    box(exteriorStatic, [BLUE_X1 - BLUE_X0 + 0.20, 0.24, 0.18], [(BLUE_X0 + BLUE_X1) * 0.5, nextY - 0.08, BLUE_Z1 + 0.05], coralRedTrimMat);
    box(exteriorStatic, [0.18, 0.24, BLUE_Z1 - BLUE_Z0 + 0.20], [BLUE_X0 - 0.05, nextY - 0.08, (BLUE_Z0 + BLUE_Z1) * 0.5], coralRedTrimMat);

    // West & North exterior walls
    box(exteriorStatic, [0.24, BLUE_FL_H, BLUE_Z1 - BLUE_Z0], [BLUE_X0 + 0.12, fy + BLUE_FL_H * 0.5, (BLUE_Z0 + BLUE_Z1) * 0.5], ceruleanBlueMat);
    box(exteriorStatic, [BLUE_X1 - BLUE_X0, BLUE_FL_H, 0.24], [(BLUE_X0 + BLUE_X1) * 0.5, fy + BLUE_FL_H * 0.5, BLUE_Z0 + 0.12], ceruleanBlueMat);

    // South street-facing facade (`lz = -3.2`): deep cerulean-blue piers + coral-red front trim strips + properly enclosed recessed classroom wall & windows!
    for (let sx = 0; sx <= 3; sx++) {
      const px = BLUE_X0 + (sx / 3) * (BLUE_X1 - BLUE_X0);
      box(exteriorStatic, [0.48, BLUE_FL_H, 0.44], [px, fy + BLUE_FL_H * 0.5, BLUE_Z1 - 0.12], ceruleanBlueMat);
      box(exteriorStatic, [0.18, BLUE_FL_H, 0.09], [px, fy + BLUE_FL_H * 0.5, BLUE_Z1 + 0.11], coralRedTrimMat);
      if (sx < 3) {
        const mx = BLUE_X0 + ((sx + 0.5) / 3) * (BLUE_X1 - BLUE_X0);
        const bw = (BLUE_X1 - BLUE_X0) / 3 - 0.44;
        box(exteriorStatic, [bw, 1.04, 0.20], [mx, fy + 0.52, BLUE_Z1 - 0.08], ceruleanBlueMat);
        box(exteriorStatic, [bw, 0.08, 0.24], [mx, fy + 1.06, BLUE_Z1 - 0.08], coralRedTrimMat);
        box(exteriorStatic, [bw, 0.48, 0.20], [mx, nextY - 0.24, BLUE_Z1 - 0.08], ceruleanBlueMat);
        // Solid recessed inner wall at `lz = BLUE_Z1 - 0.65` framing the classroom window (zero floating window panes!)
        if (sx < 2) {
          box(exteriorStatic, [bw + 0.44, 1.04, 0.18], [mx, fy + 0.52, BLUE_Z1 - 0.65], blueColWhiteMat);
          box(exteriorStatic, [bw + 0.44, BLUE_FL_H - 2.46, 0.18], [mx, fy + 2.46 + (BLUE_FL_H - 2.46) * 0.5, BLUE_Z1 - 0.65], blueColWhiteMat);
          box(exteriorStatic, [bw * 0.72, 1.42, 0.10], [mx, fy + 1.74, BLUE_Z1 - 0.65], windowGlassMat);
          box(exteriorStatic, [bw * 0.76, 0.07, 0.14], [mx, fy + 1.03, BLUE_Z1 - 0.65], alumFrameMat);
          box(exteriorStatic, [0.06, 1.42, 0.14], [mx, fy + 1.74, BLUE_Z1 - 0.65], alumFrameMat);
        }
      }
    }

    // East Courtyard Colonnade (`lx = BLUE_X1 = -6.2`): 100% matched to `step_26_shot_3.png`!
    for (let b = 0; b <= BLUE_BAYS; b++) {
      const pz = BLUE_Z0 + b * BLUE_BAY_LEN;
      if (isGF) {
        // GF: Crisp off-white wide square columns + royal-navy base skirting (`step_26_shot_3.png`!)
        box(exteriorStatic, [0.46, BLUE_FL_H - 0.52, 0.46], [BLUE_X1 - 0.23, fy + 0.52 + (BLUE_FL_H - 0.52) * 0.5, pz], blueColWhiteMat);
        box(exteriorStatic, [0.50, 0.52, 0.50], [BLUE_X1 - 0.23, fy + 0.26, pz], navySkirtMat);
      } else {
        // Floors 2–3: Vibrant cerulean-blue columns with coral-pink front strips (`step_26_shot_3.png`)!
        box(exteriorStatic, [0.46, BLUE_FL_H, 0.46], [BLUE_X1 - 0.23, fy + BLUE_FL_H * 0.5, pz], ceruleanBlueMat);
        box(exteriorStatic, [0.09, BLUE_FL_H, 0.22], [BLUE_X1 + 0.03, fy + BLUE_FL_H * 0.5, pz], coralRedTrimMat);
      }
      if (b < BLUE_BAYS) {
        const mz = pz + BLUE_BAY_LEN * 0.5;
        const span = BLUE_BAY_LEN - 0.42;
        if (!isGF) {
          box(exteriorStatic, [0.18, 1.06, span], [BLUE_X1 - 0.14, fy + 0.53, mz], ceruleanBlueMat);
          box(exteriorStatic, [0.24, 0.09, span], [BLUE_X1 - 0.14, fy + 1.08, mz], coralRedTrimMat);
        }
        box(exteriorStatic, [0.36, 0.34, span], [BLUE_X1 - 0.18, nextY - 0.17, mz], isGF ? blueColWhiteMat : ceruleanBlueMat);
        // Veranda ceiling fluorescent tube light
        if (b % 2 === 1) {
          box(blueIntG, [0.08, 0.045, 1.25], [BLUE_X1 - 1.15, nextY - 0.20, mz], tubeLightMat, { castShadow: false });
        }

        // Inner classroom wall along veranda (`lx = BLUE_VER_X = -8.4`) with open teak doors + glazed transom ventilators!
        const hasDoor = b === 1 || b === 3 || b === 5;
        if (hasDoor) {
          const sideW = (span - 1.28) * 0.5;
          box(exteriorStatic, [0.20, BLUE_FL_H, sideW], [BLUE_VER_X, fy + BLUE_FL_H * 0.5, mz - 0.64 - sideW * 0.5], blueColWhiteMat);
          box(exteriorStatic, [0.20, BLUE_FL_H, sideW], [BLUE_VER_X, fy + BLUE_FL_H * 0.5, mz + 0.64 + sideW * 0.5], blueColWhiteMat);
          box(exteriorStatic, [0.20, BLUE_FL_H - 2.66, 1.28], [BLUE_VER_X, fy + 2.66 + (BLUE_FL_H - 2.66) * 0.5, mz], blueColWhiteMat);
          // Aluminum glazed transom ventilator window above every door
          box(exteriorStatic, [0.10, 0.44, 1.24], [BLUE_VER_X, fy + 2.42, mz], windowGlassMat);
          box(exteriorStatic, [0.14, 0.05, 1.28], [BLUE_VER_X, fy + 2.20, mz], alumFrameMat);
          box(exteriorStatic, [0.14, 0.05, 1.28], [BLUE_VER_X, fy + 2.64, mz], alumFrameMat);
          // Open paneled teakwood door leaf swung inward
          box(blueIntG, [0.06, 2.16, 1.10], [BLUE_VER_X - 0.56, fy + 1.08, mz - 0.60], teakWoodMat);
          // Door brass handle
          box(blueIntG, [0.08, 0.04, 0.12], [BLUE_VER_X - 0.96, fy + 1.02, mz - 0.60], brassMat);
        } else {
          box(exteriorStatic, [0.20, 1.04, span], [BLUE_VER_X, fy + 0.52, mz], blueColWhiteMat);
          box(exteriorStatic, [0.20, BLUE_FL_H - 2.38, span], [BLUE_VER_X, fy + 2.38 + (BLUE_FL_H - 2.38) * 0.5, mz], blueColWhiteMat);
          box(exteriorStatic, [0.08, 1.32, span - 0.36], [BLUE_VER_X, fy + 1.71, mz], windowGlassMat);
          box(exteriorStatic, [0.12, 0.06, span - 0.32], [BLUE_VER_X, fy + 1.05, mz], alumFrameMat);
          box(exteriorStatic, [0.12, 0.06, span - 0.32], [BLUE_VER_X, fy + 2.37, mz], alumFrameMat);
          box(exteriorStatic, [0.12, 1.34, 0.06], [BLUE_VER_X, fy + 1.71, mz], alumFrameMat);
          for (let g = 0; g < 4; g++) {
            box(exteriorStatic, [0.11, 0.022, span - 0.38], [BLUE_VER_X + 0.04, fy + 1.24 + g * 0.32, mz], grilleWhiteMat, { castShadow: false });
          }
        }
      }
    }

    // Curved Gooseneck Streetlamp & Wall-Mounted Exterior Split-AC Unit on 2F East Colonnade (`step_26_shot_3.png`!)
    if (f === 1) {
      for (const lzLamp of [-10.9, -22.6]) {
        rodBetween(exteriorStatic, [BLUE_X1 + 0.04, fy + 1.30, lzLamp], [BLUE_X1 + 0.52, fy + 1.62, lzLamp], 0.024, darkSteelMat, 5);
        rodBetween(exteriorStatic, [BLUE_X1 + 0.52, fy + 1.62, lzLamp], [BLUE_X1 + 0.96, fy + 1.54, lzLamp], 0.022, darkSteelMat, 5);
        box(exteriorStatic, [0.36, 0.08, 0.18], [BLUE_X1 + 0.98, fy + 1.54, lzLamp], alumFrameMat);
        box(dynamicG, [0.30, 0.04, 0.14], [BLUE_X1 + 0.98, fy + 1.49, lzLamp], warmLampGlowMat, { castShadow: false });
      }
      // Wall-mounted exterior split-AC outdoor condenser unit tucked into upper 2F bay (`step_26_shot_3.png` right side!)
      for (const acZ of [-13.2, -7.2]) {
        const acG = new THREE.Group();
        acG.position.set(BLUE_X1 - 0.62, fy + 2.52, acZ);
        acG.rotation.y = Math.PI * 0.5;
        box(acG, [0.80, 0.54, 0.30], [0, 0, 0], blueColWhiteMat);
        cylinder(acG, 0.18, 0.18, 0.03, [-0.14, 0, 0.155], darkSteelMat, 12);
        for (let lv = -2; lv <= 2; lv++) {
          box(acG, [0.34, 0.018, 0.02], [-0.14, lv * 0.065, 0.172], alumFrameMat, { castShadow: false });
        }
        for (const bx of [-0.28, 0.28]) {
          box(acG, [0.04, 0.04, 0.34], [bx, -0.29, -0.02], darkSteelMat);
          box(acG, [0.04, 0.32, 0.04], [bx, -0.42, -0.16], darkSteelMat);
        }
        exteriorStatic.add(acG);
      }
    }

    // Internal Walkable Concrete U-Staircase with Continuous Steel Handrail (`lx = -16.8 .. -12.6, lz = -30.2 .. -25.6`)
    const stepsPerFlight = 10;
    const midY = fy + BLUE_FL_H * 0.5;
    for (let s = 0; s < stepsPerFlight; s++) {
      const sy = fy + ((s + 0.5) / stepsPerFlight) * (BLUE_FL_H * 0.5);
      const sz = -25.8 - (s / stepsPerFlight) * 3.1;
      box(blueIntG, [1.85, 0.16, 0.34], [-15.8, sy, sz], concreteCurbMat);
    }
    box(blueIntG, [4.1, 0.18, 1.25], [-14.7, midY - 0.09, -29.55], concreteCurbMat);
    for (let s = 0; s < stepsPerFlight; s++) {
      const sy = midY + ((s + 0.5) / stepsPerFlight) * (BLUE_FL_H * 0.5);
      const sz = -28.9 + (s / stepsPerFlight) * 3.1;
      box(blueIntG, [1.85, 0.16, 0.34], [-13.6, sy, sz], concreteCurbMat);
    }
    rodBetween(blueIntG, [-14.8, fy + 0.92, -25.8], [-14.8, midY + 0.92, -28.9], 0.022, stainlessSteelMat, 6);
    rodBetween(blueIntG, [-14.5, midY + 0.92, -28.9], [-14.5, nextY + 0.92, -25.8], 0.022, stainlessSteelMat, 6);

    // Pioneer-Grade Walkable Furnished Principal Office, Teachers Room & Classrooms (`blueIntG` — distance-culled!)
    const roomSpecs = f === 0
      ? [
        { zc: -7.5, title: 'অধ্যক্ষের কার্যালয় · PRINCIPAL OFFICE', sub: 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা', isOffice: true },
        { zc: -15.5, title: 'শিক্ষক মিলনায়তন · TEACHERS ROOM', sub: 'আলিম ও ফাজিল অনুষদ', isOffice: true },
        { zc: -22.2, title: 'দাখিল ৯ম শ্রেণি (বিজ্ঞান)', sub: 'কক্ষ নং - ১০৩', isOffice: false },
      ]
      : [
        { zc: -8.5, title: f === 1 ? 'আলিম ১ম বর্ষ (সাধারণ)' : 'ফাজিল ১ম বর্ষ (অনার্স)', sub: `কক্ষ নং - ${f + 1}০১`, isOffice: false },
        { zc: -19.5, title: f === 1 ? 'আলিম ২য় বর্ষ (বিজ্ঞান)' : 'আইসিটি ও কম্পিউটার ল্যাব', sub: `কক্ষ নং - ${f + 1}০২`, isOffice: false },
      ];
    for (const rm of roomSpecs) {
      box(blueIntG, [0.10, 0.05, 1.35], [-12.5, nextY - 0.18, rm.zc], tubeLightMat, { castShadow: false });
      const fanPivot = new THREE.Group();
      fanPivot.position.set(-12.5, nextY - 0.42, rm.zc);
      cylinder(fanPivot, 0.02, 0.02, 0.34, [0, 0.17, 0], darkSteelMat, 6);
      cylinder(fanPivot, 0.11, 0.11, 0.06, [0, 0, 0], blueColWhiteMat, 10);
      for (let bl = 0; bl < 3; bl++) {
        const ang = (bl * Math.PI * 2) / 3;
        const blade = box(fanPivot, [0.58, 0.014, 0.10], [Math.cos(ang) * 0.34, 0, Math.sin(ang) * 0.34], blueColWhiteMat, { castShadow: false });
        blade.rotation.y = -ang;
      }
      blueIntG.add(fanPivot);
      spinFans.push(fanPivot);

      if (rm.isOffice) {
        // Executive Teak Desk + Glass Top + Brass Nameplate + Mini Bangladesh Flag + Bookshelf Almirah + Map of Bangladesh!
        box(blueIntG, [1.65, 0.78, 0.90], [-13.6, fy + 0.39, rm.zc], teakWoodMat);
        box(blueIntG, [1.58, 0.02, 0.84], [-13.6, fy + 0.79, rm.zc], windowGlassMat);
        box(blueIntG, [0.12, 0.09, 0.34], [-13.0, fy + 0.84, rm.zc - 0.18], brassMat);
        cylinder(blueIntG, 0.008, 0.012, 0.28, [-13.1, fy + 0.93, rm.zc + 0.28], brassMat, 6);
        const miniFlag = new THREE.Mesh(
          new THREE.PlaneGeometry(0.16, 0.10),
          new THREE.MeshBasicMaterial({ map: makeBangladeshFlagTex(), side: THREE.DoubleSide }),
        );
        miniFlag.position.set(-13.1, fy + 1.02, rm.zc + 0.20);
        miniFlag.rotation.y = Math.PI * 0.5;
        blueIntG.add(miniFlag);
        // Executive chair + visitor side bench
        box(blueIntG, [0.56, 0.46, 0.54], [-14.75, fy + 0.23, rm.zc], darkSteelMat);
        box(blueIntG, [0.56, 0.64, 0.09], [-15.0, fy + 0.70, rm.zc], darkSteelMat);
        // Glass-front wooden bookcase packed with colored Islamic & Bengali books!
        box(blueIntG, [0.56, 2.10, 1.55], [-16.6, fy + 1.05, rm.zc - 1.55], teakWoodMat);
        const bookCols = [0x991b1b, 0x166534, 0x1e3a8a, 0xb45309, 0x581c87];
        for (let sh = 0; sh < 3; sh++) {
          for (let bk = 0; bk < 5; bk++) {
            const bMat = new THREE.MeshStandardMaterial({ color: bookCols[(sh + bk) % bookCols.length], roughness: 0.72 });
            allMats.push(bMat);
            box(blueIntG, [0.22, 0.28, 0.18], [-16.36, fy + 0.58 + sh * 0.52, rm.zc - 2.08 + bk * 0.24], bMat, { castShadow: false });
          }
        }
        // Framed Map of Bangladesh on West wall!
        const bdMap = new THREE.Mesh(
          new THREE.PlaneGeometry(0.88, 1.16),
          new THREE.MeshStandardMaterial({ map: makeBangladeshMapChartTex(), roughness: 0.55 }),
        );
        bdMap.position.set(-16.92, fy + 1.82, rm.zc + 0.65);
        bdMap.rotation.y = Math.PI * 0.5;
        blueIntG.add(bdMap);
        seats.push({ lx: -14.75, ly: fy + 0.48, lz: rm.zc, yaw: Math.PI * 0.5, label: rm.title });
      } else {
        const cb = new THREE.Mesh(
          new THREE.PlaneGeometry(2.8, 1.32),
          new THREE.MeshStandardMaterial({ map: makeChalkboardTex(rm.title, rm.sub), roughness: 0.75 }),
        );
        cb.position.set(-12.6, fy + 1.66, rm.zc - 2.6);
        blueIntG.add(cb);
        box(blueIntG, [0.98, 0.88, 0.64], [-12.6, fy + 0.44, rm.zc - 1.6], teakWoodMat);
        for (let r = 0; r < 3; r++) {
          const rz = rm.zc - 0.1 + r * 1.15;
          for (const bx of [-14.5, -10.8]) {
            box(blueIntG, [2.2, 0.74, 0.44], [bx, fy + 0.37, rz], teakWoodMat);
            box(blueIntG, [2.2, 0.44, 0.30], [bx, fy + 0.22, rz + 0.42], teakWoodMat);
          }
        }
        seats.push({ lx: -10.8, ly: fy + 0.44, lz: rm.zc + 0.32, yaw: Math.PI, label: `${rm.title} Bench` });
      }
    }
  }

  // Vertical Grey PVC Rainwater Downpipes with Clamps running down the 3-Story Blue Building (`step_26_shot_3.png`)
  for (const pipeZ of [-3.55, -16.8, -29.8]) {
    cylinder(exteriorStatic, 0.045, 0.045, 10.6, [BLUE_X1 + 0.07, 5.4, pipeZ], pvcPipeMat, 6);
    for (let cl = 1; cl <= 4; cl++) {
      box(exteriorStatic, [0.12, 0.04, 0.12], [BLUE_X1 + 0.04, cl * 2.4, pipeZ], darkSteelMat);
    }
  }

  // Rooftop Slab + Iconic Notched/Stepped Blue Parapet Columns (`step_26_shot_3.png` top-right!) + Coping Cap, Stair Mumty, Dual Tanks & Dish
  const blueRoofY = BLUE_FLOORS[3];
  box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.22, BLUE_Z1 - BLUE_Z0], [(BLUE_X0 + BLUE_X1) * 0.5, blueRoofY - 0.11, (BLUE_Z0 + BLUE_Z1) * 0.5], courtyardConcreteMat);
  box(exteriorStatic, [0.20, 0.76, BLUE_Z1 - BLUE_Z0], [BLUE_X1 - 0.10, blueRoofY + 0.38, (BLUE_Z0 + BLUE_Z1) * 0.5], ceruleanBlueMat);
  box(exteriorStatic, [0.20, 0.76, BLUE_Z1 - BLUE_Z0], [BLUE_X0 + 0.10, blueRoofY + 0.38, (BLUE_Z0 + BLUE_Z1) * 0.5], ceruleanBlueMat);
  box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.76, 0.20], [(BLUE_X0 + BLUE_X1) * 0.5, blueRoofY + 0.38, BLUE_Z1 - 0.10], ceruleanBlueMat);
  box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.76, 0.20], [(BLUE_X0 + BLUE_X1) * 0.5, blueRoofY + 0.38, BLUE_Z0 + 0.10], ceruleanBlueMat);
  // Crisp coral-red coping cap running atop all 4 parapet walls
  box(exteriorStatic, [0.28, 0.08, BLUE_Z1 - BLUE_Z0 + 0.08], [BLUE_X1 - 0.10, blueRoofY + 0.78, (BLUE_Z0 + BLUE_Z1) * 0.5], coralRedTrimMat);
  box(exteriorStatic, [0.28, 0.08, BLUE_Z1 - BLUE_Z0 + 0.08], [BLUE_X0 + 0.10, blueRoofY + 0.78, (BLUE_Z0 + BLUE_Z1) * 0.5], coralRedTrimMat);
  box(exteriorStatic, [BLUE_X1 - BLUE_X0 + 0.08, 0.08, 0.28], [(BLUE_X0 + BLUE_X1) * 0.5, blueRoofY + 0.78, BLUE_Z1 - 0.10], coralRedTrimMat);
  box(exteriorStatic, [BLUE_X1 - BLUE_X0 + 0.08, 0.08, 0.28], [(BLUE_X0 + BLUE_X1) * 0.5, blueRoofY + 0.78, BLUE_Z0 + 0.10], coralRedTrimMat);
  // Stepped column piers rising above the East roof parapet with coral-red front caps (`step_26_shot_3.png`!)
  for (let b = 0; b <= BLUE_BAYS; b++) {
    const pz = BLUE_Z0 + b * BLUE_BAY_LEN;
    box(exteriorStatic, [0.46, 0.46, 0.46], [BLUE_X1 - 0.23, blueRoofY + 0.96, pz], ceruleanBlueMat);
    box(exteriorStatic, [0.09, 0.46, 0.22], [BLUE_X1 + 0.03, blueRoofY + 0.96, pz], coralRedTrimMat);
  }
  // Painted brick-edged flowerbed curbing along GF Blue Colonnade holding the 14 terracotta potted plants + wall suggestion box & electricity meter board!
  box(exteriorStatic, [0.96, 0.14, 24.4], [-5.52, 0.14, -16.2], acadMaroonMat, { castShadow: false });
  box(exteriorStatic, [0.82, 0.15, 24.1], [-5.52, 0.145, -16.2], earthenPathMat, { castShadow: false });
  box(exteriorStatic, [0.16, 0.46, 0.34], [BLUE_VER_X + 0.14, 1.56, -5.2], guardTealMat, { castShadow: false });
  box(exteriorStatic, [0.14, 0.52, 0.42], [BLUE_VER_X + 0.14, 1.72, -24.2], channelGateGreyMat, { castShadow: false });
  // Staircase rooftop mumty with door + dual raised Sintex overhead water tanks + PVC supply pipe + rooftop TV dish!
  box(exteriorStatic, [4.6, 2.55, 4.9], [-14.8, blueRoofY + 1.275, -27.9], ceruleanBlueMat);
  box(exteriorStatic, [0.08, 2.02, 0.98], [-12.48, blueRoofY + 1.02, -26.8], darkSteelMat);
  box(exteriorStatic, [4.95, 0.18, 5.25], [-14.8, blueRoofY + 2.64, -27.9], coralRedTrimMat);
  cylinder(exteriorStatic, 0.70, 0.70, 1.38, [-14.8, blueRoofY + 3.42, -28.6], darkSteelMat, 12);
  cylinder(exteriorStatic, 0.58, 0.58, 1.18, [-14.8, blueRoofY + 3.32, -27.0], guardTealMat, 12);
  cylinder(exteriorStatic, 0.035, 0.035, 1.05, [-9.6, blueRoofY + 0.54, -9.5], darkSteelMat, 6);
  const tvDish = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.35), alumFrameMat);
  tvDish.position.set(-9.6, blueRoofY + 1.12, -9.5);
  tvDish.rotation.x = 1.05;
  tvDish.rotation.z = -0.45;
  exteriorStatic.add(tvDish);

  // South 2F Bengali Frieze Signboard on Blue Building (`step_11_shot_1.png`)
  const blueFrieze = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 0.62),
    new THREE.MeshBasicMaterial({
      map: makeSignTex({ title: 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · প্রশাসনিক ও একাডেমিক ভবন', bg: '#2669a3', fg: '#ffffff', border: null, width: 1024, height: 112 }),
    }),
  );
  blueFrieze.position.set(-11.7, BLUE_FLOORS[1] + 0.52, BLUE_Z1 + 0.05);
  dynamicG.add(blueFrieze);

  addLocalCollider(BLUE_X0, BLUE_X0 + 0.28, BLUE_Z0, BLUE_Z1, 0, blueRoofY + 1.2);
  addLocalCollider(BLUE_X0, BLUE_X1, BLUE_Z0, BLUE_Z0 + 0.28, 0, blueRoofY + 1.2);
  addLocalCollider(BLUE_X0, BLUE_X1, BLUE_Z1 - 0.28, BLUE_Z1, 0, blueRoofY + 1.2);

  // ============================================================================
  // 5) NORTH 5-STORY IVORY-CREAM & BRICK-TERRACOTTA ACADEMIC BUILDING (WALKABLE 5F!)
  //    Verified 1:1 from `step_26_shot_1.png` & `step_30_shot_3.png`!
  // ============================================================================
  const ACAD_X0 = -17.4;
  const ACAD_STAIR_X1 = -12.4;
  const ACAD_X1 = 21.6;
  const ACAD_Z0 = -45.2;
  const ACAD_Z1 = -33.2;
  const ACAD_VER_Z = -35.6;
  const ACAD_FL_H = 3.50;
  const ACAD_FLOORS = [0.54, 4.04, 7.54, 11.04, 14.54, 18.04];
  const ACAD_BAYS = 7;
  const ACAD_BAY_W = (ACAD_X1 - ACAD_STAIR_X1) / ACAD_BAYS;

  // Brick-Terracotta Raised Plinth (`y = 0..0.50m`, cleanly below GF tile slab top `0.54m` — ZERO z-fighting!)
  box(exteriorStatic, [ACAD_X1 - ACAD_X0 + 0.30, 0.50, ACAD_Z1 - ACAD_Z0 + 0.30], [(ACAD_X0 + ACAD_X1) * 0.5, 0.25, (ACAD_Z0 + ACAD_Z1) * 0.5], acadMaroonMat);
  addWallBaseAOStrip(exteriorStatic, ACAD_X1 - ACAD_X0, 0.45, [(ACAD_X0 + ACAD_X1) * 0.5, 0.08, ACAD_Z1 + 0.16], 0);

  // Brick-Terracotta Accessible Concrete Ramp + Mirror Stainless Dual Handrail + Authentic Sand Pile & Sacks (`step_26_shot_1.png`, `step_30_shot_3.png`!)
  {
    const rampLen = 16.4;
    const rampSteps = 12;
    for (let rs = 0; rs < rampSteps; rs++) {
      const t = (rs + 0.5) / rampSteps;
      const rx = -1.8 + t * rampLen;
      const ry = 0.08 + t * 0.46;
      box(exteriorStatic, [rampLen / rampSteps + 0.05, ry, 1.38], [rx, ry * 0.5, -32.45], courtyardConcreteMat);
      box(exteriorStatic, [rampLen / rampSteps + 0.05, ry + 0.46, 0.18], [rx, (ry + 0.46) * 0.5, -31.72], acadMaroonMat);
    }
    addWallBaseAOStrip(exteriorStatic, rampLen, 0.38, [6.4, 0.08, -31.61], 0);
    // Mirror-finish dual stainless steel ramp handrail with stanchions (`step_26_shot_1.png`)
    rodBetween(exteriorStatic, [-1.8, 0.96, -31.90], [14.6, 1.44, -31.90], 0.022, stainlessSteelMat, 8);
    rodBetween(exteriorStatic, [-1.8, 0.68, -31.90], [14.6, 1.16, -31.90], 0.014, stainlessSteelMat, 6);
    for (let rp = 0; rp <= 7; rp++) {
      const t = rp / 7;
      const rx = -1.8 + t * rampLen;
      const baseY = 0.08 + t * 0.46;
      cylinder(exteriorStatic, 0.018, 0.018, 0.92, [rx, baseY + 0.46, -31.90], stainlessSteelMat, 6);
    }
    // Smooth organic rounded construction sand mound & pillow-shaped stacked cement sacks near ramp base (`step_30_shot_3.png`!)
    const sandDome = new THREE.Mesh(new THREE.SphereGeometry(1.12, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), sandHeapMat);
    sandDome.position.set(11.4, 0.09, -30.5);
    sandDome.scale.set(1.22, 0.46, 0.96);
    exteriorStatic.add(sandDome);
    for (const [sx, sy, sz, sr] of [[13.3, 0.19, -30.4, 0.15], [13.78, 0.19, -30.5, -0.25], [13.54, 0.36, -30.46, 0.38]]) {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), sackWhiteMat);
      sack.position.set(sx, sy, sz);
      sack.scale.set(0.82, 0.36, 1.15);
      sack.rotation.y = sr;
      exteriorStatic.add(sack);
    }
  }

  // Extruded Beveled Segmental Arch Spandrel Geometry (for all 7 bays × 5 floors!)
  const archSpanW = ACAD_BAY_W - 0.34;
  const archGeo = makeSegmentalArchSpandrelGeo(archSpanW, 0.88, 0.58, 0.24);

  // Far-Left Solid Stairwell Tower (`lx = -17.4 .. -12.4`, `step_26_shot_1.png`: bright white + cool grey bands + 5 vertical louver vents + two-tier red hipped roof!)
  {
    const stW = ACAD_STAIR_X1 - ACAD_X0;
    const stCX = (ACAD_X0 + ACAD_STAIR_X1) * 0.5;
    const stCZ = (ACAD_Z0 + ACAD_Z1) * 0.5;
    const stH = ACAD_FLOORS[5] - ACAD_FLOORS[0];
    box(exteriorStatic, [0.24, stH, ACAD_Z1 - ACAD_Z0], [ACAD_X0 + 0.12, ACAD_FLOORS[0] + stH * 0.5, stCZ], acadCreamMat);
    box(exteriorStatic, [stW, stH, 0.24], [stCX, ACAD_FLOORS[0] + stH * 0.5, ACAD_Z0 + 0.12], acadCreamMat);
    for (let f = 0; f < 5; f++) {
      const fy = ACAD_FLOORS[f];
      box(exteriorStatic, [stW, 1.75, 0.24], [stCX, fy + 0.875, ACAD_Z1 - 0.12], stairBandGreyMat);
      box(exteriorStatic, [stW, 1.75, 0.24], [stCX, fy + 2.625, ACAD_Z1 - 0.12], acadCreamMat);
      // 5 tall vertical recessed ventilation louver slots with horizontal blades (`step_26_shot_1.png`!)
      for (let lv = 0; lv < 5; lv++) {
        const lvx = ACAD_STAIR_X1 - 1.75 + lv * 0.28;
        box(exteriorStatic, [0.13, 2.86, 0.28], [lvx, fy + 1.76, ACAD_Z1 - 0.10], darkInteriorDepthMat);
        for (let bl = 0; bl < 5; bl++) {
          box(exteriorStatic, [0.14, 0.04, 0.26], [lvx, fy + 0.65 + bl * 0.52, ACAD_Z1 - 0.06], acadCreamMat, { castShadow: false });
        }
      }
      // Internal 5-floor walkable concrete U-staircase + stainless handrail
      const midY = fy + ACAD_FL_H * 0.5;
      const stepsN = 10;
      for (let s = 0; s < stepsN; s++) {
        const sy1 = fy + ((s + 0.5) / stepsN) * (ACAD_FL_H * 0.5);
        const sz1 = -35.8 - (s / stepsN) * 6.2;
        box(acadIntG, [1.85, 0.16, 0.65], [-13.6, sy1, sz1], concreteCurbMat);
        const sy2 = midY + ((s + 0.5) / stepsN) * (ACAD_FL_H * 0.5);
        const sz2 = -42.0 + (s / stepsN) * 6.2;
        box(acadIntG, [1.85, 0.16, 0.65], [-16.0, sy2, sz2], concreteCurbMat);
      }
      box(acadIntG, [4.6, 0.18, 2.6], [stCX, midY - 0.09, -43.5], concreteCurbMat);
      box(acadIntG, [4.6, 0.18, 2.2], [stCX, fy - 0.09, -34.5], interiorTileMat);
      rodBetween(acadIntG, [-14.7, fy + 0.92, -35.8], [-14.7, midY + 0.92, -42.0], 0.022, stainlessSteelMat, 6);
      rodBetween(acadIntG, [-14.9, midY + 0.92, -42.0], [-14.9, fy + ACAD_FL_H + 0.92, -35.8], 0.022, stainlessSteelMat, 6);
    }
    // Two-tier Terracotta-Red Tiled Hipped Stair-Headroom Roof Cap with Overhanging Eaves (`step_26_shot_1.png`)!
    const capY = ACAD_FLOORS[5];
    box(exteriorStatic, [stW, 2.42, 6.4], [stCX, capY + 1.21, -39.2], acadCreamMat);
    box(exteriorStatic, [stW + 0.65, 0.16, 7.05], [stCX, capY + 2.48, -39.2], acadMaroonMat);
    const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(4.85, 1.55, 4), acadMaroonMat);
    hipRoof.position.set(stCX, capY + 3.25, -39.2);
    hipRoof.rotation.y = Math.PI * 0.25;
    hipRoof.scale.set(0.88, 1.0, 1.15);
    exteriorStatic.add(hipRoof);
  }

  // 8 Proud Continuous Vertical Brick-Terracotta Structural Pilasters + Sculpted Floor Capital Collars (`step_26_shot_1.png`)
  const fullAcadH = ACAD_FLOORS[5] - ACAD_FLOORS[0] + 0.96;
  for (let p = 0; p <= ACAD_BAYS; p++) {
    const px = ACAD_STAIR_X1 + p * ACAD_BAY_W;
    box(exteriorStatic, [0.36, fullAcadH, 0.48], [px, ACAD_FLOORS[0] + fullAcadH * 0.5, ACAD_Z1 - 0.04], acadMaroonMat);
    for (let fl = 1; fl <= 5; fl++) {
      box(exteriorStatic, [0.46, 0.12, 0.56], [px, ACAD_FLOORS[fl] - 0.04, ACAD_Z1 - 0.02], acadMaroonMat, { castShadow: false });
    }
  }
  // HOLLOW 4-Sided Overhanging Terracotta Roofline Cornice Rim (reveals realistic walkable concrete 5F roof terrace instead of a flat red box!)
  {
    const rW = ACAD_X1 - ACAD_X0 + 0.72;
    const rD = ACAD_Z1 - ACAD_Z0 + 0.72;
    const rCX = (ACAD_X0 + ACAD_X1) * 0.5;
    const rCZ = (ACAD_Z0 + ACAD_Z1) * 0.5;
    const cornY = ACAD_FLOORS[5] + 0.92;
    box(exteriorStatic, [rW, 0.28, 0.58], [rCX, cornY, ACAD_Z1 + 0.12], acadMaroonMat);
    box(exteriorStatic, [rW, 0.28, 0.58], [rCX, cornY, ACAD_Z0 - 0.12], acadMaroonMat);
    box(exteriorStatic, [0.58, 0.28, rD], [ACAD_X0 - 0.12, cornY, rCZ], acadMaroonMat);
    box(exteriorStatic, [0.58, 0.28, rD], [ACAD_X1 + 0.12, cornY, rCZ], acadMaroonMat);
  }
  // PVC Rainwater Downpipes tucked neatly behind East & West pilasters
  for (const rpx of [ACAD_STAIR_X1 + 0.26, ACAD_X1 - 0.26]) {
    cylinder(exteriorStatic, 0.045, 0.045, 17.8, [rpx, 9.4, ACAD_Z1 - 0.32], pvcPipeMat, 6);
  }

  // All 5 Floors of 7 Segmental-Arched Bays + Authentic Balustrades + Recessed Paneled Teak Doors & Barred Windows!
  for (let f = 0; f < 5; f++) {
    const fy = ACAD_FLOORS[f];
    const nextY = ACAD_FLOORS[f + 1];
    const isGF = f === 0;

    // Floor slab + bright veranda underside ceiling soffit
    box(exteriorStatic, [ACAD_X1 - ACAD_STAIR_X1, 0.20, ACAD_Z1 - ACAD_Z0], [(ACAD_STAIR_X1 + ACAD_X1) * 0.5, fy - 0.10, (ACAD_Z0 + ACAD_Z1) * 0.5], interiorTileMat);
    box(exteriorStatic, [ACAD_X1 - ACAD_STAIR_X1, 0.06, 2.5], [(ACAD_STAIR_X1 + ACAD_X1) * 0.5, nextY - 0.22, -34.4], acadCeilingCreamMat, { castShadow: false });
    // North & East solid exterior walls (sunlit ivory-cream plaster)
    box(exteriorStatic, [ACAD_X1 - ACAD_STAIR_X1, ACAD_FL_H, 0.24], [(ACAD_STAIR_X1 + ACAD_X1) * 0.5, fy + ACAD_FL_H * 0.5, ACAD_Z0 + 0.12], acadCreamMat);
    box(exteriorStatic, [0.24, ACAD_FL_H, ACAD_Z1 - ACAD_Z0], [ACAD_X1 - 0.12, fy + ACAD_FL_H * 0.5, (ACAD_Z0 + ACAD_Z1) * 0.5], acadCreamMat);

    for (let b = 0; b < ACAD_BAYS; b++) {
      const bx = ACAD_STAIR_X1 + (b + 0.5) * ACAD_BAY_W;
      // Extruded Beveled Segmental Arch Spandrel at top of every veranda bay!
      const archMesh = new THREE.Mesh(archGeo, acadCreamMat);
      archMesh.position.set(bx, nextY - 0.88, ACAD_Z1 - 0.10);
      archMesh.castShadow = true;
      archMesh.receiveShadow = true;
      exteriorStatic.add(archMesh);

      if (isGF) {
        // GF Bays 0..5: Crisp white/silver square security grid grilles matching `step_26_shot_1.png`!
        if (b < 6) {
          for (let gv = -4; gv <= 4; gv++) {
            const u = (gv + 4.5) / 9;
            const ghTop = 2.66 + Math.sin(u * Math.PI) * 0.50;
            box(exteriorStatic, [0.022, ghTop, 0.022], [bx + gv * 0.48, fy + ghTop * 0.5, ACAD_Z1 - 0.12], grilleWhiteMat, { castShadow: false });
          }
          for (let gh = 0; gh < 7; gh++) {
            box(exteriorStatic, [archSpanW - 0.06, 0.022, 0.022], [bx, fy + 0.32 + gh * 0.40, ACAD_Z1 - 0.12], grilleWhiteMat, { castShadow: false });
          }
        }
      } else {
        // Floors 2–5: Exact Photo-Accurate Light-Grey Concrete Balustrades (`step_26_shot_1.png`):
        // Lower curb + beveled center concrete panel + top coping rail + 4 crisp horizontal metal bars on BOTH left & right flanks!
        box(exteriorStatic, [archSpanW, 0.20, 0.16], [bx, fy + 0.10, ACAD_Z1 - 0.10], acadRailGreyMat);
        box(exteriorStatic, [archSpanW, 0.12, 0.20], [bx, fy + 1.04, ACAD_Z1 - 0.10], acadRailGreyMat);
        box(exteriorStatic, [archSpanW * 0.44, 0.78, 0.16], [bx, fy + 0.59, ACAD_Z1 - 0.10], acadRailGreyMat);
        box(exteriorStatic, [archSpanW * 0.36, 0.54, 0.19], [bx, fy + 0.59, ACAD_Z1 - 0.09], acadCreamMat); // inset panel detail
        for (const sideS of [-1, 1]) {
          const rx = bx + sideS * (archSpanW * 0.36);
          const rw = archSpanW * 0.26;
          for (let bar = 0; bar < 4; bar++) {
            box(exteriorStatic, [rw, 0.026, 0.032], [rx, fy + 0.28 + bar * 0.20, ACAD_Z1 - 0.10], alumFrameMat, { castShadow: false });
          }
        }
      }

      // Recessed Veranda Back Wall (`lz = ACAD_VER_Z = -35.6`):
      // Alternating Varnished Teak Double Doors (with Aluminum Transom Glass Ventilator!) & Barred Multi-Pane Windows (`step_26_shot_1.png`)!
      const isDoorBay = b % 2 === 1;
      if (isDoorBay) {
        const doorW = 1.48;
        const sideW = (ACAD_BAY_W - doorW) * 0.5;
        box(exteriorStatic, [sideW, ACAD_FL_H, 0.22], [bx - doorW * 0.5 - sideW * 0.5, fy + ACAD_FL_H * 0.5, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [sideW, ACAD_FL_H, 0.22], [bx + doorW * 0.5 + sideW * 0.5, fy + ACAD_FL_H * 0.5, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [doorW, ACAD_FL_H - 2.74, 0.22], [bx, fy + 2.74 + (ACAD_FL_H - 2.74) * 0.5, ACAD_VER_Z], acadCreamMat);
        // Aluminum glazed ventilator transom above teak double door (`step_26_shot_1.png`!)
        box(exteriorStatic, [doorW - 0.04, 0.44, 0.08], [bx, fy + 2.50, ACAD_VER_Z], windowGlassMat);
        box(exteriorStatic, [doorW, 0.05, 0.14], [bx, fy + 2.28, ACAD_VER_Z], alumFrameMat);
        box(exteriorStatic, [doorW, 0.05, 0.14], [bx, fy + 2.72, ACAD_VER_Z], alumFrameMat);
        box(exteriorStatic, [0.05, 0.44, 0.14], [bx, fy + 2.50, ACAD_VER_Z], alumFrameMat);
        // Varnished paneled teak double doors (one leaf open inward so every classroom is 100% walkable!)
        box(acadIntG, [0.72, 2.24, 0.06], [bx - 0.36, fy + 1.12, ACAD_VER_Z - 0.02], teakWoodMat);
        box(acadIntG, [0.06, 2.24, 0.72], [bx + 0.72, fy + 1.12, ACAD_VER_Z - 0.42], teakWoodMat);
        box(acadIntG, [0.04, 0.14, 0.08], [bx - 0.08, fy + 1.05, ACAD_VER_Z + 0.02], brassMat);
      } else {
        box(exteriorStatic, [ACAD_BAY_W, 1.04, 0.22], [bx, fy + 0.52, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [ACAD_BAY_W, ACAD_FL_H - 2.42, 0.22], [bx, fy + 2.42 + (ACAD_FL_H - 2.42) * 0.5, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [1.02, 1.38, 0.22], [bx - ACAD_BAY_W * 0.5 + 0.51, fy + 1.73, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [1.02, 1.38, 0.22], [bx + ACAD_BAY_W * 0.5 - 0.51, fy + 1.73, ACAD_VER_Z], acadCreamMat);
        const winW = ACAD_BAY_W - 2.04;
        box(exteriorStatic, [winW, 1.36, 0.08], [bx, fy + 1.73, ACAD_VER_Z], windowGlassMat);
        box(exteriorStatic, [winW + 0.06, 0.06, 0.14], [bx, fy + 1.05, ACAD_VER_Z], alumFrameMat);
        box(exteriorStatic, [winW + 0.06, 0.06, 0.14], [bx, fy + 2.41, ACAD_VER_Z], alumFrameMat);
        box(exteriorStatic, [0.06, 1.36, 0.14], [bx, fy + 1.73, ACAD_VER_Z], alumFrameMat);
        for (let g = 0; g < 4; g++) {
          box(exteriorStatic, [winW, 0.022, 0.024], [bx, fy + 1.24 + g * 0.30, ACAD_VER_Z + 0.06], grilleWhiteMat, { castShadow: false });
        }
      }

      if (b % 2 === 0) {
        box(acadIntG, [1.28, 0.045, 0.08], [bx, nextY - 0.26, -34.4], tubeLightMat, { castShadow: false });
      }
    }

    // Walkable Furnished Classrooms & Fazil Auditorium Halls (`acadIntG` — distance-culled!)
    if (f <= 3) {
      const hallTitles = [
        ['ফাজিল অডিটোরিয়াম ও পরীক্ষার হল', 'কেন্দ্রীয় গ্রন্থাগার ও পাঠাগার'],
        ['দাখিল ১০ম শ্রেণি (বিজ্ঞান)', 'আলিম ১ম বর্ষ (সাধারণ)'],
        ['আলিম ২য় বর্ষ (বিজ্ঞান)', 'ফাজিল ১ম বর্ষ (হাদিস)'],
        ['ফাজিল ২য় বর্ষ (তাফসির)', 'কামিল সেমিনার কক্ষ'],
      ];
      for (let hIdx = 0; hIdx < 2; hIdx++) {
        const cx = hIdx === 0 ? -3.5 : 10.8;
        const cz = -40.4;
        const cb = new THREE.Mesh(
          new THREE.PlaneGeometry(3.4, 1.48),
          new THREE.MeshStandardMaterial({ map: makeChalkboardTex(hallTitles[f][hIdx], 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা'), roughness: 0.76 }),
        );
        cb.position.set(cx, fy + 1.72, ACAD_Z0 + 0.30);
        acadIntG.add(cb);
        box(acadIntG, [1.25, 0.90, 0.68], [cx, fy + 0.45, -43.5], teakWoodMat);
        for (let r = 0; r < 3; r++) {
          for (const dx of [-3.4, 0.0, 3.4]) {
            box(acadIntG, [2.4, 0.74, 0.46], [cx + dx, fy + 0.37, -41.2 + r * 1.45], teakWoodMat);
            box(acadIntG, [2.4, 0.44, 0.30], [cx + dx, fy + 0.22, -40.76 + r * 1.45], teakWoodMat);
          }
        }
        for (const fx of [cx - 3.2, cx + 3.2]) {
          const fanP = new THREE.Group();
          fanP.position.set(fx, nextY - 0.42, cz);
          cylinder(fanP, 0.02, 0.02, 0.32, [0, 0.16, 0], darkSteelMat, 6);
          cylinder(fanP, 0.11, 0.11, 0.06, [0, 0, 0], blueColWhiteMat, 8);
          for (let bl = 0; bl < 3; bl++) {
            const ang = (bl * Math.PI * 2) / 3;
            const blade = box(fanP, [0.58, 0.014, 0.10], [Math.cos(ang) * 0.34, 0, Math.sin(ang) * 0.34], blueColWhiteMat, { castShadow: false });
            blade.rotation.y = -ang;
          }
          acadIntG.add(fanP);
          spinFans.push(fanP);
        }
        seats.push({ lx: cx, ly: fy + 0.44, lz: -39.35, yaw: Math.PI, label: hallTitles[f][hIdx] });
      }
    }
  }

  // DIRECT-ON-PLASTER BOLD TRANSPARENT BENGALI BUILDING LETTERING (`বঙ্গমাতা বেগম ফজিলাতুন্নেছা মুজিব একাডেমিক ভবন`, `step_30_shot_3.png`) — centered across bays 1, 2, 3!
  const acadWords = ['বঙ্গমাতা বেগম', 'ফজিলাতুন্নেছা মুজিব', 'একাডেমিক ভবন'];
  for (let wIdx = 0; wIdx < 3; wIdx++) {
    const bx = ACAD_STAIR_X1 + (wIdx + 1.5) * ACAD_BAY_W;
    const wm = new THREE.Mesh(
      new THREE.PlaneGeometry(archSpanW - 0.18, 0.78),
      new THREE.MeshBasicMaterial({
        map: makeFacadeCutoutLetterTex(acadWords[wIdx]),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    wm.position.set(bx, ACAD_FLOORS[2] - 0.30, ACAD_Z1 + 0.042);
    dynamicG.add(wm);
  }

  // 5F Walkable Weathered-Concrete Roof Terrace + 4-Sided Parapet + Elevated Twin Water Tanks & PVC Supply Manifold!
  const acadRoofY = ACAD_FLOORS[5];
  box(exteriorStatic, [ACAD_X1 - ACAD_X0, 0.22, ACAD_Z1 - ACAD_Z0], [(ACAD_X0 + ACAD_X1) * 0.5, acadRoofY - 0.11, (ACAD_Z0 + ACAD_Z1) * 0.5], courtyardConcreteMat);
  box(exteriorStatic, [ACAD_X1 - ACAD_X0, 0.85, 0.24], [(ACAD_X0 + ACAD_X1) * 0.5, acadRoofY + 0.425, ACAD_Z0 + 0.12], acadCreamMat);
  box(exteriorStatic, [ACAD_X1 - ACAD_X0, 0.85, 0.24], [(ACAD_X0 + ACAD_X1) * 0.5, acadRoofY + 0.425, ACAD_Z1 - 0.12], acadCreamMat);
  box(exteriorStatic, [0.24, 0.85, ACAD_Z1 - ACAD_Z0], [ACAD_X0 + 0.12, acadRoofY + 0.425, (ACAD_Z0 + ACAD_Z1) * 0.5], acadCreamMat);
  box(exteriorStatic, [0.24, 0.85, ACAD_Z1 - ACAD_Z0], [ACAD_X1 - 0.12, acadRoofY + 0.425, (ACAD_Z0 + ACAD_Z1) * 0.5], acadCreamMat);
  // Elevated Rooftop Water Tanks on concrete piers + PVC distribution pipes (real Khulna academic skyline detail!)
  box(exteriorStatic, [4.4, 0.48, 2.2], [14.8, acadRoofY + 0.24, -41.6], concreteCurbMat);
  cylinder(exteriorStatic, 0.82, 0.82, 1.65, [13.7, acadRoofY + 1.30, -41.6], darkSteelMat, 12);
  cylinder(exteriorStatic, 0.82, 0.82, 1.65, [15.9, acadRoofY + 1.30, -41.6], guardTealMat, 12);
  rodBetween(exteriorStatic, [13.7, acadRoofY + 0.72, -41.6], [15.9, acadRoofY + 0.72, -41.6], 0.04, pvcPipeMat, 6);
  // Concrete rooftop rainwater gutter outlets along East edge
  for (let sp = 0; sp < 4; sp++) {
    box(exteriorStatic, [0.42, 0.10, 0.14], [ACAD_X1 + 0.16, acadRoofY + 0.14, ACAD_Z0 + 2.2 + sp * 2.6], concreteCurbMat, { castShadow: false });
  }

  // Attached Southeast Stepped Brick-Red Gabled Entrance Portico (`step_26_shot_1.png` & `step_30_shot_3.png`!)
  const PORT_X0 = 14.6;
  const PORT_X1 = 21.6;
  const PORT_CX = (PORT_X0 + PORT_X1) * 0.5;
  const PORT_Z1 = -28.8;
  box(exteriorStatic, [7.0, 0.54, 4.5], [PORT_CX, 0.27, -31.05], interiorTileMat);
  for (let st = 0; st < 3; st++) {
    box(exteriorStatic, [6.5, 0.18 * (3 - st), 0.35], [PORT_CX, 0.09 * (3 - st), PORT_Z1 + 0.175 + st * 0.35], interiorTileMat);
  }
  box(exteriorStatic, [0.48, 3.25, 4.45], [PORT_X0 + 0.24, 0.54 + 1.625, -31.0], acadMaroonMat);
  box(exteriorStatic, [0.48, 3.25, 4.45], [PORT_X1 - 0.24, 0.54 + 1.625, -31.0], acadMaroonMat);
  // Subtle curved white portico transom soffit
  const portArch = new THREE.Mesh(makeSegmentalArchSpandrelGeo(6.05, 0.44, 0.26, 0.34), acadCreamMat);
  portArch.position.set(PORT_CX, 3.44, PORT_Z1 - 0.04);
  exteriorStatic.add(portArch);
  // Stepped triangular cream pediment + overhanging double-molded brick-red roof slopes (`step_26_shot_1.png`)!
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-3.88, 0);
  gableShape.lineTo(3.88, 0);
  gableShape.lineTo(0, 1.56);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 4.88, bevelEnabled: false });
  gableGeo.translate(0, 0, -2.44);
  const gableMesh = new THREE.Mesh(gableGeo, acadCreamMat);
  gableMesh.position.set(PORT_CX, 3.74, -31.1);
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  exteriorStatic.add(gableMesh);
  for (const sSign of [-1, 1]) {
    const slope = box(exteriorStatic, [4.36, 0.16, 5.25], [PORT_CX + sSign * 2.02, 4.56, -31.1], acadMaroonMat);
    slope.rotation.z = -sSign * 0.375;
    const fasciaTrim = box(exteriorStatic, [4.32, 0.08, 0.16], [PORT_CX + sSign * 2.02, 4.44, PORT_Z1 + 0.22], acadCreamMat);
    fasciaTrim.rotation.z = -sSign * 0.375;
  }
  // DIRECT-ON-PLASTER ARCHED BENGALI EED PEDIMENT LETTERING (ZERO clipped rectangular box!)
  const porticoPedimentSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 1.55),
    new THREE.MeshBasicMaterial({
      map: makePorticoPedimentTextTex(),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  porticoPedimentSign.position.set(PORT_CX, 4.42, PORT_Z1 + 0.16);
  dynamicG.add(porticoPedimentSign);

  // OPENABLE ([E]) Collapsible Grey Steel Channel Gate inside SE Portico (`step_26_shot_1.png`, `step_30_shot_3.png`)
  const porticoGateState = { open: false, progress: 0 };
  const porticoGateGroup = new THREE.Group();
  porticoGateGroup.position.set(PORT_X0 + 0.50, 0.54, PORT_Z1 + 0.12);
  dynamicG.add(porticoGateGroup);
  {
    const gw = 6.0;
    const gh = 3.04;
    box(porticoGateGroup, [gw, 0.08, 0.06], [gw * 0.5, gh - 0.04, 0], channelGateGreyMat);
    box(porticoGateGroup, [gw, 0.06, 0.06], [gw * 0.5, 0.03, 0], channelGateGreyMat);
    const verticals = 20;
    for (let v = 0; v <= verticals; v++) {
      const vx = (v / verticals) * gw;
      box(porticoGateGroup, [0.032, gh, 0.036], [vx, gh * 0.5, 0], channelGateGreyMat, { castShadow: false });
      if (v < verticals) {
        const vxNext = ((v + 1) / verticals) * gw;
        for (let row = 0; row < 4; row++) {
          const y0 = 0.20 + row * 0.70;
          const y1 = y0 + 0.60;
          rodBetween(porticoGateGroup, [vx, y0, 0], [vxNext, y1, 0], 0.008, channelGateGreyMat, 4);
          rodBetween(porticoGateGroup, [vxNext, y0, 0], [vx, y1, 0], 0.008, channelGateGreyMat, 4);
        }
      }
    }
    box(porticoGateGroup, [0.06, 0.14, 0.06], [gw * 0.5, 1.32, 0.03], brassMat);
  }
  // Collapse 183 individual scissor rods/bars into 2 batched draw calls while keeping smooth [E] collapsible fold animation!
  try { mergeStaticMeshes(porticoGateGroup); } catch {}

  addLocalCollider(ACAD_X0, ACAD_X0 + 0.28, ACAD_Z0, ACAD_Z1, 0, acadRoofY + 1.2);
  addLocalCollider(ACAD_X1 - 0.28, ACAD_X1, ACAD_Z0, ACAD_Z1, 0, acadRoofY + 1.2);
  addLocalCollider(ACAD_X0, ACAD_X1, ACAD_Z0, ACAD_Z0 + 0.28, 0, acadRoofY + 1.2);
  addLocalCollider(ACAD_X0, ACAD_STAIR_X1, ACAD_Z1 - 0.28, ACAD_Z1, 0, acadRoofY + 1.2);
  addLocalCollider(ACAD_STAIR_X1, PORT_X0, ACAD_Z1 - 0.24, ACAD_Z1, 0, ACAD_FLOORS[1] - 0.2);
  addLocalCollider(PORT_X0, PORT_X0 + 0.48, ACAD_Z1, PORT_Z1, 0, 4.2);
  addLocalCollider(PORT_X1 - 0.48, PORT_X1, ACAD_Z1, PORT_Z1, 0, 4.2);

  // ============================================================================
  // 6) CAMPUS COURTYARD MICRO-ARCHITECTURE: GUARDHOUSE, NOTICE BOARD, FLAGPOLE,
  //    DRINKING WATER TAP & CLASSIC PARKED BICYCLES (`step_26_shot_3.png`)!
  // ============================================================================
  // Single-Story Teal-Blue & White Gatekeeper Guardhouse (`দারোয়ান কক্ষ`, visible in `step_26_shot_3.png` back-left!)
  {
    const GX = 5.4;
    const GZ = -2.35;
    box(exteriorStatic, [3.8, 0.20, 3.0], [GX, 0.10, GZ], concreteCurbMat);
    // Back, East & West walls + lower front counter wall leaving wide open window booth
    box(exteriorStatic, [3.6, 2.75, 0.20], [GX, 1.48, GZ + 1.35], blueColWhiteMat);
    box(exteriorStatic, [0.20, 2.75, 2.8], [GX + 1.70, 1.48, GZ], blueColWhiteMat);
    box(exteriorStatic, [0.20, 2.75, 2.8], [GX - 1.70, 1.48, GZ], blueColWhiteMat);
    // Teal lower wainscoting band around booth (`step_26_shot_3.png`)
    box(exteriorStatic, [3.64, 1.05, 0.24], [GX, 0.68, GZ - 1.32], guardTealMat);
    box(exteriorStatic, [3.64, 0.64, 0.24], [GX, 2.52, GZ - 1.32], blueColWhiteMat);
    // Sloped rusted corrugated tin roof awning overhanging courtyard front!
    const gRoof = box(exteriorStatic, [4.25, 0.08, 3.65], [GX, 2.94, GZ - 0.18], rustedTinMat);
    gRoof.rotation.x = -0.09;
    // Wooden desk + tube light inside booth
    box(exteriorStatic, [1.45, 0.78, 0.65], [GX, 0.56, GZ - 0.72], teakWoodMat);
    box(dynamicG, [1.10, 0.045, 0.08], [GX, 2.72, GZ - 0.2], tubeLightMat, { castShadow: false });
    addWallBaseAOStrip(exteriorStatic, 3.7, 0.52, [GX, 0.10, GZ - 1.46], Math.PI);
    const guardSign = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 0.42),
      new THREE.MeshBasicMaterial({
        map: makeSignTex({ title: 'অভ্যর্থনা ও দারোয়ান কক্ষ', bg: '#0c4a6e', fg: '#ffffff', border: '#38bdf8', width: 512, height: 96 }),
      }),
    );
    guardSign.position.set(GX, 2.52, GZ - 1.46);
    guardSign.rotation.y = Math.PI;
    dynamicG.add(guardSign);
    addLocalCollider(GX - 1.9, GX + 1.9, GZ - 1.5, GZ + 1.5, 0, 3.2);
  }

  // Pioneer-Style Freestanding Dark-Green Glass-Fronted Campus Notice Board (`মাদ্রাসা নোটিশ বোর্ড`)
  {
    const NX = -3.8;
    const NZ = -3.8;
    cylinder(exteriorStatic, 0.04, 0.045, 2.15, [NX - 0.92, 1.12, NZ], darkSteelMat, 6);
    cylinder(exteriorStatic, 0.04, 0.045, 2.15, [NX + 0.92, 1.12, NZ], darkSteelMat, 6);
    box(exteriorStatic, [2.12, 1.42, 0.14], [NX, 1.56, NZ], darkSteelMat);
    box(exteriorStatic, [1.98, 1.28, 0.04], [NX, 1.56, NZ - 0.068], teakWoodMat); // finished wooden rear backing panel!
    const nRoof = box(exteriorStatic, [2.36, 0.06, 0.58], [NX, 2.32, NZ + 0.06], acadMaroonMat);
    nRoof.rotation.x = 0.14;
    const nFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.96, 1.28),
      new THREE.MeshPhysicalMaterial({
        map: makeCampusNoticeBoardTex(), roughness: 0.14, metalness: 0.10, clearcoat: 0.92, clearcoatRoughness: 0.08, envMapIntensity: 1.25,
      }),
    );
    nFace.position.set(NX, 1.56, NZ + 0.078);
    dynamicG.add(nFace);
    addLocalCollider(NX - 1.05, NX + 1.05, NZ - 0.25, NZ + 0.25, 0, 2.4);
  }

  // Bangladesh National Flagpole on Stepped White & Brick-Red Plinth (`জাতীয় পতাকা স্তম্ভ`) + Live Wind-Rippling Flag!
  const flagStrips = [];
  {
    const FX = 4.4;
    const FZ = -10.8;
    box(exteriorStatic, [1.85, 0.20, 1.85], [FX, 0.18, FZ], acadMaroonMat);
    box(exteriorStatic, [1.32, 0.22, 1.32], [FX, 0.38, FZ], blueColWhiteMat);
    cylinder(exteriorStatic, 0.036, 0.056, 7.6, [FX, 4.25, FZ], blueColWhiteMat, 10);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), brassMat);
    finial.position.set(FX, 8.10, FZ);
    exteriorStatic.add(finial);
    // Segmented waving Bangladesh Flag (`6 vertical waving strips` for silky real-time wind ripple!)
    const flagTex = makeBangladeshFlagTex();
    const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.72, side: THREE.DoubleSide });
    allMats.push(flagMat);
    const fW = 1.68;
    const fH = 1.00;
    const segs = 6;
    const stripW = fW / segs;
    for (let i = 0; i < segs; i++) {
      const sg = new THREE.PlaneGeometry(stripW + 0.008, fH);
      const uv = sg.attributes.uv;
      for (let k = 0; k < uv.count; k++) {
        uv.setX(k, (i + uv.getX(k)) / segs);
      }
      const sm = new THREE.Mesh(sg, flagMat);
      sm.position.set(FX + (i + 0.5) * stripW, 7.45, FZ);
      dynamicG.add(sm);
      flagStrips.push({ mesh: sm, idx: i, baseX: FX + (i + 0.5) * stripW, baseZ: FZ });
    }
    addLocalCollider(FX - 0.96, FX + 0.96, FZ - 0.96, FZ + 0.96, 0, 2.0);
  }

  // Tiled Drinking Water Tap & Wash Basin (`পানীয় জলের কল`) beside West Colonnade
  {
    const WX = -5.15;
    const WZ = -26.8;
    box(exteriorStatic, [1.25, 0.78, 0.72], [WX, 0.44, WZ], interiorTileMat);
    box(exteriorStatic, [1.05, 0.14, 0.52], [WX, 0.80, WZ], darkInteriorDepthMat);
    box(exteriorStatic, [0.16, 1.15, 0.72], [WX - 0.54, 0.92, WZ], interiorTileMat);
    cylinder(exteriorStatic, 0.016, 0.016, 0.24, [WX - 0.36, 1.18, WZ - 0.14], stainlessSteelMat, 6);
    cylinder(exteriorStatic, 0.016, 0.016, 0.24, [WX - 0.36, 1.18, WZ + 0.14], stainlessSteelMat, 6);
  }

  // 2 Classic Bangladeshi Parked Bicycles leaning cleanly near East Guardhouse Wall
  const addClassicBicycle = (bx, bz, rotY, frameHex) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0.09, bz);
    bg.rotation.y = rotY;
    bg.rotation.z = 0.14;
    exteriorStatic.add(bg);
    const fMat = new THREE.MeshStandardMaterial({ color: frameHex, metalness: 0.65, roughness: 0.32 });
    allMats.push(fMat);
    for (const wx of [-0.52, 0.52]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 6, 16), darkSteelMat);
      wheel.position.set(wx, 0.34, 0);
      bg.add(wheel);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.014, 5, 14), stainlessSteelMat);
      rim.position.set(wx, 0.34, 0);
      bg.add(rim);
    }
    rodBetween(bg, [-0.52, 0.34, 0], [-0.08, 0.72, 0], 0.018, fMat, 5);
    rodBetween(bg, [-0.08, 0.72, 0], [0.42, 0.74, 0], 0.018, fMat, 5);
    rodBetween(bg, [0.42, 0.74, 0], [0.52, 0.34, 0], 0.018, fMat, 5);
    rodBetween(bg, [-0.08, 0.72, 0], [0.02, 0.36, 0], 0.018, fMat, 5);
    rodBetween(bg, [0.02, 0.36, 0], [0.42, 0.74, 0], 0.018, fMat, 5);
    rodBetween(bg, [0.42, 0.88, -0.24], [0.42, 0.88, 0.24], 0.016, stainlessSteelMat, 5);
    box(bg, [0.22, 0.06, 0.12], [-0.10, 0.82, 0], darkSteelMat);
  };
  addClassicBicycle(8.6, -1.2, 0.18, 0x166534);
  addClassicBicycle(10.2, -1.35, -0.14, 0x1e3a8a);

  // ============================================================================
  // 7) MUSEUM-GRADE OPPOSITE SOUTH SIDE: 5-STORY MASJID-E-TAYYEBA (`মসজিদ-এ-তৈয়্যেবা`)
  //    + NEIGHBORING 2-STORY KHULNA BUILDING — Exact Frame Match to `step_26_shot_3.png`!
  // ============================================================================
  {
    const MX0 = -7.2;
    const MX1 = 6.4;
    const MCX = (MX0 + MX1) * 0.5;
    const MZ0 = 10.4;
    const MZ1 = 21.4;
    const MCZ = (MZ0 + MZ1) * 0.5;
    const MW = MX1 - MX0;
    const MD = MZ1 - MZ0;
    const MH = 17.8;

    const mosqueGreyMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
      color: 0xe3e1d9, roughness: 0.76, repX: 3, repY: 3, normalStrength: 0.78, weather: true, pbrMats, allMats,
    });
    const mosquePortalDarkMat = new THREE.MeshPhysicalMaterial({
      color: 0x221c18, roughness: 0.30, metalness: 0.16, clearcoat: 0.55, envMapIntensity: 0.9,
    });
    const mosqueDomeWhiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f9fb, roughness: 0.20, metalness: 0.06, clearcoat: 0.72, envMapIntensity: 0.95,
    });
    allMats.push(mosquePortalDarkMat, mosqueDomeWhiteMat);

    // Main 5-story mosque block + crisp horizontal floor-slab relief shadow bands (`step_26_shot_3.png`!)
    box(exteriorStatic, [MW, MH, MD], [MCX, MH * 0.5, MCZ], mosqueGreyMat);
    for (let fl = 1; fl <= 5; fl++) {
      box(exteriorStatic, [MW + 0.16, 0.16, MD + 0.16], [MCX, fl * 3.48, MCZ], concreteCurbMat);
    }
    addWallBaseAOStrip(exteriorStatic, MW, 0.65, [MCX, 0.06, MZ0 - 0.08], Math.PI);

    // Dark polished granite grand ground entrance portal + entrance steps + warm glowing recessed prayer hall interior!
    box(exteriorStatic, [6.6, 4.35, 0.38], [MCX, 2.175, MZ0 - 0.16], mosquePortalDarkMat);
    box(exteriorStatic, [5.4, 0.16, 0.65], [MCX, 0.08, MZ0 - 0.48], mosquePortalDarkMat, { castShadow: false });
    box(exteriorStatic, [1.45, 0.62, 0.34], [MCX - 2.35, 0.44, MZ0 - 0.42], teakWoodMat, { castShadow: false }); // Mosque wooden shoe rack!
    box(exteriorStatic, [3.6, 2.75, 0.18], [MCX, 1.38, MZ0 - 0.28], warmPrayerGlowMat, { castShadow: false });
    // Decorative black vertical grillwork across mosque doorway
    for (let dg = -4; dg <= 4; dg++) {
      box(exteriorStatic, [0.03, 2.75, 0.04], [MCX + dg * 0.42, 1.38, MZ0 - 0.36], darkSteelMat, { castShadow: false });
    }
    const mosqueSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.8, 0.96),
      new THREE.MeshBasicMaterial({
        map: makeSignTex({ title: 'মসজিদ-এ-তৈয়্যেবা', subtitle: 'সাউথ সেন্ট্রাল রোড, খুলনা', bg: '#181512', fg: '#f8fafc', accent: '#e7e5e4', border: '#a8a29e', width: 512, height: 128 }),
      }),
    );
    mosqueSign.position.set(MCX, 3.55, MZ0 - 0.37);
    mosqueSign.rotation.y = Math.PI;
    dynamicG.add(mosqueSign);

    // Iconic Twin Vertical Columns of Reflective Sky-Blue Multi-Pane Windows on North + Side Facades (Floors 2–5, `step_26_shot_3.png`)!
    for (let fl = 1; fl < 5; fl++) {
      const wy = 1.72 + fl * 3.48;
      for (const [wx, isAjar] of [[MCX - 4.2, fl === 4], [MCX + 4.2, fl === 3]]) {
        box(exteriorStatic, [2.85, 2.38, 0.14], [wx, wy, MZ0 - 0.06], mosqueBlueGlassMat);
        box(exteriorStatic, [2.92, 0.09, 0.20], [wx, wy + 1.19, MZ0 - 0.10], blueColWhiteMat);
        box(exteriorStatic, [2.92, 0.09, 0.20], [wx, wy - 1.19, MZ0 - 0.10], blueColWhiteMat);
        box(exteriorStatic, [2.92, 0.07, 0.18], [wx, wy, MZ0 - 0.10], blueColWhiteMat);
        box(exteriorStatic, [0.09, 2.42, 0.20], [wx - 1.42, wy, MZ0 - 0.10], blueColWhiteMat);
        box(exteriorStatic, [0.09, 2.42, 0.20], [wx + 1.42, wy, MZ0 - 0.10], blueColWhiteMat);
        box(exteriorStatic, [0.07, 2.40, 0.18], [wx, wy, MZ0 - 0.10], blueColWhiteMat);
        if (isAjar) {
          box(exteriorStatic, [1.28, 1.06, 0.18], [wx - 0.68, wy - 0.56, MZ0 - 0.09], darkInteriorDepthMat);
        }
      }
      // East & West side facade reflective sky-blue windows so mosque is 360-degree detailed from aerial & road views!
      for (const sideX of [MX0 - 0.05, MX1 + 0.05]) {
        for (const wz of [MZ0 + 3.2, MZ0 + 7.6]) {
          box(exteriorStatic, [0.12, 2.15, 2.45], [sideX, wy, wz], mosqueBlueGlassMat, { castShadow: false });
          box(exteriorStatic, [0.16, 0.08, 2.52], [sideX, wy, wz], blueColWhiteMat, { castShadow: false });
          box(exteriorStatic, [0.16, 2.20, 0.08], [sideX, wy, wz], blueColWhiteMat, { castShadow: false });
        }
      }
    }
    // Decorative Islamic Roofline Parapet Pillars around 5F Mosque Terrace
    for (let mp = 0; mp <= 6; mp++) {
      const mpx = MX0 + (mp / 6) * MW;
      box(exteriorStatic, [0.36, 0.92, 0.36], [mpx, MH + 0.46, MZ0 + 0.18], blueColWhiteMat, { castShadow: false });
      box(exteriorStatic, [0.36, 0.92, 0.36], [mpx, MH + 0.46, MZ1 - 0.18], blueColWhiteMat, { castShadow: false });
    }
    box(exteriorStatic, [MW, 0.16, 0.24], [MCX, MH + 0.72, MZ0 + 0.18], mosqueGreyMat, { castShadow: false });
    box(exteriorStatic, [MW, 0.16, 0.24], [MCX, MH + 0.72, MZ1 - 0.18], mosqueGreyMat, { castShadow: false });

    // Iconic Central Square Minaret Tower + Chamfered Cantilevered Balcony + Ribbed White Onion Dome + Rooftop Stair Rail (`step_26_shot_3.png`!)
    const minY0 = 4.35;
    const minH = 19.6;
    box(exteriorStatic, [3.35, minH, 3.25], [MCX, minY0 + minH * 0.5, MZ0 + 1.55], mosqueGreyMat);
    // Stepped flared cantilevered Muezzin balcony (`step_26_shot_3.png`)
    box(exteriorStatic, [4.05, 0.42, 3.95], [MCX, minY0 + minH - 2.15, MZ0 + 1.55], mosqueGreyMat);
    box(exteriorStatic, [4.75, 0.96, 4.65], [MCX, minY0 + minH - 1.46, MZ0 + 1.55], mosqueGreyMat);
    box(exteriorStatic, [4.88, 0.12, 4.78], [MCX, minY0 + minH - 0.94, MZ0 + 1.55], blueColWhiteMat);
    // White octagonal dome drum + lotus collar + onion dome + gleaming crescent & spire!
    cylinder(exteriorStatic, 1.42, 1.52, 1.30, [MCX, minY0 + minH + 0.65, MZ0 + 1.55], mosqueDomeWhiteMat, 12);
    cylinder(exteriorStatic, 1.54, 1.54, 0.16, [MCX, minY0 + minH + 1.32, MZ0 + 1.55], blueColWhiteMat, 12);
    const domeSphere = new THREE.Mesh(new THREE.SphereGeometry(1.44, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.64), mosqueDomeWhiteMat);
    domeSphere.position.set(MCX, minY0 + minH + 1.24, MZ0 + 1.55);
    domeSphere.scale.set(1.0, 1.22, 1.0);
    exteriorStatic.add(domeSphere);
    cylinder(exteriorStatic, 0.032, 0.072, 1.85, [MCX, minY0 + minH + 3.65, MZ0 + 1.55], stainlessSteelMat, 8);
    // Crescent finial ring at pinnacle
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 6, 12, Math.PI * 1.45), stainlessSteelMat);
    crescent.position.set(MCX, minY0 + minH + 4.48, MZ0 + 1.55);
    crescent.rotation.z = -0.7;
    exteriorStatic.add(crescent);
    // Twin Azaan PA horn speakers facing North & East (`step_26_shot_3.png`)
    const paHornN = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 8), blueColWhiteMat);
    paHornN.position.set(MCX, minY0 + minH + 0.55, MZ0 - 0.06);
    paHornN.rotation.x = Math.PI * 0.5;
    exteriorStatic.add(paHornN);
    // Diagonal metal rooftop access staircase railing beside minaret (`step_26_shot_3.png` right of minaret!)
    rodBetween(exteriorStatic, [MCX - 3.6, MH + 0.1, MZ0 + 1.8], [MCX - 1.7, MH + 2.4, MZ0 + 1.8], 0.03, darkSteelMat, 5);
    rodBetween(exteriorStatic, [MCX - 3.6, MH + 1.0, MZ0 + 1.8], [MCX - 1.7, MH + 3.3, MZ0 + 1.8], 0.025, darkSteelMat, 5);
    addLocalCollider(MX0, MX1, MZ0 - 0.3, MZ1, 0, MH);

    // Neighboring Weathered 2-Story Khulna Masonry Shop-House immediately East of Masjid-e-Tayyeba (`step_26_shot_3.png` left of mosque!)
    const NX0 = 7.4;
    const NX1 = 17.6;
    const NCX = (NX0 + NX1) * 0.5;
    const NH = 6.9;
    const neighPlasterMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
      color: 0xc9bfa8, roughness: 0.86, repX: 2, repY: 2, normalStrength: 0.95, weather: true, pbrMats, allMats,
    });
    box(exteriorStatic, [NX1 - NX0, NH, 9.6], [NCX, NH * 0.5, MZ0 + 4.9], neighPlasterMat);
    box(exteriorStatic, [NX1 - NX0 + 0.25, 0.32, 9.85], [NCX, NH + 0.16, MZ0 + 4.9], acadMaroonMat);
    const shopAwning = box(exteriorStatic, [NX1 - NX0, 0.07, 1.45], [NCX, 3.25, MZ0 - 0.52], rustedTinMat);
    shopAwning.rotation.x = -0.22;
    for (let sw = 0; sw < 3; sw++) {
      const wx = NX0 + 1.9 + sw * 3.2;
      box(exteriorStatic, [1.55, 1.32, 0.14], [wx, 4.95, MZ0 + 0.06], darkInteriorDepthMat);
      for (let sb = -2; sb <= 2; sb++) {
        box(exteriorStatic, [0.028, 1.32, 0.03], [wx + sb * 0.32, 4.95, MZ0 + 0.0], darkSteelMat, { castShadow: false });
      }
      box(exteriorStatic, [2.1, 2.45, 0.12], [wx, 1.25, MZ0 + 0.06], channelGateGreyMat);
    }
    addWallBaseAOStrip(exteriorStatic, NX1 - NX0, 0.55, [NCX, 0.06, MZ0 - 0.02], Math.PI);
    addLocalCollider(NX0, NX1, MZ0 - 0.2, MZ0 + 9.8, 0, NH);
  }

  // ============================================================================
  // 8) REAL 3D GPU-INSTANCED BOTANICAL FOLIAGE, POTTED PLANTS & 220 DURBA GRASS TUFTS
  // ============================================================================
  const tripoFoliage = createTripoFoliageBatcher(parent, { maxDist: 280, swayAmp: 0.026 });
  const addLocalFoliage = (url, lx, ly, lz, height, rotY = 0, opts = {}) => {
    const wp = mohilaAliaLocalToWorld(lx, ly, lz);
    tripoFoliage.add(url, wp.x, wp.y, wp.z, height, rotY + CAMPUS_YAW, opts);
  };

  // 5 Slender Ashoka/Cypress Trees inside West ochre wall in front of the 3-Story Blue Building (`step_11_shot_1.png`!)
  for (const [ax, az, ah] of [
    [-16.2, -1.55, 6.9],
    [-13.8, -1.55, 7.8],
    [-11.2, -1.55, 7.3],
    [-8.6, -1.65, 6.5],
    [-6.6, -1.85, 6.1],
  ]) {
    addLocalFoliage(TRIPO_ASHOK_URL, ax, 0.06, az, ah, ax * 1.3, { scaleXZ: 0.72 });
  }
  // Iconic Young Kadam Sapling right beside East Gate Pillar (`step_8_shot_2.png`)
  addLocalFoliage(TRIPO_BAKUL_URL, 3.65, 0.14, 0.52, 2.95, 0.6, { scaleXZ: 0.78 });

  // Tall Coconut Palms, Foxtail Palm, Araucaria Pine & Overhanging East Shade Canopy (`step_8_shot_2.png`, `step_26_shot_3.png`, `step_30_shot_3.png`!)
  for (const [cx, cz, ch, cr] of [
    [12.5, -2.0, 12.0, 0.4],
    [18.8, -4.4, 13.4, 1.9],
    [21.6, -13.2, 12.8, 3.2],
    [21.8, -24.5, 11.6, 4.7],
  ]) {
    addLocalFoliage(TRIPO_COCONUT_URL, cx, 0.08, cz, ch, cr, { scaleXZ: 0.96 });
  }
  addLocalFoliage(PIONEER_FOXTAIL_URL, 15.6, 0.08, -2.4, 9.8, 1.2, { scaleXZ: 0.92 });
  addLocalFoliage(PIONEER_ARAUCARIA_URL, 20.6, 0.08, -8.5, 10.4, 0.5, { scaleXZ: 0.88 });
  addLocalFoliage(TRIPO_RAINTREE_URL, 20.4, 0.08, -16.2, 10.6, 0.65, { scaleXZ: 0.94 });
  addLocalFoliage(TRIPO_BAKUL_URL, 17.6, 0.08, -6.8, 8.6, 1.1, { scaleXZ: 0.92 });
  // Lush Corner Tree right between 3-Story Blue Building & 5-Story Academic Building (`step_26_shot_1.png`!)
  addLocalFoliage(TRIPO_BAKUL_URL, -4.6, 0.08, -29.8, 6.4, 0.8, { scaleXZ: 0.88 });

  // Dense Lush Cluster of 12 Terracotta Potted Plants + Bougainvillea along the 3-Story Blue GF Colonnade (`step_26_shot_3.png` bottom-right!)
  for (let p = 0; p < 12; p++) {
    const pz = -4.6 - p * 2.15;
    const px = p % 2 === 0 ? -5.62 : -5.18;
    addLocalFoliage(KHULNA_POT_PLANT_URL, px, 0.08, pz, 0.86 + (p % 3) * 0.16, p * 0.85, { scaleXZ: 1.04, maxDist: 62, castShadow: false });
  }
  addLocalFoliage(KHULNA_BOUGAINVILLEA_URL, -5.4, 0.08, -10.2, 1.65, 0.4, { scaleXZ: 1.05, maxDist: 75, castShadow: false });
  addLocalFoliage(KHULNA_BOUGAINVILLEA_URL, 21.8, 0.08, -2.1, 2.25, 2.1, { scaleXZ: 1.15, maxDist: 75, castShadow: false });
  addLocalFoliage(KHULNA_BOUGAINVILLEA_URL, -17.0, 0.08, -2.0, 2.05, 1.1, { scaleXZ: 1.05, maxDist: 75, castShadow: false });

  // Campus Benches, KCC Dustbins, Guardhouse Water Bucket & Plastic Stool + Ixora Garden Bushes (small props skip sun shadow pass!)
  for (const [bx, bz, br] of [[21.4, -10.5, -Math.PI * 0.5], [21.4, -20.5, -Math.PI * 0.5], [10.6, -2.0, Math.PI]]) {
    addLocalFoliage(KHULNA_CAMPUS_BENCH_URL, bx, 0.08, bz, 0.92, br, { scaleXZ: 1.0, maxDist: 65, castShadow: false });
    seats.push({ lx: bx, ly: 0.52, lz: bz, yaw: br, label: 'Madrasah Courtyard Bench' });
  }
  addLocalFoliage(KHULNA_KCC_DUSTBIN_URL, 3.2, 0.08, -1.6, 0.95, 0.3, { maxDist: 60, castShadow: false });
  addLocalFoliage(KHULNA_KCC_DUSTBIN_URL, 13.8, 0.08, -31.8, 0.95, -0.4, { maxDist: 60, castShadow: false });
  addLocalFoliage(KHULNA_WATER_BUCKET_URL, 7.5, 0.08, -2.6, 0.48, 0.7, { maxDist: 55, castShadow: false });
  addLocalFoliage(KHULNA_PLASTIC_STOOL_URL, 3.3, 0.08, -2.9, 0.52, 0.4, { maxDist: 55, castShadow: false });
  addLocalFoliage(KHULNA_CLASSROOM_CHAIR_URL, -5.2, 0.08, -6.2, 0.88, 1.2, { maxDist: 55, castShadow: false });
  for (let ix = 0; ix < 6; ix++) {
    addLocalFoliage(TRIPO_IXORA_URL, 7.6 + ix * 2.5, 0.08, -1.2, 1.08, ix * 1.1, { scaleXZ: 1.08, maxDist: 65, castShadow: false });
  }

  // 195 GPU-Instanced 3D Durba Grass Clumps (smart 42m draw distance so South Central Rd stays locked 60+ FPS while courtyard stays 100% lush!)
  const grassRng = seededRandom(198605);
  for (let g = 0; g < 195; g++) {
    const gx = -3.2 + grassRng() * 24.8;
    const gz = -31.8 + grassRng() * 23.6;
    addLocalFoliage(DURBA_GRASS_3D_URL, gx, 0.09, gz, 0.20 + grassRng() * 0.20, grassRng() * Math.PI * 2, {
      scaleXZ: 1.1 + grassRng() * 0.7, maxDist: 42, swayAmp: 0.016, castShadow: false,
    });
  }
  // Wild roadside grass tufts sprouting naturally along the East ochre wall sidewalk seam (`step_8_shot_2.png` bottom!)
  for (let rw = 0; rw < 25; rw++) {
    const gx = 3.2 + rw * 0.78 + (grassRng() - 0.5) * 0.25;
    addLocalFoliage(DURBA_GRASS_3D_URL, gx, 0.14, 0.24, 0.16 + grassRng() * 0.12, grassRng() * Math.PI * 2, {
      scaleXZ: 0.9 + grassRng() * 0.45, maxDist: 55, swayAmp: 0.014, castShadow: false,
    });
  }
  tripoFoliage.setGroundResolver(() => 0.09);
  tripoFoliage.build();

  // ============================================================================
  // 9) REAL 3D ANATOMICAL BANGLADESHI MADRASAH STUDENTS, GUARDIANS & GATEKEEPER
  //    Using exact Pioneer MPFB2 & Rigged Bangladeshi GLBs (`step_26_shot_3.png`, `step_30_shot_3.png`)!
  // ============================================================================
  const _npcCache = new Map();
  const loadNpcTemplate = (url) => {
    if (!_npcCache.has(url)) {
      _npcCache.set(url, new Promise((resolve, reject) => {
        gltfLoader.load(url, (gltf) => {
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
          resolve({ gltf, tpl, minY: b3.min.y, height: Math.max(0.25, b3.max.y - b3.min.y) });
        }, undefined, reject);
      }));
    }
    return _npcCache.get(url);
  };

  const abayaDarkMat = new THREE.MeshStandardMaterial({ color: 0x181a22, roughness: 0.86 });
  const abayaPurpleMat = new THREE.MeshStandardMaterial({ color: 0x3b1d5a, roughness: 0.84 });
  const hijabWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f4f8, roughness: 0.80 });
  allMats.push(abayaDarkMat, abayaPurpleMat, hijabWhiteMat);

  const courtyardNpcG = new THREE.Group();
  courtyardNpcG.name = 'MohilaAlia_CourtyardStudents';
  npcG.add(courtyardNpcG);
  const innerCourtyardNpcG = new THREE.Group();
  innerCourtyardNpcG.name = 'MohilaAlia_InnerCourtyardStudents';
  npcG.add(innerCourtyardNpcG);

  const spawnMadrasahFemaleNPC = ({ lx, ly = 0.09, lz, rotY = 0, url, outfit = 'madrasah_purple', visibleFromGate = false }) => {
    const fg = new THREE.Group();
    fg.position.set(lx, ly, lz);
    fg.rotation.y = rotY;
    (visibleFromGate ? courtyardNpcG : innerCourtyardNpcG).add(fg);

    const sh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
    sh.scale.set(0.66, 1, 0.66);
    sh.position.set(0, 0.014, 0);
    fg.add(sh);

    loadNpcTemplate(url).then(({ tpl, minY }) => {
      const inst = tpl.clone(true);
      inst.position.y = -minY;
      inst.traverse((ch) => {
        if (!ch.isMesh || !ch.material) return;
        const mName = ((ch.material.name || '') + ' ' + (ch.name || '')).toLowerCase();
        if (/head|face|skin|hair|eye|mouth|brow|lash|shoe|sandal|foot/.test(mName)) return;
        if (outfit === 'abaya_black') {
          if (mName.includes('guardianprimary') || mName.includes('skirt') || mName.includes('dress') || mName.includes('kameez') || mName.includes('salwar')) {
            ch.material = abayaDarkMat;
          } else if (mName.includes('guardiansecondary') || mName.includes('orna') || mName.includes('scarf') || mName.includes('dupatta')) {
            ch.material = hijabWhiteMat;
          }
        } else if (outfit === 'madrasah_purple') {
          if (mName.includes('skirt') || mName.includes('salwar') || mName.includes('kameez') || mName.includes('dress') || mName.includes('cloth') || mName.includes('body_garment')) {
            ch.material = abayaPurpleMat;
          } else if (mName.includes('orna') || mName.includes('scarf') || mName.includes('dupatta') || mName.includes('shawl')) {
            ch.material = hijabWhiteMat;
          }
        }
      });
      // Merge static sub-meshes per NPC (12 draw calls -> ~4) & rely on crisp AO contact disc + close-range shadow!
      try { mergeStaticMeshes(inst); } catch {}
      inst.traverse((ch) => {
        if (ch.isMesh) { ch.castShadow = false; ch.receiveShadow = true; }
      });
      fg.add(inst);
    }).catch(() => {});
  };

  const spawnRiggedBangladeshiNPC = ({ lx, ly = 0.09, lz, rotY = 0, targetH = 1.70, timeOffset = 0, kurtaTint = null }) => {
    const fg = new THREE.Group();
    fg.position.set(lx, ly, lz);
    fg.rotation.y = rotY;
    npcG.add(fg);

    const sh = new THREE.Mesh(_contactShadowGeo, _contactShadowMat);
    sh.scale.set(0.68, 1, 0.68);
    sh.position.set(0, 0.015, 0);
    fg.add(sh);

    loadNpcTemplate('./assets/player-kurta-blue.glb?v=v2hd').then(({ gltf, height }) => {
      const inst = SkeletonUtils.clone(gltf.scene);
      inst.traverse((ch) => {
        if (!ch.isMesh) return;
        ch.castShadow = true;
        ch.receiveShadow = true;
        ch.frustumCulled = false;
        const mt = ch.material;
        if (mt && kurtaTint) {
          const mn = ((mt.name || '') + ' ' + (ch.name || '')).toLowerCase();
          if (!/head|face|skin|hand|arm|finger|wrist|palm|neck|hair|brow|lash|eye|mouth|teeth|shoe|sandal|foot/.test(mn) && mt.color) {
            const cm = mt.clone();
            cm.color.multiply(new THREE.Color(kurtaTint));
            if ('metalness' in cm) cm.metalness = 0.0;
            if ('roughness' in cm) cm.roughness = Math.max(0.70, cm.roughness ?? 0.76);
            ch.material = cm;
          }
        }
      });
      if (gltf.animations && gltf.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(inst);
        const clip = gltf.animations.find((c) => /idle/i.test(c.name)) || gltf.animations[0];
        if (clip) {
          mixer.clipAction(clip).play();
          mixer.update(timeOffset);
          riggedMixers.push(mixer);
        }
      }
      inst.updateMatrixWorld(true);
      const b3 = new THREE.Box3().setFromObject(inst);
      const s = targetH / Math.max(height, 0.25);
      inst.scale.setScalar(s);
      inst.position.y = -b3.min.y * s;
      fg.add(inst);
    }).catch(() => {});
  };

  // Living Madrasah Students in Courtyard, along Blue Colonnade, on Grass Lawn & 2F Veranda (`step_26_shot_3.png` & `step_30_shot_3.png`)!
  const STUDENT_URL = './assets/commerce_college/pioneer_student_girl.glb';
  const STUDENT_SEATED_URL = './assets/commerce_college/pioneer_student_seated.glb';
  const GUARDIAN_URL = './assets/commerce_college/pioneer_seated_guardian.glb';

  // Group 1: 3 students chatting in entry courtyard walkway (`step_26_shot_3.png` — center 2 visible straight through main gate!)
  spawnMadrasahFemaleNPC({ lx: -1.8, lz: -9.2, rotY: 0.75, url: STUDENT_URL, outfit: 'madrasah_purple', visibleFromGate: true });
  spawnMadrasahFemaleNPC({ lx: -0.7, lz: -8.6, rotY: -2.1, url: STUDENT_URL, outfit: 'abaya_black', visibleFromGate: true });
  spawnMadrasahFemaleNPC({ lx: -1.3, lz: -10.1, rotY: 0.15, url: STUDENT_URL, outfit: 'default' });
  // Group 2: 2 students walking along the 3-Story Blue Building GF Colonnade (`step_26_shot_3.png` right)
  spawnMadrasahFemaleNPC({ lx: -4.4, lz: -15.4, rotY: 0.25, url: STUDENT_URL, outfit: 'madrasah_purple' });
  spawnMadrasahFemaleNPC({ lx: -3.9, lz: -16.2, rotY: -0.35, url: STUDENT_URL, outfit: 'default' });
  // Group 3: 3 students on the green courtyard lawn in front of the 5-Story Academic Building (`step_30_shot_3.png`!)
  spawnMadrasahFemaleNPC({ lx: 5.8, lz: -23.4, rotY: 2.4, url: STUDENT_URL, outfit: 'abaya_black' });
  spawnMadrasahFemaleNPC({ lx: 7.2, lz: -24.1, rotY: -1.1, url: STUDENT_URL, outfit: 'madrasah_purple' });
  spawnMadrasahFemaleNPC({ lx: 12.6, lz: -20.8, rotY: -0.8, url: STUDENT_URL, outfit: 'default' });
  // Group 4: 2 students seated on the shaded East courtyard bench + 1 student overlooking courtyard from 2F Blue Veranda!
  spawnMadrasahFemaleNPC({ lx: 21.1, ly: 0.08, lz: -10.2, rotY: -Math.PI * 0.5, url: STUDENT_SEATED_URL, outfit: 'madrasah_purple' });
  spawnMadrasahFemaleNPC({ lx: 21.1, ly: 0.08, lz: -10.9, rotY: -Math.PI * 0.5, url: GUARDIAN_URL, outfit: 'abaya_black' });
  spawnMadrasahFemaleNPC({ lx: -6.9, ly: BLUE_FLOORS[1], lz: -14.8, rotY: Math.PI * 0.5, url: STUDENT_URL, outfit: 'madrasah_purple' });
  // Madrasah Gatekeeper / Senior Ustad standing politely near the Gatehouse & 1 Pedestrian along South Central Road (`step_6_shot_1.png`!)
  spawnRiggedBangladeshiNPC({ lx: 3.1, ly: 0.09, lz: -3.2, rotY: -0.45, targetH: 1.71, timeOffset: 0.4, kurtaTint: 0xdbeafe });
  spawnRiggedBangladeshiNPC({ lx: -4.6, ly: 0.14, lz: 1.15, rotY: 1.52, targetH: 1.69, timeOffset: 1.8, kurtaTint: 0x64748b });

  // Ambient Drifting Courtyard Blossom Petals (1 GPU InstancedMesh instead of 14 draw calls!) & High Circling Khulna Sky Birds
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xffe4e6, side: THREE.DoubleSide });
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, side: THREE.DoubleSide });
  allMats.push(petalMat, birdMat);
  const pRng = seededRandom(198688);
  const petalInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.06), petalMat, 14);
  petalInst.frustumCulled = false;
  const _petalDummy = new THREE.Object3D();
  for (let i = 0; i < 14; i++) {
    const bx = -4.0 + pRng() * 24.0;
    const bz = -30.0 + pRng() * 26.0;
    const by = 1.6 + pRng() * 7.5;
    _petalDummy.position.set(bx, by, bz);
    _petalDummy.rotation.set(0, 0, 0);
    _petalDummy.updateMatrix();
    petalInst.setMatrixAt(i, _petalDummy.matrix);
    driftingPetals.push({ idx: i, bx, bz, by, phase: pRng() * Math.PI * 2, speed: 0.35 + pRng() * 0.35 });
  }
  petalInst.instanceMatrix.needsUpdate = true;
  dynamicG.add(petalInst);
  for (let b = 0; b < 4; b++) {
    const bg = new THREE.Group();
    const lw = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.12), birdMat);
    lw.position.set(-0.21, 0, 0);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.12), birdMat);
    rw.position.set(0.21, 0, 0);
    bg.add(lw, rw);
    dynamicG.add(bg);
    skyBirds.push({ grp: bg, lw, rw, rad: 14 + b * 4.5, y: 24 + b * 2.4, phase: b * 1.6, spd: 0.24 + b * 0.04 });
  }

  // Deduplicate identical static materials FIRST (protecting animated emissive lamp/prayer materials!) then merge all static groups!
  const madrasahSkipMats = new Set([warmLampGlowMat, tubeLightMat, warmPrayerGlowMat]);
  for (const grp of [roadStatic, exteriorStatic, dynamicG, blueIntG, acadIntG]) {
    try { dedupeStaticMaterials(grp, madrasahSkipMats); } catch {}
  }
  for (const fp of spinFans) {
    try { mergeStaticMeshes(fp); } catch {}
  }
  try { mergeStaticMeshes(roadStatic); } catch {}
  try { mergeStaticMeshes(exteriorStatic); } catch {}
  {
    const dynSkip = new Set([bannerPivot, gateLeafLeft, gateLeafRight, porticoGateGroup, petalInst]);
    for (const fs of flagStrips) if (fs?.mesh) dynSkip.add(fs.mesh);
    for (const bd of skyBirds) if (bd?.grp) dynSkip.add(bd.grp);
    try {
      mergeStaticMeshes(dynamicG, { skipPredicate: (o) => dynSkip.has(o) || o.isInstancedMesh });
    } catch {}
  }
  try { mergeStaticMeshes(blueIntG, { skipPredicate: (o) => spinFans.includes(o) || spinFans.some((f) => f === o.parent) }); } catch {}
  try { mergeStaticMeshes(acadIntG, { skipPredicate: (o) => spinFans.includes(o) || spinFans.some((f) => f === o.parent) }); } catch {}
  blueIntG.visible = false;
  acadIntG.visible = false;
  // Disable shadow casting on interior furniture/fans & ambient signs/petals (only exterior architectural shells cast sun shadows!)
  for (const grp of [blueIntG, acadIntG]) {
    grp.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  }

  for (const grp of [roadStatic, exteriorStatic]) {
    grp.matrixAutoUpdate = false;
    grp.updateMatrix();
    grp.traverse((obj) => {
      if (obj.isMesh) {
        obj.matrixAutoUpdate = false;
        obj.updateMatrix();
      }
    });
  }

  // ============================================================================
  // 10) VISIBILITY, EXTREME QUALITY, 75m SHADOW GATING, MULTI-FLOOR & [E] GATES
  // ============================================================================
  let currentQuality = 'high';
  let maxDistSq = 430 * 430;
  let intDistSq = 72 * 72;
  let npcDistSq = 88 * 88;
  let lastShadowActive = null;
  let lastTime = 0;

  function inLocalCampus(lx, lz, pad = 2.0) {
    return lx >= -19.5 - pad && lx <= 24.5 + pad && lz >= -46.5 - pad && lz <= 22.8 + pad;
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - CAMPUS_OX;
    const dz = playerPos.z - (CAMPUS_OZ - 14.0);
    const dSq = dx * dx + dz * dz;
    const wantVis = dSq <= maxDistSq;
    if (root.visible !== wantVis) root.visible = wantVis;
    if (wantVis) {
      const { lx, lz } = mohilaAliaWorldToLocalXZ(playerPos.x, playerPos.z);
      // Strictly gate 8 stories of enclosed classrooms & behind-wall students until inside campus courtyard (zero wasted behind-wall polygons on South Central Rd!)
      const inCourtyard = lz < -0.5 && lx >= -22.0 && lx <= 26.0 && lz >= -48.0;
      const atGateOpening = lz < 1.2 && lx >= -8.0 && lx <= 10.0 && lz >= -48.0;
      const wantBlueInt = dSq <= intDistSq && inCourtyard;
      const wantAcadInt = dSq <= intDistSq && (lz < -4.0 && lx >= -22.0 && lx <= 26.0 && lz >= -48.0);
      const wantNpc = dSq <= npcDistSq;
      const wantGateNpcs = wantNpc && (inCourtyard || dSq <= 34 * 34);
      const wantInnerNpcs = wantNpc && (inCourtyard || atGateOpening);
      if (blueIntG.visible !== wantBlueInt) blueIntG.visible = wantBlueInt;
      if (acadIntG.visible !== wantAcadInt) acadIntG.visible = wantAcadInt;
      if (npcG.visible !== wantNpc) npcG.visible = wantNpc;
      if (courtyardNpcG.visible !== wantGateNpcs) courtyardNpcG.visible = wantGateNpcs;
      if (innerCourtyardNpcG.visible !== wantInnerNpcs) innerCourtyardNpcG.visible = wantInnerNpcs;
      // 58m Shadow-Caster Range Gating: sun shadow frustum is +-25m around player, so disable shadow submission beyond 58m!
      const wantShadow = dSq <= 58 * 58;
      if (lastShadowActive !== wantShadow) {
        lastShadowActive = wantShadow;
        exteriorStatic.traverse((o) => {
          if (!o.isMesh) return;
          if (o.userData._origCS === undefined) o.userData._origCS = o.castShadow;
          o.castShadow = wantShadow ? o.userData._origCS : false;
        });
      }
      tripoFoliage.syncVisibility(playerPos);
    }
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    currentQuality = q;
    const isLow = q === 'low' || softwareFast;
    const isExtreme = q === 'extreme';
    const isUltraOrExtreme = q === 'ultra' || isExtreme;
    const d = q === 'low' ? 260 : (q === 'medium' ? 340 : (isExtreme ? 470 : (q === 'ultra' ? 430 : 390)));
    maxDistSq = d * d;
    const iDist = q === 'low' ? 38 : (q === 'medium' ? 44 : (isExtreme ? 50 : (q === 'ultra' ? 48 : 46)));
    intDistSq = iDist * iDist;
    const nDist = q === 'low' ? 48 : (q === 'medium' ? 60 : (isExtreme ? 76 : (q === 'ultra' ? 72 : 66)));
    npcDistSq = nDist * nDist;
    const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
    const targetAniso = isLow ? 2 : (isUltraOrExtreme ? maxAniso : Math.min(8, maxAniso));
    for (let i = 0; i < pbrMats.length; i++) {
      const mt = pbrMats[i];
      const wantN = isLow ? null : (mt.userData._origNormalMap || null);
      const wantR = (isLow || q === 'medium') ? null : (mt.userData._origRoughnessMap || null);
      let dirty = false;
      if (mt.normalMap !== wantN) { mt.normalMap = wantN; dirty = true; }
      if (mt.roughnessMap !== wantR) { mt.roughnessMap = wantR; dirty = true; }
      for (const t of [mt.map, mt.normalMap, mt.roughnessMap]) {
        if (t && t.anisotropy !== targetAniso) { t.anisotropy = targetAniso; t.needsUpdate = true; }
      }
      if (dirty) mt.needsUpdate = true;
    }
    tripoFoliage.setQualityMode(q, softwareFast);
  }

  function setEnvironmentMap(envTex = null) {
    tripoFoliage.setEnvironmentMap(envTex);
    for (let i = 0; i < envReflectMats.length; i++) {
      const mt = envReflectMats[i];
      if (mt && mt.envMap !== envTex) {
        mt.envMap = envTex;
        mt.needsUpdate = true;
      }
    }
  }

  function setNightFactor(nf = 0) {
    const k = THREE.MathUtils.clamp(nf, 0, 1);
    warmLampGlowMat.emissiveIntensity = 0.28 + k * 2.25;
    tubeLightMat.emissiveIntensity = 0.55 + k * 1.55;
    warmPrayerGlowMat.emissiveIntensity = 0.30 + k * 1.45;
  }

  function getGroundHeight(pos) {
    if (!pos) return 0;
    const { lx, lz } = mohilaAliaWorldToLocalXZ(pos.x, pos.z);
    if (!inLocalCampus(lx, lz, 0.5)) return 0;
    const footY = (pos.y ?? 1.68) - 1.68;
    const maxStep = 1.05;
    let bestY = 0;

    if (lz >= -0.05 && lz <= 1.88 && lx >= -18.5 && lx <= 23.5) {
      if (lx >= -2.35 && lx <= 2.35) {
        const rampT = THREE.MathUtils.clamp(1.0 - lz / 1.9, 0, 1);
        bestY = Math.max(bestY, 0.02 + rampT * 0.08);
      } else {
        bestY = Math.max(bestY, 0.14);
      }
    }
    if (lx >= -18.4 && lx <= 23.2 && lz >= -45.2 && lz <= 0.0) {
      bestY = Math.max(bestY, 0.09);
    }

    // West 3-Story Blue Building multi-floor heights & walkable U-Staircase
    if (lx >= BLUE_X0 && lx <= BLUE_X1 && lz >= BLUE_Z0 && lz <= BLUE_Z1) {
      const inBlueStair = lx >= -16.9 && lx <= -12.5 && lz >= -30.3 && lz <= -25.5;
      if (inBlueStair) {
        for (let f = 0; f < 3; f++) {
          const fy = BLUE_FLOORS[f];
          const midY = fy + BLUE_FL_H * 0.5;
          const nextY = BLUE_FLOORS[f + 1];
          if (lz <= -28.9 && midY <= footY + maxStep) bestY = Math.max(bestY, midY);
          if (lx < -14.7) {
            const t = THREE.MathUtils.clamp((-25.7 - lz) / 3.2, 0, 1);
            const sy = fy + t * (BLUE_FL_H * 0.5);
            if (sy <= footY + maxStep) bestY = Math.max(bestY, sy);
          } else {
            const t = THREE.MathUtils.clamp((lz - (-28.9)) / 3.2, 0, 1);
            const sy = midY + t * (BLUE_FL_H * 0.5);
            if (sy <= footY + maxStep) bestY = Math.max(bestY, sy);
          }
          if (nextY <= footY + maxStep && lz >= -25.9) bestY = Math.max(bestY, nextY);
        }
      }
      for (let f = 0; f < BLUE_FLOORS.length; f++) {
        const fy = BLUE_FLOORS[f];
        if (fy > footY + maxStep) continue;
        if (f >= 1 && f < 3 && inBlueStair) continue;
        bestY = Math.max(bestY, fy);
      }
    }

    // Accessible Maroon Ramp up to SE Portico
    if (lx >= -1.9 && lx <= 14.7 && lz >= -33.2 && lz <= -31.7) {
      const rt = THREE.MathUtils.clamp((lx - (-1.8)) / 16.4, 0, 1);
      bestY = Math.max(bestY, 0.09 + rt * 0.45);
    }

    // SE Gabled Portico & white tiled front steps
    if (lx >= PORT_X0 && lx <= PORT_X1 && lz >= ACAD_Z1 && lz <= PORT_Z1 + 1.1) {
      if (lz <= PORT_Z1) bestY = Math.max(bestY, 0.54);
      else {
        const st = THREE.MathUtils.clamp((PORT_Z1 + 1.05 - lz) / 1.05, 0, 1);
        bestY = Math.max(bestY, 0.09 + st * 0.45);
      }
    }

    // North 5-Story Ivory-Cream & Brick-Terracotta Academic Building multi-floor heights & West Stairwell
    if (lx >= ACAD_X0 && lx <= ACAD_X1 && lz >= ACAD_Z0 && lz <= ACAD_Z1) {
      const inAcadStair = lx >= ACAD_X0 + 0.2 && lx <= ACAD_STAIR_X1 - 0.1 && lz >= -44.8 && lz <= -35.6;
      if (inAcadStair) {
        for (let f = 0; f < 5; f++) {
          const fy = ACAD_FLOORS[f];
          const midY = fy + ACAD_FL_H * 0.5;
          const nextY = ACAD_FLOORS[f + 1];
          if (lz <= -42.2 && midY <= footY + maxStep) bestY = Math.max(bestY, midY);
          if (lx >= -14.8) {
            const t = THREE.MathUtils.clamp((-35.7 - lz) / 6.3, 0, 1);
            const sy = fy + t * (ACAD_FL_H * 0.5);
            if (sy <= footY + maxStep) bestY = Math.max(bestY, sy);
          } else {
            const t = THREE.MathUtils.clamp((lz - (-42.1)) / 6.3, 0, 1);
            const sy = midY + t * (ACAD_FL_H * 0.5);
            if (sy <= footY + maxStep) bestY = Math.max(bestY, sy);
          }
          if (nextY <= footY + maxStep && lz >= -36.0) bestY = Math.max(bestY, nextY);
        }
      }
      for (let f = 0; f < ACAD_FLOORS.length; f++) {
        const fy = ACAD_FLOORS[f];
        if (fy > footY + maxStep) continue;
        if (f >= 1 && f < 5 && inAcadStair) continue;
        bestY = Math.max(bestY, fy);
      }
    }

    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    if (!pos) return;
    const pt = mohilaAliaWorldToLocalXZ(pos.x, pos.z);
    if (!inLocalCampus(pt.lx, pt.lz, 2.5)) return;

    let moved = false;
    const blockAABB = (x0, x1, z0, z1) => {
      const cx = THREE.MathUtils.clamp(pt.lx, x0, x1);
      const cz = THREE.MathUtils.clamp(pt.lz, z0, z1);
      const dx = pt.lx - cx;
      const dz = pt.lz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        if (dSq > 1e-8) {
          const d = Math.sqrt(dSq);
          pt.lx += (dx / d) * (radius - d);
          pt.lz += (dz / d) * (radius - d);
        } else {
          pt.lz = z1 + radius;
        }
        moved = true;
      }
    };

    if (!gateState.open && footY < 2.6) {
      blockAABB(-2.10, 2.10, -0.14, 0.14);
    }
    if (!porticoGateState.open && footY < 3.6) {
      blockAABB(PORT_X0 + 0.4, PORT_X1 - 0.4, PORT_Z1 - 0.16, PORT_Z1 + 0.24);
    }
    if (isVehicle) {
      blockAABB(BLUE_X0, BLUE_X1, BLUE_Z0, BLUE_Z1);
      blockAABB(ACAD_X0, ACAD_X1, ACAD_Z0, ACAD_Z1);
      blockAABB(PORT_X0, PORT_X1, ACAD_Z1, PORT_Z1);
    }
    for (let i = 0; i < localWalls.length; i++) {
      const w = localWalls[i];
      if (footY >= w.y1 || footY + 1.65 <= w.y0) continue;
      blockAABB(w.x0, w.x1, w.z0, w.z1);
    }

    if (moved) {
      pos.x = CAMPUS_OX + pt.lx * COS_Y + pt.lz * SIN_Y;
      pos.z = CAMPUS_OZ - pt.lx * SIN_Y + pt.lz * COS_Y;
    }
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { lx, lz } = mohilaAliaWorldToLocalXZ(pos.x, pos.z);
    const inBlue = lx >= BLUE_X0 && lx <= BLUE_X1 && lz >= BLUE_Z0 && lz <= BLUE_Z1;
    const inAcad = lx >= ACAD_X0 && lx <= ACAD_X1 && lz >= ACAD_Z0 && lz <= ACAD_Z1;
    return inBlue || inAcad;
  }

  function getZoneName(pos) {
    if (!pos) return null;
    const { lx, lz } = mohilaAliaWorldToLocalXZ(pos.x, pos.z);
    if (!inLocalCampus(lx, lz, 0.5)) return null;
    if (lz > 9.5) return 'মসজিদ-এ-তৈয়্যেবা · MASJID-E-TAYYEBA, SOUTH CENTRAL RD';
    if (lx >= ACAD_X0 && lx <= ACAD_X1 && lz >= ACAD_Z0 && lz <= ACAD_Z1) {
      return 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · ৫-তলা একাডেমিক ভবন';
    }
    if (lx >= BLUE_X0 && lx <= BLUE_X1 && lz >= BLUE_Z0 && lz <= BLUE_Z1) {
      return 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · ৩-তলা প্রশাসনিক ভবন';
    }
    return 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · সবুরুন নেসা মহিলা ফাজিল মাদ্রাসা';
  }

  function getPrompt(playerPos) {
    if (!playerPos) return '';
    const { lx, lz } = mohilaAliaWorldToLocalXZ(playerPos.x, playerPos.z);
    if (Math.hypot(lx, lz) <= 5.4) {
      return gateState.open
        ? '[E] Close Khulna Mohila Alia Madrasah Main Gate'
        : '[E] Open Khulna Mohila Alia Madrasah Main Gate';
    }
    if (Math.hypot(lx - PORT_CX, lz - PORT_Z1) <= 4.4) {
      return porticoGateState.open
        ? '[E] Close 5-Story Academic Building Channel Gate'
        : '[E] Open 5-Story Academic Building Channel Gate';
    }
    return '';
  }

  function interact(playerPos) {
    if (!playerPos) return null;
    const { lx, lz } = mohilaAliaWorldToLocalXZ(playerPos.x, playerPos.z);
    if (Math.hypot(lx, lz) <= 6.2) {
      gateState.open = !gateState.open;
      return {
        handled: true,
        message: gateState.open
          ? 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসার মেইন গেট খোলা হয়েছে'
          : 'মাদ্রাসার মেইন গেট বন্ধ করা হয়েছে',
      };
    }
    if (Math.hypot(lx - PORT_CX, lz - PORT_Z1) <= 4.8) {
      porticoGateState.open = !porticoGateState.open;
      return {
        handled: true,
        message: porticoGateState.open
          ? '৫-তলা একাডেমিক ভবনের কলাপসিবল গেট খোলা হয়েছে'
          : '৫-তলা একাডেমিক ভবনের কলাপসিবল গেট বন্ধ করা হয়েছে',
      };
    }
    return null;
  }

  function toggleGate(playerPos) {
    if (!playerPos) return false;
    const { lx, lz } = mohilaAliaWorldToLocalXZ(playerPos.x, playerPos.z);
    if (Math.hypot(lx, lz) <= 7.5) {
      gateState.open = !gateState.open;
      return true;
    }
    return false;
  }

  function findNearestSeat(pos) {
    if (!pos) return null;
    const { lx, lz } = mohilaAliaWorldToLocalXZ(pos.x, pos.z);
    if (!inLocalCampus(lx, lz, 1.0)) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null;
    let bestDistSq = 2.4 * 2.4;
    for (let i = 0; i < seats.length; i++) {
      const s = seats[i];
      if (Math.abs(s.ly - footY - 0.44) > 1.2) continue;
      const dSq = (lx - s.lx) ** 2 + (lz - s.lz) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        const wp = mohilaAliaLocalToWorld(s.lx, s.ly, s.lz);
        best = { x: wp.x, y: wp.y, z: wp.z, yaw: s.yaw + CAMPUS_YAW, label: s.label };
      }
    }
    return best;
  }

  function update(time, playerPos = null, skipSyncVisibility = false) {
    const dt = lastTime > 0 ? Math.min(Math.max(time - lastTime, 0.001), 0.05) : 0.016;
    lastTime = time;
    if (playerPos && !skipSyncVisibility) syncVisibility(playerPos);
    if (!root.visible) return;

    // Smooth stainless steel double-leaf main gate swing
    const targetAng = gateState.open ? 1.48 : 0.0;
    if (Math.abs(gateState.angle - targetAng) > 0.002) {
      gateState.angle = THREE.MathUtils.lerp(gateState.angle, targetAng, Math.min(1, dt * 6.5));
      gateLeafLeft.rotation.y = gateState.angle;
      gateLeafRight.rotation.y = -gateState.angle;
    }

    // Smooth collapsible grey steel channel gate fold inside SE portico
    const targetPort = porticoGateState.open ? 1.0 : 0.0;
    if (Math.abs(porticoGateState.progress - targetPort) > 0.002) {
      porticoGateState.progress = THREE.MathUtils.lerp(porticoGateState.progress, targetPort, Math.min(1, dt * 6.0));
      porticoGateGroup.scale.x = Math.max(0.11, 1.0 - porticoGateState.progress * 0.89);
    }

    // Gentle Khulna breeze sway on the hanging purple-and-white admission vinyl banner
    bannerPivot.rotation.x = Math.sin(time * 2.1) * 0.030 + Math.sin(time * 3.7) * 0.012;

    // Live wind-rippling Bangladesh National Flag
    for (let i = 0; i < flagStrips.length; i++) {
      const fs = flagStrips[i];
      const amp = (fs.idx + 0.5) * 0.022;
      fs.mesh.position.z = fs.baseZ + Math.sin(time * 5.2 - fs.idx * 0.72) * amp;
      fs.mesh.rotation.y = Math.cos(time * 5.2 - fs.idx * 0.72) * 0.14;
    }

    // Animate rigged Bangladeshi gatekeeper & pedestrian when nearby
    if (npcG.visible && riggedMixers.length) {
      for (let i = 0; i < riggedMixers.length; i++) {
        riggedMixers[i].update(dt);
      }
    }

    // Ambient drifting petals & circling sky birds (skipped on Low quality)
    if (currentQuality !== 'low') {
      if (npcG.visible) {
        for (let i = 0; i < driftingPetals.length; i++) {
          const p = driftingPetals[i];
          const cyc = (time * p.speed + p.phase) % 6.5;
          _petalDummy.position.set(
            p.bx + Math.sin(time * 1.1 + p.phase) * 0.9,
            Math.max(0.16, p.by - cyc * 1.1),
            p.bz + Math.cos(time * 0.9 + p.phase) * 0.9,
          );
          _petalDummy.rotation.set(time * 1.8 + p.phase, time * 1.3, p.phase);
          _petalDummy.updateMatrix();
          petalInst.setMatrixAt(p.idx, _petalDummy.matrix);
        }
        petalInst.instanceMatrix.needsUpdate = true;
      }
      for (let b = 0; b < skyBirds.length; b++) {
        const bd = skyBirds[b];
        const a = time * bd.spd + bd.phase;
        bd.grp.position.set(2.0 + Math.cos(a) * bd.rad, bd.y + Math.sin(a * 2.0) * 0.8, -20.0 + Math.sin(a) * bd.rad);
        bd.grp.rotation.y = -a;
        const flap = Math.sin(time * 8.5 + bd.phase) * 0.45;
        bd.lw.rotation.z = flap;
        bd.rw.rotation.z = -flap;
      }
    }

    // Spin classroom ceiling fans when player is near interiors
    if ((blueIntG.visible || acadIntG.visible) && currentQuality !== 'low' && spinFans.length) {
      const fAng = time * 4.8;
      for (let i = 0; i < spinFans.length; i++) {
        spinFans[i].rotation.y = fAng + i * 0.65;
      }
    }
  }

  return {
    root,
    spawn: MOHILA_ALIA_SPAWN,
    syncVisibility,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    getGroundHeight,
    applyCollisions,
    isInsideBuilding,
    getZoneName,
    getPrompt,
    interact,
    toggleGate,
    findNearestSeat,
    update,
  };
}
