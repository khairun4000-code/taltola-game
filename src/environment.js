import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cylinder, rodBetween, seededRandom, mergeStaticMeshes } from './scene-utils.js';
import { buildHajiMohsinRoad } from './haji-mohsin-road.js';
import { buildKhulnaCity } from './khulna-city.js';
import { buildKhulnaLandmarks } from './khulna-landmarks.js';
import { buildKhulnaCorridors } from './khulna-corridors.js';
import { buildAltapoleEnterableHouses } from './altapole-houses.js';
import { buildAltapoleHeadTower } from './altapole-tower.js';
import { buildAltapoleOppositeGoli } from './altapole-goli.js';
import { createKhulnaTraffic } from './khulna-vehicles.js';
import { buildKhulnaWildlife } from './khulna-wildlife.js';
import { createCityBotanicalFoliage } from './botanical-foliage.js';
import { createTripoFoliageBatcher } from './tripo-median-foliage.js';
import { TALTOLA_HOUSE_OFFSET, getExpresswayTerrainY } from './khulna-geo.js';
import { createHyperWaterHub, createWaterReactionSystem } from './hyper-water.js';

function leafClusterTexture() {
  const random = seededRandom(71513);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Subtle dark woody interior twigs radiating from cluster center for realistic silhouette depth
  ctx.strokeStyle = 'rgba(54, 42, 28, 0.85)';
  ctx.lineWidth = 3.2;
  for (let b = 0; b < 9; b++) {
    const a = (b / 9) * Math.PI * 2 + random() * 0.4;
    const r = 90 + random() * 85;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.quadraticCurveTo(256 + Math.cos(a + 0.25) * r * 0.5, 256 + Math.sin(a + 0.25) * r * 0.5, 256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
    ctx.stroke();
  }

  // 180 layered tropical mango / rain-tree leaves (deep shaded core -> lush sunlit outer tips!)
  for (let i = 0; i < 180; i++) {
    const isOuter = i >= 75;
    const angle = random() * Math.PI * 2;
    const distance = Math.sqrt(random()) * (isOuter ? 218 : 148);
    const x = 256 + Math.cos(angle) * distance;
    const y = 256 + Math.sin(angle) * distance;
    const length = (isOuter ? 26 : 32) + random() * 38;
    const width = length * (0.28 + random() * 0.18);
    const hue = 84 + random() * 34;
    const sat = 46 + random() * 18;
    const light = (isOuter ? 24 : 15) + random() * (isOuter ? 22 : 12);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + (random() - 0.5) * 1.4);
    const gradient = ctx.createLinearGradient(0, -length * 0.5, 0, length * 0.5);
    gradient.addColorStop(0, `hsl(${hue + 4}, ${sat}%, ${light + 14}%)`);
    gradient.addColorStop(0.5, `hsl(${hue}, ${sat + 4}%, ${light}%)`);
    gradient.addColorStop(1, `hsl(${hue - 4}, ${sat}%, ${Math.max(8, light - 10)}%)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, -length * 0.5);
    ctx.bezierCurveTo(width, -length * 0.26, width * 0.92, length * 0.24, 0, length * 0.5);
    ctx.bezierCurveTo(-width * 0.92, length * 0.24, -width, -length * 0.26, 0, -length * 0.5);
    ctx.fill();

    // Crisp central midrib & delicate side veins
    ctx.strokeStyle = `hsla(${hue + 10}, 48%, ${light + 22}%, 0.58)`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, -length * 0.40);
    ctx.lineTo(0, length * 0.42);
    ctx.stroke();
    ctx.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function barkTexture() {
  const random = seededRandom(51931);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#574c3b';
  ctx.fillRect(0, 0, 256, 512);
  // Vertical tropical bark ridges, fissures & subtle monsoon moss patches
  for (let i = 0; i < 160; i++) {
    const x = random() * 256;
    const y = random() * 512;
    const w = 2 + random() * 6;
    const h = 36 + random() * 140;
    const dark = random() > 0.42;
    ctx.fillStyle = dark
      ? `rgba(38, 31, 22, ${0.28 + random() * 0.32})`
      : `rgba(116, 102, 80, ${0.18 + random() * 0.24})`;
    ctx.fillRect(x, y, w, h);
  }
  for (let m = 0; m < 26; m++) {
    ctx.fillStyle = `rgba(54, 78, 38, ${0.14 + random() * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(random() * 256, random() * 512, 8 + random() * 14, 14 + random() * 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.anisotropy = 4;
  return tex;
}

const sharedBarkTex = barkTexture();
const sharedBarkMat = new THREE.MeshStandardMaterial({ color: 0x9b8e78, map: sharedBarkTex, roughness: 0.95, metalness: 0.02 });
const sharedDarkBarkMat = new THREE.MeshStandardMaterial({ color: 0x7d7260, map: sharedBarkTex, roughness: 0.96, metalness: 0.02 });

function createBroadleafTree(parent, position, height, seed, material) {
  const random = seededRandom(seed);
  const group = new THREE.Group();
  group.position.set(...position);
  parent.add(group);
  // Natural tapered trunk + subtle root flare + forked boughs
  cylinder(group, 0.11, 0.26, height * 0.68, [0, height * 0.34, 0], sharedBarkMat, 9);
  cylinder(group, 0.24, 0.38, height * 0.12, [0, height * 0.06, 0], sharedDarkBarkMat, 8);
  const clusterCount = 30;
  const clusters = [];
  for (let i = 0; i < clusterCount; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * height * 0.35;
    const yFrac = 0.52 + random() * 0.44;
    const y = height * yFrac;
    const center = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    clusters.push({ center, yFrac, scale: 1.15 + random() * 1.4 });
    if (i < 12) rodBetween(group, [0, height * 0.42, 0], [center.x * 0.84, center.y - 0.32, center.z * 0.84], 0.036 + random() * 0.026, sharedBarkMat, 6);
  }
  mergeStaticMeshes(group);
  const geometry = new THREE.PlaneGeometry(2.3, 2.1);
  const cards = new THREE.InstancedMesh(geometry, material, clusterCount * 3);
  const dummy = new THREE.Object3D();
  let index = 0;
  for (const cluster of clusters) {
    // Realistic vertical ambient occlusion: darker shaded lower canopy, sunlit brighter upper crown!
    const crownBright = 0.58 + (cluster.yFrac - 0.52) * 0.72;
    for (let j = 0; j < 3; j++) {
      dummy.position.copy(cluster.center);
      dummy.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
      dummy.scale.setScalar(cluster.scale * (0.82 + random() * 0.28));
      dummy.updateMatrix();
      cards.setMatrixAt(index, dummy.matrix);
      cards.setColorAt(index, new THREE.Color().setHSL(0.245 + random() * 0.06, 0.62 + random() * 0.12, THREE.MathUtils.clamp(crownBright + random() * 0.14, 0.46, 0.92)));
      index++;
    }
  }
  cards.castShadow = true;
  cards.receiveShadow = true;
  group.add(cards);
  return group;
}

function taperedSegment(parent, start, end, bottomRadius, topRadius, material) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const direction = b.clone().sub(a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(topRadius, bottomRadius, direction.length(), 10), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
}

function createPalm(parent, position, height, seed, m, animated) {
  const random = seededRandom(seed);
  const group = new THREE.Group();
  group.position.set(...position);
  parent.add(group);
  const leanX = (random() - 0.5) * 1.3;
  const leanZ = (random() - 0.5) * 1.3;
  const segments = 15;
  const darkBark = sharedDarkBarkMat;
  let previous = [0, 0, 0];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const next = [leanX * t * t, height * t, leanZ * t * t];
    taperedSegment(group, previous, next, 0.19 - t * 0.065, 0.19 - t * 0.065 - 0.004, i % 2 ? m.trunk : darkBark);
    previous = next;
  }
  mergeStaticMeshes(group);
  const crown = new THREE.Group();
  crown.position.set(...previous);
  group.add(crown);
  const geometries = [];
  const rachisPoints = [];
  const frondCount = 13;
  for (let f = 0; f < frondCount; f++) {
    const angle = (f / frondCount) * Math.PI * 2 + random() * 0.25;
    const direction = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const side = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const length = 3.1 + random() * 1.25;
    const lift = 0.55 + random() * 0.65;
    const droop = 0.85 + random() * 0.8;
    const positions = [];
    const colors = [];
    const indices = [];
    let vertex = 0;
    let lastCenter = new THREE.Vector3();
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const center = direction.clone().multiplyScalar(length * t);
      center.y = Math.sin(t * Math.PI) * lift - t * t * droop;
      if (s > 0) rachisPoints.push(lastCenter.x, lastCenter.y, lastCenter.z, center.x, center.y, center.z);
      lastCenter = center;
      if (s < 2 || s > 17) continue;
      const span = (0.18 + Math.sin(Math.PI * t) * 0.68) * (0.85 + random() * 0.25);
      for (const sign of [-1, 1]) {
        const base = center.clone();
        const tip = center.clone().add(side.clone().multiplyScalar(sign * span)).add(direction.clone().multiplyScalar(0.25 + (1 - t) * 0.25));
        tip.y -= 0.08 + t * 0.28 + random() * 0.08;
        const halfWidth = 0.026 + (1 - t) * 0.025;
        const p0 = base.clone().add(direction.clone().multiplyScalar(-halfWidth));
        const p1 = base.clone().add(direction.clone().multiplyScalar(halfWidth));
        const p2 = tip.clone().add(direction.clone().multiplyScalar(halfWidth * 0.12));
        const p3 = tip.clone().add(direction.clone().multiplyScalar(-halfWidth * 0.12));
        for (const p of [p0, p1, p2, p3]) positions.push(p.x, p.y, p.z);
        const color = new THREE.Color().setHSL(0.25 + random() * 0.045, 0.55 + random() * 0.2, 0.22 + random() * 0.13);
        for (let k = 0; k < 4; k++) colors.push(color.r, color.g, color.b);
        indices.push(vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3);
        vertex += 4;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometries.push(geometry);
  }
  const crownGeometry = mergeGeometries(geometries);
  const leaves = new THREE.Mesh(crownGeometry, m.leaf);
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  crown.add(leaves);
  const rachisGeometry = new THREE.BufferGeometry();
  rachisGeometry.setAttribute('position', new THREE.Float32BufferAttribute(rachisPoints, 3));
  crown.add(new THREE.LineSegments(rachisGeometry, new THREE.LineBasicMaterial({ color: 0x607a35 })));
  animated.push({ object: crown, phase: random() * Math.PI * 2, strength: 0.008 + random() * 0.008 });
}

function createWire(parent, points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((point) => new THREE.Vector3(...point)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, radius, 5, false), material);
  parent.add(mesh);
  return mesh;
}

function buildRoad(parent, m) {
  box(parent, [4.2, 0.14, 84], [0, -0.068, 0], m.road, { uvScale: 5.5, castShadow: false });
  box(parent, [34, 0.18, 86], [0, -0.39, 0], m.darkConcrete, { castShadow: false });
  for (const side of [-1, 1]) {
    const x = side * 2.36;
    box(parent, [0.5, 0.08, 84], [x, -0.32, 0], m.darkConcrete, { castShadow: false });
    box(parent, [0.08, 0.34, 84], [side * 2.09, -0.15, 0], m.concrete);
    box(parent, [0.08, 0.34, 84], [side * 2.63, -0.15, 0], m.concrete);
    box(parent, [0.35, 0.012, 83.5], [x, -0.255, 0], m.drainWater, { castShadow: false });
    box(parent, [0.12, 0.1, 84], [side * 2.02, 0.005, 0], m.concrete);
  }
  for (const z of [-31, -18, 12, 27]) {
    box(parent, [0.56, 0.09, 1.1], [-2.36, -0.02, z], m.concrete);
  }
}

function buildNeighbourhood(parent, m) {
  // North-West brick boundary wall along Haji Mohsin Rd (z = -40 to -10 north of Fakir Bari Lane)
  box(parent, [0.28, 1.55, 30], [-2.96, 0.62, -25], m.brick, { uvScale: 2.7 });
  box(parent, [0.34, 0.12, 30], [-2.96, 1.43, -25], m.concrete);
  for (let z = -39; z <= -12; z += 5.5) {
    box(parent, [0.48, 1.8, 0.48], [-2.94, 0.73, z], m.concrete);
    box(parent, [0.08, 0.42, 5.1], [-2.78, -0.05, z + 2.6], m.moss, { castShadow: false });
  }
}

function buildUtilities(parent, m, wireParent = parent, taltolaWireParent = wireParent) {
  const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x9a998b, roughness: 0.88, metalness: 0.04 });
  for (const z of [-16, 17]) {
    cylinder(parent, 0.22, 0.27, 0.42, [-2.42, 0.08, z], m.concrete, 8);
    cylinder(parent, 0.18, 0.21, 0.14, [-2.42, 0.34, z], m.darkMetal, 8);
    cylinder(parent, 0.105, 0.17, 9.6, [-2.42, 4.45, z], poleMaterial, 12);
    cylinder(parent, 0.16, 0.16, 0.24, [-2.42, 7.48, z], m.darkMetal, 10);
    box(parent, [0.14, 0.12, 2.0], [-2.42, 8.65, z], m.darkMetal);
    for (const offset of [-0.75, -0.25, 0.25, 0.75]) {
      cylinder(parent, 0.045, 0.05, 0.18, [-2.42, 8.79, z + offset], m.lamp, 8);
    }
    rodBetween(parent, [-2.42, 7.45, z], [-1.98, 7.78, z + 0.18], 0.042, m.darkMetal);
    rodBetween(parent, [-1.98, 7.78, z + 0.18], [-1.72, 7.86, z + 0.48], 0.036, m.darkMetal);
    rodBetween(parent, [-2.42, 7.05, z], [-1.98, 7.72, z + 0.18], 0.022, m.darkMetal);
    box(parent, [0.28, 0.11, 0.56], [-1.68, 7.85, z + 0.52], m.darkMetal);
    box(parent, [0.18, 0.04, 0.40], [-1.68, 7.79, z + 0.52], m.lamp, { castShadow: false });
  }
  for (let i = 0; i < 5; i++) {
    const x = -2.47 + i * 0.065;
    const y = 8.72 + i * 0.11;
    createWire(wireParent, [[x, y, -43], [x + 0.2, y - 0.85, -16], [x - 0.1, y - 1.0, 17], [x, y - 0.2, 43]], 0.012, m.wire);
  }
  for (let i = 0; i < 4; i++) {
    // Haji Mohsin Rd cross-cables connecting into East clinic/shop buildings and ASB gate pole
    createWire(wireParent, [[-2.42, 8.5 + i * 0.15, -16], [0.5, 7.45 + i * 0.1, -9], [4.1, 6.4 + i * 0.12, -3.4]], 0.011, m.wire);
    createWire(wireParent, [[-2.26, 7.1 + i * 0.14, 9.95], [0.0, 6.5 + i * 0.12, 16.8], [2.28, 7.2 + i * 0.14, 23.8]], 0.012, m.wire);
    createWire(wireParent, [[2.28, 6.8 + i * 0.15, 23.8], [0.2, 6.3 + i * 0.1, 22.8], [-2.95, 7.0 + i * 0.14, 21.8]], 0.012, m.wire);

    // Taltola Hospital Cross Rd utility drop cables anchored directly from footpath poles to Taltola House
    const tx = TALTOLA_HOUSE_OFFSET.x;
    const tz = TALTOLA_HOUSE_OFFSET.z;
    createWire(taltolaWireParent, [[tx - 3.92, 8.2 + i * 0.12, tz - 4], [tx + 0.9, 7.1 + i * 0.1, tz - 3.7], [tx + 5.65, 6.3 + i * 0.12, tz - 3.4]], 0.011, m.wire);
    createWire(taltolaWireParent, [[tx - 3.65, 8.2 + i * 0.12, tz + 20], [tx + 1.0, 7.4 + i * 0.1, tz + 11.8], [tx + 5.65, 6.9 + i * 0.12, tz + 3.5]], 0.011, m.wire);
  }
}

const yieldMainThread = () => new Promise((resolve) => setTimeout(resolve, 0));

export async function buildEnvironment(scene, m, renderer = null, skySystem = null, manager = null, onProgress = null) {
  const group = new THREE.Group();
  group.name = 'Lane and tropical surroundings';
  scene.add(group);
  const roadBaseGroup = new THREE.Group();
  roadBaseGroup.name = 'ExteriorRoadAndPoles';
  group.add(roadBaseGroup);
  const farGroup = new THREE.Group();
  farGroup.name = 'ExteriorFarNeighbourhood';
  group.add(farGroup);
  const detailsGroup = new THREE.Group();
  detailsGroup.name = 'ExteriorFoliageAndWires';
  group.add(detailsGroup);
  const wiresStaticGroup = new THREE.Group();
  wiresStaticGroup.name = 'ExteriorUtilityWires';
  detailsGroup.add(wiresStaticGroup);

  const tx = TALTOLA_HOUSE_OFFSET.x;
  const tz = TALTOLA_HOUSE_OFFSET.z;

  const taltolaDetailsGroup = new THREE.Group();
  taltolaDetailsGroup.name = 'TaltolaFoliageAndWires';
  group.add(taltolaDetailsGroup);
  const taltolaWiresGroup = new THREE.Group();
  taltolaWiresGroup.name = 'TaltolaUtilityWires';
  taltolaDetailsGroup.add(taltolaWiresGroup);

  buildRoad(roadBaseGroup, m);
  buildNeighbourhood(farGroup, m);
  buildUtilities(roadBaseGroup, m, wiresStaticGroup, taltolaWiresGroup);
  mergeStaticMeshes(roadBaseGroup);
  mergeStaticMeshes(farGroup);
  mergeStaticMeshes(wiresStaticGroup);
  mergeStaticMeshes(taltolaWiresGroup);
  onProgress?.(0.18, 'Building Khulna roads & waterways…');
  await yieldMainThread();

  const waterHub = createHyperWaterHub(skySystem?.sharedUniforms);
  const city = buildKhulnaCity(group, renderer, skySystem, m.shaderUniforms, m.road, waterHub);
  onProgress?.(0.32, 'Streaming Khulna landmarks & foliage…');
  await yieldMainThread();

  const botanicalFoliage = createCityBotanicalFoliage(group, renderer);
  const tripoExpressFoliage = createTripoFoliageBatcher(group, m.shaderUniforms);
  const landmarks = buildKhulnaLandmarks(group, m, renderer, botanicalFoliage, waterHub);
  onProgress?.(0.48, 'Building Haji Mohsin Road & wildlife…');
  await yieldMainThread();

  const tower = buildHajiMohsinRoad(group, m);
  const wildlife = buildKhulnaWildlife(group, waterHub);
  onProgress?.(0.56, 'Placing Khulna trees & street greenery…');
  await yieldMainThread();

  const animated = [];
  const zoneFoliageSlices = [];
  function registerBotanicalZone(palmCoords, treeCoords, bushCoords = []) {
    for (const [x, z, height, seed] of palmCoords) {
      botanicalFoliage.addPalm(x, 0, z, height, seed);
    }
    for (const [x, z, height, seed] of treeCoords) {
      botanicalFoliage.addShadeTree(x, 0, z, height / 10.6, seed, { withBushes: true });
    }
    for (const [x, z, scale, seed] of bushCoords) {
      botanicalFoliage.addBush(x, 0, z, scale, seed);
    }
  }

  // Haji Mohsin Rd — upgraded to realistic swaying Circuit House Shade Trees, Palms & Ornamental Bushes!
  registerBotanicalZone(
    [[-5.4, -9, 11.8, 41], [-5.2, 7.8, 12.7, 53], [-12.5, 8.2, 11.6, 65], [-5.6, -27, 12.2, 77]],
    [[-5.0, -1, 8.6, 211], [-5.4, 6.2, 9.2, 223], [-5.3, -17, 9.2, 227], [-14.0, 8.5, 9.8, 229], [-6.7, -33, 9.4, 233]],
    [[-4.2, -5.0, 0.52, 311], [-4.2, 2.5, 0.48, 312], [-4.2, -13.0, 0.50, 313], [-4.5, -22.5, 0.54, 314]]
  );

  // Taltola House Neighborhood — positioned cleanly inside open garden beds completely clear of 5-story walls, balconies & signboards!
  registerBotanicalZone(
    [[tx + 4.5, tz - 9.4, 10.8, 89], [tx + 6.1, tz + 12.2, 11.5, 101], [tx + 12.5, tz + 19.5, 13.1, 113], [tx - 5.4, tz - 9.0, 11.9, 125]],
    [[tx + 9.8, tz + 16.2, 9.2, 239], [tx + 14.8, tz - 12.2, 8.6, 241], [tx - 5.2, tz - 12.8, 9.0, 251], [tx - 6.6, tz + 8.4, 8.8, 255]],
    [
      [tx + 3.4, tz - 4.2, 0.46, 321], [tx + 3.4, tz + 4.2, 0.46, 322],
      [tx - 3.8, tz - 4.5, 0.48, 323], [tx - 3.8, tz + 5.5, 0.50, 324],
      [tx + 6.5, tz + 9.5, 0.54, 325], [tx + 8.5, tz - 9.2, 0.52, 326],
    ]
  );

  // Alia Madrasah & Model Mosque District
  registerBotanicalZone(
    [[195, 132, 12.5, 137], [238, 146, 13.2, 149], [198, 94, 12.2, 155], [229, 95, 12.8, 163]],
    [[192, 152, 9.2, 277], [228, 138, 8.8, 289], [230, 88, 8.6, 291]],
    [[199, 158, 0.55, 331], [199, 174, 0.55, 332], [214, 118, 0.58, 334]]
  );

  // Shaheed Hadis Park & Stadium Ring — dense lush swaying Shade Trees, Norfolk Pines & Garden Bushes!
  registerBotanicalZone(
    [[78, -650, 12.4, 169], [78, -700, 12.6, 175], [-277, -837, 12.2, 171], [-386, -885, 13.0, 179]],
    [
      [-388, -870, 9.8, 263], [-384, -928, 10.2, 265], [-264, -858, 9.4, 269], [-276, -834, 9.6, 273],
      [-310, -844, 9.5, 274], [-350, -844, 9.8, 276], [-368, -942, 9.6, 278], [-284, -942, 9.4, 280],
    ],
    [
      [-295, -844, 0.56, 341], [-335, -844, 0.56, 342], [-362, -888, 0.60, 343], [-278, -892, 0.58, 344],
    ]
  );
  botanicalFoliage.addNorfolkPine(-342, 0, -848, 0.72, 401);
  botanicalFoliage.addNorfolkPine(-286, 0, -848, 0.70, 402);

  // PTI More District (strictly outside 16.8m junction circle & all road carriageways!)
  registerBotanicalZone(
    [[-276, -54, 11.8, 173], [-329, -38, 12.4, 177], [-279, -72, 12.1, 181]],
    [[-287, -78, 9.4, 281], [-326, -66, 9.0, 295], [-272, -38, 9.0, 299], [-326, -22, 9.2, 303]],
    [[-283, -64, 0.54, 351], [-324, -58, 0.54, 352], [-282, -26, 0.52, 353]]
  );

  // Rupsha Strand Rd & Ferry Terminal District
  registerBotanicalZone(
    [[1082, 38, 12.2, 185], [1110, 120, 12.0, 187], [1145, 320, 12.4, 189]],
    [[1072, 608, 9.6, 293], [1120, 480, 9.4, 294], [1095, 210, 9.2, 296]],
    [[1088, 52, 0.56, 361], [1082, 598, 0.58, 362]]
  );

  // Shib Bari More, Khulna New Market & Khulna City Hospital Boulevards
  registerBotanicalZone(
    [[-855, -765, 11.4, 191], [-915, -1042, 12.4, 193], [-855, -1042, 12.4, 195], [-816, -498, 11.8, 197], [-816, -470, 11.8, 199]],
    [[-922, -1032, 9.6, 305], [-848, -1032, 9.6, 307], [-880, -736, 9.4, 309], [-828, -792, 9.4, 311], [-818, -512, 9.2, 313]],
    [[-862, -765, 0.54, 371], [-848, -765, 0.54, 372], [-896, -1046, 0.58, 373], [-874, -1046, 0.58, 374], [-814, -485, 0.55, 375]]
  );

  // Rupsha Expressway, Zero Point, Gollamari & Sonadanga (kept strictly clear of road carriageways & compact KU Gate driveways!)
  registerBotanicalZone(
    [[-1156, 792, 11.8, 201], [-1096, 526, 12.2, 203], [-1094, 464, 12.2, 205], [-1044, 204, 11.6, 207], [-1142, -565, 12.0, 209]],
    [[-1096, 548, 9.8, 315], [-1092, 444, 9.8, 317], [-1088, 745, 9.4, 319], [-1042, 194, 9.2, 321], [-1142, -590, 9.4, 323], [320, 742, 9.2, 325], [680, 742, 9.4, 327]],
    [[-1158, 788, 0.55, 376], [-1122, 790, 0.55, 377], [-1098, 514, 0.56, 378], [-1096, 476, 0.56, 379], [-1144, -565, 0.55, 380]]
  );

  // Dense, tall, alternating slender-tipped Ashok & fuller colorful Bakul/Krishnachura/Palm rows along Rupsha Bridge <-> Zero Point
  {
    const TRIPO_ASHOK_URL = './assets/kda_median_ashok_tree.glb';
    const TRIPO_BAKUL_URL = './assets/satrasta_bakul_tree.glb';
    const TRIPO_KRISHNA_URL = './assets/krishnachura_tree.glb';
    const ashokTints = [0xe8ffd8, 0xf8ffbe, 0xc6f5cc, 0xffecae, 0xd8ffe6];
    const bakulTints = [0xe6ffd6, 0xf6ffba, 0xffdf9e, 0xc8f4c8, 0xffe4cc];
    const krishnaTints = [0xffffff, 0xffe8dc, 0xfff2bd];

    let tSeed = 90517;
    const trnd = () => {
      tSeed = (tSeed * 1664525 + 1013904223) >>> 0;
      return tSeed / 4294967296;
    };
    const isExprClearForTree = (tx, tz) => {
      // Keep junctions, Taltola Express connector (x≈0, z<774), and Petrol Pump (360, 732) unobstructed
      if (tx < -1055 || tx > 970) return false;
      if (Math.abs(tx - 0) < 22 && tz < 775) return false;
      if ((tx - 360) ** 2 + (tz - 732) ** 2 < 46 * 46) return false;
      if (Math.abs(tx - (-310)) < 18 || Math.abs(tx - 55) < 18 || Math.abs(tx - 810) < 22) return false;
      return true;
    };
    const exprPts = [
      [-1140, 770],
      [-820, 770],
      [-420, 770],
      [0, 768],
      [420, 766],
      [760, 764],
      [986.5, 759.5],
    ];
    const getExprCenterZ = (qx) => {
      for (let i = 0; i < exprPts.length - 1; i++) {
        const [x0, z0] = exprPts[i];
        const [x1, z1] = exprPts[i + 1];
        if (qx >= x0 && qx <= x1) {
          const t = (qx - x0) / Math.max(1e-4, x1 - x0);
          return z0 + (z1 - z0) * t;
        }
      }
      return 768.0 - 0.0052 * qx;
    };
    const isExprJunctionOpen = (qx) => (
      Math.abs(qx - 0) < 22
      || Math.abs(qx - (-310)) < 18
      || Math.abs(qx - 55) < 18
      || Math.abs(qx - 810) < 22
      || Math.abs(qx - (-680)) < 14
      || (qx > 328 && qx < 392)
    );
    let idx = 0;
    let slot = 0;
    for (let x = -1044; x <= 968; x += 9.5) {
      const hz = getExprCenterZ(x);
      // Light, sparse realistic shrubs along top of the narrow 0.84m brick median (open at U-turns & junctions)
      if (!isExprJunctionOpen(x) && x < 955 && (slot % 2 === 0) && trnd() < 0.72) {
        const mx = x + (trnd() - 0.5) * 3.8;
        const mz = getExprCenterZ(mx) + (trnd() - 0.5) * 0.14;
        if (!city.isOnExpressMedian || city.isOnExpressMedian(mx, mz)) {
          botanicalFoliage.addBush(mx, 0.56, mz, 0.25 + trnd() * 0.11, 2400 + idx);
        }
      }
      for (const side of [-1, 1]) {
        // Dense outer road-edge lush bush border cleanly outside widened 26m carriageway (±13.0m)
        if (!isExprJunctionOpen(x) && x < 955 && trnd() < 0.78) {
          const sxB = x + (trnd() - 0.5) * 3.8;
          const inPetrolSide = side < 0 && sxB > 328 && sxB < 392;
          if (!inPetrolSide && isExprClearForTree(sxB, hz + side * 13.8)) {
            const szB = getExprCenterZ(sxB) + side * (13.65 + trnd() * 0.75);
            botanicalFoliage.addBush(sxB, 0.0, szB, 0.34 + trnd() * 0.18, 3200 + idx);
          }
        }

        // Row 1 (Primary Dense Avenue Line): Alternating tall slender-tipped Ashok (চিকন ডগা, হালকা মোটা) & fuller colorful Bakul / Krishnachura ("মোটা-চিকন, বিভিন্ন কালার, ঘন সারি")
        const isThickSlot = (slot + (side > 0 ? 1 : 0)) % 2 === 1;
        const tx = x + (trnd() - 0.5) * 3.6;
        const offZ1 = 15.8 + trnd() * 3.2;
        const tz = hz + side * offZ1;
        if (isExprClearForTree(tx, tz)) {
          const ty = getExpresswayTerrainY(tx, tz) - 0.14;
          const rotY = trnd() * Math.PI * 2;
          if (!isThickSlot) {
            // Tall slender spire-topped Debdaru / Ashok (14.5m..19.5m tall, fuller mid-lower skirt tapering cleanly to slender tip!)
            const hA = 14.5 + trnd() * 5.0;
            const sxzA = 1.02 + trnd() * 0.36;
            const tintA = ashokTints[idx % ashokTints.length];
            tripoExpressFoliage.add(TRIPO_ASHOK_URL, tx, ty, tz, hA, rotY, {
              scaleXZ: sxzA,
              tintHex: tintA,
              swayAmp: 0.024,
              castShadow: false,
              maxDist: 210,
            });
          } else {
            const pick = trnd();
            if (pick < 0.58) {
              // Slightly thicker lush multi-tone Bangladeshi Bakul avenue tree (12.8m..17.2m tall)
              const hB = 12.8 + trnd() * 4.4;
              const sxzB = 0.68 + trnd() * 0.24;
              const tintB = bakulTints[idx % bakulTints.length];
              tripoExpressFoliage.add(TRIPO_BAKUL_URL, tx, ty, tz, hB, rotY, {
                scaleXZ: sxzB,
                tintHex: tintB,
                swayAmp: 0.022,
                castShadow: false,
                maxDist: 210,
              });
            } else if (pick < 0.84) {
              // Flowering vibrant Krishnachura / Sonalu accent tree in the avenue row!
              const hK = 12.2 + trnd() * 3.6;
              const sxzK = 0.80 + trnd() * 0.24;
              const tintK = krishnaTints[idx % krishnaTints.length];
              tripoExpressFoliage.add(TRIPO_KRISHNA_URL, tx, ty, tz, hK, rotY, {
                scaleXZ: sxzK,
                tintHex: tintK,
                swayAmp: 0.022,
                castShadow: false,
                maxDist: 210,
              });
            } else {
              // Deep evergreen slender Norfolk / Tall Palm accent
              if (trnd() < 0.55) {
                botanicalFoliage.addNorfolkPine(tx, ty, tz, 0.78 + trnd() * 0.24, 700 + idx);
              } else {
                botanicalFoliage.addPalm(tx, ty, tz, 14.0 + trnd() * 4.2, 700 + idx);
              }
            }
          }
          idx++;
        }

        // Row 2 (Dense Second Depth Row at 21.5m..33m, alternating thick-thin colorful treeline!)
        if (trnd() < 0.88) {
          const px = x + 4.8 + (trnd() - 0.5) * 4.2;
          const pOffZ = 21.8 + trnd() * 11.5;
          const pz = hz + side * pOffZ;
          if (isExprClearForTree(px, pz)) {
            const py = getExpresswayTerrainY(px, pz) - 0.14;
            const rot2 = trnd() * Math.PI * 2;
            const rPick = trnd();
            if (rPick < 0.44) {
              const hA2 = 15.2 + trnd() * 5.2;
              tripoExpressFoliage.add(TRIPO_ASHOK_URL, px, py, pz, hA2, rot2, {
                scaleXZ: 0.96 + trnd() * 0.38,
                tintHex: ashokTints[(idx + 2) % ashokTints.length],
                swayAmp: 0.025,
                castShadow: false,
                maxDist: 205,
              });
            } else if (rPick < 0.74) {
              const hB2 = 13.0 + trnd() * 4.5;
              tripoExpressFoliage.add(TRIPO_BAKUL_URL, px, py, pz, hB2, rot2, {
                scaleXZ: 0.66 + trnd() * 0.24,
                tintHex: bakulTints[(idx + 1) % bakulTints.length],
                swayAmp: 0.022,
                castShadow: false,
                maxDist: 205,
              });
            } else if (rPick < 0.88) {
              const hK2 = 12.6 + trnd() * 3.8;
              tripoExpressFoliage.add(TRIPO_KRISHNA_URL, px, py, pz, hK2, rot2, {
                scaleXZ: 0.82 + trnd() * 0.22,
                tintHex: krishnaTints[(idx + 1) % krishnaTints.length],
                swayAmp: 0.022,
                castShadow: false,
                maxDist: 205,
              });
            } else {
              botanicalFoliage.addPalm(px, py, pz, 13.8 + trnd() * 4.5, 1100 + idx);
            }
            idx++;
          }
        }
      }
      slot++;
    }
  }

  const corridorHelpers = {
    manager,
    addWire(targetG, pA, pB, wireMat, sag = 0.45, radius = 0.016) {
      const mid = [(pA[0] + pB[0]) * 0.5, (pA[1] + pB[1]) * 0.5 - sag, (pA[2] + pB[2]) * 0.5];
      return createWire(targetG, [pA, mid, pB], radius, wireMat);
    },
    addBroadleafTree(_targetG, x, y, z, scale = 1.0, seed = 500) {
      return botanicalFoliage.addShadeTree(x, y, z, 0.78 * scale, seed, { withBushes: true });
    },
    finalizeTrees(targetG) {
      if (targetG) mergeStaticMeshes(targetG);
    },
    addPalm(_targetG, x, y, z, height = 7.2, _lean = 0, s = 0) {
      return botanicalFoliage.addPalm(x, y, z, height, Math.abs(Math.round((x + z) * 10 + s * 100)) + 17);
    },
    addBush(_targetG, x, y, z, scale = 0.55, seed = 600) {
      return botanicalFoliage.addBush(x, y, z, scale, seed);
    },
    addNorfolkPine(_targetG, x, y, z, scale = 0.68, seed = 700) {
      return botanicalFoliage.addNorfolkPine(x, y, z, scale, seed);
    },
  };
  onProgress?.(0.66, 'Streaming Khulna avenues & corridors…');
  await yieldMainThread();
  const corridors = buildKhulnaCorridors(group, m, corridorHelpers);
  const _fgProbePos = new THREE.Vector3();
  const resolveFoliageGroundY = (x, z) => {
    _fgProbePos.set(x, 1.68, z);
    const cy = city.getGroundHeight(_fgProbePos) ?? 0;
    const ly = landmarks.getGroundHeight(_fgProbePos) ?? 0;
    const ry = corridors.getGroundHeight?.(_fgProbePos) ?? 0;
    return Math.max(cy, ly > 0.005 ? ly : -99, ry > 0.005 ? ry : -99);
  };
  botanicalFoliage.setGroundResolver?.(resolveFoliageGroundY);
  tripoExpressFoliage.setGroundResolver?.(resolveFoliageGroundY);
  onProgress?.(0.76, 'Preparing 3D foliage & water physics…');
  await yieldMainThread();
  tripoExpressFoliage.build();
  const waterSystem = createWaterReactionSystem(group, waterHub, {
    getWaterInfo: (x, z) => city.getWaterInfo(x, z),
    getGroundHeight: (p) => Math.max(landmarks.getGroundHeight(p) ?? 0, corridors.getGroundHeight?.(p) ?? 0),
  });
  onProgress?.(0.84, 'Building Altapole Lane & traffic…');
  await yieldMainThread();
  const altapole = buildAltapoleEnterableHouses(group, m, corridorHelpers);
  await yieldMainThread();
  const altapoleTower = buildAltapoleHeadTower(group, m);
  const altapoleGoli = buildAltapoleOppositeGoli(group, m, corridorHelpers);
  const traffic = createKhulnaTraffic(group);
  onProgress?.(0.92, 'Finalizing Khulna City…');
  await yieldMainThread();
  let lastEnvUpdateTime = null;
  let lastHajiShadowState = null;
  const _envShadowCache = new WeakMap();
  function syncGroupShadowState(grp, wantShadow) {
    if (!grp) return;
    let rec = _envShadowCache.get(grp);
    if (!rec) {
      const casters = [];
      grp.traverse((o) => {
        if (o.isMesh && o.castShadow) casters.push(o);
      });
      rec = { casters, lastState: null };
      _envShadowCache.set(grp, rec);
    }
    if (rec.lastState === wantShadow) return;
    rec.lastState = wantShadow;
    const casters = rec.casters;
    for (let i = 0; i < casters.length; i++) casters[i].castShadow = wantShadow;
  }

  function syncVisibility(playerPos = null) {
    if (!playerPos) return;
    landmarks.syncVisibility?.(playerPos);
    corridors.syncVisibility?.(playerPos);
    botanicalFoliage.syncVisibility?.(playerPos);
    tripoExpressFoliage.syncVisibility?.(playerPos);

    // Stream/cull Altapole enterable houses, 6-story head tower & 8-house opposite goli when out of range
    // + gate off-frustum shadow casting cleanly beyond 86m (sun shadow camera is ±25m, so 0% visual difference!)
    if (altapole?.group) {
      const dxA = playerPos.x - 178.0;
      const dzA = playerPos.z - (-448.0);
      const dSqA = dxA * dxA + dzA * dzA;
      const wantA = dSqA <= 215 * 215;
      if (altapole.group.visible !== wantA) altapole.group.visible = wantA;
      syncGroupShadowState(altapole.group, wantA && dSqA <= 86 * 86);
    }
    if (altapoleTower?.group) {
      const dxAT = playerPos.x - 157.0;
      const dzAT = playerPos.z - (-510.0);
      const dSqAT = dxAT * dxAT + dzAT * dzAT;
      const wantAT = dSqAT <= 170 * 170;
      if (altapoleTower.group.visible !== wantAT) altapoleTower.group.visible = wantAT;
      syncGroupShadowState(altapoleTower.group, wantAT && dSqAT <= 72 * 72);
    }
    if (altapoleGoli?.group) {
      const dxAG = playerPos.x - 194.0;
      const dzAG = playerPos.z - (-404.0);
      const dSqAG = dxAG * dxAG + dzAG * dzAG;
      const wantAG = dSqAG <= 215 * 215;
      if (altapoleGoli.group.visible !== wantAG) altapoleGoli.group.visible = wantAG;
      syncGroupShadowState(altapoleGoli.group, wantAG && dSqAG <= 86 * 86);
    }

    // Stream/cull Haji Mohsin Road & 10-Story Sk Arshan Tower exterior (around 0,0) when > 290m away,
    // and skip off-frustum shadow casting beyond 74m (outside the 28m sun shadow camera).
    const hajiDistSq = playerPos.x * playerPos.x + playerPos.z * playerPos.z;
    const showHaji = hajiDistSq <= 290 * 290;
    const wantHajiShadow = showHaji && hajiDistSq <= 74 * 74;
    if (tower?.districtGroup && tower.districtGroup.visible !== showHaji) tower.districtGroup.visible = showHaji;
    if (roadBaseGroup.visible !== showHaji) roadBaseGroup.visible = showHaji;
    if (farGroup.visible !== showHaji) farGroup.visible = showHaji;
    if (detailsGroup.visible !== showHaji) detailsGroup.visible = showHaji;
    if (lastHajiShadowState !== wantHajiShadow) {
      lastHajiShadowState = wantHajiShadow;
      for (const grp of [tower?.districtGroup, roadBaseGroup, farGroup, detailsGroup]) {
        if (!grp) continue;
        grp.traverse((o) => {
          if (!o.isMesh) return;
          if (o.userData._origCastShadow === undefined) o.userData._origCastShadow = o.castShadow;
          o.castShadow = wantHajiShadow ? o.userData._origCastShadow : false;
        });
      }
    }

    // Stream/cull Taltola House street wires & foliage when > 290m away (shadow-gated at 86m)
    const dxT = playerPos.x - tx;
    const dzT = playerPos.z - tz;
    const dSqT = dxT * dxT + dzT * dzT;
    const showTaltola = dSqT <= 290 * 290;
    if (taltolaDetailsGroup.visible !== showTaltola) taltolaDetailsGroup.visible = showTaltola;
    syncGroupShadowState(taltolaDetailsGroup, showTaltola && dSqT <= 86 * 86);

    for (const z of zoneFoliageSlices) {
      const dx = playerPos.x - z.cx;
      const dz = playerPos.z - z.cz;
      const dSqZ = dx * dx + dz * dz;
      const want = dSqZ <= z.maxDistSq;
      if (z.root.visible !== want) z.root.visible = want;
      syncGroupShadowState(z.root, want && dSqZ <= 78 * 78);
    }
  }

  return {
    city,
    waterHub,
    waterSystem,
    landmarks,
    corridors,
    altapole,
    altapoleTower,
    altapoleGoli,
    traffic,
    wildlife,
    tower,
    detailsGroup,
    roadBaseGroup,
    farGroup,
    syncVisibility,
    setNightFactor(nf) {
      city.setNightFactor?.(nf);
      landmarks.setNightFactor?.(nf);
      corridors.setNightFactor(nf);
      traffic.setNightFactor(nf);
      m.setNightFactor?.(nf);
    },
    setWetness(wf) {
      city.setWetness?.(wf);
      m.setWetness?.(wf);
    },
    setQualityMode(qualityMode, softwareFast = false) {
      waterHub.setQualityMode(qualityMode);
      waterSystem.setQualityMode(qualityMode);
      city.setQualityMode?.(qualityMode, softwareFast);
      landmarks.setQualityMode?.(qualityMode, softwareFast);
      corridors.setQualityMode?.(qualityMode, softwareFast);
      botanicalFoliage.setQualityMode?.(qualityMode);
      tripoExpressFoliage.setQualityMode?.(qualityMode, softwareFast);
      wildlife.setQualityMode?.(qualityMode);
      traffic.setVisible?.(true);
    },
    setEnvironmentMap(envTex) {
      city.setEnvironmentMap?.(envTex);
      landmarks.setEnvironmentMap?.(envTex);
      traffic.setEnvironmentMap?.(envTex);
      tripoExpressFoliage.setEnvironmentMap?.(envTex);
    },
    setFogBounds(near, far) {
      waterHub.setFogBounds(near, far);
      city.setFogBounds?.(near, far);
    },
    update(time, playerPos = null, isLow = false, skipSyncVisibility = false) {
      const envDt = lastEnvUpdateTime === null ? 0.016 : THREE.MathUtils.clamp(time - lastEnvUpdateTime, 0.001, 0.05);
      lastEnvUpdateTime = time;
      m.setShaderTime?.(time);
      botanicalFoliage.update(time);
      city.animateWater(time);
      waterSystem.update(envDt);
      city.updatePoles?.(envDt);
      landmarks.update(time, playerPos, skipSyncVisibility);
      if (!skipSyncVisibility) syncVisibility(playerPos);
      corridors.update(time, playerPos, true);
      traffic.update(time, playerPos);
      wildlife.update(time, playerPos);
      if (!isLow) {
        const gustEnv = 0.65 + 0.55 * Math.sin(time * 0.38);
        for (const item of animated) {
          item.object.rotation.x = Math.sin(time * 0.85 + item.phase) * item.strength * 2.2 * gustEnv;
          item.object.rotation.z = Math.cos(time * 0.68 + item.phase) * item.strength * 2.0 * gustEnv;
        }
      }
    },
  };
}
