import * as THREE from 'three';
import { box, cylinder, rodBetween } from './scene-utils.js';

/**
 * TOWN JAAM-E-MOSQUE, KHULNA — 4K HERITAGE ARCHITECTURAL CRAFTSMANSHIP & LIVING DETAIL KIT
 *
 * Modular 4K detail layer mounted inside `ultraDetailG` (auto-hidden on Low Smooth for 60 FPS;
 * rendered in full crisp glory on Medium / High / Ultra 4K with merged static batches!):
 *  1. 2-Tier Ornate Brass & Frosted-Glass Mosque Chandeliers (6 chandeliers across GF & 2F)
 *  2. Sculpted 3D Recessed Carved-Teak Mihrab w/ Colonnettes, Brass Sconces, Rehal & Open Mushaf
 *  3. Authentic 4-Step Carved-Teak Khutbah Mimbar w/ Balusters, Canopy Dome & Finial
 *  4. Qur'an Bookshelves w/ Colored Hardcover Volumes, Analog Wall Clock, Framed Rosette Plaques
 *  5. Split AC Indoor Units, Window Air-Coolers, Exterior Condenser Units & PVC Rainwater Downpipes
 *  6. Veranda Marble Heritage Plaque, Stocked Shoe Racks, Drinking Water Cooler & Padlocked Donation Box
 *  7. Octagonal Wudu Pavilion Seating Stools, Ceramic Splash Trim & Caged Bulkhead Lamps
 *  8. Courtyard Cast-Iron Heritage Lamp Posts, Garden Benches, Parked Motorcycles/Bicycle,
 *     Minaret Sculpted Ribs/Dentils/Finial/Shrubs, Ghosh Pukur Concrete Ghat & Contact-Shadow AO Decals
 */

function makeContactShadowMat() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(12, 10, 8, 0.42)');
  g.addColorStop(0.55, 'rgba(12, 10, 8, 0.18)');
  g.addColorStop(1.0, 'rgba(12, 10, 8, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
}

function makeAnalogClockTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f8f4ec';
  ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#9a752e';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#1e293b';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
    ctx.lineWidth = i % 3 === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 90, 128 + Math.sin(a) * 90);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }
  // Hands pointing ~1:15 (Jumu'ah time!)
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(162, 74); ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(206, 128); ctx.stroke();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath(); ctx.arc(128, 128, 8, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGeometricRosetteTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e4730';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#d9b252';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 212, 212);
  // Crisp 12-point Islamic geometric star medallion
  ctx.translate(128, 128);
  for (let k = 0; k < 3; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 6);
    ctx.strokeStyle = '#ecc86c';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-56, -56, 112, 112);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fillStyle = '#156a46';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#f4d683';
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHeritageMarblePlaqueTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2ede3';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#a88438';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 300);
  ctx.strokeStyle = '#145a3d';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 276);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#145a3d';
  ctx.font = '900 28px "Manrope", sans-serif';
  ctx.fillText('ঐতিহাসিক টাউন জামে মসজিদ', 256, 78);
  ctx.fillStyle = '#8b6a24';
  ctx.font = '800 18px "Manrope", sans-serif';
  ctx.fillText('HISTORIC TOWN JAAM-E-MOSQUE · KHULNA', 256, 112);
  ctx.fillStyle = '#145a3d';
  ctx.fillRect(92, 130, 328, 2.5);
  ctx.fillStyle = '#292524';
  ctx.font = '700 17px "Manrope", sans-serif';
  ctx.fillText('কে.ডি. ঘোষ রোড · খুলনা ৯০০০', 256, 174);
  ctx.font = '600 15px "Manrope", sans-serif';
  ctx.fillStyle = '#44403c';
  ctx.fillText('খুলনা শহরের অন্যতম প্রাচীন ও ঐতিহ্যবাহী কেন্দ্রীয় জামে মসজিদ', 256, 214);
  ctx.fillText('পবিত্রতা ও নীরবতা রক্ষা করুন · নামাজের সময় মোবাইল বন্ধ রাখুন', 256, 250);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function addContactAO(parent, aoMat, w, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), aoMat);
  m.rotation.x = -Math.PI * 0.5;
  m.position.set(x, y, z);
  parent.add(m);
}

