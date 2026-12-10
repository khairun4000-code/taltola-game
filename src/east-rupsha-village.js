import * as THREE from 'three';
import { box as suBox } from './scene-utils.js';
import { attachDerivedPBRMaps } from './aaa-shaders.js';

function createSeeded(seed = 4242) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCorrugatedTinTexture(baseHex, rustHex, accentHex, seed = 11) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rng = createSeeded(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Authentic narrow vertical GI corrugated ribs (16px cycle)
  const colW = 16;
  for (let x = 0; x < 256; x += colW) {
    const grad = ctx.createLinearGradient(x, 0, x + colW, 0);
    grad.addColorStop(0.0, 'rgba(0,0,0,0.28)');
    grad.addColorStop(0.28, 'rgba(255,255,255,0.22)');
    grad.addColorStop(0.54, 'rgba(255,255,255,0.06)');
    grad.addColorStop(0.84, 'rgba(0,0,0,0.22)');
    grad.addColorStop(1.0, 'rgba(0,0,0,0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, colW, 256);
  }

  // Horizontal overlapping GI sheet seams + screw heads
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, y + 2, 256, 1.5);
    ctx.fillStyle = accentHex;
    for (let x = 4; x < 256; x += colW * 2) {
      ctx.fillRect(x, y + 5, 2.5, 2.5);
    }
  }

  // Natural monsoon oxidation patina speckles
  ctx.fillStyle = rustHex;
  for (let i = 0; i < 42; i++) {
    ctx.globalAlpha = 0.08 + rng() * 0.14;
    ctx.fillRect(rng() * 240, rng() * 240, 4 + rng() * 14, 6 + rng() * 22);
  }
  ctx.globalAlpha = 1.0;

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 4;
  return tex;
}

