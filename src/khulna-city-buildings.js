import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import {
  attachDerivedPBRMaps,
  upgradeReflectiveBuildingFacade,
  applyFoliageWindShader,
} from './aaa-shaders.js';
import { TALTOLA_HOUSE_OFFSET, getExpresswayTerrainY } from './khulna-geo.js';

function seeded(seed = 9187) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates paired Diffuse + Explicit Roughness maps for Thai-Glass Curtain-Wall Towers.
 * Glass cells have ultra-low roughness (#121212 -> ~0.07) so upgradeReflectiveBuildingFacade
 * activates mirror sky/skyline PMREM reflections + 3D interior-mapped parallax rooms!
 */
function createCurtainWallMaps() {
  const W = 1024;
  const H = 1024;
  const diffC = document.createElement('canvas');
  diffC.width = W;
  diffC.height = H;
  const dCtx = diffC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = W;
  roughC.height = H;
  const rCtx = roughC.getContext('2d');

  // Matte-metallic structural spandrel & mullion base
  dCtx.fillStyle = '#cbd5e1';
  dCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#969696'; // roughness ~0.59 on mullions/spandrels
  rCtx.fillRect(0, 0, W, H);

  // 4 horizontal bays x 4 floor rows per tile (high-res 1024px)
  const cols = 4;
  const rows = 4;
  const cellW = W / cols;
  const cellH = H / rows;

  const tints = [
    ['#0c3450', '#1c6b8f'], // Deep Khulna Thai sapphire glass
    ['#0a3e42', '#177977'], // Teal-emerald reflective glass
    ['#132e47', '#295d87'], // Steel-blue corporate curtain glass
    ['#103745', '#1f7085'], // Cyan-slate hotel curtain glass
  ];

  for (let r = 0; r < rows; r++) {
    const y0 = r * cellH;
    // Concrete/ACP floor spandrel band at top & bottom of each floor with crisp drip shadow
    dCtx.fillStyle = r % 2 === 0 ? '#dde4eb' : '#cbd5de';
    dCtx.fillRect(0, y0, W, 38);
    dCtx.fillStyle = '#334155';
    dCtx.fillRect(0, y0 + 35, W, 7);
    dCtx.fillStyle = 'rgba(15, 23, 42, 0.25)';
    dCtx.fillRect(0, y0 + 42, W, 6);
    rCtx.fillStyle = '#d4d4d4'; // matte concrete band (~0.83)
    rCtx.fillRect(0, y0, W, 44);

    for (let c = 0; c < cols; c++) {
      const x0 = c * cellW;
      const [cTop, cBot] = tints[(r + c) % tints.length];
      const gx = x0 + 14;
      const gy = y0 + 48;
      const gw = cellW - 28;
      const gh = cellH - 60;

      const grad = dCtx.createLinearGradient(gx, gy, gx + gw * 0.6, gy + gh);
      grad.addColorStop(0, cTop);
      grad.addColorStop(0.55, cBot);
      grad.addColorStop(1, cTop);
      dCtx.fillStyle = grad;
      dCtx.fillRect(gx, gy, gw, gh);

      // Crisp diagonal architectural sky-reflection highlight
      dCtx.fillStyle = 'rgba(212, 242, 255, 0.16)';
      dCtx.beginPath();
      dCtx.moveTo(gx + 8, gy + gh - 8);
      dCtx.lineTo(gx + gw * 0.48, gy + 8);
      dCtx.lineTo(gx + gw * 0.72, gy + 8);
      dCtx.lineTo(gx + 52, gy + gh - 8);
      dCtx.closePath();
      dCtx.fill();

      // Dark anodized aluminum sub-frame
      dCtx.strokeStyle = '#1e293b';
      dCtx.lineWidth = 5.5;
      dCtx.strokeRect(gx, gy, gw, gh);
      dCtx.lineWidth = 3.2;
      dCtx.beginPath();
      dCtx.moveTo(gx + gw * 0.5, gy);
      dCtx.lineTo(gx + gw * 0.5, gy + gh);
      dCtx.stroke();

      // Ultra-smooth mirror glass roughness (~0.05) inside window pane!
      rCtx.fillStyle = '#0d0d0d';
      rCtx.fillRect(gx + 4, gy + 4, gw - 8, gh - 8);
    }
  }

  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap, diffC };
}

/**
 * Generates paired Diffuse + Roughness maps for Khulna Residential & Apartment Buildings
 * (plaster/brick walls, recessed sliding Thai windows, grille bars, floor cornice bands).
 */
function createResidentialFacadeMaps() {
  const W = 512;
  const H = 512;
  const diffC = document.createElement('canvas');
  diffC.width = W;
  diffC.height = H;
  const dCtx = diffC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = W;
  roughC.height = H;
  const rCtx = roughC.getContext('2d');

  // Warm plaster base (tinted per building via vertex colors!)
  dCtx.fillStyle = '#eee8dc';
  dCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#dedede'; // matte plaster (~0.87)
  rCtx.fillRect(0, 0, W, H);

  // Subtle tropical weathering, concrete aggregate & monsoon damp patches
  const rnd = seeded(4411);
  for (let i = 0; i < 2400; i++) {
    const v = 205 + Math.floor(rnd() * 40);
    dCtx.fillStyle = `rgba(${v},${v - 4},${v - 9},0.24)`;
    dCtx.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 4);
  }
  for (let s = 0; s < 55; s++) {
    const sx = rnd() * W;
    const sy = rnd() * H;
    dCtx.fillStyle = `rgba(62, 58, 48, ${0.04 + rnd() * 0.07})`;
    dCtx.fillRect(sx, sy, 3 + rnd() * 8, 18 + rnd() * 54);
  }

  const cols = 4;
  const rows = 4;
  const cellW = W / cols;
  const cellH = H / rows;

  for (let r = 0; r < rows; r++) {
    const y0 = r * cellH;
    // Floor slab ledge & monsoon drip groove
    dCtx.fillStyle = '#f8f6f0';
    dCtx.fillRect(0, y0, W, 12);
    dCtx.fillStyle = 'rgba(40, 36, 30, 0.22)';
    dCtx.fillRect(0, y0 + 12, W, 4);

    for (let c = 0; c < cols; c++) {
      const x0 = c * cellW;
      const wx = x0 + 20;
      const wy = y0 + 28;
      const ww = cellW - 40;
      const wh = cellH - 48;

      // White concrete window sunshade (chajja) & sill + authentic tropical drip-stain underneath
      dCtx.fillStyle = '#d4cdc0';
      dCtx.fillRect(wx - 6, wy - 7, ww + 12, 7);
      dCtx.fillRect(wx - 4, wy + wh, ww + 8, 5);
      dCtx.fillStyle = 'rgba(48, 44, 36, 0.16)';
      dCtx.fillRect(wx - 5, wy + wh + 5, 6, 12);
      dCtx.fillRect(wx + ww - 1, wy + wh + 5, 6, 12);

      // Dark reflective sliding Thai-aluminum window glass
      const wGrad = dCtx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      wGrad.addColorStop(0, '#122c3d');
      wGrad.addColorStop(0.5, '#1e4961');
      wGrad.addColorStop(1, '#0f2433');
      dCtx.fillStyle = wGrad;
      dCtx.fillRect(wx, wy, ww, wh);

      // Center sliding mullion & subtle security grille lines
      dCtx.strokeStyle = '#cbd5e1';
      dCtx.lineWidth = 3;
      dCtx.strokeRect(wx, wy, ww, wh);
      dCtx.beginPath();
      dCtx.moveTo(wx + ww * 0.5, wy);
      dCtx.lineTo(wx + ww * 0.5, wy + wh);
      dCtx.stroke();

      dCtx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
      dCtx.lineWidth = 1.2;
      for (let gy = wy + 14; gy < wy + wh - 6; gy += 14) {
        dCtx.beginPath();
        dCtx.moveTo(wx + 2, gy);
        dCtx.lineTo(wx + ww - 2, gy);
        dCtx.stroke();
      }

      // Smooth glass roughness (~0.07) strictly on window panes!
      rCtx.fillStyle = '#121212';
      rCtx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
    }
  }

  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 16;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap, diffC };
}

