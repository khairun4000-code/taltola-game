import * as THREE from 'three';
import { box, cylinder, rodBetween } from './scene-utils.js';

/**
 * TOWN JAAM-E-MOSQUE, KHULNA — "MORE BEAUTIFUL THAN REALITY" ROYAL HERITAGE MASTERPIECE LAYER
 *
 * Elevates the real-world Town Jaam-E-Mosque into a jaw-dropping historic Bengal-Islamic monument
 * on Medium / High / Ultra 4K while staying 100% zero-cost (hidden) on Low Smooth:
 *  1. Roofline Mughal-Bengali Pointed Lotus Merlon Cresting (`কাঙ্গুরা`), 4 Corner Guldasta Turrets
 *     w/ Onion Cupolas & Golden Kalash Finials, Corbel Dentils & Exterior Pilaster Grazing Sconces
 *  2. Regal Triumphal South Gate Crown (Fluted Pilasters, Glazed Islamic Mosaic Header, Bengali-Arabic
 *     Archway Plaque, 9 Merlons, Twin Corner Guldastas & Hanging Moroccan Brass Lanterns)
 *  3. Crowned Octagonal Wudu Pavilion (8 Scalloped Arch Spandrels, Mosaic Fascia, Ribbed Marble
 *     Cupola & Crescent Finial + 8 Hanging Brass Eave Lanterns)
 *  4. Full Wall-to-Wall 10-Row Woven Emerald-Gold Saf Prayer Carpets w/ Brass Divider Strips,
 *     Coffered Gypsum Ceiling w/ Hidden Warm LED Cove Strips & Gilded Rosette Medallions,
 *     Grand 3-Tier Crystal & Brass Centerpiece Chandelier, Ornamental Geometric Star Medallions,
 *     Jewel Stained-Glass Pointed-Arch Fanlights & Tied-Back Emerald Velvet Window Drapery
 *  5. Royal Inlaid Marble Courtyard Promenade, Flowering Rose/Marigold/Bougainvillea Planter Beds,
 *     Royal Ghosh Pukur Twin-Chhatri Heritage Ghat w/ Blooming Pink & White Shapla/Lotus Water Lilies,
 *     Volumetric Golden Window Sunbeams (Day/Sunset) & Flock of 18 Animated White Mosque Pigeons!
 */

function makeOrnamentalRosetteMedallionTex(starPoints = 12) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Rich radial emerald-jade architectural medallion background (pure geometric art — zero sacred names or letters!)
  const g = ctx.createRadialGradient(256, 256, 30, 256, 256, 244);
  g.addColorStop(0.0, '#146c47');
  g.addColorStop(0.68, '#0b442c');
  g.addColorStop(1.0, '#072b1b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(256, 256, 246, 0, Math.PI * 2);
  ctx.fill();

  // Outer antique-gold concentric rings & geometric dot border
  ctx.strokeStyle = '#eac66b';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 256, 236, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#c89d3c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 214, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(256, 256);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? '#f5d884' : '#d4a843';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 225, Math.sin(a) * 225, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Symmetrical geometric star polygon + petal rosette centerpiece
  ctx.strokeStyle = '#f6dc8e';
  ctx.lineWidth = 6;
  ctx.beginPath();
  const steps = starPoints * 2;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2 - Math.PI * 0.5;
    const r = i % 2 === 0 ? 182 : 114;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(230, 190, 92, 0.14)';
  ctx.fill();
  ctx.stroke();

  for (let k = 0; k < 3; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI) / 6);
    ctx.strokeStyle = '#dfba5c';
    ctx.lineWidth = 4;
    ctx.strokeRect(-86, -86, 172, 172);
    ctx.restore();
  }
  for (let p = 0; p < 8; p++) {
    ctx.save();
    ctx.rotate((p / 8) * Math.PI * 2);
    ctx.fillStyle = '#ebd07e';
    ctx.beginPath();
    ctx.ellipse(54, 0, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fillStyle = '#fbe39a';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#0e4c34';
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoyalGateBannerTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 1024, 256);
  g.addColorStop(0.0, '#083723');
  g.addColorStop(0.5, '#115e3d');
  g.addColorStop(1.0, '#083723');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#e8c364';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 1004, 236);
  ctx.strokeStyle = '#c89b38';
  ctx.lineWidth = 4;
  ctx.strokeRect(24, 24, 976, 208);

  // Pure ornamental antique-gold geometric divider & diamond accent at top (zero sacred text!)
  ctx.fillStyle = '#e8c364';
  ctx.fillRect(280, 56, 206, 3);
  ctx.fillRect(538, 56, 206, 3);
  ctx.save();
  ctx.translate(512, 57);
  ctx.rotate(Math.PI * 0.25);
  ctx.fillStyle = '#fae199';
  ctx.fillRect(-9, -9, 18, 18);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Manrope", sans-serif';
  ctx.fillText('ঐতিহাসিক টাউন জামে মসজিদ · খুলনা', 512, 134);

  ctx.fillStyle = '#ebd07e';
  ctx.font = '800 25px "Manrope", sans-serif';
  ctx.fillText('HISTORIC TOWN JAAM-E-MOSQUE · K.D. GHOSH ROAD, KHULNA', 512, 194);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSunbeamMat() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, 'rgba(255, 236, 178, 0.24)');
  g.addColorStop(0.45, 'rgba(255, 224, 148, 0.11)');
  g.addColorStop(1.0, 'rgba(255, 215, 130, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(c);
  return new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Pointed Islamic Lotus-Bud Parapet Merlon (`কাঙ্গুরা`)
 */
function addMerlonRow(parent, p0, p1, yBase, count, rotY, whiteMat, goldMat) {
  const dx = p1[0] - p0[0];
  const dz = p1[1] - p0[1];
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const mx = p0[0] + dx * t;
    const mz = p0[1] + dz * t;
    const g = new THREE.Group();
    g.position.set(mx, yBase, mz);
    g.rotation.y = rotY;
    box(g, [0.46, 0.34, 0.18], [0, 0.17, 0], whiteMat);
    box(g, [0.32, 0.16, 0.18], [0, 0.40, 0], whiteMat);
    cylinder(g, 0.0, 0.15, 0.20, [0, 0.57, 0], whiteMat, 4);
    cylinder(g, 0.02, 0.04, 0.11, [0, 0.71, 0], goldMat, 6);
    parent.add(g);
  }
}

/**
 * Sculpted Mughal-Bengali Octagonal Corner Guldasta Turret w/ Onion Cupola & Golden Kalash Spire
 */
function addCornerGuldasta(parent, x, yBase, z, scale, M) {
  const g = new THREE.Group();
  g.position.set(x, yBase, z);
  g.scale.setScalar(scale);
  cylinder(g, 0.34, 0.38, 0.26, [0, 0.13, 0], M.emeraldTileMat, 8);
  cylinder(g, 0.27, 0.30, 1.08, [0, 0.78, 0], M.whitePlasterMat, 8);
  cylinder(g, 0.33, 0.28, 0.16, [0, 1.38, 0], M.emeraldTileMat, 8);
  cylinder(g, 0.36, 0.36, 0.08, [0, 1.49, 0], M.goldAccentMat, 12);
  // Sculpted bulbous lotus dome + golden Kalash finial
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), M.whitePlasterMat);
  dome.scale.set(1.0, 1.26, 1.0);
  dome.position.y = 1.78;
  g.add(dome);
  cylinder(g, 0.015, 0.055, 0.44, [0, 2.34, 0], M.goldAccentMat, 8);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), M.goldAccentMat);
  orb.position.y = 2.26;
  g.add(orb);
  parent.add(g);
}

/**
 * Hanging Antique-Brass & Warm Frosted-Glass Moroccan Mosque Lantern
 */
function addHangingBrassLantern(parent, x, topY, z, chainLen, M) {
  const g = new THREE.Group();
  g.position.set(x, topY, z);
  cylinder(g, 0.014, 0.014, chainLen, [0, -chainLen * 0.5, 0], M.goldAccentMat, 6);
  const ly = -chainLen;
  cylinder(g, 0.04, 0.16, 0.14, [0, ly - 0.07, 0], M.goldAccentMat, 6);
  cylinder(g, 0.14, 0.11, 0.26, [0, ly - 0.27, 0], M.warmLedMat, 6);
  cylinder(g, 0.11, 0.02, 0.12, [0, ly - 0.46, 0], M.goldAccentMat, 6);
  parent.add(g);
}

/**
 * Grand 3-Tier Ottoman/Mughal Crystal & Brass Centerpiece Mosque Chandelier
 */
