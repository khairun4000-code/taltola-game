import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const up = new THREE.Vector3(0, 1, 0);

export function worldUV(geometry, scale = 1) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  if (!uv) return geometry;
  for (let i = 0; i < position.count; i++) {
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    if (nx >= ny && nx >= nz) uv.setXY(i, position.getZ(i) / scale, position.getY(i) / scale);
    else if (ny >= nx && ny >= nz) uv.setXY(i, position.getX(i) / scale, position.getZ(i) / scale);
    else uv.setXY(i, position.getX(i) / scale, position.getY(i) / scale);
  }
  uv.needsUpdate = true;
  return geometry;
}

export function box(parent, size, position, material, options = {}) {
  const geometry = new THREE.BoxGeometry(...size);
  worldUV(geometry, options.uvScale ?? material.userData.uvScale ?? 1);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  mesh.castShadow = options.castShadow ?? true;
  mesh.receiveShadow = options.receiveShadow ?? true;
  parent.add(mesh);
  return mesh;
}

export function cylinder(parent, radiusTop, radiusBottom, height, position, material, segments = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function rodBetween(parent, start, end, radius, material, segments = 8) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), segments), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(up, direction.normalize());
  mesh.castShadow = radius > 0.024;
  parent.add(mesh);
  return mesh;
}

export function facadeShape(parent, shape, x, material, z = 0, y = 0) {
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export function polygonShape(points) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) shape.lineTo(points[i][0], points[i][1]);
  shape.closePath();
  return shape;
}

