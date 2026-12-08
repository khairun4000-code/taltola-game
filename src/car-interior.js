import * as THREE from 'three';
import { mergeStaticMeshes } from './scene-utils.js';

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
const _pbrTexCache = new Map();

function buildNoiseHeightField(size, freqA = 14, freqB = 31) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const g1 = Math.sin(u * freqA + Math.cos(v * (freqA - 3)) * 1.6) * Math.cos(v * freqA + Math.sin(u * (freqA + 2)) * 1.4);
      const g2 = Math.sin((u + v) * freqB) * Math.cos((u - v) * (freqB - 4));
      h[y * size + x] = 0.5 + 0.28 * g1 + 0.16 * g2;
    }
  }
  return h;
}

function heightFieldToNormalTexture(size, height, strength = 2.2, repeatX = 4, repeatY = 4) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (height[y * size + xp] - height[y * size + xm]) * strength;
      const dy = (height[yp * size + x] - height[ym * size + x]) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen; ny *= invLen; nz *= invLen;
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

function getLeatherMicroNormalMap() {
  if (_pbrTexCache.has('leather_pebble_n')) return _pbrTexCache.get('leather_pebble_n');
  const sz = 128;
  const h = buildNoiseHeightField(sz, 16, 29);
  const tex = heightFieldToNormalTexture(sz, h, 1.8, 5, 5);
  _pbrTexCache.set('leather_pebble_n', tex);
  return tex;
}

function getQuiltedLeatherTextureSet(seatHex = '#232830', stitchHex = '#d4b284', repeatX = 3, repeatY = 3) {
  const key = `quilted|${seatHex}|${stitchHex}|${repeatX}|${repeatY}`;
  if (_pbrTexCache.has(key)) return _pbrTexCache.get(key);
  const sz = 256;
  const h = buildNoiseHeightField(sz, 14, 27);
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(seatHex);
  const r0 = Math.round(col.r * 255);
  const g0 = Math.round(col.g * 255);
  const b0 = Math.round(col.b * 255);

  const img = ctx.createImageData(sz, sz);
  const px = img.data;
  const half = sz / 2;
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      // Diamond quilted cushion pillow profile + breathable micro-perforations
      const u1 = ((x + y) % half) / half;
      const v1 = ((x - y + sz) % half) / half;
      const dEdge = Math.min(u1, 1 - u1, v1, 1 - v1);
      const pillow = Math.min(1, dEdge * 8.0);
      const seamDip = dEdge < 0.045 ? -0.45 * (1 - dEdge / 0.045) : 0;
      const cellX = x % 16;
      const cellY = y % 16;
      const perf = (Math.hypot(cellX - 8, cellY - 8) < 1.9 && dEdge > 0.09) ? -0.34 : 0;
      const hi = y * sz + x;
      h[hi] = THREE.MathUtils.clamp(h[hi] * 0.45 + 0.35 + pillow * 0.20 + seamDip + perf, 0, 1);

      const shade = 0.84 + pillow * 0.18 + (perf < 0 ? -0.22 : 0) + seamDip * 0.35;
      const i4 = hi * 4;
      px[i4] = THREE.MathUtils.clamp(Math.round(r0 * shade), 0, 255);
      px[i4 + 1] = THREE.MathUtils.clamp(Math.round(g0 * shade), 0, 255);
      px[i4 + 2] = THREE.MathUtils.clamp(Math.round(b0 * shade), 0, 255);
      px[i4 + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Crisp dashed contrast diamond stitch threads along quilt seams
  ctx.strokeStyle = stitchHex;
  ctx.lineWidth = 2.0;
  ctx.setLineDash([5, 4]);
  for (let offset = -sz; offset <= sz * 2; offset += half) {
    ctx.beginPath(); ctx.moveTo(offset, 0); ctx.lineTo(offset + sz, sz); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(offset, sz); ctx.lineTo(offset + sz, 0); ctx.stroke();
  }
  ctx.setLineDash([]);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  map.anisotropy = 8;
  const normalMap = heightFieldToNormalTexture(sz, h, 2.5, repeatX, repeatY);
  const res = { map, normalMap };
  _pbrTexCache.set(key, res);
  return res;
}

function getAlcantaraTextureSet(baseHex = '#191c22', stitchHex = null) {
  const key = `alc|${baseHex}|${stitchHex || ''}`;
  if (_pbrTexCache.has(key)) return _pbrTexCache.get(key);
  const sz = 128;
  const h = buildNoiseHeightField(sz, 24, 37);
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  const col = new THREE.Color(baseHex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, sz, sz);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < sz; y += 3) {
    for (let x = 0; x < sz; x += 3) {
      if (((x * 7 + y * 13) % 11) < 3) ctx.fillRect(x, y, 2, 1);
    }
  }
  if (stitchHex) {
    ctx.strokeStyle = stitchHex;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.moveTo(0, sz * 0.2); ctx.lineTo(sz, sz * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, sz * 0.8); ctx.lineTo(sz, sz * 0.8); ctx.stroke();
    ctx.setLineDash([]);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.anisotropy = 8;
  const normalMap = heightFieldToNormalTexture(sz, h, 1.35, 4, 4);
  const res = { map, normalMap };
  _pbrTexCache.set(key, res);
  return res;
}

function getCabinWoodTexture() {
  if (_pbrTexCache.has('wood_map')) return _pbrTexCache.get('wood_map');
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#3a2011');
  g.addColorStop(0.35, '#59331c');
  g.addColorStop(0.7, '#442514');
  g.addColorStop(1, '#311a0d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let y = 2; y < h; y += 3.5) {
    ctx.strokeStyle = (Math.floor(y) % 2 === 0) ? 'rgba(20, 8, 2, 0.44)' : 'rgba(135, 78, 38, 0.20)';
    ctx.lineWidth = 1 + (y % 3) * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + Math.sin(y * 0.22) * 7, w * 0.66, y - Math.cos(y * 0.16) * 7, w, y);
    ctx.stroke();
  }
  // Organic burl walnut figure rings
  for (const [kx, ky, kr] of [[68, 42, 18], [182, 86, 22]]) {
    for (let r = 4; r <= kr; r += 4) {
      ctx.strokeStyle = 'rgba(22, 10, 4, 0.30)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 1.8, r * 0.65, 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  _pbrTexCache.set('wood_map', tex);
  return tex;
}

function getCabinCarbonTexture() {
  if (_pbrTexCache.has('carbon_map')) return _pbrTexCache.get('carbon_map');
  const sz = 128;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#12151b';
  ctx.fillRect(0, 0, sz, sz);
  const step = 16;
  for (let y = 0; y < sz; y += step) {
    for (let x = 0; x < sz; x += step) {
      const diag = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = diag ? '#2d333f' : '#111419';
      ctx.fillRect(x, y, step * 0.78, step * 0.48);
      ctx.fillStyle = diag ? '#1a1e26' : '#353c4a';
      ctx.fillRect(x + step * 0.22, y + step * 0.5, step * 0.78, step * 0.48);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 3);
  tex.anisotropy = 8;
  _pbrTexCache.set('carbon_map', tex);
  return tex;
}

function getCabinCarbonNormalMap() {
  if (_pbrTexCache.has('carbon_n')) return _pbrTexCache.get('carbon_n');
  const sz = 64;
  const h = new Float32Array(sz * sz);
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const weave = Math.sin((x + y) * 0.48) * 0.22 + Math.cos((x - y) * 0.48) * 0.22;
      h[y * sz + x] = 0.5 + weave;
    }
  }
  const tex = heightFieldToNormalTexture(sz, h, 1.8, 8, 5);
  _pbrTexCache.set('carbon_n', tex);
  return tex;
}

function getHoneycombMeshTextureSet() {
  if (_pbrTexCache.has('honda_honeycomb')) return _pbrTexCache.get('honda_honeycomb');
  const sz = 128;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090c10';
  ctx.fillRect(0, 0, sz, sz);
  ctx.strokeStyle = '#6f7988';
  ctx.lineWidth = 2.6;
  const rx = 16;
  const ry = 14;
  for (let row = -1; row <= sz / ry + 1; row++) {
    for (let col = -1; col <= sz / rx + 1; col++) {
      const cx = col * rx * 1.5;
      const cy = row * ry + (col % 2 === 0 ? 0 : ry * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * (rx * 0.52);
        const py = cy + Math.sin(a) * (ry * 0.52);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 1.3);
  map.anisotropy = 8;
  const res = { map };
  _pbrTexCache.set('honda_honeycomb', res);
  return res;
}

function getCarpetWeaveTexture(hexColor = '#1b1e24') {
  const key = `carpet|${hexColor}`;
  if (_pbrTexCache.has(key)) return _pbrTexCache.get(key);
  const sz = 128;
  const h = buildNoiseHeightField(sz, 32, 47);
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, sz, sz);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 0; y < sz; y += 4) {
    ctx.fillRect(0, y, sz, 1);
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 4, sz - 8, sz - 8);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 4);
  map.anisotropy = 8;
  const normalMap = heightFieldToNormalTexture(sz, h, 1.4, 4, 4);
  const res = { map, normalMap };
  _pbrTexCache.set(key, res);
  return res;
}

export function ensureInteriorTriplanarUVs(geom, texScale = 1.85) {
  if (!geom?.attributes?.position) return false;
  if (geom.attributes.uv) return false;
  const pos = geom.attributes.position;
  let norm = geom.attributes.normal;
  if (!norm) {
    geom.computeVertexNormals();
    norm = geom.attributes.normal;
  }
  const count = pos.count;
  const uvs = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = norm ? Math.abs(norm.getX(i)) : 0;
    const ny = norm ? Math.abs(norm.getY(i)) : 1;
    const nz = norm ? Math.abs(norm.getZ(i)) : 0;
    let u;
    let v;
    if (ny >= nx && ny >= nz) {
      u = px * texScale;
      v = pz * texScale;
    } else if (nx >= nz) {
      u = pz * texScale;
      v = py * texScale;
    } else {
      u = px * texScale;
      v = py * texScale;
    }
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = v;
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return true;
}