function addGrandCrystalChandelier(parent, x, ceilY, z, M) {
  const g = new THREE.Group();
  g.position.set(x, ceilY, z);

  // Ornate gilded ceiling medallion dome + heavy brass suspension rod
  cylinder(g, 0.56, 0.64, 0.07, [0, -0.035, 0], M.goldAccentMat, 18);
  cylinder(g, 0.34, 0.42, 0.09, [0, -0.09, 0], M.emeraldTileMat, 16);
  cylinder(g, 0.032, 0.032, 0.85, [0, -0.48, 0], M.goldAccentMat, 10);
  cylinder(g, 0.20, 0.11, 0.34, [0, -0.92, 0], M.goldAccentMat, 14);
  cylinder(g, 0.12, 0.22, 0.32, [0, -1.24, 0], M.goldAccentMat, 14);
  cylinder(g, 0.04, 0.008, 0.28, [0, -1.56, 0], M.goldAccentMat, 10);

  const tiers = [
    { y: -0.78, r: 0.52, arms: 8, globeR: 0.072 },
    { y: -1.08, r: 0.92, arms: 12, globeR: 0.082 },
    { y: -1.36, r: 1.28, arms: 16, globeR: 0.088 },
  ];
  for (const t of tiers) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(t.r, 0.026, 8, 28), M.goldAccentMat);
    hoop.rotation.x = Math.PI * 0.5;
    hoop.position.y = t.y;
    g.add(hoop);

    for (let i = 0; i < t.arms; i++) {
      const a = (i / t.arms) * Math.PI * 2;
      const ax = Math.cos(a) * t.r;
      const az = Math.sin(a) * t.r;
      rodBetween(g, [0, t.y + 0.12, 0], [ax, t.y, az], 0.015, M.goldAccentMat, 5);
      cylinder(g, 0.05, 0.03, 0.055, [ax, t.y + 0.03, az], M.goldAccentMat, 8);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(t.globeR, 10, 8), M.warmLedMat);
      bulb.position.set(ax, t.y + 0.11, az);
      g.add(bulb);
      // Hanging crystal prism drop beneath every lamp arm!
      cylinder(g, 0.018, 0.004, 0.16, [ax, t.y - 0.10, az], M.crystalMat, 6);
    }
  }
  parent.add(g);
}

/**
 * Sculpted Organic Flowering Rose / Marigold / Jasmine Garden Bed (`ফুলের বাগান`)
 * Double-beveled cream-and-brick planter curb, dark mulch bed, varied ruffled two-tone foliage domes
 * & delicate realistic clusters of miniature blooms (zero blocky toy slabs!).
 */
function addFloweringPlanterBed(parent, x, y, z, w, d, M, flowerMats, lightLeafMat = null) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const leafHi = lightLeafMat || M.shrubLushMat;
  // Grounded red-brick plinth kick + beveled cream heritage stone coping frame + dark soil mulch
  box(g, [w + 0.06, 0.16, d + 0.06], [0, 0.08, 0], M.redBrickMat);
  box(g, [w, 0.12, d], [0, 0.21, 0], M.whitePlasterMat);
  box(g, [w + 0.06, 0.045, d + 0.06], [0, 0.285, 0], M.whitePlasterMat);
  box(g, [w - 0.18, 0.05, d - 0.18], [0, 0.28, 0], M.darkDrainMat);

  const alongX = w >= d;
  const span = Math.max(w, d) - 0.30;
  const count = Math.max(5, Math.round(span / 0.26));
  const puffGeo = new THREE.DodecahedronGeometry(0.22, 1);
  const bloomGeo = new THREE.DodecahedronGeometry(0.036, 0);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : (i / (count - 1)) - 0.5;
    const seed = Math.sin(i * 19.7 + x * 3.1 + z * 5.3) * 43758.5;
    const r0 = seed - Math.floor(seed);
    const r1 = Math.abs(Math.sin(i * 7.3 + x));
    const r2 = Math.abs(Math.cos(i * 13.1 + z * 2.1));
    const major = t * span + (r2 - 0.5) * 0.06;
    const minor = (r0 - 0.5) * (Math.min(w, d) * 0.38);
    const fx = alongX ? major : minor;
    const fz = alongX ? minor : major;
    // Continuous dense overlapping two-tone foliage cushion spilling softly toward coping lip
    const basePuff = new THREE.Mesh(puffGeo, i % 3 === 0 ? leafHi : M.shrubLushMat);
    basePuff.position.set(fx, 0.35 + r1 * 0.06, fz);
    basePuff.scale.set(1.18 + r0 * 0.34, 0.68 + r1 * 0.32, 1.15 + (1 - r0) * 0.34);
    basePuff.rotation.set(r0 * 1.6, r1 * 3.1, r2 * 0.9);
    g.add(basePuff);
    // Asymmetric side foliage skirt breaking up uniform straight row silhouette
    const sideOff = (i % 2 === 0 ? 1 : -1) * (0.14 + r2 * 0.09);
    const skirtPuff = new THREE.Mesh(puffGeo, (i + 1) % 3 === 0 ? leafHi : M.shrubLushMat);
    skirtPuff.position.set(alongX ? fx : fx + sideOff, 0.33 + r0 * 0.04, alongX ? fz + sideOff : fz);
    skirtPuff.scale.set(0.84 + r2 * 0.24, 0.52 + r0 * 0.22, 0.84 + r1 * 0.24);
    skirtPuff.rotation.set(r2 * 1.9, r0 * 2.8, r1 * 1.1);
    g.add(skirtPuff);
    // Sunlit irregular upper new-growth crest tuft
    if (r0 > 0.22) {
      const topPuff = new THREE.Mesh(puffGeo, leafHi);
      topPuff.position.set(fx + (r1 - 0.5) * 0.16, 0.45 + r2 * 0.10, fz + (r0 - 0.5) * 0.14);
      topPuff.scale.set(0.58 + r1 * 0.26, 0.54 + r0 * 0.26, 0.58 + r2 * 0.26);
      topPuff.rotation.set(r1 * 2.4, r2 * 3.0, 0);
      g.add(topPuff);
    }
    // Uneven natural micro-bloom clusters (rose, marigold, pink, delicate ivory beli) nestled organically in foliage
    if (r1 > 0.18) {
      const fm = flowerMats[(Math.floor(i / 2) + Math.round(r0 * 2)) % flowerMats.length];
      const bCount = 2 + Math.floor(r2 * 4);
      for (let b = 0; b < bCount; b++) {
        const ba = r0 * 6.28 + b * 1.45 + r2;
        const br = 0.04 + ((b * 37) % 10) * 0.015;
        const bl = new THREE.Mesh(bloomGeo, (b === 0 && r2 > 0.65) ? flowerMats[3] : fm);
        bl.position.set(fx + Math.cos(ba) * br, 0.49 + r1 * 0.09 + (b % 2) * 0.04, fz + Math.sin(ba) * br);
        bl.scale.setScalar(0.75 + ((b + i) % 3) * 0.24);
        g.add(bl);
      }
    }
  }
  parent.add(g);
}

/**
 * Ornate Terracotta & Brass Heritage Courtyard Flower Urn Pot
 */
function addHeritageFlowerUrn(parent, x, y, z, M, flowerMats, leafHi) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  cylinder(g, 0.24, 0.28, 0.12, [0, 0.06, 0], M.whitePlasterMat, 12);
  cylinder(g, 0.18, 0.22, 0.14, [0, 0.18, 0], M.redBrickMat, 12);
  cylinder(g, 0.34, 0.20, 0.44, [0, 0.46, 0], M.redBrickMat, 14);
  cylinder(g, 0.37, 0.35, 0.06, [0, 0.69, 0], M.goldAccentMat, 14);
  const domeGeo = new THREE.DodecahedronGeometry(0.24, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const m = new THREE.Mesh(domeGeo, i % 2 === 0 ? M.shrubLushMat : leafHi);
    m.position.set(Math.cos(a) * 0.13, 0.84 + (i % 2) * 0.08, Math.sin(a) * 0.13);
    m.scale.set(0.95, 0.85, 0.95);
    g.add(m);
  }
  const crown = new THREE.Mesh(domeGeo, leafHi);
  crown.position.set(0, 1.02, 0);
  crown.scale.set(0.76, 0.80, 0.76);
  g.add(crown);
  for (let b = 0; b < 7; b++) {
    const a = (b / 7) * Math.PI * 2;
    const bl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04, 0), flowerMats[b % 2 === 0 ? 0 : 1]);
    bl.position.set(Math.cos(a) * 0.22, 0.92 + (b % 3) * 0.07, Math.sin(a) * 0.22);
    g.add(bl);
  }
  parent.add(g);
}

/**
 * 4-Pillar Mughal Domed Chhatri Pavilion flanking Ghosh Pukur Heritage Ghat
 */
function addMughalGhatChhatri(parent, x, y, z, M) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  box(g, [2.15, 0.24, 2.15], [0, 0.12, 0], M.whitePlasterMat);
  for (const [px, pz] of [[-0.82, -0.82], [0.82, -0.82], [-0.82, 0.82], [0.82, 0.82]]) {
    cylinder(g, 0.11, 0.13, 2.25, [px, 1.36, pz], M.whitePlasterMat, 10);
    cylinder(g, 0.16, 0.16, 0.16, [px, 0.32, pz], M.emeraldTileMat, 10);
    cylinder(g, 0.17, 0.13, 0.18, [px, 2.46, pz], M.emeraldTileMat, 10);
  }
  // Overhanging eave chhajja + emerald frieze + white Mughal dome + golden finial
  box(g, [2.42, 0.12, 2.42], [0, 2.60, 0], M.whitePlasterMat);
  box(g, [2.06, 0.24, 2.06], [0, 2.76, 0], M.emeraldTileMat);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), M.whitePlasterMat);
  dome.position.y = 2.86;
  g.add(dome);
  cylinder(g, 0.018, 0.05, 0.48, [0, 3.96, 0], M.goldAccentMat, 8);
  addHangingBrassLantern(g, 0, 2.54, 0, 0.45, M);
  parent.add(g);
}

