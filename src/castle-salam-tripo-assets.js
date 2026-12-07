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

    for (const [relPath, list] of byPath.entries()) {
      loadNormalizedHeroGLB(relPath)
        .then(({ template, rawSize }) => {
          // Prepare tuned template materials once per GLB (or per tint variant)
          const tintMatCache = new Map();

          const getTunedClone = (isBotanical, tintHex) => {
            const key = `${isBotanical ? 'b' : 'i'}_${tintHex ?? 'orig'}`;
            const clone = template.clone(true);
            clone.traverse((obj) => {
              if (!obj.isMesh || !obj.material) return;
              const orig = Array.isArray(obj.material) ? obj.material[0] : obj.material;
              const matKey = `${key}_${orig.uuid}`;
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
              obj.material = mat;
              obj.castShadow = !isBotanical;
              obj.receiveShadow = true;
            });
            return clone;
          };

          for (const spec of list) {
            // Remove temporary procedural fallback cleanly once real Tripo 3D asset is mounted!
            if (spec.fallbackGroup) {
              spec.fallbackGroup.visible = false;
            }
            const inst = getTunedClone(spec.isBotanical, spec.tintHex);
            const sx = spec.targetWidth ? (spec.targetWidth / Math.max(0.01, rawSize.x)) : null;
            const sy = spec.targetHeight ? (spec.targetHeight / Math.max(0.01, rawSize.y)) : null;
            const sz = spec.targetDepth ? (spec.targetDepth / Math.max(0.01, rawSize.z)) : null;
            const uniform = sy ?? sx ?? sz ?? 1.0;
            inst.scale.set(
              (sx ?? uniform) * spec.scaleXZ,
              sy ?? uniform,
              (sz ?? uniform) * spec.scaleXZ,
            );
            inst.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
            inst.rotation.y = spec.rotY;
            inst.updateMatrix();
            inst.matrixAutoUpdate = false;
            spec.parentGroup.add(inst);

            if (contactShadowMat && spec.shadowW && spec.shadowD) {
              const dec = new THREE.Mesh(new THREE.PlaneGeometry(spec.shadowW, spec.shadowD), contactShadowMat);
              dec.rotation.order = 'YXZ';
              dec.rotation.y = spec.rotY;
              dec.rotation.x = -Math.PI * 0.5;
              dec.position.set(spec.pos[0], spec.pos[1] + 0.008, spec.pos[2]);
              dec.matrixAutoUpdate = false;
              dec.updateMatrix();
              spec.parentGroup.add(dec);
            }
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
