import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * KHULNA CITYWIDE BOTANICAL FOLIAGE SYSTEM (GPU-INSTANCED + REALISTIC WIND MOTION)
 *
 * Extracts the exact high-realism botanical trees, Norfolk Island Pines, Palms & swaying
 * ornamental topiary bushes directly from `khulna_circuit_house.glb` (zero extra downloads!)
 * and populates all of Khulna City via GPU-instanced `THREE.InstancedMesh` (~9 total draw calls!)
 * with smooth GPU vertex wind-sway motion driven by per-instance world phase.
 */

function seeded01(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function applyBotanicalWindShader(mat, windUniform, { swayAmp = 0.14, swaySpeed = 1.35, minHeight = 0.25 } = {}) {
  if (!mat || mat.userData._botanicalWindApplied) return mat;
  const cloned = mat.clone();
  cloned.userData._botanicalWindApplied = true;
  // Soft alphaTest + WebGL2 hardware MSAA alphaToCoverage eliminates jagged chopped leaf edges & segmented hanging roots!
  cloned.alphaTest = 0.12;
  cloned.alphaToCoverage = true;
  cloned.side = THREE.DoubleSide;
  cloned.roughness = Math.max(cloned.roughness ?? 0.78, 0.72);
  cloned.metalness = 0.0;
  cloned.envMapIntensity = 0.55;

  cloned.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.uniforms.uSwaySpeed = { value: swaySpeed };
    shader.uniforms.uMinHeight = { value: minHeight };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uSwayAmp;
        uniform float uSwaySpeed;
        uniform float uMinHeight;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hMask = clamp((position.y - uMinHeight) / 4.5, 0.0, 1.4);
        #ifdef USE_INSTANCING
          vec2 instPos = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        #else
          vec2 instPos = vec2(0.0, 0.0);
        #endif
        float phase = instPos.x * 0.11 + instPos.y * 0.13 + position.x * 0.45 + position.z * 0.45;
        float tW = uWindTime * uSwaySpeed + phase;
        float gust = 0.72 + 0.28 * sin(uWindTime * 0.42 + instPos.x * 0.03 + instPos.y * 0.03);
        transformed.x += (sin(tW) * 0.75 + sin(tW * 2.13) * 0.25) * uSwayAmp * hMask * gust;
        transformed.z += (cos(tW * 0.87) * 0.75 + cos(tW * 1.91) * 0.25) * uSwayAmp * hMask * gust;
        transformed.y += sin(tW * 1.45) * (uSwayAmp * 0.18) * hMask;`,
      );
  };
  cloned.customProgramCacheKey = () => `botanical_wind_${swayAmp}_${swaySpeed}_${minHeight}`;
  return cloned;
}

function createBotanicalWindDepthMat(rawMat, windUniform, { swayAmp = 0.14, swaySpeed = 1.35, minHeight = 0.25 } = {}) {
  const depthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: rawMat?.map || null,
    alphaTest: 0.22,
    side: THREE.DoubleSide,
  });
  depthMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.uniforms.uSwaySpeed = { value: swaySpeed };
    shader.uniforms.uMinHeight = { value: minHeight };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uSwayAmp;
        uniform float uSwaySpeed;
        uniform float uMinHeight;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hMask = clamp((position.y - uMinHeight) / 4.5, 0.0, 1.4);
        #ifdef USE_INSTANCING
          vec2 instPos = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
        #else
          vec2 instPos = vec2(0.0, 0.0);
        #endif
        float phase = instPos.x * 0.11 + instPos.y * 0.13 + position.x * 0.45 + position.z * 0.45;
        float tW = uWindTime * uSwaySpeed + phase;
        float gust = 0.72 + 0.28 * sin(uWindTime * 0.42 + instPos.x * 0.03 + instPos.y * 0.03);
        transformed.x += (sin(tW) * 0.75 + sin(tW * 2.13) * 0.25) * uSwayAmp * hMask * gust;
        transformed.z += (cos(tW * 0.87) * 0.75 + cos(tW * 1.91) * 0.25) * uSwayAmp * hMask * gust;
        transformed.y += sin(tW * 1.45) * (uSwayAmp * 0.18) * hMask;`,
      );
  };
  depthMat.customProgramCacheKey = () => `botanical_wind_depth_${swayAmp}_${swaySpeed}_${minHeight}`;
  return depthMat;
}