/**
 * Crisp organic pointed botanical leaf / petal alpha texture (`64x64`, tinted per-instance by tree species)
 */
function makeLeafPetalTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  const grad = ctx.createLinearGradient(12, 8, 52, 56);
  grad.addColorStop(0.0, '#ffffff');
  grad.addColorStop(0.55, '#ececec');
  grad.addColorStop(1.0, '#b8b8b8');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(32, 4);
  ctx.bezierCurveTo(50, 16, 52, 42, 32, 60);
  ctx.bezierCurveTo(12, 42, 14, 16, 32, 4);
  ctx.closePath();
  ctx.fill();
  // Subtle natural central midrib vein
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(32, 8);
  ctx.lineTo(32, 57);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft tufted Durba grass edge cluster alpha texture (`64x64`, zero harsh neon cutout)
 */
function makeGrassTuftTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  const blades = [
    [16, 63, 6, 30, 3, 14, 4.5],
    [22, 63, 16, 26, 13, 8, 5.0],
    [29, 63, 27, 24, 24, 4, 5.2],
    [35, 63, 37, 25, 40, 6, 5.0],
    [42, 63, 47, 28, 51, 11, 4.8],
    [48, 63, 56, 34, 61, 18, 4.2],
    [26, 63, 21, 38, 17, 24, 3.8],
    [38, 63, 43, 37, 48, 22, 3.8],
  ];
  for (const [x0, y0, cx, cy, x1, y1, w] of blades) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0.0, '#96b672');
    g.addColorStop(0.55, '#d6e6be');
    g.addColorStop(1.0, '#f4fae8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - w * 0.5, y0);
    ctx.quadraticCurveTo(cx - w * 0.25, cy, x1, y1);
    ctx.quadraticCurveTo(cx + w * 0.25, cy, x0 + w * 0.5, y0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCrossedTuftGeometry() {
  const pos = [];
  const nrm = [];
  const uv = [];
  const idx = [];
  const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
  const hw = 0.14;
  const h = 0.15;
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i];
    const ca = Math.cos(a) * hw;
    const sa = Math.sin(a) * hw;
    const tiltX = -Math.sin(a) * 0.025;
    const tiltZ = Math.cos(a) * 0.025;
    const b = i * 4;
    pos.push(
      -ca, 0, -sa,
      ca, 0, sa,
      ca + tiltX, h, sa + tiltZ,
      -ca + tiltX, h, -sa + tiltZ,
    );
    nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function buildCurvedLeafGeometry() {
  // Subtle cupped diamond-quad leaf (4 tris, crisp natural organic curve!)
  const pos = new Float32Array([
    -0.055, 0.008, -0.085,
     0.0,   0.0,   -0.085,
     0.055, 0.008, -0.085,
    -0.055, 0.012,  0.085,
     0.0,   0.002,  0.085,
     0.055, 0.012,  0.085,
  ]);
  const nrm = new Float32Array([
    0, 1, 0, 0, 1, 0, 0, 1, 0,
    0, 1, 0, 0, 1, 0, 0, 1, 0,
  ]);
  const uv = new Float32Array([
    0, 0, 0.5, 0, 1, 0,
    0, 1, 0.5, 1, 1, 1,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex([0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5]);
  return geo;
}

function buildSweptWingGeometry(sideSign) {
  // Streamlined gull-swept bird wing extending from shoulder pivot (x = 0) outward to tapered primary tip
  const s = sideSign;
  const pos = new Float32Array([
    0.0,       0.0,    0.052,  // 0: shoulder leading edge
    0.0,       0.0,   -0.056,  // 1: shoulder trailing edge
    s * 0.145, 0.026,  0.036,  // 2: wrist leading edge (gentle upward camber)
    s * 0.140, 0.014, -0.062,  // 3: wrist trailing edge
    s * 0.305, 0.004, -0.028,  // 4: tapered primary tip leading
    s * 0.285, 0.0,   -0.084,  // 5: tapered primary tip trailing
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(s > 0
    ? [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]
    : [0, 2, 1, 2, 3, 1, 2, 4, 3, 4, 5, 3]);
  geo.computeVertexNormals();
  return geo;
}

const _sharedBirdBodyPts = [
  new THREE.Vector2(0.0, -0.155),
  new THREE.Vector2(0.022, -0.105),
  new THREE.Vector2(0.048, -0.03),
  new THREE.Vector2(0.056, 0.04),
  new THREE.Vector2(0.044, 0.105),
  new THREE.Vector2(0.022, 0.145),
  new THREE.Vector2(0.0, 0.162),
];

/**
 * Slender Aerodynamic Soaring/Perched Mosque Bird (dove / pigeon / swallow — zero chunky duck shape!)
 */
function createGracefulBirdMesh(bodyGeo, wingGeoL, wingGeoR, bodyMat, wingMat, beakMat, { isFlying = true, scale = 1.0 } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.rotation.x = isFlying ? Math.PI * 0.5 : Math.PI * 0.36;
  body.position.y = isFlying ? 0 : 0.08;
  g.add(body);

  const head = new THREE.Group();
  head.position.set(0, isFlying ? 0.024 : 0.165, isFlying ? 0.152 : 0.072);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 6), bodyMat);
  skull.scale.set(0.92, 0.90, 1.12);
  head.add(skull);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.034, 4), beakMat);
  beak.rotation.x = Math.PI * 0.5;
  beak.position.set(0, -0.004, 0.042);
  head.add(beak);
  g.add(head);

  // Tapered fanned wedge tail
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.018, 0, 0,
     0.018, 0, 0,
     0.052, 0.008, -0.125,
    -0.052, 0.008, -0.125,
  ], 3));
  tailGeo.setIndex([0, 2, 1, 0, 3, 2]);
  tailGeo.computeVertexNormals();
  const tail = new THREE.Mesh(tailGeo, wingMat);
  tail.position.set(0, isFlying ? 0.004 : 0.025, isFlying ? -0.12 : -0.09);
  tail.rotation.x = isFlying ? 0.08 : -0.32;
  g.add(tail);

  let wingL = null;
  let wingR = null;
  if (isFlying) {
    wingL = new THREE.Mesh(wingGeoL, wingMat);
    wingL.position.set(-0.038, 0.016, 0.02);
    wingR = new THREE.Mesh(wingGeoR, wingMat);
    wingR.position.set(0.038, 0.016, 0.02);
    g.add(wingL, wingR);
  } else {
    // Slim tucked folded wings for quiet rooftop perched doves
    for (const s of [-1, 1]) {
      const fw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 5), wingMat);
      fw.scale.set(0.38, 0.82, 2.35);
      fw.position.set(s * 0.044, 0.082, -0.015);
      fw.rotation.x = -0.36;
      g.add(fw);
    }
  }
  g.scale.setScalar(scale);
  g.userData = { wingL, wingR, head };
  return g;
}