export function applyRichInteriorMaterialUpgrade(model, config) {
  const id = String(config?.id || '').replace(/_spawn_.*$/, '').toLowerCase();
  const isPolice = Boolean(config?.isPoliceUpgrade);
  const profile = resolveBrandInteriorProfile(config);
  const microNormal = getLeatherMicroNormalMap();

  model.traverse((ch) => {
    if (!ch.isMesh || !ch.material) return;
    const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
    for (const m of mats) {
      const mName = m?.name || '';
      const mn = mName.toLowerCase();
      if (!mn || /window|glass|tire|rim|caliper|disc|rotor|headlight|taillight|light_|plate|emblem|chrome$/i.test(mn)) continue;

      const needsTriplanar = (
        (id === 'honda_crv_2026' || id === 'bd_police_white_suv') && /^(int_base|okumen|black_ceramic)/i.test(mName)
      ) || (
        id === 'honda_vezel_rs' && /^(m_int|m_black_rubber_int|m_black_plastic_int)/i.test(mName)
      ) || (
        id === 'bmw_m4_csl' && /^(material_2125684715|car_plastic_dark|material_2125659471)/i.test(mName)
      ) || (
        id === 'bmw_m3' && /^(meshesinterior71mtl|meshespillars1mtl|meshesinterior231mtl|meshesdash11mtl)/i.test(mName)
      ) || (
        (id === 'toyota_fortuner' || id === 'bd_police_escort_suv') && /^(seat_leather|leather_123_all|leather|acnt_int|leather_egg|plastic_egg|black_int|plastic_1)/i.test(mName)
      ) || (
        (id === 'toyota_land_cruiser' || id === 'bd_police_prado_vip') && /^(white_leather_seats|white_leather_body|leather_handles|leather_points|black_leather|plastic_beige|wood|blackplastic_rough)/i.test(mName)
      );
      if (needsTriplanar) {
        ensureInteriorTriplanarUVs(ch.geometry, 1.8);
      }

      if (id === 'toyota_corolla' || id === 'bd_police_camry_vip' || id === 'nissan_sunny') {
        if (/^int_leather_seat/i.test(mName)) {
          const seatHex = id === 'nissan_sunny' ? '#8c775c' : (id === 'bd_police_camry_vip' ? '#58412b' : '#2a303a');
          const stitchHex = id === 'nissan_sunny' ? '#dec194' : (id === 'bd_police_camry_vip' ? '#d4b07a' : '#94a3b8');
          const set = getQuiltedLeatherTextureSet(seatHex, stitchHex, 3, 3);
          if (m.map) {
            m.color = new THREE.Color(id === 'nissan_sunny' ? '#dcd2c2' : (id === 'bd_police_camry_vip' ? '#cfc4b2' : '#c6cdd6'));
            m.normalMap = microNormal;
            m.normalScale = new THREE.Vector2(0.18, 0.18);
          } else {
            m.color = new THREE.Color('#ffffff');
            m.map = set.map;
            m.normalMap = set.normalMap;
            m.normalScale = new THREE.Vector2(0.24, 0.24);
          }
          m.roughness = 0.46;
          m.metalness = 0.06;
          if ('clearcoat' in m) { m.clearcoat = 0.12; m.clearcoatRoughness = 0.46; }
          m.needsUpdate = true;
        } else if (/^int_leather_bolster/i.test(mName)) {
          const bHex = id === 'nissan_sunny' ? '#4a3929' : (id === 'bd_police_camry_vip' ? '#251c14' : '#1b2028');
          const alc = getAlcantaraTextureSet(bHex, id === 'bd_police_camry_vip' ? '#d4a96a' : null);
          m.color = new THREE.Color('#ffffff');
          m.map = m.map || alc.map;
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.18, 0.18);
          m.roughness = 0.54;
          m.metalness = 0.05;
          m.needsUpdate = true;
        } else if (/^int_dash_dark/i.test(mName)) {
          m.color = new THREE.Color(id === 'nissan_sunny' ? '#24262b' : '#1d222b');
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.16, 0.16);
          m.roughness = 0.48;
          m.metalness = 0.08;
          m.envMapIntensity = 1.08;
          m.needsUpdate = true;
        } else if (/^int_trim_light/i.test(mName) || (id === 'nissan_sunny' && /^int_accent_silver/i.test(mName))) {
          if (id === 'bd_police_camry_vip' || id === 'nissan_sunny') {
            m.color = new THREE.Color('#e6dfd5');
            m.map = m.map || getCabinWoodTexture();
            m.roughness = 0.16;
            m.metalness = 0.14;
            if ('clearcoat' in m) { m.clearcoat = 0.86; m.clearcoatRoughness = 0.08; }
          } else {
            m.color = new THREE.Color('#8a96a8');
            m.roughness = 0.24;
            m.metalness = 0.78;
          }
          m.envMapIntensity = 1.32;
          m.needsUpdate = true;
        } else if (/^int_carpet/i.test(mName)) {
          const cSet = getCarpetWeaveTexture(id === 'nissan_sunny' ? '#362e24' : '#171a20');
          m.color = new THREE.Color('#ffffff');
          m.map = m.map || cSet.map;
          m.normalMap = cSet.normalMap;
          m.normalScale = new THREE.Vector2(0.20, 0.20);
          m.roughness = 0.88;
          m.metalness = 0.02;
          m.needsUpdate = true;
        }
      } else if ((id === 'honda_crv_2026' || id === 'bd_police_white_suv') && /^int_base/i.test(mName)) {
        m.color = new THREE.Color('#303846');
        m.normalMap = microNormal;
        m.normalScale = new THREE.Vector2(0.16, 0.16);
        m.roughness = 0.46;
        m.metalness = 0.09;
        m.envMapIntensity = 1.24;
        m.needsUpdate = true;
      } else if (id === 'honda_vezel_rs' && /^(m_int|m_black_rubber_int|m_black_plastic_int)/i.test(mName)) {
        m.color = new THREE.Color(mName.startsWith('M_INT') ? '#2e3542' : '#1f252f');
        m.normalMap = microNormal;
        m.normalScale = new THREE.Vector2(0.16, 0.16);
        m.roughness = mName.startsWith('M_INT') ? 0.48 : 0.56;
        m.metalness = 0.08;
        m.envMapIntensity = 1.20;
        m.needsUpdate = true;
      } else if (id === 'bmw_m4_csl' && /^(material_2125684715|car_plastic_dark|material_2125659471)/i.test(mName)) {
        m.color = new THREE.Color(mName === 'Car_plastic_dark' ? '#1c2028' : (/59471/.test(mName) ? '#7a1921' : '#262d38'));
        m.normalMap = microNormal;
        m.normalScale = new THREE.Vector2(0.16, 0.16);
        m.roughness = 0.48;
        m.metalness = 0.10;
        m.envMapIntensity = 1.18;
        m.needsUpdate = true;
      } else if (id === 'bmw_m3' && /^(meshesinterior71mtl|meshesinterior231mtl|meshesdash11mtl|meshespillars1mtl)/i.test(mName)) {
        if (/dash11/i.test(mName)) {
          m.map = m.map || getCabinCarbonTexture();
          m.normalMap = getCabinCarbonNormalMap();
          m.normalScale = new THREE.Vector2(0.22, 0.22);
          m.roughness = 0.24;
          m.metalness = 0.25;
        } else {
          m.color = new THREE.Color(/pillars/i.test(mName) ? '#2b313c' : '#212630');
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.16, 0.16);
          m.roughness = 0.48;
          m.metalness = 0.08;
        }
        m.envMapIntensity = 1.15;
        m.needsUpdate = true;
      } else if (id === 'toyota_prius' && /^(bootok0041mtl|interiorpisos002paint1mtl|interiorpisos1mtl|interiorbadge1mtl)/i.test(mName)) {
        if (/interiorpisos1mtl/i.test(mName)) {
          const cSet = getCarpetWeaveTexture('#191e26');
          m.map = m.map || cSet.map;
          m.normalMap = cSet.normalMap;
          m.roughness = 0.86;
          m.metalness = 0.04;
        } else {
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.18, 0.18);
          m.roughness = 0.50;
          m.metalness = 0.08;
        }
        m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, 1.15);
        m.needsUpdate = true;
      } else if (id === 'hanif_bus' && /^bus_trim_black/i.test(mName)) {
        m.normalMap = microNormal;
        m.normalScale = new THREE.Vector2(0.14, 0.14);
        m.roughness = 0.52;
        m.metalness = 0.12;
        m.envMapIntensity = 1.15;
        m.needsUpdate = true;
      } else if (/carbon/i.test(mn) && !m.normalMap) {
        m.normalMap = getCabinCarbonNormalMap();
        m.normalScale = new THREE.Vector2(0.22, 0.22);
        if ('clearcoat' in m) { m.clearcoat = 0.85; m.clearcoatRoughness = 0.08; }
        m.needsUpdate = true;
      } else if ((id === 'bmw_m5_cs' || id === 'bmw_m8_widebody' || id === 'audi_r8_v10' || id === 'audi_quattro_s1') && /interior|leather|mottled/i.test(mn) && !m.normalMap) {
        m.normalMap = microNormal;
        m.normalScale = new THREE.Vector2(0.16, 0.16);
        m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, 1.15);
        m.needsUpdate = true;
      } else if ((id === 'honda_civic_type_r') && /^m_inpa_dushboard|^m_inpa_console|^m_room_door|^m_seat_base/i.test(mn)) {
        if (/m_seat_base/i.test(mn)) {
          const alc = getAlcantaraTextureSet('#991b1b', '#f8fafc');
          m.map = m.map || alc.map;
          m.normalMap = alc.normalMap;
          m.normalScale = new THREE.Vector2(0.20, 0.20);
          m.roughness = 0.60;
        } else {
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.16, 0.16);
          m.roughness = 0.48;
        }
        m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, 1.14);
        m.needsUpdate = true;
      } else if ((id === 'toyota_land_cruiser' || id === 'bd_police_prado_vip') && /^(white_leather_seats|white_leather_body|leather_handles|leather_points|black_leather|plastic_beige|wood|screens|buttons|blackplastic_rough)$/i.test(mName)) {
        if (/^white_leather_seats$/i.test(mName)) {
          const seatHex = isPolice ? '#c7bda8' : '#d4c8b2';
          const qSet = getQuiltedLeatherTextureSet(seatHex, '#947c5d', 3, 3);
          m.color = new THREE.Color('#ffffff');
          m.map = m.map || qSet.map;
          m.normalMap = qSet.normalMap;
          m.normalScale = new THREE.Vector2(0.20, 0.20);
          m.roughness = 0.46;
          m.metalness = 0.06;
          if ('clearcoat' in m) { m.clearcoat = 0.14; m.clearcoatRoughness = 0.44; }
        } else if (/^white_leather_body$/i.test(mName)) {
          m.color = new THREE.Color(isPolice ? '#c4baa4' : '#cfc2aa');
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.12, 0.12);
          m.roughness = 0.50;
          m.metalness = 0.05;
        } else if (/^wood$/i.test(mName)) {
          m.color = new THREE.Color('#e6dcd0');
          m.map = m.map || getCabinWoodTexture();
          m.roughness = 0.14;
          m.metalness = 0.12;
          if ('clearcoat' in m) { m.clearcoat = 0.88; m.clearcoatRoughness = 0.08; }
        } else if (/^screens$/i.test(mName)) {
          m.color = new THREE.Color('#ffffff');
          m.emissive = new THREE.Color('#ffffff');
          if (m.map && !m.emissiveMap) m.emissiveMap = m.map;
          m.emissiveIntensity = 1.05;
          m.roughness = 0.14;
        } else if (/^buttons$/i.test(mName)) {
          m.emissive = new THREE.Color('#bfdbfe');
          m.emissiveIntensity = 0.18;
        } else {
          if (/^plastic_beige$/i.test(mName)) m.color = new THREE.Color('#c7b89e');
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.12, 0.12);
          m.roughness = /black_leather/i.test(mName) ? 0.48 : 0.60;
          m.metalness = 0.06;
        }
        m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, 1.15);
        m.needsUpdate = true;
      } else if ((id === 'toyota_fortuner' || id === 'bd_police_escort_suv') && /^(seat_leather|leather_123_all|leather|acnt_int|leather_egg|plastic_egg|black_int|plastic_1|stitch)$/i.test(mName)) {
        if (/^(seat_leather|leather_123_all)$/i.test(mName)) {
          m.color = new THREE.Color(isPolice ? '#1e242e' : '#3a291e');
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.18, 0.18);
          m.roughness = 0.46;
          m.metalness = 0.06;
          if ('clearcoat' in m) { m.clearcoat = 0.12; m.clearcoatRoughness = 0.44; }
        } else if (/^(leather|leather_egg|plastic_egg)$/i.test(mName)) {
          // Fortuner A-pillars & upper trim use `leather` / `*_egg` — keep crisp smooth light-stone weave (NO diamond map!)
          m.color = new THREE.Color(/egg/i.test(mName) ? '#cfc8ba' : '#252a33');
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.08, 0.08);
          m.roughness = /egg/i.test(mName) ? 0.76 : 0.50;
          m.metalness = 0.04;
        } else if (/^acnt_int$/i.test(mName)) {
          m.color = new THREE.Color('#4a3120');
          m.roughness = 0.16;
          m.metalness = 0.18;
          if ('clearcoat' in m) { m.clearcoat = 0.85; m.clearcoatRoughness = 0.09; }
        } else if (/^stitch$/i.test(mName)) {
          m.color = new THREE.Color(isPolice ? '#60a5fa' : '#cfa872');
          m.roughness = 0.55;
        } else {
          m.color = new THREE.Color('#1a1f27');
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.14, 0.14);
          m.roughness = 0.50;
          m.metalness = 0.07;
        }
        m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, 1.12);
        m.needsUpdate = true;
      } else if ((id === 'toyota_land_cruiser' || id === 'bd_police_prado_vip' || id === 'toyota_fortuner' || id === 'bd_police_escort_suv') && /leather|black_int|plastic_1|acnt_int|interior|dark/i.test(mn) && !m.normalMap) {
        m.normalMap = microNormal;
        m.normalScale = new THREE.Vector2(0.14, 0.14);
        m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, 1.12);
        m.needsUpdate = true;
      } else if (id === 'toyota_alphard' && (/table|sibo|nasiji|grain|inpa|fr_door|rr_door|ekisyou/i.test(mn))) {
        if (/table/i.test(mn)) {
          m.color = new THREE.Color('#e8ddd0');
          m.map = m.map || getCabinWoodTexture();
          m.roughness = 0.16;
          m.metalness = 0.14;
          if ('clearcoat' in m) { m.clearcoat = 0.88; m.clearcoatRoughness = 0.08; }
        } else if (/ekisyou/i.test(mn)) {
          m.emissive = new THREE.Color('#1e3a8a');
          m.emissiveIntensity = 0.30;
          m.roughness = 0.14;
        } else if (!m.normalMap) {
          m.normalMap = microNormal;
          m.normalScale = new THREE.Vector2(0.15, 0.15);
          m.roughness = Math.min(m.roughness ?? 0.62, 0.50);
        }
        m.envMapIntensity = Math.max(m.envMapIntensity ?? 1.0, 1.14);
        m.needsUpdate = true;
      }
    }
  });
  void isPolice;
  void profile;
}

export function resolveBrandInteriorProfile(config) {
  const id = String(config?.id || '').toLowerCase();
  const nm = String(config?.name || '').toLowerCase();
  const isPolice = Boolean(config?.isPoliceUpgrade);
  if (config?.isBMW || id.includes('bmw') || nm.includes('bmw')) {
    const isCSL = id.includes('m4_csl') || id.includes('m5_cs');
    return {
      brand: 'bmw',
      brandTitle: isCSL ? (id.includes('m4_csl') ? 'BMW M4 CSL · iDRIVE' : 'BMW M5 CS · iDRIVE') : 'BMW iDRIVE M',
      emblem: 'bmw',
      accentHex: isCSL ? '#ef4444' : '#38bdf8',
      secondaryHex: '#ef4444',
      ambientHex: isCSL ? 0xef4444 : 0x0ea5e9,
      dashHex: 0x181c23,
      lowerDashHex: 0x12151b,
      pillarHex: 0x262b34,
      trimType: 'carbon',
      trimHex: 0x242a34,
      metalHex: 0xc8d2df,
      stitchHex: isCSL ? 0xdc2626 : 0x38bdf8,
      seatHex: 0x1b1f27,
      bolsterHex: isCSL ? 0x8f1820 : 0x13161d,
      wheelStripeHex: 0xdc2626,
      woodAccent: false,
      isPolice,
    };
  }
  if (id.includes('audi') || nm.includes('audi')) {
    const isS1 = id.includes('quattro_s1');
    return {
      brand: 'audi',
      brandTitle: isS1 ? 'AUDI SPORT QUATTRO S1' : 'AUDI VIRTUAL COCKPIT',
      emblem: 'audi',
      accentHex: isS1 ? '#f59e0b' : '#ef4444',
      secondaryHex: '#facc15',
      ambientHex: isS1 ? 0xf59e0b : 0xef4444,
      dashHex: 0x191c22,
      lowerDashHex: 0x12151a,
      pillarHex: 0x252a32,
      trimType: 'carbon',
      trimHex: 0x2e343e,
      metalHex: 0xd4dce6,
      stitchHex: isS1 ? 0xf59e0b : 0xe11d48,
      seatHex: 0x1a1d24,
      bolsterHex: 0x2a1419,
      wheelStripeHex: isS1 ? 0xf59e0b : 0xe11d48,
      woodAccent: false,
      isPolice,
    };
  }
  if (id.includes('honda') || id.includes('white_suv') || nm.includes('honda') || nm.includes('civic') || nm.includes('cr-v') || nm.includes('vezel')) {
    const isTypeR = id.includes('civic') || id.includes('type_r');
    const isVezel = id.includes('vezel');
    return {
      brand: 'honda',
      brandTitle: isPolice ? 'HONDA DMP PATROL' : (isTypeR ? 'HONDA TYPE R +R' : (isVezel ? 'HONDA VEZEL RS' : 'HONDA CR-V CONNECT')),
      emblem: (isTypeR || isVezel) ? 'honda_red' : 'honda',
      accentHex: (isTypeR || isVezel) ? '#ef4444' : '#38bdf8',
      secondaryHex: '#f59e0b',
      ambientHex: (isTypeR || isVezel) ? 0xdc2626 : 0x38bdf8,
      dashHex: 0x1d222a,
      lowerDashHex: 0x161a21,
      pillarHex: (isTypeR || isVezel) ? 0x1e2229 : 0xd5cfbe,
      trimType: isVezel ? 'silver' : 'honeycomb',
      trimHex: isVezel ? 0x2a303a : 0x7c8798,
      metalHex: 0xcad3df,
      stitchHex: (isTypeR || isVezel) ? 0xdc2626 : 0xe2e8f0,
      seatHex: isTypeR ? 0x991b1b : (isVezel ? 0x1c2028 : 0x222730),
      bolsterHex: isVezel ? 0x7f1d1d : 0x15181f,
      wheelStripeHex: (isTypeR || isVezel) ? 0xdc2626 : 0xcbd5e1,
      woodAccent: false,
      isPolice,
    };
  }
  if (id.includes('nissan') || nm.includes('sunny')) {
    return {
      brand: 'nissan',
      brandTitle: 'NISSAN SUNNY N16 EX',
      emblem: 'nissan',
      accentHex: '#f59e0b',
      secondaryHex: '#22c55e',
      ambientHex: 0xf59e0b,
      dashHex: 0x23262c,
      lowerDashHex: 0x453425,
      pillarHex: 0xdad2bf,
      trimType: 'wood',
      trimHex: 0x784a2a,
      metalHex: 0xd0d8e2,
      stitchHex: 0xd9b37c,
      seatHex: 0x857056,
      bolsterHex: 0x473626,
      wheelStripeHex: 0xcbd5e1,
      woodAccent: true,
      isPolice,
    };
  }
  const isVan = id.includes('hiace') || id.includes('townace');
  if (isVan) {
    return {
      brand: 'toyota_van',
      brandTitle: id.includes('townace') ? 'TOYOTA TOWNACE GL' : 'TOYOTA HIACE H200',
      emblem: 'toyota',
      accentHex: '#38bdf8',
      secondaryHex: '#f59e0b',
      ambientHex: 0x38bdf8,
      dashHex: 0x22272f,
      lowerDashHex: 0x2f2d28,
      pillarHex: 0xdad4c3,
      trimType: 'silver',
      trimHex: 0x848f9e,
      metalHex: 0xc8d1dc,
      stitchHex: 0x94a3b8,
      seatHex: 0x3a404a,
      bolsterHex: 0x242830,
      wheelStripeHex: 0xcbd5e1,
      woodAccent: false,
      isPolice,
    };
  }
  const isPrius = id.includes('prius');
  const isWoodLuxury = id.includes('alphard') || id.includes('land_cruiser') || id.includes('prado') || id.includes('camry');
  return {
    brand: isPrius ? 'toyota_prius' : 'toyota_luxury',
    brandTitle: isPrius
      ? 'PRIUS HYBRID SYNERGY'
      : (isPolice
        ? (id.includes('camry') ? 'VIP ESCORT CAMRY' : 'FORTUNER ESCORT')
        : (id.includes('camry') ? 'TOYOTA CAMRY' : (id.includes('corolla') ? 'TOYOTA COROLLA' : 'TOYOTA EXECUTIVE'))),
    emblem: isPrius ? 'toyota_hybrid' : 'toyota',
    accentHex: isPrius ? '#22d3ee' : '#38bdf8',
    secondaryHex: '#fbbf24',
    ambientHex: isPrius ? 0x22d3ee : (isWoodLuxury ? 0xf59e0b : 0x38bdf8),
    dashHex: 0x1e222a,
    lowerDashHex: isWoodLuxury ? 0x2a2119 : 0x171b22,
    pillarHex: 0xe2dcc9,
    trimType: isWoodLuxury ? 'wood' : 'silver',
    trimHex: 0x9aa4b2,
    metalHex: 0xd6dee8,
    stitchHex: isPrius ? 0x22d3ee : (isWoodLuxury ? 0xd4b284 : 0x94a3b8),
    seatHex: isPrius ? 0x4b535f : (isWoodLuxury ? 0x4b3826 : 0x232830),
    bolsterHex: isPrius ? 0x232831 : 0x191c23,
    wheelStripeHex: isPrius ? 0x22d3ee : 0xd4d8e0,
    woodAccent: isWoodLuxury,
    isPolice,
  };
}