function makeBambooWallTexture(seed = 77) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rng = createSeeded(seed);
  ctx.fillStyle = '#b49263';
  ctx.fillRect(0, 0, 256, 256);
  // Diagonal split-bamboo mat weave (চটাই / বেড়া)
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = (y / 16) % 2 === 0 ? 'rgba(130,92,46,0.24)' : 'rgba(220,190,140,0.18)';
    ctx.fillRect(0, y, 256, 8);
  }
  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = (x / 16) % 2 === 0 ? 'rgba(95,62,28,0.20)' : 'rgba(240,210,165,0.12)';
    ctx.fillRect(x, 0, 8, 256);
  }
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(72,46,18,${0.06 + rng() * 0.08})`;
    ctx.fillRect(rng() * 250, rng() * 250, 2, 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 4;
  return tex;
}

function makeVillageSignTexture(title, sub, bg, fg, accent) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 134);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(title, 256, 66);
  ctx.fillStyle = accent;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(sub, 256, 108);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeVillageBrickTexture(seed = 319) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rng = createSeeded(seed);
  ctx.fillStyle = '#bfb1a0';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 12;
  const cols = 5;
  const bh = 256 / rows;
  const bw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const R = 160 + Math.floor(rng() * 32 - 14);
      const G = 70 + Math.floor(rng() * 20 - 10);
      const B = 52 + Math.floor(rng() * 16 - 8);
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillRect(col * bw + off + 1.8, r * bh + 1.8, bw - 3.6, bh - 3.6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 2.2);
  tex.anisotropy = 8;
  return tex;
}

function makeVillageStuccoTexture(baseHex, seed = 419) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const rng = createSeeded(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(38,30,22,0.07)';
    ctx.fillRect(rng() * 256, rng() * 256, 1.5 + rng() * 3.5, 1.5 + rng() * 3.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = 8;
  return tex;
}

function createVillageMaterials() {
  const makeTinMat = (baseH, rustH, accH, sd, rough, metal) => {
    const t = makeCorrugatedTinTexture(baseH, rustH, accH, sd);
    t.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: metal });
    attachDerivedPBRMaps(mat, t, { strength: 2.2, roughBase: rough, normalScale: 0.68 });
    return mat;
  };
  const tinSilver = makeTinMat('#cfd6df', '#8b5a3c', '#94a3b8', 11, 0.42, 0.62);
  const tinBlue = makeTinMat('#27619a', '#6e4c36', '#dbeafe', 23, 0.45, 0.48);
  const tinGreen = makeTinMat('#1f6e49', '#6e472b', '#dcfce7', 37, 0.46, 0.45);
  const tinOxideRed = makeTinMat('#8c352b', '#52221c', '#fee2e2', 53, 0.56, 0.36);
  const wallTinLight = makeTinMat('#dbe2ea', '#9c6f52', '#475569', 61, 0.52, 0.46);

  const bambooTex = makeBambooWallTexture(83);
  bambooTex.anisotropy = 8;
  const bambooMat = new THREE.MeshStandardMaterial({
    map: bambooTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  attachDerivedPBRMaps(bambooMat, bambooTex, { strength: 2.4, roughBase: 0.88, normalScale: 0.76 });

  const mudTex = makeVillageStuccoTexture('#9b7e5c', 511);
  const mudPlinth = new THREE.MeshStandardMaterial({ map: mudTex, roughness: 0.94, metalness: 0.02 });
  attachDerivedPBRMaps(mudPlinth, mudTex, { strength: 2.2, roughBase: 0.94, normalScale: 0.72 });

  const vBrickTex = makeVillageBrickTexture(319);
  const redBrick = new THREE.MeshStandardMaterial({ map: vBrickTex, roughness: 0.86, metalness: 0.03 });
  attachDerivedPBRMaps(redBrick, vBrickTex, { strength: 2.5, roughBase: 0.86, normalScale: 0.80 });

  const limeTex = makeVillageStuccoTexture('#eee9df', 617);
  const limeWhite = new THREE.MeshStandardMaterial({ map: limeTex, roughness: 0.84, metalness: 0.02 });
  attachDerivedPBRMaps(limeWhite, limeTex, { strength: 1.85, roughBase: 0.84, normalScale: 0.58 });

  const timberDark = new THREE.MeshStandardMaterial({ color: 0x4b2e1b, roughness: 0.82, metalness: 0.04 });
  const shutterBlue = new THREE.MeshStandardMaterial({ color: 0x1e4e79, roughness: 0.65, metalness: 0.14 });
  const shutterGreen = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.68, metalness: 0.12 });
  const galvanizedTrim = new THREE.MeshStandardMaterial({ color: 0xb8c2cf, roughness: 0.36, metalness: 0.72 });
  const paddyGreen = new THREE.MeshStandardMaterial({ color: 0x4f9333, roughness: 0.94, metalness: 0.02 });
  const paddyGold = new THREE.MeshStandardMaterial({ color: 0xa89438, roughness: 0.92, metalness: 0.02 });
  const thatchTex = makeVillageStuccoTexture('#c29e54', 733);
  const thatchStraw = new THREE.MeshStandardMaterial({ map: thatchTex, roughness: 0.95, metalness: 0.02 });
  attachDerivedPBRMaps(thatchStraw, thatchTex, { strength: 2.4, roughBase: 0.95, normalScale: 0.76 });
  const earthenPath = new THREE.MeshStandardMaterial({ map: mudTex, roughness: 0.96, metalness: 0.01 });
  const brickHBB = new THREE.MeshStandardMaterial({ map: vBrickTex, roughness: 0.90, metalness: 0.03 });
  attachDerivedPBRMaps(brickHBB, vBrickTex, { strength: 2.5, roughBase: 0.90, normalScale: 0.80 });
  const steelDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.58 });
  const warmBulb = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffc663,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });
  const pondWater = new THREE.MeshStandardMaterial({
    color: 0x1f5f61,
    roughness: 0.14,
    metalness: 0.32,
  });
  const concreteGrey = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.86, metalness: 0.05 });

  return {
    tinSilver,
    tinBlue,
    tinGreen,
    tinOxideRed,
    wallTinLight,
    bambooMat,
    mudPlinth,
    redBrick,
    limeWhite,
    timberDark,
    shutterBlue,
    shutterGreen,
    galvanizedTrim,
    paddyGreen,
    paddyGold,
    thatchStraw,
    earthenPath,
    brickHBB,
    steelDark,
    warmBulb,
    pondWater,
    concreteGrey,
  };
}

function addLocalBox(parent, size, pos, mat, opts = {}) {
  const m = suBox(parent, size, pos, mat, {
    castShadow: opts.castShadow ?? false,
    receiveShadow: opts.receiveShadow ?? true,
    uvScale: opts.uvScale ?? 2.2,
  });
  if (opts.rotX) m.rotation.x = opts.rotX;
  if (opts.rotY) m.rotation.y = opts.rotY;
  if (opts.rotZ) m.rotation.z = opts.rotZ;
  return m;
}

function addLocalCyl(parent, rt, rb, h, pos, mat, seg = 8) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Builds an authentic Bangladeshi village corrugated tin-shed home (টিনের ঘর):
 * - Raised masonry/earthen plinth (ভিতি) + entrance stairs
 * - Full front shaded baranda (বারান্দা) supported by timber/bamboo columns
 * - Either `dochala` (2-slope classic gable tin roof) or `chouchala` (4-slope hip tin roof)
 * - Overhanging corrugated eaves, galvanized ridge caps, louvered wooden door & windows with awnings
 */
function buildBangladeshiTinHouse(parent, mats, colliders, cfg) {
  const {
    cx,
    cz,
    rotY = 0,
    width = 8.4,
    depth = 5.4,
    wallH = 2.85,
    plinthH = 0.48,
    roofStyle = 'dochala', // 'dochala' | 'chouchala'
    roofMat = mats.tinSilver,
    wallMat = mats.wallTinLight,
    shutterMat = mats.shutterBlue,
    hasBaranda = true,
  } = cfg;

  const hg = new THREE.Group();
  hg.position.set(cx, 0, cz);
  hg.rotation.y = rotY;
  parent.add(hg);

  const barandaD = hasBaranda ? 1.85 : 0;
  const totalD = depth + barandaD;
  const frontZ = totalD * 0.5;
  const roomZ = -barandaD * 0.5;
  const roofEaveY = plinthH + wallH;

  // 1) Raised Bhiti Plinth (ভিতি) + Front Brick Steps
  addLocalBox(hg, [width + 0.72, plinthH, totalD + 0.68], [0, plinthH * 0.5, 0], mats.mudPlinth);
  addLocalBox(hg, [width + 0.76, 0.14, totalD + 0.72], [0, 0.07, 0], mats.redBrick);
  addLocalBox(hg, [2.2, plinthH * 0.52, 0.72], [0, plinthH * 0.26, frontZ + 0.45], mats.redBrick);

  // 2) Main Walls + Lower Red-Brick Damp Dado
  addLocalBox(hg, [width, wallH, depth], [0, plinthH + wallH * 0.5, roomZ], wallMat);
  addLocalBox(hg, [width + 0.06, 0.58, depth + 0.06], [0, plinthH + 0.29, roomZ], mats.redBrick);

  // Wooden main front door & twin shuttered windows on front & rear facades
  const frontWallZ = roomZ + depth * 0.5 + 0.025;
  const backWallZ = roomZ - depth * 0.5 - 0.025;
  addLocalBox(hg, [1.18, 2.04, 0.08], [0, plinthH + 1.02, frontWallZ], mats.timberDark);
  addLocalBox(hg, [1.02, 1.92, 0.10], [0, plinthH + 1.00, frontWallZ + 0.01], shutterMat);

  for (const wx of [-width * 0.31, width * 0.31]) {
    for (const wz of [frontWallZ, backWallZ]) {
      const signZ = wz > 0 ? 1 : -1;
      addLocalBox(hg, [1.15, 0.96, 0.08], [wx, plinthH + 1.48, wz], mats.timberDark);
      addLocalBox(hg, [0.98, 0.80, 0.10], [wx, plinthH + 1.48, wz + signZ * 0.01], shutterMat);
      // Tin window chajja awning hood
      addLocalBox(hg, [1.34, 0.07, 0.42], [wx, plinthH + 2.02, wz + signZ * 0.18], roofMat, { rotX: signZ * 0.22 });
    }
  }

  // Side windows
  for (const sx of [-1, 1]) {
    addLocalBox(hg, [0.08, 0.92, 1.12], [sx * (width * 0.5 + 0.025), plinthH + 1.48, roomZ], mats.timberDark);
    addLocalBox(hg, [0.10, 0.78, 0.96], [sx * (width * 0.5 + 0.035), plinthH + 1.48, roomZ], shutterMat);
  }

  // 3) Shaded Front Veranda / Baranda with Timber Posts, Railing & Sloped Awning
  if (hasBaranda) {
    const colZ = frontZ - 0.15;
    const colsX = [-width * 0.46, -width * 0.16, width * 0.16, width * 0.46];
    for (const px of colsX) {
      addLocalCyl(hg, 0.085, 0.10, wallH - 0.15, [px, plinthH + (wallH - 0.15) * 0.5, colZ], mats.timberDark, 7);
      addLocalBox(hg, [0.24, 0.14, 0.24], [px, plinthH + 0.07, colZ], mats.redBrick);
    }
    // Split low baranda railings leaving center stair entry clear
    const railSideW = width * 0.34;
    for (const side of [-1, 1]) {
      addLocalBox(hg, [railSideW, 0.62, 0.10], [side * (width * 0.5 - railSideW * 0.5), plinthH + 0.31, colZ], mats.redBrick);
      addLocalBox(hg, [railSideW + 0.04, 0.06, 0.14], [side * (width * 0.5 - railSideW * 0.5), plinthH + 0.64, colZ], mats.limeWhite);
    }
    // Veranda wooden sitting bench (কাঠের চৌকি)
    addLocalBox(hg, [1.55, 0.36, 0.58], [width * 0.30, plinthH + 0.18, colZ - 0.55], mats.timberDark);
  }

  // 4) Corrugated GI Tin Pitched Roof (`dochala` gable or `chouchala` 4-slope pyramid/hip)
  const roofW = width + 1.15;
  const roofD = totalD + 1.15;
  const ridgeH = roofStyle === 'chouchala' ? 1.85 : 1.58;

  if (roofStyle === 'chouchala') {
    // Authentic Bangladeshi Chouchala (4-slope hip roof with top corrugated ridge cap + overhanging veranda canopy)
    const ridgeLen = Math.max(1.2, width - totalD * 0.68);
    const hipGeom = new THREE.CylinderGeometry(0.18, 0.72, ridgeH, 4, 1);
    hipGeom.rotateY(Math.PI / 4);
    const hipMesh = new THREE.Mesh(hipGeom, roofMat);
    hipMesh.scale.set(roofW / 1.02, 1.0, roofD / 1.02);
    hipMesh.position.set(0, roofEaveY + ridgeH * 0.5, 0.10);
    hipMesh.receiveShadow = true;
    hg.add(hipMesh);

    // Sculpted overhanging galvanized ridge beam & corner hip caps
    addLocalBox(hg, [ridgeLen + 0.4, 0.14, 0.28], [0, roofEaveY + ridgeH + 0.02, 0.10], mats.galvanizedTrim);
    // Decorative bangla roof crest finial pins (মটকা)
    for (const fx of [-ridgeLen * 0.46, ridgeLen * 0.46]) {
      addLocalCyl(hg, 0.02, 0.08, 0.36, [fx, roofEaveY + ridgeH + 0.20, 0.10], mats.galvanizedTrim, 6);
    }
  } else {
    // Authentic Bangladeshi Dochala (2-slope classic tin gable roof + triangular gable wall infill + ridge beam)
    const halfRun = roofD * 0.5 + 0.12;
    const slopeLen = Math.hypot(halfRun, ridgeH);
    const slopeAng = Math.atan2(ridgeH, halfRun);

    addLocalBox(hg, [roofW, 0.09, slopeLen], [0, roofEaveY + ridgeH * 0.5 - 0.03, halfRun * 0.5], roofMat, { rotX: slopeAng });
    addLocalBox(hg, [roofW, 0.09, slopeLen], [0, roofEaveY + ridgeH * 0.5 - 0.03, -halfRun * 0.5], roofMat, { rotX: -slopeAng });
    addLocalBox(hg, [roofW + 0.14, 0.14, 0.26], [0, roofEaveY + ridgeH + 0.01, 0], mats.galvanizedTrim);

    // Side triangular gable tin/bamboo tympanum plates filling the triangle above side walls
    const triShape = new THREE.Shape();
    triShape.moveTo(-totalD * 0.5, 0);
    triShape.lineTo(totalD * 0.5, 0);
    triShape.lineTo(0, ridgeH - 0.05);
    triShape.closePath();
    const triGeo = new THREE.ShapeGeometry(triShape);
    triGeo.rotateY(Math.PI / 2);
    for (const sx of [-1, 1]) {
      const mG = new THREE.Mesh(triGeo, mats.bambooMat);
      mG.position.set(sx * (width * 0.495), roofEaveY, 0);
      if (sx < 0) mG.rotation.y = Math.PI;
      hg.add(mG);
    }
  }

  // Register rotated world AABB/OBB collision footprint for buildings (plinth + walls)
  colliders.push({
    cx,
    cz,
    hw: width * 0.5 + 0.35,
    hd: totalD * 0.5 + 0.35,
    rotY,
    maxY: roofEaveY + ridgeH,
  });
}

function buildRuralHaystack(parent, mats, cx, cz, scale = 1.0) {
  addLocalCyl(parent, 0.10 * scale, 0.12 * scale, 4.1 * scale, [cx, 2.05 * scale, cz], mats.timberDark, 6);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75 * scale, 2.55 * scale, 12), mats.thatchStraw);
  cone.position.set(cx, 1.55 * scale, cz);
  cone.receiveShadow = true;
  parent.add(cone);
  addLocalCyl(parent, 1.62 * scale, 1.48 * scale, 0.88 * scale, [cx, 0.44 * scale, cz], mats.thatchStraw, 12);
}

function buildTubewellAndCourtyard(parent, mats, cx, cz, rotY = 0) {
  const cg = new THREE.Group();
  cg.position.set(cx, 0, cz);
  cg.rotation.y = rotY;
  parent.add(cg);
  // Concrete platform + painted green/red cast-iron handpump tubewell (টিউবওয়েল)
  addLocalBox(cg, [1.55, 0.14, 1.55], [0, 0.07, 0], mats.concreteGrey);
  addLocalCyl(cg, 0.065, 0.085, 0.92, [0, 0.54, 0], mats.shutterGreen, 8);
  addLocalBox(cg, [0.46, 0.06, 0.08], [0.16, 0.96, 0], mats.redBrick, { rotZ: -0.28 });
  addLocalCyl(cg, 0.04, 0.04, 0.24, [-0.14, 0.72, 0], mats.galvanizedTrim, 6);
}

function buildVillageBazaarStall(parent, mats, colliders, cfg) {
  const { cx, cz, rotY = 0, w = 5.2, d = 3.8, roofMat = mats.tinBlue, signTitle, signSub, signBg = '#14532d' } = cfg;
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);
  g.rotation.y = rotY;
  parent.add(g);

  addLocalBox(g, [w + 0.4, 0.34, d + 0.4], [0, 0.17, 0], mats.redBrick);
  addLocalBox(g, [w, 2.55, d], [0, 0.34 + 1.275, -0.35], mats.limeWhite);
  addLocalBox(g, [w * 0.84, 1.85, 0.12], [0, 1.32, d * 0.5 - 0.35], mats.shutterBlue);
  // Wooden front counter + bamboo tea stall awning extension
  addLocalBox(g, [w * 0.92, 0.85, 0.48], [0, 0.76, d * 0.5 + 0.12], mats.timberDark);
  addLocalBox(g, [w + 0.95, 0.10, d + 1.55], [0, 3.05, 0.28], roofMat, { rotX: 0.16 });

  const sTex = makeVillageSignTexture(signTitle, signSub, signBg, '#ffffff', '#fde047');
  const sMat = new THREE.MeshStandardMaterial({
    map: sTex,
    emissive: new THREE.Color('#fffbeb'),
    emissiveMap: sTex,
    emissiveIntensity: 0.32,
    roughness: 0.4,
  });
  addLocalBox(g, [w * 0.78, 0.72, 0.08], [0, 3.32, d * 0.5 + 0.36], sMat, { castShadow: false });

  colliders.push({ cx, cz, hw: w * 0.52, hd: d * 0.58, rotY, maxY: 3.8 });
}

function addDetailedVillageLamp(parent, mats, x, z, dirX = 1, dirZ = 0) {
  const rotY = Math.atan2(-dirZ, dirX);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);

  addLocalCyl(g, 0.20, 0.27, 0.40, [0, 0.20, 0], mats.concreteGrey, 8);
  addLocalCyl(g, 0.16, 0.19, 0.12, [0, 0.45, 0], mats.steelDark, 8);
  addLocalCyl(g, 0.10, 0.15, 8.2, [0, 4.10, 0], mats.concreteGrey, 8);
  addLocalCyl(g, 0.13, 0.13, 0.22, [0, 7.15, 0], mats.steelDark, 8);
  addLocalBox(g, [0.68, 0.065, 0.065], [0.32, 7.36, 0], mats.galvanizedTrim, { rotZ: 0.48 });
  addLocalBox(g, [0.76, 0.062, 0.062], [0.96, 7.64, 0], mats.galvanizedTrim, { rotZ: 0.14 });
  addLocalBox(g, [0.64, 0.040, 0.040], [0.35, 7.08, 0], mats.steelDark, { rotZ: 0.56 });
  addLocalBox(g, [0.54, 0.10, 0.24], [1.38, 7.68, 0], mats.steelDark, { rotZ: -0.06 });
  addLocalBox(g, [0.40, 0.045, 0.18], [1.38, 7.62, 0], mats.warmBulb, { rotZ: -0.06 });
}

function buildPavedRoad(staticG, pts, width, mat, yTop = 0.002) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) continue;
    addLocalBox(staticG, [width, 0.04, len + 0.35], [(x0 + x1) * 0.5, yTop - 0.02, (z0 + z1) * 0.5], mat, {
      rotY: Math.atan2(dx, dz),
      uvScale: 6.5,
    });
  }
}

export function buildEastRupshaVillage(staticG, dynamicG, treesG, bank, m, helpers) {
  const vGroup = new THREE.Group();
  vGroup.name = 'EastRupshaRuralVillage';
  staticG.add(vGroup);
  const treeHost = treesG || vGroup;

  const mats = createVillageMaterials();
  const colliders = [];

  // 1) East-Bank Main Bridge Connector Highway (x = 1785..2210, z = 758) & Rural Brick-Herringbone Village Roads
  const mainHighwayPts = [[1784.8, 758], [1890, 758], [2055, 758], [2205, 758]];
  buildPavedRoad(vGroup, mainHighwayPts, 12.6, m.road, 0.000);
  addLocalCyl(vGroup, 13.0, 13.0, 0.042, [1890, -0.018, 758], m.road, 24);
  addLocalCyl(vGroup, 4.2, 4.6, 0.34, [1890, 0.17, 758], mats.redBrick, 18);
  addLocalCyl(vGroup, 3.6, 3.9, 0.16, [1890, 0.38, 758], mats.limeWhite, 18);
  addLocalBox(vGroup, [0.35, 2.2, 0.35], [1890, 1.50, 758], mats.steelDark);
  addLocalCyl(vGroup, 1.2, 1.2, 0.16, [1890, 2.6, 758], mats.tinGreen, 12);

  // Dashed highway center line + solid white highway edge stripes matching Bridge & Circuit House Maidan!
  for (const ez of [-5.25, 5.25]) {
    addLocalBox(vGroup, [420, 0.008, 0.16], [1994, 0.006, 758 + ez], mats.limeWhite);
  }
  for (let lx = 1790; lx <= 2196; lx += 8.0) {
    if (Math.abs(lx - 1890) < 12.5) continue;
    addLocalBox(vGroup, [3.6, 0.008, 0.18], [lx, 0.006, 758], mats.limeWhite);
  }

  // North & South Village Brick-Herringbone (HBB) & Earthen Lanes
  buildPavedRoad(vGroup, [[1890, 758], [1890, 645], [1935, 560], [2070, 548]], 7.4, mats.brickHBB, 0.002);
  buildPavedRoad(vGroup, [[1890, 758], [1892, 875], [1985, 955], [2130, 965]], 7.4, mats.brickHBB, 0.002);
  buildPavedRoad(vGroup, [[2055, 758], [2055, 640], [2155, 625]], 6.2, mats.earthenPath, 0.001);
  buildPavedRoad(vGroup, [[2055, 758], [2065, 880], [2165, 895]], 6.2, mats.earthenPath, 0.001);

  // Welcome Over-Road Arch Sign right past East Bridge Descent (x = 1812, z = 758)
  for (const sz of [-7.0, 7.0]) {
    addLocalCyl(vGroup, 0.24, 0.30, 6.2, [1812, 3.1, 758 + sz], mats.steelDark, 8);
  }
  addLocalBox(vGroup, [0.35, 0.35, 14.8], [1812, 6.1, 758], mats.steelDark);
  const welcomeTex = makeVillageSignTexture(
    'স্বাগতম পূর্ব রূপসা গ্রামাঞ্চল · টিনের পাড়া',
    'PURBO RUPSHA VILLAGE · KHAN JAHAN ALI BRIDGE EAST BANK',
    '#064e3b',
    '#ffffff',
    '#fde047',
  );
  const welcomeMat = new THREE.MeshStandardMaterial({
    map: welcomeTex,
    emissive: new THREE.Color('#fef9c3'),
    emissiveMap: welcomeTex,
    emissiveIntensity: 0.34,
    roughness: 0.35,
  });
  addLocalBox(vGroup, [0.42, 1.45, 9.6], [1812, 5.45, 758], welcomeMat);

  // Detailed roadside rural streetlamps along East-Bank Bridge Road & Bazaar More
  for (let lx = 1805; lx <= 2180; lx += 34) {
    const side = ((Math.round(lx / 34) % 2 === 0) ? 1 : -1);
    addDetailedVillageLamp(vGroup, mats, lx, 758 + side * 7.4, 0, -side);
  }
  for (const lz of [680, 610, 830, 905]) {
    addDetailedVillageLamp(vGroup, mats, 1898, lz, -1, 0);
  }

  // 2) Authentic Village Tin-Shed Bazaar & Tea Stalls (চায়ের দোকান ও গ্রাম্য বাজার, x = 1842..1935)
  const bazaarSpecs = [
    { cx: 1852, cz: 744, rotY: 0, w: 5.8, d: 4.0, roofMat: mats.tinBlue, signTitle: 'রূপসা মামা-ভাগ্নে চা স্টল', signSub: 'গরম চা · বিস্কুট · পান সুপারি', signBg: '#14532d' },
    { cx: 1862, cz: 744, rotY: 0, w: 5.4, d: 3.8, roofMat: mats.tinOxideRed, signTitle: 'বিসমিল্লাহ মুদি ভান্ডার', signSub: 'চাল · ডাল · তেল · নিত্যপণ্য', signBg: '#7f1d1d' },
    { cx: 1854, cz: 772, rotY: Math.PI, w: 6.2, d: 4.0, roofMat: mats.tinGreen, signTitle: 'পূর্ব রূপসা কৃষি ও বীজ ঘর', signSub: 'সার · বীজ · কৃষি উপকরণ', signBg: '#065f46' },
    { cx: 1922, cz: 744, rotY: 0, w: 6.0, d: 4.0, roofMat: mats.tinSilver, signTitle: 'হাজী ভ্যারাইটিজ ও বেকারি', signSub: 'কোল্ড ড্রিংকস · কনফেকশনারি', signBg: '#1e3a8a' },
    { cx: 1932, cz: 772, rotY: Math.PI, w: 5.6, d: 3.8, roofMat: mats.tinBlue, signTitle: 'মদিনা ফার্মেসী ও পল্লী চিকিৎসা', signSub: 'পূর্ব রূপসা বাজার · খুলনা', signBg: '#166534' },
  ];
  for (const bs of bazaarSpecs) {
    buildVillageBazaarStall(vGroup, mats, colliders, bs);
  }

  // 3) Rich Clusters of Authentic Bangladeshi Corrugated Tin Homes (টিনের ঘর — Dochala & Chouchala + Uthan Yards)
  const tinHouseSpecs = [
    // North Homestead Cluster 1 (along North Brick Lane x = 1840..1950, z = 540..715)
    { cx: 1865, cz: 695, rotY: Math.PI * 0.5, width: 8.8, depth: 5.2, roofStyle: 'chouchala', roofMat: mats.tinBlue, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 1865, cz: 676, rotY: Math.PI * 0.5, width: 7.4, depth: 4.6, roofStyle: 'dochala', roofMat: mats.tinSilver, wallMat: mats.bambooMat, shutterMat: mats.shutterGreen },
    { cx: 1916, cz: 682, rotY: -Math.PI * 0.5, width: 9.2, depth: 5.4, roofStyle: 'chouchala', roofMat: mats.tinGreen, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 1914, cz: 634, rotY: -Math.PI * 0.5, width: 8.0, depth: 4.8, roofStyle: 'dochala', roofMat: mats.tinOxideRed, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 1872, cz: 622, rotY: Math.PI * 0.5, width: 8.4, depth: 5.0, roofStyle: 'chouchala', roofMat: mats.tinSilver, wallMat: mats.tinBlue, shutterMat: mats.timberDark },
    { cx: 1922, cz: 582, rotY: -0.25, width: 9.0, depth: 5.2, roofStyle: 'dochala', roofMat: mats.tinBlue, wallMat: mats.wallTinLight, shutterMat: mats.shutterGreen },
    { cx: 1968, cz: 576, rotY: 0, width: 8.6, depth: 5.0, roofStyle: 'chouchala', roofMat: mats.tinGreen, wallMat: mats.bambooMat, shutterMat: mats.shutterBlue },
    { cx: 2012, cz: 572, rotY: 0.08, width: 8.2, depth: 4.8, roofStyle: 'dochala', roofMat: mats.tinSilver, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 2054, cz: 568, rotY: -0.1, width: 9.4, depth: 5.4, roofStyle: 'chouchala', roofMat: mats.tinOxideRed, wallMat: mats.wallTinLight, shutterMat: mats.shutterGreen },

    // East Bazaar & Main Road Homestead Cluster 2 (x = 1970..2180, z = 710..815)
    { cx: 1988, cz: 734, rotY: 0, width: 8.6, depth: 5.2, roofStyle: 'chouchala', roofMat: mats.tinGreen, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 2018, cz: 734, rotY: 0, width: 7.8, depth: 4.8, roofStyle: 'dochala', roofMat: mats.tinBlue, wallMat: mats.bambooMat, shutterMat: mats.timberDark },
    { cx: 1986, cz: 786, rotY: Math.PI, width: 9.0, depth: 5.4, roofStyle: 'chouchala', roofMat: mats.tinSilver, wallMat: mats.wallTinLight, shutterMat: mats.shutterGreen },
    { cx: 2022, cz: 786, rotY: Math.PI, width: 8.0, depth: 4.8, roofStyle: 'dochala', roofMat: mats.tinOxideRed, wallMat: mats.tinGreen, shutterMat: mats.shutterBlue },
    { cx: 2096, cz: 732, rotY: 0, width: 9.4, depth: 5.5, roofStyle: 'chouchala', roofMat: mats.tinBlue, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 2138, cz: 734, rotY: 0, width: 8.2, depth: 4.8, roofStyle: 'dochala', roofMat: mats.tinSilver, wallMat: mats.bambooMat, shutterMat: mats.shutterGreen },
    { cx: 2104, cz: 784, rotY: Math.PI, width: 8.8, depth: 5.2, roofStyle: 'chouchala', roofMat: mats.tinGreen, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 2148, cz: 784, rotY: Math.PI, width: 7.8, depth: 4.6, roofStyle: 'dochala', roofMat: mats.tinSilver, wallMat: mats.tinBlue, shutterMat: mats.timberDark },

    // NE Homestead Cluster 3 (around East Earthen Lane x = 2075..2175, z = 610..695)
    { cx: 2088, cz: 668, rotY: -Math.PI * 0.5, width: 8.6, depth: 5.0, roofStyle: 'chouchala', roofMat: mats.tinSilver, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 2092, cz: 642, rotY: Math.PI * 0.5, width: 7.6, depth: 4.6, roofStyle: 'dochala', roofMat: mats.tinBlue, wallMat: mats.bambooMat, shutterMat: mats.shutterGreen },
    { cx: 2142, cz: 652, rotY: -Math.PI * 0.45, width: 9.0, depth: 5.2, roofStyle: 'chouchala', roofMat: mats.tinOxideRed, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 2162, cz: 618, rotY: 0.2, width: 8.4, depth: 5.0, roofStyle: 'dochala', roofMat: mats.tinGreen, wallMat: mats.wallTinLight, shutterMat: mats.shutterGreen },

    // South Village Courtyard Cluster 4 (around Village Pond & Brick Lane z = 825..985)
    { cx: 1864, cz: 842, rotY: Math.PI * 0.5, width: 8.6, depth: 5.2, roofStyle: 'chouchala', roofMat: mats.tinGreen, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 1922, cz: 848, rotY: -Math.PI * 0.5, width: 9.2, depth: 5.4, roofStyle: 'chouchala', roofMat: mats.tinSilver, wallMat: mats.tinBlue, shutterMat: mats.shutterBlue },
    { cx: 1866, cz: 904, rotY: Math.PI * 0.48, width: 7.8, depth: 4.8, roofStyle: 'dochala', roofMat: mats.tinOxideRed, wallMat: mats.bambooMat, shutterMat: mats.shutterGreen },
    { cx: 1938, cz: 912, rotY: -Math.PI * 0.35, width: 8.8, depth: 5.2, roofStyle: 'chouchala', roofMat: mats.tinBlue, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
    { cx: 2002, cz: 928, rotY: 0.12, width: 8.4, depth: 5.0, roofStyle: 'dochala', roofMat: mats.tinSilver, wallMat: mats.wallTinLight, shutterMat: mats.shutterGreen },
    { cx: 2052, cz: 932, rotY: -0.08, width: 9.0, depth: 5.2, roofStyle: 'chouchala', roofMat: mats.tinGreen, wallMat: mats.tinGreen, shutterMat: mats.timberDark },
    { cx: 2116, cz: 932, rotY: 0.05, width: 8.2, depth: 4.8, roofStyle: 'dochala', roofMat: mats.tinOxideRed, wallMat: mats.bambooMat, shutterMat: mats.shutterBlue },
    { cx: 2106, cz: 866, rotY: -Math.PI * 0.5, width: 8.8, depth: 5.2, roofStyle: 'chouchala', roofMat: mats.tinSilver, wallMat: mats.wallTinLight, shutterMat: mats.shutterBlue },
  ];

  for (let i = 0; i < tinHouseSpecs.length; i++) {
    const sp = tinHouseSpecs[i];
    buildBangladeshiTinHouse(vGroup, mats, colliders, sp);
    // Add haystacks & hand-pump tubewells in homestead courtyards cleanly away from roadways
    if (i % 3 === 0) {
      buildRuralHaystack(vGroup, mats, sp.cx + (sp.rotY > 0 ? -6.8 : 6.8), sp.cz + 5.8, 0.92 + (i % 2) * 0.15);
    }
    if (i % 4 === 1) {
      buildTubewellAndCourtyard(vGroup, mats, sp.cx + (sp.rotY > 0 ? 5.6 : -5.6), sp.cz - 4.4);
    }
  }

  // 4) Iconic Rural Village Pond with Brick Ghat Steps (পুকুর ঘাট, x = 1978, z = 842) + Lush Emerald Paddy Plots
  addLocalBox(vGroup, [34, 0.12, 26], [1978, -0.05, 842], mats.mudPlinth);
  addLocalBox(vGroup, [30, 0.16, 22], [1978, 0.02, 842], mats.pondWater);
  addLocalBox(vGroup, [4.6, 0.28, 3.2], [1962, 0.14, 842], mats.redBrick);

  // Emerald & golden seasonal rice paddy plots bordering rural homesteads
  for (const [px, pz, pw, pd, mat] of [
    [1812, 622, 42, 62, mats.paddyGreen],
    [1812, 888, 42, 68, mats.paddyGold],
    [1992, 650, 52, 54, mats.paddyGreen],
    [2152, 558, 48, 48, mats.paddyGold],
    [2164, 848, 44, 52, mats.paddyGreen],
  ]) {
    addLocalBox(vGroup, [pw, 0.06, pd], [px, 0.03, pz], mat);
    // Narrow earthen field bund ridges (আইল)
    addLocalBox(vGroup, [pw + 0.6, 0.14, 0.45], [px, 0.07, pz - pd * 0.5], mats.mudPlinth);
    addLocalBox(vGroup, [pw + 0.6, 0.14, 0.45], [px, 0.07, pz + pd * 0.5], mats.mudPlinth);
  }

  // 5) Rural Greenery: Coconut Palms, Tropical Broadleaf Mango/Rain Trees & Roadside Bamboo/Banana Groves
  const treeSpots = [
    [1802, 720, true], [1828, 706, false], [1845, 796, true], [1882, 818, false],
    [1952, 712, true], [1968, 816, false], [2024, 696, false], [2042, 816, true],
    [2072, 712, false], [2088, 816, true], [2122, 698, true], [2146, 822, false],
    [2182, 728, true], [2188, 794, false], [1880, 594, false], [1938, 608, true],
    [1994, 546, false], [2048, 536, true], [1948, 878, false], [2004, 886, true],
    [2076, 956, false], [2138, 956, true], [1836, 948, true], [2112, 608, false],
  ];
  for (let i = 0; i < treeSpots.length; i++) {
    const [tx, tz, isPalm] = treeSpots[i];
    if (isPalm) {
      helpers.addPalm?.(dynamicG, tx, 0, tz, 7.6 + (i % 3) * 1.1, ((i % 5) - 2) * 0.15, 0.35);
    } else {
      helpers.addBroadleafTree?.(treeHost, tx, 0, tz, 1.05 + (i % 3) * 0.16, 8100 + i * 17);
    }
  }

  function applyCollisions(pos, radius = 0.34, footY = 0) {
    if (!pos || pos.x < 1795 || pos.z < 500 || pos.z > 1030) return;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (footY > c.maxY) continue;
      if (Math.abs(pos.x - c.cx) > c.hw + radius + 2.5 || Math.abs(pos.z - c.cz) > c.hd + radius + 2.5) continue;
      const dx = pos.x - c.cx;
      const dz = pos.z - c.cz;
      const cosY = Math.cos(c.rotY);
      const sinY = Math.sin(c.rotY);
      const lx = dx * cosY - dz * sinY;
      const lz = dx * sinY + dz * cosY;
      const minX = -c.hw;
      const maxX = c.hw;
      const minZ = -c.hd;
      const maxZ = c.hd;
      const clx = Math.max(minX, Math.min(maxX, lx));
      const clz = Math.max(minZ, Math.min(maxZ, lz));
      const ox = lx - clx;
      const oz = lz - clz;
      const d2 = ox * ox + oz * oz;
      if (d2 < radius * radius) {
        let px = 0;
        let pz = 0;
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          px = (ox / d) * (radius - d);
          pz = (oz / d) * (radius - d);
        } else {
          px = (maxX - Math.abs(lx)) < (maxZ - Math.abs(lz))
            ? (lx >= 0 ? maxX - lx + radius : minX - lx - radius)
            : 0;
          pz = px === 0
            ? (lz >= 0 ? maxZ - lz + radius : minZ - lz - radius)
            : 0;
        }
        const nlx = lx + px;
        const nlz = lz + pz;
        pos.x = c.cx + nlx * cosY + nlz * sinY;
        pos.z = c.cz - nlx * sinY + nlz * cosY;
      }
    }
  }

  return { applyCollisions };
}
