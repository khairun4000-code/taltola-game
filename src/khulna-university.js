import * as THREE from 'three';
import { createConfiguredGLTFLoader } from './gltf-loader.js';
import { box, cylinder, rodBetween, mergeStaticMeshes } from './scene-utils.js';
import { attachDerivedPBRMaps, applyFoliageWindShader } from './aaa-shaders.js';

/**
 * KHULNA UNIVERSITY (খুলনা বিশ্ববিদ্যালয় — KU CAMPUS, GOLLAMARI, KHULNA)
 * High-Detail Architectural Replica Built from Real Blender GLBs & Google/Wikimedia Photo Reference
 * Compact Footprint: x = -1356 .. -1122 (234m E-W), z = 408 .. 582 (174m N-S), Facing East (+X) onto Sher-e-Bangla Hwy:
 *  - `ku_main_gate.glb`: Exact "শহীদ মীর মুগ্ধ তোরণ" (Shaheed Mir Mugdho Toron) w/ slanted concrete monolith,
 *      black-framed glazed guard pavilion, center brick planter + white pylon, white vertical blades,
 *      3D extruded "KHULNA UNIVERSITY" block lettering & red-brick L-frame tower + Official KU Seal!
 *  - `ku_odommo_bangla.glb`: Blender Metaball-sculpted 4-figure "অদম্য বাংলা" (Odommo Bangla) at Shaheed Hadi Chattar
 *  - `ku_white_hall.glb`: ALL-WHITE "খান জাহান আলী ও আহছানউল্লাহ হল" twin wings, Parabolic Entrance Arch,
 *      Cylindrical Glass-Slit Stair Tower, Multi-Level Elevated Skybridges w/ Open Portal Frames,
 *      & 100% Walkable Furnished Interiors (1F Dining, Common Room, Dorm Rooms, Stairs -> 2F Skybridge!)
 *  - `ku_white_mosque.glb`: ALL-WHITE Central Jame Mosque w/ Grid Curtain-Wall & Panelled Hemispherical Dome (Enterable!)
 *  - `ku_white_ab1.glb`: ALL-WHITE "ড. সত্যেন্দ্রনাথ বসু একাডেমিক ভবন-১" w/ Vertical Brise-Soleil Fins + 1F/2F Labs
 *  - `ku_white_admin.glb`: ALL-WHITE "শহীদ তাজউদ্দীন আহমদ প্রশাসন ভবন" w/ Grand Porte-Cochere + 1F/2F VC Hall
 *  - White Central Library Rotunda, Golpata Eco Cafeteria & TSC, Shaheed Minar GLB, Katka Memorial, Lotus Pond & KU Bus!
 */

export const KU_CAMPUS_CENTER = { x: -1238, z: 495 };

function seeded(seed = 1991) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeExposedBrickTex(seedVal = 1991) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#9c9286';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 20;
  const cols = 10;
  const bh = 512 / rows;
  const bw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const n = rnd();
      const s = Math.floor((n - 0.5) * 32);
      const R = Math.min(255, Math.max(85, 160 + s));
      const G = Math.min(255, Math.max(36, 62 + Math.floor(s * 0.45)));
      const B = Math.min(255, Math.max(26, 44 + Math.floor(s * 0.35)));
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillRect(col * bw + off + 1.8, r * bh + 1.8, bw - 3.6, bh - 3.6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeWhiteConcreteTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(404);
  ctx.fillStyle = '#f3f1eb';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 480; i++) {
    const v = 228 + Math.floor(rnd() * 22);
    ctx.fillStyle = `rgba(${v},${v - 2},${v - 5},0.32)`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 8 + rnd() * 18, 4 + rnd() * 8);
  }
  ctx.strokeStyle = 'rgba(170, 166, 158, 0.25)';
  ctx.lineWidth = 1.5;
  for (let y = 0; y <= 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeHerringbonePaverTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(882);
  ctx.fillStyle = '#5c4e45';
  ctx.fillRect(0, 0, 512, 512);
  const step = 32;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const even = ((x / step) + (y / step)) % 2 === 0;
      const tone = Math.floor((rnd() - 0.5) * 26);
      ctx.fillStyle = `rgb(${154 + tone},${68 + Math.floor(tone * 0.45)},${52 + Math.floor(tone * 0.35)})`;
      if (even) {
        ctx.fillRect(x + 2, y + 2, step - 3, step * 0.48 - 2);
        ctx.fillStyle = `rgb(${142 + tone},${62 + Math.floor(tone * 0.4)},${48})`;
        ctx.fillRect(x + 2, y + step * 0.52, step - 3, step * 0.48 - 3);
      } else {
        ctx.fillRect(x + 2, y + 2, step * 0.48 - 2, step - 3);
        ctx.fillStyle = `rgb(${164 + tone},${72 + Math.floor(tone * 0.4)},${54})`;
        ctx.fillRect(x + step * 0.52, y + 2, step * 0.48 - 3, step - 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeGolpataThatchTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(607);
  ctx.fillStyle = '#755327';
  ctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 24; row++) {
    const yBase = row * (512 / 24);
    ctx.fillStyle = 'rgba(40, 26, 10, 0.45)';
    ctx.fillRect(0, yBase + 16, 512, 5);
    for (let x = 0; x < 512; x += 6) {
      const warm = rnd();
      ctx.strokeStyle = warm > 0.5 ? '#9c7238' : (warm > 0.2 ? '#61421b' : '#b3894c');
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x, yBase);
      ctx.lineTo(x + (rnd() - 0.5) * 6, yBase + 22);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeAsphaltRoadTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(919);
  ctx.fillStyle = '#252a31';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 600; i++) {
    const v = 28 + Math.floor(rnd() * 28);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.34)`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 3 + rnd() * 7, 3 + rnd() * 7);
  }
  ctx.fillStyle = 'rgba(18, 20, 24, 0.26)';
  ctx.fillRect(110, 0, 68, 512);
  ctx.fillRect(334, 0, 68, 512);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.fillRect(18, 0, 8, 512);
  ctx.fillRect(486, 0, 8, 512);
  for (let y = 16; y < 512; y += 64) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.88)';
    ctx.fillRect(252, y, 8, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeTileFloorTex(c1 = '#f4f1ea', c2 = '#e7e1d4', grout = '#bcb4a4') {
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
  return tex;
}

function makeSignBoardTex({
  title,
  subtitle = '',
  line3 = '',
  bg = '#0f3d2e',
  fg = '#ffffff',
  accent = '#facc15',
  width = 896,
  height = 212,
}) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, width - 16, height - 16);
  ctx.fillStyle = accent;
  ctx.fillRect(16, 16, width - 32, 6);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${subtitle ? 40 : 48}px "Noto Sans Bengali", "Kohinoor Bangla", "SF Pro Display", Arial, sans-serif`;
  ctx.fillText(title, width * 0.5, subtitle ? (line3 ? height * 0.30 : height * 0.38) : height * 0.52);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '600 24px "SF Pro Text", Arial, sans-serif';
    ctx.fillText(subtitle, width * 0.5, line3 ? height * 0.60 : height * 0.72);
  }
  if (line3) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 18px "Noto Sans Bengali", Arial, sans-serif';
    ctx.fillText(line3, width * 0.5, height * 0.83);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function addRotBox(parent, size, pos, mat, rotY = 0, opts = {}) {
  const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
  if (opts.uvScale && geo.attributes.uv) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (size[0] / opts.uvScale), uv.getY(i) * (size[2] / opts.uvScale));
    }
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.y = rotY;
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  parent.add(mesh);
  return mesh;
}

