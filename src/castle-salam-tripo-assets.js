import * as THREE from 'three';
import { createConfiguredGLTFLoader } from './gltf-loader.js';

/**
 * HOTEL CASTLE SALAM — PHOTOREALISTIC TRIPO 3D HERO ASSET LOADER
 *
 * Loads untouched (`--simplify false`, Draco + WebP 1024) Tripo 3D hero furniture & botanical GLBs
 * into their exact per-floor Groups (preserving zero-lag per-floor visibility culling!),
 * auto-grounds bounding-box bases to y = 0, calibrates PBR roughness/envMapIntensity to our
 * Warm Golden Hotel Interior PMREM, and attaches soft radial contact-shadow grounding decals.
 */

const _glbCache = new Map();
const _sharedDecalGeo = new THREE.PlaneGeometry(1, 1);

// Measured minimum-area axis-alignment pre-rotations for Tripo 3/4-image-generated GLBs
// so every untouched Tripo mesh aligns 100% laser-straight & symmetrical to hotel walls!
const TRIPO_PRE_YAW_DEG = {
  'castle_luxury_bed_king.glb': -43.75,   // Aligns pillows cleanly to -X, footboard to +X, width to Z
  'castle_chesterfield_sofa.glb': -32.5,  // Aligns backrest cleanly to -X, seat facing +X, length to Z
  'castle_wingback_chair.glb': 32.0,      // Aligns high backrest cleanly to -X, seat facing +X
};

function getAssetUrl(relPath) {
  const base = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL)
    ? import.meta.env.BASE_URL
    : '/';
  return `${base.replace(/\/$/, '')}/${relPath.replace(/^\//, '')}`;
}

function loadNormalizedHeroGLB(relPath) {
  const url = getAssetUrl(relPath);
  if (!_glbCache.has(url)) {
    const loader = createConfiguredGLTFLoader();
    const promise = new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          const root = gltf.scene;
          const fileName = relPath.split('/').pop();
          const preDeg = TRIPO_PRE_YAW_DEG[fileName] || 0;
          if (preDeg !== 0) {
            root.rotation.y = THREE.MathUtils.degToRad(preDeg);
          }
          root.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);

          // Normalize pivot so bottom-center rests cleanly at (0, 0, 0) AFTER axis-straightening!
          const pivot = new THREE.Group();
          root.position.set(-center.x, -box.min.y, -center.z);
          pivot.add(root);
          pivot.updateMatrixWorld(true);

          resolve({
            template: pivot,
            rawSize: size.clone(),
          });
        },
        undefined,
        (err) => reject(err),
      );
    });
    _glbCache.set(url, promise);
  }
  return _glbCache.get(url);
}

/**
 * Creates a manager for asynchronously mounting Tripo 3D hero props inside Hotel Castle Salam
 * with instant warm-PMREM PBR calibration & quality-mode integration.
 */
