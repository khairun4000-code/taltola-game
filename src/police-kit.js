import * as THREE from 'three';

let _bdFlagTex = null;
export function getBangladeshFlagTexture() {
  if (_bdFlagTex) return _bdFlagTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 308;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#006a4e';
  ctx.fillRect(0, 0, c.width, c.height);
  // Subtle fabric weave sheen
  const weave = ctx.createLinearGradient(0, 0, c.width, c.height);
  weave.addColorStop(0, 'rgba(255,255,255,0.06)');
  weave.addColorStop(0.5, 'rgba(0,0,0,0)');
  weave.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = weave;
  ctx.fillRect(0, 0, c.width, c.height);
  // Proportioned red disc slightly toward hoist (9/20)
  ctx.fillStyle = '#f42a41';
  ctx.beginPath();
  ctx.arc(230, 154, 96, 0, Math.PI * 2);
  ctx.fill();
  _bdFlagTex = new THREE.CanvasTexture(c);
  _bdFlagTex.colorSpace = THREE.SRGBColorSpace;
  _bdFlagTex.anisotropy = 8;
  return _bdFlagTex;
}

const _plateTexCache = new Map();
function createRedGovPlateTexture(line1, line2) {
  const key = `${line1}|${line2}`;
  if (_plateTexCache.has(key)) return _plateTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#991b1b');
  bg.addColorStop(1, '#6b1212');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 14;
  ctx.strokeRect(12, 12, 488, 232);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 464, 208);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.fillText(line1, 256, 92);
  ctx.font = 'bold 68px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.fillText(line2, 256, 174);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _plateTexCache.set(key, tex);
  return tex;
}