export function buildKhulnaUniversityDistrict(parent, m = {}, botanicalFoliage = null, waterHub = null, renderer = null) {
  const root = new THREE.Group();
  root.name = 'KhulnaLandmark_KhulnaUniversity';
  root.visible = false;
  const staticG = new THREE.Group();
  const dynamicG = new THREE.Group();
  root.add(staticG, dynamicG);
  parent.add(root);

  // Material Bank (Architectural White Concrete & Brick accents matching real KU buildings & Halls)
  const brickTex = makeExposedBrickTex(1991);
  brickTex.repeat.set(3, 2);
  const kuBrick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.82, metalness: 0.03 });
  attachDerivedPBRMaps(kuBrick, brickTex, { strength: 1.8, roughBase: 0.82, normalScale: 0.75 });

  const whiteConcTex = makeWhiteConcreteTex();
  whiteConcTex.repeat.set(2, 2);
  const kuWhiteConc = new THREE.MeshStandardMaterial({ map: whiteConcTex, roughness: 0.62, metalness: 0.03 });
  attachDerivedPBRMaps(kuWhiteConc, whiteConcTex, { strength: 1.1, roughBase: 0.62, normalScale: 0.35 });

  const kuWhite = new THREE.MeshStandardMaterial({ color: 0xf6f4ee, roughness: 0.56, metalness: 0.03 });
  const kuConcrete = new THREE.MeshStandardMaterial({ color: 0xd8d4ca, roughness: 0.72, metalness: 0.03 });
  const kuGraniteBlack = new THREE.MeshPhysicalMaterial({ color: 0x161920, roughness: 0.14, metalness: 0.18, clearcoat: 0.90 });
  const kuGold = new THREE.MeshStandardMaterial({ color: 0xd9a726, roughness: 0.24, metalness: 0.86 });
  const kuSteelDark = new THREE.MeshStandardMaterial({ color: 0x1d232c, roughness: 0.42, metalness: 0.72 });
  const kuChrome = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const kuWood = new THREE.MeshStandardMaterial({ color: 0x704324, roughness: 0.52, metalness: 0.06 });
  const kuDarkWood = new THREE.MeshStandardMaterial({ color: 0x3f2412, roughness: 0.44, metalness: 0.08 });
  const kuSunRed = new THREE.MeshStandardMaterial({ color: 0xc81e1e, emissive: 0x7f1d1d, emissiveIntensity: 0.18, roughness: 0.45 });
  const kuBusGreen = new THREE.MeshPhysicalMaterial({ color: 0x0f5132, roughness: 0.24, metalness: 0.15, clearcoat: 0.85 });
  const kuGlass = new THREE.MeshPhysicalMaterial({
    color: 0x153b54, transparent: true, opacity: 0.40, roughness: 0.05, metalness: 0.25, clearcoat: 1.0, side: THREE.DoubleSide,
  });
  const kuGlassSolid = new THREE.MeshPhysicalMaterial({
    color: 0x0f2d44, roughness: 0.07, metalness: 0.38, clearcoat: 1.0,
  });

  const roadTex = makeAsphaltRoadTex();
  const kuRoadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.84, metalness: 0.02 });
  attachDerivedPBRMaps(kuRoadMat, roadTex, { strength: 1.4, roughBase: 0.84, normalScale: 0.4 });

  const paverTex = makeHerringbonePaverTex();
  paverTex.repeat.set(3, 3);
  const kuPaver = new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.82, metalness: 0.02 });
  attachDerivedPBRMaps(kuPaver, paverTex, { strength: 1.8, roughBase: 0.82, normalScale: 0.6 });

  const golpataTex = makeGolpataThatchTex();
  golpataTex.repeat.set(4, 3);
  const kuGolpata = new THREE.MeshStandardMaterial({ map: golpataTex, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide });
  attachDerivedPBRMaps(kuGolpata, golpataTex, { strength: 1.8, roughBase: 0.92, normalScale: 0.7 });

  const kuPlazaMat = new THREE.MeshStandardMaterial({ color: 0x2f343d, roughness: 0.85, metalness: 0.02 });
  const kuLawnMat = new THREE.MeshStandardMaterial({ color: 0x2e6126, roughness: 0.94, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  const floorTileTex = makeTileFloorTex();
  floorTileTex.repeat.set(7, 7);
  const kuFloorTile = new THREE.MeshStandardMaterial({ map: floorTileTex, roughness: 0.24, metalness: 0.06 });

  const lampGlow = new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xffd580, emissiveIntensity: 0.24 });
  const screenGlow = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x38bdf8, emissiveIntensity: 0.75, roughness: 0.2 });
  const readingLampGlow = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.88 });
  const foliageMat = applyFoliageWindShader(new THREE.MeshStandardMaterial({ color: 0x2b6b2b, roughness: 0.82 }), m.shaderUniforms);
  const krishFallbackMat = applyFoliageWindShader(new THREE.MeshStandardMaterial({ color: 0xd9381e, roughness: 0.78 }), m.shaderUniforms);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x524030, roughness: 0.92 });
  const bookMats = [0x991b1b, 0x1e3a8a, 0x065f46, 0x92400e].map((col) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.68 }));

  const waterMat = waterHub
    ? waterHub.createWaterMaterial('pond', { polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
    : new THREE.MeshPhysicalMaterial({ color: 0x0f4c46, roughness: 0.07, metalness: 0.16, clearcoat: 1.0 });

  // Official Khulna University Crest loaded from ./assets/ku_official_logo.png
  const kuLogoMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: 0.30, metalness: 0.10, transparent: true, alphaTest: 0.08,
  });
  try {
    const texLoader = new THREE.TextureLoader();
    texLoader.load('./assets/ku_official_logo.png', (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      kuLogoMat.map = tex;
      kuLogoMat.emissive = new THREE.Color(0xffffff);
      kuLogoMat.emissiveMap = tex;
      kuLogoMat.emissiveIntensity = 0.12;
      kuLogoMat.needsUpdate = true;
    });
  } catch { /* Node check */ }

  const emissiveList = [
    { mat: lampGlow, day: 0.20, night: 3.1 },
    { mat: screenGlow, day: 0.70, night: 1.6 },
    { mat: readingLampGlow, day: 0.65, night: 2.2 },
    { mat: kuLogoMat, day: 0.12, night: 0.90 },
  ];

  const circles = [];
  const obbs = [];
  const walkableSlabs = [];
  const stairRamps = [];
  const interactiveDoors = [];
  const animatedFans = [];
  const seats = [];
  const interiorGroups = [];
  const zoneBoxes = [];

  const addCircle = (x, z, r, maxH = 14, minH = -1) => circles.push({ x, z, r, minH, maxH });
  const addOBB = (cx, cz, width, depth, rotY = 0, maxH = 18, minH = -1) => obbs.push({
    cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), minH, maxH,
  });
  const addSlab = (cx, cz, width, depth, topY, rotY = 0) => walkableSlabs.push({
    cx, cz, hx: width * 0.5, hz: depth * 0.5, cos: Math.cos(rotY), sin: Math.sin(rotY), topY,
  });
  const addStairRamp = ({ minX, maxX, minZ, maxZ, axis = 'x', c0, c1, y0, y1 }) => {
    stairRamps.push({ minX, maxX, minZ, maxZ, axis, c0, c1, y0, y1 });
  };

  function addLogoMedallion(targetG, pos, rotY, size = 1.65) {
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.y = rotY;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.62, size * 0.64, 0.08, 24), kuGold);
    ring.rotation.x = Math.PI * 0.5;
    g.add(ring);
    const backing = new THREE.Mesh(new THREE.CylinderGeometry(size * 0.56, size * 0.56, 0.10, 24), kuWhite);
    backing.rotation.x = Math.PI * 0.5;
    g.add(backing);
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.78, size * 1.02), kuLogoMat);
    emblem.position.z = 0.056;
    g.add(emblem);
    targetG.add(g);
  }

  function addWallTextOverlay(targetG, { title, subtitle = '', color = '#f8fafc', shadowCol = 'rgba(15, 23, 42, 0.72)' }, pos, rotY, w, h) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = shadowCol;
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = color;
    ctx.font = `800 ${subtitle ? 64 : 76}px "Noto Sans Bengali", "Kohinoor Bangla", "SF Pro Display", Arial, sans-serif`;
    ctx.fillText(title, 512, subtitle ? 92 : 128);
    if (subtitle) {
      ctx.font = '700 38px "Noto Sans Bengali", "SF Pro Text", Arial, sans-serif';
      ctx.fillText(subtitle, 512, 178);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(color),
      emissiveMap: tex,
      emissiveIntensity: 0.14,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.35,
    });
    emissiveList.push({ mat, day: 0.14, night: 0.85 });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.y = rotY;
    targetG.add(mesh);
    return mesh;
  }

  function addSign(targetG, opts, pos, rotY, w, h) {
    const tex = makeSignBoardTex(opts);
    const sMat = new THREE.MeshStandardMaterial({
      map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.12, roughness: 0.34,
    });
    emissiveList.push({ mat: sMat, day: 0.10, night: 1.35 });
    const g = new THREE.Group();
    g.position.set(pos[0], pos[1], pos[2]);
    g.rotation.y = rotY;
    box(g, [w + 0.12, h + 0.12, 0.08], [0, 0, 0], kuSteelDark);
    box(g, [w, h, 0.11], [0, 0, 0], sMat);
    targetG.add(g);
  }

  function addCeilingFan(lx, ly, lz, parentG) {
    cylinder(parentG, 0.02, 0.02, 0.30, [lx, ly - 0.15, lz], kuChrome, 6);
    const rotor = new THREE.Group();
    rotor.position.set(lx, ly - 0.30, lz);
    cylinder(rotor, 0.12, 0.12, 0.05, [0, 0, 0], kuWhite, 8);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.014, 0.105), kuWhite);
      b.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
      b.rotation.y = -a;
      rotor.add(b);
    }
    parentG.add(rotor);
    animatedFans.push(rotor);
  }

  function addRoadStrip(pts, width, y = 0.018, walkWidth = 1.55) {
    const hw = width * 0.5;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.5) continue;
      const yaw = Math.atan2(dx, dz);
      const mx = (x0 + x1) * 0.5;
      const mz = (z0 + z1) * 0.5;
      const rd = addRotBox(staticG, [width, 0.024, len + 0.8], [mx, y - 0.012, mz], kuRoadMat, yaw, { castShadow: false, uvScale: 9.0 });
      rd.receiveShadow = true;
      if (walkWidth > 0) {
        const nx = dz / len;
        const nz = -dx / len;
        for (const sgn of [-1, 1]) {
          addRotBox(staticG, [0.22, 0.14, len + 0.4], [mx + nx * sgn * (hw + 0.11), 0.07, mz + nz * sgn * (hw + 0.11)], kuConcrete, yaw, { castShadow: false });
          const wk = addRotBox(staticG, [walkWidth, 0.125, len + 0.4], [mx + nx * sgn * (hw + 0.22 + walkWidth * 0.5), 0.062, mz + nz * sgn * (hw + 0.22 + walkWidth * 0.5)], kuPaver, yaw, { castShadow: false, uvScale: 3.5 });
          wk.receiveShadow = true;
        }
      }
    }
  }

  function addHeritageCampusLamp(x, z, rotY = 0) {
    cylinder(staticG, 0.20, 0.26, 0.34, [x, 0.17, z], kuGraniteBlack, 8);
    cylinder(staticG, 0.07, 0.11, 5.2, [x, 2.75, z], kuSteelDark, 8);
    for (const sgn of [-1, 1]) {
      const gx = x + Math.sin(rotY) * (sgn * 0.62);
      const gz = z + Math.cos(rotY) * (sgn * 0.62);
      rodBetween(staticG, [x, 5.15, z], [gx, 5.52, gz], 0.03, kuSteelDark, 6);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), lampGlow);
      globe.position.set(gx, 5.68, gz);
      dynamicG.add(globe);
    }
    addCircle(x, z, 0.24, 5.8);
  }

  function addShadeTree(x, z, kind = 'green', scale = 1.0) {
    if (botanicalFoliage) {
      botanicalFoliage.addShadeTree(x, 0, z, 7.8 * scale, Math.abs(Math.round(x * 5 + z * 7)) + (kind === 'krishnachura' ? 19 : 0), { withBushes: true });
      return;
    }
    const h = 5.4 * scale;
    cylinder(staticG, 0.15 * scale, 0.24 * scale, h * 0.50, [x, h * 0.25, z], trunkMat, 7);
    const mat = kind === 'krishnachura' ? krishFallbackMat : foliageMat;
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4 * scale, 1), mat);
    c1.position.set(x, h * 0.66, z);
    c1.scale.set(1.22, 0.68, 1.22);
    staticG.add(c1);
  }

  const addTerracottaJaliScreen = (targetG, cx, y0, cz, length = 7.2, height = 1.65, rotY = 0) => {
    const jGrp = new THREE.Group();
    jGrp.position.set(cx, y0, cz);
    jGrp.rotation.y = rotY;
    box(jGrp, [length, 0.28, 0.28], [0, 0.14, 0], kuBrick);
    box(jGrp, [length + 0.24, 0.11, 0.36], [0, height + 0.05, 0], kuWhiteConc);
    for (const px of [-length * 0.5 + 0.18, 0, length * 0.5 - 0.18]) {
      box(jGrp, [0.32, height, 0.34], [px, height * 0.5, 0], kuBrick);
      box(jGrp, [0.40, 0.09, 0.42], [px, height + 0.10, 0], kuWhiteConc);
    }
    const bays = Math.max(2, Math.round((length - 0.8) / 0.48));
    const stepX = (length - 0.8) / bays;
    for (let i = 0; i <= bays; i++) {
      const bx = -(length - 0.8) * 0.5 + i * stepX;
      if (Math.abs(bx) < 0.22) continue;
      box(jGrp, [0.09, height - 0.32, 0.16], [bx, 0.28 + (height - 0.32) * 0.5, 0], kuBrick);
    }
    for (const ry of [0.58, 0.96, 1.34]) {
      if (ry < height - 0.12) box(jGrp, [length - 0.4, 0.08, 0.16], [0, ry, 0], kuBrick);
    }
    targetG.add(jGrp);
  };

  const addCampusBench = (cx, cz, rotY = 0, label = 'খুলনা বিশ্ববিদ্যালয় ক্যাম্পাস বেঞ্চ') => {
    const bGrp = new THREE.Group();
    bGrp.position.set(cx, 0, cz);
    bGrp.rotation.y = rotY;
    for (const sx of [-0.82, 0.82]) {
      box(bGrp, [0.08, 0.44, 0.54], [sx, 0.22, 0], kuSteelDark);
      box(bGrp, [0.08, 0.56, 0.08], [sx, 0.62, -0.23], kuSteelDark);
      box(bGrp, [0.08, 0.06, 0.48], [sx, 0.56, -0.02], kuSteelDark);
    }
    for (const sz of [-0.14, 0.0, 0.14]) box(bGrp, [1.86, 0.05, 0.11], [0, 0.44, sz], kuWood);
    for (const by of [0.64, 0.82]) box(bGrp, [1.86, 0.12, 0.05], [0, by, -0.22], kuWood);
    staticG.add(bGrp);
    seats.push({ seatX: cx, seatZ: cz, seatY: 0.48, yaw: rotY, fy: 0, label });
    const alignedZ = Math.abs(Math.sin(rotY)) < 0.4;
    addOBB(cx, cz, alignedZ ? 1.9 : 0.6, alignedZ ? 0.6 : 1.9, 0, 1.0);
  };

  // Helper to configure loaded architectural Blender GLBs identically to Circuit House & Judge Court
  const loadedGLBGroup = new THREE.Group();
  loadedGLBGroup.name = 'KU_Blender_GLB_District';
  root.add(loadedGLBGroup);
  const tmpBox = new THREE.Box3();
  const tmpSize = new THREE.Vector3();

  function loadArchitecturalGLB(url, name, pos, rotY = 0, scale = 1.0, opts = {}) {
    try {
      const gltfLoader = createConfiguredGLTFLoader();
      gltfLoader.load(url, (gltf) => {
        const model = gltf.scene;
        model.name = name;
        model.position.set(pos[0], pos[1], pos[2]);
        model.rotation.y = rotY;
        model.scale.setScalar(scale);
        model.updateMatrixWorld(true);

        const glbMats = [];
        model.traverse((obj) => {
          if (!obj.isMesh) return;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          let isGlass = false;
          let isAO = false;
          for (const mat of mats) {
            if (!mat) continue;
            glbMats.push(mat);
            const mName = (mat.name || '').toLowerCase();
            if (mName.includes('baked_contact_ao') || (obj.name && obj.name.includes('Baked_Contact_AO'))) {
              isAO = true;
              mat.transparent = true;
              mat.depthWrite = false;
              mat.polygonOffset = true;
              mat.polygonOffsetFactor = -1;
              mat.polygonOffsetUnits = -1;
            }
            if (mName.includes('glass')) {
              isGlass = true;
              mat.transparent = true;
              mat.opacity = 0.36;
              mat.roughness = 0.06;
              mat.side = THREE.DoubleSide;
              mat.depthWrite = false;
            }
            if (mName.includes('3dletters') || mName.includes('tvscreen') || mName.includes('monitorglow') || mName.includes('screenglow') || mName.includes('soffit') || mName.includes('led')) {
              emissiveList.push({ mat, day: 0.40, night: 1.55 });
            }
          }
          if (isAO) {
            obj.castShadow = false;
            obj.receiveShadow = false;
            obj.renderOrder = 2;
            return;
          }
          let big = false;
          if (!isGlass && obj.geometry) {
            if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
            if (obj.geometry.boundingBox) {
              tmpBox.copy(obj.geometry.boundingBox).applyMatrix4(obj.matrixWorld);
              tmpBox.getSize(tmpSize);
              big = Math.max(tmpSize.x, tmpSize.y, tmpSize.z) >= (opts.shadowMin ?? 2.8);
            }
          }
          obj.castShadow = !isGlass && (opts.castAll ?? big);
          obj.receiveShadow = !isGlass;
        });

        try {
          mergeStaticMeshes(model);
        } catch { /* fallback keep hierarchy */ }
        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.matrixAutoUpdate = false;
            obj.updateMatrix();
          }
        });
        loadedGLBGroup.add(model);

        // Staggered GPU VRAM texture upload (zero frame stutter when warping near KU!)
        if (renderer && typeof renderer.initTexture === 'function') {
          const texList = [];
          const seenTex = new Set();
          for (const mat of glbMats) {
            for (const t of [mat.map, mat.normalMap, mat.roughnessMap, mat.metalnessMap, mat.emissiveMap]) {
              if (t && !seenTex.has(t)) {
                seenTex.add(t);
                texList.push(t);
              }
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
      });
    } catch { /* Node environment fallback */ }
  }

  // ============================================================================
  // A. LAZY-LOAD ALL BLENDER GLB HERO LANDMARKS ONLY WHEN NEAR CAMPUS!
  // ============================================================================
  const krishPositions = [
    [-1132, 473.5, 5.8, 0.1], [-1169, 474.5, 6.2, 1.4],
    [-1132, 517.5, 5.8, 2.5], [-1169, 517.5, 5.8, 0.7],
    [-1198, 483.5, 6.2, 1.9], [-1256, 483.5, 6.4, 3.1],
    [-1258, 506.5, 6.2, 2.2], [-1246, 534.0, 5.8, 0.5],
  ];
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
    ensureGateLoaded();
    loadArchitecturalGLB('./assets/ku_odommo_bangla.glb', 'KU_Odommo_Bangla_GLB', [-1180.0, 0.0, 495.0], 0, 1.0, { castAll: true });
    loadArchitecturalGLB('./assets/ku_white_hall.glb', 'KU_White_Residential_Hall_GLB', [-1314.0, 0.0, 444.0], 0, 1.0, { shadowMin: 3.2 });
    loadArchitecturalGLB('./assets/ku_white_mosque.glb', 'KU_White_Central_Mosque_GLB', [-1318.0, 0.0, 546.0], 0, 1.0, { shadowMin: 3.0 });
    loadArchitecturalGLB('./assets/ku_white_ab1.glb', 'KU_White_AB1_GLB', [-1212.0, 0.0, 445.0], 0, 1.0, { shadowMin: 3.2 });
    loadArchitecturalGLB('./assets/ku_white_admin.glb', 'KU_White_Admin_GLB', [-1314.0, 0.0, 495.0], 0, 1.0, { shadowMin: 3.2 });

    try {
      const gltfLoader = createConfiguredGLTFLoader();
      gltfLoader.load('./assets/shaheed_minar_red_sun.glb', (gltf) => {
        const smModel = gltf.scene;
        smModel.name = 'KU_Central_Shaheed_Minar_GLB';
        smModel.position.set(-1178.0, 0.04, 548.0);
        smModel.rotation.y = Math.PI;
        smModel.scale.setScalar(0.82);
        smModel.traverse((ch) => {
          if (!ch.isMesh) return;
          ch.castShadow = !/Plaza|Strip/i.test(ch.name || '');
          ch.receiveShadow = true;
        });
        dynamicG.add(smModel);
      });
      gltfLoader.load('./assets/krishnachura_tree.glb', (gltf) => {
        const proto = gltf.scene;
        for (const [kx, kz, kScale, kRot] of krishPositions) {
          const inst = proto.clone();
          inst.position.set(kx, 0.02, kz);
          inst.rotation.y = kRot;
          inst.scale.setScalar(kScale);
          inst.traverse((ch) => {
            if (!ch.isMesh) return;
            ch.castShadow = false;
            ch.receiveShadow = true;
          });
          dynamicG.add(inst);
        }
      });
    } catch {
      for (const [kx, kz, kScale] of krishPositions) {
        addShadeTree(kx, kz, 'krishnachura', kScale * 0.16);
      }
    }
  }

  // ============================================================================
  // 0. COMPACT LUSH GREEN CAMPUS LAWN, INTERNAL ROADS & HIGHWAY CURVE JOINTS
  // ============================================================================
  const lawn = box(staticG, [238, 0.02, 178], [-1240, 0.002, 495], kuLawnMat, { castShadow: false });
  lawn.receiveShadow = true;

  function hwyWestFenceX(z) {
    if (z <= 495) {
      const t = (z - 408) / (495 - 408);
      return -1108.5 + t * (-1123.5 - -1108.5);
    }
    const t = (z - 495) / (582 - 495);
    return -1123.5 + t * (-1129.5 - -1123.5);
  }

  // Wide Smooth Driveways Welding Main Gate (-1124.5, 495) & Second Gate (-1112, 424) onto Highway
  box(staticG, [24, 0.024, 24], [-1122, 0.008, 495], kuRoadMat, { castShadow: false });
  box(staticG, [18, 0.024, 15], [-1112, 0.008, 420], kuRoadMat, { castShadow: false });
  addRoadStrip([[hwyWestFenceX(408) + 1.8, 408], [hwyWestFenceX(474) + 1.8, 474]], 2.2, 0.015, 0);
  addRoadStrip([[hwyWestFenceX(516) + 1.8, 516], [hwyWestFenceX(582) + 1.8, 582]], 2.2, 0.015, 0);

  // Ceremonial Main Axis: Main Gate -> Hadi Chattar (-1180, 495) -> White Admin Forecourt (-1304, 495)
  addRoadStrip([[-1116, 495], [-1180, 495]], 12.6, 0.020, 1.80);
  addRoadStrip([[-1180, 495], [-1298, 495]], 9.6, 0.020, 1.65);

  // North Road Loop (2nd Gate -1108,418 -> AB-1 -> Central Library -> Khan Jahan Ali Hall)
  addRoadStrip([[-1108, 418], [-1180, 418], [-1344, 418]], 8.0, 0.019, 1.50);
  addRoadStrip([[-1180, 418], [-1180, 495]], 8.4, 0.019, 1.50);
  // North Quad Promenade right in front of Hall / Library / AB-1 (z = 468)
  addRotBox(staticG, [152, 0.12, 3.6], [-1260, 0.06, 468], kuPaver, 0, { castShadow: false, uvScale: 3.2 });
  // Central N-S Herringbone Paver Promenade
  addRotBox(staticG, [3.0, 0.12, 138], [-1246, 0.06, 495], kuPaver, 0, { castShadow: false, uvScale: 3.0 });

  // South Cultural & Mosque Road Loop
  addRoadStrip([[-1180, 495], [-1180, 570], [-1344, 570]], 8.0, 0.019, 1.50);
  addRoadStrip([[-1344, 418], [-1344, 570]], 7.8, 0.019, 1.40);

  // Hadi Chattar Paver Roundabout Plaza + Radiating Granite Rings
  const hadiFloor = new THREE.Mesh(new THREE.CylinderGeometry(16.8, 16.8, 0.028, 48), kuPaver);
  hadiFloor.position.set(-1180, 0.014, 495);
  hadiFloor.receiveShadow = true;
  staticG.add(hadiFloor);
  for (const rRing of [10.4, 15.6]) {
    const rMesh = new THREE.Mesh(new THREE.RingGeometry(rRing - 0.35, rRing + 0.35, 48), kuWhite);
    rMesh.rotation.x = -Math.PI * 0.5;
    rMesh.position.set(-1180, 0.030, 495);
    staticG.add(rMesh);
  }

  // Grand Landscaped Entrance Forecourt inside Main Gate ("গেটের ভেতরের চত্বর": x = -1126 .. -1172, z = 495)
  {
    const bougainMat = new THREE.MeshStandardMaterial({ color: 0xdb2777, roughness: 0.72 });
    const ixoraMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.74 });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x786b59, roughness: 0.88 });
    const brassJetMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.14, transparent: true, opacity: 0.72 });

    function addRoyalPalm(px, pz, scale = 1.0) {
      cylinder(staticG, 0.14 * scale, 0.22 * scale, 5.4 * scale, [px, 2.7 * scale, pz], palmTrunkMat, 9);
      cylinder(staticG, 0.18 * scale, 0.15 * scale, 1.1 * scale, [px, 5.6 * scale, pz], foliageMat, 9);
      for (let fi = 0; fi < 7; fi++) {
        const ang = (fi / 7) * Math.PI * 2 + (px * 0.13);
        const frond = addRotBox(staticG, [0.36 * scale, 0.07 * scale, 2.4 * scale], [px + Math.sin(ang) * 1.05 * scale, 6.0 * scale, pz + Math.cos(ang) * 1.05 * scale], foliageMat, ang, { castShadow: false });
        frond.rotation.x = 0.36;
      }
      addCircle(px, pz, 0.24 * scale, 5.8 * scale);
    }

    function addStoneBollardLight(bx, bz) {
      box(staticG, [0.22, 0.62, 0.22], [bx, 0.31, bz], kuGraniteBlack);
      box(dynamicG, [0.18, 0.18, 0.18], [bx, 0.70, bz], lampGlow, { castShadow: false });
      box(staticG, [0.24, 0.06, 0.24], [bx, 0.82, bz], kuSteelDark);
    }

    // 1) Twin Royal Palm & Floral Garden Borders Flanking Ceremonial Gate Boulevard (keeping 12.6m central boulevard 100% drivable!)
    for (const [mz, sideSign] of [[486.6, -1], [503.4, 1]]) {
      box(staticG, [32.0, 0.28, 1.85], [-1148.0, 0.14, mz], kuBrick);
      box(staticG, [31.2, 0.32, 1.35], [-1148.0, 0.16, mz], kuLawnMat, { castShadow: false });
      addOBB(-1148.0, mz, 32.1, 1.95, 0, 1.8);
      for (let i = 0; i < 6; i++) {
        const fx = -1161.0 + i * 5.2;
        addRoyalPalm(fx, mz, 0.92 + (i % 2) * 0.12);
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), (i + (sideSign > 0 ? 1 : 0)) % 2 === 0 ? bougainMat : ixoraMat);
        bush.position.set(fx + 2.2, 0.50, mz);
        staticG.add(bush);
        addStoneBollardLight(fx + 1.0, mz - sideSign * 1.15);
      }
    }

    // 2) Twin Herringbone Forecourt Plazas Flanking Inside Gate (North z=478..485, South z=505..514)
    for (const [pz, bSign] of [[481.2, -1], [509.2, 1]]) {
      box(staticG, [36.0, 0.14, 7.6], [-1148.0, 0.07, pz], kuPaver, { castShadow: false, uvScale: 2.8 });
      addSlab(-1148.0, pz, 36.0, 7.6, 0.14);
      // Terracotta garden flowerbeds lining outer edge of entry court
      box(staticG, [10.0, 0.34, 1.5], [-1140.0, 0.17, pz + bSign * 3.1], kuBrick);
      box(staticG, [9.5, 0.38, 1.1], [-1140.0, 0.19, pz + bSign * 3.1], foliageMat, { castShadow: false });
      addOBB(-1140.0, pz + bSign * 3.1, 10.1, 1.6, 0, 1.0);
    }

    // 3) KU Heritage Welcome Mosaic Wall right inside Gate (-1140, 479.8)
    box(staticG, [7.6, 0.32, 1.5], [-1140.0, 0.16, 479.8], kuWhiteConc);
    box(staticG, [6.8, 2.35, 0.42], [-1140.0, 1.48, 479.8], kuBrick);
    box(staticG, [7.1, 0.18, 0.56], [-1140.0, 2.72, 479.8], kuWhite);
    addLogoMedallion(dynamicG, [-1142.3, 1.62, 480.04], 0, 0.92);
    addSign(dynamicG, {
      title: 'স্বাগতম · খুলনা বিশ্ববিদ্যালয় (EST. 1991)',
      subtitle: 'জ্ঞান, নৈতিকতা ও প্রগতি · প্রবেশ করি জ্ঞানালয়ে',
      bg: '#0f3d2e', accent: '#fde047', width: 720, height: 180,
    }, [-1139.2, 1.62, 480.05], 0, 4.6, 1.15);
    addOBB(-1140.0, 479.8, 7.6, 1.6, 0, 2.8);

    // 4) Covered Student Bus Waiting Pavilion (শিক্ষার্থী ছাউনি) at (-1156, 511.2)
    box(staticG, [9.2, 0.24, 3.8], [-1156.0, 0.12, 511.2], kuWhiteConc);
    box(staticG, [9.4, 0.16, 4.2], [-1156.0, 3.08, 511.0], kuSteelDark);
    box(staticG, [9.0, 0.10, 3.8], [-1156.0, 2.98, 511.0], kuBrick);
    for (const sx of [-1160.0, -1156.0, -1152.0]) {
      cylinder(staticG, 0.11, 0.13, 2.85, [sx, 1.54, 512.7], kuChrome, 8);
      addCircle(sx, 512.7, 0.18, 3.0);
    }
    addSign(dynamicG, { title: 'শিক্ষার্থী বাস অপেক্ষাগার · KU BUS STOP', subtitle: 'রুট: ভার্সিটি ↔ গল্লামারী ↔ শিববাড়ী ↔ রূপসা', bg: '#064e3b', accent: '#fde047' }, [-1156.0, 2.65, 509.1], Math.PI, 6.4, 0.72);
    addCampusBench(-1158.0, 511.5, Math.PI, 'বাস স্টপ শিক্ষার্থী বেঞ্চ (KU Main Gate)');
    addCampusBench(-1154.0, 511.5, Math.PI, 'বাস স্টপ শিক্ষার্থী বেঞ্চ (KU Main Gate)');

    // 5) Student Bicycle & Motorbike Parking Stand + 3D Campus Bicycles (-1156, 480.5)
    box(staticG, [8.4, 0.12, 3.2], [-1156.0, 0.06, 480.5], kuConcrete, { castShadow: false });
    box(staticG, [8.6, 0.08, 3.4], [-1156.0, 2.55, 480.5], kuBrick);
    for (const rx of [-1159.8, -1152.2]) {
      for (const rz of [479.2, 481.8]) cylinder(staticG, 0.06, 0.07, 2.5, [rx, 1.30, rz], kuSteelDark, 8);
    }
    for (let bi = 0; bi < 4; bi++) {
      const bpx = -1158.5 + bi * 1.65;
      const bpz = 480.5;
      const wheelMat = kuSteelDark;
      for (const wOff of [-0.55, 0.55]) {
        const wMesh = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.032, 6, 14), wheelMat);
        wMesh.rotation.y = Math.PI * 0.5;
        wMesh.position.set(bpx, 0.44, bpz + wOff);
        staticG.add(wMesh);
      }
      rodBetween(staticG, [bpx, 0.44, bpz - 0.55], [bpx, 0.84, bpz - 0.15], 0.022, kuGold, 6);
      rodBetween(staticG, [bpx, 0.84, bpz - 0.15], [bpx, 0.78, bpz + 0.42], 0.022, kuGold, 6);
      rodBetween(staticG, [bpx, 0.44, bpz + 0.55], [bpx, 0.96, bpz + 0.42], 0.020, kuChrome, 6);
      box(staticG, [0.46, 0.04, 0.04], [bpx, 0.96, bpz + 0.42], kuSteelDark);
    }
    addOBB(-1156.0, 480.5, 8.6, 3.4, 0, 2.6);

    // 6) Architecture Discipline "Uthan" Open Courtyard Pavilion (-1158, 446)
    const ux = -1158.0;
    const uz = 446.0;
    box(staticG, [15.5, 0.24, 13.5], [ux, 0.12, uz], kuPaver, { castShadow: false, uvScale: 2.5 });
    box(staticG, [12.5, 0.22, 10.5], [ux, 0.35, uz], kuBrick, { castShadow: false });
    addSlab(ux, uz, 15.5, 13.5, 0.24);
    addSlab(ux, uz, 12.5, 10.5, 0.46);
    for (const px of [ux - 5.4, ux, ux + 5.4]) {
      for (const pz of [uz - 4.4, uz + 4.4]) {
        box(staticG, [0.44, 4.1, 0.44], [px, 2.45, pz], kuWhite);
        addOBB(px, pz, 0.48, 0.48, 0, 4.5);
      }
    }
    // Cantilevered pergola concrete roof louvers + terracotta brick focal screen
    for (let li = -4; li <= 4; li++) {
      box(staticG, [12.8, 0.24, 0.28], [ux, 4.52, uz + li * 1.15], kuWhite);
    }
    addTerracottaJaliScreen(staticG, ux, 0.46, uz - 4.8, 9.6, 1.85, 0);
    // Curved Amphitheater Critique Steps inside Uthan
    box(staticG, [5.4, 0.42, 1.3], [ux - 2.6, 0.67, uz + 1.8], kuWhiteConc);
    box(staticG, [2.2, 0.85, 1.6], [ux + 2.8, 0.88, uz], kuDarkWood);
    box(staticG, [1.5, 0.65, 1.1], [ux + 2.8, 1.62, uz], kuWhite); // White architectural campus scale model on display pedestal!
    addOBB(ux + 2.8, uz, 2.3, 1.7, 0, 2.3);
    addSign(dynamicG, { title: 'স্থাপত্য ডিসিপ্লিন উথান ও প্রদর্শনী চত্বর', subtitle: 'ARCHITECTURE COURTYARD (UTHAN) · KU', bg: '#7c2d12', accent: '#fde047' }, [ux, 4.05, uz + 4.45], Math.PI, 7.6, 0.85);
    addCampusBench(ux - 2.6, uz + 3.2, Math.PI, 'উথান মুক্ত চত্বর বেঞ্চ (ArchKU)');

    // 7) Twin Mirror Reflection Pools Flanking Admin Axis (-1276, 481.5 & 508.5)
    for (const rpz of [481.5, 508.5]) {
      box(staticG, [18.4, 0.34, 6.2], [-1276.0, 0.17, rpz], kuWhite);
      box(staticG, [17.4, 0.36, 5.2], [-1276.0, 0.19, rpz], kuBrick);
      const pWater = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 4.6), waterMat);
      pWater.rotation.x = -Math.PI * 0.5;
      pWater.position.set(-1276.0, 0.38, rpz);
      dynamicG.add(pWater);
      for (const jx of [-1280.5, -1276.0, -1271.5]) {
        cylinder(staticG, 0.14, 0.22, 0.42, [jx, 0.44, rpz], kuGold, 10);
        const jet = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.15, 10), brassJetMat);
        jet.position.set(jx, 1.12, rpz);
        dynamicG.add(jet);
      }
      addOBB(-1276.0, rpz, 18.4, 6.2, 0, 1.2);
      addStoneBollardLight(-1284.5, rpz);
      addStoneBollardLight(-1267.5, rpz);
    }
  }

  // Boundary Wall (Architectural Brick + White Concrete Piers & Steel Pickets)
  function buildBoundaryWall(x0, z0, x1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 2.0) return;
    const yaw = Math.atan2(dx, dz);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    addRotBox(staticG, [0.38, 1.15, len], [mx, 0.575, mz], kuBrick, yaw);
    addRotBox(staticG, [0.48, 0.16, len + 0.1], [mx, 1.22, mz], kuWhite, yaw);
    addRotBox(staticG, [0.09, 0.07, len], [mx, 2.36, mz], kuSteelDark, yaw);
    addRotBox(staticG, [0.07, 0.05, len], [mx, 1.54, mz], kuSteelDark, yaw);
    const bays = Math.max(2, Math.round(len / 5.0));
    for (let i = 0; i <= bays; i++) {
      const t = i / bays;
      addRotBox(staticG, [0.64, 2.66, 0.64], [x0 + dx * t, 1.33, z0 + dz * t], kuBrick, yaw);
      addRotBox(staticG, [0.74, 0.16, 0.74], [x0 + dx * t, 2.72, z0 + dz * t], kuWhite, yaw);
    }
    const pickets = Math.floor(len / 0.72);
    for (let k = 1; k < pickets; k++) {
      if (k % 7 === 0) continue;
      const f = k / pickets;
      addRotBox(staticG, [0.036, 1.10, 0.036], [x0 + dx * f, 1.82, z0 + dz * f], kuSteelDark, yaw, { castShadow: false });
    }
    addOBB(mx, mz, 0.6, len, yaw, 2.9);
  }
  buildBoundaryWall(hwyWestFenceX(408), 408, hwyWestFenceX(412), 412);
  buildBoundaryWall(hwyWestFenceX(428), 428, hwyWestFenceX(473), 473);
  buildBoundaryWall(hwyWestFenceX(517), 517, hwyWestFenceX(582), 582);
  buildBoundaryWall(-1356, 408, hwyWestFenceX(408), 408);
  buildBoundaryWall(-1356, 582, hwyWestFenceX(582), 582);
  buildBoundaryWall(-1356, 408, -1356, 582);

  // ============================================================================
  // 1. MAIN GATE OVERLAYS: SIGNAGE, PAVILION INTERIORS, COLLISIONS & DRINKING FOUNTAIN
  //    (3D Structure comes from `ku_main_gate.glb` @ [-1124.5, 0, 495])
  // ============================================================================
  {
    const GX = -1124.5;
    const GZ = 495.0;

    // Walkway slabs & approach aprons at Main Gate
    addSlab(GX - 0.8, GZ + 14.2, 13.4, 14.8, 0.34); // South/Left pavilion plinth
    addSlab(GX - 0.8, GZ - 14.2, 13.4, 14.8, 0.34); // North/Right podium plinth
    addStairRamp({ minX: GX + 3.0, maxX: GX + 7.7, minZ: GZ + 16.0, maxZ: GZ + 21.2, axis: 'x', c0: GX + 7.6, c1: GX + 3.2, y0: 0.02, y1: 0.34 });
    addStairRamp({ minX: GX + 3.0, maxX: GX + 7.7, minZ: GZ - 21.2, maxZ: GZ - 16.0, axis: 'x', c0: GX + 7.6, c1: GX + 3.2, y0: 0.02, y1: 0.34 });

    // Colliders matching GLB solids (leaving 2 wide open 5.4m road lanes & pavilion entrance clear!)
    addOBB(GX - 0.6, GZ, 9.8, 2.45, 0, 4.4); // Center median curb & pylon
    addOBB(GX + 1.15, GZ + 20.55, 0.85, 0.85, 0, 9.5); // Left outer pier
    addOBB(GX - 2.05, GZ + 13.6, 0.35, 7.6, 0, 4.4); // Glass pavilion back wall
    addOBB(GX - 0.35, GZ + 9.9, 3.4, 0.25, 0, 4.0); // Glass pavilion north wall
    addOBB(GX - 0.35, GZ + 17.3, 3.4, 0.25, 0, 4.0); // Glass pavilion south wall
    addOBB(GX + 1.30, GZ + 11.25, 0.25, 2.4, 0, 4.0); // Front glass wing N
    addOBB(GX + 1.30, GZ + 15.95, 0.25, 2.4, 0, 4.0); // Front glass wing S
    addOBB(GX - 1.4, GZ + 7.1, 2.9, 0.25, 0, 2.0); // Open south gate leaf
    addOBB(GX - 1.4, GZ - 7.1, 2.9, 0.25, 0, 2.0); // Open north gate leaf
    addOBB(GX + 0.1, GZ - 14.0, 2.8, 13.5, 0, 4.0); // Right white vertical blades & KHULNA UNIVERSITY wall
    addOBB(GX - 3.6, GZ - 13.25, 3.2, 4.9, 0, 8.6); // Right brick L-frame tower

    // Real Architectural Floating Wall Lettering directly on the Slanted Concrete Monolith + Center White Pylon (`ku_gate_2025.jpg`)
    addLogoMedallion(dynamicG, [GX + 1.72, 7.35, GZ + 19.1], Math.PI * 0.5, 1.90);
    addWallTextOverlay(dynamicG, {
      title: 'খুলনা বিশ্ববিদ্যালয়',
      subtitle: 'শহীদ মীর মুগ্ধ তোরণ',
      color: '#ffffff',
    }, [GX + 1.72, 7.15, GZ + 14.0], Math.PI * 0.5, 6.4, 1.55);

    addLogoMedallion(dynamicG, [GX + 2.04, 2.15, GZ], Math.PI * 0.5, 1.25);
    addWallTextOverlay(dynamicG, {
      title: 'শহীদ মীর মুগ্ধ তোরণ',
      subtitle: 'খুলনা বিশ্ববিদ্যালয় · স্থাপিত ১৯৯১',
      color: '#0f172a',
      shadowCol: 'rgba(255, 255, 255, 0.55)',
    }, [GX + 2.04, 3.32, GZ], Math.PI * 0.5, 1.66, 0.52);

    // Pavilion Interior Furniture (Security Reception inside South Glazed Pavilion, clear central doorway!)
    const gateInt = new THREE.Group();
    box(gateInt, [1.0, 0.85, 2.8], [GX - 0.9, 0.34 + 0.425, GZ + 15.2], kuWood);
    box(gateInt, [0.06, 0.48, 0.82], [GX - 0.9, 0.34 + 1.12, GZ + 15.2], screenGlow);
    box(gateInt, [0.36, 0.04, 0.48], [GX - 0.9, 0.34 + 0.87, GZ + 14.3], kuGold); // visitor logbook
    box(gateInt, [0.50, 0.44, 0.50], [GX - 1.5, 0.34 + 0.22, GZ + 15.2], kuDarkWood);
    box(gateInt, [0.52, 0.44, 0.52], [GX + 0.3, 0.34 + 0.22, GZ + 11.4], kuDarkWood);
    cylinder(gateInt, 0.18, 0.14, 0.42, [GX + 0.4, 0.34 + 0.21, GZ + 16.5], kuBrick, 10);
    cylinder(gateInt, 0.28, 0.18, 0.36, [GX + 0.4, 0.34 + 0.56, GZ + 16.5], foliageMat, 10);
    seats.push({ seatX: GX - 1.5, seatZ: GZ + 15.2, seatY: 0.82, yaw: Math.PI * 0.5, fy: 0.34, label: 'গেট নিরাপত্তা রিসিপশন চেয়ার (KU Main Gate)' });
    addCeilingFan(GX - 0.4, 3.60, GZ + 13.6, dynamicG);
    mergeStaticMeshes(gateInt);
    root.add(gateInt);
    interiorGroups.push({ group: gateInt, cx: GX, cz: GZ + 13.6, maxDistSq: 75 * 75 });
    zoneBoxes.push({ minX: GX - 2.2, maxX: GX + 1.4, minZ: GZ + 9.9, maxZ: GZ + 17.3, minY: 0, maxY: 4.0, label: 'শহীদ মীর মুগ্ধ তোরণ · গেট রিসিপশন ও নিরাপত্তা কেন্দ্র' });

    // Shaheed Mir Mugdho Memorial Water Station right beside Gate Entrance (architectural canopy & dual fountains)
    box(staticG, [2.2, 0.24, 2.2], [GX + 4.4, 0.12, GZ + 9.4], kuBrick);
    box(staticG, [1.85, 0.78, 1.85], [GX + 4.4, 0.63, GZ + 9.4], kuGraniteBlack);
    box(staticG, [1.65, 0.14, 1.65], [GX + 4.4, 1.09, GZ + 9.4], kuWhite);
    box(staticG, [1.20, 0.06, 0.42], [GX + 4.4, 1.18, GZ + 9.4], kuChrome);
    for (const tzOff of [-0.32, 0.32]) {
      cylinder(staticG, 0.025, 0.030, 0.28, [GX + 4.4, 1.32, GZ + 9.4 + tzOff], kuChrome, 10);
      cylinder(staticG, 0.10, 0.06, 0.06, [GX + 4.25, 1.20, GZ + 9.4 + tzOff], kuChrome, 10);
    }
    cylinder(staticG, 0.24, 0.28, 0.86, [GX + 4.4, 1.56, GZ + 9.4], kuChrome, 14);
    box(staticG, [2.6, 0.08, 2.4], [GX + 4.4, 2.78, GZ + 9.4], kuWhiteConc);
    box(staticG, [2.7, 0.05, 2.5], [GX + 4.4, 2.84, GZ + 9.4], kuSteelDark);
    addSign(dynamicG, { title: 'শহীদ মীর মুগ্ধ স্মৃতি সুপেয় পানি কর্নার', subtitle: '"পানি লাগবে ভাই, পানি?" — জুলাই ২০২৪', bg: '#0c4a6e', accent: '#fde047' }, [GX + 4.4, 2.32, GZ + 9.4], Math.PI * 0.5, 2.2, 0.68);
    addOBB(GX + 4.4, GZ + 9.4, 2.2, 2.2, 0, 2.9);

    // Twin Ceremonial Flagpoles (Bangladesh & Khulna University Flags flanking Main Gate Approach)
    const bdFlagMat = new THREE.MeshStandardMaterial({ color: 0x006a4e, roughness: 0.72, side: THREE.DoubleSide });
    const kuFlagMat = new THREE.MeshStandardMaterial({ color: 0x0f3d2e, roughness: 0.72, side: THREE.DoubleSide });
    for (const [fz, isBd] of [[GZ - 7.8, true], [GZ + 7.8, false]]) {
      cylinder(staticG, 0.42, 0.50, 0.42, [GX + 6.4, 0.21, fz], kuWhiteConc, 12);
      cylinder(staticG, 0.055, 0.085, 8.6, [GX + 6.4, 4.5, fz], kuChrome, 10);
      const fin = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), kuGold);
      fin.position.set(GX + 6.4, 8.85, fz);
      staticG.add(fin);
      box(staticG, [1.5, 0.92, 0.03], [GX + 7.15, 8.2, fz], isBd ? bdFlagMat : kuFlagMat);
      if (isBd) {
        const sun = cylinder(staticG, 0.24, 0.24, 0.04, [GX + 7.10, 8.2, fz], kuSunRed, 16);
        sun.rotation.x = Math.PI * 0.5;
      } else {
        box(staticG, [0.42, 0.42, 0.04], [GX + 7.15, 8.2, fz], kuGold);
      }
      addCircle(GX + 6.4, fz, 0.55, 8.8);
    }

    // Illuminated KU Campus Architectural Directory Kiosk beside Main Promenade
    box(staticG, [0.34, 2.25, 2.8], [-1134.5, 1.125, GZ + 9.2], kuSteelDark);
    box(staticG, [0.44, 0.14, 3.0], [-1134.5, 2.28, GZ + 9.2], kuBrick);
    addSign(dynamicG, { title: 'ক্যাম্পাস মানচিত্র · খুলনা বিশ্ববিদ্যালয়', subtitle: 'হাদী চত্বর → অদম্য বাংলা · গোলপাতা ক্যাফে · কেন্দ্রীয় গ্রন্থাগার', line3: 'শহীদ মিনার · প্রশাসন ভবন · একাডেমিক ভবন-১ · জামে মসজিদ', bg: '#0f172a', accent: '#38bdf8', width: 640, height: 260 }, [-1134.3, 1.38, GZ + 9.2], Math.PI * 0.5, 2.4, 1.10);
    addOBB(-1134.5, GZ + 9.2, 0.5, 2.9, 0, 2.4);

    // Interactive [E] Boom Gate on Inbound Lane (open by default)
    const boomPiv = new THREE.Group();
    boomPiv.position.set(GX - 2.6, 1.05, GZ - 6.2);
    dynamicG.add(boomPiv);
    box(staticG, [0.44, 1.12, 0.44], [GX - 2.6, 0.56, GZ - 6.2], kuGold);
    box(boomPiv, [0.10, 0.10, 4.8], [0, 0, 2.4], kuSunRed);
    boomPiv.rotation.x = -Math.PI * 0.44;
    interactiveDoors.push({
      x: GX - 2.6, z: GZ - 4.8, pivot: boomPiv, axis: 'x',
      openAngle: -Math.PI * 0.44, closedAngle: 0, isOpen: true, ratio: 1,
      labelOpen: '[E] গেট ব্যারিয়ার নামান (Close KU Gate)',
      labelClosed: '[E] গেট ব্যারিয়ার তুলুন (Open KU Gate)',
    });
  }

  // --- MODERNIST WHITE SECOND GATE (২য় ফটক) at (-1112, 418) ---
  {
    const g2X = -1112.0;
    const g2Z = 418.0;
    for (const sz of [-5.2, 5.2]) {
      box(staticG, [1.5, 6.2, 1.6], [g2X, 3.1, g2Z + sz], kuWhiteConc);
      box(staticG, [1.7, 0.28, 1.8], [g2X, 6.35, g2Z + sz], kuBrick);
      addOBB(g2X, g2Z + sz, 1.6, 1.7, 0, 6.6);
    }
    addTerracottaJaliScreen(staticG, g2X, 0, g2Z - 8.8, 5.2, 1.8, Math.PI * 0.5);
    addTerracottaJaliScreen(staticG, g2X, 0, g2Z + 8.8, 5.2, 1.8, Math.PI * 0.5);
    box(staticG, [1.7, 1.2, 12.0], [g2X, 5.75, g2Z], kuWhite);
    addLogoMedallion(dynamicG, [g2X + 0.95, 5.75, g2Z - 4.4], Math.PI * 0.5, 1.25);
    addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় · ২য় ফটক (SECOND GATE)', subtitle: 'HALLS & ACADEMIC QUADRANGLE · KU', bg: '#0f3d2e', accent: '#fde047' }, [g2X + 0.92, 5.75, g2Z + 0.6], Math.PI * 0.5, 8.4, 1.15);
  }

  // --- KHULNA UNIVERSITY GREEN BUS (matched to `academic_bldg_1.jpg` campus bus w/ clear windows & interior!) ---
  {
    const bx = -1154.0;
    const bz = 505.4;
    box(staticG, [13.2, 0.022, 4.4], [bx, 0.011, bz], kuPlazaMat, { castShadow: false });
    const bus = new THREE.Group();
    bus.position.set(bx, 0, bz);
    // Lower skirt, body waist & crimson university stripe
    box(bus, [10.4, 1.18, 2.45], [0, 1.04, 0], kuBusGreen);
    box(bus, [10.46, 0.24, 2.48], [0, 1.15, 0], kuSunRed);
    // Upper roof cap + twin rooftop AC pods + illuminated front route visor
    box(bus, [10.4, 0.30, 2.45], [0, 2.82, 0], kuWhite);
    box(bus, [10.46, 0.14, 2.49], [0, 2.66, 0], kuBusGreen);
    for (const ax of [-2.2, 1.8]) {
      box(bus, [1.95, 0.22, 1.45], [ax, 3.06, 0], kuWhiteConc);
    }
    // Structural window pillars (front A-pillars + side mullions + rear wall)
    for (const px of [-5.10, -3.4, -1.7, 0.0, 1.7, 3.4, 5.10]) {
      for (const pz of [-1.20, 1.20]) {
        box(bus, [0.14, 1.06, 0.09], [px, 2.13, pz], px === 5.10 || px === -5.10 ? kuBusGreen : kuSteelDark);
      }
    }
    box(bus, [0.18, 1.06, 2.42], [-5.12, 2.13, 0], kuBusGreen);
    // Clear translucent front windshield & panoramic left/right side windows (no opaque black bricks!)
    box(bus, [0.05, 0.98, 2.26], [5.14, 2.12, 0], kuGlass);
    for (const pz of [-1.21, 1.21]) {
      box(bus, [9.95, 0.96, 0.04], [0, 2.13, pz], kuGlass);
    }
    // Wipers, wing mirrors on arms, grille, headlights & taillights
    box(bus, [0.16, 0.42, 1.9], [5.24, 0.96, 0], kuSteelDark);
    for (const wz of [-0.95, 0.95]) {
      box(bus, [0.14, 0.20, 0.34], [5.24, 0.84, wz], lampGlow);
      box(bus, [0.14, 0.20, 0.30], [-5.24, 0.84, wz], kuSunRed);
      box(bus, [0.34, 0.04, 0.04], [5.34, 2.08, wz * 1.32], kuSteelDark);
      box(bus, [0.12, 0.30, 0.14], [5.48, 2.02, wz * 1.38], kuSteelDark);
    }
    // Full Interior Cabin inside KU Bus: wood deck floor, driver dash + steering wheel, 2x2 student seats & yellow poles!
    box(bus, [9.9, 0.08, 2.24], [0, 0.82, 0], kuDarkWood);
    box(bus, [0.55, 0.65, 1.05], [4.55, 1.15, 0.56], kuSteelDark);
    box(bus, [0.04, 0.22, 0.44], [4.30, 1.56, 0.62], screenGlow);
    const busSw = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 8, 18), kuSteelDark);
    busSw.rotation.y = Math.PI * 0.5;
    busSw.position.set(4.12, 1.50, 0.62);
    bus.add(busSw);
    for (const sx of [-3.6, -2.5, -1.4, -0.3, 0.8, 1.9, 3.0]) {
      for (const sz of [-0.76, 0.76]) {
        box(bus, [0.42, 0.14, 0.62], [sx, 1.18, sz], kuGlassSolid);
        box(bus, [0.10, 0.58, 0.60], [sx - 0.18, 1.48, sz], kuGlassSolid);
        box(bus, [0.08, 0.14, 0.50], [sx - 0.18, 1.82, sz], kuWhite);
      }
    }
    for (const wx of [-3.2, 3.2]) {
      for (const wz of [-1.14, 1.14]) {
        const wh = cylinder(bus, 0.46, 0.46, 0.30, [wx, 0.46, wz], kuSteelDark, 14);
        wh.rotation.x = Math.PI * 0.5;
        const rim = cylinder(bus, 0.24, 0.24, 0.32, [wx, 0.46, wz], kuChrome, 10);
        rim.rotation.x = Math.PI * 0.5;
      }
    }
    staticG.add(bus);
    addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় শিক্ষার্থী বাস', subtitle: 'KU CAMPUS ↔ GOLLAMARI ↔ RUPUSHA', bg: '#064e3b', accent: '#fde047' }, [bx, 3.25, bz - 1.28], Math.PI, 6.0, 0.55);
    addOBB(bx, bz, 10.6, 2.6, 0, 3.4);
  }

  // ============================================================================
  // 2. ODOMMO BANGLA OVERLAYS AT SHAHEED HADI CHATTAR (-1180, 495)
  // ============================================================================
  {
    const OX = -1180.0;
    const OZ = 495.0;
    addSlab(OX, OZ, 7.6, 7.6, 0.24);
    addOBB(OX, OZ, 5.2, 5.2, 0, 8.6);
    for (let ai = 0; ai < 8; ai++) {
      const ang = (ai / 8) * Math.PI * 2;
      const px = OX + Math.cos(ang) * 9.4;
      const pz = OZ + Math.sin(ang) * 9.4;
      cylinder(staticG, 0.42, 0.32, 0.48, [px, 0.24, pz], kuBrick, 10);
      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), ai % 2 === 0 ? krishFallbackMat : foliageMat);
      shrub.position.set(px, 0.62, pz);
      staticG.add(shrub);
    }
    addSign(dynamicG, {
      title: 'অদম্য বাংলা (ODOMMO BANGLA) · শহীদ হাদী চত্বর',
      subtitle: 'মহান মুক্তিযুদ্ধের ভাস্কর্য · খুলনা বিশ্ববিদ্যালয়',
      bg: '#451a03',
      accent: '#fde047',
    }, [OX + 2.85, 1.05, OZ], Math.PI * 0.5, 3.6, 0.84);
    for (const [bx, bz] of [[OX + 5.8, OZ - 5.8], [OX + 5.8, OZ + 5.8], [OX - 5.8, OZ - 5.8], [OX - 5.8, OZ + 5.8]]) {
      box(staticG, [0.34, 0.72, 0.34], [bx, 0.36, bz], kuGraniteBlack);
      box(dynamicG, [0.24, 0.22, 0.24], [bx, 0.82, bz], lampGlow, { castShadow: false });
    }
    zoneBoxes.push({ minX: OX - 12, maxX: OX + 12, minZ: OZ - 12, maxZ: OZ + 12, minY: 0, maxY: 8, label: 'শহীদ হাদী চত্বর · অদম্য বাংলা (KU)' });
  }

  // Shaheed Minar Brick & Granite Reflection Basin around (-1178, 548)
  {
    const smX = -1178.0;
    const smZ = 548.0;
    box(staticG, [24.0, 0.16, 17.5], [smX, 0.08, smZ + 1.0], kuBrick, { castShadow: false });
    const smPool = new THREE.Mesh(new THREE.PlaneGeometry(22.2, 15.6), waterMat);
    smPool.rotation.x = -Math.PI * 0.5;
    smPool.position.set(smX, 0.17, smZ + 1.0);
    dynamicG.add(smPool);
    for (const [lx, lz] of [[smX - 11.4, smZ - 7.0], [smX + 11.4, smZ - 7.0], [smX - 11.4, smZ + 9.0], [smX + 11.4, smZ + 9.0]]) {
      box(staticG, [0.42, 0.95, 0.42], [lx, 0.475, lz], kuBrick);
      box(dynamicG, [0.30, 0.24, 0.30], [lx, 1.08, lz], lampGlow, { castShadow: false });
    }
    addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় শহীদ মিনার', subtitle: 'ভাষা শহীদদের অমর স্মৃতিতে · ১৯৫২', bg: '#7f1d1d', accent: '#fde047' }, [smX, 1.15, smZ - 7.8], Math.PI, 6.2, 0.92);
  }

  // ============================================================================
  // 3. CULTURAL QUAD: KATKA MEMORIAL + MUKTO MONCHO (-1214, 554) & LOTUS POND (-1260, 546)
  // ============================================================================
  {
    const kx = -1214.0;
    const kz = 554.0;
    box(staticG, [10.0, 0.24, 8.0], [kx, 0.12, kz], kuWhite);
    box(staticG, [8.6, 0.16, 6.6], [kx, 0.32, kz], kuGraniteBlack);
    addSlab(kx, kz, 10.0, 8.0, 0.24);
    addSlab(kx, kz, 8.6, 6.6, 0.40);
    for (let i = 0; i < 11; i++) {
      const ang = -0.82 + (i / 10) * 1.64;
      const sh = 1.9 + Math.sin((i / 10) * Math.PI) * 1.6;
      box(staticG, [0.26, sh, 0.26], [kx + Math.sin(ang) * 3.0, 0.40 + sh * 0.5, kz - Math.cos(ang) * 1.9], i % 2 === 0 ? kuGraniteBlack : kuWhite);
    }
    // Mukto Moncho Curved Stepped Brick & Concrete Amphitheater Tiers + Terracotta Jali Wings
    for (let tier = 0; tier < 3; tier++) {
      const rad = 7.2 + tier * 1.25;
      const ty = 0.24 + tier * 0.28;
      for (let seg = -4; seg <= 4; seg++) {
        const a = (seg / 5) * 0.92;
        addRotBox(staticG, [1.55, 0.28, 1.05], [kx + Math.sin(a) * rad, ty * 0.5, kz + Math.cos(a) * rad - 0.6], tier % 2 === 0 ? kuBrick : kuWhiteConc, a);
      }
    }
    addTerracottaJaliScreen(staticG, kx - 6.8, 0, kz - 1.5, 4.6, 1.75, Math.PI * 0.5);
    addTerracottaJaliScreen(staticG, kx + 6.8, 0, kz - 1.5, 4.6, 1.75, Math.PI * 0.5);
    addCircle(kx, kz - 0.8, 1.8, 4.5);
    addSign(dynamicG, { title: 'কটকা স্মৃতিসৌধ ও মুক্তমঞ্চ (KATKA & MUKTO MONCHO)', subtitle: 'KHULNA UNIVERSITY CULTURAL SQUARE', bg: '#0f172a', accent: '#fde047' }, [kx, 1.15, kz + 3.2], 0, 5.0, 0.78);

    // Compact Lotus Pond (28m x 20m) + White/Brick Ghat + Blooming Bengal Lotuses & Lily Pads
    const lx = -1260.0;
    const lz = 546.0;
    const lw = 28.0;
    const ld = 20.0;
    box(staticG, [lw + 2.2, 0.24, 1.2], [lx, 0.12, lz - ld * 0.5 - 0.5], kuBrick);
    box(staticG, [lw + 2.2, 0.24, 1.2], [lx, 0.12, lz + ld * 0.5 + 0.5], kuBrick);
    box(staticG, [1.2, 0.24, ld + 2.0], [lx - lw * 0.5 - 0.5, 0.12, lz], kuBrick);
    const wGeo = new THREE.PlaneGeometry(lw, ld);
    wGeo.rotateX(-Math.PI * 0.5);
    const wMesh = new THREE.Mesh(wGeo, waterMat);
    wMesh.position.set(lx, 0.05, lz);
    wMesh.receiveShadow = true;
    dynamicG.add(wMesh);
    const lotusPinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.45 });
    for (let li = 0; li < 14; li++) {
      const px = lx - 10.5 + ((li * 5.3) % 21.0);
      const pz = lz - 7.5 + ((li * 3.7) % 15.0);
      cylinder(staticG, 0.42, 0.42, 0.025, [px, 0.075, pz], foliageMat, 10);
      if (li % 2 === 0) {
        const bud = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.20, 7), lotusPinkMat);
        bud.rotation.x = Math.PI;
        bud.position.set(px + 0.04, 0.18, pz);
        staticG.add(bud);
      }
    }
    addOBB(lx - 1.2, lz, lw - 2.6, ld - 1.5, 0, 2.0, -1.0);
    for (let s = 0; s < 5; s++) {
      box(staticG, [0.90, 0.24, 13.0], [lx + lw * 0.5 + 2.4 - s * 0.78, 0.24 - s * 0.04, lz], s % 2 === 0 ? kuWhiteConc : kuPaver);
    }
    for (const gzOff of [-5.8, 5.8]) {
      box(staticG, [0.46, 0.95, 0.46], [lx + lw * 0.5 + 2.2, 0.70, lz + gzOff], kuBrick);
      box(staticG, [0.34, 0.24, 0.34], [lx + lw * 0.5 + 2.2, 1.30, lz + gzOff], lampGlow);
    }
    addSlab(lx + lw * 0.5 + 1.4, lz, 4.2, 13.0, 0.24);
    addCampusBench(lx + lw * 0.5 + 3.2, lz - 3.6, Math.PI * 0.5, 'পদ্মপুকুর ঘাট বেঞ্চ (Lotus Pond)');
    addCampusBench(lx + lw * 0.5 + 3.2, lz + 3.6, Math.PI * 0.5, 'পদ্মপুকুর ঘাট বেঞ্চ (Lotus Pond)');
  }

  // ============================================================================
  // 4. GOLPATA (NIPA PALM) ECO CAFETERIA & TSC (-1230, 518)
  // ============================================================================
  {
    const CX = -1230.0;
    const CZ = 518.0;
    const CW = 18.0;
    const CD = 13.0;
    const FY = 0.24;
    const CH = 3.8;
    box(staticG, [CW + 2.2, FY, CD + 2.2], [CX, FY * 0.5, CZ], kuWhite);
    box(staticG, [CW - 0.2, 0.03, CD - 0.2], [CX, FY + 0.015, CZ], kuFloorTile);
    addSlab(CX, CZ, CW + 2.2, CD + 2.2, FY);
    // Extended Bamboo-Timber Outdoor Tea Deck East of Golpata TSC (CX + 13.5, CZ)
    box(staticG, [9.2, 0.22, 11.4], [CX + 13.8, 0.11, CZ], kuWood);
    box(staticG, [9.6, 0.18, 11.8], [CX + 13.8, 0.09, CZ], kuBrick);
    addSlab(CX + 13.8, CZ, 9.2, 11.4, 0.22);
    for (const tzOff of [-3.4, 0.4, 4.0]) {
      const txU = CX + 13.8;
      const tzU = CZ + tzOff;
      cylinder(staticG, 0.62, 0.62, 0.06, [txU, 0.96, tzU], kuWood, 12);
      cylinder(staticG, 0.04, 0.05, 2.45, [txU, 1.44, tzU], kuChrome, 8);
      const umb = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.58, 8), tzOff === 0.4 ? kuSunRed : kuBusGreen);
      umb.position.set(txU, 2.75, tzU);
      staticG.add(umb);
      addOBB(txU, tzU, 1.3, 1.3, 0, 1.4);
      seats.push({ seatX: txU - 0.85, seatZ: tzU, seatY: 0.66, yaw: Math.PI * 0.5, fy: 0.22, label: 'গোলপাতা টিএসসি আউটডোর টেবিল' });
    }
    for (const pxOff of [-4.6, 4.6]) {
      const roofCone = new THREE.Mesh(new THREE.ConeGeometry(6.9, 3.6, 4), kuGolpata);
      roofCone.rotation.y = Math.PI * 0.25;
      roofCone.position.set(CX + pxOff, FY + CH + 1.65, CZ);
      staticG.add(roofCone);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.65, 4), kuWhite);
      cap.rotation.y = Math.PI * 0.25;
      cap.position.set(CX + pxOff, FY + CH + 3.55, CZ);
      staticG.add(cap);
    }
    for (const px of [CX - 8.2, CX, CX + 8.2]) {
      for (const pz of [CZ - 5.6, CZ + 5.6]) {
        cylinder(staticG, 0.28, 0.32, CH, [px, FY + CH * 0.5, pz], kuWhite, 10);
        addCircle(px, pz, 0.34, FY + CH);
      }
    }
    addSign(dynamicG, { title: 'গোলপাতা ক্যাফেটেরিয়া ও টিএসসি (KU CAFETERIA)', subtitle: 'চা · সিঙ্গারা · শিক্ষার্থী আড্ডা · খুলনা বিশ্ববিদ্যালয়', bg: '#7c2d12', accent: '#fde047' }, [CX, FY + CH + 0.35, CZ - 5.85], Math.PI, 12.4, 1.12);
    const cafInt = new THREE.Group();
    box(cafInt, [1.05, 1.04, 7.6], [CX + 6.4, FY + 0.52, CZ], kuWhite);
    box(cafInt, [1.2, 0.08, 7.8], [CX + 6.4, FY + 1.07, CZ], kuGraniteBlack);
    box(cafInt, [0.75, 0.58, 1.9], [CX + 6.4, FY + 1.40, CZ - 1.6], kuGlass);
    // Stainless steel tea/coffee urn + snacks trays & warm hanging pendant lanterns under twin roofs
    cylinder(cafInt, 0.22, 0.24, 0.54, [CX + 6.3, FY + 1.38, CZ + 1.4], kuChrome, 12);
    cylinder(cafInt, 0.16, 0.16, 0.42, [CX + 6.3, FY + 1.32, CZ + 2.1], kuGold, 10);
    for (const tzOff of [-2.0, -1.2]) box(cafInt, [0.56, 0.08, 0.52], [CX + 6.4, FY + 1.28, CZ + tzOff], kuGold);
    for (const pxOff of [-4.6, 4.6]) {
      cylinder(cafInt, 0.014, 0.014, 1.1, [CX + pxOff, FY + CH + 0.1, CZ], kuSteelDark, 6);
      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.28, 12), kuWood);
      hood.position.set(CX + pxOff, FY + CH - 0.52, CZ);
      cafInt.add(hood);
      cylinder(cafInt, 0.14, 0.14, 0.18, [CX + pxOff, FY + CH - 0.64, CZ], readingLampGlow, 10);
    }
    addOBB(CX + 6.4, CZ, 1.2, 7.8, 0, FY + 1.6, FY - 0.1);
    for (const tx of [CX - 4.4, CX + 2.0]) {
      for (const tz of [CZ - 3.2, CZ + 0.4, CZ + 3.8]) {
        box(cafInt, [1.75, 0.76, 1.1], [tx, FY + 0.38, tz], kuWood);
        addOBB(tx, tz, 1.8, 1.15, 0, FY + 1.0, FY - 0.1);
        for (const szOff of [-0.84, 0.84]) box(cafInt, [0.50, 0.44, 0.50], [tx, FY + 0.22, tz + szOff], kuSunRed);
        seats.push({ seatX: tx, seatZ: tz - 0.84, seatY: FY + 0.46, yaw: 0, fy: FY, label: 'গোলপাতা ক্যাফেটেরিয়া টেবিল (KU Cafeteria)' });
      }
    }
    addCeilingFan(CX - 4.6, FY + CH - 0.2, CZ, dynamicG);
    addCeilingFan(CX + 2.4, FY + CH - 0.2, CZ, dynamicG);
    mergeStaticMeshes(cafInt);
    root.add(cafInt);
    interiorGroups.push({ group: cafInt, cx: CX, cz: CZ, maxDistSq: 80 * 80 });
    zoneBoxes.push({ minX: CX - 9, maxX: CX + 9, minZ: CZ - 6.5, maxZ: CZ + 6.5, minY: 0, maxY: 4.5, label: 'খুলনা বিশ্ববিদ্যালয় গোলপাতা ক্যাফেটেরিয়া ও টিএসসি' });
  }

  // ============================================================================
  // 5. ADMIN BUILDING (শহীদ তাজউদ্দীন আহমদ প্রশাসন ভবন — `ku_white_admin.glb` @ [-1314, 0, 495])
  // ============================================================================
  {
    const AX = -1314.0;
    const AZ = 495.0;
    const F1_Y = 0.26;
    const F2_Y = 4.26;
    const F3_Y = 8.26;

    // Exact walkable slabs, stairs, doors & colliders matching `ku_white_admin.glb`!
    addSlab(AX + 1.2, AZ, 21.0, 36.4, F1_Y);
    addSlab(AX, AZ + 10.1, 15.8, 13.8, F2_Y); // GLB by=-10.1 -> Three +10.1
    addSlab(AX, AZ - 10.1, 15.8, 13.8, F2_Y);
    addSlab(AX - 5.3, AZ, 5.4, 6.6, F2_Y);
    addStairRamp({ minX: AX - 3.3, maxX: AX + 2.1, minZ: AZ - 1.9, maxZ: AZ + 1.9, axis: 'x', c0: AX + 1.8, c1: AX - 3.0, y0: F1_Y, y1: F2_Y });

    addOBB(AX - 8.0, AZ, 0.42, 34.0, 0, F3_Y); // West wall
    for (const sgn of [-1, 1]) {
      addOBB(AX, AZ + sgn * 17.0, 16.0, 0.42, 0, F3_Y);
      const wingL = (34.0 - 5.2) * 0.5;
      addOBB(AX + 8.0, AZ + sgn * (2.6 + wingL * 0.5), 0.42, wingL, 0, F3_Y);
    }
    for (const cz of [-5.1, -2.7, 2.7, 5.1]) addCircle(AX + 12.1, AZ + cz, 0.42, 8.6);
    addOBB(AX + 2.2, AZ + 9.4, 2.2, 7.8, 0, F1_Y + 1.4, F1_Y - 0.1); // Reg desk
    addOBB(AX, AZ + 10.2, 2.9, 8.7, 0, F2_Y + 1.2, F2_Y - 0.1); // 2F VC table

    // Dynamic KU Logo, Flagpole, Signs & Animated Fans
    cylinder(staticG, 0.05, 0.07, 4.6, [AX + 12.0, 11.2, AZ], kuChrome, 8);
    box(staticG, [0.06, 1.1, 1.75], [AX + 12.0, 12.8, AZ + 0.9], foliageMat);
    box(staticG, [0.08, 0.54, 0.54], [AX + 12.0, 12.8, AZ + 0.82], kuSunRed);
    addLogoMedallion(dynamicG, [AX + 12.9, 8.58, AZ - 5.2], Math.PI * 0.5, 1.65);
    addSign(dynamicG, {
      title: 'শহীদ তাজউদ্দীন আহমদ প্রশাসন ভবন (WHITE ADMIN)',
      subtitle: 'ADMINISTRATIVE BUILDING · KHULNA UNIVERSITY',
      line3: 'ভেতরে প্রবেশযোগ্য (1F রেজিস্ট্রার লবি · 2F একাডেমিক কাউন্সিল হল)',
      bg: '#1e293b', accent: '#fde047', width: 1024, height: 220,
    }, [AX + 12.85, 8.58, AZ + 0.6], Math.PI * 0.5, 9.6, 1.80);

    const admDoorPiv = new THREE.Group();
    admDoorPiv.position.set(AX + 8.0, F1_Y, AZ - 2.45);
    dynamicG.add(admDoorPiv);
    box(admDoorPiv, [0.08, 3.3, 2.2], [0, 1.65, 1.1], kuGlass);
    admDoorPiv.rotation.y = -Math.PI * 0.48;
    interactiveDoors.push({
      x: AX + 8.0, z: AZ, pivot: admDoorPiv, axis: 'y',
      openAngle: -Math.PI * 0.48, closedAngle: 0, isOpen: true, ratio: 1,
      labelOpen: '[E] প্রশাসন ভবনের দরজা ভেজান', labelClosed: '[E] প্রশাসন ভবনের দরজা খুলুন',
    });

    for (const sz of [-5.8, -11.8]) {
      seats.push({ seatX: AX - 2.4, seatZ: AZ + sz, seatY: F1_Y + 0.46, yaw: Math.PI, fy: F1_Y, label: 'প্রশাসন ভবন লবি সোফা (Admin Lobby)' });
    }
    for (const czOff of [-3.2, -1.6, 0, 1.6, 3.2]) {
      seats.push({ seatX: AX + 2.0, seatZ: AZ + 10.2 + czOff, seatY: F2_Y + 0.47, yaw: -Math.PI * 0.5, fy: F2_Y, label: 'একাডেমিক কাউন্সিল হল চেয়ার (2F Admin)' });
    }
    addCeilingFan(AX + 2.6, F2_Y - 0.2, AZ + 9.5, dynamicG);
    addCeilingFan(AX, F3_Y - 0.18, AZ + 10.2, dynamicG);
    zoneBoxes.push({ minX: AX - 8, maxX: AX + 8, minZ: AZ - 17, maxZ: AZ + 17, minY: 0, maxY: 4.1, label: 'প্রশাসন ভবন · সাদা গ্রাউন্ড লবি (↑ ২য় তলা)' });
    zoneBoxes.push({ minX: AX - 8, maxX: AX + 8, minZ: AZ - 17, maxZ: AZ + 17, minY: 4.1, maxY: 9.0, label: 'প্রশাসন ভবন · ২য় তলা VC কনফারেন্স হল' });
  }

  // ============================================================================
  // 6. ACADEMIC BUILDING 1 (`ku_white_ab1.glb` @ [-1212, 0, 445], Faces +Z)
  // ============================================================================
  {
    const BX = -1212.0;
    const BZ = 445.0;
    const F1_Y = 0.26;
    const F2_Y = 4.26;
    const F3_Y = 8.26;

    addSlab(BX, BZ + 0.6, 36.0, 19.6, F1_Y);
    addSlab(BX - 10.0, BZ + 0.5, 14.0, 18.4, F2_Y);
    addSlab(BX + 10.0, BZ + 0.5, 14.0, 18.4, F2_Y);
    addSlab(BX, BZ + 7.2, 6.2, 3.6, F2_Y);
    addSlab(BX, BZ - 6.2, 6.2, 3.6, F2_Y);
    // Walkable Staircase: GLB by=-1.2 -> +4.0 => Three lz = +1.2 -> -4.0 => wz = BZ+1.2 -> BZ-4.0!
    addStairRamp({ minX: BX - 1.9, maxX: BX + 1.9, minZ: BZ - 4.2, maxZ: BZ + 1.4, axis: 'z', c0: BZ + 1.2, c1: BZ - 4.0, y0: F1_Y, y1: F2_Y });

    addOBB(BX, BZ - 8.0, 34.0, 0.42, 0, F3_Y);
    for (const sgn of [-1, 1]) addOBB(BX + sgn * 17.0, BZ, 0.46, 16.0, 0, F3_Y);
    // South wall segments at by=-5.4 => wz = BZ + 5.4 (3 open doors: X=BX-9.8, BX, BX+9.8!)
    for (const [x0, x1] of [[-17.0, -11.4], [-8.2, -2.2], [2.2, 8.2], [11.4, 17.0]]) {
      addOBB(BX + (x0 + x1) * 0.5, BZ + 5.4, x1 - x0, 0.36, 0, F3_Y);
    }
    for (const fx of [-16.2, -11.6, -8.0, -2.4, 2.4, 8.0, 11.6, 16.2]) {
      addOBB(BX + fx, BZ + 9.0, 0.58, 0.74, 0, 12.1);
    }

    addLogoMedallion(dynamicG, [BX - 12.5, F2_Y + 0.65, BZ + 9.52], 0, 1.35);
    addSign(dynamicG, {
      title: 'ড. সত্যেন্দ্রনাথ বসু একাডেমিক ভবন (একাডেমিক ভবন-১)',
      subtitle: 'ACADEMIC BUILDING 1 (ALL-WHITE) · CSE · ARCHITECTURE · URP',
      line3: '1F: লেকচার গ্যালারি ও স্থাপত্য স্টুডিও  |  2F: CSE কম্পিউটার ও এআই ল্যাব',
      bg: '#1e3a8a', accent: '#fde047', width: 1024, height: 224,
    }, [BX + 1.2, F2_Y + 0.65, BZ + 9.48], 0, 15.8, 1.82);

    for (const rz of [2.6, -0.4, -3.4]) {
      for (const cx of [6.4, 10.4, 14.2]) {
        seats.push({ seatX: BX + cx, seatZ: BZ + rz + 0.65, seatY: F1_Y + 0.47, yaw: Math.PI, fy: F1_Y, label: 'লেকচার গ্যালারি ১০১ বেঞ্চ (AB-1)' });
      }
    }
    for (const rz of [2.4, -1.8]) {
      for (const cx of [-13.8, -9.6, -6.2]) {
        seats.push({ seatX: BX + cx, seatZ: BZ + rz + 0.80, seatY: F1_Y + 0.52, yaw: Math.PI, fy: F1_Y, label: 'স্থাপত্য স্টুডিও স্টুল (ArchKU)' });
        seats.push({ seatX: BX - cx, seatZ: BZ + rz + 0.72, seatY: F2_Y + 0.47, yaw: Math.PI, fy: F2_Y, label: 'CSE কম্পিউটার ল্যাব (2F AB-1)' });
      }
    }
    addCeilingFan(BX + 10.0, F2_Y - 0.2, BZ, dynamicG);
    addCeilingFan(BX - 10.0, F2_Y - 0.2, BZ, dynamicG);
    addCeilingFan(BX + 10.0, F3_Y - 0.18, BZ, dynamicG);
    zoneBoxes.push({ minX: BX - 17, maxX: BX + 17, minZ: BZ - 8, maxZ: BZ + 10, minY: 0, maxY: 4.1, label: 'একাডেমিক ভবন-১ · লেকচার গ্যালারি ও স্টুডিও' });
    zoneBoxes.push({ minX: BX - 17, maxX: BX + 17, minZ: BZ - 8, maxZ: BZ + 10, minY: 4.1, maxY: 9.0, label: 'একাডেমিক ভবন-১ · ২য় তলা CSE AI ল্যাব' });
  }

  // ============================================================================
  // 7. ALL-WHITE KHAN JAHAN ALI RESIDENTIAL HALL (`ku_white_hall.glb` @ [-1314, 0, 444])
  //    1F Dining & Dorms + Cylindrical Stair Drum + Walkable Stairs -> 2F Elevated Skybridges!!
  // ============================================================================
  {
    const HX = -1314.0;
    const HZ = 444.0;
    const F1_Y = 0.24;
    const F2_Y = 3.84;
    const F3_Y = 7.44;

    // Ground courtyard & wing slabs
    addSlab(HX, HZ, 42.8, 32.8, F1_Y);
    // 2F slabs matching GLB: West (-14.2) & East (+14.2), South (wz = 452.3) & North (wz = 434.2)
    for (const sgn of [-1, 1]) {
      const wx = HX + sgn * 14.2;
      addSlab(wx, HZ + 8.3, 12.8, 13.4, F2_Y);
      addSlab(wx, HZ - 9.8, 12.8, 10.4, F2_Y);
      addSlab(wx + sgn * 1.5, HZ - 1.5, 9.8, 6.2, F2_Y);
      // Walkable Straight Corridor Stairs (`by = -1.2 -> +4.2 => wz = HZ+1.2 -> HZ-4.2`)
      addStairRamp({
        minX: HX + sgn * 9.25 - 1.2, maxX: HX + sgn * 9.25 + 1.2,
        minZ: HZ - 4.4, maxZ: HZ + 1.4,
        axis: 'z', c0: HZ + 1.2, c1: HZ - 4.2, y0: F1_Y, y1: F2_Y,
      });

      // Exterior Outer Wall + North Back Wall
      addOBB(HX + sgn * 20.5, HZ, 0.36, 30.0, 0, 11.2);
      addOBB(wx, HZ - 14.9, 12.8, 0.36, 0, 11.2);
      // Room Partition Wall along courtyard side (`|x|=10.6`), wide 2.4m doorways at `wz=454.5, 446.5, 436.5`!
      for (const [segY, segL] of [[-13.4, 3.2], [-6.4, 5.2], [2.4, 6.8], [11.8, 6.0]]) {
        addOBB(HX + sgn * 10.6, HZ - segY, 0.26, segL, 0, F3_Y);
      }
      // 2F courtyard safety rail collider (leaving Skybridge landings open at wz=454.2 & wz=442.6!)
      addOBB(HX + sgn * 7.85, HZ + 4.2, 0.18, 8.2, 0, F2_Y + 1.2, F2_Y + 0.1);
      addOBB(HX + sgn * 7.85, HZ - 8.9, 0.18, 11.0, 0, F2_Y + 1.2, F2_Y + 0.1);
    }
    // 2F WALKABLE SKYBRIDGES ACROSS COURTYARD (`wz = 454.2 & 442.6`!) + bridge edge rails
    for (const wzBridge of [HZ + 10.2, HZ - 1.4]) {
      addSlab(HX, wzBridge, 16.0, 2.85, F2_Y);
      addOBB(HX, wzBridge - 1.24, 15.4, 0.14, 0, F2_Y + 1.2, F2_Y + 0.1);
      addOBB(HX, wzBridge + 1.24, 15.4, 0.14, 0, F2_Y + 1.2, F2_Y + 0.1);
    }
    // Cylindrical Stairwell Drum & Circular Courtyard Kiosk Pod Colliders
    addCircle(HX - 7.6, HZ + 13.6, 2.7, 12.6);
    addCircle(HX + 4.8, HZ + 11.4, 2.85, 3.2);

    addLogoMedallion(dynamicG, [HX, 3.35, HZ + 13.30], 0, 0.90);
    addSign(dynamicG, {
      title: 'খান জাহান আলী হল · KHAN JAHAN ALI HALL',
      subtitle: 'ALL-WHITE HALL · ডাইনিং · ছাত্র কক্ষ · ২য় তলা স্কাইব্রিজ (WORKABLE INTERIOR)',
      bg: '#0f766e', accent: '#fef08a', width: 960, height: 180,
    }, [HX + 0.4, 3.35, HZ + 13.28], 0, 4.9, 0.92);

    // Interactive Seats + Fans inside Hall Dining Room, 2F Study Room & Dorm Rooms
    for (const ty of [11.6, 7.8]) {
      addOBB(HX - 14.5, HZ + ty, 3.85, 1.15, 0, F1_Y + 1.1, F1_Y - 0.1);
      seats.push({ seatX: HX - 14.5, seatZ: HZ + ty + 0.85, seatY: F1_Y + 0.45, yaw: Math.PI, fy: F1_Y, label: 'হল ডাইনিং টেবিল (KJA Hall Dining)' });
      seats.push({ seatX: HX - 15.4, seatZ: HZ + ty + 0.85, seatY: F2_Y + 0.45, yaw: Math.PI, fy: F2_Y, label: 'হল রিডিং রুম (2F KJA Hall)' });
    }
    for (const flY of [F1_Y, F2_Y]) {
      for (const roomY of [-2.8, 7.6]) {
        for (const dy of [-1.8, 1.8]) {
          addOBB(HX + 18.6, HZ - (roomY + dy), 2.15, 1.0, 0, flY + 0.8, flY - 0.1);
          addOBB(HX + 13.4, HZ - (roomY + dy), 1.45, 0.78, 0, flY + 0.9, flY - 0.1);
          seats.push({ seatX: HX + 14.45, seatZ: HZ - (roomY + dy), seatY: flY + 0.46, yaw: Math.PI * 0.5, fy: flY, label: `হল ছাত্র কক্ষ স্টাডি ডেস্ক (${flY > 1 ? '2F' : '1F'} Dorm)` });
        }
      }
    }
    addCeilingFan(HX - 14.5, F2_Y - 0.2, HZ + 9.2, dynamicG);
    addCeilingFan(HX + 15.6, F2_Y - 0.2, HZ - 5.0, dynamicG);
    zoneBoxes.push({ minX: HX - 21, maxX: HX + 21, minZ: HZ - 16, maxZ: HZ + 16, minY: 0, maxY: 3.7, label: 'খান জাহান আলী হল · সাদা আবাসিক হল (1F ডাইনিং ও কক্ষ)' });
    zoneBoxes.push({ minX: HX - 21, maxX: HX + 21, minZ: HZ - 16, maxZ: HZ + 16, minY: 3.7, maxY: 8.5, label: 'খান জাহান আলী হল · ২য় তলা ও স্কাইব্রিজ' });
  }

  // ============================================================================
  // 8. ALL-WHITE CENTRAL LIBRARY ROTUNDA (-1262, 445) + AB-2 (-1318, 420? Wait: check spacing!)
  // ============================================================================
  {
    const LX = -1262.0;
    const LZ = 445.0;
    const LW = 26.0;
    const LD = 15.0;
    const FY = 0.26;
    const H1 = 4.4;
    const TOT = 10.6;

    box(staticG, [LW + 1.6, FY, LD + 2.4], [LX, FY * 0.5, LZ + 0.5], kuWhite);
    box(staticG, [LW - 0.2, 0.03, LD - 0.2], [LX, FY + 0.015, LZ], kuFloorTile);
    addSlab(LX, LZ + 0.5, LW + 1.6, LD + 2.4, FY);

    // ALL-WHITE Central Library Rotunda Drum & Brise-Soleil Concrete Facade!
    cylinder(staticG, 5.2, 5.4, TOT - H1, [LX, FY + H1 + (TOT - H1) * 0.5, LZ + 3.2], kuWhiteConc, 24);
    cylinder(staticG, 5.4, 5.4, 2.2, [LX, FY + H1 + 3.2, LZ + 3.2], kuGlassSolid, 24);
    // Architectural Vertical Bronze Mullions & Horizontal Sunbreaker Rings on Rotunda Drum
    for (let ri = 0; ri < 14; ri++) {
      const a = (ri / 14) * Math.PI * 2;
      addRotBox(staticG, [0.14, 2.35, 0.22], [LX + Math.sin(a) * 5.48, FY + H1 + 3.2, LZ + 3.2 + Math.cos(a) * 5.48], kuSteelDark, a);
    }
    const rotRing = new THREE.Mesh(new THREE.TorusGeometry(5.65, 0.14, 8, 32), kuWhite);
    rotRing.rotation.x = Math.PI * 0.5;
    rotRing.position.set(LX, FY + H1 + 4.45, LZ + 3.2);
    staticG.add(rotRing);
    box(staticG, [LW + 0.4, 0.28, LD + 0.4], [LX, FY + H1, LZ], kuWhite);
    box(staticG, [LW, TOT - H1, LD], [LX, FY + H1 + (TOT - H1) * 0.5, LZ], kuWhiteConc);
    box(staticG, [LW - 1.2, 2.4, LD + 0.24], [LX, FY + H1 + 2.8, LZ], kuGlassSolid);
    // Exterior Veranda Colonnade Columns, Window Mullions, Brise-Soleil Fins & Rooftop Solar Panels!
    for (let fi = -6; fi <= 6; fi++) {
      const fx = LX + fi * 2.0;
      box(staticG, [0.22, TOT, 0.56], [fx, FY + TOT * 0.5, LZ + LD * 0.5 + 0.52], kuWhite);
      box(staticG, [0.09, 2.5, 0.16], [fx, FY + H1 + 2.8, LZ + LD * 0.5 + 0.14], kuSteelDark);
    }
    for (const shY of [FY + H1 + 1.5, FY + H1 + 4.05]) {
      box(staticG, [LW + 0.8, 0.14, 0.95], [LX, shY, LZ + LD * 0.5 + 0.38], kuWhite);
    }
    // Portico Entrance Steps, Terracotta Base Skirt & Rooftop Solar PV Array + Water Tanks
    box(staticG, [LW + 1.4, 0.20, LD + 1.8], [LX, FY + 0.04, LZ + 0.4], kuBrick);
    box(staticG, [7.6, 0.18, 2.2], [LX, 0.09, LZ + LD * 0.5 + 2.2], kuGraniteBlack);
    box(staticG, [LW + 0.9, 0.40, LD + 0.9], [LX, FY + TOT + 0.20, LZ], kuWhite);
    for (let sx = -8.0; sx <= 8.0; sx += 4.0) {
      const solar = addRotBox(staticG, [3.2, 0.08, 1.85], [LX + sx, FY + TOT + 0.92, LZ - 2.6], screenGlow, 0, { castShadow: false });
      solar.rotation.x = 0.28;
      box(staticG, [0.16, 0.52, 0.16], [LX + sx, FY + TOT + 0.60, LZ - 2.6], kuSteelDark);
    }

    box(staticG, [LW, H1, 0.32], [LX, FY + H1 * 0.5, LZ - LD * 0.5], kuWhiteConc);
    addOBB(LX, LZ - LD * 0.5, LW, 0.36, 0, FY + H1);
    for (const sgn of [-1, 1]) {
      box(staticG, [0.32, H1, LD], [LX + sgn * LW * 0.5, FY + H1 * 0.5, LZ], kuWhiteConc);
      addOBB(LX + sgn * LW * 0.5, LZ, 0.36, LD, 0, FY + H1);
      const sw = (LW - 4.4) * 0.5;
      const mx = LX + sgn * (2.2 + sw * 0.5);
      box(staticG, [sw, 1.05, 0.32], [mx, FY + 0.525, LZ + LD * 0.5], kuWhite);
      box(staticG, [sw - 0.5, 2.5, 0.12], [mx, FY + 2.3, LZ + LD * 0.5], kuGlass);
      box(staticG, [sw, 0.85, 0.32], [mx, FY + 3.98, LZ + LD * 0.5], kuWhite);
      addOBB(mx, LZ + LD * 0.5, sw, 0.36, 0, FY + H1);
    }

    addLogoMedallion(dynamicG, [LX, FY + H1 + 3.8, LZ + 8.68], 0, 1.45);
    addSign(dynamicG, { title: 'কাজী নজরুল ইসলাম কেন্দ্রীয় গ্রন্থাগার', subtitle: 'CENTRAL LIBRARY (ALL-WHITE ROTUNDA) · KHULNA UNIVERSITY', line3: 'রিডিং হল ও ই-লাইব্রেরি (ভেতরে প্রবেশযোগ্য)', bg: '#1e3a8a', accent: '#fde047', width: 960, height: 220 }, [LX, FY + H1 + 0.65, LZ + LD * 0.5 + 0.22], 0, 14.0, 1.72);

    const libInt = new THREE.Group();
    box(libInt, [3.6, 1.0, 0.8], [LX - 3.6, FY + 0.5, LZ + 2.2], kuDarkWood);
    box(libInt, [0.06, 0.44, 0.70], [LX - 4.2, FY + 1.24, LZ + 2.2], screenGlow);
    cylinder(libInt, 0.08, 0.14, 0.16, [LX - 2.6, FY + 1.08, LZ + 2.2], kuGold, 10);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), screenGlow);
    globe.position.set(LX - 2.6, FY + 1.38, LZ + 2.2);
    libInt.add(globe);
    // Rotunda ring chandelier suspended from upper library atrium
    const libRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.06, 8, 24), kuGold);
    libRing.rotation.x = Math.PI * 0.5;
    libRing.position.set(LX, FY + 6.2, LZ);
    libInt.add(libRing);
    for (let li = 0; li < 8; li++) {
      const a = (li / 8) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), lampGlow);
      orb.position.set(LX + Math.cos(a) * 2.4, FY + 6.08, LZ + Math.sin(a) * 2.4);
      libInt.add(orb);
    }
    addOBB(LX - 3.6, LZ + 2.2, 3.7, 0.85, 0, FY + 1.3, FY - 0.1);
    for (let si = 0; si < 5; si++) {
      const sx = LX - 9.6 + si * 2.1;
      const sz = LZ - 3.4;
      box(libInt, [0.50, 2.75, 3.6], [sx, FY + 1.375, sz], kuDarkWood);
      for (let lv = 0; lv < 4; lv++) box(libInt, [0.54, 0.36, 3.2], [sx, FY + 0.52 + lv * 0.64, sz], bookMats[(si + lv) % bookMats.length]);
      addOBB(sx, sz, 0.55, 3.7, 0, FY + 2.9, FY - 0.1);
    }
    for (const tx of [LX + 3.8, LX + 8.8]) {
      for (const tz of [LZ - 3.4, LZ + 0.8]) {
        box(libInt, [3.0, 0.76, 1.35], [tx, FY + 0.38, tz], kuWood);
        cylinder(libInt, 0.05, 0.11, 0.34, [tx, FY + 0.94, tz], kuGold, 8);
        box(libInt, [0.42, 0.13, 0.20], [tx, FY + 1.12, tz], readingLampGlow);
        addOBB(tx, tz, 3.1, 1.4, 0, FY + 1.1, FY - 0.1);
        for (const cxOff of [-0.9, 0.9]) box(libInt, [0.50, 0.44, 0.50], [tx + cxOff, FY + 0.22, tz + 1.0], kuDarkWood);
        seats.push({ seatX: tx - 0.9, seatZ: tz + 1.0, seatY: FY + 0.46, yaw: Math.PI, fy: FY, label: 'কেন্দ্রীয় গ্রন্থাগার রিডিং টেবিল (Library)' });
      }
    }
    addCeilingFan(LX, FY + H1 - 0.18, LZ, dynamicG);
    mergeStaticMeshes(libInt);
    root.add(libInt);
    interiorGroups.push({ group: libInt, cx: LX, cz: LZ, maxDistSq: 84 * 84 });
    zoneBoxes.push({ minX: LX - 13, maxX: LX + 13, minZ: LZ - 7.5, maxZ: LZ + 7.5, minY: 0, maxY: 4.8, label: 'কাজী নজরুল ইসলাম কেন্দ্রীয় গ্রন্থাগার · রিডিং হল (KU Library)' });
  }

  // ============================================================================
  // 9. ALL-WHITE CENTRAL JAME MOSQUE (`ku_white_mosque.glb` @ [-1318, 0, 546])
  // ============================================================================
  {
    const MX = -1318.0;
    const MZ = 546.0;
    const FY = 0.36;

    addSlab(MX, MZ, 21.8, 19.8, FY);
    addStairRamp({ minX: MX + 10.6, maxX: MX + 12.0, minZ: MZ - 4.5, maxZ: MZ + 4.5, axis: 'x', c0: MX + 11.8, c1: MX + 10.8, y0: 0.02, y1: FY });
    // Grid-Glass Curtain Walls (N/S/W + East sides leaving 4.8m center entrance open!)
    addOBB(MX, MZ - 8.2, 18.4, 0.36, 0, 6.2);
    addOBB(MX, MZ + 8.2, 18.4, 0.36, 0, 6.2);
    addOBB(MX - 9.2, MZ, 0.44, 16.4, 0, 6.2);
    addOBB(MX + 9.2, MZ - 5.3, 0.38, 5.6, 0, 6.2);
    addOBB(MX + 9.2, MZ + 5.3, 0.38, 5.6, 0, 6.2);
    addOBB(MX + 10.6, MZ - 8.2, 2.3, 2.3, 0, 20.0); // Minaret
    for (const cx of [-4.5, 4.5]) for (const cz of [-4.2, 4.2]) addCircle(MX + cx, MZ + cz, 0.36, 6.0);
    addSign(dynamicG, { title: 'খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় জামে মসজিদ', subtitle: 'ALL-WHITE GLASS-GRID PAVILION & DOME (ভেতরে প্রবেশযোগ্য)', bg: '#064e3b', accent: '#fde047' }, [MX + 9.6, 4.4, MZ], Math.PI * 0.5, 8.0, 1.05);
    addCeilingFan(MX - 2.2, 5.6, MZ - 2.0, dynamicG);
    addCeilingFan(MX - 2.2, 5.6, MZ + 2.0, dynamicG);

    const mosqueInt = new THREE.Group();
    const safCarpetMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.86 });
    const safTrimMat = new THREE.MeshStandardMaterial({ color: 0xd9a726, roughness: 0.52 });
    // Prayer saf carpet hall & gold qibla stripe lines inside Mosque
    box(mosqueInt, [13.5, 0.025, 13.0], [MX - 0.4, FY + 0.015, MZ], safCarpetMat);
    for (let sx = -5.8; sx <= 5.8; sx += 1.45) {
      box(mosqueInt, [0.06, 0.032, 12.6], [MX + sx, FY + 0.020, MZ], safTrimMat);
    }
    // Carved Walnut & Gold Mimbar Pulpit + Suspended Dome Chandelier
    box(mosqueInt, [1.45, 0.42, 1.15], [MX - 7.6, FY + 0.21, MZ + 1.8], kuDarkWood);
    box(mosqueInt, [1.05, 0.84, 1.15], [MX - 7.8, FY + 0.42, MZ + 1.8], kuDarkWood);
    box(mosqueInt, [0.85, 1.45, 1.15], [MX - 8.1, FY + 0.725, MZ + 1.8], kuWood);
    const mChRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.05, 8, 24), kuGold);
    mChRing.rotation.x = Math.PI * 0.5;
    mChRing.position.set(MX, 5.45, MZ);
    mosqueInt.add(mChRing);
    cylinder(mosqueInt, 0.025, 0.025, 1.8, [MX, 6.35, MZ], kuGold, 8);
    for (let mi = 0; mi < 8; mi++) {
      const a = (mi / 8) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lampGlow);
      orb.position.set(MX + Math.cos(a) * 1.45, 5.36, MZ + Math.sin(a) * 1.45);
      mosqueInt.add(orb);
    }
    mergeStaticMeshes(mosqueInt);
    root.add(mosqueInt);
    interiorGroups.push({ group: mosqueInt, cx: MX, cz: MZ, maxDistSq: 78 * 78 });
    zoneBoxes.push({ minX: MX - 9.2, maxX: MX + 9.2, minZ: MZ - 8.2, maxZ: MZ + 8.2, minY: 0, maxY: 6.4, label: 'খুলনা বিশ্ববিদ্যালয় কেন্দ্রীয় জামে মসজিদ (White Prayer Hall)' });
  }

  // Ornamental Terracotta Jali Boundaries & Campus Promenade Benches
  addTerracottaJaliScreen(staticG, -1262.0, 0, 456.8, 12.0, 1.35, 0);
  addTerracottaJaliScreen(staticG, -1230.0, 0, 507.8, 10.5, 1.25, 0);
  addCampusBench(-1152.0, 488.6, 0, 'শহীদ মীর মুগ্ধ রোড বেঞ্চ (KU)');
  addCampusBench(-1168.0, 488.6, 0, 'শহীদ মীর মুগ্ধ রোড বেঞ্চ (KU)');
  addCampusBench(-1226.0, 488.6, 0, 'লাইব্রেরি চত্বর বেঞ্চ (KU Quad)');
  addCampusBench(-1256.0, 501.4, Math.PI, 'বিশ্ববিদ্যালয় মল বেঞ্চ (KU)');
  addCampusBench(-1288.0, 524.0, Math.PI * 0.5, 'জামে মসজিদ চত্বর বেঞ্চ (KU)');

  // Perimeter Shade Trees & Heritage Double-Globe Campus Streetlamps
  for (const [tx, tz] of [
    [-1246, 476], [-1282, 474], [-1246, 524], [-1290, 524],
    [-1152, 444], [-1152, 548], [-1348, 468], [-1348, 522],
  ]) {
    addShadeTree(tx, tz, 'green', 1.0);
  }
  for (const [lx, lz, rot] of [
    [-1142, 488.2, 0], [-1166, 488.2, 0], [-1142, 501.8, Math.PI], [-1166, 501.8, Math.PI],
    [-1215, 489.0, 0], [-1264, 489.0, 0], [-1215, 501.0, Math.PI], [-1264, 501.0, Math.PI],
    [-1185.5, 456, Math.PI * 0.5], [-1185.5, 528, Math.PI * 0.5],
  ]) {
    addHeritageCampusLamp(lx, lz, rot);
  }

  mergeStaticMeshes(staticG);

  const maxVisDistSq = 920 * 920;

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

  return {
    root,
    syncVisibility(playerPos) {
      if (!playerPos) return;
      const dx = playerPos.x - KU_CAMPUS_CENTER.x;
      const dz = playerPos.z - KU_CAMPUS_CENTER.z;
      const vis = dx * dx + dz * dz <= maxVisDistSq;
      if (vis) ensureGLBsLoaded();
      if (root.visible !== vis) root.visible = vis;
      for (let i = 0; i < interiorGroups.length; i++) {
        const ig = interiorGroups[i];
        const idx = playerPos.x - ig.cx;
        const idz = playerPos.z - ig.cz;
        const iVis = vis && (idx * idx + idz * idz <= ig.maxDistSq);
        if (ig.group.visible !== iVis) ig.group.visible = iVis;
      }
    },
    getGroundHeight(pos) {
      if (!pos || pos.x > -1096 || pos.x < -1370 || pos.z < 398 || pos.z > 592) return 0;
      const footY = typeof pos.y === 'number' ? pos.y - 1.62 : 0;
      let best = 0;

      // Shaheed Minar GLB Alpona platform & steps at (-1178, 548)
      const sdx = Math.abs(pos.x - (-1178));
      const sdz = pos.z - 548;
      if (sdx <= 10.2 && sdz <= 10.5 && sdz >= -3.6 && footY < 2.2) {
        if (sdz >= -3.4 && sdz <= 2.9 && sdx <= 9.8) best = Math.max(best, 1.15);
        else best = Math.max(best, 0.14);
      }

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
      if (!pos || pos.x > -1096 || pos.x < -1370 || pos.z < 398 || pos.z > 592) return;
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
        if (!d.isOpen && d.axis === 'x' && footY < 2.0) {
          if (Math.abs(pos.x - d.x) < 0.5 + radius && pos.z >= d.z - 0.9 && pos.z <= d.z + 4.4) {
            pos.x = pos.x >= d.x ? d.x + 0.5 + radius : d.x - 0.5 - radius;
          }
        }
      }
    },
    getPrompt(pos) {
      if (!pos) return null;
      for (let i = 0; i < interactiveDoors.length; i++) {
        const d = interactiveDoors[i];
        if (Math.hypot(pos.x - d.x, pos.z - d.z) < 4.5) return d.isOpen ? d.labelOpen : d.labelClosed;
      }
      return null;
    },
    interact(pos) {
      if (!pos) return false;
      for (let i = 0; i < interactiveDoors.length; i++) {
        const d = interactiveDoors[i];
        if (Math.hypot(pos.x - d.x, pos.z - d.z) < 4.5) { d.isOpen = !d.isOpen; return true; }
      }
      return false;
    },
    findNearestSeat(pos) {
      if (!pos || pos.x > -1100 || pos.x < -1360) return null;
      const footY = typeof pos.y === 'number' ? pos.y - 1.55 : 0;
      let best = null;
      let bestD2 = 2.6 * 2.6;
      for (let i = 0; i < seats.length; i++) {
        const s = seats[i];
        if (Math.abs(footY - s.fy) > 1.5) continue;
        const d2 = (pos.x - s.seatX) ** 2 + (pos.z - s.seatZ) ** 2;
        if (d2 < bestD2) { bestD2 = d2; best = s; }
      }
      return best;
    },
    getZoneName(x, z, footY = 0) {
      if (x > -1105 || x < -1365 || z < 402 || z > 588) return null;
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
      for (let i = 0; i < emissiveList.length; i++) {
        const e = emissiveList[i];
        e.mat.emissiveIntensity = e.day + (e.night - e.day) * f;
      }
    },
    update(_time, playerPos = null, dt = 0.016) {
      if (playerPos) this.syncVisibility(playerPos);
      if (!root.visible) return;
      for (let i = 0; i < animatedFans.length; i++) {
        animatedFans[i].rotation.y += dt * 7.5;
      }
      for (let i = 0; i < interactiveDoors.length; i++) {
        const d = interactiveDoors[i];
        const target = d.isOpen ? 1 : 0;
        if (Math.abs(d.ratio - target) > 0.002) {
          d.ratio += (target - d.ratio) * Math.min(1, dt * 5.0);
          const ang = d.closedAngle + (d.openAngle - d.closedAngle) * d.ratio;
          if (d.axis === 'x') d.pivot.rotation.x = ang;
          else d.pivot.rotation.y = ang;
        }
      }
    },
  };
}
