import * as THREE from 'three';

/**
 * Splits a single mesh's triangles into door sub-meshes (FL, FR, RL, RR) vs remaining body mesh
 * based on triangle centroid in normalized car space (+Z forward, +Y up, +X left).
 */
function splitMeshIntoDoorRegions(mesh, orientedWrapper, regions) {
  if (!mesh || mesh.isSkinnedMesh) return null;
  const geom = mesh.geometry;
  if (!geom || !geom.attributes?.position) return null;

  const posAttr = geom.attributes.position;
  const normAttr = geom.attributes.normal;
  const uvAttr = geom.attributes.uv;
  const skinIdxAttr = geom.attributes.skinIndex;
  const skinWgtAttr = geom.attributes.skinWeight;
  const indexAttr = geom.index;

  // Transform from mesh local space into orientedWrapper space
  const invWrapper = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
  const toCar = new THREE.Matrix4().multiplyMatrices(invWrapper, mesh.matrixWorld);

  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(posAttr.count / 3);
  if (triCount === 0) return null;

  const v0 = new THREE.Vector3();
  const v1 = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const centroid = new THREE.Vector3();

  // Bucket triangle indices: 'BODY' or door key ('FL' | 'FR' | 'RL' | 'RR')
  const buckets = { BODY: [] };
  for (const r of regions) buckets[r.key] = [];

  let anyDoorTri = false;

  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;

    v0.fromBufferAttribute(posAttr, i0).applyMatrix4(toCar);
    v1.fromBufferAttribute(posAttr, i1).applyMatrix4(toCar);
    v2.fromBufferAttribute(posAttr, i2).applyMatrix4(toCar);

    centroid.copy(v0).add(v1).add(v2).multiplyScalar(1 / 3);

    let matchedKey = 'BODY';
    for (const r of regions) {
      const sideVal = r.side * centroid.x;
      if (
        sideVal >= r.minAbsX
        && centroid.y >= r.minY
        && centroid.y <= r.maxY
        && centroid.z >= r.minZ
        && centroid.z <= r.maxZ
      ) {
        matchedKey = r.key;
        anyDoorTri = true;
        break;
      }
    }
    buckets[matchedKey].push(i0, i1, i2);
  }

  if (!anyDoorTri) return null;

  function buildSubGeometry(triIndices) {
    if (triIndices.length === 0) return null;
    const vertMap = new Map();
    const newPos = [];
    const newNorm = [];
    const newUV = [];
    const newSkinIdx = [];
    const newSkinWgt = [];
    const newIdx = [];

    for (let k = 0; k < triIndices.length; k++) {
      const oldI = triIndices[k];
      let mapped = vertMap.get(oldI);
      if (mapped === undefined) {
        mapped = newPos.length / 3;
        vertMap.set(oldI, mapped);
        newPos.push(posAttr.getX(oldI), posAttr.getY(oldI), posAttr.getZ(oldI));
        if (normAttr) newNorm.push(normAttr.getX(oldI), normAttr.getY(oldI), normAttr.getZ(oldI));
        if (uvAttr) newUV.push(uvAttr.getX(oldI), uvAttr.getY(oldI));
        if (skinIdxAttr) {
          newSkinIdx.push(
            skinIdxAttr.getX(oldI),
            skinIdxAttr.getY(oldI),
            skinIdxAttr.getZ(oldI),
            skinIdxAttr.getW(oldI),
          );
        }
        if (skinWgtAttr) {
          newSkinWgt.push(
            skinWgtAttr.getX(oldI),
            skinWgtAttr.getY(oldI),
            skinWgtAttr.getZ(oldI),
            skinWgtAttr.getW(oldI),
          );
        }
      }
      newIdx.push(mapped);
    }

    const sub = new THREE.BufferGeometry();
    sub.setAttribute('position', new THREE.Float32BufferAttribute(newPos, 3));
    if (newNorm.length > 0) sub.setAttribute('normal', new THREE.Float32BufferAttribute(newNorm, 3));
    else sub.computeVertexNormals();
    if (newUV.length > 0) sub.setAttribute('uv', new THREE.Float32BufferAttribute(newUV, 2));
    if (newSkinIdx.length > 0) sub.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(newSkinIdx, 4));
    if (newSkinWgt.length > 0) sub.setAttribute('skinWeight', new THREE.Float32BufferAttribute(newSkinWgt, 4));
    sub.setIndex(newIdx);
    sub.computeBoundingBox();
    sub.computeBoundingSphere();
    return sub;
  }

  // Replace original mesh's geometry with BODY triangles (or hide if completely moved to doors)
  const bodyGeom = buildSubGeometry(buckets.BODY);
  if (bodyGeom) {
    mesh.geometry = bodyGeom;
    if (mesh.isSkinnedMesh && bodyGeom.boundingSphere) {
      mesh.boundingSphere = bodyGeom.boundingSphere.clone();
    }
  } else {
    mesh.visible = false;
  }

  const doorSubMeshes = {};
  for (const r of regions) {
    const dGeom = buildSubGeometry(buckets[r.key]);
    if (!dGeom) continue;
    const dMesh = new THREE.Mesh(dGeom, mesh.material);
    dMesh.name = `${mesh.name || 'CarPart'}_Door_${r.key}`;
    dMesh.castShadow = mesh.castShadow;
    dMesh.receiveShadow = mesh.receiveShadow;
    // Place temporarily as sibling so world transform matches original mesh exactly before attach()
    mesh.parent.add(dMesh);
    dMesh.position.copy(mesh.position);
    dMesh.quaternion.copy(mesh.quaternion);
    dMesh.scale.copy(mesh.scale);
    doorSubMeshes[r.key] = dMesh;
  }

  return doorSubMeshes;
}

/**
 * Rigs all 4 doors (FL, FR, RL, RR) for ANY car in the fleet:
 *  - Mode A (`config.doorGroupNames`): Attaches named parent door groups (e.g. Toyota Fortuner Dummy001..005).
 *  - Mode B (`config.doorRegexMap`): Groups named door & glass meshes (e.g. Toyota Corolla e180_door_*).
 *  - Mode C (`config.doorSplitRegions`): Splits exterior triangles by 3D door region (BMW M3, Alphard, HiAce),
 *    supporting both hinged swinging doors and real sliding van rear doors!
 */