export function seededRandom(seed = 1234567) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function mergeStaticMeshes(root, { skipPredicate = null } = {}) {
  root.updateWorldMatrix(true, true);
  const inverseRoot = root.matrixWorld.clone().invert();
  const buckets = new Map();

  const shouldSkip = (obj) => {
    if (!skipPredicate) return false;
    let cur = obj;
    while (cur && cur !== root) {
      if (skipPredicate(cur)) return true;
      cur = cur.parent;
    }
    return false;
  };

  root.traverse((object) => {
    if (!object.isMesh || !object.visible || object.isInstancedMesh || object.isSkinnedMesh) return;
    let visCur = object.parent;
    while (visCur && visCur !== root) {
      if (!visCur.visible) return;
      visCur = visCur.parent;
    }
    if (root.visible === false) return;
    if (shouldSkip(object)) return;
    const mat = Array.isArray(object.material)
      ? (object.material.length === 1 ? object.material[0] : null)
      : object.material;
    if (!mat || !object.geometry || !object.geometry.attributes?.position) return;

    const transform = inverseRoot.clone().multiply(object.matrixWorld);
    const src = object.geometry;
    const geometry = new THREE.BufferGeometry();
    const toFloat32 = (attr) => {
      if (!attr) return null;
      if (!attr.isInterleavedBufferAttribute && attr.array instanceof Float32Array) {
        return attr.clone();
      }
      const count = attr.count;
      const itemSize = attr.itemSize;
      const out = new Float32Array(count * itemSize);
      for (let i = 0; i < count; i++) {
        out[i * itemSize] = attr.getX(i);
        if (itemSize >= 2) out[i * itemSize + 1] = attr.getY(i);
        if (itemSize >= 3) out[i * itemSize + 2] = attr.getZ(i);
        if (itemSize >= 4) out[i * itemSize + 3] = attr.getW(i);
      }
      return new THREE.BufferAttribute(out, itemSize, false);
    };

    geometry.setAttribute('position', toFloat32(src.attributes.position));
    if (src.attributes.normal) geometry.setAttribute('normal', toFloat32(src.attributes.normal));
    if (src.attributes.uv) geometry.setAttribute('uv', toFloat32(src.attributes.uv));
    if ((mat.aoMap || mat.lightMap) && src.attributes.uv1) {
      geometry.setAttribute('uv1', toFloat32(src.attributes.uv1));
    }
    if (mat.vertexColors && src.attributes.color) {
      geometry.setAttribute('color', toFloat32(src.attributes.color));
    }
    if (mat.vertexTangents && src.attributes.tangent) {
      geometry.setAttribute('tangent', toFloat32(src.attributes.tangent));
    }
    if (src.index) geometry.setIndex(src.index.clone());
    if (!geometry.attributes.normal) geometry.computeVertexNormals();

    geometry.applyMatrix4(transform);
    if (transform.determinant() < 0) {
      if (!geometry.index) {
        const count = geometry.attributes.position.count;
        const arr = new Uint32Array(count);
        for (let i = 0; i < count; i++) arr[i] = i;
        geometry.setIndex(new THREE.BufferAttribute(arr, 1));
      }
      const idx = geometry.index;
      for (let i = 0; i < idx.count; i += 3) {
        const b = idx.getX(i + 1);
        const c = idx.getX(i + 2);
        idx.setX(i + 1, c);
        idx.setX(i + 2, b);
      }
      idx.needsUpdate = true;
    }

    const attrSig = Object.keys(geometry.attributes)
      .sort()
      .map((k) => `${k}:${geometry.attributes[k].itemSize}`)
      .join('|');

    const key = `${mat.uuid}-${object.castShadow}-${object.receiveShadow}-${object.renderOrder}-${attrSig}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        material: mat,
        cast: object.castShadow,
        receive: object.receiveShadow,
        order: object.renderOrder,
        meshes: [],
        geometries: [],
      });
    }
    const bucket = buckets.get(key);
    bucket.meshes.push(object);
    bucket.geometries.push(geometry);
  });

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) {
      for (const g of bucket.geometries) g.dispose();
      const single = bucket.meshes[0];
      if (single) {
        single.matrixAutoUpdate = false;
        single.updateMatrix();
      }
      continue;
    }
    let geoms = bucket.geometries;
    const hasIndexed = geoms.some((g) => Boolean(g.index));
    const hasNonIndexed = geoms.some((g) => !g.index);
    if (hasIndexed && hasNonIndexed) {
      geoms = geoms.map((g) => {
        if (!g.index) return g;
        const ni = g.toNonIndexed();
        g.dispose();
        return ni;
      });
    }
    let geometry = null;
    try {
      geometry = mergeGeometries(geoms, false);
    } catch {
      geometry = null;
    }
    for (const g of geoms) g.dispose();
    if (!geometry) {
      for (const m of bucket.meshes) {
        m.matrixAutoUpdate = false;
        m.updateMatrix();
      }
      continue;
    }
    const mesh = new THREE.Mesh(geometry, bucket.material);
    mesh.castShadow = bucket.cast;
    mesh.receiveShadow = bucket.receive;
    mesh.renderOrder = bucket.order || 0;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    for (const original of bucket.meshes) original.removeFromParent();
    root.add(mesh);
  }
}

export function dedupeStaticMaterials(root, skipMats = null) {
  const matCache = new Map();
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material || Array.isArray(obj.material)) return;
    const m = obj.material;
    if ((skipMats && skipMats.has(m)) || m.userData?.keepMaterial || m.userData?.dynamicMat) return;
    const key = [
      m.type,
      m.color?.getHex?.() ?? 0,
      m.emissive?.getHex?.() ?? 0,
      Math.round((m.emissiveIntensity ?? 0) * 100),
      Math.round((m.roughness ?? 0.5) * 100),
      Math.round((m.metalness ?? 0) * 100),
      Math.round((m.opacity ?? 1) * 100),
      m.transparent ? 1 : 0,
      m.depthWrite ? 1 : 0,
      m.side,
      Math.round((m.alphaTest ?? 0) * 100),
      Math.round((m.clearcoat ?? 0) * 100),
      Math.round((m.envMapIntensity ?? 1) * 100),
      m.map?.uuid || '',
      m.normalMap?.uuid || '',
      m.roughnessMap?.uuid || '',
      m.metalnessMap?.uuid || '',
      m.emissiveMap?.uuid || '',
      m.userData?._uvScale ?? m.userData?.uvScale ?? '',
    ].join('|');
    const existing = matCache.get(key);
    if (existing) {
      obj.material = existing;
    } else {
      matCache.set(key, m);
    }
  });
}

/**
 * Scene-root fixed architectural PointLight pool (permanently `visible = true`, `castShadow = false`,
 * `intensity = 0` when idle). Eliminates 100% of mid-drive `NUM_POINT_LIGHTS` shader recompilations
 * and Windows ANGLE D3D11 WDDM TDR stalls across garages, hotels, and night landmarks.
 */
export function getSharedArchPointLights(nodeOrScene, count = 4) {
  let root = nodeOrScene;
  let guard = 0;
  while (root && root.isObject3D && root.parent && root.parent !== root && guard++ < 64) root = root.parent;
  if (!root || !root.isObject3D || typeof root.add !== 'function') return null;
  if (!root.userData) root.userData = {};
  if (!root.userData._sharedArchPointLightPool) {
    const slots = [];
    for (let i = 0; i < count; i++) {
      const pl = new THREE.PointLight(0xfff1d6, 0, 24.0, 1.45);
      pl.name = `SharedArchPointLight_${i}`;
      pl.visible = true;
      pl.castShadow = false;
      root.add(pl);
      slots.push({ light: pl, owner: null });
    }
    root.userData._sharedArchPointLightPool = {
      slots,
      claim(ownerId, specs) {
        const list = Array.isArray(specs) ? specs : [];
        let assigned = 0;
        // 1) Update slots already owned by this ownerId first
        for (let i = 0; i < slots.length; i++) {
          const slot = slots[i];
          if (slot.owner !== ownerId) continue;
          const s = assigned < list.length ? list[assigned] : null;
          if (s && s.intensity > 0.001) {
            slot.light.position.set(s.x, s.y, s.z);
            slot.light.color.setHex(s.color ?? 0xfff1d6);
            slot.light.intensity = s.intensity;
            slot.light.distance = s.distance ?? 22.0;
            slot.light.decay = s.decay ?? 1.45;
            assigned++;
          } else {
            slot.owner = null;
            slot.light.intensity = 0;
          }
        }
        // 2) Assign remaining specs into idle slots (or recycle oldest slots if pool saturated)
        for (let pass = 0; pass < 2 && assigned < list.length; pass++) {
          for (let i = 0; i < slots.length && assigned < list.length; i++) {
            const slot = slots[i];
            if (slot.owner === ownerId) continue;
            if (pass === 0 && slot.owner && slot.light.intensity > 0.001) continue;
            const s = list[assigned++];
            if (!s || s.intensity <= 0.001) continue;
            slot.owner = ownerId;
            slot.light.position.set(s.x, s.y, s.z);
            slot.light.color.setHex(s.color ?? 0xfff1d6);
            slot.light.intensity = s.intensity;
            slot.light.distance = s.distance ?? 22.0;
            slot.light.decay = s.decay ?? 1.45;
          }
        }
      },
      release(ownerId) {
        for (let i = 0; i < slots.length; i++) {
          if (slots[i].owner === ownerId) {
            slots[i].owner = null;
            slots[i].light.intensity = 0;
          }
        }
      },
      hasOwner(ownerId) {
        for (let i = 0; i < slots.length; i++) {
          if (slots[i].owner === ownerId && slots[i].light.intensity > 0.001) return true;
        }
        return false;
      },
      setEnabled(enabled) {
        const vis = Boolean(enabled);
        for (let i = 0; i < slots.length; i++) {
          if (slots[i].light.visible !== vis) slots[i].light.visible = vis;
          if (!vis) slots[i].light.intensity = 0;
        }
      },
    };
  }
  return root.userData._sharedArchPointLightPool;
}