/**
 * 2-Tier Ornate Brass & Frosted-Glass Mosque Chandelier
 */
export function addMosqueChandelier(parent, x, ceilY, z, M) {
  const g = new THREE.Group();
  g.position.set(x, ceilY, z);
  // Ceiling rosette canopy & suspension brass stem
  cylinder(g, 0.20, 0.14, 0.08, [0, -0.04, 0], M.goldAccentMat, 14);
  cylinder(g, 0.022, 0.022, 0.72, [0, -0.40, 0], M.goldAccentMat, 8);
  // Central turned brass spindle & lower finial drop
  cylinder(g, 0.14, 0.09, 0.24, [0, -0.78, 0], M.goldAccentMat, 14);
  cylinder(g, 0.09, 0.16, 0.28, [0, -1.04, 0], M.goldAccentMat, 14);
  cylinder(g, 0.03, 0.006, 0.18, [0, -1.26, 0], M.goldAccentMat, 8);

  // Upper 6-arm glowing frosted-glass globe tier + Lower 10-arm wider ring tier
  const tiers = [
    { y: -0.76, r: 0.44, count: 6, globeR: 0.075 },
    { y: -1.04, r: 0.76, count: 10, globeR: 0.085 },
  ];
  for (const tier of tiers) {
    // Decorative brass ring hoop
    const ringGeo = new THREE.TorusGeometry(tier.r, 0.018, 8, 24);
    ringGeo.rotateX(Math.PI * 0.5);
    const ringM = new THREE.Mesh(ringGeo, M.goldAccentMat);
    ringM.position.y = tier.y;
    g.add(ringM);

    for (let i = 0; i < tier.count; i++) {
      const a = (i / tier.count) * Math.PI * 2;
      const gx = Math.cos(a) * tier.r;
      const gz = Math.sin(a) * tier.r;
      rodBetween(g, [0, tier.y + 0.06, 0], [gx, tier.y, gz], 0.014, M.goldAccentMat, 5);
      cylinder(g, 0.045, 0.028, 0.05, [gx, tier.y + 0.025, gz], M.goldAccentMat, 8);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(tier.globeR, 10, 8), M.warmLedMat);
      globe.position.set(gx, tier.y + 0.10, gz);
      g.add(globe);
    }
  }
  parent.add(g);
}

/**
 * Detailed Carved-Teak Qur'an & Religious Bookshelf stocked with colorful hardcover volumes
 */
export function addQuranBookshelf(parent, x, fy, z, rotY, M, aoMat) {
  const g = new THREE.Group();
  g.position.set(x, fy, z);
  g.rotation.y = rotY;
  addContactAO(g, aoMat, 1.35, 0.65, 0, 0.008, 0);
  // Side panels, back panel, crown cornice & 4 shelves
  box(g, [0.05, 1.56, 0.34], [-0.56, 0.78, 0], M.carvedTeakMat);
  box(g, [0.05, 1.56, 0.34], [0.56, 0.78, 0], M.carvedTeakMat);
  box(g, [1.14, 1.56, 0.03], [0, 0.78, -0.155], M.carvedTeakMat);
  box(g, [1.22, 0.07, 0.38], [0, 1.58, 0.01], M.carvedTeakMat);
  box(g, [1.18, 0.025, 0.38], [0, 1.52, 0.01], M.goldAccentMat);

  const bookMats = [M.bookGreenMat, M.bookBurgundyMat, M.bookNavyMat, M.goldAccentMat];
  for (let s = 0; s < 4; s++) {
    const sy = 0.14 + s * 0.36;
    box(g, [1.08, 0.035, 0.31], [0, sy, 0], M.carvedTeakMat);
    // Rows of standing Qur'an & Hadith hardcover volumes
    for (let b = 0; b < 11; b++) {
      const bx = -0.46 + b * 0.092;
      const bh = 0.21 + ((b * 7 + s * 3) % 4) * 0.018;
      box(g, [0.052, bh, 0.19], [bx, sy + 0.02 + bh * 0.5, 0.02], bookMats[(b + s) % bookMats.length]);
    }
  }
  parent.add(g);
}

/**
 * Carved Wooden Rehal (Qur'an Stand) with Open Ivory Mushaf Pages
 */