function createBrandClusterPainter(profile, config) {
  const id = String(config?.id || '').replace(/_spawn_.*$/, '').toLowerCase();
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  let lastSig = '';
  const draw = (speedKmh = 0, rpm = 920, gear = 'N', steerAngle = 0) => {
    const sig = `${Math.round(speedKmh)}|${Math.round(rpm / 65)}|${gear}|${steerAngle > 0.14 ? 1 : (steerAngle < -0.14 ? -1 : 0)}`;
    if (sig === lastSig) return;
    lastSig = sig;
    ctx.fillStyle = '#070b11';
    ctx.fillRect(0, 0, 512, 192);
    const bgGrad = ctx.createRadialGradient(256, 96, 18, 256, 96, 260);
    bgGrad.addColorStop(0, profile.brand === 'bmw' ? '#101d2e' : (profile.accentHex === '#ef4444' ? '#200b10' : (profile.brand === 'toyota_prius' ? '#041f27' : '#0b1522')));
    bgGrad.addColorStop(1, '#04070b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 192);

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.20)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 504, 184);

    if (profile.brand === 'bmw') {
      const mCols = ['#38bdf8', '#1d4ed8', '#ef4444'];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = mCols[i];
        ctx.fillRect(166 + i * 60, 12, 56, 5);
      }
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(118, 108, 66, Math.PI * 0.72, Math.PI * 1.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(394, 108, 66, Math.PI * 1.15, Math.PI * 2.28); ctx.stroke();

      const spdFrac = THREE.MathUtils.clamp(speedKmh / 240, 0, 1);
      ctx.strokeStyle = profile.accentHex;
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

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(202, 40, 108, 98);
      ctx.strokeStyle = profile.accentHex;
      ctx.lineWidth = 2;
      ctx.strokeRect(202, 40, 108, 98);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 46px sans-serif';
      ctx.fillText(String(gear), 256, 98);
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(id === 'bmw_m4_csl' ? 'CSL TRACK' : (id === 'bmw_m5_cs' ? 'M5 CS SPORT' : 'M SPORT MODE'), 256, 126);
    } else if (profile.brand === 'toyota_prius') {
      // Iconic 2012 Prius Cyan VFD Panoramic Digital Cluster + Hybrid Synergy CHG/ECO/PWR Bar
      ctx.fillStyle = '#031921';
      ctx.fillRect(10, 10, 492, 172);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 62px monospace';
      ctx.fillText(String(Math.round(speedKmh)).padStart(2, '0'), 28, 92);
      ctx.font = 'bold 13px sans-serif';
      ctx.fillStyle = '#67e8f9';
      ctx.fillText('KM/H', 116, 86);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('READY', 30, 128);
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(`GEAR ${gear}`, 30, 162);

      // Hybrid Synergy Meter Bar (CHG | ECO | PWR)
      ctx.fillStyle = '#0b2936';
      ctx.fillRect(184, 34, 298, 42);
      const loadFrac = THREE.MathUtils.clamp((rpm - 800) / 5500, 0.08, 1.0);
      const barW = Math.round(loadFrac * 290);
      const grad = ctx.createLinearGradient(188, 0, 478, 0);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(0.55, '#4ade80');
      grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad;
      ctx.fillRect(188, 40, barW, 30);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('CHG', 190, 26);
      ctx.fillText('ECO HYBRID', 285, 26);
      ctx.fillText('PWR', 446, 26);

      // Hybrid Battery SOC Bars + Energy Flow Card
      ctx.strokeStyle = '#0e7490';
      ctx.strokeRect(184, 94, 298, 66);
      ctx.fillStyle = '#99f6e4';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('HYBRID SYNERGY BATTERY SOC', 198, 114);
      for (let b = 0; b < 8; b++) {
        ctx.fillStyle = b < 6 ? '#22d3ee' : '#164e63';
        ctx.fillRect(198 + b * 34, 126, 26, 22);
      }
    } else if (profile.brand === 'audi' && id !== 'audi_quattro_s1') {
      // Audi 12.3" Virtual Cockpit: Central High-Impact V10 Tachometer + Dual Side Telemetry
      ctx.fillStyle = '#0b151e';
      ctx.fillRect(14, 16, 134, 152);
      ctx.fillRect(364, 16, 134, 152);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(40, 150); ctx.lineTo(84, 92); ctx.lineTo(84, 28); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('KHULNA NAV', 24, 34);
      ctx.fillText('JESSORE RD', 24, 156);
      ctx.fillText('V10 TELEMETRY', 374, 34);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('OIL  94°C', 374, 68);
      ctx.fillText('BAR  1.12', 374, 96);
      ctx.fillText(`GEAR ${gear}`, 374, 126);

      const cx = 256;
      const cy = 98;
      const r = 74;
      const rpmFrac = THREE.MathUtils.clamp(rpm / 8700, 0, 1);
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.76, Math.PI * 2.24); ctx.stroke();
      ctx.strokeStyle = rpmFrac > 0.80 ? '#ef4444' : '#facc15';
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.76, Math.PI * 0.76 + rpmFrac * Math.PI * 1.48); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 40px sans-serif';
      ctx.fillText(String(Math.round(speedKmh)), cx, 102);
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`KM/H · ${gear}`, cx, 126);
    } else if (id === 'audi_quattro_s1') {
      // 1986 Sport Quattro S1 Group B Amber VDO 4-Dial Bank
      const dials = [
        [74, 96, 52, THREE.MathUtils.clamp(speedKmh / 240, 0, 1), String(Math.round(speedKmh)), 'KM/H'],
        [194, 96, 58, THREE.MathUtils.clamp(rpm / 8200, 0, 1), (rpm / 1000).toFixed(1), 'RPM'],
        [318, 96, 52, THREE.MathUtils.clamp((rpm - 900) / 6200, 0.1, 1), '1.8', 'BAR BOOST'],
        [436, 96, 48, 0.62, '92°', 'OIL C'],
      ];
      for (const [cx, cy, r, frac, val, lbl] of dials) {
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#140c04';
        ctx.fill();
        const a = Math.PI * 0.78 + frac * Math.PI * 1.44;
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6)); ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(val, cx, cy + 20);
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(lbl, cx, cy + 34);
      }
    } else {
      // Fortuner / Honda / Nissan Twin Chrome-Ring Optitron & Honda Shift-LED Cluster
      if (profile.brand === 'honda') {
        const rpmFracH = THREE.MathUtils.clamp(rpm / 7800, 0, 1);
        for (let i = 0; i < 10; i++) {
          const lit = (i / 10) <= rpmFracH;
          ctx.fillStyle = lit ? (i >= 7 ? '#ef4444' : (i >= 4 ? '#f59e0b' : '#22c55e')) : '#1e293b';
          ctx.beginPath(); ctx.arc(176 + i * 18, 16, 4.5, 0, Math.PI * 2); ctx.fill();
        }
      }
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

        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        for (let t = 0; t <= 8; t++) {
          const ang = Math.PI * 0.78 + (t / 8) * Math.PI * 1.44;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ang) * (r - 12), cy + Math.sin(ang) * (r - 12));
          ctx.lineTo(cx + Math.cos(ang) * (r - 2), cy + Math.sin(ang) * (r - 2));
          ctx.stroke();
        }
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
      drawDial(404, 102, 70, rpmFrac, (rpm / 1000).toFixed(1), 'x1000 RPM', rpmFrac > 0.78 ? '#ef4444' : '#4ade80', profile.brand === 'nissan' ? '#f59e0b' : '#38bdf8');

      ctx.fillStyle = profile.brand === 'nissan' ? '#0a2216' : '#0e1826';
      ctx.fillRect(202, 28, 108, 112);
      ctx.strokeStyle = profile.accentHex;
      ctx.lineWidth = 2;
      ctx.strokeRect(202, 28, 108, 112);
      ctx.fillStyle = profile.accentHex;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(profile.isPolice ? 'PATROL MID' : (profile.brand === 'nissan' ? 'N16 TRIP' : 'ECO / DRIVE'), 256, 44);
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
    ctx.fillText('◀', 226, 174);
    ctx.fillStyle = steerAngle < -0.14 ? '#4ade80' : '#334155';
    ctx.fillText('▶', 286, 174);

    tex.needsUpdate = true;
  };
  draw(0, 920, 'P', 0);
  return { tex, draw };
}

const _brandInfoTexCache = new Map();
function createBrandInfotainmentTex(profile, config) {
  const key = `${profile.brandTitle}|${config?.name || ''}|${profile.accentHex}|${profile.isPolice ? 1 : 0}`;
  if (_brandInfoTexCache.has(key)) return _brandInfoTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = 448;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#070e17';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#0e1d30';
  ctx.fillRect(0, 0, c.width, 34);
  ctx.fillStyle = profile.accentHex;
  ctx.fillRect(0, 32, c.width, 2);
  ctx.font = 'bold 13px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(profile.brandTitle, 14, 17);
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(348, 8, 86, 18);
  ctx.fillStyle = '#052e16';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(profile.isPolice ? 'CODE-3 LIVE' : 'GPS ACTIVE', 391, 17);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0b1815';
  ctx.fillRect(14, 46, 224, 196);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  for (let gx = 42; gx < 238; gx += 32) {
    ctx.beginPath(); ctx.moveTo(gx, 48); ctx.lineTo(gx, 240); ctx.stroke();
  }
  for (let gy = 74; gy < 242; gy += 32) {
    ctx.beginPath(); ctx.moveTo(16, gy); ctx.lineTo(236, gy); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(217, 237, 156, 0.50)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 46, 224, 196);

  ctx.strokeStyle = profile.accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(46, 230);
  ctx.lineTo(124, 142);
  ctx.lineTo(124, 58);
  ctx.moveTo(24, 142);
  ctx.lineTo(224, 142);
  ctx.stroke();
  ctx.fillStyle = '#22c55e';
  ctx.beginPath(); ctx.arc(124, 142, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.arc(124, 142, 3.5, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText('JESSORE RD', 132, 72);
  ctx.fillText('SHIB BARI', 24, 134);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText((config?.name || 'Vehicle').slice(0, 18), 252, 62);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px sans-serif';
  ctx.fillText('KHULNA METRO ROUTE', 252, 84);
  ctx.fillText('TALTOLA · JESSORE RD', 252, 102);

  ctx.fillStyle = '#132030';
  ctx.fillRect(252, 118, 178, 36);
  for (let i = 0; i < 6; i++) {
    const bh = 8 + ((i * 7 + 5) % 16);
    ctx.fillStyle = profile.accentHex;
    ctx.fillRect(260 + i * 7, 146 - bh, 4, bh);
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('FM 96.4 · BT AUDIO', 310, 136);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(252, 162, 178, 34);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('23°C | DUAL CLIMATE | 24°C', 260, 179);

  ctx.fillStyle = profile.isPolice ? '#2563eb' : '#22c55e';
  ctx.fillRect(252, 204, 178, 32);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(profile.isPolice ? 'DMP / KMP PATROL READY' : 'NAVIGATION · READY', 341, 220);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _brandInfoTexCache.set(key, tex);
  return tex;
}

const _brandEmblemTexCache = new Map();
function createBrandEmblemTex(profile) {
  if (_brandEmblemTexCache.has(profile.emblem)) return _brandEmblemTexCache.get(profile.emblem);
  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = 128;
  logoCanvas.height = 128;
  const ctx = logoCanvas.getContext('2d');
  ctx.fillStyle = profile.emblem === 'honda_red' ? '#991b1b' : '#11151b';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = profile.emblem === 'toyota_hybrid' ? '#22d3ee' : '#d8e0ea';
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
  } else if (profile.emblem === 'honda' || profile.emblem === 'honda_red') {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.strokeRect(30, 32, 68, 64);
    ctx.fillStyle = '#f8fafc';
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
    ctx.strokeStyle = profile.emblem === 'toyota_hybrid' ? '#67e8f9' : '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(64, 64, 42, 27, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(64, 54, 24, 11, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(64, 64, 11, 25, 0, 0, Math.PI * 2); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(logoCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _brandEmblemTexCache.set(profile.emblem, tex);
  return tex;
}

function updateHierarchyWorld(obj) {
  let root = obj;
  while (root && root.parent) root = root.parent;
  if (root) root.updateMatrixWorld(true);
}

const _cslHeadrestTexCache = { tex: null };
function getCslHeadrestEmblemTex() {
  if (_cslHeadrestTexCache.tex) return _cslHeadrestTexCache.tex;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 56;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#11141a';
  ctx.fillRect(0, 0, 160, 56);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 152, 48);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(14, 14, 10, 28);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(26, 14, 10, 28);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(38, 14, 10, 28);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 28px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('CSL', 60, 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cslHeadrestTexCache.tex = tex;
  return tex;
}

function attachSteeringWheelUpgrade(steeringWheelNode, bodyTiltGroup, profile, cfg, isFullWheel = false, procWheelVisuals = null, procColumnGroup = null) {
  if (!steeringWheelNode || !bodyTiltGroup) return;
  const trimMat = new THREE.MeshStandardMaterial({ color: profile.metalHex, roughness: 0.22, metalness: 0.86 });
  const darkRimMat = new THREE.MeshPhysicalMaterial({ color: 0x15181e, roughness: 0.44, metalness: 0.12, clearcoat: 0.18 });
  const accentMat = new THREE.MeshStandardMaterial({ color: profile.wheelStripeHex, roughness: 0.30, metalness: 0.15 });
  const stitchMat = new THREE.MeshStandardMaterial({ color: profile.stitchHex, roughness: 0.50, metalness: 0.10 });

  if (isFullWheel) {
    if (procWheelVisuals) procWheelVisuals.visible = false;
    if (procColumnGroup) procColumnGroup.visible = false;
    const wGrp = new THREE.Group();
    wGrp.name = 'CustomBrandSteeringWheel';
    const r = 0.168;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0185, 16, 40), darkRimMat);
    const innerStitch = new THREE.Mesh(new THREE.TorusGeometry(r - 0.014, 0.0022, 8, 36), stitchMat);
    const marker = new THREE.Mesh(new THREE.TorusGeometry(0.0195, 0.0024, 8, 16), accentMat);
    marker.rotation.y = Math.PI * 0.5;
    marker.position.set(0, r, 0);

    // Sculpted 9-and-3 perforated leather thumb bolsters
    for (const sx of [-1, 1]) {
      const thumbGrip = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, 0.056, 6, 12), darkRimMat);
      thumbGrip.position.set(sx * (r - 0.003), 0.012, -0.002);
      thumbGrip.rotation.z = -sx * 0.14;
      wGrp.add(thumbGrip);
    }

    // Tapered metallic spoke blades + satin multifunction switch pods
    const makeTrapezoidSpoke = (wOuter, wInner, h) => {
      const sh = new THREE.Shape();
      sh.moveTo(-wOuter * 0.5, -h * 0.5);
      sh.lineTo(wOuter * 0.5, -h * 0.42);
      sh.lineTo(wInner * 0.5, h * 0.42);
      sh.lineTo(-wInner * 0.5, h * 0.5);
      sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
      geo.center();
      return geo;
    };

    const spokeGeoH = makeTrapezoidSpoke(0.032, 0.022, r * 0.72);
    for (const sx of [-1, 1]) {
      const spArm = new THREE.Mesh(spokeGeoH, darkRimMat);
      spArm.rotation.z = sx * (Math.PI * 0.5 + 0.14);
      spArm.position.set(sx * r * 0.45, -0.012, 0.004);
      const spBlade = new THREE.Mesh(new THREE.BoxGeometry(r * 0.68, 0.013, 0.015), trimMat);
      spBlade.rotation.z = -sx * 0.14;
      spBlade.position.set(sx * r * 0.45, -0.016, 0.001);
      const swPod = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.026, 0.014), darkRimMat);
      swPod.rotation.z = -sx * 0.12;
      swPod.position.set(sx * 0.088, -0.004, -0.004);
      wGrp.add(spArm, spBlade, swPod);
    }

    const spokeB = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, r * 0.80, 12), darkRimMat);
    spokeB.position.set(0, -r * 0.47, 0.004);
    const spokeBTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, r * 0.68, 0.015), trimMat);
    spokeBTrim.position.set(0, -r * 0.47, 0.0);

    // Contoured rounded airbag boss + satin chamfer bezel + crisp brand badge
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.050, 0.060, 0.034, 24), darkRimMat);
    hub.rotation.x = Math.PI * 0.5;
    hub.position.z = 0.002;
    const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.050, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), darkRimMat);
    hubCap.rotation.x = -Math.PI * 0.5;
    hubCap.scale.set(1.0, 1.0, 0.32);
    hubCap.position.z = -0.011;
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.0026, 10, 24), trimMat);
    hubRing.position.z = -0.022;
    const emblem = new THREE.Mesh(
      new THREE.CircleGeometry(0.020, 24),
      new THREE.MeshBasicMaterial({ map: createBrandEmblemTex(profile) }),
    );
    emblem.position.z = -0.0242;
    emblem.rotation.y = Math.PI;
    wGrp.add(rim, innerStitch, marker, spokeB, spokeBTrim, hub, hubCap, hubRing, emblem);

    if (cfg.paddles) {
      for (const sx of [-1, 1]) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.072, 0.006), trimMat);
        pad.position.set(sx * 0.105, 0.022, 0.024);
        wGrp.add(pad);
      }
    }
    steeringWheelNode.add(wGrp);

    // Non-rotating column shroud + turn/wiper stalks mounted on parent pivot if distinct from spin node
    const colHost = steeringWheelNode.parent && steeringWheelNode.parent !== bodyTiltGroup ? steeringWheelNode.parent : null;
    if (colHost && !colHost.getObjectByName('CraftedColumnStalks')) {
      const colGrp = new THREE.Group();
      colGrp.name = 'CraftedColumnStalks';
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.14, 16), darkRimMat);
      shroud.rotation.x = Math.PI * 0.5;
      shroud.position.set(0, -0.006, 0.085);
      colGrp.add(shroud);
      for (const sx of [-1, 1]) {
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0065, 0.092, 8), darkRimMat);
        stalk.rotation.z = sx * (Math.PI * 0.5 - 0.22);
        stalk.position.set(sx * 0.078, 0.010, 0.045);
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0060, 0.022, 8), trimMat);
        tip.rotation.z = stalk.rotation.z;
        tip.position.set(sx * 0.118, 0.019, 0.045);
        colGrp.add(stalk, tip);
      }
      colHost.add(colGrp);
    }
    return;
  }

  // Mount crisp brand medallion, 12-o'clock motorsport marker, paddles & satellite buttons directly on GLB wheel
  const prevZ = steeringWheelNode.rotation.z;
  steeringWheelNode.rotation.z = 0;
  updateHierarchyWorld(bodyTiltGroup);
  const wb = new THREE.Box3().setFromObject(steeringWheelNode);
  if (wb.isEmpty()) {
    steeringWheelNode.rotation.z = prevZ;
    return;
  }
  const cWorld = wb.getCenter(new THREE.Vector3());
  const cLocal = bodyTiltGroup.worldToLocal(cWorld.clone());
  const szWorld = wb.getSize(new THREE.Vector3());
  const rad = THREE.MathUtils.clamp(Math.min(szWorld.x, Math.max(szWorld.y, szWorld.z)) * 0.46, 0.145, 0.185);

  const decGrp = new THREE.Group();
  decGrp.name = 'BuiltinWheelEmbellishment';
  decGrp.position.copy(cLocal);
  decGrp.rotation.x = cfg.wheelTilt ?? 0.36;

  // Locate exact driver-facing hub Z along local -Z via raycast inside decGrp space
  let hubFaceZ = -0.024;
  bodyTiltGroup.add(decGrp);
  updateHierarchyWorld(bodyTiltGroup);
  const wheelMeshes = [];
  steeringWheelNode.traverse((o) => { if (o.isMesh && o.visible) wheelMeshes.push(o); });
  if (wheelMeshes.length) {
    const rc = new THREE.Raycaster(
      new THREE.Vector3(0, 0, -0.15).applyMatrix4(decGrp.matrixWorld),
      new THREE.Vector3(0, 0, 1).transformDirection(decGrp.matrixWorld).normalize(),
      0.01,
      0.32,
    );
    const hits = rc.intersectObjects(wheelMeshes, false);
    if (hits.length) {
      const invDec = new THREE.Matrix4().copy(decGrp.matrixWorld).invert();
      const pt = hits[0].point.clone().applyMatrix4(invDec);
      hubFaceZ = THREE.MathUtils.clamp(pt.z - 0.004, -0.065, 0.012);
    }
  }

  if (cfg.addHubEmblem) {
    const badgeRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0028, 8, 22), trimMat);
    badgeRing.position.set(0, 0, hubFaceZ);
    const badge = new THREE.Mesh(
      new THREE.CircleGeometry(0.020, 22),
      new THREE.MeshBasicMaterial({ map: createBrandEmblemTex(profile) }),
    );
    badge.position.set(0, 0, hubFaceZ - 0.0015);
    badge.rotation.y = Math.PI;
    decGrp.add(badgeRing, badge);
  }

  if (cfg.topRing) {
    const tRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.020, 0.0028, 8, 16),
      new THREE.MeshStandardMaterial({ color: cfg.topRing, roughness: 0.28 }),
    );
    tRing.rotation.y = Math.PI * 0.5;
    tRing.position.set(0, rad * 0.96, 0);
    decGrp.add(tRing);
  }
  if (cfg.mButtons) {
    for (const sx of [-1, 1]) {
      const mBtn = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.016, 0.012),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, emissiveIntensity: 0.35, roughness: 0.30 }),
      );
      mBtn.position.set(sx * 0.088, 0.036, hubFaceZ + 0.004);
      decGrp.add(mBtn);
    }
  }
  if (cfg.paddles) {
    for (const sx of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.072, 0.007), trimMat);
      pad.position.set(sx * 0.112, 0.020, 0.028);
      decGrp.add(pad);
    }
  }

  updateHierarchyWorld(bodyTiltGroup);
  steeringWheelNode.attach(decGrp);
  steeringWheelNode.rotation.z = prevZ;
}

