import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, cylinder, rodBetween } from './scene-utils.js';

/**
 * TOWN JAAM-E-MOSQUE, KHULNA — 1:1 REAL-WORLD ARCHITECTURAL ASSEMBLIES
 * Refined from both the 18-minute walkthrough documentary (YouTube IufUzggEu4A) AND
 * the user + local resident walkthrough recording (Screen Recording 2026-12-09 153747.mp4):
 *
 *  1. Authentic Wide 3-Cusped (Trefoil) Recessed Emerald-Marble & Carved-Teak Mihrab Alcove
 *  2. Preserved 1842 Original 3-Story Single-Dome Historic Heritage Wing on West/SW Side
 *  3. Authentic Circular (`গোলাকার`) Radial-Spoke Wudu Khana (shifted East & North clear of promenade):
 *     - Full-height central circular water-tank pillar with KCC Marble Plaque & `ওযুর নিয়ত` plaque
 *     - 6 radiating ceramic-tiled tap walls forming 6 walk-in V-shaped ablution bays (36 taps & 36 stools)
 *     - Clean two-tone marble risers + Terrazzo mosaic treads + brass anti-slip nosing
 *  4. Real Outdoor 2F Switchback Staircase beside NE Washroom Corridor (smooth sloped stringer walls,
 *     solid slanted under-stair soffit on Flight 2, compact covered 2F Entrance Vestibule connecting
 *     directly into the 2F Prayer Hall door at `lz = -16.75` — NO oversized fake 2F balcony!)
 *  5. Open Walkable East Side Boundary Gate (`lz = 4.2..7.6`) connecting front promenade to Eastern Lane
 *  6. Detailed Shared-Geometry Bangladeshi Mosque Ceiling Fan Kit (double-domed vented motor housing,
 *     brass mounting irons, pitched tapered blades w/ twin gold pinstripes — starts OFF via wall switch!)
 *  7. Interactive Mosque Wall Switchboards (`ফ্যান সুইচ` / `লাইট সুইচ`) & 19L Drinking Water Filter Stations!
 */

function makeWuduKccPlaqueTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f3eee4';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#9a7a38';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 364);
  ctx.strokeStyle = '#1b5e3d';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 340);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1b5e3d';
  ctx.font = '700 22px "Traditional Arabic", serif';
  ctx.fillText('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', 256, 62);
  ctx.fillStyle = '#292524';
  ctx.font = '700 20px "Manrope", sans-serif';
  ctx.fillText('খুলনা সিটি কর্পোরেশনের অর্থায়নে নির্মিত', 256, 106);
  ctx.fillStyle = '#0f5132';
  ctx.font = '900 30px "Manrope", sans-serif';
  ctx.fillText('টাউন জামে মসজিদের অজুখানা', 256, 152);
  ctx.fillStyle = '#44403c';
  ctx.font = '700 18px "Manrope", sans-serif';
  ctx.fillText('শুভ উদ্বোধন · মেয়র, খুলনা সিটি কর্পোরেশন', 256, 204);
  ctx.fillText('উদ্বোধন: ৩রা অক্টোবর, ২০০২ / ১৮ই আশ্বিন, ১৪০৯ বঙ্গাব্দ', 256, 246);
  ctx.fillStyle = '#78716c';
  ctx.font = '600 16px "Manrope", sans-serif';
  ctx.fillText('ঐতিহাসিক টাউন জামে মসজিদ · স্থাপিত ১৮৪২ · খুলনা', 256, 310);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWuduNiyatPlaqueTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d4a31';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#d9b55c';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8e096';
  ctx.font = '900 32px "Manrope", sans-serif';
  ctx.fillText('ওযুর নিয়ত', 256, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px "Manrope", sans-serif';
  ctx.fillText('"নাওয়াইতু আন আতাওয়াদ্দাআ লিল্লাহি তায়ালা', 256, 128);
  ctx.fillText('লি-রাফইল হাদাসি ওয়াস্তিবাহাতিস সালাহ"', 256, 166);
  ctx.fillStyle = '#bbf7d0';
  ctx.font = '600 18px "Manrope", sans-serif';
  ctx.fillText('অযথা পানির অপচয় করবেন না', 256, 214);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDonationBoxTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#253b52';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 304);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 24px "Manrope", sans-serif';
  ctx.fillText('টাউন জামে মসজিদ', 128, 82);
  ctx.font = '700 20px "Manrope", sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('· খুলনা ·', 128, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px "Manrope", sans-serif';
  ctx.fillText('মুক্ত হস্তে', 128, 194);
  ctx.fillText('দান করুন', 128, 238);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFanMotorCapTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
  g.addColorStop(0.0, '#fbf8f1');
  g.addColorStop(0.55, '#ede7da');
  g.addColorStop(0.86, '#cfc4ae');
  g.addColorStop(1.0, '#b5a68c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Decorative satin-brass concentric trim rings (authentic classic Bangladeshi heritage ceiling fan — no real brand text)
  for (const [r, w, col] of [[116, 8, '#c59d45'], [104, 2.5, '#8f6f2b'], [66, 6, '#c8a14a'], [44, 2, '#9a7830']]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Radial cooling vent louver slots around motor drum
  ctx.save();
  ctx.translate(128, 128);
  for (let i = 0; i < 24; i++) {
    ctx.rotate((Math.PI * 2) / 24);
    ctx.fillStyle = '#6f6659';
    ctx.fillRect(74, -2.2, 22, 4.4);
  }
  // Subtle geometric 8-point rosette emblem at center nose cap
  ctx.fillStyle = '#b9923d';
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.ellipse(20, 0, 10, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#8b6a24';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFanBladeTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, '#e9e2d4');
  g.addColorStop(0.5, '#f8f5ee');
  g.addColorStop(1.0, '#eae3d6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);
  // Subtle perimeter molding crease
  ctx.strokeStyle = '#c4baa8';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 252, 60);
  // Signature twin antique-gold decorative stripes along mosque ceiling fan blade
  ctx.fillStyle = '#c59d45';
  ctx.fillRect(16, 11, 222, 3.5);
  ctx.fillRect(16, 49.5, 222, 3.5);
  ctx.fillStyle = '#9c7b30';
  ctx.fillRect(190, 18, 42, 28);
  ctx.fillStyle = '#f6f2e9';
  ctx.fillRect(195, 22, 32, 20);
  ctx.fillStyle = '#c59d45';
  ctx.fillRect(200, 29, 22, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSwitchboardTex(isFan) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  // Outer cream PVC bevel casing
  ctx.fillStyle = '#e7e2d7';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = '#949aa3';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 312);
  ctx.fillStyle = '#f8f6f1';
  ctx.fillRect(16, 16, 224, 288);
  // Header strip
  ctx.fillStyle = isFan ? '#0f5c40' : '#8a5a12';
  ctx.fillRect(24, 24, 208, 48);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 23px "Manrope", sans-serif';
  ctx.fillText(isFan ? 'ফ্যান সুইচ' : 'লাইট সুইচ', 128, 56);
  if (isFan) {
    // 4 realistic white rotary ceiling-fan regulator dials
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 2; col++) {
        const cx = 78 + col * 100;
        const cy = 128 + r * 86;
        ctx.fillStyle = '#e2e6eb';
        ctx.fillRect(cx - 32, cy - 32, 64, 64);
        ctx.strokeStyle = '#9aa3ae';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 32, cy - 32, 64, 64);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#334155';
        ctx.fillRect(cx - 2.5, cy - 16, 5, 16);
      }
    }
  } else {
    // 2 neat rows of 4 modular rocker switches
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 4; col++) {
        const sx = 38 + col * 47;
        const sy = 104 + r * 74;
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(sx, sy, 38, 52);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, sy, 38, 52);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 6, sy + 8, 26, 36);
        ctx.fillStyle = r === 0 ? '#f59e0b' : '#cbd5e1';
        ctx.fillRect(sx + 10, sy + 11, 18, 6);
      }
    }
  }
  ctx.fillStyle = '#475569';
  ctx.font = '700 15px "Manrope", sans-serif';
  ctx.fillText('[E] চাপুন', 128, 286);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWaterFilterLabelTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '900 26px "Manrope", sans-serif';
  ctx.fillText('বিশুদ্ধ খাবার পানি', 128, 56);
  ctx.fillStyle = '#bae6fd';
  ctx.font = '700 17px "Manrope", sans-serif';
  ctx.fillText('ওয়ান-টাইম গ্লাস ব্যবহার করুন', 128, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeHeritage1842PlaqueTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0e4730';
  ctx.fillRect(0, 0, 256, 144);
  ctx.strokeStyle = '#dfba5d';
  ctx.lineWidth = 7;
  ctx.strokeRect(5, 5, 246, 134);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fae199';
  ctx.font = '800 19px "Manrope", sans-serif';
  ctx.fillText('ঐতিহাসিক মূল ভবন', 128, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Manrope", sans-serif';
  ctx.fillText('স্থাপিত ১৮৪২', 128, 86);
  ctx.fillStyle = '#bbf7d0';
  ctx.font = '600 14px "Manrope", sans-serif';
  ctx.fillText('ORIGINAL 1842 DOME WING', 128, 118);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStairWayfindTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c4f35';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#e5c165';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 102);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px "Manrope", sans-serif';
  ctx.fillText('↑ ২য় তলার সিঁড়ি ও ওয়াশরুম', 256, 52);
  ctx.fillStyle = '#fde68a';
  ctx.font = '700 17px "Manrope", sans-serif';
  ctx.fillText('2ND FLOOR STAIRS & WASHROOMS', 256, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeEastGateSignTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d5639';
  ctx.fillRect(0, 0, 512, 112);
  ctx.strokeStyle = '#e5c165';
  ctx.lineWidth = 7;
  ctx.strokeRect(5, 5, 502, 102);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px "Manrope", sans-serif';
  ctx.fillText('পূর্ব প্রবেশদ্বার · টাউন জামে মসজিদ', 256, 54);
  ctx.fillStyle = '#f5da8b';
  ctx.font = '700 17px "Manrope", sans-serif';
  ctx.fillText('EAST COURTYARD GATE · KHULNA', 256, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shared-geometry Realistic Bangladeshi Classic Mosque Ceiling Fan Kit
 * (Sculpted double-domed motor drum, filigree vented bottom cap, satin-brass blade-irons,
 *  aerodynamic tapered pitched blades with twin antique-gold pinstripes — zero per-fan texture clones!)
 */
export function createRealisticCeilingFanKit(M) {
  const capTex = makeFanMotorCapTex();
  const bladeTex = makeFanBladeTex();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.34, metalness: 0.14 });
  const capMat = new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.36, metalness: 0.10 });
  const bladeMat = new THREE.MeshStandardMaterial({ map: bladeTex, roughness: 0.32, metalness: 0.14 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xcba146, roughness: 0.32, metalness: 0.38 });

  // Double-domed motor housing silhouette (LatheGeometry, low-poly 16 radial segs!)
  const motorPts = [
    new THREE.Vector2(0.0, -0.052),
    new THREE.Vector2(0.095, -0.048),
    new THREE.Vector2(0.148, -0.032),
    new THREE.Vector2(0.165, -0.006),
    new THREE.Vector2(0.165, 0.014),
    new THREE.Vector2(0.142, 0.040),
    new THREE.Vector2(0.082, 0.056),
    new THREE.Vector2(0.028, 0.064),
  ];
  const motorGeo = new THREE.LatheGeometry(motorPts, 16);
  const brassBandGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.015, 16, 1, true);
  const bottomCapGeo = new THREE.CircleGeometry(0.146, 16);
  bottomCapGeo.rotateX(Math.PI * 0.5);
  const canopyBellGeo = new THREE.CylinderGeometry(0.028, 0.068, 0.068, 12);
  const bladeIronGeo = new THREE.BoxGeometry(0.16, 0.018, 0.046);
  const bladeGeo = new THREE.BoxGeometry(0.54, 0.011, 0.128);
  const tipGeo = new THREE.CylinderGeometry(0.064, 0.064, 0.011, 8);
  const rivetGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.022, 6);

  // Pre-merge all 18 rotor sub-parts into 4 compact geometries (body, cap, blades, brass) & render ALL 36 fan rotors via 4 GPU InstancedMeshes (648 -> 4 draw calls across Low..Ultra 4K!)
  const prep = (g, rx = 0, ry = 0, rz = 0, tx = 0, ty = 0, tz = 0) => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(tx, ty, tz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      new THREE.Vector3(1, 1, 1),
    );
    c.applyMatrix4(m);
    if (!c.attributes.normal) c.computeVertexNormals();
    if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
    return c;
  };
  const bodyParts = [prep(motorGeo)];
  const brassParts = [prep(brassBandGeo, 0, 0, 0, 0, 0.004, 0)];
  const capParts = [prep(bottomCapGeo, 0, 0, 0, 0, -0.053, 0)];
  const bladeParts = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const armQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
    const addArmPart = (arr, g, lx, ly, lz, pitchX = 0) => {
      const c = g.index ? g.toNonIndexed() : g.clone();
      const q = armQ.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitchX));
      const p = new THREE.Vector3(lx, ly, lz).applyQuaternion(armQ);
      c.applyMatrix4(new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1)));
      if (!c.attributes.normal) c.computeVertexNormals();
      if (!c.attributes.uv) c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2));
      arr.push(c);
    };
    addArmPart(brassParts, bladeIronGeo, 0.185, -0.006, 0, 0);
    addArmPart(bladeParts, bladeGeo, 0.45, -0.004, 0, 0.13);
    addArmPart(bodyParts, tipGeo, 0.715, -0.004, 0, 0.13);
    addArmPart(brassParts, rivetGeo, 0.24, -0.002, -0.028, 0.13);
    addArmPart(brassParts, rivetGeo, 0.24, -0.002, 0.028, 0.13);
  }
  const mergedBodyGeo = mergeGeometries(bodyParts, false);
  const mergedCapGeo = mergeGeometries(capParts, false);
  const mergedBladeGeo = mergeGeometries(bladeParts, false);
  const mergedBrassGeo = mergeGeometries(brassParts, false);
  const fanSlots = [];
  let instLayers = [];
  const _dummy = new THREE.Object3D();

  function createFanAssembly(staticG, dynamicG, spinFans, fx, ceilY, fz, rodLen = 0.52) {
    // Static upper canopy + slender steel downrod + lower canopy bell (merged cleanly into staticG!)
    const upBell = new THREE.Mesh(canopyBellGeo, bodyMat);
    upBell.position.set(fx, ceilY - 0.034, fz);
    upBell.rotation.x = Math.PI;
    staticG.add(upBell);
    cylinder(staticG, 0.014, 0.014, rodLen, [fx, ceilY - rodLen * 0.5, fz], M.chromeMat, 6);
    const loBell = new THREE.Mesh(canopyBellGeo, bodyMat);
    loBell.position.set(fx, ceilY - rodLen + 0.06, fz);
    staticG.add(loBell);

    const slot = { x: fx, y: ceilY - rodLen - 0.01, z: fz, angle: (fanSlots.length * 0.85) % (Math.PI * 2), speedMul: 4.6 + (fanSlots.length % 3) * 0.35 };
    fanSlots.push(slot);
    spinFans.push(slot);
    void dynamicG;
    return slot;
  }

  function finalizeInstancedRotors(dynamicG) {
    const n = fanSlots.length;
    if (n === 0) return;
    const specs = [
      [mergedBodyGeo, bodyMat],
      [mergedCapGeo, capMat],
      [mergedBladeGeo, bladeMat],
      [mergedBrassGeo, brassMat],
    ];
    instLayers = specs.map(([geo, mat]) => {
      const im = new THREE.InstancedMesh(geo, mat, n);
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false; // Whole landmark root handles distance culling cleanly!
      dynamicG.add(im);
      return im;
    });
    syncRotors(0, 0, true);
  }

  function syncRotors(dt, speedFactor, force = false) {
    if (!force && speedFactor <= 0.002) return;
    for (let i = 0; i < fanSlots.length; i++) {
      const s = fanSlots[i];
      if (!force) s.angle += dt * speedFactor * s.speedMul;
      _dummy.position.set(s.x, s.y, s.z);
      _dummy.rotation.set(0, s.angle, 0);
      _dummy.updateMatrix();
      for (let li = 0; li < instLayers.length; li++) {
        instLayers[li].setMatrixAt(i, _dummy.matrix);
      }
    }
    for (let li = 0; li < instLayers.length; li++) {
      instLayers[li].instanceMatrix.needsUpdate = true;
    }
  }

  return { createFanAssembly, finalizeInstancedRotors, syncRotors, fanMats: [bodyMat, capMat, bladeMat, brassMat] };
}

/**
 * Interactive Bangladeshi Mosque Wall Switchboards (`ফ্যান সুইচ` & `লাইট সুইচ`)
 * Mounted cleanly inside Ground Floor & 2nd Floor Prayer Halls with glowing indicator lamps!
 */
export function buildMosqueSwitchboards(staticG, dynamicG, specs, M) {
  const fanTex = makeSwitchboardTex(true);
  const lightTex = makeSwitchboardTex(false);
  const fanFaceMat = new THREE.MeshStandardMaterial({ map: fanTex, roughness: 0.42 });
  const lightFaceMat = new THREE.MeshStandardMaterial({ map: lightTex, roughness: 0.42 });
  const fanLedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.9, roughness: 0.25 });
  const lightLedMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.0, roughness: 0.25 });

  for (const s of specs) {
    const g = new THREE.Group();
    g.position.set(s.x, s.y, s.z);
    g.rotation.y = s.rotY;
    box(g, [0.36, 0.46, 0.055], [0, 0, 0], M.fanWhiteMat);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.43), s.kind === 'fan' ? fanFaceMat : lightFaceMat);
    face.position.set(0, 0, 0.029);
    g.add(face);
    staticG.add(g);

    // Separate live status indicator dot on dynamicG so it flips green (ON) / red (OFF) cleanly!
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), s.kind === 'fan' ? fanLedMat : lightLedMat);
    const ox = Math.sin(s.rotY) * 0.036 + Math.cos(s.rotY) * 0.11;
    const oz = Math.cos(s.rotY) * 0.036 - Math.sin(s.rotY) * 0.11;
    led.position.set(s.x + ox, s.y + 0.175, s.z + oz);
    dynamicG.add(led);
  }

  return {
    fanLedMat,
    lightLedMat,
    switchMats: [fanFaceMat, lightFaceMat, fanLedMat, lightLedMat],
    syncIndicators(fansOn, lightsOn) {
      fanLedMat.color.setHex(fansOn ? 0x22c55e : 0xef4444);
      fanLedMat.emissive.setHex(fansOn ? 0x22c55e : 0xef4444);
      lightLedMat.color.setHex(lightsOn ? 0x22c55e : 0xef4444);
      lightLedMat.emissive.setHex(lightsOn ? 0x22c55e : 0xef4444);
    },
  };
}