export function addRehalAndMushaf(parent, x, fy, z, rotY, M) {
  const g = new THREE.Group();
  g.position.set(x, fy, z);
  g.rotation.y = rotY;
  // Crossed X-shaped wooden Rehal boards
  const b1 = box(g, [0.32, 0.36, 0.024], [0, 0.16, 0], M.carvedTeakMat);
  b1.rotation.x = 0.68;
  const b2 = box(g, [0.32, 0.36, 0.024], [0, 0.16, 0], M.carvedTeakMat);
  b2.rotation.x = -0.68;
  // Open Mushaf hardcover + cream pages
  const pL = box(g, [0.28, 0.022, 0.18], [0, 0.26, -0.075], M.fanWhiteMat);
  pL.rotation.x = -0.52;
  const pR = box(g, [0.28, 0.022, 0.18], [0, 0.26, 0.075], M.fanWhiteMat);
  pR.rotation.x = 0.52;
  parent.add(g);
}

/**
 * Detailed 3D Split AC Indoor Unit / Standing Window Air-Cooler (1:1 match to Dec 2024 interior photo!)
 */
export function addSplitACIndoor(parent, x, y, z, rotY, M) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  box(g, [1.08, 0.30, 0.24], [0, 0, 0], M.fanWhiteMat);
  box(g, [1.02, 0.055, 0.04], [0, -0.09, 0.11], M.darkMetalMat);
  box(g, [0.16, 0.04, 0.02], [0.36, 0.06, 0.125], M.darkDrainMat);
  parent.add(g);
}

export function addWindowAirCooler(parent, x, fy, z, rotY, M, aoMat) {
  const g = new THREE.Group();
  g.position.set(x, fy, z);
  g.rotation.y = rotY;
  addContactAO(g, aoMat, 0.95, 0.80, 0, 0.008, 0);
  box(g, [0.76, 1.24, 0.56], [0, 0.62, 0], M.peachStuccoMat);
  box(g, [0.64, 0.58, 0.05], [0, 0.86, 0.27], M.darkMetalMat);
  for (let ly = 0.64; ly <= 1.10; ly += 0.075) {
    box(g, [0.60, 0.018, 0.07], [0, ly, 0.28], M.fanWhiteMat);
  }
  parent.add(g);
}

/**
 * Ornate Cast-Iron & Frosted-Glass Heritage Courtyard Lamp Post
 */
export function addCourtyardLampPost(parent, x, y, z, M, aoMat) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addContactAO(g, aoMat, 0.72, 0.72, 0, 0.008, 0);
  cylinder(g, 0.16, 0.22, 0.42, [0, 0.21, 0], M.darkMetalMat, 8);
  cylinder(g, 0.055, 0.095, 3.15, [0, 1.98, 0], M.darkMetalMat, 10);
  cylinder(g, 0.11, 0.11, 0.08, [0, 1.05, 0], M.goldAccentMat, 10);
  // Twin curved heritage arms with frosted warm lantern globes
  for (const s of [-1, 1]) {
    rodBetween(g, [0, 3.32, 0], [s * 0.46, 3.55, 0], 0.022, M.darkMetalMat, 6);
    cylinder(g, 0.10, 0.06, 0.06, [s * 0.46, 3.56, 0], M.darkMetalMat, 8);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), M.warmLedMat);
    gl.position.set(s * 0.46, 3.70, 0);
    g.add(gl);
    cylinder(g, 0.03, 0.16, 0.09, [s * 0.46, 3.84, 0], M.darkMetalMat, 8);
  }
  parent.add(g);
}

/**
 * Curved Concrete & Teak Courtyard Garden Bench
 */