function makeBeveledSeatSlab(w, h, d, bevel = 0.016) {
  const hw = Math.max(0.02, w * 0.5 - bevel);
  const hh = Math.max(0.02, h * 0.5 - bevel);
  const sh = new THREE.Shape();
  const r = Math.min(0.03, hw * 0.35, hh * 0.35);
  sh.moveTo(-hw + r, -hh);
  sh.lineTo(hw - r, -hh);
  sh.quadraticCurveTo(hw, -hh, hw, -hh + r);
  sh.lineTo(hw, hh - r);
  sh.quadraticCurveTo(hw, hh, hw - r, hh);
  sh.lineTo(-hw + r, hh);
  sh.quadraticCurveTo(-hw, hh, -hw, hh - r);
  sh.lineTo(-hw, -hh + r);
  sh.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: Math.max(0.01, d - bevel * 1.4),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}

function buildSeatAndBolsterPads(group, seatData, profile, isCSL = false) {
  const qSet = getQuiltedLeatherTextureSet(`#${new THREE.Color(profile.seatHex).getHexString()}`, `#${new THREE.Color(profile.stitchHex).getHexString()}`, 2, 2);
  const quiltMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: qSet.map,
    normalMap: qSet.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.46,
    metalness: 0.06,
    clearcoat: 0.14,
  });
  const alcSet = getAlcantaraTextureSet(`#${new THREE.Color(profile.bolsterHex).getHexString()}`, `#${new THREE.Color(profile.stitchHex).getHexString()}`);
  const alcMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: alcSet.map,
    normalMap: alcSet.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughness: 0.64,
    metalness: 0.04,
  });
  const stayMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.18, metalness: 0.90 });

  for (const s of seatData) {
    const cw = s.cw || 0.36;
    const ch = s.ch || 0.042;
    const cd = s.cd || 0.40;
    const bh = s.bh || 0.46;
    const tilt = s.tilt || -0.17;

    const padCush = new THREE.Mesh(makeBeveledSeatSlab(cw, cd, ch, 0.015), quiltMat);
    padCush.rotation.x = Math.PI * 0.5;
    padCush.position.set(s.x, s.cy, s.cz);
    group.add(padCush);

    const bLegGeo = makeBeveledSeatSlab(0.068, cd + 0.02, ch + 0.024, 0.014);
    for (const sx of [-1, 1]) {
      const bLeg = new THREE.Mesh(bLegGeo, alcMat);
      bLeg.rotation.x = Math.PI * 0.5;
      bLeg.position.set(s.x + sx * (cw * 0.5 + 0.024), s.cy + 0.020, s.cz);
      bLeg.rotation.z = -sx * 0.18;
      group.add(bLeg);
    }

    const padBack = new THREE.Mesh(makeBeveledSeatSlab(cw - 0.04, bh, 0.044, 0.016), quiltMat);
    padBack.position.set(s.x, s.by, s.bz);
    padBack.rotation.x = tilt;
    group.add(padBack);

    const bWingGeo = makeBeveledSeatSlab(0.072, bh * 0.92, 0.064, 0.014);
    for (const sx of [-1, 1]) {
      const bShoulder = new THREE.Mesh(bWingGeo, alcMat);
      bShoulder.position.set(s.x + sx * (cw * 0.5 + 0.016), s.by + 0.01, s.bz + 0.018);
      bShoulder.rotation.x = tilt;
      bShoulder.rotation.y = sx * 0.24;
      group.add(bShoulder);
    }

    // Twin chrome headrest posts + contoured pillow headrest
    for (const sx of [-0.048, 0.048]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.085, 8), stayMat);
      post.position.set(s.x + sx, s.by + bh * 0.5 + 0.036, s.bz - 0.028);
      post.rotation.x = tilt * 0.6;
      group.add(post);
    }
    const head = new THREE.Mesh(makeBeveledSeatSlab(0.20, 0.145, 0.075, 0.020), alcMat);
    head.position.set(s.x, s.by + bh * 0.5 + 0.115, s.bz - 0.042);
    head.rotation.x = tilt * 0.6;
    group.add(head);

    if (isCSL) {
      const cslBadge = new THREE.Mesh(
        new THREE.PlaneGeometry(0.11, 0.038),
        new THREE.MeshBasicMaterial({ map: getCslHeadrestEmblemTex() }),
      );
      cslBadge.position.set(s.x, head.position.y, head.position.z + 0.042);
      cslBadge.rotation.x = head.rotation.x;
      group.add(cslBadge);
    }
  }
}

function addCabinOverheadHeader(group, { roofY, mirZ, visorZ, visorW = 0.34, visorInsetX = 0.12, pillarHex = 0x262b34, bezelMat, dialRingMat, skipVisors = false }) {
  const mirY = roofY - 0.105;
  const mirHousing = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.044, 0.018), bezelMat);
  mirHousing.position.set(0, mirY, mirZ);
  const mirStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.078, 8), bezelMat);
  mirStalk.rotation.x = 0.35;
  mirStalk.position.set(0, mirY + 0.042, mirZ + 0.016);
  const mirGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.180, 0.036),
    new THREE.MeshStandardMaterial({ color: 0x3b4d5c, metalness: 0.92, roughness: 0.08 }),
  );
  mirGlass.position.set(0, mirY, mirZ - 0.010);
  mirGlass.rotation.y = Math.PI;
  group.add(mirHousing, mirStalk, mirGlass);

  if (!skipVisors) {
    const domeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.020, 0.095), bezelMat);
    domeHousing.position.set(0, roofY - 0.020, mirZ - 0.06);
    const domeLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.005, 0.040),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.32, roughness: 0.28 }),
    );
    domeLens.position.set(0, roofY - 0.031, mirZ - 0.06);
    const visorMat = new THREE.MeshStandardMaterial({ color: pillarHex, roughness: 0.78, metalness: 0.03 });
    for (const sx of [-1, 1]) {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(visorW, 0.012, 0.088), visorMat);
      visor.position.set(sx * (visorW * 0.5 + visorInsetX), roofY - 0.042, visorZ);
      visor.rotation.x = -0.16;
      const strap = new THREE.Mesh(new THREE.BoxGeometry(visorW * 0.26, 0.004, 0.016), dialRingMat);
      strap.position.set(sx * (visorW * 0.5 + visorInsetX), roofY - 0.049, visorZ - 0.01);
      group.add(visor, strap);
    }
    group.add(domeHousing, domeLens);
  }
}

