import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, dedupeStaticMaterials, seededRandom } from './scene-utils.js';
import {
  attachDerivedPBRMaps,
  applyRainWetSurfaceShader,
  applyRealisticTerrainShader,
} from './aaa-shaders.js';
import { createSubdividedRectWaterGeometry } from './hyper-water.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';
import { createRealisticCeilingFanKit } from './khulna-town-mosque-arch.js';
import {
  makeBlueWhiteMosqueTileTex,
  makeMosqueFloralFriezeTex,
  makePoliceNoEntrySignTex,
  makeMTOfficeCrimsonSignTex,
  makeArchedMTSignTex,
  makeRealBangladeshiFieldTex,
  makeDustyCompoundRoadTex,
  buildRealSingleStoryPoliceMosque,
  buildPoliceLinesCinemaAtmosphere,
} from './khulna-police-lines-detail.js';

/**
 * DISTRICT POLICE LINES KHULNA & POLICE LINE ROAD (খুলনা জেলা পুলিশ লাইনস্ ও পুলিশ লাইন রোড)
 * MAX-GPU ULTRA-EXTREME 1:1 PHOTOREALISTIC 3D ARCHITECTURE REBUILD
 *
 * Engineered with REAL 2K Photographed Khulna PBR Textures + Sobel Normal/Roughness Maps +
 * World-Space Monsoon Weathering + Rain-Wet Sheen + GPU-Instanced 3D Durba Grass Clumps +
 * 100% ENTERABLE & WALKABLE INTERIORS ACROSS EVERY BUILDING (ZERO parked static vehicles!):
 *
 *  1. Police Line Road (276m N->S: Upper Jessore Rd × Police Line Rd -> South Central Rd):
 *     - Real photographed `khulna_urban_asphalt.webp` + Sobel PBR + micro-asphalt & wet shaders
 *     - Seamless flared T-junction apron, open concrete roadside gutter with wet silt & weeds
 *     - Precast paneled Police Lines boundary wall (`khulna_wall_plaster.webp` + `khulna_aged_plaster_facade.webp`)
 *       with recessed bays, square pillars, beveled caps, dark-rust Y-brackets, barbed wire & diamond wire mesh
 *     - Crisp non-stretched East corner Bengali murals ("SIZER · English & GK Care", "3 Doctors", "ডাঃ আসিফ",
 *       "English Academy Khulna"), real `khulna_street_posters_collage.webp` on poles/walls, 3-story dusty-pink
 *       corner building (`mauve_khulna_stucco.webp` + recessed balconies, chajjas, barred windows, split ACs, PVC pipes,
 *       mumty & water tank), unfinished RCC building with rebars & red iron gate, blue gate, residences, apartments &
 *       Sunshine Coaching / Nargis Memorial Hospital at South Central Rd!
 *  2. Upper Jessore Rd Frontage & Sculpted Openable Gates (`x = 232..350`):
 *     - Real Khulna `boro_maath_hex_paver_albedo.png` + `bump` sidewalk, `boro_maath_drain_grate.png` storm grates,
 *       3D black-and-yellow striped raised curbs.
 *     - Main Gate (`x = 268.0`): Dark-blue "পুলিশ লাইনস্ · খুলনা জেলা →" signboard with BD Police emblem on bolted
 *       white steel posts, WALKABLE concrete Sentry Booth (openable door `[E]`, desk, chair, clipboard, barred windows),
 *       split-stone plinth gate piers with warm pillar lanterns, heavy-duty sculpted 3D openable twin-leaf blue-and-white
 *       vertical-bar iron swing gates (diagonal braces, spear/cap tips, hinge collars, drop-bolt, floor track!).
 *     - Secondary West Gate (`x = 245.5`): Glossy orange-terracotta brick-tiled piers with black granite trim +
 *       sculpted 3D openable twin-leaf teal-blue geometric-diamond iron gate (`[E]`) + roadside sand pile!
 *  3. Grand 2-Story POLICE LINES JAME MOSJID (পুলিশ লাইনস্ জামে মসজিদ — MUSEUM-GRADE 100% WALKABLE 2 FLOORS!):
 *     - Real `cream_porcelain_marble.webp`, `travertine_ledger_stone.webp` & glossy `teal_pool_mosaic.webp` facades
 *     - 18.5m Octagonal Corner Minaret with twin cantilevered Muezzin balconies, Islamic jaali cutouts, Azaan PA horns
 *       & emerald-and-gold spire with brass crescent finial
 *     - Grand Central Ribbed Emerald Dome on 16-window illuminated clerestory drum + 2 Front Veranda Domes + merlon crown
 *     - 5-Bay Curved Pointed-Arch 2-Story East Veranda, wide marble entry steps, shoe-rack alcove & covered Ozu Khana (8 taps!)
 *     - 100% WALKABLE Ground Floor + Internal Marble Switchback Staircase + 2nd-Floor Prayer Hall & Arched Veranda:
 *       1024px Emerald & Gold Saf Carpet, carved Marble & Mosaic Qibla Mihrab, 3-step Teak Mimbar, Imam gooseneck mic,
 *       glowing Bengali Digital Jamaat Time LED Board, 3-Tier Brass & Crystal Chandeliers, Quran Rehals, PA echo speakers & fans!
 *  4. ALL COMPOUND BUILDINGS 100% PHOTO-TEXTURED & WALKABLE:
 *     - Weathered 2-Story Guard/Quarter (`khulna_weathered_concrete.webp`, WALKABLE ground room + openable door!)
 *     - 2-Story Salmon/Peach Reserve Office (`mauve_khulna_stucco.webp`, curved arches, WALKABLE GF + staircase + 2F Commander Office!)
 *     - 3-Story Divisional Police Hospital (`khulna_wall_plaster.webp`, `cream_porcelain_marble.webp`, WALKABLE Reception, Doctor Room, Dispensary & 8-Bed Ward!)
 *     - 2-Story Motorjan (MT) Office (`khulna_split_stone_facade.webp`, WALKABLE MT Dispatch Office + open steel-truss MT bays!)
 *     - Police Canteen (real `canteen_counter.webp`, `khulna_tea_stall_counter.webp`, `khulna_visicooler.webp`, WALKABLE!)
 *     - U-Shaped Heritage Rust-Red Pitched-Roof Barracks & Motor Workshop (ALL 3 WINGS WALKABLE: Workshop + West & East Dormitories!)
 *     - Central Parade Ground: REAL 2K `khulna_durba_grass.webp` + Sobel PBR + terrain shader + 140+ 3D `durba_grass_3d.glb` clumps,
 *       brick perimeter curbing, realistic worn drill tracks, marble-stepped Red Saluting Pavilion with BD Police crest,
 *       twin symmetric animated flags & 4 tall parade floodlight towers!
 *     - Police Line Pond (`পুলিশ লাইন পুকুর`): Animated `hyper-water`, masonry embankments, stepped concrete Ghat & lakeside benches!
 */

export const POLICE_LINE_ROAD_SPAWN = {
  x: 353.6,
  z: -522.4,
  lookX: 352.4,
  lookZ: -468.0,
};

export const POLICE_LINES_GATE_SPAWN = {
  x: 268.0,
  z: -520.4,
  lookX: 268.0,
  lookZ: -488.0,
};

const HQ_COCONUT_PALM_URL = './assets/town_mosque/khulna_coconut_palm_hq.glb';
const PL_SUPARI_PALM_URL = './assets/police_lines/pl_supari_betel_palm.glb';
const PL_MEHGANI_URL = './assets/police_lines/pl_mehgani_mahogany.glb';
const PL_KOROI_RAINTREE_URL = './assets/police_lines/pl_koroi_raintree.glb';
const PL_KANTHAL_URL = './assets/police_lines/pl_kanthal_jackfruit.glb';
const PL_KRISHNACHURA_URL = './assets/police_lines/pl_krishnachura_flame.glb';
const PL_MOSQUE_SHRUB_URL = './assets/police_lines/pl_mosque_courtyard_shrub.glb';
const KHULNA_BOUGAINVILLEA_URL = './assets/commerce_college/khulna_bougainvillea_shrub.glb';
const KHULNA_CAMPUS_BENCH_URL = './assets/commerce_college/khulna_campus_bench.glb';
const KHULNA_KCC_DUSTBIN_URL = './assets/commerce_college/khulna_kcc_dustbin.glb';
const KHULNA_POT_PLANT_URL = './assets/commerce_college/khulna_terracotta_pot_plant.glb';

function detectInitialQuality() {
  try {
    const q = new URLSearchParams(window.location.search).get('quality');
    if (q) return q.toLowerCase();
    const saved = window.localStorage?.getItem?.('taltola_quality');
    if (saved) return saved.toLowerCase();
  } catch { /* ignore */ }
  return 'high';
}

const UPPER_JESSORE_PTS = [
  [222.8, -521.2],
  [241.8, -521.9],
  [258.2, -522.3],
  [272.2, -522.7],
  [279.1, -522.8],
  [298.2, -523.5],
  [309.9, -524.1],
  [325.8, -525.6],
  [353.9, -526.2],
  [437.8, -528.0],
];

export function upperJessoreCenterZ(x) {
  if (x <= UPPER_JESSORE_PTS[0][0]) return UPPER_JESSORE_PTS[0][1];
  for (let i = 0; i < UPPER_JESSORE_PTS.length - 1; i++) {
    const [x0, z0] = UPPER_JESSORE_PTS[i];
    const [x1, z1] = UPPER_JESSORE_PTS[i + 1];
    if (x <= x1) {
      const t = (x - x0) / Math.max(0.001, x1 - x0);
      return z0 + (z1 - z0) * t;
    }
  }
  return UPPER_JESSORE_PTS[UPPER_JESSORE_PTS.length - 1][1];
}

export function policeRoadCenterX(z) {
  const t = THREE.MathUtils.clamp((z - (-526.2)) / ((-250.2) - (-526.2)), 0, 1);
  return 353.9 + (349.5 - 353.9) * t;
}

function applyKhulnaWallWeatheringShader(material) {
  if (!material || material.userData?._plWallWeatherPatched) return material;
  material.userData._plWallWeatherPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}pl-wall-weather-v2`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlWPos;\nvarying vec3 vPlWNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPlWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vPlWNorm = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlWPos;\nvarying vec3 vPlWNorm;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _plVert = 1.0 - abs(vPlWNorm.y);
        float _plMacro = sin(vPlWPos.x * 0.19 + vPlWPos.z * 0.17) * cos(vPlWPos.y * 0.24 - vPlWPos.x * 0.09);
        float _plStreak = sin(vPlWPos.x * 2.1 + vPlWPos.z * 1.9 + sin(vPlWPos.x * 0.45) * 2.0) * 0.5 + 0.5;
        float _plTide = 0.80 + 0.24 * sin(vPlWPos.x * 0.72 + vPlWPos.z * 0.68) + 0.12 * _plStreak;
        float _plDamp = (1.0 - smoothstep(0.10, _plTide, vPlWPos.y)) * _plVert;
        float _plLedge = smoothstep(2.95, 3.35, mod(vPlWPos.y, 3.45)) * _plStreak * _plVert * 0.055;
        float _plTone = 1.0 + _plMacro * 0.045 - _plDamp * (0.18 + 0.08 * _plStreak) - _plLedge;
        diffuseColor.rgb *= clamp(_plTone, 0.72, 1.06);`,
      );
  };
  material.needsUpdate = true;
  return material;
}

function applyKhulnaAsphaltMicroShader(material) {
  if (!material || material.userData?._plAsphaltPatched) return material;
  material.userData._plAsphaltPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}pl-asphalt-micro-v2`;
  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlRdPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlRdPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlRdPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _plR1 = sin(vPlRdPos.x * 0.14 + vPlRdPos.z * 0.11) * cos(vPlRdPos.z * 0.18 - vPlRdPos.x * 0.08);
        float _plR2 = sin(vPlRdPos.x * 1.15 - vPlRdPos.z * 0.92 + _plR1 * 2.4) * 0.5 + 0.5;
        diffuseColor.rgb *= clamp(1.0 + _plR1 * 0.06 + (_plR2 - 0.5) * 0.05, 0.88, 1.12);`,
      );
  };
  material.needsUpdate = true;
  return material;
}

function resolveCircleAABB(pos, r, minX, maxX, minZ, maxZ) {
  const cx = THREE.MathUtils.clamp(pos.x, minX, maxX);
  const cz = THREE.MathUtils.clamp(pos.z, minZ, maxZ);
  const dx = pos.x - cx;
  const dz = pos.z - cz;
  const dSq = dx * dx + dz * dz;
  if (dSq < r * r) {
    if (dSq > 1e-8) {
      const d = Math.sqrt(dSq);
      pos.x += (dx / d) * (r - d);
      pos.z += (dz / d) * (r - d);
    } else {
      const dL = Math.abs(pos.x - minX);
      const dR = Math.abs(maxX - pos.x);
      const dN = Math.abs(pos.z - minZ);
      const dS = Math.abs(maxZ - pos.z);
      const mn = Math.min(dL, dR, dN, dS);
      if (mn === dL) pos.x = minX - r;
      else if (mn === dR) pos.x = maxX + r;
      else if (mn === dN) pos.z = minZ - r;
      else pos.z = maxZ + r;
    }
    return true;
  }
  return false;
}

function resolveCircleSegment(pos, r, ax, az, bx, bz, halfThick = 0.20) {
  const vx = bx - ax, vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 1e-6 ? THREE.MathUtils.clamp(((pos.x - ax) * vx + (pos.z - az) * vz) / l2, 0, 1) : 0;
  const cx = ax + vx * t, cz = az + vz * t;
  const dx = pos.x - cx, dz = pos.z - cz;
  const minD = r + halfThick;
  const dSq = dx * dx + dz * dz;
  if (dSq < minD * minD) {
    const d = Math.sqrt(Math.max(dSq, 1e-8));
    pos.x = cx + (dx / d) * minD;
    pos.z = cz + (dz / d) * minD;
    return true;
  }
  return false;
}

/**
 * Loads a real photographed WebP/PNG/JPG texture and derives Sobel normal & roughness maps
 * lazily (deferred on Low boot so 512 MB VRAM iGPUs never stall or bloat VRAM; flushed
 * immediately when switching to Medium / High / Ultra 4K / Extreme!).
 */