export function rigAllCarDoors(orientedWrapper, config, wheelMeshesSet = new Set()) {
  const doors = {};
  if (config.isRickshaw) return doors;

  orientedWrapper.updateMatrixWorld(true);
  const invWrapper = new THREE.Matrix4().copy(orientedWrapper.matrixWorld).invert();
  const tmpBox = new THREE.Box3();

  function attachGroupAsDoor(key, objects, side, sliding = false, explicitHinge = null) {
    if (!objects || objects.length === 0) return;
    orientedWrapper.updateMatrixWorld(true);
    const doorBox = new THREE.Box3();
    for (const obj of objects) {
      tmpBox.setFromObject(obj);
      if (!tmpBox.isEmpty()) {
        tmpBox.applyMatrix4(invWrapper);
        doorBox.union(tmpBox);
      }
    }
    if (doorBox.isEmpty()) return;

    const pivot = new THREE.Group();
    pivot.name = `CarDoorPivot_${key}`;
    if (explicitHinge) {
      pivot.position.set(explicitHinge.x, explicitHinge.y, explicitHinge.z);
    } else {
      const hingeX = side > 0 ? doorBox.max.x : doorBox.min.x;
      const hingeY = (doorBox.min.y + doorBox.max.y) * 0.5;
      const hingeZ = doorBox.max.z; // Front edge of door
      pivot.position.set(hingeX, hingeY, hingeZ);
    }
    orientedWrapper.add(pivot);
    orientedWrapper.updateMatrixWorld(true);

    for (const obj of objects) {
      pivot.attach(obj);
    }

    doors[key] = {
      key,
      pivot,
      side,
      sliding: Boolean(sliding),
      restPos: pivot.position.clone(),
      target: 0,
      current: 0,
    };
  }

  // Mode A: Named parent door groups (Toyota Fortuner 2021)
  if (config.doorGroupNames) {
    for (const [key, nodeName] of Object.entries(config.doorGroupNames)) {
      const obj = orientedWrapper.getObjectByName(nodeName);
      if (obj) {
        const side = key.endsWith('L') ? 1 : -1;
        attachGroupAsDoor(key, [obj], side, false);
      }
    }
    return doors;
  }

  // Mode B: Regex-matched door meshes (Toyota Corolla 2017)
  if (config.doorRegexMap) {
    for (const [key, regex] of Object.entries(config.doorRegexMap)) {
      const parts = [];
      orientedWrapper.traverse((ch) => {
        if (ch.name && regex.test(ch.name)) {
          // Only collect top-most matching nodes so children aren't detached twice
          let p = ch.parent;
          let parentMatched = false;
          while (p && p !== orientedWrapper) {
            if (p.name && regex.test(p.name)) { parentMatched = true; break; }
            p = p.parent;
          }
          if (!parentMatched) parts.push(ch);
        }
      });
      if (parts.length > 0) {
        const side = key.endsWith('L') ? 1 : -1;
        attachGroupAsDoor(key, parts, side, false);
      }
    }
    return doors;
  }

  // Mode C: Region-based door rigging for merged-body or multi-mesh cars (BMW M3, Alphard, HiAce)
  if (config.doorSplitRegions && config.doorSplitRegions.length > 0) {
    try {
      const candidateMeshes = [];
      orientedWrapper.traverse((ch) => {
        if (!ch.isMesh || !ch.visible || ch.isSkinnedMesh) return;
        if (wheelMeshesSet.has(ch)) return;
        let cur = ch;
        while (cur && cur !== orientedWrapper) {
          if (/wheel|rim|tire|caliper/i.test(cur.name || '')) return;
          cur = cur.parent;
        }
        candidateMeshes.push(ch);
      });

      const doorMeshesByKey = { FL: [], FR: [], RL: [], RR: [] };

      // Fast whole-mesh mode for ultra-high-mesh-count models (e.g. Alphard with 4,000+ meshes) — runs in <5ms with zero browser freeze!
      if (config.doorSplitMode === 'mesh' || candidateMeshes.length > 120) {
        const cBox = new THREE.Box3();
        const cCenter = new THREE.Vector3();
        for (const mesh of candidateMeshes) {
          cBox.setFromObject(mesh);
          if (cBox.isEmpty()) continue;
          cBox.applyMatrix4(invWrapper);
          cBox.getCenter(cCenter);
          for (const r of config.doorSplitRegions) {
            const sideVal = r.side * cCenter.x;
            if (
              sideVal >= r.minAbsX
              && cCenter.y >= r.minY
              && cCenter.y <= r.maxY
              && cCenter.z >= r.minZ
              && cCenter.z <= r.maxZ
            ) {
              doorMeshesByKey[r.key].push(mesh);
              break;
            }
          }
        }
      } else {
        for (const mesh of candidateMeshes) {
          if (Array.isArray(mesh.material) && (mesh.geometry?.groups?.length || 0) > 1) continue;
          const splitRes = splitMeshIntoDoorRegions(mesh, orientedWrapper, config.doorSplitRegions);
          if (!splitRes) continue;
          for (const [key, subMesh] of Object.entries(splitRes)) {
            if (doorMeshesByKey[key]) doorMeshesByKey[key].push(subMesh);
          }
        }
      }

      for (const r of config.doorSplitRegions) {
        const meshes = doorMeshesByKey[r.key];
        if (meshes && meshes.length > 0) {
          attachGroupAsDoor(r.key, meshes, r.side, Boolean(r.sliding));
        }
      }
    } catch (err) {
      console.warn(`Door rigging skipped for ${config.name}:`, err);
    }
  }

  return doors;
}

/**
 * Builds a realistic 3D First-Person Interior POV Cockpit Rig for any car:
 *  - Sculpted dashboard, A-pillars, roof header, rear-view mirror & painted front hood tip
 *  Fortuner-Grade Brand-Tailored Sculpted 3D Interior Cockpit System:
 *  - Authentic per-brand materials, color palettes, dash architecture & lighting:
 *      BMW M (Carbon + M Tricolor + Curved Live Dual-Display + Blue/Red Ambient)
 *      Audi Sport (Hexagonal Virtual Cockpit + Titanium Honeycomb + Carbon Console)
 *      Honda (Signature Honeycomb Mesh Dash + Type-R Crimson / CR-V & Vezel Silver)
 *      Toyota Luxury / SUV / MPV (Two-Tone Charcoal + Champagne Cream Pillars + Brushed Silver V-Stack + Walnut Wood)
 *      Toyota Commercial / Nissan (Practical Two-Tone Dashboard + Bright Chrome Gauges)
 *  - Live glowing Instrument Cluster & Infotainment Touchscreen + Shifter + Sculpted Wheel & Pedals!
 */