/**
 * Interactive Bangladeshi Mosque Drinking Water Filter Dispenser (`১৯ লিটার পানির জার + ওয়ান-টাইম গ্লাস`)
 */
export function buildDrinkingWaterFilterStation(staticG, x, fy, z, rotY, M, pushCol, shared = {}) {
  if (!shared.labelMat) {
    shared.labelMat = new THREE.MeshStandardMaterial({ map: makeWaterFilterLabelTex(), roughness: 0.36 });
    shared.jarMat = new THREE.MeshPhysicalMaterial({
      color: 0x60c5f1,
      roughness: 0.12,
      metalness: 0.04,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.80,
    });
    shared.tapRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
    shared.tapBlueMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 });
    shared.cupTubeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, transparent: true, opacity: 0.55 });
  }
  const g = new THREE.Group();
  g.position.set(x, fy, z);
  g.rotation.y = rotY;

  // Lower upright cream-white dispenser cabinet + dark recessed base skirt
  box(g, [0.40, 0.06, 0.40], [0, 0.03, 0], M.darkMetalMat);
  box(g, [0.38, 0.88, 0.38], [0, 0.50, 0], M.fanWhiteMat);
  // Crisp Bengali front decal ("বিশুদ্ধ খাবার পানি · ওয়ান-টাইম গ্লাস ব্যবহার করুন")
  const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.16), shared.labelMat);
  lbl.position.set(0, 0.32, 0.193);
  g.add(lbl);
  // Recessed dispensing alcove + black drip tray & chrome slotted grate
  box(g, [0.30, 0.24, 0.10], [0, 0.72, 0.15], M.concreteGreyMat);
  box(g, [0.30, 0.04, 0.16], [0, 0.60, 0.18], M.darkMetalMat);
  box(g, [0.27, 0.012, 0.13], [0, 0.624, 0.18], M.chromeMat);
  // Cold (blue) & Normal (red) push spigot taps
  cylinder(g, 0.018, 0.014, 0.055, [-0.075, 0.785, 0.20], shared.tapBlueMat, 8);
  cylinder(g, 0.018, 0.014, 0.055, [0.075, 0.785, 0.20], shared.tapRedMat, 8);
  // White neck guard ring supporting inverted 19-liter water jar
  cylinder(g, 0.145, 0.16, 0.06, [0, 0.96, 0], M.fanWhiteMat, 14);
  // Iconic ribbed 19L inverted blue mineral water jar (LatheGeometry)
  const jarPts = [
    new THREE.Vector2(0.055, 0.0),
    new THREE.Vector2(0.062, 0.05),
    new THREE.Vector2(0.145, 0.13),
    new THREE.Vector2(0.152, 0.22),
    new THREE.Vector2(0.142, 0.25),
    new THREE.Vector2(0.152, 0.28),
    new THREE.Vector2(0.152, 0.36),
    new THREE.Vector2(0.142, 0.39),
    new THREE.Vector2(0.152, 0.42),
    new THREE.Vector2(0.144, 0.49),
    new THREE.Vector2(0.0, 0.50),
  ];
  const jar = new THREE.Mesh(new THREE.LatheGeometry(jarPts, 16), shared.jarMat);
  jar.position.set(0, 0.96, 0);
  g.add(jar);

  // Side-mounted clear vertical one-time disposable cup dispenser tube stocked with crisp white paper cups!
  cylinder(g, 0.044, 0.044, 0.38, [0.235, 0.80, 0.04], shared.cupTubeMat, 10);
  cylinder(g, 0.036, 0.034, 0.28, [0.235, 0.76, 0.04], M.fanWhiteMat, 10);
  cylinder(g, 0.047, 0.047, 0.025, [0.235, 0.995, 0.04], M.darkMetalMat, 10);
  // Small gleaming stainless-steel reusable drinking glass sitting right on the drip-tray ledge!
  cylinder(g, 0.036, 0.027, 0.095, [-0.075, 0.676, 0.20], M.chromeMat, 10);

  staticG.add(g);
  pushCol(x - 0.26, x + 0.28, z - 0.26, z + 0.26, fy, fy + 1.55);
  return shared;
}

/**
 * Open Walkable East Side Boundary Gate (`lz = 4.2..7.6`) bridging straight to the Eastern Asphalt Lane!
 */
export function buildEastBoundaryGate(staticG, wallX, gateZ, gateW, M, pushCol) {
  const halfW = gateW * 0.5;
  const signMat = new THREE.MeshStandardMaterial({ map: makeEastGateSignTex(), roughness: 0.38 });
  for (const sz of [-1, 1]) {
    const pz = gateZ + sz * (halfW + 0.22);
    box(staticG, [0.46, 2.75, 0.46], [wallX, 1.375, pz], M.whitePlasterMat);
    box(staticG, [0.50, 0.42, 0.50], [wallX, 0.21, pz], M.redBrickMat);
    box(staticG, [0.54, 0.12, 0.54], [wallX, 2.79, pz], M.emeraldTileMat);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), M.goldAccentMat);
    orb.position.set(wallX, 2.94, pz);
    staticG.add(orb);
    // Solid narrow red-brick filler cheek connecting adjacent wrought-iron arch edge tightly to each gate pier
    box(staticG, [0.26, 1.62, 0.62], [wallX, 1.23, pz + sz * 0.52], M.redBrickMat);
    pushCol(wallX - 0.26, wallX + 0.26, pz - 0.26, pz + 0.26, 0, 3.0);

    // Swung-wide open black wrought-iron grille gate leaf folded neatly inward (west, 100% clear of the 3.4m opening!)
    const leafW = halfW - 0.16;
    const lxMid = wallX - leafW * 0.5 - 0.14;
    const lzLeaf = gateZ + sz * (halfW - 0.06);
    box(staticG, [leafW, 0.045, 0.04], [lxMid, 1.88, lzLeaf], M.darkMetalMat);
    box(staticG, [leafW, 0.045, 0.04], [lxMid, 0.32, lzLeaf], M.darkMetalMat);
    box(staticG, [leafW, 0.035, 0.035], [lxMid, 1.10, lzLeaf], M.darkMetalMat);
    for (let bx = -leafW * 0.46; bx <= leafW * 0.47; bx += 0.22) {
      cylinder(staticG, 0.013, 0.013, 1.62, [lxMid + bx, 1.10, lzLeaf], M.darkMetalMat, 5);
    }
  }
  // Overhead twin lintel bar + double-sided emerald & gold gate nameplate (`y = 2.95..3.52`, tall walk-through clearance!)
  box(staticG, [0.16, 0.62, gateW + 0.56], [wallX, 3.16, gateZ], M.emeraldTileMat);
  for (const [ox, ry] of [[0.09, Math.PI * 0.5], [-0.09, -Math.PI * 0.5]]) {
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(gateW + 0.18, 0.52), signMat);
    sm.position.set(wallX + ox, 3.16, gateZ);
    sm.rotation.y = ry;
    staticG.add(sm);
  }
  // Flush concrete bridge ramp crossing the Eastern roadside storm drain straight onto the asphalt lane!
  box(staticG, [1.65, 0.16, gateW + 0.55], [wallX + 0.72, 0.01, gateZ], M.plazaConcMat, { castShadow: false });
}

/**
 * Resolves 2D circle collision against a thick finite line segment in local XZ space.
 */
export function resolveCircleSegmentLocal(pt, r, x0, z0, x1, z1, halfThick = 0.14) {
  const vx = x1 - x0;
  const vz = z1 - z0;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 1e-6 ? THREE.MathUtils.clamp(((pt.lx - x0) * vx + (pt.lz - z0) * vz) / lenSq, 0, 1) : 0;
  const cx = x0 + vx * t;
  const cz = z0 + vz * t;
  const dx = pt.lx - cx;
  const dz = pt.lz - cz;
  const minD = r + halfThick;
  const dSq = dx * dx + dz * dz;
  if (dSq < minD * minD) {
    const d = Math.sqrt(Math.max(dSq, 1e-8));
    pt.lx = cx + (dx / d) * minD;
    pt.lz = cz + (dz / d) * minD;
    return true;
  }
  return false;
}