function cloneBakedGeometry(mesh, rootInverseMatrix) {
  const geo = mesh.geometry.clone();
  const relMat = new THREE.Matrix4().multiplyMatrices(rootInverseMatrix, mesh.matrixWorld);
  geo.applyMatrix4(relMat);
  return geo;
}

export function createCityBotanicalFoliage(parent, renderer = null) {
  const root = new THREE.Group();
  root.name = 'KhulnaCity_BotanicalFoliage_Instanced';
  root.matrixAutoUpdate = false;
  root.updateMatrix();
  parent.add(root);

  const windUniform = { value: 0 };
  const placements = {
    shadeA: [],
    shadeB: [],
    slenderTall: [],
    norfolk: [],
    bush: [],
    palm: [],
  };

  let built = false;
  let qualityMode = 'high';
  const sectorMap = new Map(); // key -> { cx, cz, group, entries: [{ mesh, isTrunk, isFoliage, canCast }] }
  const SECTOR_SIZE = 85;
  const builtMaterials = [];
  let lastPlayerPos = null;
  let groundResolver = null;

  function setGroundResolver(fn) {
    groundResolver = typeof fn === 'function' ? fn : null;
  }

  function addPlacement(kind, x, y, z, scale, rotY, scaleY = null) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    // Skip any placements directly inside Circuit House or Judge Court GLB compounds (they already have their own!)
    if (x > 84 && x < 140 && z > -716 && z < -640) return;
    if (x > 149 && x < 204 && z > -726 && z < -634) return;
    placements[kind].push({ x, y: y || 0, z, scale, scaleXZ: scale, scaleY: scaleY ?? scale, rotY });
  }

  function addShadeTree(x, y = 0, z = 0, scale = 0.82, seed = 0, { withBushes = true, scaleXZ = null, scaleY = null } = {}) {
    const r1 = seeded01(seed + x * 0.17 + z * 0.23);
    const r2 = seeded01(seed * 1.9 + x * 0.31 - z * 0.13);
    const rotY = r1 * Math.PI * 2;
    const clampedScale = THREE.MathUtils.clamp(scale * (0.88 + r2 * 0.24), 0.42, 3.60);
    const useXZ = scaleXZ !== null ? THREE.MathUtils.clamp(scaleXZ * (0.90 + r2 * 0.20), 0.36, 3.60) : clampedScale;
    const useY = scaleY !== null ? THREE.MathUtils.clamp(scaleY * (0.90 + r1 * 0.20), 0.48, 3.60) : clampedScale;

    // Natural Khulna variety: ~52% ShadeTree A, ~44% ShadeTree B, ~4% Ornamental Norfolk Pine
    if (r2 > 0.96) {
      addPlacement('norfolk', x, y, z, useXZ * 0.78, rotY, useY * 0.86);
    } else if (r1 < 0.54) {
      addPlacement('shadeA', x, y, z, useXZ, rotY, useY);
    } else {
      addPlacement('shadeB', x, y, z, useXZ, rotY, useY);
    }

    // Add 1 realistic swaying ornamental Circuit House bush nestled naturally near ~45% of shade trees
    if (withBushes && r2 > 0.55) {
      const ang = rotY + 1.1;
      const dist = 1.65 + r1 * 0.85;
      addPlacement('bush', x + Math.cos(ang) * dist, y, z + Math.sin(ang) * dist, 0.44 + r1 * 0.22, rotY * 1.3);
    }
  }

  function addNorfolkPine(x, y = 0, z = 0, scale = 0.68, seed = 0) {
    const r = seeded01(seed + x * 0.19 + z * 0.29);
    addPlacement('norfolk', x, y, z, THREE.MathUtils.clamp(scale * (0.90 + r * 0.20), 0.45, 1.05), r * Math.PI * 2);
  }

  function addBush(x, y = 0, z = 0, scale = 0.56, seed = 0) {
    const r = seeded01(seed + x * 0.27 + z * 0.11);
    addPlacement('bush', x, y, z, THREE.MathUtils.clamp(scale * (0.86 + r * 0.28), 0.28, 1.05), r * Math.PI * 2);
  }

  function addPalm(x, y = 0, z = 0, height = 7.8, seed = 0) {
    const r = seeded01(seed + x * 0.13 + z * 0.37);
    // Circuit House GLB Palm is ~13.6m tall at scale 1.0
    const scale = THREE.MathUtils.clamp((height / 13.6) * (0.92 + r * 0.16), 0.46, 1.55);
    addPlacement('palm', x, y, z, scale, r * Math.PI * 2);
  }

  function addSlenderRoadTree(x, y = 0, z = 0, scale = 1.0, seed = 0, { scaleXZ = null, scaleY = null } = {}) {
    const r1 = seeded01(seed + x * 0.19 + z * 0.27);
    const r2 = seeded01(seed * 1.7 + x * 0.29 - z * 0.17);
    const rotY = r1 * Math.PI * 2;
    const clampedScale = THREE.MathUtils.clamp(scale * (0.90 + r2 * 0.20), 0.55, 2.20);
    const useXZ = scaleXZ !== null ? THREE.MathUtils.clamp(scaleXZ * (0.90 + r2 * 0.20), 0.55, 1.45) : clampedScale;
    const useY = scaleY !== null ? THREE.MathUtils.clamp(scaleY * (0.90 + r1 * 0.20), 0.85, 1.75) : clampedScale;
    addPlacement('slenderTall', x, y, z, useXZ, rotY, useY);
  }

  function syncVisibility(playerPos = null) {
    if (playerPos) lastPlayerPos = playerPos;
    const isLow = qualityMode === 'low';
    const visDist = isLow ? 195 : (qualityMode === 'medium' ? 250 : (qualityMode === 'high' ? 320 : 425));
    const visDistSq = visDist * visDist;
    const trunkShadowDistSq = 56 * 56;
    const foliageShadowDistSq = 50 * 50;
    for (const sec of sectorMap.values()) {
      const dx = lastPlayerPos ? (lastPlayerPos.x - sec.cx) : 0;
      const dz = lastPlayerPos ? (lastPlayerPos.z - sec.cz) : 0;
      const dSq = dx * dx + dz * dz;
      const wantVis = !lastPlayerPos || dSq <= visDistSq;
      if (sec.group.visible !== wantVis) sec.group.visible = wantVis;
      for (let i = 0; i < sec.entries.length; i++) {
        const e = sec.entries[i];
        if (!e.canCast) continue;
        const capSq = e.isFoliage ? foliageShadowDistSq : trunkShadowDistSq;
        const wantShadow = !isLow && wantVis && (!lastPlayerPos || dSq <= capSq);
        if (e.mesh.castShadow !== wantShadow) {
          e.mesh.castShadow = wantShadow;
        }
      }
    }
  }

  function applyQuality() {
    const isLow = qualityMode === 'low';
    const maxA = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
    const aniso = isLow ? 2 : (qualityMode === 'medium' ? Math.min(8, maxA) : Math.min(16, maxA));
    syncVisibility(lastPlayerPos);
    for (let i = 0; i < builtMaterials.length; i++) {
      const mat = builtMaterials[i];
      if (mat.map && mat.map.anisotropy !== aniso) {
        mat.map.anisotropy = aniso;
        mat.map.needsUpdate = true;
      }
    }
  }

  function buildInstancedPair(kind, trunkGeo, trunkMat, foliageGeo, foliageMat, foliageDepthMat = null) {
    const list = placements[kind];
    if (!list || list.length === 0) return;

    const bySector = new Map();
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const sx = Math.floor(p.x / SECTOR_SIZE);
      const sz = Math.floor(p.z / SECTOR_SIZE);
      const sk = `${sx},${sz}`;
      let arr = bySector.get(sk);
      if (!arr) {
        arr = [];
        bySector.set(sk, arr);
        if (!sectorMap.has(sk)) {
          const sg = new THREE.Group();
          sg.name = `BotanicalSector_${sk}`;
          sg.matrixAutoUpdate = false;
          sg.updateMatrix();
          root.add(sg);
          sectorMap.set(sk, { cx: (sx + 0.5) * SECTOR_SIZE, cz: (sz + 0.5) * SECTOR_SIZE, group: sg, entries: [] });
        }
      }
      arr.push({ p, i });
    }

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (const [sk, items] of bySector.entries()) {
      const sec = sectorMap.get(sk);
      const makeInst = (geo, mat, isTrunk, depthMat = null) => {
        if (!geo || !mat) return;
        const inst = new THREE.InstancedMesh(geo, mat, items.length);
        inst.name = `KhulnaBotanical_${kind}_${sk}_${isTrunk ? 'Trunk' : 'Foliage'}`;
        inst.frustumCulled = true;
        inst.matrixAutoUpdate = false;
        inst.updateMatrix();
        for (let k = 0; k < items.length; k++) {
          const { p, i } = items[k];
          let baseY = p.y;
          if (groundResolver && baseY > -0.25 && baseY <= 0.40) {
            baseY = groundResolver(p.x, p.z) - 0.04;
          }
          dummy.position.set(p.x, baseY, p.z);
          dummy.rotation.set(0, p.rotY, 0);
          dummy.scale.set(p.scaleXZ ?? p.scale, p.scaleY ?? p.scale, p.scaleXZ ?? p.scale);
          dummy.updateMatrix();
          inst.setMatrixAt(k, dummy.matrix);
          if (!isTrunk) {
            const v = 0.88 + seeded01(i * 7.3 + p.x) * 0.22;
            color.setRGB(v * 0.98, v, v * 0.96);
            inst.setColorAt(k, color);
          }
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        if (depthMat) inst.customDepthMaterial = depthMat;
        inst.receiveShadow = false;
        const canCast = kind !== 'bush';
        inst.castShadow = canCast;
        sec.group.add(inst);
        sec.entries.push({ mesh: inst, isTrunk, isFoliage: !isTrunk, canCast });
      };

      makeInst(trunkGeo, trunkMat, true, null);
      makeInst(foliageGeo, foliageMat, false, foliageDepthMat);
    }
  }

  function extractTreePair(parentNode, swayOpts) {
    if (!parentNode) return null;
    parentNode.updateWorldMatrix(true, true);
    const invParent = parentNode.matrixWorld.clone().invert();
    let trunkMesh = null;
    let foliageMesh = null;
    parentNode.traverse((child) => {
      if (!child.isMesh) return;
      if (child.name && child.name.startsWith('FoliageSway_')) {
        foliageMesh = child;
      } else if (!trunkMesh) {
        trunkMesh = child;
      }
    });
    if (!foliageMesh) return null;

    const foliageGeo = cloneBakedGeometry(foliageMesh, invParent);
    const trunkGeo = trunkMesh ? cloneBakedGeometry(trunkMesh, invParent) : null;

    // Normalize ground pivot cleanly to y = 0
    const bbox = new THREE.Box3();
    if (trunkGeo) {
      trunkGeo.computeBoundingBox();
      bbox.union(trunkGeo.boundingBox);
    }
    foliageGeo.computeBoundingBox();
    bbox.union(foliageGeo.boundingBox);

    const cx = (bbox.min.x + bbox.max.x) * 0.5;
    const cz = (bbox.min.z + bbox.max.z) * 0.5;
    const minY = Number.isFinite(bbox.min.y) ? bbox.min.y : 0;

    // Only center XZ for bush (trees already have trunk anchored at local 0,0)
    const shiftX = swayOpts.centerXZ ? -cx : 0;
    const shiftZ = swayOpts.centerXZ ? -cz : 0;
    const shiftY = -minY;
    if (Math.abs(shiftX) > 1e-4 || Math.abs(shiftY) > 1e-4 || Math.abs(shiftZ) > 1e-4) {
      foliageGeo.translate(shiftX, shiftY, shiftZ);
      if (trunkGeo) trunkGeo.translate(shiftX, shiftY, shiftZ);
    }

    const trunkMat = trunkMesh ? (Array.isArray(trunkMesh.material) ? trunkMesh.material[0] : trunkMesh.material).clone() : null;
    if (trunkMat) {
      trunkMat.envMapIntensity = 0.35;
      builtMaterials.push(trunkMat);
    }
    const rawFolMat = Array.isArray(foliageMesh.material) ? foliageMesh.material[0] : foliageMesh.material;
    const foliageMat = applyBotanicalWindShader(rawFolMat, windUniform, swayOpts);
    const foliageDepthMat = createBotanicalWindDepthMat(rawFolMat, windUniform, swayOpts);
    builtMaterials.push(foliageMat);

    return { trunkGeo, trunkMat, foliageGeo, foliageMat, foliageDepthMat };
  }

  function ingestCircuitHouseGLB(gltfScene) {
    if (built || !gltfScene) return;
    built = true;
    gltfScene.updateMatrixWorld(true);

    // 1) Find prototype parent groups inside khulna_circuit_house.glb
    const shadeParents = [];
    let norfolkParent = null;
    let palmParent = null;
    let bushFoliageNode = null;
    let bushCoreNode = null;

    gltfScene.traverse((obj) => {
      if (obj.name === 'Norfolk_Island_Pine_Tree' && !norfolkParent) {
        norfolkParent = obj;
      } else if (obj.name === 'FoliageSway_ShadeTree' && obj.parent && shadeParents.length < 2) {
        if (!shadeParents.includes(obj.parent)) shadeParents.push(obj.parent);
      } else if (obj.name === 'FoliageSway_Palm' && obj.parent && !palmParent) {
        palmParent = obj.parent;
      } else if (obj.name === 'FoliageSway_Bush' && !bushFoliageNode) {
        bushFoliageNode = obj;
      }
    });

    // Find matching core mesh right before FoliageSway_Bush inside Circular_Garden_Island
    if (bushFoliageNode && bushFoliageNode.parent) {
      const siblings = bushFoliageNode.parent.children;
      const bIdx = siblings.indexOf(bushFoliageNode);
      if (bIdx > 0 && siblings[bIdx - 1]?.isMesh) {
        bushCoreNode = siblings[bIdx - 1];
      }
    }

    const protoShadeA = extractTreePair(shadeParents[0], { swayAmp: 0.16, swaySpeed: 1.25, minHeight: 3.0 });
    const protoShadeB = extractTreePair(shadeParents[1] || shadeParents[0], { swayAmp: 0.16, swaySpeed: 1.32, minHeight: 3.0 });
    const protoNorfolk = extractTreePair(norfolkParent, { swayAmp: 0.18, swaySpeed: 1.18, minHeight: 1.2 });
    const protoPalm = extractTreePair(palmParent, { swayAmp: 0.22, swaySpeed: 1.45, minHeight: 8.5 });

    // Build tall, slender, airy Bangladeshi roadside tree prototype reusing Circuit House bark & leaf-card materials
    let protoSlenderTall = null;
    if (protoShadeA && protoShadeA.trunkMat && protoShadeA.foliageMat) {
      const trunkParts = [];
      const foliageParts = [];
      const upVec = new THREE.Vector3(0, 1, 0);
      const qTmp = new THREE.Quaternion();
      const vDir = new THREE.Vector3();

      const addLimb = (p0, p1, r0, r1, radialSegs = 6) => {
        vDir.subVectors(p1, p0);
        const len = vDir.length();
        if (len < 0.05) return;
        const cyl = new THREE.CylinderGeometry(r1, r0, len, radialSegs, 1, false);
        const uvAttr = cyl.attributes.uv;
        if (uvAttr) {
          const vRep = Math.max(0.5, len / 2.2);
          for (let i = 0; i < uvAttr.count; i++) uvAttr.setY(i, uvAttr.getY(i) * vRep);
        }
        qTmp.setFromUnitVectors(upVec, vDir.clone().normalize());
        cyl.applyQuaternion(qTmp);
        cyl.translate((p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5, (p0.z + p1.z) * 0.5);
        trunkParts.push(cyl);
      };

      const addLeafCluster = (cx, cy, cz, size = 1.25, seedVal = 1) => {
        const s0 = seeded01(seedVal * 3.1 + cx);
        const s1 = seeded01(seedVal * 5.7 + cz);
        const yawA = s0 * Math.PI;
        const pitchA = (s1 - 0.5) * 0.55;
        for (let k = 0; k < 2; k++) {
          const card = new THREE.PlaneGeometry(size, size);
          card.rotateX(pitchA + (k === 1 ? 0.36 : -0.18));
          card.rotateY(yawA + k * 1.45);
          card.rotateZ((s1 - 0.5) * 0.42);
          card.translate(cx, cy, cz);
          foliageParts.push(card);
        }
      };

      // Slender undulating main stem (y = 0 -> 10.8m), narrow base r = 0.165m tapering to r = 0.042m
      const stemPts = [
        new THREE.Vector3(0.0, 0.0, 0.0),
        new THREE.Vector3(0.04, 2.7, -0.03),
        new THREE.Vector3(0.09, 5.5, 0.02),
        new THREE.Vector3(0.05, 8.2, 0.06),
        new THREE.Vector3(0.01, 10.9, 0.02),
      ];
      const stemRadii = [0.165, 0.130, 0.098, 0.068, 0.042];
      for (let i = 0; i < stemPts.length - 1; i++) {
        addLimb(stemPts[i], stemPts[i + 1], stemRadii[i], stemRadii[i + 1], 7);
      }

      // Delicate upper ascending branches + sparse twig shoots (no thick waist-height limbs)
      const branchSpecs = [
        { y: 6.4, az: 0.4, tilt: 0.62, len: 2.35, r0: 0.044, twigs: 2 },
        { y: 7.3, az: 2.3, tilt: 0.56, len: 2.45, r0: 0.042, twigs: 2 },
        { y: 8.1, az: 4.1, tilt: 0.54, len: 2.30, r0: 0.038, twigs: 2 },
        { y: 8.9, az: 5.5, tilt: 0.50, len: 2.15, r0: 0.034, twigs: 2 },
        { y: 9.7, az: 1.4, tilt: 0.44, len: 1.95, r0: 0.030, twigs: 2 },
        { y: 10.5, az: 3.4, tilt: 0.36, len: 2.05, r0: 0.028, twigs: 2 },
        { y: 10.9, az: 0.1, tilt: 0.14, len: 2.75, r0: 0.034, twigs: 3 },
      ];

      branchSpecs.forEach((b, bi) => {
        const tStem = THREE.MathUtils.clamp(b.y / 10.9, 0, 1);
        const startX = Math.sin(tStem * Math.PI) * 0.07;
        const startZ = (tStem - 0.3) * 0.04;
        const pStart = new THREE.Vector3(startX, b.y, startZ);
        const pEnd = new THREE.Vector3(
          startX + Math.cos(b.az) * Math.sin(b.tilt) * b.len,
          b.y + Math.cos(b.tilt) * b.len,
          startZ + Math.sin(b.az) * Math.sin(b.tilt) * b.len,
        );
        addLimb(pStart, pEnd, b.r0, b.r0 * 0.42, 5);
        addLeafCluster(pEnd.x, pEnd.y + 0.15, pEnd.z, 1.28 + seeded01(bi * 7.1) * 0.28, 100 + bi * 13);

        for (let ti = 0; ti < b.twigs; ti++) {
          const frac = 0.55 + ti * 0.28;
          const tOrigin = new THREE.Vector3().lerpVectors(pStart, pEnd, Math.min(0.95, frac));
          const twAz = b.az + (ti % 2 === 0 ? 0.65 : -0.68);
          const twTilt = Math.max(0.22, b.tilt + (ti - 0.5) * 0.18);
          const twLen = 1.05 + seeded01(bi * 19 + ti * 5) * 0.55;
          const tTip = new THREE.Vector3(
            tOrigin.x + Math.cos(twAz) * Math.sin(twTilt) * twLen,
            tOrigin.y + Math.cos(twTilt) * twLen,
            tOrigin.z + Math.sin(twAz) * Math.sin(twTilt) * twLen,
          );
          addLimb(tOrigin, tTip, b.r0 * 0.48, 0.011, 4);
          addLeafCluster(tTip.x, tTip.y + 0.08, tTip.z, 1.12 + seeded01(bi * 11 + ti) * 0.28, 300 + bi * 23 + ti);
        }
      });

      const mergedTrunk = mergeGeometries(trunkParts, false);
      const mergedFoliage = mergeGeometries(foliageParts, false);
      for (const g of trunkParts) g.dispose();
      for (const g of foliageParts) g.dispose();

      let rawShadeFolMat = null;
      if (shadeParents[0]) {
        shadeParents[0].traverse((c) => {
          if (c.isMesh && c.name && c.name.startsWith('FoliageSway_') && !rawShadeFolMat) {
            rawShadeFolMat = Array.isArray(c.material) ? c.material[0] : c.material;
          }
        });
      }
      const slenderOpts = { swayAmp: 0.14, swaySpeed: 1.28, minHeight: 5.5 };
      const slenderFolMat = rawShadeFolMat ? applyBotanicalWindShader(rawShadeFolMat, windUniform, slenderOpts) : protoShadeA.foliageMat;
      const slenderDepthMat = rawShadeFolMat ? createBotanicalWindDepthMat(rawShadeFolMat, windUniform, slenderOpts) : protoShadeA.foliageDepthMat;
      if (slenderFolMat && !builtMaterials.includes(slenderFolMat)) builtMaterials.push(slenderFolMat);
      protoSlenderTall = {
        trunkGeo: mergedTrunk,
        trunkMat: protoShadeA.trunkMat,
        foliageGeo: mergedFoliage,
        foliageMat: slenderFolMat,
        foliageDepthMat: slenderDepthMat,
      };
    }

    // Extract ornamental swaying bush (FoliageSway_Bush + optional inner core)
    let protoBush = null;
    if (bushFoliageNode && bushFoliageNode.isMesh) {
      bushFoliageNode.updateWorldMatrix(true, false);
      const invId = new THREE.Matrix4();
      const fGeo = cloneBakedGeometry(bushFoliageNode, invId);
      const cGeo = bushCoreNode ? cloneBakedGeometry(bushCoreNode, invId) : null;
      fGeo.computeBoundingBox();
      const bb = fGeo.boundingBox.clone();
      if (cGeo) { cGeo.computeBoundingBox(); bb.union(cGeo.boundingBox); }
      const cx = (bb.min.x + bb.max.x) * 0.5;
      const cz = (bb.min.z + bb.max.z) * 0.5;
      const minY = bb.min.y;
      fGeo.translate(-cx, -minY, -cz);
      if (cGeo) cGeo.translate(-cx, -minY, -cz);

      const rawFMat = Array.isArray(bushFoliageNode.material) ? bushFoliageNode.material[0] : bushFoliageNode.material;
      const bushOpts = { swayAmp: 0.085, swaySpeed: 1.55, minHeight: 0.12 };
      const fMat = applyBotanicalWindShader(rawFMat, windUniform, bushOpts);
      const fDepthMat = createBotanicalWindDepthMat(rawFMat, windUniform, bushOpts);
      builtMaterials.push(fMat);
      let cMat = null;
      if (bushCoreNode) {
        cMat = (Array.isArray(bushCoreNode.material) ? bushCoreNode.material[0] : bushCoreNode.material).clone();
        cMat.envMapIntensity = 0.28;
        builtMaterials.push(cMat);
      }
      protoBush = { trunkGeo: cGeo, trunkMat: cMat, foliageGeo: fGeo, foliageMat: fMat, foliageDepthMat: fDepthMat };
    }

    if (protoShadeA) buildInstancedPair('shadeA', protoShadeA.trunkGeo, protoShadeA.trunkMat, protoShadeA.foliageGeo, protoShadeA.foliageMat, protoShadeA.foliageDepthMat);
    if (protoShadeB) buildInstancedPair('shadeB', protoShadeB.trunkGeo, protoShadeB.trunkMat, protoShadeB.foliageGeo, protoShadeB.foliageMat, protoShadeB.foliageDepthMat);
    if (protoSlenderTall) buildInstancedPair('slenderTall', protoSlenderTall.trunkGeo, protoSlenderTall.trunkMat, protoSlenderTall.foliageGeo, protoSlenderTall.foliageMat, protoSlenderTall.foliageDepthMat);
    if (protoNorfolk) buildInstancedPair('norfolk', protoNorfolk.trunkGeo, protoNorfolk.trunkMat, protoNorfolk.foliageGeo, protoNorfolk.foliageMat, protoNorfolk.foliageDepthMat);
    if (protoBush) buildInstancedPair('bush', protoBush.trunkGeo, protoBush.trunkMat, protoBush.foliageGeo, protoBush.foliageMat, protoBush.foliageDepthMat);
    if (protoPalm) buildInstancedPair('palm', protoPalm.trunkGeo, protoPalm.trunkMat, protoPalm.foliageGeo, protoPalm.foliageMat, protoPalm.foliageDepthMat);

    applyQuality();

    // Warm-upload the shared botanical leaf/bark textures immediately so zero stutter!
    if (renderer && typeof renderer.initTexture === 'function') {
      const seen = new Set();
      for (const mat of builtMaterials) {
        for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) {
          if (t && !seen.has(t)) {
            seen.add(t);
            try { renderer.initTexture(t); } catch {}
          }
        }
      }
    }
  }

  function setQualityMode(q = 'high') {
    qualityMode = q;
    if (built) applyQuality();
  }

  function update(time) {
    windUniform.value = time;
  }

  return {
    root,
    addShadeTree,
    addSlenderRoadTree,
    addNorfolkPine,
    addBush,
    addPalm,
    ingestCircuitHouseGLB,
    setGroundResolver,
    setQualityMode,
    syncVisibility,
    update,
  };
}
