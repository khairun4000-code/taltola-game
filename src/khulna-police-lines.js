import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, dedupeStaticMaterials, seededRandom } from './scene-utils.js';
import {
  attachDerivedPBRMaps,
  applyRainWetSurfaceShader,
  applyRealisticTerrainShader,
} from './aaa-shaders.js';
import { createSubdividedRectWaterGeometry } from './hyper-water.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';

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

const TRIPO_BAKUL_URL = './assets/satrasta_bakul_tree.glb';
const TRIPO_KRISHNA_URL = './assets/krishnachura_tree.glb';
const TRIPO_IXORA_URL = './assets/kda_median_ixora_bush.glb';
const KHULNA_BOUGAINVILLEA_URL = './assets/commerce_college/khulna_bougainvillea_shrub.glb';
const KHULNA_CAMPUS_BENCH_URL = './assets/commerce_college/khulna_campus_bench.glb';
const KHULNA_KCC_DUSTBIN_URL = './assets/commerce_college/khulna_kcc_dustbin.glb';
const KHULNA_POT_PLANT_URL = './assets/commerce_college/khulna_terracotta_pot_plant.glb';
const DURBA_GRASS_3D_URL = './assets/durba_grass_3d.glb';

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
 * Loads a real photographed 2K WebP/PNG/JPG texture and automatically derives Sobel normal &
 * roughness maps once loaded so every surface gets true micro-relief & specular response on GPU!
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
} = {}, pbrMats = []) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity,
  });
  const tex = texLoader.load(url, (loadedTex) => {
    attachDerivedPBRMaps(mat, loadedTex, {
      strength: pbrStrength,
      roughBase: roughness,
      normalScale,
      size: 512,
    });
    mat.needsUpdate = true;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = aniso;
  mat.map = tex;
  if (weather) applyKhulnaWallWeatheringShader(mat);
  if (rainWet) applyRainWetSurfaceShader(mat, { darkScale: 0.58, puddleBias: 0.14, maxSpecularWet: 0.76, cacheTag: rainTag });
  pbrMats.push(mat);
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
  ctx.font = '800 54px "Amiri", "Segoe UI", serif';
  ctx.fillText('لَا إِلٰهَ إِلَّا اللهُ مُحَمَّدٌ رَسُولُ اللهِ', W * 0.5, 96, W - 180);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText('পুলিশ লাইনস্ জামে মসজিদ · খুলনা জেলা', W * 0.5, 182, W - 180);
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
  const dynamicG = new THREE.Group();
  dynamicG.name = 'PoliceLines_Dynamic';
  root.add(roadStatic, exteriorStatic, dynamicG);

  const tripoFoliage = createTripoFoliageBatcher(root);
  const texLoader = new THREE.TextureLoader();
  const maxAniso = Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 12);

  const staticColliders = []; // { minX, maxX, minZ, maxZ, minY?, maxY }
  const wallSegments = [];
  const interactiveDoors = [];
  const interiorGroups = [];
  const seats = [];
  const animatedFans = [];
  const animatedFlags = [];
  const nightGlowMats = [];
  const pbrMats = [];
  const razorCoilPoints = []; // GPU-Instanced concertina razor-wire coil rings (1 draw call for entire perimeter!)
  const roadStudPoints = [];  // GPU-Instanced reflective cat's-eye road studs (1 draw call!)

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
  // 1. REAL 2K PHOTOGRAPHED KHULNA PBR MATERIAL LIBRARY (MAX GPU QUALITY!)
  // =========================================================================
  const asphaltMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_urban_asphalt.webp', {
    color: 0xd8dce0, roughness: 0.80, metalness: 0.05, envMapIntensity: 0.52,
    pbrStrength: 2.3, normalScale: 0.72, rainWet: true, rainTag: 'pl_real_asphalt', aniso: maxAniso,
  }, pbrMats);
  applyKhulnaAsphaltMicroShader(asphaltMat);

  const concreteRoadMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_weathered_concrete.webp', {
    color: 0xe6e3da, roughness: 0.80, metalness: 0.04, envMapIntensity: 0.44,
    pbrStrength: 2.1, normalScale: 0.65, rainWet: true, rainTag: 'pl_real_conc_rd', aniso: maxAniso,
  }, pbrMats);

  const paradeGrassMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_durba_grass.webp', {
    color: 0xdfe8d4, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.28,
    pbrStrength: 2.4, normalScale: 0.78, rainWet: true, rainTag: 'pl_durba_turf', aniso: maxAniso,
  }, pbrMats);
  applyRealisticTerrainShader(paradeGrassMat, { mode: 'grass', bumpAmp: 0.30, cacheTag: 'pl_durba_terrain' });

  const hexPaverMat = createPhotoPBRMaterial(texLoader, './assets/boro_maath_hex_paver_albedo.png', {
    color: 0xf4f0ea, roughness: 0.76, metalness: 0.04, envMapIntensity: 0.44,
    pbrStrength: 2.4, normalScale: 0.76, rainWet: true, rainTag: 'pl_hex_paver', aniso: maxAniso,
  }, pbrMats);

  const forecourtPaverMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/khulna_forecourt_pavers.webp', {
    color: 0xeeeae2, roughness: 0.74, metalness: 0.05, envMapIntensity: 0.46,
    pbrStrength: 2.2, normalScale: 0.68, rainWet: true, rainTag: 'pl_forecourt_paver', aniso: maxAniso,
  }, pbrMats);

  const wallGrayMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_wall_plaster.webp', {
    color: 0xdbe0e4, roughness: 0.80, envMapIntensity: 0.38, pbrStrength: 2.0, normalScale: 0.62, weather: true, aniso: maxAniso,
  }, pbrMats);

  const wallPanelInsetMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xd0d5da, roughness: 0.84, envMapIntensity: 0.34, pbrStrength: 2.1, normalScale: 0.65, weather: true, aniso: maxAniso,
  }, pbrMats);

  const weatheredConcreteMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_weathered_concrete.webp', {
    color: 0xb6b2a6, roughness: 0.88, envMapIntensity: 0.32, pbrStrength: 2.4, normalScale: 0.78, weather: true, aniso: maxAniso,
  }, pbrMats);

  const salmonBuildingMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/mauve_khulna_stucco.webp', {
    color: 0xeba996, roughness: 0.78, envMapIntensity: 0.38, pbrStrength: 2.1, normalScale: 0.64, weather: true, aniso: maxAniso,
  }, pbrMats);

  const dustyPinkMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/mauve_khulna_stucco.webp', {
    color: 0xdda29c, roughness: 0.80, envMapIntensity: 0.36, pbrStrength: 2.2, normalScale: 0.68, weather: true, aniso: maxAniso,
  }, pbrMats);

  const paleYellowMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_wall_plaster.webp', {
    color: 0xf0e4b4, roughness: 0.78, envMapIntensity: 0.38, pbrStrength: 2.0, normalScale: 0.60, weather: true, aniso: maxAniso,
  }, pbrMats);

  const creamPlasterMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_wall_plaster.webp', {
    color: 0xf4efe4, roughness: 0.74, envMapIntensity: 0.42, pbrStrength: 1.9, normalScale: 0.56, weather: true, aniso: maxAniso,
  }, pbrMats);

  const oliveAptMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xa6b597, roughness: 0.78, envMapIntensity: 0.36, pbrStrength: 2.0, normalScale: 0.60, weather: true, aniso: maxAniso,
  }, pbrMats);

  const brickOldMat = createPhotoPBRMaterial(texLoader, './assets/brick-diff.jpg', {
    color: 0xdfcfc4, roughness: 0.86, envMapIntensity: 0.32, pbrStrength: 2.5, normalScale: 0.82, weather: true, aniso: maxAniso,
  }, pbrMats);

  const exposedGreyBrickMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_exposed_grey_brick.webp', {
    color: 0xd8d6d0, roughness: 0.86, envMapIntensity: 0.32, pbrStrength: 2.4, normalScale: 0.76, weather: true, aniso: maxAniso,
  }, pbrMats);

  const splitStoneMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_split_stone_facade.webp', {
    color: 0xe6e2da, roughness: 0.76, envMapIntensity: 0.44, pbrStrength: 2.5, normalScale: 0.82, aniso: maxAniso,
  }, pbrMats);

  // Mosque & Interior Premium Real Marble / Stone / Mosaic / Hardwood Photo PBR Materials!
  const mosqueMarbleMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/cream_porcelain_marble.webp', {
    color: 0xfaf8f3, roughness: 0.28, metalness: 0.06, envMapIntensity: 0.82, pbrStrength: 1.4, normalScale: 0.38, aniso: maxAniso,
  }, pbrMats);

  const travertineStoneMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/travertine_ledger_stone.webp', {
    color: 0xf2ece0, roughness: 0.62, metalness: 0.04, envMapIntensity: 0.48, pbrStrength: 2.2, normalScale: 0.70, aniso: maxAniso,
  }, pbrMats);

  const mosaicTealMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/teal_pool_mosaic.webp', {
    color: 0x9ce2cc, roughness: 0.20, metalness: 0.14, envMapIntensity: 0.92, pbrStrength: 2.0, normalScale: 0.60, aniso: maxAniso,
  }, pbrMats);

  const emperadorMarbleMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/emperador_lobby_marble.webp', {
    color: 0xece5dc, roughness: 0.22, metalness: 0.08, envMapIntensity: 0.88, pbrStrength: 1.5, normalScale: 0.40, aniso: maxAniso,
  }, pbrMats);

  const walnutWoodMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/walnut_hardwood_planks.webp', {
    color: 0xe6c3a4, roughness: 0.42, metalness: 0.06, envMapIntensity: 0.62, pbrStrength: 1.8, normalScale: 0.52, aniso: maxAniso,
  }, pbrMats);

  const teakTex = makeWarmTeakWoodTex();
  const teakMimbarMat = new THREE.MeshStandardMaterial({
    map: teakTex,
    roughness: 0.38,
    metalness: 0.06,
    envMapIntensity: 0.72,
    emissive: 0x3a200c,
    emissiveIntensity: 0.20,
  });
  attachDerivedPBRMaps(teakMimbarMat, teakTex, { strength: 1.8, roughBase: 0.38, normalScale: 0.48, size: 512 });
  pbrMats.push(teakMimbarMat);

  const slateTileMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/pioneer_slate_tiles.webp', {
    color: 0xdfe3e6, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.64, pbrStrength: 2.0, normalScale: 0.58, aniso: maxAniso,
  }, pbrMats);

  const posterWrapMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_street_posters_collage.webp', {
    color: 0xf4f2ee, roughness: 0.72, envMapIntensity: 0.30, pbrStrength: 1.3, normalScale: 0.35, aniso: maxAniso,
  }, pbrMats);

  const canteenCounterPhotoMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/canteen_counter.webp', {
    color: 0xffffff, roughness: 0.38, envMapIntensity: 0.55, pbrStrength: 1.2, normalScale: 0.30, aniso: maxAniso,
  }, pbrMats);

  const teaStallPhotoMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_tea_stall_counter.webp', {
    color: 0xffffff, roughness: 0.42, envMapIntensity: 0.50, pbrStrength: 1.2, normalScale: 0.30, aniso: maxAniso,
  }, pbrMats);

  const visicoolerPhotoMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_visicooler.webp', {
    color: 0xffffff, roughness: 0.24, metalness: 0.12, envMapIntensity: 0.85, pbrStrength: 1.0, normalScale: 0.25, aniso: maxAniso,
  }, pbrMats);

  const drainGrateMat = createPhotoPBRMaterial(texLoader, './assets/boro_maath_drain_grate.png', {
    color: 0xe6edf4, roughness: 0.42, metalness: 0.68, envMapIntensity: 0.84, pbrStrength: 2.2, normalScale: 0.76, aniso: maxAniso,
  }, pbrMats);

  const rustRoofTex = makeCorrugatedTex('#7c3424', 3091);
  const rustRoofMat = new THREE.MeshStandardMaterial({ map: rustRoofTex, roughness: 0.50, metalness: 0.48, envMapIntensity: 0.68 });
  attachDerivedPBRMaps(rustRoofMat, rustRoofTex, { strength: 2.4, roughBase: 0.50, normalScale: 0.76, size: 512 });
  pbrMats.push(rustRoofMat);

  const galvRoofTex = makeCorrugatedTex('#8d97a0', 3097);
  const galvRoofMat = new THREE.MeshStandardMaterial({ map: galvRoofTex, roughness: 0.44, metalness: 0.58, envMapIntensity: 0.76 });
  attachDerivedPBRMaps(galvRoofMat, galvRoofTex, { strength: 2.3, roughBase: 0.44, normalScale: 0.72, size: 512 });
  pbrMats.push(galvRoofMat);

  const orangeTileTex = makeOrangeTiledPillarTex();
  const orangeTileMat = new THREE.MeshStandardMaterial({ map: orangeTileTex, roughness: 0.32, metalness: 0.12, envMapIntensity: 0.78 });
  attachDerivedPBRMaps(orangeTileMat, orangeTileTex, { strength: 2.2, roughBase: 0.32, normalScale: 0.68, size: 512 });
  pbrMats.push(orangeTileMat);

  const jaaliTex = makeIslamicJaaliTex();
  const jaaliMat = new THREE.MeshStandardMaterial({ map: jaaliTex, roughness: 0.48, metalness: 0.06, envMapIntensity: 0.52 });
  attachDerivedPBRMaps(jaaliMat, jaaliTex, { strength: 2.4, roughBase: 0.48, normalScale: 0.76, size: 512 });
  pbrMats.push(jaaliMat);

  const safCarpetTex = makeMosqueSafCarpetTex();
  const prayerCarpetMat = new THREE.MeshStandardMaterial({ map: safCarpetTex, roughness: 0.90, metalness: 0.02 });
  attachDerivedPBRMaps(prayerCarpetMat, safCarpetTex, { strength: 1.5, roughBase: 0.90, normalScale: 0.44, size: 512 });
  pbrMats.push(prayerCarpetMat);

  const curbYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.68 });
  const curbBlackMat = new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.76 });
  const drainDarkMat = new THREE.MeshStandardMaterial({ color: 0x1d2420, roughness: 0.92 });
  const drainWeedMat = new THREE.MeshStandardMaterial({ color: 0x3b692c, roughness: 0.92 });
  const rustBracketMat = new THREE.MeshStandardMaterial({ color: 0x6b281c, roughness: 0.62, metalness: 0.56 });
  const barbedWireMat = new THREE.MeshStandardMaterial({ color: 0x767d87, roughness: 0.40, metalness: 0.82 });
  const policeBlueGateMat = new THREE.MeshStandardMaterial({ color: 0x1a4ca8, roughness: 0.32, metalness: 0.62, envMapIntensity: 0.85 });
  const policeTealGateMat = new THREE.MeshStandardMaterial({ color: 0x166d7e, roughness: 0.36, metalness: 0.60, envMapIntensity: 0.82 });
  const redGateMat = new THREE.MeshStandardMaterial({ color: 0x9f2323, roughness: 0.40, metalness: 0.52 });
  const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.34, metalness: 0.42, envMapIntensity: 0.72 });
  const darkMetalMat = m.darkMetal || new THREE.MeshStandardMaterial({ color: 0x252b33, roughness: 0.42, metalness: 0.72 });
  const acWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe7e9ec, roughness: 0.40, metalness: 0.24 });
  const pvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.50, metalness: 0.16 });
  const tankBlackMat = new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.42, metalness: 0.24 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b3b4e,
    roughness: 0.08,
    metalness: 0.16,
    clearcoat: 0.94,
    transparent: true,
    opacity: 0.68,
    envMapIntensity: 1.25,
  });
  const mosqueEmeraldDomeMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d7247,
    roughness: 0.24,
    metalness: 0.22,
    clearcoat: 0.85,
    envMapIntensity: 1.05,
  });
  const brassGoldMat = new THREE.MeshStandardMaterial({ color: 0xe8b942, roughness: 0.20, metalness: 0.90, envMapIntensity: 1.25 });
  const hospitalTealMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.52, metalness: 0.10 });
  const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });
  const daisRedMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/mauve_khulna_stucco.webp', {
    color: 0xc44842, roughness: 0.62, envMapIntensity: 0.42, pbrStrength: 1.8, normalScale: 0.55, aniso: maxAniso,
  }, pbrMats);
  const sandPileMat = new THREE.MeshStandardMaterial({ color: 0xc2ab84, roughness: 0.96 });
  const trunkWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.84 });
  const trunkBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.72 });
  const trunkRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
  const ceilingWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.82 });
  const chalkLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const sizerMuralMat = new THREE.MeshStandardMaterial({ map: makePoliceCornerMuralTex('sizer'), roughness: 0.76 });
  const doctorsMuralMat = new THREE.MeshStandardMaterial({ map: makePoliceCornerMuralTex('doctors'), roughness: 0.76 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92, envMapIntensity: 1.15 });
  const jamaatTex = makeJamaatBoardTex();
  const jamaatBoardMat = new THREE.MeshStandardMaterial({
    map: jamaatTex,
    emissive: 0xffffff,
    emissiveMap: jamaatTex,
    emissiveIntensity: 0.65,
    roughness: 0.30,
  });
  const mosqueCalligraphyTex = makeMosqueCalligraphyTex();
  const mosqueCalligraphyMat = new THREE.MeshStandardMaterial({
    map: mosqueCalligraphyTex,
    emissive: 0xffffff,
    emissiveMap: mosqueCalligraphyTex,
    emissiveIntensity: 0.24,
    roughness: 0.28,
    side: THREE.DoubleSide,
  });

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xffd580,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  });
  const warmChandelierMat = new THREE.MeshStandardMaterial({
    color: 0xfff6d4,
    emissive: 0xffcf70,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });
  const indoorTubeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffaf0,
    emissiveIntensity: 1.15,
    roughness: 0.18,
  });
  nightGlowMats.push(lampGlowMat, warmChandelierMat);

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
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.16,
      roughness: 0.34,
      side: THREE.DoubleSide,
    });
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.y = rotY;
    if (frame) g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.07), darkMetalMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.09), mat));
    targetG.add(g);
    return g;
  }

  function addCeilingFan(pos) {
    const fg = new THREE.Group();
    fg.position.set(pos[0], pos[1], pos[2]);
    dynamicG.add(fg);
    cylinder(fg, 0.02, 0.02, 0.34, [0, -0.17, 0], whiteSteelMat, 8);
    const rotor = new THREE.Group();
    rotor.position.set(0, -0.34, 0);
    fg.add(rotor);
    cylinder(rotor, 0.12, 0.12, 0.06, [0, 0, 0], whiteSteelMat, 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.11), whiteSteelMat);
      blade.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      blade.rotation.y = -a;
      rotor.add(blade);
    }
    try { mergeStaticMeshes(rotor); } catch {}
    animatedFans.push(rotor);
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
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.18), lampGlowMat);
    bulb.position.set(lx, 7.52, lz);
    dynamicG.add(bulb);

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
    for (let s = 0; s < strands; s++) {
      const yOff = -s * 0.24, sag = 0.42 + s * 0.14;
      const a = [pA[0], pA[1] + yOff, pA[2]], b = [pB[0], pB[1] + yOff, pB[2]];
      const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 - sag, (a[2] + b[2]) * 0.5];
      rodBetween(exteriorStatic, a, mid, 0.015, darkMetalMat, 5);
      rodBetween(exteriorStatic, mid, b, 0.015, darkMetalMat, 5);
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

    // Authentic NE Corner Police Security Watchtower / Raised Guard Post inside Upper Jessore × Police Line Rd corner!
    {
      const wx = 346.8, wz = -514.8;
      // 4 sturdy concrete stilts + steel access ladder + elevated octagonal-feel guard cabin overlooking BOTH roads!
      for (const ox of [-1.05, 1.05]) for (const oz of [-1.05, 1.05]) addSolidBox(exteriorStatic, wx + ox - 0.16, wx + ox + 0.16, wz + oz - 0.16, wz + oz + 0.16, 0, 3.6, weatheredConcreteMat);
      box(exteriorStatic, [2.75, 0.24, 2.75], [wx, 3.62, wz], weatheredConcreteMat);
      box(exteriorStatic, [2.45, 1.15, 2.45], [wx, 4.30, wz], wallGrayMat);
      box(exteriorStatic, [2.52, 0.26, 2.52], [wx, 4.78, wz], policeBlueGateMat);
      for (const ox of [-1.14, 1.14]) for (const oz of [-1.14, 1.14]) box(exteriorStatic, [0.16, 1.25, 0.16], [wx + ox, 5.45, wz + oz], whiteSteelMat);
      box(exteriorStatic, [2.36, 0.96, 2.36], [wx, 5.40, wz], glassMat);
      const wtRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.18, 4), rustRoofMat);
      wtRoof.position.set(wx, 6.62, wz);
      wtRoof.rotation.y = Math.PI * 0.25;
      exteriorStatic.add(wtRoof);
      // Corner watchtower perimeter spotlight
      box(exteriorStatic, [0.34, 0.22, 0.18], [wx + 1.28, 6.02, wz - 0.65], darkMetalMat);
      box(exteriorStatic, [0.26, 0.16, 0.06], [wx + 1.42, 6.02, wz - 0.65], lampGlowMat);
      // Steel rear ladder rungs
      for (let ly = 0.45; ly <= 3.45; ly += 0.38) box(exteriorStatic, [0.46, 0.03, 0.04], [wx - 1.18, ly, wz], darkMetalMat, { castShadow: false });
      cylinder(exteriorStatic, 0.022, 0.022, 3.6, [wx - 1.40, 1.8, wz], darkMetalMat, 6);
      cylinder(exteriorStatic, 0.022, 0.022, 3.6, [wx - 0.96, 1.8, wz], darkMetalMat, 6);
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

    // --- A) MAIN GATE (x=268.0): Sculpted Split-Stone Plinth Piers + Lanterns + Walkable Sentry Booth + Blue-White Swing Gates! ---
    const mgZ = zW(gateMainCx);
    for (const px of [264.8, 270.8]) {
      addSolidBox(exteriorStatic, px - 0.46, px + 0.46, mgZ - 0.48, mgZ + 0.48, 0, 3.04, wallGrayMat);
      box(exteriorStatic, [1.02, 0.65, 1.04], [px, 0.33, mgZ], splitStoneMat, { uvScale: 1.8 });
      box(exteriorStatic, [1.08, 0.16, 1.10], [px, 3.12, mgZ], wallPanelInsetMat);
      // Warm gate pillar lantern globe on stainless base
      cylinder(exteriorStatic, 0.14, 0.18, 0.18, [px, 3.29, mgZ], darkMetalMat, 10);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), lampGlowMat);
      globe.position.set(px, 3.48, mgZ);
      dynamicG.add(globe);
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
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.18, roughness: 0.32, metalness: 0.24, side: THREE.DoubleSide,
      });
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.90, 1.60, 0.09), signMat);
      board.position.set(signX, 2.18, signZ);
      board.rotation.y = Math.PI;
      board.castShadow = true;
      dynamicG.add(board);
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

    // --- B) SECONDARY WEST GATE (Glossy Orange Brick-Tiled Piers + Sculpted 3D Teal Geometric Double Gate!) ---
    const wgZ = zW(gateWestCx);
    for (const px of [243.4, 247.6]) {
      addSolidBox(exteriorStatic, px - 0.46, px + 0.46, wgZ - 0.46, wgZ + 0.46, 0, 2.94, orangeTileMat, { uvScale: 1.4 });
      box(exteriorStatic, [0.98, 0.14, 0.98], [px, 1.48, wgZ], curbBlackMat);
      box(exteriorStatic, [1.02, 0.18, 1.02], [px, 3.02, wgZ], curbBlackMat);
    }
    const buildTealGateLeaf = (hingeX, dir, width) => {
      const piv = new THREE.Group();
      piv.position.set(hingeX, 0.08, wgZ);
      const g = new THREE.Group();
      piv.add(g);
      // Outer tubular dark frame + lower teal panel + open upper geometric diamond ironwork grille!
      box(g, [width, 0.085, 0.08], [dir * width * 0.5, 2.28, 0], darkMetalMat);
      box(g, [width, 0.085, 0.08], [dir * width * 0.5, 0.06, 0], darkMetalMat);
      box(g, [width, 0.075, 0.07], [dir * width * 0.5, 1.18, 0], darkMetalMat);
      box(g, [0.085, 2.30, 0.08], [dir * 0.04, 1.15, 0], darkMetalMat);
      box(g, [0.085, 2.30, 0.08], [dir * (width - 0.04), 1.15, 0], darkMetalMat);
      box(g, [width - 0.12, 1.08, 0.04], [dir * width * 0.5, 0.62, 0], policeTealGateMat);
      // 3D geometric diamond cross-bars in upper open section & embossed diamond on lower sheet
      for (let k = 0; k < 4; k++) {
        const xA = dir * (0.12 + k * ((width - 0.24) / 4));
        const xB = dir * (0.12 + (k + 1) * ((width - 0.24) / 4));
        rodBetween(g, [xA, 1.22, 0], [xB, 2.22, 0], 0.022, policeTealGateMat, 6);
        rodBetween(g, [xB, 1.22, 0], [xA, 2.22, 0], 0.022, policeTealGateMat, 6);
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
    const sandMesh = new THREE.Mesh(new THREE.SphereGeometry(1.05, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), sandPileMat);
    sandMesh.position.set(241.5, 0.14, wgZ - 1.45);
    sandMesh.scale.set(1.25, 0.48, 0.88);
    exteriorStatic.add(sandMesh);

    const northPoleTops = [];
    for (const px of [239.5, 274.2, 308.0, 344.5]) northPoleTops.push(addUtilityPoleWithPosters(px, upperJessoreCenterZ(px) + 4.85, 0, -1, px === 308.0));
    for (let i = 0; i < northPoleTops.length - 1; i++) addWireSpan(northPoleTops[i], northPoleTops[i + 1], 4);
  }

  // =========================================================================
  // 4. INTERNAL COMPOUND CONCRETE ROADS & SIGNATURE PAINTED TRUNKS
  // =========================================================================
  {
    box(roadStatic, [6.6, 0.06, 166.5], [267.9, 0.01, -433.2], concreteRoadMat, { castShadow: false, uvScale: 4.5 });
    for (const cx of [264.45, 271.35]) box(roadStatic, [0.22, 0.14, 152.0], [cx, 0.07, -438.0], whiteSteelMat, { castShadow: false });
    box(roadStatic, [73.0, 0.06, 5.6], [307.5, 0.012, -500.2], concreteRoadMat, { castShadow: false, uvScale: 4.5 });
    // Clean, vehicle-free paved Parade Ground apron (leaving clean walkway east of VIP Parade Gallery Bleachers!)
    box(roadStatic, [17.0, 0.06, 84.0], [325.5, 0.012, -456.0], concreteRoadMat, { castShadow: false, uvScale: 4.5 });
    for (let pz = -480.0; pz <= -424.0; pz += 7.0) box(roadStatic, [6.6, 0.014, 0.10], [326.8, 0.048, pz], chalkLineMat, { castShadow: false });
    box(roadStatic, [111.0, 0.06, 5.8], [290.5, 0.012, -353.0], concreteRoadMat, { castShadow: false, uvScale: 4.5 });
    box(roadStatic, [5.4, 0.06, 27.5], [244.2, 0.012, -501.5], concreteRoadMat, { castShadow: false, uvScale: 4.0 });
    box(roadStatic, [4.6, 0.06, 82.0], [235.8, 0.012, -394.0], concreteRoadMat, { castShadow: false, uvScale: 4.0 });
    // Mosque forecourt interlocking pavers apron
    box(roadStatic, [19.0, 0.06, 20.5], [255.0, 0.018, -503.2], forecourtPaverMat, { castShadow: false, uvScale: 2.6 });

    // Entrance Zebra Pedestrian Crossing + Striped Speed Breaker right inside Main Gate!
    for (let zx = 265.2; zx <= 270.6; zx += 0.68) {
      box(roadStatic, [0.34, 0.014, 1.85], [zx, 0.046, -513.0], chalkLineMat, { castShadow: false });
    }
    addSpeedBreaker(267.9, -510.6, 6.2, 0);

    // Queue GPU-Instanced Reflective Cat's-Eye Road Studs along BOTH sides of Main Internal Avenue!
    for (let sz = -512.0; sz <= -360.0; sz += 6.0) {
      roadStudPoints.push({ x: 264.85, y: 0.046, z: sz }, { x: 270.95, y: 0.046, z: sz });
    }

    // 8 Sleek Compound Twin-Arm LED Streetlight Poles lining the Main Internal Avenue & Parade Ground Approach!
    for (const [lx, lz, dirX] of [
      [271.75, -506.2, -1], [271.75, -482.5, -1], [271.75, -456.0, -1], [271.75, -430.0, -1],
      [271.75, -402.0, -1], [271.75, -374.0, -1], [264.05, -492.0, 1], [264.05, -440.0, 1],
    ]) {
      cylinder(exteriorStatic, 0.065, 0.11, 6.6, [lx, 3.3, lz], darkMetalMat, 8);
      cylinder(exteriorStatic, 0.18, 0.22, 0.36, [lx, 0.18, lz], weatheredConcreteMat, 8);
      rodBetween(exteriorStatic, [lx, 6.35, lz], [lx + dirX * 1.15, 6.62, lz], 0.028, darkMetalMat, 6);
      box(exteriorStatic, [0.46, 0.08, 0.20], [lx + dirX * 1.22, 6.62, lz], darkMetalMat, { castShadow: false });
      box(exteriorStatic, [0.38, 0.04, 0.14], [lx + dirX * 1.22, 6.57, lz], lampGlowMat, { castShadow: false });
    }

    // Police Lines Multi-Directional Wayfinding Signpost at Main Avenue Fork (x=272.2, z=-500.2)
    {
      const wx = 272.2, wz = -500.2;
      cylinder(exteriorStatic, 0.045, 0.055, 3.35, [wx, 1.68, wz], whiteSteelMat, 8);
      cylinder(exteriorStatic, 0.16, 0.20, 0.22, [wx, 0.11, wz], splitStoneMat, 8);
      addSign(dynamicG, {
        title: '← মসজিদ ও পুলিশ হাসপাতাল', subtitle: 'রিজার্ভ অফিস ও এমটি → · প্যারেড গ্রাউন্ড ↓',
        bg: '#132458', fg: '#ffffff', accent: '#facc15', border: '#ffffff', width: 640, height: 220,
      }, [wx, 2.75, wz], Math.PI, 1.75, 0.62, true);
    }

    // Glass-Fronted District Police Lines Duty Roster & Notice Board Cabinet beside Reserve Office!
    {
      const nx = 273.55, nz = -497.4;
      cylinder(exteriorStatic, 0.04, 0.045, 2.35, [nx, 1.18, nz - 0.95], darkMetalMat, 6);
      cylinder(exteriorStatic, 0.04, 0.045, 2.35, [nx, 1.18, nz + 0.95], darkMetalMat, 6);
      box(exteriorStatic, [0.24, 0.12, 2.4], [nx, 2.40, nz], policeBlueGateMat);
      addSign(dynamicG, {
        title: 'জেলা পুলিশ লাইনস্ নোটিশ বোর্ড', subtitle: 'দৈনিক প্যারেড ও ডিউটি রোস্টার · খুলনা',
        bg: '#0f294a', fg: '#ffffff', accent: '#fde047', border: '#e2e8f0', width: 640, height: 420,
      }, [nx - 0.04, 1.68, nz], -Math.PI * 0.5, 1.85, 1.18, true);
    }

    const paintedTrunkSpots = [
      [272.2, -511.8], [272.2, -504.5], [272.2, -498.8], [272.4, -472.0],
      [272.6, -482.5], [272.6, -456.0], [272.6, -438.0], [272.6, -422.0],
      [263.8, -515.4], [263.6, -485.0], [263.8, -470.0], [263.6, -448.0], [263.8, -434.0],
    ];
    for (const [tx, tz] of paintedTrunkSpots) {
      cylinder(exteriorStatic, 0.25, 0.30, 0.80, [tx, 0.40, tz], trunkWhiteMat, 12);
      cylinder(exteriorStatic, 0.255, 0.26, 0.24, [tx, 0.92, tz], trunkBlueMat, 12);
      cylinder(exteriorStatic, 0.255, 0.255, 0.24, [tx, 1.16, tz], trunkRedMat, 12);
    }
  }

  // =========================================================================
  // 5A) MUSEUM-GRADE 2-STORY POLICE LINES JAME MOSJID (পুলিশ লাইনস্ জামে মসজিদ)
  //     Footprint: x = 246.8..263.6 (16.8m E-W), z = -512.0..-494.6 (17.4m N-S)
  //     GF y = 0.50m | 2F Prayer Hall & Balcony y = 4.50m | Roof Dome Plaza y = 8.65m
  //     18.5m Octagonal Minaret + Ribbed Emerald Central Dome + 2 Front Domes + 100% WALKABLE 2 FLOORS!
  // =========================================================================
  {
    const x0 = 246.8, x1 = 263.6, xInnerE = 260.8, z0 = -512.0, z1 = -494.6;
    const cx = (x0 + xInnerE) * 0.5; // 253.8
    const cz = (z0 + z1) * 0.5;      // -503.3
    const gfY = 0.50, f2Y = 4.50, roofY = 8.65;

    // Raised Travertine Stone Plinth + Grand Wide East Marble Steps (z = -506.0..-500.6) + Marble Step Balustrades!
    box(exteriorStatic, [x1 - x0 + 0.6, gfY, z1 - z0 + 0.6], [(x0 + x1) * 0.5, gfY * 0.5, cz], travertineStoneMat, { uvScale: 2.2 });
    box(exteriorStatic, [1.55, 0.16, 6.2], [x1 + 0.78, 0.08, cz], mosqueMarbleMat, { uvScale: 2.0 });
    box(exteriorStatic, [1.05, 0.16, 5.8], [x1 + 0.52, 0.24, cz], mosqueMarbleMat, { uvScale: 2.0 });
    box(exteriorStatic, [0.55, 0.16, 5.4], [x1 + 0.26, 0.40, cz], mosqueMarbleMat, { uvScale: 2.0 });
    for (const sz of [cz - 3.05, cz + 3.05]) {
      box(exteriorStatic, [1.55, 0.64, 0.24], [x1 + 0.76, 0.36, sz], mosqueMarbleMat);
      box(exteriorStatic, [1.62, 0.08, 0.30], [x1 + 0.76, 0.70, sz], mosaicTealMat);
      cylinder(exteriorStatic, 0.10, 0.12, 0.24, [x1 + 1.48, 0.84, sz], brassGoldMat, 8);
    }
    // Veranda glossy marble floor + Prayer Hall woven Saf carpet on GF
    box(exteriorStatic, [x1 - xInnerE, 0.08, z1 - z0], [(xInnerE + x1) * 0.5, gfY + 0.03, cz], mosqueMarbleMat, { uvScale: 1.8 });
    box(exteriorStatic, [xInnerE - x0, 0.08, z1 - z0 - 0.3], [cx, gfY + 0.04, cz], prayerCarpetMat, { uvScale: 2.6 });

    // Hollow 2-Story Mosque Exterior Walls (West Qibla, North, South — ALL with tall recessed pointed windows!)
    addSolidBox(exteriorStatic, x0, x0 + 0.36, z0, z1, 0, roofY, mosqueMarbleMat, { uvScale: 2.8 });
    addSolidBox(exteriorStatic, x0, xInnerE, z0, z0 + 0.34, 0, roofY, mosqueMarbleMat, { uvScale: 2.8 });
    addSolidBox(exteriorStatic, x0, xInnerE, z1 - 0.34, z1, 0, roofY, mosqueMarbleMat, { uvScale: 2.8 });
    // Hollow Exterior Perimeter Teal-Mosaic Accent Friezes ONLY (100% open SW stairwell & unobstructed 2F Saf Carpet!)
    for (const [bandY, bx1] of [[f2Y - 0.10, xInnerE], [roofY - 0.08, x1]]) {
      const bw = bx1 - x0;
      const bcx = (x0 + bx1) * 0.5;
      box(exteriorStatic, [0.14, 0.24, z1 - z0 + 0.24], [x0 - 0.06, bandY, cz], mosaicTealMat, { uvScale: 2.0 });
      box(exteriorStatic, [bw + 0.24, 0.24, 0.14], [bcx, bandY, z0 - 0.06], mosaicTealMat, { uvScale: 2.0 });
      box(exteriorStatic, [bw + 0.24, 0.24, 0.14], [bcx, bandY, z1 + 0.06], mosaicTealMat, { uvScale: 2.0 });
      if (bx1 === x1) {
        box(exteriorStatic, [0.14, 0.24, z1 - z0 + 0.24], [x1 + 0.06, bandY, cz], mosaicTealMat, { uvScale: 2.0 });
      }
    }

    // Tall Pointed-Arch Islamic Windows & Geometric Jaali Panels along North & South Facades (BOTH floors!)
    for (const flY of [gfY, f2Y]) {
      for (const wx of [249.6, 253.6, 257.6]) {
        for (const [wz, fSign] of [[z0 - 0.04, -1], [z1 + 0.04, 1]]) {
          addDetailedWindow(exteriorStatic, 'X', wx, flY + 1.85, wz, 1.85, 2.05, { withChajja: false, withGrille: true, faceSign: fSign });
          box(exteriorStatic, [2.05, 0.32, 0.14], [wx, flY + 3.04, wz], mosaicTealMat);
        }
      }
      // Tall white-on-charcoal Islamic Jaali decorative screen panels flanking the Qibla wall corners
      box(exteriorStatic, [0.12, 2.6, 2.4], [x0 - 0.04, flY + 1.9, z0 + 2.4], jaaliMat, { uvScale: 1.4 });
      box(exteriorStatic, [0.12, 2.6, 2.4], [x0 - 0.04, flY + 1.9, z1 - 2.4], jaaliMat, { uvScale: 1.4 });
    }

    // 5-Bay Curved Pointed Islamic Arch 2-Story East Veranda Frontage (x = x1 = 263.6)
    const archZs = [z0 + 0.36, -508.4, -505.0, -501.6, -498.2, z1 - 0.36];
    for (const pz of archZs) {
      addSolidBox(exteriorStatic, x1 - 0.44, x1, pz - 0.26, pz + 0.26, 0, roofY, mosqueMarbleMat);
      box(exteriorStatic, [0.54, 0.36, 0.62], [x1 - 0.22, f2Y - 0.12, pz], mosaicTealMat);
    }
    for (let i = 0; i < archZs.length - 1; i++) {
      buildArchSpan(exteriorStatic, 'Z', archZs[i] + 0.26, archZs[i + 1] - 0.26, gfY + 2.25, f2Y - 0.12, x1 - 0.22, 0.40, mosqueMarbleMat, { pointed: true, trimMat: mosaicTealMat });
      buildArchSpan(exteriorStatic, 'Z', archZs[i] + 0.26, archZs[i + 1] - 0.26, f2Y + 2.30, roofY - 0.14, x1 - 0.22, 0.40, mosqueMarbleMat, { pointed: true, trimMat: mosaicTealMat });
    }
    // 2nd-Floor Veranda Carved White Marble Balustrade + Islamic Jaali Railing!
    box(exteriorStatic, [0.18, 0.12, z1 - z0 - 0.6], [x1 - 0.22, f2Y + 0.96, cz], mosqueMarbleMat);
    box(exteriorStatic, [0.12, 0.84, z1 - z0 - 0.8], [x1 - 0.22, f2Y + 0.48, cz], jaaliMat, { uvScale: 1.4 });
    staticColliders.push({ minX: x1 - 0.42, maxX: x1 + 0.04, minZ: z0, maxZ: z1, minY: f2Y, maxY: f2Y + 1.2 });

    // Inner East Prayer Hall Walls (x = 260.8) on GF & 2F with Linked Openable Carved Teak Double Doors!
    for (const [flY, topH, lbl] of [[gfY, f2Y, 'Mosque Ground Floor Main Door'], [f2Y, roofY, 'Mosque 2nd Floor Veranda Door']]) {
      addSolidBox(exteriorStatic, xInnerE - 0.26, xInnerE + 0.10, z0, cz - 1.45, flY, topH, mosqueMarbleMat);
      addSolidBox(exteriorStatic, xInnerE - 0.26, xInnerE + 0.10, cz + 1.45, z1, flY, topH, mosqueMarbleMat);
      box(exteriorStatic, [0.36, 1.32, 3.0], [xInnerE - 0.08, topH - 0.66, cz], mosqueMarbleMat);
      addDoubleHingedDoorZ({
        x: xInnerE - 0.08, y: flY + 0.04, zCenter: cz, totalWidth: 2.84, height: 2.65,
        mat: walnutWoodMat, label: lbl, startOpen: true, minY: flY,
      });
    }

    // 2nd Floor Structural Marble Slab + Lush Emerald-and-Gold Woven Saf Prayer Carpet on TOP + White Ceiling Underside!
    // Stairwell hole cleanly left open: x = 247.2..251.4, z = -498.8..-495.0
    box(exteriorStatic, [x1 - x0, 0.14, 13.0], [(x0 + x1) * 0.5, f2Y - 0.08, -505.5], mosqueMarbleMat, { uvScale: 1.8 });
    box(exteriorStatic, [x1 - xInnerE, 0.15, z1 - z0], [(xInnerE + x1) * 0.5, f2Y - 0.06, cz], mosqueMarbleMat, { uvScale: 1.8 });
    box(exteriorStatic, [xInnerE - 251.4, 0.14, 4.4], [(251.4 + xInnerE) * 0.5, f2Y - 0.08, -496.8], mosqueMarbleMat, { uvScale: 1.8 });
    // 2nd Floor Prayer Hall Qibla-facing Saf Carpet cleanly sitting at y = f2Y + 0.03!
    box(exteriorStatic, [xInnerE - x0 - 0.3, 0.06, 12.8], [cx, f2Y + 0.02, -505.5], prayerCarpetMat, { uvScale: 2.6, castShadow: false });
    box(exteriorStatic, [xInnerE - 251.5, 0.06, 4.1], [(251.5 + xInnerE) * 0.5, f2Y + 0.02, -496.9], prayerCarpetMat, { uvScale: 2.6, castShadow: false });
    box(exteriorStatic, [x1 - x0 - 0.4, 0.08, 13.0], [(x0 + x1) * 0.5, f2Y - 0.18, -505.5], ceilingWhiteMat);
    box(exteriorStatic, [xInnerE - 251.4, 0.08, 4.4], [(251.4 + xInnerE) * 0.5, f2Y - 0.18, -496.8], ceilingWhiteMat);
    // Brass Safety Guardrail along North edge of 2F Stairwell opening!
    box(exteriorStatic, [4.2, 0.08, 0.10], [249.3, f2Y + 0.94, -498.82], brassGoldMat);
    for (let rx = 247.4; rx <= 251.3; rx += 0.55) cylinder(exteriorStatic, 0.022, 0.026, 0.92, [rx, f2Y + 0.46, -498.82], brassGoldMat, 6);
    staticColliders.push({ minX: 247.1, maxX: 251.5, minZ: -498.96, maxZ: -498.68, minY: f2Y, maxY: f2Y + 1.1 });

    // Internal Marble Switchback Staircase inside SW Corner of Mosque (GF 0.50m -> Mid 2.50m -> 2F 4.50m!)
    const buildMosqFlight = (zA, zB, xStart, xEnd, yA, yB, railZ, steps = 10) => {
      const d = zB - zA, czF = (zA + zB) * 0.5, dx = (xEnd - xStart) / steps, dy = (yB - yA) / steps;
      for (let i = 0; i < steps; i++) {
        box(exteriorStatic, [Math.abs(dx) + 0.04, Math.abs(dy) + 0.12, d], [xStart + (i + 0.5) * dx, yA + (i + 1) * dy - Math.abs(dy) * 0.5, czF], mosqueMarbleMat);
      }
      // Properly anchored brass handrail along inner stairwell edge with vertical newel posts!
      cylinder(exteriorStatic, 0.032, 0.036, 0.92, [xStart, yA + 0.46, railZ], brassGoldMat, 6);
      cylinder(exteriorStatic, 0.032, 0.036, 0.92, [xEnd, yB + 0.46, railZ], brassGoldMat, 6);
      rodBetween(exteriorStatic, [xStart, yA + 0.90, railZ], [xEnd, yB + 0.90, railZ], 0.030, brassGoldMat, 6);
    };
    buildMosqFlight(-498.6, -496.9, 251.4, 248.4, gfY, 2.50, -496.90, 10);
    box(exteriorStatic, [1.25, 0.18, 3.6], [247.8, 2.42, -496.8], mosqueMarbleMat);
    buildMosqFlight(-496.7, -495.0, 248.4, 251.4, 2.50, f2Y, -496.70, 10);

    // Rooftop Marble Terrace + 4-Sided Hollow Parapet + Crenellated Islamic Merlons (cleanly clearing SE Minaret!) + 3 Corner Guldastas!
    box(exteriorStatic, [x1 - x0 + 0.5, 0.24, z1 - z0 + 0.5], [(x0 + x1) * 0.5, roofY + 0.12, cz], mosqueMarbleMat, { uvScale: 2.4 });
    box(exteriorStatic, [x1 - x0 - 0.4, 0.08, z1 - z0 - 0.4], [(x0 + x1) * 0.5, roofY - 0.08, cz], ceilingWhiteMat);
    // Hollow 4-sided perimeter parapet walls (keeps roof terrace crisp marble, ZERO z-fighting!)
    const pH = 0.72, pTop = roofY + 0.24 + pH;
    box(exteriorStatic, [0.36, pH, z1 - z0 + 0.42], [x1 + 0.06, roofY + 0.24 + pH * 0.5, cz], mosqueMarbleMat);
    box(exteriorStatic, [0.36, pH, z1 - z0 + 0.42], [x0 - 0.06, roofY + 0.24 + pH * 0.5, cz], mosqueMarbleMat);
    box(exteriorStatic, [x1 - x0 + 0.42, pH, 0.36], [(x0 + x1) * 0.5, roofY + 0.24 + pH * 0.5, z0 - 0.06], mosqueMarbleMat);
    box(exteriorStatic, [x1 - x0 + 0.42, pH, 0.36], [(x0 + x1) * 0.5, roofY + 0.24 + pH * 0.5, z1 + 0.06], mosqueMarbleMat);
    // Crisp emerald-mosaic parapet cap rail strictly along the 4 perimeter edges
    box(exteriorStatic, [0.44, 0.16, z1 - z0 + 0.48], [x1 + 0.06, pTop + 0.08, cz], mosaicTealMat);
    box(exteriorStatic, [0.44, 0.16, z1 - z0 + 0.48], [x0 - 0.06, pTop + 0.08, cz], mosaicTealMat);
    box(exteriorStatic, [x1 - x0 + 0.48, 0.16, 0.44], [(x0 + x1) * 0.5, pTop + 0.08, z0 - 0.06], mosaicTealMat);
    box(exteriorStatic, [x1 - x0 + 0.48, 0.16, 0.44], [(x0 + x1) * 0.5, pTop + 0.08, z1 + 0.06], mosaicTealMat);
    // Decorative crenellated Islamic merlon battlements (cleanly skipping SE Minaret zone!)
    for (let mz = z0 + 1.4; mz <= z1 - 2.6; mz += 1.45) {
      cylinder(exteriorStatic, 0.05, 0.24, 0.50, [x1 + 0.08, pTop + 0.41, mz], mosqueMarbleMat, 6);
    }
    for (let mx2 = x0 + 1.4; mx2 <= x1 - 1.4; mx2 += 1.6) {
      cylinder(exteriorStatic, 0.05, 0.22, 0.46, [mx2, pTop + 0.39, z0 - 0.08], mosqueMarbleMat, 6);
      if (mx2 < x1 - 2.6) cylinder(exteriorStatic, 0.05, 0.22, 0.46, [mx2, pTop + 0.39, z1 + 0.08], mosqueMarbleMat, 6);
    }
    // 3 Ornamental Corner Cupola Turrets (Guldastas) balancing the SE Grand Minaret!
    for (const [gx, gz] of [[x1 - 0.55, z0 + 0.55], [x0 + 0.55, z0 + 0.55], [x0 + 0.55, z1 - 0.55]]) {
      cylinder(exteriorStatic, 0.42, 0.48, 2.35, [gx, roofY + 1.75, gz], mosqueMarbleMat, 8);
      cylinder(exteriorStatic, 0.54, 0.46, 0.22, [gx, roofY + 2.95, gz], mosaicTealMat, 8);
      const gd = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.60), mosqueEmeraldDomeMat);
      gd.position.set(gx, roofY + 3.04, gz);
      exteriorStatic.add(gd);
      cylinder(exteriorStatic, 0.02, 0.04, 0.72, [gx, roofY + 3.76, gz], brassGoldMat, 6);
    }
    // Grand Central Ribbed Emerald Dome on Octagonal Clerestory Window Drum!
    cylinder(exteriorStatic, 3.45, 3.68, 1.55, [cx, roofY + 1.05, cz], mosqueMarbleMat, 16);
    cylinder(exteriorStatic, 3.52, 3.52, 0.24, [cx, roofY + 1.78, cz], mosaicTealMat, 16);
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const wx = cx + Math.cos(ang) * 3.54, wz = cz + Math.sin(ang) * 3.54;
      const cw = box(exteriorStatic, [0.58, 0.86, 0.10], [wx, roofY + 1.12, wz], glassMat);
      cw.rotation.y = -ang + Math.PI * 0.5;
    }
    const grandDome = new THREE.Mesh(new THREE.SphereGeometry(3.38, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.58), mosqueEmeraldDomeMat);
    grandDome.position.set(cx, roofY + 1.82, cz);
    grandDome.castShadow = true;
    exteriorStatic.add(grandDome);
    // 16 Sculpted 3D White-and-Gold Dome Meridian Ribs + Lotus Finial Collar!
    for (let r = 0; r < 16; r++) {
      const ang = (r / 16) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.TorusGeometry(3.41, 0.042, 6, 20, Math.PI * 0.50), r % 2 === 0 ? brassGoldMat : mosqueMarbleMat);
      rib.position.set(cx, roofY + 1.82, cz);
      rib.rotation.y = ang;
      exteriorStatic.add(rib);
    }
    cylinder(exteriorStatic, 0.34, 0.72, 0.42, [cx, roofY + 5.20, cz], brassGoldMat, 12);
    // Brass Crescent & Star Spire Finial atop Grand Dome
    cylinder(exteriorStatic, 0.04, 0.12, 1.95, [cx, roofY + 5.75, cz], brassGoldMat, 10);
    for (const gy of [5.45, 5.85]) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), brassGoldMat);
      orb.position.set(cx, roofY + gy, cz);
      exteriorStatic.add(orb);
    }
    const cres = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16, Math.PI * 1.48), brassGoldMat);
    cres.position.set(cx, roofY + 6.82, cz);
    cres.rotation.z = Math.PI * 0.76;
    exteriorStatic.add(cres);

    // 2 Graceful Front Veranda Domes flanking the entrance
    for (const dz of [cz - 5.2, cz + 5.2]) {
      cylinder(exteriorStatic, 1.18, 1.28, 0.55, [x1 - 1.35, roofY + 0.95, dz], mosqueMarbleMat, 12);
      const sd = new THREE.Mesh(new THREE.SphereGeometry(1.16, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), mosqueEmeraldDomeMat);
      sd.position.set(x1 - 1.35, roofY + 1.22, dz);
      exteriorStatic.add(sd);
      cylinder(exteriorStatic, 0.025, 0.05, 0.85, [x1 - 1.35, roofY + 2.68, dz], brassGoldMat, 6);
    }

    // SIGNATURE 18.5m OCTAGONAL CORNER MINARET TOWER (SE Corner facing Main Entrance Avenue!)
    {
      const mx = x1 - 0.75, mz = z1 - 0.75;
      addSolidBox(exteriorStatic, mx - 1.15, mx + 1.15, mz - 1.15, mz + 1.15, 0, 3.6, travertineStoneMat);
      cylinder(exteriorStatic, 0.96, 1.12, 10.6, [mx, 8.9, mz], mosqueMarbleMat, 8);
      // 2 Sculpted 3D Cantilevered Muezzin Balconies (Real 3D Octagonal Balustrades + Emerald Cornice + Brass Handrail — ZERO texture stretching or z-fighting!)
      for (const [by, br] of [[10.6, 1.42], [14.2, 1.28]]) {
        cylinder(exteriorStatic, br, br * 0.78, 0.34, [mx, by, mz], mosaicTealMat, 8);
        cylinder(exteriorStatic, br + 0.04, br + 0.04, 0.12, [mx, by + 0.22, mz], mosqueMarbleMat, 8);
        const railTop = new THREE.Mesh(new THREE.TorusGeometry(br - 0.02, 0.06, 6, 8), mosqueMarbleMat);
        railTop.rotation.x = Math.PI * 0.5;
        railTop.rotation.z = Math.PI / 8;
        railTop.position.set(mx, by + 0.96, mz);
        exteriorStatic.add(railTop);
        const railMid = new THREE.Mesh(new THREE.TorusGeometry(br - 0.02, 0.032, 6, 8), brassGoldMat);
        railMid.rotation.x = Math.PI * 0.5;
        railMid.rotation.z = Math.PI / 8;
        railMid.position.set(mx, by + 0.60, mz);
        exteriorStatic.add(railMid);
        for (let b = 0; b < 16; b++) {
          const ang = (b / 16) * Math.PI * 2;
          const bx = mx + Math.cos(ang) * (br - 0.06);
          const bz = mz + Math.sin(ang) * (br - 0.06);
          cylinder(exteriorStatic, b % 2 === 0 ? 0.055 : 0.032, b % 2 === 0 ? 0.065 : 0.038, 0.72, [bx, by + 0.60, bz], b % 2 === 0 ? mosqueMarbleMat : mosaicTealMat, 6);
        }
      }
      cylinder(exteriorStatic, 0.72, 0.82, 2.2, [mx, 15.8, mz], mosqueMarbleMat, 8);
      // Fluted Conical Emerald Minaret Spire + Brass Crescent Finial
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.84, 3.2, 12), mosqueEmeraldDomeMat);
      spire.position.set(mx, 18.5, mz);
      exteriorStatic.add(spire);
      cylinder(exteriorStatic, 0.03, 0.06, 1.35, [mx, 20.6, mz], brassGoldMat, 8);
      // 4 White PA Horn Loudspeakers facing N/S/E/W for Azaan!
      for (let h = 0; h < 4; h++) {
        const a = (h / 4) * Math.PI * 2;
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.42, 8), whiteSteelMat);
        horn.position.set(mx + Math.cos(a) * 1.18, 14.95, mz + Math.sin(a) * 1.18);
        horn.rotation.z = -Math.PI * 0.5;
        horn.rotation.y = -a;
        exteriorStatic.add(horn);
      }
    }

    // Covered Glossy Tiled Ozu Khana (Ablution Pavilion) along South Facade (8 Curved Chrome Faucets + Marble Stools + Drain Trough!)
    box(exteriorStatic, [8.6, 0.14, 2.4], [cx + 1.2, 0.08, z1 + 1.25], slateTileMat);
    box(exteriorStatic, [8.4, 0.06, 0.34], [cx + 1.2, 0.13, z1 + 0.86], drainDarkMat, { castShadow: false });
    box(exteriorStatic, [8.6, 0.92, 0.42], [cx + 1.2, 0.52, z1 + 0.30], mosaicTealMat, { uvScale: 1.5 });
    box(exteriorStatic, [8.6, 0.10, 0.48], [cx + 1.2, 1.00, z1 + 0.30], mosqueMarbleMat);
    box(exteriorStatic, [8.8, 0.16, 2.65], [cx + 1.2, 3.10, z1 + 1.28], mosqueMarbleMat);
    box(exteriorStatic, [8.88, 0.14, 2.72], [cx + 1.2, 3.24, z1 + 1.28], mosaicTealMat);
    for (const px of [cx - 2.9, cx + 1.2, cx + 5.3]) cylinder(exteriorStatic, 0.11, 0.12, 3.0, [px, 1.55, z1 + 2.42], mosqueMarbleMat, 10);
    for (let tx = cx - 2.2; tx <= cx + 4.8; tx += 0.95) {
      cylinder(exteriorStatic, 0.022, 0.022, 0.58, [tx, 0.72, z1 + 0.52], chromeMat, 6);
      const spout = cylinder(exteriorStatic, 0.018, 0.018, 0.22, [tx, 0.84, z1 + 0.62], chromeMat, 6);
      spout.rotation.x = Math.PI * 0.5;
      box(exteriorStatic, [0.38, 0.38, 0.38], [tx, 0.30, z1 + 1.72], mosqueMarbleMat);
    }

    // Mosque Bengali & Arabic Calligraphy Signboard cleanly mounted proud of East Veranda fascia (ZERO z-fighting!)
    box(exteriorStatic, [0.10, 1.34, 7.72], [x1 + 0.14, f2Y + 0.12, cz], brassGoldMat);
    const extCal = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.24, 0.08), mosqueCalligraphyMat);
    extCal.position.set(x1 + 0.22, f2Y + 0.12, cz);
    extCal.rotation.y = Math.PI * 0.5;
    dynamicG.add(extCal);

    // 100% FURNISHED 2-STORY WALKABLE MOSQUE INTERIOR (Mihrab, Warm Teak Mimbar, Digital Jamaat Board, Chandeliers, Rehals, PA Boxes!)
    const mosqInt = new THREE.Group();
    mosqInt.name = 'PoliceLinesInt_Mosjid2F';
    // Marble support columns inside prayer hall (both GF & 2F)
    for (const px of [251.2, 256.8]) {
      for (const pz of [cz - 4.2, cz + 4.2]) {
        cylinder(mosqInt, 0.24, 0.28, roofY - gfY, [px, (gfY + roofY) * 0.5, pz], mosqueMarbleMat, 12);
        cylinder(mosqInt, 0.34, 0.34, 0.18, [px, gfY + 0.14, pz], mosaicTealMat, 12);
        cylinder(mosqInt, 0.34, 0.34, 0.18, [px, f2Y + 0.14, pz], mosaicTealMat, 12);
      }
    }
    // Ornate Stepped Marble & Emerald-Mosaic Qibla Mihrab (cleanly staggered X offsets = ZERO z-fighting!) + Calligraphy Plaque ABOVE!
    for (const flY of [gfY, f2Y]) {
      box(mosqInt, [0.22, 2.86, 3.20], [x0 + 0.47, flY + 1.43, cz], mosqueMarbleMat);
      box(mosqInt, [0.14, 2.66, 2.55], [x0 + 0.62, flY + 1.33, cz], mosaicTealMat, { uvScale: 1.4 });
      box(mosqInt, [0.10, 2.38, 1.85], [x0 + 0.72, flY + 1.22, cz], mosqueMarbleMat);
      // Carved Pointed Islamic Mihrab Arch Crown framing the Qibla Niche!
      buildArchSpan(mosqInt, 'Z', cz - 0.92, cz + 0.92, flY + 1.56, flY + 2.60, x0 + 0.78, 0.14, mosaicTealMat, { pointed: true, trimMat: brassGoldMat });
      box(mosqInt, [0.08, 0.08, 1.75], [x0 + 0.80, flY + 2.48, cz], warmChandelierMat);
      // Ornate Arabic Calligraphy Frieze Plaque mounted cleanly ABOVE Mihrab (ZERO overlap!)
      box(mosqInt, [0.06, 0.76, 3.24], [x0 + 0.46, flY + 3.36, cz], brassGoldMat);
      const calPanel = new THREE.Mesh(new THREE.PlaneGeometry(3.16, 0.70), mosqueCalligraphyMat);
      calPanel.position.set(x0 + 0.52, flY + 3.36, cz);
      calPanel.rotation.y = Math.PI * 0.5;
      mosqInt.add(calPanel);
      // 3-Step Carved Warm Golden-Teak & Brass Mimbar Pulpit with Handrails + Imam Gooseneck Mic
      box(mosqInt, [1.26, 0.36, 0.96], [x0 + 1.15, flY + 0.18, cz - 2.35], teakMimbarMat);
      box(mosqInt, [0.88, 0.72, 0.96], [x0 + 0.96, flY + 0.36, cz - 2.35], teakMimbarMat);
      box(mosqInt, [0.50, 1.10, 0.96], [x0 + 0.77, flY + 0.55, cz - 2.35], teakMimbarMat);
      // Brass step edge trims + carved Mimbar side rails
      box(mosqInt, [0.04, 0.04, 0.98], [x0 + 1.78, flY + 0.36, cz - 2.35], brassGoldMat);
      box(mosqInt, [0.04, 0.04, 0.98], [x0 + 1.40, flY + 0.72, cz - 2.35], brassGoldMat);
      box(mosqInt, [0.04, 0.04, 0.98], [x0 + 1.02, flY + 1.10, cz - 2.35], brassGoldMat);
      for (const rz of [cz - 2.82, cz - 1.88]) {
        rodBetween(mosqInt, [x0 + 1.72, flY + 0.95, rz], [x0 + 0.58, flY + 1.72, rz], 0.024, brassGoldMat, 6);
        cylinder(mosqInt, 0.022, 0.024, 0.62, [x0 + 1.72, flY + 0.64, rz], teakMimbarMat, 6);
        cylinder(mosqInt, 0.022, 0.024, 0.64, [x0 + 0.58, flY + 1.40, rz], teakMimbarMat, 6);
      }
      cylinder(mosqInt, 0.015, 0.02, 1.35, [x0 + 1.25, flY + 0.68, cz + 0.45], chromeMat, 6);
      // Warm Golden-Teak Quran Rehal bookstands
      for (const rz of [cz + 2.4, cz + 3.8]) box(mosqInt, [0.42, 0.36, 0.48], [x0 + 1.15, flY + 0.20, rz], teakMimbarMat);
      // Glowing Bengali Digital Jamaat Prayer Time LED Board mounted right beside Mihrab!
      const jb = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.45), jamaatBoardMat);
      jb.position.set(x0 + 0.42, flY + 2.05, cz + 3.2);
      jb.rotation.y = Math.PI * 0.5;
      mosqInt.add(jb);
      // Grand Brass & Crystal Chandelier + Spinning Fans & Tube Lights positioned cleanly in OPEN ceiling bays (ZERO column clipping!)
      addMosqueChandelier(mosqInt, [cx, flY + 3.82, cz], 2);
      for (const [fx, fz] of [[249.4, cz - 6.0], [254.0, cz - 6.0], [258.6, cz - 6.0], [254.0, cz + 6.0], [258.6, cz + 6.0]]) {
        addCeilingFan([fx, flY + 3.80, fz]);
      }
      for (const [lx, lz] of [[249.4, cz], [258.6, cz], [254.0, cz - 3.6], [254.0, cz + 3.6]]) {
        box(mosqInt, [1.5, 0.06, 0.16], [lx, flY + 3.84, lz], indoorTubeMat);
      }
      for (const sz of [z0 + 0.55, z1 - 0.55]) box(mosqInt, [0.28, 0.46, 0.24], [x0 + 0.62, flY + 3.1, sz], whiteSteelMat);
      // Sittable Prayer Mats (জায়নামাজ) facing West Qibla!
      seats.push(
        { x: 253.8, y: flY + 0.18, z: cz, yaw: -Math.PI * 0.5, label: flY < 2 ? 'Mosque GF Prayer Mat (জায়নামাজ)' : 'Mosque 2F Prayer Mat (জায়নামাজ)' },
        { x: 257.0, y: flY + 0.18, z: cz, yaw: -Math.PI * 0.5, label: flY < 2 ? 'Mosque GF Prayer Mat (জায়নামাজ)' : 'Mosque 2F Prayer Mat (জায়নামাজ)' },
      );
    }
    // Open 3-Tier Warm Golden-Teak Shoe Rack along GF East Veranda + Carved Quran Bookshelf + 2F Central Dome Oculus!
    for (const sy of [0.16, 0.48, 0.80]) box(mosqInt, [0.42, 0.045, 2.75], [xInnerE + 0.34, gfY + sy, z0 + 2.2], teakMimbarMat);
    for (const sz of [z0 + 0.86, z0 + 2.2, z0 + 3.54]) box(mosqInt, [0.44, 0.92, 0.06], [xInnerE + 0.34, gfY + 0.46, sz], teakMimbarMat);
    box(mosqInt, [0.46, 1.85, 1.35], [x0 + 0.62, gfY + 0.94, z0 + 2.4], teakMimbarMat);
    const oculusRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.10, 8, 24), brassGoldMat);
    oculusRing.rotation.x = Math.PI * 0.5;
    oculusRing.position.set(cx, roofY - 0.14, cz);
    mosqInt.add(oculusRing);
    const oculusGlow = new THREE.Mesh(new THREE.TorusGeometry(2.50, 0.04, 6, 24), warmChandelierMat);
    oculusGlow.rotation.x = Math.PI * 0.5;
    oculusGlow.position.set(cx, roofY - 0.18, cz);
    mosqInt.add(oculusGlow);
    // Warm brass wall lantern sconces on East Veranda columns (GF & 2F)
    for (const flY of [gfY, f2Y]) {
      for (const lz of [-508.4, -505.0, -501.6, -498.2]) {
        const sconce = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), warmChandelierMat);
        sconce.position.set(x1 - 0.02, flY + 2.15, lz);
        mosqInt.add(sconce);
      }
    }

    mergeStaticMeshes(mosqInt);
    root.add(mosqInt);
    interiorGroups.push({ group: mosqInt, cx, cz, maxDistSq: 64 * 64 });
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
    addCeilingFan([cx, gfH - 0.14, cz]);
    seats.push({ x: x1 - 2.8, y: fy + 0.46, z: cz, yaw: Math.PI * 0.5, label: 'Entrance Guard Desk Chair' });
    mergeStaticMeshes(guardInt);
    root.add(guardInt);
    interiorGroups.push({ group: guardInt, cx, cz, maxDistSq: 48 * 48 });
  }

  // =========================================================================
  // 5C) 2-STORY SALMON/PEACH RESERVE OFFICE (Curved Arches + WALKABLE GF & 2F!)
  // =========================================================================
  {
    const x0 = 274.2, x1 = 287.8, z0 = -496.5, z1 = -486.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, fy = 0.34, f2Y = 4.05, totH = 7.95;

    box(exteriorStatic, [x1 - x0 + 0.5, fy, z1 - z0 + 0.5], [cx, fy * 0.5, cz], travertineStoneMat);
    box(exteriorStatic, [x1 - x0, 0.08, z1 - z0], [cx, fy + 0.04, cz], emperadorMarbleMat, { uvScale: 2.2 });
    box(exteriorStatic, [0.85, 0.16, 3.2], [x0 - 0.42, 0.08, cz], travertineStoneMat);

    for (const pz of [z0 + 0.25, cz - 1.55, cz + 1.55, z1 - 0.25]) {
      addSolidBox(exteriorStatic, x0, x0 + 0.42, pz - 0.24, pz + 0.24, 0, f2Y, salmonBuildingMat);
      for (let qy = 0.6; qy < f2Y - 0.2; qy += 0.48) box(exteriorStatic, [0.48, 0.18, 0.54], [x0 + 0.21, qy, pz], creamPlasterMat);
    }
    buildArchSpan(exteriorStatic, 'Z', z0 + 0.49, cz - 1.79, 2.70, f2Y - 0.12, x0 + 0.21, 0.38, salmonBuildingMat, { trimMat: creamPlasterMat });
    buildArchSpan(exteriorStatic, 'Z', cz - 1.31, cz + 1.31, 2.55, f2Y - 0.12, x0 + 0.21, 0.38, salmonBuildingMat, { trimMat: creamPlasterMat });
    buildArchSpan(exteriorStatic, 'Z', cz + 1.79, z1 - 0.49, 2.70, f2Y - 0.12, x0 + 0.21, 0.38, salmonBuildingMat, { trimMat: creamPlasterMat });

    // Hollow Perimeter Walls on BOTH GF & 2F (complete 2F NW & SW veranda corner returns = ZERO corner gaps!)
    addSolidBox(exteriorStatic, x0 + 2.1, x1, z0, z0 + 0.28, 0, totH, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x0 + 2.1, x1, z1 - 0.28, z1, 0, totH, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x0, x0 + 2.18, z0, z0 + 0.28, f2Y, totH, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x0, x0 + 2.18, z1 - 0.28, z1, f2Y, totH, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, x1 - 0.28, x1, z0, z1, 0, totH, salmonBuildingMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, 276.3, 276.58, z0, cz - 1.15, 0, f2Y, salmonBuildingMat);
    addSolidBox(exteriorStatic, 276.3, 276.58, cz + 1.15, z1, 0, f2Y, salmonBuildingMat);
    box(exteriorStatic, [0.30, 1.25, 2.35], [276.44, 3.42, cz], salmonBuildingMat);
    addSolidBox(exteriorStatic, x0, x0 + 0.30, z0, z1, f2Y, totH, salmonBuildingMat, { uvScale: 3.0 });

    // 2F Floor Slab (cleanly inset inside perimeter brick walls + cutout at SE stair x = 283.6..287.4, z = -488.6..-486.3)
    box(exteriorStatic, [x1 - x0 - 0.34, 0.14, 7.50], [cx, f2Y - 0.07, -492.45], mosqueMarbleMat, { uvScale: 2.0 });
    box(exteriorStatic, [9.15, 0.14, 2.55], [278.95, f2Y - 0.07, -487.55], mosqueMarbleMat, { uvScale: 2.0 });
    box(exteriorStatic, [x1 - x0 - 0.44, 0.08, 7.46], [cx, f2Y - 0.18, -492.45], ceilingWhiteMat);
    box(exteriorStatic, [x1 - x0 + 0.4, 0.24, z1 - z0 + 0.4], [cx, totH, cz], creamPlasterMat);
    box(exteriorStatic, [x1 - x0 - 0.4, 0.08, z1 - z0 - 0.4], [cx, totH - 0.14, cz], ceilingWhiteMat);
    box(exteriorStatic, [x1 - x0 + 0.42, 0.78, z1 - z0 + 0.42], [cx, totH + 0.48, cz], salmonBuildingMat);

    // Internal Staircase climbing GF -> 2F Commander Office (z = -488.3..-486.4, x = 283.6 -> 287.3)!
    for (let s = 0; s < 14; s++) {
      const sy = fy + ((s + 1) / 14) * (f2Y - fy);
      const sx = 283.6 + ((s + 0.5) / 14) * 3.6;
      box(exteriorStatic, [0.30, 0.32, 1.8], [sx, sy - 0.14, -487.35], walnutWoodMat);
    }

    for (const qx of [x0, x1]) for (const qz of [z0, z1]) for (let qy = 0.55; qy < totH; qy += 0.56) box(exteriorStatic, [0.48, 0.24, 0.48], [qx, qy, qz], creamPlasterMat);
    for (const wz of [z0 + 2.4, cz, z1 - 2.4]) addDetailedWindow(exteriorStatic, 'Z', x0 - 0.04, 5.85, wz, 1.85, 1.50, { withChajja: true, faceSign: -1 });
    addSplitAC(exteriorStatic, x0 - 0.20, 4.55, z0 + 1.2, -Math.PI * 0.5);
    addRoofTankAndMumty(exteriorStatic, x0, x1, z0, z1, totH, salmonBuildingMat);

    addSign(dynamicG, { title: 'রিজার্ভ অফিস · জেলা পুলিশ লাইনস্, খুলনা', subtitle: 'RESERVE OFFICE & DUTY OFFICER · KHULNA DISTRICT POLICE', bg: '#132458', fg: '#ffffff', accent: '#facc15', border: '#ffffff' }, [x0 - 0.16, 4.10, cz], -Math.PI * 0.5, 6.4, 0.98, true);

    addHingedDoor({ x: 276.44, y: fy + 0.04, z: cz - 1.10, width: 2.20, height: 2.55, axis: 'Z', swingSign: 1, mat: walnutWoodMat, label: 'Police Reserve Office Door', startOpen: true });

    const adminInt = new THREE.Group();
    adminInt.name = 'PoliceLinesInt_Admin2F';
    // GF Duty Desk + Filing Cabinets + Waiting Bench
    box(adminInt, [1.0, 0.96, 3.6], [x1 - 2.6, fy + 0.48, -492.4], walnutWoodMat);
    box(adminInt, [0.46, 0.34, 0.08], [x1 - 2.5, fy + 1.14, -493.0], darkMetalMat);
    for (const ax of [278.4, 280.8, 283.2]) box(adminInt, [1.25, 2.15, 0.56], [ax, fy + 1.10, z0 + 0.62], wallPanelInsetMat);
    box(adminInt, [3.2, 0.46, 0.56], [280.6, fy + 0.25, z1 - 0.72], walnutWoodMat);
    seats.push({ x: 280.6, y: fy + 0.48, z: z1 - 0.78, yaw: Math.PI, label: 'Reserve Office Waiting Bench' });
    // 2F Reserve Inspector Executive Desk + Sofa Lounge
    box(adminInt, [1.25, 0.88, 2.8], [278.5, f2Y + 0.46, cz], walnutWoodMat);
    box(adminInt, [0.78, 0.46, 2.4], [283.0, f2Y + 0.26, -493.6], policeBlueGateMat);
    seats.push({ x: 279.6, y: f2Y + 0.48, z: cz, yaw: -Math.PI * 0.5, label: 'Reserve Commander Executive Chair' });
    for (const flY of [fy, f2Y]) {
      for (const lx of [279.0, 284.2]) {
        box(adminInt, [1.8, 0.06, 0.18], [lx, flY + 3.45, -493.0], indoorTubeMat);
        addCeilingFan([lx, flY + 3.44, -490.2]);
      }
    }
    mergeStaticMeshes(adminInt);
    root.add(adminInt);
    interiorGroups.push({ group: adminInt, cx, cz, maxDistSq: 54 * 54 });
  }

  // =========================================================================
  // 5D) 3-STORY DIVISIONAL POLICE HOSPITAL (REAL MARBLE + WALKABLE LOBBY, DOCTOR ROOM & 8-BED WARD!)
  // =========================================================================
  {
    const x0 = 236.0, x1 = 260.5, z0 = -488.0, z1 = -436.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, fy = 0.36, gfH = 3.90, totH = 11.55;

    box(exteriorStatic, [x1 - x0 + 0.5, fy, z1 - z0 + 0.5], [cx, fy * 0.5, cz], travertineStoneMat);
    box(exteriorStatic, [x1 - x0 - 0.2, 0.08, z1 - z0 - 0.2], [cx, fy + 0.04, cz], mosqueMarbleMat, { uvScale: 2.2 });
    box(exteriorStatic, [4.5, 0.28, 7.8], [x1 + 2.15, 3.90, cz], creamPlasterMat);
    box(exteriorStatic, [4.66, 0.22, 7.96], [x1 + 2.15, 4.14, cz], hospitalTealMat);
    addSolidBox(exteriorStatic, x1 + 3.68, x1 + 4.22, cz - 3.45, cz - 2.90, 0, 3.90, travertineStoneMat);
    addSolidBox(exteriorStatic, x1 + 3.68, x1 + 4.22, cz + 2.90, cz + 3.45, 0, 3.90, travertineStoneMat);
    box(exteriorStatic, [2.5, 0.18, 4.0], [x1 + 1.15, 0.09, cz], slateTileMat);

    // Wide 34m Walkable Ground-Floor Hospital Wing (z = -479..-445, open glass doors at x=x1, cz±1.65!)
    addSolidBox(exteriorStatic, x0, x1, z0, -479.0, 0, totH, creamPlasterMat, { uvScale: 3.2 });
    addSolidBox(exteriorStatic, x0, x1, -445.0, z1, 0, totH, creamPlasterMat, { uvScale: 3.2 });
    addSolidBox(exteriorStatic, x0, x0 + 0.36, -479.0, -445.0, 0, gfH, creamPlasterMat, { uvScale: 3.2 });
    addSolidBox(exteriorStatic, x1 - 0.36, x1, -479.0, cz - 1.65, 0, gfH, creamPlasterMat, { uvScale: 3.2 });
    addSolidBox(exteriorStatic, x1 - 0.36, x1, cz + 1.65, -445.0, 0, gfH, creamPlasterMat, { uvScale: 3.2 });
    box(exteriorStatic, [x1 - x0, totH - gfH, 34.4], [cx, gfH + (totH - gfH) * 0.5, cz], creamPlasterMat, { uvScale: 3.2 });
    box(exteriorStatic, [x1 - x0 - 0.6, 0.08, 33.8], [cx, gfH - 0.08, cz], ceilingWhiteMat);
    addDoubleHingedDoorZ({
      x: x1 - 0.18, y: fy + 0.04, zCenter: cz, totalWidth: 3.22, height: 2.68,
      mat: glassMat, label: 'Police Hospital Main Glass Doors', startOpen: true, minY: fy,
    });

    for (let fl = 0; fl < 3; fl++) {
      const bandY = fl === 0 ? (gfH + 0.12) : (fl * 3.70 + 3.60);
      if (fl === 0) {
        // Hollow exterior perimeter trim strips above GF ceiling so ZERO teal band ever cuts inside walkable Hospital hall!
        box(exteriorStatic, [0.16, 0.28, z1 - z0 + 0.24], [x1 + 0.06, bandY, cz], hospitalTealMat);
        box(exteriorStatic, [0.16, 0.28, z1 - z0 + 0.24], [x0 - 0.06, bandY, cz], hospitalTealMat);
        box(exteriorStatic, [x1 - x0 + 0.24, 0.28, 0.16], [cx, bandY, z0 - 0.06], hospitalTealMat);
        box(exteriorStatic, [x1 - x0 + 0.24, 0.28, 0.16], [cx, bandY, z1 + 0.06], hospitalTealMat);
      } else {
        box(exteriorStatic, [x1 - x0 + 0.24, 0.30, z1 - z0 + 0.24], [cx, bandY, cz], hospitalTealMat);
      }
      for (let wz = z0 + 3.6; wz <= z1 - 3.6; wz += 4.6) {
        if (fl === 0 && Math.abs(wz - cz) < 3.4) continue;
        addDetailedWindow(exteriorStatic, 'Z', x1 + 0.04, fl * 3.70 + 2.08, wz, 2.22, 1.52, { withChajja: true, faceSign: 1 });
      }
      if (fl >= 1) addSplitAC(exteriorStatic, x1 + 0.22, fl * 3.70 + 1.25, z0 + 1.35, Math.PI * 0.5);
    }
    addRoofTankAndMumty(exteriorStatic, x0, x1, z0, z1, totH, creamPlasterMat);
    box(exteriorStatic, [0.14, 1.55, 0.44], [x1 + 4.34, 5.10, cz], redCrossMat);
    box(exteriorStatic, [0.14, 0.44, 1.55], [x1 + 4.34, 5.10, cz], redCrossMat);
    addSign(dynamicG, { title: 'ডিভিশনাল পুলিশ হাসপাতাল, খুলনা', subtitle: 'DIVISIONAL POLICE HOSPITAL · EMERGENCY & INPATIENT', bg: '#ffffff', fg: '#0f766e', accent: '#dc2626', border: '#0f766e', width: 1024, height: 240 }, [x1 + 4.62, 4.02, cz], Math.PI * 0.5, 6.8, 1.18, true);
    // Glowing Emergency Blade Sign + Chrome Accessibility Ramp Handrails under Hospital Portico!
    addSign(dynamicG, { title: 'EMERGENCY · জরুরি বিভাগ', subtitle: '২৪ ঘণ্টা সেবা · 24/7', bg: '#b91c1c', fg: '#ffffff', accent: '#fef08a', border: '#ffffff', width: 512, height: 180 }, [x1 + 4.30, 2.75, cz - 3.18], Math.PI * 0.5, 1.65, 0.56, true);
    for (const rz of [cz - 1.95, cz + 1.95]) {
      rodBetween(exteriorStatic, [x1 + 0.1, 1.12, rz], [x1 + 2.35, 0.90, rz], 0.025, chromeMat, 6);
      cylinder(exteriorStatic, 0.022, 0.022, 0.92, [x1 + 2.35, 0.46, rz], chromeMat, 6);
    }

    const hospInt = new THREE.Group();
    hospInt.name = 'PoliceLinesInt_Hospital';
    // Reception & Pharmacy Dispensary Counter
    box(hospInt, [0.90, 1.05, 5.2], [x1 - 5.2, fy + 0.54, cz], creamPlasterMat);
    box(hospInt, [0.98, 0.08, 5.3], [x1 - 5.2, fy + 1.10, cz], hospitalTealMat);
    // Doctor Consultation Desk (North side of hall)
    box(hospInt, [1.8, 0.86, 1.1], [250.0, fy + 0.45, -474.5], walnutWoodMat);
    seats.push({ x: 250.0, y: fy + 0.46, z: -473.2, yaw: Math.PI, label: 'Hospital Doctor Chair' });
    for (const wz of [cz - 5.6, cz + 5.6]) {
      box(hospInt, [3.0, 0.44, 0.56], [x1 - 3.2, fy + 0.24, wz], hospitalTealMat);
      seats.push({ x: x1 - 3.2, y: fy + 0.46, z: wz, yaw: Math.PI * 0.5, label: 'Police Hospital Waiting Bench' });
    }
    // 8-Bed Inpatient Ward along West Wall!
    for (let bz = -476.0; bz <= -448.0; bz += 3.8) {
      box(hospInt, [2.15, 0.42, 0.96], [x0 + 2.1, fy + 0.28, bz], whiteSteelMat);
      box(hospInt, [2.05, 0.18, 0.88], [x0 + 2.1, fy + 0.56, bz], mosqueMarbleMat);
      box(hospInt, [0.35, 0.14, 0.62], [x0 + 1.35, fy + 0.70, bz], hospitalTealMat);
      box(hospInt, [2.2, 1.45, 0.05], [x0 + 2.1, fy + 1.32, bz + 1.85], hospitalTealMat);
    }
    for (const lx of [243.0, 251.5, 257.0]) {
      for (const lz of [-472.0, -462.0, -452.0]) {
        box(hospInt, [2.2, 0.06, 0.22], [lx, gfH - 0.14, lz], indoorTubeMat);
      }
      addCeilingFan([lx, gfH - 0.14, -457.0]);
      addCeilingFan([lx, gfH - 0.14, -467.0]);
    }
    mergeStaticMeshes(hospInt);
    root.add(hospInt);
    interiorGroups.push({ group: hospInt, cx, cz, maxDistSq: 60 * 60 });
  }

  // =========================================================================
  // 5E) POLICE CANTEEN (REAL PHOTO CANTEEN COUNTERS & VISICOOLER — 100% WALKABLE!)
  // =========================================================================
  {
    const x0 = 250.5, x1 = 262.0, z0 = -431.0, z1 = -419.5;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, fy = 0.24, h = 3.60;
    box(exteriorStatic, [x1 - x0 + 0.4, fy, z1 - z0 + 0.4], [cx, fy * 0.5, cz], travertineStoneMat);
    box(exteriorStatic, [x1 - x0, 0.06, z1 - z0], [cx, fy + 0.03, cz], mosqueMarbleMat, { uvScale: 1.8 });
    addSolidBox(exteriorStatic, x0, x0 + 0.26, z0, z1, 0, h, creamPlasterMat);
    addSolidBox(exteriorStatic, x0, x1, z0, z0 + 0.26, 0, h, creamPlasterMat);
    addSolidBox(exteriorStatic, x0, x1, z1 - 0.26, z1, 0, h, creamPlasterMat);
    addSolidBox(exteriorStatic, x1 - 0.26, x1, z0, cz - 1.4, 0, h, creamPlasterMat);
    addSolidBox(exteriorStatic, x1 - 0.26, x1, cz + 1.4, z1, 0, h, creamPlasterMat);
    box(exteriorStatic, [x1 - x0 + 0.6, 0.22, z1 - z0 + 0.6], [cx, h + 0.11, cz], galvRoofMat);
    box(exteriorStatic, [x1 - x0 - 0.4, 0.08, z1 - z0 - 0.4], [cx, h - 0.06, cz], ceilingWhiteMat);
    const awn = box(exteriorStatic, [2.2, 0.10, z1 - z0], [x1 + 1.0, 2.88, cz], galvRoofMat);
    awn.rotation.z = -0.18;
    addSign(dynamicG, { title: 'পুলিশ ক্যান্টিন · জেলা পুলিশ লাইনস্', subtitle: 'POLICE CANTEEN · TEA, SINGARA & MEALS', bg: '#b91c1c', fg: '#ffffff', accent: '#fde047', border: '#fde047' }, [x1 + 0.16, 3.28, cz], Math.PI * 0.5, 5.4, 0.90, true);

    const cantInt = new THREE.Group();
    cantInt.name = 'PoliceLinesInt_Canteen';
    // Real photo canteen & tea stall counter + Visicooler beverage fridge!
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
    addCeilingFan([cx, h - 0.14, cz]);
    mergeStaticMeshes(cantInt);
    root.add(cantInt);
    interiorGroups.push({ group: cantInt, cx, cz, maxDistSq: 50 * 50 });
  }

  // =========================================================================
  // 5F) CENTRAL PARADE GROUND (REAL 2K KHULNA DURBA TURF + 3D GRASS + MARBLE SALUTING PAVILION + FLOODLIGHTS!)
  // =========================================================================
  {
    const px0 = 274.5, px1 = 316.5, pz0 = -483.0, pz1 = -418.0;
    const pcx = (px0 + px1) * 0.5, pcz = (pz0 + pz1) * 0.5;
    const pw = px1 - px0, pd = pz1 - pz0;

    // REAL 2K Photographed Khulna Durba Turf Field + Brick-and-Limewash Perimeter Curb!
    box(roadStatic, [pw, 0.08, pd], [pcx, 0.02, pcz], paradeGrassMat, { castShadow: false, uvScale: 6.5 });
    box(roadStatic, [pw + 0.8, 0.18, 0.34], [pcx, 0.09, pz0], brickOldMat, { castShadow: false, uvScale: 1.5 });
    box(roadStatic, [pw + 0.8, 0.18, 0.34], [pcx, 0.09, pz1], brickOldMat, { castShadow: false, uvScale: 1.5 });
    box(roadStatic, [0.34, 0.18, pd + 0.8], [px0, 0.09, pcz], brickOldMat, { castShadow: false, uvScale: 1.5 });
    box(roadStatic, [0.34, 0.18, pd + 0.8], [px1, 0.09, pcz], brickOldMat, { castShadow: false, uvScale: 1.5 });
    box(roadStatic, [pw + 0.9, 0.04, 0.36], [pcx, 0.19, pz0], whiteSteelMat, { castShadow: false });
    box(roadStatic, [pw + 0.9, 0.04, 0.36], [pcx, 0.19, pz1], whiteSteelMat, { castShadow: false });
    box(roadStatic, [0.36, 0.04, pd + 0.9], [px0, 0.19, pcz], whiteSteelMat, { castShadow: false });
    box(roadStatic, [0.36, 0.04, pd + 0.9], [px1, 0.19, pcz], whiteSteelMat, { castShadow: false });

    // Parade marching chalk lines + center drill circle + painted Police parade marker posts!
    box(roadStatic, [pw - 5.0, 0.015, 0.12], [pcx, 0.068, pz0 + 4.5], chalkLineMat, { castShadow: false });
    box(roadStatic, [pw - 5.0, 0.015, 0.12], [pcx, 0.068, pz1 - 4.5], chalkLineMat, { castShadow: false });
    box(roadStatic, [pw - 5.0, 0.015, 0.12], [pcx, 0.068, pcz], chalkLineMat, { castShadow: false });
    box(roadStatic, [0.12, 0.015, pd - 9.0], [px0 + 2.5, 0.068, pcz], chalkLineMat, { castShadow: false });
    box(roadStatic, [0.12, 0.015, pd - 9.0], [px1 - 2.5, 0.068, pcz], chalkLineMat, { castShadow: false });
    const drillRing = new THREE.Mesh(new THREE.RingGeometry(5.6, 5.76, 36), chalkLineMat);
    drillRing.rotation.x = -Math.PI * 0.5;
    drillRing.position.set(pcx, 0.072, pcz);
    roadStatic.add(drillRing);
    for (let mz = pz0 + 10.0; mz <= pz1 - 8.0; mz += 11.0) {
      cylinder(exteriorStatic, 0.045, 0.055, 0.85, [px0 + 1.2, 0.44, mz], whiteSteelMat, 8);
      cylinder(exteriorStatic, 0.050, 0.050, 0.24, [px0 + 1.2, 0.78, mz], trunkBlueMat, 8);
    }

    // Grand Marble-Stepped Red Saluting Pavilion + Red Carpet Runner + Commander Podium + 3D Crest + Twin Flags!
    const dx = pcx, dz = pz0 + 3.8;
    box(exteriorStatic, [9.2, 0.24, 5.6], [dx, 0.12, dz], daisRedMat, { uvScale: 2.0 });
    box(exteriorStatic, [8.4, 0.24, 4.8], [dx, 0.36, dz], mosqueMarbleMat, { uvScale: 2.0 });
    box(exteriorStatic, [7.6, 0.24, 4.0], [dx, 0.60, dz], daisRedMat, { uvScale: 2.0 });
    box(exteriorStatic, [7.4, 0.04, 3.8], [dx, 0.74, dz], emperadorMarbleMat, { uvScale: 1.8 });
    // Stepped Ceremonial Red Carpet Runner hugging each marble riser cleanly + Carved Teak Commander Podium Lectern!
    box(exteriorStatic, [2.1, 0.024, 3.72], [dx, 0.764, dz], redGateMat, { castShadow: false });
    box(exteriorStatic, [2.1, 0.024, 0.44], [dx, 0.494, dz + 2.18], redGateMat, { castShadow: false });
    box(exteriorStatic, [2.1, 0.024, 0.44], [dx, 0.254, dz + 2.58], redGateMat, { castShadow: false });
    box(exteriorStatic, [0.78, 1.12, 0.56], [dx, 1.32, dz + 1.15], walnutWoodMat);
    box(exteriorStatic, [0.88, 0.06, 0.64], [dx, 1.90, dz + 1.15], brassGoldMat);
    cylinder(exteriorStatic, 0.012, 0.012, 0.26, [dx - 0.16, 2.04, dz + 1.05], darkMetalMat, 6);
    cylinder(exteriorStatic, 0.012, 0.012, 0.26, [dx + 0.16, 2.04, dz + 1.05], darkMetalMat, 6);
    box(exteriorStatic, [7.6, 0.12, 0.18], [dx, 1.50, dz - 1.86], mosqueMarbleMat);
    for (let bx = dx - 3.4; bx <= dx + 3.4; bx += 0.36) cylinder(exteriorStatic, 0.04, 0.055, 0.76, [bx, 1.10, dz - 1.86], mosqueMarbleMat, 8);
    for (const colX of [dx - 3.5, dx + 3.5]) {
      for (const colZ of [dz - 1.75, dz + 1.65]) {
        cylinder(exteriorStatic, 0.13, 0.15, 3.2, [colX, 2.32, colZ], mosqueMarbleMat, 12);
      }
    }
    box(exteriorStatic, [8.2, 0.24, 4.5], [dx, 3.96, dz], mosqueMarbleMat);
    box(exteriorStatic, [8.4, 0.32, 4.7], [dx, 4.22, dz], daisRedMat);
    // 3D Golden Circular Bangladesh Police Crest Medallion crowning the Pavilion Pediment!
    const crestRing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16), brassGoldMat);
    crestRing.rotation.x = Math.PI * 0.5;
    crestRing.position.set(dx, 4.82, dz + 2.32);
    exteriorStatic.add(crestRing);
    addSign(dynamicG, { title: 'খুলনা জেলা পুলিশ প্যারেড গ্রাউন্ড', subtitle: 'KHULNA DISTRICT POLICE · SALUTING DAIS', bg: '#132458', fg: '#ffffff', accent: '#facc15', border: '#facc15' }, [dx, 4.22, dz + 2.38], 0, 5.4, 0.76, true);

    // 4-Tier Concrete & Red-Painted VIP Parade Spectator Gallery Bleacher along East Parade Ground Edge (`x = 317.4..320.2`)!
    {
      const gx0 = 317.4, gz0 = -466.0, gz1 = -436.0, gcz = (gz0 + gz1) * 0.5, gLen = gz1 - gz0;
      for (let tier = 0; tier < 4; tier++) {
        const ty = (tier + 1) * 0.42;
        const tx = gx0 + tier * 0.68 + 0.34;
        box(exteriorStatic, [0.70, ty, gLen], [tx, ty * 0.5, gcz], tier % 2 === 0 ? weatheredConcreteMat : daisRedMat, { castShadow: false });
        box(exteriorStatic, [0.72, 0.06, gLen + 0.04], [tx, ty + 0.02, gcz], mosqueMarbleMat, { castShadow: false });
      }
      addSolidBox(exteriorStatic, gx0 + 2.65, gx0 + 2.88, gz0, gz1, 0, 2.35, wallGrayMat);
      for (let sz = gz0 + 4.0; sz <= gz1 - 4.0; sz += 6.0) {
        seats.push({ x: gx0 + 0.42, y: 0.46, z: sz, yaw: -Math.PI * 0.5, label: 'Parade Ground Gallery Seat' });
      }
    }

    const bdFlagMat = new THREE.MeshStandardMaterial({ map: makeFlagTex(false), roughness: 0.72, side: THREE.DoubleSide });
    const plFlagMat = new THREE.MeshStandardMaterial({ map: makeFlagTex(true), roughness: 0.72, side: THREE.DoubleSide });
    for (const [fx, fMat] of [[dx - 5.8, bdFlagMat], [dx + 5.8, plFlagMat]]) {
      box(exteriorStatic, [1.2, 0.44, 1.2], [fx, 0.22, dz], mosqueMarbleMat);
      cylinder(exteriorStatic, 0.055, 0.095, 9.8, [fx, 5.1, dz], whiteSteelMat, 10);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), brassGoldMat);
      orb.position.set(fx, 10.05, dz);
      exteriorStatic.add(orb);
      const flagGeo = new THREE.PlaneGeometry(2.20, 1.35, 10, 4);
      flagGeo.translate(1.10, 0, 0);
      const flagMesh = new THREE.Mesh(flagGeo, fMat);
      flagMesh.position.set(fx, 9.20, dz);
      dynamicG.add(flagMesh);
      animatedFlags.push({ mesh: flagMesh, phase: fx * 0.2 });
    }

    // 4 Detailed Corner Parade Ground Floodlight Towers (4-Pod Stadium LED Arrays + Crossbars!)
    for (const [tx, tz] of [[px0 - 0.8, pz0 - 0.8], [px1 + 0.8, pz0 - 0.8], [px0 - 0.8, pz1 + 0.8], [px1 + 0.8, pz1 + 0.8]]) {
      cylinder(exteriorStatic, 0.10, 0.18, 12.2, [tx, 6.1, tz], darkMetalMat, 8);
      box(exteriorStatic, [2.10, 0.14, 0.22], [tx, 12.1, tz], darkMetalMat);
      box(exteriorStatic, [2.10, 0.14, 0.22], [tx, 12.65, tz], darkMetalMat);
      const zOff = tz < pcz ? 0.15 : -0.15;
      for (const podX of [-0.72, -0.24, 0.24, 0.72]) {
        box(exteriorStatic, [0.36, 0.34, 0.20], [tx + podX, 12.38, tz], darkMetalMat, { castShadow: false });
        box(exteriorStatic, [0.30, 0.24, 0.06], [tx + podX, 12.38, tz + zOff], lampGlowMat, { castShadow: false });
      }
    }
  }

  // =========================================================================
  // 5G) MOTORJAN (MT) OFFICE (NOW 100% WALKABLE!) + OPEN STEEL-TRUSS MT BAYS
  // =========================================================================
  {
    const x0 = 291.0, x1 = 314.0, z0 = -515.5, z1 = -504.5;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, fy = 0.28, gfH = 3.65, totH = 7.35;
    box(exteriorStatic, [x1 - x0 + 0.4, fy, z1 - z0 + 0.4], [cx, fy * 0.5, cz], splitStoneMat);
    box(exteriorStatic, [x1 - x0 - 0.2, 0.06, z1 - z0 - 0.2], [cx, fy + 0.03, cz], slateTileMat);
    // Hollow Walkable Ground-Floor MT Dispatch Office (openable South double door at x = 301.3..303.7!)
    addSolidBox(exteriorStatic, x0, x0 + 0.30, z0, z1, 0, gfH, splitStoneMat, { uvScale: 2.6 });
    addSolidBox(exteriorStatic, x1 - 0.30, x1, z0, z1, 0, gfH, splitStoneMat, { uvScale: 2.6 });
    addSolidBox(exteriorStatic, x0, x1, z0, z0 + 0.30, 0, gfH, splitStoneMat, { uvScale: 2.6 });
    addSolidBox(exteriorStatic, x0, 301.3, z1 - 0.30, z1, 0, gfH, splitStoneMat, { uvScale: 2.6 });
    addSolidBox(exteriorStatic, 303.7, x1, z1 - 0.30, z1, 0, gfH, splitStoneMat, { uvScale: 2.6 });
    box(exteriorStatic, [2.5, 1.15, 0.32], [cx, 3.08, z1 - 0.15], splitStoneMat);
    addHingedDoor({ x: 301.35, y: fy + 0.04, z: z1 - 0.15, width: 2.30, height: 2.45, axis: 'X', swingSign: -1, mat: walnutWoodMat, label: 'Motorjan (MT) Office Door', startOpen: true });

    box(exteriorStatic, [x1 - x0, totH - gfH, z1 - z0], [cx, gfH + (totH - gfH) * 0.5, cz], creamPlasterMat, { uvScale: 3.0 });
    box(exteriorStatic, [x1 - x0 - 0.5, 0.08, z1 - z0 - 0.5], [cx, gfH - 0.06, cz], ceilingWhiteMat);
    box(exteriorStatic, [23.4, 0.24, 11.4], [cx, gfH + 0.15, cz], hospitalTealMat);
    box(exteriorStatic, [23.6, 0.24, 11.6], [cx, totH + 0.12, cz], creamPlasterMat);
    for (let wx = 294.0; wx <= 311.0; wx += 3.4) {
      if (Math.abs(wx - cx) > 2.2) addDetailedWindow(exteriorStatic, 'X', wx, 1.85, z1 + 0.04, 1.85, 1.40, { withChajja: true, faceSign: 1 });
      addDetailedWindow(exteriorStatic, 'X', wx, 5.45, z1 + 0.04, 1.85, 1.40, { withChajja: true, faceSign: 1 });
    }
    addRoofTankAndMumty(exteriorStatic, x0, x1, z0, z1, totH, creamPlasterMat);
    addSign(dynamicG, { title: 'মোটরযান (এমটি) অফিস · জেলা পুলিশ লাইনস্, খুলনা', subtitle: 'MOTOR VEHICLE BRANCH · KHULNA DISTRICT POLICE', bg: '#132458', fg: '#ffffff', accent: '#facc15', border: '#ffffff', width: 1024, height: 240 }, [cx, 3.72, z1 + 0.22], 0, 9.4, 1.18, true);

    const mtInt = new THREE.Group();
    mtInt.name = 'PoliceLinesInt_MTOffice';
    box(mtInt, [4.6, 0.96, 0.90], [cx, fy + 0.48, z0 + 2.4], walnutWoodMat);
    for (const rx of [294.0, 297.5, 308.0, 311.5]) box(mtInt, [1.8, 2.2, 0.58], [rx, fy + 1.12, z0 + 0.72], darkMetalMat);
    for (const lx of [296.0, 302.5, 309.0]) {
      box(mtInt, [2.0, 0.06, 0.18], [lx, gfH - 0.14, cz - 1.6], indoorTubeMat);
      addCeilingFan([lx, gfH - 0.14, cz + 1.5]);
    }
    seats.push({ x: cx, y: fy + 0.48, z: z0 + 1.5, yaw: 0, label: 'MT Officer Desk Chair' });
    mergeStaticMeshes(mtInt);
    root.add(mtInt);
    interiorGroups.push({ group: mtInt, cx, cz, maxDistSq: 54 * 54 });

    // Open Steel-Truss Corrugated Vehicle Bays (100% empty & ready for custom user vehicles!)
    const shedRoof = box(exteriorStatic, [11.6, 0.16, 76.0], [341.0, 4.18, -468.0], galvRoofMat);
    shedRoof.rotation.z = 0.08;
    for (let sz = -504.0; sz <= -432.0; sz += 9.0) {
      cylinder(exteriorStatic, 0.11, 0.12, 4.0, [335.8, 2.0, sz], darkMetalMat, 8);
      cylinder(exteriorStatic, 0.11, 0.12, 4.5, [346.2, 2.25, sz], darkMetalMat, 8);
      rodBetween(exteriorStatic, [335.8, 3.85, sz], [346.2, 4.35, sz], 0.055, darkMetalMat, 6);
      rodBetween(exteriorStatic, [335.8, 3.35, sz], [341.0, 4.10, sz], 0.035, darkMetalMat, 5);
      box(roadStatic, [0.22, 0.14, 2.4], [344.2, 0.07, sz + 4.5], curbYellowMat, { castShadow: false });
    }
    // Weathered 2-Story Pale-Yellow Quarter inside East wall
    addSolidBox(exteriorStatic, 333.5, 346.0, -424.0, -404.0, 0, 6.8, paleYellowMat, { uvScale: 2.8 });
    box(exteriorStatic, [12.8, 0.20, 20.4], [339.75, 3.45, -414.0], creamPlasterMat);
    for (let wz = -421.0; wz <= -407.0; wz += 4.5) {
      addDetailedWindow(exteriorStatic, 'Z', 333.46, 1.75, wz, 1.65, 1.38, { withChajja: true, faceSign: -1 });
      addDetailedWindow(exteriorStatic, 'Z', 333.46, 5.10, wz, 1.65, 1.38, { withChajja: true, faceSign: -1 });
    }
  }

  // =========================================================================
  // 5H) U-SHAPED HERITAGE RUST-RED PITCHED-ROOF BARRACKS & MOTOR WORKSHOP (ALL 3 WINGS WALKABLE!)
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
        const s1 = box(exteriorStatic, [w + 0.9, 0.16, slopeW], [cx, baseY + slopeW * Math.sin(pitch) * 0.5, cz - d * 0.24], rustRoofMat, { uvScale: 2.5 });
        s1.rotation.x = -pitch;
        const s2 = box(exteriorStatic, [w + 0.9, 0.16, slopeW], [cx, baseY + slopeW * Math.sin(pitch) * 0.5, cz + d * 0.24], rustRoofMat, { uvScale: 2.5 });
        s2.rotation.x = pitch;
        box(exteriorStatic, [w + 0.92, 0.18, 0.26], [cx, baseY + slopeW * Math.sin(pitch) + 0.02, cz], rustBracketMat);
      } else {
        const slopeW = w * 0.55;
        const s1 = box(exteriorStatic, [slopeW, 0.16, d + 0.9], [cx - w * 0.24, baseY + slopeW * Math.sin(pitch) * 0.5, cz], rustRoofMat, { uvScale: 2.5 });
        s1.rotation.z = pitch;
        const s2 = box(exteriorStatic, [slopeW, 0.16, d + 0.9], [cx + w * 0.24, baseY + slopeW * Math.sin(pitch) * 0.5, cz], rustRoofMat, { uvScale: 2.5 });
        s2.rotation.z = -pitch;
        box(exteriorStatic, [0.26, 0.18, d + 0.92], [cx, baseY + slopeW * Math.sin(pitch) + 0.02, cz], rustBracketMat);
      }
    };

    // North Wing — Walkable Motor Workshop
    box(exteriorStatic, [58.0, fy, 11.0], [bcx, fy * 0.5, -406.5], concreteRoadMat, { uvScale: 3.2 });
    addSolidBox(exteriorStatic, bx0, bx1, bz0, bz0 + 0.28, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, bx0, bx0 + 0.28, bz0, -401.0, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, bx1 - 0.28, bx1, bz0, -401.0, 0, bh, creamPlasterMat);
    for (let colX = bx0 + 2.0; colX <= bx1 - 2.0; colX += 7.6) addSolidBox(exteriorStatic, colX - 0.24, colX + 0.24, -401.4, -400.9, 0, bh, creamPlasterMat);
    addPitchedRoof(bcx, -406.5, 58.2, 11.6, bh, true);
    addSign(dynamicG, { title: 'মোটর ওয়ার্কশপ ও পুলিশ ব্যারাক · খুলনা জেলা', subtitle: 'DISTRICT POLICE MOTOR WORKSHOP & BARRACKS', bg: '#132458', fg: '#ffffff', accent: '#facc15', border: '#ffffff', width: 1024, height: 240 }, [bcx, 3.65, -400.7], 0, 9.2, 1.12, true);

    // West Wing — Walkable Police Barrack Dormitory
    box(exteriorStatic, [10.0, fy, 41.0], [285.0, fy * 0.5, -380.5], brickOldMat, { uvScale: 2.4 });
    box(exteriorStatic, [9.6, 0.06, 40.6], [285.0, fy + 0.03, -380.5], slateTileMat, { uvScale: 2.0 });
    addSolidBox(exteriorStatic, bx0, bx0 + 0.30, -401.0, bz1, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, bx0, 290.0, bz1 - 0.30, bz1, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, 289.7, 290.0, -401.0, -384.0, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, 289.7, 290.0, -379.0, bz1, 0, bh, creamPlasterMat);
    for (let wz = -398.0; wz <= -364.0; wz += 5.5) if (Math.abs(wz + 381.5) >= 3.0) addDetailedWindow(exteriorStatic, 'Z', 290.02, 2.0, wz, 1.55, 1.38, { withChajja: false, faceSign: 1 });
    addPitchedRoof(285.0, -380.5, 10.6, 41.2, bh, false);

    // East Wing — NOW ALSO 100% WALKABLE Police Barrack Dormitory!
    box(exteriorStatic, [10.0, fy, 41.0], [333.0, fy * 0.5, -380.5], brickOldMat, { uvScale: 2.4 });
    box(exteriorStatic, [9.6, 0.06, 40.6], [333.0, fy + 0.03, -380.5], slateTileMat, { uvScale: 2.0 });
    addSolidBox(exteriorStatic, bx1 - 0.30, bx1, -401.0, bz1, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, 328.0, bx1, bz1 - 0.30, bz1, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, 328.0, 328.3, -401.0, -384.0, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, 328.0, 328.3, -379.0, bz1, 0, bh, creamPlasterMat);
    for (let wz = -398.0; wz <= -364.0; wz += 5.5) if (Math.abs(wz + 381.5) >= 3.0) addDetailedWindow(exteriorStatic, 'Z', 327.96, 2.0, wz, 1.55, 1.38, { withChajja: false, faceSign: -1 });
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
        addCeilingFan([fanX, bh - 0.18, fz]);
      }
    }
    mergeStaticMeshes(barrackInt);
    root.add(barrackInt);
    interiorGroups.push({ group: barrackInt, cx: bcx, cz: bcz, maxDistSq: 68 * 68 });
  }

  // =========================================================================
  // 5I) POLICE LINE POND (পুলিশ লাইন পুকুর — Hyper-Water + Stepped Ghat, Cleanly West of Main Road!)
  // =========================================================================
  {
    const x0 = 238.5, x1 = 262.6, z0 = -410.0, z1 = -360.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5, w = x1 - x0, d = z1 - z0;
    box(roadStatic, [w + 0.6, 0.12, d + 0.6], [cx, -0.45, cz], drainDarkMat, { castShadow: false });
    const pondMat = waterHub
      ? waterHub.createWaterMaterial('pond', { polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
      : new THREE.MeshPhysicalMaterial({ color: 0x1d4d3e, roughness: 0.14, metalness: 0.06, clearcoat: 0.92, transparent: true, opacity: 0.94 });
    const pondMesh = new THREE.Mesh(createSubdividedRectWaterGeometry(w - 0.6, d - 0.6, 36, 48), pondMat);
    pondMesh.position.set(cx, 0.02, cz);
    pondMesh.receiveShadow = true;
    dynamicG.add(pondMesh);

    box(exteriorStatic, [w + 2.0, 0.36, 0.95], [cx, 0.18, z0 - 0.48], brickOldMat, { uvScale: 2.0 });
    box(exteriorStatic, [w + 2.0, 0.36, 0.95], [cx, 0.18, z1 + 0.48], brickOldMat, { uvScale: 2.0 });
    box(exteriorStatic, [0.95, 0.36, d + 1.8], [x0 - 0.48, 0.18, cz], brickOldMat, { uvScale: 2.0 });
    box(exteriorStatic, [0.95, 0.36, d + 1.8], [x1 + 0.48, 0.18, cz], brickOldMat, { uvScale: 2.0 });

    for (let st = 0; st < 5; st++) box(exteriorStatic, [0.60, 0.24, 7.6], [x1 - st * 0.48, 0.26 - st * 0.11, -385.0], concreteRoadMat);
    for (const gz of [-389.0, -381.0]) {
      box(exteriorStatic, [0.42, 0.92, 0.42], [x1 + 0.48, 0.46, gz], mosqueMarbleMat);
      const bollard = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), lampGlowMat);
      bollard.position.set(x1 + 0.48, 1.02, gz);
      exteriorStatic.add(bollard);
      rodBetween(exteriorStatic, [x1 + 0.35, 0.84, gz], [x1 - 2.0, 0.35, gz], 0.032, chromeMat, 6);
    }
    // Ornamental White-and-Teal Lakeside Balustrade along East Pond Promenade (cleanly leaving Ghat opening clear!)
    for (const [rz0, rz1] of [[z0, -389.4], [-380.6, z1]]) {
      const rLen = rz1 - rz0, rCz = (rz0 + rz1) * 0.5;
      box(exteriorStatic, [0.14, 0.10, rLen], [x1 + 0.48, 0.96, rCz], mosqueMarbleMat, { castShadow: false });
      box(exteriorStatic, [0.10, 0.06, rLen], [x1 + 0.48, 0.58, rCz], hospitalTealMat, { castShadow: false });
      for (let pz = rz0 + 1.2; pz <= rz1 - 0.8; pz += 2.2) {
        cylinder(exteriorStatic, 0.045, 0.055, 0.62, [x1 + 0.48, 0.64, pz], mosqueMarbleMat, 6);
      }
    }
    for (const bz of [-398.0, -372.0]) {
      box(exteriorStatic, [0.54, 0.44, 2.2], [x1 + 1.08, 0.22, bz], mosqueMarbleMat);
      seats.push({ x: x1 + 1.08, y: 0.46, z: bz, yaw: -Math.PI * 0.5, label: 'Police Line Pond Bench' });
    }
  }

  // =========================================================================
  // 6. REAL BOTANICAL TREES + 140+ 3D GPU-INSTANCED DURBA GRASS CLUMPS!
  // =========================================================================
  {
    const addPalm = (x, z, h = 11.8, seed = 100) => botanicalFoliage?.addPalm?.(x, 0, z, h, seed);
    const addShade = (x, z, s = 0.92, seed = 200, withBushes = false) => botanicalFoliage?.addShadeTree?.(x, 0, z, s, seed, { withBushes });
    const add3D = (url, x, y, z, h, rotY = 0, opts = {}) => tripoFoliage.add(url, x, y, z, h, rotY, { castShadow: false, maxDist: 155, ...opts });

    // Avenue palms cleanly clearing Mosque NE corner, Reserve Office porch & Sentry Booth!
    const avenuePalms = [
      [272.2, -511.8, 13.8], [272.2, -504.5, 12.6], [272.2, -498.8, 13.4], [272.4, -472.0, 12.8],
      [263.8, -515.4, 13.2], [263.8, -470.0, 12.4], [263.8, -434.0, 11.8],
    ];
    avenuePalms.forEach(([x, z, h], idx) => addPalm(x, z, h, 8100 + idx));
    // Avenue shade trees with ZERO walkway bushes & cleanly positioned away from Reserve Office, Mosque Ozu Khana & Hospital!
    const avenueShades = [
      [272.6, -482.5, 0.72], [272.6, -456.0, 0.82], [272.6, -438.0, 0.82], [272.6, -422.0, 0.82],
      [263.6, -485.0, 0.68], [263.6, -448.0, 0.74],
    ];
    avenueShades.forEach(([x, z, s], idx) => addShade(x, z, s, 8200 + idx, false));

    // Upright Bakul & Shade Trees cleanly behind Police Line Road West wall (skipping MT Shed z=-508..-422 so ZERO trees clip the shed roof!)
    for (let tz = -512.0; tz <= -266.0; tz += 18.0) {
      if (tz >= -508.5 && tz <= -422.0) continue;
      const cx = policeRoadCenterX(tz);
      if (Math.round(Math.abs(tz)) % 36 < 18) add3D(TRIPO_BAKUL_URL, cx - 6.8, 0.02, tz, 11.8, tz * 0.21, { scaleXZ: 0.92 });
      else addShade(cx - 6.6, tz, 0.96, 8300 + Math.round(Math.abs(tz)), true);
      if (Math.round(Math.abs(tz)) % 28 < 10) addPalm(cx - 5.6, tz + 7.5, 13.6, 8400 + Math.round(Math.abs(tz)));
    }
    for (const [tz, sc] of [[-483.5, 0.88], [-459.5, 0.90], [-431.5, 0.88], [-399.5, 0.92], [-361.5, 0.88], [-323.5, 0.90]]) {
      addShade(policeRoadCenterX(tz) + 5.6, tz, sc, 8500 + Math.round(Math.abs(tz)), false);
    }
    add3D(KHULNA_BOUGAINVILLEA_URL, 358.0, 1.78, -517.8, 1.85, 0.5, { maxDist: 115 });
    add3D(TRIPO_IXORA_URL, 357.8, 1.68, -512.5, 1.35, 1.3, { maxDist: 105 });

    add3D(TRIPO_KRISHNA_URL, 276.0, 0.02, -414.5, 11.5, 1.8, { scaleXZ: 0.92 });
    add3D(TRIPO_BAKUL_URL, 236.0, 0.02, -356.0, 11.2, 2.2, { scaleXZ: 0.90 });
    add3D(TRIPO_KRISHNA_URL, 275.5, 0.02, -356.0, 11.6, 0.4, { scaleXZ: 0.90 });
    for (let pz = -406.0; pz <= -364.0; pz += 14.0) addShade(235.2, pz, 0.86, 8600 + Math.round(Math.abs(pz)), true);
    // North boundary wall trees strictly in open gaps (cleanly clearing Mosque, Guard Quarter, MT Office & MT Shed!)
    for (const nx of [236.5, 287.5, 322.0]) addShade(nx, upperJessoreCenterZ(nx) + 9.2, 0.88, 8800 + Math.round(nx), false);

    // 140+ GPU-Instanced 3D Durba Grass Clumps framing the Parade Ground & Barracks Courtyard (exact Zilla School parity!)
    for (let i = 0; i < 20; i++) {
      const gx = 276.0 + (i / 19) * 39.0;
      const sc = 0.28 + (i % 4) * 0.04;
      add3D(DURBA_GRASS_3D_URL, gx, 0.05, -482.1, sc, i * 1.7, { maxDist: 62 });
      add3D(DURBA_GRASS_3D_URL, gx, 0.05, -418.9, sc * 1.08, i * 2.1, { maxDist: 62 });
    }
    for (let j = 0; j < 24; j++) {
      const gz = -481.0 + (j / 23) * 61.0;
      const sc = 0.27 + (j % 4) * 0.04;
      add3D(DURBA_GRASS_3D_URL, 275.4, 0.05, gz, sc, j * 1.3, { maxDist: 62 });
      add3D(DURBA_GRASS_3D_URL, 315.6, 0.05, gz, sc * 1.05, j * 1.9, { maxDist: 62 });
    }
    for (let k = 0; k < 24; k++) {
      const gx = 291.5 + (k % 6) * 6.8, gz = -396.0 + Math.floor(k / 6) * 10.5;
      add3D(DURBA_GRASS_3D_URL, gx, 0.045, gz, 0.28, k * 1.5, { maxDist: 56 });
    }

    add3D(KHULNA_KCC_DUSTBIN_URL, 274.6, 0.16, -518.2, 0.95, 0.4, { maxDist: 90 });
    add3D(KHULNA_KCC_DUSTBIN_URL, 349.0, 0.16, -519.0, 0.95, 1.8, { maxDist: 90 });
    add3D(KHULNA_POT_PLANT_URL, 273.5, 0.36, -493.5, 1.15, 0.5, { maxDist: 90 });
    add3D(KHULNA_POT_PLANT_URL, 273.5, 0.36, -489.0, 1.15, 2.1, { maxDist: 90 });
    add3D(KHULNA_POT_PLANT_URL, 264.2, 0.06, -506.6, 1.22, 0.4, { maxDist: 95 });
    add3D(KHULNA_POT_PLANT_URL, 264.2, 0.06, -500.0, 1.22, 1.9, { maxDist: 95 });
    add3D(KHULNA_CAMPUS_BENCH_URL, 273.6, 0.04, -460.0, 0.92, Math.PI * 0.5, { maxDist: 95 });
    add3D(KHULNA_CAMPUS_BENCH_URL, 273.6, 0.04, -445.0, 0.92, Math.PI * 0.5, { maxDist: 95 });
    seats.push(
      { x: 273.6, y: 0.46, z: -460.0, yaw: Math.PI * 0.5, label: 'Parade Ground Bench' },
      { x: 273.6, y: 0.46, z: -445.0, yaw: Math.PI * 0.5, label: 'Parade Ground Bench' },
    );

    tripoFoliage.build();
  }

  const plSkipMats = new Set(nightGlowMats);
  try { dedupeStaticMaterials(roadStatic, plSkipMats); } catch {}
  try { dedupeStaticMaterials(exteriorStatic, plSkipMats); } catch {}
  try { dedupeStaticMaterials(dynamicG, plSkipMats); } catch {}
  mergeStaticMeshes(roadStatic);
  mergeStaticMeshes(exteriorStatic);
  // Batch static signs, boards, bulbs & facade plaques inside dynamicG (skipping animated gates, fans, flags & pond!)
  {
    const dynSkip = new Set();
    for (const d of interactiveDoors) if (d?.pivot) dynSkip.add(d.pivot);
    for (const f of animatedFans) {
      if (f) { dynSkip.add(f); if (f.parent) dynSkip.add(f.parent); }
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
      root.add(coilInst);
    }
    if (roadStudPoints.length > 0) {
      const studGeo = new THREE.BoxGeometry(0.11, 0.024, 0.11);
      const studMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.72,
        roughness: 0.25,
        metalness: 0.35,
      });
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
      root.add(studInst);
    }
  }

  // =========================================================================
  // 7. STREAMING, MULTI-FLOOR WALKABLE HEIGHTS, COLLISIONS & INTERACTIONS
  // =========================================================================
  let visDistSq = 430 * 430;
  let lastShadowOn = null;
  let lastUpdateT = null;

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - 305.0, dz = playerPos.z - (-415.0);
    const want = (dx * dx + dz * dz) <= visDistSq;
    if (root.visible !== want) root.visible = want;
    if (!want) return;

    tripoFoliage.syncVisibility?.(playerPos);

    for (let i = 0; i < interiorGroups.length; i++) {
      const ig = interiorGroups[i];
      const idx = playerPos.x - ig.cx, idz = playerPos.z - ig.cz;
      const showInt = (idx * idx + idz * idz) <= ig.maxDistSq;
      if (ig.group.visible !== showInt) ig.group.visible = showInt;
    }

    // Tightened to Police Lines compound + 24m perimeter so distant Madrasah (x=208, z=-303) never submits Police Lines shadow casters!
    const nearShadow = playerPos.x >= 220 && playerPos.x <= 430 && playerPos.z >= -565 && playerPos.z <= -328;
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

    // 2-Story Police Lines Jame Mosjid (Steps -> GF 0.50m -> SW Switchback Stair -> 2F 4.50m!)
    if (x >= 263.5 && x <= 265.2 && z >= -506.4 && z <= -500.2) {
      const t = THREE.MathUtils.clamp((265.2 - x) / 1.7, 0, 1);
      tryY(0.04 + t * 0.48);
    }
    if (x >= 246.8 && x <= 263.7 && z >= -512.0 && z <= -494.6) {
      const inMosqStair = x >= 247.0 && x <= 251.5 && z >= -498.7 && z <= -494.9;
      tryY(0.54);
      if (inMosqStair) {
        if (z >= -498.7 && z <= -496.8 && x >= 248.4 && x <= 251.5) {
          const t = THREE.MathUtils.clamp((251.4 - x) / 3.0, 0, 1);
          tryY(0.50 + t * 2.00);
        }
        if (x >= 247.0 && x <= 248.5) tryY(2.50);
        if (z >= -496.8 && z <= -494.9 && x >= 248.4 && x <= 251.5) {
          const t = THREE.MathUtils.clamp((x - 248.4) / 3.0, 0, 1);
          tryY(2.50 + t * 2.00);
        }
      } else {
        tryY(4.54);
      }
    }

    // Weathered Entrance Guard Quarter
    if (x >= 274.0 && x <= 284.5 && z >= -513.8 && z <= -503.2) tryY(0.28);

    // 2-Story Reserve Office (GF 0.34m -> SE Stair -> 2F 4.05m!)
    if (x >= 274.0 && x <= 288.0 && z >= -496.7 && z <= -485.8) {
      const inResStair = x >= 283.5 && x <= 287.5 && z >= -488.6 && z <= -486.2;
      tryY(0.38);
      if (inResStair) {
        const t = THREE.MathUtils.clamp((x - 283.6) / 3.6, 0, 1);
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

    // Motorjan (MT) Office walkable ground floor
    if (x >= 290.8 && x <= 314.2 && z >= -515.7 && z <= -504.3) tryY(0.32);
    // Police Canteen interior
    if (x >= 250.3 && x <= 262.2 && z >= -431.2 && z <= -419.3) tryY(0.28);

    // Raised Red Saluting Pavilion (3 marble steps!)
    const sdx = Math.abs(x - 295.5), sdz = Math.abs(z - (-479.2));
    if (sdx <= 4.6 && sdz <= 2.8) {
      if (sdx <= 3.8 && sdz <= 2.0) tryY(0.76);
      else if (sdx <= 4.2 && sdz <= 2.4) tryY(0.48);
      else tryY(0.24);
    }

    // Walkable 4-Tier VIP Parade Ground Gallery Bleacher (`x = 317.4..320.2, z = -466..-436`)
    if (x >= 317.3 && x <= 320.2 && z >= -466.0 && z <= -436.0) {
      const tier = THREE.MathUtils.clamp(Math.floor((x - 317.4) / 0.68), 0, 3);
      tryY((tier + 1) * 0.42 + 0.03);
    }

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
      resolveCircleAABB(pos, radius, 246.6, 263.8, -512.2, -494.4);
      resolveCircleAABB(pos, radius, 235.8, 261.0, -488.2, -435.8);
      resolveCircleAABB(pos, radius, 274.0, 288.0, -496.8, -485.8);
      resolveCircleAABB(pos, radius, 274.0, 284.6, -513.8, -503.2);
      resolveCircleAABB(pos, radius, 290.8, 314.2, -515.7, -504.3);
    }
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { x, z } = pos;
    return (x >= 274.2 && x <= 284.4 && z >= -513.6 && z <= -503.4)
      || (x >= 274.2 && x <= 287.8 && z >= -496.5 && z <= -486.0)
      || (x >= 246.8 && x <= 263.6 && z >= -512.0 && z <= -494.6)
      || (x >= 236.0 && x <= 260.5 && z >= -479.0 && z <= -445.0)
      || (x >= 291.0 && x <= 314.0 && z >= -515.5 && z <= -504.5)
      || (x >= 250.5 && x <= 262.0 && z >= -431.0 && z <= -419.5)
      || (x >= 280.0 && x <= 338.0 && z >= -412.0 && z <= -401.0)
      || (x >= 280.0 && x <= 290.0 && z >= -401.0 && z <= -360.0)
      || (x >= 328.0 && x <= 338.0 && z >= -401.0 && z <= -360.0);
  }

  function getZoneName(x, z, footY = 0) {
    if (x >= 246.8 && x <= 263.6 && z >= -512.0 && z <= -494.6) {
      return footY >= 3.8 ? 'পুলিশ লাইনস্ জামে মসজিদ · ২য় তলা নামাজের হল' : 'পুলিশ লাইনস্ জামে মসজিদ · PRAYER HALL';
    }
    if (x >= 236.0 && x <= 260.5 && z >= -488.0 && z <= -436.0) return 'ডিভিশনাল পুলিশ হাসপাতাল · DIVISIONAL POLICE HOSPITAL';
    if (x >= 274.2 && x <= 287.8 && z >= -496.5 && z <= -486.0) return footY >= 3.5 ? 'RESERVE COMMANDER OFFICE (2F)' : 'KHULNA DISTRICT POLICE · RESERVE OFFICE';
    if (x >= 274.2 && x <= 284.4 && z >= -513.6 && z <= -503.4) return 'POLICE LINES GUARD QUARTER';
    if (x >= 291.0 && x <= 314.0 && z >= -515.5 && z <= -504.5) return 'মোটরযান (এমটি) অফিস · MOTOR VEHICLE BRANCH';
    if (x >= 250.5 && x <= 262.0 && z >= -431.0 && z <= -419.5) return 'পুলিশ ক্যান্টিন · POLICE CANTEEN';
    if (x >= 274.0 && x <= 317.0 && z >= -484.0 && z <= -418.0) return 'DISTRICT POLICE LINES · PARADE GROUND';
    if (x >= 280.0 && x <= 338.0 && z >= -412.0 && z <= -360.0) return 'POLICE LINES BARRACKS & MOTOR WORKSHOP';
    if (x >= 237.5 && x <= 263.8 && z >= -411.0 && z <= -359.0) return 'পুলিশ লাইন পুকুর · POLICE LINE POND';
    const rcx = policeRoadCenterX(z);
    if (Math.abs(x - rcx) <= 7.5 && z >= -526.0 && z <= -250.0) return 'পুলিশ লাইন রোড · POLICE LINE ROAD, KHULNA';
    if (x >= 232.0 && x <= 350.0 && z >= -524.0 && z <= -345.0) return 'খুলনা জেলা পুলিশ লাইনস্ · DISTRICT POLICE LINES';
    return null;
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    const isExtreme = q === 'extreme';
    const d = q === 'low' ? 240 : (q === 'medium' ? 330 : (q === 'high' ? 430 : (isExtreme ? 580 : 520)));
    visDistSq = d * d;
    tripoFoliage.setQualityMode?.(q, softwareFast);
    const isLow = q === 'low';
    const normBoost = isExtreme ? 1.18 : (q === 'ultra' ? 1.08 : 1.0);
    const envBoost = isExtreme ? 1.24 : (q === 'ultra' ? 1.12 : 1.0);
    for (const mat of pbrMats) {
      if (mat?.userData?.pbrNormalMap) {
        mat.normalMap = isLow ? null : mat.userData.pbrNormalMap;
        mat.roughnessMap = (isLow || q === 'medium') ? null : (mat.userData.pbrRoughnessMap || null);
        if (mat.normalScale && mat.normalMap) {
          if (mat.userData._plBaseNS === undefined) mat.userData._plBaseNS = mat.normalScale.x;
          const ns = mat.userData._plBaseNS * normBoost;
          mat.normalScale.set(ns, ns);
        }
      }
      if (typeof mat?.envMapIntensity === 'number') {
        if (mat.userData._plBaseEnv === undefined) mat.userData._plBaseEnv = mat.envMapIntensity;
        mat.envMapIntensity = isLow ? mat.userData._plBaseEnv * 0.65 : mat.userData._plBaseEnv * envBoost;
      }
      mat.needsUpdate = true;
    }
  }

  function setEnvironmentMap(envTex = null) {
    tripoFoliage.setEnvironmentMap?.(envTex);
    glassMat.envMap = envTex || null;
    glassMat.needsUpdate = true;
    mosqueEmeraldDomeMat.envMap = envTex || null;
    mosqueEmeraldDomeMat.needsUpdate = true;
    mosqueMarbleMat.envMap = envTex || null;
    mosqueMarbleMat.needsUpdate = true;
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
      for (let i = 0; i < animatedFans.length; i++) animatedFans[i].rotation.y += dt * 7.2;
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
  }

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