function createPhotoPBRMaterial(texLoader, url, {
  color = 0xffffff,
  roughness = 0.78,
  metalness = 0.04,
  envMapIntensity = 0.48,
  repeat = [1, 1],
  pbrStrength = 2.0,
  normalScale = 0.65,
  weather = false,
  rainWet = false,
  rainTag = 'pl_wet',
  aniso = 16,
} = {}, pbrCtx = null) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity,
  });
  const isBootLow = Boolean(pbrCtx?.getIsLow?.());
  const tex = texLoader.load(url, (loadedTex) => {
    const buildDerived = () => {
      if (mat.userData._plDerivedBuilt) return;
      mat.userData._plDerivedBuilt = true;
      attachDerivedPBRMaps(mat, loadedTex, {
        strength: pbrStrength,
        roughBase: roughness,
        normalScale,
        size: 512,
      });
      if (pbrCtx?.getIsLow?.()) {
        mat.normalMap = null;
        mat.roughnessMap = null;
      } else if (pbrCtx?.getQuality?.() === 'medium') {
        mat.roughnessMap = null;
      }
      mat.needsUpdate = true;
    };
    if (pbrCtx?.getIsLow?.()) {
      pbrCtx.pendingPBRTasks.push(buildDerived);
    } else {
      buildDerived();
    }
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = isBootLow ? 2 : aniso;
  mat.map = tex;
  if (weather) applyKhulnaWallWeatheringShader(mat);
  if (rainWet) applyRainWetSurfaceShader(mat, { darkScale: 0.58, puddleBias: 0.14, maxSpecularWet: 0.76, cacheTag: rainTag });
  pbrCtx?.pbrMats?.push(mat);
  pbrCtx?.registerMat?.(mat);
  return mat;
}

function makeCorrugatedTex(baseHex = '#7c3424', seedVal = 3091) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 16) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0.0, 'rgba(255,255,255,0.24)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.04)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.34)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.14)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 16, S);
  }
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(92,40,18,0.18)' : 'rgba(255,235,210,0.07)';
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 4 + rnd() * 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeWarmTeakWoodTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(7419);
  ctx.fillStyle = '#c88b4e';
  ctx.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 6) {
    const shade = 0.88 + Math.sin(y * 0.14) * 0.08 + (rnd() - 0.5) * 0.08;
    ctx.fillStyle = `rgb(${Math.round(196 * shade)},${Math.round(132 * shade)},${Math.round(74 * shade)})`;
    ctx.fillRect(0, y, S, 6);
  }
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(92,50,18,0.22)' : 'rgba(255,224,178,0.16)';
    ctx.lineWidth = 1.5 + rnd() * 2.5;
    ctx.beginPath();
    const gy = rnd() * S;
    ctx.moveTo(0, gy);
    ctx.bezierCurveTo(S * 0.33, gy + (rnd() - 0.5) * 20, S * 0.66, gy + (rnd() - 0.5) * 20, S, gy);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeOrangeTiledPillarTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4a2a1a';
  ctx.fillRect(0, 0, S, S);
  const rows = 16, cols = 4, rw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * rw + shift, y = r * rh;
      const g = ctx.createLinearGradient(x, y, x + rw, y + rh);
      g.addColorStop(0, (r + col) % 2 === 0 ? '#df7238' : '#c65924');
      g.addColorStop(1, (r + col) % 2 === 0 ? '#b2481a' : '#9c3b14');
      ctx.fillStyle = g;
      ctx.fillRect(x + 3, y + 3, rw - 6, rh - 6);
      ctx.fillStyle = 'rgba(255,240,220,0.22)';
      ctx.fillRect(x + 4, y + 4, rw - 8, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeIslamicJaaliTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f4ee';
  ctx.fillRect(0, 0, S, S);
  const cell = 128;
  for (let gy = 0; gy < S; gy += cell) {
    for (let gx = 0; gx < S; gx += cell) {
      const cx = gx + cell * 0.5, cy = gy + cell * 0.5, r = cell * 0.40;
      ctx.fillStyle = '#18242a';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const rad = i % 2 === 0 ? r : r * 0.52;
        const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e5e0d4';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = '#0f764a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(gx + 4, gy + 4, cell - 8, cell - 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeMosqueSafCarpetTex() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(8221);
  // Rich woven mosque emerald-green carpet base
  ctx.fillStyle = '#0d5e3e';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 14000; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,22,12,0.06)';
    ctx.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  // Rotate -90deg so every Saf row runs N->S and every Mihrab prayer arch points directly WEST (-X = Qibla!)
  ctx.save();
  ctx.translate(0, S);
  ctx.rotate(-Math.PI * 0.5);
  const rows = 4, cols = 4, cw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    // Gold-and-crimson woven Saf alignment border
    ctx.fillStyle = '#d4aa42';
    ctx.fillRect(0, y0, S, 10);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, y0 + 10, S, 6);
    ctx.fillStyle = '#f3d478';
    ctx.fillRect(0, y0 + 16, S, 4);
    for (let col = 0; col < cols; col++) {
      const x0 = col * cw, cx = x0 + cw * 0.5;
      ctx.strokeStyle = 'rgba(240,210,120,0.85)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 14, y0 + 28, cw - 28, rh - 40);
      // Pointed Mihrab prayer niche arch on every prayer mat space pointing West (Qibla!)
      ctx.beginPath();
      ctx.moveTo(x0 + 26, y0 + rh - 20);
      ctx.lineTo(x0 + 26, y0 + 96);
      ctx.quadraticCurveTo(x0 + 28, y0 + 52, cx, y0 + 36);
      ctx.quadraticCurveTo(x0 + cw - 28, y0 + 52, x0 + cw - 26, y0 + 96);
      ctx.lineTo(x0 + cw - 26, y0 + rh - 20);
      ctx.strokeStyle = '#f2ce6e';
      ctx.lineWidth = 5;
      ctx.stroke();
      // Hanging mosque lamp motif inside each arch
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.arc(cx, y0 + 82, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeJamaatBoardTex() {
  const W = 512, H = 640;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d1512';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.fillStyle = '#0f6a40';
  ctx.fillRect(18, 18, W - 36, 92);
  ctx.fillStyle = '#fef08a';
  ctx.textAlign = 'center';
  ctx.font = '900 34px "Noto Sans Bengali", sans-serif';
  ctx.fillText('নামাজের জামাতের সময়সূচী', W * 0.5, 58);
  ctx.font = '700 20px "Noto Sans Bengali", sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('পুলিশ লাইনস্ জামে মসজিদ · খুলনা', W * 0.5, 92);

  const times = [
    ['ফজর (FAJR)', '০৫:১৫'],
    ['যোহর (ZUHR)', '০১:৩০'],
    ['আসর (ASR)', '০৪:৪৫'],
    ['মাগরিব (MAGHRIB)', '০৬:০৫'],
    ['এশা (ISHA)', '০৭:৪৫'],
    ['জুমা (JUMMAH)', '০১:৩০'],
  ];
  times.forEach(([lbl, tm], i) => {
    const y = 165 + i * 76;
    ctx.fillStyle = '#17231e';
    ctx.fillRect(28, y - 28, W - 56, 60);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 26px "Noto Sans Bengali", sans-serif';
    ctx.fillText(lbl, 44, y + 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 34px monospace';
    ctx.fillText(tm, W - 44, y + 10);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePoliceLinesMainSignTex() {
  const W = 1024, H = 560;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#132458');
  bg.addColorStop(0.5, '#193174');
  bg.addColorStop(1, '#10204d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 10;
  ctx.strokeRect(16, 16, W - 32, H - 32);

  const ex = W * 0.5, ey = 102;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ex, ey, 56, 0, Math.PI * 2);
  ctx.fillStyle = '#0c1b42';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#f8fafc';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ex, ey, 42, 0, Math.PI * 2);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(ex, ey - 24);
  ctx.lineTo(ex + 22, ey + 10);
  ctx.lineTo(ex - 22, ey + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(ex, ey + 18, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = 'rgba(241,245,249,0.92)';
  ctx.font = '700 28px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('বাংলাদেশ পুলিশ', ex - 220, 96);
  ctx.fillText('শৃঙ্খলা · নিরাপত্তা · প্রগতি', ex + 240, 96);

  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.font = '900 138px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('পুলিশ লাইনস্', ex, 286, W - 90);
  ctx.shadowBlur = 0;

  const by = 456;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#ef4444';
    ctx.fillRect(54 + i * 24, by - 14, 16, 28);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 62px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('খুলনা জেলা', ex - 40, by);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(675, by - 11, 210, 22);
  ctx.beginPath();
  ctx.moveTo(880, by - 36);
  ctx.lineTo(958, by);
  ctx.lineTo(880, by + 36);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

function makePoliceCornerMuralTex(panel = 'sizer') {
  const W = 1024, H = 448;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(panel === 'sizer' ? 9921 : 9937);

  if (panel === 'sizer') {
    ctx.fillStyle = '#dfba2d';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#a81d1d';
    ctx.fillRect(0, 0, W, 86);
    ctx.fillStyle = '#8c1717';
    ctx.fillRect(0, H - 72, W, 72);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Segoe UI", sans-serif';
    ctx.fillText('Senior Teachers · Special Care', W * 0.5, 44);
    ctx.fillStyle = '#111827';
    ctx.font = '900 184px Impact, "Arial Black", sans-serif';
    ctx.fillText('SIZER', W * 0.5, 208);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '800 54px "Segoe UI", sans-serif';
    ctx.fillText('English & GK Care', W * 0.5, 326);
    ctx.fillStyle = '#fef08a';
    ctx.font = '700 34px "Noto Sans Bengali", sans-serif';
    ctx.fillText('মেডিকেল ও বিশ্ববিদ্যালয় ভর্তি কোচিং · খুলনা', W * 0.5, H - 36);
  } else {
    ctx.fillStyle = '#eae5da';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#c81e1e';
    ctx.fillRect(0, 0, W, 82);
    ctx.fillRect(0, 0, 18, H);
    ctx.fillRect(W - 18, 0, 18, H);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, H - 56, W, 56);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px "Segoe UI", sans-serif';
    ctx.fillText('3 Doctors Medical & Admission Care', W * 0.5, 42);
    ctx.fillStyle = '#1d4ed8';
    ctx.font = '900 76px "Noto Sans Bengali", sans-serif';
    ctx.fillText('ডাঃ আসিফ (DMC)', W * 0.5, 166);
    ctx.fillStyle = '#991b1b';
    ctx.font = '800 52px "Segoe UI", sans-serif';
    ctx.fillText('English Academy Khulna', W * 0.5, 266);
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 40px "Noto Sans Bengali", sans-serif';
    ctx.fillText('HSC · SSC · ডক্টরস স্পেশাল ব্যাচ', W * 0.5, 342);
  }
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(92,86,74,0.30)' : 'rgba(218,214,205,0.40)';
    ctx.beginPath();
    ctx.ellipse(rnd() * W, rnd() * H, 12 + rnd() * 38, 6 + rnd() * 22, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const bot = ctx.createLinearGradient(0, H - 95, 0, H);
  bot.addColorStop(0, 'rgba(32,36,28,0)');
  bot.addColorStop(1, 'rgba(28,32,24,0.56)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, H - 95, W, 95);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

function makeBengaliSignTex({
  title,
  subtitle = '',
  bg = '#1e3a8a',
  fg = '#ffffff',
  accent = '#facc15',
  border = '#ffffff',
  width = 896,
  height = 240,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, width - 16, height - 16);
  ctx.fillStyle = accent;
  ctx.fillRect(20, 20, 12, height - 40);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fg;
  ctx.font = '800 48px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText(title, width * 0.5 + 8, subtitle ? height * 0.39 : height * 0.5, width - 72);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 27px "Manrope", "Noto Sans Bengali", sans-serif';
    ctx.fillText(subtitle, width * 0.5 + 8, height * 0.74, width - 72);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

function makeFlagTex(isPolice = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (!isPolice) {
    ctx.fillStyle = '#006a4e';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#f42a41';
    ctx.beginPath();
    ctx.arc(116, 80, 44, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#132458';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 7;
    ctx.strokeRect(8, 8, 240, 144);
    ctx.beginPath();
    ctx.arc(128, 74, 38, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(128, 48);
    ctx.lineTo(148, 84);
    ctx.lineTo(108, 84);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(128, 128, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMosqueCalligraphyTex() {
  const W = 1024, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#09442c');
  g.addColorStop(0.5, '#0f6a42');
  g.addColorStop(1, '#09442c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  // Subtle geometric diamond corner medallions
  for (const cx of [74, W - 74]) {
    ctx.save();
    ctx.translate(cx, H * 0.5);
    ctx.rotate(Math.PI * 0.25);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(-26, -26, 52, 52);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef08a';
  ctx.font = '800 44px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText('পুলিশ লাইনস্ জামে মসজিদ · খুলনা জেলা', W * 0.5, 102, W - 180);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px "Manrope", "Segoe UI", sans-serif';
  ctx.fillText('KHULNA DISTRICT POLICE LINES JAME MOSJID', W * 0.5, 174, W - 180);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

function buildArchSpan(parent, axis, a0, a1, springY, topY, fixedCoord, depth, mat, { pointed = false, trimMat = null } = {}) {
  const span = a1 - a0;
  const r = span * 0.5;
  const h = topY - springY;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(-r, h);
  shape.lineTo(r, h);
  shape.lineTo(r, 0);
  if (pointed) {
    shape.quadraticCurveTo(r * 0.72, r * 0.88, 0, r * 1.12);
    shape.quadraticCurveTo(-r * 0.72, r * 0.88, -r, 0);
  } else {
    shape.absarc(0, 0, r, 0, Math.PI, false);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 18 });
  geo.translate(0, 0, -depth * 0.5);
  if (axis === 'Z') geo.rotateY(Math.PI * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  if (axis === 'X') mesh.position.set((a0 + a1) * 0.5, springY, fixedCoord);
  else mesh.position.set(fixedCoord, springY, (a0 + a1) * 0.5);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  if (trimMat) {
    const ts = new THREE.Shape();
    if (pointed) {
      const ro = r + 0.11;
      const ri = Math.max(0.05, r - 0.02);
      ts.moveTo(-ro, 0);
      ts.quadraticCurveTo(-ro * 0.72, ro * 0.88, 0, ro * 1.13);
      ts.quadraticCurveTo(ro * 0.72, ro * 0.88, ro, 0);
      ts.lineTo(ri, 0);
      ts.quadraticCurveTo(ri * 0.72, ri * 0.88, 0, ri * 1.11);
      ts.quadraticCurveTo(-ri * 0.72, ri * 0.88, -ri, 0);
    } else {
      ts.absarc(0, 0, r + 0.10, 0, Math.PI, false);
      ts.absarc(0, 0, Math.max(0.05, r - 0.02), Math.PI, 0, true);
    }
    ts.closePath();
    const tGeo = new THREE.ExtrudeGeometry(ts, { depth: depth + 0.08, bevelEnabled: false, curveSegments: 18 });
    tGeo.translate(0, 0, -(depth + 0.08) * 0.5);
    if (axis === 'Z') tGeo.rotateY(Math.PI * 0.5);
    const tMesh = new THREE.Mesh(tGeo, trimMat);
    if (axis === 'X') tMesh.position.set((a0 + a1) * 0.5, springY, fixedCoord);
    else tMesh.position.set(fixedCoord, springY, (a0 + a1) * 0.5);
    parent.add(tMesh);
  }
}

export function buildKhulnaPoliceLines(parent, m, renderer = null, botanicalFoliage = null, waterHub = null) {
  const root = new THREE.Group();
  root.name = 'KhulnaPoliceLinesDistrict';
  parent.add(root);

  const exteriorStatic = new THREE.Group();
  exteriorStatic.name = 'PoliceLines_ExteriorStatic';
  const roadStatic = new THREE.Group();
  roadStatic.name = 'PoliceLines_RoadStatic';
  const ultraDetailG = new THREE.Group();
  ultraDetailG.name = 'PoliceLines_UltraDetail';
  const dynamicG = new THREE.Group();
  dynamicG.name = 'PoliceLines_Dynamic';
  const fanRotorsG = new THREE.Group();
  fanRotorsG.name = 'PoliceLines_InstancedFanRotors';
  root.add(roadStatic, exteriorStatic, ultraDetailG, dynamicG, fanRotorsG);

  const tripoFoliage = createTripoFoliageBatcher(root);
  const texLoader = new THREE.TextureLoader();
  const maxAniso = Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 12);

  let currentQuality = detectInitialQuality();
  let currentIsLow = currentQuality === 'low';
  let currentTier = currentIsLow ? 0 : (currentQuality === 'medium' ? 1 : (currentQuality === 'ultra' ? 3 : (currentQuality === 'extreme' ? 4 : 2)));
  let cachedEnvMap = null;

  const staticColliders = []; // { minX, maxX, minZ, maxZ, minY?, maxY }
  const wallSegments = [];
  const interactiveDoors = [];
  const interiorGroups = [];
  const seats = [];
  const spinFans = [];
  const animatedFlags = [];
  const nightGlowMats = [];
  const pbrMats = [];
  const allManagedMats = [];
  const managedMatSet = new Set();
  const pendingPBRTasks = [];
  const razorCoilPoints = []; // GPU-Instanced concertina razor-wire coil rings (1 draw call for entire perimeter!)
  const roadStudPoints = [];  // GPU-Instanced reflective cat's-eye road studs (1 draw call!)

  const registerMat = (mat) => {
    if (!mat || managedMatSet.has(mat)) return mat;
    managedMatSet.add(mat);
    if (mat.userData._plOrigMetal === undefined) mat.userData._plOrigMetal = mat.metalness ?? 0;
    if (mat.userData._plOrigClearcoat === undefined) mat.userData._plOrigClearcoat = mat.clearcoat ?? 0;
    if (mat.userData._plOrigEnvI === undefined) mat.userData._plOrigEnvI = mat.envMapIntensity ?? 0.5;
    if (mat.map && currentIsLow) mat.map.anisotropy = 2;
    allManagedMats.push(mat);
    return mat;
  };

  const pbrCtx = {
    pbrMats,
    pendingPBRTasks,
    registerMat,
    getIsLow: () => currentIsLow,
    getQuality: () => currentQuality,
  };

  const deferCanvasPBR = (mat, tex, opts) => {
    registerMat(mat);
    pbrMats.push(mat);
    const build = () => {
      if (mat.userData._plDerivedBuilt) return;
      mat.userData._plDerivedBuilt = true;
      attachDerivedPBRMaps(mat, tex, opts);
      if (currentIsLow) {
        mat.normalMap = null;
        mat.roughnessMap = null;
      } else if (currentQuality === 'medium') {
        mat.roughnessMap = null;
      }
      mat.needsUpdate = true;
    };
    if (currentIsLow) pendingPBRTasks.push(build);
    else build();
    return mat;
  };

  const pushCol = (minX, maxX, minZ, maxZ, minY = 0, maxY = 2.6) => {
    staticColliders.push({ minX, maxX, minZ, maxZ, minY, maxY });
  };

  const addSolidBox = (targetG, minX, maxX, minZ, maxZ, minY, maxY, mat, opts = {}) => {
    box(
      targetG,
      [maxX - minX, maxY - minY, maxZ - minZ],
      [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
      mat,
      opts,
    );
    staticColliders.push({ minX, maxX, minZ, maxZ, minY, maxY });
  };

  const addRotBox = (targetG, size, pos, mat, rotY = 0, opts = {}) => {
    const mesh = box(targetG, size, pos, mat, opts);
    if (rotY) mesh.rotation.y = rotY;
    return mesh;
  };

  // =========================================================================
  // 1. 1:1 REAL PHOTOGRAPHED KHULNA PBR MATERIAL LIBRARY (ZERO ZEBRA BANDS!)
  // =========================================================================
  const asphaltMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/town_mosque_asphalt_road.webp', {
    color: 0xaab2ba, roughness: 0.82, metalness: 0.04, envMapIntensity: 0.46,
    pbrStrength: 2.3, normalScale: 0.72, rainWet: true, rainTag: 'pl_real_asphalt', aniso: maxAniso,
  }, pbrCtx);
  applyKhulnaAsphaltMicroShader(asphaltMat);

  const concreteRoadMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/weathered_whitewash.webp', {
    color: 0xc2beb4, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.30,
    pbrStrength: 2.0, normalScale: 0.56, rainWet: true, rainTag: 'pl_real_conc_rd', aniso: maxAniso,
  }, pbrCtx);

  const dustyRoadTex = makeDustyCompoundRoadTex(currentIsLow ? 512 : 1024);
  const dustyRoadMat = deferCanvasPBR(
    new THREE.MeshStandardMaterial({ map: dustyRoadTex, roughness: 0.90, metalness: 0.02, envMapIntensity: 0.24 }),
    dustyRoadTex,
    { strength: 2.2, roughBase: 0.90, normalScale: 0.66, size: 512 },
  );
  if (currentIsLow) {
    pendingPBRTasks.push(() => {
      const hi = makeDustyCompoundRoadTex(1024);
      hi.anisotropy = maxAniso;
      const old = dustyRoadMat.map;
      dustyRoadMat.map = hi;
      dustyRoadMat.needsUpdate = true;
      if (old && old !== hi) old.dispose();
    });
  }

  const realFieldTex = makeRealBangladeshiFieldTex(currentIsLow ? 1024 : 2048);
  const realFieldMat = deferCanvasPBR(
    new THREE.MeshStandardMaterial({ map: realFieldTex, roughness: 0.92, metalness: 0.01, envMapIntensity: 0.22 }),
    realFieldTex,
    { strength: 1.9, roughBase: 0.92, normalScale: 0.52, size: 512 },
  );
  if (currentIsLow) {
    pendingPBRTasks.push(() => {
      const hi = makeRealBangladeshiFieldTex(2048);
      hi.anisotropy = maxAniso;
      const old = realFieldMat.map;
      realFieldMat.map = hi;
      realFieldMat.needsUpdate = true;
      if (old && old !== hi) old.dispose();
    });
  }
  applyRealisticTerrainShader(realFieldMat, { mode: 'grass', bumpAmp: 0.42, cacheTag: 'pl_real_bd_field' });

  const paradeGrassMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_durba_grass.webp', {
    color: 0xc8d4b8, roughness: 0.90, metalness: 0.01, envMapIntensity: 0.22,
    pbrStrength: 2.2, normalScale: 0.68, rainWet: true, rainTag: 'pl_durba_turf', aniso: maxAniso,
  }, pbrCtx);
  applyRealisticTerrainShader(paradeGrassMat, { mode: 'grass', bumpAmp: 0.28, cacheTag: 'pl_durba_terrain' });

  const hexPaverMat = createPhotoPBRMaterial(texLoader, './assets/boro_maath_hex_paver_albedo.png', {
    color: 0xece8e0, roughness: 0.78, metalness: 0.04, envMapIntensity: 0.42,
    pbrStrength: 2.3, normalScale: 0.74, rainWet: true, rainTag: 'pl_hex_paver', aniso: maxAniso,
  }, pbrCtx);

  const forecourtPaverMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/khulna_forecourt_pavers.webp', {
    color: 0xe8e3da, roughness: 0.74, metalness: 0.04, envMapIntensity: 0.44,
    pbrStrength: 2.2, normalScale: 0.66, rainWet: true, rainTag: 'pl_forecourt_paver', aniso: maxAniso,
  }, pbrCtx);

  // Authentic Clean Seamless Light Cool-Grey Boundary Wall & Slate-Grey Pilasters (ZERO khulna_wall_plaster barcode stripes!)
  const wallGrayMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/weathered_whitewash.webp', {
    color: 0xd0d6dc, roughness: 0.82, envMapIntensity: 0.34, pbrStrength: 1.9, normalScale: 0.56, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const wallPanelInsetMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/khulna_concrete.webp', {
    color: 0xb2bac2, roughness: 0.84, envMapIntensity: 0.32, pbrStrength: 2.0, normalScale: 0.60, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const weatheredConcreteMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/weathered_whitewash.webp', {
    color: 0xc6c8c4, roughness: 0.86, envMapIntensity: 0.32, pbrStrength: 2.1, normalScale: 0.64, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const darkPlinthMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/khulna_concrete.webp', {
    color: 0x5c636b, roughness: 0.86, envMapIntensity: 0.28, pbrStrength: 2.1, normalScale: 0.66, aniso: maxAniso,
  }, pbrCtx);

  const roofPatentMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/royal_roof_patent_tiles.webp', {
    color: 0xc6beb2, roughness: 0.84, envMapIntensity: 0.32, pbrStrength: 2.2, normalScale: 0.68, aniso: maxAniso,
  }, pbrCtx);

  // Authentic Warm Terracotta-Peach / Salmon MT & Reserve Office Stucco + Weathered Lower Rose-Pink Return (step_185_shot_1!)
  const salmonBuildingMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/heritage_stucco_weathered.webp', {
    color: 0xe3a281, roughness: 0.80, envMapIntensity: 0.34, pbrStrength: 2.1, normalScale: 0.64, weather: true, aniso: maxAniso,
  }, pbrCtx);
  const mtPinkLowerMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/heritage_stucco_weathered.webp', {
    color: 0xd47488, roughness: 0.82, envMapIntensity: 0.30, pbrStrength: 2.1, normalScale: 0.64, weather: true, aniso: maxAniso,
  }, pbrCtx);
  const hospitalShadedRecessMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/weathered_whitewash.webp', {
    color: 0xc2ccd4, roughness: 0.86, envMapIntensity: 0.24, pbrStrength: 1.9, normalScale: 0.54, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const dustyPinkMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/mauve_khulna_stucco.webp', {
    color: 0xdba09a, roughness: 0.80, envMapIntensity: 0.34, pbrStrength: 2.1, normalScale: 0.64, weather: true, aniso: maxAniso,
  }, pbrCtx);

  // Authentic Warm Pale-Yellow Heritage Barrack Plaster & Maroon Horizontal Band (step_166)
  const paleYellowMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/royal_suite_plaster.webp', {
    color: 0xecdba4, roughness: 0.78, envMapIntensity: 0.36, pbrStrength: 1.9, normalScale: 0.56, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const barrackMaroonMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/heritage_stucco_weathered.webp', {
    color: 0x7b2d30, roughness: 0.74, envMapIntensity: 0.32, pbrStrength: 1.8, normalScale: 0.52, aniso: maxAniso,
  }, pbrCtx);

  // Authentic Warm Ochre-Yellow Police Canteen Plaster (step_104_shot_8)
  const ochreCanteenMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/royal_suite_plaster.webp', {
    color: 0xe6be68, roughness: 0.78, envMapIntensity: 0.36, pbrStrength: 1.9, normalScale: 0.56, weather: true, aniso: maxAniso,
  }, pbrCtx);

  // Iconic Apr 2026 Divisional Police Hospital Sky-Blue & Crisp Off-White + Exposed Red Facing Brick Piers (step_104_shot_4)
  const hospitalSkyBlueMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/heritage_stucco_weathered.webp', {
    color: 0x72b7db, roughness: 0.72, envMapIntensity: 0.42, pbrStrength: 1.8, normalScale: 0.50, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const redFacingBrickMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/red_brick_pillar.webp', {
    color: 0xd9a792, roughness: 0.84, envMapIntensity: 0.34, pbrStrength: 2.5, normalScale: 0.80, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const creamPlasterMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/heritage_stucco_weathered.webp', {
    color: 0xf4f0e8, roughness: 0.74, envMapIntensity: 0.40, pbrStrength: 1.8, normalScale: 0.52, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const oliveAptMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/royal_suite_plaster.webp', {
    color: 0xaab89c, roughness: 0.78, envMapIntensity: 0.34, pbrStrength: 1.9, normalScale: 0.56, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const brickOldMat = createPhotoPBRMaterial(texLoader, './assets/brick-diff.jpg', {
    color: 0xdfcfc4, roughness: 0.86, envMapIntensity: 0.32, pbrStrength: 2.4, normalScale: 0.78, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const exposedGreyBrickMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_exposed_grey_brick.webp', {
    color: 0xd8d6d0, roughness: 0.86, envMapIntensity: 0.32, pbrStrength: 2.3, normalScale: 0.72, weather: true, aniso: maxAniso,
  }, pbrCtx);

  const splitStoneMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_split_stone_facade.webp', {
    color: 0xe2ded6, roughness: 0.76, envMapIntensity: 0.42, pbrStrength: 2.4, normalScale: 0.78, aniso: maxAniso,
  }, pbrCtx);

  // Police Lines Jame Mosjid Exterior & Town-Mosque-Grade Interior Photo PBR Materials!
  const mosqueBlueCheckTex = makeBlueWhiteMosqueTileTex();
  const mosqueBlueCheckMat = deferCanvasPBR(
    new THREE.MeshStandardMaterial({ map: mosqueBlueCheckTex, roughness: 0.24, metalness: 0.08, envMapIntensity: 0.82 }),
    mosqueBlueCheckTex,
    { strength: 1.9, roughBase: 0.24, normalScale: 0.52, size: 512 },
  );
  const mosqueFloralTex = makeMosqueFloralFriezeTex();
  const mosqueFloralFriezeMat = deferCanvasPBR(
    new THREE.MeshStandardMaterial({ map: mosqueFloralTex, roughness: 0.28, metalness: 0.06, envMapIntensity: 0.72 }),
    mosqueFloralTex,
    { strength: 1.5, roughBase: 0.28, normalScale: 0.42, size: 512 },
  );

  const veinedMarbleMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/mosque_marble_pillar_veined.webp', {
    color: 0xfaf7f0, roughness: 0.26, metalness: 0.05, envMapIntensity: 0.76, pbrStrength: 1.5, normalScale: 0.42, aniso: maxAniso,
  }, pbrCtx);

  const terrazzoFloorMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/mosque_mosaic_terrazzo_floor.webp', {
    color: 0xf6f3ec, roughness: 0.28, metalness: 0.05, envMapIntensity: 0.72, pbrStrength: 1.6, normalScale: 0.44, aniso: maxAniso,
  }, pbrCtx);

  const ceilingCofferedMat = createPhotoPBRMaterial(texLoader, './assets/royal_more/textures/hotel_gypsum_ceiling.webp', {
    color: 0xfefcf7, roughness: 0.68, metalness: 0.02, envMapIntensity: 0.40, pbrStrength: 1.7, normalScale: 0.48, aniso: maxAniso,
  }, pbrCtx);
  ceilingCofferedMat.emissive = new THREE.Color(0x4a4338);
  ceilingCofferedMat.emissiveIntensity = 0.40;

  const emperadorMarbleMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/emperador_lobby_marble.webp', {
    color: 0xece5dc, roughness: 0.24, metalness: 0.08, envMapIntensity: 0.82, pbrStrength: 1.5, normalScale: 0.40, aniso: maxAniso,
  }, pbrCtx);

  const walnutWoodMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/walnut_hardwood_planks.webp', {
    color: 0xd6ae8c, roughness: 0.42, metalness: 0.06, envMapIntensity: 0.58, pbrStrength: 1.8, normalScale: 0.52, aniso: maxAniso,
  }, pbrCtx);

  const teakTex = makeWarmTeakWoodTex();
  const teakMimbarMat = deferCanvasPBR(
    new THREE.MeshStandardMaterial({
      map: teakTex,
      roughness: 0.38,
      metalness: 0.06,
      envMapIntensity: 0.68,
      emissive: 0x3a200c,
      emissiveIntensity: 0.18,
    }),
    teakTex,
    { strength: 1.8, roughBase: 0.38, normalScale: 0.48, size: 512 },
  );

  const slateTileMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/pioneer_slate_tiles.webp', {
    color: 0xdfe3e6, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.62, pbrStrength: 1.9, normalScale: 0.54, aniso: maxAniso,
  }, pbrCtx);

  const posterWrapMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_street_posters_collage.webp', {
    color: 0xf4f2ee, roughness: 0.72, envMapIntensity: 0.30, pbrStrength: 1.3, normalScale: 0.35, aniso: maxAniso,
  }, pbrCtx);

  const canteenCounterPhotoMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/canteen_counter.webp', {
    color: 0xffffff, roughness: 0.38, envMapIntensity: 0.52, pbrStrength: 1.2, normalScale: 0.30, aniso: maxAniso,
  }, pbrCtx);

  const teaStallPhotoMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_tea_stall_counter.webp', {
    color: 0xffffff, roughness: 0.42, envMapIntensity: 0.48, pbrStrength: 1.2, normalScale: 0.30, aniso: maxAniso,
  }, pbrCtx);

  const visicoolerPhotoMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_visicooler.webp', {
    color: 0xffffff, roughness: 0.24, metalness: 0.12, envMapIntensity: 0.80, pbrStrength: 1.0, normalScale: 0.25, aniso: maxAniso,
  }, pbrCtx);

  const drainGrateMat = createPhotoPBRMaterial(texLoader, './assets/boro_maath_drain_grate.png', {
    color: 0xe6edf4, roughness: 0.44, metalness: 0.62, envMapIntensity: 0.80, pbrStrength: 2.1, normalScale: 0.72, aniso: maxAniso,
  }, pbrCtx);

  const rustRoofTex = makeCorrugatedTex('#963e28', 3091);
  const rustRoofMat = deferCanvasPBR(
    new THREE.MeshStandardMaterial({ map: rustRoofTex, roughness: 0.52, metalness: 0.42, envMapIntensity: 0.64 }),
    rustRoofTex,
    { strength: 2.3, roughBase: 0.52, normalScale: 0.72, size: 512 },
  );

  const galvRoofTex = makeCorrugatedTex('#b8c2cc', 3097);
  const galvRoofMat = deferCanvasPBR(
    new THREE.MeshStandardMaterial({ map: galvRoofTex, roughness: 0.44, metalness: 0.52, envMapIntensity: 0.74 }),
    galvRoofTex,
    { strength: 2.2, roughBase: 0.44, normalScale: 0.68, size: 512 },
  );

  const orangeTileTex = makeOrangeTiledPillarTex();
  const orangeTileMat = deferCanvasPBR(
    new THREE.MeshStandardMaterial({ map: orangeTileTex, roughness: 0.32, metalness: 0.12, envMapIntensity: 0.74 }),
    orangeTileTex,
    { strength: 2.1, roughBase: 0.32, normalScale: 0.64, size: 512 },
  );

  const prayerCarpetMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/prayer_carpet_saf.webp', {
    color: 0xffffff, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.24, pbrStrength: 1.5, normalScale: 0.44, aniso: maxAniso,
  }, pbrCtx);

  const curbYellowMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.68 }));
  const curbBlackMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.76 }));
  const drainDarkMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x1d2420, roughness: 0.92 }));
  const drainWeedMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x3b692c, roughness: 0.92 }));
  const rustBracketMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x6b281c, roughness: 0.62, metalness: 0.52 }));
  const barbedWireMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x767d87, roughness: 0.42, metalness: 0.78 }));
  const policeBlueGateMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x1a4ca8, roughness: 0.34, metalness: 0.58, envMapIntensity: 0.82 }));
  const policeTealGateMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x195ba8, roughness: 0.36, metalness: 0.56, envMapIntensity: 0.80 }));
  const redGateMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x9f2323, roughness: 0.42, metalness: 0.48 }));
  const whiteSteelMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.36, metalness: 0.38, envMapIntensity: 0.68 }));
  const darkMetalMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.44, metalness: 0.68, envMapIntensity: 0.65 }));
  const acWhiteMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xe7e9ec, roughness: 0.42, metalness: 0.22 }));
  const pvcPipeMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.50, metalness: 0.14 }));
  const tankBlackMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.44, metalness: 0.22 }));
  // Opaque reflective dark architectural window glass (ZERO transparent x-ray depth-sorting through trees!)
  const glassMat = registerMat(new THREE.MeshPhysicalMaterial({
    color: 0x1d3f54,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 0.90,
    envMapIntensity: 1.18,
  }));
  const doorGlassMat = registerMat(new THREE.MeshPhysicalMaterial({
    color: 0x2a5670,
    roughness: 0.10,
    metalness: 0.12,
    clearcoat: 0.88,
    transparent: true,
    opacity: 0.54,
    envMapIntensity: 1.10,
  }));
  const brassGoldMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xe5b742, roughness: 0.22, metalness: 0.86, envMapIntensity: 1.18 }));
  const hospitalTealMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.54, metalness: 0.08 }));
  const daisRedMat = createPhotoPBRMaterial(texLoader, './assets/town_mosque/heritage_stucco_weathered.webp', {
    color: 0xb63d38, roughness: 0.66, envMapIntensity: 0.36, pbrStrength: 1.8, normalScale: 0.52, aniso: maxAniso,
  }, pbrCtx);
  const sandPileMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xc2ab84, roughness: 0.96 }));
  const trunkWhiteMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.84 }));
  const trunkBlueMat = registerMat(new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.72 }));
  const trunkRedMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 }));
  const ceilingWhiteMat = ceilingCofferedMat;
  const chalkLineMat = registerMat(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  const sizerMuralMat = registerMat(new THREE.MeshStandardMaterial({ map: makePoliceCornerMuralTex('sizer'), roughness: 0.76 }));
  const doctorsMuralMat = registerMat(new THREE.MeshStandardMaterial({ map: makePoliceCornerMuralTex('doctors'), roughness: 0.76 }));
  const chromeMat = registerMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.88, envMapIntensity: 1.12 }));
  const jamaatTex = makeJamaatBoardTex();
  const jamaatBoardMat = registerMat(new THREE.MeshStandardMaterial({
    map: jamaatTex,
    emissive: 0xffffff,
    emissiveMap: jamaatTex,
    emissiveIntensity: 0.65,
    roughness: 0.30,
  }));
  const mtCrimsonSignTex = makeMTOfficeCrimsonSignTex();
  const mtCrimsonSignMat = registerMat(new THREE.MeshStandardMaterial({
    map: mtCrimsonSignTex,
    emissive: 0xffffff,
    emissiveMap: mtCrimsonSignTex,
    emissiveIntensity: 0.16,
    roughness: 0.32,
    side: THREE.DoubleSide,
  }));
  const mtArchedSignTex = makeArchedMTSignTex();
  const mtArchedSignMat = registerMat(new THREE.MeshStandardMaterial({
    map: mtArchedSignTex,
    transparent: true,
    alphaTest: 0.35,
    emissive: 0xffffff,
    emissiveMap: mtArchedSignTex,
    emissiveIntensity: 0.14,
    roughness: 0.34,
    side: THREE.DoubleSide,
  }));

  const lampGlowMat = registerMat(new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xffd580,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  }));
  const warmChandelierMat = registerMat(new THREE.MeshStandardMaterial({
    color: 0xfff6d4,
    emissive: 0xffcf70,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  }));
  const indoorTubeMat = registerMat(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffaf0,
    emissiveIntensity: 1.15,
    roughness: 0.18,
  }));
  nightGlowMats.push(lampGlowMat, warmChandelierMat);

  // Shared GPU-Instanced 18-Part Bangladeshi Ceiling Fan Kit (replaces 130 unmerged fan draw calls with 4!)
  const fanKit = createRealisticCeilingFanKit({
    fanWhiteMat: whiteSteelMat,
    chromeMat,
    goldAccentMat: brassGoldMat,
  });
  for (const fm of fanKit.fanMats) registerMat(fm);

  // =========================================================================
  // ARCHITECTURAL DETAILING HELPERS
  // =========================================================================
  function addDetailedWindow(targetG, axis, x, y, z, w, h, { withChajja = true, withGrille = true, faceSign = -1 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (axis === 'Z') g.rotation.y = faceSign < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    else if (faceSign < 0) g.rotation.y = Math.PI;
    box(g, [w + 0.12, h + 0.12, 0.12], [0, 0, 0.02], creamPlasterMat);
    // Opaque deep interior tint backing behind reflective glass so wall bands never bleed through semi-transparent glass!
    box(g, [w - 0.02, h - 0.02, 0.025], [0, 0, 0.04], darkMetalMat, { castShadow: false });
    box(g, [w, h, 0.05], [0, 0, 0.065], glassMat);
    box(g, [0.045, h, 0.10], [0, 0, 0.06], whiteSteelMat);
    box(g, [w, 0.045, 0.10], [0, 0.12, 0.06], whiteSteelMat);
    if (withGrille) {
      for (let gx = -w * 0.35; gx <= w * 0.35; gx += w * 0.23) {
        box(g, [0.018, h - 0.06, 0.02], [gx, 0, 0.10], darkMetalMat);
      }
      for (let gy = -h * 0.30; gy <= h * 0.30; gy += h * 0.30) {
        box(g, [w - 0.06, 0.018, 0.02], [0, gy, 0.10], darkMetalMat);
      }
    }
    if (withChajja) {
      box(g, [w + 0.34, 0.10, 0.56], [0, h * 0.5 + 0.10, 0.24], weatheredConcreteMat);
      box(g, [0.08, 0.24, 0.42], [-w * 0.5 - 0.08, h * 0.5 - 0.04, 0.18], weatheredConcreteMat);
      box(g, [0.08, 0.24, 0.42], [w * 0.5 + 0.08, h * 0.5 - 0.04, 0.18], weatheredConcreteMat);
    }
    box(g, [w + 0.18, 0.09, 0.22], [0, -h * 0.5 - 0.06, 0.10], creamPlasterMat);
    targetG.add(g);
  }

  function addSplitAC(targetG, x, y, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    box(g, [0.82, 0.56, 0.32], [0, 0, 0], acWhiteMat);
    cylinder(g, 0.20, 0.20, 0.05, [-0.14, 0, 0.16], darkMetalMat, 12);
    box(g, [0.04, 0.04, 0.38], [-0.30, -0.30, -0.02], darkMetalMat);
    box(g, [0.04, 0.04, 0.38], [0.30, -0.30, -0.02], darkMetalMat);
    targetG.add(g);
  }

  function addRoofTankAndMumty(targetG, x0, x1, z0, z1, roofY, wallMat) {
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    box(targetG, [3.2, 2.45, 3.6], [cx + (x1 - x0) * 0.18, roofY + 1.22, cz], wallMat);
    box(targetG, [3.5, 0.18, 3.9], [cx + (x1 - x0) * 0.18, roofY + 2.50, cz], creamPlasterMat);
    cylinder(targetG, 0.68, 0.72, 1.32, [cx + (x1 - x0) * 0.18, roofY + 3.24, cz], tankBlackMat, 12);
    cylinder(targetG, 0.24, 0.24, 0.16, [cx + (x1 - x0) * 0.18, roofY + 3.96, cz], tankBlackMat, 8);
  }

  function addSign(targetG, opts, pos, rotY, w, h, frame = true) {
    const tex = makeBengaliSignTex(opts);
    const mat = registerMat(new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.16,
      roughness: 0.34,
      side: THREE.DoubleSide,
    }));
    if (frame) {
      addRotBox(exteriorStatic, [w + 0.08, h + 0.08, 0.07], pos, darkMetalMat, rotY, { castShadow: false });
    }
    const face = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09), mat);
    face.position.set(pos[0], pos[1], pos[2]);
    face.rotation.y = rotY;
    targetG.add(face);
    return face;
  }

  function addCeilingFan(pos, staticParent = exteriorStatic) {
    fanKit.createFanAssembly(staticParent, null, spinFans, pos[0], pos[1], pos[2], 0.40);
  }

  function addMosqueChandelier(targetG, pos, tiers = 2) {
    const [x, y, z] = pos;
    const totalStem = 0.72 + (tiers - 1) * 0.36;
    cylinder(targetG, 0.024, 0.024, totalStem, [x, y - totalStem * 0.5, z], brassGoldMat, 8);
    const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), brassGoldMat);
    finialOrb.position.set(x, y - totalStem - 0.06, z);
    targetG.add(finialOrb);
    for (let t = 0; t < tiers; t++) {
      const r = 0.62 - t * 0.22;
      const ty = y - 0.72 - t * 0.34;
      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), brassGoldMat);
      hub.position.set(x, ty, z);
      targetG.add(hub);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.032, 8, 18), brassGoldMat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(x, ty, z);
      targetG.add(ring);
      const count = 8 - t * 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
        // Brass spoke cleanly connecting central hub to every chandelier ring lamp!
        rodBetween(targetG, [x, ty, z], [bx, ty, bz], 0.012, brassGoldMat, 5);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), warmChandelierMat);
        globe.position.set(bx, ty + 0.08, bz);
        targetG.add(globe);
      }
    }
  }

  function addHingedDoor({
    x, y, z, width, height, axis = 'Z', swingSign = 1, mat = walnutWoodMat, label = 'Door', startOpen = true, minY = 0,
  }) {
    const absW = Math.abs(width);
    const wSign = width >= 0 ? 1 : -1;
    const handleOff = wSign * Math.max(0.14, absW - 0.14);
    const piv = new THREE.Group();
    piv.position.set(x, y, z);
    const g = new THREE.Group();
    if (axis === 'Z') {
      box(g, [0.075, height, absW], [0, height * 0.5, width * 0.5], mat);
      box(g, [0.10, 0.22, 0.04], [0, 1.05, handleOff], brassGoldMat);
    } else {
      box(g, [absW, height, 0.075], [width * 0.5, height * 0.5, 0], mat);
      box(g, [0.04, 0.22, 0.10], [handleOff, 1.05, 0], brassGoldMat);
    }
    mergeStaticMeshes(g);
    piv.add(g);
    const openAngle = swingSign * Math.PI * 0.48;
    if (startOpen) piv.rotation.y = openAngle;
    dynamicG.add(piv);
    const cx = axis === 'X' ? x + width * 0.5 : x;
    const cz = axis === 'Z' ? z + width * 0.5 : z;
    interactiveDoors.push({
      kind: 'door',
      label,
      pivot: piv,
      x: cx,
      z: cz,
      open: startOpen,
      angle: startOpen ? openAngle : 0,
      openAngle,
      collider: axis === 'Z'
        ? { minX: x - 0.18, maxX: x + 0.18, minZ: Math.min(z, z + width), maxZ: Math.max(z, z + width), minY, maxY: minY + height + 0.3 }
        : { minX: Math.min(x, x + width), maxX: Math.max(x, x + width), minZ: z - 0.18, maxZ: z + 0.18, minY, maxY: minY + height + 0.3 },
    });
    return piv;
  }

  function addDoubleHingedDoorZ({
    x, y, zCenter, totalWidth, height, mat = walnutWoodMat, label = 'Double Door', startOpen = true, minY = 0,
  }) {
    const leafW = totalWidth * 0.5 - 0.02;
    const makeLeaf = (hingeZ, dir) => {
      const piv = new THREE.Group();
      piv.position.set(x, y, hingeZ);
      const g = new THREE.Group();
      box(g, [0.08, height, leafW], [0, height * 0.5, dir * leafW * 0.5], mat);
      // Raised carved molding frames + brass push-bars on both sides
      box(g, [0.10, 0.85, leafW - 0.24], [0, height * 0.68, dir * leafW * 0.5], brassGoldMat);
      box(g, [0.11, 0.74, leafW - 0.34], [0, height * 0.68, dir * leafW * 0.5], mat);
      box(g, [0.12, 0.36, 0.045], [0, 1.12, dir * (leafW - 0.14)], brassGoldMat);
      mergeStaticMeshes(g);
      piv.add(g);
      dynamicG.add(piv);
      return piv;
    };
    const openAngle = Math.PI * 0.48;
    const northPivot = makeLeaf(zCenter - totalWidth * 0.5, 1);
    const southPivot = makeLeaf(zCenter + totalWidth * 0.5, -1);
    if (startOpen) {
      northPivot.rotation.y = -openAngle;
      southPivot.rotation.y = openAngle;
    }
    interactiveDoors.push({
      kind: 'double_gate',
      label,
      leftPivot: northPivot,
      rightPivot: southPivot,
      x,
      z: zCenter,
      open: startOpen,
      angle: startOpen ? 1 : 0,
      openAngle,
      collider: {
        minX: x - 0.20,
        maxX: x + 0.20,
        minZ: zCenter - totalWidth * 0.5,
        maxZ: zCenter + totalWidth * 0.5,
        minY,
        maxY: minY + height + 0.3,
      },
    });
  }

  function addPaneledWallRun(ax, az, bx, bz, {
    height = 2.42,
    barbedWire = true,
    pillarSpacing = 3.5,
    registerCollider = true,
  } = {}) {
    const dx = bx - ax, dz = bz - az;
    const totalLen = Math.hypot(dx, dz);
    if (totalLen < 0.4) return;
    const yaw = Math.atan2(dx, dz);
    const nx = -dz / totalLen, nz = dx / totalLen;
    const bays = Math.max(1, Math.round(totalLen / pillarSpacing));
    const step = totalLen / bays;
    const midX = (ax + bx) * 0.5, midZ = (az + bz) * 0.5;

    addRotBox(exteriorStatic, [0.24, height, totalLen], [midX, height * 0.5, midZ], wallGrayMat, yaw, { uvScale: 3.0 });
    addRotBox(exteriorStatic, [0.36, 0.12, totalLen + 0.10], [midX, height + 0.06, midZ], wallGrayMat, yaw);
    addRotBox(exteriorStatic, [0.34, 0.30, totalLen + 0.04], [midX, 0.15, midZ], weatheredConcreteMat, yaw, { uvScale: 2.5 });

    for (let i = 0; i <= bays; i++) {
      const t = i / bays;
      const px = ax + dx * t, pz = az + dz * t;
      addRotBox(exteriorStatic, [0.40, height + 0.14, 0.36], [px, (height + 0.14) * 0.5, pz], wallGrayMat, yaw);
      addRotBox(exteriorStatic, [0.46, 0.10, 0.42], [px, height + 0.18, pz], wallPanelInsetMat, yaw);

      if (barbedWire) {
        rodBetween(exteriorStatic, [px, height + 0.14, pz], [px, height + 0.56, pz], 0.022, rustBracketMat, 6);
        rodBetween(exteriorStatic, [px, height + 0.52, pz], [px + nx * 0.24, height + 0.94, pz + nz * 0.24], 0.020, rustBracketMat, 6);
        rodBetween(exteriorStatic, [px, height + 0.52, pz], [px - nx * 0.20, height + 0.94, pz - nz * 0.20], 0.020, rustBracketMat, 6);
      }

      if (i < bays) {
        const bx0 = px + (dx / bays) * 0.5, bz0 = pz + (dz / bays) * 0.5;
        addRotBox(exteriorStatic, [0.31, 0.11, step - 0.40], [bx0, height - 0.22, bz0], wallPanelInsetMat, yaw);
        addRotBox(exteriorStatic, [0.31, 0.11, step - 0.40], [bx0, 0.46, bz0], wallPanelInsetMat, yaw);
        if (barbedWire) {
          rodBetween(
            exteriorStatic,
            [px + nx * 0.04, height + 0.28, pz + nz * 0.04],
            [px + dx / bays + nx * 0.22, height + 0.88, pz + dz / bays + nz * 0.22],
            0.007,
            barbedWireMat,
            4,
          );
        }
      }
    }

    if (barbedWire) {
      const wireLevels = [
        [0.0, height + 0.36], [0.10, height + 0.58], [0.18, height + 0.75],
        [0.24, height + 0.92], [-0.14, height + 0.75], [-0.20, height + 0.92],
      ];
      for (const [offN, wy] of wireLevels) {
        rodBetween(exteriorStatic, [ax + nx * offN, wy, az + nz * offN], [bx + nx * offN, wy, bz + nz * offN], 0.009, barbedWireMat, 5);
      }
      // Queue coiled concertina razor-wire loops along the barbed-wire crest (rendered in 1 single GPU InstancedMesh!)
      const coilCount = Math.max(2, Math.floor(totalLen / 0.85));
      for (let c = 0; c < coilCount; c++) {
        const ct = (c + 0.5) / coilCount;
        razorCoilPoints.push({
          x: ax + dx * ct + nx * 0.04,
          y: height + 0.72,
          z: az + dz * ct + nz * 0.04,
          yaw: yaw + (c % 2 === 0 ? 0.32 : -0.32),
        });
      }
    }
    if (registerCollider) wallSegments.push([ax, az, bx, bz, 0.24, height + 0.4]);
  }

  function addUtilityPoleWithPosters(x, z, streetDirX = 1, streetDirZ = 0, withBanner = false, { withTransformer = false, withOFC = true } = {}) {
    cylinder(exteriorStatic, 0.14, 0.20, 8.8, [x, 4.4, z], weatheredConcreteMat, 8);
    cylinder(exteriorStatic, 0.185, 0.195, 2.2, [x, 2.15, z], posterWrapMat, 10);
    const yaw = Math.atan2(streetDirX, streetDirZ);
    addRotBox(exteriorStatic, [1.55, 0.10, 0.10], [x, 8.15, z], darkMetalMat, yaw + Math.PI * 0.5);
    addRotBox(exteriorStatic, [1.35, 0.08, 0.08], [x, 7.62, z], darkMetalMat, yaw + Math.PI * 0.5);
    for (const off of [-0.62, 0, 0.62]) {
      cylinder(exteriorStatic, 0.04, 0.05, 0.16, [x + Math.cos(yaw) * off, 8.28, z - Math.sin(yaw) * off], rustBracketMat, 6);
    }
    const lx = x + streetDirX * 1.45, lz = z + streetDirZ * 1.45;
    rodBetween(exteriorStatic, [x, 7.15, z], [x + streetDirX * 0.75, 7.55, z + streetDirZ * 0.75], 0.035, darkMetalMat, 6);
    rodBetween(exteriorStatic, [x + streetDirX * 0.75, 7.55, z + streetDirZ * 0.75], [lx, 7.62, lz], 0.030, darkMetalMat, 6);
    box(exteriorStatic, [0.42, 0.09, 0.24], [lx, 7.58, lz], darkMetalMat);
    box(exteriorStatic, [0.32, 0.05, 0.18], [lx, 7.52, lz], lampGlowMat, { castShadow: false });

    // Iconic Bangladeshi Coiled Black Fiber-Optic Cable Slack Loop (OFC Ring) hanging on pole!
    if (withOFC) {
      const ofcCoil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.036, 6, 14), curbBlackMat);
      ofcCoil.position.set(x + streetDirX * 0.26, 5.75, z + streetDirZ * 0.26);
      ofcCoil.rotation.y = yaw + Math.PI * 0.5;
      ofcCoil.castShadow = false;
      exteriorStatic.add(ofcCoil);
      box(exteriorStatic, [0.22, 0.30, 0.14], [x - streetDirX * 0.22, 5.55, z - streetDirZ * 0.22], darkMetalMat, { castShadow: false });
    }
    // Authentic PDB Cylindrical Grey Distribution Transformer with Ceramic Bushings & Danger Plate!
    if (withTransformer) {
      const tx = x - streetDirX * 0.58, tz = z - streetDirZ * 0.58;
      box(exteriorStatic, [0.92, 0.10, 0.85], [tx, 5.85, tz], darkMetalMat);
      cylinder(exteriorStatic, 0.34, 0.34, 1.05, [tx, 6.42, tz], wallPanelInsetMat, 12);
      cylinder(exteriorStatic, 0.38, 0.38, 0.08, [tx, 6.96, tz], darkMetalMat, 12);
      for (const bo of [-0.16, 0, 0.16]) {
        cylinder(exteriorStatic, 0.035, 0.048, 0.24, [tx + bo, 7.12, tz], rustBracketMat, 6);
      }
      box(exteriorStatic, [0.26, 0.22, 0.04], [x + streetDirX * 0.20, 3.10, z + streetDirZ * 0.20], curbYellowMat, { castShadow: false });
    }

    if (withBanner) {
      addSign(dynamicG, {
        title: 'MCSK', subtitle: 'খুলনা কোচিং', bg: '#facc15', fg: '#1e3a8a', accent: '#dc2626', border: '#1e3a8a', width: 256, height: 384,
      }, [x + streetDirX * 0.24, 4.55, z + streetDirZ * 0.24], yaw, 0.62, 1.05, true);
    }
    staticColliders.push({ minX: x - 0.22, maxX: x + 0.22, minZ: z - 0.22, maxZ: z + 0.22, maxY: 8.8 });
    return [x, 8.15, z];
  }

  function addSpeedBreaker(x, z, width, rotY = 0) {
    const segs = 7;
    const sw = width / segs;
    const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
    for (let i = 0; i < segs; i++) {
      const off = (i - (segs - 1) * 0.5) * sw;
      addRotBox(
        roadStatic,
        [sw + 0.01, 0.085, 0.56],
        [x + off * cosY, 0.046, z - off * sinY],
        i % 2 === 0 ? curbYellowMat : curbBlackMat,
        rotY,
        { castShadow: false },
      );
    }
    roadStudPoints.push(
      { x: x - width * 0.32 * cosY, y: 0.04, z: z + 0.42 },
      { x: x + width * 0.32 * cosY, y: 0.04, z: z + 0.42 },
    );
  }

  function addStormGrate(x, y, z, w = 1.06, d = 0.66) {
    box(roadStatic, [w + 0.16, 0.036, d + 0.16], [x, y, z], concreteRoadMat, { castShadow: false });
    box(roadStatic, [w, 0.024, d], [x, y + 0.012, z], drainDarkMat, { castShadow: false });
    const bars = 7;
    for (let i = 0; i < bars; i++) {
      const bx = x - w * 0.42 + (i / (bars - 1)) * (w * 0.84);
      box(roadStatic, [0.042, 0.028, d - 0.06], [bx, y + 0.018, z], chromeMat, { castShadow: false });
    }
    box(roadStatic, [w - 0.04, 0.026, 0.045], [x, y + 0.018, z], chromeMat, { castShadow: false });
  }

  function addRoofDishAntenna(targetG, x, y, z, rotY = -0.7) {
    cylinder(targetG, 0.025, 0.035, 0.85, [x, y + 0.42, z], darkMetalMat, 6);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.14, 0.16, 12), whiteSteelMat);
    dish.position.set(x, y + 0.92, z);
    dish.rotation.x = 0.72;
    dish.rotation.y = rotY;
    dish.castShadow = false;
    targetG.add(dish);
  }

  function addWireSpan(pA, pB, strands = 3) {
    // 4-segment parabolic catenary overhead power cables (authentic Bangladesh street drape!)
    const segs = 4;
    for (let s = 0; s < strands; s++) {
      const yOff = -s * 0.26;
      const sag = 0.56 + s * 0.16;
      let prev = [pA[0], pA[1] + yOff, pA[2]];
      for (let k = 1; k <= segs; k++) {
        const t = k / segs;
        const drop = 4 * t * (1 - t) * sag;
        const curr = [
          pA[0] + (pB[0] - pA[0]) * t,
          pA[1] + (pB[1] - pA[1]) * t + yOff - drop,
          pA[2] + (pB[2] - pA[2]) * t,
        ];
        rodBetween(exteriorStatic, prev, curr, 0.014, darkMetalMat, 4);
        prev = curr;
      }
    }
  }

  // =========================================================================
  // 2. POLICE LINE ROAD (276m N->S, REAL PHOTO ASPHALT, ZERO VEHICLES!)
  // =========================================================================
  {
    const zStart = -523.8, zEnd = -252.5, roadLen = zEnd - zStart;
    const segCount = 28, segL = roadLen / segCount;
    const roadYaw = Math.atan2(policeRoadCenterX(zEnd) - policeRoadCenterX(zStart), roadLen);

    // Seamless flared asphalt T-junction apron into Upper Jessore Rd
    box(roadStatic, [9.4, 0.052, 4.4], [353.8, 0.004, -522.4], asphaltMat, { castShadow: false, uvScale: 5.0 });

    for (let i = 0; i < segCount; i++) {
      const za = zStart + i * segL, zm = za + segL * 0.5;
      const cx = policeRoadCenterX(zm);
      addRotBox(roadStatic, [5.4, 0.052, segL + 0.18], [cx, 0.002, zm], asphaltMat, roadYaw, { castShadow: false, uvScale: 5.0 });

      if (zm > -520.2 && zm < -254.0) {
        addRotBox(roadStatic, [0.68, 0.04, segL + 0.12], [cx - 3.12, -0.02, zm], drainDarkMat, roadYaw, { castShadow: false });
        addRotBox(roadStatic, [0.16, 0.16, segL + 0.12], [cx - 2.74, 0.06, zm], weatheredConcreteMat, roadYaw, { castShadow: false });
        addRotBox(roadStatic, [0.22, 0.18, segL + 0.12], [cx - 3.54, 0.07, zm], weatheredConcreteMat, roadYaw, { castShadow: false });
        // Dusty sand/gravel street shoulder edges & precast curb joints (real Khulna lane character!)
        addRotBox(roadStatic, [0.36, 0.024, segL + 0.10], [cx + 2.52, 0.026, zm], sandPileMat, roadYaw, { castShadow: false });
        if (i % 3 === 0) box(roadStatic, [0.18, 0.10, 0.85], [cx - 3.45, 0.12, zm], drainWeedMat, { castShadow: false });
        addRotBox(roadStatic, [0.26, 0.14, segL + 0.12], [cx + 2.80, 0.05, zm], weatheredConcreteMat, roadYaw, { castShadow: false });
        // Cast-iron WASA circular road manhole covers every ~38m
        if (i % 4 === 1) {
          cylinder(roadStatic, 0.36, 0.38, 0.032, [cx + 0.45, 0.024, zm], drainGrateMat, 12);
        }
        // PVC rainwater drain outfall pipes from East residences into street gutter
        if (i % 2 === 1) {
          const pOut = cylinder(roadStatic, 0.042, 0.042, 0.55, [cx + 2.72, 0.10, zm + 1.4], pvcPipeMat, 6);
          pOut.rotation.z = Math.PI * 0.5;
          pOut.castShadow = false;
        }
      }
    }
    // Concrete culverts & sculpted 3D steel drain grates bridging the West gutter at gates + 3 Striped Speed Breakers!
    for (const bz of [-495.0, -455.0, -432.0, -385.0, -342.0, -310.0, -274.0]) {
      const cx = policeRoadCenterX(bz);
      addRotBox(roadStatic, [0.92, 0.10, 2.8], [cx - 3.16, 0.11, bz], concreteRoadMat, roadYaw, { castShadow: false });
      addStormGrate(cx - 3.14, 0.162, bz + 1.55, 0.72, 0.64);
    }
    addSpeedBreaker(policeRoadCenterX(-514.5), -514.5, 5.1, roadYaw);
    addSpeedBreaker(policeRoadCenterX(-432.0), -432.0, 5.1, roadYaw);
    addSpeedBreaker(policeRoadCenterX(-282.0), -282.0, 5.1, roadYaw);

    // Official KCC Blue-and-White "পুলিশ লাইন রোড" Street Signpost right at Upper Jessore Rd × Police Line Rd corner!
    {
      const sx = policeRoadCenterX(-520.2) + 3.65, sz = -521.4;
      cylinder(exteriorStatic, 0.04, 0.048, 3.25, [sx, 1.62, sz], whiteSteelMat, 8);
      cylinder(exteriorStatic, 0.14, 0.18, 0.24, [sx, 0.14, sz], weatheredConcreteMat, 8);
      addSign(dynamicG, {
        title: 'পুলিশ লাইন রোড ↓', subtitle: 'POLICE LINE ROAD · KCC WARD 22', bg: '#1e40af', fg: '#ffffff', accent: '#facc15', border: '#ffffff', width: 512, height: 180,
      }, [sx, 2.95, sz], Math.PI, 1.55, 0.52, true);
    }

    // West Boundary Wall along Police Line Road (with East Service Gate at z = -432!)
    const wxN = policeRoadCenterX(-519.3) - 3.92;
    const wxGateN = policeRoadCenterX(-434.2) - 3.92;
    const wxGateS = policeRoadCenterX(-429.8) - 3.92;
    const wxS = policeRoadCenterX(-345.0) - 3.92;
    addPaneledWallRun(wxN, -519.3, wxGateN, -434.2, { height: 2.42, barbedWire: true, pillarSpacing: 3.5 });
    addPaneledWallRun(wxGateS, -429.8, wxS, -345.0, { height: 2.42, barbedWire: true, pillarSpacing: 3.5 });
    // Sculpted Openable East Service Iron Gate on Police Line Road (`z = -432`)!
    const egX = policeRoadCenterX(-432.0) - 3.92;
    addSolidBox(exteriorStatic, egX - 0.32, egX + 0.32, -434.5, -433.9, 0, 2.82, wallGrayMat);
    addSolidBox(exteriorStatic, egX - 0.32, egX + 0.32, -430.1, -429.5, 0, 2.82, wallGrayMat);
    addHingedDoor({
      x: egX, y: 0.08, z: -433.85, width: 3.70, height: 2.28, axis: 'Z', swingSign: -1,
      mat: policeBlueGateMat, label: 'Police Line Road East Service Gate', startOpen: false,
    });

    // South of compound wall: 5 Police Line Rd + Pioneer Girls High School
    const wxP1 = policeRoadCenterX(-316.0) - 3.92;
    const wxP2 = policeRoadCenterX(-256.5) - 3.92;
    addPaneledWallRun(wxS, -345.0, wxP1, -316.0, { height: 2.15, barbedWire: false, pillarSpacing: 4.0 });
    addSolidBox(exteriorStatic, wxS - 11.0, wxS - 1.2, -343.0, -329.0, 0, 6.2, brickOldMat, { uvScale: 2.5 });
    box(exteriorStatic, [10.4, 0.24, 14.4], [wxS - 6.1, 6.32, -336.0], rustRoofMat);
    for (const wz of [-338.5, -333.5]) {
      addDetailedWindow(exteriorStatic, 'Z', wxS - 1.18, 2.0, wz, 1.5, 1.35, { faceSign: 1 });
      addDetailedWindow(exteriorStatic, 'Z', wxS - 1.18, 4.8, wz, 1.5, 1.35, { faceSign: 1 });
    }
    addSign(dynamicG, { title: 'ডাঃ আসিফ · SIZER', subtitle: '৫ পুলিশ লাইন রোড · খুলনা', bg: '#facc15', fg: '#991b1b', accent: '#1e3a8a', border: '#991b1b' }, [wxS + 0.16, 1.35, -334.0], Math.PI * 0.5, 3.2, 1.25, false);

    addPaneledWallRun(wxP1, -316.0, wxP2, -256.5, { height: 2.05, barbedWire: false, pillarSpacing: 4.2 });
    box(roadStatic, [38.0, 0.06, 54.0], [wxP2 - 20.5, 0.01, -286.0], paradeGrassMat, { castShadow: false, uvScale: 6.0 });
    addSign(dynamicG, { title: 'পাইওনিয়ার গার্লস হাই স্কুল', subtitle: 'PIONEER GIRLS HIGH SCHOOL · POLICE LINE RD', bg: '#0f3d2e', fg: '#ffffff', accent: '#fde047', border: '#ffffff' }, [wxP2 + 0.18, 1.48, -264.0], Math.PI * 0.5, 4.6, 1.15, true);

    // East Side Corner SIZER / Dr. Asif Mural Wall + 3-Story Dusty-Pink Building
    const ex0 = policeRoadCenterX(-519.5) + 3.05;
    const cornerBasePts = [[ex0 + 6.4, -521.4], [ex0 + 2.4, -521.0], [ex0 + 0.7, -519.6], [ex0 + 0.0, -516.8], [ex0 - 0.1, -511.2]];
    for (let i = 0; i < cornerBasePts.length - 1; i++) {
      const [ax, az] = cornerBasePts[i], [bx, bz] = cornerBasePts[i + 1];
      const l = Math.hypot(bx - ax, bz - az), yw = Math.atan2(bx - ax, bz - az);
      addRotBox(exteriorStatic, [0.28, 2.22, l + 0.06], [(ax + bx) * 0.5, 1.11, (az + bz) * 0.5], creamPlasterMat, yw, { uvScale: 2.4 });
      addRotBox(exteriorStatic, [0.36, 0.14, l + 0.10], [(ax + bx) * 0.5, 2.26, (az + bz) * 0.5], weatheredConcreteMat, yw);
      wallSegments.push([ax, az, bx, bz, 0.24, 2.3]);
    }
    const addFlushMural = (x, z, rotY, width, height, mat) => {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
      plane.position.set(x, 1.10, z);
      plane.rotation.y = rotY;
      plane.receiveShadow = true;
      dynamicG.add(plane);
    };
    addFlushMural(ex0 + 1.38, -520.44, -Math.PI * 0.74, 2.25, 2.10, sizerMuralMat);
    addFlushMural(ex0 + 0.18, -518.25, -Math.PI * 0.58, 2.75, 2.10, sizerMuralMat);
    addFlushMural(ex0 - 0.21, -514.05, -Math.PI * 0.5, 5.25, 2.10, doctorsMuralMat);
    addPaneledWallRun(ex0 - 0.1, -511.2, ex0 - 0.15, -501.0, { height: 2.22, barbedWire: false, pillarSpacing: 3.4 });

    {
      const bx0 = ex0 + 1.85, bx1 = ex0 + 19.2, bz0 = -518.2, bz1 = -501.2;
      const bcx = (bx0 + bx1) * 0.5, bcz = (bz0 + bz1) * 0.5;
      addSolidBox(exteriorStatic, bx0, bx1, bz0, bz1, 0, 10.6, dustyPinkMat, { uvScale: 3.0 });
      for (let fl = 0; fl < 3; fl++) {
        const floorY = fl * 3.40;
        box(exteriorStatic, [1.22, 0.18, 16.4], [bx0 - 0.56, floorY + 2.52, bcz], weatheredConcreteMat);
        if (fl >= 1) {
          box(exteriorStatic, [0.14, 0.92, 16.0], [bx0 - 1.08, floorY + 0.46, bcz], dustyPinkMat);
          box(exteriorStatic, [0.18, 0.10, 16.1], [bx0 - 1.08, floorY + 0.96, bcz], creamPlasterMat);
        }
        for (let wz = bz0 + 2.4; wz <= bz1 - 2.0; wz += 3.6) {
          addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, floorY + 1.55, wz, 1.90, 1.48, { withChajja: false, faceSign: -1 });
        }
        for (let wx = bx0 + 2.8; wx <= bx1 - 2.5; wx += 4.0) {
          addDetailedWindow(exteriorStatic, 'X', wx, floorY + 1.55, bz0 - 0.04, 1.85, 1.45, { withChajja: true, faceSign: -1 });
        }
      }
      addSplitAC(exteriorStatic, bx0 - 0.22, 4.2, -512.0, -Math.PI * 0.5);
      addSplitAC(exteriorStatic, bx0 - 0.22, 7.6, -505.2, -Math.PI * 0.5);
      cylinder(exteriorStatic, 0.055, 0.055, 10.6, [bx0 - 0.08, 5.3, bz0 + 0.45], pvcPipeMat, 8);
      cylinder(exteriorStatic, 0.055, 0.055, 10.6, [bx0 - 0.08, 5.3, bz1 - 0.45], pvcPipeMat, 8);
      box(exteriorStatic, [bx1 - bx0 + 0.3, 0.92, bz1 - bz0 + 0.3], [bcx, 11.06, bcz], dustyPinkMat);
      box(exteriorStatic, [bx1 - bx0 + 0.5, 0.16, bz1 - bz0 + 0.5], [bcx, 11.56, bcz], creamPlasterMat);
      addRoofTankAndMumty(exteriorStatic, bx0, bx1, bz0, bz1, 10.6, dustyPinkMat);
      addRoofDishAntenna(exteriorStatic, bx0 + 2.2, 11.55, bz0 + 3.2, -0.8);
      // Wall-mounted PDB electric meter box + holding plaque "১ পুলিশ লাইন রোড"
      box(exteriorStatic, [0.14, 0.44, 0.34], [ex0 + 0.05, 1.48, -504.2], darkMetalMat, { castShadow: false });
    }

    const eastBlocks = [
      { z0: -501.0, z1: -484.0, kind: 'unfinished_redgate', houseNo: '৩ পুলিশ লাইন রোড' },
      { z0: -483.0, z1: -460.0, kind: 'old_res_bluegate', houseNo: '৫ পুলিশ লাইন রোড' },
      { z0: -459.0, z1: -432.0, kind: 'tin_shack_res', houseNo: '৭ পুলিশ লাইন রোড' },
      { z0: -431.0, z1: -400.0, kind: 'old_2story_laundry', houseNo: '৯ পুলিশ লাইন রোড' },
      { z0: -399.0, z1: -362.0, kind: 'salmon_apt', houseNo: '১১ পুলিশ লাইন রোড' },
      { z0: -361.0, z1: -324.0, kind: 'olive_apt', houseNo: '১৩ পুলিশ লাইন রোড' },
      { z0: -323.0, z1: -286.0, kind: 'cream_res', houseNo: '১৫ পুলিশ লাইন রোড' },
      { z0: -285.0, z1: -257.0, kind: 'sunshine_nargis', houseNo: '১৭ পুলিশ লাইন রোড' },
    ];
    for (const blk of eastBlocks) {
      const zm = (blk.z0 + blk.z1) * 0.5, ex = policeRoadCenterX(zm) + 3.15;
      const len = blk.z1 - blk.z0, bx0 = ex + 2.0, bx1 = ex + 16.0, gateZ = zm;
      addPaneledWallRun(ex, blk.z0, ex, gateZ - 1.85, { height: 2.02, barbedWire: false, pillarSpacing: 3.8 });
      addPaneledWallRun(ex, gateZ + 1.85, ex, blk.z1, { height: 2.02, barbedWire: false, pillarSpacing: 3.8 });
      box(exteriorStatic, [0.42, 2.38, 0.42], [ex, 1.19, gateZ - 1.85], creamPlasterMat);
      box(exteriorStatic, [0.42, 2.38, 0.42], [ex, 1.19, gateZ + 1.85], creamPlasterMat);
      const gMat = blk.kind === 'unfinished_redgate' ? redGateMat : (blk.kind === 'old_res_bluegate' ? policeBlueGateMat : darkMetalMat);
      box(exteriorStatic, [0.06, 1.12, 3.35], [ex, 0.62, gateZ], gMat);
      box(exteriorStatic, [0.09, 0.08, 3.45], [ex, 2.12, gateZ], gMat);
      box(exteriorStatic, [0.09, 0.08, 3.45], [ex, 1.16, gateZ], gMat);
      for (let gz = gateZ - 1.55; gz <= gateZ + 1.55; gz += 0.22) box(exteriorStatic, [0.03, 2.06, 0.03], [ex, 1.10, gz], gMat);
      wallSegments.push([ex, gateZ - 1.85, ex, gateZ + 1.85, 0.20, 2.2]);
      // Authentic Bengali Holding Number Plaque & Brick Planter Box beside every Police Line Road gate!
      addSign(dynamicG, {
        title: blk.houseNo, subtitle: 'খুলনা', bg: '#1e3a8a', fg: '#ffffff', accent: '#facc15', border: '#ffffff', width: 320, height: 120,
      }, [ex - 0.24, 1.72, gateZ - 1.85], -Math.PI * 0.5, 0.52, 0.22, false);
      box(exteriorStatic, [0.46, 0.34, 1.45], [ex - 0.34, 0.17, gateZ + 2.85], brickOldMat, { castShadow: false });
      box(exteriorStatic, [0.36, 0.14, 1.32], [ex - 0.34, 0.38, gateZ + 2.85], drainWeedMat, { castShadow: false });
      // Rooftop DTH Dish TV antennas on multi-story East apartments & residences
      if (blk.kind === 'salmon_apt' || blk.kind === 'olive_apt') {
        addRoofDishAntenna(exteriorStatic, bx0 + 2.4, blk.kind === 'salmon_apt' ? 13.6 : 16.8, zm - 3.5, -0.9);
      } else if (blk.kind === 'old_res_bluegate' || blk.kind === 'cream_res') {
        addRoofDishAntenna(exteriorStatic, bx0 + 2.2, blk.kind === 'cream_res' ? 9.8 : 6.9, zm + 2.5, -0.7);
      }

      if (blk.kind === 'unfinished_redgate') {
        addSign(dynamicG, { title: 'TO-LET · বাসা ভাড়া', subtitle: 'ডাঃ সিয়ান · HSC ব্যাচ', bg: '#ffffff', fg: '#b91c1c', accent: '#1e3a8a', border: '#b91c1c' }, [ex - 0.18, 1.45, blk.z0 + 3.5], -Math.PI * 0.5, 2.2, 0.95, false);
        addSolidBox(exteriorStatic, bx0, bx1, blk.z0 + 2.0, blk.z1 - 2.0, 0, 6.8, exposedGreyBrickMat, { uvScale: 2.8 });
        for (let px = bx0 + 0.5; px <= bx1 - 0.5; px += 4.2) {
          for (let pz = blk.z0 + 2.5; pz <= blk.z1 - 2.5; pz += 4.5) {
            box(exteriorStatic, [0.34, 3.0, 0.34], [px, 8.30, pz], weatheredConcreteMat);
            cylinder(exteriorStatic, 0.02, 0.02, 0.85, [px - 0.08, 10.15, pz - 0.08], rustBracketMat, 5);
            cylinder(exteriorStatic, 0.02, 0.02, 0.85, [px + 0.08, 10.15, pz + 0.08], rustBracketMat, 5);
          }
        }
      } else if (blk.kind === 'old_res_bluegate' || blk.kind === 'old_2story_laundry') {
        addSolidBox(exteriorStatic, bx0, bx1, blk.z0 + 2.2, blk.z1 - 2.2, 0, 6.9, creamPlasterMat, { uvScale: 2.8 });
        for (let fl = 0; fl < 2; fl++) {
          const fy = fl * 3.3;
          box(exteriorStatic, [1.05, 0.16, len - 5.2], [bx0 - 0.52, fy + 3.22, zm], weatheredConcreteMat);
          if (fl === 1) {
            box(exteriorStatic, [0.16, 0.96, len - 5.6], [bx0 - 0.96, fy + 0.52, zm], weatheredConcreteMat);
            for (let bz = blk.z0 + 4.2; bz <= blk.z1 - 4.2; bz += 1.6) box(exteriorStatic, [0.22, 1.85, 0.08], [bx0 - 0.92, fy + 1.95, bz], creamPlasterMat);
          }
          for (let wz = blk.z0 + 4.8; wz <= blk.z1 - 4.8; wz += 4.4) addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, fy + 1.65, wz, 1.72, 1.38, { withChajja: fl === 0, faceSign: -1 });
        }
        addRoofTankAndMumty(exteriorStatic, bx0, bx1, blk.z0 + 2.2, blk.z1 - 2.2, 6.9, creamPlasterMat);
      } else if (blk.kind === 'tin_shack_res') {
        addSolidBox(exteriorStatic, bx0 - 0.4, bx0 + 7.8, blk.z0 + 2.0, blk.z1 - 2.0, 0, 3.3, paleYellowMat, { uvScale: 2.4 });
        const roof = box(exteriorStatic, [9.2, 0.16, len - 2.8], [bx0 + 3.7, 3.68, zm], galvRoofMat);
        roof.rotation.z = 0.14;
        for (let wz = blk.z0 + 5.0; wz <= blk.z1 - 5.0; wz += 4.5) addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.42, 1.72, wz, 1.45, 1.25, { withChajja: true, faceSign: -1 });
      } else if (blk.kind === 'salmon_apt' || blk.kind === 'olive_apt') {
        const wMat = blk.kind === 'salmon_apt' ? salmonBuildingMat : oliveAptMat;
        const hApt = blk.kind === 'salmon_apt' ? 13.6 : 16.8, fls = blk.kind === 'salmon_apt' ? 4 : 5;
        addSolidBox(exteriorStatic, bx0, bx1 + 2.0, blk.z0 + 2.5, blk.z1 - 2.5, 0, hApt, wMat, { uvScale: 3.2 });
        for (let fl = 0; fl < fls; fl++) {
          const fy = fl * 3.28;
          box(exteriorStatic, [0.24, 0.22, len - 4.6], [bx0 - 0.08, fy + 0.18, zm], creamPlasterMat);
          for (let wz = blk.z0 + 5.2; wz <= blk.z1 - 5.2; wz += 4.8) {
            addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, fy + 1.65, wz, 2.05, 1.48, { withChajja: true, faceSign: -1 });
            if (fl >= 1) {
              box(exteriorStatic, [0.88, 0.94, 2.65], [bx0 - 0.44, fy + 0.56, wz], creamPlasterMat);
              box(exteriorStatic, [0.94, 0.08, 2.72], [bx0 - 0.44, fy + 1.06, wz], darkMetalMat);
            }
          }
          if (fl === 2) addSplitAC(exteriorStatic, bx0 - 0.22, fy + 2.2, zm + 3.0, -Math.PI * 0.5);
        }
        addRoofTankAndMumty(exteriorStatic, bx0, bx1 + 2.0, blk.z0 + 2.5, blk.z1 - 2.5, hApt, wMat);
      } else if (blk.kind === 'sunshine_nargis') {
        addSolidBox(exteriorStatic, bx0, bx1 + 2.5, blk.z0 + 1.5, blk.z1 - 1.5, 0, 13.2, creamPlasterMat, { uvScale: 3.0 });
        box(exteriorStatic, [0.30, 0.65, len - 2.8], [bx0 - 0.10, 3.6, zm], hospitalTealMat);
        for (let fl = 1; fl < 4; fl++) {
          for (let wz = blk.z0 + 4.2; wz <= blk.z1 - 4.2; wz += 4.6) addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, fl * 3.15 + 1.6, wz, 2.0, 1.45, { withChajja: true, faceSign: -1 });
        }
        addRoofTankAndMumty(exteriorStatic, bx0, bx1 + 2.5, blk.z0 + 1.5, blk.z1 - 1.5, 13.2, creamPlasterMat);
        addSign(dynamicG, { title: 'নার্গিস মেমোরিয়াল হাসপাতাল ও সানশাইন কোচিং', subtitle: 'POLICE LINE RD × SOUTH CENTRAL RD · KHULNA', bg: '#0f766e', fg: '#ffffff', accent: '#fde047', border: '#ffffff' }, [bx0 - 0.26, 3.65, zm], -Math.PI * 0.5, 8.6, 1.25, true);
      } else {
        addSolidBox(exteriorStatic, bx0, bx1, blk.z0 + 2.5, blk.z1 - 2.5, 0, 9.8, paleYellowMat, { uvScale: 3.0 });
        for (let fl = 0; fl < 3; fl++) {
          for (let wz = blk.z0 + 5.2; wz <= blk.z1 - 5.2; wz += 4.8) addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, fl * 3.15 + 1.65, wz, 1.85, 1.42, { withChajja: true, faceSign: -1 });
        }
        addRoofTankAndMumty(exteriorStatic, bx0, bx1, blk.z0 + 2.5, blk.z1 - 2.5, 9.8, paleYellowMat);
      }
    }

    const roadPoleTops = [];
    for (let pz = -514.0; pz <= -262.0; pz += 28.0) {
      const cx = policeRoadCenterX(pz);
      const isTrans = Math.abs(pz + 486) < 12 || Math.abs(pz + 374) < 12;
      const pTop = addUtilityPoleWithPosters(cx - 3.66, pz, 1, 0, Math.abs(pz + 486) < 16 || Math.abs(pz + 374) < 16, { withTransformer: isTrans, withOFC: true });
      roadPoleTops.push(pTop);
      // Cross-street insulated service drop wires running across Police Line Road to East residences!
      rodBetween(exteriorStatic, [pTop[0], pTop[1] - 0.65, pTop[2]], [cx + 5.1, 6.2, pz - 1.8], 0.011, darkMetalMat, 4);
    }
    for (let i = 0; i < roadPoleTops.length - 1; i++) addWireSpan(roadPoleTops[i], roadPoleTops[i + 1], 4);
  }

  // =========================================================================
  // 3. UPPER JESSORE RD FRONTAGE & SCULPTED OPENABLE GATES (1:1 Street View!)
  // =========================================================================
  {
    const curbStep = 1.05, gateMainCx = 268.0, gateWestCx = 245.5;
    let curbIdx = 0;
    for (let cx = 232.0; cx <= 349.4; cx += curbStep) {
      const isMainGap = Math.abs(cx - gateMainCx) < 3.4, isWestGap = Math.abs(cx - gateWestCx) < 2.2;
      const zC = upperJessoreCenterZ(cx) + 4.18, zNext = upperJessoreCenterZ(cx + curbStep) + 4.18;
      const yaw = Math.atan2(curbStep, zNext - zC) - Math.PI * 0.5;
      if (!isMainGap && !isWestGap) {
        addRotBox(roadStatic, [curbStep + 0.08, 0.16, 2.35], [cx, 0.08, zC + 1.32], hexPaverMat, yaw, { castShadow: false, uvScale: 1.6 });
        addRotBox(roadStatic, [curbStep + 0.04, 0.22, 0.26], [cx, 0.11, zC + 0.08], curbIdx % 2 === 0 ? curbYellowMat : curbBlackMat, yaw);
      } else {
        addRotBox(roadStatic, [curbStep + 0.12, 0.06, 2.85], [cx, 0.02, zC + 1.38], concreteRoadMat, yaw, { castShadow: false, uvScale: 3.0 });
      }
      curbIdx++;
    }
    for (let cx = 358.2; cx <= 386.0; cx += curbStep) {
      const zC = upperJessoreCenterZ(cx) + 4.18;
      addRotBox(roadStatic, [curbStep + 0.08, 0.16, 2.35], [cx, 0.08, zC + 1.32], hexPaverMat, 0, { castShadow: false, uvScale: 1.6 });
      addRotBox(roadStatic, [curbStep + 0.04, 0.22, 0.26], [cx, 0.11, zC + 0.08], curbIdx % 2 === 0 ? curbYellowMat : curbBlackMat, 0);
      curbIdx++;
    }
    for (const gx of [263.6, 272.4, 242.6, 347.8]) {
      const gz = upperJessoreCenterZ(gx) + 4.68;
      addStormGrate(gx, 0.162, gz, 1.04, 0.62);
    }

    const zW = (x) => upperJessoreCenterZ(x) + 6.72;
    addPaneledWallRun(232.0, zW(232.0), 243.4, zW(243.4), { height: 2.45, barbedWire: true, pillarSpacing: 3.4 });
    addPaneledWallRun(247.6, zW(247.6), 264.8, zW(264.8), { height: 2.45, barbedWire: true, pillarSpacing: 3.4 });
    addPaneledWallRun(273.6, zW(273.6), 349.8, zW(349.8), { height: 2.45, barbedWire: true, pillarSpacing: 3.5 });
    addPaneledWallRun(232.0, zW(232.0), 232.0, -350.0, { height: 2.45, barbedWire: true, pillarSpacing: 3.8 });
    addPaneledWallRun(232.0, -349.5, policeRoadCenterX(-345.0) - 3.92, -345.0, { height: 2.35, barbedWire: true, pillarSpacing: 3.8 });

    // --- A) MAIN GATE (x=268.0): Clean Square Light-Grey Concrete Piers + Walkable Sentry Booth + Blue-White Swing Gates + Red No-Entry Sign (1:1 May 2024 SV!) ---
    const mgZ = zW(gateMainCx);
    for (const px of [264.8, 270.8]) {
      addSolidBox(exteriorStatic, px - 0.44, px + 0.44, mgZ - 0.46, mgZ + 0.46, 0, 2.94, wallGrayMat);
      box(exteriorStatic, [0.94, 0.56, 0.96], [px, 0.28, mgZ], darkPlinthMat, { uvScale: 1.6 });
      box(exteriorStatic, [1.02, 0.14, 1.04], [px, 3.01, mgZ], wallPanelInsetMat);
      box(exteriorStatic, [0.88, 0.12, 0.90], [px, 3.14, mgZ], wallGrayMat);
    }
    box(roadStatic, [5.4, 0.025, 0.12], [gateMainCx, 0.04, mgZ], darkMetalMat, { castShadow: false });

    // 100% WALKABLE White Concrete Sentry Booth (open rear entry, desk, chair, clipboard, barred observation windows!)
    {
      const sx0 = 271.15, sx1 = 273.85, sz0 = mgZ - 0.15, sz1 = mgZ + 2.55;
      box(exteriorStatic, [sx1 - sx0, 0.18, sz1 - sz0], [(sx0 + sx1) * 0.5, 0.09, (sz0 + sz1) * 0.5], slateTileMat);
      addSolidBox(exteriorStatic, sx0, sx1, sz0, sz0 + 0.22, 0, 2.62, wallGrayMat);
      addSolidBox(exteriorStatic, sx1 - 0.22, sx1, sz0, sz1, 0, 2.62, wallGrayMat);
      addSolidBox(exteriorStatic, sx0, sx0 + 0.22, sz0, sz1 - 1.15, 0, 2.62, wallGrayMat);
      addSolidBox(exteriorStatic, sx0, sx1 - 1.15, sz1 - 0.22, sz1, 0, 2.62, wallGrayMat);
      box(exteriorStatic, [0.72, 0.68, 0.28], [272.5, 1.56, sz0 + 0.08], darkMetalMat);
      box(exteriorStatic, [0.28, 0.68, 0.72], [sx0 + 0.08, 1.56, sz0 + 0.80], darkMetalMat);
      for (const bx of [-0.20, 0, 0.20]) box(exteriorStatic, [0.026, 0.66, 0.026], [272.5 + bx, 1.56, sz0 + 0.01], whiteSteelMat);
      box(exteriorStatic, [3.2, 0.14, 3.2], [272.5, 2.72, (sz0 + sz1) * 0.5], galvRoofMat);
      box(exteriorStatic, [0.46, 0.05, 0.46], [272.5, 2.56, (sz0 + sz1) * 0.5], indoorTubeMat);
      // Interior guard desk + duty register book + brass bell + wall CCTV dome overlooking Main Gate + sittable stool!
      box(exteriorStatic, [1.35, 0.86, 0.52], [272.5, 0.58, sz0 + 0.52], walnutWoodMat);
      box(exteriorStatic, [0.34, 0.04, 0.26], [272.3, 1.03, sz0 + 0.50], whiteSteelMat, { castShadow: false });
      cylinder(exteriorStatic, 0.045, 0.055, 0.05, [272.85, 1.04, sz0 + 0.48], brassGoldMat, 8);
      // CCTV dome camera mounted cleanly on front fascia of Sentry Booth overlooking Main Gate
      box(exteriorStatic, [0.06, 0.06, 0.22], [271.65, 2.48, sz0 - 0.10], whiteSteelMat, { castShadow: false });
      const cctvDome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), darkMetalMat);
      cctvDome.position.set(271.65, 2.40, sz0 - 0.19);
      exteriorStatic.add(cctvDome);
      cylinder(exteriorStatic, 0.18, 0.20, 0.48, [272.4, 0.40, sz0 + 1.18], walnutWoodMat, 10);
      seats.push({ x: 272.4, y: 0.66, z: sz0 + 1.18, yaw: Math.PI, label: 'Police Sentry Guard Stool' });
    }

    // Dark-Blue "পুলিশ লাইনস্ · খুলনা জেলা →" Signboard on Twin Bolted White Steel Posts
    {
      const signX = 272.5, signZ = mgZ - 1.25;
      cylinder(exteriorStatic, 0.048, 0.056, 3.02, [signX - 1.28, 1.51, signZ], whiteSteelMat, 8);
      cylinder(exteriorStatic, 0.048, 0.056, 3.02, [signX + 1.28, 1.51, signZ], whiteSteelMat, 8);
      cylinder(exteriorStatic, 0.14, 0.16, 0.16, [signX - 1.28, 0.22, signZ], weatheredConcreteMat, 8);
      cylinder(exteriorStatic, 0.14, 0.16, 0.16, [signX + 1.28, 0.22, signZ], weatheredConcreteMat, 8);
      const signTex = makePoliceLinesMainSignTex();
      const signMat = registerMat(new THREE.MeshStandardMaterial({
        map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.18, roughness: 0.32, metalness: 0.18, side: THREE.DoubleSide,
      }));
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.90, 1.60, 0.09), signMat);
      board.position.set(signX, 2.18, signZ);
      board.rotation.y = Math.PI;
      board.castShadow = true;
      dynamicG.add(board);

      // Authentic Circular Red-Bordered "সংরক্ষিত · NO ENTRY" Sign beside Main Gate (1:1 May 2024 Street View!)
      const neX = 264.05, neZ = mgZ - 1.15;
      cylinder(exteriorStatic, 0.032, 0.036, 2.38, [neX, 1.19, neZ], whiteSteelMat, 8);
      cylinder(exteriorStatic, 0.11, 0.13, 0.16, [neX, 0.16, neZ], weatheredConcreteMat, 8);
      const neTex = makePoliceNoEntrySignTex();
      const neMat = registerMat(new THREE.MeshStandardMaterial({
        map: neTex, transparent: true, alphaTest: 0.4, roughness: 0.34, side: THREE.DoubleSide,
      }));
      const neDisc = new THREE.Mesh(new THREE.CircleGeometry(0.38, 24), neMat);
      neDisc.position.set(neX, 2.26, neZ - 0.04);
      neDisc.rotation.y = Math.PI;
      dynamicG.add(neDisc);
    }

    // Heavy-Duty Sculpted 3D Openable Blue-and-White Vertical-Bar Iron Main Gates (starts OPEN!)
    const buildBlueGateLeaf = (hingeX, dir, width) => {
      const piv = new THREE.Group();
      piv.position.set(hingeX, 0.08, mgZ);
      const g = new THREE.Group();
      piv.add(g);
      box(g, [width, 0.095, 0.08], [dir * width * 0.5, 2.34, 0], whiteSteelMat);
      box(g, [width, 0.095, 0.08], [dir * width * 0.5, 0.06, 0], whiteSteelMat);
      box(g, [width, 0.08, 0.07], [dir * width * 0.5, 1.08, 0], whiteSteelMat);
      box(g, [0.09, 2.36, 0.08], [dir * 0.045, 1.18, 0], whiteSteelMat);
      box(g, [0.09, 2.36, 0.08], [dir * (width - 0.045), 1.18, 0], whiteSteelMat);
      // Glossy Police Blue steel sheet skirt + diagonal truss + wheel caster + hinge collars
      box(g, [width - 0.12, 0.98, 0.038], [dir * width * 0.5, 0.57, 0], policeBlueGateMat);
      rodBetween(g, [dir * 0.10, 0.10, 0.035], [dir * (width - 0.10), 1.04, 0.035], 0.020, whiteSteelMat, 6);
      rodBetween(g, [dir * 0.10, 1.04, -0.035], [dir * (width - 0.10), 0.10, -0.035], 0.020, whiteSteelMat, 6);
      cylinder(g, 0.055, 0.055, 0.14, [0, 0.42, 0], darkMetalMat, 8);
      cylinder(g, 0.055, 0.055, 0.14, [0, 2.00, 0], darkMetalMat, 8);
      cylinder(g, 0.065, 0.065, 0.05, [dir * (width - 0.20), 0.02, 0], darkMetalMat, 8);
      const bars = Math.floor(width / 0.14);
      for (let i = 1; i < bars; i++) {
        const bx = dir * (i * (width / bars));
        box(g, [0.028, 2.26, 0.028], [bx, 1.20, 0], whiteSteelMat);
        cylinder(g, 0.008, 0.022, 0.10, [bx, 2.42, 0], whiteSteelMat, 6);
      }
      mergeStaticMeshes(g);
      dynamicG.add(piv);
      return piv;
    };
    const mainGateLeftPivot = buildBlueGateLeaf(265.28, 1, 2.50);
    const mainGateRightPivot = buildBlueGateLeaf(270.32, -1, 2.50);
    const mainGateOpenAngle = Math.PI * 0.48;
    mainGateLeftPivot.rotation.y = -mainGateOpenAngle;
    mainGateRightPivot.rotation.y = mainGateOpenAngle;
    interactiveDoors.push({
      kind: 'double_gate', label: 'District Police Lines Main Gate',
      leftPivot: mainGateLeftPivot, rightPivot: mainGateRightPivot,
      x: gateMainCx, z: mgZ, open: true, angle: 1, openAngle: mainGateOpenAngle,
      collider: { minX: 265.15, maxX: 270.45, minZ: mgZ - 0.25, maxZ: mgZ + 0.25, maxY: 2.55 },
    });

    // --- B) SECONDARY WEST GATE (1:1 May 2024 SV: Royal-Blue Steel Double-Leaf X-Braced Gate in Clean Concrete/Brick Piers!) ---
    const wgZ = zW(gateWestCx);
    for (const px of [243.4, 247.6]) {
      addSolidBox(exteriorStatic, px - 0.44, px + 0.44, wgZ - 0.44, wgZ + 0.44, 0, 2.86, wallGrayMat);
      box(exteriorStatic, [0.94, 0.56, 0.94], [px, 0.28, wgZ], darkPlinthMat);
      box(exteriorStatic, [0.98, 0.14, 0.98], [px, 2.93, wgZ], wallPanelInsetMat);
    }
    const buildTealGateLeaf = (hingeX, dir, width) => {
      const piv = new THREE.Group();
      piv.position.set(hingeX, 0.08, wgZ);
      const g = new THREE.Group();
      piv.add(g);
      // Heavy Royal-Blue Steel Double-Leaf Gate with Iconic Full-Leaf Diagonal X-Bracing (step_26.png!)
      box(g, [width, 0.09, 0.08], [dir * width * 0.5, 2.28, 0], policeBlueGateMat);
      box(g, [width, 0.09, 0.08], [dir * width * 0.5, 0.06, 0], policeBlueGateMat);
      box(g, [width, 0.075, 0.07], [dir * width * 0.5, 1.18, 0], policeBlueGateMat);
      box(g, [0.09, 2.30, 0.08], [dir * 0.045, 1.15, 0], policeBlueGateMat);
      box(g, [0.09, 2.30, 0.08], [dir * (width - 0.045), 1.15, 0], policeBlueGateMat);
      box(g, [width - 0.12, 2.16, 0.036], [dir * width * 0.5, 1.16, 0], policeTealGateMat);
      // Prominent 3D Diagonal X-Bracing Bars across both upper & lower panels (front & rear faces)
      for (const zf of [-0.032, 0.032]) {
        rodBetween(g, [dir * 0.10, 0.12, zf], [dir * (width - 0.10), 1.14, zf], 0.026, whiteSteelMat, 6);
        rodBetween(g, [dir * (width - 0.10), 0.12, zf], [dir * 0.10, 1.14, zf], 0.026, whiteSteelMat, 6);
        rodBetween(g, [dir * 0.10, 1.22, zf], [dir * (width - 0.10), 2.22, zf], 0.026, whiteSteelMat, 6);
        rodBetween(g, [dir * (width - 0.10), 1.22, zf], [dir * 0.10, 2.22, zf], 0.026, whiteSteelMat, 6);
      }
      mergeStaticMeshes(g);
      dynamicG.add(piv);
      return piv;
    };
    const westGateL = buildTealGateLeaf(243.86, 1, 1.62);
    const westGateR = buildTealGateLeaf(247.14, -1, 1.62);
    interactiveDoors.push({
      kind: 'double_gate', label: 'Police Hospital West Gate',
      leftPivot: westGateL, rightPivot: westGateR,
      x: gateWestCx, z: wgZ, open: false, angle: 0, openAngle: Math.PI * 0.46,
      collider: { minX: 243.75, maxX: 247.25, minZ: wgZ - 0.25, maxZ: wgZ + 0.25, maxY: 2.45 },
    });

    const northPoleTops = [];
    for (const px of [239.5, 274.2, 308.0, 344.5]) northPoleTops.push(addUtilityPoleWithPosters(px, upperJessoreCenterZ(px) + 4.85, 0, -1, px === 308.0));
    for (let i = 0; i < northPoleTops.length - 1; i++) addWireSpan(northPoleTops[i], northPoleTops[i + 1], 4);
  }

  // =========================================================================
  // 4. AUTHENTIC DUSTY COMPOUND ROADS, RUSTIC KHULNA LAMP POLES & PAINTED TRUNKS
  //    Matched 1:1 to real Google Maps photos (step_92, step_104_shot_8, step_185_shot_4):
  //    Natural weathered dusty gravel-concrete lanes (ZERO sterile white curbs, ZERO highway studs!)
  // =========================================================================
  {
    // Main North–South compound driveway from Main Gate straight south (`x = 264.6..271.2`)
    box(roadStatic, [6.6, 0.05, 166.5], [267.9, 0.008, -433.2], dustyRoadMat, { castShadow: false, uvScale: 5.2 });
    // East–West dusty compound lane right along South front of Reserve/MT Office (`z = -489.0..-485.0`)
    box(roadStatic, [72.0, 0.05, 4.4], [307.2, 0.009, -487.0], dustyRoadMat, { castShadow: false, uvScale: 5.2 });
    // Natural dusty strip along East Workshop vehicle shed (`x = 335.0..346.5, z = -492..-424` — ZERO parking lines!)
    box(roadStatic, [11.5, 0.05, 70.0], [340.8, 0.009, -458.0], dustyRoadMat, { castShadow: false, uvScale: 5.2 });
    // South perimeter compound lane (`z = -356.0..-350.2`)
    box(roadStatic, [111.0, 0.05, 5.8], [290.5, 0.009, -353.0], dustyRoadMat, { castShadow: false, uvScale: 5.2 });
    // West Gate access lane (`x = 242.5..247.5, z = -515..-488`) & Pond West service lane (`x = 233.5..238.1`)
    box(roadStatic, [5.0, 0.05, 28.0], [245.0, 0.009, -501.5], dustyRoadMat, { castShadow: false, uvScale: 4.5 });
    box(roadStatic, [4.6, 0.05, 82.0], [235.8, 0.009, -394.0], dustyRoadMat, { castShadow: false, uvScale: 4.5 });
    // Natural patchy grass yard wrapping around the compact 1-story Mosque (`x = 247.6..264.4, z = -514.6..-491.5`)
    box(roadStatic, [16.8, 0.04, 23.0], [256.0, 0.006, -503.0], paradeGrassMat, { castShadow: false, uvScale: 6.0 });
    // Modest speed breaker just inside Main Gate
    addSpeedBreaker(267.9, -510.8, 6.0, 0);

    // Authentic Khulna Rustic Tapered RCC Concrete Compound Lamp Poles with White/Red Painted Bases (step_104_shot_8 & step_185_shot_4!)
    for (const [lx, lz, dirX] of [
      [271.55, -505.8, -1], [271.55, -482.5, -1], [271.55, -456.0, -1], [271.55, -430.0, -1],
      [271.55, -402.0, -1], [271.55, -374.0, -1], [264.15, -489.5, 1], [264.15, -438.5, 1],
    ]) {
      cylinder(exteriorStatic, 0.075, 0.125, 6.2, [lx, 3.10, lz], weatheredConcreteMat, 8);
      cylinder(exteriorStatic, 0.122, 0.138, 0.65, [lx, 0.32, lz], trunkWhiteMat, 8);
      cylinder(exteriorStatic, 0.116, 0.122, 0.24, [lx, 0.76, lz], trunkRedMat, 8);
      rodBetween(exteriorStatic, [lx, 5.92, lz], [lx + dirX * 1.02, 6.20, lz], 0.024, whiteSteelMat, 6);
      box(exteriorStatic, [0.36, 0.07, 0.18], [lx + dirX * 1.08, 6.20, lz], darkMetalMat, { castShadow: false });
      box(exteriorStatic, [0.28, 0.035, 0.12], [lx + dirX * 1.08, 6.15, lz], lampGlowMat, { castShadow: false });
    }

    // Authentic Police Lines Directional Signpost at Main Avenue Fork (x=272.2, z=-502.2)
    {
      const wx = 272.2, wz = -502.2;
      cylinder(exteriorStatic, 0.042, 0.050, 3.15, [wx, 1.58, wz], whiteSteelMat, 8);
      cylinder(exteriorStatic, 0.14, 0.18, 0.20, [wx, 0.10, wz], weatheredConcreteMat, 8);
      addSign(dynamicG, {
        title: '← মসজিদ ও পুলিশ হাসপাতাল', subtitle: 'এম টি ও রিজার্ভ অফিস → · মাঠ ↓',
        bg: '#132458', fg: '#ffffff', accent: '#facc15', border: '#ffffff', width: 640, height: 220,
      }, [wx, 2.62, wz], Math.PI, 1.65, 0.56, true);
    }

    // Authentic White/Blue/Red Police Painted Trunk Collar Bases snugly wrapping Avenue Coconut Palms!
    const paintedTrunkSpots = [
      [272.2, -511.8], [272.2, -504.5], [272.4, -472.0],
      [263.8, -515.4], [263.8, -470.0], [263.8, -434.0],
    ];
    for (const [tx, tz] of paintedTrunkSpots) {
      cylinder(exteriorStatic, 0.41, 0.48, 0.80, [tx, 0.40, tz], trunkWhiteMat, 12);
      cylinder(exteriorStatic, 0.39, 0.41, 0.22, [tx, 0.91, tz], trunkBlueMat, 12);
      cylinder(exteriorStatic, 0.37, 0.39, 0.22, [tx, 1.13, tz], trunkRedMat, 12);
    }
    // Authentic Slender White-and-Red Painted Base Collars for Real Hospital & Mosque Supari Palms (step_104_shot_8 & step_92!)
    for (const [sx, sz] of [[263.5, -484.5], [263.5, -476.5], [247.3, -509.6], [247.3, -503.8], [272.8, -422.5]]) {
      cylinder(exteriorStatic, 0.17, 0.21, 0.72, [sx, 0.36, sz], trunkWhiteMat, 10);
      cylinder(exteriorStatic, 0.16, 0.17, 0.20, [sx, 0.82, sz], trunkRedMat, 10);
    }
  }

  // =========================================================================
  // 5A) TRUE 1:1 SINGLE-STORY POLICE LINES JAME MOSJID (`পুলিশ লাইনস্ জামে মসজিদ`)
  //     Matched 100% faithfully to real Google Maps Photos (step_92, step_94_shot_6, step_94_shot_7) & User Feedback:
  //     Compact 1-story (`x = 248.2..262.0, z = -510.2..-496.6`) with 4-sided low hipped corrugated-tin roof,
  //     NO 2nd floor, NO stairs, NO giant dome/minaret, NO chandeliers — simple, humble everyday prayer hall!
  // =========================================================================
  {
    const mosqInt = buildRealSingleStoryPoliceMosque({
      exteriorStatic,
      dynamicG,
      root,
      interiorGroups,
      fanKit,
      spinFans,
      seats,
      addSolidBox,
      addDoubleHingedDoorZ,
      M: {
        darkPlinthMat,
        terrazzoFloorMat,
        prayerCarpetMat,
        weatheredConcreteMat,
        mosqueBlueCheckMat,
        mosqueFloralFriezeMat,
        darkMetalMat,
        teakMimbarMat,
        galvRoofMat,
        whiteSteelMat,
        rustBracketMat,
        drainDarkMat,
        chromeMat,
        jamaatBoardMat,
        indoorTubeMat,
        walnutWoodMat,
        creamPlasterMat,
        ceilingWhiteMat,
      },
      registerMat,
    });
    mergeStaticMeshes(mosqInt);

    // Compact 2-Story Red-Brick & Sky-Blue-Trimmed Police Quarter Wing right behind/west of Mosque (`step_94_shot_6.png`, cleanly clear of West Gate lane!)
    {
      const qx0 = 234.0, qx1 = 241.8, qz0 = -511.2, qz1 = -498.0;
      const qcx = (qx0 + qx1) * 0.5, qcz = (qz0 + qz1) * 0.5, qH = 6.95;
      box(exteriorStatic, [qx1 - qx0 + 0.3, 0.28, qz1 - qz0 + 0.3], [qcx, 0.14, qcz], darkPlinthMat);
      addSolidBox(exteriorStatic, qx0, qx1, qz0, qz1, 0, qH, redFacingBrickMat, { uvScale: 2.6 });
      // Sky-blue horizontal floor slab band, roof parapet & vertical corner trim echoing step_94_shot_6!
      box(exteriorStatic, [qx1 - qx0 + 0.26, 0.26, qz1 - qz0 + 0.26], [qcx, 3.55, qcz], hospitalSkyBlueMat);
      box(exteriorStatic, [qx1 - qx0 + 0.26, 0.72, qz1 - qz0 + 0.26], [qcx, qH + 0.36, qcz], hospitalSkyBlueMat);
      box(exteriorStatic, [qx1 - qx0 + 0.18, 0.16, qz1 - qz0 + 0.18], [qcx, qH + 0.06, qcz], roofPatentMat, { uvScale: 2.6 });
      for (const qpx of [qx0 + 0.14, qx1 - 0.14]) {
        for (const qpz of [qz0 + 0.14, qz1 - 0.14]) {
          box(exteriorStatic, [0.36, qH, 0.36], [qpx, qH * 0.5, qpz], hospitalSkyBlueMat);
        }
      }
      for (const wy of [1.82, 5.20]) {
        for (const wz of [-508.4, -504.6, -500.8]) {
          addDetailedWindow(exteriorStatic, 'Z', qx1 + 0.04, wy, wz, 1.48, 1.32, { withChajja: true, faceSign: 1 });
        }
      }
    }
  }

  // =========================================================================
  // 5B) WEATHERED 2-STORY ENTRANCE QUARTER (NOW 100% WALKABLE + REAL WEATHERED CONCRETE PBR!)
  // =========================================================================
  {
    const x0 = 274.2, x1 = 284.4, z0 = -513.6, z1 = -503.4;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, fy = 0.24, gfH = 3.55, totH = 7.05;
    box(exteriorStatic, [x1 - x0 + 0.3, fy, z1 - z0 + 0.3], [cx, fy * 0.5, cz], weatheredConcreteMat);
    box(exteriorStatic, [x1 - x0 - 0.2, 0.06, z1 - z0 - 0.2], [cx, fy + 0.03, cz], slateTileMat);
    // Hollow Walkable Ground Floor (openable West doorway at z = -509.5..-507.5!)
    addSolidBox(exteriorStatic, x0, x1, z0, z0 + 0.28, 0, gfH, weatheredConcreteMat, { uvScale: 2.8 });
    addSolidBox(exteriorStatic, x0, x1, z1 - 0.28, z1, 0, gfH, weatheredConcreteMat, { uvScale: 2.8 });
    addSolidBox(exteriorStatic, x1 - 0.28, x1, z0, z1, 0, gfH, weatheredConcreteMat, { uvScale: 2.8 });
    addSolidBox(exteriorStatic, x0, x0 + 0.28, z0, -509.5, 0, gfH, weatheredConcreteMat, { uvScale: 2.8 });
    addSolidBox(exteriorStatic, x0, x0 + 0.28, -507.5, z1, 0, gfH, weatheredConcreteMat, { uvScale: 2.8 });
    box(exteriorStatic, [0.30, 1.05, 2.05], [x0 + 0.14, 3.05, -508.5], weatheredConcreteMat);
    addHingedDoor({ x: x0 + 0.14, y: fy + 0.03, z: -509.45, width: 1.90, height: 2.38, axis: 'Z', swingSign: 1, mat: walnutWoodMat, label: 'Entrance Guard Quarter Door', startOpen: true });

    // 2nd Floor Body + Parapet + Recessed Barred Windows
    box(exteriorStatic, [x1 - x0, totH - gfH, z1 - z0], [cx, gfH + (totH - gfH) * 0.5, cz], weatheredConcreteMat, { uvScale: 2.8 });
    box(exteriorStatic, [x1 - x0 - 0.4, 0.08, z1 - z0 - 0.4], [cx, gfH - 0.06, cz], ceilingWhiteMat);
    box(exteriorStatic, [x1 - x0 + 0.35, 0.20, z1 - z0 + 0.35], [cx, gfH + 0.14, cz], wallPanelInsetMat);
    box(exteriorStatic, [x1 - x0 + 0.35, 0.72, z1 - z0 + 0.35], [cx, totH + 0.36, cz], weatheredConcreteMat);
    for (const wy of [1.75, 5.15]) {
      for (const wz of [-511.2, -505.8]) addDetailedWindow(exteriorStatic, 'Z', x0 - 0.04, wy, wz, 1.65, 1.38, { withChajja: true, faceSign: -1 });
      for (const wx of [276.8, 281.6]) addDetailedWindow(exteriorStatic, 'X', wx, wy, z0 - 0.04, 1.75, 1.40, { withChajja: true, faceSign: -1 });
    }
    cylinder(exteriorStatic, 0.055, 0.055, 7.2, [x0 - 0.08, 3.6, z0 + 0.4], pvcPipeMat, 8);

    const guardInt = new THREE.Group();
    guardInt.name = 'PoliceLinesInt_EntranceGuard';
    box(guardInt, [1.2, 0.88, 2.8], [x1 - 2.0, fy + 0.45, cz], walnutWoodMat);
    box(guardInt, [2.1, 0.55, 0.96], [277.6, fy + 0.30, z1 - 1.25], darkMetalMat);
    box(guardInt, [2.0, 0.18, 0.88], [277.6, fy + 0.62, z1 - 1.25], policeBlueGateMat);
    box(guardInt, [2.2, 0.06, 0.18], [cx, gfH - 0.14, cz], indoorTubeMat);
    addCeilingFan([cx, gfH - 0.08, cz], guardInt);
    seats.push({ x: x1 - 2.8, y: fy + 0.46, z: cz, yaw: Math.PI * 0.5, label: 'Entrance Guard Desk Chair' });
    mergeStaticMeshes(guardInt);
    root.add(guardInt);
    interiorGroups.push({ group: guardInt, cx, cz, maxDistSq: 48 * 48, lowDistSq: 22 * 22 });
  }

  // =========================================================================
  // 5C) CONSOLIDATED 1:1 2-STORY SALMON/PEACH RESERVE & MT OFFICE BUILDING (step_185_shot_1 & satellite!)
  //     Single long stately East-West terracotta-peach building along the North edge of the open field
  //     (`x = 274.2..311.8, z = -501.0..-489.0`) with rusticated corner quoins, arched central entrance,
  //     Crimson MT Office Signboard, white-and-red striped planters, 2F chamfered diamond-bar iron balconies,
  //     and 100% WALKABLE Ground Floor + solid-soffit staircase + 2nd Floor Commander Office!
  // =========================================================================
  {
    const x0 = 274.2, x1 = 311.8, z0 = -501.0, z1 = -489.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5; // 293.0, -495.0
    const fy = 0.34, f2Y = 4.05, totH = 7.95;
    const bw = x1 - x0, bd = z1 - z0;

    // Dark plinth + clean mosaic terrazzo office floor + South steps w/ real center ramp (`step_185_shot_1`!) & West steps
    box(exteriorStatic, [bw + 0.5, fy, bd + 0.5], [cx, fy * 0.5, cz], darkPlinthMat);
    box(exteriorStatic, [bw - 0.16, 0.08, bd - 0.16], [cx, fy + 0.04, cz], terrazzoFloorMat, { uvScale: 2.6 });
    box(exteriorStatic, [3.8, 0.18, 0.98], [cx, 0.09, z1 + 0.49], weatheredConcreteMat);
    const mtRamp = box(exteriorStatic, [0.95, 0.12, 1.15], [cx, 0.17, z1 + 0.52], weatheredConcreteMat);
    mtRamp.rotation.x = 0.24;
    box(exteriorStatic, [0.95, 0.18, 2.8], [x0 - 0.48, 0.09, cz], weatheredConcreteMat);

    // Authentic 3-Stripe White-Red-White Masonry Planters flanking South MT Entrance (`step_185_shot_1`!)
    for (const px of [cx - 4.4, cx + 4.4]) {
      box(exteriorStatic, [3.8, 0.14, 0.68], [px, 0.07, z1 + 0.38], creamPlasterMat);
      box(exteriorStatic, [3.82, 0.12, 0.70], [px, 0.20, z1 + 0.38], daisRedMat);
      box(exteriorStatic, [3.84, 0.12, 0.72], [px, 0.32, z1 + 0.38], creamPlasterMat);
      box(exteriorStatic, [3.86, 0.10, 0.74], [px, 0.43, z1 + 0.38], daisRedMat);
      box(exteriorStatic, [3.88, 0.08, 0.76], [px, 0.52, z1 + 0.38], creamPlasterMat);
      box(exteriorStatic, [3.55, 0.08, 0.54], [px, 0.57, z1 + 0.38], drainWeedMat, { castShadow: false });
    }
    // Side planters on West Avenue face
    for (const pz of [cz - 3.3, cz + 3.3]) {
      box(exteriorStatic, [0.64, 0.14, 2.4], [x0 - 0.34, 0.07, pz], creamPlasterMat);
      box(exteriorStatic, [0.66, 0.12, 2.42], [x0 - 0.34, 0.20, pz], daisRedMat);
      box(exteriorStatic, [0.68, 0.12, 2.44], [x0 - 0.34, 0.32, pz], creamPlasterMat);
      box(exteriorStatic, [0.70, 0.10, 2.46], [x0 - 0.34, 0.43, pz], daisRedMat);
      box(exteriorStatic, [0.72, 0.08, 2.48], [x0 - 0.34, 0.52, pz], creamPlasterMat);
      box(exteriorStatic, [0.52, 0.08, 2.20], [x0 - 0.34, 0.57, pz], drainWeedMat, { castShadow: false });
    }

    // Hollow 2-Story Salmon Perimeter Walls (South central CURVED ARCHED portal `cx±1.4` + West Reserve doorway `cz±1.1`)
    addSolidBox(exteriorStatic, x0, x1, z0, z0 + 0.30, 0, totH, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x1 - 0.30, x1, z0, z1, 0, totH, salmonBuildingMat, { uvScale: 3.0 });
    // South Ground Wall with wide central ARCHED doorway (`cx - 1.40 .. cx + 1.40`)
    addSolidBox(exteriorStatic, x0, cx - 1.40, z1 - 0.30, z1, 0, f2Y, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, cx + 1.40, x1, z1 - 0.30, z1, 0, f2Y, salmonBuildingMat, { uvScale: 3.0 });
    // True curved semicircular arch span + GF flanking entrance pilasters cleanly stopping at 2F cornice (ZERO 2F window overlap!)
    buildArchSpan(exteriorStatic, 'X', cx - 1.42, cx + 1.42, 2.42, f2Y + 0.02, z1 - 0.14, 0.34, salmonBuildingMat, { trimMat: creamPlasterMat });
    for (const pilX of [cx - 2.02, cx + 2.02]) {
      box(exteriorStatic, [0.56, f2Y, 0.24], [pilX, f2Y * 0.5, z1 + 0.08], salmonBuildingMat, { uvScale: 2.6 });
    }
    // Full-height architectural vertical piers positioned cleanly BETWEEN the 2F balcony bays (exact step_185_shot_1 rhythm!)
    for (const pilX of [cx - 4.4, cx, cx + 4.4]) {
      box(exteriorStatic, [0.64, totH - f2Y + 0.72, 0.26], [pilX, f2Y + (totH - f2Y + 0.72) * 0.5, z1 + 0.10], salmonBuildingMat, { uvScale: 2.6 });
    }
    // Curved crimson lunette `এম টি অফিস` plaque tucked cleanly inside the upper semicircular arch (exact step_185_shot_1!)
    const archedSign = new THREE.Mesh(new THREE.PlaneGeometry(2.64, 1.32), mtArchedSignMat);
    archedSign.position.set(cx, 2.98, z1 + 0.04);
    dynamicG.add(archedSign);
    // Iconic weathered rose-pink lower SW corner return paint (`step_185_shot_1` left side!)
    box(exteriorStatic, [4.6, 3.40, 0.06], [x0 + 2.30, fy + 1.70, z1 + 0.02], mtPinkLowerMat, { uvScale: 2.6, castShadow: false });
    box(exteriorStatic, [0.06, 3.40, 3.6], [x0 - 0.02, fy + 1.70, z1 - 1.80], mtPinkLowerMat, { uvScale: 2.6, castShadow: false });
    // West Ground Wall with openable Reserve doorway (`cz - 1.15 .. cz + 1.15`)
    addSolidBox(exteriorStatic, x0, x0 + 0.30, z0, cz - 1.15, 0, f2Y, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x0, x0 + 0.30, cz + 1.15, z1, 0, f2Y, salmonBuildingMat, { uvScale: 3.0 });
    box(exteriorStatic, [0.32, 1.35, 2.40], [x0 + 0.15, 3.38, cz], salmonBuildingMat);
    // Upper 2nd Floor South & West Exterior Walls
    addSolidBox(exteriorStatic, x0, x1, z1 - 0.30, z1, f2Y, totH, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x0, x0 + 0.30, z0, z1, f2Y, totH, salmonBuildingMat, { uvScale: 3.0 });

    // Openable South Steel-Grille Portal Door (swings cleanly inward) & West Wooden Reserve Door
    addHingedDoor({ x: cx - 1.35, y: fy + 0.04, z: z1 - 0.15, width: 2.68, height: 2.38, axis: 'X', swingSign: 1, mat: darkMetalMat, label: 'MT & Reserve Office Main Gate', startOpen: true });
    addHingedDoor({ x: x0 + 0.15, y: fy + 0.04, z: cz - 1.10, width: 2.18, height: 2.52, axis: 'Z', swingSign: 1, mat: walnutWoodMat, label: 'Reserve Office West Door', startOpen: true });

    // 2F Structural Slab (clean stairwell cutout at SE corner `x = 304.8..309.0, z = -491.8..-489.4`) + Roof Terrace & Parapet
    box(exteriorStatic, [bw - 0.36, 0.14, 9.0], [cx, f2Y - 0.07, z0 + 4.65], veinedMarbleMat, { uvScale: 2.2 });
    box(exteriorStatic, [30.4, 0.14, 2.8], [x0 + 15.35, f2Y - 0.07, z1 - 1.55], veinedMarbleMat, { uvScale: 2.2 });
    box(exteriorStatic, [2.6, 0.14, 2.8], [310.3, f2Y - 0.07, z1 - 1.55], veinedMarbleMat, { uvScale: 2.2 });
    box(exteriorStatic, [bw - 0.50, 0.08, 8.9], [cx, f2Y - 0.18, z0 + 4.65], ceilingWhiteMat);
    box(exteriorStatic, [bw + 0.36, 0.20, bd + 0.36], [cx, f2Y + 0.04, cz], creamPlasterMat);
    box(exteriorStatic, [bw + 0.44, 0.24, bd + 0.44], [cx, totH + 0.12, cz], roofPatentMat, { uvScale: 2.8 });
    box(exteriorStatic, [bw - 0.44, 0.08, bd - 0.44], [cx, totH - 0.14, cz], ceilingWhiteMat);
    // Hollow 4-sided rooftop parapet
    box(exteriorStatic, [bw + 0.44, 0.76, 0.28], [cx, totH + 0.58, z1 + 0.08], salmonBuildingMat);
    box(exteriorStatic, [bw + 0.44, 0.76, 0.28], [cx, totH + 0.58, z0 - 0.08], salmonBuildingMat);
    box(exteriorStatic, [0.28, 0.76, bd + 0.44], [x0 - 0.08, totH + 0.58, cz], salmonBuildingMat);
    box(exteriorStatic, [0.28, 0.76, bd + 0.44], [x1 + 0.08, totH + 0.58, cz], salmonBuildingMat);

    // Solid-Soffit Interior Staircase climbing GF -> 2F (`x = 305.0..308.6, z = -490.6`)
    for (let s = 0; s < 14; s++) {
      const sy = fy + ((s + 1) / 14) * (f2Y - fy);
      const sx = 305.0 + ((s + 0.5) / 14) * 3.6;
      box(exteriorStatic, [0.28, 0.28, 1.85], [sx, sy - 0.12, -490.55], walnutWoodMat);
    }
    const resSoffit = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(3.6, f2Y - fy) + 0.1, 0.20, 1.88), ceilingWhiteMat);
    resSoffit.position.set(306.8, (fy + f2Y) * 0.5 - 0.14, -490.55);
    resSoffit.rotation.z = Math.atan2(f2Y - fy, 3.6);
    exteriorStatic.add(resSoffit);

    // Authentic Rusticated Corner Quoins (`step_185_shot_1` — pink on SW lower corner, warm cream/salmon above!)
    for (const qx of [x0, x1]) for (const qz of [z0, z1]) {
      for (let qy = 0.55; qy < totH; qy += 0.56) {
        const isSwLow = qx === x0 && qz === z1 && qy < 3.65;
        box(exteriorStatic, [0.48, 0.22, 0.48], [qx, qy, qz], isSwLow ? mtPinkLowerMat : creamPlasterMat);
      }
    }
    // South Facade (facing Open Field): GF Grilled Windows + 2F Deep Shaded Chamfered Verandah Loggias w/ Black Diamond Ironwork!
    for (let wx = x0 + 3.4; wx <= x1 - 3.4; wx += 4.4) {
      if (Math.abs(wx - cx) > 2.4) {
        addDetailedWindow(exteriorStatic, 'X', wx, 1.92, z1 + 0.04, 1.90, 1.44, { withChajja: true, faceSign: 1 });
      }
      // Authentic deep shaded 2F verandah recess bay behind black cross-diamond railing (`step_185_shot_1` — zero Z-fighting!)
      box(exteriorStatic, [2.24, 2.42, 0.08], [wx, f2Y + 1.48, z1 + 0.01], darkPlinthMat, { castShadow: false });
      box(exteriorStatic, [2.46, 0.16, 0.44], [wx, f2Y + 2.74, z1 + 0.16], salmonBuildingMat);
      box(exteriorStatic, [0.22, 2.66, 0.36], [wx - 1.24, f2Y + 1.46, z1 + 0.14], salmonBuildingMat);
      box(exteriorStatic, [0.22, 2.66, 0.36], [wx + 1.24, f2Y + 1.46, z1 + 0.14], salmonBuildingMat);
      addDetailedWindow(exteriorStatic, 'X', wx, 5.75, z1 + 0.10, 1.68, 1.38, { withChajja: false, faceSign: 1 });
      box(exteriorStatic, [2.42, 0.09, 0.52], [wx, f2Y + 0.20, z1 + 0.26], creamPlasterMat);
      box(exteriorStatic, [2.36, 0.048, 0.048], [wx, f2Y + 1.08, z1 + 0.46], darkMetalMat);
      for (let bx = wx - 1.04; bx <= wx + 1.04; bx += 0.26) {
        box(exteriorStatic, [0.024, 0.86, 0.024], [bx, f2Y + 0.64, z1 + 0.46], darkMetalMat, { castShadow: false });
      }
      rodBetween(exteriorStatic, [wx - 0.72, f2Y + 0.28, z1 + 0.46], [wx, f2Y + 1.02, z1 + 0.46], 0.020, darkMetalMat, 5);
      rodBetween(exteriorStatic, [wx, f2Y + 1.02, z1 + 0.46], [wx + 0.72, f2Y + 0.28, z1 + 0.46], 0.020, darkMetalMat, 5);
    }
    // Exterior grey PVC rainwater downpipes on MT Office corners (`step_185_shot_1`)
    for (const dx of [x0 + 0.55, x1 - 0.55]) {
      cylinder(exteriorStatic, 0.052, 0.052, totH + 0.2, [dx, totH * 0.5, z1 + 0.14], pvcPipeMat, 8);
    }
    // West Facade (facing Main Gate Avenue): Matching Windows, 2F Balcony Railings & Split AC
    for (const wz of [z0 + 2.8, cz, z1 - 2.8]) {
      if (Math.abs(wz - cz) > 1.8) addDetailedWindow(exteriorStatic, 'Z', x0 - 0.04, 1.92, wz, 1.75, 1.42, { withChajja: true, faceSign: -1 });
      addDetailedWindow(exteriorStatic, 'Z', x0 - 0.04, 5.75, wz, 1.85, 1.48, { withChajja: true, faceSign: -1 });
      box(exteriorStatic, [0.46, 0.08, 2.20], [x0 - 0.22, f2Y + 0.20, wz], creamPlasterMat);
      box(exteriorStatic, [0.045, 0.045, 2.16], [x0 - 0.42, f2Y + 1.06, wz], darkMetalMat);
      for (let rz = wz - 0.96; rz <= wz + 0.96; rz += 0.26) {
        box(exteriorStatic, [0.024, 0.84, 0.024], [x0 - 0.42, f2Y + 0.64, rz], darkMetalMat, { castShadow: false });
      }
    }
    addSplitAC(exteriorStatic, x0 - 0.20, 4.95, z0 + 1.05, -Math.PI * 0.5);
    addRoofTankAndMumty(exteriorStatic, x0, x1, z0, z1, totH, salmonBuildingMat);

    // Keep South facade 100% authentic to step_185_shot_1 (curved crimson `এম টি অফিস` lunette inside arch — NO oversized billboard covering 2F balconies!)
    // Matching Reserve Office crimson plaque on West Avenue facade cleanly below 2F balcony ledge
    addSign(dynamicG, {
      title: 'রিজার্ভ ও এম টি অফিস · জেলা পুলিশ লাইনস্', subtitle: 'RESERVE & MOTOR VEHICLE BRANCH · KHULNA',
      bg: '#991b1b', fg: '#ffffff', accent: '#fde68a', border: '#fef3c7',
    }, [x0 - 0.14, 3.55, cz], -Math.PI * 0.5, 6.2, 0.88, true);

    const adminInt = new THREE.Group();
    adminInt.name = 'PoliceLinesInt_ReserveMT2F';
    // GF Reserve Desk (West bay) & MT Dispatch Counter (Central/East bay) + filing cabinets + waiting benches
    box(adminInt, [1.0, 0.94, 3.6], [280.2, fy + 0.47, cz], walnutWoodMat);
    box(adminInt, [4.8, 0.96, 0.92], [cx, fy + 0.48, z0 + 2.4], walnutWoodMat);
    for (const ax of [284.5, 287.5, 298.5, 301.5]) box(adminInt, [1.5, 2.15, 0.56], [ax, fy + 1.08, z0 + 0.65], wallPanelInsetMat);
    box(adminInt, [3.6, 0.46, 0.56], [283.5, fy + 0.25, z1 - 0.90], walnutWoodMat);
    seats.push(
      { x: 283.5, y: fy + 0.48, z: z1 - 0.96, yaw: Math.PI, label: 'Reserve Office Waiting Bench' },
      { x: cx, y: fy + 0.48, z: z0 + 1.5, yaw: 0, label: 'MT Officer Desk Chair' },
    );
    // 2F Commander Executive Desk & Conference Table
    box(adminInt, [1.35, 0.88, 3.0], [282.0, f2Y + 0.46, cz], walnutWoodMat);
    box(adminInt, [4.6, 0.82, 1.8], [295.0, f2Y + 0.42, cz], walnutWoodMat);
    seats.push({ x: 283.1, y: f2Y + 0.48, z: cz, yaw: -Math.PI * 0.5, label: 'Reserve Commander Executive Chair' });
    for (const flY of [fy, f2Y]) {
      for (const lx of [280.0, 289.0, 298.0, 306.0]) {
        box(adminInt, [1.8, 0.06, 0.18], [lx, flY + 3.45, cz - 2.0], indoorTubeMat);
        addCeilingFan([lx, flY + 3.48, cz + 1.4], adminInt);
      }
    }
    mergeStaticMeshes(adminInt);
    root.add(adminInt);
    interiorGroups.push({ group: adminInt, cx, cz, maxDistSq: 62 * 62, lowDistSq: 26 * 26 });
  }

  // =========================================================================
  // 5D) 3-STORY DIVISIONAL POLICE HOSPITAL (1:1 APR 2026 PHOTO step_104_shot_4!)
  //     Sky-Blue Top Parapet, End Wings & Central Portico Canopy + Crisp Off-White Recessed Facades +
  //     TWO Full-Height Exposed Red-Brown Facing-Brick Piers + Brick 1F South Corner Bay +
  //     Recessed Open Upper Verandahs w/ White Horizontal Pipe Railings + WALKABLE LOBBY & 8-BED WARD!
  // =========================================================================
  {
    const x0 = 236.0, x1 = 260.5, z0 = -488.0, z1 = -436.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, fy = 0.36, gfH = 3.90, totH = 11.55;

    // Dark Charcoal-Grey Base Plinth + Clean Marble Ground Floor + Sky-Blue Flat Central Portico Canopy
    box(exteriorStatic, [x1 - x0 + 0.5, fy, z1 - z0 + 0.5], [cx, fy * 0.5, cz], darkPlinthMat);
    box(exteriorStatic, [x1 - x0 - 0.2, 0.08, z1 - z0 - 0.2], [cx, fy + 0.04, cz], terrazzoFloorMat, { uvScale: 2.2 });
    box(exteriorStatic, [4.6, 0.36, 8.2], [x1 + 2.20, 3.94, cz], hospitalSkyBlueMat);
    box(exteriorStatic, [4.76, 0.14, 8.36], [x1 + 2.20, 4.18, cz], creamPlasterMat);
    addSolidBox(exteriorStatic, x1 + 3.68, x1 + 4.24, cz - 3.55, cz - 2.98, 0, 3.90, creamPlasterMat);
    addSolidBox(exteriorStatic, x1 + 3.68, x1 + 4.24, cz + 2.98, cz + 3.55, 0, 3.90, creamPlasterMat);
    box(exteriorStatic, [0.64, 0.52, 0.66], [x1 + 3.96, 0.26, cz - 3.26], darkPlinthMat);
    box(exteriorStatic, [0.64, 0.52, 0.66], [x1 + 3.96, 0.26, cz + 3.26], darkPlinthMat);
    box(exteriorStatic, [2.5, 0.18, 4.0], [x1 + 1.15, 0.09, cz], slateTileMat);

    // Wide 34m Walkable Ground-Floor Hospital Wing (`x = x0..x1`) + GENUINE DEEP-RECESSED 2F & 3F OPEN VERANDAH CORRIDORS (`x = x0..x1 - 1.42`, exact Apr 2026 step_104_shot_4!)
    const xRecess = x1 - 1.42;
    // North & South End Structural Wings (full-depth solid wings framing the recessed open verandahs!)
    addSolidBox(exteriorStatic, x0, x1, z0, z0 + 3.2, 0, totH, hospitalSkyBlueMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x0, x1, z0 + 3.2, -479.0, 0, gfH, creamPlasterMat, { uvScale: 3.2 });
    addSolidBox(exteriorStatic, x0, xRecess, z0 + 3.2, -479.0, gfH, totH, hospitalShadedRecessMat, { uvScale: 3.2 });
    // South End Wing: Iconic Exposed Red-Brown Facing-Brick 1F Corner Bay (`step_104_shot_4`!) + Sky-Blue Upper End Wing!
    addSolidBox(exteriorStatic, x0, x1, -445.0, z1, 0, gfH, redFacingBrickMat, { uvScale: 2.4 });
    addSolidBox(exteriorStatic, x0, x1, z1 - 3.2, z1, gfH, totH, hospitalSkyBlueMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x0, xRecess, -445.0, z1 - 3.2, gfH, totH, hospitalShadedRecessMat, { uvScale: 3.2 });
    // Central Walkable GF Core (`z = -479..-445`)
    addSolidBox(exteriorStatic, x0, x0 + 0.36, -479.0, -445.0, 0, gfH, creamPlasterMat, { uvScale: 3.2 });
    addSolidBox(exteriorStatic, x1 - 0.36, x1, -479.0, cz - 1.65, 0, gfH, creamPlasterMat, { uvScale: 3.2 });
    addSolidBox(exteriorStatic, x1 - 0.36, x1, cz + 1.65, -445.0, 0, gfH, creamPlasterMat, { uvScale: 3.2 });
    // Upper 2F & 3F Recessed Back Wall (`x = x0..xRecess`) creating authentic 1.42m deep shaded gallery verandahs!
    box(exteriorStatic, [xRecess - x0, totH - gfH, 34.4], [(x0 + xRecess) * 0.5, gfH + (totH - gfH) * 0.5, cz], hospitalShadedRecessMat, { uvScale: 3.2 });
    box(exteriorStatic, [x1 - x0 - 0.6, 0.08, 33.8], [cx, gfH - 0.08, cz], ceilingWhiteMat);
    addDoubleHingedDoorZ({
      x: x1 - 0.18, y: fy + 0.04, zCenter: cz, totalWidth: 3.22, height: 2.68,
      mat: doorGlassMat, label: 'Police Hospital Main Glass Doors', startOpen: true, minY: fy,
    });

    // TWO ICONIC FULL-HEIGHT VERTICAL EXPOSED RED-BROWN FACING-BRICK PIERS FLANKING CENTRAL BAY (step_104_shot_4 Apr 2026!)
    for (const pierZ of [cz - 4.45, cz + 4.45]) {
      box(exteriorStatic, [1.88, totH + 0.92, 1.42], [x1 - 0.36, (totH + 0.92) * 0.5, pierZ], redFacingBrickMat, { uvScale: 2.0 });
      box(exteriorStatic, [1.96, 0.16, 1.50], [x1 - 0.36, totH + 0.98, pierZ], creamPlasterMat);
    }
    // Sky-Blue Top Parapet Band + Patent-Stone Roof Terrace!
    box(exteriorStatic, [x1 - x0 + 0.30, 0.22, z1 - z0 + 0.30], [cx, totH + 0.11, cz], roofPatentMat, { uvScale: 3.0 });
    box(exteriorStatic, [0.34, 0.96, z1 - z0 + 0.36], [x1 + 0.04, totH + 0.68, cz], hospitalSkyBlueMat);
    box(exteriorStatic, [0.34, 0.96, z1 - z0 + 0.36], [x0 - 0.04, totH + 0.68, cz], hospitalSkyBlueMat);
    box(exteriorStatic, [x1 - x0 + 0.36, 0.96, 0.34], [cx, totH + 0.68, z0 - 0.04], hospitalSkyBlueMat);
    box(exteriorStatic, [x1 - x0 + 0.36, 0.96, 0.34], [cx, totH + 0.68, z1 + 0.04], hospitalSkyBlueMat);
    // Deep Sky-Blue Vertical Structural Bay Columns dividing each wing into 2 wide recessed gallery bays (`step_104_shot_4`!)
    const hospColZs = [z0 + 11.8, z1 - 11.8];
    for (const colZ of hospColZs) {
      box(exteriorStatic, [1.56, totH - gfH + 0.2, 0.72], [x1 - 0.64, gfH + (totH - gfH) * 0.5, colZ], hospitalSkyBlueMat);
    }

    // 3 Floors: Projecting Verandah Slabs, Sky-Blue Beams, Low Concrete Parapets + White Horizontal Pipe Railings + Recessed Shaded Windows!
    for (let fl = 0; fl < 3; fl++) {
      const flY = fl === 0 ? fy : (fl * 3.75);
      const bandY = fl === 0 ? (gfH + 0.12) : (fl * 3.75 + 3.68);
      // Full-depth concrete floor slab deck extending to x1 so every open verandah has a real floor & shadowed ceiling!
      if (fl >= 1) {
        box(exteriorStatic, [1.85, 0.22, z1 - z0 - 5.8], [x1 - 0.55, flY + 0.05, cz], creamPlasterMat, { castShadow: false });
      }
      box(exteriorStatic, [0.28, 0.42, z1 - z0 + 0.24], [x1 + 0.04, bandY, cz], hospitalSkyBlueMat);
      box(exteriorStatic, [0.18, 0.26, z1 - z0 + 0.24], [x0 - 0.06, bandY, cz], hospitalSkyBlueMat);
      box(exteriorStatic, [x1 - x0 + 0.24, 0.26, 0.18], [cx, bandY, z0 - 0.06], hospitalSkyBlueMat);
      box(exteriorStatic, [x1 - x0 + 0.24, 0.26, 0.18], [cx, bandY, z1 + 0.06], hospitalSkyBlueMat);

      // Authentic Recessed Upper-Floor Verandah Low Concrete Dwarf Walls + White Steel Pipe Railings (`step_104_shot_4`!)
      if (fl >= 1) {
        for (const [vz0, vz1] of [[z0 + 3.2, cz - 5.15], [cz - 3.75, cz + 3.75], [cz + 5.15, z1 - 3.2]]) {
          const vLen = vz1 - vz0;
          const vCz = (vz0 + vz1) * 0.5;
          box(exteriorStatic, [0.14, 0.54, vLen], [x1 + 0.02, flY + 0.36, vCz], creamPlasterMat, { castShadow: false });
          for (const ry of [0.74, 0.98]) {
            box(exteriorStatic, [0.036, 0.036, vLen], [x1 + 0.04, flY + ry, vCz], whiteSteelMat, { castShadow: false });
          }
          for (let pz = vz0 + 0.5; pz <= vz1 - 0.3; pz += 2.6) {
            cylinder(exteriorStatic, 0.020, 0.022, 0.46, [x1 + 0.04, flY + 0.80, pz], whiteSteelMat, 6);
          }
        }
      }
      const hospWinZs = [z0 + 5.6, z0 + 9.2, z0 + 14.8, z0 + 18.6, cz, z1 - 18.6, z1 - 14.8, z1 - 9.2, z1 - 5.6];
      for (const wz of hospWinZs) {
        if (fl === 0 && Math.abs(wz - cz) < 3.4) continue;
        // 1F windows sit on outer face `x1 + 0.04`; 2F & 3F windows sit DEEPLY RECESSED inside the shaded verandah at `xRecess + 0.04`!
        const winX = fl === 0 ? (x1 + 0.04) : (xRecess + 0.04);
        addDetailedWindow(exteriorStatic, 'Z', winX, fl * 3.75 + 2.08, wz, 2.22, 1.52, { withChajja: fl === 0, faceSign: 1 });
      }
      if (fl >= 1) {
        addSplitAC(exteriorStatic, xRecess + 0.22, fl * 3.75 + 1.40, z0 + 6.8, Math.PI * 0.5);
        addSplitAC(exteriorStatic, xRecess + 0.22, fl * 3.75 + 1.40, z1 - 6.8, Math.PI * 0.5);
      }
    }
    // Exterior grey PVC rainwater downpipes on Hospital façade (`step_104_shot_8`)
    for (const pz of [z0 + 3.0, z1 - 3.0]) {
      cylinder(exteriorStatic, 0.055, 0.055, totH + 0.4, [x1 + 0.14, totH * 0.5, pz], pvcPipeMat, 8);
    }
    addRoofTankAndMumty(exteriorStatic, x0, x1, z0, z1, totH, creamPlasterMat);
    // Clean authentic Sky-Blue Portico Fascia Signboard (`step_104_shot_4.png` — NO floating 2F red cross!)
    addSign(dynamicG, { title: 'বিভাগীয় পুলিশ হাসপাতাল, খুলনা', subtitle: 'DIVISIONAL POLICE HOSPITAL · KHULNA', bg: '#72b7db', fg: '#0f294a', accent: '#1e3a5f', border: '#e0f2fe', width: 1024, height: 240 }, [x1 + 4.62, 4.00, cz], Math.PI * 0.5, 6.8, 1.02, true);
    addSign(dynamicG, { title: 'জরুরি বিভাগ · EMERGENCY', subtitle: '২৪ ঘণ্টা সেবা · 24/7', bg: '#b91c1c', fg: '#ffffff', accent: '#fef08a', border: '#ffffff', width: 512, height: 180 }, [x1 + 4.30, 2.75, cz - 3.26], Math.PI * 0.5, 1.55, 0.50, true);
    for (const rz of [cz - 1.95, cz + 1.95]) {
      rodBetween(exteriorStatic, [x1 + 0.1, 1.12, rz], [x1 + 2.35, 0.90, rz], 0.025, chromeMat, 6);
      cylinder(exteriorStatic, 0.022, 0.022, 0.92, [x1 + 2.35, 0.46, rz], chromeMat, 6);
    }

    const hospInt = new THREE.Group();
    hospInt.name = 'PoliceLinesInt_Hospital';
    box(hospInt, [0.90, 1.05, 5.2], [x1 - 5.2, fy + 0.54, cz], creamPlasterMat);
    box(hospInt, [0.98, 0.08, 5.3], [x1 - 5.2, fy + 1.10, cz], hospitalSkyBlueMat);
    box(hospInt, [1.8, 0.86, 1.1], [250.0, fy + 0.45, -474.5], walnutWoodMat);
    seats.push({ x: 250.0, y: fy + 0.46, z: -473.2, yaw: Math.PI, label: 'Hospital Doctor Chair' });
    for (const wz of [cz - 5.6, cz + 5.6]) {
      box(hospInt, [3.0, 0.44, 0.56], [x1 - 3.2, fy + 0.24, wz], hospitalTealMat);
      seats.push({ x: x1 - 3.2, y: fy + 0.46, z: wz, yaw: Math.PI * 0.5, label: 'Police Hospital Waiting Bench' });
    }
    for (let bz = -476.0; bz <= -448.0; bz += 3.8) {
      box(hospInt, [2.15, 0.42, 0.96], [x0 + 2.1, fy + 0.28, bz], whiteSteelMat);
      box(hospInt, [2.05, 0.18, 0.88], [x0 + 2.1, fy + 0.56, bz], veinedMarbleMat);
      box(hospInt, [0.35, 0.14, 0.62], [x0 + 1.35, fy + 0.70, bz], hospitalSkyBlueMat);
      box(hospInt, [2.2, 1.45, 0.05], [x0 + 2.1, fy + 1.32, bz + 1.85], hospitalTealMat);
    }
    for (const lx of [243.0, 251.5, 257.0]) {
      for (const lz of [-472.0, -462.0, -452.0]) {
        box(hospInt, [2.2, 0.06, 0.22], [lx, gfH - 0.14, lz], indoorTubeMat);
      }
      addCeilingFan([lx, gfH - 0.10, -457.0], hospInt);
      addCeilingFan([lx, gfH - 0.10, -467.0], hospInt);
    }
    mergeStaticMeshes(hospInt);
    root.add(hospInt);
    interiorGroups.push({ group: hospInt, cx, cz, maxDistSq: 60 * 60, lowDistSq: 24 * 24 });
  }

  // =========================================================================
  // 5E) POLICE CANTEEN (1:1 step_104_shot_8 Warm Ochre-Yellow Plaster + WALKABLE!)
  // =========================================================================
  {
    const x0 = 250.5, x1 = 262.0, z0 = -431.0, z1 = -419.5;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, fy = 0.24, h = 3.60;
    box(exteriorStatic, [x1 - x0 + 0.4, fy, z1 - z0 + 0.4], [cx, fy * 0.5, cz], darkPlinthMat);
    box(exteriorStatic, [x1 - x0, 0.06, z1 - z0], [cx, fy + 0.03, cz], terrazzoFloorMat, { uvScale: 1.8 });
    addSolidBox(exteriorStatic, x0, x0 + 0.26, z0, z1, 0, h, ochreCanteenMat);
    addSolidBox(exteriorStatic, x0, x1, z0, z0 + 0.26, 0, h, ochreCanteenMat);
    addSolidBox(exteriorStatic, x0, x1, z1 - 0.26, z1, 0, h, ochreCanteenMat);
    addSolidBox(exteriorStatic, x1 - 0.26, x1, z0, cz - 1.4, 0, h, ochreCanteenMat);
    addSolidBox(exteriorStatic, x1 - 0.26, x1, cz + 1.4, z1, 0, h, ochreCanteenMat);
    box(exteriorStatic, [x1 - x0 + 0.6, 0.22, z1 - z0 + 0.6], [cx, h + 0.11, cz], roofPatentMat);
    box(exteriorStatic, [x1 - x0 - 0.4, 0.08, z1 - z0 - 0.4], [cx, h - 0.06, cz], ceilingWhiteMat);
    const awn = box(exteriorStatic, [2.2, 0.10, z1 - z0], [x1 + 1.0, 2.88, cz], galvRoofMat);
    awn.rotation.z = -0.18;
    addDetailedWindow(exteriorStatic, 'Z', x1 + 0.04, 1.80, z0 + 2.4, 1.55, 1.25, { withChajja: false, faceSign: 1 });
    addDetailedWindow(exteriorStatic, 'Z', x1 + 0.04, 1.80, z1 - 2.4, 1.55, 1.25, { withChajja: false, faceSign: 1 });
    addSign(dynamicG, { title: 'পুলিশ ক্যান্টিন · জেলা পুলিশ লাইনস্', subtitle: 'POLICE CANTEEN · TEA, SINGARA & MEALS', bg: '#991b1b', fg: '#ffffff', accent: '#fde047', border: '#fde047' }, [x1 + 0.16, 3.28, cz], Math.PI * 0.5, 5.4, 0.90, true);

    const cantInt = new THREE.Group();
    cantInt.name = 'PoliceLinesInt_Canteen';
    box(cantInt, [1.05, 1.08, 4.6], [x0 + 2.1, fy + 0.56, cz - 1.4], canteenCounterPhotoMat);
    box(cantInt, [1.05, 1.08, 3.2], [x0 + 2.1, fy + 0.56, cz + 2.8], teaStallPhotoMat);
    box(cantInt, [0.78, 2.10, 0.88], [x0 + 0.72, fy + 1.06, z0 + 1.2], visicoolerPhotoMat);
    for (const tz of [cz - 2.8, cz, cz + 2.8]) {
      box(cantInt, [1.45, 0.07, 0.90], [cx + 1.6, fy + 0.76, tz], walnutWoodMat);
      cylinder(cantInt, 0.06, 0.08, 0.74, [cx + 1.6, fy + 0.37, tz], darkMetalMat, 8);
      seats.push({ x: cx + 1.6, y: fy + 0.45, z: tz - 0.68, yaw: 0, label: 'Police Canteen Dining Chair' });
    }
    box(cantInt, [2.4, 0.06, 0.22], [cx, h - 0.14, cz - 2.2], indoorTubeMat);
    box(cantInt, [2.4, 0.06, 0.22], [cx, h - 0.14, cz + 2.2], indoorTubeMat);
    addCeilingFan([cx, h - 0.10, cz], cantInt);
    mergeStaticMeshes(cantInt);
    root.add(cantInt);
    interiorGroups.push({ group: cantInt, cx, cz, maxDistSq: 50 * 50, lowDistSq: 22 * 22 });
  }

  // =========================================================================
  // 5F) REAL NATURAL BANGLADESHI OPEN FIELD (`খুলনা জেলা পুলিশ লাইনস্ মাঠ`)
  //     Matched 1:1 to real Apr 2026 Hospital & Satellite photos (step_104_shot_4 & step_495_shot_1_compound_sat_18_5z):
  //     Wide open organic patchy Durba grass & sun-baked sandy-khaki earth field — ZERO white football lines,
  //     ZERO center circle, ZERO red canopy stage, ZERO giant flags, ZERO bleachers, ZERO stadium floodlights!
  // =========================================================================
  {
    const px0 = 271.2, px1 = 335.2, pz0 = -485.0, pz1 = -412.2;
    const pcx = (px0 + px1) * 0.5, pcz = (pz0 + pz1) * 0.5;
    const pw = px1 - px0, pd = pz1 - pz0;

    // Single seamless 1024×1024 0..1 mapped natural Bangladeshi field plane (ZERO grid tiling seams, ZERO painted chalk lines!)
    const fieldGeo = new THREE.PlaneGeometry(pw, pd);
    fieldGeo.rotateX(-Math.PI * 0.5);
    const fieldMesh = new THREE.Mesh(fieldGeo, realFieldMat);
    fieldMesh.position.set(pcx, 0.036, pcz);
    fieldMesh.castShadow = false;
    fieldMesh.receiveShadow = true;
    roadStatic.add(fieldMesh);

    // Natural lush grass lawn filling the tree-shaded northern strip behind Reserve/MT Office (`x = 285..347, z = -516.8..-501.0`)
    box(roadStatic, [62.0, 0.04, 16.0], [316.0, 0.008, -509.0], paradeGrassMat, { castShadow: false, uvScale: 7.5 });
  }

  // =========================================================================
  // 5G) OPEN CORRUGATED-TIN MOTOR WORKSHOP SHED & EAST PALE-YELLOW QUARTER (step_185_shot_4 & step_166!)
  // =========================================================================
  {
    // Open Steel-Truss Corrugated Vehicle Shed along East Wall (slender rust-red steel posts, 100% open & natural!)
    const shedRoof = box(exteriorStatic, [11.2, 0.14, 68.0], [341.0, 4.10, -458.0], galvRoofMat, { uvScale: 2.8 });
    shedRoof.rotation.z = 0.08;
    for (let sz = -490.0; sz <= -426.0; sz += 8.0) {
      cylinder(exteriorStatic, 0.075, 0.085, 3.92, [335.9, 1.96, sz], rustBracketMat, 8);
      cylinder(exteriorStatic, 0.075, 0.085, 4.42, [346.1, 2.21, sz], rustBracketMat, 8);
      rodBetween(exteriorStatic, [335.9, 3.80, sz], [346.1, 4.28, sz], 0.045, rustBracketMat, 6);
      rodBetween(exteriorStatic, [335.9, 3.30, sz], [341.0, 4.02, sz], 0.030, rustBracketMat, 5);
    }
    // Authentic 2-Story Pale-Yellow & Maroon-Trimmed Police Barrack Quarter inside East Wall (1:1 step_166.png!)
    addSolidBox(exteriorStatic, 333.5, 346.0, -424.0, -404.0, 0, 6.8, paleYellowMat, { uvScale: 2.8 });
    box(exteriorStatic, [12.9, 0.34, 20.5], [339.75, 0.17, -414.0], darkPlinthMat);
    box(exteriorStatic, [12.9, 0.24, 20.5], [339.75, 3.45, -414.0], barrackMaroonMat);
    box(exteriorStatic, [12.9, 0.22, 20.5], [339.75, 6.72, -414.0], barrackMaroonMat);
    box(exteriorStatic, [12.8, 0.18, 20.4], [339.75, 6.88, -414.0], roofPatentMat, { uvScale: 2.6 });
    for (let wz = -421.0; wz <= -407.0; wz += 4.5) {
      addDetailedWindow(exteriorStatic, 'Z', 333.46, 1.75, wz, 1.65, 1.38, { withChajja: true, faceSign: -1 });
      addDetailedWindow(exteriorStatic, 'Z', 333.46, 5.10, wz, 1.65, 1.38, { withChajja: true, faceSign: -1 });
    }
  }

  // =========================================================================
  // 5H) U-SHAPED HERITAGE PALE-YELLOW & MAROON PITCHED-ROOF BARRACKS & MOTOR WORKSHOP (1:1 step_166 + step_185_shot_4!)
  //     NO MORE BLANK ZEBRA WALLS: Full Grilled Windows, Chajjas, Maroon Horizontal Bands, Pilasters & Brick Plinths!
  // =========================================================================
  {
    const bx0 = 280.0, bx1 = 338.0, bz0 = -412.0, bz1 = -360.0;
    const bcx = (bx0 + bx1) * 0.5, bcz = (bz0 + bz1) * 0.5, bh = 4.15, fy = 0.28;

    box(roadStatic, [40.0, 0.06, 36.0], [bcx, 0.015, bcz + 4.0], paradeGrassMat, { castShadow: false, uvScale: 5.5 });
    box(roadStatic, [38.0, 0.08, 2.6], [bcx, 0.025, bcz + 4.0], forecourtPaverMat, { castShadow: false, uvScale: 2.2 });
    box(roadStatic, [2.6, 0.08, 34.0], [bcx, 0.025, bcz + 4.0], forecourtPaverMat, { castShadow: false, uvScale: 2.2 });

    const addPitchedRoof = (cx, cz, w, d, baseY, ridgeAlongX = true) => {
      const pitch = 0.28;
      if (ridgeAlongX) {
        const slopeW = d * 0.55;
        const s1 = box(exteriorStatic, [w + 0.9, 0.16, slopeW], [cx, baseY + slopeW * Math.sin(pitch) * 0.5, cz - d * 0.24], rustRoofMat, { uvScale: 2.6 });
        s1.rotation.x = -pitch;
        const s2 = box(exteriorStatic, [w + 0.9, 0.16, slopeW], [cx, baseY + slopeW * Math.sin(pitch) * 0.5, cz + d * 0.24], rustRoofMat, { uvScale: 2.6 });
        s2.rotation.x = pitch;
        box(exteriorStatic, [w + 0.92, 0.18, 0.26], [cx, baseY + slopeW * Math.sin(pitch) + 0.02, cz], rustBracketMat);
      } else {
        const slopeW = w * 0.55;
        const s1 = box(exteriorStatic, [slopeW, 0.16, d + 0.9], [cx - w * 0.24, baseY + slopeW * Math.sin(pitch) * 0.5, cz], rustRoofMat, { uvScale: 2.6 });
        s1.rotation.z = pitch;
        const s2 = box(exteriorStatic, [slopeW, 0.16, d + 0.9], [cx + w * 0.24, baseY + slopeW * Math.sin(pitch) * 0.5, cz], rustRoofMat, { uvScale: 2.6 });
        s2.rotation.z = -pitch;
        box(exteriorStatic, [0.26, 0.18, d + 0.92], [cx, baseY + slopeW * Math.sin(pitch) + 0.02, cz], rustBracketMat);
      }
    };

    // North Wing — Walkable Motor Workshop (Pale-Yellow Heritage Plaster + Maroon Horizontal Bands + Grilled North Windows!)
    box(exteriorStatic, [58.2, fy, 11.2], [bcx, fy * 0.5, -406.5], brickOldMat, { uvScale: 2.6 });
    addSolidBox(exteriorStatic, bx0, bx1, bz0, bz0 + 0.28, 0, bh, paleYellowMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, bx0, bx0 + 0.28, bz0, -401.0, 0, bh, paleYellowMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, bx1 - 0.28, bx1, bz0, -401.0, 0, bh, paleYellowMat, { uvScale: 3.0 });
    box(exteriorStatic, [58.3, 0.22, 0.12], [bcx, 0.96, bz0 - 0.05], barrackMaroonMat, { castShadow: false });
    box(exteriorStatic, [58.3, 0.24, 0.14], [bcx, bh - 0.20, bz0 - 0.06], barrackMaroonMat, { castShadow: false });
    for (let px = bx0 + 0.2; px <= bx1 - 0.1; px += 7.25) {
      box(exteriorStatic, [0.34, bh, 0.18], [px, bh * 0.5, bz0 - 0.06], creamPlasterMat, { castShadow: false });
    }
    for (let wx = bx0 + 3.8; wx <= bx1 - 3.6; wx += 7.25) {
      addDetailedWindow(exteriorStatic, 'X', wx, 2.08, bz0 - 0.05, 1.95, 1.42, { withChajja: true, faceSign: -1 });
      box(exteriorStatic, [1.55, 0.34, 0.10], [wx, 3.44, bz0 - 0.04], darkMetalMat, { castShadow: false });
    }
    for (let colX = bx0 + 2.0; colX <= bx1 - 2.0; colX += 7.6) addSolidBox(exteriorStatic, colX - 0.24, colX + 0.24, -401.4, -400.9, 0, bh, paleYellowMat);
    addPitchedRoof(bcx, -406.5, 58.2, 11.6, bh, true);
    addSign(dynamicG, { title: 'মোটর ওয়ার্কশপ ও পুলিশ ব্যারাক · খুলনা জেলা', subtitle: 'DISTRICT POLICE MOTOR WORKSHOP & BARRACKS', bg: '#132458', fg: '#ffffff', accent: '#facc15', border: '#ffffff', width: 1024, height: 240 }, [bcx, 3.65, -400.7], 0, 9.2, 1.12, true);

    // West Wing — Walkable Police Barrack Dormitory (Full Grilled Windows, Chajjas, Pilasters & Maroon Bands facing Pond & Main Avenue!)
    box(exteriorStatic, [10.2, fy, 41.2], [285.0, fy * 0.5, -380.5], brickOldMat, { uvScale: 2.4 });
    box(exteriorStatic, [9.6, 0.06, 40.6], [285.0, fy + 0.03, -380.5], slateTileMat, { uvScale: 2.0 });
    addSolidBox(exteriorStatic, bx0, bx0 + 0.30, -401.0, bz1, 0, bh, paleYellowMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, bx0, 290.0, bz1 - 0.30, bz1, 0, bh, paleYellowMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, 289.7, 290.0, -401.0, -384.0, 0, bh, paleYellowMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, 289.7, 290.0, -379.0, bz1, 0, bh, paleYellowMat, { uvScale: 3.0 });
    box(exteriorStatic, [0.12, 0.22, 52.2], [bx0 - 0.05, 0.96, bcz], barrackMaroonMat, { castShadow: false });
    box(exteriorStatic, [0.14, 0.24, 52.2], [bx0 - 0.06, bh - 0.20, bcz], barrackMaroonMat, { castShadow: false });
    for (let pz = bz0 + 0.4; pz <= bz1 - 0.2; pz += 6.4) {
      box(exteriorStatic, [0.18, bh, 0.34], [bx0 - 0.06, bh * 0.5, pz], creamPlasterMat, { castShadow: false });
    }
    for (let wz = bz0 + 3.6; wz <= bz1 - 3.2; wz += 6.4) {
      addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.05, 2.08, wz, 1.85, 1.42, { withChajja: true, faceSign: -1 });
      box(exteriorStatic, [0.10, 0.34, 1.45], [bx0 - 0.04, 3.44, wz], darkMetalMat, { castShadow: false });
    }
    for (let wz = -398.0; wz <= -364.0; wz += 5.5) if (Math.abs(wz + 381.5) >= 3.0) addDetailedWindow(exteriorStatic, 'Z', 290.02, 2.0, wz, 1.55, 1.38, { withChajja: true, faceSign: 1 });
    addDetailedWindow(exteriorStatic, 'X', 285.0, 2.05, bz1 + 0.04, 1.95, 1.42, { withChajja: true, faceSign: 1 });
    addPitchedRoof(285.0, -380.5, 10.6, 41.2, bh, false);

    // East Wing — 100% WALKABLE Police Barrack Dormitory (Matching Pale-Yellow, Maroon Bands & Full Grilled Windows!)
    box(exteriorStatic, [10.2, fy, 41.2], [333.0, fy * 0.5, -380.5], brickOldMat, { uvScale: 2.4 });
    box(exteriorStatic, [9.6, 0.06, 40.6], [333.0, fy + 0.03, -380.5], slateTileMat, { uvScale: 2.0 });
    addSolidBox(exteriorStatic, bx1 - 0.30, bx1, -401.0, bz1, 0, bh, paleYellowMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, 328.0, bx1, bz1 - 0.30, bz1, 0, bh, paleYellowMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, 328.0, 328.3, -401.0, -384.0, 0, bh, paleYellowMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, 328.0, 328.3, -379.0, bz1, 0, bh, paleYellowMat, { uvScale: 3.0 });
    box(exteriorStatic, [0.12, 0.22, 52.2], [bx1 + 0.05, 0.96, bcz], barrackMaroonMat, { castShadow: false });
    box(exteriorStatic, [0.14, 0.24, 52.2], [bx1 + 0.06, bh - 0.20, bcz], barrackMaroonMat, { castShadow: false });
    for (let wz = bz0 + 3.6; wz <= bz1 - 3.2; wz += 6.4) {
      addDetailedWindow(exteriorStatic, 'Z', bx1 + 0.05, 2.08, wz, 1.85, 1.42, { withChajja: true, faceSign: 1 });
    }
    for (let wz = -398.0; wz <= -364.0; wz += 5.5) if (Math.abs(wz + 381.5) >= 3.0) addDetailedWindow(exteriorStatic, 'Z', 327.96, 2.0, wz, 1.55, 1.38, { withChajja: true, faceSign: -1 });
    addDetailedWindow(exteriorStatic, 'X', 333.0, 2.05, bz1 + 0.04, 1.95, 1.42, { withChajja: true, faceSign: 1 });
    addPitchedRoof(333.0, -380.5, 10.6, 41.2, bh, false);

    const barrackInt = new THREE.Group();
    barrackInt.name = 'PoliceLinesInt_BarracksWorkshop';
    for (const wx of [292.0, 304.0, 316.0, 328.0]) {
      box(barrackInt, [3.6, 0.90, 0.85], [wx, fy + 0.45, bz0 + 0.95], walnutWoodMat);
      box(barrackInt, [2.4, 0.06, 0.22], [wx, bh - 0.18, -406.0], indoorTubeMat);
    }
    for (const [bunkX, lockX, fanX] of [[282.4, 284.2, 285.5], [335.4, 333.6, 332.5]]) {
      for (let bz = -396.5; bz <= -364.5; bz += 4.2) {
        box(barrackInt, [2.15, 0.08, 0.96], [bunkX, fy + 0.50, bz], darkMetalMat);
        box(barrackInt, [2.05, 0.16, 0.88], [bunkX, fy + 0.62, bz], policeBlueGateMat);
        box(barrackInt, [2.15, 0.08, 0.96], [bunkX, fy + 1.56, bz], darkMetalMat);
        box(barrackInt, [2.05, 0.16, 0.88], [bunkX, fy + 1.68, bz], policeBlueGateMat);
        for (const lx of [bunkX - 1.02, bunkX + 1.02]) for (const lz of [bz - 0.46, bz + 0.46]) box(barrackInt, [0.05, 2.05, 0.05], [lx, fy + 1.02, lz], darkMetalMat);
        box(barrackInt, [0.68, 0.44, 0.46], [lockX, fy + 0.22, bz], rustBracketMat);
        if (Math.abs(bz + 381) < 6) seats.push({ x: bunkX, y: fy + 0.72, z: bz, yaw: bunkX < 300 ? Math.PI * 0.5 : -Math.PI * 0.5, label: 'Police Barrack Bunk' });
      }
      for (const fz of [-392.0, -380.0, -368.0]) {
        box(barrackInt, [0.20, 0.06, 2.2], [fanX, bh - 0.18, fz], indoorTubeMat);
      }
      for (const fz of [-386.0, -374.0]) {
        addCeilingFan([fanX, bh - 0.14, fz], barrackInt);
      }
    }
    mergeStaticMeshes(barrackInt);
    root.add(barrackInt);
    interiorGroups.push({ group: barrackInt, cx: bcx, cz: bcz, maxDistSq: 68 * 68, lowDistSq: 26 * 26 });
  }

  // =========================================================================
  // 5I) POLICE LINE POND (পুলিশ লাইন পুকুর — Cleanly Contained Hyper-Water + Brick/Concrete Coping + Stepped Ghat!)
  // =========================================================================
  {
    const x0 = 238.5, x1 = 262.6, z0 = -410.0, z1 = -360.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, w = x1 - x0, d = z1 - z0;
    box(roadStatic, [w + 0.6, 0.12, d + 0.6], [cx, -0.45, cz], drainDarkMat, { castShadow: false });
    const pondMat = waterHub
      ? waterHub.createWaterMaterial('pond', { polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
      : registerMat(new THREE.MeshPhysicalMaterial({ color: 0x1d4d3e, roughness: 0.14, metalness: 0.06, clearcoat: 0.92, transparent: true, opacity: 0.94 }));
    const pondMesh = new THREE.Mesh(createSubdividedRectWaterGeometry(w - 0.4, d - 0.4, 32, 42), pondMat);
    pondMesh.position.set(cx, 0.02, cz);
    pondMesh.receiveShadow = true;
    dynamicG.add(pondMesh);

    // Brick Embankments + Damp Dark Waterline Base + Smooth Concrete Coping Cap
    box(exteriorStatic, [w + 2.0, 0.42, 0.98], [cx, 0.18, z0 - 0.48], brickOldMat, { uvScale: 2.0 });
    box(exteriorStatic, [w + 2.0, 0.42, 0.98], [cx, 0.18, z1 + 0.48], brickOldMat, { uvScale: 2.0 });
    box(exteriorStatic, [0.98, 0.42, d + 1.8], [x0 - 0.48, 0.18, cz], brickOldMat, { uvScale: 2.0 });
    box(exteriorStatic, [0.98, 0.42, d + 1.8], [x1 + 0.48, 0.18, cz], brickOldMat, { uvScale: 2.0 });
    box(exteriorStatic, [w + 2.1, 0.09, 1.06], [cx, 0.42, z0 - 0.48], wallPanelInsetMat, { castShadow: false });
    box(exteriorStatic, [w + 2.1, 0.09, 1.06], [cx, 0.42, z1 + 0.48], wallPanelInsetMat, { castShadow: false });
    box(exteriorStatic, [1.06, 0.09, d + 1.9], [x0 - 0.48, 0.42, cz], wallPanelInsetMat, { castShadow: false });
    box(exteriorStatic, [1.06, 0.09, d + 1.9], [x1 + 0.48, 0.42, cz], wallPanelInsetMat, { castShadow: false });
    box(exteriorStatic, [w + 0.2, 0.18, 0.12], [cx, 0.06, z0 + 0.02], darkPlinthMat, { castShadow: false });
    box(exteriorStatic, [w + 0.2, 0.18, 0.12], [cx, 0.06, z1 - 0.02], darkPlinthMat, { castShadow: false });
    box(exteriorStatic, [0.12, 0.18, d + 0.2], [x0 + 0.02, 0.06, cz], darkPlinthMat, { castShadow: false });
    box(exteriorStatic, [0.12, 0.18, d + 0.2], [x1 - 0.02, 0.06, cz], darkPlinthMat, { castShadow: false });

    // Modest Stepped Concrete Ghat + Simple Dark-Steel Safety Handrail + 2 Weathered Concrete Lakeside Benches (NO tourist marble railing!)
    for (let st = 0; st < 5; st++) box(exteriorStatic, [0.60, 0.24, 7.6], [x1 - st * 0.48, 0.26 - st * 0.11, -385.0], weatheredConcreteMat);
    for (const gz of [-389.0, -381.0]) {
      box(exteriorStatic, [0.34, 0.64, 0.34], [x1 + 0.48, 0.32, gz], weatheredConcreteMat);
      rodBetween(exteriorStatic, [x1 + 0.35, 0.78, gz], [x1 - 2.0, 0.34, gz], 0.026, darkMetalMat, 6);
    }
    for (const bz of [-398.0, -372.0]) {
      box(exteriorStatic, [0.54, 0.44, 2.2], [x1 + 1.08, 0.22, bz], weatheredConcreteMat);
      seats.push({ x: x1 + 1.08, y: 0.46, z: bz, yaw: -Math.PI * 0.5, label: 'Police Line Pond Bench' });
    }
  }

  // =========================================================================
  // 6. BRAND-NEW DEDICATED KHULNA POLICE LINES 3D BOTANICAL TREES & SHRUBS!
  //    7 distinct real species — ALL crisp alphaMode: MASK (depthWrite: true, ZERO x-ray windows, ZERO BLEND halos!):
  //    Supari Palm, Mehogoni, Heritage Koroi RainTree, Kanthal Jackfruit, Krishnachura Flame, Mosque Kamini Shrub & Coconut Palm!
  // =========================================================================
  const shadeSpots = [];
  const leafSpots = [];
  {
    const add3D = (url, x, y, z, h, rotY = 0, opts = {}) => tripoFoliage.add(url, x, y, z, h, rotY, { castShadow: false, maxDist: 170, ...opts });
    const addHQPalm = (tx, tz, h = 12.2, rotY = 0) => {
      const ox = -0.0666 * h;
      const oz = -0.0037 * h;
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      const px = tx - (ox * c + oz * s);
      const pz = tz - (-ox * s + oz * c);
      add3D(HQ_COCONUT_PALM_URL, px, 0.0, pz, h, rotY, { scaleXZ: 1.0, maxDist: 180 });
      shadeSpots.push([tx, tz, 3.2]);
    };
    const addSupari = (tx, tz, h = 10.6, rotY = 0) => {
      add3D(PL_SUPARI_PALM_URL, tx, 0.0, tz, h, rotY, { scaleXZ: 1.0, maxDist: 175 });
      shadeSpots.push([tx, tz, 2.2]);
    };

    // Real Khulna Coconut Palms along Avenue, Hospital Field Foreground (step_104_shot_4!) & Behind MT Office (step_185_shot_1!)
    const avenuePalms = [
      [272.2, -511.8, 12.8, 0.4], [272.2, -504.5, 11.8, 1.9], [272.4, -472.0, 12.4, 4.7],
      [263.8, -515.4, 12.4, 1.1], [263.8, -470.0, 11.8, 2.6], [263.8, -434.0, 11.4, 5.1],
      // Extra real compound palms behind MT Office & Motor Shed (cleanly clear of MT wall z=-501!)
      [285.5, -503.8, 13.0, 2.3], [309.5, -504.2, 12.6, 0.9], [338.0, -504.2, 12.2, 3.8],
      [252.0, -412.5, 11.8, 1.5], [240.0, -356.5, 12.4, 4.2],
    ];
    avenuePalms.forEach(([x, z, h, r]) => addHQPalm(x, z, h, r));

    // Real Tall Slender Bangladeshi Supari / Betel Nut Palms (step_104_shot_8 Hospital front, step_92 Mosque & Pond!)
    const supariSpots = [
      [263.5, -484.5, 11.2, 0.5], [263.5, -476.5, 10.4, 2.2],
      [247.3, -509.6, 10.8, 1.4], [247.3, -503.8, 10.2, 3.7],
      [272.8, -422.5, 10.6, 4.9], [263.6, -404.0, 10.4, 0.8],
      [263.6, -365.0, 11.0, 2.9], [316.0, -503.5, 10.8, 5.2],
      [330.0, -414.5, 10.4, 1.7],
    ];
    supariSpots.forEach(([x, z, h, r]) => addSupari(x, z, h, r));

    // Authentic Police Lines Compound Broadleaf Trees (Mehogoni, Heritage Koroi RainTree & Kanthal Jackfruit — ZERO Town Mosque clones!)
    const compoundTrees = [
      // Right beside Main Avenue between Hospital, MT Office & Field (directly matches step_104_shot_4 & step_104_shot_8!)
      [272.8, -482.5, 8.6, PL_MEHGANI_URL, 0.6, 0.96],
      [273.0, -445.5, 9.6, PL_KOROI_RAINTREE_URL, 1.8, 1.02],
      [272.8, -431.5, 8.4, PL_KANTHAL_URL, 3.1, 0.96],
      [263.2, -451.5, 8.2, PL_MEHGANI_URL, 2.4, 0.94],
      [263.2, -472.5, 7.8, PL_MEHGANI_URL, 4.1, 0.92],
      [263.0, -439.5, 7.6, PL_KANTHAL_URL, 5.0, 0.92],
      // Dense Mature North Strip & Upper Jessore Rd Overhanging Canopy (step_26 & satellite!)
      [291.5, -511.5, 10.4, PL_KOROI_RAINTREE_URL, 0.8, 1.05],
      [304.5, -512.0, 9.4, PL_MEHGANI_URL, 2.1, 0.98],
      [318.0, -511.0, 10.2, PL_KANTHAL_URL, 3.6, 0.98],
      [331.0, -512.5, 10.6, PL_KOROI_RAINTREE_URL, 4.9, 1.04],
      [343.5, -513.0, 9.6, PL_MEHGANI_URL, 1.2, 0.96],
      [325.5, -497.5, 9.2, PL_KANTHAL_URL, 2.7, 0.95],
      [287.5, upperJessoreCenterZ(287.5) + 9.2, 9.6, PL_KOROI_RAINTREE_URL, 1.1, 1.02],
      [322.0, upperJessoreCenterZ(322.0) + 9.2, 9.4, PL_MEHGANI_URL, 3.4, 0.96],
      [236.5, upperJessoreCenterZ(236.5) + 9.2, 9.8, PL_KOROI_RAINTREE_URL, 0.5, 1.02],
      // Pond North, West & South Bank Lush Shade Canopy + Barracks Courtyard
      [245.5, -413.5, 8.8, PL_KANTHAL_URL, 1.5, 0.96],
      [257.5, -413.0, 8.6, PL_MEHGANI_URL, 4.0, 0.94],
      [236.0, -356.0, 10.2, PL_KOROI_RAINTREE_URL, 2.2, 1.02],
      [252.5, -356.2, 8.8, PL_KANTHAL_URL, 0.9, 0.96],
      [308.0, -356.5, 9.4, PL_MEHGANI_URL, 3.3, 0.96],
      [324.0, -356.5, 9.8, PL_KOROI_RAINTREE_URL, 5.1, 1.00],
      // East Motor Workshop Rear Backdrop Trees cleanly behind corrugated roof edge (`x = 347.6`, overhanging roof like step_185_shot_4!)
      [347.8, -484.0, 10.2, PL_KOROI_RAINTREE_URL, 1.4, 0.96],
      [347.6, -460.0, 9.8, PL_MEHGANI_URL, 2.9, 0.94],
      [347.4, -436.0, 10.0, PL_KANTHAL_URL, 4.5, 0.94],
    ];
    for (const [x, z, h, url, r, sxz] of compoundTrees) {
      add3D(url, x, 0.0, z, h, r, { scaleXZ: sxz });
      shadeSpots.push([x, z, h * 0.44]);
      leafSpots.push([x, z, h * 0.40, 14, [0x587f34, 0x9b893c, 0x6f9642]]);
    }

    // Authentic Row of Compact Mosque Courtyard Kamini Shrubs + Leafy Plants inside MT Striped Planters (step_92 & step_185_shot_1!)
    const mosqueShrubSpots = [
      [262.6, -508.8, 1.55, 0.4], [262.6, -506.4, 1.65, 1.9],
      [262.6, -500.4, 1.60, 3.2], [262.6, -498.4, 1.48, 4.6],
      [258.4, -496.0, 1.52, 1.1], [250.2, -496.0, 1.60, 2.8],
      // Neat Kamini shrubs flanking MT & Reserve Office front & Hospital north/south corners
      [281.5, -488.0, 1.50, 0.7], [304.5, -488.0, 1.55, 2.5],
      [261.8, -486.0, 1.65, 3.9], [261.8, -438.0, 1.60, 5.1],
    ];
    for (const [x, z, h, r] of mosqueShrubSpots) {
      add3D(PL_MOSQUE_SHRUB_URL, x, 0.0, z, h, r, { scaleXZ: 1.0, maxDist: 105 });
    }
    // Lush ornamental green plants growing straight out of the MT & Reserve Office red-and-white striped planters (step_185_shot_1!)
    for (const [px, pz, r] of [
      [287.6, -488.62, 0.3], [288.6, -488.62, 1.8], [289.6, -488.62, 3.4],
      [296.4, -488.62, 0.9], [297.4, -488.62, 2.4], [298.4, -488.62, 4.1],
      [273.86, -498.3, 1.2], [273.86, -491.7, 3.8],
    ]) {
      add3D(PL_MOSQUE_SHRUB_URL, px, 0.54, pz, 0.68, r, { scaleXZ: 0.92, maxDist: 85 });
    }
    // Pair of classic red-terracotta potted plants flanking the MT arched entrance ramp (`step_185_shot_1`!)
    add3D(KHULNA_POT_PLANT_URL, 291.2, 0.14, -488.6, 0.92, 0.7, { maxDist: 85 });
    add3D(KHULNA_POT_PLANT_URL, 294.8, 0.14, -488.6, 0.92, 2.3, { maxDist: 85 });

    // Police Line Road West & East Tree Corridor (rich mix of Mehogoni, Koroi RainTree, Kanthal & Coconut Palms!)
    const roadTreeUrls = [PL_MEHGANI_URL, PL_KOROI_RAINTREE_URL, PL_KANTHAL_URL];
    let rIdx = 0;
    for (let tz = -512.0; tz <= -266.0; tz += 20.0) {
      if (tz >= -508.5 && tz <= -422.0) continue;
      const cx = policeRoadCenterX(tz);
      const url = roadTreeUrls[rIdx % roadTreeUrls.length];
      add3D(url, cx - 6.6, 0.0, tz, 9.6 + (rIdx % 3) * 0.8, tz * 0.23, { scaleXZ: 0.96 });
      shadeSpots.push([cx - 6.6, tz, 4.2]);
      if (rIdx % 2 === 0) addHQPalm(cx - 5.4, tz + 8.5, 12.6, tz * 0.17);
      rIdx++;
    }
    const eastTreeSpots = [
      [-483.5, PL_MEHGANI_URL], [-459.5, PL_KANTHAL_URL], [-431.5, PL_KOROI_RAINTREE_URL],
      [-399.5, PL_MEHGANI_URL], [-361.5, PL_KANTHAL_URL], [-323.5, PL_KOROI_RAINTREE_URL],
    ];
    for (const [tz, url] of eastTreeSpots) {
      const ex = policeRoadCenterX(tz) + 5.6;
      add3D(url, ex, 0.0, tz, 8.8, tz * 0.31, { scaleXZ: 0.92 });
      shadeSpots.push([ex, tz, 3.6]);
    }
    add3D(KHULNA_BOUGAINVILLEA_URL, 358.0, 1.78, -517.8, 1.85, 0.5, { maxDist: 115 });

    // Brand-New Crisp-MASK Bangladeshi Krishnachura Flame Trees (ZERO BLEND x-ray bug!)
    add3D(PL_KRISHNACHURA_URL, 276.0, 0.02, -414.5, 10.6, 1.8, { scaleXZ: 1.02 });
    shadeSpots.push([276.0, -414.5, 4.8]);
    leafSpots.push([276.0, -414.5, 4.8, 36, [0xd9381e, 0xe84a27, 0xf26422, 0x869e42]]);

    add3D(PL_KRISHNACHURA_URL, 275.5, 0.02, -356.0, 10.8, 0.4, { scaleXZ: 1.00 });
    shadeSpots.push([275.5, -356.0, 4.8]);
    leafSpots.push([275.5, -356.0, 4.8, 36, [0xd9381e, 0xe84a27, 0xf26422, 0x869e42]]);

    let pIdx = 0;
    for (let pz = -406.0; pz <= -364.0; pz += 14.0) {
      const url = roadTreeUrls[(pIdx + 1) % roadTreeUrls.length];
      add3D(url, 235.2, 0.0, pz, 9.2, pz * 0.25, { scaleXZ: 0.96 });
      shadeSpots.push([235.2, pz, 3.8]);
      leafSpots.push([235.2, pz, 3.6, 14, [0x587f34, 0x9b893c]]);
      pIdx++;
    }

    add3D(KHULNA_KCC_DUSTBIN_URL, 274.6, 0.16, -518.2, 0.95, 0.4, { maxDist: 90 });
    add3D(KHULNA_KCC_DUSTBIN_URL, 349.0, 0.16, -519.0, 0.95, 1.8, { maxDist: 90 });
    add3D(KHULNA_POT_PLANT_URL, 273.4, 0.36, -498.2, 1.12, 0.5, { maxDist: 90 });
    add3D(KHULNA_POT_PLANT_URL, 273.4, 0.36, -491.8, 1.12, 2.1, { maxDist: 90 });
    add3D(KHULNA_CAMPUS_BENCH_URL, 272.6, 0.04, -460.0, 0.92, Math.PI * 0.5, { maxDist: 95 });
    add3D(KHULNA_CAMPUS_BENCH_URL, 272.6, 0.04, -445.0, 0.92, Math.PI * 0.5, { maxDist: 95 });
    seats.push(
      { x: 272.6, y: 0.46, z: -460.0, yaw: Math.PI * 0.5, label: 'Field Shade Bench' },
      { x: 272.6, y: 0.46, z: -445.0, yaw: Math.PI * 0.5, label: 'Field Shade Bench' },
    );

    tripoFoliage.build();
  }

  // Finalize all 26 Ceiling Fans across 6 buildings into 4 shared GPU InstancedMesh draw calls!
  fanKit.finalizeInstancedRotors(fanRotorsG);

  // Living Town-Mosque-Grade Contact AO, Dappled Shade, Road Patina, Fallen Leaves, Grass Tufts & Soaring Sky Birds!
  const cinemaAtmos = buildPoliceLinesCinemaAtmosphere(
    roadStatic,
    ultraDetailG,
    dynamicG,
    { shadeSpots, leafSpots },
    registerMat,
  );

  const plSkipMats = new Set(nightGlowMats);
  try { dedupeStaticMaterials(roadStatic, plSkipMats); } catch {}
  try { dedupeStaticMaterials(exteriorStatic, plSkipMats); } catch {}
  try { dedupeStaticMaterials(dynamicG, plSkipMats); } catch {}
  mergeStaticMeshes(roadStatic);
  mergeStaticMeshes(exteriorStatic);
  mergeStaticMeshes(ultraDetailG);
  // Batch static signs, boards, bulbs & facade plaques inside dynamicG (skipping animated gates, fans, flags, instanced rotors & pond!)
  {
    const dynSkip = new Set([fanRotorsG]);
    if (cinemaAtmos?.atmosGroup) dynSkip.add(cinemaAtmos.atmosGroup);
    for (const d of interactiveDoors) if (d?.pivot) dynSkip.add(d.pivot);
    for (const f of spinFans) {
      if (f?.pivot) dynSkip.add(f.pivot);
    }
    for (const fl of animatedFlags) {
      if (fl?.mesh) dynSkip.add(fl.mesh);
      if (fl?.group) dynSkip.add(fl.group);
    }
    dynamicG.traverse((o) => {
      if (o.isMesh && o.name && /pond|water/i.test(o.name)) dynSkip.add(o);
      if (o.material && o.material.isShaderMaterial) dynSkip.add(o);
    });
    try {
      mergeStaticMeshes(dynamicG, { skipPredicate: (o) => dynSkip.has(o) || o.isInstancedMesh });
    } catch {}
    // Strip sun-shadow casting from flush wall signboards, plaques, lights & small trims inside dynamicG
    const _plBox = new THREE.Box3();
    const _plSize = new THREE.Vector3();
    dynamicG.updateMatrixWorld(true);
    dynamicG.traverse((o) => {
      if (!o.isMesh || !o.castShadow) return;
      if (o.material?.transparent || o.material?.isMeshBasicMaterial) {
        o.castShadow = false;
        return;
      }
      if (o.geometry) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        if (o.geometry.boundingBox) {
          _plBox.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
          _plBox.getSize(_plSize);
          if (Math.min(_plSize.x, _plSize.y, _plSize.z) <= 0.16 || Math.max(_plSize.x, _plSize.y, _plSize.z) < 2.2) {
            o.castShadow = false;
          }
        }
      }
    });
    for (let i = 0; i < interiorGroups.length; i++) {
      interiorGroups[i].group.visible = false;
    }
  }

  // =========================================================================
  // 6B. ULTRA-FAST GPU INSTANCED MICRO-DETAILS (2 TOTAL DRAW CALLS FOR 350+ 3D PROPS!)
  // =========================================================================
  {
    const dummy = new THREE.Object3D();
    if (razorCoilPoints.length > 0) {
      const coilGeo = new THREE.TorusGeometry(0.22, 0.013, 5, 10);
      const coilInst = new THREE.InstancedMesh(coilGeo, barbedWireMat, razorCoilPoints.length);
      for (let i = 0; i < razorCoilPoints.length; i++) {
        const pt = razorCoilPoints[i];
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.rotation.set(0.22, pt.yaw, 0.14);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        coilInst.setMatrixAt(i, dummy.matrix);
      }
      coilInst.instanceMatrix.needsUpdate = true;
      coilInst.castShadow = false;
      coilInst.receiveShadow = false;
      coilInst.frustumCulled = false;
      ultraDetailG.add(coilInst);
    }
    if (roadStudPoints.length > 0) {
      const studGeo = new THREE.BoxGeometry(0.11, 0.024, 0.11);
      const studMat = registerMat(new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.35,
      }));
      nightGlowMats.push(studMat);
      const studInst = new THREE.InstancedMesh(studGeo, studMat, roadStudPoints.length);
      for (let i = 0; i < roadStudPoints.length; i++) {
        const pt = roadStudPoints[i];
        dummy.position.set(pt.x, pt.y, pt.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        studInst.setMatrixAt(i, dummy.matrix);
      }
      studInst.instanceMatrix.needsUpdate = true;
      studInst.castShadow = false;
      studInst.receiveShadow = false;
      studInst.frustumCulled = false;
      ultraDetailG.add(studInst);
    }
    // Put perimeter concertina razor-wire rings inside ultraDetailG on Low for extra crisp FPS
  }

  // =========================================================================
  // 7. STREAMING, MULTI-FLOOR WALKABLE HEIGHTS, COLLISIONS & TWO-TIER QUALITY
  // =========================================================================
  let visDistSq = 295 * 295;
  let lastShadowOn = null;
  let lastUpdateT = null;

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - 305.0, dz = playerPos.z - (-415.0);
    const want = (dx * dx + dz * dz) <= visDistSq;
    if (root.visible !== want) root.visible = want;
    if (!want) return;

    tripoFoliage.syncVisibility?.(playerPos);

    let anyInteriorVisible = false;
    for (let i = 0; i < interiorGroups.length; i++) {
      const ig = interiorGroups[i];
      const idx = playerPos.x - ig.cx, idz = playerPos.z - ig.cz;
      const limSq = currentIsLow ? (ig.lowDistSq || 24 * 24) : ig.maxDistSq;
      const showInt = (idx * idx + idz * idz) <= limSq;
      if (ig.group.visible !== showInt) ig.group.visible = showInt;
      if (showInt) anyInteriorVisible = true;
    }
    const wantFans = currentIsLow ? anyInteriorVisible : true;
    if (fanRotorsG.visible !== wantFans) fanRotorsG.visible = wantFans;

    // Tightened to Police Lines compound + 24m perimeter so distant Madrasah (x=208, z=-303) never submits Police Lines shadow casters!
    const nearShadow = !currentIsLow && playerPos.x >= 220 && playerPos.x <= 430 && playerPos.z >= -565 && playerPos.z <= -328;
    if (lastShadowOn !== nearShadow) {
      lastShadowOn = nearShadow;
      root.traverse((o) => {
        if (!o.isMesh) return;
        if (o.userData._origCS === undefined) o.userData._origCS = o.castShadow;
        o.castShadow = nearShadow ? o.userData._origCS : false;
      });
    }
  }

  function findNearestDoor(pos, maxR = 4.6) {
    if (!pos || pos.x < 228 || pos.x > 365 || pos.z < -528 || pos.z > -340) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null, bestD = maxR;
    for (const d of interactiveDoors) {
      if (Math.abs(footY - (d.collider?.minY ?? 0)) > 1.5) continue;
      const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
      if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
  }

  function toggleGate(pos) {
    const d = findNearestDoor(pos, 7.2);
    if (!d) return false;
    d.open = !d.open;
    return true;
  }

  function interact(pos) {
    const d = findNearestDoor(pos, 4.8);
    if (!d) return null;
    d.open = !d.open;
    return { message: `${d.label} ${d.open ? 'Opened' : 'Closed'}` };
  }

  function getPrompt(pos) {
    const d = findNearestDoor(pos, 4.8);
    if (!d) return null;
    return d.open ? `[E] Close ${d.label}` : `[E] Open ${d.label}`;
  }

  function findNearestSeat(pos) {
    if (!pos || pos.x < 232 || pos.x > 350 || pos.z < -518 || pos.z > -346) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null, bestD = 1.65;
    for (const s of seats) {
      if (Math.abs(footY - (s.y - 0.35)) > 1.45) continue;
      const dist = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (dist < bestD) { bestD = dist; best = { seatX: s.x, seatZ: s.z, seatY: s.y, yaw: s.yaw, label: s.label, dist }; }
    }
    return best;
  }

  function getGroundHeight(pos, isGrounded = true, velY = 0) {
    if (!pos || pos.x < 230 || pos.x > 395 || pos.z < -528 || pos.z > -248) return 0;
    const { x, z } = pos;
    const footY = (pos.y ?? 1.68) - 1.68;
    const maxStepUp = isGrounded ? 0.65 : (velY > 0 ? 0.08 : 0.42);
    let bestY = 0.03;
    const tryY = (y) => { if (y <= footY + maxStepUp && y > bestY) bestY = y; };

    if (x >= 232 && x <= 349.4) {
      const zC = upperJessoreCenterZ(x) + 4.18;
      if (z >= zC && z <= zC + 2.55 && Math.abs(x - 268.0) >= 3.4 && Math.abs(x - 245.5) >= 2.2) tryY(0.16);
    }
    if (x >= 358.2 && x <= 386.0) {
      const zC = upperJessoreCenterZ(x) + 4.18;
      if (z >= zC && z <= zC + 2.55) tryY(0.16);
    }
    // Sentry Booth walkable interior floor
    if (x >= 271.1 && x <= 273.9 && z >= -516.2 && z <= -513.2) tryY(0.18);

    // Modest Real Single-Story Police Lines Jame Mosjid (`x = 248.2..262.0, z = -510.2..-496.6`, GF `0.28m`, NO 2F/stairs!)
    if (x >= 261.9 && x <= 264.4 && z >= -505.4 && z <= -501.4) {
      const t = THREE.MathUtils.clamp((264.4 - x) / 2.4, 0, 1);
      tryY(0.06 + t * 0.22);
    }
    if (x >= 248.0 && x <= 262.1 && z >= -510.4 && z <= -496.4) {
      tryY(0.28);
    }

    // Weathered Entrance Guard Quarter
    if (x >= 274.0 && x <= 284.5 && z >= -513.8 && z <= -503.2) tryY(0.28);

    // Consolidated 2-Story Reserve & MT Office (`x = 274.2..311.8, z = -501.0..-489.0`, GF 0.38m -> SE Stair -> 2F 4.08m!)
    if (x >= 274.0 && x <= 312.0 && z >= -501.2 && z <= -488.8) {
      const inResStair = x >= 304.8 && x <= 308.8 && z >= -491.7 && z <= -489.4;
      tryY(0.38);
      if (inResStair) {
        const t = THREE.MathUtils.clamp((x - 305.0) / 3.6, 0, 1);
        tryY(0.34 + t * (4.05 - 0.34));
      } else {
        tryY(4.08);
      }
    }

    // Divisional Police Hospital portico ramp & ward hall
    if (x >= 260.4 && x <= 262.8 && Math.abs(z - (-462.0)) <= 2.2) {
      const t = THREE.MathUtils.clamp((262.8 - x) / 2.4, 0, 1);
      tryY(0.04 + t * 0.36);
    }
    if (x >= 235.8 && x <= 260.6 && z >= -488.2 && z <= -435.8) tryY(0.40);

    // Police Canteen interior
    if (x >= 250.3 && x <= 262.2 && z >= -431.2 && z <= -419.3) tryY(0.28);

    // All 3 Wings of U-Shaped Barracks & Motor Workshop
    if (x >= 280.0 && x <= 338.0 && z >= -412.0 && z <= -400.8) tryY(0.30);
    if (x >= 280.0 && x <= 290.2 && z >= -401.2 && z <= -359.8) tryY(0.32);
    if (x >= 327.8 && x <= 338.2 && z >= -401.2 && z <= -359.8) tryY(0.32);

    // Stepped Concrete Pond Ghat
    if (x >= 260.0 && x <= 263.4 && z >= -389.0 && z <= -381.0) {
      const t = THREE.MathUtils.clamp((x - 260.0) / 3.4, 0, 1);
      return -0.10 + t * 0.44;
    }
    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    if (!pos || pos.x < 229 || pos.x > 395 || pos.z < -528 || pos.z > -248) return;

    for (let i = 0; i < wallSegments.length; i++) {
      const [ax, az, bx, bz, th, maxY] = wallSegments[i];
      if (footY > maxY - 0.15) continue;
      resolveCircleSegment(pos, radius, ax, az, bx, bz, th);
    }
    for (let i = 0; i < staticColliders.length; i++) {
      const c = staticColliders[i];
      const cMinY = c.minY ?? 0;
      if (footY > c.maxY - 0.15 || footY + 1.65 < cMinY) continue;
      if (pos.x + radius < c.minX || pos.x - radius > c.maxX || pos.z + radius < c.minZ || pos.z - radius > c.maxZ) continue;
      resolveCircleAABB(pos, radius, c.minX, c.maxX, c.minZ, c.maxZ);
    }
    for (let i = 0; i < interactiveDoors.length; i++) {
      const d = interactiveDoors[i];
      const c = d.collider;
      if (d.open || footY > c.maxY - 0.15 || footY + 1.65 < (c.minY ?? 0)) continue;
      resolveCircleAABB(pos, radius, c.minX, c.maxX, c.minZ, c.maxZ);
    }
    if (isVehicle) {
      resolveCircleAABB(pos, radius, 237.8, 263.4, -410.8, -359.2);
      resolveCircleAABB(pos, radius, 248.0, 262.4, -510.4, -496.4);
      resolveCircleAABB(pos, radius, 233.8, 242.0, -511.4, -497.8);
      resolveCircleAABB(pos, radius, 235.8, 261.0, -488.2, -435.8);
      resolveCircleAABB(pos, radius, 274.0, 312.0, -501.2, -488.8);
      resolveCircleAABB(pos, radius, 274.0, 284.6, -513.8, -503.2);
    }
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { x, z } = pos;
    return (x >= 274.2 && x <= 284.4 && z >= -513.6 && z <= -503.4)
      || (x >= 274.2 && x <= 311.8 && z >= -501.0 && z <= -489.0)
      || (x >= 248.2 && x <= 262.0 && z >= -510.2 && z <= -496.6)
      || (x >= 236.0 && x <= 260.5 && z >= -479.0 && z <= -445.0)
      || (x >= 250.5 && x <= 262.0 && z >= -431.0 && z <= -419.5)
      || (x >= 280.0 && x <= 338.0 && z >= -412.0 && z <= -401.0)
      || (x >= 280.0 && x <= 290.0 && z >= -401.0 && z <= -360.0)
      || (x >= 328.0 && x <= 338.0 && z >= -401.0 && z <= -360.0);
  }

  function getZoneName(x, z, footY = 0) {
    if (x >= 248.0 && x <= 262.2 && z >= -510.4 && z <= -496.4) {
      return 'পুলিশ লাইনস্ জামে মসজিদ · PRAYER HALL';
    }
    if (x >= 236.0 && x <= 260.5 && z >= -488.0 && z <= -436.0) return 'বিভাগীয় পুলিশ হাসপাতাল · DIVISIONAL POLICE HOSPITAL';
    if (x >= 274.2 && x <= 311.8 && z >= -501.0 && z <= -489.0) return footY >= 3.5 ? 'রিজার্ভ কমান্ডার অফিস (২য় তলা) · RESERVE COMMANDER (2F)' : 'এম টি ও রিজার্ভ অফিস · MT & RESERVE OFFICE';
    if (x >= 274.2 && x <= 284.4 && z >= -513.6 && z <= -503.4) return 'POLICE LINES GUARD QUARTER';
    if (x >= 250.5 && x <= 262.0 && z >= -431.0 && z <= -419.5) return 'পুলিশ ক্যান্টিন · POLICE CANTEEN';
    if (x >= 271.2 && x <= 335.2 && z >= -485.0 && z <= -412.2) return 'খুলনা জেলা পুলিশ লাইনস্ মাঠ · POLICE LINES FIELD';
    if (x >= 280.0 && x <= 338.0 && z >= -412.0 && z <= -360.0) return 'POLICE LINES BARRACKS & MOTOR WORKSHOP';
    if (x >= 237.5 && x <= 263.8 && z >= -411.0 && z <= -359.0) return 'পুলিশ লাইন পুকুর · POLICE LINE POND';
    const rcx = policeRoadCenterX(z);
    if (Math.abs(x - rcx) <= 7.5 && z >= -526.0 && z <= -250.0) return 'পুলিশ লাইন রোড · POLICE LINE ROAD, KHULNA';
    if (x >= 232.0 && x <= 350.0 && z >= -524.0 && z <= -345.0) return 'খুলনা জেলা পুলিশ লাইনস্ · DISTRICT POLICE LINES';
    return null;
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    currentQuality = q;
    const isExtreme = q === 'extreme';
    const isLow = q === 'low' || softwareFast;
    currentIsLow = isLow;
    currentTier = isLow ? 0 : (q === 'medium' ? 1 : (q === 'ultra' ? 3 : (isExtreme ? 4 : 2)));

    const d = isLow ? 190 : (q === 'medium' ? 245 : (q === 'high' ? 295 : (isExtreme ? 350 : 335)));
    visDistSq = d * d;
    tripoFoliage.setQualityMode?.(q, softwareFast);
    ultraDetailG.visible = !isLow;
    cinemaAtmos.atmosGroup.visible = currentTier >= 2;

    // Flush deferred 512px Sobel PBR tasks immediately whenever switching up to Medium / High / Ultra / Extreme!
    if (!isLow && pendingPBRTasks.length > 0) {
      while (pendingPBRTasks.length > 0) {
        const fn = pendingPBRTasks.pop();
        try { fn(); } catch { /* ignore */ }
      }
    }

    const wantAniso = isLow ? (softwareFast ? 1 : 2) : (q === 'medium' ? 8 : maxAniso);
    const normBoost = isExtreme ? 1.18 : (q === 'ultra' ? 1.08 : 1.0);
    const envBoost = isExtreme ? 1.24 : (q === 'ultra' ? 1.12 : 1.0);

    for (const mat of allManagedMats) {
      if (!mat) continue;
      if (mat.userData._plOrigMetal === undefined) mat.userData._plOrigMetal = mat.metalness ?? 0;
      if (mat.userData._plOrigClearcoat === undefined) mat.userData._plOrigClearcoat = mat.clearcoat ?? 0;
      if (mat.userData._plOrigEnvI === undefined) mat.userData._plOrigEnvI = mat.envMapIntensity ?? 0.5;
      if (mat.userData._plOrigBump === undefined) mat.userData._plOrigBump = mat.bumpMap || null;
      if (mat.userData._plOrigAo === undefined) mat.userData._plOrigAo = mat.aoMap || null;

      if (isLow) {
        mat.normalMap = null;
        mat.roughnessMap = null;
        mat.aoMap = null;
        mat.bumpMap = null;
        mat.envMap = null;
        if (typeof mat.envMapIntensity === 'number') mat.envMapIntensity = 0;
        if (typeof mat.clearcoat === 'number') mat.clearcoat = 0;
        if (typeof mat.metalness === 'number' && mat.userData._plOrigMetal > 0.18) {
          mat.metalness = 0.06;
        }
      } else {
        if (mat.userData.pbrNormalMap) {
          mat.normalMap = mat.userData.pbrNormalMap;
          mat.roughnessMap = q === 'medium' ? null : (mat.userData.pbrRoughnessMap || null);
          if (mat.normalScale && mat.normalMap) {
            if (mat.userData._plBaseNS === undefined) mat.userData._plBaseNS = mat.normalScale.x;
            const ns = mat.userData._plBaseNS * normBoost;
            mat.normalScale.set(ns, ns);
          }
        }
        mat.aoMap = mat.userData._plOrigAo || null;
        mat.bumpMap = mat.userData._plOrigBump || null;
        if (typeof mat.metalness === 'number') mat.metalness = mat.userData._plOrigMetal;
        if (typeof mat.clearcoat === 'number') mat.clearcoat = mat.userData._plOrigClearcoat;
        if (typeof mat.envMapIntensity === 'number') mat.envMapIntensity = mat.userData._plOrigEnvI * envBoost;
        if (mat === glassMat || mat === doorGlassMat || mat === veinedMarbleMat || mat === chromeMat || mat === brassGoldMat) {
          mat.envMap = cachedEnvMap;
        }
      }
      if (mat.map && mat.map.anisotropy !== wantAniso) {
        mat.map.anisotropy = wantAniso;
        mat.map.needsUpdate = true;
      }
      mat.needsUpdate = true;
    }

    lastShadowOn = null;
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.userData._origCS === undefined) o.userData._origCS = o.castShadow;
      if (o.userData._origRS === undefined) o.userData._origRS = o.receiveShadow;
      o.castShadow = isLow ? false : o.userData._origCS;
      o.receiveShadow = isLow ? false : o.userData._origRS;
    });
  }

  function setEnvironmentMap(envTex = null) {
    cachedEnvMap = envTex || null;
    tripoFoliage.setEnvironmentMap?.(currentIsLow ? null : cachedEnvMap);
    const useEnv = currentIsLow ? null : cachedEnvMap;
    for (const em of [glassMat, doorGlassMat, veinedMarbleMat, chromeMat, brassGoldMat]) {
      em.envMap = useEnv;
      em.needsUpdate = true;
    }
  }

  function setNightFactor(nf = 0) {
    const k = THREE.MathUtils.clamp(nf, 0, 1);
    for (const mat of nightGlowMats) mat.emissiveIntensity = 0.45 + k * 2.15;
  }

  function update(time, playerPos = null, skipSyncVisibility = false) {
    if (playerPos && !skipSyncVisibility) syncVisibility(playerPos);
    if (!root.visible) return;
    const dt = lastUpdateT === null ? 0.016 : THREE.MathUtils.clamp(time - lastUpdateT, 0.001, 0.05);
    lastUpdateT = time;

    const step = Math.min(1, dt * 5.2);
    for (const d of interactiveDoors) {
      if (d.kind === 'double_gate') {
        const tgt = d.open ? 1 : 0;
        if (Math.abs(tgt - d.angle) > 0.001) {
          d.angle += (tgt - d.angle) * step;
          d.leftPivot.rotation.y = -d.openAngle * d.angle;
          d.rightPivot.rotation.y = d.openAngle * d.angle;
        }
      } else if (d.kind === 'door') {
        const tgt = d.open ? d.openAngle : 0;
        if (Math.abs(tgt - d.angle) > 0.001) {
          d.angle += (tgt - d.angle) * step;
          d.pivot.rotation.y = d.angle;
        }
      }
    }

    const near = !playerPos || ((playerPos.x - 285) ** 2 + (playerPos.z + 465) ** 2) < 98 * 98;
    if (near) {
      if (fanRotorsG.visible) fanKit.syncRotors(dt, 1.0);
      for (let i = 0; i < animatedFlags.length; i++) {
        const f = animatedFlags[i];
        const posAttr = f.mesh.geometry.attributes.position;
        for (let v = 0; v < posAttr.count; v++) {
          const vx = posAttr.getX(v);
          posAttr.setZ(v, Math.sin(vx * 3.1 - time * 4.8 + f.phase) * 0.09 * (vx / 2.20));
        }
        posAttr.needsUpdate = true;
      }
    }
    cinemaAtmos.updateAtmosphere(time, currentTier >= 2);
  }

  // Apply initial boot quality immediately so Cold `?quality=low` starts 100% clean!
  setQualityMode(currentQuality, false);

  return {
    root,
    syncVisibility,
    setQualityMode,
    setEnvironmentMap,
    setNightFactor,
    update,
    getPrompt,
    toggleGate,
    interact,
    findNearestSeat,
    isInsideBuilding,
    getZoneName,
    getGroundHeight,
    applyCollisions,
  };
}
