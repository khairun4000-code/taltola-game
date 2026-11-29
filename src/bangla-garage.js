import * as THREE from 'three';
import { TALTOLA_HOUSE_OFFSET } from './khulna-geo.js';

export const GARAGE_WORLD_POS = {
  x: TALTOLA_HOUSE_OFFSET.x - 13.5, // 50.5 (west side of Taltola Hospital Cross Rd at x = 64.0)
  y: 0.0,
  z: TALTOLA_HOUSE_OFFSET.z + 16.0, // 238.0 (across & slightly south of Taltola House gate)
};
export const GARAGE_FACING_YAW = Math.PI * 0.5; // Front open bay faces +X straight toward street

function createCorrugatedTinTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#476885';
  ctx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#2c4358');
    grad.addColorStop(0.35, '#648bad');
    grad.addColorStop(0.55, '#7fa6c7');
    grad.addColorStop(1, '#263a4d');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, 512);
  }
  // Subtle monsoon rust & weathered zinc mottling along sheet overlaps
  for (let y = 128; y < 512; y += 128) {
    ctx.fillStyle = 'rgba(20, 26, 32, 0.35)';
    ctx.fillRect(0, y - 2, 512, 4);
    ctx.fillStyle = 'rgba(130, 68, 32, 0.24)';
    ctx.fillRect(0, y + 2, 512, 8);
  }
  let s = 91823;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(122, 62, 28, 0.14)' : 'rgba(220, 232, 244, 0.10)';
    ctx.fillRect(rnd() * 512, rnd() * 512, 8 + rnd() * 24, 14 + rnd() * 48);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createGarageFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#53585f';
  ctx.fillRect(0, 0, 512, 512);

  let s = 44217;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 240; i++) {
    const shade = 65 + Math.floor(rnd() * 38);
    ctx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 5}, 0.22)`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 6 + rnd() * 26, 6 + rnd() * 26);
  }
  // Concrete slab expansion joints
  ctx.strokeStyle = 'rgba(26, 29, 34, 0.55)';
  ctx.lineWidth = 3;
  for (let k = 128; k < 512; k += 128) {
    ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(512, k); ctx.stroke();
  }
  // Dark grease & engine oil stains near center bay
  for (let i = 0; i < 16; i++) {
    const ox = 170 + rnd() * 172;
    const oy = 110 + rnd() * 280;
    const r = 16 + rnd() * 34;
    const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, r);
    g.addColorStop(0, 'rgba(12, 14, 17, 0.58)');
    g.addColorStop(1, 'rgba(12, 14, 17, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ox, oy, r, 0, Math.PI * 2); ctx.fill();
  }
  // Yellow-black hazard border around repair bay
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 10;
  ctx.strokeRect(72, 48, 368, 412);
  ctx.strokeStyle = '#18181b';
  ctx.setLineDash([18, 18]);
  ctx.lineWidth = 10;
  ctx.strokeRect(72, 48, 368, 412);
  ctx.setLineDash([]);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGarageSignboardTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Authentic vibrant Bangladeshi flex banner background (deep emerald & crimson header + golden frame)
  const bg = ctx.createLinearGradient(0, 0, 1024, 256);
  bg.addColorStop(0, '#072b22');
  bg.addColorStop(0.5, '#0b3b2f');
  bg.addColorStop(1, '#07261e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 236);

  // Top crimson ribbon
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(22, 20, 980, 44);
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ খোলা প্রতিদিন সকাল ৮টা - রাত ১১টা · প্রোঃ মোঃ করিম মিস্ত্রী (খুলনা) ★', 512, 50);

  // Main Bengali Workshop Name
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('ভাই ভাই অটোমোবাইলস অ্যান্ড বাইক কেয়ার', 512, 122);

  // English sub-title
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('BHAI BHAI AUTO & BIKE GARAGE · REPAIR & MODIFICATION', 512, 168);

  // Strict Car & Bike Only Policy Strip
  ctx.fillStyle = '#064e3b';
  ctx.fillRect(48, 186, 928, 44);
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 186, 928, 44);
  ctx.fillStyle = '#ecfdf5';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('এখানে শুধুমাত্র প্রাইভেট কার ও মোটরসাইকেল মেরামত ও মডিফাই করা হয় (NO BUS / TRUCK / RICKSHAW)', 512, 215);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createWallPlasterTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cfc9be';
  ctx.fillRect(0, 0, 512, 512);
  // Lower teal/grey oil-proof dado paint (classic BD workshop wall!)
  ctx.fillStyle = '#2d4746';
  ctx.fillRect(0, 290, 512, 222);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 282, 512, 10);

  let s = 7731;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(38, 34, 28, ${0.04 + rnd() * 0.08})`;
    ctx.fillRect(rnd() * 512, rnd() * 512, 6 + rnd() * 34, 6 + rnd() * 24);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRollingShutterTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5b6572';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = '#47505b';
    ctx.fillRect(0, y, 256, 7);
    ctx.fillStyle = '#737f8f';
    ctx.fillRect(0, y + 7, 256, 5);
    ctx.fillStyle = '#333a42';
    ctx.fillRect(0, y + 12, 256, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export function buildBangladeshiGarage(parent) {
  const group = new THREE.Group();
  group.name = 'BangladeshiAutoBikeGarage';
  group.position.set(GARAGE_WORLD_POS.x, GARAGE_WORLD_POS.y, GARAGE_WORLD_POS.z);
  group.rotation.y = GARAGE_FACING_YAW; // Local +Z = street-facing front!
  parent.add(group);

  const tinTex = createCorrugatedTinTexture();
  const floorTex = createGarageFloorTexture();
  const signTex = createGarageSignboardTexture();
  const wallTex = createWallPlasterTexture();
  const shutterTex = createRollingShutterTexture();

  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.88, metalness: 0.05 });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x5c6168, roughness: 0.90, metalness: 0.02 });
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.86, metalness: 0.04 });
  const tinMat = new THREE.MeshStandardMaterial({ map: tinTex, roughness: 0.48, metalness: 0.55, side: THREE.DoubleSide });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x22272f, roughness: 0.45, metalness: 0.72 });
  const liftRedMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.36, metalness: 0.45 });
  const shutterMat = new THREE.MeshStandardMaterial({ map: shutterTex, roughness: 0.48, metalness: 0.58 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.88, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.82 });
  const drumBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42, metalness: 0.48 });
  const drumRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.48 });
  const woodBenchMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.82, metalness: 0.02 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xf0f9ff });

  // Dimensions (Local coords: +Z is front street entrance, X is width [-5.6..+5.6], Z is depth [-4.6..+4.6])
  const W = 10.6;
  const D = 8.8;
  const wallH = 3.9;

  // 1. Concrete workshop slab + sloped front entrance apron meeting Taltola Hospital Cross Rd
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W, 0.14, D), floorMat);
  slab.position.set(0, -0.05, 0);
  slab.receiveShadow = true;
  group.add(slab);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.10, 6.2), apronMat);
  apron.position.set(0, -0.04, D * 0.5 + 3.0);
  apron.receiveShadow = true;
  group.add(apron);

  // Ramp slope lip so cars/bikes drive onto slab smoothly
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.06, 1.4), apronMat);
  ramp.position.set(0, 0.0, D * 0.5 + 0.5);
  ramp.rotation.x = 0.025;
  ramp.receiveShadow = true;
  group.add(ramp);

  // 2. Back wall & two side walls (brick + plaster + teal dado)
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, wallH, 0.28), wallMat);
  backWall.position.set(0, wallH * 0.5, -D * 0.5);
  backWall.castShadow = true;
  backWall.receiveShadow = true;
  group.add(backWall);

  for (const sx of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH, D), wallMat);
    sideWall.position.set(sx * (W * 0.5), wallH * 0.5, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    group.add(sideWall);

    // Front concrete gate piers framing the wide 7.2m open bay
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.55, wallH, 0.42), wallMat);
    pier.position.set(sx * (W * 0.5 - 0.78), wallH * 0.5, D * 0.5);
    pier.castShadow = true;
    pier.receiveShadow = true;
    group.add(pier);
  }

  // 3. Rolled-up Bangladeshi steel rolling shutter box + retracted curtain over drive-in bay
  const shutterHeader = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.58, 0.36), shutterMat);
  shutterHeader.position.set(0, wallH - 0.30, D * 0.5);
  group.add(shutterHeader);

  const shutterDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 7.5, 12), steelMat);
  shutterDrum.rotation.z = Math.PI * 0.5;
  shutterDrum.position.set(0, wallH - 0.20, D * 0.5 + 0.14);
  group.add(shutterDrum);

  // 4. Sloped Corrugated Tin Shed Roof (ঢেউটিন চাল) + front awning overhang + welded steel angle trusses
  const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, 0.08, D + 2.1), tinMat);
  roof.position.set(0, wallH + 0.28, 0.65);
  roof.rotation.x = 0.075; // Slopes back slightly toward rear drain + raised front overhang!
  roof.castShadow = true;
  roof.receiveShadow = true;
  group.add(roof);

  for (const tz of [-D * 0.45, 0, D * 0.45]) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.12, 0.12), steelMat);
    truss.position.set(0, wallH + 0.04, tz);
    group.add(truss);
  }
  for (const sx of [-3.6, 3.6]) {
    const awArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 1.8), steelMat);
    awArm.position.set(sx, wallH - 0.05, D * 0.5 + 0.85);
    awArm.rotation.x = 0.075;
    group.add(awArm);
  }

  // 5. Prominent Bilingual Bangladeshi Garage Signboard ("ভাই ভাই অটোমোবাইলস অ্যান্ড বাইক কেয়ার")
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.72, 0.14), steelMat);
  signFrame.position.set(0, wallH + 0.98, D * 0.5 + 0.92);
  group.add(signFrame);

  const signBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(7.55, 1.54),
    new THREE.MeshBasicMaterial({ map: signTex }),
  );
  signBoard.position.set(0, wallH + 0.98, D * 0.5 + 1.00);
  group.add(signBoard);

  // Overhead shop tube lights (bright zero-shader emissive bars)
  for (const lx of [-2.4, 0, 2.4]) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.10), bulbMat);
    tube.position.set(lx, wallH - 0.14, 0.2);
    group.add(tube);
  }

  // 6. Red 2-Post Hydraulic Lift Columns (wide 4.2m clearance between posts so cars & bikes enter cleanly!)
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.35, 0.28), liftRedMat);
    post.position.set(sx * 2.25, 1.67, -0.35);
    post.castShadow = true;
    group.add(post);

    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.46), steelMat);
    basePlate.position.set(sx * 2.25, 0.025, -0.35);
    group.add(basePlate);

    const liftCarriage = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.34), steelMat);
    liftCarriage.position.set(sx * 2.15, 0.65, -0.35);
    group.add(liftCarriage);
  }

  // 7. Authentic Bangladeshi Workshop Interior Props along back & side walls (out of driving path!)
  // Corner 200L Oil Drums (Blue & Red)
  const drumSpecs = [
    [-4.35, -3.55, drumBlueMat],
    [-3.68, -3.65, drumRedMat],
    [-4.45, -2.85, drumBlueMat],
  ];
  for (const [dx, dz, dMat] of drumSpecs) {
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.30, 0.88, 16), dMat);
    drum.position.set(dx, 0.44, dz);
    drum.castShadow = true;
    group.add(drum);
  }

  // Steel Tool Workbench + Red Mechanic Tool Cabinet against back wall
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.86, 0.72), woodBenchMat);
  bench.position.set(0.2, 0.43, -3.95);
  group.add(bench);
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.58), liftRedMat);
  cabinet.position.set(-1.75, 0.58, -3.95);
  group.add(cabinet);
  const pegboard = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.95, 0.06), steelMat);
  pegboard.position.set(0.2, 1.55, -4.24);
  group.add(pegboard);

  // Red Air Compressor Tank near right wall
  const compTank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.84, 14), liftRedMat);
  compTank.rotation.z = Math.PI * 0.5;
  compTank.position.set(4.15, 0.32, -2.95);
  group.add(compTank);
  const compMotor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.28), steelMat);
  compMotor.position.set(4.15, 0.64, -2.95);
  group.add(compMotor);

  // Spare Tires & Alloy Rims on steel wall rack (right side)
  for (let i = 0; i < 4; i++) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.11, 10, 18), rubberMat);
    tire.position.set(4.45, 0.38 + (i % 2) * 0.58, 0.2 + Math.floor(i / 2) * 0.62);
    tire.rotation.y = Math.PI * 0.5;
    group.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 12), rimMat);
    rim.rotation.z = Math.PI * 0.5;
    rim.position.copy(tire.position);
    group.add(rim);
  }

  // 8. Interactive Glowing Repair Bay Ring Marker at Bay Center (local 0, 0.03, 0.1)
  const bayRingMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bayRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.65, 36), bayRingMat);
  bayRing.rotation.x = -Math.PI * 0.5;
  bayRing.position.set(0, 0.03, 0.2);
  group.add(bayRing);

  const bayChevron = new THREE.Mesh(new THREE.RingGeometry(0.65, 0.80, 3), bayRingMat);
  bayChevron.rotation.x = -Math.PI * 0.5;
  bayChevron.rotation.z = Math.PI * 0.5;
  bayChevron.position.set(0, 0.03, 0.2);
  group.add(bayChevron);

  const bayWorldCenter = new THREE.Vector3(GARAGE_WORLD_POS.x, 0, GARAGE_WORLD_POS.z);

  // World-space solid wall collision AABBs [minX, maxX, minZ, maxZ, maxY]
  // Notice rotated +90° Y: local Z -> world +X, local X -> world -Z!
  const colliders = [];
  function addLocalBoxCollider(lxMin, lxMax, lzMin, lzMax, maxY = wallH) {
    // Transform corners (lx, lz) with rotY = +PI/2 around (GARAGE_WORLD_POS.x, GARAGE_WORLD_POS.z)
    const corners = [
      [lxMin, lzMin], [lxMax, lzMin], [lxMax, lzMax], [lxMin, lzMax],
    ].map(([lx, lz]) => [
      GARAGE_WORLD_POS.x + lz,
      GARAGE_WORLD_POS.z - lx,
    ]);
    const xs = corners.map((c) => c[0]);
    const zs = corners.map((c) => c[1]);
    colliders.push([Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), maxY]);
  }
  addLocalBoxCollider(-W * 0.5 - 0.22, W * 0.5 + 0.22, -D * 0.5 - 0.22, -D * 0.5 + 0.22); // Back wall
  addLocalBoxCollider(-W * 0.5 - 0.22, -W * 0.5 + 0.22, -D * 0.5, D * 0.5); // Left wall
  addLocalBoxCollider(W * 0.5 - 0.22, W * 0.5 + 0.22, -D * 0.5, D * 0.5);   // Right wall
  addLocalBoxCollider(-W * 0.5, -W * 0.5 + 1.55, D * 0.5 - 0.25, D * 0.5 + 0.25); // Left front pier
  addLocalBoxCollider(W * 0.5 - 1.55, W * 0.5, D * 0.5 - 0.25, D * 0.5 + 0.25);   // Right front pier

  function applyCollisions(pos, radius = 0.45, footY = 0) {
    if (footY > wallH + 0.5) return false;
    let hit = false;
    for (let i = 0; i < colliders.length; i++) {
      const [minX, maxX, minZ, maxZ] = colliders[i];
      if (pos.x + radius > minX && pos.x - radius < maxX && pos.z + radius > minZ && pos.z - radius < maxZ) {
        const dL = (pos.x + radius) - minX;
        const dR = maxX - (pos.x - radius);
        const dT = (pos.z + radius) - minZ;
        const dB = maxZ - (pos.z - radius);
        const m = Math.min(dL, dR, dT, dB);
        if (m === dL) pos.x = minX - radius;
        else if (m === dR) pos.x = maxX + radius;
        else if (m === dT) pos.z = minZ - radius;
        else pos.z = maxZ + radius;
        hit = true;
      }
    }
    return hit;
  }

  function isNearBay(pos, maxDist = 5.4) {
    if (!pos) return false;
    const dx = pos.x - bayWorldCenter.x;
    const dz = pos.z - bayWorldCenter.z;
    return (dx * dx + dz * dz) <= maxDist * maxDist;
  }

  function update(timeSec = 0, allowed = true) {
    const pulse = 0.55 + 0.35 * Math.sin(timeSec * 3.8);
    bayRingMat.color.setHex(allowed ? 0x22c55e : 0xef4444);
    bayRingMat.opacity = pulse;
  }

  // Synthesized Bangladeshi Mechanic SFX (impact wrench, paint mist, upgrade chime)
  let sfxCtx = null;
  function ensureSfxCtx() {
    if (sfxCtx) return sfxCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    sfxCtx = new AC();
    if (sfxCtx.state === 'suspended') sfxCtx.resume().catch(() => {});
    return sfxCtx;
  }

  function playRepairSfx() {
    try {
      const ctx = ensureSfxCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190 + (i % 2) * 35, now + i * 0.08);
        g.gain.setValueAtTime(0.08, now + i * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.065);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.07);
      }
    } catch {}
  }

  function playPaintSfx() {
    try {
      const ctx = ensureSfxCtx();
      if (!ctx) return;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.28), ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 3400;
      const g = ctx.createGain();
      g.gain.value = 0.14;
      src.connect(filt).connect(g).connect(ctx.destination);
      src.start();
    } catch {}
  }

  function playUpgradeSfx() {
    try {
      const ctx = ensureSfxCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.055);
        g.gain.setValueAtTime(0.09, now + i * 0.055);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.18);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + i * 0.055);
        osc.stop(now + i * 0.055 + 0.19);
      });
    } catch {}
  }

  return {
    group,
    bayWorldCenter,
    bayHeading: GARAGE_FACING_YAW,
    isNearBay,
    applyCollisions,
    update,
    playRepairSfx,
    playPaintSfx,
    playUpgradeSfx,
  };
}