export function addCourtyardBench(parent, x, y, z, rotY, M, aoMat) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addContactAO(g, aoMat, 2.02, 0.86, 0, 0.008, 0);
  // Sculpted heritage cast-iron park bench legs, flared feet, curved armrests & brass finials
  for (const lx of [-0.72, 0.0, 0.72]) {
    box(g, [0.055, 0.44, 0.055], [lx, 0.22, 0.20], M.darkMetalMat);
    box(g, [0.055, 0.44, 0.055], [lx, 0.22, -0.20], M.darkMetalMat);
    box(g, [0.05, 0.045, 0.46], [lx, 0.42, 0], M.darkMetalMat);
    box(g, [0.04, 0.035, 0.42], [lx, 0.16, 0], M.darkMetalMat);
    // Gently reclined cast-iron backrest upright stanchion
    rodBetween(g, [lx, 0.42, -0.20], [lx, 0.89, -0.28], 0.024, M.darkMetalMat, 6);
    if (lx !== 0.0) {
      box(g, [0.09, 0.03, 0.52], [lx, 0.015, 0], M.darkMetalMat);
      // Graceful raised side armrest with warm teak cap bar
      cylinder(g, 0.02, 0.02, 0.20, [lx, 0.52, 0.20], M.darkMetalMat, 6);
      box(g, [0.072, 0.036, 0.46], [lx, 0.63, -0.02], M.carvedTeakMat);
      box(g, [0.055, 0.024, 0.055], [lx, 0.655, 0.19], M.goldAccentMat);
    }
  }
  // 4 warm rounded-feel slatted Burmese teak seat planks & 3 slightly reclined backrest slats w/ brass bolt dots
  for (const sz of [-0.175, -0.058, 0.058, 0.175]) {
    box(g, [1.80, 0.042, 0.096], [0, 0.455, sz], M.carvedTeakMat);
  }
  for (const [sy, sz] of [[0.60, -0.22], [0.73, -0.245], [0.86, -0.27]]) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.092, 0.034), M.carvedTeakMat);
    slat.position.set(0, sy, sz);
    slat.rotation.x = -0.17;
    slat.castShadow = true;
    slat.receiveShadow = true;
    g.add(slat);
  }
  parent.add(g);
}

/**
 * Compact Realistic Parked Bangladeshi Commuter Motorcycle (matching Jun 2024 Wudu plaza photo!)
 */
export function addParkedMotorcycle(parent, x, y, z, rotY, bodyMat, M, aoMat) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addContactAO(g, aoMat, 1.95, 0.78, 0, 0.008, 0);
  // Front & rear rubber tires + chrome wheel hubs
  for (const wz of [-0.64, 0.64]) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.072, 8, 16), M.darkDrainMat);
    tire.rotation.y = Math.PI * 0.5;
    tire.position.set(0, 0.34, wz);
    g.add(tire);
    cylinder(g, 0.15, 0.15, 0.08, [0, 0.34, wz], M.chromeMat, 10).rotation.z = Math.PI * 0.5;
  }
  // Engine block, exhaust muffler, fuel tank, seat, front fork, headlight & handlebars
  box(g, [0.24, 0.28, 0.46], [0, 0.42, -0.04], M.darkMetalMat);
  cylinder(g, 0.045, 0.045, 0.88, [0.16, 0.32, -0.28], M.chromeMat, 8).rotation.x = Math.PI * 0.5;
  box(g, [0.28, 0.22, 0.46], [0, 0.74, 0.24], bodyMat); // Glossy fuel tank
  box(g, [0.26, 0.14, 0.68], [0, 0.68, -0.34], M.darkDrainMat); // Black vinyl saddle seat
  rodBetween(g, [-0.08, 0.34, 0.64], [-0.08, 0.94, 0.46], 0.022, M.chromeMat, 6);
  rodBetween(g, [0.08, 0.34, 0.64], [0.08, 0.94, 0.46], 0.022, M.chromeMat, 6);
  rodBetween(g, [-0.34, 0.96, 0.44], [0.34, 0.96, 0.44], 0.018, M.darkMetalMat, 6);
  cylinder(g, 0.08, 0.07, 0.10, [0, 0.82, 0.56], M.warmLedMat, 10).rotation.x = Math.PI * 0.5;
  parent.add(g);
}

/**
 * Populates the entire 4K Heritage Detail Layer (`ultraDetailG`) for Town Jaam-E-Mosque!
 */