export function createBuiltinCabinUpgrade(config, driverX = 0.40, rayCtx = null) {
  const id = String(config?.id || '').replace(/_spawn_.*$/, '');
  const specs = {
    bmw_m4_csl: {
      realGlbCabin: true, snapDash: true, overlaySeats: true, seatCSL: true, floorMats: true,
      clusterPos: [0.403, 0.955, 0.445], clusterW: 0.26, clusterH: 0.090,
      infoPos: [0.02, 0.955, 0.455], infoW: 0.235, infoH: 0.106, infoYaw: 0.14,
      trimPos: [0.0, 0.875, 0.45], trimW: 1.22, trimH: 0.026,
      swZ: 0.361, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#dc2626', mButtons: true, wheelTilt: 0.29 },
    },
    bmw_m5_cs: {
      realGlbCabin: true, snapDash: true, floorMats: true,
      clusterPos: [0.391, 0.945, 0.44], clusterW: 0.26, clusterH: 0.090,
      infoPos: [0.02, 0.980, 0.49], infoW: 0.245, infoH: 0.112, infoYaw: 0.12,
      trimPos: [0.0, 0.895, 0.49], trimW: 1.24, trimH: 0.026,
      swZ: 0.382, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#dc2626', mButtons: true },
    },
    bmw_m8_widebody: {
      realGlbCabin: true, snapDash: true, floorMats: true,
      clusterPos: [0.388, 0.840, 0.415], clusterW: 0.255, clusterH: 0.088,
      infoPos: [0.01, 0.845, 0.405], infoW: 0.235, infoH: 0.108, infoYaw: 0.12,
      trimPos: [0.0, 0.775, 0.40], trimW: 1.20, trimH: 0.024,
      swZ: 0.256, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#38bdf8', mButtons: true },
    },
    bmw_m3: {
      realGlbCabin: true, snapDash: true, snapInfo: false, overlaySeats: true, console: true, doorTrim: true, floorMats: true,
      clusterPos: [0.341, 0.845, 0.525], clusterW: 0.25, clusterH: 0.088,
      infoPos: [0.01, 0.835, 0.462], infoW: 0.22, infoH: 0.105, infoYaw: 0.16,
      trimPos: [0.0, 0.765, 0.48], trimW: 1.18, trimH: 0.024,
      swZ: 0.466, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#38bdf8', mButtons: false },
    },
    audi_r8_v10: {
      realGlbCabin: true, snapDash: true, floorMats: true,
      clusterPos: [0.348, 0.825, 0.54], clusterW: 0.26, clusterH: 0.092,
      infoPos: [0.04, 0.78, 0.55], infoW: 0.18, infoH: 0.090, infoYaw: 0.14,
      trimPos: [0.0, 0.74, 0.54], trimW: 1.14, trimH: 0.022,
      swZ: 0.37,
      wheelDecor: { paddles: true, topRing: '#ef4444', mButtons: true, wheelTilt: 0.32 },
    },
    audi_quattro_s1: {
      realGlbCabin: true, snapDash: true,
      clusterPos: [0.288, 0.855, 0.31], clusterW: 0.24, clusterH: 0.084,
      infoPos: [0.0, 0.78, 0.32], infoW: 0.16, infoH: 0.080, infoYaw: 0.08, skipInfotainment: true,
      trimPos: [0.02, 0.78, 0.30], trimW: 1.05, trimH: 0.020,
      swZ: 0.11,
      wheelDecor: { paddles: false, topRing: '#f59e0b' },
    },
    audi_r15_tdi: {
      realGlbCabin: true,
      clusterPos: [0.185, 0.685, 0.655], clusterW: 0.165, clusterH: 0.072,
      infoPos: [0.185, 0.685, 0.655], infoW: 0.14, infoH: 0.06, infoYaw: 0.0, skipInfotainment: true,
      trimPos: [0.185, 0.59, 0.67], trimW: 0.42, trimH: 0.014,
      swZ: 0.635, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#ef4444' },
    },
    honda_civic_type_r: {
      realGlbCabin: true, snapDash: true, floorMats: true,
      clusterPos: [-0.361, 0.905, 0.49], clusterW: 0.25, clusterH: 0.090,
      infoPos: [0.0, 0.970, 0.49], infoW: 0.22, infoH: 0.112, infoYaw: -0.08,
      trimPos: [0.0, 0.865, 0.50], trimW: 1.18, trimH: 0.024,
      swZ: 0.384,
      wheelDecor: { paddles: true, topRing: '#dc2626' },
    },
    honda_crv_2026: {
      snapDash: true, snapInfo: false, skipTrimBar: false, skipVisors: true, honeycombBar: true,
      overlaySeats: true, doorTrim: true, floorMats: true, console: true,
      clusterPos: [-0.374, 1.080, 0.585], clusterW: 0.245, clusterH: 0.092,
      infoPos: [-0.01, 1.132, 0.548], infoW: 0.235, infoH: 0.116, infoYaw: -0.05,
      trimPos: [-0.01, 0.948, 0.52], trimW: 1.12, trimH: 0.028,
      swZ: 0.436, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#cbd5e1', wheelTilt: 0.41 },
    },
    bd_police_white_suv: {
      snapDash: true, snapInfo: false, skipTrimBar: false, skipVisors: true, honeycombBar: true,
      overlaySeats: true, doorTrim: true, floorMats: true, console: true,
      clusterPos: [-0.374, 1.080, 0.585], clusterW: 0.245, clusterH: 0.092,
      infoPos: [-0.01, 1.132, 0.548], infoW: 0.235, infoH: 0.116, infoYaw: -0.05,
      trimPos: [-0.01, 0.948, 0.52], trimW: 1.12, trimH: 0.028,
      swZ: 0.436, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#38bdf8', wheelTilt: 0.41 },
    },
    honda_vezel_rs: {
      snapDash: true, snapInfo: false, skipTrimBar: false, skipVisors: true,
      overlaySeats: true, vents: true, doorTrim: true, floorMats: true, console: true,
      clusterPos: [-0.343, 1.050, 0.555], clusterW: 0.235, clusterH: 0.088,
      infoPos: [0.0, 1.068, 0.500], infoW: 0.215, infoH: 0.110, infoYaw: -0.06,
      trimPos: [0.0, 0.920, 0.51], trimW: 1.10, trimH: 0.026,
      swZ: 0.412, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#dc2626', wheelTilt: 0.40 },
    },
    bd_police_camry_vip: {
      realGlbCabin: true, snapDash: false, skipCluster: true, snapInfo: false,
      clusterPos: [0.398, 0.960, 0.520], clusterW: 0.255, clusterH: 0.092,
      infoPos: [0.0, 0.928, 0.472], infoW: 0.195, infoH: 0.105, infoYaw: 0.04, infoPitch: -0.10,
      trimPos: [0.0, 0.895, 0.495], trimW: 1.20, trimH: 0.028,
      swZ: 0.37, pinZ: true,
      wheelDecor: { paddles: false },
    },
    toyota_corolla: {
      realGlbCabin: true, snapDash: false, skipCluster: true, snapInfo: false,
      clusterPos: [0.398, 0.960, 0.520], clusterW: 0.255, clusterH: 0.092,
      infoPos: [0.0, 0.928, 0.472], infoW: 0.195, infoH: 0.105, infoYaw: 0.04, infoPitch: -0.10,
      trimPos: [0.0, 0.895, 0.495], trimW: 1.20, trimH: 0.028,
      swZ: 0.37, pinZ: true,
      wheelDecor: { paddles: true },
    },
    nissan_sunny: {
      realGlbCabin: true, snapDash: true,
      clusterPos: [0.361, 0.915, 0.505], clusterW: 0.24, clusterH: 0.088,
      infoPos: [0.0, 0.855, 0.475], infoW: 0.195, infoH: 0.105, infoYaw: 0.05,
      trimPos: [0.0, 0.805, 0.47], trimW: 1.16, trimH: 0.026,
      swZ: 0.42, pinZ: true,
      wheelDecor: { paddles: false },
    },
    toyota_fortuner: {
      realGlbCabin: true, snapDash: true,
      clusterPos: [-0.375, 1.225, 0.645], clusterW: 0.25, clusterH: 0.092,
      infoPos: [0.015, 1.185, 0.595], infoW: 0.205, infoH: 0.112, infoYaw: -0.04,
      trimPos: [0.0, 1.13, 0.61], trimW: 1.22, trimH: 0.024,
      swZ: 0.48, pinZ: true,
      wheelDecor: { paddles: true },
    },
    bd_police_escort_suv: {
      realGlbCabin: true, snapDash: true,
      clusterPos: [-0.375, 1.225, 0.645], clusterW: 0.25, clusterH: 0.092,
      infoPos: [0.015, 1.185, 0.595], infoW: 0.205, infoH: 0.112, infoYaw: -0.04,
      trimPos: [0.0, 1.13, 0.61], trimW: 1.22, trimH: 0.024,
      swZ: 0.48, pinZ: true,
      wheelDecor: { paddles: false, topRing: '#38bdf8' },
    },
    toyota_land_cruiser: {
      realGlbCabin: true, snapDash: false, skipCluster: true, skipInfotainment: true,
      clusterPos: [0.421, 1.265, 0.706], clusterW: 0.255, clusterH: 0.092,
      infoPos: [0.0, 1.325, 0.618], infoW: 0.255, infoH: 0.098, infoYaw: 0.05,
      trimPos: [0.0, 1.17, 0.56], trimW: 1.26, trimH: 0.026,
      swZ: 0.435, pinZ: true,
      analogNeedles: [
        { pos: [0.506, 1.260, 0.706], type: 'rpm', maxVal: 7000, len: 0.039, col: 0xff3b1f },
        { pos: [0.328, 1.260, 0.706], type: 'speed', maxVal: 220, len: 0.039, col: 0xff3b1f },
      ],
      wheelDecor: null,
    },
    bd_police_prado_vip: {
      realGlbCabin: true, snapDash: false, skipCluster: true, skipInfotainment: true,
      clusterPos: [0.421, 1.265, 0.706], clusterW: 0.255, clusterH: 0.092,
      infoPos: [0.0, 1.325, 0.618], infoW: 0.255, infoH: 0.098, infoYaw: 0.05,
      trimPos: [0.0, 1.17, 0.56], trimW: 1.26, trimH: 0.026,
      swZ: 0.435, pinZ: true,
      analogNeedles: [
        { pos: [0.506, 1.260, 0.706], type: 'rpm', maxVal: 7000, len: 0.039, col: 0x38bdf8 },
        { pos: [0.328, 1.260, 0.706], type: 'speed', maxVal: 220, len: 0.039, col: 0x38bdf8 },
      ],
      wheelDecor: null,
    },
    toyota_alphard: {
      realGlbCabin: true, snapDash: false, snapInfo: false,
      clusterPos: [-0.384, 1.225, 0.715], clusterW: 0.245, clusterH: 0.088,
      infoPos: [0.014, 1.236, 0.745], infoW: 0.248, infoH: 0.132, infoYaw: -0.02, infoPitch: -0.22,
      trimPos: [0.0, 1.19, 0.76], trimW: 1.26, trimH: 0.030,
      swZ: 0.63, pinZ: true,
      wheelDecor: { paddles: true, topRing: '#eab308' },
    },
    toyota_prius: {
      realGlbCabin: true, snapDash: true, skipVisors: true,
      clusterPos: [0.04, 1.045, 0.485], clusterW: 0.34, clusterH: 0.080,
      infoPos: [0.0, 0.855, 0.475], infoW: 0.21, infoH: 0.114, infoYaw: 0.05,
      trimPos: [0.0, 0.910, 0.50], trimW: 1.16, trimH: 0.022,
      swZ: 0.418, pinZ: false, overlaySeats: true, floorMats: true, priusHybridAccent: true,
      wheelDecor: { paddles: false, topRing: '#22d3ee', wheelTilt: 0.47 },
    },
    toyota_hiace: {
      clusterPos: [0.36, 1.36, 1.44], clusterW: 0.28, clusterH: 0.102,
      infoPos: [0.0, 1.34, 1.42], infoW: 0.23, infoH: 0.125, infoYaw: 0.08,
      trimPos: [0.0, 1.27, 1.42], trimW: 1.34, trimH: 0.028,
      swZ: 1.30, pinZ: true, fullCabin: 'hiace', console: true, vents: true, doorTrim: true, floorMats: true,
      buildFullWheel: true, wheelDecor: { paddles: false },
    },
    toyota_townace: {
      clusterPos: [-0.39, 1.27, 0.90], clusterW: 0.27, clusterH: 0.098,
      infoPos: [0.0, 1.26, 0.88], infoW: 0.22, infoH: 0.120, infoYaw: -0.08,
      trimPos: [0.0, 1.19, 0.89], trimW: 1.32, trimH: 0.026,
      swZ: 0.71, pinZ: true, fullCabin: 'townace', console: true, vents: true, doorTrim: true, floorMats: true,
      buildFullWheel: true, wheelDecor: { paddles: false },
    },
  };
  const spSrc = specs[id];
  if (!spSrc) return null;
  const sp = {
    ...spSrc,
    clusterPos: [...spSrc.clusterPos],
    infoPos: [...spSrc.infoPos],
    trimPos: [...spSrc.trimPos],
    pinZ: Boolean(spSrc.pinZ),
  };

  // Build reusable non-glass GLB ray targets for tight 1mm surface placement
  const rayTargets = [];
  let invBody = null;
  if (rayCtx?.orientedWrapper && rayCtx?.bodyTiltGroup) {
    rayCtx.bodyTiltGroup.updateMatrixWorld(true);
    rayCtx.orientedWrapper.updateMatrixWorld(true);
    invBody = new THREE.Matrix4().copy(rayCtx.bodyTiltGroup.matrixWorld).invert();
    const exclMeshes = new Set();
    if (rayCtx.excludeRoot) {
      rayCtx.excludeRoot.traverse((o) => { if (o.isMesh) exclMeshes.add(o); });
    }
    rayCtx.orientedWrapper.traverse((ch) => {
      if (!ch.isMesh || !ch.visible || exclMeshes.has(ch)) return;
      const m = Array.isArray(ch.material) ? ch.material[0] : ch.material;
      const mn = (m?.name || '').toLowerCase();
      if (m && (m.transparent || /glass|window|mirror|blocker/i.test(mn))) return;
      rayTargets.push(ch);
    });
  }

  const probeRay = (ox, oy, oz, dx, dy, dz, nearD = 0.02, farD = 1.2) => {
    if (!rayTargets.length || !invBody) return null;
    const rc = new THREE.Raycaster(
      new THREE.Vector3(ox, oy, oz).applyMatrix4(rayCtx.bodyTiltGroup.matrixWorld),
      new THREE.Vector3(dx, dy, dz).transformDirection(rayCtx.bodyTiltGroup.matrixWorld).normalize(),
      nearD,
      farD,
    );
    const hits = rc.intersectObjects(rayTargets, false);
    return hits.length ? hits[0].point.clone().applyMatrix4(invBody) : null;
  };

  if (sp.snapDash && rayTargets.length) {
    // Snap slim live displays flush 5-12mm in front of real GLB dial/screen surfaces (never occluded or Z-fighting!)
    const clHit = probeRay(sp.clusterPos[0], sp.clusterPos[1], sp.swZ + 0.05, 0, 0, 1, 0.04, 0.65);
    if (clHit && Math.abs(clHit.z - sp.clusterPos[2]) < 0.16 && clHit.z > sp.swZ + 0.09) {
      sp.clusterPos[2] = clHit.z - 0.006;
    }
    if (!sp.skipInfotainment && sp.snapInfo !== false) {
      const inHit = probeRay(sp.infoPos[0], sp.infoPos[1], sp.swZ - 0.04, 0, 0, 1, 0.04, 0.75);
      if (inHit && Math.abs(inHit.z - sp.infoPos[2]) < 0.16 && inHit.z > sp.swZ + 0.02) {
        sp.infoPos[2] = inHit.z - 0.012;
      }
    }
  } else if (!sp.pinZ && rayTargets.length) {
    const clHit = probeRay(sp.clusterPos[0], sp.clusterPos[1], sp.swZ + 0.04, 0, 0, 1, 0.04, 0.95);
    const inHit = probeRay(sp.infoPos[0], sp.infoPos[1], sp.swZ - 0.06, 0, 0, 1, 0.04, 0.95);
    const trHitC = probeRay(0, sp.trimPos[1], sp.swZ - 0.06, 0, 0, 1, 0.04, 0.95);
    const trHitS = probeRay(sp.clusterPos[0] * 0.65, sp.trimPos[1], sp.swZ - 0.04, 0, 0, 1, 0.04, 0.95);
    if (clHit) sp.clusterPos[2] = Math.max(sp.swZ + 0.085, Math.min(clHit.z - 0.022, sp.clusterPos[2]));
    if (inHit) sp.infoPos[2] = Math.max(sp.swZ - 0.02, Math.min(inHit.z - 0.028, sp.infoPos[2]));
    if (trHitC || trHitS) {
      const zMin = Math.min(trHitC ? trHitC.z : 0.68, trHitS ? trHitS.z : 0.68);
      sp.trimPos[2] = Math.max(sp.swZ + 0.04, Math.min(zMin - 0.024, sp.trimPos[2]));
    }
  }

  const profile = resolveBrandInteriorProfile(config);
  const group = new THREE.Group();
  group.name = `BuiltinCabinUpgrade_${id}`;

  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.34, metalness: 0.45 });
  const cowlMat = new THREE.MeshPhysicalMaterial({ color: profile.dashHex, roughness: 0.54, metalness: 0.08, clearcoat: 0.14 });
  const lowerMat = new THREE.MeshStandardMaterial({ color: profile.lowerDashHex, roughness: 0.64, metalness: 0.06 });
  const hcSet = sp.honeycombBar ? getHoneycombMeshTextureSet() : null;
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: (sp.honeycombBar || profile.trimType === 'carbon' || profile.trimType === 'wood') ? 0xffffff : profile.trimHex,
    map: sp.honeycombBar
      ? hcSet.map
      : (profile.trimType === 'carbon' ? getCabinCarbonTexture() : (profile.trimType === 'wood' ? getCabinWoodTexture() : null)),
    normalMap: profile.trimType === 'carbon' ? getCabinCarbonNormalMap() : null,
    metalness: sp.honeycombBar ? 0.58 : (profile.trimType === 'silver' ? 0.84 : 0.22),
    roughness: sp.honeycombBar ? 0.26 : (profile.trimType === 'wood' ? 0.15 : 0.20),
    clearcoat: (profile.trimType === 'wood' || profile.trimType === 'carbon') ? 0.85 : 0.30,
  });
  const dialRingMat = new THREE.MeshStandardMaterial({ color: profile.metalHex, roughness: 0.18, metalness: 0.90 });
  const ambientMat = new THREE.MeshBasicMaterial({ color: profile.ambientHex });
  const darkVentMat = new THREE.MeshStandardMaterial({ color: 0x090c11, roughness: 0.72 });
  const leatherDarkMat = new THREE.MeshStandardMaterial({ color: 0x14171d, roughness: 0.50, metalness: 0.08 });

  const isRealCabin = Boolean(sp.realGlbCabin);
  const slimFlushDepth = isRealCabin ? 0.004 : 0.016;
  const keepLiveParts = [];
  const liveNeedles = [];

  // 1. Live Animated Instrument Cluster (razor-slim flush inlay on real GLB cabins — NO black bezel slabs blocking factory dash!)
  const cluster = sp.skipCluster ? null : createBrandClusterPainter(profile, config);
  if (!sp.skipCluster && cluster) {
    const cPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(sp.clusterW, sp.clusterH),
      new THREE.MeshBasicMaterial({
        map: cluster.tex,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    cPlane.userData.skipMerge = true;
    keepLiveParts.push(cPlane);

    if (isRealCabin) {
      cPlane.position.set(...sp.clusterPos);
      cPlane.rotation.x = -0.06;
      cPlane.rotation.y = Math.PI;
      group.add(cPlane);
    } else {
      const cHousing = new THREE.Mesh(
        new THREE.BoxGeometry(sp.clusterW + 0.020, sp.clusterH + 0.018, slimFlushDepth),
        bezelMat,
      );
      cHousing.position.set(...sp.clusterPos);
      cHousing.rotation.x = 0.10;
      cPlane.position.set(0, 0, -(slimFlushDepth * 0.5 + 0.0015));
      cPlane.rotation.y = Math.PI;
      cHousing.add(cPlane);

      const cChromeRim = new THREE.Mesh(new THREE.BoxGeometry(sp.clusterW + 0.026, sp.clusterH + 0.024, 0.006), trimMat);
      cChromeRim.position.set(0, 0, -0.003);
      cHousing.add(cChromeRim);
      keepLiveParts.push(cChromeRim);
      if (sp.fullCabin) {
        const cBrow = new THREE.Mesh(
          new THREE.CylinderGeometry(sp.clusterW * 0.54, sp.clusterW * 0.54, 0.070, 18, 1, false, -Math.PI * 0.34, Math.PI * 0.68),
          cowlMat,
        );
        cBrow.rotation.x = Math.PI * 0.5;
        cBrow.scale.set(1.0, 0.35, 1.0);
        cBrow.position.set(0, sp.clusterH * 0.22, -0.016);
        cHousing.add(cBrow);
        keepLiveParts.push(cBrow);
      }
      group.add(cHousing);
    }
  }

  // 1b. Physical 3D Twisting Analog Needles mounted directly onto factory GLB twin-dial clusters (e.g., Land Cruiser / Prado)
  if (Array.isArray(sp.analogNeedles) && sp.analogNeedles.length) {
    const capDarkMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.35, metalness: 0.45 });
    for (const nd of sp.analogNeedles) {
      const dialHolder = new THREE.Group();
      dialHolder.position.set(...nd.pos);
      dialHolder.rotation.x = 0.08;
      dialHolder.userData.skipMerge = true;

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0090, 0.004, 14), capDarkMat);
      cap.rotation.x = Math.PI * 0.5;
      cap.userData.skipMerge = true;
      const capRim = new THREE.Mesh(new THREE.TorusGeometry(0.0080, 0.0012, 8, 16), dialRingMat);
      capRim.position.z = -0.0022;
      capRim.userData.skipMerge = true;

      const needlePivot = new THREE.Group();
      needlePivot.name = `AnalogNeedle_${nd.type || 'dial'}`;
      needlePivot.position.z = -0.0026;
      needlePivot.userData.skipMerge = true;
      const needleLen = nd.len || 0.039;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.0034, needleLen, 0.0018),
        new THREE.MeshBasicMaterial({ color: nd.col ?? 0xff3b1f }),
      );
      blade.position.y = needleLen * 0.5 - 0.006;
      blade.userData.skipMerge = true;
      needlePivot.add(blade);
      needlePivot.rotation.z = -2.25;

      dialHolder.add(cap, capRim, needlePivot);
      group.add(dialHolder);
      liveNeedles.push({
        pivot: needlePivot,
        type: nd.type,
        maxVal: nd.maxVal || (nd.type === 'rpm' ? 7000 : 220),
        curAngle: -2.25,
      });
    }
  }

  // 2. Center Infotainment Screen (clean screen plane without clunky black backing box on real GLB dashboards)
  if (!sp.skipInfotainment) {
    const infoTex = createBrandInfotainmentTex(profile, config);
    const iPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(sp.infoW, sp.infoH),
      new THREE.MeshBasicMaterial({
        map: infoTex,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    iPlane.userData.skipMerge = true;
    keepLiveParts.push(iPlane);

    if (isRealCabin) {
      iPlane.position.set(...sp.infoPos);
      iPlane.rotation.order = 'YXZ';
      iPlane.rotation.y = Math.PI + (sp.infoYaw || 0);
      iPlane.rotation.x = -(sp.infoPitch || 0);
      group.add(iPlane);
    } else {
      const iBezel = new THREE.Mesh(
        new THREE.BoxGeometry(sp.infoW + 0.016, sp.infoH + 0.016, slimFlushDepth),
        bezelMat,
      );
      iBezel.position.set(...sp.infoPos);
      iBezel.rotation.order = 'YXZ';
      iBezel.rotation.y = sp.infoYaw || 0;
      iBezel.rotation.x = sp.infoPitch || 0;
      iPlane.position.set(0, 0, -(slimFlushDepth * 0.5 + 0.0015));
      iPlane.rotation.y = Math.PI;
      iBezel.add(iPlane);

      if (sp.fullCabin) {
        const iFrameRim = new THREE.Mesh(new THREE.BoxGeometry(sp.infoW + 0.022, sp.infoH + 0.022, 0.006), trimMat);
        iFrameRim.position.z = 0.003;
        const startBtnRim = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.006, 12), dialRingMat);
        startBtnRim.rotation.x = Math.PI * 0.5;
        startBtnRim.position.set((driverX >= 0 ? 1 : -1) * (sp.infoW * 0.36), -sp.infoH * 0.5 - 0.018, -0.006);
        const startBtnCore = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 12),
          new THREE.MeshBasicMaterial({ color: 0xef4444 }),
        );
        startBtnCore.rotation.x = Math.PI * 0.5;
        startBtnCore.position.set(startBtnRim.position.x, startBtnRim.position.y, -0.009);
        startBtnCore.userData.skipMerge = true;
        iBezel.add(iFrameRim, startBtnRim, startBtnCore);
        keepLiveParts.push(iFrameRim, startBtnRim, startBtnCore);
      }
      group.add(iBezel);
    }
  }

  // 3. Signature Dashboard Trim Strip & A/C Vents (ONLY for non-realGLB cabins that need dash detail)
  if (!isRealCabin && !sp.skipTrimBar) {
    const trimBar = new THREE.Mesh(new THREE.BoxGeometry(sp.trimW, sp.trimH, 0.014), trimMat);
    trimBar.position.set(...sp.trimPos);
    const ambientBar = new THREE.Mesh(new THREE.BoxGeometry(sp.trimW * 0.94, 0.003, 0.008), ambientMat);
    ambientBar.position.set(sp.trimPos[0], sp.trimPos[1] - sp.trimH * 0.56, sp.trimPos[2] - 0.005);
    group.add(trimBar, ambientBar);
  }

  if (sp.honeycombBar) {
    for (const jx of [-0.46, -0.14, 0.14, 0.46]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.018, 8), dialRingMat);
      stalk.rotation.x = Math.PI * 0.5;
      stalk.position.set(sp.trimPos[0] + jx, sp.trimPos[1], sp.trimPos[2] - 0.014);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.006, 10), dialRingMat);
      cap.rotation.x = Math.PI * 0.5;
      cap.position.set(sp.trimPos[0] + jx, sp.trimPos[1], sp.trimPos[2] - 0.022);
      group.add(stalk, cap);
    }
  } else if (sp.vents) {
    for (const vx of [-0.52, -0.16, 0.16, 0.52]) {
      const vz = sp.trimPos[2] - 0.010;
      const vFrame = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.044, 0.014), dialRingMat);
      vFrame.position.set(vx, sp.trimPos[1], vz);
      const vCore = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.034, 0.016), darkVentMat);
      vCore.position.set(vx, sp.trimPos[1], vz - 0.001);
      group.add(vFrame, vCore);
      for (const ly of [-0.008, 0.008]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.090, 0.003, 0.004), dialRingMat);
        slat.position.set(vx, sp.trimPos[1] + ly, vz - 0.008);
        group.add(slat);
      }
    }
  }

  if (sp.priusHybridAccent) {
    // Iconic 2012 Prius glowing Blue Shift-By-Wire Joystick + P-Park button mounted onto real bridge console
    const conHit = probeRay(0.02, 1.02, 0.39, 0, -1, 0, 0.04, 0.85);
    const bridgeY = conHit ? conHit.y + 0.008 : 0.785;
    const blueShiftBase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.016, 16), bezelMat);
    blueShiftBase.position.set(0.04, bridgeY + 0.008, 0.40);
    blueShiftBase.rotation.x = -0.34;
    const joyStem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.048, 10), dialRingMat);
    joyStem.position.set(0.04, bridgeY + 0.032, 0.39);
    const joyKnob = new THREE.Mesh(
      new THREE.SphereGeometry(0.020, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.80, roughness: 0.16, metalness: 0.24 }),
    );
    joyKnob.position.set(0.04, bridgeY + 0.058, 0.388);
    const parkBtn = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.012, 0.024),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    );
    parkBtn.position.set(-0.04, bridgeY + 0.012, 0.415);
    group.add(blueShiftBase, joyStem, joyKnob, parkBtn);
  }

  // 4. Full Always-Visible Cabins for Hollow GLBs (HiAce H200, TownAce GL)
  const sideSign = (typeof driverX === 'number' ? driverX : 0.36) >= 0 ? 1 : -1;
  if (sp.fullCabin) {
    const isHiace = sp.fullCabin === 'hiace';
    const refSeatY = isHiace ? 0.96 : 0.90;
    const refSeatZ = isHiace ? 0.86 : 0.34;
    const dashZ = isHiace ? 1.50 : 0.96;
    const dashY = sp.trimPos[1];

    // Two-tier Soft-Touch Stitched Dashboard + Lower Knee Bolsters
    const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.085, 0.34), cowlMat);
    dashUpper.position.set(0, dashY + 0.05, dashZ + 0.04);
    dashUpper.rotation.x = 0.06;
    const dashLower = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.22, 0.28), lowerMat);
    dashLower.position.set(0, dashY - 0.11, dashZ + 0.02);
    const passGrabBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 10), dialRingMat);
    passGrabBar.rotation.z = Math.PI * 0.5;
    passGrabBar.position.set(-driverX * 0.85, dashY + 0.02, dashZ - 0.12);
    group.add(dashUpper, dashLower, passGrabBar);

    // Steering Column Shroud
    const colBox = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.20, 14), leatherDarkMat);
    colBox.rotation.x = Math.PI * 0.5;
    colBox.position.set(driverX, sp.trimPos[1] + 0.01, sp.swZ + 0.10);
    group.add(colBox);

    // HiAce / TownAce Signature Gate Shifter + Contoured Front & Executive Rear Cabin Seating
    const gatePlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.026), trimMat);
    gatePlate.position.set(-0.02, dashY - 0.11, dashZ - 0.13);
    gatePlate.rotation.x = -0.35;
    const shStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.09, 10), dialRingMat);
    shStem.position.set(-0.02, dashY - 0.10, dashZ - 0.18);
    shStem.rotation.x = 0.78;
    const shKnob = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.038, 0.048), leatherDarkMat);
    shKnob.position.set(-0.02, dashY - 0.072, dashZ - 0.22);
    group.add(gatePlate, shStem, shKnob);

    if (isHiace) {
      // Complete enclosed HiAce cabin: carpeted deck, side waist trim walls, B/C pillars & ceiling headliner
      const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.04, 2.75), lowerMat);
      cabinFloor.position.set(0, refSeatY - 0.26, refSeatZ - 0.96);
      const aisleTex = getCarpetWeaveTexture('#191e27');
      const aisleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: aisleTex.map, normalMap: aisleTex.normalMap, roughness: 0.88 });
      const cabinCarpet = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.012, 2.65), aisleMat);
      cabinCarpet.position.set(0, refSeatY - 0.235, refSeatZ - 0.96);
      const headTex = getCarpetWeaveTexture('#cfd5dd');
      const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: headTex.map, normalMap: headTex.normalMap, roughness: 0.84 });
      const vanRoofLiner = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.03, 2.85), headMat);
      vanRoofLiner.position.set(0, refSeatY + 0.76, refSeatZ - 0.86);
      const domeLed = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.08), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
      domeLed.position.set(0, refSeatY + 0.74, refSeatZ - 0.56);
      const rearBulk = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.98, 0.05), lowerMat);
      rearBulk.position.set(0, refSeatY + 0.22, refSeatZ - 2.30);
      group.add(cabinFloor, cabinCarpet, vanRoofLiner, domeLed, rearBulk);
      for (const sx of [-1, 1]) {
        const sideWaist = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 2.75), lowerMat);
        sideWaist.position.set(sx * 0.74, refSeatY - 0.02, refSeatZ - 0.96);
        const sideSill = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.025, 2.75), cowlMat);
        sideSill.position.set(sx * 0.73, refSeatY + 0.19, refSeatZ - 0.96);
        group.add(sideWaist, sideSill);
        for (const pz of [refSeatZ - 0.40, refSeatZ - 1.32, refSeatZ - 2.22]) {
          const pillarPost = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.56, 0.09), headMat);
          pillarPost.position.set(sx * 0.73, refSeatY + 0.48, pz);
          group.add(pillarPost);
        }
      }
    }

    const seatList = [
      { x: driverX, cy: refSeatY + 0.02, cz: refSeatZ + 0.06, by: refSeatY + 0.30, bz: refSeatZ - 0.16, cw: 0.42, bh: 0.48 },
      { x: -driverX * 0.78, cy: refSeatY + 0.02, cz: refSeatZ + 0.06, by: refSeatY + 0.30, bz: refSeatZ - 0.16, cw: 0.56, bh: 0.48 },
      { x: 0.42, cy: refSeatY + 0.03, cz: refSeatZ - 0.88, by: refSeatY + 0.31, bz: refSeatZ - 1.10, cw: 0.44, bh: 0.50 },
      { x: -0.42, cy: refSeatY + 0.03, cz: refSeatZ - 0.88, by: refSeatY + 0.31, bz: refSeatZ - 1.10, cw: 0.44, bh: 0.50 },
      { x: 0.42, cy: refSeatY + 0.03, cz: refSeatZ - 1.72, by: refSeatY + 0.31, bz: refSeatZ - 1.94, cw: 0.44, bh: 0.48 },
      { x: -0.42, cy: refSeatY + 0.03, cz: refSeatZ - 1.72, by: refSeatY + 0.31, bz: refSeatZ - 1.94, cw: 0.44, bh: 0.48 },
    ];
    buildSeatAndBolsterPads(group, seatList, profile, false);

    // Front center storage console box + cupholder rings for HiAce & TownAce
    const vanCon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.56), lowerMat);
    vanCon.position.set(0, refSeatY - 0.08, refSeatZ - 0.04);
    const vanLid = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.036, 0.30), leatherDarkMat);
    vanLid.position.set(0, refSeatY + 0.052, refSeatZ - 0.16);
    group.add(vanCon, vanLid);
    for (const chz of [refSeatZ + 0.10, refSeatZ + 0.19]) {
      const cup = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0045, 8, 16), dialRingMat);
      cup.rotation.x = Math.PI * 0.5;
      cup.position.set(0, refSeatY + 0.044, chz);
      group.add(cup);
    }

    // Overhead Rearview Mirror & Recessed Sun Visors for Hollow Cabins
    const overheadZ = dashZ - 0.42;
    const roofProbeC = probeRay(0, refSeatY + 0.30, overheadZ - 0.04, 0, 1, 0, 0.04, 1.3);
    const roofProbeS = probeRay(0.26, refSeatY + 0.30, overheadZ - 0.06, 0, 1, 0, 0.04, 1.3);
    const minRoofProbe = (roofProbeC && roofProbeS) ? Math.min(roofProbeC.y, roofProbeS.y) : (roofProbeC?.y ?? roofProbeS?.y ?? null);
    const roofY = minRoofProbe != null ? Math.min(minRoofProbe, refSeatY + 0.72) : (refSeatY + 0.68);
    addCabinOverheadHeader(group, {
      roofY,
      mirZ: overheadZ,
      visorZ: overheadZ - 0.08,
      visorW: 0.24,
      visorInsetX: 0.08,
      pillarHex: profile.pillarHex,
      bezelMat,
      dialRingMat,
      skipVisors: Boolean(sp.skipVisors),
    });
  } else if (!isRealCabin && id !== 'audi_r15_tdi') {
    const visorZ = sp.swZ - 0.04;
    const roofProbeC = probeRay(0, sp.trimPos[1] + 0.32, visorZ, 0, 1, 0, 0.04, 1.1);
    const roofProbeS = probeRay(0.24, sp.trimPos[1] + 0.30, visorZ, 0, 1, 0, 0.04, 1.1);
    const minRoofY = (roofProbeC && roofProbeS) ? Math.min(roofProbeC.y, roofProbeS.y) : (roofProbeC?.y ?? roofProbeS?.y ?? null);
    if (minRoofY != null && minRoofY > sp.trimPos[1] + 0.42 && minRoofY < sp.trimPos[1] + 1.05) {
      addCabinOverheadHeader(group, {
        roofY: minRoofY,
        mirZ: sp.swZ + 0.06,
        visorZ,
        visorW: 0.24,
        visorInsetX: 0.08,
        pillarHex: profile.pillarHex,
        bezelMat,
        dialRingMat,
        skipVisors: Boolean(sp.skipVisors),
      });
    }
  }

  // 5. Quilted Leather / Alcantara Seat Upgrades on Flat Monochrome GLB Seats (CR-V, Vezel RS, M4 CSL, M3)
  if (sp.overlaySeats) {
    const seats = [];
    for (const sx of [driverX, -driverX]) {
      const zMid = sp.swZ - 0.31;
      const cHit = probeRay(sx, sp.trimPos[1] + 0.12, zMid, 0, -1, 0, 0.04, 1.1);
      const bHit = probeRay(sx, (cHit ? cHit.y : 0.56) + 0.24, zMid - 0.48, 0, 0, 1, 0.04, 0.8);
      if (cHit || bHit) {
        const cy = cHit ? cHit.y + 0.018 : 0.58;
        seats.push({
          x: sx,
          cy,
          cz: zMid + 0.04,
          by: cy + 0.27,
          bz: bHit ? bHit.z + 0.022 : zMid - 0.24,
          cw: 0.35,
          bh: 0.42,
        });
      }
    }
    if (seats.length) buildSeatAndBolsterPads(group, seats, profile, Boolean(sp.seatCSL));
  }

  // 6. Sculpted Center Console Plate + Climate Dials + Shifter + Cupholders + Police Radio Dock
  if (sp.console) {
    const conZ = sp.swZ - 0.10;
    const conHit = probeRay(0, sp.trimPos[1] - 0.02, conZ + 0.04, 0, -1, 0, 0.04, 0.95);
    const conY = conHit ? conHit.y + 0.014 : sp.trimPos[1] - 0.28;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.40), trimMat);
    plate.position.set(0, conY, conZ);
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.14), bezelMat);
    gate.position.set(-sideSign * 0.015, conY + 0.010, conZ + 0.04);
    const boot = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.072, 14), leatherDarkMat);
    boot.position.set(-sideSign * 0.015, conY + 0.042, conZ + 0.04);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.052), leatherDarkMat);
    knob.position.set(-sideSign * 0.015, conY + 0.095, conZ + 0.045);
    const knobCap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.040), dialRingMat);
    knobCap.position.set(-sideSign * 0.015, conY + 0.118, conZ + 0.045);
    group.add(plate, gate, boot, knob, knobCap);

    // Knurled Chrome Climate Dials + Illuminated Red Hazard Switch
    for (const dx of [-0.062, 0.0, 0.062]) {
      const dial = new THREE.Mesh(
        new THREE.CylinderGeometry(dx === 0 ? 0.012 : 0.015, dx === 0 ? 0.012 : 0.015, 0.014, 14),
        dx === 0 ? new THREE.MeshBasicMaterial({ color: 0xef4444 }) : dialRingMat,
      );
      dial.rotation.x = Math.PI * 0.42;
      dial.position.set(dx, conY + 0.042, conZ + 0.185);
      group.add(dial);
    }
    for (const chz of [conZ - 0.10, conZ - 0.18]) {
      const cup = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0045, 8, 18), dialRingMat);
      cup.rotation.x = Math.PI * 0.5;
      cup.position.set(0, conY + 0.010, chz);
      group.add(cup);
    }
    const armrestLid = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.045, 0.24), leatherDarkMat);
    armrestLid.position.set(0, conY + 0.036, conZ - 0.34);
    group.add(armrestLid);
    if (config.isPoliceUpgrade && !isRealCabin) {
      const mdtBox = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.070), bezelMat);
      mdtBox.position.set(sideSign * 0.02, conY + 0.018, conZ + 0.12);
      mdtBox.userData.skipMerge = true;
      group.add(mdtBox);
    }
  }

  // 7. Front Door Armrests, Brushed Door Pulls & Floor Mats / Alloy Pedals
  if (sp.doorTrim) {
    const baseY = sp.trimPos[1] - 0.24;
    for (const [key, side] of [['FL', 1], ['FR', -1]]) {
      const dPivot = rayCtx?.carDoors?.[key]?.pivot || null;
      const hitDoor = probeRay(side * 0.42, baseY + 0.05, sp.swZ - 0.22, side, 0, 0, 0.05, 0.55);
      const innerX = hitDoor ? hitDoor.x - side * 0.022 : side * 0.71;
      const dGrp = new THREE.Group();
      const armPad = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.038, 0.42), cowlMat);
      armPad.position.set(innerX, baseY, sp.swZ - 0.22);
      const pull = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.020, 0.095), dialRingMat);
      pull.position.set(innerX - side * 0.012, baseY + 0.09, sp.swZ - 0.12);
      const trimLine = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.006, 0.44), ambientMat);
      trimLine.position.set(innerX - side * 0.006, baseY + 0.11, sp.swZ - 0.24);
      const swPod = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.11), bezelMat);
      swPod.position.set(innerX - side * 0.006, baseY + 0.022, sp.swZ - 0.15);
      dGrp.add(armPad, pull, trimLine, swPod);
      if (dPivot && rayCtx?.bodyTiltGroup) {
        rayCtx.bodyTiltGroup.add(dGrp);
        updateHierarchyWorld(rayCtx.bodyTiltGroup);
        dPivot.attach(dGrp);
      } else {
        group.add(dGrp);
      }
    }
  }

  if (sp.floorMats) {
    const flHit = probeRay(driverX, sp.trimPos[1] - 0.18, sp.swZ - 0.14, 0, -1, 0, 0.05, 0.95);
    const maxFloorY = sp.trimPos[1] - 0.38;
    const flY = flHit ? Math.min(flHit.y + 0.010, maxFloorY) : (sp.trimPos[1] - 0.52);
    const matTex = getCarpetWeaveTexture('#161920');
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: matTex.map, normalMap: matTex.normalMap, roughness: 0.88 });
    for (const mx of [driverX, -driverX]) {
      const floorMat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.010, 0.44), cMat);
      floorMat.position.set(mx, flY, sp.swZ - 0.04);
      group.add(floorMat);
    }
    const brakePedal = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.048, 0.012), dialRingMat);
    brakePedal.position.set(driverX + 0.035, flY + 0.10, sp.swZ + 0.13);
    brakePedal.rotation.x = -0.35;
    const gasPedal = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.092, 0.012), dialRingMat);
    gasPedal.position.set(driverX - 0.075, flY + 0.09, sp.swZ + 0.14);
    gasPedal.rotation.x = -0.35;
    group.add(brakePedal, gasPedal);
  }

  // 8. Steering Wheel Upgrade (Attached Directly to Rotating Steering Wheel Hub / Spin Pivot!)
  if (rayCtx?.steeringWheel && sp.wheelDecor) {
    attachSteeringWheelUpgrade(
      rayCtx.steeringWheel,
      rayCtx.bodyTiltGroup,
      profile,
      sp.wheelDecor,
      Boolean(sp.buildFullWheel),
      rayCtx.procWheelVisuals,
      rayCtx.procColumnGroup,
    );
  }

  group.updateMatrixWorld(true);
  for (const part of keepLiveParts) {
    if (part && part.parent && part.parent !== group) {
      group.attach(part);
    }
  }

  group.traverse((ch) => {
    if (ch.isMesh) {
      ch.castShadow = false;
      ch.receiveShadow = false;
    }
  });
  mergeStaticMeshes(group, { skipPredicate: (o) => Boolean(o.userData?.skipMerge) });

  let lastDraw = 0;
  return {
    group,
    update(state) {
      if (!state?.driving && !state?.aiDriving) return;
      const spdKmh = Math.abs(state.speed || 0) * 3.6;
      const rpmVal = state.rpm || 880;
      if (liveNeedles.length) {
        for (let i = 0; i < liveNeedles.length; i++) {
          const ln = liveNeedles[i];
          const frac = ln.type === 'rpm'
            ? THREE.MathUtils.clamp(rpmVal / ln.maxVal, 0, 1)
            : THREE.MathUtils.clamp(spdKmh / ln.maxVal, 0, 1);
          const targetAngle = -2.25 + frac * 4.50;
          ln.curAngle = THREE.MathUtils.lerp(ln.curAngle, targetAngle, 0.24);
          ln.pivot.rotation.z = ln.curAngle;
        }
      }
      if (cluster) {
        const now = performance.now();
        if (now - lastDraw > 85) {
          lastDraw = now;
          cluster.draw(spdKmh, rpmVal, state.gear || 'N', state.steerAngle || 0);
        }
      }
    },
  };
}

