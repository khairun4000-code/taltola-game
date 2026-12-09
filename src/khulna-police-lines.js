import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, seededRandom } from './scene-utils.js';
import {
  attachDerivedPBRMaps,
  applyRainWetSurfaceShader,
  applyRealisticTerrainShader,
} from './aaa-shaders.js';
import { createSubdividedRectWaterGeometry } from './hyper-water.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';

/**
 * DISTRICT POLICE LINES KHULNA & POLICE LINE ROAD (খুলনা জেলা পুলিশ লাইনস্ ও পুলিশ লাইন রোড)
 * EXTREME 1:1 PHOTOREALISTIC ARCHITECTURAL 3D MODEL (Google Street View + Satellite Verified)
 *
 * Pure architectural & environmental showcase (100% vehicle-free so the player/dev can place
 * their own custom high-poly vehicles anywhere cleanly!):
 *  1. Police Line Road (276m N->S: Upper Jessore Rd × Police Line Rd -> South Central Rd):
 *     - Seamless asphalt T-junction (no sidewalk blocking the mouth!), world-space micro-asphalt &
 *       rain-wet sheen shader, dusty Khulna gravel shoulders, open concrete roadside drain with
 *       recessed dark silt channel, beveled curbs, concrete driveway bridge slabs & drain weeds.
 *     - West Side: Continuous light-gray precast paneled Police Lines boundary wall with recessed
 *       bays, square pillars, beveled caps, angled dark-rust Y-brackets, multi-strand barbed wire &
 *       wire-mesh security fence + 5 Police Line Rd brick houses & Pioneer Girls High School corner.
 *     - East Side: Exact curved corner Bengali ad mural wall ("SIZER · English & GK Care",
 *       "Senior Teachers", "3 Doctors", "ডাঃ আসিফ", "English Academy Khulna") with crisp non-stretched
 *       UV mapping, cascading jasmine/bougainvillea bushes, iconic 3-story dusty-pink corner building
 *       (recessed balconies, concrete sunshades with corbels, barred sliding windows, split-AC units,
 *       rainwater downpipes, rooftop mumty & water tank), unfinished RCC building with exposed roof
 *       rebars & red iron gate, blue iron gate, residences with concrete jali sun-breakers & drying
 *       lines, salmon/olive multi-story apartments, and Sunshine Coaching / Nargis Memorial Hospital!
 *     - Poster-wrapped concrete utility poles, yellow MCSK banners, gooseneck streetlights & sagging cables.
 *  2. Upper Jessore Rd Police Lines Frontage (x = 232..350):
 *     - Curved black-and-yellow striped raised curbs, flush cast-iron storm-drain grates, red-and-gray
 *       zigzag interlocking paver sidewalk with tree cutouts.
 *     - Main Entrance (x = 268.0): Exact dark-blue "পুলিশ লাইনস্ / খুলনা জেলা →" signboard with
 *       Bangladesh Police circular emblem on bolted white steel posts, hollow concrete Sentry Booth
 *       with barred square observation windows, twin square gate piers, and openable 3D blue-and-white
 *       vertical-bar iron swing gates (with diagonal bracing, hinge collars & steel track!).
 *     - Secondary West Gate (x = 245.5): Orange-patterned ceramic tiled brick pillars with black trim,
 *       openable teal geometric double iron gate & roadside sand pile.
 *  3. Complete Walkable & Drivable District Police Lines Khulna Compound:
 *     - Sunlit concrete internal road network lined with signature white/blue/red painted palm & shade trunks
 *     - Weathered 2-story moss-stained entrance quarter with deep recessed barred veranda windows
 *     - 2-story salmon/peach Reserve Office with curved ExtrudeGeometry colonial arches, corner quoins,
 *       AC units & walkable interior (Duty Desk, Khulna Police map board, benches, ceiling fans)
 *     - Police Lines Jame Mosjid with curved Islamic pointed-arch veranda, ribbed emerald dome, brass
 *       crescent finial, corner minarets, tiled Wuzu station & walkable carpeted prayer hall
 *     - 3-story Divisional Police Hospital with recessed verandas, stainless railings, AC units, covered
 *       ambulance portico & walkable reception + ward
 *     - Central Parade Ground with striped grass, white brick curbing, chalk drill lines & raised 3-step
 *       Red Saluting Dais with twin animated Bangladesh & BD Police flags
 *     - Motorjan (MT) Office + open steel-truss corrugated vehicle bays (clean & ready for custom vehicles!)
 *     - U-shaped heritage rust-red pitched-roof Barracks & Motor Workshop with gable vents, colonnaded
 *       verandas, shuttered windows & walkable dormitory + workshop bay
 *     - Police Canteen (walkable) & Police Line Pond (hyper-water + stepped concrete ghat + benches)
 */

export const POLICE_LINE_ROAD_SPAWN = {
  x: 353.6,
  z: -522.4,
  lookX: 352.4,
  lookZ: -468.0,
};

export const POLICE_LINES_GATE_SPAWN = {
  x: 268.0,
  z: -521.4,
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

/**
 * World-Space Khulna Architectural Weathering & Rising-Damp Contact-AO Shader (`onBeforeCompile`):
 * Adds organic monsoon rising damp at wall bases (y=0.12..1.05m), subtle floor-ledge drip bands,
 * and non-repeating world-space tonal variation with ZERO extra textures or draw calls!
 */
function applyKhulnaWallWeatheringShader(material) {
  if (!material || material.userData?._plWallWeatherPatched) return material;
  material.userData._plWallWeatherPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}pl-wall-weather-v1`;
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
        float _plTide = 0.84 + 0.26 * sin(vPlWPos.x * 0.72 + vPlWPos.z * 0.68) + 0.14 * _plStreak;
        float _plDamp = (1.0 - smoothstep(0.12, _plTide, vPlWPos.y)) * _plVert;
        float _plDrip = sin(vPlWPos.x * 3.8 + vPlWPos.z * 3.4 + sin(vPlWPos.z * 0.9) * 1.6) * 0.5 + 0.5;
        float _plLedge = smoothstep(2.95, 3.35, mod(vPlWPos.y, 3.45)) * _plDrip * _plVert * 0.065;
        float _plTone = 1.0 + _plMacro * 0.048 - _plDamp * (0.20 + 0.09 * _plStreak) - _plLedge;
        diffuseColor.rgb *= clamp(_plTone, 0.70, 1.06);`,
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
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}pl-asphalt-micro-v1`;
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
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 1e-6 ? THREE.MathUtils.clamp(((pos.x - ax) * vx + (pos.z - az) * vz) / l2, 0, 1) : 0;
  const cx = ax + vx * t;
  const cz = az + vz * t;
  const dx = pos.x - cx;
  const dz = pos.z - cz;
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

function makeWeatheredPlasterTex(baseHex, seedVal = 7101, { moss = 0.16, stains = 34, grain = 4200 } = {}) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);

  for (let i = 0; i < grain; i++) {
    ctx.fillStyle = rnd() > 0.5
      ? `rgba(255,255,255,${0.025 + rnd() * 0.045})`
      : `rgba(24,28,24,${0.03 + rnd() * 0.05})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 4, 1.5 + rnd() * 4);
  }
  for (let k = 0; k < stains; k++) {
    const sx = rnd() * S;
    const sh = 45 + rnd() * 210;
    const g = ctx.createLinearGradient(0, 0, 0, sh);
    g.addColorStop(0, `rgba(26,32,22,${moss * (0.65 + rnd() * 0.65)})`);
    g.addColorStop(0.55, `rgba(38,42,30,${moss * 0.35})`);
    g.addColorStop(1, 'rgba(38,42,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, 3 + rnd() * 14, sh);
  }
  // Organic tropical moss patches for old concrete buildings
  if (moss > 0.25) {
    for (let m = 0; m < 18; m++) {
      const mx = rnd() * S, my = rnd() * S, r = 18 + rnd() * 52;
      const mg = ctx.createRadialGradient(mx, my, 3, mx, my, r);
      mg.addColorStop(0, `rgba(36, 44, 24, ${moss * 0.62})`);
      mg.addColorStop(1, 'rgba(36, 44, 24, 0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx - r, my - r, r * 2, r * 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeKilnBrickTex(seedVal = 7161) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(seedVal);
  ctx.fillStyle = '#928b80';
  ctx.fillRect(0, 0, S, S);
  const rows = 20, cols = 10, bh = S / rows, bw = S / cols;
  for (let r = 0; r < rows; r++) {
    const xOff = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * bw + xOff, by = r * bh;
      const clinker = rnd() < 0.12;
      const R = clinker ? 98 + Math.floor(rnd() * 24) : 148 + Math.floor((rnd() - 0.5) * 34);
      const G = clinker ? 46 + Math.floor(rnd() * 14) : 68 + Math.floor((rnd() - 0.5) * 20);
      const B = clinker ? 38 + Math.floor(rnd() * 12) : 50 + Math.floor((rnd() - 0.5) * 16);
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillRect(bx + 2.2, by + 2.2, bw - 4.4, bh - 4.4);
      ctx.fillStyle = 'rgba(255,228,205,0.16)';
      ctx.fillRect(bx + 2.5, by + 2.4, bw - 5, 2.4);
      ctx.fillStyle = 'rgba(30,14,10,0.28)';
      ctx.fillRect(bx + 2.5, by + bh - 4.8, bw - 5, 2.4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeZigzagPaverTex(seedVal = 4088) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(seedVal);
  ctx.fillStyle = '#5c5854';
  ctx.fillRect(0, 0, S, S);

  const rows = 16, cols = 8, rw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (rw * 0.5);
    const isRedBand = (Math.floor(r / 4) % 2) === 0;
    for (let col = -1; col <= cols; col++) {
      const x = col * rw + shift, y = r * rh;
      const v = (rnd() - 0.5) * 18;
      ctx.fillStyle = isRedBand
        ? `rgb(${Math.round(166 + v)},${Math.round(80 + v * 0.5)},${Math.round(72 + v * 0.5)})`
        : `rgb(${Math.round(170 + v)},${Math.round(166 + v)},${Math.round(160 + v)})`;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + rw * 0.5, y + 5);
      ctx.lineTo(x + rw - 2, y + 2);
      ctx.lineTo(x + rw - 2, y + rh - 2);
      ctx.lineTo(x + rw * 0.5, y + rh + 1);
      ctx.lineTo(x + 2, y + rh - 2);
      ctx.closePath();
      ctx.fill();
    }
  }
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(26,24,22,0.09)';
    ctx.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeAsphaltRoadTex(seedVal = 5129) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(seedVal);
  ctx.fillStyle = '#474b50';
  ctx.fillRect(0, 0, S, S);

  // Subtle dusty roadside shoulder gradients (authentic Police Line Road look!)
  const leftDust = ctx.createLinearGradient(0, 0, 56, 0);
  leftDust.addColorStop(0, 'rgba(134,124,108,0.62)');
  leftDust.addColorStop(1, 'rgba(134,124,108,0)');
  ctx.fillStyle = leftDust;
  ctx.fillRect(0, 0, 56, S);

  const rightDust = ctx.createLinearGradient(S - 56, 0, S, 0);
  rightDust.addColorStop(0, 'rgba(134,124,108,0)');
  rightDust.addColorStop(1, 'rgba(134,124,108,0.62)');
  ctx.fillStyle = rightDust;
  ctx.fillRect(S - 56, 0, 56, S);

  ctx.fillStyle = 'rgba(30,34,38,0.24)';
  ctx.fillRect(112, 0, 76, S);
  ctx.fillRect(324, 0, 76, S);

  for (let i = 0; i < 12000; i++) {
    const v = 50 + Math.floor(rnd() * 68);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},${0.22 + rnd() * 0.25})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 2.5, 1.5 + rnd() * 2.5);
  }
  ctx.strokeStyle = 'rgba(22,24,26,0.48)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 6; k++) {
    ctx.beginPath();
    let cx = 75 + rnd() * 360, cy = rnd() * S;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (rnd() - 0.5) * 44;
      cy += 18 + rnd() * 26;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeCorrugatedTex(baseHex = '#7c3424', seedVal = 3091) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 12) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, 0, 4, S);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(x + 7, 0, 5, S);
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(92,42,20,0.16)' : 'rgba(255,235,210,0.06)';
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 5, 4 + rnd() * 14);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 10;
  return tex;
}

function makeOrangeTiledPillarTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c85a2a';
  ctx.fillRect(0, 0, S, S);
  const rows = 12, cols = 4, rw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const shift = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col++) {
      ctx.fillStyle = (r + col) % 3 === 0 ? '#d96b34' : ((r + col) % 3 === 1 ? '#b84b20' : '#c95c29');
      ctx.fillRect(col * rw + shift + 2, r * rh + 2, rw - 4, rh - 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Exact 1:1 Khulna District Police Lines Main Gate Signboard (verified from Street View final_step_157.png!):
 */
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

  // Bangladesh Police Circular Emblem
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
  tex.anisotropy = 12;
  return tex;
}

/**
 * Crisp Non-Stretched East Corner Painted Bengali Mural (exact match to final_step_246.png!):
 * Split into clean 2-panel texture mapped 1:1 on the corner mural planes (NO worldUV tiling stretch!).
 */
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
    ctx.fillStyle = '#c81e1e';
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

  // Realistic weathered peeling plaster & damp bottom splash (exact final_step_246.png patina!)
  for (let i = 0; i < 48; i++) {
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(92,86,74,0.32)' : 'rgba(218,214,205,0.42)';
    ctx.beginPath();
    ctx.ellipse(rnd() * W, rnd() * H, 12 + rnd() * 38, 6 + rnd() * 22, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const bot = ctx.createLinearGradient(0, H - 95, 0, H);
  bot.addColorStop(0, 'rgba(32,36,28,0)');
  bot.addColorStop(1, 'rgba(28,32,24,0.58)');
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
  width = 768,
  height = 224,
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
  ctx.font = '800 46px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText(title, width * 0.5 + 8, subtitle ? height * 0.39 : height * 0.5, width - 72);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 26px "Manrope", "Noto Sans Bengali", sans-serif';
    ctx.fillText(subtitle, width * 0.5 + 8, height * 0.74, width - 72);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makePosterWrapTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(6619);
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 256, 512);
  const colors = ['#fef08a', '#f472b6', '#ffffff', '#93c5fd', '#fca5a5', '#fde68a'];
  for (let y = 70; y < 380; y += 34) {
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    ctx.fillRect(4, y, 248, 28 + rnd() * 14);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(16, y + 8, 224, 5);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(24, y + 18, 160, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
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
    ctx.arc(114, 80, 44, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#132458';
    ctx.fillRect(0, 0, 256, 160);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 240, 144);
    ctx.beginPath();
    ctx.arc(128, 72, 34, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(128, 52);
    ctx.lineTo(146, 84);
    ctx.lineTo(110, 84);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(128, 126, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePrayerCarpetTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f6b47';
  ctx.fillRect(0, 0, S, S);
  const rows = 4, cols = 4, cw = S / cols, rh = S / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = '#e5c158';
    ctx.fillRect(0, r * rh, S, 5);
    for (let col = 0; col < cols; col++) {
      const x = col * cw, y = r * rh;
      ctx.strokeStyle = 'rgba(245,220,130,0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 8, y + 12, cw - 16, rh - 20);
      ctx.beginPath();
      ctx.moveTo(x + 16, y + 34);
      ctx.lineTo(x + cw * 0.5, y + 16);
      ctx.lineTo(x + cw - 16, y + 34);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Helper: true curved ExtrudeGeometry arch span (colonial semicircular OR pointed Islamic arch!)
 */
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
    shape.quadraticCurveTo(r * 0.72, r * 0.88, 0, r * 1.08);
    shape.quadraticCurveTo(-r * 0.72, r * 0.88, -r, 0);
  } else {
    shape.absarc(0, 0, r, 0, Math.PI, false);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 16 });
  geo.translate(0, 0, -depth * 0.5);
  if (axis === 'Z') geo.rotateY(Math.PI * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  if (axis === 'X') mesh.position.set((a0 + a1) * 0.5, springY, fixedCoord);
  else mesh.position.set(fixedCoord, springY, (a0 + a1) * 0.5);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  if (trimMat && !pointed) {
    const ts = new THREE.Shape();
    ts.absarc(0, 0, r + 0.10, 0, Math.PI, false);
    ts.absarc(0, 0, Math.max(0.05, r - 0.02), Math.PI, 0, true);
    ts.closePath();
    const tGeo = new THREE.ExtrudeGeometry(ts, { depth: depth + 0.08, bevelEnabled: false, curveSegments: 16 });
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

  const staticColliders = [];
  const wallSegments = [];
  const interactiveDoors = [];
  const interiorGroups = [];
  const seats = [];
  const animatedFans = [];
  const animatedFlags = [];
  const nightGlowMats = [];
  const pbrMats = [];

  const addSolidBox = (targetG, minX, maxX, minZ, maxZ, minY, maxY, mat, opts = {}) => {
    box(
      targetG,
      [maxX - minX, maxY - minY, maxZ - minZ],
      [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
      mat,
      opts,
    );
    staticColliders.push({ minX, maxX, minZ, maxZ, maxY });
  };

  const addRotBox = (targetG, size, pos, mat, rotY = 0, opts = {}) => {
    const mesh = box(targetG, size, pos, mat, opts);
    if (rotY) mesh.rotation.y = rotY;
    return mesh;
  };

  // =========================================================================
  // 1. PHOTOREALISTIC AAA PBR MATERIAL BANK (Sobel Normals + World-Space Weathering!)
  // =========================================================================
  const makePbrPlaster = (hex, seed, opts = {}) => {
    const tex = makeWeatheredPlasterTex(hex, seed, opts);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: opts.roughness ?? 0.80,
      metalness: 0.03,
      envMapIntensity: 0.36,
    });
    attachDerivedPBRMaps(mat, tex, { strength: 1.9, roughBase: opts.roughness ?? 0.80, normalScale: 0.58, size: 512 });
    applyKhulnaWallWeatheringShader(mat);
    pbrMats.push(mat);
    return mat;
  };

  const wallGrayMat = makePbrPlaster('#cfd4d8', 7101, { moss: 0.14, stains: 24, roughness: 0.82 });
  const wallPanelInsetMat = makePbrPlaster('#bfc5ca', 7109, { moss: 0.16, stains: 26, roughness: 0.84 });
  const weatheredConcreteMat = makePbrPlaster('#7e7a6f', 7115, { moss: 0.48, stains: 60, roughness: 0.90 });
  const salmonBuildingMat = makePbrPlaster('#d69788', 7121, { moss: 0.24, stains: 34, roughness: 0.78 });
  const dustyPinkMat = makePbrPlaster('#c78d86', 7129, { moss: 0.28, stains: 40, roughness: 0.80 });
  const paleYellowMat = makePbrPlaster('#e6dbaa', 7135, { moss: 0.22, stains: 32, roughness: 0.80 });
  const creamPlasterMat = makePbrPlaster('#eee9de', 7141, { moss: 0.14, stains: 20, roughness: 0.76 });
  const whiteMosqueMat = makePbrPlaster('#f5f4ef', 7147, { moss: 0.08, stains: 12, roughness: 0.74 });
  const oliveAptMat = makePbrPlaster('#89997c', 7153, { moss: 0.16, stains: 20, roughness: 0.78 });

  const kilnBrickTex = makeKilnBrickTex(7161);
  const brickOldMat = new THREE.MeshStandardMaterial({ map: kilnBrickTex, roughness: 0.88, metalness: 0.03 });
  attachDerivedPBRMaps(brickOldMat, kilnBrickTex, { strength: 2.3, roughBase: 0.88, normalScale: 0.70, size: 512 });
  applyKhulnaWallWeatheringShader(brickOldMat);
  pbrMats.push(brickOldMat);

  const asphaltTex = makeAsphaltRoadTex(5129);
  const asphaltMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.84, metalness: 0.04, envMapIntensity: 0.44 });
  attachDerivedPBRMaps(asphaltMat, asphaltTex, { strength: 2.2, roughBase: 0.84, normalScale: 0.66, size: 512 });
  applyKhulnaAsphaltMicroShader(asphaltMat);
  applyRainWetSurfaceShader(asphaltMat, { darkScale: 0.56, puddleBias: 0.16, maxSpecularWet: 0.85, cacheTag: 'pl_asphalt2' });
  pbrMats.push(asphaltMat);

  const concreteRoadTex = makeWeatheredPlasterTex('#b3afa5', 7205, { moss: 0.14, stains: 18, grain: 5600 });
  const concreteRoadMat = new THREE.MeshStandardMaterial({ map: concreteRoadTex, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.38 });
  attachDerivedPBRMaps(concreteRoadMat, concreteRoadTex, { strength: 1.9, roughBase: 0.82, normalScale: 0.56, size: 512 });
  applyRainWetSurfaceShader(concreteRoadMat, { darkScale: 0.62, puddleBias: 0.12, maxSpecularWet: 0.65, cacheTag: 'pl_concrete_rd2' });
  pbrMats.push(concreteRoadMat);

  const zigzagTex = makeZigzagPaverTex(4088);
  const zigzagPaverMat = new THREE.MeshStandardMaterial({ map: zigzagTex, roughness: 0.78, metalness: 0.04, envMapIntensity: 0.40 });
  attachDerivedPBRMaps(zigzagPaverMat, zigzagTex, { strength: 2.3, roughBase: 0.78, normalScale: 0.68, size: 512 });
  applyRainWetSurfaceShader(zigzagPaverMat, { darkScale: 0.60, puddleBias: 0.10, maxSpecularWet: 0.58, cacheTag: 'pl_zigzag2' });
  pbrMats.push(zigzagPaverMat);

  const rustRoofTex = makeCorrugatedTex('#7c3424', 3091);
  const rustRoofMat = new THREE.MeshStandardMaterial({ map: rustRoofTex, roughness: 0.54, metalness: 0.44, envMapIntensity: 0.64 });
  attachDerivedPBRMaps(rustRoofMat, rustRoofTex, { strength: 2.4, roughBase: 0.54, normalScale: 0.74, size: 256 });
  pbrMats.push(rustRoofMat);

  const galvRoofTex = makeCorrugatedTex('#8d97a0', 3097);
  const galvRoofMat = new THREE.MeshStandardMaterial({ map: galvRoofTex, roughness: 0.46, metalness: 0.56, envMapIntensity: 0.74 });
  attachDerivedPBRMaps(galvRoofMat, galvRoofTex, { strength: 2.3, roughBase: 0.46, normalScale: 0.70, size: 256 });
  pbrMats.push(galvRoofMat);

  const orangeTileTex = makeOrangeTiledPillarTex();
  const orangeTileMat = new THREE.MeshStandardMaterial({ map: orangeTileTex, roughness: 0.50, metalness: 0.08 });
  attachDerivedPBRMaps(orangeTileMat, orangeTileTex, { strength: 2.1, roughBase: 0.50, normalScale: 0.64, size: 256 });
  pbrMats.push(orangeTileMat);

  const curbYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.70 });
  const curbBlackMat = new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.78 });
  const drainDarkMat = new THREE.MeshStandardMaterial({ color: 0x202723, roughness: 0.92 });
  const drainWeedMat = new THREE.MeshStandardMaterial({ color: 0x3b692c, roughness: 0.92 });
  const grateIronMat = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.52, metalness: 0.74 });
  const rustBracketMat = new THREE.MeshStandardMaterial({ color: 0x6b281c, roughness: 0.64, metalness: 0.54 });
  const barbedWireMat = new THREE.MeshStandardMaterial({ color: 0x767d87, roughness: 0.42, metalness: 0.80 });
  const policeBlueGateMat = new THREE.MeshStandardMaterial({ color: 0x1e4ea8, roughness: 0.36, metalness: 0.58 });
  const policeTealGateMat = new THREE.MeshStandardMaterial({ color: 0x186c7c, roughness: 0.40, metalness: 0.56 });
  const redGateMat = new THREE.MeshStandardMaterial({ color: 0x9f2323, roughness: 0.42, metalness: 0.50 });
  const whiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.38 });
  const darkMetalMat = m.darkMetal || new THREE.MeshStandardMaterial({ color: 0x252b33, roughness: 0.46, metalness: 0.68 });
  const acWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe7e9ec, roughness: 0.42, metalness: 0.22 });
  const pvcPipeMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.52, metalness: 0.14 });
  const tankBlackMat = new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.44, metalness: 0.22 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b394c,
    roughness: 0.10,
    metalness: 0.18,
    clearcoat: 0.90,
    envMapIntensity: 1.12,
  });
  const mosqueEmeraldMat = new THREE.MeshStandardMaterial({ color: 0x0f764a, roughness: 0.34, metalness: 0.26 });
  const brassGoldMat = new THREE.MeshStandardMaterial({ color: 0xe6b842, roughness: 0.24, metalness: 0.88 });
  const hospitalTealMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.56, metalness: 0.08 });
  const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
  const daisRedMat = new THREE.MeshStandardMaterial({ color: 0xa42424, roughness: 0.68 });
  const sandPileMat = new THREE.MeshStandardMaterial({ color: 0xc2ab84, roughness: 0.96 });
  const trunkWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.84 });
  const trunkBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.72 });
  const trunkRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 });
  const woodTeakMat = m.wood || new THREE.MeshStandardMaterial({ color: 0x6f4324, roughness: 0.62 });
  const tileFloorMat = m.pillarTile || new THREE.MeshStandardMaterial({ color: 0xe6e1d5, roughness: 0.34 });
  const prayerCarpetMat = new THREE.MeshStandardMaterial({ map: makePrayerCarpetTex(), roughness: 0.90 });
  const grassParadeMat = new THREE.MeshStandardMaterial({ color: 0x458038, roughness: 0.90, metalness: 0.01 });
  applyRealisticTerrainShader(grassParadeMat, { mode: 'grass', bumpAmp: 0.22, cacheTag: 'pl_parade_grass2' });
  const chalkLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const poleConcreteMat = makePbrPlaster('#9ca3a8', 7251, { moss: 0.18, stains: 14, roughness: 0.86 });
  const posterWrapMat = new THREE.MeshStandardMaterial({ map: makePosterWrapTex(), roughness: 0.72 });
  const sizerMuralMat = new THREE.MeshStandardMaterial({ map: makePoliceCornerMuralTex('sizer'), roughness: 0.78 });
  const doctorsMuralMat = new THREE.MeshStandardMaterial({ map: makePoliceCornerMuralTex('doctors'), roughness: 0.78 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.90 });

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xffd580,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  const indoorTubeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff8e7,
    emissiveIntensity: 0.90,
    roughness: 0.2,
  });
  nightGlowMats.push(lampGlowMat);

  // =========================================================================
  // ARCHITECTURAL DETAILING HELPERS (Windows with Grilles & Chajjas, Split AC, Downpipes, Water Tanks!)
  // =========================================================================
  function addDetailedWindow(targetG, axis, x, y, z, w, h, { withChajja = true, withGrille = true, faceSign = -1 } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (axis === 'Z') g.rotation.y = faceSign < 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    else if (faceSign < 0) g.rotation.y = Math.PI;
    // Recessed aluminum outer frame + dark reflective glass + central sliding mullion
    box(g, [w + 0.10, h + 0.10, 0.12], [0, 0, 0.02], creamPlasterMat);
    box(g, [w, h, 0.08], [0, 0, 0.05], glassMat);
    box(g, [0.045, h, 0.10], [0, 0, 0.06], whiteSteelMat);
    box(g, [w, 0.045, 0.10], [0, 0.12, 0.06], whiteSteelMat);
    // Wrought-iron MS horizontal & vertical security grille bars
    if (withGrille) {
      for (let gx = -w * 0.35; gx <= w * 0.35; gx += w * 0.23) {
        box(g, [0.018, h - 0.06, 0.02], [gx, 0, 0.10], darkMetalMat);
      }
      for (let gy = -h * 0.30; gy <= h * 0.30; gy += h * 0.30) {
        box(g, [w - 0.06, 0.018, 0.02], [0, gy, 0.10], darkMetalMat);
      }
    }
    // Concrete sunshade (chajja) with side support corbels + bottom sill ledge
    if (withChajja) {
      box(g, [w + 0.32, 0.10, 0.56], [0, h * 0.5 + 0.10, 0.24], weatheredConcreteMat);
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
    // Steel L-mounting wall brackets
    box(g, [0.04, 0.04, 0.38], [-0.30, -0.30, -0.02], darkMetalMat);
    box(g, [0.04, 0.04, 0.38], [0.30, -0.30, -0.02], darkMetalMat);
    targetG.add(g);
  }

  function addRoofTankAndMumty(targetG, x0, x1, z0, z1, roofY, wallMat) {
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    // Staircase mumty penthouse + black plastic Gazipur water tank on concrete stand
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
      roughness: 0.36,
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
    animatedFans.push(rotor);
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

    // Main wall body + beveled top coping + damp concrete plinth
    addRotBox(exteriorStatic, [0.24, height, totalLen], [midX, height * 0.5, midZ], wallGrayMat, yaw, { uvScale: 3.2 });
    addRotBox(exteriorStatic, [0.36, 0.12, totalLen + 0.10], [midX, height + 0.06, midZ], wallGrayMat, yaw);
    addRotBox(exteriorStatic, [0.32, 0.28, totalLen + 0.04], [midX, 0.14, midZ], weatheredConcreteMat, yaw);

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
        const bx0 = px + (dx / bays) * 0.5;
        const bz0 = pz + (dz / bays) * 0.5;
        addRotBox(exteriorStatic, [0.31, 0.11, step - 0.40], [bx0, height - 0.22, bz0], wallPanelInsetMat, yaw);
        addRotBox(exteriorStatic, [0.31, 0.11, step - 0.40], [bx0, 0.46, bz0], wallPanelInsetMat, yaw);
        // Subtle vertical sub-rib inside each panel + diagonal wire cross-brace above wall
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
        [0.0, height + 0.36],
        [0.10, height + 0.58],
        [0.18, height + 0.75],
        [0.24, height + 0.92],
        [-0.14, height + 0.75],
        [-0.20, height + 0.92],
      ];
      for (const [offN, wy] of wireLevels) {
        rodBetween(
          exteriorStatic,
          [ax + nx * offN, wy, az + nz * offN],
          [bx + nx * offN, wy, bz + nz * offN],
          0.009,
          barbedWireMat,
          5,
        );
      }
    }

    if (registerCollider) {
      wallSegments.push([ax, az, bx, bz, 0.24, height + 0.4]);
    }
  }

  function addUtilityPoleWithPosters(x, z, streetDirX = 1, streetDirZ = 0, withBanner = false) {
    cylinder(exteriorStatic, 0.14, 0.20, 8.8, [x, 4.4, z], poleConcreteMat, 8);
    cylinder(exteriorStatic, 0.185, 0.195, 2.1, [x, 2.15, z], posterWrapMat, 10);
    const yaw = Math.atan2(streetDirX, streetDirZ);
    addRotBox(exteriorStatic, [1.55, 0.10, 0.10], [x, 8.15, z], darkMetalMat, yaw + Math.PI * 0.5);
    for (const off of [-0.62, 0, 0.62]) {
      const ix = x + Math.cos(yaw) * off;
      const iz = z - Math.sin(yaw) * off;
      cylinder(exteriorStatic, 0.04, 0.05, 0.16, [ix, 8.28, iz], whiteSteelMat, 6);
    }
    const lx = x + streetDirX * 1.45, lz = z + streetDirZ * 1.45;
    rodBetween(exteriorStatic, [x, 7.15, z], [x + streetDirX * 0.75, 7.55, z + streetDirZ * 0.75], 0.035, darkMetalMat, 6);
    rodBetween(exteriorStatic, [x + streetDirX * 0.75, 7.55, z + streetDirZ * 0.75], [lx, 7.62, lz], 0.030, darkMetalMat, 6);
    box(exteriorStatic, [0.42, 0.09, 0.24], [lx, 7.58, lz], darkMetalMat);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.18), lampGlowMat);
    bulb.position.set(lx, 7.52, lz);
    dynamicG.add(bulb);

    if (withBanner) {
      addSign(dynamicG, {
        title: 'MCSK',
        subtitle: 'খুলনা কোচিং',
        bg: '#facc15',
        fg: '#1e3a8a',
        accent: '#dc2626',
        border: '#1e3a8a',
        width: 256,
        height: 384,
      }, [x + streetDirX * 0.24, 4.55, z + streetDirZ * 0.24], yaw, 0.62, 1.05, true);
    }

    staticColliders.push({ minX: x - 0.22, maxX: x + 0.22, minZ: z - 0.22, maxZ: z + 0.22, maxY: 8.8 });
    return [x, 8.15, z];
  }

  function addWireSpan(pA, pB, strands = 3) {
    for (let s = 0; s < strands; s++) {
      const yOff = -s * 0.24;
      const sag = 0.42 + s * 0.14;
      const a = [pA[0], pA[1] + yOff, pA[2]];
      const b = [pB[0], pB[1] + yOff, pB[2]];
      const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 - sag, (a[2] + b[2]) * 0.5];
      rodBetween(exteriorStatic, a, mid, 0.015, darkMetalMat, 5);
      rodBetween(exteriorStatic, mid, b, 0.015, darkMetalMat, 5);
    }
  }

  // =========================================================================
  // 2. POLICE LINE ROAD (276m N->S: Seamless T-Junction -> South Central Rd, ZERO VEHICLES!)
  // =========================================================================
  {
    const zStart = -523.8;
    const zEnd = -252.5;
    const roadLen = zEnd - zStart;
    const segCount = 28;
    const segL = roadLen / segCount;
    const roadYaw = Math.atan2(policeRoadCenterX(zEnd) - policeRoadCenterX(zStart), roadLen);

    // Seamless flared asphalt apron at Upper Jessore Rd T-junction (eliminates any sidewalk across road mouth!)
    box(roadStatic, [9.2, 0.052, 4.4], [353.8, 0.004, -522.4], asphaltMat, { castShadow: false, uvScale: 5.4 });

    for (let i = 0; i < segCount; i++) {
      const za = zStart + i * segL;
      const zb = za + segL;
      const zm = (za + zb) * 0.5;
      const cx = policeRoadCenterX(zm);

      // Main weathered asphalt carriageway (5.4m wide, top at y=+0.028m)
      addRotBox(roadStatic, [5.4, 0.052, segL + 0.18], [cx, 0.002, zm], asphaltMat, roadYaw, {
        castShadow: false,
        uvScale: 5.4,
      });

      if (zm > -520.2 && zm < -254.0) {
        // Open West concrete roadside gutter/drain (পাকা ড্রেন) + occasional drain weeds
        addRotBox(roadStatic, [0.68, 0.04, segL + 0.12], [cx - 3.12, -0.02, zm], drainDarkMat, roadYaw, { castShadow: false });
        addRotBox(roadStatic, [0.16, 0.16, segL + 0.12], [cx - 2.74, 0.06, zm], weatheredConcreteMat, roadYaw, { castShadow: false });
        addRotBox(roadStatic, [0.22, 0.18, segL + 0.12], [cx - 3.54, 0.07, zm], weatheredConcreteMat, roadYaw, { castShadow: false });
        if (i % 3 === 0) {
          box(roadStatic, [0.18, 0.10, 0.85], [cx - 3.45, 0.12, zm], drainWeedMat, { castShadow: false });
        }
        // Narrow east concrete curb lip
        addRotBox(roadStatic, [0.26, 0.14, segL + 0.12], [cx + 2.80, 0.05, zm], weatheredConcreteMat, roadYaw, { castShadow: false });
      }
    }

    // Flush concrete driveway slab bridges cleanly over the West drain (never protruding onto asphalt!)
    for (const bz of [-432.0, -342.0, -310.0]) {
      const cx = policeRoadCenterX(bz);
      addRotBox(roadStatic, [0.92, 0.10, 2.8], [cx - 3.16, 0.11, bz], concreteRoadMat, roadYaw, { castShadow: false });
    }

    // West Side: Continuous Police Lines Paneled Boundary Wall + Barbed Wire (z=-519.3..-345.0)
    const wxN = policeRoadCenterX(-519.3) - 3.92;
    const wxS = policeRoadCenterX(-345.0) - 3.92;
    addPaneledWallRun(wxN, -519.3, wxS, -345.0, { height: 2.42, barbedWire: true, pillarSpacing: 3.5 });

    // South of compound wall (5 Police Line Rd brick houses -> Pioneer Girls High School corner)
    const wxP1 = policeRoadCenterX(-316.0) - 3.92;
    const wxP2 = policeRoadCenterX(-256.5) - 3.92;
    addPaneledWallRun(wxS, -345.0, wxP1, -316.0, { height: 2.15, barbedWire: false, pillarSpacing: 4.0 });
    addSolidBox(exteriorStatic, wxS - 11.0, wxS - 1.2, -343.0, -329.0, 0, 6.2, brickOldMat, { uvScale: 2.5 });
    box(exteriorStatic, [10.4, 0.24, 14.4], [wxS - 6.1, 6.32, -336.0], rustRoofMat);
    addDetailedWindow(exteriorStatic, 'Z', wxS - 1.18, 2.0, -338.5, 1.5, 1.35, { faceSign: 1 });
    addDetailedWindow(exteriorStatic, 'Z', wxS - 1.18, 2.0, -333.5, 1.5, 1.35, { faceSign: 1 });
    addDetailedWindow(exteriorStatic, 'Z', wxS - 1.18, 4.8, -338.5, 1.5, 1.35, { faceSign: 1 });
    addDetailedWindow(exteriorStatic, 'Z', wxS - 1.18, 4.8, -333.5, 1.5, 1.35, { faceSign: 1 });
    addSign(dynamicG, {
      title: 'ডাঃ আসিফ · SIZER',
      subtitle: '৫ পুলিশ লাইন রোড · খুলনা',
      bg: '#facc15',
      fg: '#991b1b',
      accent: '#1e3a8a',
      border: '#991b1b',
    }, [wxS + 0.16, 1.35, -334.0], Math.PI * 0.5, 3.2, 1.25, false);

    // Pioneer Girls High School East wall & open green playground corner
    addPaneledWallRun(wxP1, -316.0, wxP2, -256.5, { height: 2.05, barbedWire: false, pillarSpacing: 4.2 });
    box(roadStatic, [38.0, 0.06, 54.0], [wxP2 - 20.5, 0.01, -286.0], grassParadeMat, { castShadow: false });
    addSign(dynamicG, {
      title: 'পাইওনিয়ার গার্লস হাই স্কুল',
      subtitle: 'PIONEER GIRLS HIGH SCHOOL · POLICE LINE RD',
      bg: '#0f3d2e',
      fg: '#ffffff',
      accent: '#fde047',
      border: '#ffffff',
    }, [wxP2 + 0.18, 1.48, -264.0], Math.PI * 0.5, 4.6, 1.15, true);

    // =========================================================================
    // EAST SIDE OF POLICE LINE ROAD (1:1 Street View Recreation — ZERO Texture Stretch!)
    // =========================================================================
    const ex0 = policeRoadCenterX(-519.5) + 3.05;
    // A) Corner Curved Masonry Wall with CRISP NON-STRETCHED SIZER & 3 Doctors Bengali Murals!
    const cornerBasePts = [
      [ex0 + 6.4, -521.4],
      [ex0 + 2.4, -521.0],
      [ex0 + 0.7, -519.6],
      [ex0 + 0.0, -516.8],
      [ex0 - 0.1, -511.2],
    ];
    for (let i = 0; i < cornerBasePts.length - 1; i++) {
      const [ax, az] = cornerBasePts[i];
      const [bx, bz] = cornerBasePts[i + 1];
      const l = Math.hypot(bx - ax, bz - az);
      const yw = Math.atan2(bx - ax, bz - az);
      const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
      addRotBox(exteriorStatic, [0.28, 2.22, l + 0.06], [mx, 1.11, mz], creamPlasterMat, yw, { uvScale: 2.4 });
      addRotBox(exteriorStatic, [0.36, 0.14, l + 0.10], [mx, 2.26, mz], weatheredConcreteMat, yw);
      wallSegments.push([ax, az, bx, bz, 0.24, 2.3]);
    }
    // Dedicated 1:1 non-stretched mural planes mounted flush onto the corner wall (matches final_step_246.png!)
    const addFlushMural = (x, z, rotY, width, height, mat) => {
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
      plane.position.set(x, 1.10, z);
      plane.rotation.y = rotY;
      plane.receiveShadow = true;
      dynamicG.add(plane);
    };
    // Facing NW into Police Line Road entrance (exact SIZER Yellow/Red Mural!)
    addFlushMural(ex0 + 1.38, -520.44, -Math.PI * 0.74, 2.25, 2.10, sizerMuralMat);
    addFlushMural(ex0 + 0.18, -518.25, -Math.PI * 0.58, 2.75, 2.10, sizerMuralMat);
    // Facing West directly along Police Line Road ("3 Doctors / ডাঃ আসিফ / English Academy Khulna"!)
    addFlushMural(ex0 - 0.21, -514.05, -Math.PI * 0.5, 5.25, 2.10, doctorsMuralMat);
    // Clean white paneled masonry wall extending south from -511.2 to -501.0 (NO stretched stripes!)
    addPaneledWallRun(ex0 - 0.1, -511.2, ex0 - 0.15, -501.0, { height: 2.22, barbedWire: false, pillarSpacing: 3.4 });

    // B) ICONIC 3-STORY DUSTY-PINK CORNER BUILDING (EXACT final_step_246.png left side!)
    {
      const bx0 = ex0 + 1.85, bx1 = ex0 + 19.2, bz0 = -518.2, bz1 = -501.2;
      const bcx = (bx0 + bx1) * 0.5, bcz = (bz0 + bz1) * 0.5;
      addSolidBox(exteriorStatic, bx0, bx1, bz0, bz1, 0, 10.6, dustyPinkMat, { uvScale: 3.0 });
      // Deep cantilevered concrete chajjas + structural beams + recessed balconies + grilled windows + Split AC + PVC pipes!
      for (let fl = 0; fl < 3; fl++) {
        const floorY = fl * 3.40;
        // Continuous horizontal floor slab projection & rain drip groove
        box(exteriorStatic, [1.22, 0.18, 16.4], [bx0 - 0.56, floorY + 2.52, bcz], weatheredConcreteMat);
        // Balcony iron parapet rails on upper floors
        if (fl >= 1) {
          box(exteriorStatic, [0.14, 0.92, 16.0], [bx0 - 1.08, floorY + 0.46, bcz], dustyPinkMat);
          box(exteriorStatic, [0.18, 0.10, 16.1], [bx0 - 1.08, floorY + 0.96, bcz], creamPlasterMat);
        }
        for (let wz = bz0 + 2.4; wz <= bz1 - 2.0; wz += 3.6) {
          addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, floorY + 1.55, wz, 1.90, 1.48, { withChajja: false, faceSign: -1 });
        }
        // North Upper-Jessore facing windows
        for (let wx = bx0 + 2.8; wx <= bx1 - 2.5; wx += 4.0) {
          addDetailedWindow(exteriorStatic, 'X', wx, floorY + 1.55, bz0 - 0.04, 1.85, 1.45, { withChajja: true, faceSign: -1 });
        }
      }
      // Split-AC units & vertical PVC rainwater downpipes on facade!
      addSplitAC(exteriorStatic, bx0 - 0.22, 4.2, -512.0, -Math.PI * 0.5);
      addSplitAC(exteriorStatic, bx0 - 0.22, 7.6, -505.2, -Math.PI * 0.5);
      cylinder(exteriorStatic, 0.055, 0.055, 10.6, [bx0 - 0.08, 5.3, bz0 + 0.45], pvcPipeMat, 8);
      cylinder(exteriorStatic, 0.055, 0.055, 10.6, [bx0 - 0.08, 5.3, bz1 - 0.45], pvcPipeMat, 8);
      // Rooftop parapet + stair mumty + black water tank
      box(exteriorStatic, [bx1 - bx0 + 0.3, 0.92, bz1 - bz0 + 0.3], [bcx, 11.06, bcz], dustyPinkMat);
      box(exteriorStatic, [bx1 - bx0 + 0.5, 0.16, bz1 - bz0 + 0.5], [bcx, 11.56, bcz], creamPlasterMat);
      addRoofTankAndMumty(exteriorStatic, bx0, bx1, bz0, bz1, 10.6, dustyPinkMat);
    }

    // C) Detailed East-Side Streetscape Continuing South to South Central Rd (z=-501..-257)
    const eastBlocks = [
      { z0: -501.0, z1: -484.0, kind: 'unfinished_redgate' },
      { z0: -483.0, z1: -460.0, kind: 'old_res_bluegate' },
      { z0: -459.0, z1: -432.0, kind: 'tin_shack_res' },
      { z0: -431.0, z1: -400.0, kind: 'old_2story_laundry' },
      { z0: -399.0, z1: -362.0, kind: 'salmon_apt' },
      { z0: -361.0, z1: -324.0, kind: 'olive_apt' },
      { z0: -323.0, z1: -286.0, kind: 'cream_res' },
      { z0: -285.0, z1: -257.0, kind: 'sunshine_nargis' },
    ];
    for (const blk of eastBlocks) {
      const zm = (blk.z0 + blk.z1) * 0.5;
      const ex = policeRoadCenterX(zm) + 3.15;
      const len = blk.z1 - blk.z0;
      const bx0 = ex + 2.0, bx1 = ex + 16.0;
      const gateZ = zm;

      addPaneledWallRun(ex, blk.z0, ex, gateZ - 1.85, { height: 2.02, barbedWire: false, pillarSpacing: 3.8 });
      addPaneledWallRun(ex, gateZ + 1.85, ex, blk.z1, { height: 2.02, barbedWire: false, pillarSpacing: 3.8 });

      // Detailed 3D Gate Piers & Vertical-Bar / Paneled Iron Gate (Red or Blue matching Street View!)
      box(exteriorStatic, [0.42, 2.38, 0.42], [ex, 1.19, gateZ - 1.85], creamPlasterMat);
      box(exteriorStatic, [0.42, 2.38, 0.42], [ex, 1.19, gateZ + 1.85], creamPlasterMat);
      const gMat = blk.kind === 'unfinished_redgate' ? redGateMat : (blk.kind === 'old_res_bluegate' ? policeBlueGateMat : darkMetalMat);
      box(exteriorStatic, [0.06, 1.12, 3.35], [ex, 0.62, gateZ], gMat);
      box(exteriorStatic, [0.09, 0.08, 3.45], [ex, 2.12, gateZ], gMat);
      box(exteriorStatic, [0.09, 0.08, 3.45], [ex, 1.16, gateZ], gMat);
      for (let gz = gateZ - 1.55; gz <= gateZ + 1.55; gz += 0.22) {
        box(exteriorStatic, [0.03, 2.06, 0.03], [ex, 1.10, gz], gMat);
      }
      wallSegments.push([ex, gateZ - 1.85, ex, gateZ + 1.85, 0.20, 2.2]);

      if (blk.kind === 'unfinished_redgate') {
        addSign(dynamicG, { title: 'TO-LET · বাসা ভাড়া', subtitle: 'ডাঃ সিয়ান · HSC ব্যাচ', bg: '#ffffff', fg: '#b91c1c', accent: '#1e3a8a', border: '#b91c1c' }, [ex - 0.18, 1.45, blk.z0 + 3.5], -Math.PI * 0.5, 2.2, 0.95, false);
        addSolidBox(exteriorStatic, bx0, bx1, blk.z0 + 2.0, blk.z1 - 2.0, 0, 6.8, weatheredConcreteMat, { uvScale: 2.8 });
        // Exposed concrete columns & iron rebar rods sticking up from unfinished 3rd floor!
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
            // Concrete sun-breaker breeze-block fins
            for (let bz = blk.z0 + 4.2; bz <= blk.z1 - 4.2; bz += 1.6) {
              box(exteriorStatic, [0.22, 1.85, 0.08], [bx0 - 0.92, fy + 1.95, bz], creamPlasterMat);
            }
          }
          for (let wz = blk.z0 + 4.8; wz <= blk.z1 - 4.8; wz += 4.4) {
            addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, fy + 1.65, wz, 1.72, 1.38, { withChajja: fl === 0, faceSign: -1 });
          }
        }
        addRoofTankAndMumty(exteriorStatic, bx0, bx1, blk.z0 + 2.2, blk.z1 - 2.2, 6.9, creamPlasterMat);
      } else if (blk.kind === 'tin_shack_res') {
        addSolidBox(exteriorStatic, bx0 - 0.4, bx0 + 7.8, blk.z0 + 2.0, blk.z1 - 2.0, 0, 3.3, paleYellowMat, { uvScale: 2.4 });
        const roof = box(exteriorStatic, [9.2, 0.16, len - 2.8], [bx0 + 3.7, 3.68, zm], galvRoofMat);
        roof.rotation.z = 0.14;
        for (let wz = blk.z0 + 5.0; wz <= blk.z1 - 5.0; wz += 4.5) {
          addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.42, 1.72, wz, 1.45, 1.25, { withChajja: true, faceSign: -1 });
        }
      } else if (blk.kind === 'salmon_apt' || blk.kind === 'olive_apt') {
        const wMat = blk.kind === 'salmon_apt' ? salmonBuildingMat : oliveAptMat;
        const hApt = blk.kind === 'salmon_apt' ? 13.6 : 16.8;
        const fls = blk.kind === 'salmon_apt' ? 4 : 5;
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
          for (let wz = blk.z0 + 4.2; wz <= blk.z1 - 4.2; wz += 4.6) {
            addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, fl * 3.15 + 1.6, wz, 2.0, 1.45, { withChajja: true, faceSign: -1 });
          }
        }
        addRoofTankAndMumty(exteriorStatic, bx0, bx1 + 2.5, blk.z0 + 1.5, blk.z1 - 1.5, 13.2, creamPlasterMat);
        addSign(dynamicG, {
          title: 'নার্গিস মেমোরিয়াল হাসপাতাল ও সানশাইন কোচিং',
          subtitle: 'POLICE LINE RD × SOUTH CENTRAL RD · KHULNA',
          bg: '#0f766e',
          fg: '#ffffff',
          accent: '#fde047',
          border: '#ffffff',
        }, [bx0 - 0.26, 3.65, zm], -Math.PI * 0.5, 8.6, 1.25, true);
      } else {
        addSolidBox(exteriorStatic, bx0, bx1, blk.z0 + 2.5, blk.z1 - 2.5, 0, 9.8, paleYellowMat, { uvScale: 3.0 });
        for (let fl = 0; fl < 3; fl++) {
          for (let wz = blk.z0 + 5.2; wz <= blk.z1 - 5.2; wz += 4.8) {
            addDetailedWindow(exteriorStatic, 'Z', bx0 - 0.04, fl * 3.15 + 1.65, wz, 1.85, 1.42, { withChajja: true, faceSign: -1 });
          }
        }
        addRoofTankAndMumty(exteriorStatic, bx0, bx1, blk.z0 + 2.5, blk.z1 - 2.5, 9.8, paleYellowMat);
      }
    }

    // Poster-wrapped utility poles & sagging wires running neatly along West drain outer lip (never intruding onto asphalt!)
    const roadPoleTops = [];
    for (let pz = -514.0; pz <= -262.0; pz += 28.0) {
      const cx = policeRoadCenterX(pz);
      const topPt = addUtilityPoleWithPosters(cx - 3.66, pz, 1, 0, Math.abs(pz + 486) < 16 || Math.abs(pz + 374) < 16);
      roadPoleTops.push(topPt);
    }
    for (let i = 0; i < roadPoleTops.length - 1; i++) {
      addWireSpan(roadPoleTops[i], roadPoleTops[i + 1], 4);
    }
  }

  // =========================================================================
  // 3. UPPER JESSORE RD POLICE LINES FRONTAGE (x=232..350)
  // =========================================================================
  {
    const curbStep = 1.05;
    const gateMainCx = 268.0;
    const gateWestCx = 245.5;
    let curbIdx = 0;

    for (let cx = 232.0; cx <= 349.4; cx += curbStep) {
      const isMainGap = Math.abs(cx - gateMainCx) < 3.4;
      const isWestGap = Math.abs(cx - gateWestCx) < 2.2;
      const zC = upperJessoreCenterZ(cx) + 4.18;
      const zNext = upperJessoreCenterZ(cx + curbStep) + 4.18;
      const yaw = Math.atan2(curbStep, zNext - zC) - Math.PI * 0.5;

      if (!isMainGap && !isWestGap) {
        addRotBox(roadStatic, [curbStep + 0.08, 0.16, 2.35], [cx, 0.08, zC + 1.32], zigzagPaverMat, yaw, {
          castShadow: false,
          uvScale: 1.5,
        });
        addRotBox(roadStatic, [curbStep + 0.04, 0.22, 0.26], [cx, 0.11, zC + 0.08], curbIdx % 2 === 0 ? curbYellowMat : curbBlackMat, yaw);
      } else {
        addRotBox(roadStatic, [curbStep + 0.12, 0.06, 2.85], [cx, 0.02, zC + 1.38], concreteRoadMat, yaw, { castShadow: false });
      }
      curbIdx++;
    }

    // East side of Police Line Road mouth along Upper Jessore Rd (x = 358.2..386.0)
    for (let cx = 358.2; cx <= 386.0; cx += curbStep) {
      const zC = upperJessoreCenterZ(cx) + 4.18;
      addRotBox(roadStatic, [curbStep + 0.08, 0.16, 2.35], [cx, 0.08, zC + 1.32], zigzagPaverMat, 0, { castShadow: false, uvScale: 1.5 });
      addRotBox(roadStatic, [curbStep + 0.04, 0.22, 0.26], [cx, 0.11, zC + 0.08], curbIdx % 2 === 0 ? curbYellowMat : curbBlackMat, 0);
      curbIdx++;
    }

    // Flush rectangular cast-iron storm-drain grates flanking Main Gate curb (exact final_step_157.png!)
    for (const gx of [263.6, 272.4, 242.6, 347.8]) {
      const gz = upperJessoreCenterZ(gx) + 4.68;
      box(roadStatic, [1.08, 0.04, 0.68], [gx, 0.162, gz], grateIronMat, { castShadow: false });
      for (let sl = -0.44; sl <= 0.44; sl += 0.11) {
        box(roadStatic, [0.035, 0.045, 0.58], [gx + sl, 0.168, gz], darkMetalMat, { castShadow: false });
      }
    }

    const zW = (x) => upperJessoreCenterZ(x) + 6.72;
    addPaneledWallRun(232.0, zW(232.0), 243.4, zW(243.4), { height: 2.45, barbedWire: true, pillarSpacing: 3.4 });
    addPaneledWallRun(247.6, zW(247.6), 264.8, zW(264.8), { height: 2.45, barbedWire: true, pillarSpacing: 3.4 });
    addPaneledWallRun(273.6, zW(273.6), 349.8, zW(349.8), { height: 2.45, barbedWire: true, pillarSpacing: 3.5 });
    addPaneledWallRun(232.0, zW(232.0), 232.0, -350.0, { height: 2.45, barbedWire: true, pillarSpacing: 3.8 });
    addPaneledWallRun(232.0, -349.5, policeRoadCenterX(-345.0) - 3.92, -345.0, { height: 2.35, barbedWire: true, pillarSpacing: 3.8 });

    // --- A) ICONIC MAIN GATE ("পুলিশ লাইনস্ · খুলনা জেলা →", x=268.0 — 1:1 final_step_157.png!) ---
    const mgZ = zW(gateMainCx);
    addSolidBox(exteriorStatic, 264.35, 265.25, mgZ - 0.48, mgZ + 0.48, 0, 2.98, wallGrayMat);
    box(exteriorStatic, [1.02, 0.15, 1.08], [264.8, 3.05, mgZ], wallPanelInsetMat);
    addSolidBox(exteriorStatic, 270.35, 271.25, mgZ - 0.48, mgZ + 0.48, 0, 2.98, wallGrayMat);
    box(exteriorStatic, [1.02, 0.15, 1.08], [270.8, 3.05, mgZ], wallPanelInsetMat);
    // Steel wheel-track channel embedded in entrance concrete
    box(roadStatic, [5.4, 0.025, 0.12], [gateMainCx, 0.04, mgZ], grateIronMat, { castShadow: false });

    // White Painted Concrete Sentry Booth / Guardhouse right east of Main Gate
    {
      const sx0 = 271.15, sx1 = 273.85, sz0 = mgZ - 0.15, sz1 = mgZ + 2.55;
      box(exteriorStatic, [sx1 - sx0, 0.16, sz1 - sz0], [(sx0 + sx1) * 0.5, 0.08, (sz0 + sz1) * 0.5], concreteRoadMat);
      addSolidBox(exteriorStatic, sx0, sx1, sz0, sz0 + 0.22, 0, 2.58, wallGrayMat);
      addSolidBox(exteriorStatic, sx1 - 0.22, sx1, sz0, sz1, 0, 2.58, wallGrayMat);
      addSolidBox(exteriorStatic, sx0, sx0 + 0.22, sz0, sz1 - 1.15, 0, 2.58, wallGrayMat);
      addSolidBox(exteriorStatic, sx0, sx1, sz1 - 0.22, sz1, 0, 2.58, wallGrayMat);
      box(exteriorStatic, [0.68, 0.64, 0.28], [272.5, 1.56, sz0 + 0.08], darkMetalMat);
      box(exteriorStatic, [0.28, 0.64, 0.68], [sx0 + 0.08, 1.56, sz0 + 0.78], darkMetalMat);
      for (const bx of [-0.18, 0, 0.18]) {
        box(exteriorStatic, [0.028, 0.62, 0.028], [272.5 + bx, 1.56, sz0 + 0.01], whiteSteelMat);
      }
      box(exteriorStatic, [3.15, 0.14, 3.15], [272.5, 2.68, (sz0 + sz1) * 0.5], galvRoofMat);
      box(exteriorStatic, [0.45, 0.05, 0.45], [272.5, 2.52, (sz0 + sz1) * 0.5], indoorTubeMat);
    }

    // Dark-Blue "পুলিশ লাইনস্ · খুলনা জেলা →" Signboard on Twin White Steel Posts
    {
      const signX = 272.5, signZ = mgZ - 1.25;
      cylinder(exteriorStatic, 0.045, 0.052, 2.98, [signX - 1.28, 1.49, signZ], whiteSteelMat, 8);
      cylinder(exteriorStatic, 0.045, 0.052, 2.98, [signX + 1.28, 1.49, signZ], whiteSteelMat, 8);
      const signTex = makePoliceLinesMainSignTex();
      const signMat = new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: 0xffffff,
        emissiveMap: signTex,
        emissiveIntensity: 0.16,
        roughness: 0.34,
        metalness: 0.24,
        side: THREE.DoubleSide,
      });
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.88, 1.58, 0.09), signMat);
      board.position.set(signX, 2.16, signZ);
      board.rotation.y = Math.PI;
      board.castShadow = true;
      dynamicG.add(board);
    }

    // Twin Openable Sculpted Blue-and-White Vertical-Bar Iron Main Gates (starts OPEN!)
    const buildBlueGateLeaf = (hingeX, dir, width) => {
      const piv = new THREE.Group();
      piv.position.set(hingeX, 0.08, mgZ);
      const g = new THREE.Group();
      piv.add(g);
      box(g, [width, 0.09, 0.075], [dir * width * 0.5, 2.30, 0], whiteSteelMat);
      box(g, [width, 0.09, 0.075], [dir * width * 0.5, 0.06, 0], whiteSteelMat);
      box(g, [width, 0.075, 0.065], [dir * width * 0.5, 1.06, 0], whiteSteelMat);
      box(g, [0.085, 2.32, 0.075], [dir * 0.04, 1.16, 0], whiteSteelMat);
      box(g, [0.085, 2.32, 0.075], [dir * (width - 0.04), 1.16, 0], whiteSteelMat);
      // Solid lower blue enamel steel panel + diagonal brace + vertical white picket bars
      box(g, [width - 0.12, 0.96, 0.036], [dir * width * 0.5, 0.56, 0], policeBlueGateMat);
      rodBetween(g, [dir * 0.12, 0.12, 0.03], [dir * (width - 0.12), 1.02, 0.03], 0.018, whiteSteelMat, 5);
      // Steel hinge collars & center lock bolt
      cylinder(g, 0.05, 0.05, 0.12, [0, 0.42, 0], darkMetalMat, 8);
      cylinder(g, 0.05, 0.05, 0.12, [0, 1.98, 0], darkMetalMat, 8);
      const bars = Math.floor(width / 0.15);
      for (let i = 1; i < bars; i++) {
        box(g, [0.028, 2.22, 0.028], [dir * (i * (width / bars)), 1.18, 0], whiteSteelMat);
      }
      mergeStaticMeshes(g);
      dynamicG.add(piv);
      return piv;
    };
    const mainGateLeftPivot = buildBlueGateLeaf(265.26, 1, 2.52);
    const mainGateRightPivot = buildBlueGateLeaf(270.34, -1, 2.52);
    const mainGateOpenAngle = Math.PI * 0.48;
    mainGateLeftPivot.rotation.y = -mainGateOpenAngle;
    mainGateRightPivot.rotation.y = mainGateOpenAngle;
    interactiveDoors.push({
      kind: 'double_gate',
      label: 'District Police Lines Main Gate',
      leftPivot: mainGateLeftPivot,
      rightPivot: mainGateRightPivot,
      x: gateMainCx,
      z: mgZ,
      open: true,
      angle: 1,
      openAngle: mainGateOpenAngle,
      collider: { minX: 265.15, maxX: 270.45, minZ: mgZ - 0.25, maxZ: mgZ + 0.25, maxY: 2.5 },
    });

    // --- B) SECONDARY WEST GATE (Orange-Tiled Brick Pillars + Teal Geometric Iron Double Gate) ---
    const wgZ = zW(gateWestCx);
    for (const px of [243.4, 247.6]) {
      addSolidBox(exteriorStatic, px - 0.44, px + 0.44, wgZ - 0.44, wgZ + 0.44, 0, 2.88, orangeTileMat);
      box(exteriorStatic, [0.94, 0.14, 0.94], [px, 1.46, wgZ], curbBlackMat);
      box(exteriorStatic, [0.98, 0.16, 0.98], [px, 2.95, wgZ], curbBlackMat);
    }
    const buildTealGateLeaf = (hingeX, dir, width) => {
      const piv = new THREE.Group();
      piv.position.set(hingeX, 0.08, wgZ);
      const g = new THREE.Group();
      piv.add(g);
      box(g, [width, 2.26, 0.06], [dir * width * 0.5, 1.13, 0], policeTealGateMat);
      box(g, [width, 0.08, 0.09], [dir * width * 0.5, 2.25, 0], darkMetalMat);
      box(g, [width, 0.08, 0.09], [dir * width * 0.5, 0.06, 0], darkMetalMat);
      rodBetween(g, [dir * 0.1, 0.15, 0.04], [dir * (width - 0.1), 2.15, 0.04], 0.022, whiteSteelMat, 5);
      rodBetween(g, [dir * 0.1, 2.15, 0.04], [dir * (width - 0.1), 0.15, 0.04], 0.022, whiteSteelMat, 5);
      mergeStaticMeshes(g);
      dynamicG.add(piv);
      return piv;
    };
    const westGateL = buildTealGateLeaf(243.84, 1, 1.64);
    const westGateR = buildTealGateLeaf(247.16, -1, 1.64);
    interactiveDoors.push({
      kind: 'double_gate',
      label: 'Police Hospital West Gate',
      leftPivot: westGateL,
      rightPivot: westGateR,
      x: gateWestCx,
      z: wgZ,
      open: false,
      angle: 0,
      openAngle: Math.PI * 0.46,
      collider: { minX: 243.75, maxX: 247.25, minZ: wgZ - 0.25, maxZ: wgZ + 0.25, maxY: 2.4 },
    });
    const sandMesh = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.56, 10), sandPileMat);
    sandMesh.position.set(241.5, 0.28, wgZ - 1.55);
    sandMesh.scale.set(1.3, 1.0, 0.9);
    exteriorStatic.add(sandMesh);

    const northPoleTops = [];
    for (const px of [239.5, 274.2, 308.0, 344.5]) {
      northPoleTops.push(addUtilityPoleWithPosters(px, upperJessoreCenterZ(px) + 4.85, 0, -1, px === 308.0));
    }
    for (let i = 0; i < northPoleTops.length - 1; i++) {
      addWireSpan(northPoleTops[i], northPoleTops[i + 1], 4);
    }
  }

  // =========================================================================
  // 4. INTERNAL COMPOUND CONCRETE ROADS & SIGNATURE PAINTED AVENUE TRUNKS
  // =========================================================================
  {
    box(roadStatic, [6.6, 0.06, 166.5], [267.9, 0.01, -433.2], concreteRoadMat, { castShadow: false, uvScale: 4.5 });
    for (const cx of [264.45, 271.35]) {
      box(roadStatic, [0.22, 0.14, 152.0], [cx, 0.07, -438.0], whiteSteelMat, { castShadow: false });
    }
    box(roadStatic, [73.0, 0.06, 5.6], [307.5, 0.012, -500.2], concreteRoadMat, { castShadow: false, uvScale: 4.5 });
    // Clean, vehicle-free paved Parade Ground parking apron (ready for user's custom vehicles!)
    box(roadStatic, [17.0, 0.06, 84.0], [325.5, 0.012, -456.0], concreteRoadMat, { castShadow: false, uvScale: 4.5 });
    for (let pz = -480.0; pz <= -424.0; pz += 7.0) {
      box(roadStatic, [8.5, 0.014, 0.10], [322.5, 0.048, pz], chalkLineMat, { castShadow: false });
    }
    box(roadStatic, [111.0, 0.06, 5.8], [290.5, 0.012, -353.0], concreteRoadMat, { castShadow: false, uvScale: 4.5 });
    box(roadStatic, [5.4, 0.06, 27.5], [245.5, 0.012, -501.5], concreteRoadMat, { castShadow: false, uvScale: 4.0 });
    box(roadStatic, [4.6, 0.06, 82.0], [235.8, 0.012, -394.0], concreteRoadMat, { castShadow: false, uvScale: 4.0 });

    const paintedTrunkSpots = [
      [272.2, -511.8], [272.2, -504.5], [272.4, -497.5], [272.4, -487.0],
      [272.4, -472.0], [272.4, -456.0], [272.4, -440.0], [272.4, -424.0],
      [263.8, -512.2], [263.8, -502.0], [263.8, -488.0], [263.8, -470.0],
      [263.8, -452.0], [263.8, -434.0],
    ];
    for (const [tx, tz] of paintedTrunkSpots) {
      cylinder(exteriorStatic, 0.25, 0.30, 0.80, [tx, 0.40, tz], trunkWhiteMat, 12);
      cylinder(exteriorStatic, 0.255, 0.26, 0.24, [tx, 0.92, tz], trunkBlueMat, 12);
      cylinder(exteriorStatic, 0.255, 0.255, 0.24, [tx, 1.16, tz], trunkRedMat, 12);
    }
  }

  // =========================================================================
  // 5. EXTREME ARCHITECTURAL COMPOUND BUILDINGS (ALL WALKABLE INTERIORS!)
  // =========================================================================

  // --- 5A) Weathered 2-Story Moss-Stained Entrance Building (Left inside Main Gate, final_step_157.png!) ---
  {
    const x0 = 274.2, x1 = 284.4, z0 = -513.6, z1 = -503.4;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    addSolidBox(exteriorStatic, x0, x1, z0, z1, 0, 6.9, weatheredConcreteMat, { uvScale: 2.6 });
    box(exteriorStatic, [x1 - x0 + 0.35, 0.20, z1 - z0 + 0.35], [cx, 3.45, cz], wallPanelInsetMat);
    box(exteriorStatic, [x1 - x0 + 0.35, 0.72, z1 - z0 + 0.35], [cx, 7.26, cz], weatheredConcreteMat);
    box(exteriorStatic, [x1 - x0 + 0.45, 0.14, z1 - z0 + 0.45], [cx, 7.66, cz], wallPanelInsetMat);
    for (const wy of [1.75, 5.10]) {
      for (const wz of [-510.8, -506.2]) {
        addDetailedWindow(exteriorStatic, 'Z', x0 - 0.04, wy, wz, 1.78, 1.40, { withChajja: true, faceSign: -1 });
      }
      for (const wx of [276.8, 281.6]) {
        addDetailedWindow(exteriorStatic, 'X', wx, wy, z0 - 0.04, 1.78, 1.40, { withChajja: true, faceSign: -1 });
      }
    }
    cylinder(exteriorStatic, 0.055, 0.055, 7.2, [x0 - 0.08, 3.6, z0 + 0.4], pvcPipeMat, 8);
  }

  // --- 5B) 2-Story Salmon/Peach Police Reserve Office (Curved Colonial Arches + Walkable Interior!) ---
  {
    const x0 = 274.2, x1 = 287.8, z0 = -496.5, z1 = -486.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const fy = 0.34, gfH = 3.75, totH = 7.65;

    box(exteriorStatic, [x1 - x0 + 0.5, fy, z1 - z0 + 0.5], [cx, fy * 0.5, cz], creamPlasterMat);
    box(exteriorStatic, [x1 - x0, 0.08, z1 - z0], [cx, fy + 0.04, cz], tileFloorMat, { uvScale: 2.0 });
    box(exteriorStatic, [0.80, 0.16, 3.0], [x0 - 0.40, 0.08, cz], creamPlasterMat);

    // Front colonnade veranda (x = 274.2..276.4) with 3 TRUE CURVED ExtrudeGeometry Colonial Arches!
    for (const pz of [z0 + 0.25, cz - 1.55, cz + 1.55, z1 - 0.25]) {
      addSolidBox(exteriorStatic, x0, x0 + 0.42, pz - 0.24, pz + 0.24, 0, gfH, salmonBuildingMat);
      for (let qy = 0.6; qy < gfH - 0.2; qy += 0.48) {
        box(exteriorStatic, [0.48, 0.18, 0.54], [x0 + 0.21, qy, pz], creamPlasterMat);
      }
    }
    buildArchSpan(exteriorStatic, 'Z', z0 + 0.49, cz - 1.79, 2.55, gfH - 0.12, x0 + 0.21, 0.38, salmonBuildingMat, { trimMat: creamPlasterMat });
    buildArchSpan(exteriorStatic, 'Z', cz - 1.31, cz + 1.31, 2.40, gfH - 0.12, x0 + 0.21, 0.38, salmonBuildingMat, { trimMat: creamPlasterMat });
    buildArchSpan(exteriorStatic, 'Z', cz + 1.79, z1 - 0.49, 2.55, gfH - 0.12, x0 + 0.21, 0.38, salmonBuildingMat, { trimMat: creamPlasterMat });

    // Hollow Walkable Ground-Floor Office Walls (inner front wall at x = 276.3)
    addSolidBox(exteriorStatic, x0 + 2.1, x1, z0, z0 + 0.28, 0, gfH, salmonBuildingMat);
    addSolidBox(exteriorStatic, x0 + 2.1, x1, z1 - 0.28, z1, 0, gfH, salmonBuildingMat);
    addSolidBox(exteriorStatic, x1 - 0.28, x1, z0, z1, 0, gfH, salmonBuildingMat);
    addSolidBox(exteriorStatic, 276.3, 276.58, z0, cz - 1.15, 0, gfH, salmonBuildingMat);
    addSolidBox(exteriorStatic, 276.3, 276.58, cz + 1.15, z1, 0, gfH, salmonBuildingMat);
    box(exteriorStatic, [0.30, 1.12, 2.35], [276.44, 3.20, cz], salmonBuildingMat);

    // 2nd Floor Body + Decorative White Corner Quoins + Grilled Windows + Split AC + Rooftop Balustrade
    box(exteriorStatic, [x1 - x0, totH - gfH, z1 - z0], [cx, gfH + (totH - gfH) * 0.5, cz], salmonBuildingMat, { uvScale: 3.0 });
    box(exteriorStatic, [x1 - x0 + 0.44, 0.22, z1 - z0 + 0.44], [cx, gfH, cz], creamPlasterMat);
    box(exteriorStatic, [x1 - x0 + 0.52, 0.24, z1 - z0 + 0.52], [cx, totH, cz], creamPlasterMat);
    box(exteriorStatic, [x1 - x0 + 0.42, 0.78, z1 - z0 + 0.42], [cx, totH + 0.48, cz], salmonBuildingMat);
    for (const qx of [x0, x1]) {
      for (const qz of [z0, z1]) {
        for (let qy = 0.55; qy < totH; qy += 0.56) {
          box(exteriorStatic, [0.48, 0.24, 0.48], [qx, qy, qz], creamPlasterMat);
        }
      }
    }
    for (const wz of [z0 + 2.4, cz, z1 - 2.4]) {
      addDetailedWindow(exteriorStatic, 'Z', x0 - 0.04, 5.55, wz, 1.85, 1.50, { withChajja: true, faceSign: -1 });
    }
    addSplitAC(exteriorStatic, x0 - 0.20, 4.35, z0 + 1.2, -Math.PI * 0.5);
    addRoofTankAndMumty(exteriorStatic, x0, x1, z0, z1, totH, salmonBuildingMat);

    addSign(dynamicG, {
      title: 'রিজার্ভ অফিস · জেলা পুলিশ লাইনস্, খুলনা',
      subtitle: 'RESERVE OFFICE & DUTY OFFICER · KHULNA DISTRICT POLICE',
      bg: '#132458',
      fg: '#ffffff',
      accent: '#facc15',
      border: '#ffffff',
    }, [x0 - 0.16, 3.82, cz], -Math.PI * 0.5, 6.2, 0.96, true);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(276.44, fy + 0.04, cz - 1.12);
    box(doorPivot, [0.08, 2.45, 2.22], [0, 1.225, 1.11], woodTeakMat);
    doorPivot.rotation.y = Math.PI * 0.48;
    dynamicG.add(doorPivot);
    interactiveDoors.push({
      kind: 'door',
      label: 'Police Reserve Office Door',
      pivot: doorPivot,
      x: 276.3,
      z: cz,
      open: true,
      angle: Math.PI * 0.48,
      openAngle: Math.PI * 0.48,
      collider: { minX: 276.2, maxX: 276.7, minZ: cz - 1.18, maxZ: cz + 1.18, maxY: 2.9 },
    });

    const adminInt = new THREE.Group();
    adminInt.name = 'PoliceLinesInt_Admin';
    box(adminInt, [1.0, 0.96, 3.6], [x1 - 2.4, fy + 0.48, cz], woodTeakMat);
    box(adminInt, [0.46, 0.34, 0.08], [x1 - 2.3, fy + 1.14, cz - 0.6], darkMetalMat);
    for (const ax of [278.5, 281.0, 283.5, 285.8]) {
      box(adminInt, [1.25, 2.15, 0.56], [ax, fy + 1.10, z1 - 0.62], wallPanelInsetMat);
    }
    box(adminInt, [3.2, 0.46, 0.56], [281.6, fy + 0.25, z0 + 0.72], woodTeakMat);
    box(adminInt, [3.2, 0.44, 0.08], [281.6, fy + 0.68, z0 + 0.46], woodTeakMat);
    seats.push({ x: 281.6, y: fy + 0.48, z: z0 + 0.78, yaw: 0, label: 'Police Reserve Office Bench' });
    for (const lx of [279.0, 284.2]) {
      box(adminInt, [1.8, 0.06, 0.18], [lx, gfH - 0.14, cz], indoorTubeMat);
      addCeilingFan([lx, gfH - 0.12, cz]);
    }
    mergeStaticMeshes(adminInt);
    root.add(adminInt);
    interiorGroups.push({ group: adminInt, cx, cz, maxDistSq: 52 * 52 });
  }

  // --- 5C) POLICE LINES JAME MOSJID (Pointed Islamic Arches + Ribbed Emerald Dome + Walkable Prayer Hall!) ---
  {
    const x0 = 250.2, x1 = 263.4, z0 = -511.0, z1 = -496.5;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const fy = 0.42, h = 4.75;

    box(exteriorStatic, [x1 - x0 + 0.6, fy, z1 - z0 + 0.6], [cx, fy * 0.5, cz], whiteMosqueMat);
    box(exteriorStatic, [x1 - x0 - 0.2, 0.08, z1 - z0 - 0.2], [cx, fy + 0.04, cz], prayerCarpetMat, { uvScale: 2.2 });
    box(exteriorStatic, [1.05, 0.18, 4.4], [x1 + 0.50, 0.09, cz], whiteMosqueMat);
    box(exteriorStatic, [0.58, 0.32, 4.0], [x1 + 0.26, 0.16, cz], whiteMosqueMat);

    addSolidBox(exteriorStatic, x0, x0 + 0.34, z0, z1, 0, h, whiteMosqueMat);
    addSolidBox(exteriorStatic, x0, x1, z0, z0 + 0.32, 0, h, whiteMosqueMat);
    addSolidBox(exteriorStatic, x0, x1, z1 - 0.32, z1, 0, h, whiteMosqueMat);
    // East Facade: 3 True Curved Pointed Islamic Arches!
    for (const pz of [z0 + 0.35, cz - 2.0, cz + 2.0, z1 - 0.35]) {
      addSolidBox(exteriorStatic, x1 - 0.38, x1, pz - 0.28, pz + 0.28, 0, h, whiteMosqueMat);
    }
    buildArchSpan(exteriorStatic, 'Z', z0 + 0.63, cz - 2.28, 2.35, h, x1 - 0.19, 0.38, whiteMosqueMat, { pointed: true });
    buildArchSpan(exteriorStatic, 'Z', cz - 1.72, cz + 1.72, 2.35, h, x1 - 0.19, 0.38, whiteMosqueMat, { pointed: true });
    buildArchSpan(exteriorStatic, 'Z', cz + 2.28, z1 - 0.63, 2.35, h, x1 - 0.19, 0.38, whiteMosqueMat, { pointed: true });
    box(exteriorStatic, [x1 - x0 + 0.5, 0.24, z1 - z0 + 0.5], [cx, h + 0.12, cz], whiteMosqueMat);

    // Emerald Parapet + Octagonal Dome Drum + Ribbed Emerald Dome + Brass Crescent Finial + 4 Minarets
    box(exteriorStatic, [x1 - x0 + 0.42, 0.58, z1 - z0 + 0.42], [cx, h + 0.52, cz], mosqueEmeraldMat);
    box(exteriorStatic, [x1 - x0 + 0.56, 0.14, z1 - z0 + 0.56], [cx, h + 0.88, cz], whiteMosqueMat);
    cylinder(exteriorStatic, 2.45, 2.65, 0.72, [cx, h + 0.90, cz], whiteMosqueMat, 16);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.42, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), mosqueEmeraldMat);
    dome.position.set(cx, h + 1.24, cz);
    dome.castShadow = true;
    exteriorStatic.add(dome);
    cylinder(exteriorStatic, 0.04, 0.10, 1.45, [cx, h + 4.05, cz], brassGoldMat, 8);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16, Math.PI * 1.45), brassGoldMat);
    crescent.position.set(cx, h + 4.82, cz);
    crescent.rotation.z = Math.PI * 0.78;
    exteriorStatic.add(crescent);
    for (const mx of [x0 + 0.32, x1 - 0.32]) {
      for (const mz of [z0 + 0.32, z1 - 0.32]) {
        cylinder(exteriorStatic, 0.28, 0.35, 2.45, [mx, h + 1.72, mz], whiteMosqueMat, 10);
        cylinder(exteriorStatic, 0.42, 0.42, 0.14, [mx, h + 2.38, mz], mosqueEmeraldMat, 10);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mosqueEmeraldMat);
        cap.position.set(mx, h + 2.98, mz);
        exteriorStatic.add(cap);
        cylinder(exteriorStatic, 0.02, 0.04, 0.45, [mx, h + 3.45, mz], brassGoldMat, 6);
      }
    }
    for (const wx of [253.2, 256.8, 260.4]) {
      addDetailedWindow(exteriorStatic, 'X', wx, 2.30, z0 - 0.02, 1.55, 1.85, { withChajja: true, faceSign: -1 });
      addDetailedWindow(exteriorStatic, 'X', wx, 2.30, z1 + 0.02, 1.55, 1.85, { withChajja: true, faceSign: 1 });
    }
    addSign(dynamicG, {
      title: 'পুলিশ লাইনস্ জামে মসজিদ',
      subtitle: 'POLICE LINES JAME MOSJID · KHULNA',
      bg: '#0f6b47',
      fg: '#ffffff',
      accent: '#fde047',
      border: '#fde047',
    }, [x1 + 0.08, 4.30, cz], Math.PI * 0.5, 6.4, 1.05, true);

    // Tiled Outdoor South Wuzu Station
    box(exteriorStatic, [4.8, 0.48, 1.25], [cx + 2.2, 0.24, z1 + 0.88], tileFloorMat);
    for (let tx = cx + 0.35; tx <= cx + 4.05; tx += 0.9) {
      cylinder(exteriorStatic, 0.028, 0.028, 0.68, [tx, 0.68, z1 + 0.35], chromeMat, 6);
    }

    const mosqInt = new THREE.Group();
    mosqInt.name = 'PoliceLinesInt_Mosjid';
    box(mosqInt, [0.44, 3.25, 2.55], [x0 + 0.54, fy + 1.62, cz], mosqueEmeraldMat);
    box(mosqInt, [0.32, 2.80, 1.85], [x0 + 0.64, fy + 1.42, cz], whiteMosqueMat);
    box(mosqInt, [0.98, 0.48, 0.84], [x0 + 1.02, fy + 0.24, cz - 2.15], woodTeakMat);
    box(mosqInt, [0.68, 0.94, 0.84], [x0 + 0.84, fy + 0.47, cz - 2.15], woodTeakMat);
    for (const fx of [254.0, 259.6]) {
      for (const fz of [cz - 3.2, cz + 3.2]) {
        box(mosqInt, [1.5, 0.06, 0.16], [fx, h - 0.16, fz], indoorTubeMat);
        addCeilingFan([fx, h - 0.14, fz]);
      }
    }
    mergeStaticMeshes(mosqInt);
    root.add(mosqInt);
    interiorGroups.push({ group: mosqInt, cx, cz, maxDistSq: 54 * 54 });
  }

  // --- 5D) 3-STORY DIVISIONAL POLICE HOSPITAL (Recessed Balconies, Detailed Windows, Walkable Ward!) ---
  {
    const x0 = 236.0, x1 = 260.5, z0 = -488.0, z1 = -436.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const fy = 0.36, gfH = 3.85, totH = 11.45;

    box(exteriorStatic, [x1 - x0 + 0.5, fy, z1 - z0 + 0.5], [cx, fy * 0.5, cz], creamPlasterMat);
    box(exteriorStatic, [x1 - x0 - 0.2, 0.08, z1 - z0 - 0.2], [cx, fy + 0.04, cz], tileFloorMat, { uvScale: 2.2 });
    // Grand Covered Ambulance Portico (clear & drivable!)
    box(exteriorStatic, [4.4, 0.28, 7.6], [x1 + 2.1, 3.85, cz], creamPlasterMat);
    box(exteriorStatic, [4.56, 0.20, 7.76], [x1 + 2.1, 4.08, cz], hospitalTealMat);
    addSolidBox(exteriorStatic, x1 + 3.65, x1 + 4.18, cz - 3.4, cz - 2.88, 0, 3.85, creamPlasterMat);
    addSolidBox(exteriorStatic, x1 + 3.65, x1 + 4.18, cz + 2.88, cz + 3.4, 0, 3.85, creamPlasterMat);
    box(exteriorStatic, [2.4, 0.18, 3.8], [x1 + 1.1, 0.12, cz], concreteRoadMat);

    addSolidBox(exteriorStatic, x0, x1, z0, -471.0, 0, totH, creamPlasterMat, { uvScale: 3.4 });
    addSolidBox(exteriorStatic, x0, x1, -453.0, z1, 0, totH, creamPlasterMat, { uvScale: 3.4 });
    addSolidBox(exteriorStatic, x0, x0 + 0.35, -471.0, -453.0, 0, gfH, creamPlasterMat);
    addSolidBox(exteriorStatic, x1 - 0.35, x1, -471.0, cz - 1.65, 0, gfH, creamPlasterMat);
    addSolidBox(exteriorStatic, x1 - 0.35, x1, cz + 1.65, -453.0, 0, gfH, creamPlasterMat);
    box(exteriorStatic, [x1 - x0, totH - gfH, 18.2], [cx, gfH + (totH - gfH) * 0.5, cz], creamPlasterMat, { uvScale: 3.4 });

    for (let fl = 0; fl < 3; fl++) {
      const bandY = fl * 3.65 + 3.55;
      box(exteriorStatic, [0.18, 0.30, z1 - z0 + 0.3], [x1 + 0.06, bandY, cz], hospitalTealMat);
      for (let wz = z0 + 3.6; wz <= z1 - 3.6; wz += 4.6) {
        if (fl === 0 && Math.abs(wz - cz) < 3.4) continue;
        addDetailedWindow(exteriorStatic, 'Z', x1 + 0.04, fl * 3.65 + 2.05, wz, 2.22, 1.52, { withChajja: true, faceSign: 1 });
      }
      if (fl >= 1) addSplitAC(exteriorStatic, x1 + 0.22, fl * 3.65 + 1.25, z0 + 8.0, Math.PI * 0.5);
    }
    addRoofTankAndMumty(exteriorStatic, x0, x1, z0, z1, totH, creamPlasterMat);
    box(exteriorStatic, [0.14, 1.55, 0.44], [x1 + 4.30, 5.05, cz], redCrossMat);
    box(exteriorStatic, [0.14, 0.44, 1.55], [x1 + 4.30, 5.05, cz], redCrossMat);
    addSign(dynamicG, {
      title: 'ডিভিশনাল পুলিশ হাসপাতাল, খুলনা',
      subtitle: 'DIVISIONAL POLICE HOSPITAL · EMERGENCY & INPATIENT',
      bg: '#ffffff',
      fg: '#0f766e',
      accent: '#dc2626',
      border: '#0f766e',
      width: 1024,
      height: 224,
    }, [x1 + 4.34, 3.92, cz], Math.PI * 0.5, 6.8, 1.15, true);

    const hospInt = new THREE.Group();
    hospInt.name = 'PoliceLinesInt_Hospital';
    box(hospInt, [0.85, 1.05, 4.4], [x1 - 5.2, fy + 0.54, cz], creamPlasterMat);
    box(hospInt, [0.92, 0.07, 4.5], [x1 - 5.2, fy + 1.10, cz], hospitalTealMat);
    for (const wz of [cz - 5.2, cz + 5.2]) {
      box(hospInt, [2.8, 0.44, 0.56], [x1 - 3.2, fy + 0.24, wz], hospitalTealMat);
      seats.push({ x: x1 - 3.2, y: fy + 0.46, z: wz, yaw: Math.PI * 0.5, label: 'Police Hospital Waiting Bench' });
    }
    for (let bz = -468.0; bz <= -456.0; bz += 3.8) {
      box(hospInt, [2.15, 0.42, 0.96], [x0 + 2.1, fy + 0.28, bz], whiteSteelMat);
      box(hospInt, [2.05, 0.18, 0.88], [x0 + 2.1, fy + 0.56, bz], creamPlasterMat);
      box(hospInt, [0.35, 0.14, 0.62], [x0 + 1.35, fy + 0.70, bz], hospitalTealMat);
      box(hospInt, [2.2, 1.45, 0.05], [x0 + 2.1, fy + 1.32, bz + 1.85], hospitalTealMat);
    }
    for (const lx of [243.0, 251.5, 257.0]) {
      box(hospInt, [2.2, 0.06, 0.22], [lx, gfH - 0.12, cz - 4.0], indoorTubeMat);
      box(hospInt, [2.2, 0.06, 0.22], [lx, gfH - 0.12, cz + 4.0], indoorTubeMat);
      addCeilingFan([lx, gfH - 0.12, cz]);
    }
    mergeStaticMeshes(hospInt);
    root.add(hospInt);
    interiorGroups.push({ group: hospInt, cx, cz, maxDistSq: 56 * 56 });
  }

  // --- 5E) POLICE CANTEEN (পুলিশ ক্যান্টিন — Walkable!) ---
  {
    const x0 = 250.5, x1 = 262.0, z0 = -431.0, z1 = -419.5;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const fy = 0.24, h = 3.55;
    box(exteriorStatic, [x1 - x0 + 0.4, fy, z1 - z0 + 0.4], [cx, fy * 0.5, cz], creamPlasterMat);
    box(exteriorStatic, [x1 - x0, 0.06, z1 - z0], [cx, fy + 0.03, cz], tileFloorMat);
    addSolidBox(exteriorStatic, x0, x0 + 0.25, z0, z1, 0, h, creamPlasterMat);
    addSolidBox(exteriorStatic, x0, x1, z0, z0 + 0.25, 0, h, creamPlasterMat);
    addSolidBox(exteriorStatic, x0, x1, z1 - 0.25, z1, 0, h, creamPlasterMat);
    addSolidBox(exteriorStatic, x1 - 0.25, x1, z0, cz - 1.35, 0, h, creamPlasterMat);
    addSolidBox(exteriorStatic, x1 - 0.25, x1, cz + 1.35, z1, 0, h, creamPlasterMat);
    box(exteriorStatic, [x1 - x0 + 0.6, 0.22, z1 - z0 + 0.6], [cx, h + 0.11, cz], galvRoofMat);
    const awn = box(exteriorStatic, [2.2, 0.10, z1 - z0], [x1 + 1.0, 2.85, cz], galvRoofMat);
    awn.rotation.z = -0.18;
    addSign(dynamicG, {
      title: 'পুলিশ ক্যান্টিন · জেলা পুলিশ লাইনস্',
      subtitle: 'POLICE CANTEEN · TEA & SNACKS',
      bg: '#b91c1c',
      fg: '#ffffff',
      accent: '#fde047',
      border: '#fde047',
    }, [x1 + 0.16, 3.25, cz], Math.PI * 0.5, 5.4, 0.90, true);

    const cantInt = new THREE.Group();
    cantInt.name = 'PoliceLinesInt_Canteen';
    box(cantInt, [0.90, 1.05, 5.2], [x0 + 2.2, fy + 0.55, cz], woodTeakMat);
    box(cantInt, [0.55, 0.72, 2.4], [x0 + 2.2, fy + 1.42, cz], glassMat);
    for (const tz of [cz - 2.6, cz + 2.6]) {
      box(cantInt, [1.45, 0.07, 0.90], [cx + 1.6, fy + 0.76, tz], woodTeakMat);
      cylinder(cantInt, 0.06, 0.08, 0.74, [cx + 1.6, fy + 0.37, tz], darkMetalMat, 8);
      seats.push({ x: cx + 1.6, y: fy + 0.45, z: tz - 0.68, yaw: 0, label: 'Police Canteen Chair' });
    }
    box(cantInt, [2.2, 0.05, 0.20], [cx, h - 0.12, cz], indoorTubeMat);
    addCeilingFan([cx, h - 0.12, cz]);
    mergeStaticMeshes(cantInt);
    root.add(cantInt);
    interiorGroups.push({ group: cantInt, cx, cz, maxDistSq: 48 * 48 });
  }

  // --- 5F) CENTRAL PARADE GROUND + RAISED RED SALUTING DAIS + TWIN ANIMATED FLAGS (ZERO VEHICLES!) ---
  {
    const px0 = 274.5, px1 = 316.5, pz0 = -483.0, pz1 = -418.0;
    const pcx = (px0 + px1) * 0.5, pcz = (pz0 + pz1) * 0.5;
    const pw = px1 - px0, pd = pz1 - pz0;

    box(roadStatic, [pw, 0.08, pd], [pcx, 0.02, pcz], grassParadeMat, { castShadow: false });
    box(roadStatic, [pw + 0.5, 0.18, 0.28], [pcx, 0.09, pz0], whiteSteelMat, { castShadow: false });
    box(roadStatic, [pw + 0.5, 0.18, 0.28], [pcx, 0.09, pz1], whiteSteelMat, { castShadow: false });
    box(roadStatic, [0.28, 0.18, pd + 0.5], [px0, 0.09, pcz], whiteSteelMat, { castShadow: false });
    box(roadStatic, [0.28, 0.18, pd + 0.5], [px1, 0.09, pcz], whiteSteelMat, { castShadow: false });

    box(roadStatic, [pw - 5.0, 0.015, 0.12], [pcx, 0.068, pz0 + 4.5], chalkLineMat, { castShadow: false });
    box(roadStatic, [pw - 5.0, 0.015, 0.12], [pcx, 0.068, pz1 - 4.5], chalkLineMat, { castShadow: false });
    box(roadStatic, [pw - 5.0, 0.015, 0.12], [pcx, 0.068, pcz], chalkLineMat, { castShadow: false });
    box(roadStatic, [0.12, 0.015, pd - 9.0], [px0 + 2.5, 0.068, pcz], chalkLineMat, { castShadow: false });
    box(roadStatic, [0.12, 0.015, pd - 9.0], [px1 - 2.5, 0.068, pcz], chalkLineMat, { castShadow: false });

    const dx = pcx, dz = pz0 + 3.6;
    box(exteriorStatic, [8.6, 0.24, 5.2], [dx, 0.12, dz], daisRedMat);
    box(exteriorStatic, [7.8, 0.24, 4.4], [dx, 0.36, dz], daisRedMat);
    box(exteriorStatic, [7.0, 0.24, 3.6], [dx, 0.60, dz], daisRedMat);
    // Turned-baluster white rear parapet along dais
    box(exteriorStatic, [7.0, 0.12, 0.18], [dx, 1.48, dz - 1.72], whiteSteelMat);
    for (let bx = dx - 3.2; bx <= dx + 3.2; bx += 0.36) {
      cylinder(exteriorStatic, 0.04, 0.055, 0.76, [bx, 1.08, dz - 1.72], whiteSteelMat, 8);
    }
    for (const colX of [dx - 3.3, dx + 3.3]) {
      for (const colZ of [dz - 1.6, dz + 1.5]) {
        cylinder(exteriorStatic, 0.12, 0.14, 3.15, [colX, 2.28, colZ], whiteSteelMat, 10);
      }
    }
    box(exteriorStatic, [7.6, 0.22, 4.2], [dx, 3.90, dz], whiteSteelMat);
    box(exteriorStatic, [7.8, 0.28, 4.4], [dx, 4.12, dz], daisRedMat);

    const bdFlagMat = new THREE.MeshStandardMaterial({ map: makeFlagTex(false), roughness: 0.72, side: THREE.DoubleSide });
    const plFlagMat = new THREE.MeshStandardMaterial({ map: makeFlagTex(true), roughness: 0.72, side: THREE.DoubleSide });
    for (const [fx, fMat] of [[dx - 5.4, bdFlagMat], [dx + 5.4, plFlagMat]]) {
      box(exteriorStatic, [1.1, 0.42, 1.1], [fx, 0.21, dz], whiteSteelMat);
      cylinder(exteriorStatic, 0.055, 0.095, 9.6, [fx, 5.0, dz], whiteSteelMat, 10);
      const flagGeo = new THREE.PlaneGeometry(2.15, 1.32, 10, 4);
      flagGeo.translate(1.075, 0, 0);
      const flagMesh = new THREE.Mesh(flagGeo, fMat);
      flagMesh.position.set(fx, 9.05, dz);
      dynamicG.add(flagMesh);
      animatedFlags.push({ mesh: flagMesh, phase: fx * 0.2 });
    }
  }

  // --- 5G) MOTORJAN (MT) OFFICE, OPEN STEEL-TRUSS VEHICLE BAYS & EAST WALL QUARTERS ---
  {
    addSolidBox(exteriorStatic, 291.0, 314.0, -515.5, -504.5, 0, 7.2, creamPlasterMat, { uvScale: 3.2 });
    box(exteriorStatic, [23.4, 0.24, 11.4], [302.5, 3.65, -510.0], hospitalTealMat);
    box(exteriorStatic, [23.6, 0.24, 11.6], [302.5, 7.32, -510.0], creamPlasterMat);
    for (let wx = 294.0; wx <= 311.0; wx += 3.4) {
      addDetailedWindow(exteriorStatic, 'X', wx, 1.85, -504.45, 1.85, 1.40, { withChajja: true, faceSign: 1 });
      addDetailedWindow(exteriorStatic, 'X', wx, 5.35, -504.45, 1.85, 1.40, { withChajja: true, faceSign: 1 });
    }
    addRoofTankAndMumty(exteriorStatic, 291.0, 314.0, -515.5, -504.5, 7.2, creamPlasterMat);
    addSign(dynamicG, {
      title: 'মোটরযান (এমটি) অফিস · জেলা পুলিশ লাইনস্, খুলনা',
      subtitle: 'MOTOR VEHICLE BRANCH · KHULNA DISTRICT POLICE',
      bg: '#132458',
      fg: '#ffffff',
      accent: '#facc15',
      border: '#ffffff',
      width: 1024,
      height: 224,
    }, [302.5, 3.68, -504.24], 0, 9.4, 1.18, true);

    // Steel-truss corrugated vehicle bays along inside of East boundary wall (open & ready for user vehicles!)
    const shedRoof = box(exteriorStatic, [11.6, 0.16, 76.0], [341.0, 4.18, -468.0], galvRoofMat);
    shedRoof.rotation.z = 0.08;
    for (let sz = -504.0; sz <= -432.0; sz += 9.0) {
      cylinder(exteriorStatic, 0.11, 0.12, 4.0, [335.8, 2.0, sz], darkMetalMat, 8);
      cylinder(exteriorStatic, 0.11, 0.12, 4.5, [346.2, 2.25, sz], darkMetalMat, 8);
      rodBetween(exteriorStatic, [335.8, 3.85, sz], [346.2, 4.35, sz], 0.055, darkMetalMat, 6);
      rodBetween(exteriorStatic, [335.8, 3.35, sz], [341.0, 4.10, sz], 0.035, darkMetalMat, 5);
      // Concrete wheel-stop curb in each parking bay
      box(roadStatic, [0.22, 0.14, 2.4], [344.2, 0.07, sz + 4.5], curbYellowMat, { castShadow: false });
    }
    // Weathered 2-story Pale-Yellow Quarter inside East wall
    addSolidBox(exteriorStatic, 333.5, 346.0, -424.0, -404.0, 0, 6.8, paleYellowMat, { uvScale: 2.8 });
    box(exteriorStatic, [12.8, 0.20, 20.4], [339.75, 3.45, -414.0], creamPlasterMat);
    for (let wz = -421.0; wz <= -407.0; wz += 4.5) {
      addDetailedWindow(exteriorStatic, 'Z', 333.46, 1.75, wz, 1.65, 1.38, { withChajja: true, faceSign: -1 });
      addDetailedWindow(exteriorStatic, 'Z', 333.46, 5.10, wz, 1.65, 1.38, { withChajja: true, faceSign: -1 });
    }
  }

  // --- 5H) U-SHAPED HERITAGE RUST-RED PITCHED-ROOF BARRACKS & MOTOR WORKSHOP (Walkable!) ---
  {
    const bx0 = 280.0, bx1 = 338.0, bz0 = -412.0, bz1 = -360.0;
    const bcx = (bx0 + bx1) * 0.5, bcz = (bz0 + bz1) * 0.5;
    const bh = 4.15, fy = 0.28;

    box(roadStatic, [40.0, 0.06, 36.0], [bcx, 0.015, bcz + 4.0], grassParadeMat, { castShadow: false });
    box(roadStatic, [38.0, 0.08, 2.4], [bcx, 0.025, bcz + 4.0], concreteRoadMat, { castShadow: false });
    box(roadStatic, [2.4, 0.08, 34.0], [bcx, 0.025, bcz + 4.0], concreteRoadMat, { castShadow: false });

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
    box(exteriorStatic, [58.0, fy, 11.0], [bcx, fy * 0.5, -406.5], concreteRoadMat);
    addSolidBox(exteriorStatic, bx0, bx1, bz0, bz0 + 0.28, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, bx0, bx0 + 0.28, bz0, -401.0, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, bx1 - 0.28, bx1, bz0, -401.0, 0, bh, creamPlasterMat);
    for (let colX = bx0 + 2.0; colX <= bx1 - 2.0; colX += 7.6) {
      addSolidBox(exteriorStatic, colX - 0.24, colX + 0.24, -401.4, -400.9, 0, bh, creamPlasterMat);
    }
    addPitchedRoof(bcx, -406.5, 58.2, 11.6, bh, true);
    addSign(dynamicG, {
      title: 'মোটর ওয়ার্কশপ ও পুলিশ ব্যারাক · খুলনা জেলা',
      subtitle: 'DISTRICT POLICE MOTOR WORKSHOP & BARRACKS',
      bg: '#132458',
      fg: '#ffffff',
      accent: '#facc15',
      border: '#ffffff',
      width: 1024,
      height: 224,
    }, [bcx, 3.65, -400.7], 0, 9.2, 1.12, true);

    // West Wing — Walkable Police Barrack Dormitory
    box(exteriorStatic, [10.0, fy, 41.0], [285.0, fy * 0.5, -380.5], creamPlasterMat);
    box(exteriorStatic, [9.6, 0.06, 40.6], [285.0, fy + 0.03, -380.5], tileFloorMat);
    addSolidBox(exteriorStatic, bx0, bx0 + 0.30, -401.0, bz1, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, bx0, 290.0, bz1 - 0.30, bz1, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, 289.7, 290.0, -401.0, -384.0, 0, bh, creamPlasterMat);
    addSolidBox(exteriorStatic, 289.7, 290.0, -379.0, bz1, 0, bh, creamPlasterMat);
    for (let wz = -398.0; wz <= -364.0; wz += 5.5) {
      if (Math.abs(wz + 381.5) < 3.0) continue;
      addDetailedWindow(exteriorStatic, 'Z', 290.02, 2.0, wz, 1.55, 1.38, { withChajja: false, faceSign: 1 });
    }
    addPitchedRoof(285.0, -380.5, 10.6, 41.2, bh, false);

    // East Wing — Police Barrack Wing
    addSolidBox(exteriorStatic, 328.0, bx1, -401.0, bz1, 0, bh, creamPlasterMat, { uvScale: 3.0 });
    for (let wz = -398.0; wz <= -364.0; wz += 5.5) {
      addDetailedWindow(exteriorStatic, 'Z', 327.96, 2.0, wz, 1.55, 1.38, { withChajja: false, faceSign: -1 });
    }
    addPitchedRoof(333.0, -380.5, 10.6, 41.2, bh, false);

    const barrackInt = new THREE.Group();
    barrackInt.name = 'PoliceLinesInt_BarracksWorkshop';
    for (const wx of [292.0, 304.0, 316.0, 328.0]) {
      box(barrackInt, [3.6, 0.90, 0.85], [wx, fy + 0.45, bz0 + 0.95], woodTeakMat);
      box(barrackInt, [2.4, 0.06, 0.22], [wx, bh - 0.18, -406.0], indoorTubeMat);
    }
    for (let bz = -396.5; bz <= -364.5; bz += 4.2) {
      box(barrackInt, [2.15, 0.08, 0.96], [282.4, fy + 0.50, bz], darkMetalMat);
      box(barrackInt, [2.05, 0.16, 0.88], [282.4, fy + 0.62, bz], policeBlueGateMat);
      box(barrackInt, [2.15, 0.08, 0.96], [282.4, fy + 1.56, bz], darkMetalMat);
      box(barrackInt, [2.05, 0.16, 0.88], [282.4, fy + 1.68, bz], policeBlueGateMat);
      for (const lx of [281.36, 283.44]) {
        for (const lz of [bz - 0.46, bz + 0.46]) {
          box(barrackInt, [0.05, 2.05, 0.05], [lx, fy + 1.02, lz], darkMetalMat);
        }
      }
      box(barrackInt, [0.68, 0.44, 0.46], [284.2, fy + 0.22, bz], rustBracketMat);
      if (Math.abs(bz + 381) < 6) {
        seats.push({ x: 282.4, y: fy + 0.72, z: bz, yaw: Math.PI * 0.5, label: 'Police Barrack Bunk' });
      }
    }
    for (const fz of [-392.0, -380.0, -368.0]) {
      box(barrackInt, [0.20, 0.06, 2.2], [285.5, bh - 0.18, fz], indoorTubeMat);
      addCeilingFan([285.5, bh - 0.18, fz]);
    }
    mergeStaticMeshes(barrackInt);
    root.add(barrackInt);
    interiorGroups.push({ group: barrackInt, cx: bcx, cz: bcz, maxDistSq: 64 * 64 });
  }

  // --- 5I) POLICE LINE POND (পুলিশ লাইন পুকুর — Shimmering Hyper-Water + Stepped Ghat, Cleanly West of Main Avenue!) ---
  {
    const x0 = 238.5, x1 = 262.6, z0 = -410.0, z1 = -360.0;
    const cx = (x0 + x1) * 0.5, cz = (z0 + z1) * 0.5;
    const w = x1 - x0, d = z1 - z0;

    box(roadStatic, [w + 0.6, 0.12, d + 0.6], [cx, -0.45, cz], drainDarkMat, { castShadow: false });
    const pondMat = waterHub
      ? waterHub.createWaterMaterial('pond', { polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
      : new THREE.MeshPhysicalMaterial({
        color: 0x1d4d3e,
        roughness: 0.14,
        metalness: 0.06,
        clearcoat: 0.92,
        transparent: true,
        opacity: 0.94,
      });
    const pondGeo = createSubdividedRectWaterGeometry(w, d, 36, 48);
    const pondMesh = new THREE.Mesh(pondGeo, pondMat);
    pondMesh.position.set(cx, 0.02, cz);
    pondMesh.receiveShadow = true;
    dynamicG.add(pondMesh);

    box(exteriorStatic, [w + 2.0, 0.36, 0.95], [cx, 0.18, z0 - 0.48], weatheredConcreteMat);
    box(exteriorStatic, [w + 2.0, 0.36, 0.95], [cx, 0.18, z1 + 0.48], weatheredConcreteMat);
    box(exteriorStatic, [0.95, 0.36, d + 1.8], [x0 - 0.48, 0.18, cz], weatheredConcreteMat);
    box(exteriorStatic, [0.95, 0.36, d + 1.8], [x1 + 0.48, 0.18, cz], weatheredConcreteMat);

    // Stepped Concrete Ghat + Stone Cheek Walls & Pipe Handrails on East Bank (clear of main road at x=264.6!)
    for (let st = 0; st < 5; st++) {
      box(exteriorStatic, [0.60, 0.24, 7.6], [x1 - st * 0.48, 0.26 - st * 0.11, -385.0], concreteRoadMat);
    }
    for (const gz of [-389.0, -381.0]) {
      box(exteriorStatic, [0.42, 0.92, 0.42], [x1 + 0.48, 0.46, gz], whiteSteelMat);
      rodBetween(exteriorStatic, [x1 + 0.35, 0.84, gz], [x1 - 2.0, 0.35, gz], 0.032, chromeMat, 6);
    }
    for (const bz of [-398.0, -372.0]) {
      box(exteriorStatic, [0.54, 0.44, 2.2], [x1 + 1.08, 0.22, bz], whiteSteelMat);
      seats.push({ x: x1 + 1.08, y: 0.46, z: bz, yaw: -Math.PI * 0.5, label: 'Police Line Pond Bench' });
    }
  }

  // =========================================================================
  // 6. REAL KHULNA BOTANICAL TREES (ZERO Leaning/Dangling Branches Over Road!)
  // =========================================================================
  {
    const addPalm = (x, z, h = 11.8, seed = 100) => botanicalFoliage?.addPalm?.(x, 0, z, h, seed);
    const addShade = (x, z, s = 0.92, seed = 200) => botanicalFoliage?.addShadeTree?.(x, 0, z, s, seed, { withBushes: true });
    const add3D = (url, x, y, z, h, rotY = 0, opts = {}) => {
      tripoFoliage.add(url, x, y, z, h, rotY, { castShadow: false, maxDist: 155, ...opts });
    };

    // Main Entrance Avenue Coconut Palms & Shade Trees (aligned to painted trunks, clear of Sentry Booth!)
    const avenuePalms = [
      [272.2, -511.8, 13.8], [272.2, -504.5, 12.6], [272.4, -497.5, 13.4], [272.4, -472.0, 12.8],
      [263.8, -512.2, 13.2], [263.8, -502.0, 11.9], [263.8, -470.0, 12.4], [263.8, -434.0, 11.8],
    ];
    avenuePalms.forEach(([x, z, h], idx) => addPalm(x, z, h, 8100 + idx));

    const avenueShades = [
      [272.4, -487.0, 0.88], [272.4, -456.0, 0.94], [272.4, -440.0, 0.92], [272.4, -424.0, 0.90],
      [263.8, -488.0, 0.92], [263.8, -452.0, 0.88],
    ];
    avenueShades.forEach(([x, z, s], idx) => addShade(x, z, s, 8200 + idx));

    // Police Line Road Canopy: Upright Bakul & Shade Trees set CLEANLY behind the West wall (cx - 6.8m)
    // and in clear East yard gaps — ZERO trunks piercing barbed wire or dangling into road!
    for (let tz = -512.0; tz <= -266.0; tz += 18.0) {
      const cx = policeRoadCenterX(tz);
      if (Math.round(Math.abs(tz)) % 36 < 18) {
        add3D(TRIPO_BAKUL_URL, cx - 6.8, 0.02, tz, 11.8, tz * 0.21, { scaleXZ: 0.92 });
      } else {
        addShade(cx - 6.6, tz, 1.02, 8300 + Math.round(Math.abs(tz)));
      }
      if (Math.round(Math.abs(tz)) % 28 < 10) {
        addPalm(cx - 5.6, tz + 7.5, 13.6, 8400 + Math.round(Math.abs(tz)));
      }
    }
    // East-side courtyard trees placed strictly in open building gaps (never clipping sunshades!)
    for (const [tz, sc] of [[-483.5, 0.88], [-459.5, 0.90], [-431.5, 0.88], [-399.5, 0.92], [-361.5, 0.88], [-323.5, 0.90]]) {
      addShade(policeRoadCenterX(tz) + 5.6, tz, sc, 8500 + Math.round(Math.abs(tz)));
    }
    // Flowering Bougainvillea & Jasmine cascading atop SIZER corner wall (final_step_246.png!)
    add3D(KHULNA_BOUGAINVILLEA_URL, 358.0, 1.78, -517.8, 1.85, 0.5, { maxDist: 115 });
    add3D(TRIPO_IXORA_URL, 357.8, 1.68, -512.5, 1.35, 1.3, { maxDist: 105 });

    // Compound Hero Trees (Bakul, Krishnachura, Pond Palms & Potted Plants)
    add3D(TRIPO_BAKUL_URL, 260.0, 0.02, -513.0, 11.8, 0.9, { scaleXZ: 0.88 });
    add3D(TRIPO_KRISHNA_URL, 276.0, 0.02, -414.5, 11.5, 1.8, { scaleXZ: 0.92 });
    add3D(TRIPO_BAKUL_URL, 236.0, 0.02, -356.0, 11.2, 2.2, { scaleXZ: 0.90 });
    add3D(TRIPO_KRISHNA_URL, 275.5, 0.02, -356.0, 11.6, 0.4, { scaleXZ: 0.90 });
    for (let pz = -406.0; pz <= -364.0; pz += 14.0) {
      addShade(235.2, pz, 0.88, 8600 + Math.round(Math.abs(pz)));
      addPalm(274.2, pz, 11.4, 8700 + Math.round(Math.abs(pz)));
    }
    for (let nx = 236.0; nx <= 342.0; nx += 18.0) {
      if (Math.abs(nx - 268.0) < 9.0) continue;
      addShade(nx, upperJessoreCenterZ(nx) + 9.2, 0.94, 8800 + Math.round(nx));
    }

    // Authentic KCC Dustbins, Terracotta Potted Plants & Campus Benches
    add3D(KHULNA_KCC_DUSTBIN_URL, 274.6, 0.16, -518.2, 0.95, 0.4, { maxDist: 90 });
    add3D(KHULNA_KCC_DUSTBIN_URL, 349.0, 0.16, -519.0, 0.95, 1.8, { maxDist: 90 });
    add3D(KHULNA_POT_PLANT_URL, 273.5, 0.36, -493.5, 1.15, 0.5, { maxDist: 90 });
    add3D(KHULNA_POT_PLANT_URL, 273.5, 0.36, -489.0, 1.15, 2.1, { maxDist: 90 });
    add3D(KHULNA_CAMPUS_BENCH_URL, 273.6, 0.04, -460.0, 0.92, Math.PI * 0.5, { maxDist: 95 });
    add3D(KHULNA_CAMPUS_BENCH_URL, 273.6, 0.04, -445.0, 0.92, Math.PI * 0.5, { maxDist: 95 });
    seats.push(
      { x: 273.6, y: 0.46, z: -460.0, yaw: Math.PI * 0.5, label: 'Parade Ground Bench' },
      { x: 273.6, y: 0.46, z: -445.0, yaw: Math.PI * 0.5, label: 'Parade Ground Bench' },
    );

    tripoFoliage.build();
  }

  mergeStaticMeshes(roadStatic);
  mergeStaticMeshes(exteriorStatic);

  // =========================================================================
  // 7. STREAMING, COLLISIONS, WALKABLE HEIGHTS & INTERACTIONS
  // =========================================================================
  let visDistSq = 430 * 430;
  let lastShadowOn = null;
  let lastUpdateT = null;

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - 305.0;
    const dz = playerPos.z - (-415.0);
    const dSq = dx * dx + dz * dz;
    const want = dSq <= visDistSq;
    if (root.visible !== want) root.visible = want;
    if (!want) return;

    tripoFoliage.syncVisibility?.(playerPos);

    for (let i = 0; i < interiorGroups.length; i++) {
      const ig = interiorGroups[i];
      const idx = playerPos.x - ig.cx;
      const idz = playerPos.z - ig.cz;
      const showInt = (idx * idx + idz * idz) <= ig.maxDistSq;
      if (ig.group.visible !== showInt) ig.group.visible = showInt;
    }

    const nearShadow = playerPos.x >= 165 && playerPos.x <= 455 && playerPos.z >= -600 && playerPos.z <= -180;
    if (lastShadowOn !== nearShadow) {
      lastShadowOn = nearShadow;
      exteriorStatic.traverse((o) => {
        if (!o.isMesh) return;
        if (o.userData._origCS === undefined) o.userData._origCS = o.castShadow;
        o.castShadow = nearShadow ? o.userData._origCS : false;
      });
    }
  }

  function findNearestDoor(pos, maxR = 4.6) {
    if (!pos || pos.x < 228 || pos.x > 365 || pos.z < -528 || pos.z > -340) return null;
    let best = null;
    let bestD = maxR;
    for (const d of interactiveDoors) {
      const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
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
    if (!pos || pos.x < 232 || pos.x > 350 || pos.z < -516 || pos.z > -346) return null;
    let best = null;
    let bestD = 1.65;
    for (const s of seats) {
      const dist = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (dist < bestD) {
        bestD = dist;
        best = { seatX: s.x, seatZ: s.z, seatY: s.y, yaw: s.yaw, label: s.label, dist };
      }
    }
    return best;
  }

  function getGroundHeight(pos) {
    if (!pos || pos.x < 230 || pos.x > 395 || pos.z < -528 || pos.z > -248) return 0;
    const { x, z } = pos;

    if (x >= 232 && x <= 349.4) {
      const zC = upperJessoreCenterZ(x) + 4.18;
      if (z >= zC && z <= zC + 2.55 && Math.abs(x - 268.0) >= 3.4 && Math.abs(x - 245.5) >= 2.2) return 0.16;
    }
    if (x >= 358.2 && x <= 386.0) {
      const zC = upperJessoreCenterZ(x) + 4.18;
      if (z >= zC && z <= zC + 2.55) return 0.16;
    }
    if (x >= 274.0 && x <= 288.0 && z >= -496.7 && z <= -485.8) return 0.38;
    if (x >= 250.0 && x <= 263.6 && z >= -511.2 && z <= -496.3) return 0.46;
    if (x >= 260.4 && x <= 262.6 && Math.abs(z - (-462.0)) <= 2.1) {
      const t = THREE.MathUtils.clamp((262.6 - x) / 2.2, 0, 1);
      return 0.04 + t * 0.36;
    }
    if (x >= 235.8 && x <= 260.6 && z >= -488.2 && z <= -435.8) return 0.40;
    if (x >= 250.3 && x <= 262.2 && z >= -431.2 && z <= -419.3) return 0.28;
    const sdx = Math.abs(x - 295.5), sdz = Math.abs(z - (-479.4));
    if (sdx <= 4.3 && sdz <= 2.6) {
      if (sdx <= 3.5 && sdz <= 1.8) return 0.72;
      if (sdx <= 3.9 && sdz <= 2.2) return 0.48;
      return 0.24;
    }
    if (x >= 280.0 && x <= 338.0 && z >= -412.0 && z <= -400.8) return 0.30;
    if (x >= 280.0 && x <= 290.2 && z >= -401.2 && z <= -359.8) return 0.32;
    if (x >= 260.0 && x <= 263.4 && z >= -389.0 && z <= -381.0) {
      const t = THREE.MathUtils.clamp((x - 260.0) / 3.4, 0, 1);
      return -0.10 + t * 0.44;
    }
    return 0.03;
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
      if (footY > c.maxY - 0.15) continue;
      if (pos.x + radius < c.minX || pos.x - radius > c.maxX || pos.z + radius < c.minZ || pos.z - radius > c.maxZ) continue;
      resolveCircleAABB(pos, radius, c.minX, c.maxX, c.minZ, c.maxZ);
    }
    for (let i = 0; i < interactiveDoors.length; i++) {
      const d = interactiveDoors[i];
      if (d.open || footY > d.collider.maxY - 0.15) continue;
      const c = d.collider;
      resolveCircleAABB(pos, radius, c.minX, c.maxX, c.minZ, c.maxZ);
    }
    if (isVehicle) {
      resolveCircleAABB(pos, radius, 237.8, 263.4, -410.8, -359.2);
      resolveCircleAABB(pos, radius, 250.0, 263.8, -511.2, -496.2);
      resolveCircleAABB(pos, radius, 235.8, 261.0, -488.2, -435.8);
      resolveCircleAABB(pos, radius, 274.0, 288.0, -496.8, -485.8);
    }
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { x, z } = pos;
    return (x >= 274.2 && x <= 287.8 && z >= -496.5 && z <= -486.0)
      || (x >= 250.2 && x <= 263.4 && z >= -511.0 && z <= -496.5)
      || (x >= 236.0 && x <= 260.5 && z >= -471.0 && z <= -453.0)
      || (x >= 250.5 && x <= 262.0 && z >= -431.0 && z <= -419.5)
      || (x >= 280.0 && x <= 338.0 && z >= -412.0 && z <= -401.0)
      || (x >= 280.0 && x <= 290.0 && z >= -401.0 && z <= -360.0);
  }

  function getZoneName(x, z) {
    if (x >= 250.2 && x <= 263.4 && z >= -511.0 && z <= -496.5) return 'POLICE LINES JAME MOSJID · PRAYER HALL';
    if (x >= 236.0 && x <= 260.5 && z >= -488.0 && z <= -436.0) return 'DIVISIONAL POLICE HOSPITAL · KHULNA';
    if (x >= 274.2 && x <= 287.8 && z >= -496.5 && z <= -486.0) return 'KHULNA DISTRICT POLICE · RESERVE OFFICE';
    if (x >= 250.5 && x <= 262.0 && z >= -431.0 && z <= -419.5) return 'POLICE CANTEEN · DISTRICT POLICE LINES';
    if (x >= 274.0 && x <= 317.0 && z >= -484.0 && z <= -418.0) return 'DISTRICT POLICE LINES · PARADE GROUND';
    if (x >= 280.0 && x <= 338.0 && z >= -412.0 && z <= -360.0) return 'POLICE LINES BARRACKS & MOTOR WORKSHOP';
    if (x >= 237.5 && x <= 263.8 && z >= -411.0 && z <= -359.0) return 'POLICE LINE POND · পুলিশ লাইন পুকুর';
    const rcx = policeRoadCenterX(z);
    if (Math.abs(x - rcx) <= 7.5 && z >= -526.0 && z <= -250.0) return 'POLICE LINE ROAD · পুলিশ লাইন রোড, খুলনা';
    if (x >= 232.0 && x <= 350.0 && z >= -524.0 && z <= -345.0) return 'DISTRICT POLICE LINES · খুলনা জেলা পুলিশ লাইনস্';
    return null;
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    const d = q === 'low' ? 240 : (q === 'medium' ? 330 : (q === 'high' ? 430 : 520));
    visDistSq = d * d;
    tripoFoliage.setQualityMode?.(q, softwareFast);
    const isLow = q === 'low';
    for (const mat of pbrMats) {
      if (!mat?.userData?.pbrNormalMap) continue;
      mat.normalMap = isLow ? null : mat.userData.pbrNormalMap;
      mat.roughnessMap = (isLow || q === 'medium') ? null : (mat.userData.pbrRoughnessMap || null);
      mat.needsUpdate = true;
    }
  }

  function setEnvironmentMap(envTex = null) {
    tripoFoliage.setEnvironmentMap?.(envTex);
    glassMat.envMap = envTex || null;
    glassMat.needsUpdate = true;
  }

  function setNightFactor(nf = 0) {
    const k = THREE.MathUtils.clamp(nf, 0, 1);
    for (const mat of nightGlowMats) {
      mat.emissiveIntensity = 0.25 + k * 2.15;
    }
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

    const near = !playerPos || ((playerPos.x - 285) ** 2 + (playerPos.z + 465) ** 2) < 95 * 95;
    if (near) {
      for (let i = 0; i < animatedFans.length; i++) {
        animatedFans[i].rotation.y += dt * 7.2;
      }
      for (let i = 0; i < animatedFlags.length; i++) {
        const f = animatedFlags[i];
        const posAttr = f.mesh.geometry.attributes.position;
        for (let v = 0; v < posAttr.count; v++) {
          const vx = posAttr.getX(v);
          const wave = Math.sin(vx * 3.1 - time * 4.8 + f.phase) * 0.09 * (vx / 2.15);
          posAttr.setZ(v, wave);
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