let _cabinWoodTex = null;
function getCabinWoodTexture() {
  if (_cabinWoodTex) return _cabinWoodTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#361f12');
  g.addColorStop(0.5, '#4b2c1a');
  g.addColorStop(1, '#2f1a0f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(20, 9, 4, 0.42)';
  for (let y = 2; y < 128; y += 5) {
    ctx.lineWidth = 1 + (y % 3) * 0.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + Math.sin(y * 0.2) * 5, 170, y - Math.cos(y * 0.17) * 5, 256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  _cabinWoodTex = tex;
  return tex;
}

let _cabinCarbonTex = null;
function getCabinCarbonTexture() {
  if (_cabinCarbonTex) return _cabinCarbonTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#15181e';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#272c36' : '#101217';
      ctx.fillRect(x, y, 6, 4);
      ctx.fillStyle = ((x + y) / 8) % 2 === 0 ? '#1d2129' : '#2d333e';
      ctx.fillRect(x + 2, y + 4, 6, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  _cabinCarbonTex = tex;
  return tex;
}

export function resolveBrandInteriorProfile(config) {
  const id = String(config?.id || '').toLowerCase();
  const nm = String(config?.name || '').toLowerCase();
  const isPolice = Boolean(config?.isPoliceUpgrade);
  if (config?.isBMW || id.includes('bmw') || nm.includes('bmw')) {
    return {
      brand: 'bmw',
      brandTitle: 'BMW iDRIVE M',
      emblem: 'bmw',
      accentHex: '#38bdf8',
      secondaryHex: '#ef4444',
      ambientHex: 0x0ea5e9,
      dashHex: 0x1a1e26,
      lowerDashHex: 0x13171e,
      pillarHex: 0x262b34,
      trimType: 'carbon',
      trimHex: 0x242a34,
      metalHex: 0xc2cbd8,
      stitchHex: 0x38bdf8,
      seatHex: 0x1c2028,
      bolsterHex: 0x13161d,
      wheelStripeHex: 0xdc2626,
      woodAccent: false,
      isPolice,
    };
  }
  if (id.includes('audi') || nm.includes('audi')) {
    return {
      brand: 'audi',
      brandTitle: 'AUDI VIRTUAL MMI',
      emblem: 'audi',
      accentHex: '#ef4444',
      secondaryHex: '#f8fafc',
      ambientHex: 0xef4444,
      dashHex: 0x1b1e24,
      lowerDashHex: 0x12151a,
      pillarHex: 0x282d36,
      trimType: 'carbon',
      trimHex: 0x2e343e,
      metalHex: 0xd4dce6,
      stitchHex: 0xe11d48,
      seatHex: 0x1a1d24,
      bolsterHex: 0x2a1419,
      wheelStripeHex: 0xe11d48,
      woodAccent: false,
      isPolice,
    };
  }
  if (id.includes('honda') || id.includes('white_suv') || nm.includes('honda') || nm.includes('civic') || nm.includes('cr-v') || nm.includes('vezel')) {
    const isTypeR = id.includes('civic') || id.includes('type_r');
    return {
      brand: 'honda',
      brandTitle: isPolice ? 'HONDA DMP PATROL' : (isTypeR ? 'HONDA TYPE R +R' : 'HONDA CONNECT'),
      emblem: 'honda',
      accentHex: isTypeR ? '#ef4444' : '#38bdf8',
      secondaryHex: '#f59e0b',
      ambientHex: isTypeR ? 0xdc2626 : 0x38bdf8,
      dashHex: 0x1e232b,
      lowerDashHex: 0x161a21,
      pillarHex: 0xd5cfbe,
      trimType: 'honeycomb',
      trimHex: 0x8e99aa,
      metalHex: 0xcad3df,
      stitchHex: isTypeR ? 0xdc2626 : 0xcbd5e1,
      seatHex: isTypeR ? 0x991b1b : 0x20252e,
      bolsterHex: 0x15181f,
      wheelStripeHex: isTypeR ? 0xdc2626 : 0xcbd5e1,
      woodAccent: false,
      isPolice,
    };
  }
  if (id.includes('nissan') || nm.includes('sunny')) {
    return {
      brand: 'nissan',
      brandTitle: 'NISSAN CLASSIC',
      emblem: 'nissan',
      accentHex: '#38bdf8',
      secondaryHex: '#f59e0b',
      ambientHex: 0x60a5fa,
      dashHex: 0x21252d,
      lowerDashHex: 0x3b2c20,
      pillarHex: 0xdad2bf,
      trimType: 'silver',
      trimHex: 0x9ca5b3,
      metalHex: 0xd0d8e2,
      stitchHex: 0xc99a6b,
      seatHex: 0x4b3828,
      bolsterHex: 0x2d2219,
      wheelStripeHex: 0xcbd5e1,
      woodAccent: false,
      isPolice,
    };
  }
  const isVan = id.includes('hiace') || id.includes('townace');
  if (isVan) {
    return {
      brand: 'toyota_van',
      brandTitle: 'TOYOTA UTILITY CAB',
      emblem: 'toyota',
      accentHex: '#38bdf8',
      secondaryHex: '#f59e0b',
      ambientHex: 0x38bdf8,
      dashHex: 0x232830,
      lowerDashHex: 0x2f2d28,
      pillarHex: 0xdad4c3,
      trimType: 'silver',
      trimHex: 0x848f9e,
      metalHex: 0xc8d1dc,
      stitchHex: 0x94a3b8,
      seatHex: 0x343840,
      bolsterHex: 0x23272e,
      wheelStripeHex: 0xcbd5e1,
      woodAccent: false,
      isPolice,
    };
  }
  const isWoodLuxury = id.includes('alphard') || id.includes('land_cruiser') || id.includes('prado') || id.includes('camry');
  return {
    brand: 'toyota_luxury',
    brandTitle: isPolice
      ? (id.includes('camry') ? 'VIP ESCORT CAMRY' : 'FORTUNER ESCORT')
      : (id.includes('camry') ? 'TOYOTA CAMRY' : (id.includes('corolla') ? 'TOYOTA COROLLA' : 'TOYOTA EXECUTIVE')),
    emblem: 'toyota',
    accentHex: '#38bdf8',
    secondaryHex: '#fbbf24',
    ambientHex: isWoodLuxury ? 0xf59e0b : 0x38bdf8,
    dashHex: 0x1e222a,
    lowerDashHex: isWoodLuxury ? 0x26201b : 0x161920,
    pillarHex: 0xe2dcc9,
    trimType: isWoodLuxury ? 'wood' : 'silver',
    trimHex: 0x9aa4b2,
    metalHex: 0xd6dee8,
    stitchHex: isWoodLuxury ? 0xd4b284 : 0x94a3b8,
    seatHex: isWoodLuxury ? 0x362d24 : 0x20242c,
    bolsterHex: 0x161920,
    wheelStripeHex: 0xd4d8e0,
    woodAccent: isWoodLuxury,
    isPolice,
  };
}

function createBrandClusterPainter(profile, config) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const draw = (speedKmh = 0, rpm = 920, gear = 'N', steerAngle = 0) => {
    ctx.fillStyle = '#070b11';
    ctx.fillRect(0, 0, 512, 192);
    const bgGrad = ctx.createRadialGradient(256, 96, 18, 256, 96, 260);
    bgGrad.addColorStop(0, profile.brand === 'bmw' ? '#0e1d30' : (profile.brand === 'honda' && profile.accentHex === '#ef4444' ? '#1e0b10' : '#0b1522'));
    bgGrad.addColorStop(1, '#05080d');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.20)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 504, 184);

    if (profile.brand === 'bmw') {
      // BMW M iDrive Dual Wing Tach/Speed Bars + M Shift Strip
      const mCols = ['#38bdf8', '#1d4ed8', '#ef4444'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = mCols[i];
        ctx.fillRect(170 + i * 58, 12, 54, 5);
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(118, 108, 66, Math.PI * 0.72, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(394, 108, 66, Math.PI * 1.15, Math.PI * 2.28); ctx.stroke();

      const spdFrac = THREE.MathUtils.clamp(speedKmh / 220, 0, 1);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(118, 108, 66, Math.PI * 0.72, Math.PI * 0.72 + spdFrac * Math.PI * 1.13); ctx.stroke();

      const rpmFrac = THREE.MathUtils.clamp(rpm / 7800, 0, 1);
      ctx.strokeStyle = rpmFrac > 0.78 ? '#ef4444' : '#60a5fa';
      ctx.beginPath(); ctx.arc(394, 108, 66, Math.PI * 2.28 - rpmFrac * Math.PI * 1.13, Math.PI * 2.28); ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 38px sans-serif';
      ctx.fillText(String(Math.round(speedKmh)), 118, 112);
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('KM/H', 118, 134);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText((rpm / 1000).toFixed(1), 394, 110);
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('RPM x1000', 394, 132);

      // Center BMW M Mode Box
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(204, 42, 104, 96);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(204, 42, 104, 96);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText(String(gear), 256, 98);
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('M SPORT MODE', 256, 126);
    } else {
      // Fortuner-Inspired Optitron Twin Chrome-Ring Analog/Digital Dials + Central Color MID
      const drawDial = (cx, cy, r, frac, valText, unitText, activeCol, needleCol) => {
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(cx, cy, r - 4, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();

        ctx.strokeStyle = activeCol;
        ctx.lineWidth = 9;
        ctx.beginPath(); ctx.arc(cx, cy, r - 4, Math.PI * 0.78, Math.PI * 0.78 + frac * Math.PI * 1.44); ctx.stroke();

        // Tick marks
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        for (let t = 0; t <= 8; t++) {
          const ang = Math.PI * 0.78 + (t / 8) * Math.PI * 1.44;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * (r - 12), cy + Math.sin(ang) * (r - 12));
          ctx.lineTo(cx + Math.cos(ang) * (r - 2), cy + Math.sin(ang) * (r - 2));
          ctx.stroke();
        }
        // Glowing analog needle
        const nAng = Math.PI * 0.78 + frac * Math.PI * 1.44;
        ctx.strokeStyle = needleCol;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(nAng) * (r - 8), cy + Math.sin(nAng) * (r - 8));
        ctx.stroke();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI * 2); ctx.fill();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(valText, cx, cy + 32);
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(unitText, cx, cy + 48);
      };

      const spdFrac = THREE.MathUtils.clamp(speedKmh / 200, 0, 1);
      const rpmFrac = THREE.MathUtils.clamp(rpm / 7600, 0, 1);
      drawDial(108, 102, 70, spdFrac, String(Math.round(speedKmh)), 'KM/H', profile.accentHex, '#ef4444');
      drawDial(404, 102, 70, rpmFrac, (rpm / 1000).toFixed(1), 'x1000 RPM', rpmFrac > 0.78 ? '#ef4444' : '#4ade80', '#38bdf8');

      // Central Toyota/Honda/Nissan Optitron Multi-Info Display
      ctx.fillStyle = '#0e1826';
      ctx.fillRect(202, 26, 108, 114);
      ctx.strokeStyle = profile.accentHex;
      ctx.lineWidth = 2;
      ctx.strokeRect(202, 26, 108, 114);
      ctx.fillStyle = profile.accentHex;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(profile.isPolice ? 'PATROL MID' : 'ECO / DRIVE', 256, 42);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText(String(gear), 256, 94);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText((config?.name || 'CAR').slice(0, 14).toUpperCase(), 256, 126);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = steerAngle > 0.14 ? '#4ade80' : '#334155';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('◀', 226, 170);
    ctx.fillStyle = steerAngle < -0.14 ? '#4ade80' : '#334155';
    ctx.fillText('▶', 286, 170);

    tex.needsUpdate = true;
  };
  draw(0, 920, 'P', 0);
  return { tex, draw };
}

function createBrandInfotainmentTex(profile, config) {
  const c = document.createElement('canvas');
  c.width = 448;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#09111b';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#0f2033';
  ctx.fillRect(0, 0, c.width, 34);
  ctx.fillStyle = profile.accentHex;
  ctx.font = 'bold 14px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(profile.brandTitle, 14, 17);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(360, 8, 72, 18);
  ctx.fillStyle = '#052e16';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(profile.isPolice ? 'CODE-3 LIVE' : 'GPS ACTIVE', 396, 17);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f211c';
  ctx.fillRect(14, 46, 224, 196);
  ctx.strokeStyle = 'rgba(217, 237, 156, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 46, 224, 196);

  ctx.strokeStyle = '#d9ed9c';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(46, 232);
  ctx.lineTo(124, 142);
  ctx.lineTo(124, 58);
  ctx.moveTo(26, 142);
  ctx.lineTo(222, 142);
  ctx.stroke();
  ctx.fillStyle = profile.accentHex;
  ctx.beginPath();
  ctx.arc(124, 142, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText((config?.name || 'Vehicle').slice(0, 18), 252, 64);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px sans-serif';
  ctx.fillText('KHULNA CITY ROUTE', 252, 92);
  ctx.fillText('TALTOLA · JESSORE RD', 252, 114);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(252, 136, 176, 46);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('24°C DUAL CLIMATE', 262, 154);
  ctx.fillStyle = profile.accentHex;
  ctx.fillText('BT AUDIO · READY', 262, 172);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(252, 200, 176, 32);
  ctx.fillStyle = '#052e16';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(profile.isPolice ? 'PATROL ONLINE' : 'NAVIGATION ON', 280, 217);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBrandEmblemTex(profile) {
  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = 128;
  logoCanvas.height = 128;
  const ctx = logoCanvas.getContext('2d');
  ctx.fillStyle = '#11151b';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d8e0ea';
  ctx.lineWidth = 6;
  ctx.stroke();
  if (profile.emblem === 'bmw') {
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.arc(64, 64, 42, -Math.PI / 2, 0); ctx.fill();
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.arc(64, 64, 42, Math.PI / 2, Math.PI); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.arc(64, 64, 42, 0, Math.PI / 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(64, 64); ctx.arc(64, 64, 42, Math.PI, Math.PI * 1.5); ctx.fill();
  } else if (profile.emblem === 'audi') {
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 4;
    for (const rx of [34, 54, 74, 94]) {
      ctx.beginPath(); ctx.arc(rx, 64, 15, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (profile.emblem === 'honda') {
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 5;
    ctx.strokeRect(30, 32, 68, 64);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', 64, 66);
  } else if (profile.emblem === 'nissan') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(64, 64, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#11151b';
    ctx.fillRect(20, 52, 88, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NISSAN', 64, 69);
  } else {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(64, 64, 42, 27, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(64, 54, 24, 11, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(64, 64, 11, 25, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(logoCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuiltinCabinUpgrade(config, driverX = 0.40, rayCtx = null) {
  const id = String(config?.id || '').replace(/_spawn_.*$/, '');
  const specs = {
    bmw_m4_csl: {
      clusterPos: [0.40, 0.935, 0.42], clusterW: 0.27, clusterH: 0.095,
      infoPos: [0.05, 0.955, 0.42], infoW: 0.24, infoH: 0.112, infoYaw: 0.18,
      trimPos: [0.0, 0.865, 0.41], trimW: 1.16, trimH: 0.022,
      swZ: 0.31,
    },
    honda_crv_2026: {
      clusterPos: [-0.39, 0.99, 0.53], clusterW: 0.255, clusterH: 0.102,
      infoPos: [-0.01, 1.07, 0.50], infoW: 0.24, infoH: 0.132, infoYaw: -0.10,
      trimPos: [-0.02, 0.935, 0.49], trimW: 1.18, trimH: 0.032,
      swZ: 0.34, pinZ: true,
    },
    bd_police_white_suv: {
      clusterPos: [-0.39, 0.99, 0.53], clusterW: 0.255, clusterH: 0.102,
      infoPos: [-0.01, 1.07, 0.50], infoW: 0.24, infoH: 0.132, infoYaw: -0.08,
      trimPos: [-0.02, 0.935, 0.49], trimW: 1.18, trimH: 0.032,
      swZ: 0.34, pinZ: true,
    },
    bd_police_camry_vip: {
      clusterPos: [0.398, 0.975, 0.512], clusterW: 0.285, clusterH: 0.105,
      infoPos: [0.0, 0.985, 0.485], infoW: 0.245, infoH: 0.132, infoYaw: 0.14,
      trimPos: [0.0, 0.895, 0.50], trimW: 1.18, trimH: 0.026,
      swZ: 0.38, pinZ: true,
    },
    toyota_corolla: {
      clusterPos: [0.398, 0.975, 0.512], clusterW: 0.285, clusterH: 0.105,
      infoPos: [0.0, 0.985, 0.485], infoW: 0.245, infoH: 0.132, infoYaw: 0.14,
      trimPos: [0.0, 0.895, 0.50], trimW: 1.18, trimH: 0.026,
      swZ: 0.38, pinZ: true,
    },
    toyota_alphard: {
      clusterPos: [-0.384, 1.245, 0.78], clusterW: 0.27, clusterH: 0.105,
      infoPos: [0.0, 1.29, 0.74], infoW: 0.26, infoH: 0.142, infoYaw: -0.10,
      trimPos: [0.0, 1.19, 0.76], trimW: 1.26, trimH: 0.030,
      swZ: 0.63, pinZ: true,
    },
    honda_vezel_rs: {
      clusterPos: [-0.38, 0.965, 0.51], clusterW: 0.245, clusterH: 0.095,
      infoPos: [0.0, 1.035, 0.48], infoW: 0.22, infoH: 0.122, infoYaw: -0.12,
      trimPos: [0.0, 0.915, 0.49], trimW: 1.14, trimH: 0.028,
      swZ: 0.33, pinZ: true,
    },
    toyota_prius: {
      clusterPos: [0.0, 1.015, 0.52], clusterW: 0.34, clusterH: 0.085,
      infoPos: [0.0, 0.885, 0.47], infoW: 0.20, infoH: 0.112, infoYaw: 0.04,
      trimPos: [0.0, 0.945, 0.48], trimW: 1.10, trimH: 0.024,
      swZ: 0.32,
    },
  };
  const spSrc = specs[id];
  if (!spSrc) return null;
  const sp = {
    clusterPos: [...spSrc.clusterPos],
    clusterW: spSrc.clusterW,
    clusterH: spSrc.clusterH,
    infoPos: [...spSrc.infoPos],
    infoW: spSrc.infoW,
    infoH: spSrc.infoH,
    infoYaw: spSrc.infoYaw,
    trimPos: [...spSrc.trimPos],
    trimW: spSrc.trimW,
    trimH: spSrc.trimH,
    swZ: spSrc.swZ,
    pinZ: Boolean(spSrc.pinZ),
  };

  if (!sp.pinZ && rayCtx?.orientedWrapper && rayCtx?.bodyTiltGroup) {
    rayCtx.bodyTiltGroup.updateMatrixWorld(true);
    rayCtx.orientedWrapper.updateMatrixWorld(true);
    const invBody = new THREE.Matrix4().copy(rayCtx.bodyTiltGroup.matrixWorld).invert();
    const exclMeshes = new Set();
    if (rayCtx.excludeRoot) {
      rayCtx.excludeRoot.traverse((o) => { if (o.isMesh) exclMeshes.add(o); });
    }
    const rayTargets = [];
    rayCtx.orientedWrapper.traverse((ch) => {
      if (!ch.isMesh || !ch.visible || exclMeshes.has(ch)) return;
      const m = Array.isArray(ch.material) ? ch.material[0] : ch.material;
      const mn = (m?.name || '').toLowerCase();
      if (m && (m.transparent || /glass|window|mirror/i.test(mn))) return;
      rayTargets.push(ch);
    });
    const probeFwdZ = (lx, ly, startZ = sp.swZ - 0.08, fallbackZ = 0.40) => {
      if (!rayTargets.length) return fallbackZ;
      const rc = new THREE.Raycaster(
        new THREE.Vector3(lx, ly, startZ).applyMatrix4(rayCtx.bodyTiltGroup.matrixWorld),
        new THREE.Vector3(0, 0, 1).transformDirection(rayCtx.bodyTiltGroup.matrixWorld).normalize(),
        0.04,
        0.95,
      );
      const hits = rc.intersectObjects(rayTargets, false);
      if (hits.length) {
        const hitLocal = hits[0].point.clone().applyMatrix4(invBody);
        return THREE.MathUtils.clamp(hitLocal.z, sp.swZ + 0.07, 0.68);
      }
      return fallbackZ;
    };
    const clHitZ = probeFwdZ(sp.clusterPos[0], sp.clusterPos[1], sp.swZ + 0.04, sp.clusterPos[2]);
    const inHitZ = probeFwdZ(sp.infoPos[0], sp.infoPos[1], sp.swZ - 0.06, sp.infoPos[2]);
    const trHitC = probeFwdZ(0, sp.trimPos[1], sp.swZ - 0.06, sp.trimPos[2]);
    const trHitS = probeFwdZ(sp.clusterPos[0] * 0.65, sp.trimPos[1], sp.swZ - 0.04, sp.trimPos[2]);
    sp.clusterPos[2] = Math.max(sp.swZ + 0.09, Math.min(clHitZ - 0.022, sp.clusterPos[2]));
    sp.infoPos[2] = Math.max(sp.swZ - 0.02, Math.min(inHitZ - 0.028, sp.infoPos[2]));
    sp.trimPos[2] = Math.max(sp.swZ + 0.04, Math.min(Math.min(trHitC, trHitS) - 0.024, sp.trimPos[2]));
  }

  const profile = resolveBrandInteriorProfile(config);
  const group = new THREE.Group();
  group.name = `BuiltinCabinUpgrade_${id}`;

  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.34, metalness: 0.45 });
  const cowlMat = new THREE.MeshPhysicalMaterial({ color: profile.dashHex, roughness: 0.52, metalness: 0.08, clearcoat: 0.14 });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: profile.trimType === 'carbon' || profile.trimType === 'wood' ? 0xffffff : profile.trimHex,
    map: profile.trimType === 'carbon' ? getCabinCarbonTexture() : (profile.trimType === 'wood' ? getCabinWoodTexture() : null),
    metalness: profile.trimType === 'silver' || profile.trimType === 'honeycomb' ? 0.82 : 0.24,
    roughness: profile.trimType === 'honeycomb' ? 0.26 : 0.18,
    clearcoat: 0.78,
  });
  const ambientMat = new THREE.MeshBasicMaterial({ color: profile.ambientHex });

  const cluster = createBrandClusterPainter(profile, config);
  const cHousing = new THREE.Mesh(new THREE.BoxGeometry(sp.clusterW + 0.024, sp.clusterH + 0.022, 0.020), bezelMat);
  cHousing.position.set(...sp.clusterPos);
  cHousing.rotation.x = 0.10;
  const cChromeRim = new THREE.Mesh(new THREE.BoxGeometry(sp.clusterW + 0.030, sp.clusterH + 0.028, 0.008), trimMat);
  cChromeRim.position.set(0, 0, -0.004);
  const cBrow = new THREE.Mesh(
    new THREE.CylinderGeometry(sp.clusterW * 0.56, sp.clusterW * 0.56, 0.085, 20, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
    cowlMat,
  );
  cBrow.rotation.x = Math.PI * 0.5;
  cBrow.scale.set(1.0, 0.38, 1.0);
  cBrow.position.set(0, sp.clusterH * 0.22, -0.022);
  const cPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(sp.clusterW, sp.clusterH),
    new THREE.MeshBasicMaterial({ map: cluster.tex }),
  );
  cPlane.position.set(0, 0, -0.0115);
  cPlane.rotation.y = Math.PI;
  cHousing.add(cChromeRim, cBrow, cPlane);
  group.add(cHousing);

  const infoTex = createBrandInfotainmentTex(profile, config);
  const iBezel = new THREE.Mesh(new THREE.BoxGeometry(sp.infoW + 0.022, sp.infoH + 0.022, 0.018), bezelMat);
  iBezel.position.set(...sp.infoPos);
  iBezel.rotation.y = sp.infoYaw;
  const iFrameRim = new THREE.Mesh(new THREE.BoxGeometry(sp.infoW + 0.028, sp.infoH + 0.028, 0.008), trimMat);
  iFrameRim.position.z = 0.004;
  const iPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(sp.infoW, sp.infoH),
    new THREE.MeshBasicMaterial({ map: infoTex }),
  );
  iPlane.position.set(0, 0, -0.011);
  iPlane.rotation.y = Math.PI;
  iBezel.add(iFrameRim, iPlane);
  for (const rs of [-1, 1]) {
    const iRail = new THREE.Mesh(new THREE.BoxGeometry(0.014, sp.infoH + 0.045, 0.020), trimMat);
    iRail.position.set(rs * (sp.infoW * 0.5 + 0.016), -0.012, -0.002);
    iBezel.add(iRail);
  }
  group.add(iBezel);

  const trimBar = new THREE.Mesh(new THREE.BoxGeometry(sp.trimW, sp.trimH, 0.018), trimMat);
  trimBar.position.set(...sp.trimPos);
  const ambientBar = new THREE.Mesh(new THREE.BoxGeometry(sp.trimW * 0.96, 0.004, 0.012), ambientMat);
  ambientBar.position.set(sp.trimPos[0], sp.trimPos[1] - sp.trimH * 0.56, sp.trimPos[2] - 0.006);
  group.add(trimBar, ambientBar);

  let lastDraw = 0;
  return {
    group,
    update(state) {
      if (!state?.driving || state.cameraMode !== 'interior') return;
      const now = performance.now();
      if (now - lastDraw > 80) {
        lastDraw = now;
        cluster.draw(Math.abs(state.speed || 0) * 3.6, state.rpm || 920, state.gear || 'N', state.steerAngle || 0);
      }
    },
  };
}

export function createInteriorCockpitRig(config, initialPaintHex = '#14171c') {
  const group = new THREE.Group();
  group.name = `InteriorCockpit_${config.id}`;
  group.visible = false;

  const profile = resolveBrandInteriorProfile(config);
  const accentHex = profile.accentHex;
  const seatH = config.hoodHeight ? config.hoodHeight - 0.10 : 1.18;
  const driverX = typeof config.driverSideX === 'number' ? config.driverSideX : 0.34;
  const sideSign = driverX >= 0 ? 1 : -1;

  const darkLeatherMat = new THREE.MeshPhysicalMaterial({
    color: profile.dashHex,
    roughness: 0.56,
    metalness: 0.06,
    clearcoat: 0.12,
    clearcoatRoughness: 0.55,
  });
  const lowerDashMat = new THREE.MeshStandardMaterial({
    color: profile.lowerDashHex,
    roughness: 0.66,
    metalness: 0.06,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: profile.pillarHex,
    roughness: 0.78,
    metalness: 0.03,
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: profile.trimType === 'wood' || profile.trimType === 'carbon' ? 0xffffff : profile.trimHex,
    map: profile.trimType === 'wood' ? getCabinWoodTexture() : (profile.trimType === 'carbon' ? getCabinCarbonTexture() : null),
    roughness: profile.trimType === 'wood' ? 0.16 : 0.28,
    metalness: profile.trimType === 'wood' ? 0.08 : (profile.trimType === 'carbon' ? 0.22 : 0.78),
    clearcoat: profile.trimType === 'wood' || profile.trimType === 'carbon' ? 0.85 : 0.45,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: profile.metalHex,
    roughness: 0.16,
    metalness: 0.90,
  });
  const ambientGlowMat = new THREE.MeshBasicMaterial({ color: profile.ambientHex });
  const hoodPaintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialPaintHex),
    metalness: 0.45,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.5,
  });

  // 1. Exterior Painted Hood Tip visible right through the windshield (+Z forward)
  const hoodTip = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 1.15), hoodPaintMat);
  hoodTip.position.set(0, seatH - 0.18, 1.52);
  hoodTip.rotation.x = 0.08;
  group.add(hoodTip);

  for (const rx of [-0.42, 0.42]) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.95), hoodPaintMat);
    rib.position.set(rx, seatH - 0.13, 1.50);
    rib.rotation.x = 0.08;
    group.add(rib);
  }

  for (const wx of [-0.28, 0.30]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.014, 0.018), lowerDashMat);
    wiper.position.set(wx, seatH - 0.09, 0.96);
    wiper.rotation.z = 0.07;
    group.add(wiper);
  }

  // 2. Sculpted Two-Tone Fortuner-Inspired Multi-Tiered Dashboard + Waterfall Center Stack
  const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.11, 0.42), darkLeatherMat);
  dashUpper.position.set(0, seatH - 0.12, 0.72);
  dashUpper.rotation.x = 0.05;
  group.add(dashUpper);

  const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.24, 0.38), lowerDashMat);
  dashLower.position.set(0, seatH - 0.31, 0.72);
  group.add(dashLower);

  const dashTrimBar = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.042, 0.028), trimMat);
  dashTrimBar.position.set(0, seatH - 0.195, 0.505);
  group.add(dashTrimBar);

  const dashAmbientLine = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.005, 0.014), ambientGlowMat);
  dashAmbientLine.position.set(0, seatH - 0.220, 0.496);
  group.add(dashAmbientLine);

  // Sculpted curved binnacle cowl hood over instrument cluster (never flat plank!)
  const clusterHood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.225, 0.235, 0.16, 22, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
    darkLeatherMat,
  );
  clusterHood.rotation.x = Math.PI * 0.5;
  clusterHood.scale.set(1.0, 0.42, 1.0);
  clusterHood.position.set(driverX, seatH - 0.105, 0.485);
  group.add(clusterHood);

  const clusterSilverRim = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.158, 0.018), chromeMat);
  clusterSilverRim.position.set(driverX, seatH - 0.118, 0.486);
  clusterSilverRim.rotation.x = 0.12;
  group.add(clusterSilverRim);

  // 3. Live CanvasTexture Brand Instrument Cluster (un-occluded in front of dashUpper at z=0.472)
  const cluster = createBrandClusterPainter(profile, config);
  const gaugeScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.39, 0.142),
    new THREE.MeshBasicMaterial({ map: cluster.tex }),
  );
  gaugeScreen.position.set(driverX, seatH - 0.118, 0.472);
  gaugeScreen.rotation.y = Math.PI;
  gaugeScreen.rotation.x = 0.12;
  group.add(gaugeScreen);

  // 4. Center Infotainment Touchscreen + Fortuner-Style Brushed Metallic Side Pillars + Climate Console
  const infoTex = createBrandInfotainmentTex(profile, config);
  const stackX = -sideSign * 0.03;
  const infoBezel = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.185, 0.024), darkLeatherMat);
  infoBezel.position.set(stackX, seatH - 0.095, 0.485);
  infoBezel.rotation.y = sideSign * 0.12;
  group.add(infoBezel);

  // Signature Fortuner/Lexus brushed-silver framing rails flanking center touchscreen waterfall
  for (const rs of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.32, 0.026), chromeMat);
    rail.position.set(rs * 0.155, -0.06, -0.004);
    infoBezel.add(rail);
  }
  const infoScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.27, 0.156),
    new THREE.MeshBasicMaterial({ map: infoTex }),
  );
  infoScreen.position.set(stackX, seatH - 0.095, 0.468);
  infoScreen.rotation.y = Math.PI + sideSign * 0.12;
  group.add(infoScreen);

  // Sculpted Chrome-Trimmed A/C Vents with horizontal slats
  const ventLouverMat = new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.72 });
  for (const vx of [-0.62, -0.28, 0.28, 0.62]) {
    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.060, 0.024), chromeMat);
    ventFrame.position.set(vx, seatH - 0.185, 0.494);
    const ventCore = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.046, 0.028), ventLouverMat);
    ventCore.position.set(vx, seatH - 0.185, 0.490);
    group.add(ventFrame, ventCore);
    for (const ly of [-0.011, 0, 0.011]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.003, 0.008), chromeMat);
      slat.position.set(vx, seatH - 0.185 + ly, 0.476);
      group.add(slat);
    }
  }

  // Sculpted Center Console Tunnel + Walnut/Carbon Shift Gate + Ergonomic Leather-Chrome Shifter + Cupholders
  const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.24, 0.82), lowerDashMat);
  consoleBox.position.set(-sideSign * 0.05, seatH - 0.44, 0.16);
  group.add(consoleBox);
  const consoleTopPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.56), trimMat);
  consoleTopPlate.position.set(-sideSign * 0.05, seatH - 0.315, 0.20);
  group.add(consoleTopPlate);
  const shiftGateRim = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.010, 0.16), chromeMat);
  shiftGateRim.position.set(-sideSign * 0.04, seatH - 0.304, 0.26);
  group.add(shiftGateRim);
  const shifterBoot = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 14), darkLeatherMat);
  shifterBoot.position.set(-sideSign * 0.04, seatH - 0.27, 0.26);
  group.add(shifterBoot);
  const shifterStick = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.12, 10), chromeMat);
  shifterStick.position.set(-sideSign * 0.04, seatH - 0.22, 0.26);
  shifterStick.rotation.x = 0.14;
  group.add(shifterStick);
  const shifterKnob = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.052, 0.062), darkLeatherMat);
  shifterKnob.position.set(-sideSign * 0.04, seatH - 0.165, 0.27);
  const shifterCap = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.010, 0.048), chromeMat);
  shifterCap.position.set(-sideSign * 0.04, seatH - 0.137, 0.27);
  group.add(shifterKnob, shifterCap);

  // Dual chrome-ringed cupholders behind shifter
  for (const chz of [0.06, -0.06]) {
    const chRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.005, 8, 18), chromeMat);
    chRing.rotation.x = Math.PI * 0.5;
    chRing.position.set(-sideSign * 0.05, seatH - 0.302, chz);
    group.add(chRing);
  }

  // Sculpted Front Door Cards + Soft Leather Armrests + Passenger Bolster Seat
  const seatLeatherMat = new THREE.MeshStandardMaterial({ color: profile.seatHex, roughness: 0.62, metalness: 0.06 });
  const seatBolsterMat = new THREE.MeshStandardMaterial({ color: profile.bolsterHex, roughness: 0.68, metalness: 0.06 });
  for (const px of [-sideSign * driverX]) {
    const pCushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.44), seatLeatherMat);
    pCushion.position.set(px, seatH - 0.46, -0.26);
    const pBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.10), seatLeatherMat);
    pBack.position.set(px, seatH - 0.16, -0.49);
    pBack.rotation.x = -0.15;
    const pHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.09), seatBolsterMat);
    pHead.position.set(px, seatH + 0.18, -0.53);
    group.add(pCushion, pBack, pHead);
  }

  // 5. Windshield Frame: Slim Sleek A-Pillars + Clear Tucked Roof Header + Interior Mirror
  const slimHeadlinerMat = new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.78, metalness: 0.04 });
  for (const side of [-1, 1]) {
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.78, 0.056), slimHeadlinerMat);
    aPillar.position.set(side * 0.79, seatH + 0.18, 0.56);
    aPillar.rotation.x = -0.58;
    aPillar.rotation.z = side * 0.14;
    group.add(aPillar);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.34, 1.12), lowerDashMat);
    doorPanel.position.set(side * 0.77, seatH - 0.28, 0.10);
    const doorArmrest = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.045, 0.52), seatLeatherMat);
    doorArmrest.position.set(side * 0.74, seatH - 0.26, 0.04);
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.022, 0.09), chromeMat);
    doorHandle.position.set(side * 0.73, seatH - 0.19, 0.22);
    group.add(doorPanel, doorArmrest, doorHandle);
  }
  const roofHeader = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.042, 0.18), slimHeadlinerMat);
  roofHeader.position.set(0, seatH + 0.58, 0.30);
  const domeLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.06), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
  domeLamp.position.set(0, seatH + 0.555, 0.26);
  group.add(roofHeader, domeLamp);

  // Rear-View Mirror with Slim Bracket (tucked cleanly high near windshield header)
  const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.055, 8), darkLeatherMat);
  mirrorStem.position.set(0, seatH + 0.52, 0.37);
  const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.054, 0.022), darkLeatherMat);
  mirrorHousing.position.set(0, seatH + 0.475, 0.37);
  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.20, 0.044),
    new THREE.MeshStandardMaterial({ color: 0x3b4d5e, metalness: 0.96, roughness: 0.04 }),
  );
  mirrorGlass.position.set(0, seatH + 0.475, 0.358);
  mirrorGlass.rotation.y = Math.PI;
  group.add(mirrorStem, mirrorHousing, mirrorGlass);

  // 6. Sculpted Steering Column & Rotating Ergonomic 3-Spoke Brand Wheel
  const steerMount = new THREE.Group();
  steerMount.position.set(driverX, seatH - 0.16, 0.29);
  steerMount.rotation.x = 0.36;
  group.add(steerMount);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.22, 16), darkLeatherMat);
  column.rotation.x = Math.PI / 2;
  column.position.z = 0.12;
  steerMount.add(column);

  const steeringWheel = new THREE.Group();
  steerMount.add(steeringWheel);

  const wheelRadius = 0.168;
  const wheelRim = new THREE.Mesh(
    new THREE.TorusGeometry(wheelRadius, 0.020, 16, 42),
    new THREE.MeshPhysicalMaterial({ color: 0x14171e, roughness: 0.44, metalness: 0.10, clearcoat: 0.18 }),
  );
  steeringWheel.add(wheelRim);

  // Flush slender top leather centering ring (never protruding block!)
  const topMarker = new THREE.Mesh(
    new THREE.TorusGeometry(0.0205, 0.0022, 8, 16),
    new THREE.MeshStandardMaterial({ color: profile.wheelStripeHex, roughness: 0.28 }),
  );
  topMarker.rotation.y = Math.PI / 2;
  topMarker.position.set(0, wheelRadius, 0);
  steeringWheel.add(topMarker);

  const spokeL = new THREE.Mesh(new THREE.BoxGeometry(wheelRadius * 0.86, 0.024, 0.015), trimMat);
  spokeL.position.set(-wheelRadius * 0.46, -0.016, 0);
  spokeL.rotation.z = 0.12;
  const spokeR = new THREE.Mesh(new THREE.BoxGeometry(wheelRadius * 0.86, 0.024, 0.015), trimMat);
  spokeR.position.set(wheelRadius * 0.46, -0.016, 0);
  spokeR.rotation.z = -0.12;
  const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.038, wheelRadius * 0.86, 0.015), chromeMat);
  spokeB.position.set(0, -wheelRadius * 0.48, 0);
  steeringWheel.add(spokeL, spokeR, spokeB);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.032, 24), darkLeatherMat);
  hub.rotation.x = Math.PI / 2;
  hub.scale.set(1.12, 1.0, 0.90);
  const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.003, 8, 22), chromeMat);
  hubRing.position.z = -0.017;
  steeringWheel.add(hub, hubRing);

  const logoBadge = new THREE.Mesh(
    new THREE.CircleGeometry(0.018, 22),
    new THREE.MeshBasicMaterial({ map: createBrandEmblemTex(profile) }),
  );
  logoBadge.position.z = -0.019;
  logoBadge.rotation.y = Math.PI;
  steeringWheel.add(logoBadge);

  steeringWheel.rotation.z = 0;
  group.updateMatrixWorld(true);
  const groupBox = new THREE.Box3().setFromObject(group);
  const groupSize = groupBox.getSize(new THREE.Vector3());
  const swBox = new THREE.Box3().setFromObject(steeringWheel);
  const swCenter = swBox.isEmpty()
    ? new THREE.Vector3(driverX, seatH - 0.21, 0.29)
    : swBox.getCenter(new THREE.Vector3());
  const swSize = swBox.getSize(new THREE.Vector3());
  const swRadius = swBox.isEmpty() ? 0.172 : THREE.MathUtils.clamp(Math.max(swSize.x, swSize.y) * 0.455, 0.155, 0.215);

  const detTrimMat = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.48, metalness: 0.22 });
  const detAlloyMat = new THREE.MeshStandardMaterial({ color: 0xb6c0ce, roughness: 0.24, metalness: 0.88 });
  const detMirrorMat = new THREE.MeshStandardMaterial({ color: 0x9cb4c8, roughness: 0.06, metalness: 0.94 });
  const detStitchMat = new THREE.MeshStandardMaterial({ color: profile.stitchHex, roughness: 0.48, metalness: 0.14 });

  // Wing Mirrors + Visors + Tweeter Pods + Climate Dials + Alloy Pedals
  const cabHalfW = THREE.MathUtils.clamp(groupSize.x * 0.485, 0.78, 1.12);
  const mirrorY = swCenter.y + 0.14;
  const mirrorZ = swCenter.z + 0.36;
  for (const side of [1, -1]) {
    const mirrorPod = new THREE.Group();
    mirrorPod.position.set(side * (cabHalfW + 0.055), mirrorY, mirrorZ);
    mirrorPod.rotation.y = side * -0.18;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, 0.055), detTrimMat);
    arm.position.set(-side * 0.065, -0.022, -0.02);
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.095, 0.075), hoodPaintMat);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.082, 0.014), detTrimMat);
    bezel.position.set(0, 0, -0.036);
    const sideMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.124, 0.070), detMirrorMat);
    sideMirrorGlass.position.set(0, 0, -0.044);
    sideMirrorGlass.rotation.y = Math.PI;
    mirrorPod.add(arm, shell, bezel, sideMirrorGlass);
    group.add(mirrorPod);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.095), slimHeadlinerMat);
    visor.position.set(side * (driverX + (side > 0 ? 0.0 : -0.02)), swCenter.y + 0.62, swCenter.z + 0.14);
    visor.rotation.x = 0.08;
    group.add(visor);

    const tweeter = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.014, 14), detAlloyMat);
    tweeter.rotation.x = Math.PI * 0.38;
    tweeter.rotation.z = side * 0.35;
    tweeter.position.set(side * (cabHalfW - 0.09), swCenter.y + 0.14, swCenter.z + 0.28);
    group.add(tweeter);
  }

  const dashStitch = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.2, cabHalfW * 1.82), 0.006, 0.012), detStitchMat);
  dashStitch.position.set(0, swCenter.y + 0.045, swCenter.z + 0.22);
  group.add(dashStitch);

  const climateBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.060, 0.022), detTrimMat);
  climateBar.position.set(stackX, swCenter.y - 0.04, swCenter.z + 0.29);
  climateBar.rotation.x = 0.14;
  group.add(climateBar);
  const hazardBtn = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.014), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  hazardBtn.position.set(stackX, swCenter.y - 0.04, swCenter.z + 0.276);
  group.add(hazardBtn);
  for (const dx of [-0.082, 0.082]) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.018, 16), detAlloyMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(stackX + dx, swCenter.y - 0.04, swCenter.z + 0.276);
    group.add(dial);
  }

  // Sport Aluminum Pedals
  const brakePedal = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.014), detAlloyMat);
  brakePedal.position.set(driverX + 0.04, swCenter.y - 0.56, swCenter.z + 0.22);
  brakePedal.rotation.x = -0.35;
  const gasPedal = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.105, 0.014), detAlloyMat);
  gasPedal.position.set(driverX - 0.09, swCenter.y - 0.56, swCenter.z + 0.23);
  gasPedal.rotation.x = -0.35;
  group.add(brakePedal, gasPedal);

  const colWrap = new THREE.Group();
  colWrap.position.copy(swCenter);
  colWrap.position.z += 0.06;
  for (const sx of [1, -1]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.125, 8), detTrimMat);
    stalk.rotation.z = Math.PI / 2 + sx * 0.12;
    stalk.position.set(sx * 0.088, 0.012, 0.0);
    colWrap.add(stalk);

    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.072, 0.008), detAlloyMat);
    paddle.position.set(sx * 0.112, 0.02, 0.028);
    steeringWheel.add(paddle);
  }
  group.add(colWrap);

  // Driver seat, pedal footrests & live wheel-rim grip IK anchors
  const cockpitSeatAnchor = new THREE.Object3D();
  cockpitSeatAnchor.position.set(driverX, swCenter.y - 0.36, swCenter.z - 0.42);
  group.add(cockpitSeatAnchor);
  const cockpitFootL = new THREE.Object3D();
  cockpitFootL.position.set(driverX + 0.12, swCenter.y - 0.62, swCenter.z + 0.12);
  group.add(cockpitFootL);
  const cockpitFootR = new THREE.Object3D();
  cockpitFootR.position.set(driverX - 0.12, swCenter.y - 0.62, swCenter.z + 0.12);
  group.add(cockpitFootR);

  const cockpitWheelCenter = new THREE.Object3D();
  const cockpitGripL = new THREE.Object3D();
  const cockpitGripR = new THREE.Object3D();
  const wLWorld = group.localToWorld(swCenter.clone().add(new THREE.Vector3(swRadius * 0.94, 0.018, -0.014)));
  const wRWorld = group.localToWorld(swCenter.clone().add(new THREE.Vector3(-swRadius * 0.94, 0.018, -0.014)));
  const wCWorld = group.localToWorld(swCenter.clone());
  steeringWheel.add(cockpitWheelCenter, cockpitGripL, cockpitGripR);
  cockpitWheelCenter.position.copy(steeringWheel.worldToLocal(wCWorld));
  cockpitGripL.position.copy(steeringWheel.worldToLocal(wLWorld));
  cockpitGripR.position.copy(steeringWheel.worldToLocal(wRWorld));

  let lastGaugeDraw = 0;

  return {
    group,
    seatAnchor: cockpitSeatAnchor,
    footL: cockpitFootL,
    footR: cockpitFootR,
    wheelCenter: cockpitWheelCenter,
    gripL: cockpitGripL,
    gripR: cockpitGripR,
    setPaintColor(hex) {
      hoodPaintMat.color.set(hex);
    },
    getEyeLocal() {
      return new THREE.Vector3(driverX, swCenter.y + 0.25, swCenter.z - 0.36);
    },
    getLookLocal() {
      return new THREE.Vector3(driverX, swCenter.y - 0.16, 4.0);
    },
    update(state) {
      if (!group.visible) return;
      steeringWheel.rotation.z = -state.steerAngle * 2.35;
      group.updateMatrixWorld(true);

      const now = performance.now();
      if (now - lastGaugeDraw > 75) {
        lastGaugeDraw = now;
        cluster.draw(Math.abs(state.speed) * 3.6, state.rpm, state.gear, state.steerAngle);
      }
    },
  };
}