/**
 * Generates a Ground-Floor Khulna Commercial Shopfront Atlas (8 authentic Bangladeshi shops wide)
 * with vivid Bengali flex signboards, corrugated steel shutters, and glass showrooms.
 */
function createGroundShopAtlas() {
  const W = 2048;
  const H = 256;
  const diffC = document.createElement('canvas');
  diffC.width = W;
  diffC.height = H;
  const ctx = diffC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = W;
  roughC.height = H;
  const rCtx = roughC.getContext('2d');

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, W, H);

  const shops = [
    { title: 'খুলনা ইলেকট্রনিক্স ও ওয়ালটন প্লাজা', sub: 'WALTON · VISION · SAMSUNG', bg: '#0f172a', acc: '#38bdf8', glass: true },
    { title: 'সুন্দরবন মডেল ফার্মেসি', sub: '২৪ ঘণ্টা ঔষধ ও সার্জিক্যাল · খুলনা', bg: '#065f46', acc: '#fde047', glass: true },
    { title: 'সাতক্ষীরা ঘোষ ডেয়ারি ও সুইটস', sub: 'খাঁটি মিষ্টি · দই · ঘি · সন্দেশ', bg: '#991b1b', acc: '#fef08a', glass: false },
    { title: 'বিকাশ · নগদ ও টেলিকম পয়েন্ট', sub: 'bKash · Nagad · ফ্লেক্সিলোড ও সিম', bg: '#be185d', acc: '#fde047', glass: false },
    { title: 'হোটেল রয়েল বিরিয়ানি ও রেস্তোরাঁ', sub: 'কাচ্চি · তেহারি · গ্রিল ও বাংলা খাবার', bg: '#7c2d12', acc: '#fed7aa', glass: true },
    { title: 'ডাকবাংলা বস্ত্রালয় ও ফ্যাশন', sub: 'শাড়ি · থ্রি-পিস · পাঞ্জাবি · খুলনা', bg: '#1e3a8a', acc: '#facc15', glass: true },
    { title: 'খুলনা হার্ডওয়্যার ও বার্জার পেইন্টস', sub: 'BERGER · রড · শাহ্ সিমেন্ট · টিন', bg: '#14532d', acc: '#86efac', glass: false },
    { title: 'ইসলামী ব্যাংক এজেন্ট ও এটিএম', sub: '24/7 ATM · ONLINE BANKING', bg: '#0f3d2e', acc: '#ffffff', glass: true },
  ];

  const sw = W / shops.length;
  for (let i = 0; i < shops.length; i++) {
    const s = shops[i];
    const x0 = i * sw;

    // Concrete pilasters left/right
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(x0, 0, 14, H);
    ctx.fillRect(x0 + sw - 14, 0, 14, H);

    // Top illuminated Bengali signboard
    ctx.fillStyle = s.bg;
    ctx.fillRect(x0 + 10, 12, sw - 20, 68);
    ctx.strokeStyle = s.acc;
    ctx.lineWidth = 4;
    ctx.strokeRect(x0 + 13, 15, sw - 26, 62);

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 21px "Noto Sans Bengali", "Segoe UI", sans-serif';
    ctx.fillText(s.title, x0 + sw * 0.5, 42, sw - 36);
    ctx.fillStyle = s.acc;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(s.sub, x0 + sw * 0.5, 65, sw - 36);

    if (s.glass) {
      // Reflective glass showroom front with warm display interior
      const gGrad = ctx.createLinearGradient(x0 + 20, 88, x0 + sw - 20, H - 8);
      gGrad.addColorStop(0, '#133145');
      gGrad.addColorStop(0.5, '#25536e');
      gGrad.addColorStop(1, '#1a2e3b');
      ctx.fillStyle = gGrad;
      ctx.fillRect(x0 + 18, 88, sw - 36, H - 96);

      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.strokeRect(x0 + 18, 88, sw - 36, H - 96);
      ctx.beginPath();
      ctx.moveTo(x0 + sw * 0.5, 88);
      ctx.lineTo(x0 + sw * 0.5, H - 8);
      ctx.stroke();

      rCtx.fillStyle = '#141414';
      rCtx.fillRect(x0 + 20, 90, sw - 40, H - 100);
    } else {
      // Half-open corrugated steel shutter + warm sweet-shop counter
      ctx.fillStyle = '#475569';
      ctx.fillRect(x0 + 18, 88, sw - 36, H - 96);
      for (let sy = 92; sy < H - 10; sy += 8) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x0 + 18, sy, sw - 36, 3);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(x0 + 18, sy + 4, sw - 36, 3);
      }
      rCtx.fillStyle = '#707070';
      rCtx.fillRect(x0 + 18, 88, sw - 36, H - 96);
    }
  }

  const map = new THREE.CanvasTexture(diffC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughC);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