let _policeDoorTex = null;
function getPoliceFrontDoorCrestTex() {
  if (_policeDoorTex) return _policeDoorTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  // Metallic gold outer crest ring
  ctx.save();
  ctx.translate(256, 208);
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(0, 0, 146, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#fef08a';
  ctx.stroke();

  // Deep royal navy ring
  ctx.fillStyle = '#0f2347';
  ctx.beginPath();
  ctx.arc(0, 0, 124, 0, Math.PI * 2);
  ctx.fill();

  // Crimson inner field + BD green core
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(0, 0, 82, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#047857';
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();

  // Golden star emblem
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 34 : 14;
    ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();

  // Outer curved text
  ctx.fillStyle = '#fef9c3';
  ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BANGLADESH', 0, -98);
  ctx.fillText('POLICE', 0, 100);
  ctx.restore();

  // VIP ESCORT bold banner below crest
  ctx.fillStyle = 'rgba(12, 24, 52, 0.92)';
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(76, 376, 360, 74, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 42px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VIP ESCORT', 256, 415);

  _policeDoorTex = new THREE.CanvasTexture(c);
  _policeDoorTex.colorSpace = THREE.SRGBColorSpace;
  _policeDoorTex.anisotropy = 8;
  return _policeDoorTex;
}

const _rearDoorTexCache = new Map();
function getPoliceRearDoorTex(isWhiteBody) {
  if (_rearDoorTexCache.has(isWhiteBody)) return _rearDoorTexCache.get(isWhiteBody);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  // Diagonal red-navy-gold tactical sash
  ctx.fillStyle = isWhiteBody ? '#0e234b' : '#1e3a8a';
  ctx.fillRect(16, 44, 480, 152);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(16, 44, 480, 18);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(16, 180, 480, 16);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px "Noto Sans Bengali", "Hind Siliguri", Arial, sans-serif';
  ctx.fillText('পুলিশ', 256, 108);
  ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText('BANGLADESH POLICE', 256, 158);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _rearDoorTexCache.set(isWhiteBody, tex);
  return tex;
}

let _govSealTex = null;
function getGovSealTex() {
  if (_govSealTex) return _govSealTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);
  // Gold laurel outer ring
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 0, 196, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#b91c1c';
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ca8a04';
  ctx.beginPath();
  ctx.arc(0, 0, 174, 0, Math.PI * 2);
  ctx.stroke();

  // Inner red disc + map/emblem motif
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#047857';
  ctx.beginPath();
  ctx.arc(0, 0, 76, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, -10, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-28, 22, 56, 10);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px "Noto Sans Bengali", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('গণপ্রজাতন্ত্রী বাংলাদেশ', 0, -132);
  ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
  ctx.fillText('GOVT · VIP', 0, 146);
  ctx.restore();

  _govSealTex = new THREE.CanvasTexture(c);
  _govSealTex.colorSpace = THREE.SRGBColorSpace;
  _govSealTex.anisotropy = 8;
  return _govSealTex;
}

let _hoodPoliceTexCache = new Map();
function getHoodPoliceTex(colorHex = '#ffffff') {
  if (_hoodPoliceTexCache.has(colorHex)) return _hoodPoliceTexCache.get(colorHex);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 160);
  const isDarkInk = /^#[0-5]/i.test(colorHex);
  ctx.font = '900 106px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = isDarkInk ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.62)';
  ctx.shadowBlur = 8;
  if (isDarkInk) {
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 5;
    ctx.strokeText('POLICE', 256, 84);
  }
  ctx.fillStyle = colorHex;
  ctx.fillText('POLICE', 256, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _hoodPoliceTexCache.set(colorHex, tex);
  return tex;
}

/**
 * Raycast against opaque exterior car meshes and build a curved decal conforming
 * tightly (+offset m along surface normal) to curved door/hood geometry.
 */
function buildProjectedDecal({
  rayTargets,
  parentGroup,
  toLocalInv,
  centerOrigin,
  rayDir,
  uAxis,
  vAxis,
  width,
  height,
  segU = 6,
  segV = 3,
  offset = 0.006,
  texture,
  flipU = false,
  renderOrder = 3,
}) {
  if (!rayTargets.length) return null;
  const raycaster = new THREE.Raycaster();
  raycaster.firstHitOnly = false;
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const cols = segU + 1;
  const rows = segV + 1;
  const probeOrigin = new THREE.Vector3();
  const fallbackNormal = rayDir.clone().negate().normalize();
  const hitNormals = [];

  for (let r = 0; r < rows; r++) {
    const vf = r / segV; // 0 bottom -> 1 top
    for (let c = 0; c < cols; c++) {
      const uf = c / segU; // 0 -> 1
      const ox = (uf - 0.5) * width;
      const oy = (vf - 0.5) * height;
      probeOrigin.copy(centerOrigin).addScaledVector(uAxis, ox).addScaledVector(vAxis, oy);
      raycaster.set(probeOrigin, rayDir);
      const hits = raycaster.intersectObjects(rayTargets, false);
      let chosen = null;
      for (const h of hits) {
        const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
        const mn = (m?.name || '').toLowerCase();
        if (m && (m.transparent || /glass|window|headlight|taillight|shadow/i.test(mn))) continue;
        chosen = h;
        break;
      }
      const pW = new THREE.Vector3();
      const nW = fallbackNormal.clone();
      if (chosen && chosen.distance < 1.6) {
        pW.copy(chosen.point);
        if (chosen.face?.normal) {
          nW.copy(chosen.face.normal).transformDirection(chosen.object.matrixWorld).normalize();
          if (nW.dot(fallbackNormal) < 0) nW.negate();
        }
      } else {
        // Fallback smoothly projects at nominal vehicle outer hull distance
        pW.copy(probeOrigin).addScaledVector(rayDir, 0.52);
      }
      pW.addScaledVector(nW, offset);
      pW.applyMatrix4(toLocalInv);
      positions.push(pW.x, pW.y, pW.z);
      hitNormals.push(nW.clone());
      uvs.push(flipU ? 1 - uf : uf, vf);
    }
  }

  for (let i = 0; i < hitNormals.length; i++) {
    const nL = hitNormals[i].transformDirection(toLocalInv).normalize();
    normals.push(nL.x, nL.y, nL.z);
  }
  const crossUv = new THREE.Vector3().crossVectors(uAxis, vAxis);
  const flipWinding = crossUv.dot(fallbackNormal) < 0;
  for (let r = 0; r < segV; r++) {
    for (let c = 0; c < segU; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      if (flipWinding) {
        indices.push(a, e, b, a, d, e);
      } else {
        indices.push(a, b, e, a, e, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new THREE.MeshPhysicalMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.04,
    roughness: 0.22,
    metalness: 0.16,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'BDPoliceSurfaceDecal';
  mesh.renderOrder = renderOrder;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parentGroup.add(mesh);
  return mesh;
}

function raycastSurfacePoint(rayTargets, origin, dir, fallbackPt) {
  const rc = new THREE.Raycaster(origin, dir);
  const hits = rc.intersectObjects(rayTargets, false);
  for (const h of hits) {
    const m = Array.isArray(h.object.material) ? h.object.material[0] : h.object.material;
    const mn = (m?.name || '').toLowerCase();
    if (m && (m.transparent || /glass|window|headlight|taillight|shadow/i.test(mn))) continue;
    if (h.distance < 1.8) return h.point.clone();
  }
  return fallbackPt.clone();
}

function buildPlateAssembly(line1, line2, width = 0.34, height = 0.165) {
  const grp = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.28 });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.022, height + 0.022, 0.014), frameMat);
  const faceMat = new THREE.MeshStandardMaterial({
    map: createRedGovPlateTexture(line1, line2),
    roughness: 0.28,
    metalness: 0.12,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), faceMat);
  face.position.z = 0.008;
  grp.add(frame, face);
  return grp;
}

export function createBangladeshPoliceKit({
  config,
  bodyTiltGroup,
  orientedWrapper,
  carDoors,
  glossyMaterials = [],
  carShadowMeshes = [],
  policeStrobeUnits = null,
  overrideKitSpec = null,
  getAudioCtx,
  getMasterOut,
}) {
  const kitSpec = overrideKitSpec || config?.policeKit;
  if (!kitSpec) return null;

  bodyTiltGroup.updateMatrixWorld(true);
  orientedWrapper.updateMatrixWorld(true);
  const invBody = new THREE.Matrix4().copy(bodyTiltGroup.matrixWorld).invert();

  // Gather opaque exterior targets for accurate projection (skip heavy interior seats/dash/wheels!)
  const allBodyTargets = [];
  const allPaintTargets = [];
  const skipRayMatRe = /^(int_|.*_int$|leather|stitch|seat|dash|vent|carpet|wood|glass|window|headlight|taillight|wheel|tire|rim|brake|caliper|shadow|decal_int)/i;
  orientedWrapper.traverse((ch) => {
    if (!ch.isMesh || !ch.visible) return;
    if (/CarShadowProxy/i.test(ch.name || '')) return;
    const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
    if (mats.every((m) => m && skipRayMatRe.test(m.name || ''))) return;
    allBodyTargets.push(ch);
    if (mats.some((m) => m && (/carpaint|CarPaint|body|SlateGrayPearl/i.test(m.name || '')))) {
      allPaintTargets.push(ch);
    }
  });
  const decalBodyTargets = allPaintTargets.length ? allPaintTargets : allBodyTargets;
  const getDoorMeshes = (key) => {
    const arr = [];
    const d = carDoors?.[key];
    if (d?.pivot) {
      d.pivot.updateMatrixWorld(true);
      d.pivot.traverse((ch) => {
        if (ch.isMesh && ch.visible) arr.push(ch);
      });
    }
    return arr.length ? arr : decalBodyTargets;
  };

  const toWorldPt = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(bodyTiltGroup.matrixWorld);
  const toWorldDir = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(bodyTiltGroup.matrixWorld).normalize();
  const shadowExtras = [];
  const strobeTargets = []; // { mat, coreMat, phase, sideX }
  const animatedFlags = []; // { mesh, baseX, baseZ }

  const isSedan = kitSpec.variant === 'vip_sedan';
  const isLC300 = kitSpec.variant === 'vip_prado';
  const isWhitePolice = kitSpec.variant === 'white_police';
  const isNavyPolice = kitSpec.variant === 'navy_police';

  // 1. Crisp Surface-Projected Door Badges & "পুলিশ" Decals (attached right inside carDoors pivots when present!)
  const frontDoorZ = isLC300 ? 0.38 : (isSedan ? 0.34 : (isWhitePolice ? 0.32 : 0.35));
  const frontDoorY = isSedan ? 0.67 : (isWhitePolice ? 0.78 : (isLC300 ? 0.90 : 0.86));
  const frontBadgeTex = (isNavyPolice || isWhitePolice) ? getPoliceFrontDoorCrestTex() : getGovSealTex();
  const frontBadgeSz = isSedan ? 0.30 : (isWhitePolice ? 0.35 : (isLC300 ? 0.36 : 0.40));

  for (const [key, side] of [['FL', 1], ['FR', -1]]) {
    const parentDoor = carDoors?.[key]?.pivot || orientedWrapper;
    parentDoor.updateMatrixWorld(true);
    const invDoor = new THREE.Matrix4().copy(parentDoor.matrixWorld).invert();
    const targets = carDoors?.[key]?.pivot ? getDoorMeshes(key) : allBodyTargets;
    buildProjectedDecal({
      rayTargets: targets,
      parentGroup: parentDoor,
      toLocalInv: invDoor,
      centerOrigin: toWorldPt(side * 1.48, frontDoorY, frontDoorZ),
      rayDir: toWorldDir(-side, 0, 0),
      uAxis: toWorldDir(0, 0, -side), // Left door: +Z.. -Z across front; Right door: -Z..+Z mirrored right
      vAxis: toWorldDir(0, 1, 0),
      width: frontBadgeSz,
      height: frontBadgeSz,
      segU: 4,
      segV: 3,
      offset: 0.005,
      texture: frontBadgeTex,
      flipU: false,
    });
  }

  if (isNavyPolice || isWhitePolice) {
    const rearTex = getPoliceRearDoorTex(isWhitePolice);
    const rearDoorY = isWhitePolice ? 0.78 : 0.85;
    const rearDoorZ = isWhitePolice ? -0.72 : -0.68;
    const rearW = isWhitePolice ? 0.58 : 0.64;
    const rearH = isWhitePolice ? 0.29 : 0.32;
    for (const [key, side] of [['RL', 1], ['RR', -1]]) {
      const parentDoor = carDoors?.[key]?.pivot || orientedWrapper;
      parentDoor.updateMatrixWorld(true);
      const invDoor = new THREE.Matrix4().copy(parentDoor.matrixWorld).invert();
      const targets = carDoors?.[key]?.pivot ? getDoorMeshes(key) : allBodyTargets;
      buildProjectedDecal({
        rayTargets: targets,
        parentGroup: parentDoor,
        toLocalInv: invDoor,
        centerOrigin: toWorldPt(side * 1.48, rearDoorY, rearDoorZ),
        rayDir: toWorldDir(-side, 0, 0),
        uAxis: toWorldDir(0, 0, -side),
        vAxis: toWorldDir(0, 1, 0),
        width: rearW,
        height: rearH,
        segU: 5,
        segV: 3,
        offset: 0.005,
        texture: rearTex,
        flipU: false,
      });
    }
  }

  // 2. Curved "POLICE" Hood Stencil (Navy & White Police SUVs)
  if (kitSpec.hoodText) {
    buildProjectedDecal({
      rayTargets: allBodyTargets,
      parentGroup: bodyTiltGroup,
      toLocalInv: invBody,
      centerOrigin: toWorldPt(0, isWhitePolice ? 1.55 : 1.85, 1.56),
      rayDir: toWorldDir(0, -1, 0),
      uAxis: toWorldDir(1, 0, 0), // Reads left-to-right upright when viewed from front looking toward hood/windshield
      vAxis: toWorldDir(0, 0, -1),
      width: isWhitePolice ? 0.82 : 0.88,
      height: isWhitePolice ? 0.25 : 0.27,
      segU: 6,
      segV: 3,
      offset: 0.006,
      texture: getHoodPoliceTex(kitSpec.hoodTextColor || (isWhitePolice ? '#0c2046' : '#ffffff')),
      flipU: false,
    });
  }

  // 3. Official Dhaka Metro Red Number Plates (Front & Rear bumper snapped!)
  if (Array.isArray(kitSpec.plate)) {
    const fBaseZ = isLC300 ? 2.48 : (isSedan ? 2.26 : 2.34);
    if (!kitSpec.skipFrontPlate) {
      const frontPlateY = isSedan ? 0.39 : (isWhitePolice ? 0.48 : (kitSpec.bullbar ? 0.53 : 0.56));
      const fHitW = raycastSurfacePoint(
        allBodyTargets,
        toWorldPt(0, frontPlateY, fBaseZ + 0.55),
        toWorldDir(0, 0, -1),
        toWorldPt(0, frontPlateY, fBaseZ),
      ).applyMatrix4(invBody);
      const frontPlate = buildPlateAssembly(kitSpec.plate[0], kitSpec.plate[1], 0.34, 0.165);
      if (kitSpec.bullbar) frontPlate.scale.setScalar(0.84);
      frontPlate.position.set(0, fHitW.y, fHitW.z + 0.016);
      bodyTiltGroup.add(frontPlate);
    }

    if (!kitSpec.skipRearPlate) {
      const rProbeY = isSedan ? 0.785 : (isWhitePolice ? 0.72 : 0.78);
      const rHitW = raycastSurfacePoint(
        allBodyTargets,
        toWorldPt(0, rProbeY, -(fBaseZ + 0.55)),
        toWorldDir(0, 0, 1),
        toWorldPt(0, rProbeY, -fBaseZ),
      ).applyMatrix4(invBody);
      const rearPlate = buildPlateAssembly(kitSpec.plate[0], kitSpec.plate[1], 0.34, 0.165);
      rearPlate.rotation.y = Math.PI;
      rearPlate.position.set(0, rHitW.y, rHitW.z - 0.016);
      bodyTiltGroup.add(rearPlate);
    }
  }

  // Helper to register flashing LED overlay geometry directly with car.js syncPoliceStrobes()
  const wirePoliceStrobeFlasher = (targetMesh, colorHex, phase, w = 0.36, h = 0.056, d = 0.21) => {
    if (!Array.isArray(policeStrobeUnits)) return;
    const fMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const flashMesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fMat);
    flashMesh.position.copy(targetMesh.position);
    flashMesh.renderOrder = 5;
    flashMesh.visible = false;
    targetMesh.parent?.add(flashMesh);
    policeStrobeUnits.push({ mat: fMat, mesh: flashMesh, phase });
  };

  // 4. 3D Aero Red/Blue Police Lightbar (snapped to roof curvature!)
  const kitGrp = new THREE.Group();
  kitGrp.name = 'BDPoliceHardwareKit';
  bodyTiltGroup.add(kitGrp);

  let flashGlowMat = null;
  let flashGlowMesh = null;
  if (kitSpec.lightbar) {
    const barZ = isWhitePolice ? -0.10 : -0.06;
    const hitL = raycastSurfacePoint(allBodyTargets, toWorldPt(0.46, 2.3, barZ), toWorldDir(0, -1, 0), toWorldPt(0.46, 1.77, barZ)).applyMatrix4(invBody);
    const hitR = raycastSurfacePoint(allBodyTargets, toWorldPt(-0.46, 2.3, barZ), toWorldDir(0, -1, 0), toWorldPt(-0.46, 1.77, barZ)).applyMatrix4(invBody);
    const hitC = raycastSurfacePoint(allBodyTargets, toWorldPt(0, 2.3, barZ), toWorldDir(0, -1, 0), toWorldPt(0, 1.79, barZ)).applyMatrix4(invBody);
    const barBaseY = Math.max(hitL.y, hitR.y, hitC.y) + 0.036;

    const alumMat = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.78, roughness: 0.28 });
    const chromeFootMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 });
    const redDomeMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626,
      emissive: 0xff1118,
      emissiveIntensity: 0.2,
      roughness: 0.12,
      metalness: 0.10,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    const blueDomeMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d4ed8,
      emissive: 0x1d82ff,
      emissiveIntensity: 0.2,
      roughness: 0.12,
      metalness: 0.10,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.88,
    });
    const redCoreMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    const blueCoreMat = new THREE.MeshBasicMaterial({ color: 0x3b9eff });
    glossyMaterials.push(alumMat, chromeFootMat, redDomeMat, blueDomeMat);

    // Roof rails & mounting brackets snapped flush into roof edge
    for (const [sx, hx, hy] of [[1, hitL.x, hitL.y], [-1, hitR.x, hitR.y]]) {
      const footH = Math.max(0.035, (barBaseY - hy) + 0.025);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, footH, 0.22), alumMat);
      foot.position.set(hx, hy + footH * 0.5 - 0.015, barZ);
      kitGrp.add(foot);
      shadowExtras.push(foot);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 0.16), chromeFootMat);
      strap.position.set(sx * 0.49, hy + 0.004, barZ);
      kitGrp.add(strap);
    }

    // Center aluminum bridge + Left Red dome + Right Blue dome
    const centerBridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.086, 0.27), alumMat);
    centerBridge.position.set(0, barBaseY + 0.042, barZ);
    const leftRedPod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.088, 0.27), redDomeMat);
    leftRedPod.position.set(0.33, barBaseY + 0.042, barZ);
    const rightBluePod = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.088, 0.27), blueDomeMat);
    rightBluePod.position.set(-0.33, barBaseY + 0.042, barZ);
    const redCore = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.048, 0.18), redCoreMat);
    redCore.position.copy(leftRedPod.position);
    const blueCore = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.048, 0.18), blueCoreMat);
    blueCore.position.copy(rightBluePod.position);

    // Chrome end-caps
    for (const sx of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.088, 14), chromeFootMat);
      cap.scale.set(0.45, 1, 1);
      cap.position.set(sx * 0.54, barBaseY + 0.042, barZ);
      kitGrp.add(cap);
    }
    kitGrp.add(centerBridge, leftRedPod, rightBluePod, redCore, blueCore);
    shadowExtras.push(centerBridge, leftRedPod, rightBluePod);
    wirePoliceStrobeFlasher(leftRedPod, '#ff1e34', 0, 0.39, 0.068, 0.23);
    wirePoliceStrobeFlasher(rightBluePod, '#1d88ff', 1, 0.39, 0.068, 0.23);
    strobeTargets.push(
      { dome: redDomeMat, core: redCore, phase: 0, colorHex: 0xff1e2d },
      { dome: blueDomeMat, core: blueCore, phase: 1, colorHex: 0x2288ff },
    );

    // Additive ground reflection halo (zero global PointLight shader recompilation!)
    const hc = document.createElement('canvas');
    hc.width = 128;
    hc.height = 128;
    const hctx = hc.getContext('2d');
    const rg = hctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    rg.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    rg.addColorStop(0.42, 'rgba(255, 255, 255, 0.26)');
    rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    hctx.fillStyle = rg;
    hctx.fillRect(0, 0, 128, 128);
    const haloTex = new THREE.CanvasTexture(hc);
    haloTex.colorSpace = THREE.SRGBColorSpace;
    flashGlowMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xff2233,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    flashGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), flashGlowMat);
    flashGlowMesh.rotation.x = -Math.PI * 0.5;
    flashGlowMesh.position.set(0, 0.035, barZ);
    flashGlowMesh.visible = false;
    flashGlowMesh.renderOrder = 2;
    kitGrp.add(flashGlowMesh);
  }

  // 5. Heavy-Duty Steel Front Push Bullbar & Grille Strobes (Police SUVs)
  if (kitSpec.bullbar) {
    const isChrome = kitSpec.bullbar === 'chrome';
    const barMat = new THREE.MeshStandardMaterial({
      color: isChrome ? 0xe5ebf2 : 0x1b2029,
      metalness: isChrome ? 0.94 : 0.45,
      roughness: isChrome ? 0.15 : 0.42,
      envMapIntensity: isChrome ? 1.9 : 1.0,
    });
    glossyMaterials.push(barMat);

    const probeY = isWhitePolice ? 0.56 : 0.66;
    const noseHit = raycastSurfacePoint(allBodyTargets, toWorldPt(0, probeY, 2.9), toWorldDir(0, 0, -1), toWorldPt(0, probeY, 2.34)).applyMatrix4(invBody);
    const barZ = noseHit.z + 0.062;
    const barHalfW = isWhitePolice ? 0.39 : 0.41;
    const barMidY = isWhitePolice ? 0.58 : 0.64;
    const barH = isWhitePolice ? 0.44 : 0.52;
    const crossYs = isWhitePolice ? [0.76, 0.58, 0.40] : [0.85, 0.64, 0.43];

    // Twin vertical uprights + lower skid mount wrapping cleanly back under bumper
    for (const sx of [-1, 1]) {
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.056, barH, 0.095), barMat);
      up.position.set(sx * barHalfW, barMidY, barZ);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.26), barMat);
      brace.position.set(sx * barHalfW, crossYs[2], barZ - 0.11);
      // Outer headlight guard loops on dark navy Fortuner
      if (isChrome) {
        const wingTube = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.036, 0.036), barMat);
        wingTube.position.set(sx * (barHalfW + 0.16), 0.78, barZ - 0.04);
        wingTube.rotation.y = sx * -0.22;
        const wingDrop = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.036), barMat);
        wingDrop.position.set(sx * (barHalfW + 0.30), 0.68, barZ - 0.09);
        kitGrp.add(wingTube, wingDrop);
      }
      kitGrp.add(up, brace);
      shadowExtras.push(up);
    }
    // Upper & lower horizontal heavy steel crossbars
    for (let i = 0; i < crossYs.length; i++) {
      const cy = crossYs[i];
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, barHalfW * 2 + 0.06, 12), barMat);
      tube.rotation.z = Math.PI * 0.5;
      tube.position.set(0, cy, barZ + (i === 1 ? 0.02 : 0));
      kitGrp.add(tube);
      shadowExtras.push(tube);
    }

    // Twin Red & Blue LED Grille Strobe Pods mounted forward on crossbar
    const strobeY = isWhitePolice ? 0.67 : 0.74;
    const strobeRMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0xff1828, emissiveIntensity: 0.25, roughness: 0.15, clearcoat: 1.0 });
    const strobeBMat = new THREE.MeshPhysicalMaterial({ color: 0x1d4ed8, emissive: 0x1d82ff, emissiveIntensity: 0.25, roughness: 0.15, clearcoat: 1.0 });
    const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.042, 16), strobeRMat);
    podL.rotation.x = Math.PI * 0.5;
    podL.position.set(0.21, strobeY, barZ + 0.025);
    const podR = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.042, 16), strobeBMat);
    podR.rotation.x = Math.PI * 0.5;
    podR.position.set(-0.21, strobeY, barZ + 0.025);
    const coreL = new THREE.Mesh(new THREE.CircleGeometry(0.044, 16), new THREE.MeshBasicMaterial({ color: 0xff4040 }));
    coreL.position.set(0.21, strobeY, barZ + 0.048);
    const coreR = new THREE.Mesh(new THREE.CircleGeometry(0.044, 16), new THREE.MeshBasicMaterial({ color: 0x45a3ff }));
    coreR.position.set(-0.21, strobeY, barZ + 0.048);
    kitGrp.add(podL, podR, coreL, coreR);
    wirePoliceStrobeFlasher(podL, '#ff1828', 0, 0.11, 0.09, 0.06);
    wirePoliceStrobeFlasher(podR, '#1d82ff', 1, 0.11, 0.09, 0.06);
    strobeTargets.push(
      { dome: strobeRMat, core: coreL, phase: 0, colorHex: 0xff1e2d },
      { dome: strobeBMat, core: coreR, phase: 1, colorHex: 0x2288ff },
    );

    if (isWhitePolice) {
      // Twin tactical halogen spot lamps mounted inside white SUV bullbar
      const lampLensMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfff5d6, emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.35 });
      for (const sx of [-0.14, 0.14]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.072, 0.048), barMat);
        lamp.position.set(sx, 0.50, barZ + 0.015);
        const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.052), lampLensMat);
        lens.position.set(sx, 0.50, barZ + 0.040);
        kitGrp.add(lamp, lens);
      }
    }
  }

  // 6. VIP Grille Crimson Beacon (LC300 Prado / Camry) & Dash Crimson Beacon (Camry/Corolla VIP)
  if (kitSpec.grilleBeacon) {
    const gProbeY = isSedan ? 0.52 : 0.80;
    const gBaseZ = isSedan ? 2.22 : 2.46;
    const gHit = raycastSurfacePoint(allBodyTargets, toWorldPt(0.18, gProbeY, 2.95), toWorldDir(0, 0, -1), toWorldPt(0.18, gProbeY, gBaseZ)).applyMatrix4(invBody);
    const gMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0xff1e28, emissiveIntensity: 0.3, roughness: 0.12, clearcoat: 1.0 });
    const gPod = new THREE.Mesh(new THREE.CylinderGeometry(isSedan ? 0.045 : 0.054, isSedan ? 0.045 : 0.054, 0.040, 16), gMat);
    gPod.rotation.x = Math.PI * 0.5;
    gPod.position.set(0.18, gHit.y, gHit.z + 0.024);
    const gCore = new THREE.Mesh(new THREE.CircleGeometry(isSedan ? 0.036 : 0.042, 16), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
    gCore.position.set(0.18, gHit.y, gHit.z + 0.046);
    kitGrp.add(gPod, gCore);
    wirePoliceStrobeFlasher(gPod, '#ff1828', 0, 0.10, 0.10, 0.06);
    strobeTargets.push({ dome: gMat, core: gCore, phase: 0, colorHex: 0xff1e2d });
  }
  if (kitSpec.dashBeacon) {
    const dMat = new THREE.MeshPhysicalMaterial({ color: 0xdc2626, emissive: 0xff1e28, emissiveIntensity: 0.35, roughness: 0.12, clearcoat: 1.0 });
    const dPod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.078, 16), dMat);
    dPod.position.set(0.0, 0.96, 0.72);
    const dCore = new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff3d3d }));
    dCore.position.set(0.0, 0.97, 0.72);
    kitGrp.add(dPod, dCore);
    wirePoliceStrobeFlasher(dPod, '#ff1828', 0, 0.10, 0.08, 0.10);
    strobeTargets.push({ dome: dMat, core: dCore, phase: 0, colorHex: 0xff1e2d });
  }

  // 7. Chrome Fender Masts + Waving 3D Bangladesh National Flags (LC300 Dual Flags / Sedan Left Flag)
  const flagSides = kitSpec.dualFlags ? [1, -1] : (kitSpec.leftFlag ? [1] : []);
  if (flagSides.length) {
    const mastMat = new THREE.MeshStandardMaterial({ color: 0xe8eef5, metalness: 0.94, roughness: 0.14 });
    const finialMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.22 });
    const flagMat = new THREE.MeshStandardMaterial({ map: getBangladeshFlagTexture(), roughness: 0.62, metalness: 0.04, side: THREE.DoubleSide });
    glossyMaterials.push(mastMat, finialMat);

    const fXProbe = isLC300 ? 0.84 : 0.77;
    const fZProbe = isLC300 ? 1.68 : 1.48;
    for (const sx of flagSides) {
      const fHit = raycastSurfacePoint(
        allBodyTargets,
        toWorldPt(sx * fXProbe, 1.85, fZProbe),
        toWorldDir(0, -1, 0),
        toWorldPt(sx * fXProbe, isLC300 ? 1.15 : 0.88, fZProbe),
      ).applyMatrix4(invBody);

      const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.028, 10), mastMat);
      baseCollar.position.set(fHit.x, fHit.y + 0.008, fHit.z);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, 0.36, 10), mastMat);
      mast.position.set(fHit.x, fHit.y + 0.18, fHit.z);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), finialMat);
      finial.position.set(fHit.x, fHit.y + 0.37, fHit.z);

      const bannerGeo = new THREE.PlaneGeometry(0.28, 0.17, 7, 2);
      const bPos = bannerGeo.attributes.position;
      const basePts = new Float32Array(bPos.array.length);
      for (let i = 0; i < bPos.count; i++) {
        const bx = bPos.getX(i) + 0.14; // hoist at 0 -> tip at 0.28
        const by = bPos.getY(i);
        const bz = Math.sin((bx / 0.28) * Math.PI * 1.4) * 0.016;
        bPos.setXYZ(i, bx, by, bz);
        basePts[i * 3] = bx;
        basePts[i * 3 + 1] = by;
        basePts[i * 3 + 2] = bz;
      }
      bannerGeo.computeVertexNormals();
      const banner = new THREE.Mesh(bannerGeo, flagMat);
      banner.rotation.y = Math.PI * 0.5;
      banner.position.set(fHit.x, fHit.y + 0.265, fHit.z);
      kitGrp.add(baseCollar, mast, finial, banner);
      animatedFlags.push({ mesh: banner, basePts, side: sx });
    }
  }

  // 8. 2-Tone Police Wail/Yelp Siren WebAudio Synthesizer
  let sirenNodes = null;
  let sirenMode = kitSpec.lightbar ? 'lights' : 'lights'; // 'off' | 'lights' | 'wail'
  let sirenEnabled = false;

  function ensureSirenAudio(on) {
    if (!on) {
      if (sirenNodes) {
        try { sirenNodes.gain.gain.setTargetAtTime(0, sirenNodes.ctx.currentTime, 0.04); } catch {}
      }
      sirenEnabled = false;
      return;
    }
    const ctx = getAudioCtx?.();
    const out = getMasterOut?.();
    if (!ctx || !out) return;
    if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); }
    if (!sirenNodes) {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.value = 1850;
      gain.gain.value = 0;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc1.start();
      osc2.start();
      sirenNodes = { ctx, osc1, osc2, gain };
    }
    sirenEnabled = true;
    try { sirenNodes.gain.gain.setTargetAtTime(0.085, ctx.currentTime, 0.04); } catch {}
  }

  function toggleSirenMode() {
    if (sirenMode === 'off') sirenMode = 'lights';
    else if (sirenMode === 'lights') sirenMode = 'wail';
    else sirenMode = 'off';
    ensureSirenAudio(sirenMode === 'wail');
    return sirenMode;
  }

  function update(dt, speed, isDriving, isAIDriving, headlightsMode) {
    const active = sirenMode !== 'off' && (isDriving || isAIDriving || headlightsMode > 0);
    const tSec = performance.now() * 0.001;

    // 1. Update pulsing red/blue emergency domes & road flash light
    if (strobeTargets.length) {
      let activeColor = 0xff1e2d;
      let anyLit = false;
      for (const st of strobeTargets) {
        const pulse = active
          ? (Math.sin(tSec * (sirenMode === 'wail' ? 26 : 20) + st.phase * Math.PI) > 0.05 ? 1.0 : 0.06)
          : 0.05;
        st.dome.emissiveIntensity = active ? (pulse > 0.5 ? 5.2 : 0.25) : 0.15;
        st.core.visible = active && pulse > 0.5;
        if (active && pulse > 0.5) {
          activeColor = st.colorHex;
          anyLit = true;
        }
      }
      if (flashGlowMesh && flashGlowMat) {
        flashGlowMesh.visible = anyLit;
        if (anyLit) {
          flashGlowMat.color.setHex(activeColor);
          flashGlowMat.opacity = 0.28;
        }
      }
    }

    // 2. Update siren audio wail frequency modulation
    if (sirenEnabled && sirenNodes) {
      if (!isDriving) {
        ensureSirenAudio(false);
      } else {
        const sweep = 0.5 + 0.5 * Math.sin(tSec * 4.2);
        const f1 = 640 + sweep * 560;
        try {
          sirenNodes.osc1.frequency.setTargetAtTime(f1, sirenNodes.ctx.currentTime, 0.025);
          sirenNodes.osc2.frequency.setTargetAtTime(f1 * 1.006, sirenNodes.ctx.currentTime, 0.025);
        } catch {}
      }
    }

    // 3. Animate waving 3D Bangladesh flags cleanly with wind + vehicle speed!
    if (animatedFlags.length) {
      const spd = Math.min(28, Math.abs(speed || 0));
      const waveFreq = 5.5 + spd * 0.75;
      const waveAmp = 0.014 + spd * 0.0014;
      for (const fl of animatedFlags) {
        const pos = fl.mesh.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const bx = fl.basePts[i * 3];
          const frac = Math.min(1, Math.max(0, bx / 0.28));
          const wz = Math.sin(tSec * waveFreq - frac * 5.2 + fl.side) * waveAmp * frac;
          pos.setZ(i, fl.basePts[i * 3 + 2] + wz);
        }
        pos.needsUpdate = true;
      }
    }
  }

  return {
    shadowExtras,
    update,
    toggleSirenMode,
    stopSiren: () => ensureSirenAudio(false),
    getSirenMode: () => sirenMode,
  };
}