/**
 * Full Bangladeshi AC Luxury Coach Interior (inspired by Hino AK1J / Hyundai Universe / Hanif Enterprise):
 * Curved multi-switch bus cockpit + live dual-gauge air-brake cluster + 6-speed floor shifter + acrylic
 * driver partition + glowing route LED & coach TV + 40 quilted 2x2 reclining seats + overhead luggage/AC soffits.
 */
export function createBusCoachInterior(config, rayCtx = null) {
  const group = new THREE.Group();
  group.name = `HanifCoachInterior_${config?.id || 'bus'}`;

  const dashMat = new THREE.MeshStandardMaterial({ color: 0x161a22, roughness: 0.54, metalness: 0.12 });
  const trimDarkMat = new THREE.MeshStandardMaterial({ color: 0x0f131a, roughness: 0.42, metalness: 0.24 });
  const headlinerTex = getCarpetWeaveTexture('#cfd6df');
  const headlinerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: headlinerTex.map, normalMap: headlinerTex.normalMap, roughness: 0.84 });
  const sidePanelMat = new THREE.MeshStandardMaterial({ color: 0x2a313d, roughness: 0.62, metalness: 0.10 });
  const aisleCarpetTex = getCarpetWeaveTexture('#151d2e');
  const aisleFloorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: aisleCarpetTex.map, normalMap: aisleCarpetTex.normalMap, roughness: 0.86 });
  const woodDeckMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: getCabinWoodTexture(), roughness: 0.46, metalness: 0.08 });
  const chromeRailMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e4, roughness: 0.18, metalness: 0.88 });
  const yellowPoleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.30, metalness: 0.24 });
  const crimsonFabricSet = getQuiltedLeatherTextureSet('#6d1522', '#e5c185', 2, 2);
  const crimsonSeatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: crimsonFabricSet.map, normalMap: crimsonFabricSet.normalMap, roughness: 0.56 });
  const navyFabricSet = getQuiltedLeatherTextureSet('#162a52', '#60a5fa', 2, 2);
  const navySeatMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: navyFabricSet.map, normalMap: navyFabricSet.normalMap, roughness: 0.56 });
  const headCoverMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.72 });
  const curtainMat = new THREE.MeshStandardMaterial({ color: 0x1d355e, roughness: 0.78 });
  const acrylicShieldMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe, transparent: true, opacity: 0.24, depthWrite: false, roughness: 0.06, metalness: 0.12, side: THREE.DoubleSide,
  });

  // 1. Floors, Entry Steps, Side Walls, Ceiling Headliner & Overhead AC/Luggage Soffits
  const drvFloor = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.08, 1.38), trimDarkMat);
  drvFloor.position.set(0, 0.94, 4.62);
  const drvMat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.02, 0.95), aisleFloorMat);
  drvMat.position.set(-0.62, 0.99, 4.65);
  group.add(drvFloor, drvMat);

  // Two curb-side passenger boarding stairs (X > 0) leading up to passenger deck
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.34), trimDarkMat);
    step.position.set(0.66, 1.15 + s * 0.22, 4.92 - s * 0.34);
    const nosing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.045), yellowPoleMat);
    nosing.position.set(0.66, 1.18 + s * 0.22, 5.08 - s * 0.34);
    group.add(step, nosing);
  }

  const deckFloor = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.08, 9.48), woodDeckMat);
  deckFloor.position.set(0, 1.64, -0.72);
  const aisleRunner = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 9.25), aisleFloorMat);
  aisleRunner.position.set(0, 1.685, -0.70);
  const roofLiner = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.05, 10.6), headlinerMat);
  roofLiner.position.set(0, 3.04, -0.15);
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.44, 0.08), sidePanelMat);
  rearWall.position.set(0, 2.34, -5.42);
  group.add(deckFloor, aisleRunner, roofLiner, rearWall);

  // Subtle glowing warm-amber & ice-blue cabin LED cove strips (floor aisle + overhead AC soffits)
  const aisleLedMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const coveBlueLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  for (const sx of [-1, 1]) {
    const aisleStrip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.010, 9.0), aisleLedMat);
    aisleStrip.position.set(sx * 0.215, 1.692, -0.70);

    const wallWaist = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.30, 9.5), sidePanelMat);
    wallWaist.position.set(sx * 0.99, 1.80, -0.72);

    // Overhead Luggage Rack + AC Duct Soffit & Cove Light
    const acSoffit = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 9.3), headlinerMat);
    acSoffit.position.set(sx * 0.72, 2.94, -0.62);
    const lugShelf = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 8.9), sidePanelMat);
    lugShelf.position.set(sx * 0.75, 2.66, -0.66);
    const lugLip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 8.9, 8), chromeRailMat);
    lugLip.rotation.x = Math.PI * 0.5;
    lugLip.position.set(sx * 0.53, 2.70, -0.66);
    const coveLed = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 9.0), coveBlueLedMat);
    coveLed.position.set(sx * 0.44, 2.92, -0.65);

    // Overhead longitudinal brushed-chrome grab rail
    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 8.8, 8), chromeRailMat);
    topRail.rotation.x = Math.PI * 0.5;
    topRail.position.set(sx * 0.26, 2.78, -0.58);

    group.add(aisleStrip, wallWaist, acSoffit, lugShelf, lugLip, coveLed, topRail);
  }

  // Window pillars + neatly gathered coach curtains + ceiling AC nozzle pods & hanging straps
  const pillarZs = [3.95, 2.72, 1.80, 0.90, -0.02, -0.94, -1.86, -2.78, -3.70, -4.62];
  for (let pi = 0; pi < pillarZs.length; pi++) {
    const pz = pillarZs[pi];
    for (const sx of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.02, 0.12), sidePanelMat);
      pillar.position.set(sx * 0.99, 2.44, pz);
      const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.92, 0.18), curtainMat);
      curtain.position.set(sx * 0.96, 2.40, pz);
      const acPod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.026, 10), trimDarkMat);
      acPod.position.set(sx * 0.62, 2.85, pz);
      group.add(pillar, curtain, acPod);

      // Hanging passenger grab strap loops along ceiling rails every row
      if (pi >= 1 && pi <= 8) {
        const drop = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12, 6), trimDarkMat);
        drop.position.set(sx * 0.26, 2.71, pz - 0.18);
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.007, 6, 12), yellowPoleMat);
        loop.rotation.y = Math.PI * 0.5;
        loop.position.set(sx * 0.26, 2.63, pz - 0.18);
        group.add(drop, loop);
      }
    }
  }

  // Vertical safety stanchion poles (entry stairwell + behind driver partition)
  for (const [px, py0, py1, pz] of [[0.34, 0.98, 3.02, 4.02], [0.98, 1.00, 2.95, 5.10], [-0.22, 1.66, 3.02, 3.92]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, py1 - py0, 10), yellowPoleMat);
    pole.position.set(px, (py0 + py1) * 0.5, pz);
    group.add(pole);
  }

  // 2. Wrap-Around Hino AK1J / Hyundai Universe Driver Cockpit (around x = -0.66)
  const dashBase = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.42, 0.44), dashMat);
  dashBase.position.set(-0.34, 1.32, 5.14);
  const dashTopCowl = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.46), trimDarkMat);
  dashTopCowl.position.set(-0.34, 1.56, 5.14);
  dashTopCowl.rotation.x = 0.12;
  const dashWing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.36), dashMat);
  dashWing.position.set(-0.18, 1.40, 4.90);
  dashWing.rotation.y = -0.34;
  group.add(dashBase, dashTopCowl, dashWing);

  // Backlit rocker switches on right wrap-around wing (Doors, AC Fan, Cabin LEDs, Fog, Hazard)
  for (const [idx, col] of [[0, 0x22c55e], [1, 0x38bdf8], [2, 0xfacc15], [3, 0xef4444], [4, 0xf97316]]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.012), new THREE.MeshBasicMaterial({ color: col }));
    sw.position.set(-0.24 + idx * 0.034, 1.46, 4.74 + idx * 0.012);
    sw.rotation.y = -0.34;
    group.add(sw);
  }

  // Live Animated Bus Instrument Cluster (Speedo + Tach + Twin Air-Brake PSI Gauges + MID)
  const clusterC = document.createElement('canvas');
  clusterC.width = 512;
  clusterC.height = 192;
  const cCtx = clusterC.getContext('2d');
  const clusterTex = new THREE.CanvasTexture(clusterC);
  clusterTex.colorSpace = THREE.SRGBColorSpace;
  const drawBusCluster = (kmh, rpm, gear) => {
    cCtx.fillStyle = '#070b14';
    cCtx.fillRect(0, 0, 512, 192);
    cCtx.strokeStyle = '#1e293b';
    cCtx.lineWidth = 4;
    cCtx.strokeRect(4, 4, 504, 184);
    const drawDial = (cx, cy, r, frac, label, valTxt, accent) => {
      cCtx.beginPath();
      cCtx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.22);
      cCtx.strokeStyle = '#1f2937';
      cCtx.lineWidth = 10;
      cCtx.stroke();
      cCtx.beginPath();
      cCtx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 0.78 + frac * Math.PI * 1.44);
      cCtx.strokeStyle = accent;
      cCtx.lineWidth = 10;
      cCtx.stroke();
      const ang = Math.PI * 0.78 + frac * Math.PI * 1.44;
      cCtx.beginPath();
      cCtx.moveTo(cx, cy);
      cCtx.lineTo(cx + Math.cos(ang) * (r - 10), cy + Math.sin(ang) * (r - 10));
      cCtx.strokeStyle = '#f97316';
      cCtx.lineWidth = 3;
      cCtx.stroke();
      cCtx.fillStyle = '#f8fafc';
      cCtx.font = 'bold 20px monospace';
      cCtx.textAlign = 'center';
      cCtx.fillText(valTxt, cx, cy + 16);
      cCtx.fillStyle = '#94a3b8';
      cCtx.font = 'bold 11px sans-serif';
      cCtx.fillText(label, cx, cy + 32);
    };
    drawDial(104, 96, 62, Math.min(1, kmh / 140), 'KM/H', `${Math.round(kmh)}`, '#38bdf8');
    drawDial(408, 96, 62, Math.min(1, rpm / 3000), 'RPM x100', `${Math.round(rpm / 100)}`, '#22c55e');
    // Center MID Screen + Air-Brake Bar Gauges
    cCtx.fillStyle = '#0c1626';
    cCtx.fillRect(190, 20, 132, 152);
    cCtx.strokeStyle = '#38bdf8';
    cCtx.lineWidth = 2;
    cCtx.strokeRect(190, 20, 132, 152);
    cCtx.fillStyle = '#facc15';
    cCtx.font = 'bold 34px monospace';
    cCtx.textAlign = 'center';
    cCtx.fillText(String(gear || 'N'), 256, 66);
    cCtx.fillStyle = '#38bdf8';
    cCtx.font = 'bold 12px sans-serif';
    cCtx.fillText('HINO AK1J COACH', 256, 92);
    cCtx.fillStyle = '#94a3b8';
    cCtx.font = 'bold 11px monospace';
    cCtx.fillText('AIR F: 8.4 BAR', 256, 122);
    cCtx.fillText('AIR R: 8.2 BAR', 256, 140);
    cCtx.fillStyle = '#22c55e';
    cCtx.fillText('AC: 21°C  OK', 256, 160);
    clusterTex.needsUpdate = true;
  };
  drawBusCluster(0, 680, 'N');

  const clusterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.50, 0.19),
    new THREE.MeshBasicMaterial({ map: clusterTex }),
  );
  clusterScreen.userData.skipMerge = true;
  clusterScreen.position.set(-0.66, 1.54, 4.92);
  clusterScreen.rotation.y = Math.PI;
  clusterScreen.rotation.x = -0.18;
  const clusterHood = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.16), trimDarkMat);
  clusterHood.position.set(-0.66, 1.65, 4.96);
  group.add(clusterScreen, clusterHood);

  // Heavy-duty Bus Steering Column + 6-Speed Tall Gear Lever + Pneumatic Park Brake + Pedals
  const busCol = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, 0.44, 14), trimDarkMat);
  busCol.position.set(-0.66, 1.38, 4.92);
  busCol.rotation.x = 0.62;
  const gearBoot = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.12, 12), trimDarkMat);
  gearBoot.position.set(-0.30, 1.04, 4.62);
  const gearRod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.42, 8), chromeRailMat);
  gearRod.position.set(-0.30, 1.24, 4.63);
  gearRod.rotation.z = 0.06;
  const gearKnob = new THREE.Mesh(new THREE.SphereGeometry(0.030, 12, 10), trimDarkMat);
  gearKnob.position.set(-0.31, 1.45, 4.64);
  const pbValve = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.045), yellowPoleMat);
  pbValve.position.set(-0.38, 1.32, 4.80);
  const pedalBrk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.016), chromeRailMat);
  pedalBrk.position.set(-0.62, 1.07, 4.94);
  pedalBrk.rotation.x = -0.42;
  const pedalGas = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.15, 0.016), chromeRailMat);
  pedalGas.position.set(-0.74, 1.08, 4.96);
  pedalGas.rotation.x = -0.45;
  group.add(busCol, gearBoot, gearRod, gearKnob, pbValve, pedalBrk, pedalGas);

  // Captain Suspension Driver Seat + Glass Acrylic Driver Safety Partition Behind Seat
  const drvSeatGroup = new THREE.Group();
  const dCush = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.46), crimsonSeatMat);
  dCush.position.set(-0.66, 1.24, 4.48);
  const dBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.11), crimsonSeatMat);
  dBack.position.set(-0.66, 1.56, 4.26);
  dBack.rotation.x = -0.10;
  const dHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.20, 0.09), headCoverMat);
  dHead.position.set(-0.66, 1.94, 4.22);
  const dPed = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 12), trimDarkMat);
  dPed.position.set(-0.66, 1.09, 4.44);
  drvSeatGroup.add(dCush, dBack, dHead, dPed);
  group.add(drvSeatGroup);

  const partPanel = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.44, 0.08), sidePanelMat);
  partPanel.position.set(-0.62, 1.88, 3.92);
  const partGlass = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.56, 0.022), acrylicShieldMat);
  partGlass.position.set(-0.62, 2.38, 3.92);
  const partTopBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.82, 8), chromeRailMat);
  partTopBar.rotation.z = Math.PI * 0.5;
  partTopBar.position.set(-0.62, 2.67, 3.92);
  group.add(partPanel, partGlass, partTopBar);

  // 3. Illuminated Overhead Destination LED Board + Front Bulkhead Coach TV
  const ledC = document.createElement('canvas');
  ledC.width = 512;
  ledC.height = 96;
  const lCtx = ledC.getContext('2d');
  lCtx.fillStyle = '#07090e';
  lCtx.fillRect(0, 0, 512, 96);
  lCtx.fillStyle = '#fbbf24';
  lCtx.font = 'bold 26px "Noto Sans Bengali", sans-serif';
  lCtx.textAlign = 'center';
  lCtx.fillText('হানিফ এন্টারপ্রাইজ AC · খুলনা ↔ রপসা এক্সপ্রেস', 256, 42);
  lCtx.fillStyle = '#38bdf8';
  lCtx.font = 'bold 18px monospace';
  lCtx.fillText('NON-STOP EXECUTIVE COACH · WI-FI', 256, 76);
  const ledTex = new THREE.CanvasTexture(ledC);
  ledTex.colorSpace = THREE.SRGBColorSpace;
  const ledBoard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.20, 0.06), trimDarkMat);
  ledBoard.position.set(0.0, 2.86, 4.96);
  const ledFace = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.16), new THREE.MeshBasicMaterial({ map: ledTex }));
  ledFace.position.set(0, 0, -0.032);
  ledFace.rotation.y = Math.PI;
  ledBoard.add(ledFace);
  group.add(ledBoard);

  const tvC = document.createElement('canvas');
  tvC.width = 384;
  tvC.height = 224;
  const tCtx = tvC.getContext('2d');
  const tvG = tCtx.createLinearGradient(0, 0, 384, 224);
  tvG.addColorStop(0, '#0f172a');
  tvG.addColorStop(1, '#1e3a8a');
  tCtx.fillStyle = tvG;
  tCtx.fillRect(0, 0, 384, 224);
  tCtx.fillStyle = '#f8fafc';
  tCtx.font = 'bold 24px sans-serif';
  tCtx.textAlign = 'center';
  tCtx.fillText('HANIF AC PASSENGER INFO', 192, 54);
  tCtx.fillStyle = '#facc15';
  tCtx.font = 'bold 20px sans-serif';
  tCtx.fillText('ZERO POINT → SHIB BARI → SONADANGA', 192, 108);
  tCtx.fillStyle = '#4ade80';
  tCtx.font = 'bold 18px monospace';
  tCtx.fillText('CABIN TEMP: 21°C  |  WELCOME ABOARD', 192, 166);
  const tvTex = new THREE.CanvasTexture(tvC);
  tvTex.colorSpace = THREE.SRGBColorSpace;
  const tvCase = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.38, 0.045), trimDarkMat);
  tvCase.position.set(0.04, 2.74, 4.02);
  tvCase.rotation.x = 0.14;
  const tvFace = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.34), new THREE.MeshBasicMaterial({ map: tvTex }));
  tvFace.position.set(0, 0, -0.025);
  tvFace.rotation.y = Math.PI;
  tvCase.add(tvFace);
  group.add(tvCase);

  // 4. Full 2x2 Luxury Reclining Passenger Seating (10 Rows x 4 Seats = 40 Seats matching BUS_PASSENGER_SEAT_SPECS)
  const seatRowZs = [3.22, 2.26, 1.38, 0.45, -0.40, -1.15, -2.02, -2.90, -3.78, -4.66];
  const seatXs = [0.76, 0.34, -0.34, -0.76];
  for (let ri = 0; ri < seatRowZs.length; ri++) {
    const rz = seatRowZs[ri];
    const matPick = ri % 2 === 0 ? navySeatMat : crimsonSeatMat;
    for (let si = 0; si < seatXs.length; si++) {
      const sx = seatXs[si];
      // Base frame + Cushion top at y = 2.02 (passenger anchor y = 2.10 sits seamlessly!), floor at 1.66
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.28, 0.22), trimDarkMat);
      leg.position.set(sx, 1.81, rz + 0.03);
      const cush = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.42), matPick);
      cush.position.set(sx, 1.97, rz + 0.04);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.56, 0.09), matPick);
      back.position.set(sx, 2.27, rz - 0.17);
      back.rotation.x = -0.13;
      const towel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.10), headCoverMat);
      towel.position.set(sx, 2.48, rz - 0.19);
      towel.rotation.x = -0.13;
      const grab = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.024), chromeRailMat);
      grab.position.set(sx, 2.52, rz - 0.24);
      group.add(leg, cush, back, towel, grab);
    }
  }

  group.updateMatrixWorld(true);
  group.attach(ledFace);
  group.attach(tvFace);

  group.traverse((ch) => {
    if (ch.isMesh) {
      ch.castShadow = false;
      ch.receiveShadow = false;
    }
  });
  mergeStaticMeshes(group, { skipPredicate: (o) => Boolean(o.userData?.skipMerge) });

  let lastDraw = 0;
  return {
    group,
    update(state) {
      if (!state?.driving) return;
      const now = performance.now();
      if (now - lastDraw > 95) {
        lastDraw = now;
        drawBusCluster(Math.abs(state.speed || 0) * 3.6, state.rpm || 680, state.gear || 'N');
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

  const darkLeatherMat = new THREE.MeshStandardMaterial({
    color: profile.dashHex,
    roughness: 0.56,
    metalness: 0.08,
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
  const trimMat = new THREE.MeshStandardMaterial({
    color: profile.trimType === 'wood' || profile.trimType === 'carbon' ? 0xffffff : profile.trimHex,
    map: profile.trimType === 'wood' ? getCabinWoodTexture() : (profile.trimType === 'carbon' ? getCabinCarbonTexture() : null),
    roughness: profile.trimType === 'wood' ? 0.18 : 0.28,
    metalness: profile.trimType === 'wood' ? 0.08 : (profile.trimType === 'carbon' ? 0.22 : 0.78),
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
  if (profile.brand !== 'bmw') {
    const dialBezelGeo = new THREE.TorusGeometry(0.052, 0.0028, 6, 20);
    for (const dx of [-0.112, 0.112]) {
      const dialRing = new THREE.Mesh(dialBezelGeo, chromeMat);
      dialRing.position.set(driverX + dx, seatH - 0.120, 0.470);
      dialRing.rotation.x = 0.12;
      group.add(dialRing);
    }
  }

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

  // Dual chrome-ringed cupholders + Push-Start Engine button + Drive-Mode rotary dial
  const pushRim = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.010, 12), chromeMat);
  pushRim.position.set(-sideSign * 0.11, seatH - 0.303, 0.36);
  const pushCore = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.012, 12), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  pushCore.position.set(-sideSign * 0.11, seatH - 0.302, 0.36);
  const modeKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.020, 0.016, 14), chromeMat);
  modeKnob.position.set(-sideSign * 0.10, seatH - 0.302, 0.14);
  group.add(pushRim, pushCore, modeKnob);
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

    // Signature Fortuner SUV A-Pillar assist grab handle
    const grabBar = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.24, 8), darkLeatherMat);
    grabBar.position.set(side * 0.755, seatH + 0.14, 0.54);
    grabBar.rotation.x = -0.58;
    grabBar.rotation.z = side * 0.14;
    group.add(grabBar);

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
    new THREE.TorusGeometry(wheelRadius, 0.020, 12, 30),
    new THREE.MeshStandardMaterial({ color: 0x14171e, roughness: 0.44, metalness: 0.12 }),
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
  steeringWheel.add(cockpitWheelCenter, cockpitGripL, cockpitGripR);
  cockpitWheelCenter.position.set(0, 0, 0);
  const gA = 0.14;
  cockpitGripL.position.set(swRadius * Math.cos(gA), swRadius * Math.sin(gA), 0);
  cockpitGripR.position.set(-swRadius * Math.cos(gA), swRadius * Math.sin(gA), 0);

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