/** Rooftop & BSN V7.2 Petrol-Pump / Highway Restaurant Bengali Signage Atlas (4 vertical slots) */
function createRooftopBillboardTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  const ads = [
    { bg: '#b91c1c', fg: '#ffffff', sub: '#fde047', t1: 'শাহ্ সিমেন্ট · নির্মাণে অবিচল', t2: 'SHAH CEMENT · KHULNA METRO' },
    { bg: '#0369a1', fg: '#ffffff', sub: '#bae6fd', t1: 'খুলনা সিটি কমার্শিয়াল টাওয়ার', t2: 'DAKBANGLA · SHIB BARI · KDA AVE' },
    { bg: '#1d4ed8', fg: '#ffffff', sub: '#fde047', t1: 'অকটেন · পেট্রোল · ডিজেল', t2: 'খুলনা ফিলিং স্টেশন · ২৪ ঘণ্টা খোলা' },
    { bg: '#831843', fg: '#ffffff', sub: '#fef08a', t1: 'খুলনা হাইওয়ে হোটেল অ্যান্ড রেস্তোরাঁ', t2: 'বিরিয়ানি · ভাত · মাছ · স্পেশাল চা' },
  ];
  for (let i = 0; i < 4; i++) {
    const y0 = i * 128;
    const a = ads[i];
    ctx.fillStyle = a.bg;
    ctx.fillRect(0, y0, 512, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, y0 + 6, 500, 116);
    ctx.fillStyle = a.fg;
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px "Noto Sans Bengali", "Segoe UI", sans-serif';
    ctx.fillText(a.t1, 256, y0 + 56, 476);
    ctx.fillStyle = a.sub;
    ctx.font = 'bold 19px "Noto Sans Bengali", sans-serif';
    ctx.fillText(a.t2, 256, y0 + 96, 476);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createTreeFoliageTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(6029);
  ctx.fillStyle = '#2d5a27';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 280; i++) {
    const g = 75 + Math.floor(rnd() * 68);
    const r = 34 + Math.floor(rnd() * 36);
    ctx.fillStyle = `rgb(${r}, ${g}, ${24 + Math.floor(rnd() * 24)})`;
    ctx.beginPath();
    ctx.ellipse(rnd() * 256, rnd() * 256, 7 + rnd() * 11, 4 + rnd() * 7, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function pointToSegDistSq(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz;
  const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0;
  const dx = px - (ax + vx * t);
  const dz = pz - (az + vz * t);
  return dx * dx + dz * dz;
}

function pointInFlatPoly(x, z, flat) {
  let inside = false;
  const n = flat.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const xi = flat[i];
    const zi = flat[i + 1];
    const xj = flat[j];
    const zj = flat[j + 1];
    const intersect = ((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function pushColoredBox(list, sizeX, sizeY, sizeZ, cx, cy, cz, rotY, colorHex, uvScaleX = 1, uvScaleY = 1, uvOffsetY = 0, uvRangeY = 1) {
  const g = new THREE.BoxGeometry(sizeX, sizeY, sizeZ).toNonIndexed();
  const pos = g.attributes.position;
  const norm = g.attributes.normal;
  const uv = g.attributes.uv;

  // World-scaled UVs on vertical walls so window bays & floors match real meters!
  for (let i = 0; i < pos.count; i++) {
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    if (Math.abs(ny) > 0.5) {
      uv.setXY(i, (pos.getX(i) / Math.max(1, sizeX) + 0.5) * uvScaleX, (pos.getZ(i) / Math.max(1, sizeZ) + 0.5) * uvScaleY);
    } else {
      const u0 = uv.getX(i);
      const v0 = uv.getY(i);
      const wallSpan = Math.abs(nx) > 0.5 ? sizeZ : sizeX;
      uv.setXY(
        i,
        u0 * Math.max(1, Math.round(wallSpan / 13.2)) * uvScaleX,
        uvOffsetY + v0 * uvRangeY * uvScaleY
      );
    }
  }

  if (rotY) g.rotateY(rotY);
  g.translate(cx, cy, cz);

  const col = new THREE.Color(colorHex);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  list.push(g);
}

function pushColoredCyl(list, rTop, rBot, h, segs, cx, cy, cz, colorHex) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs).toNonIndexed();
  g.translate(cx, cy, cz);
  const pos = g.attributes.position;
  const col = new THREE.Color(colorHex);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  list.push(g);
}

/**
 * Chunk-streamed, high-graphics Khulna City Buildings & Street Foliage System.
 * Populates the 101 spatial chunks of Khulna City with reflective Thai-glass commercial towers,
 * balcony apartments, ground-floor Bengali shops, rooftop water tanks/billboards, and lush trees,
 * while strictly respecting all existing hero landmarks, corridors, roads, parks, and rivers.
 */
export function createKhulnaCityBuildingsSystem(parentGroup, worldData, skySystem, materialUniforms, isInWaterFn) {
  const rootGroup = new THREE.Group();
  rootGroup.name = 'KhulnaCityReflectiveBuildings';
  parentGroup.add(rootGroup);

  const skyUniforms = skySystem?.sharedUniforms || null;
  const initEnvTex = skySystem?.getEnvTexture?.() || null;
  const chunkSize = worldData.meta?.chunkSize || 240;

  // 1. Shared PBR Reflective Materials (only 6 materials across the entire city -> minimal draw calls!)
  const curtainMaps = createCurtainWallMaps();
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: curtainMaps.map,
    roughnessMap: curtainMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.12,
    envMap: initEnvTex,
    envMapIntensity: 1.95,
    vertexColors: true,
  });
  attachDerivedPBRMaps(curtainMat, curtainMaps.map, { strength: 1.4, roughBase: 0.4, normalScale: 0.42 });
  // Preserve explicit glass roughnessMap after attachDerivedPBRMaps!
  curtainMat.roughnessMap = curtainMaps.roughnessMap;
  curtainMat.userData.pbrRoughnessMap = curtainMaps.roughnessMap;
  upgradeReflectiveBuildingFacade(curtainMat, skyUniforms, {
    roomWidth: 3.35,
    roomHeight: 3.35,
    roomDepth: 3.4,
    glassMetalness: 0.42,
  });

  const resMaps = createResidentialFacadeMaps();
  const residentialMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: resMaps.map,
    roughnessMap: resMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
    envMap: initEnvTex,
    envMapIntensity: 1.65,
    vertexColors: true,
  });
  attachDerivedPBRMaps(residentialMat, resMaps.map, { strength: 1.7, roughBase: 0.82, normalScale: 0.52 });
  residentialMat.roughnessMap = resMaps.roughnessMap;
  residentialMat.userData.pbrRoughnessMap = resMaps.roughnessMap;
  upgradeReflectiveBuildingFacade(residentialMat, skyUniforms, {
    roomWidth: 3.30,
    roomHeight: 3.15,
    roomDepth: 3.0,
    glassMetalness: 0.28,
  });

  const shopMaps = createGroundShopAtlas();
  const shopMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: shopMaps.map,
    roughnessMap: shopMaps.roughnessMap,
    roughness: 1.0,
    metalness: 0.08,
    envMap: initEnvTex,
    envMapIntensity: 1.45,
    emissive: 0xfff1d0,
    emissiveMap: shopMaps.map,
    emissiveIntensity: 0.14,
    vertexColors: true,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.14,
    envMapIntensity: 0.85,
    vertexColors: true,
  });

  const billboardTex = createRooftopBillboardTexture();
  const billboardMat = new THREE.MeshStandardMaterial({
    map: billboardTex,
    emissive: 0xffffff,
    emissiveMap: billboardTex,
    emissiveIntensity: 0.22,
    roughness: 0.48,
    metalness: 0.08,
    side: THREE.DoubleSide,
    vertexColors: true,
  });

  const canopyTex = createTreeFoliageTexture();
  const canopyMat = new THREE.MeshStandardMaterial({
    map: canopyTex,
    roughness: 0.76,
    metalness: 0.02,
    envMapIntensity: 0.45,
    vertexColors: true,
  });
  applyFoliageWindShader(canopyMat, materialUniforms);

  // 1b. Load High-Detail 6-Variant Blender 3D Khulna Building Kit (195 KB Draco+WebP GLB)
  //     Replaces boxy facades with real 3D recessed windows, chajjas, balconies, shutters & tin roofs!
  const KIT_SPECS = {
    Khulna_Apt_5Story: { baseW: 12.0, baseD: 10.0, baseH: 16.5 },
    Khulna_Shop_Plaza_4Story: { baseW: 12.0, baseD: 10.0, baseH: 13.5 },
    Khulna_BSN_Hotel_2Story: { baseW: 12.0, baseD: 10.0, baseH: 7.4 },
    Khulna_Corner_Tower_6Story: { baseW: 12.0, baseD: 10.0, baseH: 20.0 },
    Khulna_Heritage_House_3Story: { baseW: 11.4, baseD: 9.6, baseH: 10.0 },
    Khulna_Tin_Shop_1Story: { baseW: 10.0, baseD: 7.0, baseH: 3.6 },
  };
  const MAX_FAR_INST = 680;
  const MAX_NEAR_INST = 96;
  let kitPrototypes = null; // { [protoName]: [{ geometry, material, tintable, isGlass }] }
  let globalKitPools = null; // { [protoName]: [{ farInst, nearInst, tintable, isGlass }] }
  const kitAllMats = [];
  const kitEmissiveMats = [];
  let activeQualityMode = 'high';
  let activeSoftwareFast = false;
  let lastPlayerX = 0;
  let lastPlayerZ = 0;
  let lastKitSyncKey = '';

  const trimKitMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.16,
    envMap: initEnvTex,
    envMapIntensity: 0.55,
    vertexColors: true,
  });
  kitAllMats.push(trimKitMat);

  function toVertexColoredTrimGeo(srcGeo, srcMat) {
    const raw = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
    if (!raw.getAttribute('normal')) raw.computeVertexNormals();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', raw.getAttribute('position').clone());
    g.setAttribute('normal', raw.getAttribute('normal').clone());
    const count = g.getAttribute('position').count;
    const cols = new Float32Array(count * 3);
    const c = srcMat?.color || new THREE.Color(0xdbe1e8);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    raw.dispose();
    return g;
  }

  function initGlobalKitPools() {
    if (!kitPrototypes || globalKitPools) return;
    globalKitPools = {};
    const identity = new THREE.Matrix4();
    const white = new THREE.Color(0xffffff);
    for (const [protoName, parts] of Object.entries(kitPrototypes)) {
      const list = [];
      for (let pi = 0; pi < parts.length; pi++) {
        const part = parts[pi];
        const farInst = new THREE.InstancedMesh(part.geometry, part.material, MAX_FAR_INST);
        farInst.name = `Khulna3DFar_${protoName}_${pi}`;
        farInst.castShadow = false;
        farInst.receiveShadow = true;
        farInst.frustumCulled = false;
        farInst.matrixAutoUpdate = false;
        farInst.updateMatrix();
        farInst.count = 0;
        farInst.visible = false;
        if (part.tintable) {
          farInst.setMatrixAt(0, identity);
          farInst.setColorAt(0, white);
          farInst.instanceColor.needsUpdate = true;
        }
        rootGroup.add(farInst);

        let nearInst = null;
        if (!part.isGlass) {
          nearInst = new THREE.InstancedMesh(part.geometry, part.material, MAX_NEAR_INST);
          nearInst.name = `Khulna3DNear_${protoName}_${pi}`;
          nearInst.castShadow = true;
          nearInst.receiveShadow = true;
          nearInst.frustumCulled = false;
          nearInst.matrixAutoUpdate = false;
          nearInst.updateMatrix();
          nearInst.count = 0;
          nearInst.visible = false;
          if (part.tintable) {
            nearInst.setMatrixAt(0, identity);
            nearInst.setColorAt(0, white);
            nearInst.instanceColor.needsUpdate = true;
          }
          rootGroup.add(nearInst);
        }
        list.push({ farInst, nearInst, tintable: part.tintable, isGlass: part.isGlass });
      }
      globalKitPools[protoName] = list;
    }
    lastKitSyncKey = '';
    syncGlobalKitInstances(lastPlayerX, lastPlayerZ, activeQualityMode, true);
  }

  const _poolCol = new THREE.Color();
  function syncGlobalKitInstances(playerX, playerZ, qualityMode = activeQualityMode, force = false) {
    if (!globalKitPools) return;
    const isLow = qualityMode === 'low' || activeSoftwareFast;
    const maxDist = qualityMode === 'low' ? 175 : (qualityMode === 'medium' ? 225 : (qualityMode === 'high' ? 280 : 340));
    const maxDistSq = maxDist * maxDist;
    const shadowDist = isLow ? 0 : (qualityMode === 'medium' ? 42 : (qualityMode === 'high' ? 48 : 54));
    const shadowDistSq = shadowDist * shadowDist;
    const bxBucket = Math.floor(playerX / 20);
    const bzBucket = Math.floor(playerZ / 20);
    const syncKey = `${bxBucket},${bzBucket},${maxDist},${shadowDist}`;
    if (!force && syncKey === lastKitSyncKey) return;
    lastKitSyncKey = syncKey;

    const farBuckets = new Map();
    const nearBuckets = new Map();
    for (const protoName of Object.keys(globalKitPools)) {
      farBuckets.set(protoName, []);
      nearBuckets.set(protoName, []);
    }

    for (const ck of activeChunkKeys) {
      const entry = chunkCache.get(ck);
      const list = entry?.kitPlacements;
      if (!list || !list.length) continue;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        const dx = p.x - playerX;
        const dz = p.z - playerZ;
        const dSq = dx * dx + dz * dz;
        if (dSq > maxDistSq) continue;
        if (!isLow && dSq <= shadowDistSq) {
          const nearArr = nearBuckets.get(p.protoName);
          if (nearArr && nearArr.length < MAX_NEAR_INST) {
            nearArr.push(p);
            continue;
          }
        }
        const farArr = farBuckets.get(p.protoName);
        if (farArr && farArr.length < MAX_FAR_INST) {
          farArr.push(p);
        }
      }
    }

    for (const [protoName, parts] of Object.entries(globalKitPools)) {
      const farItems = farBuckets.get(protoName) || [];
      const nearItems = nearBuckets.get(protoName) || [];
      for (let pi = 0; pi < parts.length; pi++) {
        const { farInst, nearInst, tintable } = parts[pi];
        if (!nearInst) {
          // Glass shares everything into farInst (never casts shadows anyway)
          const total = Math.min(MAX_FAR_INST, farItems.length + nearItems.length);
          farInst.count = total;
          farInst.visible = total > 0;
          let idx = 0;
          for (let k = 0; k < nearItems.length && idx < MAX_FAR_INST; k++, idx++) {
            farInst.setMatrixAt(idx, nearItems[k].matrix);
          }
          for (let k = 0; k < farItems.length && idx < MAX_FAR_INST; k++, idx++) {
            farInst.setMatrixAt(idx, farItems[k].matrix);
          }
          if (total > 0) farInst.instanceMatrix.needsUpdate = true;
          continue;
        }

        farInst.count = farItems.length;
        farInst.visible = farItems.length > 0;
        for (let k = 0; k < farItems.length; k++) {
          farInst.setMatrixAt(k, farItems[k].matrix);
          if (tintable) {
            _poolCol.setHex(farItems[k].tintHex);
            farInst.setColorAt(k, _poolCol);
          }
        }
        if (farItems.length > 0) {
          farInst.instanceMatrix.needsUpdate = true;
          if (tintable && farInst.instanceColor) farInst.instanceColor.needsUpdate = true;
        }

        nearInst.count = nearItems.length;
        nearInst.visible = nearItems.length > 0;
        for (let k = 0; k < nearItems.length; k++) {
          nearInst.setMatrixAt(k, nearItems[k].matrix);
          if (tintable) {
            _poolCol.setHex(nearItems[k].tintHex);
            nearInst.setColorAt(k, _poolCol);
          }
        }
        if (nearItems.length > 0) {
          nearInst.instanceMatrix.needsUpdate = true;
          if (tintable && nearInst.instanceColor) nearInst.instanceColor.needsUpdate = true;
        }
      }
    }
  }

  const kitLoader = createConfiguredGLTFLoader();
  kitLoader.load(
    './assets/khulna_buildings_kit.glb',
    (gltf) => {
      const extracted = {};
      const matCloneCache = new Map();
      const useEnv = activeQualityMode !== 'low' && !activeSoftwareFast;
      const getSharedKitMat = (srcMat) => {
        if (!srcMat) return trimMat;
        if (matCloneCache.has(srcMat)) return matCloneCache.get(srcMat);
        const m = srcMat.clone();
        const mName = m.name || '';
        const isGlass = mName.includes('Glass');
        if (isGlass) {
          m.roughness = 0.06;
          m.metalness = 0.28;
          m.envMap = useEnv ? (skySystem?.getEnvTexture?.() || initEnvTex) : null;
          m.envMapIntensity = useEnv ? 1.85 : 0.0;
        } else {
          m.envMap = useEnv ? (skySystem?.getEnvTexture?.() || initEnvTex) : null;
          m.envMapIntensity = useEnv ? 0.50 : 0.0;
        }
        if (m.emissive && m.emissiveIntensity > 0) {
          m.userData._baseEmissive = m.emissiveIntensity;
          kitEmissiveMats.push(m);
        }
        kitAllMats.push(m);
        matCloneCache.set(srcMat, m);
        return m;
      };

      const TRIM_MERGE_NAMES = new Set([
        'Kit_Concrete',
        'Kit_Steel',
        'Kit_Tank',
        'Kit_Red',
        'Kit_TarpBlue',
        'Kit_AwnRed',
      ]);

      for (const protoName of Object.keys(KIT_SPECS)) {
        const node = gltf.scene.getObjectByName(protoName);
        if (!node) continue;
        const parts = [];
        const trimSubGeos = [];
        node.updateWorldMatrix(true, true);
        const invNodeMat = new THREE.Matrix4().copy(node.matrixWorld).invert();
        node.traverse((child) => {
          if (!child.isMesh || !child.geometry) return;
          const rel = new THREE.Matrix4().multiplyMatrices(invNodeMat, child.matrixWorld);
          const srcMat = Array.isArray(child.material) ? child.material[0] : child.material;
          const mName = srcMat?.name || '';
          if (TRIM_MERGE_NAMES.has(mName) && !srcMat?.map) {
            const g = toVertexColoredTrimGeo(child.geometry, srcMat);
            g.applyMatrix4(rel);
            trimSubGeos.push(g);
            return;
          }
          const geo = child.geometry.clone();
          geo.applyMatrix4(rel);
          const tintable = mName.includes('Kit_Plaster') || mName.includes('Kit_BSNPink');
          const isGlass = mName.includes('Glass');
          parts.push({
            geometry: geo,
            material: getSharedKitMat(srcMat),
            tintable,
            isGlass,
          });
        });
        if (trimSubGeos.length) {
          const mergedTrim = mergeGeometries(trimSubGeos, false);
          for (let i = 0; i < trimSubGeos.length; i++) trimSubGeos[i].dispose();
          if (mergedTrim) {
            parts.push({
              geometry: mergedTrim,
              material: trimKitMat,
              tintable: false,
              isGlass: false,
            });
          }
        }
        if (parts.length) extracted[protoName] = parts;
      }
      kitPrototypes = extracted;
      initGlobalKitPools();
    },
    undefined,
    (err) => console.warn('Could not load khulna_buildings_kit.glb', err)
  );
  // 2. Fast Spatial Road Grid (cell = 32m) so NO building or tree ever overlaps any Khulna road!
  const roadCellSize = 32;
  const roadGrid = new Map();
  const majorJunctions = [];
  for (const r of worldData.roads) {
    const pts = r.p;
    if (!pts || pts.length < 4) continue;
    const hw = (r.w || 6.0) * 0.5 + (r.t <= 2 ? 2.4 : 1.75);
    const isMajor = r.t <= 2;
    for (let i = 0; i < pts.length - 2; i += 2) {
      const ax = pts[i];
      const az = pts[i + 1];
      const bx = pts[i + 2];
      const bz = pts[i + 3];
      if (isMajor && i === 0) majorJunctions.push([ax, az]);
      const minX = Math.min(ax, bx) - hw - 18;
      const maxX = Math.max(ax, bx) + hw + 18;
      const minZ = Math.min(az, bz) - hw - 18;
      const maxZ = Math.max(az, bz) + hw + 18;
      const c0x = Math.floor(minX / roadCellSize);
      const c1x = Math.floor(maxX / roadCellSize);
      const c0z = Math.floor(minZ / roadCellSize);
      const c1z = Math.floor(maxZ / roadCellSize);
      const seg = { ax, az, bx, bz, hw, roadType: r.t, yaw: Math.atan2(bx - ax, bz - az) };
      for (let gx = c0x; gx <= c1x; gx++) {
        for (let gz = c0z; gz <= c1z; gz++) {
          const gk = `${gx},${gz}`;
          let arr = roadGrid.get(gk);
          if (!arr) {
            arr = [];
            roadGrid.set(gk, arr);
          }
          arr.push(seg);
        }
      }
    }
  }

  // Park / Field polygons from worldData.greens
  const greenPolys = (worldData.greens || []).map((gr) => {
    const flat = gr.p;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < flat.length; i += 2) {
      if (flat[i] < minX) minX = flat[i];
      if (flat[i] > maxX) maxX = flat[i];
      if (flat[i + 1] < minZ) minZ = flat[i + 1];
      if (flat[i + 1] > maxZ) maxZ = flat[i + 1];
    }
    return { flat, minX: minX - 3, maxX: maxX + 3, minZ: minZ - 3, maxZ: maxZ + 3 };
  });

  // Hero corridor polylines that already have custom hand-crafted roadside buildings
  const heroCorridorSegs = [
    // South Central Road (Haji Mohsin -> Altapole & West through Pioneer College -> Char Rasta More)
    [0.0, -337.0, 58.7, -319.5, 30.0],
    [58.7, -319.5, 158.0, -296.0, 30.0],
    [0.0, -337.0, -180.3, -388.5, 32.0],
    [-180.3, -388.5, -246.0, -387.5, 28.0],
    // Babu Khan Road (Char Rasta South -> Char Rasta More -> Commerce College -> Upper Jessore Rd)
    [-187.0, -286.0, -180.3, -388.5, 28.0],
    [-180.3, -388.5, -161.6, -549.8, 34.0],
    // Upper Jessore Rd Link (Commerce College Babu Khan More -> Circuit House Maidan বড় মাঠ)
    [-165.0, -515.0, -90.0, -517.6, 26.0],
    // Haji Mohsin Road North Extension -> Upper Jessore Rd
    [0.0, -337.0, -4.0, -517.5, 26.0],
    // Khan Jahan Ali Road (Royal More -> PTI More -> Babu Khan -> Kaborkhana -> Alia Approach)
    [-655.0, -254.0, -516.0, -168.0, 32.0],
    [-516.0, -168.0, -384.0, -90.0, 32.0],
    [-242.0, 30.0, -182.0, 93.0, 32.0],
    [-182.0, 93.0, -12.0, 107.0, 32.0],
    [-12.0, 107.0, 55.0, 145.0, 32.0],
    // KDA Avenue (Royal More -> Satrasta More -> Moylapota link, full 315m corridor)
    [-716.8, -284.0, -1030.0, -292.0, 44.0],
    [-1030.0, -292.0, -1148.0, -292.0, 38.0],
  ];

  const tOx = TALTOLA_HOUSE_OFFSET.x;
  const tOz = TALTOLA_HOUSE_OFFSET.z;

  function isInHeroSafeZone(x, z, pad = 0) {
    // 1. Taltola House & Taltola Hospital Cross Rd
    if (x > tOx - 46 - pad && x < tOx + 54 + pad && z > tOz - 66 - pad && z < tOz + 68 + pad) return true;
    // 2. Haji Mohsin Road (North, Central & South)
    if (x > -48 - pad && x < 48 + pad && z > -354 - pad && z < 145 + pad) return true;
    // 2b. Char Rasta More, Govt. Pioneer Women's College (South side), Azam Khan Govt. Commerce College & South Central / Babu Khan Rd Block (+ West/North/South/Altapole 1:1 Horizons!)
    if (x > -248 - pad && x < 34 + pad && z > -546 - pad && z < -296 + pad) return true;
    if (x >= 28 - pad && x <= 198 + pad && z >= -346 - pad && z <= -278 + pad) return true;
    if ((x + 180.3) ** 2 + (z + 388.5) ** 2 < (56 + pad) ** 2) return true;
    // 3. Alia Madrasah & Khulna Model Mosque Campus
    if (x > 120 - pad && x < 270 + pad && z > 42 - pad && z < 252 + pad) return true;
    // 4. Altapole Lane, Enterable Houses, 6-Story Head Tower & Opposite Goli
    if (x > 134 - pad && x < 234 + pad && z > -532 - pad && z < -278 + pad) return true;
    // 5. Khulna Circuit House, Circuit House Maidan (.glb), Judge Court & District Stadium
    if (x > -78 - pad && x < 222 + pad && z > -944 - pad && z < -482 + pad) return true;
    // 5b. Khulna Zilla School (1885), Back Road K.D. Ghos Rd, DC/SP Residence Frontage & East Collectorate Block
    if (x > 316 - pad && x < 538 + pad && z > -702 - pad && z < -520 + pad) return true;
    // 5c. Town Jaam-E-Mosque (টাউন জামে মসজিদ · K.D. Ghosh Rd, between Ghosh Pukur & Zilla School)
    if (x > 270 - pad && x < 344 + pad && z > -756 - pad && z < -664 + pad) return true;
    // 6. Shaheed Hadis Park
    if (x > -394 - pad && x < -256 + pad && z > -972 - pad && z < -826 + pad) return true;
    // 7. PTI More, Govt. Coronation School & PTI Mosque
    if ((x + 304.3) ** 2 + (z + 56.7) ** 2 < (94 + pad) ** 2) return true;
    if (x > -348 - pad && x < -262 + pad && z > -156 - pad && z < 4 + pad) return true;
    // 8. Royal More & Hotel Royal International
    if ((x + 716.8) ** 2 + (z + 291.8) ** 2 < (112 + pad) ** 2) return true;
    // 9. Satrasta More (315m West of Royal More along KDA Avenue)
    if ((x + 1030.0) ** 2 + (z + 292.0) ** 2 < (118 + pad) ** 2) return true;
    // 9b. Shib Bari More, Khulna New Market 1:1 District (+ Baitun Noor Mosque & Eden Plaza), Khulna City Hospital & BSN Petrol Pumps
    if ((x + 855.0) ** 2 + (z + 765.0) ** 2 < (54 + pad) ** 2) return true;
    if ((x + 885.0) ** 2 + (z + 1082.0) ** 2 < (138 + pad) ** 2) return true;
    if ((x + 792.0) ** 2 + (z + 485.0) ** 2 < (42 + pad) ** 2) return true;
    if ((x + 978.0) ** 2 + (z + 565.0) ** 2 < (28 + pad) ** 2) return true;
    if ((x - 982.0) ** 2 + (z - 598.0) ** 2 < (28 + pad) ** 2) return true;
    if ((x - 360.0) ** 2 + (z - 732.0) ** 2 < (34 + pad) ** 2) return true;
    // 9c. Zero Point, Full Khulna University Campus (Varsity), Gollamari Twin Arch Bridge & Sonadanga Bus Terminal
    if ((x + 1140.0) ** 2 + (z - 774.0) ** 2 < (58 + pad) ** 2) return true;
    if (x > -1370 - pad && x < -1108 + pad && z > 396 - pad && z < 592 + pad) return true;
    if ((x + 1077.5) ** 2 + (z - 290.0) ** 2 < (48 + pad) ** 2) return true;
    if ((x + 1065.0) ** 2 + (z - 225.0) ** 2 < (52 + pad) ** 2) return true;
    if ((x + 1174.0) ** 2 + (z + 565.0) ** 2 < (76 + pad) ** 2) return true;
    // 9d. Strict road-corridor protection along 7 Rasta <-> Moylapota <-> Nirala <-> Gollamari (Sher-e-Bangla Rd)
    const sherSegs = [
      [-920, -292, -952, -252], [-952, -252, -985, -214], [-1020, -292, -1008, -250], [-1008, -250, -985, -214],
      [-985, -214, -1006, -142], [-1006, -142, -1025, -52], [-1025, -52, -1042, 52], [-1042, 52, -1054, 142], [-1054, 142, -1065, 225],
    ];
    for (let s = 0; s < sherSegs.length; s++) {
      const [sx0, sz0, sx1, sz1] = sherSegs[s];
      if (pointToSegDistSq(x, z, sx0, sz0, sx1, sz1) < (11.5 + pad) ** 2) return true;
    }
    // 10. Rupsha Waterfront, Ferry Ghat & Khan Jahan Ali Bridge (wide clearance across full bridge & climb ramps!)
    if (x > 1038 - pad && z > 520 - pad) return true;
    if (pointToSegDistSq(x, z, 930.0, 758.0, 1810.0, 758.0) < (46.0 + pad) ** 2) return true;
    if (pointToSegDistSq(x, z, 1045.0, 742.0, 1175.0, 733.6) < (34.0 + pad) ** 2) return true;

    // 11. Custom Corridor Polyline Buffers
    for (let i = 0; i < heroCorridorSegs.length; i++) {
      const [ax, az, bx, bz, rad] = heroCorridorSegs[i];
      if (pointToSegDistSq(x, z, ax, az, bx, bz) < (rad + pad) ** 2) return true;
    }

    // 12. Water bodies & City Green Parks/Fields
    if (isInWaterFn && isInWaterFn(x, z)) return true;
    for (let i = 0; i < greenPolys.length; i++) {
      const gp = greenPolys[i];
      if (x >= gp.minX - pad && x <= gp.maxX + pad && z >= gp.minZ - pad && z <= gp.maxZ + pad) {
        if (pointInFlatPoly(x, z, gp.flat)) return true;
      }
    }
    return false;
  }

  function queryRoadClearance(x, z) {
    const gx = Math.floor(x / roadCellSize);
    const gz = Math.floor(z / roadCellSize);
    const segs = roadGrid.get(`${gx},${gz}`);
    let minMargin = Infinity;
    let nearestMajorDistSq = Infinity;
    let nearestYaw = 0;
    let nearestRoadX = x;
    let nearestRoadZ = z + 1;
    if (segs) {
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const vx = s.bx - s.ax;
        const vz = s.bz - s.az;
        const l2 = vx * vx + vz * vz;
        const t = l2 > 1e-6 ? Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / l2)) : 0;
        const cx = s.ax + vx * t;
        const cz = s.az + vz * t;
        const dSq = (x - cx) ** 2 + (z - cz) ** 2;
        const dist = Math.sqrt(dSq);
        const margin = dist - s.hw;
        if (margin < minMargin) {
          minMargin = margin;
          nearestYaw = s.yaw;
          nearestRoadX = cx;
          nearestRoadZ = cz;
        }
        if (s.roadType <= 2 && dSq < nearestMajorDistSq) {
          nearestMajorDistSq = dSq;
        }
      }
    }
    return { minMargin, nearestMajorDistSq, nearestYaw, nearestRoadX, nearestRoadZ };
  }

  // Grounded Khulna RCC stucco & weathered Bangladeshi plaster palette (Google Khulna + BSN V7.2)
  const resWallPalette = [
    0xf3ece0, // Warm Bangladeshi cream stucco
    0xe8dcc8, // Weathered sandstone beige
    0xe6c8be, // Soft BSN highway terracotta-pink
    0xdce5dd, // Pale tropical mint-sage
    0xe1e5ea, // Weathered concrete off-white/grey
    0xefe0c6, // Warm ochre cream
    0xf6f3ec, // Chalk-white painted RCC
    0xead3d7, // Faded rose-peach vernacular plaster
  ];
  const glassTowerPalette = [
    0xdbeafe, // Sapphire curtain tint
    0xccfbf1, // Emerald-teal Thai glass tint
    0xe0f2fe, // Crisp sky-mirror glass tint
    0xe2e8f0, // Silver-blue corporate tower
  ];

  function pushTelecomRooftopMast(trimList, cx, roofY, cz, h = 6.8) {
    // BSN V7.2 & Google Khulna red-and-white striped rooftop cellular lattice mast
    const bands = 4;
    const segH = h / bands;
    for (let b = 0; b < bands; b++) {
      const rBot = 0.52 * (1 - (b / bands) * 0.62);
      const rTop = 0.52 * (1 - ((b + 1) / bands) * 0.62);
      const col = b % 2 === 0 ? 0xdc2626 : 0xf8fafc;
      pushColoredCyl(trimList, rTop, rBot, segH, 4, cx, roofY + (b + 0.5) * segH, cz, col);
    }
    // Microwave dish & sector panel antennas at mast top
    pushColoredBox(trimList, 0.22, 1.35, 0.22, cx + 0.28, roofY + h - 0.55, cz, 0, 0xf1f5f9);
    pushColoredBox(trimList, 0.22, 1.35, 0.22, cx - 0.28, roofY + h - 0.55, cz, 0, 0xf1f5f9);
  }

  // Cache of built chunks: chunkKey -> { group, colliders }
  const chunkCache = new Map();
  const activeChunkKeys = new Set();
  let lastStreamKey = '';
  let lastShadowBucket = '';

  function buildChunk(ck) {
    const rawList = worldData.chunks?.[ck];
    const chunkGroup = new THREE.Group();
    chunkGroup.name = `KhulnaBldgChunk_${ck}`;
    chunkGroup.matrixAutoUpdate = false;

    const colliders = [];
    const kitPlacements = [];
    if (!rawList || !rawList.length) {
      return { group: chunkGroup, colliders, kitPlacements, kitAttached: false };
    }

    const trimGeos = [];
    const canopyGeos = [];

    const [cxIdx, czIdx] = ck.split(',').map(Number);
    const rnd = seeded(((cxIdx + 50) * 73856093) ^ ((czIdx + 50) * 19349663));
    const placedCenters = [];
    let chunkHasPylon = false;

    const _pos = new THREE.Vector3();
    const _quat = new THREE.Quaternion();
    const _scale = new THREE.Vector3();
    const _axisY = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < rawList.length; i++) {
      const item = rawList[i];
      const bx = item[0];
      const bz = item[1];
      let bw = Math.min(26, Math.max(6.8, item[2] * 0.90));
      let bd = Math.min(24, Math.max(6.8, item[3] * 0.90));
      let rot = item[4] || 0;
      const osmFloors = item[5] || 3;
      const osmStyle = item[6] || 1;

      const halfDiag = 0.5 * Math.hypot(bw, bd);
      if (isInHeroSafeZone(bx, bz, halfDiag + 1.5)) continue;

      const { minMargin, nearestMajorDistSq, nearestRoadX, nearestRoadZ } = queryRoadClearance(bx, bz);
      if (minMargin < 3.6) continue;

      // Shrink footprint if needed so building corners NEVER touch sidewalks or roads!
      const maxAllowedDiag = (minMargin - 0.8) * 2.0;
      if (halfDiag * 2.0 > maxAllowedDiag) {
        const shrink = maxAllowedDiag / (halfDiag * 2.0);
        if (shrink < 0.55) continue;
        bw *= shrink;
        bd *= shrink;
      }

      // Prevent overlapping neighbors inside chunk
      const minSep = 0.44 * (bw + bd);
      let overlapsNeighbor = false;
      for (let j = 0; j < placedCenters.length; j++) {
        const p = placedCenters[j];
        const dx = bx - p.x;
        const dz = bz - p.z;
        const req = (minSep + p.rad) * 0.72;
        if (dx * dx + dz * dz < req * req) {
          overlapsNeighbor = true;
          break;
        }
      }
      if (overlapsNeighbor) continue;
      placedCenters.push({ x: bx, z: bz, rad: minSep });

      // Orient building front (-Z in GLB) directly toward the nearest street!
      const toRx = nearestRoadX - bx;
      const toRz = nearestRoadZ - bz;
      if (toRx * toRx + toRz * toRz > 0.25) {
        rot = Math.atan2(-toRx, -toRz);
      }

      const nearAvenue = nearestMajorDistSq < 38 * 38;
      const inCommercialCore = (
        (bx > -960 && bx < 120 && bz > -1080 && bz < -360)
        || (bx > -650 && bx < -120 && bz > -340 && bz < 320)
      );

      let floors = osmFloors;
      if (nearAvenue && inCommercialCore) {
        floors = Math.max(floors, 4 + Math.floor(rnd() * 4));
      } else if (nearAvenue) {
        floors = Math.max(floors, 3 + Math.floor(rnd() * 3));
      } else {
        floors = Math.max(2, Math.min(6, floors + (rnd() > 0.65 ? 1 : 0)));
      }

      // Pick one of the 6 high-detail Blender 3D Khulna Building Prototypes
      let protoName = 'Khulna_Apt_5Story';
      const roll = rnd();
      if (inCommercialCore && floors >= 6 && (nearAvenue || osmStyle >= 4) && roll < 0.30) {
        protoName = 'Khulna_Corner_Tower_6Story';
      } else if (nearAvenue && roll < 0.56) {
        protoName = 'Khulna_Shop_Plaza_4Story';
      } else if (!inCommercialCore && nearAvenue && roll < 0.72) {
        protoName = rnd() < 0.58 ? 'Khulna_BSN_Hotel_2Story' : 'Khulna_Tin_Shop_1Story';
      } else if (floors <= 3 && roll < 0.80) {
        protoName = 'Khulna_Heritage_House_3Story';
      } else if (roll > 0.88 && !nearAvenue) {
        protoName = 'Khulna_Tin_Shop_1Story';
      }

      const spec = KIT_SPECS[protoName];
      const sx = THREE.MathUtils.clamp(bw / spec.baseW, 0.58, 1.75);
      const sz = THREE.MathUtils.clamp(bd / spec.baseD, 0.58, 1.75);
      let sy = 1.0;
      if (protoName === 'Khulna_Tin_Shop_1Story' || protoName === 'Khulna_BSN_Hotel_2Story') {
        sy = 0.94 + rnd() * 0.14;
      } else {
        sy = THREE.MathUtils.clamp((floors * 3.22) / spec.baseH, 0.72, 1.48);
      }

      const terrainY = getExpresswayTerrainY(bx, bz);
      const groundOffsetY = terrainY < -0.05 ? terrainY - 0.06 : 0;
      _pos.set(bx, groundOffsetY, bz);
      _quat.setFromAxisAngle(_axisY, rot);
      _scale.set(sx, sy, sz);
      const matrix = new THREE.Matrix4().compose(_pos, _quat, _scale);

      const wallTint = protoName === 'Khulna_BSN_Hotel_2Story'
        ? (rnd() < 0.68 ? 0xf6dfe4 : 0xf7eee2)
        : resWallPalette[Math.floor(rnd() * resWallPalette.length)];

      kitPlacements.push({
        protoName,
        matrix,
        tintHex: wallTint,
        x: bx,
        z: bz,
      });

      colliders.push({
        cx: bx,
        cz: bz,
        hw: (spec.baseW * sx) * 0.5 + 0.22,
        hd: (spec.baseD * sz) * 0.5 + 0.22,
        cosY: Math.cos(rot),
        sinY: Math.sin(rot),
        topY: groundOffsetY + spec.baseH * sy + 1.2,
      });

      // BSN V7.2 High-Voltage Steel Lattice Transmission Pylon along Rupsha Riverfront / Highway Corridor
      if (!chunkHasPylon && bx > 860 && bx < 1210 && rnd() < 0.35) {
        const pyX = bx + (halfDiag + 5.2);
        const pyZ = bz;
        if (!isInHeroSafeZone(pyX, pyZ, 4.5) && queryRoadClearance(pyX, pyZ).minMargin > 4.2) {
          chunkHasPylon = true;
          const pyBase = getExpresswayTerrainY(pyX, pyZ);
          const pyH = 22.0;
          pushColoredCyl(trimGeos, 0.42, 1.35, pyH * 0.55, 4, pyX, pyBase + pyH * 0.275, pyZ, 0x64748b);
          pushColoredCyl(trimGeos, 0.22, 0.42, pyH * 0.45, 4, pyX, pyBase + pyH * 0.775, pyZ, 0x94a3b8);
          pushColoredBox(trimGeos, 6.4, 0.28, 0.28, pyX, pyBase + pyH * 0.68, pyZ, 0, 0x64748b);
          pushColoredBox(trimGeos, 4.8, 0.24, 0.24, pyX, pyBase + pyH * 0.86, pyZ, 0, 0x64748b);
        }
      }

      // Balanced Tropical Bangladeshi Foliage (~28% of plots; hero areas use GPU-instanced botanical foliage!)
      if (rnd() < 0.28) {
        const ang = rnd() * Math.PI * 2;
        const dist = halfDiag + 2.8 + rnd() * 2.6;
        const tx = bx + Math.cos(ang) * dist;
        const tz = bz + Math.sin(ang) * dist;
        if (!isInHeroSafeZone(tx, tz, 3.0)) {
          const rc = queryRoadClearance(tx, tz);
          if (rc.minMargin > 2.3) {
            const tTerrY = getExpresswayTerrainY(tx, tz);
            const tBase = tTerrY < -0.05 ? tTerrY - 0.08 : 0;
            const treeRoll = rnd();
            if (treeRoll < 0.22) {
              const th = 6.8 + rnd() * 3.2;
              pushColoredCyl(trimGeos, 0.14, 0.26, th * 0.52, 6, tx, tBase + th * 0.26, tz, 0x574838);
              pushColoredCyl(canopyGeos, th * 0.34, th * 0.46, th * 0.30, 8, tx, tBase + th * 0.66, tz, 0xc8321b);
              pushColoredCyl(canopyGeos, th * 0.18, th * 0.38, th * 0.24, 8, tx, tBase + th * 0.86, tz, 0xeb5324);
            } else if (treeRoll < 0.40) {
              const ph = 8.8 + rnd() * 4.2;
              pushColoredCyl(trimGeos, 0.10, 0.18, ph * 0.86, 6, tx, tBase + ph * 0.43, tz, 0x6b5d4d);
              pushColoredCyl(canopyGeos, 0.22, ph * 0.24, 1.35, 7, tx, tBase + ph * 0.88, tz, 0x2f6f2a);
              pushColoredCyl(canopyGeos, ph * 0.22, 0.12, 0.95, 7, tx, tBase + ph * 0.95, tz, 0x3f8535);
            } else {
              const th = 6.4 + rnd() * 4.2;
              pushColoredCyl(trimGeos, 0.14, 0.26, th * 0.52, 6, tx, tBase + th * 0.26, tz, 0x564737);
              const crownCol = rnd() > 0.45 ? 0x35702e : 0x295e25;
              pushColoredCyl(canopyGeos, th * 0.20, th * 0.39, th * 0.48, 7, tx, tBase + th * 0.68, tz, crownCol);
              pushColoredCyl(canopyGeos, 0.08, th * 0.28, th * 0.34, 7, tx, tBase + th * 0.94, tz, 0x45853b);
            }
          }
        }
      }
    }

    const addMerged = (geos, mat, castShadow = true, receiveShadow = true) => {
      if (!geos.length) return;
      const merged = mergeGeometries(geos, false);
      for (let i = 0; i < geos.length; i++) geos[i].dispose();
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.userData._canCastShadow = castShadow;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      chunkGroup.add(mesh);
    };

    addMerged(trimGeos, trimMat, false, true);
    addMerged(canopyGeos, canopyMat, false, true);

    chunkGroup.updateMatrix();
    const entry = { group: chunkGroup, colliders, kitPlacements };
    return entry;
  }

  function refreshActiveChunks(playerX, playerZ, qualityMode = 'high') {
    lastPlayerX = playerX;
    lastPlayerZ = playerZ;
    activeQualityMode = qualityMode;
    const cx = Math.floor(playerX / chunkSize);
    const cz = Math.floor(playerZ / chunkSize);
    const rad = (qualityMode === 'low' || qualityMode === 'medium') ? 1 : 2;
    const maxDist = qualityMode === 'low' ? 175 : (qualityMode === 'medium' ? 225 : (qualityMode === 'high' ? 280 : 340));
    const maxDistSq = maxDist * maxDist;
    const shadowCullDistSq = (qualityMode === 'low' || activeSoftwareFast) ? 0 : (qualityMode === 'medium' ? 42 * 42 : 52 * 52);

    const streamKey = `${cx},${cz},${rad},${maxDist}`;
    const shadowBucket = `${Math.floor(playerX / 48)},${Math.floor(playerZ / 48)}`;
    if (streamKey === lastStreamKey) {
      if (shadowBucket !== lastShadowBucket) {
        lastShadowBucket = shadowBucket;
        for (const ck of activeChunkKeys) {
          const entry = chunkCache.get(ck);
          if (!entry) continue;
          const parts = ck.split(',');
          const ncx = Number(parts[0]);
          const ncz = Number(parts[1]);
          const cDistSq = ((ncx + 0.5) * chunkSize - playerX) ** 2 + ((ncz + 0.5) * chunkSize - playerZ) ** 2;
          const inShadowRange = shadowCullDistSq > 0 && cDistSq <= shadowCullDistSq;
          const children = entry.group.children;
          for (let i = 0; i < children.length; i++) {
            const ch = children[i];
            if (ch.userData?._canCastShadow && ch.castShadow !== inShadowRange) ch.castShadow = inShadowRange;
          }
        }
      }
      syncGlobalKitInstances(playerX, playerZ, qualityMode, false);
      return;
    }
    lastStreamKey = streamKey;
    lastShadowBucket = shadowBucket;

    const nextKeys = new Set();
    for (let dx = -rad; dx <= rad; dx++) {
      for (let dz = -rad; dz <= rad; dz++) {
        const ncx = cx + dx;
        const ncz = cz + dz;
        const centerDistSq = ((ncx + 0.5) * chunkSize - playerX) ** 2 + ((ncz + 0.5) * chunkSize - playerZ) ** 2;
        if (centerDistSq > maxDistSq + chunkSize * chunkSize * 0.75) continue;
        const ck = `${ncx},${ncz}`;
        if (!worldData.chunks?.[ck]) continue;
        nextKeys.add(ck);

        let entry = chunkCache.get(ck);
        if (!entry) {
          entry = buildChunk(ck);
          chunkCache.set(ck, entry);
        }
        if (!entry.group.parent) {
          rootGroup.add(entry.group);
        }
        entry.group.visible = true;
        const inShadowRange = shadowCullDistSq > 0 && centerDistSq <= shadowCullDistSq;
        const children = entry.group.children;
        for (let i = 0; i < children.length; i++) {
          const ch = children[i];
          if (ch.userData?._canCastShadow) ch.castShadow = inShadowRange;
        }
      }
    }

    for (const oldKey of activeChunkKeys) {
      if (!nextKeys.has(oldKey)) {
        const entry = chunkCache.get(oldKey);
        if (entry) entry.group.visible = false;
      }
    }
    activeChunkKeys.clear();
    for (const k of nextKeys) activeChunkKeys.add(k);
    syncGlobalKitInstances(playerX, playerZ, qualityMode, true);
  }

  function resolveOBB(pos, radius, c) {
    const dx = pos.x - c.cx;
    const dz = pos.z - c.cz;
    if (Math.abs(dx) > c.hw + radius + 2 || Math.abs(dz) > c.hd + radius + 2) return;
    const lx = dx * c.cosY - dz * c.sinY;
    const lz = dx * c.sinY + dz * c.cosY;
    const clx = Math.max(-c.hw, Math.min(c.hw, lx));
    const clz = Math.max(-c.hd, Math.min(c.hd, lz));
    const ox = lx - clx;
    const oz = lz - clz;
    const d2 = ox * ox + oz * oz;
    if (d2 >= radius * radius) return;

    let px = 0;
    let pz = 0;
    if (d2 > 1e-8) {
      const dist = Math.sqrt(d2);
      const push = radius - dist;
      px = (ox / dist) * push;
      pz = (oz / dist) * push;
    } else {
      const penX = c.hw - Math.abs(lx);
      const penZ = c.hd - Math.abs(lz);
      if (penX < penZ) px = (lx >= 0 ? 1 : -1) * (penX + radius);
      else pz = (lz >= 0 ? 1 : -1) * (penZ + radius);
    }
    pos.x += px * c.cosY + pz * c.sinY;
    pos.z += -px * c.sinY + pz * c.cosY;
  }

  function applyBuildingCollisions(pos, radius = 0.4, footY = 0) {
    if (!rootGroup.visible) return;
    const cx = Math.floor(pos.x / chunkSize);
    const cz = Math.floor(pos.z / chunkSize);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const entry = chunkCache.get(`${cx + dx},${cz + dz}`);
        if (!entry || !entry.group.visible) continue;
        const cols = entry.colliders;
        for (let i = 0; i < cols.length; i++) {
          const c = cols[i];
          if (footY < c.topY) {
            resolveOBB(pos, radius, c);
          }
        }
      }
    }
  }

  function setNightFactor(nightFactor = 0) {
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);
    shopMat.emissiveIntensity = 0.14 + nf * 0.92;
    billboardMat.emissiveIntensity = 0.18 + nf * 1.15;
    for (let i = 0; i < kitEmissiveMats.length; i++) {
      const m = kitEmissiveMats[i];
      if (m.userData._baseEmissive !== undefined) {
        m.emissiveIntensity = m.userData._baseEmissive * (1.0 + nf * 1.35);
      }
    }
  }

  function setEnvironmentMap(envTex = null) {
    const disableEnv = activeQualityMode === 'low' || activeSoftwareFast;
    const nextEnv = disableEnv ? null : (envTex || null);
    for (const m of [curtainMat, residentialMat, shopMat, ...kitAllMats]) {
      if (m.envMap !== nextEnv) {
        m.envMap = nextEnv;
        m.needsUpdate = true;
      }
    }
  }

  function setQualityMode(qualityMode = 'high', softwareFast = false) {
    activeQualityMode = qualityMode;
    activeSoftwareFast = Boolean(softwareFast);
    const isLow = qualityMode === 'low';
    const isUltra = qualityMode === 'ultra';
    const envMult = isUltra ? 2.25 : (qualityMode === 'high' ? 1.85 : (isLow ? 0.0 : 1.35));
    curtainMat.envMapIntensity = envMult;
    residentialMat.envMapIntensity = envMult * 0.86;
    shopMat.envMapIntensity = envMult * 0.76;
    // Skip per-pixel roughnessMap sampling in Low Smooth for fast CPU/iGPU fillrate; restore in Medium/High/Ultra 4K
    for (const m of [curtainMat, residentialMat, shopMat]) {
      if (m.userData._origRoughMap === undefined) m.userData._origRoughMap = m.roughnessMap || null;
      const wantRough = (isLow || softwareFast) ? null : m.userData._origRoughMap;
      if (m.roughnessMap !== wantRough) {
        m.roughnessMap = wantRough;
        m.needsUpdate = true;
      }
      const nextAniso = softwareFast ? 1 : (isLow ? 2 : (isUltra ? 16 : 8));
      if (m.map && m.map.anisotropy !== nextAniso) {
        m.map.anisotropy = nextAniso;
        m.map.needsUpdate = true;
      }
    }
    for (const m of kitAllMats) {
      const mName = m.name || '';
      m.envMapIntensity = (isLow || softwareFast) ? 0.0 : (mName.includes('Glass') ? 1.85 : 0.48);
    }
    if (isLow || softwareFast) setEnvironmentMap(null);
    else if (skySystem?.getEnvTexture) setEnvironmentMap(skySystem.getEnvTexture());
    lastStreamKey = ''; // Force chunk radius refresh on next update
    lastShadowBucket = '';
    lastKitSyncKey = '';
  }

  return {
    group: rootGroup,
    refreshActiveChunks,
    applyBuildingCollisions,
    setNightFactor,
    setEnvironmentMap,
    setQualityMode,
    setVisible(v) {
      rootGroup.visible = v;
    },
  };
}