const _mdtTexCache = new Map();
function makeMdtScreenTexture(unitLabel) {
  if (_mdtTexCache.has(unitLabel)) return _mdtTexCache.get(unitLabel);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#06111e';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#0c2340';
  ctx.fillRect(0, 0, c.width, 42);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 19px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DMP DISPATCH · ${unitLabel}`, 16, 22);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(422, 12, 74, 18);
  ctx.fillStyle = '#052e16';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LIVE 999', 459, 21);

  ctx.textAlign = 'left';
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 56, 238, 246);
  ctx.fillStyle = '#091b2e';
  ctx.fillRect(16, 56, 238, 246);

  ctx.strokeStyle = '#134e4a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, 290); ctx.lineTo(135, 178); ctx.lineTo(230, 82);
  ctx.moveTo(28, 126); ctx.lineTo(240, 220);
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(135, 178, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(135, 178, 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('SECTOR: KHULNA TALTOLA', 24, 78);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(268, 56, 228, 246);
  ctx.strokeStyle = '#1d4ed8';
  ctx.strokeRect(268, 56, 228, 246);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('ACTIVE ESCORT ROUTE', 280, 80);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '14px monospace';
  ctx.fillText('SPEED: READY', 280, 114);
  ctx.fillText('GPS  : 22.815N 89.567E', 280, 138);
  ctx.fillStyle = '#f87171';
  ctx.fillText('CODE-3: ARMED [L]', 280, 172);
  ctx.fillStyle = '#34d399';
  ctx.fillText('RADIO : CH-04 ENCRYPT', 280, 198);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('DOORS : [O] LOCK/OPEN', 280, 224);
  ctx.fillStyle = '#fde047';
  ctx.fillText('STATUS: VIP ESCORT', 280, 252);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _mdtTexCache.set(unitLabel, tex);
  return tex;
}

function buildMdtAndSirenUnit(pos, unitLabel, yaw = 0) {
  const grp = new THREE.Group();
  grp.name = 'PoliceMDTConsoleUnit';
  grp.position.set(pos[0], pos[1], pos[2]);
  grp.rotation.y = yaw;

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.42, metalness: 0.72 });
  const chromeBtn = new THREE.MeshStandardMaterial({ color: 0xd1d8e0, roughness: 0.22, metalness: 0.88 });
  const mdtTex = makeMdtScreenTexture(unitLabel);

  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.13, 10), darkMetal);
  stalk.position.set(0, -0.06, 0.03);
  stalk.rotation.x = 0.22;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.155, 0.022), darkMetal);
  frame.rotation.x = 0.20;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.215, 0.134),
    new THREE.MeshBasicMaterial({ map: mdtTex }),
  );
  screen.position.set(0, 0, -0.012);
  screen.rotation.y = Math.PI;
  frame.add(screen);

  const sirenBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.044, 0.11), darkMetal);
  sirenBox.position.set(0, -0.115, -0.02);
  const redBtn = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.017, 0.012), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  redBtn.position.set(0.052, -0.113, -0.078);
  const blueBtn = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.017, 0.012), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
  blueBtn.position.set(-0.052, -0.113, -0.078);
  const amberBtn = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.015, 0.012), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  amberBtn.position.set(0, -0.113, -0.078);
  const micKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 8), chromeBtn);
  micKnob.rotation.x = Math.PI * 0.5;
  micKnob.position.set(-0.024, -0.113, -0.080);

  grp.add(stalk, frame, sirenBox, redBtn, blueBtn, amberBtn, micKnob);
  return grp;
}

function buildConcealedVisorStrobeBar(pos, width, policeStrobeUnits) {
  const bar = new THREE.Group();
  bar.name = 'PoliceInnerVisorStrobe';
  bar.position.set(pos[0], pos[1], pos[2]);

  const blackAnodized = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.38, metalness: 0.82 });
  bar.add(new THREE.Mesh(new THREE.BoxGeometry(width, 0.044, 0.092), blackAnodized));

  const half = width * 0.24;
  for (const spec of [
    { x: half, color: '#ff1828', phase: 0 },
    { x: -half, color: '#1d82ff', phase: 1 },
  ]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(width * 0.42, 0.032, 0.098), blackAnodized);
    bezel.position.set(spec.x, 0, 0);
    bar.add(bezel);
    const sMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(spec.color),
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const pod = new THREE.Mesh(new THREE.BoxGeometry(width * 0.38, 0.024, 0.104), sMat);
    pod.position.set(spec.x, 0, 0.002);
    pod.visible = false;
    pod.renderOrder = 5;
    bar.add(pod);
    if (Array.isArray(policeStrobeUnits)) {
      policeStrobeUnits.push({ mat: sMat, mesh: pod, phase: spec.phase });
    }
  }
  return bar;
}

let _crvClusterTex = null;
function getCrvClusterTexture() {
  if (_crvClusterTex) return _crvClusterTex;
  const gc = document.createElement('canvas');
  gc.width = 512;
  gc.height = 192;
  const gx = gc.getContext('2d');
  gx.fillStyle = '#070d16';
  gx.fillRect(0, 0, 512, 192);
  gx.strokeStyle = '#38bdf8';
  gx.lineWidth = 8;
  gx.beginPath(); gx.arc(124, 98, 62, Math.PI * 0.78, Math.PI * 2.2); gx.stroke();
  gx.strokeStyle = '#ef4444';
  gx.beginPath(); gx.arc(388, 98, 62, Math.PI * 0.78, Math.PI * 2.2); gx.stroke();
  gx.fillStyle = '#f8fafc';
  gx.font = 'bold 42px sans-serif';
  gx.textAlign = 'center';
  gx.fillText('0', 124, 110);
  gx.fillText('P', 256, 108);
  gx.font = 'bold 26px sans-serif';
  gx.fillText('0.9', 388, 106);
  const gTex = new THREE.CanvasTexture(gc);
  gTex.colorSpace = THREE.SRGBColorSpace;
  _crvClusterTex = gTex;
  return gTex;
}

function buildCrvPoliceFullInterior() {
  const cabin = new THREE.Group();
  cabin.name = 'CRVPoliceFullInterior3D';

  const darkLeather = new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.58, metalness: 0.08 });
  const lightTrimLeather = new THREE.MeshStandardMaterial({ color: 0x3b4656, roughness: 0.54, metalness: 0.06 });
  const stitchTrim = new THREE.MeshStandardMaterial({ color: 0xaab6c7, roughness: 0.34, metalness: 0.52 });
  const alloyMat = new THREE.MeshStandardMaterial({ color: 0xaec0d4, roughness: 0.24, metalness: 0.86 });
  const ventDark = new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.80 });

  for (const sx of [0.39, -0.39]) {
    const seat = new THREE.Group();
    seat.position.set(sx, 0.58, -0.05);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.48), darkLeather);
    cushion.position.set(0, -0.01, 0.06);
    const seatInset = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.146, 0.40), lightTrimLeather);
    seatInset.position.set(0, -0.008, 0.07);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.15), darkLeather);
    backrest.position.set(0, 0.29, -0.14);
    backrest.rotation.x = -0.17;
    const backInset = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.48, 0.156), lightTrimLeather);
    backInset.position.set(0, 0.30, -0.135);
    backInset.rotation.x = -0.17;
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, 0.12), darkLeather);
    headrest.position.set(0, 0.65, -0.20);
    headrest.rotation.x = -0.08;
    seat.add(cushion, seatInset, backrest, backInset, headrest);
    cabin.add(seat);
  }

  const rearCushion = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 0.52), darkLeather);
  rearCushion.position.set(0, 0.60, -0.80);
  const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.54, 0.16), darkLeather);
  rearBack.position.set(0, 0.86, -1.04);
  rearBack.rotation.x = -0.16;
  cabin.add(rearCushion, rearBack);
  for (const hx of [-0.42, 0, 0.42]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.40, 0.166), lightTrimLeather);
    pad.position.set(hx, 0.87, -1.03);
    pad.rotation.x = -0.16;
    const hr = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.17, 0.10), lightTrimLeather);
    hr.position.set(hx, 1.18, -1.10);
    cabin.add(pad, hr);
  }

  const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 0.44), darkLeather);
  dashUpper.position.set(0, 0.92, 0.56);
  const dashAccent = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.032, 0.028), stitchTrim);
  dashAccent.position.set(0, 0.93, 0.340);
  const gaugeCowl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.22), darkLeather);
  gaugeCowl.position.set(-0.39, 1.06, 0.45);
  cabin.add(dashUpper, dashAccent, gaugeCowl);

  for (const vx of [-0.62, -0.16, 0.18, 0.62]) {
    const vf = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.054, 0.024), alloyMat);
    vf.position.set(vx, 0.93, 0.338);
    const vc = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.038, 0.028), ventDark);
    vc.position.set(vx, 0.93, 0.335);
    cabin.add(vf, vc);
  }

  const gTex = getCrvClusterTexture();
  const clusterPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.34, 0.13),
    new THREE.MeshBasicMaterial({ map: gTex }),
  );
  clusterPlane.position.set(-0.39, 1.00, 0.334);
  clusterPlane.rotation.y = Math.PI;
  clusterPlane.rotation.x = 0.14;
  cabin.add(clusterPlane);

  const consoleBase = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.25, 0.88), darkLeather);
  consoleBase.position.set(0, 0.63, 0.12);
  const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.34), lightTrimLeather);
  armrest.position.set(0, 0.77, -0.18);
  const shiftBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.14, 10), alloyMat);
  shiftBoot.position.set(0.03, 0.80, 0.18);
  shiftBoot.rotation.x = 0.16;
  const shiftKnob = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.056, 0.062), darkLeather);
  shiftKnob.position.set(0.03, 0.87, 0.19);
  cabin.add(consoleBase, armrest, shiftBoot, shiftKnob);

  cabin.add(buildMdtAndSirenUnit([0.04, 1.08, 0.33], 'UNIT-02 WHITE', -0.16));

  const mirStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), darkLeather);
  mirStem.position.set(0, 1.44, 0.42);
  const mirBody = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.058, 0.024), darkLeather);
  mirBody.position.set(0, 1.40, 0.42);
  cabin.add(mirStem, mirBody);

  return cabin;
}

export function attachBangladeshPoliceHardware(baseCfgId, {
  orientedWrapper,
  bodyTiltGroup,
  carDoors,
  paintMaterials,
  glossyMaterials = [],
  carShadowMeshes = [],
  policeStrobeUnits,
  config,
  getAudioCtx,
  getMasterOut,
}) {
  const specMap = {
    bd_police_escort_suv: {
      variant: 'navy_police',
      lightbar: true,
      bullbar: 'chrome',
      hoodText: true,
      hoodTextColor: '#ffffff',
      plate: ['ঢাকা মেট্রো-গ', 'পুলিশ-০১'],
    },
    bd_police_white_suv: {
      variant: 'white_police',
      lightbar: true,
      bullbar: 'matte',
      hoodText: true,
      hoodTextColor: '#0c2046',
      skipRearPlate: true,
      plate: ['ঢাকা মেট্রো-ঘ', 'পুলিশ-০২'],
    },
    bd_police_prado_vip: {
      variant: 'vip_prado',
      dualFlags: true,
      grilleBeacon: true,
      plate: ['ঢাকা মেট্রো-ঘ', 'ভিআইপি-০১'],
    },
    bd_police_camry_vip: {
      variant: 'vip_sedan',
      leftFlag: true,
      grilleBeacon: true,
      dashBeacon: true,
      skipRearPlate: true,
      plate: ['ঢাকা মেট্রো-গ', 'ভিআইপি-০২'],
    },
  };
  const overrideKitSpec = specMap[baseCfgId] || config?.policeKit || null;
  let policeKitApi = null;
  if (overrideKitSpec) {
    policeKitApi = createBangladeshPoliceKit({
      config,
      bodyTiltGroup,
      orientedWrapper,
      carDoors,
      glossyMaterials,
      carShadowMeshes,
      policeStrobeUnits,
      overrideKitSpec,
      getAudioCtx,
      getMasterOut,
    });
    if (policeKitApi?.shadowExtras?.length && Array.isArray(carShadowMeshes)) {
      carShadowMeshes.push(...policeKitApi.shadowExtras);
    }
  }

  const policeExtras = new THREE.Group();
  policeExtras.name = `PoliceInteriorAndMdtPack_${baseCfgId}`;
  bodyTiltGroup.add(policeExtras);

  const addWhip = (x, y, z) => {
    const whip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.004, 0.008, 0.90, 6),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.2 }),
    );
    whip.position.set(x, y, z);
    whip.rotation.x = -0.18;
    policeExtras.add(whip);
  };

  if (baseCfgId === 'bd_police_escort_suv') {
    policeExtras.add(buildMdtAndSirenUnit([0.04, 1.12, 0.45], 'UNIT-01 ESCORT', -0.18));
    addWhip(0.76, 1.88, -1.94);
  } else if (baseCfgId === 'bd_police_white_suv') {
    policeExtras.add(buildCrvPoliceFullInterior());
    addWhip(-0.72, 1.82, -1.84);
  } else if (baseCfgId === 'bd_police_prado_vip') {
    policeExtras.add(buildMdtAndSirenUnit([0.02, 1.18, 0.42], 'VIP-01 PRADO', 0.12));
    policeExtras.add(buildConcealedVisorStrobeBar([0, 1.62, 0.56], 0.78, policeStrobeUnits));
  } else if (baseCfgId === 'bd_police_camry_vip') {
    policeExtras.add(buildMdtAndSirenUnit([-0.02, 0.94, 0.36], 'VIP-02 SEDAN', 0.14));
    policeExtras.add(buildConcealedVisorStrobeBar([0, 1.23, 0.44], 0.68, policeStrobeUnits));
  }

  return { policeExtras, policeKitApi };
}
