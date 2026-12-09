import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, seededRandom } from './scene-utils.js';
import {
  attachDerivedPBRMaps,
  applyRainWetSurfaceShader,
  applyRealisticTerrainShader,
} from './aaa-shaders.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';

/**
 * KHULNA MOHILA ALIA FAZIL MODEL MADRASAH / SABURUN NESA MOHILA FAZIL MADRASAH
 * (খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · সবুরুন নেসা মহিলা ফাজিল মাদ্রাসা · খান-এ-সবুর মহিলা ফাজিল মাদ্রাসা)
 * 20, South Central Road, Khulna (GPS: 22.8102777° N, 89.5712308° E)
 *
 * 1:1 Photorealistic Extreme-Quality 3D Campus (verified directly from Google Street View & Campus Photos):
 *  1. South Central Road Frontage & Sidewalk (`lz = +1.75 .. -0.10`, aligned -12.37° parallel to South Central Rd):
 *     - Alternating red-terracotta & light-grey concrete tiled sidewalk, raised concrete curb & storm drain notch,
 *       sloped concrete driveway apron at the gate, weathered Khulna utility pole with tuition signs & overhead wires.
 *  2. Main Gate, Stacked-Stone Tiled Pillars, Signboard & Ochre Boundary Wall (`lz = 0.0`):
 *     - Twin square concrete pillars clad in multicolor stacked-stone ceramic tiles + weathered street posters.
 *     - Openable (`[E]`) twin-leaf mirror-polished 3D stainless steel gate with upper & lower diamond-lattice grilles,
 *       twin round-arched rod frames, decorative floral/scrollwork crossbars, sphere studs & inset right wicket door.
 *     - Wide dark navy-blue overhead signboard ("খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · স্থাপিত : ১৯৮৬ খ্রিঃ · ২০, সাউথ সেন্ট্রাল রোড, খুলনা।")
 *       and hanging purple-and-white Bengali admission banner ("ভর্তি চলছে · আলিম সাধারণ ও বিজ্ঞান বিভাগে ভর্তি চলছে").
 *     - Ochre-yellow paneled boundary walls east & west of the gate with dark corrugated coping and faded Bengali Hadith quotes.
 *  3. West 3-Story Cerulean-Blue & Coral-Red Trim Academic Building (`lx = -17.2 .. -6.2, lz = -30.5 .. -3.2`):
 *     - 100% WALKABLE 3 stories + notched blue rooftop terrace, internal concrete U-staircase,
 *       ground-floor white/grey colonnade with deep navy column plinths & potted plants, 2F/3F recessed open verandas,
 *       coral-salmon vertical pilaster trims & floor-slab fascia bands, furnished Principal Office & classrooms.
 *  4. North Rear 5-Story Cream & Maroon-Terracotta Academic Building (`lx = -17.4 .. +21.6, lz = -45.2 .. -33.2`):
 *     - 100% WALKABLE 5 stories + west stairwell tower (grey horizontal bands, louver slots, red hipped stair cap) +
 *       7 wide segmental-arched veranda bays framed by continuous maroon-terracotta pilasters, GF white grid grilles,
 *       maroon accessible ramp with stainless handrail, 2F–5F grey paneled metal-bar balustrades, varnished teak double doors,
 *       "বঙ্গমাতা বেগম ফজিলাতুন নেছা মুজিব একাডেমিক ভবন" facade lettering, and attached SE brick-red gabled portico
 *       with openable (`[E]`) grey collapsible steel channel gate.
 *  5. Open Rectangular Campus Courtyard (`lx = -6.2 .. +22.8, lz = -33.2 .. -0.3`):
 *     - Packed concrete walkway along the blue colonnade, lush green Durba grass lawn with 100+ GPU-instanced 3D grass tufts,
 *       5 slender Ashoka/cypress trees inside the west yellow wall, overhanging coconut palms & raintree/bakul shade canopy.
 *  6. Opposite South Side Street Context: 5-Story Masjid-e-Tayyeba (`মসজিদ-এ-তৈয়্যেবা`) with blue glass windows,
 *     dark-brown arched portal, square rooftop minaret, cantilevered balcony, white onion dome & silver crescent finial.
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
const KHULNA_POT_PLANT_URL = './assets/commerce_college/khulna_terracotta_pot_plant.glb';
const KHULNA_CAMPUS_BENCH_URL = './assets/commerce_college/khulna_campus_bench.glb';
const KHULNA_KCC_DUSTBIN_URL = './assets/commerce_college/khulna_kcc_dustbin.glb';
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

function applyKhulnaWeatheringShader(material) {
  if (!material || material.userData?._maWeatherPatched) return material;
  material.userData._maWeatherPatched = true;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
  material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}ma-khulna-weather-v1`;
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
          float nMacro = maNoise(vMaWPos.xz * 0.24 + vMaWPos.y * 0.14);
          float nStreak = maNoise(vec2((vMaWPos.x + vMaWPos.z) * 1.45, vMaWPos.y * 0.16));
          float baseSplash = (1.0 - smoothstep(0.02, 0.92, vMaWPos.y)) * wallMask;
          float dampDark = baseSplash * (0.14 + 0.14 * nMacro) + wallMask * smoothstep(0.62, 0.92, nStreak) * 0.055;
          diffuseColor.rgb *= (1.0 - clamp(dampDark, 0.0, 0.28));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.82, 0.88, 0.78), baseSplash * 0.16);
        }`,
      );
  };
  return material;
}

function createPhotoPBRMaterial(texLoader, url, opts = {}) {
  const {
    color = 0xffffff,
    roughness = 0.82,
    metalness = 0.04,
    repX = 1,
    repY = 1,
    normalStrength = 1.0,
    envMapIntensity = 0.42,
    weather = false,
    rainWet = false,
    terrain = false,
    side = THREE.FrontSide,
    clearcoat = 0,
    clearcoatRoughness = 0.12,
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
      roughnessSpread: 0.24,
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
  if (terrain) applyRealisticTerrainShader(mat, { mode: 'grass', bumpAmp: 0.14, macroStrength: 0.24, cacheTag: 'ma-lawn' });
  if (pbrMats) pbrMats.push(mat);
  if (allMats) allMats.push(mat);
  return mat;
}

/**
 * Custom 1:1 Alternating Red-Terracotta & Light-Grey Concrete Tiled Sidewalk Texture (`step_11_shot_1.png`, `step_8_shot_2.png`)
 */
function makeRedGreySidewalkTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(421986);

  ctx.fillStyle = '#c2bcb2';
  ctx.fillRect(0, 0, S, S);

  // Horizontal red-terracotta edge courses + alternating tile bands along South Central Road
  const cols = 4;
  const rows = 4;
  const cw = S / cols;
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const isRedBand = r === 0 || r === 3 || ((r === 1 || r === 2) && (col + r) % 2 === 0);
      ctx.fillStyle = isRedBand
        ? `rgb(${164 + Math.floor(rnd() * 18)}, ${86 + Math.floor(rnd() * 14)}, ${74 + Math.floor(rnd() * 12)})`
        : `rgb(${194 + Math.floor(rnd() * 18)}, ${190 + Math.floor(rnd() * 16)}, ${182 + Math.floor(rnd() * 14)})`;
      ctx.fillRect(col * cw + 2, r * rh + 2, cw - 4, rh - 4);
    }
  }
  // Grout joints & Khulna roadside dust patina
  ctx.strokeStyle = 'rgba(72, 66, 58, 0.55)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= cols; i++) {
    ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, S); ctx.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    ctx.beginPath(); ctx.moveTo(0, j * rh); ctx.lineTo(S, j * rh); ctx.stroke();
  }
  for (let i = 0; i < 4200; i++) {
    const v = 90 + Math.floor(rnd() * 110);
    ctx.fillStyle = `rgba(${v},${v - 5},${v - 12},${0.06 + rnd() * 0.11})`;
    ctx.fillRect(rnd() * S, rnd() * S, 1.5 + rnd() * 3.0, 1.5 + rnd() * 3.0);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Custom 1:1 Multicolor Stacked-Stone Ceramic Pillar Cladding Texture (`step_6_shot_1.png`, `step_8_shot_2.png`)
 */
function makeStackedStonePillarTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(198601);

  ctx.fillStyle = '#5e5347';
  ctx.fillRect(0, 0, S, S);

  const palette = ['#c9b69a', '#a98967', '#7f6249', '#dfd5c3', '#8c8378', '#b89b78', '#68523e', '#cabaa1'];
  const stripW = 24;
  for (let x = 0; x < S; x += stripW) {
    let y = -Math.floor(rnd() * 36);
    while (y < S) {
      const h = 34 + Math.floor(rnd() * 44);
      ctx.fillStyle = palette[Math.floor(rnd() * palette.length)];
      ctx.fillRect(x + 1.5, y + 1.5, stripW - 3, h - 3);
      // Subtle glossy ceramic specular streak
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(x + 3, y + 3, 5, h - 6);
      y += h;
    }
  }
  // Subtle lower street poster scraps & dust
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = `rgba(92,82,70,${0.06 + rnd() * 0.10})`;
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 4, 2 + rnd() * 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Main Navy-Blue Overhead Gate Signboard (`step_6_shot_1.png`, `step_8_shot_2.png`)
 */
function makeMainGateSignTex() {
  const W = 1024;
  const H = 220;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Deep royal navy-blue enameled steel plate with slight tropical sun-fade gradient
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0f3668');
  grad.addColorStop(0.5, '#13427c');
  grad.addColorStop(1, '#0c2c57');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#9ec5fe';
  ctx.lineWidth = 6;
  ctx.strokeRect(7, 7, W - 14, H - 14);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Top main title (bold crisp white Bengali)
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.font = '900 56px "Noto Sans Bengali", "Nirmala UI", "Segoe UI", sans-serif';
  ctx.fillText('খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা', W / 2 + 2, 64 + 2, W - 56);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা', W / 2, 64, W - 56);

  // Middle line (bright golden-yellow)
  ctx.fillStyle = '#f5b027';
  ctx.font = '800 36px "Noto Sans Bengali", "Nirmala UI", "Segoe UI", sans-serif';
  ctx.fillText('স্থাপিত : ১৯৮৬ খ্রিঃ', W / 2, 126, W - 80);

  // Bottom address line (clean light silver-white)
  ctx.fillStyle = '#e5effa';
  ctx.font = '700 32px "Noto Sans Bengali", "Nirmala UI", "Segoe UI", sans-serif';
  ctx.fillText('২০, সাউথ সেন্ট্রাল রোড, খুলনা।', W / 2, 178, W - 80);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Purple & White Vinyl Admission Banner hanging right below main signboard (`step_6_shot_1.png`)
 */
function makeAdmissionBannerTex() {
  const W = 1024;
  const H = 320;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Off-white printed vinyl backdrop with subtle sky-blue tint
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#dbeafe');
  bg.addColorStop(0.55, '#eff6ff');
  bg.addColorStop(1, '#dbeafe');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Red "ভর্তি চলছে" badges left & right + year line
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 38px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('ভর্তি চলছে', 130, 42);
  ctx.fillText('ভর্তি চলছে', W - 130, 42);

  ctx.fillStyle = '#1e3a8a';
  ctx.font = '800 30px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('২০২৪ - ২০২৫ শিক্ষাবর্ষে', W / 2, 42);

  // Main blue admission headline
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '900 44px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('আলিম সাধারণ ও বিজ্ঞান বিভাগে ভর্তি চলছে', W / 2, 98, W - 64);

  // Green pill + bullet features
  ctx.fillStyle = '#15803d';
  ctx.fillRect(46, 134, 210, 42);
  ctx.fillStyle = '#fef08a';
  ctx.font = '800 22px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('বিশেষ সুযোগ - সুবিধা', 151, 155);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 20px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('১. গোল্ডেন A+ উত্তীর্ণ ছাত্রীদের জন্য বিনাবেতনে ও A+ উত্তীর্ণদের অর্ধ বেতনে অধ্যয়নের সুবিধা।', 274, 146, W - 300);
  ctx.fillText('২. গরীব ও মেধাবী ছাত্রীদের বিনাবেতনে অধ্যয়ন  |  ৩. নিরাপদ আবাসিক সুবিধা রয়েছে।', 274, 176, W - 300);

  // Iconic bold purple institution strip at bottom (`step_6_shot_1.png`)
  ctx.fillStyle = '#6b21a8';
  ctx.fillRect(24, 206, W - 48, 72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা', W / 2, 232, W - 80);
  ctx.fillStyle = '#f3e8ff';
  ctx.font = '700 21px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('(খান-এ-সবুর মহিলা ফাজিল মডেল মাদ্রাসা)', W / 2, 264, W - 80);

  // Yellow bottom contact band
  ctx.fillStyle = '#fde047';
  ctx.fillRect(24, 280, W - 48, 30);
  ctx.fillStyle = '#7f1d1d';
  ctx.font = '800 20px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText('২০, সাউথ সেন্ট্রাল রোড, খুলনা।  ·  মডেল মাদ্রাসা প্রকল্প  ·  খুলনা সদর', W / 2, 295, W - 70);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Painted Bengali Calligraphy Quote on the Ochre-Yellow East Boundary Wall (`step_8_shot_2.png`)
 */
function makeWallQuoteTex(line1, line2, bgHex = '#d5b55d', fgHex = '#3b6a64') {
  const W = 1024;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, W, H);

  // Slight weathering noise
  const rnd = seededRandom(99412);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(110,92,46,${0.03 + rnd() * 0.06})`;
    ctx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 5);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fgHex;
  ctx.font = '700 40px "Noto Sans Bengali", "Nirmala UI", serif';
  ctx.fillText(line1, W / 2, 94, W - 70);
  ctx.fillText(line2, W / 2, 162, W - 70);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generic crisp Bengali sign texture for building fascias, portico, Masjid-e-Tayyeba & classrooms
 */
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

/**
 * Creates a true curved segmental-arch spandrel geometry (flat top, flat sides, curved arch cutout below)
 * matching the iconic 5-story cream academic building (`step_26_shot_1.png`, `step_30_shot_3.png`)!
 */
function makeSegmentalArchSpandrelGeo(spanW, totalH, archRise, depth) {
  const hw = spanW * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, totalH);
  shape.lineTo(hw, totalH);
  shape.lineTo(hw, 0);
  // Smooth quadratic segmental arch curve across bottom opening
  const segs = 14;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const x = hw - t * spanW;
    const u = (t - 0.5) * 2.0; // -1 .. +1
    const y = archRise * (1.0 - u * u);
    shape.lineTo(x, y);
  }
  shape.lineTo(-hw, totalH);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 12 });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

/**
 * Classroom Green Chalkboard Texture (Arabic + Bengali lesson)
 */
function makeChalkboardTex(titleText, subText) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b4332';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 242);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.textAlign = 'center';
  ctx.font = '700 32px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', 256, 58);
  ctx.font = '700 26px "Noto Sans Bengali", "Nirmala UI", sans-serif';
  ctx.fillText(titleText, 256, 124, 460);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.font = '600 21px "Noto Sans Bengali", "Segoe UI", sans-serif';
  ctx.fillText(subText, 256, 178, 460);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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
  root.add(roadStatic, exteriorStatic, dynamicG, blueIntG, acadIntG);

  const texLoader = new THREE.TextureLoader();
  const pbrMats = [];
  const allMats = [];
  const nightGlowMats = [];
  const envReflectMats = [];
  const spinFans = [];
  const localWalls = []; // { x0, x1, z0, z1, y0, y1, vehOnly? }
  const seats = [];      // { lx, ly, lz, yaw, label }

  const addLocalCollider = (x0, x1, z0, z1, y0 = 0, y1 = 18.5) => {
    localWalls.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0, y1 });
  };

  // ============================================================================
  // 1) AUTHENTIC 2K PHOTOGRAPHED KHULNA PBR MATERIALS (SEAMLESS WEATHERED PLASTER!)
  // ============================================================================
  const ceruleanBlueMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0x3c89cc, roughness: 0.78, repX: 2, repY: 2, normalStrength: 0.85, weather: true, pbrMats, allMats,
  });
  const coralRedTrimMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xcc5c62, roughness: 0.76, repX: 1, repY: 2, normalStrength: 0.80, weather: true, pbrMats, allMats,
  });
  const blueColWhiteMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xf1f3f5, roughness: 0.78, repX: 1, repY: 2, normalStrength: 0.75, weather: true, pbrMats, allMats,
  });
  const navySkirtMat = new THREE.MeshStandardMaterial({ color: 0x1b2260, roughness: 0.72, metalness: 0.05 });
  allMats.push(navySkirtMat);

  const acadCreamMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xf2eee4, roughness: 0.78, repX: 2, repY: 2, normalStrength: 0.78, weather: true, pbrMats, allMats,
  });
  const acadMaroonMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0x9f3a37, roughness: 0.76, repX: 1, repY: 2, normalStrength: 0.85, weather: true, pbrMats, allMats,
  });
  const acadRailGreyMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xbcc3cb, roughness: 0.82, repX: 2, repY: 1, normalStrength: 0.75, weather: true, pbrMats, allMats,
  });
  const stairBandGreyMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xaab2bc, roughness: 0.80, repX: 1, repY: 1, normalStrength: 0.75, weather: true, pbrMats, allMats,
  });
  const ochreWallMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xdab95d, roughness: 0.84, repX: 3, repY: 1, normalStrength: 0.95, weather: true, pbrMats, allMats,
  });
  const ochreInsetMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xcfaa4e, roughness: 0.86, repX: 2, repY: 1, normalStrength: 0.85, weather: true, pbrMats, allMats,
  });
  const courtyardConcreteMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_weathered_concrete.webp', {
    color: 0xbab4a9, roughness: 0.88, repX: 6, repY: 6, normalStrength: 0.85, rainWet: true, pbrMats, allMats,
  });
  const courtyardGrassMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_durba_grass.webp', {
    color: 0x5c8a42, roughness: 0.92, repX: 5, repY: 5, normalStrength: 0.55, terrain: true, pbrMats, allMats,
  });
  const interiorTileMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/cream_porcelain_marble.webp', {
    color: 0xe9e6dc, roughness: 0.42, repX: 6, repY: 6, normalStrength: 0.45, clearcoat: 0.25, pbrMats, allMats,
  });
  const teakWoodMat = createPhotoPBRMaterial(texLoader, './assets/castle_salam/textures/walnut_hardwood_planks.webp', {
    color: 0x7c4522, roughness: 0.56, repX: 2, repY: 2, normalStrength: 0.9, pbrMats, allMats,
  });
  const posterCollageMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_street_posters_collage.webp', {
    color: 0xffffff, roughness: 0.86, repX: 1, repY: 1, normalStrength: 0.4, pbrMats, allMats,
  });

  // Sidewalk red/grey tiles
  const sidewalkTex = makeRedGreySidewalkTex();
  sidewalkTex.repeat.set(16, 1);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex, roughness: 0.80, metalness: 0.04, envMapIntensity: 0.42,
  });
  attachDerivedPBRMaps(sidewalkMat, sidewalkTex, { normalStrength: 1.0, roughnessBase: 0.80, roughnessSpread: 0.2 });
  applyRainWetSurfaceShader(sidewalkMat);
  pbrMats.push(sidewalkMat);
  allMats.push(sidewalkMat);

  // Stacked-stone gate pillars
  const pillarTileTex = makeStackedStonePillarTex();
  pillarTileTex.repeat.set(1, 2.2);
  const pillarTileMat = new THREE.MeshPhysicalMaterial({
    map: pillarTileTex, roughness: 0.44, metalness: 0.08, clearcoat: 0.48, clearcoatRoughness: 0.18, envMapIntensity: 0.72,
  });
  attachDerivedPBRMaps(pillarTileMat, pillarTileTex, { normalStrength: 1.25, roughnessBase: 0.44, roughnessSpread: 0.24 });
  pbrMats.push(pillarTileMat);
  allMats.push(pillarTileMat);

  // Mirror-polished Stainless Steel for Main Gate & Accessible Ramp Handrail (`step_6_shot_1.png`, `step_26_shot_1.png`)
  const stainlessSteelMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8edf3,
    metalness: 0.95,
    roughness: 0.11,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.65,
  });
  envReflectMats.push(stainlessSteelMat);
  allMats.push(stainlessSteelMat);

  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x2c3440, metalness: 0.74, roughness: 0.38, envMapIntensity: 0.95 });
  const channelGateGreyMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.65, roughness: 0.42, envMapIntensity: 0.85 });
  const grilleWhiteMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.48, roughness: 0.44 });
  const copingDarkMat = new THREE.MeshStandardMaterial({ color: 0x3b3532, metalness: 0.35, roughness: 0.76 });
  const concreteCurbMat = new THREE.MeshStandardMaterial({ color: 0x9e988e, roughness: 0.90, metalness: 0.02 });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e3a52, roughness: 0.12, metalness: 0.32, clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.45,
  });
  const mosqueBlueGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563a8, roughness: 0.08, metalness: 0.45, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.75,
  });
  envReflectMats.push(windowGlassMat, mosqueBlueGlassMat, darkSteelMat, channelGateGreyMat);
  allMats.push(darkSteelMat, channelGateGreyMat, grilleWhiteMat, copingDarkMat, concreteCurbMat, windowGlassMat, mosqueBlueGlassMat);

  const warmLampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6, emissive: 0xffd788, emissiveIntensity: 0.45, roughness: 0.2,
  });
  const tubeLightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc, emissive: 0xeef6ff, emissiveIntensity: 0.65, roughness: 0.2,
  });
  nightGlowMats.push(warmLampGlowMat, tubeLightMat);
  allMats.push(warmLampGlowMat, tubeLightMat);

  // ============================================================================
  // 2) SOUTH CENTRAL ROAD SIDEWALK, DRIVEWAY APRON & COURTYARD GROUND
  // ============================================================================
  // Raised red/grey alternating tiled sidewalk along the entire 42m frontage (y = 0.14m)
  box(roadStatic, [16.2, 0.14, 1.88], [-10.4, 0.07, 0.86], sidewalkMat, { castShadow: false });
  box(roadStatic, [21.2, 0.14, 1.88], [12.9, 0.07, 0.86], sidewalkMat, { castShadow: false });
  // Concrete street curb face along road edge (`lz = +1.80`) with storm drain inlet notch (`step_8_shot_2.png`!)
  box(roadStatic, [16.2, 0.15, 0.14], [-10.4, 0.075, 1.82], concreteCurbMat, { castShadow: false });
  box(roadStatic, [21.2, 0.15, 0.14], [12.9, 0.075, 1.82], concreteCurbMat, { castShadow: false });
  box(roadStatic, [0.42, 0.10, 0.16], [9.4, 0.055, 1.83], copingDarkMat, { castShadow: false }); // storm drain mouth
  // Sloped concrete driveway ramp at Main Gate (`lx = -2.3 .. +2.3, lz = 0.0 .. +1.88`)
  const gateApron = box(roadStatic, [4.6, 0.10, 1.92], [0.0, 0.045, 0.92], courtyardConcreteMat, { castShadow: false });
  gateApron.rotation.x = 0.055;

  // Campus Courtyard Surface:
  // Concrete / packed earth entry forecourt & west colonnade walkway (`lx = -18.5 .. +5.5, lz = -33.2 .. +0.05`)
  box(roadStatic, [42.0, 0.08, 46.2], [2.5, 0.04, -23.0], courtyardConcreteMat, { castShadow: false });
  // Lush green Durba grass courtyard field across central & eastern campus (`lx = -3.8 .. +22.4, lz = -33.0 .. -6.5`) + neat low brick/concrete lawn edging!
  box(roadStatic, [26.2, 0.04, 26.5], [9.3, 0.09, -19.75], courtyardGrassMat, { castShadow: false });
  box(roadStatic, [26.44, 0.07, 0.16], [9.3, 0.095, -6.48], concreteCurbMat, { castShadow: false });
  box(roadStatic, [0.16, 0.07, 26.64], [-3.84, 0.095, -19.75], concreteCurbMat, { castShadow: false });

  // ============================================================================
  // 3) MAIN GATE, TILED PILLARS, OVERHEAD SIGNBOARD, BANNER & OCHRE WALLS
  // ============================================================================
  // Twin Stacked-Stone Ceramic Tiled Gate Pillars (`lx = ±2.44, lz = 0.0`, inner clear span = 4.20m)
  for (const px of [-2.44, 2.44]) {
    box(exteriorStatic, [0.68, 3.22, 0.68], [px, 1.61, 0.0], pillarTileMat);
    box(exteriorStatic, [0.78, 0.11, 0.78], [px, 3.275, 0.0], concreteCurbMat);
    // Weathered street posters pasted on lower street-facing front of gate pillars (`step_6_shot_1.png`)
    const pPoster = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.25), posterCollageMat);
    pPoster.position.set(px, 1.05, 0.348);
    exteriorStatic.add(pPoster);
    addLocalCollider(px - 0.36, px + 0.36, -0.36, 0.36, 0, 3.5);
  }
  // Small green-and-white mini-sign on right gate pillar (`মধু ঘর` from `step_6_shot_1.png`)
  const miniSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.34),
    new THREE.MeshBasicMaterial({
      map: makeSignTex({ title: 'মধু ঘর · খাঁটি মধু', subtitle: 'সাউথ সেন্ট্রাল রোড', bg: '#15803d', fg: '#ffffff', accent: '#fde047', width: 256, height: 128 }),
    }),
  );
  miniSign.position.set(2.44, 2.38, 0.352);
  dynamicG.add(miniSign);

  // Dark Steel Signboard Posts behind pillars (`lx = ±2.52, y = 0..4.75`)
  for (const sx of [-2.52, 2.52]) {
    cylinder(exteriorStatic, 0.055, 0.06, 4.78, [sx, 2.39, -0.18], darkSteelMat, 8);
  }
  // Overhead Navy-Blue Signboard (`খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · স্থাপিত : ১৯৮৬ খ্রিঃ · ২০, সাউথ সেন্ট্রাল রোড, খুলনা।`)
  const mainSignMat = new THREE.MeshStandardMaterial({ map: makeMainGateSignTex(), roughness: 0.42, metalness: 0.18 });
  allMats.push(mainSignMat);
  box(exteriorStatic, [6.95, 1.18, 0.10], [0.0, 4.22, -0.10], darkSteelMat);
  const mainSignFront = new THREE.Mesh(new THREE.PlaneGeometry(6.85, 1.12), mainSignMat);
  mainSignFront.position.set(0.0, 4.22, -0.044);
  dynamicG.add(mainSignFront);
  const mainSignBack = new THREE.Mesh(new THREE.PlaneGeometry(6.85, 1.12), mainSignMat);
  mainSignBack.position.set(0.0, 4.22, -0.156);
  mainSignBack.rotation.y = Math.PI;
  dynamicG.add(mainSignBack);

  // Hanging Purple & White Bengali Admission Banner (`step_6_shot_1.png`) — sized cleanly INSIDE the 4.20m pillar span & ABOVE the 2.46m gate!
  const bannerMat = new THREE.MeshStandardMaterial({
    map: makeAdmissionBannerTex(), roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide,
  });
  allMats.push(bannerMat);
  const bannerPivot = new THREE.Group();
  bannerPivot.position.set(0.0, 3.60, 0.06);
  dynamicG.add(bannerPivot);
  const bannerMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.06, 1.06), bannerMat);
  bannerMesh.position.set(0, -0.53, 0);
  bannerPivot.add(bannerMesh);

  // OPENABLE ([E]) Mirror-Finish 3D Stainless Steel Double-Leaf Gate (`lx = -2.08 .. +2.08, y = 0.08 .. 2.46`)
  const gateState = { open: false, angle: 0 };
  const buildStainlessGateLeaf = (hingeX, width, dirSign, hasWicket = false) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, 0.08, 0.0);
    dynamicG.add(pivot);
    const cx = dirSign * (width * 0.5);
    const H = 2.38;
    // Outer square stainless tubular frame
    box(pivot, [width, 0.075, 0.055], [cx, H - 0.038, 0], stainlessSteelMat);
    box(pivot, [width, 0.075, 0.055], [cx, 0.038, 0], stainlessSteelMat);
    box(pivot, [0.075, H, 0.055], [dirSign * 0.038, H * 0.5, 0], stainlessSteelMat);
    box(pivot, [0.075, H, 0.055], [dirSign * (width - 0.038), H * 0.5, 0], stainlessSteelMat);
    // Upper transom bar (`y = 2.02`) & lower kickplate bar (`y = 0.42`) + mid decorative bar (`y = 1.24`)
    box(pivot, [width, 0.055, 0.05], [cx, 2.02, 0], stainlessSteelMat);
    box(pivot, [width, 0.055, 0.05], [cx, 0.42, 0], stainlessSteelMat);
    box(pivot, [width - 0.14, 0.04, 0.04], [cx, 1.24, 0], stainlessSteelMat);
    // Sleek mirror stainless steel vertical accent strip along inner meeting stile (`20%` width so courtyard stays open & bright!)
    const sheetW = width * 0.20;
    const sheetX = dirSign * (width - sheetW * 0.5 - 0.07);
    box(pivot, [sheetW, 1.56, 0.022], [sheetX, 1.22, 0], stainlessSteelMat);
    // Upper & lower diamond-lattice diagonal crisscross rods
    const diagSteps = 8;
    for (let i = 0; i < diagSteps; i++) {
      const xA = dirSign * (0.09 + (i / diagSteps) * (width - 0.18));
      const xB = dirSign * (0.09 + ((i + 1) / diagSteps) * (width - 0.18));
      rodBetween(pivot, [xA, 2.04, 0], [xB, H - 0.05, 0], 0.0085, stainlessSteelMat, 5);
      rodBetween(pivot, [xB, 2.04, 0], [xA, H - 0.05, 0], 0.0085, stainlessSteelMat, 5);
      rodBetween(pivot, [xA, 0.06, 0], [xB, 0.40, 0], 0.0085, stainlessSteelMat, 5);
      rodBetween(pivot, [xB, 0.06, 0], [xA, 0.40, 0], 0.0085, stainlessSteelMat, 5);
    }
    // Arched inner rod section (`step_6_shot_1.png`: vertical stainless bars + chrome sphere studs + curved top arch!)
    const archStartX = dirSign * 0.14;
    const archSpan = width * 0.66;
    const archCenterX = archStartX + dirSign * (archSpan * 0.5);
    const barCount = 5;
    for (let b = 0; b < barCount; b++) {
      const u = (b + 0.5) / barCount;
      const bx = archStartX + dirSign * (u * archSpan);
      const archLift = Math.sin(u * Math.PI) * 0.24;
      const topY = 1.72 + archLift;
      cylinder(pivot, 0.011, 0.011, topY - 0.44, [bx, (topY + 0.44) * 0.5, 0], stainlessSteelMat, 6);
      // Decorative gleaming stainless sphere studs on upper & lower halves (`step_6_shot_1.png`)
      for (const sy of [0.84, 1.54]) {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), stainlessSteelMat);
        orb.position.set(bx, sy, 0);
        pivot.add(orb);
      }
    }
    // Curved arch tube crowning the vertical rods
    const archSegs = 8;
    for (let s = 0; s < archSegs; s++) {
      const u0 = s / archSegs;
      const u1 = (s + 1) / archSegs;
      const x0 = archStartX + dirSign * (u0 * archSpan);
      const x1 = archStartX + dirSign * (u1 * archSpan);
      const y0 = 1.72 + Math.sin(u0 * Math.PI) * 0.24;
      const y1 = 1.72 + Math.sin(u1 * Math.PI) * 0.24;
      rodBetween(pivot, [x0, y0, 0], [x1, y1, 0], 0.016, stainlessSteelMat, 6);
    }
    // Floral scroll medallions along mid-crossbar
    for (let f = 0; f < 4; f++) {
      const fx = archStartX + dirSign * (((f + 0.5) / 4) * archSpan);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.008, 6, 10), stainlessSteelMat);
      ring.position.set(fx, 1.31, 0);
      pivot.add(ring);
    }
    if (hasWicket) {
      // Inset pedestrian wicket handle & latch bolt (`step_6_shot_1.png`)
      box(pivot, [0.04, 0.14, 0.08], [archCenterX - dirSign * (archSpan * 0.42), 1.18, 0.02], stainlessSteelMat);
    }
    return pivot;
  };
  const gateLeafLeft = buildStainlessGateLeaf(-2.08, 2.04, 1, false);
  const gateLeafRight = buildStainlessGateLeaf(2.08, 2.04, -1, true);

  // Ochre-Yellow Paneled Boundary Walls (West & East along South Central Road + East Perimeter!)
  const addOchreWallRun = (x0, z0, x1, z1, height = 2.02, addPosts = true, quoteText = null) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz) - Math.PI * 0.5;
    const grp = new THREE.Group();
    grp.position.set((x0 + x1) * 0.5, 0, (z0 + z1) * 0.5);
    grp.rotation.y = yaw;
    exteriorStatic.add(grp);

    box(grp, [len, height, 0.24], [0, height * 0.5, 0], ochreWallMat);
    box(grp, [len + 0.06, 0.08, 0.32], [0, height + 0.04, 0], copingDarkMat); // dark corrugated coping cap
    if (addPosts) {
      const bayCount = Math.max(1, Math.round(len / 3.4));
      for (let i = 0; i <= bayCount; i++) {
        const px = -len * 0.5 + (i / bayCount) * len;
        box(grp, [0.30, height + 0.06, 0.30], [px, (height + 0.06) * 0.5, 0], ochreWallMat);
        if (i < bayCount) {
          const mx = -len * 0.5 + ((i + 0.5) / bayCount) * len;
          const panelW = (len / bayCount) - 0.54;
          if (panelW > 0.6) {
            box(grp, [panelW, height - 0.42, 0.27], [mx, height * 0.52, 0], ochreInsetMat);
          }
        }
      }
    }
    if (quoteText) {
      const qMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(len - 1.2, 7.6), 1.35),
        new THREE.MeshStandardMaterial({ map: makeWallQuoteTex(quoteText[0], quoteText[1]), roughness: 0.86 }),
      );
      qMesh.position.set(0, 0.96, 0.145);
      grp.add(qMesh);
    }
    // Register collider along the run
    if (Math.abs(dx) >= Math.abs(dz)) {
      addLocalCollider(x0, x1, Math.min(z0, z1) - 0.20, Math.max(z0, z1) + 0.20, 0, height + 0.3);
    } else {
      addLocalCollider(Math.min(x0, x1) - 0.20, Math.max(x0, x1) + 0.20, z0, z1, 0, height + 0.3);
    }
  };

  // West street wall (`lx = -18.5 .. -2.76`) + faded posters (`step_11_shot_1.png`)
  addOchreWallRun(-18.5, 0.0, -2.76, 0.0, 2.02, true);
  const westPoster = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.32), posterCollageMat);
  westPoster.position.set(-5.2, 1.04, 0.15);
  exteriorStatic.add(westPoster);

  // East street wall (`lx = +2.76 .. +23.2`) with exact faded Bengali Hadith calligraphy (`step_8_shot_2.png`)
  addOchreWallRun(2.76, 0.0, 23.2, 0.0, 2.02, true, [
    'যে ব্যক্তি জ্ঞান অর্জনের পথে চলতে থাকে,',
    'আল্লাহ তাআলা তার জন্য বেহেস্তের পথ সুগম করে দেন।',
  ]);
  // East campus boundary wall (`lx = +23.2, lz = 0.0 .. -45.2`) & West rear boundary wall (`lx = -18.5, lz = 0.0 .. -45.2`)
  addOchreWallRun(23.2, 0.0, 23.2, -45.2, 2.25, true);
  addOchreWallRun(-18.5, 0.0, -18.5, -45.2, 2.25, true);

  // Authentic Khulna Concrete Utility Pole with Yellow Tuition Board & Overhead Wires (`step_11_shot_1.png`)
  const poleX = -8.6;
  const poleZ = 1.48;
  cylinder(exteriorStatic, 0.11, 0.17, 9.2, [poleX, 4.6, poleZ], concreteCurbMat, 8);
  box(exteriorStatic, [0.14, 0.12, 1.85], [poleX, 8.55, poleZ], darkSteelMat);
  for (const dz of [-0.68, 0, 0.68]) {
    cylinder(exteriorStatic, 0.04, 0.05, 0.16, [poleX, 8.70, poleZ + dz], blueColWhiteMat, 6);
  }
  const poleSign = new THREE.Mesh(
    new THREE.PlaneGeometry(0.72, 1.15),
    new THREE.MeshBasicMaterial({
      map: makeSignTex({ title: 'ক্যাডেট কোচিং', subtitle: 'সাউথ সেন্ট্রাল রোড', bg: '#facc15', fg: '#991b1b', accent: '#1e3a8a', border: '#dc2626', width: 256, height: 384 }),
      side: THREE.DoubleSide,
    }),
  );
  poleSign.position.set(poleX, 3.85, poleZ + 0.18);
  dynamicG.add(poleSign);
  // Overhead black power wires spanning East-West along South Central Road
  for (const wy of [7.85, 8.22, 8.64]) {
    rodBetween(exteriorStatic, [-18.5, wy, poleZ + 0.35], [23.2, wy + 0.12, poleZ + 0.35], 0.015, darkSteelMat, 4);
    rodBetween(exteriorStatic, [-18.5, wy - 0.18, poleZ - 0.25], [23.2, wy - 0.08, poleZ - 0.25], 0.015, darkSteelMat, 4);
  }
  // Solar Campus Pole Lamp just inside East yellow wall (`step_8_shot_2.png`)
  cylinder(exteriorStatic, 0.045, 0.06, 4.4, [4.6, 2.2, -1.6], darkSteelMat, 6);
  box(exteriorStatic, [0.52, 0.04, 0.36], [4.6, 4.46, -1.6], darkSteelMat);
  box(dynamicG, [0.42, 0.05, 0.18], [4.6, 4.18, -1.36], warmLampGlowMat, { castShadow: false });

  // ============================================================================
  // 4) WEST 3-STORY CERULEAN-BLUE & CORAL-RED BUILDING (WALKABLE 3 FLOORS + ROOF!)
  //    `lx = -17.2 .. -6.2` (11.0m wide), `lz = -30.5 .. -3.2` (27.3m long)
  // ============================================================================
  const BLUE_X0 = -17.2;
  const BLUE_X1 = -6.2;
  const BLUE_VER_X = -8.4; // East open veranda runs lx = -8.4 .. -6.2 (2.2m wide!)
  const BLUE_Z0 = -30.5;
  const BLUE_Z1 = -3.2;
  const BLUE_FL_H = 3.50;
  const BLUE_FLOORS = [0.22, 3.72, 7.22, 10.72]; // GF, 2F, 3F, Rooftop
  const BLUE_BAYS = 7;
  const BLUE_BAY_LEN = (BLUE_Z1 - BLUE_Z0) / BLUE_BAYS;

  // Ground plinth
  box(exteriorStatic, [BLUE_X1 - BLUE_X0 + 0.24, 0.22, BLUE_Z1 - BLUE_Z0 + 0.24], [(BLUE_X0 + BLUE_X1) * 0.5, 0.11, (BLUE_Z0 + BLUE_Z1) * 0.5], concreteCurbMat);

  for (let f = 0; f < 3; f++) {
    const fy = BLUE_FLOORS[f];
    const nextY = BLUE_FLOORS[f + 1];
    const isGF = f === 0;

    // Floor slab (leaving stair cutout in north bay `lz = -30.3 .. -25.4, lx = -16.8 .. -12.6` on f >= 1)
    if (f === 0) {
      box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.18, BLUE_Z1 - BLUE_Z0], [(BLUE_X0 + BLUE_X1) * 0.5, fy - 0.09, (BLUE_Z0 + BLUE_Z1) * 0.5], interiorTileMat);
    } else {
      // Main slab south of stairwell (`lz = -25.4 .. -3.2`)
      box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.20, BLUE_Z1 - (-25.4)], [(BLUE_X0 + BLUE_X1) * 0.5, fy - 0.10, (BLUE_Z1 - 25.4) * 0.5], interiorTileMat);
      // East veranda + corridor beside stairwell (`lx = -12.6 .. -6.2, lz = -30.5 .. -25.4`)
      box(exteriorStatic, [BLUE_X1 - (-12.6), 0.20, 5.1], [(BLUE_X1 - 12.6) * 0.5, fy - 0.10, -27.95], interiorTileMat);
    }

    // Exterior horizontal coral-red fascia band wrapping East, South & West faces (`step_11_shot_1.png`, `step_26_shot_3.png`)
    box(exteriorStatic, [0.16, 0.24, BLUE_Z1 - BLUE_Z0 + 0.16], [BLUE_X1 + 0.04, nextY - 0.08, (BLUE_Z0 + BLUE_Z1) * 0.5], coralRedTrimMat);
    box(exteriorStatic, [BLUE_X1 - BLUE_X0 + 0.16, 0.24, 0.16], [(BLUE_X0 + BLUE_X1) * 0.5, nextY - 0.08, BLUE_Z1 + 0.04], coralRedTrimMat);
    box(exteriorStatic, [0.16, 0.24, BLUE_Z1 - BLUE_Z0 + 0.16], [BLUE_X0 - 0.04, nextY - 0.08, (BLUE_Z0 + BLUE_Z1) * 0.5], coralRedTrimMat);

    // West & North solid exterior walls (cerulean blue) + South street-facing recessed veranda bays (`step_11_shot_1.png`)
    box(exteriorStatic, [0.24, BLUE_FL_H, BLUE_Z1 - BLUE_Z0], [BLUE_X0 + 0.12, fy + BLUE_FL_H * 0.5, (BLUE_Z0 + BLUE_Z1) * 0.5], ceruleanBlueMat);
    box(exteriorStatic, [BLUE_X1 - BLUE_X0, BLUE_FL_H, 0.24], [(BLUE_X0 + BLUE_X1) * 0.5, fy + BLUE_FL_H * 0.5, BLUE_Z0 + 0.12], ceruleanBlueMat);

    // South street-facing facade (`lz = -3.2`): blue piers + coral-red pilaster strips + deeply recessed blue parapet/window openings (`step_11_shot_1.png`)
    for (let sx = 0; sx <= 3; sx++) {
      const px = BLUE_X0 + (sx / 3) * (BLUE_X1 - BLUE_X0);
      box(exteriorStatic, [0.46, BLUE_FL_H, 0.42], [px, fy + BLUE_FL_H * 0.5, BLUE_Z1 - 0.12], ceruleanBlueMat);
      box(exteriorStatic, [0.18, BLUE_FL_H, 0.08], [px, fy + BLUE_FL_H * 0.5, BLUE_Z1 + 0.11], coralRedTrimMat);
      if (sx < 3) {
        const mx = BLUE_X0 + ((sx + 0.5) / 3) * (BLUE_X1 - BLUE_X0);
        const bw = (BLUE_X1 - BLUE_X0) / 3 - 0.44;
        box(exteriorStatic, [bw, 1.02, 0.20], [mx, fy + 0.51, BLUE_Z1 - 0.08], ceruleanBlueMat); // recessed parapet
        box(exteriorStatic, [bw, 0.48, 0.20], [mx, nextY - 0.24, BLUE_Z1 - 0.08], ceruleanBlueMat); // header beam
        // Recessed glazed window inside south veranda
        box(exteriorStatic, [bw * 0.72, 1.42, 0.12], [mx, fy + 1.72, BLUE_Z1 - 0.75], windowGlassMat);
        box(exteriorStatic, [bw * 0.76, 0.08, 0.16], [mx, fy + 1.00, BLUE_Z1 - 0.75], darkSteelMat);
      }
    }

    // East courtyard colonnade (`lx = BLUE_X1 = -6.2`): exact match to `step_26_shot_3.png`!
    for (let b = 0; b <= BLUE_BAYS; b++) {
      const pz = BLUE_Z0 + b * BLUE_BAY_LEN;
      if (isGF) {
        // Ground floor: crisp light-grey/white square columns with deep royal-navy base skirting (`step_26_shot_3.png`)!
        box(exteriorStatic, [0.42, BLUE_FL_H - 0.58, 0.42], [BLUE_X1 - 0.21, fy + 0.58 + (BLUE_FL_H - 0.58) * 0.5, pz], blueColWhiteMat);
        box(exteriorStatic, [0.45, 0.58, 0.45], [BLUE_X1 - 0.21, fy + 0.29, pz], navySkirtMat);
      } else {
        // Floors 2 & 3: Cerulean-blue columns with coral-red front trim strips & solid blue corridor parapet (`step_26_shot_3.png`)!
        box(exteriorStatic, [0.42, BLUE_FL_H, 0.42], [BLUE_X1 - 0.21, fy + BLUE_FL_H * 0.5, pz], ceruleanBlueMat);
        box(exteriorStatic, [0.08, BLUE_FL_H, 0.20], [BLUE_X1 + 0.03, fy + BLUE_FL_H * 0.5, pz], coralRedTrimMat);
      }
      if (b < BLUE_BAYS) {
        const mz = pz + BLUE_BAY_LEN * 0.5;
        const span = BLUE_BAY_LEN - 0.40;
        if (!isGF) {
          // Solid blue corridor veranda wall (`y = fy .. fy + 1.06`) + top beam
          box(exteriorStatic, [0.18, 1.06, span], [BLUE_X1 - 0.14, fy + 0.53, mz], ceruleanBlueMat);
          box(exteriorStatic, [0.24, 0.08, span], [BLUE_X1 - 0.14, fy + 1.08, mz], coralRedTrimMat);
        }
        box(exteriorStatic, [0.34, 0.34, span], [BLUE_X1 - 0.18, nextY - 0.17, mz], ceruleanBlueMat);

        // Inner classroom wall along veranda (`lx = BLUE_VER_X = -8.4`) with real open doorway on bays 1, 3, 5 & barred windows!
        const hasDoor = b === 1 || b === 3 || b === 5;
        if (hasDoor) {
          // Wall left & right of open 1.25m classroom doorway + transom above
          const sideW = (span - 1.25) * 0.5;
          box(exteriorStatic, [0.20, BLUE_FL_H, sideW], [BLUE_VER_X, fy + BLUE_FL_H * 0.5, mz - 0.625 - sideW * 0.5], blueColWhiteMat);
          box(exteriorStatic, [0.20, BLUE_FL_H, sideW], [BLUE_VER_X, fy + BLUE_FL_H * 0.5, mz + 0.625 + sideW * 0.5], blueColWhiteMat);
          box(exteriorStatic, [0.20, BLUE_FL_H - 2.18, 1.25], [BLUE_VER_X, fy + 2.18 + (BLUE_FL_H - 2.18) * 0.5, mz], blueColWhiteMat);
          // Open teakwood door leaf swung inward
          box(blueIntG, [0.06, 2.12, 1.08], [BLUE_VER_X - 0.56, fy + 1.06, mz - 0.58], teakWoodMat);
        } else {
          // Classroom window bay (sill + barred glazed window + upper lintel)
          box(exteriorStatic, [0.20, 1.05, span], [BLUE_VER_X, fy + 0.525, mz], blueColWhiteMat);
          box(exteriorStatic, [0.20, BLUE_FL_H - 2.35, span], [BLUE_VER_X, fy + 2.35 + (BLUE_FL_H - 2.35) * 0.5, mz], blueColWhiteMat);
          box(exteriorStatic, [0.08, 1.30, span - 0.4], [BLUE_VER_X, fy + 1.70, mz], windowGlassMat);
          for (let g = 0; g < 3; g++) {
            box(exteriorStatic, [0.12, 0.025, span - 0.4], [BLUE_VER_X + 0.04, fy + 1.28 + g * 0.38, mz], darkSteelMat);
          }
        }
      }
    }

    // Courtyard bracket wall lamp on 2F east face (`step_26_shot_3.png`)
    if (f === 1) {
      for (const lzLamp of [-10.5, -22.5]) {
        rodBetween(exteriorStatic, [BLUE_X1, fy + 1.28, lzLamp], [BLUE_X1 + 0.72, fy + 1.48, lzLamp], 0.025, darkSteelMat, 5);
        box(dynamicG, [0.34, 0.06, 0.16], [BLUE_X1 + 0.76, fy + 1.44, lzLamp], warmLampGlowMat, { castShadow: false });
      }
    }

    // Concrete U-Staircase inside North end (`lx = -16.8 .. -12.6, lz = -30.2 .. -25.6`) ascending GF->2F->3F->Roof
    const stepsPerFlight = 10;
    const midY = fy + BLUE_FL_H * 0.5;
    // Flight 1 (West leg: z = -25.8 -> -29.0, y = fy -> midY)
    for (let s = 0; s < stepsPerFlight; s++) {
      const sy = fy + ((s + 0.5) / stepsPerFlight) * (BLUE_FL_H * 0.5);
      const sz = -25.8 - (s / stepsPerFlight) * 3.1;
      box(blueIntG, [1.85, 0.16, 0.34], [-15.8, sy, sz], concreteCurbMat);
    }
    // Mid-landing (`z = -30.1 .. -28.9`)
    box(blueIntG, [4.1, 0.18, 1.25], [-14.7, midY - 0.09, -29.55], concreteCurbMat);
    // Flight 2 (East leg: z = -28.9 -> -25.8, y = midY -> nextY)
    for (let s = 0; s < stepsPerFlight; s++) {
      const sy = midY + ((s + 0.5) / stepsPerFlight) * (BLUE_FL_H * 0.5);
      const sz = -28.9 + (s / stepsPerFlight) * 3.1;
      box(blueIntG, [1.85, 0.16, 0.34], [-13.6, sy, sz], concreteCurbMat);
    }

    // Furnished Classrooms & Principal Office inside Blue Building (`blueIntG` — distance-culled!)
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
      // Tube light & spinning ceiling fan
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
        // Principal/Teachers Teak Desk, Chair & Wooden Almirah
        box(blueIntG, [1.55, 0.78, 0.85], [-13.6, fy + 0.39, rm.zc], teakWoodMat);
        box(blueIntG, [0.54, 0.46, 0.52], [-14.7, fy + 0.23, rm.zc], teakWoodMat);
        box(blueIntG, [0.54, 0.56, 0.08], [-14.94, fy + 0.68, rm.zc], teakWoodMat);
        box(blueIntG, [0.58, 2.05, 1.45], [-16.6, fy + 1.025, rm.zc - 1.6], teakWoodMat);
        seats.push({ lx: -14.7, ly: fy + 0.46, lz: rm.zc, yaw: Math.PI * 0.5, label: rm.title });
      } else {
        // Green Chalkboard on north partition + Teacher Podium + 3 rows of wooden student benches
        const cb = new THREE.Mesh(
          new THREE.PlaneGeometry(2.6, 1.25),
          new THREE.MeshStandardMaterial({ map: makeChalkboardTex(rm.title, rm.sub), roughness: 0.75 }),
        );
        cb.position.set(-12.6, fy + 1.65, rm.zc - 2.6);
        blueIntG.add(cb);
        box(blueIntG, [0.95, 0.86, 0.62], [-12.6, fy + 0.43, rm.zc - 1.6], teakWoodMat);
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

  // Rooftop Slab + Iconic Notched/Crenellated Blue Parapet Wall (`step_11_shot_1.png`, `step_26_shot_3.png`) + Stair Mumty
  const blueRoofY = BLUE_FLOORS[3];
  box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.22, BLUE_Z1 - BLUE_Z0], [(BLUE_X0 + BLUE_X1) * 0.5, blueRoofY - 0.11, (BLUE_Z0 + BLUE_Z1) * 0.5], courtyardConcreteMat);
  // Continuous lower parapet (0.72m) + notched battlements along East & South rims
  box(exteriorStatic, [0.18, 0.76, BLUE_Z1 - BLUE_Z0], [BLUE_X1 - 0.09, blueRoofY + 0.38, (BLUE_Z0 + BLUE_Z1) * 0.5], ceruleanBlueMat);
  box(exteriorStatic, [0.18, 0.76, BLUE_Z1 - BLUE_Z0], [BLUE_X0 + 0.09, blueRoofY + 0.38, (BLUE_Z0 + BLUE_Z1) * 0.5], ceruleanBlueMat);
  box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.76, 0.18], [(BLUE_X0 + BLUE_X1) * 0.5, blueRoofY + 0.38, BLUE_Z1 - 0.09], ceruleanBlueMat);
  box(exteriorStatic, [BLUE_X1 - BLUE_X0, 0.76, 0.18], [(BLUE_X0 + BLUE_X1) * 0.5, blueRoofY + 0.38, BLUE_Z0 + 0.09], ceruleanBlueMat);
  for (let b = 0; b < BLUE_BAYS; b++) {
    const mz = BLUE_Z0 + (b + 0.5) * BLUE_BAY_LEN;
    box(exteriorStatic, [0.22, 0.44, BLUE_BAY_LEN * 0.52], [BLUE_X1 - 0.10, blueRoofY + 0.94, mz], ceruleanBlueMat);
  }
  // Staircase rooftop mumty room (`lx = -17.1 .. -12.4, lz = -30.4 .. -25.4`) + black water tank
  box(exteriorStatic, [4.6, 2.55, 4.9], [-14.8, blueRoofY + 1.275, -27.9], ceruleanBlueMat);
  box(exteriorStatic, [4.9, 0.18, 5.2], [-14.8, blueRoofY + 2.64, -27.9], coralRedTrimMat);
  cylinder(exteriorStatic, 0.68, 0.68, 1.32, [-14.8, blueRoofY + 3.40, -28.2], darkSteelMat, 12);

  // South 2F Bengali Frieze Signboard on Blue Building (`step_11_shot_1.png`)
  const blueFrieze = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 0.62),
    new THREE.MeshBasicMaterial({
      map: makeSignTex({ title: 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা · প্রশাসনিক ও একাডেমিক ভবন', bg: '#2c6da8', fg: '#ffffff', border: null, width: 1024, height: 112 }),
    }),
  );
  blueFrieze.position.set(-11.7, BLUE_FLOORS[1] + 0.52, BLUE_Z1 + 0.05);
  dynamicG.add(blueFrieze);

  // Colliders for 3-Story Blue Building outer walls (leaving East colonnade open on GF & classroom doorways walkable!)
  addLocalCollider(BLUE_X0, BLUE_X0 + 0.28, BLUE_Z0, BLUE_Z1, 0, blueRoofY + 1.2);
  addLocalCollider(BLUE_X0, BLUE_X1, BLUE_Z0, BLUE_Z0 + 0.28, 0, blueRoofY + 1.2);
  addLocalCollider(BLUE_X0, BLUE_X1, BLUE_Z1 - 0.28, BLUE_Z1, 0, blueRoofY + 1.2);

  // ============================================================================
  // 5) NORTH REAR 5-STORY CREAM & MAROON-TERRACOTTA ACADEMIC BUILDING
  //    `lx = -17.4 .. +21.6` (39.0m wide), `lz = -45.2 .. -33.2` (12.0m deep)
  //    Verified 1:1 from `step_26_shot_1.png` & `step_30_shot_3.png`!
  // ============================================================================
  const ACAD_X0 = -17.4;
  const ACAD_STAIR_X1 = -12.4; // Far-left 5m solid stair tower with grey horizontal bands & louver slots!
  const ACAD_X1 = 21.6;
  const ACAD_Z0 = -45.2;
  const ACAD_Z1 = -33.2;       // South arched veranda front line
  const ACAD_VER_Z = -35.6;    // Recessed classroom corridor wall (`2.4m` wide arched veranda!)
  const ACAD_FL_H = 3.50;
  const ACAD_FLOORS = [0.54, 4.04, 7.54, 11.04, 14.54, 18.04]; // GF (raised plinth), 2F, 3F, 4F, 5F, Roof
  const ACAD_BAYS = 7;
  const ACAD_BAY_W = (ACAD_X1 - ACAD_STAIR_X1) / ACAD_BAYS; // 34.0 / 7 = 4.857m per wide arched bay!

  // Deep Maroon Raised Plinth Foundation (`y = 0..0.50m`, cleanly below GF tile slab top `0.54m` for zero z-fighting!)
  box(exteriorStatic, [ACAD_X1 - ACAD_X0 + 0.30, 0.50, ACAD_Z1 - ACAD_Z0 + 0.30], [(ACAD_X0 + ACAD_X1) * 0.5, 0.25, (ACAD_Z0 + ACAD_Z1) * 0.5], acadMaroonMat);

  // Maroon-Walled Accessible Concrete Ramp + Mirror Stainless Handrail (`lx = -2.0 .. +14.6, lz = -33.0 .. -31.8`, `step_26_shot_1.png`!)
  {
    const rampLen = 16.4;
    const rampSteps = 10;
    for (let rs = 0; rs < rampSteps; rs++) {
      const t = (rs + 0.5) / rampSteps;
      const rx = -1.8 + t * rampLen;
      const ry = 0.08 + t * 0.48;
      box(exteriorStatic, [rampLen / rampSteps + 0.06, ry, 1.38], [rx, ry * 0.5, -32.45], courtyardConcreteMat);
      box(exteriorStatic, [rampLen / rampSteps + 0.06, ry + 0.42, 0.18], [rx, (ry + 0.42) * 0.5, -31.72], acadMaroonMat);
    }
    // Gleaming stainless steel handrail running up the ramp (`step_26_shot_1.png`)
    rodBetween(exteriorStatic, [-1.8, 0.96, -31.92], [14.6, 1.44, -31.92], 0.022, stainlessSteelMat, 8);
    rodBetween(exteriorStatic, [-1.8, 0.68, -31.92], [14.6, 1.16, -31.92], 0.014, stainlessSteelMat, 6);
    for (let rp = 0; rp <= 6; rp++) {
      const t = rp / 6;
      const rx = -1.8 + t * rampLen;
      const baseY = 0.08 + t * 0.48;
      cylinder(exteriorStatic, 0.018, 0.018, 0.92, [rx, baseY + 0.46, -31.92], stainlessSteelMat, 6);
    }
  }

  // Reusable Extruded Segmental Arch Spandrel Geometry (for all 7 bays × 5 floors!)
  const archSpanW = ACAD_BAY_W - 0.34;
  const archGeo = makeSegmentalArchSpandrelGeo(archSpanW, 0.88, 0.58, 0.24);

  // Far-Left Solid Stairwell Tower (`lx = -17.4 .. -12.4`, `step_26_shot_1.png`: cream + slate-grey bands + vertical louver vents + red hipped cap!)
  {
    const stW = ACAD_STAIR_X1 - ACAD_X0;
    const stCX = (ACAD_X0 + ACAD_STAIR_X1) * 0.5;
    const stCZ = (ACAD_Z0 + ACAD_Z1) * 0.5;
    const stH = ACAD_FLOORS[5] - ACAD_FLOORS[0];
    // West & North exterior walls of stair tower
    box(exteriorStatic, [0.24, stH, ACAD_Z1 - ACAD_Z0], [ACAD_X0 + 0.12, ACAD_FLOORS[0] + stH * 0.5, stCZ], acadCreamMat);
    box(exteriorStatic, [stW, stH, 0.24], [stCX, ACAD_FLOORS[0] + stH * 0.5, ACAD_Z0 + 0.12], acadCreamMat);
    // South facade of stair tower: alternating cream & slate-grey horizontal floor bands + vertical white ventilation louver slots!
    for (let f = 0; f < 5; f++) {
      const fy = ACAD_FLOORS[f];
      box(exteriorStatic, [stW, 1.75, 0.24], [stCX, fy + 0.875, ACAD_Z1 - 0.12], stairBandGreyMat);
      box(exteriorStatic, [stW, 1.75, 0.24], [stCX, fy + 2.625, ACAD_Z1 - 0.12], acadCreamMat);
      // 4 crisp vertical recessed stair ventilation louver fins (`step_26_shot_1.png`)
      for (let lv = 0; lv < 4; lv++) {
        const lvx = ACAD_STAIR_X1 - 1.55 + lv * 0.32;
        box(exteriorStatic, [0.14, 2.75, 0.28], [lvx, fy + 1.75, ACAD_Z1 - 0.10], windowGlassMat);
      }
      // Internal 5-floor concrete U-staircase inside West Stairwell Tower (100% WALKABLE GF -> 5F -> Roof!)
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
    }
    // Red-trimmed pitched hipped stair-headroom roof cap rising above 5F (`step_26_shot_1.png`)
    const capY = ACAD_FLOORS[5];
    box(exteriorStatic, [stW, 2.35, 6.4], [stCX, capY + 1.175, -39.2], acadCreamMat);
    const hipRoof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.45, 4), acadMaroonMat);
    hipRoof.position.set(stCX, capY + 3.05, -39.2);
    hipRoof.rotation.y = Math.PI * 0.25;
    hipRoof.scale.set(0.88, 1.0, 1.15);
    exteriorStatic.add(hipRoof);
  }

  // 8 Continuous Vertical Brick-Red / Maroon Structural Pilasters (`step_26_shot_1.png`)
  const fullAcadH = ACAD_FLOORS[5] - ACAD_FLOORS[0] + 0.92;
  for (let p = 0; p <= ACAD_BAYS; p++) {
    const px = ACAD_STAIR_X1 + p * ACAD_BAY_W;
    box(exteriorStatic, [0.36, fullAcadH, 0.44], [px, ACAD_FLOORS[0] + fullAcadH * 0.5, ACAD_Z1 - 0.06], acadMaroonMat);
  }
  // Brick-red continuous roof cornice & parapet band
  box(exteriorStatic, [ACAD_X1 - ACAD_X0 + 0.52, 0.36, ACAD_Z1 - ACAD_Z0 + 0.52], [(ACAD_X0 + ACAD_X1) * 0.5, ACAD_FLOORS[5] + 0.88, (ACAD_Z0 + ACAD_Z1) * 0.5], acadMaroonMat);

  // Build All 5 Floors of the 7 Segmental-Arched Bays + Recessed Veranda + Classrooms!
  for (let f = 0; f < 5; f++) {
    const fy = ACAD_FLOORS[f];
    const nextY = ACAD_FLOORS[f + 1];
    const isGF = f === 0;

    // Floor slab (`lx = ACAD_STAIR_X1 .. ACAD_X1`)
    box(exteriorStatic, [ACAD_X1 - ACAD_STAIR_X1, 0.22, ACAD_Z1 - ACAD_Z0], [(ACAD_STAIR_X1 + ACAD_X1) * 0.5, fy - 0.11, (ACAD_Z0 + ACAD_Z1) * 0.5], interiorTileMat);
    // North & East solid exterior walls (cream plaster)
    box(exteriorStatic, [ACAD_X1 - ACAD_STAIR_X1, ACAD_FL_H, 0.24], [(ACAD_STAIR_X1 + ACAD_X1) * 0.5, fy + ACAD_FL_H * 0.5, ACAD_Z0 + 0.12], acadCreamMat);
    box(exteriorStatic, [0.24, ACAD_FL_H, ACAD_Z1 - ACAD_Z0], [ACAD_X1 - 0.12, fy + ACAD_FL_H * 0.5, (ACAD_Z0 + ACAD_Z1) * 0.5], acadCreamMat);

    for (let b = 0; b < ACAD_BAYS; b++) {
      const bx = ACAD_STAIR_X1 + (b + 0.5) * ACAD_BAY_W;
      // Extruded Cream Segmental Arch Spandrel at top of every veranda bay!
      const archMesh = new THREE.Mesh(archGeo, acadCreamMat);
      archMesh.position.set(bx, nextY - 0.88, ACAD_Z1 - 0.10);
      archMesh.castShadow = true;
      archMesh.receiveShadow = true;
      exteriorStatic.add(archMesh);

      if (isGF) {
        // Ground Floor: White/silver security grid grilles enclosing bays 0..5 (leaving bay 6 open into SE Gabled Portico!)
        if (b < 6) {
          for (let gv = -3; gv <= 3; gv++) {
            box(exteriorStatic, [0.025, 2.75, 0.025], [bx + gv * 0.58, fy + 1.38, ACAD_Z1 - 0.12], grilleWhiteMat, { castShadow: false });
          }
          for (let gh = 0; gh < 6; gh++) {
            box(exteriorStatic, [archSpanW - 0.06, 0.025, 0.025], [bx, fy + 0.36 + gh * 0.44, ACAD_Z1 - 0.12], grilleWhiteMat, { castShadow: false });
          }
        }
      } else {
        // Floors 2–5: Signature Light-Grey Concrete & Horizontal Metal-Bar Balustrades (`step_26_shot_1.png`, `step_30_shot_3.png`)!
        // Lower solid curb + center solid grey concrete panel + left/right open horizontal-bar railing windows
        box(exteriorStatic, [archSpanW, 0.22, 0.16], [bx, fy + 0.11, ACAD_Z1 - 0.10], acadRailGreyMat);
        box(exteriorStatic, [archSpanW, 0.12, 0.18], [bx, fy + 1.02, ACAD_Z1 - 0.10], acadRailGreyMat);
        box(exteriorStatic, [archSpanW * 0.46, 0.78, 0.16], [bx, fy + 0.60, ACAD_Z1 - 0.10], acadRailGreyMat);
        for (const sideS of [-1, 1]) {
          const rx = bx + sideS * (archSpanW * 0.36);
          const rw = archSpanW * 0.24;
          for (let bar = 0; bar < 3; bar++) {
            box(exteriorStatic, [rw, 0.028, 0.032], [rx, fy + 0.36 + bar * 0.22, ACAD_Z1 - 0.10], darkSteelMat, { castShadow: false });
          }
        }
      }

      // Recessed Veranda Back Wall (`lz = ACAD_VER_Z = -35.6`):
      // Alternating Varnished Teak Double Doors with Top Grilles & Dark-Framed Barred Classroom Windows (`step_26_shot_1.png`)!
      const isDoorBay = b % 2 === 1;
      if (isDoorBay) {
        const doorW = 1.48;
        const sideW = (ACAD_BAY_W - doorW) * 0.5;
        box(exteriorStatic, [sideW, ACAD_FL_H, 0.22], [bx - doorW * 0.5 - sideW * 0.5, fy + ACAD_FL_H * 0.5, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [sideW, ACAD_FL_H, 0.22], [bx + doorW * 0.5 + sideW * 0.5, fy + ACAD_FL_H * 0.5, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [doorW, ACAD_FL_H - 2.35, 0.22], [bx, fy + 2.35 + (ACAD_FL_H - 2.35) * 0.5, ACAD_VER_Z], acadCreamMat);
        // Teak wooden double doors (one leaf open inward so player can walk into classrooms!)
        box(acadIntG, [0.72, 2.25, 0.06], [bx - 0.36, fy + 1.125, ACAD_VER_Z - 0.02], teakWoodMat);
        box(acadIntG, [0.06, 2.25, 0.72], [bx + 0.72, fy + 1.125, ACAD_VER_Z - 0.42], teakWoodMat);
      } else {
        // Barred glazed classroom window bay
        box(exteriorStatic, [ACAD_BAY_W, 1.04, 0.22], [bx, fy + 0.52, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [ACAD_BAY_W, ACAD_FL_H - 2.38, 0.22], [bx, fy + 2.38 + (ACAD_FL_H - 2.38) * 0.5, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [1.05, 1.34, 0.22], [bx - ACAD_BAY_W * 0.5 + 0.52, fy + 1.71, ACAD_VER_Z], acadCreamMat);
        box(exteriorStatic, [1.05, 1.34, 0.22], [bx + ACAD_BAY_W * 0.5 - 0.52, fy + 1.71, ACAD_VER_Z], acadCreamMat);
        const winW = ACAD_BAY_W - 2.10;
        box(exteriorStatic, [winW, 1.32, 0.08], [bx, fy + 1.71, ACAD_VER_Z], windowGlassMat);
        box(exteriorStatic, [0.07, 1.34, 0.14], [bx, fy + 1.71, ACAD_VER_Z], darkSteelMat);
        for (let g = 0; g < 4; g++) {
          box(exteriorStatic, [winW, 0.024, 0.024], [bx, fy + 1.24 + g * 0.30, ACAD_VER_Z + 0.06], darkSteelMat, { castShadow: false });
        }
      }

      // Veranda ceiling tube light on alternate bays
      if (b % 2 === 0) {
        box(acadIntG, [1.28, 0.045, 0.08], [bx, nextY - 0.20, -34.4], tubeLightMat, { castShadow: false });
      }
    }

    // Furnished Academic Classrooms inside 5-Story Building (floors 0..3, distance-culled in `acadIntG`)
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
          new THREE.PlaneGeometry(3.2, 1.35),
          new THREE.MeshStandardMaterial({ map: makeChalkboardTex(hallTitles[f][hIdx], 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা'), roughness: 0.76 }),
        );
        cb.position.set(cx, fy + 1.72, ACAD_Z0 + 0.30);
        acadIntG.add(cb);
        box(acadIntG, [1.2, 0.88, 0.65], [cx, fy + 0.44, -43.5], teakWoodMat);
        for (let r = 0; r < 3; r++) {
          for (const dx of [-3.4, 0.0, 3.4]) {
            box(acadIntG, [2.4, 0.74, 0.46], [cx + dx, fy + 0.37, -41.2 + r * 1.45], teakWoodMat);
            box(acadIntG, [2.4, 0.44, 0.30], [cx + dx, fy + 0.22, -40.76 + r * 1.45], teakWoodMat);
          }
        }
        // 2 Spinning ceiling fans per classroom hall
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
      }
    }
  }

  // Exact 2F Facade Bengali Name Lettering across central bays (`step_30_shot_3.png`: "বঙ্গমাতা বেগম | ফজিলাতুন নেছা মুজিব | একাডেমিক ভবন")
  const acadFacadeLabels = [
    { bay: 1, text: 'বঙ্গমাতা বেগম' },
    { bay: 2, text: 'ফজিলাতুন নেছা মুজিব' },
    { bay: 3, text: 'একাডেমিক ভবন' },
  ];
  for (const fl of acadFacadeLabels) {
    const lxB = ACAD_STAIR_X1 + (fl.bay + 0.5) * ACAD_BAY_W;
    const lblMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ACAD_BAY_W - 0.55, 0.54),
      new THREE.MeshBasicMaterial({
        map: makeSignTex({ title: fl.text, bg: '#ebe7de', fg: '#1e293b', border: null, width: 512, height: 96 }),
      }),
    );
    lblMesh.position.set(lxB, ACAD_FLOORS[2] - 0.30, ACAD_Z1 + 0.04);
    dynamicG.add(lblMesh);
  }

  // 5-Story Rooftop Slab & Perimeter Parapet
  const acadRoofY = ACAD_FLOORS[5];
  box(exteriorStatic, [ACAD_X1 - ACAD_X0, 0.24, ACAD_Z1 - ACAD_Z0], [(ACAD_X0 + ACAD_X1) * 0.5, acadRoofY - 0.12, (ACAD_Z0 + ACAD_Z1) * 0.5], courtyardConcreteMat);
  box(exteriorStatic, [ACAD_X1 - ACAD_X0, 0.85, 0.22], [(ACAD_X0 + ACAD_X1) * 0.5, acadRoofY + 0.425, ACAD_Z1 - 0.11], acadCreamMat);
  box(exteriorStatic, [ACAD_X1 - ACAD_X0, 0.85, 0.22], [(ACAD_X0 + ACAD_X1) * 0.5, acadRoofY + 0.425, ACAD_Z0 + 0.11], acadCreamMat);
  box(exteriorStatic, [0.22, 0.85, ACAD_Z1 - ACAD_Z0], [ACAD_X0 + 0.11, acadRoofY + 0.425, (ACAD_Z0 + ACAD_Z1) * 0.5], acadCreamMat);
  box(exteriorStatic, [0.22, 0.85, ACAD_Z1 - ACAD_Z0], [ACAD_X1 - 0.11, acadRoofY + 0.425, (ACAD_Z0 + ACAD_Z1) * 0.5], acadCreamMat);

  // Attached Single-Story Southeast Gabled Entrance Portico (`lx = +14.6 .. +21.6, lz = -33.2 .. -28.8`, `step_26_shot_1.png`, `step_30_shot_3.png`)
  const PORT_X0 = 14.6;
  const PORT_X1 = 21.6;
  const PORT_CX = (PORT_X0 + PORT_X1) * 0.5;
  const PORT_Z1 = -28.8;
  // Portico raised floor + 3 wide front steps (`lz = -28.8 .. -27.9`)
  box(exteriorStatic, [7.0, 0.54, 4.5], [PORT_CX, 0.27, -31.05], interiorTileMat);
  for (let st = 0; st < 3; st++) {
    box(exteriorStatic, [6.4, 0.18 * (3 - st), 0.34], [PORT_CX, 0.09 * (3 - st), PORT_Z1 + 0.17 + st * 0.34], concreteCurbMat);
  }
  // Maroon portico side columns & side walls
  box(exteriorStatic, [0.46, 3.25, 4.4], [PORT_X0 + 0.23, 0.54 + 1.625, -31.0], acadMaroonMat);
  box(exteriorStatic, [0.46, 3.25, 4.4], [PORT_X1 - 0.23, 0.54 + 1.625, -31.0], acadMaroonMat);
  // Triangular Gabled Pediment + Pitched Brick-Red Roof Slopes (`step_26_shot_1.png`)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-3.85, 0);
  gableShape.lineTo(3.85, 0);
  gableShape.lineTo(0, 1.48);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 4.85, bevelEnabled: false });
  gableGeo.translate(0, 0, -2.425);
  const gableMesh = new THREE.Mesh(gableGeo, acadCreamMat);
  gableMesh.position.set(PORT_CX, 3.74, -31.1);
  gableMesh.castShadow = true;
  gableMesh.receiveShadow = true;
  exteriorStatic.add(gableMesh);
  // Twin pitched brick-red roof fascia slopes capping the gable!
  for (const sSign of [-1, 1]) {
    const slope = box(exteriorStatic, [4.25, 0.16, 5.15], [PORT_CX + sSign * 1.98, 4.52, -31.1], acadMaroonMat);
    slope.rotation.z = -sSign * 0.365;
  }
  // Curved Blue-and-White Bengali Portico Fascia Sign (`step_26_shot_1.png`) — cleanly framed inside the triangular gable eaves!
  const porticoSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.55, 0.64),
    new THREE.MeshBasicMaterial({
      map: makeSignTex({
        title: 'খুলনা মহিলা আলিয়া ফাজিল মডেল মাদ্রাসা',
        subtitle: 'বাস্তবায়নে : শিক্ষা প্রকৌশল অধিদপ্তর (EED)',
        bg: '#e2e8f0', fg: '#1e3a8a', accent: '#0f766e', border: '#9f3b38', width: 768, height: 148,
      }),
    }),
  );
  porticoSign.position.set(PORT_CX, 3.92, PORT_Z1 + 0.16);
  dynamicG.add(porticoSign);

  // OPENABLE ([E]) Collapsible Grey Steel Channel Gate inside SE Portico (`step_26_shot_1.png`, `step_30_shot_3.png`)
  const porticoGateState = { open: false, progress: 0 };
  const porticoGateGroup = new THREE.Group();
  porticoGateGroup.position.set(PORT_X0 + 0.50, 0.54, PORT_Z1 + 0.12);
  dynamicG.add(porticoGateGroup);
  {
    const gw = 6.0;
    const gh = 3.16;
    box(porticoGateGroup, [gw, 0.08, 0.06], [gw * 0.5, gh - 0.04, 0], channelGateGreyMat);
    box(porticoGateGroup, [gw, 0.06, 0.06], [gw * 0.5, 0.03, 0], channelGateGreyMat);
    const verticals = 18;
    for (let v = 0; v <= verticals; v++) {
      const vx = (v / verticals) * gw;
      box(porticoGateGroup, [0.032, gh, 0.035], [vx, gh * 0.5, 0], channelGateGreyMat, { castShadow: false });
      if (v < verticals) {
        const vxNext = ((v + 1) / verticals) * gw;
        for (let row = 0; row < 4; row++) {
          const y0 = 0.22 + row * 0.72;
          const y1 = y0 + 0.62;
          rodBetween(porticoGateGroup, [vx, y0, 0], [vxNext, y1, 0], 0.008, channelGateGreyMat, 4);
          rodBetween(porticoGateGroup, [vxNext, y0, 0], [vx, y1, 0], 0.008, channelGateGreyMat, 4);
        }
      }
    }
  }

  // Colliders for 5-Story Academic Building outer envelope (leaving SE Portico entry & stairwell interior walkable!)
  addLocalCollider(ACAD_X0, ACAD_X0 + 0.28, ACAD_Z0, ACAD_Z1, 0, acadRoofY + 1.2);
  addLocalCollider(ACAD_X1 - 0.28, ACAD_X1, ACAD_Z0, ACAD_Z1, 0, acadRoofY + 1.2);
  addLocalCollider(ACAD_X0, ACAD_X1, ACAD_Z0, ACAD_Z0 + 0.28, 0, acadRoofY + 1.2);
  addLocalCollider(ACAD_X0, ACAD_STAIR_X1, ACAD_Z1 - 0.28, ACAD_Z1, 0, acadRoofY + 1.2);
  addLocalCollider(ACAD_STAIR_X1, PORT_X0, ACAD_Z1 - 0.24, ACAD_Z1, 0, ACAD_FLOORS[1] - 0.2); // GF security grilles on bays 0..5
  addLocalCollider(PORT_X0, PORT_X0 + 0.48, ACAD_Z1, PORT_Z1, 0, 4.2);
  addLocalCollider(PORT_X1 - 0.48, PORT_X1, ACAD_Z1, PORT_Z1, 0, 4.2);

  // ============================================================================
  // 6) OPPOSITE SOUTH SIDE CONTEXT: 5-STORY MASJID-E-TAYYEBA (`মসজিদ-এ-তৈয়্যেবা`)
  //    Exactly as seen looking South through the Madrasa Gate in `step_26_shot_3.png`!
  //    Located south of South Central Road (`lz = +10.2 .. +21.8, lx = -7.5 .. +6.5`)
  // ============================================================================
  {
    const MX0 = -7.2;
    const MX1 = 6.4;
    const MCX = (MX0 + MX1) * 0.5;
    const MZ0 = 10.4; // North facade facing South Central Rd & the Madrasa Gate!
    const MZ1 = 21.4;
    const MCZ = (MZ0 + MZ1) * 0.5;
    const MW = MX1 - MX0;
    const MD = MZ1 - MZ0;
    const MH = 17.6; // 5-story light-grey concrete mosque

    const mosqueGreyMat = createPhotoPBRMaterial(texLoader, './assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
      color: 0xe2e0d8, roughness: 0.78, repX: 3, repY: 3, normalStrength: 0.80, weather: true, pbrMats, allMats,
    });
    const mosquePortalDarkMat = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.55, metalness: 0.12 });
    const mosqueDomeWhiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f6f8, roughness: 0.24, metalness: 0.06, clearcoat: 0.65, envMapIntensity: 0.85,
    });
    allMats.push(mosquePortalDarkMat, mosqueDomeWhiteMat);

    // Main 5-story mosque block
    box(exteriorStatic, [MW, MH, MD], [MCX, MH * 0.5, MCZ], mosqueGreyMat);
    // Dark-brown marble arched portal at ground entrance (`step_26_shot_3.png`)
    box(exteriorStatic, [6.4, 4.2, 0.36], [MCX, 2.1, MZ0 - 0.14], mosquePortalDarkMat);
    const mosqueSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 0.96),
      new THREE.MeshBasicMaterial({
        map: makeSignTex({ title: 'মসজিদ-এ-তৈয়্যেবা', subtitle: 'সাউথ সেন্ট্রাল রোড, খুলনা', bg: '#1c1917', fg: '#f8fafc', accent: '#d6d3d1', border: '#78716c', width: 512, height: 128 }),
      }),
    );
    mosqueSign.position.set(MCX, 3.42, MZ0 - 0.34);
    mosqueSign.rotation.y = Math.PI;
    dynamicG.add(mosqueSign);

    // Iconic twin vertical columns of blue reflective windows on Floors 2–5 (`step_26_shot_3.png`)
    for (let fl = 1; fl < 5; fl++) {
      const wy = 1.6 + fl * 3.4;
      for (const wx of [MCX - 4.1, MCX + 4.1]) {
        box(exteriorStatic, [2.75, 2.25, 0.16], [wx, wy, MZ0 - 0.06], mosqueBlueGlassMat);
        box(exteriorStatic, [2.82, 0.08, 0.20], [wx, wy, MZ0 - 0.10], blueColWhiteMat);
        box(exteriorStatic, [0.08, 2.30, 0.20], [wx, wy, MZ0 - 0.10], blueColWhiteMat);
      }
    }

    // Signature Central Square Minaret Tower (`step_26_shot_3.png`: tall square shaft + flared cantilevered Muezzin balcony + white onion dome + PA horn + crescent!)
    const minY0 = 4.2;
    const minH = 19.6;
    box(exteriorStatic, [3.3, minH, 3.2], [MCX, minY0 + minH * 0.5, MZ0 + 1.55], mosqueGreyMat);
    // Flared cantilevered balcony collar at `y = 21.8m`
    box(exteriorStatic, [4.55, 0.95, 4.45], [MCX, minY0 + minH - 1.6, MZ0 + 1.55], mosqueGreyMat);
    // White octagonal dome drum + onion dome + PA horn speaker + gleaming silver spire & crescent finial!
    cylinder(exteriorStatic, 1.38, 1.46, 1.25, [MCX, minY0 + minH + 0.62, MZ0 + 1.55], mosqueDomeWhiteMat, 12);
    const domeSphere = new THREE.Mesh(new THREE.SphereGeometry(1.42, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mosqueDomeWhiteMat);
    domeSphere.position.set(MCX, minY0 + minH + 1.15, MZ0 + 1.55);
    domeSphere.scale.set(1.0, 1.18, 1.0);
    exteriorStatic.add(domeSphere);
    cylinder(exteriorStatic, 0.035, 0.07, 1.65, [MCX, minY0 + minH + 3.45, MZ0 + 1.55], stainlessSteelMat, 8);
    // Small Azaan loudspeaker horn facing North onto the Madrasa (`step_26_shot_3.png`)
    const paHorn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 8), blueColWhiteMat);
    paHorn.position.set(MCX, minY0 + minH + 0.45, MZ0 - 0.08);
    paHorn.rotation.x = Math.PI * 0.5;
    exteriorStatic.add(paHorn);

    addLocalCollider(MX0, MX1, MZ0 - 0.3, MZ1, 0, MH);
  }

  // ============================================================================
  // 7) REAL 3D GPU-INSTANCED FOLIAGE, ASHOKA TREES, COCONUT PALMS, POTTED PLANTS & GRASS
  // ============================================================================
  const tripoFoliage = createTripoFoliageBatcher(parent, { maxDist: 265, swayAmp: 0.025 });
  const addLocalFoliage = (url, lx, ly, lz, height, rotY = 0, opts = {}) => {
    const wp = mohilaAliaLocalToWorld(lx, ly, lz);
    tripoFoliage.add(url, wp.x, wp.y, wp.z, height, rotY + CAMPUS_YAW, opts);
  };

  // 5 Slender Ashoka/Cypress Trees inside West ochre wall in front of the 3-Story Blue Building (`step_11_shot_1.png`!)
  for (const [ax, az, ah] of [
    [-16.2, -1.55, 6.8],
    [-13.8, -1.55, 7.6],
    [-11.2, -1.55, 7.2],
    [-8.6, -1.65, 6.4],
    [-6.6, -1.85, 6.0],
  ]) {
    addLocalFoliage(TRIPO_ASHOK_URL, ax, 0.06, az, ah, ax * 1.3, { scaleXZ: 0.72 });
  }
  // Small lush sapling tree right beside East Gate Pillar (`step_8_shot_2.png`)
  addLocalFoliage(TRIPO_BAKUL_URL, 3.65, 0.14, 0.55, 2.85, 0.6, { scaleXZ: 0.78 });

  // Tall Coconut Palms & Overhanging Shade Trees along East & NE Boundary Wall (`step_8_shot_2.png`, `step_26_shot_3.png`, `step_30_shot_3.png`)
  for (const [cx, cz, ch, cr] of [
    [12.5, -2.2, 11.8, 0.4],
    [18.8, -4.5, 13.2, 1.9],
    [21.6, -13.5, 12.6, 3.2],
    [21.8, -24.5, 11.4, 4.7],
  ]) {
    addLocalFoliage(TRIPO_COCONUT_URL, cx, 0.08, cz, ch, cr, { scaleXZ: 0.95 });
  }
  addLocalFoliage(TRIPO_RAINTREE_URL, 20.4, 0.08, -16.2, 10.6, 0.65, { scaleXZ: 0.94 });
  addLocalFoliage(TRIPO_BAKUL_URL, 17.8, 0.08, -7.2, 8.8, 1.1, { scaleXZ: 0.92 });
  addLocalFoliage(TRIPO_BAKUL_URL, -4.6, 0.08, -29.8, 6.2, 0.8, { scaleXZ: 0.86 }); // Lush shrub/tree at corner between Blue & 5F Academic Bldg (`step_26_shot_1.png`!)

  // Row of Real 3D Terracotta Potted Plants along the 3-Story Blue Building Ground Veranda (`step_26_shot_3.png`)!
  for (let p = 0; p < 8; p++) {
    const pz = -5.4 - p * 3.1;
    addLocalFoliage(KHULNA_POT_PLANT_URL, -5.65, 0.08, pz, 0.92 + (p % 2) * 0.16, p * 0.9, { scaleXZ: 1.0, maxDist: 165 });
  }
  // Campus Benches, Dustbins & Ixora Flower Bushes framing the green courtyard lawn
  for (const [bx, bz, br] of [[21.4, -10.5, -Math.PI * 0.5], [21.4, -20.5, -Math.PI * 0.5], [6.5, -2.2, Math.PI]]) {
    addLocalFoliage(KHULNA_CAMPUS_BENCH_URL, bx, 0.08, bz, 0.92, br, { scaleXZ: 1.0, maxDist: 165 });
    seats.push({ lx: bx, ly: 0.52, lz: bz, yaw: br, label: 'Madrasah Courtyard Bench' });
  }
  addLocalFoliage(KHULNA_KCC_DUSTBIN_URL, 3.8, 0.08, -1.8, 0.95, 0.3, { maxDist: 150 });
  addLocalFoliage(KHULNA_KCC_DUSTBIN_URL, 13.8, 0.08, -31.8, 0.95, -0.4, { maxDist: 150 });
  for (let ix = 0; ix < 6; ix++) {
    addLocalFoliage(TRIPO_IXORA_URL, 5.2 + ix * 3.1, 0.08, -1.2, 1.05, ix * 1.1, { scaleXZ: 1.05, maxDist: 165 });
  }
  // 140 GPU-Instanced 3D Durba Grass Clumps across the central-eastern green courtyard lawn (`step_30_shot_3.png`!)
  const grassRng = seededRandom(198605);
  for (let g = 0; g < 140; g++) {
    const gx = -3.2 + grassRng() * 24.5;
    const gz = -31.6 + grassRng() * 24.0;
    addLocalFoliage(DURBA_GRASS_3D_URL, gx, 0.09, gz, 0.22 + grassRng() * 0.18, grassRng() * Math.PI * 2, {
      scaleXZ: 1.1 + grassRng() * 0.6, maxDist: 130, swayAmp: 0.015,
    });
  }
  tripoFoliage.setGroundResolver(() => 0.09);
  tripoFoliage.build();

  // Merge static architectural groups for blazing 60+ FPS minimal draw calls!
  try { mergeStaticMeshes(roadStatic); } catch {}
  try { mergeStaticMeshes(exteriorStatic); } catch {}
  try { mergeStaticMeshes(blueIntG, { skipPredicate: (o) => spinFans.includes(o) || spinFans.some((f) => f === o.parent) }); } catch {}
  try { mergeStaticMeshes(acadIntG, { skipPredicate: (o) => spinFans.includes(o) || spinFans.some((f) => f === o.parent) }); } catch {}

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
  // 8) VISIBILITY, QUALITY, NIGHT LIGHTING, COLLISIONS, MULTI-FLOOR HEIGHTS & [E] GATES
  // ============================================================================
  let currentQuality = 'high';
  let maxDistSq = 420 * 420;
  let intDistSq = 95 * 95;
  let lastTime = 0;

  function inLocalCampus(lx, lz, pad = 2.0) {
    return lx >= -19.5 - pad && lx <= 24.5 + pad && lz >= -46.5 - pad && lz <= 22.8 + pad;
  }

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - CAMPUS_OX;
    const dz = playerPos.z - (CAMPUS_OZ - 22.0);
    const dSq = dx * dx + dz * dz;
    const want = dSq <= maxDistSq;
    if (root.visible !== want) root.visible = want;
    if (want) {
      const wantInt = dSq <= intDistSq;
      if (blueIntG.visible !== wantInt) blueIntG.visible = wantInt;
      if (acadIntG.visible !== wantInt) acadIntG.visible = wantInt;
      tripoFoliage.syncVisibility(playerPos);
    }
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    currentQuality = q;
    const isLow = q === 'low' || softwareFast;
    const isExtreme = q === 'extreme';
    const isUltraOrExtreme = q === 'ultra' || isExtreme;
    const d = q === 'low' ? 280 : (q === 'medium' ? 350 : (isExtreme ? 540 : (q === 'ultra' ? 460 : 410)));
    maxDistSq = d * d;
    const iDist = q === 'low' ? 52 : (q === 'medium' ? 74 : (isExtreme ? 145 : (q === 'ultra' ? 125 : 96)));
    intDistSq = iDist * iDist;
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
    warmLampGlowMat.emissiveIntensity = 0.25 + k * 2.15;
    tubeLightMat.emissiveIntensity = 0.55 + k * 1.45;
  }

  function getGroundHeight(pos) {
    if (!pos) return 0;
    const { lx, lz } = mohilaAliaWorldToLocalXZ(pos.x, pos.z);
    if (!inLocalCampus(lx, lz, 0.5)) return 0;
    const footY = (pos.y ?? 1.68) - 1.68;
    const maxStep = 1.05;
    let bestY = 0;

    // Front South Central Road alternating red/grey sidewalk (`y = 0.14m`) + sloped gate ramp
    if (lz >= -0.05 && lz <= 1.88 && lx >= -18.5 && lx <= 23.5) {
      if (Math.abs(lx) <= 2.3) {
        bestY = Math.max(bestY, THREE.MathUtils.clamp((1.88 - lz) / 1.88, 0, 1) * 0.09);
      } else {
        bestY = Math.max(bestY, 0.14);
      }
    }
    // Campus courtyard ground
    if (lx >= -18.4 && lx <= 23.2 && lz >= -45.2 && lz <= 0.0) {
      bestY = Math.max(bestY, 0.09);
    }

    // West 3-Story Blue Building multi-floor heights & U-Staircase (`lx = -17.2 .. -6.2, lz = -30.5 .. -3.2`)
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

    // Accessible Maroon Ramp up to SE Portico (`lx = -1.8 .. +14.6, lz = -33.2 .. -31.8`)
    if (lx >= -1.9 && lx <= 14.7 && lz >= -33.2 && lz <= -31.7) {
      const rt = THREE.MathUtils.clamp((lx - (-1.8)) / 16.4, 0, 1);
      bestY = Math.max(bestY, 0.09 + rt * 0.45);
    }

    // SE Gabled Portico & front steps (`lx = +14.6 .. +21.6, lz = -33.2 .. -27.7`)
    if (lx >= PORT_X0 && lx <= PORT_X1 && lz >= ACAD_Z1 && lz <= PORT_Z1 + 1.1) {
      if (lz <= PORT_Z1) bestY = Math.max(bestY, 0.54);
      else {
        const st = THREE.MathUtils.clamp((PORT_Z1 + 1.05 - lz) / 1.05, 0, 1);
        bestY = Math.max(bestY, 0.09 + st * 0.45);
      }
    }

    // North 5-Story Cream & Maroon Academic Building multi-floor heights & West Stairwell (`lx = -17.4 .. +21.6, lz = -45.2 .. -33.2`)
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

    // Closed Main Stainless Steel Gate collider (`lx = -2.10 .. +2.10, lz = -0.14 .. +0.14`)
    if (!gateState.open && footY < 2.6) {
      blockAABB(-2.10, 2.10, -0.14, 0.14);
    }
    // Closed SE Portico Collapsible Channel Gate (`lx = +15.0 .. +21.1, lz = -28.9 .. -28.5`)
    if (!porticoGateState.open && footY < 3.6) {
      blockAABB(PORT_X0 + 0.4, PORT_X1 - 0.4, PORT_Z1 - 0.16, PORT_Z1 + 0.24);
    }
    // Keep vehicles out of building interiors (bikes/cars can drive smoothly into the courtyard when main gate is open!)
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

    // Smooth stainless steel double-leaf main gate swing inward into campus
    const targetAng = gateState.open ? 1.48 : 0.0;
    if (Math.abs(gateState.angle - targetAng) > 0.002) {
      gateState.angle = THREE.MathUtils.lerp(gateState.angle, targetAng, Math.min(1, dt * 6.5));
      gateLeafLeft.rotation.y = gateState.angle;
      gateLeafRight.rotation.y = -gateState.angle;
    }

    // Smooth collapsible grey steel channel gate fold to the left inside SE portico
    const targetPort = porticoGateState.open ? 1.0 : 0.0;
    if (Math.abs(porticoGateState.progress - targetPort) > 0.002) {
      porticoGateState.progress = THREE.MathUtils.lerp(porticoGateState.progress, targetPort, Math.min(1, dt * 6.0));
      porticoGateGroup.scale.x = Math.max(0.11, 1.0 - porticoGateState.progress * 0.89);
    }

    // Gentle Khulna breeze sway on the hanging purple-and-white admission vinyl banner
    bannerPivot.rotation.x = Math.sin(time * 2.1) * 0.032 + Math.sin(time * 3.7) * 0.012;

    // Spin ceiling fans inside walkable classrooms when player is close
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