let _sharedMihrabCalligMat = null;
function getMihrabCenterCalligraphyMat() {
  if (_sharedMihrabCalligMat) return _sharedMihrabCalligMat;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const cx = 128;
  const cy = 128;
  // Deep carved emerald-teak glowing medallion field
  const bg = ctx.createRadialGradient(cx, cy - 12, 14, cx, cy, 124);
  bg.addColorStop(0.0, '#145a41');
  bg.addColorStop(0.62, '#0c3b2a');
  bg.addColorStop(1.0, '#072419');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.fill();
  // Scalloped antique-gold 16-lobe Islamic starburst border
  ctx.strokeStyle = '#e6c268';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const r = i % 2 === 0 ? 114 : 103;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#cfa345';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 95, 0, Math.PI * 2);
  ctx.stroke();
  // Delicate inner gold dot rosette ring
  ctx.fillStyle = '#f2d482';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crisp warm antique-gold Arabic calligraphy ("الله")
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.font = 'bold 88px "Times New Roman", "Georgia", serif';
  ctx.fillText('الله', cx + 2, cy - 2);
  const tg = ctx.createLinearGradient(0, 72, 0, 168);
  tg.addColorStop(0, '#fff2bd');
  tg.addColorStop(0.5, '#e6bd5c');
  tg.addColorStop(1, '#c4932e');
  ctx.fillStyle = tg;
  ctx.fillText('الله', cx, cy - 5);
  ctx.font = 'bold 20px "Times New Roman", serif';
  ctx.fillStyle = '#f3d98b';
  ctx.fillText('جل جلاله', cx, cy + 56);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _sharedMihrabCalligMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0xffe094,
    emissiveMap: tex,
    emissiveIntensity: 0.24,
    roughness: 0.30,
    metalness: 0.14,
  });
  return _sharedMihrabCalligMat;
}

let _sharedWuduDampMat = null;
function getWuduDampSheenMat() {
  if (_sharedWuduDampMat) return _sharedWuduDampMat;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0.0, 'rgba(28, 76, 102, 0.0)');
  g.addColorStop(0.30, 'rgba(34, 88, 114, 0.11)');
  g.addColorStop(0.55, 'rgba(40, 102, 130, 0.14)');
  g.addColorStop(0.82, 'rgba(32, 82, 106, 0.06)');
  g.addColorStop(1.0, 'rgba(28, 76, 102, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  _sharedWuduDampMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return _sharedWuduDampMat;
}

/**
 * 1. AUTHENTIC 3-CUSPED (TREFOIL) MUGHAL MIHRAB ARCH PORTAL
 */
export function buildTrefoilMihrabAlcove(parent, xFront, fy, mihZ, M) {
  const g = new THREE.Group();
  g.position.set(xFront, fy, mihZ);
  g.rotation.y = Math.PI * 0.5;

  const totalW = 4.65;
  const totalH = 3.92;
  const openW = 3.60;
  const openHW = openW * 0.5;
  const springY = 2.32;
  const cuspMidX = 1.02;
  const cuspMidY = 2.74;
  const apexY = 3.62;

  const shape = new THREE.Shape();
  shape.moveTo(-totalW * 0.5, 0);
  shape.lineTo(totalW * 0.5, 0);
  shape.lineTo(totalW * 0.5, totalH);
  shape.lineTo(-totalW * 0.5, totalH);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-openHW, 0);
  hole.lineTo(-openHW, springY);
  hole.quadraticCurveTo(-openHW + 0.34, springY + 0.62, -cuspMidX, cuspMidY);
  hole.quadraticCurveTo(-cuspMidX * 0.62, apexY - 0.14, 0, apexY);
  hole.quadraticCurveTo(cuspMidX * 0.62, apexY - 0.14, cuspMidX, cuspMidY);
  hole.quadraticCurveTo(openHW - 0.34, springY + 0.62, openHW, springY);
  hole.lineTo(openHW, 0);
  hole.closePath();
  shape.holes.push(hole);

  const portalGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: false, curveSegments: 14 });
  portalGeo.translate(0, 0, -0.12);
  const portalMesh = new THREE.Mesh(portalGeo, M.emeraldTileMat);
  portalMesh.receiveShadow = true;
  g.add(portalMesh);

  const rimPts = hole.getPoints(36).filter((p) => p.y >= springY - 0.02);
  for (let i = 0; i < rimPts.length - 1; i++) {
    const p0 = rimPts[i];
    const p1 = rimPts[i + 1];
    rodBetween(g, [p0.x, p0.y, 0.13], [p1.x, p1.y, 0.13], 0.048, M.goldAccentMat, 6);
  }

  const recessD = 0.58;
  box(g, [openW + 0.12, totalH - 0.08, 0.16], [0, totalH * 0.5, -recessD], M.carvedTeakMat);
  box(g, [0.14, totalH - 0.08, recessD + 0.14], [-openHW - 0.05, totalH * 0.5, -recessD * 0.5], M.carvedTeakMat);
  box(g, [0.14, totalH - 0.08, recessD + 0.14], [openHW + 0.05, totalH * 0.5, -recessD * 0.5], M.carvedTeakMat);
  box(g, [openW + 0.16, 0.14, recessD + 0.14], [0, totalH - 0.06, -recessD * 0.5], M.carvedTeakMat);
  const ledMat = M.interiorLedMat || M.warmLedMat;
  box(g, [0.05, 2.35, 0.05], [-openHW + 0.06, 1.25, -0.16], ledMat, { castShadow: false });
  box(g, [0.05, 2.35, 0.05], [openHW - 0.06, 1.25, -0.16], ledMat, { castShadow: false });
  const backDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.06, 20), M.goldAccentMat);
  backDisc.rotation.x = Math.PI * 0.5;
  backDisc.position.set(0, 2.15, -recessD + 0.09);
  g.add(backDisc);
  const innerDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.60, 0.60, 0.075, 20), M.carvedTeakMat);
  innerDisc.rotation.x = Math.PI * 0.5;
  innerDisc.position.set(0, 2.15, -recessD + 0.09);
  g.add(innerDisc);
  // Crisp gilded Arabic "الله" circular calligraphy medallion inside central Mihrab boss (visible on BOTH Low & Ultra 4K!)
  const calligFace = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), getMihrabCenterCalligraphyMat());
  calligFace.position.set(0, 2.15, -recessD + 0.132);
  g.add(calligFace);
  // Crown calligraphy frieze ribbon, twin antique-gold bead rails & stepped marble cornice header capping Mihrab portal
  box(g, [totalW + 0.08, 0.24, 0.28], [0, totalH - 0.12, 0.02], M.mosaicFriezeMat || M.emeraldTileMat);
  box(g, [totalW + 0.14, 0.044, 0.32], [0, totalH - 0.25, 0.03], M.goldAccentMat);
  box(g, [totalW + 0.14, 0.044, 0.32], [0, totalH + 0.015, 0.03], M.goldAccentMat);
  box(g, [totalW + 0.28, 0.11, 0.40], [0, totalH + 0.09, 0.05], M.whitePlasterMat || M.goldAccentMat);
  // Suspended antique-brass Mihrab Qandil sanctuary pendant lamp hanging centered beneath trefoil apex
  const lampZ = -recessD * 0.44;
  cylinder(g, 0.014, 0.014, 0.58, [0, apexY - 0.08, lampZ], M.goldAccentMat, 6);
  cylinder(g, 0.055, 0.13, 0.09, [0, apexY - 0.39, lampZ], M.goldAccentMat, 12);
  cylinder(g, 0.115, 0.082, 0.22, [0, apexY - 0.54, lampZ], ledMat, 12);
  cylinder(g, 0.09, 0.018, 0.10, [0, apexY - 0.69, lampZ], M.goldAccentMat, 10);

  parent.add(g);
}

/**
 * 2. PRESERVED 1842 ORIGINAL 3-STORY SINGLE-DOME HISTORIC HERITAGE WING on West/SW Side
 */
