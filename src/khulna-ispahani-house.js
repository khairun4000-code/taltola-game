import * as THREE from 'three';
import { box, cylinder, rodBetween, mergeStaticMeshes, seededRandom } from './scene-utils.js';
import {
  attachDerivedPBRMaps,
  applyRainWetSurfaceShader,
  applyRealisticTerrainShader,
} from './aaa-shaders.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';

/**
 * ISPAHANI HOUSE & ISPAHANI SALES CENTER (ইস্পাহানি হাউস ও ইস্পাহানি বিক্রয় কেন্দ্র, খুলনা)
 *
 * 1:1 Photorealistic AAA Recreation verified directly from Google Maps Street View (22.8123584, 89.5710601):
 *  - Exact street frontage at 28 Lower/Upper Jessore Rd × Altapole Ln corner (x=168.8..209.5, z=-513.8..-466.5)
 *  - Black-and-yellow striped raised curbs, flush cast-iron storm-drain grates, red-and-gray zigzag paver sidewalk
 *  - Front Shop ("ইস্পাহানি বিক্রয় কেন্দ্র, খুলনা"):
 *      * Exact 2-bay forest-green corrugated steel roll-up shutters (BOTH individually openable/closable via [E]!)
 *      * Exact dual-tier bright yellow signboard + overhanging yellow canopy with green "ইস্পাহানি" badge &
 *        red-bordered white chevron product panels (Mirzapur Tea & Ruchi snacks)
 *      * Fully walkable furnished retail interior: checkered tile floor, glass & mahogany POS sales counter,
 *        backlit shelves stocked with textured Ispahani Tea & Ruchi packs, cooler, burlap Sylhet tea sacks & price board
 *  - Compound Wall & Iconic Gatehouse:
 *      * Slate-gray plastered masonry wall with maroon plinth, vertical maroon pilasters & flanking Ruchi/Tea wall posters
 *      * Twin 11-band horizontal maroon-and-white striped gate piers + inner barred guard window
 *      * Flat overhanging off-white portal canopy with maroon cornice + dark slatted metal frame with raised gold 3D lettering:
 *        "ISPAHANI HOUSE / 28, LOWER JASHORE ROAD, KHULNA / M.M. ISPAHANI LTD. ESTD-1820"
 *      * 100% 3D sculpted openable double-leaf maroon-and-cream diagonal-stripe swing gate with open vertical picket bars,
 *        trapezoidal grille cutouts, white diamond Ispahani monogram emblem & integrated hinged pedestrian wicket door!
 *  - Heritage 2-Story Terracotta-Red & White Colonial Mansion (100% Walkable GF + 2F + Balcony + Rooftop!):
 *      * Two symmetrical 2-story projecting half-octagonal corner turret bays with red-and-white rusticated corner quoins,
 *        tall shuttered windows with wrought-iron grilles & open-folded white louvered wooden shutters
 *      * True curved ExtrudeGeometry 5-bay semicircular arched ground veranda & upper recessed colonial gallery
 *      * Real 3D white diamond-lattice second-floor balustrades, turned-baluster rooftop parapet & ornate curved baroque crest
 *      * Walkable Grand Foyer, West Turret Parlor, East Turret Boardroom, Heritage Kitchen & Bathroom,
 *        Grand Carved Teak U-Shaped Staircase, 2nd-Floor Master Turret Bedroom, MD's Study, Panoramic Veranda & Rooftop!
 *  - Courtyard with Badminton Court + Net, Palm Trees, Rear M.M. Ispahani Tea Packaging Annex (openable shutter) &
 *    authentic East neighbor transition (mint-green house + DBBL Fast Track) bridging cleanly to Police Lines!
 */

export const ISPAHANI_HOUSE_SPAWN = {
  x: 186.5,
  z: -518.6,
  lookX: 189.0,
  lookZ: -498.0,
};

const TRIPO_IXORA_URL = './assets/kda_median_ixora_bush.glb';
const KHULNA_POT_PLANT_URL = './assets/commerce_college/khulna_terracotta_pot_plant.glb';
const KHULNA_KCC_DUSTBIN_URL = './assets/commerce_college/khulna_kcc_dustbin.glb';
const DURBA_GRASS_3D_URL = './assets/durba_grass_3d.glb';

// Upper/Lower Jessore Rd centerline interpolation across x = 166..234
function jessoreCenterZ(x) {
  const pts = [
    [166.0, -519.5],
    [197.9, -520.6],
    [222.8, -521.2],
    [241.8, -521.9],
  ];
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    if (x <= x1) {
      const t = (x - x0) / Math.max(0.001, x1 - x0);
      return z0 + (z1 - z0) * t;
    }
  }
  return pts[pts.length - 1][1];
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

function makeForestShutterTex(baseHex = '#0f7337') {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(8145);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, S, S);
  // Crisp deep horizontal rolling shutter slats (authentic Bangladeshi rolling shutter ribs!)
  for (let y = 0; y < S; y += 16) {
    const g = ctx.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0.0, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.05)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.16)');
    g.addColorStop(0.88, 'rgba(0,0,0,0.42)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, S, 16);
  }
  // Vertical seam guides + subtle metallic micro-wear
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, 10, S);
  ctx.fillRect(S - 10, 0, 10, S);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(10,30,15,0.06)';
    ctx.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 6, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

/**
 * Exact 1:1 Ispahani Sales Center Signboard & Canopy Texture (verified from final_step_202.png!):
 * Vivid yellow background, green "ইস্পাহানি" badge + black "বিক্রয় কেন্দ্র / খুলনা" in center,
 * flanked left and right by white red-bordered chevron panels showcasing colorful Ispahani Tea & Ruchi packs!
 */