export function createCastleSalamTripoManager(hotelWarmEnv, contactShadowMat, renderer = null) {
  const mountedMats = [];
  const placements = [];

  function queuePlacement(parentGroup, relPath, {
    pos = [0, 0, 0],
    rotY = 0,
    targetWidth = null,
    targetHeight = null,
    targetDepth = null,
    scaleXZ = 1.0,
    isBotanical = false,
    tintHex = null,
    shadowW = null,
    shadowD = null,
    fallbackGroup = null,
  } = {}) {
    placements.push({
      parentGroup,
      relPath,
      pos,
      rotY,
      targetWidth,
      targetHeight,
      targetDepth,
      scaleXZ,
      isBotanical,
      tintHex,
      shadowW,
      shadowD,
      fallbackGroup,
    });
  }

  function startLoading() {
    const byPath = new Map();
    for (const p of placements) {
      if (!byPath.has(p.relPath)) byPath.set(p.relPath, []);
      byPath.get(p.relPath).push(p);
    }

    const _mPlace = new THREE.Matrix4();
    const _mInst = new THREE.Matrix4();
    const _vPos = new THREE.Vector3();
    const _qRot = new THREE.Quaternion();
    const _vScale = new THREE.Vector3();
    const _yAxis = new THREE.Vector3(0, 1, 0);
    const _xAxis = new THREE.Vector3(1, 0, 0);
    const _qFlat = new THREE.Quaternion().setFromAxisAngle(_xAxis, -Math.PI * 0.5);
    const _qDecal = new THREE.Quaternion();

    for (const [relPath, list] of byPath.entries()) {
      loadNormalizedHeroGLB(relPath)
        .then(({ template, rawSize }) => {
          template.updateMatrixWorld(true);
          // Collect template sub-meshes with baked local-to-pivot matrices for zero-overhead GPU InstancedMesh batching!
          const subMeshes = [];
          template.traverse((obj) => {
            if (!obj.isMesh || !obj.geometry || !obj.material) return;
            const orig = Array.isArray(obj.material) ? obj.material[0] : obj.material;
            if (!orig) return;
            subMeshes.push({
              geometry: obj.geometry,
              origMat: orig,
              localMatrix: obj.matrixWorld.clone(),
            });
          });

          // Prepare tuned materials once per (isBotanical, tintHex, origMat)
          const tintMatCache = new Map();
          const getTunedMat = (orig, isBotanical, tintHex) => {
            const matKey = `${isBotanical ? 'b' : 'i'}_${tintHex ?? 'orig'}_${orig.uuid}`;
            let mat = tintMatCache.get(matKey);
            if (!mat) {
              mat = orig.clone();
              if (isBotanical) {
                mat.roughness = Math.max(mat.roughness ?? 0.78, 0.72);
                mat.metalness = 0.02;
                mat.envMapIntensity = 0.35;
                mat.side = THREE.DoubleSide;
              } else {
                // Calibrate interior luxury furniture for warm hotel PMREM + real PointLights!
                mat.roughness = THREE.MathUtils.clamp(mat.roughness ?? 0.56, 0.32, 0.88);
                mat.metalness = Math.min(mat.metalness ?? 0.06, 0.25);
                if (hotelWarmEnv) mat.envMap = hotelWarmEnv;
                mat.envMapIntensity = 0.82;
                if (tintHex !== null && tintHex !== undefined) {
                  mat.color.lerp(new THREE.Color(tintHex), 0.45);
                }
              }
              if (mat.map) {
                mat.map.anisotropy = 8;
                mat.map.needsUpdate = true;
              }
              mat.userData._origNormalMap = mat.normalMap || null;
              mat.userData._origRoughnessMap = mat.roughnessMap || null;
              mat.userData._origEnvInt = mat.envMapIntensity;
              mat.userData._isBotanical = isBotanical;
              mat.needsUpdate = true;
              tintMatCache.set(matKey, mat);
              mountedMats.push(mat);
            }
            return mat;
          };

          // Bucket placements by (parentGroup, isBotanical, tintHex) so repeated furniture & palms render via 1 GPU InstancedMesh!
          const buckets = new Map();
          const decalsByParent = new Map();
          for (const spec of list) {
            if (spec.fallbackGroup) {
              spec.fallbackGroup.visible = false;
            }
            const bKey = `${spec.parentGroup.uuid}_${spec.isBotanical ? 'b' : 'i'}_${spec.tintHex ?? 'orig'}`;
            let bucket = buckets.get(bKey);
            if (!bucket) {
              bucket = {
                parentGroup: spec.parentGroup,
                isBotanical: spec.isBotanical,
                tintHex: spec.tintHex,
                specs: [],
              };
              buckets.set(bKey, bucket);
            }
            bucket.specs.push(spec);

            if (contactShadowMat && spec.shadowW && spec.shadowD) {
              let dList = decalsByParent.get(spec.parentGroup);
              if (!dList) {
                dList = [];
                decalsByParent.set(spec.parentGroup, dList);
              }
              dList.push(spec);
            }
          }

          for (const bucket of buckets.values()) {
            const count = bucket.specs.length;
            const placeMatrices = new Array(count);
            for (let i = 0; i < count; i++) {
              const spec = bucket.specs[i];
              const sx = spec.targetWidth ? (spec.targetWidth / Math.max(0.01, rawSize.x)) : null;
              const sy = spec.targetHeight ? (spec.targetHeight / Math.max(0.01, rawSize.y)) : null;
              const sz = spec.targetDepth ? (spec.targetDepth / Math.max(0.01, rawSize.z)) : null;
              const uniform = sy ?? sx ?? sz ?? 1.0;
              _vPos.set(spec.pos[0], spec.pos[1], spec.pos[2]);
              _qRot.setFromAxisAngle(_yAxis, spec.rotY);
              _vScale.set((sx ?? uniform) * spec.scaleXZ, sy ?? uniform, (sz ?? uniform) * spec.scaleXZ);
              placeMatrices[i] = new THREE.Matrix4().compose(_vPos, _qRot, _vScale);
            }

            for (let sIdx = 0; sIdx < subMeshes.length; sIdx++) {
              const sm = subMeshes[sIdx];
              const mat = getTunedMat(sm.origMat, bucket.isBotanical, bucket.tintHex);
              if (count === 1) {
                _mInst.multiplyMatrices(placeMatrices[0], sm.localMatrix);
                const m = new THREE.Mesh(sm.geometry, mat);
                m.matrixAutoUpdate = false;
                m.matrix.copy(_mInst);
                // Indoor luxury furniture & botanical pots sit behind walls/contact decals — skip outdoor sun shadow pass!
                m.castShadow = false;
                m.receiveShadow = true;
                bucket.parentGroup.add(m);
              } else {
                const im = new THREE.InstancedMesh(sm.geometry, mat, count);
                for (let i = 0; i < count; i++) {
                  _mInst.multiplyMatrices(placeMatrices[i], sm.localMatrix);
                  im.setMatrixAt(i, _mInst);
                }
                im.instanceMatrix.needsUpdate = true;
                im.computeBoundingSphere();
                im.castShadow = false;
                im.receiveShadow = true;
                im.matrixAutoUpdate = false;
                im.updateMatrix();
                bucket.parentGroup.add(im);
              }
            }
          }

          // Batch all grounding contact-shadow decals per parentGroup into 1 InstancedMesh!
          for (const [parentGroup, dList] of decalsByParent.entries()) {
            const im = new THREE.InstancedMesh(_sharedDecalGeo, contactShadowMat, dList.length);
            for (let i = 0; i < dList.length; i++) {
              const spec = dList[i];
              _vPos.set(spec.pos[0], spec.pos[1] + 0.008, spec.pos[2]);
              _qRot.setFromAxisAngle(_yAxis, spec.rotY);
              _qDecal.multiplyQuaternions(_qRot, _qFlat);
              _vScale.set(spec.shadowW, spec.shadowD, 1);
              _mPlace.compose(_vPos, _qDecal, _vScale);
              im.setMatrixAt(i, _mPlace);
            }
            im.instanceMatrix.needsUpdate = true;
            im.computeBoundingSphere();
            im.castShadow = false;
            im.receiveShadow = false;
            im.matrixAutoUpdate = false;
            im.updateMatrix();
            parentGroup.add(im);
          }

          if (renderer?.shadowMap?.enabled) {
            renderer.shadowMap.needsUpdate = true;
          }
        })
        .catch(() => {
          // Keep procedural fallback silently if GLB unavailable
        });
    }
  }

  function setQualityMode(q = 'high', softwareFast = false) {
    const isLow = q === 'low';
    const isMed = q === 'medium';
    for (let i = 0; i < mountedMats.length; i++) {
      const m = mountedMats[i];
      const wantNorm = (isLow || softwareFast) ? null : (m.userData._origNormalMap || null);
      const wantRough = (isLow || isMed || softwareFast) ? null : (m.userData._origRoughnessMap || null);
      let dirty = false;
      if (m.normalMap !== wantNorm) { m.normalMap = wantNorm; dirty = true; }
      if (m.roughnessMap !== wantRough) { m.roughnessMap = wantRough; dirty = true; }
      m.envMapIntensity = (isLow || softwareFast) ? 0.0 : (m.userData._origEnvInt ?? 0.75);
      if (dirty) m.needsUpdate = true;
    }
  }

  function setOutdoorEnvMap(envTex) {
    for (let i = 0; i < mountedMats.length; i++) {
      const m = mountedMats[i];
      if (m.userData._isBotanical && m.envMap !== envTex) {
        m.envMap = envTex;
        m.needsUpdate = true;
      }
    }
  }

  return {
    queuePlacement,
    startLoading,
    setQualityMode,
    setOutdoorEnvMap,
  };
}