export function build1842HistoricDomeWing(parent, M, pushCol) {
  const wx = -17.9;
  const wz = -1.0;
  const wW = 3.1;
  const wD = 5.4;
  const wH = 10.2;
  box(parent, [wW, wH, wD], [wx, wH * 0.5, wz], M.whitePlasterMat);
  for (const cy of [3.35, 6.75, 9.75, 10.22]) {
    box(parent, [wW + 0.30, 0.22, wD + 0.30], [wx, cy, wz], M.whitePlasterMat);
  }
  box(parent, [wW + 0.22, 0.28, wD + 0.22], [wx, 9.98, wz], M.peachStuccoMat);
  for (const [ox, oz] of [[-1.48, -2.62], [1.48, -2.62], [-1.48, 2.62], [1.48, 2.62]]) {
    box(parent, [0.36, wH, 0.36], [wx + ox, wH * 0.5, wz + oz], M.whitePlasterMat);
  }
  const sfZ = wz + wD * 0.5;
  box(parent, [1.34, 2.02, 0.12], [wx, 1.04, sfZ + 0.02], M.concreteGreyMat);
  box(parent, [1.14, 1.88, 0.16], [wx, 1.00, sfZ + 0.03], M.hornBlueMat);
  box(parent, [0.05, 1.84, 0.19], [wx, 1.00, sfZ + 0.03], M.darkMetalMat);
  for (const [oy, oh] of [[5.05, 2.12], [8.35, 1.92]]) {
    box(parent, [1.44, oh + 0.24, 0.12], [wx, oy, sfZ + 0.02], M.peachStuccoMat);
    box(parent, [1.56, 0.14, 0.28], [wx, oy - oh * 0.5 - 0.10, sfZ + 0.08], M.whitePlasterMat);
    box(parent, [1.58, 0.14, 0.28], [wx, oy + oh * 0.5 + 0.10, sfZ + 0.08], M.whitePlasterMat);
    box(parent, [1.18, oh, 0.14], [wx, oy, sfZ + 0.03], M.carvedTeakMat);
    box(parent, [0.06, oh - 0.06, 0.18], [wx, oy, sfZ + 0.04], M.darkMetalMat);
    box(parent, [1.14, 0.06, 0.18], [wx, oy + 0.15, sfZ + 0.04], M.darkMetalMat);
  }
  // Narrow blue-gated heritage alley & tin eave between 1842 wing and Main Mosque SW corner
  box(parent, [0.95, 2.25, 0.10], [-16.0, 1.12, 1.65], M.hornBlueMat);
  box(parent, [0.05, 2.22, 0.13], [-16.0, 1.12, 1.65], M.darkMetalMat);
  box(parent, [1.05, 0.12, 1.45], [-16.0, 2.42, 1.40], M.concreteGreyMat);
  // Subtle red-brick lower damp-plinth + crisp `স্থাপিত ১৮৪২` heritage plaque above the blue iron door
  box(parent, [wW + 0.14, 0.34, wD + 0.14], [wx, 0.17, wz], M.peachStuccoMat);
  const h1842Mat = new THREE.MeshStandardMaterial({ map: makeHeritage1842PlaqueTex(), roughness: 0.36 });
  const h1842 = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.66), h1842Mat);
  h1842.position.set(wx, 2.52, sfZ + 0.04);
  parent.add(h1842);

  // Miniature 4 corner pinnacle finials framing the single preserved 1842 Mughal dome!
  for (const [ox, oz] of [[-1.48, -2.62], [1.48, -2.62], [-1.48, 2.62], [1.48, 2.62]]) {
    cylinder(parent, 0.14, 0.17, 0.42, [wx + ox, wH + 0.48, wz + oz], M.whitePlasterMat, 8);
    cylinder(parent, 0.015, 0.09, 0.34, [wx + ox, wH + 0.84, wz + oz], M.goldAccentMat, 8);
  }
  cylinder(parent, 1.40, 1.48, 0.56, [wx, wH + 0.32, wz], M.whitePlasterMat, 16);
  cylinder(parent, 1.45, 1.45, 0.08, [wx, wH + 0.59, wz], M.goldAccentMat, 16);
  const domePts = [
    new THREE.Vector2(1.36, 0.0),
    new THREE.Vector2(1.42, 0.52),
    new THREE.Vector2(1.26, 1.15),
    new THREE.Vector2(0.88, 1.72),
    new THREE.Vector2(0.36, 2.12),
    new THREE.Vector2(0.0, 2.28),
  ];
  const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 20), M.peachStuccoMat);
  dome.position.set(wx, wH + 0.58, wz);
  parent.add(dome);
  cylinder(parent, 0.02, 0.07, 0.72, [wx, wH + 3.16, wz], M.goldAccentMat, 8);

  pushCol(wx - wW * 0.5 - 0.15, -15.5, wz - wD * 0.5 - 0.15, wz + wD * 0.5 + 0.15, 0, 12.0);
}

/**
 * 3. AUTHENTIC CIRCULAR (`গোলাকার`) RADIAL-SPOKE WUDU KHANA
 * Fully parameterized by (wx, wz, wR) — shifted East & North clear of the front promenade & East Gate!
 */