export function populateTownMosqueRoyalMasterpiece(ultraG, dynamicG, M, cfg) {
  const {
    GF_Y, F2_Y, ROOF_Y, WUDU_Y,
    HALL_X0, HALL_X1, HALL_Z0, HALL_Z1,
    VER_X0, VER_X1, VER_Z0, VER_Z1,
    minX, minZ, wx, wz,
  } = cfg;

  const hallW = HALL_X1 - HALL_X0; // 17.2m
  const hallD = HALL_Z1 - HALL_Z0; // 25.0m
  const hallCX = (HALL_X0 + HALL_X1) * 0.5; // -7.0
  const hallCZ = (HALL_Z0 + HALL_Z1) * 0.5; // -10.5

  const rosetteMedallionMatA = new THREE.MeshStandardMaterial({
    map: makeOrnamentalRosetteMedallionTex(12),
    emissive: 0xffe49c,
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.25,
    transparent: true,
  });
  const rosetteMedallionMatB = new THREE.MeshStandardMaterial({
    map: makeOrnamentalRosetteMedallionTex(16),
    emissive: 0xffe49c,
    emissiveIntensity: 0.18,
    roughness: 0.28,
    metalness: 0.25,
    transparent: true,
  });
  const royalGateBannerMat = new THREE.MeshStandardMaterial({
    map: makeRoyalGateBannerTex(),
    emissive: 0xffe094,
    emissiveIntensity: 0.22,
    roughness: 0.32,
    metalness: 0.16,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff9ec,
    roughness: 0.04,
    metalness: 0.15,
    clearcoat: 1.0,
    emissive: 0xffe2a4,
    emissiveIntensity: 0.45,
  });
  const velvetDrapeMat = new THREE.MeshStandardMaterial({
    color: 0x0d5c3b,
    roughness: 0.86,
    metalness: 0.04,
  });
  const shrubSunlitMat = M.shrubSunlitMat || new THREE.MeshStandardMaterial({ color: 0x3b8434, roughness: 0.80, metalness: 0.0 });
  const flowerRoseMat = new THREE.MeshStandardMaterial({ color: 0xd92654, roughness: 0.62 });
  const flowerMarigoldMat = new THREE.MeshStandardMaterial({ color: 0xea9a12, roughness: 0.62 });
  const flowerPinkMat = new THREE.MeshStandardMaterial({ color: 0xe05896, roughness: 0.58 });
  const flowerIvoryMat = new THREE.MeshStandardMaterial({ color: 0xfff8ee, roughness: 0.55 });
  const lilyPadMat = new THREE.MeshStandardMaterial({ color: 0x1e6b38, roughness: 0.52 });
  const flowerMats = [flowerRoseMat, flowerMarigoldMat, flowerPinkMat, flowerIvoryMat];

  const RM = { ...M, crystalMat };

  /* ==========================================================================
   * 1. EXTERIOR ROYAL PARAPET MERLONS (`কাঙ্গুরা`), GULDASTAS, DENTILS & SCONCES
   * ======================================================================== */
  const parapetTopY = 10.38;
  addMerlonRow(ultraG, [HALL_X0 + 0.7, HALL_Z1 + 0.18], [HALL_X1 - 0.7, HALL_Z1 + 0.18], parapetTopY, 18, 0, M.whitePlasterMat, M.goldAccentMat);
  addMerlonRow(ultraG, [HALL_X0 + 0.7, HALL_Z0 - 0.18], [HALL_X1 - 0.7, HALL_Z0 - 0.18], parapetTopY, 18, Math.PI, M.whitePlasterMat, M.goldAccentMat);
  addMerlonRow(ultraG, [HALL_X0 - 0.18, HALL_Z0 + 0.7], [HALL_X0 - 0.18, HALL_Z1 - 0.7], parapetTopY, 26, -Math.PI * 0.5, M.whitePlasterMat, M.goldAccentMat);
  addMerlonRow(ultraG, [HALL_X1 + 0.18, HALL_Z0 + 0.7], [HALL_X1 + 0.18, HALL_Z1 - 0.7], parapetTopY, 26, Math.PI * 0.5, M.whitePlasterMat, M.goldAccentMat);

  // 4 Sculpted Mughal Corner Guldasta Turrets crowning the 2-Story Mosque Roofline!
  for (const [gx, gz] of [
    [HALL_X0 - 0.18, HALL_Z1 + 0.18],
    [HALL_X1 + 0.18, HALL_Z1 + 0.18],
    [HALL_X0 - 0.18, HALL_Z0 - 0.18],
    [HALL_X1 + 0.18, HALL_Z0 - 0.18],
  ]) {
    addCornerGuldasta(ultraG, gx, parapetTopY - 0.05, gz, 1.0, RM);
  }

  // Corbel Dentil Friezes under 2F Emerald Fascia (`y=4.56m`) & Roofline Fascia (`y=9.22m`)
  for (const dy of [4.56, 9.22]) {
    for (let x = HALL_X0 + 0.35; x <= HALL_X1 - 0.35; x += 0.58) {
      box(ultraG, [0.16, 0.18, 0.26], [x, dy, HALL_Z1 + 0.18], M.whitePlasterMat);
      box(ultraG, [0.16, 0.18, 0.26], [x, dy, HALL_Z0 - 0.18], M.whitePlasterMat);
    }
    for (let z = HALL_Z0 + 0.35; z <= HALL_Z1 - 0.35; z += 0.58) {
      box(ultraG, [0.26, 0.18, 0.16], [HALL_X0 - 0.18, dy, z], M.whitePlasterMat);
      box(ultraG, [0.26, 0.18, 0.16], [HALL_X1 + 0.18, dy, z], M.whitePlasterMat);
    }
  }

  // Warm Architectural Grazing Wall-Sconces on South & North Exterior White Pilasters!
  for (let i = 0; i <= 4; i++) {
    const px = HALL_X0 + (i / 4) * hallW;
    for (const [pz, dz] of [[HALL_Z1 + 0.28, 0.06], [HALL_Z0 - 0.28, -0.06]]) {
      for (const sy of [GF_Y + 2.55, F2_Y + 2.45]) {
        box(ultraG, [0.16, 0.26, 0.12], [px, sy, pz], M.goldAccentMat);
        box(ultraG, [0.12, 0.18, 0.08], [px, sy + 0.06, pz + dz], M.warmLedMat, { castShadow: false });
      }
    }
  }

  // 1-Story Emerald Veranda Roofline Trim Cresting (`y = F2_Y + 0.56m`, sleek low parapet cornice — NO oversized 2F balcony!) + Royal Mosaic Portal Header + Corner Guldasta!
  addMerlonRow(ultraG, [VER_X0 + 0.35, VER_Z1 + 0.06], [VER_X1 - 0.45, VER_Z1 + 0.06], F2_Y + 0.54, 6, 0, M.whitePlasterMat, M.goldAccentMat);
  addMerlonRow(ultraG, [VER_X1 + 0.06, -14.3], [VER_X1 + 0.06, VER_Z1 - 0.45], F2_Y + 0.54, 15, Math.PI * 0.5, M.whitePlasterMat, M.goldAccentMat);
  addCornerGuldasta(ultraG, VER_X1 + 0.08, F2_Y + 0.52, VER_Z1 + 0.08, 0.68, RM);
  box(ultraG, [2.62, 0.58, 0.08], [4.50, GF_Y + 3.98, VER_Z1 + 0.13], M.goldAccentMat);
  const verMosaic = new THREE.Mesh(new THREE.PlaneGeometry(2.50, 0.48), M.mosaicFriezeMat);
  verMosaic.position.set(4.50, GF_Y + 3.98, VER_Z1 + 0.175);
  ultraG.add(verMosaic);

  /* ==========================================================================
   * 2. REGAL TRIUMPHAL SOUTH GATEWAY (`gateX = -13.5, gateZ = 33.5`) & FENCE FINIALS
   * ======================================================================== */
  const gateX = -13.5;
  const gateZ = 33.5;
  // Fluted white marble & emerald-tile pilaster casings wrapping South Gate piers
  for (const sx of [-2.18, 2.18]) {
    box(ultraG, [0.64, 0.55, 0.66], [gateX + sx, 0.28, gateZ], M.emeraldTileMat);
    box(ultraG, [0.60, 3.85, 0.62], [gateX + sx, 2.45, gateZ], M.whitePlasterMat);
    box(ultraG, [0.70, 0.18, 0.72], [gateX + sx, 4.38, gateZ], M.goldAccentMat);
    // Warm brass carriage lanterns flanking the main gateway on K.D. Ghosh Rd!
    box(ultraG, [0.14, 0.28, 0.14], [gateX + sx, 2.65, gateZ + 0.36], M.goldAccentMat);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), M.warmLedMat);
    gl.position.set(gateX + sx, 2.82, gateZ + 0.42);
    ultraG.add(gl);
  }
  // Monumental Gateway Entablature Crown + Glazed Calligraphic Banner + Merlons + Twin Guldastas!
  box(ultraG, [5.32, 1.08, 0.72], [gateX, 5.16, gateZ], M.whitePlasterMat);
  box(ultraG, [5.56, 0.16, 0.86], [gateX, 5.76, gateZ], M.emeraldTileMat);
  box(ultraG, [5.66, 0.08, 0.92], [gateX, 5.86, gateZ], M.goldAccentMat);
  for (const sideZ of [gateZ + 0.37, gateZ - 0.37]) {
    const gb = new THREE.Mesh(new THREE.PlaneGeometry(4.65, 0.84), royalGateBannerMat);
    gb.position.set(gateX, 5.16, sideZ);
    if (sideZ < gateZ) gb.rotation.y = Math.PI;
    ultraG.add(gb);
  }
  addMerlonRow(ultraG, [gateX - 2.1, gateZ], [gateX + 2.1, gateZ], 5.90, 7, 0, M.whitePlasterMat, M.goldAccentMat);
  addCornerGuldasta(ultraG, gateX - 2.48, 5.86, gateZ, 0.68, RM);
  addCornerGuldasta(ultraG, gateX + 2.48, 5.86, gateZ, 0.68, RM);
  addHangingBrassLantern(ultraG, gateX, 3.68, gateZ, 0.38, RM);
  // Twin ornate terracotta-and-brass welcoming floral urns flanking South Gateway piers
  addHeritageFlowerUrn(ultraG, gateX - 2.92, 0.14, gateZ + 0.58, RM, flowerMats, shrubSunlitMat);
  addHeritageFlowerUrn(ultraG, gateX + 2.75, 0.14, gateZ + 0.58, RM, flowerMats, shrubSunlitMat);

  // Gold-tipped ornamental lotus caps along South Boundary Fence concrete piers (`lx = -11.0 .. +21.3`)
  for (let fx = -11.0; fx <= 21.35; fx += 3.23) {
    box(ultraG, [0.36, 0.08, 0.40], [fx, 1.99, gateZ], M.whitePlasterMat);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), M.goldAccentMat);
    cap.position.set(fx, 2.12, gateZ);
    ultraG.add(cap);
  }

  /* ==========================================================================
   * 3. CROWNED CIRCULAR RADIAL-SPOKE WUDU PAVILION (parameterized to shifted wx, wz, wR!)
   * ======================================================================== */
  const wR = cfg.wR ?? 4.35;
  const wColR = wR - 0.43;
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const a1 = ((k + 1) / 8) * Math.PI * 2 + Math.PI / 8;
    const x0 = wx + Math.cos(a0) * wColR;
    const z0 = wz + Math.sin(a0) * wColR;
    const x1 = wx + Math.cos(a1) * wColR;
    const z1 = wz + Math.sin(a1) * wColR;
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;
    const span = Math.hypot(x1 - x0, z1 - z0);
    const ang = Math.atan2(x1 - x0, z1 - z0) + Math.PI * 0.5;

    // Ornate Emerald-and-Gold Arch Valance between each pair of Wudu columns + Hanging Brass Lantern!
    const ag = new THREE.Group();
    ag.position.set(mx, WUDU_Y + 2.56, mz);
    ag.rotation.y = ang;
    box(ag, [span - 0.22, 0.28, 0.14], [0, 0.08, 0], M.emeraldTileMat);
    box(ag, [span - 0.20, 0.05, 0.17], [0, -0.07, 0], M.goldAccentMat);
    ultraG.add(ag);
    addHangingBrassLantern(ultraG, mx, WUDU_Y + 2.48, mz, 0.28, RM);
  }
  // Smooth Circular Royal Fascia Ring + White Marble Cupola Crown + Golden Kalash & Crescent Finial atop Circular Wudu Pavilion!
  const wRoofTop = WUDU_Y + 3.28;
  cylinder(ultraG, wR + 0.68, wR + 0.68, 0.34, [wx, WUDU_Y + 3.08, wz], M.emeraldTileMat, 24);
  cylinder(ultraG, wR + 0.76, wR + 0.76, 0.07, [wx, WUDU_Y + 3.26, wz], M.goldAccentMat, 24);
  cylinder(ultraG, 1.46, 1.62, 0.34, [wx, wRoofTop + 0.17, wz], M.emeraldTileMat, 16);
  cylinder(ultraG, 1.54, 1.54, 0.08, [wx, wRoofTop + 0.36, wz], M.goldAccentMat, 16);
  const wuduCupola = new THREE.Mesh(
    new THREE.SphereGeometry(1.36, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    M.whitePlasterMat,
  );
  wuduCupola.position.set(wx, wRoofTop + 0.36, wz);
  ultraG.add(wuduCupola);
  cylinder(ultraG, 0.02, 0.055, 0.68, [wx, wRoofTop + 1.98, wz], M.goldAccentMat, 8);
  const wCres = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 8, 16, Math.PI * 1.45), M.goldAccentMat);
  wCres.position.set(wx, wRoofTop + 2.38, wz);
  wCres.rotation.z = 0.78;
  ultraG.add(wCres);

  /* ==========================================================================
   * 4. INTERIOR PRAYER HALL ROYAL UPGRADE (BOTH GF & 2F!)
   * ======================================================================== */
  const buildRoyalInteriorFloor = (fy, floorH, isGround) => {
    const ceilY = fy + floorH;

    // A) 2 Additional Saf Prayer Carpet Rows (`row = 5..6` -> 7 front Saf rows total + gleaming Terrazzo Mosaic foreground!)
    // plus subtle antique-brass inlaid Saf divider border strips between every row!
    for (let row = 0; row < 7; row++) {
      const rx = HALL_X0 + 1.45 + row * 1.32;
      if (row >= 5) {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(21.8, 1.24), M.safCarpetMat);
        strip.rotation.x = -Math.PI * 0.5;
        strip.rotation.z = Math.PI * 0.5;
        strip.position.set(rx, fy + 0.014, hallCZ);
        ultraG.add(strip);
      }
      // Gleaming inlaid brass Saf-alignment ribbon between prayer carpet rows
      box(ultraG, [0.045, 0.008, 21.85], [rx + 0.64, fy + 0.013, hallCZ], M.goldAccentMat, { castShadow: false });
    }

    // B) Sculpted Coffered Gypsum Ceiling Beams + Hidden Warm Golden Cove LED Strips!
    const beamXs = [-11.3, -2.7];
    const beamZs = [-18.8, -13.3, -7.7, -2.2];
    for (const bx of beamXs) {
      box(ultraG, [0.38, 0.20, hallD - 0.6], [bx, ceilY - 0.10, hallCZ], M.whitePlasterMat);
      box(ultraG, [0.44, 0.035, hallD - 0.7], [bx, ceilY - 0.19, hallCZ], M.goldAccentMat);
    }
    for (const bz of beamZs) {
      box(ultraG, [hallW - 0.6, 0.18, 0.34], [hallCX, ceilY - 0.09, bz], M.whitePlasterMat);
      box(ultraG, [hallW - 0.7, 0.03, 0.40], [hallCX, ceilY - 0.175, bz], M.goldAccentMat);
    }
    // Perimeter Crown Cornice + Warm Hidden Perimeter Cove Glow around entire Prayer Hall Ceiling!
    box(ultraG, [hallW - 0.3, 0.14, 0.18], [hallCX, ceilY - 0.08, HALL_Z1 - 0.22], M.goldAccentMat);
    box(ultraG, [hallW - 0.3, 0.14, 0.18], [hallCX, ceilY - 0.08, HALL_Z0 + 0.22], M.goldAccentMat);
    box(ultraG, [0.18, 0.14, hallD - 0.3], [HALL_X0 + 0.22, ceilY - 0.08, hallCZ], M.goldAccentMat);
    const inRM = { ...RM, warmLedMat: M.interiorLedMat || M.warmLedMat };
    box(ultraG, [hallW - 1.2, 0.04, 0.06], [hallCX, ceilY - 0.16, HALL_Z1 - 0.32], inRM.warmLedMat, { castShadow: false });
    box(ultraG, [hallW - 1.2, 0.04, 0.06], [hallCX, ceilY - 0.16, HALL_Z0 + 0.32], inRM.warmLedMat, { castShadow: false });
    box(ultraG, [0.06, 0.04, hallD - 1.2], [HALL_X0 + 0.32, ceilY - 0.16, hallCZ], inRM.warmLedMat, { castShadow: false });

    // Subtle extra warm brass accent bead at mid-column plinth transition (core emerald/gold plinths live in staticG for Low & 4K!)
    for (const cx of beamXs) {
      for (const cz of beamZs) {
        cylinder(ultraG, 0.292, 0.292, 0.032, [cx, fy + 0.36, cz], M.goldAccentMat, 18);
      }
    }

    // C) Grand 3-Tier Crystal & Brass Centerpiece Chandelier in the Central Nave (linked to interior light switch!)
    addGrandCrystalChandelier(ultraG, hallCX, ceilY - 0.02, -10.5, inRM);

    // D) Monumental Royal Mihrab Glazed Mosaic Crown above 3-Cusped Trefoil Portal + Symmetrical Ornamental Star Medallions!
    const mihZ = -10.5;
    box(ultraG, [0.16, 0.44, 4.72], [HALL_X0 + 0.78, fy + 4.10, mihZ], M.goldAccentMat);
    const mihCrown = new THREE.Mesh(new THREE.PlaneGeometry(4.56, 0.34), M.mosaicFriezeMat);
    mihCrown.position.set(HALL_X0 + 0.87, fy + 4.10, mihZ);
    mihCrown.rotation.y = Math.PI * 0.5;
    ultraG.add(mihCrown);

    // Twin Circular Ornamental Geometric Star Medallions (purely decorative geometry — zero sacred names!)
    const medSpecs = [
      [-5.15, rosetteMedallionMatA],
      [-15.55, rosetteMedallionMatB],
    ];
    for (const [mz, mMat] of medSpecs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.038, 8, 24), M.goldAccentMat);
      ring.position.set(HALL_X0 + 0.33, fy + 3.05, mz);
      ring.rotation.y = Math.PI * 0.5;
      ultraG.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.52, 24), mMat);
      disc.position.set(HALL_X0 + 0.345, fy + 3.05, mz);
      disc.rotation.y = Math.PI * 0.5;
      ultraG.add(disc);
    }

    // E) Exact Pointed-Arch Jewel Stained-Glass Fanlights + Tied-Back Emerald Velvet Curtains on Window Bays!
    const bayW = hallW / 4; // 4.30m
    const sgHalfW = 1.66;
    const sgRise = (floorH - 0.68) * (0.86 - 0.48) - 0.03;
    const sgShape = new THREE.Shape();
    sgShape.moveTo(-sgHalfW, 0);
    sgShape.quadraticCurveTo(-sgHalfW * 0.86, sgRise * 0.62, 0, sgRise);
    sgShape.quadraticCurveTo(sgHalfW * 0.86, sgRise * 0.62, sgHalfW, 0);
    sgShape.closePath();
    const sgGeo = new THREE.ShapeGeometry(sgShape, 14);
    const sgPos = sgGeo.attributes.position;
    const sgUv = sgGeo.attributes.uv;
    for (let vi = 0; vi < sgPos.count; vi++) {
      sgUv.setXY(vi, (sgPos.getX(vi) / (sgHalfW * 2)) + 0.5, sgPos.getY(vi) / Math.max(0.5, sgRise));
    }
    sgUv.needsUpdate = true;

    const springAbsY = fy + 0.68 + (floorH - 0.68) * 0.48;
    for (let bi = 0; bi < 4; bi++) {
      const bx = HALL_X0 + (bi + 0.5) * bayW;
      for (const [wzSide, inDir] of [[HALL_Z1 - 0.06, -1], [HALL_Z0 + 0.06, 1]]) {
        // Luminous Stained-Glass Pointed-Arch Tympanum Fanlight (visible inside & outside!)
        const sg = new THREE.Mesh(sgGeo.clone(), M.stainedGlassMat);
        sg.position.set(bx, springAbsY + 0.02, wzSide);
        ultraG.add(sg);

        // Tied-Back Emerald Velvet Mosque Window Drapery Panels + Golden Tassel Tie-Backs flanking each arch
        for (const side of [-1.56, 1.56]) {
          cylinder(ultraG, 0.10, 0.15, 1.74, [bx + side, fy + 1.57, wzSide + inDir * 0.14], velvetDrapeMat, 8);
          cylinder(ultraG, 0.14, 0.14, 0.055, [bx + side, fy + 1.38, wzSide + inDir * 0.14], M.goldAccentMat, 10);
        }
      }
    }

    void isGround;
  };

  buildRoyalInteriorFloor(GF_Y, 4.40, true);
  buildRoyalInteriorFloor(F2_Y, 4.30, false);

  /* ==========================================================================
   * 5. ROYAL INLAID MARBLE COURTYARD PROMENADE & FLOWERING ROSE/MARIGOLD GARDENS
   * ======================================================================== */
  // Ceremonial Inlaid Marble Promenade from South Gate (`lx=-13.5, lz=33.2`) -> Forecourt -> Veranda & Wudu!
  const makeTiledInlayPlane = (w, d, tileMeters = 2.6) => {
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * (w / tileMeters), uv.getY(i) * (d / tileMeters));
    }
    uv.needsUpdate = true;
    return geo;
  };
  const promWest = new THREE.Mesh(makeTiledInlayPlane(4.6, 25.8, 2.3), M.royalInlayMat);
  promWest.rotation.x = -Math.PI * 0.5;
  promWest.position.set(-13.5, 0.099, 20.32);
  ultraG.add(promWest);

  const promMain = new THREE.Mesh(makeTiledInlayPlane(34.8, 3.8, 2.6), M.royalInlayMat);
  promMain.rotation.x = -Math.PI * 0.5;
  promMain.position.set(3.6, 0.099, 5.75);
  ultraG.add(promMain);

  // Antique-gold/terracotta stone border trim framing the ceremonial avenue flowing straight to the East Side Gate!
  box(ultraG, [34.8, 0.015, 0.11], [3.6, 0.098, 7.66], M.goldAccentMat, { castShadow: false });
  box(ultraG, [34.8, 0.015, 0.11], [3.6, 0.098, 3.84], M.goldAccentMat, { castShadow: false });

  // Sculpted Organic Flowering Rose, Marigold & Jasmine Planter Beds along Courtyard Lawn!
  addFloweringPlanterBed(ultraG, -7.2, 0.08, 8.95, 3.8, 0.88, RM, flowerMats, shrubSunlitMat);
  addFloweringPlanterBed(ultraG, -1.6, 0.08, 8.95, 4.2, 0.88, RM, flowerMats, shrubSunlitMat);
  addFloweringPlanterBed(ultraG, 9.2, 0.08, 8.95, 3.8, 0.88, RM, flowerMats, shrubSunlitMat);
  addFloweringPlanterBed(ultraG, -9.25, 0.08, 26.8, 0.88, 4.2, RM, flowerMats, shrubSunlitMat);
  addFloweringPlanterBed(ultraG, -9.25, 0.08, 18.2, 0.88, 4.2, RM, flowerMats, shrubSunlitMat);
  // Gentle curved sandstone stepping-stone trail inviting players from the walk toward the Kamranga fruit tree
  for (const [sx, sz, sr] of [[-8.6, 13.8, 0.34], [-7.9, 13.4, 0.32], [-7.35, 13.0, 0.31], [-5.9, 12.1, 0.31], [-5.3, 11.4, 0.32], [-4.8, 10.6, 0.33], [-4.4, 9.8, 0.34]]) {
    cylinder(ultraG, sr, sr + 0.03, 0.04, [sx, 0.075, sz], M.whitePlasterMat, 10);
  }
  // Open natural Durba grass courtyard lawn preserved authentically (zero fictional central platform or walkway fountain!)
  // Delicate natural blossoms nestled atop Minaret base evergreen planter
  for (let b = 0; b < 18; b++) {
    const a = (b / 18) * Math.PI * 2;
    const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.052, 0), flowerMats[b % flowerMats.length]);
    fl.position.set(minX + Math.cos(a) * 1.92, 1.27, minZ + Math.sin(a) * 1.92);
    ultraG.add(fl);
  }

  // Deterministic pseudo-random generator for organic fallen leaves & natural lawn edge grass tufts
  let natSeed = 407221;
  const nRand = () => {
    natSeed = (natSeed * 1664525 + 1013904223) >>> 0;
    return natSeed / 4294967296;
  };
  const leafTex = makeLeafPetalTex();
  const leafGeo = buildCurvedLeafGeometry();
  const fallenLeafMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: leafTex,
    alphaTest: 0.42,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const leafClusters = [
    // [cx, cz, rMin, rMax, count, scaleMin, scaleMax, hexPalette[]]
    [18.4, 23.2, 0.85, 5.2, 78, 0.72, 1.38, [0xd9381e, 0xe84a27, 0xc72b19, 0xf26422, 0x4c7a34]], // SE Krishnachura crimson petals
    [26.6, -4.5, 0.40, 3.8, 32, 0.68, 1.28, [0xd9381e, 0xe84a27, 0xf26422, 0xb88628]],           // East Lane Krishnachura petals
    [17.6, 16.0, 0.85, 4.9, 62, 0.55, 1.18, [0xf6efd8, 0xebe0bf, 0x5c7f3b, 0x9c8b44, 0x7b6a38]], // Bakul ivory blossoms & olive leaves
    [13.8, -8.5, 0.88, 4.6, 54, 0.85, 1.55, [0x4c7c32, 0x7e8f36, 0xb38a34, 0x8f622c]],           // Mango fallen leaves beside Wudu plaza
    [10.2, 6.2,  0.40, 4.8, 28, 0.62, 1.15, [0xd9381e, 0xb88c38, 0x6c8a3c, 0xf2ead2]],           // Light windblown leaves skirting front walk
    [-6.6, 12.6, 0.78, 4.1, 48, 0.70, 1.28, [0x5d9438, 0x93a83a, 0xc8a43e, 0x47732c]],           // Kamranga courtyard fruit tree leaves
    [-20.8, 12.2, 0.88, 4.6, 38, 0.65, 1.18, [0x6e8c3a, 0xa8923e, 0x8c7338, 0x506e2e]],          // West Rain-Tree golden-olive leaflets
    [27.2, -12.2, 0.15, 1.55, 16, 0.65, 1.15, [0xde4b5a, 0xeb6572, 0xb83644]],                   // Fallen coral Bougainvillea bracts
    [27.2, -1.5, 0.15, 1.65, 22, 0.65, 1.18, [0xc92a6d, 0xdb3d7e, 0x9e2155]],                    // Fallen Bougainvillea bracts (East Lane N)
    [27.2, 11.5, 0.15, 1.65, 22, 0.65, 1.18, [0xc92a6d, 0xdb3d7e, 0x9e2155]],                    // Fallen Bougainvillea bracts (East Lane S)
    [27.2, 19.6, 0.15, 1.55, 16, 0.65, 1.15, [0xde4b5a, 0xeb6572, 0xb83644]],                    // Fallen coral Bougainvillea bracts S
    [13.5, 9.6,  0.30, 3.8,  26, 0.58, 1.12, [0xf6efd8, 0x6f9440, 0xcab254, 0xd9381e]],           // Soft windblown leaves & Bakul blooms along NE lawn border
  ];
  const leafItems = [];
  for (const [cx, cz, rMin, rMax, cnt, sMin, sMax, pal] of leafClusters) {
    for (let i = 0; i < cnt; i++) {
      const ang = nRand() * Math.PI * 2;
      const rad = rMin + Math.sqrt(nRand()) * (rMax - rMin);
      const lx = cx + Math.cos(ang) * rad;
      const lz = cz + Math.sin(ang) * rad;
      // Skip inside raised circular Wudu Khana plinth, Imam Quarters, East storm drain channel, or brick boundary walls
      if (Math.hypot(lx - wx, lz - wz) < (cfg.wR ?? 4.35) + 0.35) continue;
      if (lx > 11.9 && lz < -11.1) continue;
      if (lx > 20.9 && lx < 22.45) continue;
      if (lx > 27.85 || lx < -24.9 || lz > 33.1 || lz < -25.8) continue;
      const onLawn = lx >= -9.45 && lx <= 20.95 && lz >= 8.75 && lz <= 33.1;
      const onLane = lx >= 22.45;
      const ly = onLawn ? 0.068 : (onLane ? 0.067 : 0.105);
      const sc = sMin + nRand() * (sMax - sMin);
      leafItems.push({ lx, ly, lz, sc, yaw: nRand() * Math.PI * 2, tx: (nRand() - 0.5) * 0.12, tz: (nRand() - 0.5) * 0.12, hex: pal[Math.floor(nRand() * pal.length)] });
    }
  }
  if (leafItems.length > 0) {
    const fallenInst = new THREE.InstancedMesh(leafGeo, fallenLeafMat, leafItems.length);
    const dObj = new THREE.Object3D();
    const dCol = new THREE.Color();
    for (let i = 0; i < leafItems.length; i++) {
      const it = leafItems[i];
      dObj.position.set(it.lx, it.ly, it.lz);
      dObj.rotation.set(it.tx, it.yaw, it.tz);
      dObj.scale.set(it.sc, 1, it.sc * (0.9 + (i % 4) * 0.12));
      dObj.updateMatrix();
      fallenInst.setMatrixAt(i, dObj.matrix);
      dCol.setHex(it.hex);
      fallenInst.setColorAt(i, dCol);
    }
    fallenInst.instanceMatrix.needsUpdate = true;
    if (fallenInst.instanceColor) fallenInst.instanceColor.needsUpdate = true;
    fallenInst.castShadow = false;
    fallenInst.receiveShadow = false;
    fallenInst.frustumCulled = true;
    fallenInst.boundingSphere = new THREE.Sphere(new THREE.Vector3(2, 0.2, 6), 36);
    ultraG.add(fallenInst);
  }

  // Soft natural Durba grass edge tufts softening brick tree-rings, lawn curb seams & compound wall bases (1 draw call!)
  const grassTuftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: makeGrassTuftTex(),
    alphaTest: 0.36,
    roughness: 0.90,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const tuftPts = [];
  for (const [tx, tz, tr, tc] of [[-6.6, 12.6, 0.84, 14], [17.6, 16.0, 0.92, 16], [18.4, 23.2, 0.94, 16]]) {
    for (let k = 0; k < tc; k++) {
      const a = (k / tc) * Math.PI * 2 + (nRand() - 0.5) * 0.22;
      tuftPts.push([tx + Math.cos(a) * (tr + nRand() * 0.16), 0.056, tz + Math.sin(a) * (tr + nRand() * 0.16), 0.78 + nRand() * 0.45]);
    }
  }
  for (let gx = -9.1; gx <= 20.6; gx += 0.68) {
    if (nRand() < 0.72) tuftPts.push([gx + (nRand() - 0.5) * 0.2, 0.056, 8.80 + nRand() * 0.18, 0.65 + nRand() * 0.38]);
    if (nRand() < 0.62) tuftPts.push([gx + (nRand() - 0.5) * 0.2, 0.056, 33.12 - nRand() * 0.22, 0.72 + nRand() * 0.44]);
  }
  for (let gz = 9.2; gz <= 32.8; gz += 0.72) {
    if (nRand() < 0.70) tuftPts.push([-9.38 + nRand() * 0.18, 0.056, gz + (nRand() - 0.5) * 0.2, 0.65 + nRand() * 0.38]);
    if (nRand() < 0.74) tuftPts.push([20.96 - nRand() * 0.24, 0.056, gz + (nRand() - 0.5) * 0.2, 0.76 + nRand() * 0.46]);
  }
  for (const [sx, sz] of [[-8.6, 13.8], [-7.9, 13.4], [-7.35, 13.0], [-5.9, 12.1], [-5.3, 11.4], [-4.8, 10.6], [-4.4, 9.8]]) {
    for (let k = 0; k < 3; k++) {
      const a = nRand() * Math.PI * 2;
      tuftPts.push([sx + Math.cos(a) * 0.39, 0.056, sz + Math.sin(a) * 0.39, 0.48 + nRand() * 0.28]);
    }
  }
  for (let i = 0; i < 64; i++) {
    const lx = -8.6 + nRand() * 28.8;
    const lz = 9.5 + nRand() * 22.8;
    tuftPts.push([lx, 0.056, lz, 0.48 + nRand() * 0.34]);
  }
  const grassPalette = [0x82b454, 0x94c260, 0x74a448, 0xa2cc6c, 0x8aba58];
  if (tuftPts.length > 0) {
    const tuftInst = new THREE.InstancedMesh(buildCrossedTuftGeometry(), grassTuftMat, tuftPts.length);
    const tObj = new THREE.Object3D();
    const tCol = new THREE.Color();
    for (let i = 0; i < tuftPts.length; i++) {
      const [gx, gy, gz, sc] = tuftPts[i];
      tObj.position.set(gx, gy, gz);
      tObj.rotation.set(0, nRand() * Math.PI * 2, 0);
      tObj.scale.set(sc * (0.9 + nRand() * 0.3), sc, sc * (0.9 + nRand() * 0.3));
      tObj.updateMatrix();
      tuftInst.setMatrixAt(i, tObj.matrix);
      tCol.setHex(grassPalette[Math.floor(nRand() * grassPalette.length)]);
      tuftInst.setColorAt(i, tCol);
    }
    tuftInst.instanceMatrix.needsUpdate = true;
    if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
    tuftInst.castShadow = false;
    tuftInst.receiveShadow = false;
    tuftInst.frustumCulled = true;
    tuftInst.boundingSphere = new THREE.Sphere(new THREE.Vector3(6, 0.3, 21), 22);
    ultraG.add(tuftInst);
  }

  /* ==========================================================================
   * 6. 2026 WEST HERITAGE GARDEN PROMENADE (NO POND — AUTHENTIC 2026 KHULNA!)
   * ======================================================================== */
  // Clean paved brick-and-stone garden walkway with flowering beds & lamp posts outside the expanded West compound wall (`-25.2`)
  box(ultraG, [3.2, 0.10, 44.0], [-27.4, 0.04, 2.0], M.terracottaSidewalkMat, { castShadow: false });
  addFloweringPlanterBed(ultraG, -29.8, 0.04, -6.0, 1.3, 5.0, RM, flowerMats, shrubSunlitMat);
  addFloweringPlanterBed(ultraG, -29.8, 0.04, 10.0, 1.3, 5.0, RM, flowerMats, shrubSunlitMat);
  for (const lz of [-14.0, 2.0, 18.0]) {
    cylinder(ultraG, 0.05, 0.09, 2.85, [-29.2, 1.45, lz], M.darkMetalMat, 8);
    const wl = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), M.warmLedMat);
    wl.position.set(-29.2, 2.94, lz);
    ultraG.add(wl);
  }

  /* ==========================================================================
   * 7. DYNAMIC ATMOSPHERE: VOLUMETRIC GOLDEN SUNBEAMS & 18 WHITE MOSQUE PIGEONS
   * ======================================================================== */
  const sunbeamMat = makeSunbeamMat();
  const sunbeamGroup = new THREE.Group();
  sunbeamGroup.name = 'TownMosque_VolumetricSunbeams';
  const bayW = hallW / 4;
  for (const fy of [GF_Y, F2_Y]) {
    for (let bi = 0; bi < 4; bi++) {
      const bx = HALL_X0 + (bi + 0.5) * bayW;
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 4.35), sunbeamMat);
      beam.position.set(bx - 0.35, fy + 1.85, HALL_Z1 - 1.55);
      beam.rotation.x = -0.62;
      beam.rotation.y = 0.18;
      sunbeamGroup.add(beam);
    }
  }
  dynamicG.add(sunbeamGroup);

  // Peaceful Natural Sky Birds (`মসজিদের আকাশে উড়ন্ত কবুতর ও পাখি`) + Gently Drifting Falling Tree Leaves (zero ground ducks!)
  const pigeonGroup = new THREE.Group();
  pigeonGroup.name = 'TownMosque_WhitePigeons';
  const doveWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.68, metalness: 0.0 });
  const doveWingMat = new THREE.MeshStandardMaterial({ color: 0xbac6d4, roughness: 0.70, metalness: 0.0, side: THREE.DoubleSide });
  const swallowBodyMat = new THREE.MeshStandardMaterial({ color: 0x3a434d, roughness: 0.66, metalness: 0.0 });
  const swallowWingMat = new THREE.MeshStandardMaterial({ color: 0x262d35, roughness: 0.68, metalness: 0.0, side: THREE.DoubleSide });
  const birdBeakMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.55, metalness: 0.0 });

  const birdBodyGeo = new THREE.LatheGeometry(_sharedBirdBodyPts, 8);
  const wingGeoL = buildSweptWingGeometry(-1);
  const wingGeoR = buildSweptWingGeometry(1);

  // 4 quiet slender doves perched naturally high up along the Circular Wudu roof rim & Main Mosque South parapet
  const perchedBirds = [];
  const perchSpots = [
    [wx - 2.1, WUDU_Y + 3.52, wz + 4.35, 2.4],
    [wx + 1.4, WUDU_Y + 3.52, wz + 4.65, -2.1],
    [-4.2, ROOF_Y + 0.88, HALL_Z1 + 0.20, 0.2],
    [-9.8, ROOF_Y + 0.88, HALL_Z1 + 0.20, -0.35],
  ];
  for (let i = 0; i < perchSpots.length; i++) {
    const [px, py, pz, ry] = perchSpots[i];
    const mesh = createGracefulBirdMesh(birdBodyGeo, wingGeoL, wingGeoR, doveWhiteMat, doveWingMat, birdBeakMat, { isFlying: false, scale: 0.92 });
    mesh.position.set(px, py, pz);
    mesh.rotation.y = ry;
    pigeonGroup.add(mesh);
    perchedBirds.push({ mesh, baseYaw: ry, phase: i * 1.9 });
  }

  // 12 streamlined swept-wing birds soaring freely high above the 30m Minaret, Wudu Khana sky & tree canopies
  const skyBirds = [];
  const orbitSpecs = [
    // 6 white doves orbiting wide & serene around the 30m Minaret
    ...Array.from({ length: 6 }, (_, i) => ({
      cx: minX + 1.5, cz: minZ - 1.5,
      rx: 5.4 + (i % 3) * 1.9, rz: 4.8 + ((i + 1) % 3) * 1.6,
      y: 12.2 + i * 1.65, speed: 0.36 + (i % 2) * 0.09,
      phase: (i / 6) * Math.PI * 2 + 0.4, scale: 1.05, isDark: false, flapRate: 9.2 + i * 0.5,
    })),
    // 6 gliding doves & slender dark swallows framing the wide sunlit courtyard & East Gate sky
    { cx: 14.5, cz: 3.5, rx: 6.2, rz: 4.6, y: 7.4, speed: 0.34, phase: 0.55, scale: 1.12, isDark: false, flapRate: 8.8 },
    { cx: 15.8, cz: 2.2, rx: 7.0, rz: 5.2, y: 8.3, speed: 0.36, phase: 0.88, scale: 1.04, isDark: false, flapRate: 9.4 },
    { cx: 13.0, cz: 4.5, rx: 8.4, rz: 6.0, y: 9.1, speed: 0.42, phase: 1.25, scale: 0.92, isDark: true, flapRate: 11.6 },
    { cx: 16.5, cz: 5.0, rx: 9.2, rz: 6.4, y: 8.7, speed: -0.38, phase: 2.10, scale: 0.88, isDark: true, flapRate: 12.2 },
    { cx: 4.0, cz: 9.5, rx: 11.0, rz: 7.8, y: 11.4, speed: 0.31, phase: 3.60, scale: 1.08, isDark: false, flapRate: 8.5 },
    { cx: 6.5, cz: 11.0, rx: 12.4, rz: 8.5, y: 12.8, speed: -0.35, phase: 4.95, scale: 0.90, isDark: true, flapRate: 11.8 },
  ];
  for (const spec of orbitSpecs) {
    const mesh = createGracefulBirdMesh(
      birdBodyGeo, wingGeoL, wingGeoR,
      spec.isDark ? swallowBodyMat : doveWhiteMat,
      spec.isDark ? swallowWingMat : doveWingMat,
      birdBeakMat,
      { isFlying: true, scale: spec.scale },
    );
    pigeonGroup.add(mesh);
    skyBirds.push({ mesh, ...spec });
  }

  // 48 sunlit tropical leaves & crimson Krishnachura petals drifting slowly downward in the courtyard breeze (1 draw call!)
  const driftOrigins = [
    [17.6, 16.0, 5.8, 3.6, [0x7c9c44, 0xcab86e, 0xf6efd8]],
    [18.4, 23.2, 5.9, 3.8, [0xd9381e, 0xe84a27, 0xf26422]],
    [13.8, -8.5, 5.8, 3.4, [0x5d8d3a, 0xb89238, 0x8ea03e]],
    [-6.6, 12.6, 4.9, 3.0, [0x689f3f, 0xc4a842, 0x8fb040]],
    [-20.8, 12.2, 5.6, 3.4, [0x789642, 0xb09844]],
  ];
  const driftLeaves = [];
  const driftInst = new THREE.InstancedMesh(leafGeo, fallenLeafMat, 48);
  const driftCol = new THREE.Color();
  for (let i = 0; i < 48; i++) {
    const [ox, oz, topH, spread, pal] = driftOrigins[i % driftOrigins.length];
    driftLeaves.push({
      ox: ox + (nRand() - 0.5) * spread * 1.9,
      oz: oz + (nRand() - 0.5) * spread * 1.9,
      topH: topH + (nRand() - 0.5) * 1.2,
      fallSpeed: 0.34 + nRand() * 0.26,
      swayR: 0.42 + nRand() * 0.62,
      swaySpd: 1.05 + nRand() * 0.85,
      phase: nRand() * 14.0,
      sc: 0.85 + nRand() * 0.65,
    });
    driftCol.setHex(pal[Math.floor(nRand() * pal.length)]);
    driftInst.setColorAt(i, driftCol);
  }
  if (driftInst.instanceColor) driftInst.instanceColor.needsUpdate = true;
  driftInst.castShadow = false;
  driftInst.receiveShadow = false;
  driftInst.frustumCulled = true;
  driftInst.boundingSphere = new THREE.Sphere(new THREE.Vector3(2, 3.6, 6), 34);
  pigeonGroup.add(driftInst);
  const driftDummy = new THREE.Object3D();

  const animateBirdsAndLeaves = (time) => {
    for (let i = 0; i < perchedBirds.length; i++) {
      const pb = perchedBirds[i];
      if (pb.mesh.userData.head) {
        pb.mesh.userData.head.rotation.y = Math.sin(time * 1.15 + pb.phase) * 0.48;
      }
    }
    for (let i = 0; i < skyBirds.length; i++) {
      const sb = skyBirds[i];
      const a = time * sb.speed + sb.phase;
      const px = sb.cx + Math.cos(a) * sb.rx;
      const pz = sb.cz + Math.sin(a) * sb.rz;
      const vx = -Math.sin(a) * sb.rx * sb.speed;
      const vz = Math.cos(a) * sb.rz * sb.speed;
      sb.mesh.position.set(px, sb.y + Math.sin(time * 0.9 + sb.phase * 2.0) * 0.42, pz);
      sb.mesh.rotation.y = Math.atan2(vx, vz);
      sb.mesh.rotation.z = sb.speed > 0 ? 0.24 : -0.24; // Subtle natural banking lean into orbit curve
      // Alternate rhythmic gentle wingbeats with brief serene glides
      const glideMix = 0.28 + 0.72 * Math.max(0, Math.sin(time * 0.85 + sb.phase));
      const flap = Math.sin(time * sb.flapRate + sb.phase * 3.0) * 0.56 * glideMix + 0.14 * (1 - glideMix);
      if (sb.mesh.userData.wingL) sb.mesh.userData.wingL.rotation.z = -flap;
      if (sb.mesh.userData.wingR) sb.mesh.userData.wingR.rotation.z = flap;
    }
    for (let i = 0; i < driftLeaves.length; i++) {
      const dl = driftLeaves[i];
      const span = dl.topH - 0.14;
      const progress = ((time * dl.fallSpeed + dl.phase) % span) / span;
      const ly = dl.topH - progress * span;
      const sw = time * dl.swaySpd + dl.phase;
      driftDummy.position.set(
        dl.ox + Math.sin(sw) * dl.swayR - progress * 0.85,
        ly,
        dl.oz + Math.cos(sw * 0.82) * dl.swayR * 0.78,
      );
      driftDummy.rotation.set(Math.sin(sw * 1.7) * 0.75, sw * 1.1, Math.cos(sw * 1.4) * 0.68);
      driftDummy.scale.setScalar(dl.sc);
      driftDummy.updateMatrix();
      driftInst.setMatrixAt(i, driftDummy.matrix);
    }
    driftInst.instanceMatrix.needsUpdate = true;
  };
  animateBirdsAndLeaves(0.0);
  dynamicG.add(pigeonGroup);

  return {
    crystalMat,
    rosetteMedallionMatA,
    rosetteMedallionMatB,
    royalGateBannerMat,
    sunbeamGroup,
    pigeonGroup,
    syncRoyalQuality(tier, nf) {
      const showAtmos = tier >= 2;
      pigeonGroup.visible = showAtmos;
      sunbeamGroup.visible = showAtmos && nf < 0.72;
      sunbeamMat.opacity = THREE.MathUtils.clamp((1.0 - nf * 1.35) * 0.85, 0, 0.85);
      const em = THREE.MathUtils.lerp(0.18, 0.92, nf);
      rosetteMedallionMatA.emissiveIntensity = em;
      rosetteMedallionMatB.emissiveIntensity = em;
      royalGateBannerMat.emissiveIntensity = THREE.MathUtils.lerp(0.22, 0.95, nf);
    },
    updateRoyal(time, tier, nf) {
      if (tier < 2) return;
      pigeonGroup.visible = true;
      sunbeamGroup.visible = nf < 0.72;
      animateBirdsAndLeaves(time);
    },
  };
}