function makeIspahaniSalesBannerTex(isCanopy = false) {
  const W = 2048;
  const H = isCanopy ? 210 : 448;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Vivid Ispahani Golden Yellow base
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#facc15');
  bg.addColorStop(0.55, '#eab308');
  bg.addColorStop(1, '#e0a800');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, H - (isCanopy ? 10 : 20), W, isCanopy ? 10 : 20);

  const drawChevronPanel = (xStart, xTip, dir) => {
    const padY = isCanopy ? 18 : 34;
    const midY = H * 0.5 - (isCanopy ? 4 : 8);
    ctx.save();
    ctx.beginPath();
    if (dir > 0) {
      ctx.moveTo(xStart, padY);
      ctx.lineTo(xTip - 58, padY);
      ctx.lineTo(xTip, midY);
      ctx.lineTo(xTip - 58, H - padY - 10);
      ctx.lineTo(xStart, H - padY - 10);
    } else {
      ctx.moveTo(xStart, padY);
      ctx.lineTo(xTip + 58, padY);
      ctx.lineTo(xTip, midY);
      ctx.lineTo(xTip + 58, H - padY - 10);
      ctx.lineTo(xStart, H - padY - 10);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = isCanopy ? 7 : 13;
    ctx.strokeStyle = '#dc2626';
    ctx.stroke();

    const pxBase = dir > 0 ? xStart + 42 : xTip + 88;
    const packs = [
      { dx: 0, w: 72, h: isCanopy ? 82 : 170, col: '#15803d', lbl: 'TEA' },
      { dx: 82, w: 66, h: isCanopy ? 74 : 156, col: '#dc2626', lbl: 'RUCHI' },
      { dx: 158, w: 70, h: isCanopy ? 86 : 182, col: '#b45309', lbl: 'GOLD' },
      { dx: 238, w: 62, h: isCanopy ? 72 : 148, col: '#047857', lbl: 'LEAF' },
      { dx: 310, w: 64, h: isCanopy ? 78 : 162, col: '#ea580c', lbl: 'MIX' },
    ];
    for (const pk of packs) {
      const py = H - padY - 22 - pk.h;
      ctx.fillStyle = pk.col;
      ctx.fillRect(pxBase + pk.dx, py, pk.w, pk.h);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(pxBase + pk.dx + 6, py + 10, pk.w - 12, pk.h * 0.28);
      ctx.fillStyle = '#111827';
      ctx.font = `800 ${isCanopy ? 15 : 22}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(pk.lbl, pxBase + pk.dx + pk.w * 0.5, py + pk.h * 0.68);
    }
    ctx.restore();
  };

  drawChevronPanel(54, 620, 1);
  drawChevronPanel(W - 54, W - 620, -1);

  const cx = W * 0.5;
  if (isCanopy) {
    // Crisp, un-squashed 2-row layout specifically proportioned for the 10.12m x 0.62m canopy fascia!
    ctx.fillStyle = '#0f6a3b';
    ctx.fillRect(cx - 240, 16, 480, 74);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(cx - 235, 21, 470, 64);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 50px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText('ইস্পাহানি', cx, 55);
    ctx.fillStyle = '#111827';
    ctx.font = '900 52px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText('বিক্রয় কেন্দ্র · খুলনা', cx, 146);
  } else {
    const badgeW = 490;
    const badgeH = 122;
    const badgeY = 46;
    ctx.fillStyle = '#0f6a3b';
    ctx.fillRect(cx - badgeW * 0.5, badgeY, badgeW, badgeH);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.strokeRect(cx - badgeW * 0.5 + 5, badgeY + 5, badgeW - 10, badgeH - 10);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText('ইস্পাহানি', cx, badgeY + badgeH * 0.52);
    ctx.fillStyle = '#111827';
    ctx.font = '900 92px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText('বিক্রয় কেন্দ্র', cx, 254);
    ctx.fillStyle = '#7f1d1d';
    ctx.font = '800 64px "Noto Sans Bengali", "Nirmala UI", sans-serif';
    ctx.fillText('খুলনা', cx, 356);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

/**
 * Iconic Dark Horizontal-Slatted Gold-Lettered "ISPAHANI HOUSE" Gatehouse Signboard (exact final_step_202.png!).
 */
function makeIspahaniGateSignTex() {
  const W = 1536;
  const H = 448;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // Dark gunmetal horizontal louvers/slats
  ctx.fillStyle = '#151618';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 22) {
    ctx.fillStyle = '#292c31';
    ctx.fillRect(0, y, W, 6);
    ctx.fillStyle = '#090a0c';
    ctx.fillRect(0, y + 15, W, 7);
  }
  ctx.strokeStyle = '#3b3f47';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, W - 12, H - 12);

  // Raised metallic 3D gold serif typography with subtle bevel highlight & drop shadow
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const drawGoldLine = (text, y, fontStr) => {
    ctx.font = fontStr;
    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.fillText(text, W * 0.5 + 5, y + 7);
    const g = ctx.createLinearGradient(0, y - 55, 0, y + 55);
    g.addColorStop(0, '#fff3b8');
    g.addColorStop(0.45, '#e6b84c');
    g.addColorStop(0.85, '#b8861e');
    g.addColorStop(1, '#f4d375');
    ctx.fillStyle = g;
    ctx.fillText(text, W * 0.5, y);
  };

  drawGoldLine('ISPAHANI HOUSE', 118, '900 124px Georgia, "Times New Roman", serif');
  drawGoldLine('28, LOWER JASHORE ROAD, KHULNA', 252, '800 58px Georgia, "Segoe UI", serif');
  drawGoldLine('M.M. ISPAHANI LTD. ESTD-1820', 352, '800 54px Georgia, "Segoe UI", serif');

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

function makeCheckeredMarbleTex() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  const rnd = seededRandom(4207);
  const cells = 4;
  const cw = S / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      const dark = (r + col) % 2 === 0;
      ctx.fillStyle = dark ? '#2a2d32' : '#f1ede4';
      ctx.fillRect(col * cw, r * cw, cw, cw);
      // Subtle marble veins
      ctx.strokeStyle = dark ? 'rgba(220,220,220,0.09)' : 'rgba(130,124,116,0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(col * cw + rnd() * cw, r * cw);
      ctx.quadraticCurveTo(col * cw + cw * 0.5, r * cw + cw * 0.5, col * cw + rnd() * cw, (r + 1) * cw);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 12;
  return tex;
}

function makeWallPosterTex({ title, subtitle, bg, fg, accent }) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 484, 484);
  ctx.fillStyle = accent;
  ctx.fillRect(42, 46, 428, 120);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px "Noto Sans Bengali", sans-serif';
  ctx.fillText(title, 256, 108, 400);
  // Product pack artwork in center
  ctx.fillStyle = fg;
  ctx.fillRect(156, 200, 200, 175);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(156, 200, 200, 175);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Noto Sans Bengali", sans-serif';
  ctx.fillText('ISPAHANI', 256, 286);
  ctx.fillStyle = fg;
  ctx.font = '800 34px "Noto Sans Bengali", sans-serif';
  ctx.fillText(subtitle, 256, 434, 440);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePriceBoardTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fefce8';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = '#0f6a3b';
  ctx.fillRect(0, 0, 512, 108);
  ctx.fillStyle = '#facc15';
  ctx.textAlign = 'center';
  ctx.font = '900 40px "Noto Sans Bengali", sans-serif';
  ctx.fillText('ইস্পাহানি মূল্য তালিকা', 256, 62);
  ctx.textAlign = 'left';
  const rows = [
    ['মির্জাপুর বেস্ট লিফ চা (৫০০ গ্রাম)', '৳ ২৬৫'],
    ['ব্লেন্ডার্স চয়েস চা (৪০০ গ্রাম)', '৳ ৩৪০'],
    ['জারিন প্রিমিয়াম টি ব্যাগ', '৳ ২২০'],
    ['রুচি BBQ চানাচুর (৩০০ গ্রাম)', '৳ ৯৫'],
    ['রুচি ম্যাংগো বার (বক্স)', '৳ ১৮০'],
    ['রুচি খাঁটি সরিষার তেল (১ লি.)', '৳ ২৯০'],
    ['রুচি হট টমেটো সস', '৳ ১৫৫'],
  ];
  rows.forEach(([name, price], i) => {
    const y = 160 + i * 64;
    ctx.fillStyle = i % 2 === 0 ? '#f3f4f6' : '#ffffff';
    ctx.fillRect(18, y - 24, 476, 52);
    ctx.fillStyle = '#111827';
    ctx.font = '700 24px "Noto Sans Bengali", sans-serif';
    ctx.fillText(name, 30, y + 6, 345);
    ctx.fillStyle = '#b91c1c';
    ctx.textAlign = 'right';
    ctx.font = '800 26px "Noto Sans Bengali", sans-serif';
    ctx.fillText(price, 480, y + 6);
    ctx.textAlign = 'left';
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper: builds a true curved semicircular colonial arch beam using THREE.ExtrudeGeometry!
 */
function buildCurvedArchSpan(parent, x0, x1, springY, topY, zCenter, depth, mat, trimMat = null) {
  const span = x1 - x0;
  const r = span * 0.5;
  const h = topY - springY;
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.lineTo(-r, h);
  shape.lineTo(r, h);
  shape.lineTo(r, 0);
  shape.absarc(0, 0, r, 0, Math.PI, false);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 18 });
  geo.translate(0, 0, -depth * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((x0 + x1) * 0.5, springY, zCenter);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  // Molded protruding white archivolt ring around the arch curve!
  if (trimMat) {
    const tShape = new THREE.Shape();
    const ro = r + 0.12;
    tShape.absarc(0, 0, ro, 0, Math.PI, false);
    tShape.absarc(0, 0, Math.max(0.05, r - 0.02), Math.PI, 0, true);
    tShape.closePath();
    const tGeo = new THREE.ExtrudeGeometry(tShape, { depth: depth + 0.12, bevelEnabled: false, curveSegments: 18 });
    tGeo.translate(0, 0, -(depth + 0.12) * 0.5);
    const tMesh = new THREE.Mesh(tGeo, trimMat);
    tMesh.position.set((x0 + x1) * 0.5, springY, zCenter);
    tMesh.castShadow = true;
    parent.add(tMesh);
  }
}

export function buildKhulnaIspahaniHouse(parent, m, renderer = null, botanicalFoliage = null) {
  const root = new THREE.Group();
  root.name = 'KhulnaIspahaniHouseDistrict';
  parent.add(root);

  const exteriorStatic = new THREE.Group();
  exteriorStatic.name = 'Ispahani_ExteriorStatic';
  const roadStatic = new THREE.Group();
  roadStatic.name = 'Ispahani_FrontageStatic';
  const dynamicG = new THREE.Group();
  dynamicG.name = 'Ispahani_Dynamic';
  root.add(roadStatic, exteriorStatic, dynamicG);

  const tripoFoliage = createTripoFoliageBatcher(root);
  const texLoader = new THREE.TextureLoader();
  const maxAniso = Math.min(16, renderer?.capabilities?.getMaxAnisotropy?.() || 12);

  const staticColliders = []; // { minX, maxX, minZ, maxZ, minY?, maxY }
  const interactiveDoors = [];
  const interiorGroups = [];
  const seats = [];
  const animatedFans = [];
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
    staticColliders.push({ minX, maxX, minZ, maxZ, minY, maxY });
  };

  // =========================================================================
  // 1. ULTRA-REALISTIC HERITAGE PBR MATERIALS
  // =========================================================================
  const applyWallWeathering = (material) => {
    if (!material || material.userData?._ispWeatherPatched) return material;
    material.userData._ispWeatherPatched = true;
    const prevCompile = material.onBeforeCompile;
    const prevKey = typeof material.customProgramCacheKey === 'function' ? material.customProgramCacheKey() : '';
    material.customProgramCacheKey = () => `${prevKey ? `${prevKey}_` : ''}isp-wall-weather-v1`;
    material.onBeforeCompile = (shader, rendererRef) => {
      if (prevCompile) prevCompile(shader, rendererRef);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vIspWPos;\nvarying vec3 vIspWNorm;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vIspWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vIspWNorm = normalize(mat3(modelMatrix) * objectNormal);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vIspWPos;\nvarying vec3 vIspWNorm;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float _ispVert = 1.0 - abs(vIspWNorm.y);
          float _ispMacro = sin(vIspWPos.x * 0.21 + vIspWPos.z * 0.18) * cos(vIspWPos.y * 0.26 - vIspWPos.x * 0.11);
          float _ispStreak = sin(vIspWPos.x * 2.2 + vIspWPos.z * 1.8 + sin(vIspWPos.x * 0.5) * 1.8) * 0.5 + 0.5;
          float _ispDamp = (1.0 - smoothstep(0.10, 0.78 + 0.22 * _ispStreak, vIspWPos.y)) * _ispVert;
          float _ispTone = 1.0 + _ispMacro * 0.042 - _ispDamp * (0.16 + 0.07 * _ispStreak);
          diffuseColor.rgb *= clamp(_ispTone, 0.75, 1.05);`,
        );
    };
    material.needsUpdate = true;
    return material;
  };

  const createPhotoPBR = (url, {
    color = 0xffffff,
    roughness = 0.76,
    metalness = 0.04,
    envMapIntensity = 0.44,
    pbrStrength = 2.0,
    normalScale = 0.60,
    weather = false,
    rainWet = false,
    rainTag = 'isp_wet',
  } = {}) => {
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
    tex.anisotropy = maxAniso;
    mat.map = tex;
    if (weather) applyWallWeathering(mat);
    if (rainWet) applyRainWetSurfaceShader(mat, { darkScale: 0.60, puddleBias: 0.12, maxSpecularWet: 0.68, cacheTag: rainTag });
    pbrMats.push(mat);
    return mat;
  };

  // REAL 2K Photographed Khulna Stucco / Plaster / Marble / Hardwood / Paver / Durba Grass PBR Materials!
  const terracottaMat = createPhotoPBR('./assets/castle_salam/textures/mauve_khulna_stucco.webp', {
    color: 0xb63934, roughness: 0.70, envMapIntensity: 0.40, pbrStrength: 2.1, normalScale: 0.64, weather: true,
  });
  const maroonTrimMat = createPhotoPBR('./assets/castle_salam/textures/mauve_khulna_stucco.webp', {
    color: 0x982929, roughness: 0.66, envMapIntensity: 0.42, pbrStrength: 2.0, normalScale: 0.60, weather: true,
  });
  const whiteQuoinMat = createPhotoPBR('./assets/commerce_college/textures/khulna_wall_plaster.webp', {
    color: 0xfbf8f2, roughness: 0.64, envMapIntensity: 0.44, pbrStrength: 1.9, normalScale: 0.54, weather: true,
  });
  const slateWallMat = createPhotoPBR('./assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0xa2a9b2, roughness: 0.78, envMapIntensity: 0.36, pbrStrength: 2.1, normalScale: 0.62, weather: true,
  });
  const interiorCreamMat = createPhotoPBR('./assets/commerce_college/textures/khulna_wall_plaster.webp', {
    color: 0xfbf6ec, roughness: 0.66, envMapIntensity: 0.42, pbrStrength: 1.6, normalScale: 0.42,
  });
  const verandaWarmMat = createPhotoPBR('./assets/commerce_college/textures/khulna_wall_plaster.webp', {
    color: 0xe6d6c3, roughness: 0.70, envMapIntensity: 0.40, pbrStrength: 1.8, normalScale: 0.48,
  });
  const creamCounterMat = createPhotoPBR('./assets/castle_salam/textures/cream_porcelain_marble.webp', {
    color: 0xfaf7f0, roughness: 0.20, metalness: 0.06, envMapIntensity: 0.85, pbrStrength: 1.3, normalScale: 0.32,
  });
  const ceilingWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8f6f0, roughness: 0.82 });
  const mintNeighborMat = createPhotoPBR('./assets/commerce_college/textures/khulna_aged_plaster_facade.webp', {
    color: 0x8fbca5, roughness: 0.80, envMapIntensity: 0.34, pbrStrength: 2.1, normalScale: 0.62, weather: true,
  });
  const dbblPinkMat = createPhotoPBR('./assets/castle_salam/textures/mauve_khulna_stucco.webp', {
    color: 0xe49f97, roughness: 0.76, envMapIntensity: 0.38, pbrStrength: 2.0, normalScale: 0.58, weather: true,
  });

  const greenShutterTex = makeForestShutterTex('#0f7a3a');
  const greenShutterMat = new THREE.MeshStandardMaterial({
    map: greenShutterTex,
    roughness: 0.36,
    metalness: 0.54,
    envMapIntensity: 0.78,
  });
  attachDerivedPBRMaps(greenShutterMat, greenShutterTex, { strength: 2.5, roughBase: 0.36, normalScale: 0.76, size: 512 });
  pbrMats.push(greenShutterMat);

  const factoryShutterTex = makeForestShutterTex('#64748b');
  const factoryShutterMat = new THREE.MeshStandardMaterial({
    map: factoryShutterTex,
    roughness: 0.44,
    metalness: 0.56,
    envMapIntensity: 0.70,
  });
  attachDerivedPBRMaps(factoryShutterMat, factoryShutterTex, { strength: 2.2, roughBase: 0.44, normalScale: 0.68, size: 512 });
  pbrMats.push(factoryShutterMat);

  const marbleTex = makeCheckeredMarbleTex();
  const marbleFloorMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    roughness: 0.20,
    metalness: 0.08,
    envMapIntensity: 0.92,
  });
  attachDerivedPBRMaps(marbleFloorMat, marbleTex, { strength: 1.2, roughBase: 0.20, normalScale: 0.32, size: 512 });
  pbrMats.push(marbleFloorMat);

  const zigzagMat = createPhotoPBR('./assets/boro_maath_hex_paver_albedo.png', {
    color: 0xf4f0ea, roughness: 0.74, metalness: 0.04, envMapIntensity: 0.46, pbrStrength: 2.4, normalScale: 0.76, rainWet: true, rainTag: 'isp_real_hex_paver',
  });
  const drainGrateMat = createPhotoPBR('./assets/boro_maath_drain_grate.png', {
    color: 0xbac2ca, roughness: 0.46, metalness: 0.74, envMapIntensity: 0.78, pbrStrength: 2.4, normalScale: 0.80,
  });
  const visicoolerPhotoMat = createPhotoPBR('./assets/commerce_college/textures/khulna_visicooler.webp', {
    color: 0xffffff, roughness: 0.22, metalness: 0.12, envMapIntensity: 0.86, pbrStrength: 1.0, normalScale: 0.24,
  });

  const gateMaroonSteel = new THREE.MeshStandardMaterial({ color: 0x5c1718, roughness: 0.38, metalness: 0.52, envMapIntensity: 0.72 });
  const gateCreamSteel = new THREE.MeshStandardMaterial({ color: 0xeee9dc, roughness: 0.36, metalness: 0.42, envMapIntensity: 0.68 });
  const whiteEmblemMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.30, metalness: 0.25 });
  const curbYellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.72 });
  const curbBlackMat = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.80 });
  const darkMetalMat = m.darkMetal || new THREE.MeshStandardMaterial({ color: 0x22272f, roughness: 0.44, metalness: 0.68 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.90 });
  const brassGoldMat = new THREE.MeshStandardMaterial({ color: 0xd9a73e, roughness: 0.24, metalness: 0.88, envMapIntensity: 1.15 });
  const teakWoodMat = createPhotoPBR('./assets/castle_salam/textures/walnut_hardwood_planks.webp', {
    color: 0xdca472, roughness: 0.42, metalness: 0.08, envMapIntensity: 0.64, pbrStrength: 1.9, normalScale: 0.56,
  });
  teakWoodMat.emissive.setHex(0x2e180a);
  teakWoodMat.emissiveIntensity = 0.20;
  const mahoganyMat = createPhotoPBR('./assets/castle_salam/textures/walnut_hardwood_planks.webp', {
    color: 0xb06e4e, roughness: 0.36, metalness: 0.10, envMapIntensity: 0.68, pbrStrength: 1.8, normalScale: 0.50,
  });
  mahoganyMat.emissive.setHex(0x241008);
  mahoganyMat.emissiveIntensity = 0.16;
  const crimsonCarpetMat = new THREE.MeshStandardMaterial({ color: 0x8b1c22, roughness: 0.90 });
  const burgundySofaMat = new THREE.MeshStandardMaterial({ color: 0x6b1a23, roughness: 0.76 });
  const creamLinenMat = new THREE.MeshStandardMaterial({ color: 0xf8f5ee, roughness: 0.86 });
  const persianRugMat = new THREE.MeshStandardMaterial({ color: 0x7c2d26, roughness: 0.92 });
  const bathAquaTileMat = createPhotoPBR('./assets/castle_salam/textures/teal_pool_mosaic.webp', {
    color: 0xd8f4f0, roughness: 0.22, metalness: 0.08, envMapIntensity: 0.88, pbrStrength: 2.0, normalScale: 0.56,
  });
  const porcelainMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.06 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c3a4c,
    roughness: 0.08,
    metalness: 0.14,
    clearcoat: 0.92,
    transparent: true,
    opacity: 0.68,
    envMapIntensity: 1.15,
  });
  const glassShowcaseMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 0.95,
    transparent: true,
    opacity: 0.36,
  });
  const lawnMat = createPhotoPBR('./assets/commerce_college/textures/khulna_durba_grass.webp', {
    color: 0xdce8d2, roughness: 0.88, metalness: 0.02, envMapIntensity: 0.28, pbrStrength: 2.4, normalScale: 0.76, rainWet: true, rainTag: 'isp_durba_lawn',
  });
  applyRealisticTerrainShader(lawnMat, { mode: 'grass', bumpAmp: 0.26, cacheTag: 'isp_lawn_terrain' });
  const lineWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const netMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55, wireframe: false });
  const courtyardMat = createPhotoPBR('./assets/castle_salam/textures/khulna_forecourt_pavers.webp', {
    color: 0xe8e4dc, roughness: 0.74, metalness: 0.05, envMapIntensity: 0.48, pbrStrength: 2.2, normalScale: 0.68, rainWet: true, rainTag: 'isp_forecourt',
  });
  const yellowSignSideMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36 });
  const teaGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42 });
  const teaRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 });
  const teaGoldMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38 });
  const teaOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.44 });
  const juteMat = new THREE.MeshStandardMaterial({ color: 0x9b7f56, roughness: 0.94 });
  const machineGreenMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.44, metalness: 0.48 });
  const cartonMat = new THREE.MeshStandardMaterial({ color: 0xb88952, roughness: 0.88 });
  const bankerGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, emissive: 0x22c55e, emissiveIntensity: 0.45, roughness: 0.25 });

  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffd584,
    emissiveIntensity: 1.05,
    roughness: 0.22,
  });
  const brightTubeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfffaf0,
    emissiveIntensity: 1.15,
    roughness: 0.20,
  });
  nightGlowMats.push(warmGlowMat);

  function addCeilingFan(pos) {
    const fg = new THREE.Group();
    fg.position.set(pos[0], pos[1], pos[2]);
    dynamicG.add(fg);
    cylinder(fg, 0.022, 0.022, 0.36, [0, -0.18, 0], brassGoldMat, 8);
    const rotor = new THREE.Group();
    rotor.position.set(0, -0.36, 0);
    fg.add(rotor);
    cylinder(rotor, 0.13, 0.13, 0.06, [0, 0, 0], brassGoldMat, 10);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.11), teakWoodMat);
      blade.position.set(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34);
      blade.rotation.y = -a;
      rotor.add(blade);
    }
    animatedFans.push(rotor);
  }

  function addChandelier(parentG, pos) {
    const [x, y, z] = pos;
    cylinder(parentG, 0.02, 0.02, 0.55, [x, y - 0.28, z], brassGoldMat, 8);
    cylinder(parentG, 0.46, 0.42, 0.06, [x, y - 0.58, z], brassGoldMat, 14);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bx = x + Math.cos(a) * 0.42;
      const bz = z + Math.sin(a) * 0.42;
      rodBetween(parentG, [x, y - 0.54, z], [bx, y - 0.62, bz], 0.012, brassGoldMat, 5);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), warmGlowMat);
      bulb.position.set(bx, y - 0.54, bz);
      parentG.add(bulb);
    }
  }

  // =========================================================================
  // 2. EXACT STREET FRONTAGE (Black-Yellow Curbs, Zigzag Pavers, Storm Grates & Poles)
  // =========================================================================
  const frontZ = -513.8;
  const gateCx = 192.2;
  {
    let idx = 0;
    for (let cx = 168.4; cx <= 231.5; cx += 0.96) {
      const isGateRamp = Math.abs(cx - gateCx) < 3.45;
      const zCurb = jessoreCenterZ(cx) + 4.05;
      const swDepth = frontZ - zCurb;
      if (!isGateRamp) {
        box(roadStatic, [1.0, 0.16, Math.max(1.5, swDepth)], [cx, 0.08, zCurb + swDepth * 0.5], zigzagMat, {
          castShadow: false,
          uvScale: 1.4,
        });
        box(roadStatic, [0.94, 0.22, 0.26], [cx, 0.11, zCurb + 0.08], idx % 2 === 0 ? curbYellowMat : curbBlackMat);
      } else {
        // Sloped concrete driveway apron across sidewalk into Ispahani House gate
        box(roadStatic, [1.02, 0.06, Math.max(1.8, swDepth + 0.4)], [cx, 0.03, zCurb + swDepth * 0.5], courtyardMat, {
          castShadow: false,
        });
      }
      idx++;
    }
    // Crisp 3D Sculpted Cast-Iron Storm-Drain Grates flanking gate apron (zero UV cropping or dark blobs!)
    for (const gx of [187.8, 196.6, 173.5]) {
      const gz = jessoreCenterZ(gx) + 4.55;
      box(roadStatic, [1.20, 0.036, 0.78], [gx, 0.162, gz], courtyardMat, { castShadow: false });
      box(roadStatic, [1.04, 0.024, 0.62], [gx, 0.174, gz], darkMetalMat, { castShadow: false });
      for (let i = 0; i < 7; i++) {
        const bx = gx - 0.44 + (i / 6) * 0.88;
        box(roadStatic, [0.042, 0.028, 0.56], [bx, 0.180, gz], chromeMat, { castShadow: false });
      }
      box(roadStatic, [1.00, 0.026, 0.045], [gx, 0.180, gz], chromeMat, { castShadow: false });
    }
    // Concrete utility poles & sagging multi-strand wires right where seen in final_step_202.png!
    const poleXs = [171.2, 204.2, 224.0];
    const poleTops = [];
    for (const px of poleXs) {
      const pz = jessoreCenterZ(px) + 4.55;
      cylinder(exteriorStatic, 0.13, 0.19, 8.8, [px, 4.4, pz], slateWallMat, 8);
      box(exteriorStatic, [0.10, 0.10, 1.4], [px, 8.2, pz], darkMetalMat);
      staticColliders.push({ minX: px - 0.20, maxX: px + 0.20, minZ: pz - 0.20, maxZ: pz + 0.20, minY: 0, maxY: 8.8 });
      poleTops.push([px, 8.2, pz]);
    }
    for (let i = 0; i < poleTops.length - 1; i++) {
      for (let s = 0; s < 4; s++) {
        const a = [poleTops[i][0], poleTops[i][1] - s * 0.24, poleTops[i][2]];
        const b = [poleTops[i + 1][0], poleTops[i + 1][1] - s * 0.24, poleTops[i + 1][2]];
        const mid = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 - (0.38 + s * 0.12), (a[2] + b[2]) * 0.5];
        rodBetween(exteriorStatic, a, mid, 0.014, darkMetalMat, 5);
        rodBetween(exteriorStatic, mid, b, 0.014, darkMetalMat, 5);
      }
    }
  }

  // =========================================================================
  // 3. FRONT SHOP: "ইস্পাহানি বিক্রয় কেন্দ্র, খুলনা" (2 Forest-Green Shutters + Dual Yellow Awning + Full Interior!)
  //    Footprint: x = 168.8..178.4 (9.6m wide), z = -513.8..-506.4 (7.4m deep)
  // =========================================================================
  {
    const x0 = 168.8;
    const x1 = 178.4;
    const z0 = frontZ; // -513.8
    const z1 = -506.4;
    const cx = (x0 + x1) * 0.5; // 173.6
    const cz = (z0 + z1) * 0.5; // -510.1
    const fy = 0.22;
    const shopH = 3.55;

    // Raised tile floor slab + ceiling + roof deck
    box(exteriorStatic, [x1 - x0, fy, z1 - z0], [cx, fy * 0.5, cz], maroonTrimMat);
    box(exteriorStatic, [x1 - x0 - 0.16, 0.06, z1 - z0 - 0.16], [cx, fy + 0.03, cz], marbleFloorMat, { uvScale: 1.8 });
    box(exteriorStatic, [x1 - x0 + 0.2, 0.24, z1 - z0 + 0.2], [cx, shopH + 0.12, cz], interiorCreamMat);

    // Solid West, East & South perimeter walls (slate gray outside, cream inside, maroon base plinth!)
    addSolidBox(exteriorStatic, x0, x0 + 0.26, z0, z1, 0, shopH, slateWallMat);
    addSolidBox(exteriorStatic, x1 - 0.26, x1, z0, z1, 0, shopH, slateWallMat);
    addSolidBox(exteriorStatic, x0, x1, z1 - 0.26, z1, 0, shopH, slateWallMat);
    // Maroon external base plinth wrapping West & Front piers (exact final_step_202.png!)
    box(exteriorStatic, [0.34, 0.44, z1 - z0 + 0.08], [x0 + 0.12, 0.22, cz], maroonTrimMat);

    // Front Masonry Piers framing EXACTLY TWO wide shutter bays:
    //   West Pier: x = 168.80..169.34
    //   West Shutter Bay: x = 169.34..173.34 (4.00m wide!)
    //   Center Mullion Pier: x = 173.34..173.86 (0.52m wide!)
    //   East Shutter Bay: x = 173.86..177.86 (4.00m wide!)
    //   East Pier: x = 177.86..178.40
    for (const [px0, px1] of [[168.80, 169.34], [173.34, 173.86], [177.86, 178.40]]) {
      addSolidBox(exteriorStatic, px0, px1, z0, z0 + 0.34, 0, shopH, slateWallMat);
      box(exteriorStatic, [px1 - px0 + 0.06, 0.44, 0.40], [(px0 + px1) * 0.5, 0.22, z0 + 0.17], maroonTrimMat);
    }
    // Concrete header lintel & steel roller-drum housing above both shutters
    box(exteriorStatic, [x1 - x0, 0.58, 0.36], [cx, shopH - 0.29, z0 + 0.17], slateWallMat);
    box(exteriorStatic, [x1 - x0 - 0.6, 0.32, 0.34], [cx, 3.04, z0 + 0.04], darkMetalMat);

    // Exact Dual-Tier Bright Yellow Signboard + Lower Projecting Canopy Awning (final_step_202.png 1:1!)
    const mainBannerTex = makeIspahaniSalesBannerTex(false);
    const mainBannerMat = new THREE.MeshStandardMaterial({
      map: mainBannerTex,
      emissive: 0xffffff,
      emissiveMap: mainBannerTex,
      emissiveIntensity: 0.22,
      roughness: 0.32,
      side: THREE.DoubleSide,
    });
    const canopyBannerTex = makeIspahaniSalesBannerTex(true);
    const canopyBannerMat = new THREE.MeshStandardMaterial({
      map: canopyBannerTex,
      emissive: 0xffffff,
      emissiveMap: canopyBannerTex,
      emissiveIntensity: 0.20,
      roughness: 0.34,
      side: THREE.DoubleSide,
    });

    // Upper Main Parapet Signboard Box (10.2m × 1.42m, sitting atop roofline!)
    box(exteriorStatic, [10.1, 1.42, 0.26], [cx, shopH + 0.94, z0 - 0.02], yellowSignSideMat);
    const upperSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(10.06, 1.38), mainBannerMat);
    upperSignPlane.position.set(cx, shopH + 0.94, z0 - 0.16);
    upperSignPlane.rotation.y = Math.PI; // Faces North (-Z) toward Upper Jessore Rd
    dynamicG.add(upperSignPlane);
    // West Altapole-facing yellow return signboard
    const sideSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 1.32), mainBannerMat);
    sideSignPlane.position.set(x0 - 0.04, shopH + 0.90, cz);
    sideSignPlane.rotation.y = -Math.PI * 0.5;
    dynamicG.add(sideSignPlane);

    // Lower Projecting Canopy / Awning overhanging shutters by 0.85m!
    box(exteriorStatic, [10.16, 0.12, 0.95], [cx, shopH - 0.02, z0 - 0.42], whiteQuoinMat);
    box(exteriorStatic, [10.16, 0.62, 0.14], [cx, shopH - 0.24, z0 - 0.88], yellowSignSideMat);
    const lowerSignPlane = new THREE.Mesh(new THREE.PlaneGeometry(10.12, 0.60), canopyBannerMat);
    lowerSignPlane.position.set(cx, shopH - 0.24, z0 - 0.96);
    lowerSignPlane.rotation.y = Math.PI;
    dynamicG.add(lowerSignPlane);
    // Recessed warm LED downlights under canopy soffit!
    for (const lx of [170.5, 172.3, 175.0, 176.8]) {
      cylinder(exteriorStatic, 0.08, 0.08, 0.03, [lx, shopH - 0.09, z0 - 0.48], warmGlowMat, 10);
    }

    // Build BOTH 3D Corrugated Forest-Green Roll-Up Shutters (individually openable & closable via [E]!)
    const buildShopShutter = (bayX0, bayX1, label, startOpen) => {
      const bayW = bayX1 - bayX0;
      const bayCx = (bayX0 + bayX1) * 0.5;
      const shutH = 2.74;
      // Vertical steel guide channels along pier sides
      box(exteriorStatic, [0.06, shutH + 0.1, 0.10], [bayX0 + 0.03, fy + shutH * 0.5, z0 + 0.05], darkMetalMat);
      box(exteriorStatic, [0.06, shutH + 0.1, 0.10], [bayX1 - 0.03, fy + shutH * 0.5, z0 + 0.05], darkMetalMat);

      // Animated shutter curtain + bottom lock bar + twin chrome handles
      const shutGroup = new THREE.Group();
      const topY = fy + shutH; // 2.96
      shutGroup.position.set(bayCx, topY, z0 + 0.05);
      const curtain = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.08, shutH, 0.08), greenShutterMat);
      curtain.position.set(0, -shutH * 0.5, 0);
      curtain.castShadow = true;
      curtain.receiveShadow = true;
      shutGroup.add(curtain);
      // Bottom locking T-rail & padlock handles (anchored at bottom edge of curtain)
      const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.04, 0.10, 0.12), darkMetalMat);
      bottomBar.position.set(0, -shutH + 0.05, -0.02);
      shutGroup.add(bottomBar);
      for (const hx of [-bayW * 0.28, bayW * 0.28]) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.08), chromeMat);
        handle.position.set(hx, -shutH + 0.12, -0.07);
        shutGroup.add(handle);
      }
      if (startOpen) shutGroup.scale.y = 0.08;
      dynamicG.add(shutGroup);

      interactiveDoors.push({
        kind: 'shutter_scale',
        label,
        group: shutGroup,
        x: bayCx,
        z: z0 - 0.2,
        open: startOpen,
        progress: startOpen ? 1 : 0,
        collider: { minX: bayX0, maxX: bayX1, minZ: z0 - 0.15, maxZ: z0 + 0.35, minY: 0, maxY: 3.05 },
      });
    };

    // West bay starts CLOSED (matches street view photo!), East bay starts OPEN so player can walk straight inside!
    buildShopShutter(169.34, 173.34, 'Ispahani Shop West Shutter', false);
    buildShopShutter(173.86, 177.86, 'Ispahani Shop East Shutter', true);

    // ULTRA-DETAILED WALKABLE ISPAHANI SALES CENTER INTERIOR!
    const shopInt = new THREE.Group();
    shopInt.name = 'IspahaniInt_SalesCenter';
    // Interior cream wall finish + emerald-green Ispahani dado band
    box(shopInt, [x1 - x0 - 0.52, 1.15, 0.04], [cx, fy + 0.58, z1 - 0.28], teaGreenMat);
    box(shopInt, [0.04, 1.15, z1 - z0 - 0.6], [x0 + 0.28, fy + 0.58, cz], teaGreenMat);
    box(shopInt, [0.04, 1.15, z1 - z0 - 0.6], [x1 - 0.28, fy + 0.58, cz], teaGreenMat);
    // Glowing ceiling LED batten tubes + spinning brass fan
    for (const lx of [171.2, 176.0]) {
      box(shopInt, [1.8, 0.05, 0.18], [lx, shopH - 0.08, cz - 1.2], brightTubeMat);
      box(shopInt, [1.8, 0.05, 0.18], [lx, shopH - 0.08, cz + 1.4], brightTubeMat);
    }
    addCeilingFan([cx, shopH - 0.04, cz]);

    // L-Shaped Glass Showcase & Mahogany Sales Counter (x=171.2..176.2, z=-508.8)
    box(shopInt, [4.8, 0.94, 0.72], [cx + 0.1, fy + 0.47, z1 - 2.35], teakWoodMat);
    box(shopInt, [4.88, 0.06, 0.78], [cx + 0.1, fy + 0.97, z1 - 2.35], creamCounterMat);
    // Illuminated front glass display showcase inside counter
    box(shopInt, [3.2, 0.56, 0.06], [cx - 0.5, fy + 0.66, z1 - 2.72], glassShowcaseMat);
    // POS Billing Monitor, Electronic Scale, Tea Jars & Cash Drawer
    box(shopInt, [0.44, 0.36, 0.07], [cx + 1.55, fy + 1.22, z1 - 2.35], darkMetalMat);
    box(shopInt, [0.36, 0.09, 0.32], [cx + 0.65, fy + 1.05, z1 - 2.30], chromeMat);
    for (let j = 0; j < 4; j++) {
      cylinder(shopInt, 0.09, 0.09, 0.24, [cx - 1.55 + j * 0.28, fy + 1.12, z1 - 2.35], j % 2 === 0 ? teaGoldMat : teaGreenMat, 10);
    }
    // Shopkeeper chair behind counter + customer wooden stool (sittable!)
    box(shopInt, [0.48, 0.46, 0.48], [cx + 1.4, fy + 0.24, z1 - 1.55], burgundySofaMat);
    box(shopInt, [0.48, 0.52, 0.08], [cx + 1.4, fy + 0.68, z1 - 1.32], burgundySofaMat);
    seats.push({ x: cx + 1.4, y: fy + 0.48, z: z1 - 1.55, yaw: Math.PI, label: 'Ispahani Shop Counter Chair' });
    cylinder(shopInt, 0.20, 0.22, 0.46, [cx - 1.4, fy + 0.23, z1 - 3.25], teakWoodMat, 10);
    seats.push({ x: cx - 1.4, y: fy + 0.48, z: z1 - 3.25, yaw: 0, label: 'Ispahani Shop Customer Stool' });

    // Floor-to-ceiling warmly backlit retail shelves along South & East walls stocked with bright Ispahani Tea & Ruchi packs!
    const packMats = [teaGreenMat, teaRedMat, teaGoldMat, teaOrangeMat];
    for (let sx = x0 + 1.35; sx <= x1 - 1.35; sx += 2.2) {
      box(shopInt, [2.0, 2.55, 0.10], [sx, fy + 1.28, z1 - 0.36], ceilingWhiteMat);
      box(shopInt, [0.08, 2.55, 0.50], [sx - 0.96, fy + 1.28, z1 - 0.55], teakWoodMat);
      box(shopInt, [0.08, 2.55, 0.50], [sx + 0.96, fy + 1.28, z1 - 0.55], teakWoodMat);
      box(shopInt, [1.88, 0.06, 0.12], [sx, fy + 2.48, z1 - 0.58], brightTubeMat);
      for (let sy = 0.52; sy <= 2.20; sy += 0.44) {
        box(shopInt, [1.92, 0.04, 0.46], [sx, fy + sy - 0.16, z1 - 0.54], whiteQuoinMat);
        for (let k = -3; k <= 3; k++) {
          const pm = packMats[Math.abs(Math.round(sx * 3 + sy * 5 + k)) % packMats.length];
          box(shopInt, [0.21, 0.28, 0.24], [sx + k * 0.25, fy + sy, z1 - 0.52], pm);
        }
      }
    }
    for (let sz = z0 + 1.4; sz <= z1 - 1.6; sz += 2.1) {
      box(shopInt, [0.10, 2.45, 1.9], [x1 - 0.36, fy + 1.24, sz], ceilingWhiteMat);
      box(shopInt, [0.12, 0.06, 1.80], [x1 - 0.60, fy + 2.38, sz], brightTubeMat);
      for (let sy = 0.52; sy <= 2.10; sy += 0.46) {
        box(shopInt, [0.46, 0.04, 1.88], [x1 - 0.56, fy + sy - 0.16, sz], whiteQuoinMat);
        for (let k = -2; k <= 2; k++) {
          const pm = packMats[Math.abs(Math.round(sz * 3 + sy * 4 + k)) % packMats.length];
          box(shopInt, [0.24, 0.28, 0.28], [x1 - 0.58, fy + sy, sz + k * 0.34], pm);
        }
      }
    }
    // Glass Beverage & Iced-Tea Visicooler on West Wall (real 2K photo front panel!)
    box(shopInt, [0.74, 2.05, 0.88], [x0 + 0.68, fy + 1.03, cz + 0.8], whiteQuoinMat);
    const coolerFront = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.94), visicoolerPhotoMat);
    coolerFront.position.set(x0 + 1.06, fy + 1.03, cz + 0.8);
    coolerFront.rotation.y = Math.PI * 0.5;
    shopInt.add(coolerFront);
    // Stacked Burlap/Jute Raw Sylhet Tea Sacks in West Front Corner
    for (let i = 0; i < 3; i++) {
      box(shopInt, [0.88, 0.34, 0.62], [x0 + 0.92, fy + 0.18 + i * 0.34, z0 + 1.65], juteMat);
      box(shopInt, [0.84, 0.34, 0.60], [x0 + 0.94, fy + 0.18 + i * 0.34, z0 + 2.38], juteMat);
    }
    // Bengali Ispahani Price List Board mounted on West interior wall
    const priceMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.05, 1.30),
      new THREE.MeshStandardMaterial({ map: makePriceBoardTex(), roughness: 0.42 }),
    );
    priceMesh.position.set(x0 + 0.31, fy + 1.85, cz - 0.9);
    priceMesh.rotation.y = Math.PI * 0.5;
    shopInt.add(priceMesh);

    mergeStaticMeshes(shopInt);
    root.add(shopInt);
    interiorGroups.push({ group: shopInt, cx, cz, maxDistSq: 48 * 48 });
  }

  // =========================================================================
  // 4. COMPOUND BOUNDARY WALL, WALL POSTERS & ICONIC STRIPED GATEHOUSE + 3D SCULPTED GATE!
  //    Wall spans x = 178.4..209.5 at z = -513.8; Gate opening x = 189.25..195.15
  // =========================================================================
  const cMinX = 178.4;
  const cMaxX = 209.5;
  const cMinZ = frontZ; // -513.8
  const cMaxZ = -466.5;
  {
    // Front Slate-Gray Boundary Wall with Maroon Plinth, Vertical Pilasters & Top Accent Band (final_step_202.png!)
    const buildFrontWallSpan = (wx0, wx1) => {
      const len = wx1 - wx0;
      const wCx = (wx0 + wx1) * 0.5;
      addSolidBox(exteriorStatic, wx0, wx1, cMinZ, cMinZ + 0.34, 0, 2.52, slateWallMat);
      box(exteriorStatic, [len + 0.04, 0.44, 0.42], [wCx, 0.22, cMinZ + 0.17], maroonTrimMat);
      box(exteriorStatic, [len + 0.06, 0.14, 0.42], [wCx, 2.54, cMinZ + 0.17], maroonTrimMat);
      const pilCount = Math.max(1, Math.round(len / 4.8));
      for (let i = 0; i <= pilCount; i++) {
        const px = wx0 + (i / pilCount) * len;
        box(exteriorStatic, [0.36, 2.66, 0.44], [px, 1.33, cMinZ + 0.17], maroonTrimMat);
      }
    };
    buildFrontWallSpan(cMinX, 188.0);
    buildFrontWallSpan(196.4, cMaxX);

    // Exact Flanking Ispahani Product Posters centered cleanly inside wall bays (ZERO pilaster overlap!)
    const addPoster = (opts, px) => {
      const mat = new THREE.MeshStandardMaterial({ map: makeWallPosterTex(opts), roughness: 0.40 });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.38, 0.06), mat);
      mesh.position.set(px, 1.48, cMinZ - 0.04);
      mesh.rotation.y = Math.PI;
      dynamicG.add(mesh);
    };
    addPoster({ title: 'মির্জাপুর চা', subtitle: 'ইস্পাহানি সেরা পাতা', bg: '#facc15', fg: '#14532d', accent: '#0f6a3b' }, 185.6);
    addPoster({ title: 'রুচি · RUCHI', subtitle: 'ইস্পাহানি ফুডস', bg: '#dc2626', fg: '#7f1d1d', accent: '#991b1b' }, 198.6);

    // Side & Rear Compound Perimeter Walls
    addSolidBox(exteriorStatic, cMaxX - 0.32, cMaxX, cMinZ, cMaxZ, 0, 2.65, slateWallMat);
    addSolidBox(exteriorStatic, cMinX, cMaxX, cMaxZ - 0.32, cMaxZ, 0, 2.65, slateWallMat);
    addSolidBox(exteriorStatic, cMinX, cMinX + 0.32, -506.4, cMaxZ, 0, 2.65, slateWallMat);

    // --- ICONIC STRIPED GATEHOUSE PORTAL (x = 188.0..196.4, exact final_step_202.png!) ---
    const addStripedPier = (px, pz, pw, pd, ph) => {
      const bands = 11;
      const bh = ph / bands;
      for (let i = 0; i < bands; i++) {
        box(exteriorStatic, [pw, bh + 0.004, pd], [px, i * bh + bh * 0.5, pz], i % 2 === 0 ? maroonTrimMat : whiteQuoinMat);
      }
      staticColliders.push({ minX: px - pw * 0.5, maxX: px + pw * 0.5, minZ: pz - pd * 0.5, maxZ: pz + pd * 0.5, minY: 0, maxY: ph });
    };
    addStripedPier(188.62, cMinZ + 0.45, 1.24, 1.62, 3.96); // West Pier
    addStripedPier(195.78, cMinZ + 0.45, 1.24, 1.62, 3.96); // East Pier (with recessed barred guard window!)

    // Recessed Barred Guard/Meter Window on inner face of East Pier (exact detail visible in final_step_202.png!)
    box(exteriorStatic, [0.10, 0.78, 0.62], [195.14, 1.72, cMinZ + 0.45], darkMetalMat);
    box(exteriorStatic, [0.06, 0.68, 0.52], [195.16, 1.72, cMinZ + 0.45], glassMat);
    for (const wz of [-0.15, 0, 0.15]) {
      box(exteriorStatic, [0.04, 0.68, 0.025], [195.10, 1.72, cMinZ + 0.45 + wz], whiteQuoinMat);
    }

    // Flat Overhanging Off-White Concrete Portal Canopy + Stepped Maroon Cornice + Warm Downlights!
    box(exteriorStatic, [9.2, 0.34, 2.15], [gateCx, 4.13, cMinZ + 0.42], whiteQuoinMat);
    box(exteriorStatic, [9.46, 0.22, 2.34], [gateCx, 4.41, cMinZ + 0.42], maroonTrimMat);
    for (const lx of [190.4, 192.2, 194.0]) {
      cylinder(exteriorStatic, 0.09, 0.09, 0.03, [lx, 3.95, cMinZ + 0.42], warmGlowMat, 10);
    }

    // Iconic Dark Slatted Metal Frame with Raised Gold "ISPAHANI HOUSE / 28, LOWER JASHORE ROAD, KHULNA" Signboard!
    const gateSignTex = makeIspahaniGateSignTex();
    const gateSignMat = new THREE.MeshStandardMaterial({
      map: gateSignTex,
      emissive: 0xffdf8e,
      emissiveMap: gateSignTex,
      emissiveIntensity: 0.24,
      roughness: 0.34,
      metalness: 0.48,
      side: THREE.DoubleSide,
    });
    const gateSign = new THREE.Mesh(new THREE.BoxGeometry(7.75, 1.78, 0.18), gateSignMat);
    gateSign.position.set(gateCx, 5.44, cMinZ + 0.05);
    gateSign.rotation.y = Math.PI;
    gateSign.castShadow = true;
    dynamicG.add(gateSign);
    box(exteriorStatic, [0.10, 1.72, 0.10], [gateCx - 3.3, 5.34, cMinZ + 0.22], darkMetalMat);
    box(exteriorStatic, [0.10, 1.72, 0.10], [gateCx + 3.3, 5.34, cMinZ + 0.22], darkMetalMat);

    // --- 100% 3D SCULPTED OPENABLE DOUBLE-LEAF DIAGONAL SWING GATE + WICKET DOOR (EXACT final_step_202.png!) ---
    // Total opening: x = 189.26 .. 195.14 (5.88m wide, split at center x = 192.20 -> two 2.92m leaves!)
    // Looking South from Upper Jessore Rd:
    //   - Left side of gate in photo = EAST leaf (x = 192.20..195.14, hinges at x = 195.12!)
    //   - Right side of gate in photo = WEST leaf (x = 189.26..192.20, hinges at x = 189.28!)
    //   - Cream diagonal sash runs from TOP-EAST (top-left in photo) to BOTTOM-WEST (bottom-right in photo)!
    const gateH = 2.72;
    const leafW = 2.91;

    // Helper to build an extruded polygon panel in XY plane (depth 0.05m)
    const addPolyPlate = (parentG, pts, mat, zOff = 0, depth = 0.048) => {
      const sh = new THREE.Shape();
      sh.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false });
      geo.translate(0, 0, zOff - depth * 0.5);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parentG.add(mesh);
    };

    // A) EAST LEAF (Left leaf when viewing from street: hinges at x = 195.12, extends -X toward 192.21!)
    // Local x = 0 at East hinge -> x = -2.91 at center split.
    // Diagonal sash line runs from (x = -0.08, y = 2.58) down to (x = -2.91, y = 1.45)!
    const eastGatePivot = new THREE.Group();
    eastGatePivot.position.set(195.12, 0.08, cMinZ + 0.45);
    const eastLeafG = new THREE.Group();
    eastGatePivot.add(eastLeafG);
    // Outer steel perimeter frame
    box(eastLeafG, [leafW, 0.09, 0.08], [-leafW * 0.5, gateH - 0.045, 0], gateMaroonSteel);
    box(eastLeafG, [leafW, 0.09, 0.08], [-leafW * 0.5, 0.045, 0], gateMaroonSteel);
    box(eastLeafG, [0.09, gateH, 0.08], [-0.045, gateH * 0.5, 0], gateMaroonSteel);
    box(eastLeafG, [0.09, gateH, 0.08], [-leafW + 0.045, gateH * 0.5, 0], gateMaroonSteel);
    // Solid Maroon Sheet Metal below the diagonal sash!
    addPolyPlate(eastLeafG, [
      [-0.08, 0.08],
      [-leafW + 0.08, 0.08],
      [-leafW + 0.08, 1.38],
      [-0.08, 2.46],
    ], gateMaroonSteel);
    // Bold 3D Cream/Beige Diagonal Sash Band!
    addPolyPlate(eastLeafG, [
      [-0.08, 2.38],
      [-leafW + 0.08, 1.24],
      [-leafW + 0.08, 1.62],
      [-0.08, 2.66],
    ], gateCreamSteel, 0, 0.065);
    // Real 3D Open Vertical Picket Grille Bars above the diagonal sash (see mansion right through them!)
    for (let bx = -0.30; bx >= -leafW + 0.24; bx -= 0.19) {
      const t = (-bx) / leafW;
      const yBot = 2.58 - t * 1.12;
      const barH = Math.max(0.12, gateH - 0.08 - yBot);
      box(eastLeafG, [0.032, barH, 0.032], [bx, yBot + barH * 0.5, 0], gateCreamSteel);
    }
    // Iconic Sculpted 3D White Diamond Ispahani Monogram Emblem centered on lower East leaf (final_step_202.png!)
    const diaX = -1.52;
    const diaY = 1.05;
    const diaOuter = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.085), whiteEmblemMat);
    diaOuter.position.set(diaX, diaY, 0);
    diaOuter.rotation.z = Math.PI * 0.25;
    eastLeafG.add(diaOuter);
    const diaInner = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.095), gateMaroonSteel);
    diaInner.position.set(diaX, diaY, 0);
    diaInner.rotation.z = Math.PI * 0.25;
    eastLeafG.add(diaInner);
    box(eastLeafG, [0.06, 0.24, 0.105], [diaX, diaY, 0], whiteEmblemMat);
    // Wicket Pedestrian Door Outline Frame & Chrome Handle integrated on East leaf!
    box(eastLeafG, [0.04, 1.88, 0.095], [-1.02, 1.02, 0], gateCreamSteel);
    box(eastLeafG, [0.04, 1.88, 0.095], [-2.02, 1.02, 0], gateCreamSteel);
    box(eastLeafG, [0.06, 0.18, 0.12], [-1.92, 1.04, -0.02], chromeMat);
    mergeStaticMeshes(eastLeafG);
    dynamicG.add(eastGatePivot);

    // B) WEST LEAF (Right leaf when viewing from street: hinges at x = 189.28, extends +X toward 192.19!)
    // Local x = 0 at West hinge -> x = +2.91 at center split.
    // Diagonal sash continues smoothly from (x = +2.91, y = 1.45) down to (x = +0.08, y = 0.22)!
    const westGatePivot = new THREE.Group();
    westGatePivot.position.set(189.28, 0.08, cMinZ + 0.45);
    const westLeafG = new THREE.Group();
    westGatePivot.add(westLeafG);
    box(westLeafG, [leafW, 0.09, 0.08], [leafW * 0.5, gateH - 0.045, 0], gateMaroonSteel);
    box(westLeafG, [leafW, 0.09, 0.08], [leafW * 0.5, 0.045, 0], gateMaroonSteel);
    box(westLeafG, [0.09, gateH, 0.08], [0.045, gateH * 0.5, 0], gateMaroonSteel);
    box(westLeafG, [0.09, gateH, 0.08], [leafW - 0.045, gateH * 0.5, 0], gateMaroonSteel);
    // Solid Maroon Lower Triangle below diagonal
    addPolyPlate(westLeafG, [
      [0.08, 0.08],
      [leafW - 0.08, 0.08],
      [leafW - 0.08, 1.32],
    ], gateMaroonSteel);
    // Solid Maroon Upper-Right Trapezoid above the diagonal grille cutout (matches final_step_202.png!)
    addPolyPlate(westLeafG, [
      [0.08, 0.92],
      [leafW - 0.08, 2.02],
      [leafW - 0.08, gateH - 0.08],
      [0.08, gateH - 0.08],
    ], gateMaroonSteel);
    // Bold 3D Cream Diagonal Sash Band!
    addPolyPlate(westLeafG, [
      [0.08, 0.14],
      [leafW - 0.08, 1.24],
      [leafW - 0.08, 1.62],
      [0.08, 0.48],
    ], gateCreamSteel, 0, 0.065);
    // Real 3D Open Trapezoidal Vertical Grille Bars between cream sash and upper maroon plate!
    for (let bx = 0.28; bx <= leafW - 0.22; bx += 0.20) {
      const t = bx / leafW;
      const yBot = 0.34 + t * 1.12;
      const yTop = 0.94 + t * 1.08;
      box(westLeafG, [0.032, Math.max(0.25, yTop - yBot), 0.032], [bx, (yBot + yTop) * 0.5, 0], gateCreamSteel);
    }
    mergeStaticMeshes(westLeafG);
    dynamicG.add(westGatePivot);

    interactiveDoors.push({
      kind: 'double_gate',
      label: 'Ispahani House Main Gate',
      leftPivot: westGatePivot,
      rightPivot: eastGatePivot,
      x: gateCx,
      z: cMinZ + 0.2,
      open: false, // Starts CLOSED so the exact diagonal gate design matches street view; [E] swings both leaves wide open!
      angle: 0,
      openAngle: Math.PI * 0.52,
      collider: { minX: 189.20, maxX: 195.20, minZ: cMinZ + 0.15, maxZ: cMinZ + 0.75, minY: 0, maxY: 3.1 },
    });
  }

  // =========================================================================
  // 5. PAVED COURTYARD, BADMINTON COURT + NET, LAWN & DRIVEWAY
  // =========================================================================
  {
    box(roadStatic, [cMaxX - cMinX, 0.10, cMaxZ - cMinZ], [(cMinX + cMaxX) * 0.5, 0.03, (cMinZ + cMaxZ) * 0.5], courtyardMat, {
      castShadow: false,
      uvScale: 4.2,
    });
    // Manicured East Lawn with Real 2K Durba Grass + Terracotta Brick Border
    box(roadStatic, [3.8, 0.08, 13.4], [207.2, 0.06, -506.2], lawnMat, { castShadow: false, uvScale: 4.5 });
    box(exteriorStatic, [0.22, 0.24, 13.6], [205.2, 0.14, -506.2], terracottaMat);

    // Crisp White Painted Badminton Court + 3D Badminton Net & Steel Posts in Forecourt (z = -511.2..-501.4)
    const cy = 0.09;
    const courtZ = -506.3;
    box(roadStatic, [13.4, 0.012, 0.08], [gateCx, cy, courtZ - 4.8], lineWhiteMat, { castShadow: false });
    box(roadStatic, [13.4, 0.012, 0.08], [gateCx, cy, courtZ + 4.8], lineWhiteMat, { castShadow: false });
    box(roadStatic, [13.4, 0.012, 0.08], [gateCx, cy, courtZ], lineWhiteMat, { castShadow: false });
    for (const lx of [gateCx - 6.7, gateCx - 6.0, gateCx, gateCx + 6.0, gateCx + 6.7]) {
      box(roadStatic, [0.08, 0.012, 9.6], [lx, cy, courtZ], lineWhiteMat, { castShadow: false });
    }
    // 3D Badminton Net Posts & Mesh across court center
    cylinder(exteriorStatic, 0.035, 0.04, 1.56, [gateCx, 0.82, courtZ - 4.9], darkMetalMat, 8);
    cylinder(exteriorStatic, 0.035, 0.04, 1.56, [gateCx, 0.82, courtZ + 4.9], darkMetalMat, 8);
    box(exteriorStatic, [0.03, 0.68, 9.6], [gateCx, 1.24, courtZ], netMat, { castShadow: false });
    box(exteriorStatic, [0.04, 0.06, 9.7], [gateCx, 1.56, courtZ], lineWhiteMat);
  }

  // =========================================================================
  // 6. HERITAGE 2-STORY TERRACOTTA-RED & WHITE COLONIAL MANSION ("ISPAHANI HOUSE")
  //    Footprint: x = 181.2..203.2 (22m wide), z = -498.5..-484.5 (14m deep)
  //    GF y = 0.45m | 2F y = 4.55m | Walkable Rooftop y = 8.75m
  //    100% WALKABLE GROUND FLOOR, U-SHAPED TEAK STAIRCASE, 2ND FLOOR, FRONT VERANDA & ROOFTOP!
  // =========================================================================
  const mx0 = 181.2;
  const mx1 = 203.2;
  const mz0 = -498.5;
  const mz1 = -484.5;
  const mCx = (mx0 + mx1) * 0.5; // 192.2
  const mCz = (mz0 + mz1) * 0.5; // -491.5
  const gfY = 0.45;
  const f2Y = 4.55;
  const roofY = 8.75;
  {
    // --- A) Raised Heritage Plinth, Entry Steps & Checkered Marble Veranda Floor ---
    box(exteriorStatic, [mx1 - mx0 + 0.5, gfY, mz1 - mz0 + 0.6], [mCx, gfY * 0.5, mCz], terracottaMat);
    box(exteriorStatic, [mx1 - mx0, 0.08, mz1 - mz0], [mCx, gfY + 0.02, mCz], marbleFloorMat, { uvScale: 2.0 });
    // Wide Heritage Marble Entry Steps leading up to Central Arched Porch (z = -499.7..-498.5)
    box(exteriorStatic, [4.2, 0.15, 1.25], [mCx, 0.075, mz0 - 0.62], terracottaMat);
    box(exteriorStatic, [3.8, 0.15, 0.82], [mCx, 0.225, mz0 - 0.40], whiteQuoinMat);
    box(exteriorStatic, [3.4, 0.15, 0.42], [mCx, 0.375, mz0 - 0.20], whiteQuoinMat);

    // --- B) TWO SYMMETRICAL 2-STORY PROJECTING HALF-OCTAGONAL CORNER TURRET BAYS (EXACT final_step_202.png!) ---
    // West Turret centered at x = 183.7, East Turret centered at x = 200.7 (projecting 1.25m forward to z = -499.75!)
    const buildOctagonalTurret = (tCx, sideSign) => {
      const tHalfW = 2.55;
      const frontFlatW = 2.35;
      const projZ = mz0 - 1.22;
      const sideX = tCx + sideSign * tHalfW;
      const innerX = tCx - sideSign * tHalfW;

      // Ground & 2nd floor hexagonal/half-octagonal floor plates inside turret alcove (walkable bay window nook!)
      const octPts = [
        [tCx - tHalfW, mz0 + 0.2],
        [tCx - frontFlatW * 0.5, projZ],
        [tCx + frontFlatW * 0.5, projZ],
        [tCx + tHalfW, mz0 + 0.2],
      ];
      const sh = new THREE.Shape();
      sh.moveTo(octPts[0][0], -octPts[0][1]);
      for (let i = 1; i < octPts.length; i++) sh.lineTo(octPts[i][0], -octPts[i][1]);
      sh.closePath();
      for (const slabY of [gfY, f2Y, roofY]) {
        const sGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false });
        sGeo.rotateX(-Math.PI / 2);
        const sMesh = new THREE.Mesh(sGeo, slabY === roofY ? whiteQuoinMat : marbleFloorMat);
        sMesh.position.y = slabY - 0.16;
        sMesh.receiveShadow = true;
        exteriorStatic.add(sMesh);
      }

      // Build the 3 faceted masonry exterior turret walls (front flat face + 2 chamfered 45-degree facets)
      const facets = [
        [octPts[0], octPts[1]],
        [octPts[1], octPts[2]],
        [octPts[2], octPts[3]],
      ];
      for (const [[ax, az], [bx, bz]] of facets) {
        const fx = (ax + bx) * 0.5;
        const fz = (az + bz) * 0.5;
        const flen = Math.hypot(bx - ax, bz - az);
        const yaw = Math.atan2(bx - ax, bz - az) - Math.PI * 0.5;

        // Lower wall sill + mid floor spandrel + upper parapet frieze (leaving real recessed colonial windows!)
        const addFacetPiece = (y0, y1, mat, thick = 0.28) => {
          const mesh = box(exteriorStatic, [flen + 0.08, y1 - y0, thick], [fx, (y0 + y1) * 0.5, fz], mat);
          mesh.rotation.y = yaw;
        };
        addFacetPiece(0.0, gfY + 0.92, terracottaMat);
        addFacetPiece(gfY + 2.82, f2Y + 0.88, terracottaMat);
        addFacetPiece(f2Y + 2.76, roofY, terracottaMat);
        // White horizontal stringcourse moldings between floors & cornice
        addFacetPiece(f2Y - 0.18, f2Y + 0.08, whiteQuoinMat, 0.38);
        addFacetPiece(roofY - 0.18, roofY + 0.10, whiteQuoinMat, 0.42);
        // Turned-baluster white rooftop parapet above turret
        addFacetPiece(roofY + 0.10, roofY + 0.92, terracottaMat, 0.24);
        addFacetPiece(roofY + 0.92, roofY + 1.08, whiteQuoinMat, 0.34);

        // Tall Colonial Recessed Windows with White Lintels/Sills, Vertical Iron Grilles & Folded White Louvered Shutters!
        for (const baseY of [gfY, f2Y]) {
          const wY = baseY + 1.85;
          const winG = new THREE.Group();
          winG.position.set(fx, wY, fz);
          winG.rotation.y = yaw;
          // Recessed dark glass + white mullions
          box(winG, [Math.min(1.22, flen * 0.62), 1.82, 0.10], [0, 0, 0.04], glassMat);
          box(winG, [Math.min(1.36, flen * 0.68), 0.14, 0.36], [0, 0.96, -0.02], whiteQuoinMat);
          box(winG, [Math.min(1.32, flen * 0.66), 0.12, 0.34], [0, -0.94, -0.02], whiteQuoinMat);
          // Wrought-iron vertical security grille bars
          for (const gx of [-0.36, -0.18, 0, 0.18, 0.36]) {
            box(winG, [0.022, 1.76, 0.022], [gx, 0, -0.04], darkMetalMat);
          }
          // Open-folded white wooden louvered shutters flanking each window (exact final_step_202.png!)
          const shW = 0.28;
          const shOff = Math.min(0.68, flen * 0.34) + shW * 0.45;
          box(winG, [shW, 1.78, 0.05], [-shOff, 0, -0.14], whiteQuoinMat);
          box(winG, [shW, 1.78, 0.05], [shOff, 0, -0.14], whiteQuoinMat);
          exteriorStatic.add(winG);
        }
      }

      // Alternating Protruding White-and-Red Rusticated Corner Quoins on EVERY Turret Vertex (exact final_step_202.png!)
      for (const [qx, qz] of octPts) {
        for (let qy = 0.35; qy < roofY + 0.95; qy += 0.46) {
          const isWhite = Math.floor(qy / 0.46) % 2 === 0;
          box(exteriorStatic, [0.36, 0.23, 0.36], [qx, qy, qz], isWhite ? whiteQuoinMat : terracottaMat);
        }
        // Rooftop finial urn above turret vertices
        cylinder(exteriorStatic, 0.12, 0.18, 0.46, [qx, roofY + 1.30, qz], whiteQuoinMat, 8);
      }
      // Solid collider around outer front of turret (keeping interior nook walkable!)
      staticColliders.push({ minX: tCx - tHalfW, maxX: tCx + tHalfW, minZ: projZ - 0.15, maxZ: mz0 - 0.90, minY: 0, maxY: roofY + 1.0 });
      staticColliders.push({ minX: Math.min(sideX, sideX - sideSign * 0.36), maxX: Math.max(sideX, sideX - sideSign * 0.36), minZ: projZ, maxZ: mz0 + 0.2, minY: 0, maxY: roofY + 1.0 });
      void innerX;
    };
    buildOctagonalTurret(183.75, -1); // West Corner Turret
    buildOctagonalTurret(200.65, 1);  // East Corner Turret

    // --- C) CENTRAL 5-BAY CURVED SEMICIRCULAR ARCHED GROUND VERANDA (x = 186.3..198.1, z = -498.5..-495.3) ---
    const gfArchXs = [186.35, 188.45, 190.55, 193.85, 195.95, 198.05];
    for (const px of gfArchXs) {
      addSolidBox(exteriorStatic, px - 0.24, px + 0.24, mz0 - 0.22, mz0 + 0.26, 0, f2Y, terracottaMat);
      // Alternating white rusticated quoin bands on every veranda pier!
      for (let qy = 0.55; qy < f2Y - 0.2; qy += 0.44) {
        box(exteriorStatic, [0.56, 0.18, 0.56], [px, qy, mz0 + 0.02], whiteQuoinMat);
      }
    }
    // TRUE CURVED ExtrudeGeometry Semicircular Arches across all 5 bays!
    const gfBays = [
      [186.59, 188.21, 3.12],
      [188.69, 190.31, 3.12],
      [190.79, 193.61, 2.78], // Wider grand central entrance arch!
      [194.09, 195.71, 3.12],
      [196.19, 197.81, 3.12],
    ];
    for (const [ax0, ax1, springY] of gfBays) {
      buildCurvedArchSpan(exteriorStatic, ax0, ax1, springY, f2Y - 0.16, mz0 + 0.02, 0.44, terracottaMat, whiteQuoinMat);
    }
    // Decorative White Circular Medallion / Ventilator Rings in the Arch Spandrels (exact final_step_202.png!)
    for (const mx of [188.45, 190.55, 193.85, 195.95]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 8, 16), whiteQuoinMat);
      ring.position.set(mx, 3.88, mz0 - 0.22);
      exteriorStatic.add(ring);
    }
    // Crisp White Cornice Belt separating Ground & 2nd Floor
    box(exteriorStatic, [12.1, 0.24, 0.68], [mCx, f2Y - 0.06, mz0 - 0.04], whiteQuoinMat);

    // --- D) SECOND-FLOOR RECESSED COLONIAL VERANDA GALLERY (100% WALKABLE AT y = 4.55m!) ---
    // Upper veranda slab (z = -498.5..-495.2) + 2nd floor main floor slab (leaving GF->2F West Stairwell open!)
    box(exteriorStatic, [12.0, 0.16, 3.5], [mCx, f2Y - 0.08, -496.85], marbleFloorMat, { uvScale: 2.0 });
    box(exteriorStatic, [12.0, 0.08, 3.5], [mCx, f2Y - 0.20, -496.85], ceilingWhiteMat);
    // Main 2nd floor interior slab split cleanly around GF->2F Stairwell Opening (x = 186.6..190.4, z = -488.9..-484.7)
    box(exteriorStatic, [5.4, 0.16, 10.7], [183.9, f2Y - 0.08, -489.85], marbleFloorMat, { uvScale: 2.0 });
    box(exteriorStatic, [12.8, 0.16, 10.7], [196.8, f2Y - 0.08, -489.85], marbleFloorMat, { uvScale: 2.0 });
    box(exteriorStatic, [3.8, 0.16, 6.4], [188.5, f2Y - 0.08, -492.0], marbleFloorMat, { uvScale: 2.0 });
    // Crisp white plaster ceiling underside on Ground Floor (NO upside-down checkered tiles on ceilings!)
    box(exteriorStatic, [5.4, 0.08, 10.7], [183.9, f2Y - 0.20, -489.85], ceilingWhiteMat);
    box(exteriorStatic, [12.8, 0.08, 10.7], [196.8, f2Y - 0.20, -489.85], ceilingWhiteMat);
    box(exteriorStatic, [3.8, 0.08, 6.4], [188.5, f2Y - 0.20, -492.0], ceilingWhiteMat);

    // Iconic 2nd-Floor White Diamond / X-Lattice Heritage Balustrade (EXACT detail from final_step_202.png!)
    box(exteriorStatic, [11.8, 0.12, 0.22], [mCx, f2Y + 0.94, mz0 - 0.04], whiteQuoinMat);
    box(exteriorStatic, [11.8, 0.12, 0.20], [mCx, f2Y + 0.08, mz0 - 0.04], whiteQuoinMat);
    for (let dx = 186.6; dx <= 197.6; dx += 0.58) {
      rodBetween(exteriorStatic, [dx, f2Y + 0.12, mz0 - 0.04], [dx + 0.55, f2Y + 0.90, mz0 - 0.04], 0.026, whiteQuoinMat, 6);
      rodBetween(exteriorStatic, [dx + 0.55, f2Y + 0.12, mz0 - 0.04], [dx, f2Y + 0.90, mz0 - 0.04], 0.026, whiteQuoinMat, 6);
    }
    staticColliders.push({ minX: 186.2, maxX: 198.2, minZ: mz0 - 0.18, maxZ: mz0 + 0.14, minY: f2Y, maxY: f2Y + 1.15 });

    // Upper-Floor Red-and-White Banded Veranda Columns + Curved Colonial Upper Arches + Fretwork!
    for (const px of gfArchXs) {
      box(exteriorStatic, [0.36, roofY - f2Y, 0.36], [px, (f2Y + roofY) * 0.5, mz0 + 0.02], terracottaMat);
      for (let qy = f2Y + 0.35; qy < roofY - 0.3; qy += 0.44) {
        box(exteriorStatic, [0.42, 0.16, 0.42], [px, qy, mz0 + 0.02], whiteQuoinMat);
      }
    }
    for (const [ax0, ax1] of [[186.55, 188.25], [188.65, 190.35], [190.75, 193.65], [194.05, 195.75], [196.15, 197.85]]) {
      const spY = (ax1 - ax0) > 2.2 ? (f2Y + 2.45) : (f2Y + 2.88);
      buildCurvedArchSpan(exteriorStatic, ax0, ax1, spY, roofY - 0.18, mz0 + 0.02, 0.34, whiteQuoinMat, terracottaMat);
    }

    // --- E) OUTER HOLLOW PERIMETER WALLS (BOTH FLOORS WALKABLE!) & INNER PARTITIONS ---
    // West, East & South solid exterior mansion walls (ground + 2nd floor)
    addSolidBox(exteriorStatic, mx0, mx0 + 0.32, mz0, mz1, 0, roofY, terracottaMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, mx1 - 0.32, mx1, mz0, mz1, 0, roofY, terracottaMat, { uvScale: 3.0 });
    addSolidBox(exteriorStatic, mx0, mx1, mz1 - 0.32, mz1, 0, roofY, terracottaMat, { uvScale: 3.0 });
    // Hollow Exterior Perimeter White Cornice Moldings ONLY (keeps BOTH stairwells, 2F checkered marble & rooftop 100% open!)
    for (const [mY, mH] of [[f2Y - 0.06, 0.22], [roofY - 0.06, 0.24]]) {
      box(exteriorStatic, [0.18, mH, mz1 - mz0 + 0.36], [mx0 - 0.08, mY, mCz], whiteQuoinMat);
      box(exteriorStatic, [0.18, mH, mz1 - mz0 + 0.36], [mx1 + 0.08, mY, mCz], whiteQuoinMat);
      box(exteriorStatic, [mx1 - mx0 + 0.36, mH, 0.18], [mCx, mY, mz1 + 0.08], whiteQuoinMat);
    }
    // Side & rear shuttered colonial windows
    for (const wy of [gfY + 1.85, f2Y + 1.85]) {
      for (const wz of [-494.5, -488.5]) {
        box(exteriorStatic, [0.16, 1.75, 1.35], [mx0 - 0.04, wy, wz], glassMat);
        box(exteriorStatic, [0.16, 1.75, 1.35], [mx1 + 0.04, wy, wz], glassMat);
      }
    }

    // Ground Floor Inner Front Wall (z = -495.2) with warm veranda stucco, dark shuttered windows & Openable Teak Main Doors
    addSolidBox(exteriorStatic, mx0 + 0.32, 191.05, -495.36, -495.04, 0, f2Y, verandaWarmMat);
    addSolidBox(exteriorStatic, 193.35, mx1 - 0.32, -495.36, -495.04, 0, f2Y, verandaWarmMat);
    box(exteriorStatic, [2.36, 1.36, 0.32], [mCx, 3.86, -495.20], verandaWarmMat);
    for (const vwx of [188.4, 196.0]) {
      box(exteriorStatic, [1.55, 1.95, 0.14], [vwx, gfY + 1.65, -495.38], glassMat);
      box(exteriorStatic, [1.68, 0.12, 0.22], [vwx, gfY + 2.68, -495.40], whiteQuoinMat);
      box(exteriorStatic, [0.32, 1.92, 0.08], [vwx - 0.90, gfY + 1.65, -495.42], teakWoodMat);
      box(exteriorStatic, [0.32, 1.92, 0.08], [vwx + 0.90, gfY + 1.65, -495.42], teakWoodMat);
    }
    // Decorative arched fanlight transom above front double doors
    buildCurvedArchSpan(exteriorStatic, 191.1, 193.3, 3.05, 4.15, -495.20, 0.34, whiteQuoinMat);
    // Openable Twin Teak Heritage Main Doors!
    const buildTeakDoor = (hingeX, dir, w, yBase, zPos) => {
      const piv = new THREE.Group();
      piv.position.set(hingeX, yBase + 0.02, zPos);
      const g = new THREE.Group();
      box(g, [w, 2.58, 0.08], [dir * w * 0.5, 1.29, 0], teakWoodMat);
      box(g, [w * 0.72, 0.92, 0.10], [dir * w * 0.5, 1.92, 0], mahoganyMat);
      box(g, [w * 0.72, 0.84, 0.10], [dir * w * 0.5, 0.68, 0], mahoganyMat);
      box(g, [0.05, 0.22, 0.14], [dir * (w - 0.12), 1.08, 0], brassGoldMat);
      mergeStaticMeshes(g);
      piv.add(g);
      dynamicG.add(piv);
      return piv;
    };
    const gfDoorL = buildTeakDoor(191.08, 1, 1.12, gfY, -495.20);
    const gfDoorR = buildTeakDoor(193.32, -1, 1.12, gfY, -495.20);
    gfDoorL.rotation.y = -Math.PI * 0.50;
    gfDoorR.rotation.y = Math.PI * 0.50;
    interactiveDoors.push({
      kind: 'double_gate',
      label: 'Ispahani House Main Heritage Door',
      leftPivot: gfDoorL,
      rightPivot: gfDoorR,
      x: mCx,
      z: -495.20,
      open: true,
      angle: 1,
      openAngle: Math.PI * 0.50,
      collider: { minX: 191.02, maxX: 193.38, minZ: -495.40, maxZ: -495.00, minY: gfY, maxY: gfY + 2.8 },
    });

    // Ground Floor Interior Wing Partition Walls (wide 2.6m arched openings into West Parlor & East Boardroom!)
    for (const partX of [186.35, 198.05]) {
      addSolidBox(exteriorStatic, partX - 0.14, partX + 0.14, -495.1, -493.0, gfY, f2Y, interiorCreamMat);
      addSolidBox(exteriorStatic, partX - 0.14, partX + 0.14, -490.2, -484.8, gfY, f2Y, interiorCreamMat);
      box(exteriorStatic, [0.30, 1.25, 2.9], [partX, 3.85, -491.6], interiorCreamMat);
    }

    // 2nd Floor Inner Front Wall (z = -495.2) with warm veranda stucco, colonial windows & Openable French Doors
    addSolidBox(exteriorStatic, mx0 + 0.32, 191.05, -495.36, -495.04, f2Y, roofY, verandaWarmMat);
    addSolidBox(exteriorStatic, 193.35, mx1 - 0.32, -495.36, -495.04, f2Y, roofY, verandaWarmMat);
    box(exteriorStatic, [2.36, 1.35, 0.32], [mCx, f2Y + 3.5, -495.20], verandaWarmMat);
    for (const vwx of [188.4, 196.0]) {
      box(exteriorStatic, [1.55, 1.95, 0.14], [vwx, f2Y + 1.65, -495.38], glassMat);
      box(exteriorStatic, [1.68, 0.12, 0.22], [vwx, f2Y + 2.68, -495.40], whiteQuoinMat);
      box(exteriorStatic, [0.32, 1.92, 0.08], [vwx - 0.90, f2Y + 1.65, -495.42], teakWoodMat);
      box(exteriorStatic, [0.32, 1.92, 0.08], [vwx + 0.90, f2Y + 1.65, -495.42], teakWoodMat);
    }
    const f2DoorL = buildTeakDoor(191.08, 1, 1.12, f2Y, -495.20);
    const f2DoorR = buildTeakDoor(193.32, -1, 1.12, f2Y, -495.20);
    f2DoorL.rotation.y = -Math.PI * 0.48;
    f2DoorR.rotation.y = Math.PI * 0.48;
    interactiveDoors.push({
      kind: 'double_gate',
      label: 'Ispahani 2nd-Floor Balcony French Doors',
      leftPivot: f2DoorL,
      rightPivot: f2DoorR,
      x: mCx,
      z: -495.20,
      open: true,
      angle: 1,
      openAngle: Math.PI * 0.48,
      collider: { minX: 191.02, maxX: 193.38, minZ: -495.40, maxZ: -495.00, minY: f2Y, maxY: f2Y + 2.8 },
    });

    // 2nd Floor Room Partitions (West Master Turret Bedroom & East MD Heritage Study — wide 2.4m doorways!)
    for (const partX of [186.35, 198.05]) {
      addSolidBox(exteriorStatic, partX - 0.14, partX + 0.14, -495.1, -493.0, f2Y, roofY, interiorCreamMat);
      addSolidBox(exteriorStatic, partX - 0.14, partX + 0.14, -490.4, -484.8, f2Y, roofY, interiorCreamMat);
      box(exteriorStatic, [0.30, 1.35, 2.7], [partX, f2Y + 3.45, -491.7], interiorCreamMat);
    }

    // --- F) GRAND SEPARATED CARVED TEAK U-SHAPED HERITAGE STAIRCASES (GF -> 2F cleanly, then 2F -> Rooftop!) ---
    // 1) West-Central Stairwell (GF 0.45m -> 2F 4.55m ONLY): x = 186.6..190.4, z = -488.9..-484.8
    // 2) East-Central Stairwell (2F 4.55m -> Rooftop 8.75m ONLY): x = 194.0..197.8, z = -488.9..-484.8
    const buildFlight = (fx0, fx1, zStart, zEnd, yStart, yEnd, steps = 11, railSide = 1) => {
      const w = fx1 - fx0;
      const cx = (fx0 + fx1) * 0.5;
      const dz = (zEnd - zStart) / steps;
      const dy = (yEnd - yStart) / steps;
      const railX = railSide > 0 ? (fx1 - 0.08) : (fx0 + 0.08);
      for (let i = 0; i < steps; i++) {
        const sy = yStart + (i + 1) * dy;
        const sz = zStart + (i + 0.5) * dz;
        box(exteriorStatic, [w, Math.abs(dy) + 0.12, Math.abs(dz) + 0.04], [cx, sy - Math.abs(dy) * 0.5, sz], teakWoodMat);
        // Carved vertical balusters supporting the teak handrail on EVERY step!
        cylinder(exteriorStatic, 0.022, 0.026, 0.90, [railX, sy + 0.45, sz], mahoganyMat, 6);
      }
      rodBetween(exteriorStatic, [railX, yStart + 0.92, zStart], [railX, yEnd + 0.92, zEnd], 0.042, mahoganyMat, 6);
    };
    // GF -> 2nd Floor U-Staircase (exits directly onto 2F Grand Gallery at x=189.4, z=-489.0!)
    buildFlight(186.7, 188.4, -488.8, -485.8, gfY, 2.50, 10, 1);
    box(exteriorStatic, [3.6, 0.18, 1.05], [188.5, 2.42, -485.32], teakWoodMat);
    buildFlight(188.6, 190.3, -485.8, -488.8, 2.50, f2Y, 10, -1);
    // 2F Guard Balustrade around open GF->2F Stairwell Edge (keeping East exit open!)
    box(exteriorStatic, [1.85, 0.08, 0.08], [187.55, f2Y + 0.92, -488.95], mahoganyMat);
    for (let bx = 186.75; bx <= 188.35; bx += 0.32) {
      cylinder(exteriorStatic, 0.022, 0.025, 0.88, [bx, f2Y + 0.46, -488.95], mahoganyMat, 6);
    }

    // 2nd Floor -> Rooftop Terrace U-Staircase (East Stairwell x = 194.1..197.7!)
    buildFlight(194.1, 195.8, -488.8, -485.8, f2Y, 6.65, 10, 1);
    box(exteriorStatic, [3.6, 0.18, 1.05], [195.9, 6.57, -485.32], teakWoodMat);
    buildFlight(196.0, 197.7, -485.8, -488.8, 6.65, roofY, 10, -1);

    // --- G) WALKABLE HERITAGE ROOFTOP (CLEAN STAIRWELL CUTOUT ABOVE EAST STAIRS!), PARAPET & BAROQUE CREST! ---
    // Roof slab + crisp white 2F ceiling underside, leaving East Stairwell (x=194.0..197.8, z=-488.9..-484.7) 100% OPEN!
    box(exteriorStatic, [12.8, 0.16, 14.0], [187.6, roofY - 0.08, mCz], courtyardMat);
    box(exteriorStatic, [5.4, 0.16, 14.0], [200.5, roofY - 0.08, mCz], courtyardMat);
    box(exteriorStatic, [3.8, 0.16, 9.6], [195.9, roofY - 0.08, -493.7], courtyardMat);
    box(exteriorStatic, [12.8, 0.08, 14.0], [187.6, roofY - 0.20, mCz], ceilingWhiteMat);
    box(exteriorStatic, [5.4, 0.08, 14.0], [200.5, roofY - 0.20, mCz], ceilingWhiteMat);
    box(exteriorStatic, [3.8, 0.08, 9.6], [195.9, roofY - 0.20, -493.7], ceilingWhiteMat);
    // Rooftop Stairwell Mumty Room cleanly framing the East Rooftop Exit (x = 193.9..197.9)!
    addSolidBox(exteriorStatic, 193.9, 194.15, -489.0, -484.6, roofY, roofY + 2.8, terracottaMat);
    addSolidBox(exteriorStatic, 197.65, 197.9, -489.0, -484.6, roofY, roofY + 2.8, terracottaMat);
    addSolidBox(exteriorStatic, 193.9, 197.9, -484.85, -484.6, roofY, roofY + 2.8, terracottaMat);
    box(exteriorStatic, [4.3, 0.22, 4.7], [195.9, roofY + 2.9, -486.8], whiteQuoinMat);
    cylinder(exteriorStatic, 0.78, 0.78, 1.45, [195.9, roofY + 3.74, -486.8], darkMetalMat, 14);

    // Real 3D Turned-Baluster White Rooftop Parapet along Front Facade (exact final_step_202.png!)
    box(exteriorStatic, [12.0, 0.14, 0.34], [mCx, roofY + 0.96, mz0 - 0.04], whiteQuoinMat);
    for (let bx = 186.7; bx <= 197.7; bx += 0.36) {
      cylinder(exteriorStatic, 0.055, 0.075, 0.86, [bx, roofY + 0.46, mz0 - 0.04], whiteQuoinMat, 8);
    }
    // Side & Rear solid heritage rooftop parapets
    addSolidBox(exteriorStatic, mx0, mx0 + 0.26, mz0, mz1, roofY, roofY + 1.02, terracottaMat);
    addSolidBox(exteriorStatic, mx1 - 0.26, mx1, mz0, mz1, roofY, roofY + 1.02, terracottaMat);
    addSolidBox(exteriorStatic, mx0, mx1, mz1 - 0.26, mz1, roofY, roofY + 1.02, terracottaMat);
    staticColliders.push({ minX: 186.2, maxX: 198.2, minZ: mz0 - 0.22, maxZ: mz0 + 0.14, minY: roofY, maxY: roofY + 1.15 });

    // ICONIC CURVED ORNAMENTAL BAROQUE WHITE PEDIMENT CREST AT ROOFTOP CENTER (exact final_step_202.png!)
    {
      const crest = new THREE.Shape();
      crest.moveTo(-2.3, 0);
      crest.lineTo(-2.3, 0.45);
      crest.bezierCurveTo(-1.8, 0.55, -1.2, 1.45, 0, 1.55);
      crest.bezierCurveTo(1.2, 1.45, 1.8, 0.55, 2.3, 0.45);
      crest.lineTo(2.3, 0);
      crest.closePath();
      const cGeo = new THREE.ExtrudeGeometry(crest, { depth: 0.32, bevelEnabled: false, curveSegments: 20 });
      cGeo.translate(0, 0, -0.16);
      const cMesh = new THREE.Mesh(cGeo, whiteQuoinMat);
      cMesh.position.set(mCx, roofY + 1.02, mz0 - 0.04);
      cMesh.castShadow = true;
      exteriorStatic.add(cMesh);
      // Recessed terracotta shield medallion inside crest + finial urns
      cylinder(exteriorStatic, 0.34, 0.34, 0.36, [mCx, roofY + 1.62, mz0 - 0.04], terracottaMat, 14);
      for (const ux of [186.35, 189.9, mCx, 194.5, 198.05]) {
        const uy = ux === mCx ? roofY + 2.82 : roofY + 1.30;
        cylinder(exteriorStatic, 0.11, 0.17, 0.48, [ux, uy, mz0 - 0.04], whiteQuoinMat, 8);
      }
    }

    // --- H) 100% FURNISHED WALKABLE GROUND-FLOOR & 2ND-FLOOR HERITAGE INTERIORS! ---
    const mansionInt = new THREE.Group();
    mansionInt.name = 'IspahaniInt_Mansion';

    // === GROUND FLOOR (y = 0.45m) ===
    // Grand Central Foyer: Crimson Carpet Runner, Carved Executive Reception Desk, Brass Chandelier & Fans
    box(mansionInt, [2.1, 0.02, 7.6], [mCx, gfY + 0.06, -491.6], crimsonCarpetMat);
    box(mansionInt, [3.6, 1.02, 0.82], [mCx + 1.4, gfY + 0.52, -487.8], mahoganyMat);
    box(mansionInt, [3.72, 0.06, 0.90], [mCx + 1.4, gfY + 1.05, -487.8], creamCounterMat);
    addChandelier(mansionInt, [mCx, f2Y - 0.18, -491.8]);
    addCeilingFan([mCx + 1.6, f2Y - 0.16, -487.5]);

    // West Turret Heritage Parlor & Drawing Room (x = 181.6..186.1)
    box(mansionInt, [3.2, 0.02, 4.4], [183.8, gfY + 0.06, -492.4], persianRugMat);
    // Plush Burgundy Chesterfield Sofa facing East + Coffee Table with Brass Tea Service (sittable!)
    box(mansionInt, [0.88, 0.44, 2.85], [182.2, gfY + 0.24, -492.4], burgundySofaMat);
    box(mansionInt, [0.22, 0.56, 2.85], [181.82, gfY + 0.66, -492.4], burgundySofaMat);
    seats.push({ x: 182.35, y: gfY + 0.48, z: -492.4, yaw: Math.PI * 0.5, label: 'Ispahani Parlor Chesterfield Sofa' });
    box(mansionInt, [0.90, 0.48, 1.55], [183.9, gfY + 0.26, -492.4], teakWoodMat);
    cylinder(mansionInt, 0.12, 0.10, 0.22, [183.9, gfY + 0.60, -492.4], brassGoldMat, 10);
    // Turret bay-window reading armchair (sittable!)
    box(mansionInt, [0.82, 0.44, 0.82], [183.75, gfY + 0.24, -498.6], burgundySofaMat);
    seats.push({ x: 183.75, y: gfY + 0.48, z: -498.6, yaw: 0, label: 'West Turret Bay-Window Chair' });
    // Antique bookshelf & Rear Ground-Floor Attached Bathroom (x = 181.6..186.1, z = -488.2..-485.0)
    box(mansionInt, [0.52, 2.35, 1.85], [181.88, gfY + 1.18, -495.8], mahoganyMat);
    box(mansionInt, [4.2, 0.04, 3.2], [183.8, gfY + 0.06, -486.6], bathAquaTileMat);
    cylinder(mansionInt, 0.18, 0.14, 0.40, [182.3, gfY + 0.22, -485.8], porcelainMat, 10);
    box(mansionInt, [0.46, 0.14, 0.58], [182.3, gfY + 0.80, -487.4], porcelainMat);
    addCeilingFan([183.8, f2Y - 0.16, -492.4]);

    // East Turret Executive Boardroom / Heritage Tea Tasting Room (x = 198.3..202.8)
    box(mansionInt, [1.55, 0.78, 4.4], [200.6, gfY + 0.40, -492.5], mahoganyMat);
    for (const czChair of [-493.8, -492.5, -491.2]) {
      box(mansionInt, [0.48, 0.46, 0.48], [199.3, gfY + 0.24, czChair], teakWoodMat);
      box(mansionInt, [0.48, 0.46, 0.48], [201.9, gfY + 0.24, czChair], teakWoodMat);
    }
    seats.push({ x: 199.3, y: gfY + 0.48, z: -492.5, yaw: Math.PI * 0.5, label: 'Ispahani Heritage Boardroom Chair' });
    // Glass-Front Ispahani Heritage Tea & Trophy Showcase Cabinet along East Wall
    box(mansionInt, [0.56, 2.45, 3.2], [202.5, gfY + 1.24, -492.5], mahoganyMat);
    for (let k = -1; k <= 1; k++) {
      box(mansionInt, [0.34, 0.36, 0.44], [202.35, gfY + 1.05, -492.5 + k * 0.88], teaGoldMat);
      box(mansionInt, [0.34, 0.36, 0.44], [202.35, gfY + 1.72, -492.5 + k * 0.88], teaGreenMat);
    }
    // Rear East Heritage Kitchen & Pantry (z = -488.2..-485.0)
    box(mansionInt, [3.8, 0.88, 0.72], [200.6, gfY + 0.45, -485.4], creamCounterMat);
    box(mansionInt, [0.74, 0.08, 0.46], [200.2, gfY + 0.92, -485.4], chromeMat);
    box(mansionInt, [0.74, 1.85, 0.74], [198.8, gfY + 0.94, -485.45], porcelainMat);
    addCeilingFan([200.6, f2Y - 0.16, -492.5]);

    // === SECOND FLOOR (y = 4.55m) ===
    // Upper Central Gallery Lounge + Chandelier + Veranda Seating
    box(mansionInt, [2.4, 0.02, 5.2], [mCx, f2Y + 0.06, -491.8], crimsonCarpetMat);
    addChandelier(mansionInt, [mCx, roofY - 0.20, -491.8]);
    // Colonial Cane Veranda Chairs out on the 2nd-floor balcony overlooking Upper Jessore Rd (sittable!)
    for (const vx of [188.0, 196.4]) {
      box(mansionInt, [0.68, 0.44, 0.68], [vx, f2Y + 0.24, -497.0], teakWoodMat);
      seats.push({ x: vx, y: f2Y + 0.48, z: -497.0, yaw: Math.PI, label: '2nd-Floor Colonial Balcony Chair' });
    }

    // West Turret Master Heritage Bedroom (Four-Poster Carved Mahogany King Bed!)
    box(mansionInt, [2.25, 0.36, 2.05], [183.4, f2Y + 0.22, -491.2], mahoganyMat);
    box(mansionInt, [2.12, 0.22, 1.92], [183.4, f2Y + 0.50, -491.2], creamLinenMat);
    box(mansionInt, [2.14, 0.24, 1.05], [183.4, f2Y + 0.52, -490.8], burgundySofaMat);
    // Four-poster corner columns + overhead canopy rails
    for (const px of [182.32, 184.48]) {
      for (const pz of [-492.18, -490.22]) {
        cylinder(mansionInt, 0.045, 0.055, 2.15, [px, f2Y + 1.15, pz], mahoganyMat, 8);
      }
    }
    seats.push({ x: 183.4, y: f2Y + 0.64, z: -491.2, yaw: 0, label: 'Master Heritage Four-Poster Bed' });
    // Antique Wardrobe & Dressing Mirror + Turret Reading Nook
    box(mansionInt, [0.62, 2.25, 1.55], [181.88, f2Y + 1.14, -487.2], mahoganyMat);
    addCeilingFan([183.8, roofY - 0.16, -491.6]);

    // East Turret Managing Director's Heritage Study & Guest Suite
    box(mansionInt, [1.85, 0.78, 0.98], [200.8, f2Y + 0.40, -493.6], mahoganyMat);
    box(mansionInt, [0.28, 0.14, 0.18], [200.2, f2Y + 0.96, -493.4], bankerGreenMat);
    box(mansionInt, [0.64, 0.46, 0.64], [200.8, f2Y + 0.24, -492.5], burgundySofaMat);
    seats.push({ x: 200.8, y: f2Y + 0.48, z: -492.5, yaw: Math.PI, label: 'Managing Director Heritage Desk Chair' });
    // Guest Bed in rear-east alcove
    box(mansionInt, [2.05, 0.34, 1.55], [201.1, f2Y + 0.20, -487.2], teakWoodMat);
    box(mansionInt, [1.95, 0.20, 1.45], [201.1, f2Y + 0.46, -487.2], creamLinenMat);
    addCeilingFan([200.6, roofY - 0.16, -491.6]);

    // Interior Glowing Ceiling Lamps offset cleanly from spinning ceiling fans (zero overlap!)
    for (const [lx, ly, lz] of [
      [183.8, f2Y - 0.14, -494.0], [200.6, f2Y - 0.14, -494.0],
      [183.8, roofY - 0.14, -493.4], [200.6, roofY - 0.14, -493.4],
    ]) {
      box(mansionInt, [0.78, 0.06, 0.78], [lx, ly, lz], warmGlowMat);
    }

    mergeStaticMeshes(mansionInt);
    root.add(mansionInt);
    interiorGroups.push({ group: mansionInt, cx: mCx, cz: mCz, maxDistSq: 56 * 56 });
  }

  // =========================================================================
  // 7. REAR M.M. ISPAHANI TEA PACKAGING ANNEX (Walkable + Openable Industrial Shutter!)
  // =========================================================================
  {
    const fx0 = 181.0, fx1 = 203.4, fz0 = -479.8, fz1 = -467.2;
    const fCx = (fx0 + fx1) * 0.5, fCz = (fz0 + fz1) * 0.5;
    const fH = 5.2;

    box(exteriorStatic, [fx1 - fx0, 0.14, fz1 - fz0], [fCx, 0.06, fCz], courtyardMat);
    box(exteriorStatic, [fx1 - fx0 + 0.5, 0.22, fz1 - fz0 + 0.5], [fCx, fH + 0.11, fCz], factoryShutterMat);
    box(exteriorStatic, [fx1 - fx0 - 2.2, 0.78, 3.0], [fCx, fH + 0.58, fCz], factoryShutterMat);

    addSolidBox(exteriorStatic, fx0, fx0 + 0.30, fz0, fz1, 0, fH, slateWallMat);
    addSolidBox(exteriorStatic, fx1 - 0.30, fx1, fz0, fz1, 0, fH, slateWallMat);
    addSolidBox(exteriorStatic, fx0, fx1, fz1 - 0.30, fz1, 0, fH, slateWallMat);
    addSolidBox(exteriorStatic, fx0, 190.0, fz0, fz0 + 0.30, 0, fH, slateWallMat);
    addSolidBox(exteriorStatic, 194.4, fx1, fz0, fz0 + 0.30, 0, fH, slateWallMat);
    box(exteriorStatic, [4.5, 1.55, 0.32], [fCx, 4.44, fz0 + 0.15], slateWallMat);
    box(exteriorStatic, [fx1 - fx0 + 0.1, 0.32, 0.36], [fCx, fH - 0.24, fz0 + 0.12], terracottaMat);

    // Openable Industrial Roll-Up Loading Shutter!
    const facShut = new THREE.Group();
    facShut.position.set(fCx, 3.68, fz0 + 0.04);
    const fCurtain = new THREE.Mesh(new THREE.BoxGeometry(4.36, 3.60, 0.10), factoryShutterMat);
    fCurtain.position.set(0, -1.80, 0);
    facShut.add(fCurtain);
    facShut.scale.y = 0.12;
    dynamicG.add(facShut);
    interactiveDoors.push({
      kind: 'shutter_scale',
      label: 'Ispahani Packaging Annex Shutter',
      group: facShut,
      x: fCx,
      z: fz0 - 0.2,
      open: true,
      progress: 1,
      collider: { minX: 189.9, maxX: 194.5, minZ: fz0 - 0.15, maxZ: fz0 + 0.35, minY: 0, maxY: 3.7 },
    });

    const facInt = new THREE.Group();
    facInt.name = 'IspahaniInt_PackagingAnnex';
    box(facInt, [14.8, 0.82, 1.1], [fCx, 0.48, fCz], machineGreenMat);
    box(facInt, [14.5, 0.08, 0.88], [fCx, 0.92, fCz], darkMetalMat);
    for (const hx of [186.5, 192.2, 197.9]) {
      cylinder(facInt, 0.68, 0.40, 1.75, [hx, 2.18, fCz], chromeMat, 12);
      box(facInt, [1.05, 1.05, 1.05], [hx, 3.35, fCz], machineGreenMat);
      box(facInt, [2.4, 0.08, 0.36], [hx, fH - 0.18, fCz - 2.6], brightTubeMat);
      box(facInt, [2.4, 0.08, 0.36], [hx, fH - 0.18, fCz + 2.6], brightTubeMat);
    }
    for (let bx = 185.6; bx <= 198.6; bx += 1.65) {
      box(facInt, [0.54, 0.40, 0.48], [bx, 1.16, fCz], cartonMat);
    }
    for (let px = 183.0; px <= 201.0; px += 3.0) {
      for (let t = 0; t < 3; t++) {
        box(facInt, [0.90, 0.56, 0.72], [px, 0.42 + t * 0.58, fz1 - 1.35], t % 2 === 0 ? teaGreenMat : cartonMat);
      }
    }
    mergeStaticMeshes(facInt);
    root.add(facInt);
    interiorGroups.push({ group: facInt, cx: fCx, cz: fCz, maxDistSq: 52 * 52 });
  }

  // =========================================================================
  // 8. AUTHENTIC EAST NEIGHBORS BRIDGING TO POLICE LINES (x=209.5..232.0, final_step_202.png left!)
  // =========================================================================
  {
    // 2-story mint-green neighboring house directly east of Ispahani wall (x=210.2..220.4)
    addSolidBox(exteriorStatic, 210.2, 220.4, -513.5, -497.0, 0, 6.8, mintNeighborMat, { uvScale: 2.8 });
    box(exteriorStatic, [10.6, 0.20, 16.9], [215.3, 3.42, -505.25], whiteQuoinMat);
    for (const wy of [1.85, 5.15]) {
      for (const wx of [212.8, 217.8]) {
        box(exteriorStatic, [1.85, 1.45, 0.16], [wx, wy, -513.56], glassMat);
      }
    }
    // 4-story Pink/Teal Commercial Building (Dutch-Bangla Bank Fast Track, x=221.2..231.4)
    addSolidBox(exteriorStatic, 221.2, 231.4, -514.2, -496.0, 0, 13.4, dbblPinkMat, { uvScale: 3.2 });
    box(exteriorStatic, [10.5, 0.62, 0.30], [226.3, 3.45, -514.32], teaGreenMat);
    for (let fl = 1; fl < 4; fl++) {
      for (const wx of [223.8, 228.8]) {
        box(exteriorStatic, [2.1, 1.55, 0.16], [wx, fl * 3.25 + 1.85, -514.26], glassMat);
      }
    }
  }

  // =========================================================================
  // 9. REAL BOTANICAL PALMS, SHADE TREES & TERRACOTTA POT PLANTS (final_step_202.png!)
  // =========================================================================
  {
    // Iconic slender tall coconut & betel-nut palms rising directly inside Ispahani House forecourt!
    botanicalFoliage?.addPalm?.(195.8, 0, -503.5, 14.8, 9101);
    botanicalFoliage?.addPalm?.(199.8, 0, -509.5, 13.6, 9102);
    botanicalFoliage?.addPalm?.(184.2, 0, -509.2, 13.2, 9103);
    botanicalFoliage?.addPalm?.(206.8, 0, -507.5, 12.8, 9104);
    botanicalFoliage?.addShadeTree?.(179.8, 0, -503.2, 0.96, 9110, { withBushes: true });
    botanicalFoliage?.addShadeTree?.(206.5, 0, -501.0, 1.05, 9111, { withBushes: true });
    botanicalFoliage?.addShadeTree?.(175.8, 0, -504.2, 0.95, 9112, { withBushes: true });
    botanicalFoliage?.addShadeTree?.(212.5, 0, -514.8, 0.84, 9113, { withBushes: false });

    // Potted terracotta plants & flowering Ixora flanking heritage porch & gatehouse
    tripoFoliage.add(KHULNA_POT_PLANT_URL, 190.1, 0.08, -499.1, 1.15, 0.4, { maxDist: 95 });
    tripoFoliage.add(KHULNA_POT_PLANT_URL, 194.3, 0.08, -499.1, 1.15, 1.8, { maxDist: 95 });
    tripoFoliage.add(TRIPO_IXORA_URL, 206.8, 0.12, -510.2, 0.88, 0.9, { maxDist: 95 });
    tripoFoliage.add(TRIPO_IXORA_URL, 206.8, 0.12, -502.5, 0.88, 2.2, { maxDist: 95 });
    // Real GPU-instanced 3D Durba grass tufts across Ispahani East Lawn!
    for (let g = 0; g < 14; g++) {
      const gx = 205.8 + (g % 2) * 2.2 + ((g * 37) % 10) * 0.06;
      const gz = -512.2 + g * 0.92;
      tripoFoliage.add(DURBA_GRASS_3D_URL, gx, 0.09, gz, 0.26 + (g % 3) * 0.04, g * 1.4, { maxDist: 58 });
    }
    tripoFoliage.add(KHULNA_KCC_DUSTBIN_URL, 180.4, 0.16, -515.1, 0.92, 0.3, { maxDist: 90 });
    tripoFoliage.build();
  }

  mergeStaticMeshes(roadStatic);
  mergeStaticMeshes(exteriorStatic);

  // =========================================================================
  // 10. STREAMING, MULTI-FLOOR WALKABLE HEIGHTS, COLLISIONS & INTERACTIONS
  // =========================================================================
  let visDistSq = 285 * 285;
  let lastShadowOn = null;
  let lastUpdateT = null;

  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - 192.0;
    const dz = playerPos.z - (-495.0);
    const want = (dx * dx + dz * dz) <= visDistSq;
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

    const nearShadow = (dx * dx + dz * dz) <= 85 * 85;
    if (lastShadowOn !== nearShadow) {
      lastShadowOn = nearShadow;
      exteriorStatic.traverse((o) => {
        if (!o.isMesh) return;
        if (o.userData._origCS === undefined) o.userData._origCS = o.castShadow;
        o.castShadow = nearShadow ? o.userData._origCS : false;
      });
    }
  }

  function findNearestDoor(pos, maxR = 4.4) {
    if (!pos || pos.x < 166 || pos.x > 212 || pos.z < -520 || pos.z > -464) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null;
    let bestD = maxR;
    for (const d of interactiveDoors) {
      const dMinY = d.collider?.minY ?? 0;
      if (Math.abs(footY - dMinY) > 1.35) continue;
      const dist = Math.hypot(pos.x - d.x, pos.z - d.z);
      if (dist < bestD) {
        bestD = dist;
        best = d;
      }
    }
    return best;
  }

  function toggleGate(pos) {
    const d = findNearestDoor(pos, 7.6);
    if (!d) return false;
    d.open = !d.open;
    return true;
  }

  function interact(pos) {
    const d = findNearestDoor(pos, 4.4);
    if (!d) return null;
    d.open = !d.open;
    return { message: `${d.label} ${d.open ? 'Opened' : 'Closed'}` };
  }

  function getPrompt(pos) {
    const d = findNearestDoor(pos, 4.4);
    if (!d) return null;
    return d.open ? `[E] Close ${d.label}` : `[E] Open ${d.label}`;
  }

  function findNearestSeat(pos) {
    if (!pos || pos.x < 168 || pos.x > 206 || pos.z < -515 || pos.z > -482) return null;
    const footY = (pos.y ?? 1.68) - 1.68;
    let best = null;
    let bestD = 1.65;
    for (const s of seats) {
      if (Math.abs(footY - (s.y - 0.48)) > 1.4) continue;
      const dist = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (dist < bestD) {
        bestD = dist;
        best = {
          seatX: s.x,
          seatZ: s.z,
          seatY: s.y,
          yaw: s.yaw,
          label: s.label,
          dist,
        };
      }
    }
    return best;
  }

  /**
   * Computes exact multi-floor walkable elevation across Ispahani Sales Center, Courtyard,
   * Mansion Ground Floor (0.45m), U-Shaped Heritage Staircase, 2nd Floor & Front Balcony (4.55m), and Rooftop (8.75m)!
   */
  function getGroundHeight(pos, isGrounded = true, velY = 0) {
    if (!pos || pos.x < 167.8 || pos.x > 232.0 || pos.z < -519.0 || pos.z > -466.0) return 0;
    const { x, z } = pos;
    const footY = (pos.y ?? 1.68) - 1.68;
    const maxStepUp = isGrounded ? 0.65 : (velY > 0 ? 0.08 : 0.42);
    let bestY = 0;
    const tryY = (y) => {
      if (y <= footY + maxStepUp && y > bestY) bestY = y;
    };

    // Front sidewalk zigzag pavers
    const zCurb = jessoreCenterZ(x) + 4.05;
    if (z >= zCurb && z <= frontZ && Math.abs(x - gateCx) >= 3.45) {
      tryY(0.16);
    }
    // Ispahani Sales Center interior tile floor
    if (x >= 168.8 && x <= 178.4 && z >= frontZ && z <= -506.4) {
      tryY(0.26);
    }
    // Courtyard ground
    if (x >= cMinX && x <= cMaxX && z >= cMinZ && z <= cMaxZ) {
      tryY(0.08);
    }
    // Mansion Entry Steps (z = -499.75..-498.5, x = 190.1..194.3)
    if (x >= 190.1 && x <= 194.3 && z >= -499.85 && z <= mz0) {
      const t = THREE.MathUtils.clamp((z - (-499.85)) / 1.35, 0, 1);
      tryY(0.08 + t * (gfY - 0.08));
    }

    // Inside Mansion Footprint (including projecting octagonal front turrets!)
    const inMainSlab = x >= mx0 && x <= mx1 && z >= mz0 && z <= mz1;
    const inWestTurret = x >= 181.2 && x <= 186.3 && z >= mz0 - 1.25 && z <= mz0;
    const inEastTurret = x >= 198.1 && x <= 203.2 && z >= mz0 - 1.25 && z <= mz0;
    if (inMainSlab || inWestTurret || inEastTurret) {
      const inWestStair = x >= 186.6 && x <= 190.4 && z >= -488.9 && z <= -484.7;
      const inEastStair = x >= 194.0 && x <= 197.8 && z >= -488.9 && z <= -484.7;
      // Ground floor
      tryY(gfY + 0.04);

      // 1) West-Central U-Staircase: GF (0.45m) -> 2nd Floor (4.55m) ONLY!
      if (inWestStair) {
        if (x >= 186.6 && x <= 188.5 && z >= -488.9 && z <= -485.75) {
          const t = THREE.MathUtils.clamp((z - (-488.8)) / 3.0, 0, 1);
          tryY(gfY + t * (2.50 - gfY));
        }
        if (z >= -485.85 && z <= -484.7) tryY(2.50);
        if (x >= 188.5 && x <= 190.4 && z >= -488.9 && z <= -485.75) {
          const t = THREE.MathUtils.clamp((-485.8 - z) / 3.0, 0, 1);
          tryY(2.50 + t * (f2Y - 2.50));
        }
      }
      // 2nd Floor & Front Colonial Balcony (open everywhere except West GF->2F stair hole!)
      if (!inWestStair) {
        tryY(f2Y + 0.04);
      }

      // 2) East-Central U-Staircase: 2nd Floor (4.55m) -> Rooftop Terrace (8.75m)!
      if (inEastStair) {
        if (x >= 194.0 && x <= 195.9 && z >= -488.9 && z <= -485.75) {
          const t = THREE.MathUtils.clamp((z - (-488.8)) / 3.0, 0, 1);
          tryY(f2Y + t * (6.65 - f2Y));
        }
        if (z >= -485.85 && z <= -484.7) tryY(6.65);
        if (x >= 195.9 && x <= 197.8 && z >= -488.9 && z <= -485.75) {
          const t = THREE.MathUtils.clamp((-485.8 - z) / 3.0, 0, 1);
          tryY(6.65 + t * (roofY - 6.65));
        }
      }
      // Rooftop Terrace (open everywhere except East 2F->Roof stair cutout!)
      if (!inEastStair) {
        tryY(roofY + 0.02);
      }
    }
    return bestY;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0, isVehicle = false) {
    if (!pos || pos.x < 167.5 || pos.x > 232.2 || pos.z < -519.0 || pos.z > -465.5) return;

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
      resolveCircleAABB(pos, radius, mx0 - 0.2, mx1 + 0.2, mz0 - 1.3, mz1 + 0.2);
      resolveCircleAABB(pos, radius, 168.6, 178.6, frontZ - 0.1, -506.2);
    }
  }

  function isInsideBuilding(pos) {
    if (!pos) return false;
    const { x, z } = pos;
    const footY = (pos.y ?? 1.68) - 1.68;
    if (x >= 168.8 && x <= 178.4 && z >= frontZ && z <= -506.4 && footY < 3.6) return true;
    if (x >= mx0 && x <= mx1 && z >= mz0 - 1.2 && z <= mz1 && footY < roofY - 0.2) return true;
    if (x >= 181.0 && x <= 203.4 && z >= -479.8 && z <= -467.2 && footY < 5.2) return true;
    return false;
  }

  function getZoneName(x, z, footY = 0) {
    if (x >= 168.8 && x <= 178.4 && z >= frontZ && z <= -506.4) {
      return 'ইস্পাহানি বিক্রয় কেন্দ্র · ISPAHANI SALES CENTER';
    }
    if (x >= mx0 && x <= mx1 && z >= mz0 - 1.3 && z <= mz1) {
      if (footY >= roofY - 0.5) return 'ISPAHANI HOUSE · HERITAGE ROOFTOP TERRACE';
      if (footY >= f2Y - 0.5) {
        return z < -495.2 ? 'ISPAHANI HOUSE · 2F COLONIAL VERANDA BALCONY' : 'ISPAHANI HOUSE · 2ND FLOOR HERITAGE SUITES';
      }
      return z < -495.2 ? 'ISPAHANI HOUSE · COLONIAL ARCHED VERANDA' : 'ISPAHANI HOUSE · GRAND HERITAGE HALL';
    }
    if (x >= 181.0 && x <= 203.4 && z >= -479.8 && z <= -467.2) {
      return 'M.M. ISPAHANI LTD. · TEA PACKAGING ANNEX';
    }
    if (x >= cMinX && x <= cMaxX && z >= cMinZ && z <= cMaxZ) {
      return 'ISPAHANI HOUSE · 28 LOWER JASHORE RD COURTYARD';
    }
    return null;
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    const isExtreme = q === 'extreme';
    const d = q === 'low' ? 190 : (q === 'medium' ? 245 : (q === 'high' ? 285 : (isExtreme ? 330 : 315)));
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
          if (mat.userData._ispBaseNS === undefined) mat.userData._ispBaseNS = mat.normalScale.x;
          const ns = mat.userData._ispBaseNS * normBoost;
          mat.normalScale.set(ns, ns);
        }
      }
      if (typeof mat?.envMapIntensity === 'number') {
        if (mat.userData._ispBaseEnv === undefined) mat.userData._ispBaseEnv = mat.envMapIntensity;
        mat.envMapIntensity = isLow ? mat.userData._ispBaseEnv * 0.65 : mat.userData._ispBaseEnv * envBoost;
      }
      mat.needsUpdate = true;
    }
  }

  function setEnvironmentMap(envTex = null) {
    tripoFoliage.setEnvironmentMap?.(envTex);
    for (const em of [glassMat, marbleFloorMat, creamCounterMat, bathAquaTileMat, greenShutterMat]) {
      em.envMap = envTex || null;
      em.needsUpdate = true;
    }
  }

  function setNightFactor(nf = 0) {
    const k = THREE.MathUtils.clamp(nf, 0, 1);
    for (const mat of nightGlowMats) {
      mat.emissiveIntensity = 0.65 + k * 1.85;
    }
  }

  function update(time, playerPos = null, skipSyncVisibility = false) {
    if (playerPos && !skipSyncVisibility) syncVisibility(playerPos);
    if (!root.visible) return;
    const dt = lastUpdateT === null ? 0.016 : THREE.MathUtils.clamp(time - lastUpdateT, 0.001, 0.05);
    lastUpdateT = time;

    const step = Math.min(1, dt * 5.8);
    for (const d of interactiveDoors) {
      if (d.kind === 'double_gate') {
        const tgt = d.open ? 1 : 0;
        if (Math.abs(tgt - d.angle) > 0.001) {
          d.angle += (tgt - d.angle) * step;
          d.leftPivot.rotation.y = -d.openAngle * d.angle;
          d.rightPivot.rotation.y = d.openAngle * d.angle;
        }
      } else if (d.kind === 'shutter_scale') {
        const tgt = d.open ? 1 : 0;
        if (Math.abs(tgt - d.progress) > 0.001) {
          d.progress += (tgt - d.progress) * step;
          d.group.scale.y = THREE.MathUtils.lerp(1.0, 0.08, d.progress);
        }
      }
    }

    const near = !playerPos || ((playerPos.x - 190) ** 2 + (playerPos.z + 498) ** 2) < 82 * 82;
    if (near) {
      for (let i = 0; i < animatedFans.length; i++) {
        animatedFans[i].rotation.y += dt * 6.8;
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