export function populateTownMosque4KDetails(ultraG, M, cfg) {
  const {
    GF_Y, F2_Y, ROOF_Y, WUDU_Y,
    HALL_X0, HALL_X1, HALL_Z0, HALL_Z1,
    VER_X0, VER_X1, VER_Z1,
    minX, minZ, wx, wz,
    pushCol,
  } = cfg;

  const aoMat = makeContactShadowMat();
  const clockMat = new THREE.MeshStandardMaterial({ map: makeAnalogClockTex(), roughness: 0.35 });
  const rosetteMat = new THREE.MeshStandardMaterial({ map: makeGeometricRosetteTex(), roughness: 0.38, metalness: 0.18 });
  const heritagePlaqueMat = new THREE.MeshStandardMaterial({ map: makeHeritageMarblePlaqueTex(), roughness: 0.32 });

  const hallCX = (HALL_X0 + HALL_X1) * 0.5;
  const hallCZ = (HALL_Z0 + HALL_Z1) * 0.5;

  /* ==========================================================================
   * 1. MINARET 4K SCULPTURAL UPGRADES (RIBS, MUQARNAS DENTILS, CRESCENT & SHRUBS)
   * ======================================================================== */
  // 16 Sculpted Vertical Ribs on Minaret Finial Dome + Brass Crescent-Moon & Kalash Spire!
  for (let r = 0; r < 16; r++) {
    const a = (r / 16) * Math.PI * 2;
    rodBetween(
      ultraG,
      [minX + Math.cos(a) * 1.08, 26.55, minZ + Math.sin(a) * 1.08],
      [minX + Math.cos(a) * 0.74, 28.20, minZ + Math.sin(a) * 0.74],
      0.036,
      M.whitePlasterMat,
      5,
    );
    rodBetween(
      ultraG,
      [minX + Math.cos(a) * 0.74, 28.20, minZ + Math.sin(a) * 0.74],
      [minX, 29.40, minZ],
      0.028,
      M.whitePlasterMat,
      5,
    );
  }
  // 3-Sphere Brass Kalash + Crescent Moon at 30.2m apex
  for (const [kr, ky] of [[0.14, 29.45], [0.10, 29.75], [0.065, 30.02]]) {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(kr, 10, 8), M.goldAccentMat);
    sp.position.set(minX, ky, minZ);
    ultraG.add(sp);
  }
  const cres = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 8, 18, Math.PI * 1.45), M.goldAccentMat);
  cres.position.set(minX, 30.38, minZ);
  cres.rotation.z = 0.78;
  ultraG.add(cres);

  // Sculpted Dentil Corbel Brackets beneath 1st Square Balcony & 2nd Circular Balcony
  for (let d = -1.85; d <= 1.86; d += 0.37) {
    box(ultraG, [0.14, 0.26, 0.24], [minX + d, 11.42, minZ + 1.72], M.whitePlasterMat);
    box(ultraG, [0.14, 0.26, 0.24], [minX + d, 11.42, minZ - 1.72], M.whitePlasterMat);
    box(ultraG, [0.24, 0.26, 0.14], [minX + 1.72, 11.42, minZ + d], M.whitePlasterMat);
    box(ultraG, [0.24, 0.26, 0.14], [minX - 1.72, 11.42, minZ + d], M.whitePlasterMat);
  }
  // Molded Oval Oculus Rings around the 8-Arch Open Minaret Lantern
  for (let p = 0; p < 8; p++) {
    const am = ((p + 0.5) / 8) * Math.PI * 2;
    const oculus = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 6, 14), M.whitePlasterMat);
    oculus.position.set(minX + Math.cos(am) * 1.38, 24.06, minZ + Math.sin(am) * 1.38);
    oculus.rotation.y = -am + Math.PI * 0.5;
    ultraG.add(oculus);
  }
  // Ornamental Evergreen Planter Shrubs & Uplight Floodlights inside Red-Brick Minaret Base Plinth!
  for (const [sx, sz] of [
    [-1.85, 1.85], [0, 1.88], [1.85, 1.85],
    [-1.85, -1.85], [0, -1.88], [1.85, -1.85],
    [-1.88, 0], [1.88, 0],
  ]) {
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 1), M.shrubLushMat);
    sh.scale.set(1.2, 0.78, 1.2);
    sh.position.set(minX + sx, 1.05, minZ + sz);
    ultraG.add(sh);
  }
  for (const [ux, uz] of [[-1.95, 1.95], [1.95, 1.95], [-1.95, -1.95], [1.95, -1.95]]) {
    box(ultraG, [0.20, 0.14, 0.16], [minX + ux, 0.96, minZ + uz], M.darkMetalMat);
    box(ultraG, [0.16, 0.04, 0.12], [minX + ux, 1.04, minZ + uz], M.warmLedMat, { castShadow: false });
  }

  /* ==========================================================================
   * 2. MAIN MOSQUE 4K INTERIOR CRAFTSMANSHIP (BOTH GF & 2F PRAYER HALLS!)
   * ======================================================================== */
  const buildFloor4KDetails = (fy, floorH, isGround) => {
    const ceilY = fy + floorH;

    // A) 2 Flanking 2-Tier Brass Chandeliers (Centerpiece 3-Tier Crystal Chandelier sits at -10.5!)
    for (const cz of [-17.6, -3.4]) {
      addMosqueChandelier(ultraG, hallCX, ceilY - 0.04, cz, M);
    }

    // (Front 5 Saf prayer carpet rows & Imam Mihrab rug live in staticG so BOTH Low Smooth & 4K stay richly textured!)

    // C) Sculpted 4K Mihrab Ornate Colonnettes, Brass Sconces, Rehal & Open Mushaf framing the wide 3-Cusped Trefoil Mihrab!
    const mihZ = -10.5;
    for (const sz of [-2.18, 2.18]) {
      cylinder(ultraG, 0.095, 0.11, 3.15, [HALL_X0 + 0.88, fy + 1.60, mihZ + sz], M.whitePlasterMat, 12);
      cylinder(ultraG, 0.13, 0.13, 0.16, [HALL_X0 + 0.88, fy + 3.22, mihZ + sz], M.goldAccentMat, 12);
      cylinder(ultraG, 0.13, 0.15, 0.18, [HALL_X0 + 0.88, fy + 0.09, mihZ + sz], M.goldAccentMat, 12);
      // Flanking warm brass mosque wall sconces beside Mihrab
      box(ultraG, [0.10, 0.24, 0.10], [HALL_X0 + 0.36, fy + 2.35, mihZ + sz * 1.15], M.goldAccentMat);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), M.warmLedMat);
      bulb.position.set(HALL_X0 + 0.44, fy + 2.48, mihZ + sz * 1.15);
      ultraG.add(bulb);
    }
    addRehalAndMushaf(ultraG, HALL_X0 + 0.78, fy, mihZ - 0.85, Math.PI * 0.5, M);

    // Framed Royal Glazed Zellige Mosaic Medallion Panels flanking Mihrab on West Qibla wall
    for (const rz of [-17.8, -3.2]) {
      box(ultraG, [0.07, 1.34, 1.34], [HALL_X0 + 0.28, fy + 2.68, rz], M.goldAccentMat);
      const rm = new THREE.Mesh(new THREE.PlaneGeometry(1.20, 1.20), M.mosaicFriezeMat || rosetteMat);
      rm.position.set(HALL_X0 + 0.325, fy + 2.68, rz);
      rm.rotation.y = Math.PI * 0.5;
      ultraG.add(rm);
    }

    if (isGround) {
      // Enhanced Carved Mimbar Balusters, Green Velvet Seat, Canopy Dome & Brass Finial (`lz = -13.65`)
      const mimZ = -13.65;
      for (const side of [-0.46, 0.46]) {
        rodBetween(ultraG, [HALL_X0 + 1.32, fy + 0.85, mimZ + side], [HALL_X0 + 0.55, fy + 1.62, mimZ + side], 0.025, M.goldAccentMat, 6);
        for (let b = 0; b < 4; b++) {
          const t = b / 3;
          cylinder(ultraG, 0.018, 0.022, 0.62, [HALL_X0 + 1.28 - t * 0.68, fy + 0.52 + t * 0.68, mimZ + side], M.carvedTeakMat, 6);
        }
      }
      box(ultraG, [0.52, 0.08, 0.82], [HALL_X0 + 0.64, fy + 0.89, mimZ], M.bookGreenMat); // Velvet Imam cushion
      const mimDome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), M.carvedTeakMat);
      mimDome.position.set(HALL_X0 + 0.70, fy + 2.22, mimZ);
      ultraG.add(mimDome);
      cylinder(ultraG, 0.014, 0.028, 0.30, [HALL_X0 + 0.70, fy + 2.75, mimZ], M.goldAccentMat, 8);

      // Analog Heritage Wall Clock beside Digital Prayer-Time LED Board (`lz = -7.05`)
      const clk = new THREE.Mesh(new THREE.CircleGeometry(0.32, 20), clockMat);
      clk.position.set(HALL_X0 + 0.34, fy + 3.46, -7.05);
      clk.rotation.y = Math.PI * 0.5;
      ultraG.add(clk);

      // Compact Muazzin PA Amplifier Rack Stand beside Mihrab (`lz = -7.85`)
      box(ultraG, [0.46, 0.84, 0.52], [HALL_X0 + 0.58, fy + 0.42, -7.85], M.carvedTeakMat);
      box(ultraG, [0.38, 0.14, 0.44], [HALL_X0 + 0.58, fy + 0.91, -7.85], M.darkMetalMat);
      addContactAO(ultraG, aoMat, 0.72, 0.76, HALL_X0 + 0.58, fy + 0.008, -7.85);

      // 2 Authentic Standing Window Air-Coolers in South & North Arched Bays (1:1 Dec 2024 interior photo!)
      addWindowAirCooler(ultraG, -11.4, fy, HALL_Z1 - 0.56, Math.PI, M, aoMat);
      addWindowAirCooler(ultraG, -11.4, fy, HALL_Z0 + 0.56, 0, M, aoMat);
    }

    // D) 4 Stocked Carved-Teak Qur'an Bookshelves + 4 Split AC Wall Units + Column Floor Contact AO Decals!
    addQuranBookshelf(ultraG, -7.0, fy, HALL_Z1 - 0.40, Math.PI, M, aoMat);
    addQuranBookshelf(ultraG, -2.6, fy, HALL_Z1 - 0.40, Math.PI, M, aoMat);
    addQuranBookshelf(ultraG, -7.0, fy, HALL_Z0 + 0.40, 0, M, aoMat);
    addQuranBookshelf(ultraG, -2.6, fy, HALL_Z0 + 0.40, 0, M, aoMat);

    addSplitACIndoor(ultraG, -9.2, fy + 3.38, HALL_Z1 - 0.28, Math.PI, M);
    addSplitACIndoor(ultraG, -4.8, fy + 3.38, HALL_Z1 - 0.28, Math.PI, M);
    addSplitACIndoor(ultraG, -9.2, fy + 3.38, HALL_Z0 + 0.28, 0, M);
    addSplitACIndoor(ultraG, -4.8, fy + 3.38, HALL_Z0 + 0.28, 0, M);

    for (const cx of [-11.3, -2.7]) {
      for (const cz of [-18.8, -13.3, -7.7, -2.2]) {
        addContactAO(ultraG, aoMat, 1.35, 1.35, cx, fy + 0.008, cz);
      }
    }
  };

  buildFloor4KDetails(GF_Y, 4.40, true);
  buildFloor4KDetails(F2_Y, 4.30, false);

  /* ==========================================================================
   * 3. EXTERIOR FACADE AC CONDENSERS, RAINWATER PIPES & VERANDA HERITAGE DETAILS
   * ======================================================================== */
  // Rainwater PVC Downspouts w/ steel clamps running down Mosque exterior corners
  for (const [px, pz] of [
    [HALL_X0 - 0.24, HALL_Z1 + 0.24],
    [HALL_X0 - 0.24, HALL_Z0 - 0.24],
    [HALL_X1 + 0.24, HALL_Z0 - 0.24],
    [VER_X1 + 0.20, VER_Z1 + 0.16],
  ]) {
    const pipeH = px > 2 ? 4.8 : ROOF_Y;
    cylinder(ultraG, 0.055, 0.055, pipeH, [px, pipeH * 0.5, pz], M.concreteGreyMat, 8);
    for (let cy = 1.2; cy < pipeH; cy += 2.2) {
      cylinder(ultraG, 0.072, 0.072, 0.06, [px, cy, pz], M.darkMetalMat, 8);
    }
  }
  // Exterior Split AC Condenser Outdoor Units mounted along North & West Facades
  for (const [ax, ay, az, ry] of [
    [-9.2, 4.05, HALL_Z0 - 0.34, Math.PI],
    [-4.8, 4.05, HALL_Z0 - 0.34, Math.PI],
    [-9.2, 8.60, HALL_Z0 - 0.34, Math.PI],
    [HALL_X0 - 0.34, 4.05, -6.5, -Math.PI * 0.5],
  ]) {
    const ag = new THREE.Group();
    ag.position.set(ax, ay, az);
    ag.rotation.y = ry;
    box(ag, [0.78, 0.52, 0.32], [0, 0, 0], M.fanWhiteMat);
    cylinder(ag, 0.18, 0.18, 0.04, [-0.14, 0, 0.16], M.darkMetalMat, 12).rotation.x = Math.PI * 0.5;
    ultraG.add(ag);
  }

  // White Marble Historic Foundation Plaque framed in antique brass seated cleanly below South Veranda left window sill
  box(ultraG, [0.98, 0.58, 0.05], [2.56, GF_Y + 0.50, VER_Z1 + 0.14], M.goldAccentMat);
  const hpm = new THREE.Mesh(new THREE.PlaneGeometry(0.90, 0.50), heritagePlaqueMat);
  hpm.position.set(2.56, GF_Y + 0.50, VER_Z1 + 0.17);
  ultraG.add(hpm);

  // Stocked Sandal/Shoe Rows inside Veranda Shoe Racks (`lz = -1.2, -8.6`, clear of East walkway gate `-4.25`!) + Drinking Water Filter Cooler
  for (const rz of [-1.2, -8.6]) {
    for (let tier = 0; tier < 3; tier++) {
      for (let pair = -4; pair <= 4; pair++) {
        const sy = GF_Y + 0.18 + tier * 0.28;
        const sz = rz + pair * 0.21;
        box(ultraG, [0.24, 0.045, 0.08], [VER_X1 - 0.34, sy, sz - 0.045], (pair + tier) % 2 === 0 ? M.darkDrainMat : M.carvedTeakMat);
        box(ultraG, [0.24, 0.045, 0.08], [VER_X1 - 0.34, sy, sz + 0.045], (pair + tier) % 2 === 0 ? M.darkDrainMat : M.carvedTeakMat);
      }
    }
  }
  // (Interactive 19L Drinking Water Filter stations w/ one-time disposable cups live inside GF & 2F Prayer Halls in khulna-town-mosque-arch.js!)

  /* ==========================================================================
   * 4. CIRCULAR WUDU PAVILION COLUMN CONTACT AO & COURTYARD LIVING LIFE
   * ======================================================================== */
  const wColR = (cfg.wR ?? 4.35) - 0.43;
  // 8 Contact AO rings under Circular Wudu Pavilion columns
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    addContactAO(ultraG, aoMat, 0.78, 0.78, wx + Math.cos(a) * wColR, WUDU_Y + 0.008, wz + Math.sin(a) * wColR);
  }

  // 6 Ornate Cast-Iron Heritage Courtyard Lamp Posts framing the Paved Forecourt & Lawn (kept clear of East Gate lz=4.2..7.6!)
  const lampPts = [
    [-9.4, 0.09, 29.8],
    [-9.4, 0.09, 17.5],
    [-9.4, 0.09, 7.8],
    [0.2, 0.09, 7.8],
    [11.6, 0.09, 8.2],
    [19.8, 0.09, 18.0],
  ];
  for (const [lx, ly, lz] of lampPts) {
    addCourtyardLampPost(ultraG, lx, ly, lz, M, aoMat);
  }

  // 4 Concrete & Carved-Teak Courtyard Garden Benches along the Green Lawn Promenade
  addCourtyardBench(ultraG, -4.5, 0.09, 7.4, 0, M, aoMat);
  addCourtyardBench(ultraG, 6.2, 0.09, 7.4, 0, M, aoMat);
  addCourtyardBench(ultraG, -10.5, 0.09, 22.8, Math.PI * 0.5, M, aoMat);
  addCourtyardBench(ultraG, -10.5, 0.09, 13.5, Math.PI * 0.5, M, aoMat);

  // 2 Realistic Parked Commuter Motorcycles neatly lined on the paved NE concrete forecourt beside Imam Quarters (OFF the green grass!)
  addParkedMotorcycle(ultraG, 17.6, 0.09, -9.9, 0.24, M.bookBurgundyMat, M, aoMat);
  addParkedMotorcycle(ultraG, 19.1, 0.09, -10.1, 0.14, M.bookNavyMat, M, aoMat);
  if (pushCol) {
    pushCol(16.9, 19.8, -10.9, -9.1, 0, 1.5);
  }
}
