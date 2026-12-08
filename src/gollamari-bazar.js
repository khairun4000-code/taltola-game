import * as THREE from 'three';
import { box, cylinder, mergeStaticMeshes } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

/**
 * GOLLAMARI BAZAR (গল্লামারী বাজার — BOTH BANKS OF GOLLAMARI BRIDGE OVER MAYUR CANAL)
 * Built from Google Maps / Street View references of Bangladeshi roadside riverside wet markets:
 *  - North-East Bank ("এপার", bridge foot -> Gollamari More, lz = -20..-54, both sides of highway)
 *  - South-West Bank ("ওপার", bridge foot -> Khulna University side, lz = +20..+50, both sides of highway)
 *  - Strictly ZERO people/vendors in shops — stocked 3D stalls ready for display:
 *      * Fish stalls: corrugated tin + bamboo/tarpaulin sheds, woven bamboo dala (মাছের ডালা),
 *        crushed glistening ice, anatomically sculpted 3D Rui/Katla/Hilsha fish with iridescent scale PBR textures,
 *        blue fish crates, aluminum water bowls, hanging brass scales (দাঁড়িপাল্লা) & boti blades.
 *      * Poultry stalls: stacked wire-mesh + wood cages filled with sculpted 3D Broiler & Deshi chickens,
 *        butcher blocks, hanging spring scales.
 *      * Vegetable, grocery & tea stalls: sloped wooden chowki tables, woven baskets of eggplants, tomatoes,
 *        gourds, pumpkins, chilies, onions, rolled burlap jute sacks, hanging green/yellow banana bunches.
 */

export const GOLLAMARI_BRIDGE_CENTER = {
  x: -1077.5,
  z: 290.0,
  yaw: Math.atan2(-25.0, 130.0), // Aligns +Z South along highway toward KU, -Z North toward Gollamari More
};