export function buildCircularRadialWuduKhana(staticG, dynamicG, spinFans, fanKit, M, cfg) {
  const { wx, wz, wR, WUDU_Y, diskColliders, segmentColliders } = cfg;
  const colRingR = wR - 0.43;
  const tankR = Math.max(1.18, wR * 0.295);
  const stepStartX = wx - wR - 1.15;

  const kccPlaqueMat = new THREE.MeshStandardMaterial({ map: makeWuduKccPlaqueTex(), roughness: 0.34 });
  const niyatPlaqueMat = new THREE.MeshStandardMaterial({ map: makeWuduNiyatPlaqueTex(), roughness: 0.36 });

  // 1) Raised Smooth Circular (`24-seg`) Terrazzo Mosaic Deck framed w/ glazed emerald dado skirt, brass belt & crisp marble drip coping!
  cylinder(staticG, wR, wR + 0.10, WUDU_Y - 0.05, [wx, (WUDU_Y + 0.05) * 0.5, wz], M.pillarMarbleMat, 24);
  cylinder(staticG, wR + 0.06, wR + 0.12, 0.28, [wx, 0.22, wz], M.emeraldTileMat, 24);
  cylinder(staticG, wR + 0.075, wR + 0.075, 0.04, [wx, 0.375, wz], M.goldAccentMat, 24);
  cylinder(staticG, wR + 0.09, wR + 0.04, 0.065, [wx, WUDU_Y - 0.035, wz], M.whitePlasterMat, 24);
  cylinder(staticG, wR - 0.03, wR - 0.03, 0.045, [wx, WUDU_Y - 0.012, wz], M.safFloorMat, 24);
  // Subtle freshly-used cool damp moisture ring along the Terrazzo deck beneath the 36 wudu taps
  const rDIn = wR * 0.40;
  const rDOut = wR * 0.80;
  const dampGeo = new THREE.RingGeometry(rDIn, rDOut, 24, 1);
  const dPos = dampGeo.attributes.position;
  const dUv = dampGeo.attributes.uv;
  for (let i = 0; i < dPos.count; i++) {
    const rr = Math.hypot(dPos.getX(i), dPos.getY(i));
    dUv.setXY(i, 0.5, 1.0 - THREE.MathUtils.clamp((rr - rDIn) / (rDOut - rDIn), 0, 1));
  }
  dampGeo.rotateX(-Math.PI * 0.5);
  const dampMesh = new THREE.Mesh(dampGeo, getWuduDampSheenMat());
  dampMesh.position.set(wx, WUDU_Y + 0.013, wz);
  dampMesh.castShadow = false;
  dampMesh.receiveShadow = false;
  dampMesh.renderOrder = 1;
  staticG.add(dampMesh);

  // 4 Wide Clean Two-Tone Approach Steps on West edge (cream marble riser body + Terrazzo top tread + brass nosing!)
  for (let st = 0; st < 4; st++) {
    const sy = 0.09 + (st + 1) * ((WUDU_Y - 0.09) / 4);
    const sx = stepStartX + st * 0.32;
    const hBody = Math.max(0.08, sy - 0.085);
    box(staticG, [0.35, hBody, 2.75], [sx, 0.06 + hBody * 0.5, wz], M.pillarMarbleMat);
    box(staticG, [0.37, 0.036, 2.77], [sx, sy - 0.018, wz], M.safFloorMat);
    box(staticG, [0.036, 0.022, 2.76], [sx - 0.168, sy - 0.005, wz], M.goldAccentMat);
  }
  const railX0 = stepStartX - 0.12;
  const railX1 = stepStartX + 1.06;
  for (const rz of [wz - 1.32, wz + 1.32]) {
    cylinder(staticG, 0.022, 0.022, 0.92, [railX0, 0.56, rz], M.chromeMat, 6);
    cylinder(staticG, 0.022, 0.022, 0.92, [railX1, WUDU_Y + 0.46, rz], M.chromeMat, 6);
    rodBetween(staticG, [railX0, 1.00, rz], [railX1, WUDU_Y + 0.90, rz], 0.024, M.chromeMat, 6);
    rodBetween(staticG, [railX0, 0.62, rz], [railX1, WUDU_Y + 0.52, rz], 0.018, M.chromeMat, 6);
  }

  // Curved Stainless Safety Guardrail around North & East rim overlooking Imam Quarters & East Wall
  const railR = wR - 0.16;
  for (let s = 0; s < 12; s++) {
    const a0 = -Math.PI * 0.68 + (s / 12) * Math.PI * 1.15;
    const a1 = -Math.PI * 0.68 + ((s + 1) / 12) * Math.PI * 1.15;
    const x0 = wx + Math.cos(a0) * railR;
    const z0 = wz + Math.sin(a0) * railR;
    const x1 = wx + Math.cos(a1) * railR;
    const z1 = wz + Math.sin(a1) * railR;
    cylinder(staticG, 0.018, 0.018, 0.88, [x0, WUDU_Y + 0.44, z0], M.chromeMat, 6);
    rodBetween(staticG, [x0, WUDU_Y + 0.86, z0], [x1, WUDU_Y + 0.86, z1], 0.022, M.chromeMat, 6);
    rodBetween(staticG, [x0, WUDU_Y + 0.48, z0], [x1, WUDU_Y + 0.48, z1], 0.016, M.chromeMat, 6);
  }

  // 2) Ring of 8 Round Veined-Marble Columns supporting Smooth Circular Emerald-Green Roof Slab
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = wx + Math.cos(a) * colRingR;
    const cz = wz + Math.sin(a) * colRingR;
    cylinder(staticG, 0.16, 0.18, 2.80, [cx, WUDU_Y + 1.40, cz], M.pillarMarbleMat, 14);
    cylinder(staticG, 0.22, 0.23, 0.28, [cx, WUDU_Y + 0.14, cz], M.emeraldTileMat, 14);
    cylinder(staticG, 0.20, 0.21, 0.05, [cx, WUDU_Y + 0.30, cz], M.goldAccentMat, 14);
    cylinder(staticG, 0.22, 0.18, 0.16, [cx, WUDU_Y + 2.72, cz], M.emeraldTileMat, 14);
    diskColliders.push({ cx, cz, r: 0.22, yMin: 0, yMax: 3.6 });
  }
  cylinder(staticG, wR + 0.54, wR + 0.54, 0.18, [wx, WUDU_Y + 2.86, wz], M.ceilingPlasterMat, 24);
  cylinder(staticG, wR + 0.64, wR + 0.64, 0.60, [wx, WUDU_Y + 3.16, wz], M.emeraldPaintMat, 24);
  cylinder(staticG, wR + 0.70, wR + 0.70, 0.08, [wx, WUDU_Y + 3.48, wz], M.emeraldTileMat, 24);

  // Warm Overhead Ceiling Lights & 3 Detailed Ceiling Fans inside Wudu bays
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    cylinder(staticG, 0.11, 0.11, 0.04, [wx + Math.cos(a) * (wR * 0.61), WUDU_Y + 2.76, wz + Math.sin(a) * (wR * 0.61)], M.warmLedMat, 10);
    if (k % 2 === 0 && fanKit) {
      const fx = wx + Math.cos(a) * (wR * 0.58);
      const fz = wz + Math.sin(a) * (wR * 0.58);
      fanKit.createFanAssembly(staticG, dynamicG, spinFans, fx, WUDU_Y + 2.77, fz, 0.42);
    }
  }

  // 3) Full-Height Central Circular Water Tank Pillar + KCC Marble & `ওযুর নিয়ত` Plaques
  cylinder(staticG, tankR, tankR + 0.02, 1.06, [wx, WUDU_Y + 0.53, wz], M.dadoTileMat, 24);
  cylinder(staticG, tankR + 0.04, tankR + 0.04, 0.045, [wx, WUDU_Y + 1.07, wz], M.goldAccentMat, 24);
  cylinder(staticG, tankR - 0.03, tankR - 0.01, 1.74, [wx, WUDU_Y + 1.94, wz], M.interiorPlasterMat, 24);
  diskColliders.push({ cx: wx, cz: wz, r: tankR + 0.07, yMin: 0, yMax: 3.6 });

  const plaqueAng = Math.PI * 0.90;
  const pg = new THREE.Group();
  pg.position.set(wx + Math.cos(plaqueAng) * (tankR + 0.01), WUDU_Y + 1.72, wz + Math.sin(plaqueAng) * (tankR + 0.01));
  pg.rotation.y = -plaqueAng + Math.PI * 0.5;
  const kccM = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.52), kccPlaqueMat);
  kccM.position.set(0, 0.22, 0.02);
  pg.add(kccM);
  const niyatM = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.29), niyatPlaqueMat);
  niyatM.position.set(0, -0.25, 0.02);
  pg.add(niyatM);
  staticG.add(pg);

  // 4) 6 Radiating Ceramic-Tiled Tap Walls forming 6 walk-in V-shaped ablution bays (36 taps & 36 stools)
  const wallR0 = tankR - 0.04;
  const wallR1 = wR - 1.02;
  const wallLen = wallR1 - wallR0;
  const wallMidR = (wallR0 + wallR1) * 0.5;
  for (let w = 0; w < 6; w++) {
    const a = (w / 6) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const wg = new THREE.Group();
    wg.position.set(wx + ca * wallMidR, WUDU_Y, wz + sa * wallMidR);
    wg.rotation.y = -a;

    box(wg, [wallLen, 1.00, 0.22], [0, 0.50, 0], M.dadoTileMat);
    box(wg, [wallLen + 0.04, 0.055, 0.26], [0, 1.02, 0], M.pillarMarbleMat);
    box(wg, [wallLen + 0.05, 0.022, 0.27], [0, 0.988, 0], M.goldAccentMat);

    for (const side of [-1, 1]) {
      box(wg, [wallLen, 0.06, 0.30], [0, 0.03, side * 0.25], M.stormDrainMat || M.darkDrainMat);
      box(wg, [wallLen - 0.06, 0.03, 0.21], [0, 0.08, side * 0.25], M.wuduWaterMat);
      box(wg, [wallLen + 0.04, 0.18, 0.08], [0, 0.09, side * 0.40], M.pillarMarbleMat);

      const tapSpan = wallLen * 0.31;
      const tapOffsets = [-tapSpan, 0.0, tapSpan];
      for (let ti = 0; ti < tapOffsets.length; ti++) {
        const tx = tapOffsets[ti];
        cylinder(wg, 0.034, 0.034, 0.028, [tx, 0.65, side * 0.12], M.chromeMat, 8).rotation.x = Math.PI * 0.5;
        rodBetween(wg, [tx, 0.65, side * 0.11], [tx, 0.65, side * 0.29], 0.014, M.chromeMat, 6);
        cylinder(wg, 0.012, 0.010, 0.075, [tx, 0.61, side * 0.29], M.chromeMat, 6);
        cylinder(wg, 0.009, 0.009, 0.044, [tx, 0.69, side * 0.22], M.goldAccentMat, 6);
        box(wg, [0.06, 0.013, 0.013], [tx, 0.712, side * 0.22], M.goldAccentMat);
        box(wg, [0.013, 0.013, 0.06], [tx, 0.712, side * 0.22], M.goldAccentMat);

        if ((w + ti) % 3 === 0) {
          cylinder(wg, 0.006, 0.011, 0.49, [tx, 0.33, side * 0.29], M.wuduWaterMat, 6);
        }

        const stoolZ = side * (ti === 0 ? 0.59 : 0.66);
        const stoolX = ti === 0 ? tx + 0.12 : tx;
        cylinder(wg, 0.155, 0.145, 0.37, [stoolX, 0.185, stoolZ], M.pillarMarbleMat, 10);
        cylinder(wg, 0.17, 0.17, 0.042, [stoolX, 0.38, stoolZ], M.emeraldTileMat, 10);
      }
    }
    staticG.add(wg);

    segmentColliders.push({
      x0: wx + ca * wallR0,
      z0: wz + sa * wallR0,
      x1: wx + ca * wallR1,
      z1: wz + sa * wallR1,
      halfThick: 0.36,
      yMin: 0,
      yMax: 2.4,
    });
  }
}

/**
 * 4. REAL OUTDOOR 2F SWITCHBACK STAIRCASE (smooth sloped stringers + solid slanted Flight-2 soffit!),
 *    COMPACT COVERED 2F ENTRANCE VESTIBULE directly feeding 2F Hall Door (`lz = -16.75`, NO giant 2F balcony!),
 *    COVERED GREEN TIN-SHED WALKWAY, IMAM & MUAZZIN QUARTERS, WASHROOM BLOCK & BLUE DONATION BOX!
 */