function seeded(seed = 7719) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCorrugatedTinTex(baseHex = '#7c8894', rustHex = '#7c4328', seedVal = 301) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 16) {
    const g = ctx.createLinearGradient(x, 0, x + 16, 0);
    g.addColorStop(0.0, 'rgba(255,255,255,0.22)');
    g.addColorStop(0.45, 'rgba(0,0,0,0.26)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 16, 512);
  }
  ctx.strokeStyle = 'rgba(20,24,28,0.34)';
  ctx.lineWidth = 2;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = rustHex;
    ctx.globalAlpha = 0.14 + rnd() * 0.24;
    ctx.beginPath();
    ctx.ellipse(rnd() * 512, rnd() * 512, 8 + rnd() * 34, 18 + rnd() * 56, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1.0;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeBambooWeaveTex(seedVal = 412) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#8b6a3e';
  ctx.fillRect(0, 0, 256, 256);
  const step = 16;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const even = ((x / step) + (y / step)) % 2 === 0;
      const shade = Math.floor((rnd() - 0.5) * 28);
      ctx.fillStyle = even
        ? `rgb(${182 + shade},${140 + shade},${78 + Math.floor(shade * 0.6)})`
        : `rgb(${148 + shade},${112 + shade},${60 + Math.floor(shade * 0.6)})`;
      ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeTarpaulinTex(hex = '#1d4ed8', stripe = '#1e3a8a') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = stripe;
  ctx.lineWidth = 3;
  for (let i = 0; i < 256; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFishScaleTex(species = 'rui') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (species === 'hilsha') {
    g.addColorStop(0.0, '#1f364d');
    g.addColorStop(0.28, '#64839e');
    g.addColorStop(0.54, '#e5edf4');
    g.addColorStop(1.0, '#f8fafc');
  } else if (species === 'katla') {
    g.addColorStop(0.0, '#2b241d');
    g.addColorStop(0.32, '#8b7250');
    g.addColorStop(0.62, '#d9cfc0');
    g.addColorStop(1.0, '#f5efe6');
  } else {
    g.addColorStop(0.0, '#26382b');
    g.addColorStop(0.30, '#62735f');
    g.addColorStop(0.58, '#d4dad4');
    g.addColorStop(1.0, '#f4f2ee');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Overlapping curved fish scales across middle body
  ctx.strokeStyle = 'rgba(30, 42, 54, 0.28)';
  ctx.lineWidth = 1.4;
  for (let row = 0; row < 18; row++) {
    const sy = 18 + row * 12;
    const xOff = (row % 2) * 8;
    for (let sx = 72; sx < 445; sx += 16) {
      ctx.beginPath();
      ctx.arc(sx + xOff, sy, 8, -0.9, 0.9);
      ctx.stroke();
    }
  }
  // Lateral line + gill operculum curve + glossy dark eye near head (left x = 22..75)
  ctx.strokeStyle = 'rgba(20,24,28,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(62, 128, 34, -0.75, 0.75);
  ctx.stroke();
  ctx.fillStyle = species === 'rui' ? '#c25e48' : '#787e88';
  ctx.beginPath();
  ctx.ellipse(260, 224, 95, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d9b56c';
  ctx.beginPath();
  ctx.arc(38, 108, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(38, 108, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(35, 105, 2.4, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeWetFloorTex(seedVal = 918) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rnd = seeded(seedVal);
  ctx.fillStyle = '#6c6861';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const shade = 82 + Math.floor(rnd() * 48);
    ctx.fillStyle = `rgba(${shade},${shade - 2},${shade - 6},0.28)`;
    ctx.beginPath();
    ctx.ellipse(rnd() * 512, rnd() * 512, 6 + rnd() * 24, 6 + rnd() * 20, rnd() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignTex({ title, subtitle = '', bg = '#064e3b', accent = '#fde047', width = 640, height = 160 }) {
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
  ctx.fillRect(16, 16, 10, height - 32);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${subtitle ? 36 : 42}px "Noto Sans Bengali", "SF Pro Display", Arial, sans-serif`;
  ctx.fillText(title, width * 0.5 + 4, subtitle ? height * 0.38 : height * 0.5);
  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 22px "Noto Sans Bengali", "SF Pro Text", Arial, sans-serif';
    ctx.fillText(subtitle, width * 0.5 + 4, height * 0.72);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Anatomically curved 3D Realistic Fish Mesh (Ruim/Katla/Hilsha profile: X=head(-0.5)->tail(+0.5), Y=depth, Z=thickness)
 * Zero cartoon primitive spheres — true multi-station elliptical loft + forked caudal tail + dorsal & pectoral fins!
 */
function createRealisticFishGeometry(length = 0.54, heightRatio = 0.28, widthRatio = 0.145) {
  const stations = [
    [0.00, 0.02, 0.015, 0.00],
    [0.05, 0.09, 0.055, 0.01],
    [0.14, 0.19, 0.115, 0.015],
    [0.24, 0.26, 0.140, 0.012],
    [0.38, 0.28, 0.145, 0.006],
    [0.54, 0.25, 0.128, 0.000],
    [0.70, 0.17, 0.088, 0.000],
    [0.82, 0.095, 0.048, 0.002],
    [0.90, 0.068, 0.024, 0.002],
  ];
  const radialSegs = 12;
  const pos = [];
  const uv = [];
  const idx = [];

  for (let s = 0; s < stations.length; s++) {
    const [t, rY, rZ, yOff] = stations[s];
    const x = (t - 0.5) * length;
    const h = rY * (heightRatio / 0.28) * length * 0.5;
    const w = rZ * (widthRatio / 0.145) * length * 0.5;
    const cy = yOff * length;
    for (let j = 0; j <= radialSegs; j++) {
      const th = (j / radialSegs) * Math.PI * 2;
      const py = cy + Math.cos(th) * h;
      // Slightly sharper dorsal ridge & fuller ventral belly
      const pin = Math.cos(th) > 0 ? 0.88 : 1.04;
      const pz = Math.sin(th) * w * pin;
      pos.push(x, py, pz);
      uv.push(t * 0.84, 0.5 - Math.cos(th) * 0.44);
    }
  }
  const ringStride = radialSegs + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = s * ringStride + j;
      const b = a + ringStride;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  // Forked Caudal Tail Fin (two thin angled lobes at +X = 0.40..0.55)
  const addFinTri = (p0, p1, p2, u0 = 0.86, v0 = 0.5) => {
    const base = pos.length / 3;
    pos.push(...p0, ...p1, ...p2);
    uv.push(u0, v0, u0 + 0.08, v0 - 0.15, u0 + 0.08, v0 + 0.15);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 1);
  };
  const tx0 = 0.39 * length;
  const txTip = 0.53 * length;
  const txFork = 0.46 * length;
  const tySpan = heightRatio * length * 0.62;
  addFinTri([tx0, 0.01 * length, 0], [txTip, tySpan, 0.004 * length], [txFork, 0, 0]);
  addFinTri([tx0, -0.01 * length, 0], [txFork, 0, 0], [txTip, -tySpan, -0.004 * length]);

  // Dorsal Fin along upper back
  addFinTri([-0.08 * length, heightRatio * length * 0.44, 0], [-0.01 * length, heightRatio * length * 0.72, 0], [0.11 * length, heightRatio * length * 0.36, 0]);
  // Left & Right Pectoral Fins angled back
  for (const sgn of [-1, 1]) {
    addFinTri(
      [-0.24 * length, -0.02 * length, sgn * widthRatio * length * 0.42],
      [-0.14 * length, -0.07 * length, sgn * (widthRatio * length * 0.75)],
      [-0.10 * length, -0.01 * length, sgn * widthRatio * length * 0.42]
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 3D Chicken / Poultry Geometry (anatomically curved torso + tail + neck + head + beak + crest)
 */
function createRealisticChickenMesh(mats, variant = 'broiler', facingYaw = 0, scale = 1.0) {
  const g = new THREE.Group();
  const featherMat = variant === 'broiler' ? mats.featherWhite : (variant === 'red' ? mats.featherBrown : mats.featherBlack);
  // Plump avian body (slightly tilted head-up)
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), featherMat);
  body.scale.set(0.92, 0.86, 1.32);
  body.position.set(0, 0.21, 0);
  body.rotation.x = -0.18;
  g.add(body);
  // Folded wings
  for (const sgn of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), featherMat);
    wing.scale.set(0.38, 0.72, 1.15);
    wing.position.set(sgn * 0.115, 0.22, -0.02);
    wing.rotation.z = sgn * 0.15;
    g.add(wing);
  }
  // Uprising tail fan
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.18, 6), featherMat);
  tail.position.set(0, 0.29, -0.17);
  tail.rotation.x = -0.78;
  g.add(tail);
  // S-curved neck + head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.068, 0.14, 8), featherMat);
  neck.position.set(0, 0.32, 0.13);
  neck.rotation.x = 0.28;
  g.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), featherMat);
  head.position.set(0, 0.39, 0.155);
  g.add(head);
  // Red Comb crest & wattle + yellow beak + slender yellow legs
  const comb = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.048, 0.068), mats.combRed);
  comb.position.set(0, 0.445, 0.15);
  g.add(comb);
  const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), mats.combRed);
  wattle.position.set(0, 0.35, 0.185);
  g.add(wattle);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 6), mats.beakYellow);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, 0.385, 0.22);
  g.add(beak);
  for (const lx of [-0.048, 0.048]) {
    cylinder(g, 0.011, 0.012, 0.13, [lx, 0.065, 0.01], mats.beakYellow, 6);
    box(g, [0.036, 0.012, 0.055], [lx, 0.006, 0.025], mats.beakYellow);
  }
  g.rotation.y = facingYaw;
  g.scale.setScalar(scale);
  return g;
}

export function buildGollamariBazarDistrict(parentGroup) {
  const root = new THREE.Group();
  root.name = 'Gollamari_Bazar_BothSides';
  parentGroup.add(root);

  const northBankG = new THREE.Group();
  northBankG.name = 'Gollamari_Bazar_NorthBank';
  const southBankG = new THREE.Group();
  southBankG.name = 'Gollamari_Bazar_SouthBank';
  const dynG = new THREE.Group();
  dynG.name = 'Gollamari_Bazar_DynamicLights';
  root.add(northBankG, southBankG, dynG);

  const BX = GOLLAMARI_BRIDGE_CENTER.x;
  const BZ = GOLLAMARI_BRIDGE_CENTER.z;
  const BYAW = GOLLAMARI_BRIDGE_CENTER.yaw;
  const cosY = Math.cos(BYAW);
  const sinY = Math.sin(BYAW);

  const toWorld = (lx, lz) => ({
    x: BX + lx * cosY + lz * sinY,
    z: BZ - lx * sinY + lz * cosY,
  });

  // 1. Procedural Realistic Market Materials
  const tinPlainTex = makeCorrugatedTinTex('#7b8692', '#824628', 114);
  const tinBlueTex = makeCorrugatedTinTex('#2563eb', '#5b3922', 228);
  const bambooTex = makeBambooWeaveTex(419);
  const tarpBlueTex = makeTarpaulinTex('#1d4ed8', '#172554');
  const tarpGreenTex = makeTarpaulinTex('#15803d', '#064e3b');
  const floorTex = makeWetFloorTex(617);

  const mTin = new THREE.MeshStandardMaterial({ map: tinPlainTex, roughness: 0.44, metalness: 0.72, side: THREE.DoubleSide });
  attachDerivedPBRMaps(mTin, tinPlainTex, { strength: 1.5, roughBase: 0.44, normalScale: 0.55 });
  const mTinBlue = new THREE.MeshStandardMaterial({ map: tinBlueTex, roughness: 0.42, metalness: 0.62, side: THREE.DoubleSide });
  attachDerivedPBRMaps(mTinBlue, tinBlueTex, { strength: 1.4, roughBase: 0.42, normalScale: 0.50 });
  const mBambooPole = new THREE.MeshStandardMaterial({ color: 0x9c7c48, roughness: 0.84 });
  const mBambooWeave = new THREE.MeshStandardMaterial({ map: bambooTex, roughness: 0.86, side: THREE.DoubleSide });
  attachDerivedPBRMaps(mBambooWeave, bambooTex, { strength: 1.6, roughBase: 0.86, normalScale: 0.52 });
  const mWood = new THREE.MeshStandardMaterial({ color: 0x5c3c22, roughness: 0.86 });
  const mWetFloor = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.56, metalness: 0.08 });
  const mBrickPlinth = new THREE.MeshStandardMaterial({ color: 0x8a4132, roughness: 0.88 });
  const mTarpBlue = new THREE.MeshStandardMaterial({ map: tarpBlueTex, roughness: 0.62, side: THREE.DoubleSide });
  const mTarpGreen = new THREE.MeshStandardMaterial({ map: tarpGreenTex, roughness: 0.62, side: THREE.DoubleSide });
  const mBlueCrate = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.48 });
  const mRedCrate = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.50 });
  const mIce = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, roughness: 0.16, metalness: 0.10, transparent: true, opacity: 0.84 });
  const mAluminum = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.26, metalness: 0.88 });
  const mBrass = new THREE.MeshStandardMaterial({ color: 0xd9a72e, roughness: 0.28, metalness: 0.86 });
  const mWireCage = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.78, wireframe: true });
  const mSteel = new THREE.MeshStandardMaterial({ color: 0x27303f, roughness: 0.52, metalness: 0.72 });
  const mJute = new THREE.MeshStandardMaterial({ color: 0xa6895b, roughness: 0.94 });

  // Fish PBR materials with iridescent wet clearcoat sheen!
  const fishRuiTex = makeFishScaleTex('rui');
  const fishHilshaTex = makeFishScaleTex('hilsha');
  const fishKatlaTex = makeFishScaleTex('katla');
  const fishMats = [
    new THREE.MeshPhysicalMaterial({ map: fishRuiTex, roughness: 0.16, metalness: 0.28, clearcoat: 0.85, clearcoatRoughness: 0.12, side: THREE.DoubleSide }),
    new THREE.MeshPhysicalMaterial({ map: fishHilshaTex, roughness: 0.14, metalness: 0.42, clearcoat: 0.92, clearcoatRoughness: 0.10, side: THREE.DoubleSide }),
    new THREE.MeshPhysicalMaterial({ map: fishKatlaTex, roughness: 0.18, metalness: 0.24, clearcoat: 0.80, clearcoatRoughness: 0.14, side: THREE.DoubleSide }),
  ];
  const fishGeoMed = createRealisticFishGeometry(0.52, 0.29, 0.14);
  const fishGeoBig = createRealisticFishGeometry(0.66, 0.31, 0.15);
  const fishGeoSmall = createRealisticFishGeometry(0.36, 0.26, 0.12);

  // Chicken PBR materials
  const chickenMats = {
    featherWhite: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.84 }),
    featherBrown: new THREE.MeshStandardMaterial({ color: 0x9c4620, roughness: 0.82 }),
    featherBlack: new THREE.MeshStandardMaterial({ color: 0x2e2a28, roughness: 0.82 }),
    combRed: new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.56 }),
    beakYellow: new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.52 }),
  };

  // Vegetable & Fruit Materials
  const vegMats = {
    potato: new THREE.MeshStandardMaterial({ color: 0xc29b62, roughness: 0.86 }),
    onion: new THREE.MeshStandardMaterial({ color: 0x8f2d56, roughness: 0.72 }),
    tomato: new THREE.MeshStandardMaterial({ color: 0xd9261c, roughness: 0.34 }),
    eggplant: new THREE.MeshStandardMaterial({ color: 0x4c1d6e, roughness: 0.30 }),
    gourd: new THREE.MeshStandardMaterial({ color: 0x5c913b, roughness: 0.46 }),
    pumpkin: new THREE.MeshStandardMaterial({ color: 0xc9641e, roughness: 0.58 }),
    chili: new THREE.MeshStandardMaterial({ color: 0x1e6b28, roughness: 0.40 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.74 }),
    bananaYellow: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.48 }),
    bananaGreen: new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.54 }),
  };

  const mBulb = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xffb74d,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });

  const obbs = [];
  const slabs = [];
  function registerLocalOBB(lx, lz, w, d, topY = 2.6, localRotY = 0) {
    const wc = toWorld(lx, lz);
    const wyaw = BYAW + localRotY;
    obbs.push({ cx: wc.x, cz: wc.z, hx: w * 0.5, hz: d * 0.5, cos: Math.cos(wyaw), sin: Math.sin(wyaw), topY });
  }
  function registerLocalSlab(lx, lz, w, d, topY = 0.22) {
    const wc = toWorld(lx, lz);
    slabs.push({ cx: wc.x, cz: wc.z, hx: w * 0.5, hz: d * 0.5, cos: cosY, sin: sinY, topY });
  }

  function addSignBoard(targetG, opts, lx, y, lz, localRotY, w, h) {
    const wc = toWorld(lx, lz);
    const tex = makeSignTex(opts);
    const sMat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.14, roughness: 0.36 });
    const g = new THREE.Group();
    g.position.set(wc.x, y, wc.z);
    g.rotation.y = BYAW + localRotY;
    box(g, [w + 0.10, h + 0.10, 0.06], [0, 0, 0], mSteel);
    box(g, [w, h, 0.09], [0, 0, 0], sMat);
    targetG.add(g);
  }

  function createLocalContainer(targetG, lx, lz, localRotY = 0) {
    const wc = toWorld(lx, lz);
    const g = new THREE.Group();
    g.position.set(wc.x, 0, wc.z);
    g.rotation.y = BYAW + localRotY;
    targetG.add(g);
    return g;
  }

  function buildHangingScale(parent, x, y, z) {
    cylinder(parent, 0.012, 0.012, 0.36, [x, y - 0.18, z], mSteel, 6);
    box(parent, [0.48, 0.025, 0.025], [x, y - 0.36, z], mBrass);
    for (const sx of [-0.22, 0.22]) {
      cylinder(parent, 0.008, 0.008, 0.28, [x + sx, y - 0.50, z], mSteel, 5);
      cylinder(parent, 0.12, 0.09, 0.04, [x + sx, y - 0.65, z], mBrass, 12);
    }
  }

  function buildFishStall(targetG, lx, lz, sideSign, stallSeed, titleBn, { width = 5.4, depth = 3.2 } = {}) {
    const rnd = seeded(stallSeed);
    const faceRot = sideSign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const g = createLocalContainer(targetG, lx, lz, faceRot);
    // Stall local coords: width along X, depth along Z, facing +Z toward highway!
    const fy = 0.24;
    box(g, [width + 0.4, fy, depth + 0.6], [0, fy * 0.5, 0.1], mWetFloor, { castShadow: false });
    // Bamboo corner posts & corrugated tin sloped roof + tarpaulin awning flap
    const hF = 2.65;
    const hB = 2.25;
    for (const px of [-width * 0.46, 0, width * 0.46]) {
      cylinder(g, 0.055, 0.068, hF, [px, fy + hF * 0.5, depth * 0.44], mBambooPole, 8);
      cylinder(g, 0.055, 0.068, hB, [px, fy + hB * 0.5, -depth * 0.44], mBambooPole, 8);
    }
    const roof = box(g, [width + 0.7, 0.08, depth + 0.9], [0, fy + 2.52, 0.08], (stallSeed % 2 === 0) ? mTin : mTinBlue);
    roof.rotation.x = 0.12;
    // Draped Blue/Green Tripol Awning extending over front fish baskets
    const awn = box(g, [width + 0.5, 0.04, 1.35], [0, fy + 2.38, depth * 0.5 + 0.62], (stallSeed % 2 === 0) ? mTarpBlue : mTarpGreen);
    awn.rotation.x = 0.34;
    // Back woven bamboo wall (NO vendor inside — strictly empty shop interior!)
    box(g, [width - 0.2, 1.85, 0.08], [0, fy + 0.925, -depth * 0.44], mBambooWeave);

    // Front wooden Chowki Display Bench + Low Dala Platforms
    box(g, [width - 0.5, 0.10, 1.45], [0, fy + 0.72, 0.35], mWood);
    for (const tx of [-width * 0.38, width * 0.38]) {
      for (const tz of [-0.25, 0.92]) {
        box(g, [0.10, 0.70, 0.10], [tx, fy + 0.35, tz], mWood);
      }
    }

    // 3 Woven Bamboo Dala Baskets filled with Ice & Realistic 3D Fish!
    const dalaXs = [-width * 0.30, 0.0, width * 0.30];
    for (let di = 0; di < dalaXs.length; di++) {
      const dx = dalaXs[di];
      const dz = 0.42;
      const dy = fy + 0.78;
      // Slanted woven bamboo tray base + raised woven rim torus + glistening ice mound
      cylinder(g, 0.50, 0.40, 0.05, [dx, dy + 0.025, dz], mBambooWeave, 16);
      const dalaRim = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.036, 7, 18), mBambooWeave);
      dalaRim.rotation.x = Math.PI * 0.5;
      dalaRim.position.set(dx, dy + 0.075, dz);
      g.add(dalaRim);
      const ice = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 6), mIce);
      ice.scale.set(1.06, 0.22, 0.94);
      ice.position.set(dx, dy + 0.09, dz);
      g.add(ice);

      // Arrange 4..6 realistic 3D fish fanned naturally across each dala!
      const spIdx = (di + stallSeed) % fishMats.length;
      const fishCount = spIdx === 1 ? 6 : 4;
      for (let fi = 0; fi < fishCount; fi++) {
        const geo = spIdx === 2 ? fishGeoBig : (spIdx === 1 ? fishGeoSmall : fishGeoMed);
        const fMesh = new THREE.Mesh(geo, fishMats[spIdx]);
        const ang = -0.65 + (fi / Math.max(1, fishCount - 1)) * 1.3 + (rnd() - 0.5) * 0.2;
        const rOff = (fi % 2 === 0 ? -0.14 : 0.14) + (rnd() - 0.5) * 0.06;
        fMesh.position.set(dx + (fi - (fishCount - 1) * 0.5) * 0.13, dy + 0.18 + (fi % 2) * 0.028, dz + rOff);
        // Lay fish flat on side with slight natural arch
        fMesh.rotation.set(Math.PI * 0.42, ang, (rnd() - 0.5) * 0.25);
        g.add(fMesh);
      }
    }

    // Wooden cutting plank + curved steel Boti blade on side of counter
    box(g, [0.46, 0.06, 0.38], [width * 0.36, fy + 0.80, -0.15], mWood);
    box(g, [0.03, 0.26, 0.08], [width * 0.36, fy + 0.94, -0.15], mSteel).rotation.x = 0.28;
    // Hanging brass Dari-Palla weighing scale + glowing overhead market bulb
    buildHangingScale(g, 0, fy + 2.40, 0.55);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mBulb);
    bulb.position.set(0, fy + 2.18, 0.25);
    dynG.add(bulb);
    // Sync bulb world pos
    g.updateMatrixWorld(true);
    const bWorld = new THREE.Vector3(0, fy + 2.18, 0.25).applyMatrix4(g.matrixWorld);
    bulb.position.copy(bWorld);

    // Blue plastic crates & aluminum water bowl in front
    box(g, [0.72, 0.34, 0.48], [-width * 0.34, fy + 0.17, 1.35], mBlueCrate);
    cylinder(g, 0.34, 0.26, 0.22, [width * 0.28, fy + 0.11, 1.35], mAluminum, 14);
    cylinder(g, 0.31, 0.31, 0.03, [width * 0.28, fy + 0.19, 1.35], mIce, 12);
    // Hanging Bengali signboard on front fascia beam
    addSignBoard(targetG, { title: titleBn, subtitle: 'তাজা নদী ও খালের মাছ · গল্লামারী', bg: '#0c4a6e', accent: '#fde047' },
      lx + (sideSign < 0 ? 1.55 : -1.55), fy + 2.75, lz, faceRot, Math.min(3.8, width - 0.8), 0.72);
    registerLocalOBB(lx, lz, depth + 0.3, width + 0.2, 2.8);
  }

  function buildPoultryStall(targetG, lx, lz, sideSign, stallSeed, titleBn, { width = 5.0, depth = 3.2 } = {}) {
    const faceRot = sideSign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const g = createLocalContainer(targetG, lx, lz, faceRot);
    const fy = 0.24;
    box(g, [width + 0.4, fy, depth + 0.5], [0, fy * 0.5, 0.1], mWetFloor, { castShadow: false });
    for (const px of [-width * 0.46, 0, width * 0.46]) {
      cylinder(g, 0.055, 0.068, 2.65, [px, fy + 1.32, depth * 0.44], mBambooPole, 8);
      cylinder(g, 0.055, 0.068, 2.25, [px, fy + 1.12, -depth * 0.44], mBambooPole, 8);
    }
    const roof = box(g, [width + 0.65, 0.08, depth + 0.85], [0, fy + 2.52, 0.06], mTin);
    roof.rotation.x = 0.12;
    box(g, [width - 0.2, 1.85, 0.08], [0, fy + 0.925, -depth * 0.44], mBambooWeave);

    // Double-Deck Galvanized Wire-Mesh Poultry Cages (২ তলা মুরগির খাঁচা) stocked with 3D Chickens!
    for (let cxIdx = 0; cxIdx < 2; cxIdx++) {
      const cx = (cxIdx === 0 ? -1.15 : 1.05);
      for (let tier = 0; tier < 2; tier++) {
        const cy = fy + 0.08 + tier * 0.78;
        const cw = 1.85;
        const ch = 0.72;
        const cd = 1.25;
        // Wood & steel cage frame + tray
        box(g, [cw, 0.06, cd], [cx, cy, 0.25], mWood);
        box(g, [cw - 0.04, ch - 0.06, cd - 0.04], [cx, cy + ch * 0.5, 0.25], mWireCage);
        for (const fx of [-cw * 0.48, cw * 0.48]) {
          for (const fz of [-cd * 0.48, cd * 0.48]) {
            box(g, [0.05, ch, 0.05], [cx + fx, cy + ch * 0.5, 0.25 + fz], mWood);
          }
        }
        // Populate 4 realistic sculpted 3D chickens inside each cage tier!
        const variants = tier === 0 ? ['broiler', 'broiler', 'broiler', 'red'] : ['red', 'black', 'red', 'broiler'];
        for (let ci = 0; ci < 4; ci++) {
          const chX = cx - 0.60 + (ci % 2) * 0.78 + (tier * 0.14);
          const chZ = 0.25 + (ci < 2 ? -0.28 : 0.26);
          const chMesh = createRealisticChickenMesh(chickenMats, variants[ci], (ci * 1.4 + stallSeed) % 6.28, 0.95);
          chMesh.position.set(chX, cy + 0.03, chZ);
          g.add(chMesh);
        }
      }
    }

    // Heavy wooden butcher block + aluminum drum & hanging spring scale (NO vendor!)
    cylinder(g, 0.28, 0.30, 0.72, [width * 0.39, fy + 0.36, 0.95], mWood, 12);
    cylinder(g, 0.26, 0.22, 0.58, [-width * 0.38, fy + 0.29, 1.15], mAluminum, 12);
    buildHangingScale(g, 0, fy + 2.40, 0.75);
    g.updateMatrixWorld(true);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mBulb);
    bulb.position.copy(new THREE.Vector3(0, fy + 2.18, 0.4).applyMatrix4(g.matrixWorld));
    dynG.add(bulb);

    addSignBoard(targetG, { title: titleBn, subtitle: 'দেশি, সোনালী ও ব্রয়লার মুরগি · গল্লামারী', bg: '#7f1d1d', accent: '#fde047' },
      lx + (sideSign < 0 ? 1.55 : -1.55), fy + 2.75, lz, faceRot, Math.min(3.8, width - 0.8), 0.72);
    registerLocalOBB(lx, lz, depth + 0.2, width + 0.2, 2.8);
  }

  function buildVegetableStall(targetG, lx, lz, sideSign, stallSeed, titleBn, { width = 5.4, depth = 3.2 } = {}) {
    const rnd = seeded(stallSeed);
    const faceRot = sideSign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const g = createLocalContainer(targetG, lx, lz, faceRot);
    const fy = 0.24;
    box(g, [width + 0.4, fy, depth + 0.5], [0, fy * 0.5, 0.1], mBrickPlinth, { castShadow: false });
    for (const px of [-width * 0.46, 0, width * 0.46]) {
      cylinder(g, 0.055, 0.068, 2.65, [px, fy + 1.32, depth * 0.44], mBambooPole, 8);
      cylinder(g, 0.055, 0.068, 2.25, [px, fy + 1.12, -depth * 0.44], mBambooPole, 8);
    }
    const roof = box(g, [width + 0.7, 0.08, depth + 0.85], [0, fy + 2.52, 0.06], mTinBlue);
    roof.rotation.x = 0.12;
    const awn = box(g, [width + 0.4, 0.04, 1.25], [0, fy + 2.38, depth * 0.5 + 0.58], mTarpGreen);
    awn.rotation.x = 0.32;
    box(g, [width - 0.2, 1.85, 0.08], [0, fy + 0.925, -depth * 0.44], mBambooWeave);

    // Slanted 2-tier wooden vegetable Chowki rack
    const rack = box(g, [width - 0.4, 0.08, 1.55], [0, fy + 0.74, 0.28], mWood);
    rack.rotation.x = 0.18;
    for (const tx of [-width * 0.4, width * 0.4]) {
      box(g, [0.10, 0.72, 0.10], [tx, fy + 0.36, -0.25], mWood);
      box(g, [0.10, 0.56, 0.10], [tx, fy + 0.28, 0.85], mWood);
    }

    // Woven vegetable baskets heaped with realistic tomatoes, eggplants, potatoes, onions, gourds & pumpkins!
    const items = [
      { m: vegMats.tomato, r: 0.055, count: 16 },
      { m: vegMats.eggplant, r: 0.062, count: 12, sy: 1.8 },
      { m: vegMats.potato, r: 0.052, count: 16 },
      { m: vegMats.onion, r: 0.048, count: 18 },
    ];
    for (let bi = 0; bi < 4; bi++) {
      const bx = -width * 0.34 + bi * (width * 0.225);
      const bz = 0.28;
      const by = fy + 0.78;
      cylinder(g, 0.40, 0.28, 0.24, [bx, by + 0.10, bz], mBambooWeave, 12);
      const spec = items[(bi + stallSeed) % items.length];
      for (let vi = 0; vi < spec.count; vi++) {
        const ang = rnd() * Math.PI * 2;
        const rad = rnd() * 0.26;
        const vm = new THREE.Mesh(new THREE.SphereGeometry(spec.r, 7, 6), spec.m);
        if (spec.sy) vm.scale.set(0.75, spec.sy, 0.75);
        vm.position.set(bx + Math.cos(ang) * rad, by + 0.19 + (1 - rad / 0.3) * 0.09, bz + Math.sin(ang) * rad);
        g.add(vm);
      }
    }
    // Large Lau (Bottle Gourds) & Pumpkins on top shelf
    for (let gi = 0; gi < 3; gi++) {
      const gx = -1.2 + gi * 1.1;
      const gourd = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), gi === 1 ? vegMats.pumpkin : vegMats.gourd);
      gourd.scale.set(gi === 1 ? 1.25 : 0.75, gi === 1 ? 0.75 : 1.75, gi === 1 ? 1.25 : 0.75);
      gourd.position.set(gx, fy + 0.96, -0.35);
      g.add(gourd);
    }

    // Open-top Rolled Burlap Jute Sacks (আলু/পেঁয়াজের বস্তা) in front!
    for (let si = 0; si < 2; si++) {
      const sx = -width * 0.28 + si * 0.92;
      const sz = 1.25;
      cylinder(g, 0.28, 0.31, 0.56, [sx, fy + 0.28, sz], mJute, 12);
      cylinder(g, 0.26, 0.26, 0.06, [sx, fy + 0.54, sz], si === 0 ? vegMats.potato : vegMats.onion, 10);
    }
    // Hanging Ripe Banana Bunches (কলার ছড়া) suspended from front beam!
    for (const hbx of [-width * 0.35, width * 0.35]) {
      cylinder(g, 0.014, 0.014, 0.36, [hbx, fy + 2.24, depth * 0.42], mWood, 5);
      const bMat = hbx < 0 ? vegMats.bananaYellow : vegMats.bananaGreen;
      for (let hi = 0; hi < 3; hi++) {
        const hand = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 6, 10, Math.PI * 1.2), bMat);
        hand.position.set(hbx, fy + 2.02 - hi * 0.13, depth * 0.42);
        hand.rotation.x = 0.55;
        g.add(hand);
      }
    }
    buildHangingScale(g, 0.2, fy + 2.40, 0.65);
    g.updateMatrixWorld(true);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mBulb);
    bulb.position.copy(new THREE.Vector3(0, fy + 2.18, 0.3).applyMatrix4(g.matrixWorld));
    dynG.add(bulb);

    addSignBoard(targetG, { title: titleBn, subtitle: 'টাটকা শাকসবজি, আলু, পেঁয়াজ ও কলা', bg: '#065f46', accent: '#fde047' },
      lx + (sideSign < 0 ? 1.55 : -1.55), fy + 2.75, lz, faceRot, Math.min(3.8, width - 0.8), 0.72);
    registerLocalOBB(lx, lz, depth + 0.2, width + 0.2, 2.8);
  }

  // 2. Market Ground Aprons + Sloped Concrete Steps flanking Highway outside Sidewalks
  // North Bank ("এপার": lz = -19..-55) & South Bank ("ওপার": lz = +20..+50)
  for (const [grp, lzCenter, zSpan] of [[northBankG, -36.5, 36.0], [southBankG, 34.5, 30.0]]) {
    for (const sideSign of [-1, 1]) {
      const lxCenter = sideSign * 16.2;
      const gApron = createLocalContainer(grp, lxCenter, lzCenter, 0);
      box(gApron, [11.6, 0.24, zSpan], [0, 0.12, 0], mWetFloor, { castShadow: false });
      registerLocalSlab(lxCenter, lzCenter, 11.6, zSpan, 0.24);
    }
  }

  // 3. NORTH-EAST BANK ("এপার" — Gollamari More Side of Bridge, lz = -22 .. -50)
  // West Bank Row (lx = -14.8): Fish Arot & River Fish Stalls!
  buildFishStall(northBankG, -14.8, -24.5, -1, 101, 'গল্লামারী মৎস্য আড়ত ও মাছের বাজার');
  buildFishStall(northBankG, -14.8, -32.0, -1, 102, 'ময়ূর পাড় তাজা মাছ কর্ণার');
  buildVegetableStall(northBankG, -14.8, -40.0, -1, 103, 'মায়ের দোয়া কাঁচাবাজার ও সবজি');
  buildFishStall(northBankG, -14.8, -47.5, -1, 104, 'খুলনা ফিশ ভ্যারাইটিজ · ইলিশ ও রুই');

  // East Bank Row (lx = +14.8): Poultry + Fresh Vegetables & Banana Stalls!
  buildPoultryStall(northBankG, 14.8, -24.5, 1, 201, 'বিসমিল্লাহ ব্রয়লার ও দেশি মুরগি');
  buildVegetableStall(northBankG, 14.8, -32.2, 1, 202, 'আল্লাহর দান সবজি ও আলু-পেঁয়াজ আড়ত');
  buildFishStall(northBankG, 14.8, -40.2, 1, 203, 'এপার তাজা মাছ ও চিংড়ি বিক্রয় কেন্দ্র');
  buildPoultryStall(northBankG, 14.8, -47.8, 1, 204, 'গল্লামারী পোল্ট্রি ও হাঁস-মুরগি ঘর');

  // 4. SOUTH-WEST BANK ("ওপার" — Varsity/KU Side of Bridge, lz = +22 .. +47)
  // West Bank Row (lx = -14.8): Roadside Fish & Produce Market facing Highway!
  buildFishStall(southBankG, -14.8, 24.5, -1, 301, 'ওপার গল্লামারী ফ্রেশ মাছ বাজার');
  buildVegetableStall(southBankG, -14.8, 32.5, -1, 302, 'বাটিয়াঘাটা তাজা সবজি ও লাউ-কুমড়া');
  buildPoultryStall(southBankG, -14.8, 40.5, -1, 303, 'ভাই ভাই মুরগি ও পোল্ট্রি স্টল');
  buildFishStall(southBankG, -14.8, 47.8, -1, 304, 'নদীর দেশি মাছ ও শুঁটকি ঘর');

  // East Bank Row (lx = +14.2, clear of distant city block!): Vegetable + Fish + Poultry!
  buildVegetableStall(southBankG, 14.2, 24.5, 1, 401, 'ওপার সবজি, বেগুন ও কলার আড়ত');
  buildFishStall(southBankG, 14.2, 32.5, 1, 402, 'ব্রিজ পাড়ের মাছের ডালা · রুই কাতলা');
  buildPoultryStall(southBankG, 14.2, 40.5, 1, 403, 'তাজা মুরগি বিক্রয় কেন্দ্র · ওপার');

  // Grand Hanging Bazar Gateway Arch Signs at both bridge approaches!
  addSignBoard(northBankG, { title: 'গল্লামারী বাজার · উত্তর পাড় (এপার)', subtitle: 'মাছ · মুরগি · তাজা কাঁচাবাজার · দুই পাশেই', bg: '#064e3b', accent: '#fde047', width: 720, height: 160 },
    -13.2, 3.65, -20.2, Math.PI * 0.5, 5.2, 1.05);
  addSignBoard(southBankG, { title: 'গল্লামারী বাজার · দক্ষিণ পাড় (ওপার)', subtitle: 'মাছের ডালা · ব্রয়লার মুরগি · দেশি সবজি', bg: '#0f3d2e', accent: '#fde047', width: 720, height: 160 },
    -13.2, 3.65, 20.2, Math.PI * 0.5, 5.2, 1.05);

  // Batch static market stalls per bank for ultra-fast GPU rendering!
  mergeStaticMeshes(northBankG);
  mergeStaticMeshes(southBankG);

  const maxVisDistSq = 760 * 760;
  function syncVisibility(playerPos) {
    if (!playerPos) return;
    const dx = playerPos.x - BX;
    const dz = playerPos.z - BZ;
    const vis = dx * dx + dz * dz <= maxVisDistSq;
    if (root.visible !== vis) root.visible = vis;
  }

  function applyCollisions(pos, radius = 0.34, footY = 0) {
    if (!pos || footY > 2.8) return;
    if (Math.abs(pos.x - BX) > 55 || Math.abs(pos.z - BZ) > 75) return;
    for (let i = 0; i < obbs.length; i++) {
      const b = obbs[i];
      if (footY > b.topY) continue;
      const dx = pos.x - b.cx;
      const dz = pos.z - b.cz;
      if (Math.abs(dx) > b.hx + radius + 3 && Math.abs(dz) > b.hz + radius + 3) continue;
      const lx = dx * b.cos - dz * b.sin;
      const lz = dx * b.sin + dz * b.cos;
      const clx = THREE.MathUtils.clamp(lx, -b.hx, b.hx);
      const clz = THREE.MathUtils.clamp(lz, -b.hz, b.hz);
      const ox = lx - clx;
      const oz = lz - clz;
      const dSq = ox * ox + oz * oz;
      if (dSq >= radius * radius) continue;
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
  }

  function getGroundHeight(pos) {
    if (!pos || Math.abs(pos.x - BX) > 55 || Math.abs(pos.z - BZ) > 75) return 0;
    const footY = typeof pos.y === 'number' ? pos.y - 1.62 : 0;
    let best = 0;
    for (let i = 0; i < slabs.length; i++) {
      const s = slabs[i];
      if (s.topY > footY + 0.75) continue;
      const dx = pos.x - s.cx;
      const dz = pos.z - s.cz;
      const lx = dx * s.cos - dz * s.sin;
      const lz = dx * s.sin + dz * s.cos;
      if (Math.abs(lx) <= s.hx && Math.abs(lz) <= s.hz && s.topY > best) {
        best = s.topY;
      }
    }
    return best;
  }

  function setNightFactor(nf = 0) {
    mBulb.emissiveIntensity = 0.25 + THREE.MathUtils.clamp(nf, 0, 1) * 1.45;
  }

  return {
    root,
    syncVisibility,
    applyCollisions,
    getGroundHeight,
    setNightFactor,
    update(_t, playerPos) {
      if (playerPos) syncVisibility(playerPos);
    },
  };
}