export function buildRealOutdoor2FStairAndRearWing(staticG, M, cfg) {
  const { GF_Y, F2_Y, HALL_X1, pushCol } = cfg;

  const donationBoxMat = new THREE.MeshStandardMaterial({ map: makeDonationBoxTex(), roughness: 0.46, metalness: 0.25 });

  // A) Authentic Blue Steel Donation Box (`টাউন জামে মসজিদ খুলনা · মুক্ত হস্তে দান করুন`) inside Veranda beside GF Hall South Door
  box(staticG, [0.44, 0.78, 0.44], [HALL_X1 + 0.48, GF_Y + 0.39, -2.55], M.darkMetalMat);
  const dFace = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.74), donationBoxMat);
  dFace.position.set(HALL_X1 + 0.705, GF_Y + 0.39, -2.55);
  dFace.rotation.y = Math.PI * 0.5;
  staticG.add(dFace);

  // B) Covered Green Tin-Shed Walkway Canopy + Crisp Bengali Wayfinding Signboard (`↑ ২য় তলার সিঁড়ি ও ওয়াশরুম`)
  box(staticG, [3.10, 0.08, 18.8], [8.92, 3.04, -9.0], M.emeraldPaintMat);
  const wfMat = new THREE.MeshStandardMaterial({ map: makeStairWayfindTex(), roughness: 0.36 });
  const wfSign = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.46), wfMat);
  wfSign.position.set(8.92, 2.74, 0.36);
  staticG.add(wfSign);
  const wfSign2 = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.42), wfMat);
  wfSign2.position.set(6.40, 2.86, -19.22);
  staticG.add(wfSign2);
  for (let pz = 0.0; pz >= -17.6; pz -= 3.5) {
    cylinder(staticG, 0.036, 0.036, 2.98, [10.36, 1.52, pz], M.emeraldPaintMat, 6);
  }
  // Covered corridor turning North-West into Flight 1 foot (`x=5.4..10.4, z=-18.4..-17.6`) & East to Washroom Block
  box(staticG, [9.8, 0.08, 2.2], [14.9, 2.94, -19.5], M.emeraldPaintMat);
  for (let px = 11.4; px <= 19.0; px += 3.6) {
    cylinder(staticG, 0.034, 0.034, 2.88, [px, 1.47, -18.5], M.emeraldPaintMat, 6);
  }

  // C) REAL OUTDOOR 2ND-FLOOR SWITCHBACK STAIRCASE (shifted snug North so `z = -17.6..-19.35` leaves a wide 1.75m open approach aisle from the tin-shed walkway!)
  const midY = 2.60;
  const steps = 12;
  const zBot = -19.35;
  const zTop = -23.45;
  const zLandBack = -25.15;
  const zLandMid = (zTop + zLandBack) * 0.5;
  const landD = Math.abs(zLandBack - zTop);
  const runLen = Math.abs(zTop - zBot);
  const zMid = (zBot + zTop) * 0.5;
  const stepD = runLen / steps;
  const stepH1 = (midY - 0.09) / steps;
  const stepH2 = (F2_Y - midY) / steps;
  const f1X = 6.40;
  const f2X = 4.10;

  for (let s = 0; s < steps; s++) {
    // Flight 1 (clean cream marble vertical riser body + crisp thin Terrazzo mosaic tread + gold brass nosing!)
    const topY1 = 0.09 + (s + 1) * stepH1;
    const z1 = zBot - (s + 0.5) * stepD;
    const riserH1 = Math.max(0.12, topY1 - 0.04);
    box(staticG, [1.96, riserH1, stepD + 0.02], [f1X, riserH1 * 0.5, z1], M.pillarMarbleMat);
    box(staticG, [1.96, 0.04, stepD + 0.04], [f1X, topY1 - 0.02, z1], M.safFloorMat);
    box(staticG, [1.94, 0.022, 0.038], [f1X, topY1 + 0.002, z1 + stepD * 0.48], M.goldAccentMat);

    // Flight 2 (clean two-tone marble riser + crisp thin Terrazzo mosaic tread + brass nosing!)
    const topY2 = midY + (s + 1) * stepH2;
    const z2 = zTop + (s + 0.5) * stepD;
    box(staticG, [1.96, stepH2 + 0.08, stepD + 0.02], [f2X, topY2 - (stepH2 + 0.08) * 0.5 - 0.02, z2], M.pillarMarbleMat);
    box(staticG, [1.96, 0.04, stepD + 0.04], [f2X, topY2 - 0.02, z2], M.safFloorMat);
    box(staticG, [1.94, 0.022, 0.038], [f2X, topY2 + 0.002, z2 - stepD * 0.48], M.goldAccentMat);
  }

  // Smooth SOLID Slanted Under-Stair Masonry Soffit Slab under Flight 2 (completely fixes floating step gaps seen from below!)
  const addSlopedBeam = (w, h, x, y0, z0, y1, z1, mat) => {
    const dy = y1 - y0;
    const dz = z1 - z0;
    const len = Math.hypot(dy, dz) + 0.16;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), mat);
    m.position.set(x, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    m.rotation.x = -Math.atan2(dy, dz);
    m.castShadow = true;
    m.receiveShadow = true;
    staticG.add(m);
  };
  addSlopedBeam(2.14, 0.28, f2X, midY - 0.18, zTop, F2_Y - 0.18, zBot, M.whitePlasterMat);

  // Smooth Sloped Continuous Masonry Parapet Side Walls & Marble Coping Caps (replaces jagged Minecraft-like stepped blocks!)
  addSlopedBeam(0.20, 1.04, 7.46, 0.09 + 0.48, zBot, midY + 0.48, zTop, M.whitePlasterMat);
  addSlopedBeam(0.26, 0.07, 7.46, 0.09 + 1.01, zBot, midY + 1.01, zTop, M.pillarMarbleMat);
  addSlopedBeam(0.20, 1.04, 5.18, midY + 0.48, zTop, F2_Y + 0.48, zBot, M.whitePlasterMat);
  addSlopedBeam(0.26, 0.07, 5.18, midY + 1.01, zTop, F2_Y + 1.01, zBot, M.pillarMarbleMat);
  addSlopedBeam(0.20, 1.04, 3.04, midY + 0.48, zTop, F2_Y + 0.48, zBot, M.whitePlasterMat);
  addSlopedBeam(0.26, 0.07, 3.04, midY + 1.01, zTop, F2_Y + 1.01, zBot, M.pillarMarbleMat);
  // Crisp tapered solid masonry apron below Flight 2 outer West wall so side profile reads grounded & clean
  box(staticG, [0.22, 3.20, runLen + 0.12], [5.24, 1.62, zMid], M.whitePlasterMat);

  // Mid-Landing Slab (`y = 2.60m`) + Under-Landing Solid Masonry Base + Smooth Parapet Walls & Coping
  box(staticG, [4.62, 2.52, landD + 0.06], [5.25, 1.26, zLandMid], M.whitePlasterMat);
  box(staticG, [4.58, 0.07, landD + 0.02], [5.25, midY - 0.035, zLandMid], M.safFloorMat);
  box(staticG, [4.66, 1.02, 0.22], [5.25, midY + 0.51, zLandBack], M.whitePlasterMat);
  box(staticG, [4.74, 0.07, 0.28], [5.25, midY + 1.04, zLandBack], M.pillarMarbleMat);
  box(staticG, [0.22, 1.02, landD + 0.06], [7.46, midY + 0.51, zLandMid], M.whitePlasterMat);
  box(staticG, [0.28, 0.07, landD + 0.12], [7.46, midY + 1.04, zLandMid], M.pillarMarbleMat);
  box(staticG, [0.22, 1.02, landD + 0.06], [3.04, midY + 0.51, zLandMid], M.whitePlasterMat);
  box(staticG, [0.28, 0.07, landD + 0.12], [3.04, midY + 1.04, zLandMid], M.pillarMarbleMat);
  // Short horizontal upper bridge connecting top of Flight 2 (`z=-19.35`) cleanly into 2F Entrance Vestibule (`z=-18.10`)!
  box(staticG, [2.32, 0.24, 1.40], [4.10, F2_Y - 0.12, -18.72], M.safFloorMat);
  box(staticG, [0.20, 1.08, 1.38], [5.18, F2_Y + 0.54, -18.72], M.whitePlasterMat);
  box(staticG, [0.26, 0.07, 1.44], [5.18, F2_Y + 1.10, -18.72], M.pillarMarbleMat);
  box(staticG, [0.20, 1.08, 1.38], [3.04, F2_Y + 0.54, -18.72], M.whitePlasterMat);
  box(staticG, [0.26, 0.07, 1.44], [3.04, F2_Y + 1.10, -18.72], M.pillarMarbleMat);

  // Gleaming stainless-steel chrome handrails on BOTH sides of Flight 1 & Flight 2
  rodBetween(staticG, [7.33, 0.96, zBot], [7.33, midY + 0.96, zTop], 0.025, M.chromeMat, 8);
  rodBetween(staticG, [5.40, 0.96, zBot], [5.40, midY + 0.96, zTop], 0.025, M.chromeMat, 8);
  rodBetween(staticG, [5.05, midY + 0.96, zTop], [5.05, F2_Y + 0.96, zBot], 0.025, M.chromeMat, 8);
  rodBetween(staticG, [3.17, midY + 0.96, zTop], [3.17, F2_Y + 0.96, zBot], 0.025, M.chromeMat, 8);

  // Warm outdoor stairwell bollard sconces lighting Flight 1 & Mid-Landing
  for (const [lx, ly, lz] of [[7.46, 1.30, zBot - 0.2], [5.25, midY + 1.15, zLandBack + 0.12]]) {
    box(staticG, [0.16, 0.22, 0.16], [lx, ly, lz], M.goldAccentMat);
    box(staticG, [0.12, 0.14, 0.12], [lx, ly + 0.14, lz], M.warmLedMat, { castShadow: false });
  }

  // D) COMPACT COVERED 2F STAIR ENTRANCE VESTIBULE (`x = 1.6..5.24, z = -18.2..-14.8, y = F2_Y = 5.05m`)
  // Opens IMMEDIATELY West into the single authentic 2F Prayer Hall double door (`lz = -16.75`) — NO oversized fake 2F balcony!
  box(staticG, [3.74, 0.22, 3.62], [3.42, F2_Y - 0.11, -16.50], M.safFloorMat);
  // Solid enclosed low masonry + grilled-window-style framed vestibule walls keeping 2F entry sleek, shaded & realistic
  // South parapet closing off the flat 1-story Veranda roof completely (`z = -14.80`)
  box(staticG, [3.70, 1.18, 0.22], [3.42, F2_Y + 0.59, -14.80], M.whitePlasterMat);
  box(staticG, [3.76, 0.07, 0.28], [3.42, F2_Y + 1.20, -14.80], M.pillarMarbleMat);
  // East parapet wall enclosing landing (`x = 5.18, z = -18.2..-14.8`)
  box(staticG, [0.22, 1.18, 3.54], [5.18, F2_Y + 0.59, -16.50], M.whitePlasterMat);
  box(staticG, [0.28, 0.07, 3.60], [5.18, F2_Y + 1.20, -16.50], M.pillarMarbleMat);
  // North-West short parapet stub between Mosque East wall (`1.6`) and top of Flight 2 (`3.04`)
  box(staticG, [1.54, 1.18, 0.22], [2.32, F2_Y + 0.59, -18.16], M.whitePlasterMat);
  box(staticG, [1.60, 0.07, 0.28], [2.32, F2_Y + 1.20, -18.16], M.pillarMarbleMat);
  // Corner piers supporting neat covered flat concrete canopy over 2F entrance landing
  for (const [px, pz] of [[5.18, -14.80], [5.18, -18.16], [3.04, -18.16], [3.04, -14.80]]) {
    box(staticG, [0.24, 2.75, 0.24], [px, F2_Y + 1.375, pz], M.whitePlasterMat);
  }
  box(staticG, [4.05, 0.22, 3.95], [3.46, F2_Y + 2.82, -16.50], M.whitePlasterMat);
  box(staticG, [4.15, 0.16, 4.05], [3.46, F2_Y + 2.98, -16.50], M.emeraldTileMat);
  cylinder(staticG, 0.12, 0.12, 0.04, [3.45, F2_Y + 2.70, -16.55], M.warmLedMat, 10);

  // Stair & Compact 2F Vestibule Colliders (leaving z = -17.6..-19.35 wide open to enter Flight 1!)
  pushCol(7.35, 7.64, zLandBack - 0.12, zBot + 0.06, 0, 4.2); // East outer wall of Flight 1
  pushCol(2.90, 7.64, zLandBack - 0.16, zLandBack + 0.14, 0, 4.6); // North back wall of Mid-Landing
  pushCol(2.90, 3.16, zLandBack - 0.12, -18.08, 2.2, 6.9); // West wall of Flight 2 + upper bridge
  pushCol(5.06, 5.34, zTop - 0.04, zBot + 0.10, 0, 6.4); // Center divider between Flight 1 & Flight 2
  pushCol(5.06, 5.34, zBot, -18.02, 4.8, 6.4); // East upper bridge guard wall
  pushCol(1.55, 5.32, -14.94, -14.66, 4.90, 8.2); // South vestibule barrier closing off inaccessible 1F veranda roof!
  pushCol(5.05, 5.34, -18.28, -14.68, 4.90, 8.2); // East vestibule wall
  pushCol(1.55, 3.16, -18.28, -18.02, 4.90, 8.2); // North-West vestibule stub wall

  // E) IMAM & MUAZZIN RESIDENTIAL QUARTERS (heritage cream stucco, brick damp-plinth, emerald roof parapet, framed teak windows & warm porch sconce!)
  const iqX0 = 12.2, iqX1 = 20.4, iqZ0 = -16.8, iqZ1 = -11.4;
  const iqCX = (iqX0 + iqX1) * 0.5;
  const iqCZ = (iqZ0 + iqZ1) * 0.5;
  const iqW = iqX1 - iqX0;
  const iqD = iqZ1 - iqZ0;
  box(staticG, [iqW, 3.55, iqD], [iqCX, 1.82, iqCZ], M.whitePlasterMat);
  box(staticG, [iqW + 0.16, 0.44, iqD + 0.16], [iqCX, 0.22, iqCZ], M.redBrickMat || M.concreteGreyMat);
  box(staticG, [iqW + 0.34, 0.18, iqD + 0.34], [iqCX, 3.66, iqCZ], M.whitePlasterMat);
  // Crisp low parapet wall + emerald glazed trim crowning Imam Quarters roof
  box(staticG, [iqW + 0.22, 0.42, 0.18], [iqCX, 3.92, iqZ1 + 0.04], M.whitePlasterMat);
  box(staticG, [iqW + 0.22, 0.42, 0.18], [iqCX, 3.92, iqZ0 - 0.04], M.whitePlasterMat);
  box(staticG, [0.18, 0.42, iqD + 0.22], [iqX0 - 0.04, 3.92, iqCZ], M.whitePlasterMat);
  box(staticG, [0.18, 0.42, iqD + 0.22], [iqX1 + 0.04, 3.92, iqCZ], M.whitePlasterMat);
  box(staticG, [iqW + 0.30, 0.10, iqD + 0.30], [iqCX, 4.15, iqCZ], M.emeraldTileMat);
  box(staticG, [iqW - 0.16, 0.06, iqD - 0.16], [iqCX, 3.76, iqCZ], M.concreteGreyMat);
  for (const wxQ of [13.8, 18.8]) {
    box(staticG, [1.40, 1.48, 0.08], [wxQ, 1.85, iqZ1 + 0.03], M.whitePlasterMat);
    box(staticG, [1.22, 1.32, 0.14], [wxQ, 1.85, iqZ1 + 0.04], M.carvedTeakMat);
    box(staticG, [0.05, 1.28, 0.17], [wxQ, 1.85, iqZ1 + 0.05], M.darkMetalMat);
    box(staticG, [1.18, 0.05, 0.17], [wxQ, 1.85, iqZ1 + 0.05], M.darkMetalMat);
    box(staticG, [1.50, 0.10, 0.24], [wxQ, 1.14, iqZ1 + 0.10], M.whitePlasterMat);
    box(staticG, [1.52, 0.11, 0.40], [wxQ, 2.61, iqZ1 + 0.18], M.whitePlasterMat);
  }
  box(staticG, [1.52, 2.38, 0.08], [16.3, 1.24, iqZ1 + 0.03], M.whitePlasterMat);
  box(staticG, [1.32, 2.25, 0.14], [16.3, 1.22, iqZ1 + 0.04], M.teakWoodMat);
  box(staticG, [1.80, 0.11, 0.78], [16.3, 2.50, iqZ1 + 0.36], M.emeraldPaintMat);
  cylinder(staticG, 0.09, 0.09, 0.08, [16.3, 2.40, iqZ1 + 0.42], M.warmLedMat, 8);
  pushCol(iqX0 - 0.15, iqX1 + 0.15, iqZ0 - 0.15, iqZ1 + 0.15, 0, 4.2);

  // F) NORTH-EAST WASHROOM & TOILET BLOCK + Overhead Ribbed Water Storage Tank & PVC Downpipe
  const wrX0 = 11.4, wrX1 = 20.4, wrZ0 = -24.8, wrZ1 = -20.6;
  const wrCX = (wrX0 + wrX1) * 0.5;
  const wrCZ = (wrZ0 + wrZ1) * 0.5;
  const wrW = wrX1 - wrX0;
  const wrD = wrZ1 - wrZ0;
  box(staticG, [wrW, 3.15, wrD], [wrCX, 1.62, wrCZ], M.whitePlasterMat);
  box(staticG, [wrW + 0.26, 0.18, wrD + 0.26], [wrCX, 3.24, wrCZ], M.whitePlasterMat);
  box(staticG, [wrW + 0.24, 0.26, wrD + 0.24], [wrCX, 3.44, wrCZ], M.emeraldTileMat);
  box(staticG, [wrW - 0.20, 0.06, wrD - 0.20], [wrCX, 3.34, wrCZ], M.concreteGreyMat);
  box(staticG, [wrW, 1.15, 0.06], [wrCX, 0.62, wrZ1 + 0.04], M.dadoTileMat);
  for (let c = 0; c < 5; c++) {
    const cx = wrX0 + 1.15 + c * 1.68;
    box(staticG, [1.02, 2.16, 0.06], [cx, 1.15, wrZ1 + 0.03], M.whitePlasterMat);
    box(staticG, [0.88, 2.05, 0.10], [cx, 1.12, wrZ1 + 0.05], M.teakWoodMat);
    box(staticG, [0.46, 0.20, 0.08], [cx, 2.52, wrZ1 + 0.04], M.darkMetalMat); // Upper bathroom louver vent
  }
  // Authentic Bangladeshi overhead dark ribbed rooftop water tank (2,000L style, no brand text) on low brick stand + pipe
  const wtX = wrX1 - 1.65, wtZ = wrCZ;
  box(staticG, [1.55, 0.36, 1.55], [wtX, 3.54, wtZ], M.redBrickMat || M.concreteGreyMat);
  cylinder(staticG, 0.66, 0.68, 1.38, [wtX, 4.41, wtZ], M.darkMetalMat, 16);
  for (const ry of [4.02, 4.38, 4.74]) {
    cylinder(staticG, 0.71, 0.71, 0.06, [wtX, ry, wtZ], M.darkMetalMat, 16);
  }
  cylinder(staticG, 0.28, 0.30, 0.14, [wtX, 5.16, wtZ], M.darkMetalMat, 12);
  cylinder(staticG, 0.036, 0.036, 2.6, [wtX - 0.76, 2.4, wrZ1 + 0.10], M.concreteGreyMat, 6);
  pushCol(wrX0 - 0.15, wrX1 + 0.15, wrZ0 - 0.15, wrZ1 + 0.15, 0, 3.6);
}
